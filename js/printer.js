// PT-P300BT 프린터 프로토콜 (Brother PT-CBP 래스터 명령) + Web Serial 전송
//
// 프린터 헤드는 128 dot 폭이며 한 래스터 줄은 16바이트(MSB 우선)입니다.
// 12mm 테이프에서 실제 인쇄되는 영역은 가운데 64 dot 입니다.
// 명령 구성은 Ircama/PT-P300BT 프로젝트에서 문서화된 프로토콜을 참고했습니다.

export const HEAD_DOTS = 128;
export const BYTES_PER_LINE = HEAD_DOTS / 8;
export const DPI = 180;
export const MM_PER_DOT = 25.4 / DPI;
export const MAX_LENGTH_DOTS = Math.floor(499 / MM_PER_DOT);

const ESC = 0x1b;

function u8(...xs) { return new Uint8Array(xs); }

export function concat(parts) {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// --- 명령 -----------------------------------------------------------------
export const cmd = {
  invalidate: () => new Uint8Array(64),            // 버퍼 비우기 (NUL x 64)
  initialize: () => u8(ESC, 0x40),                 // ESC @
  statusRequest: () => u8(ESC, 0x69, 0x53),         // ESC i S
  rasterMode: () => u8(ESC, 0x69, 0x61, 0x01),      // ESC i a 1 (PT-CBP)
  // ESC i z : 인쇄 정보. flags, media type, width mm, length mm, raster lines(LE32), page, 0
  printInfo: (mediaType, widthMm, lengthMm, rasterLines) => {
    const b = new Uint8Array(13);
    b.set([ESC, 0x69, 0x7a]);
    const flags = 0x04 | 0x40 | 0x80;               // width | quality | recovery
    b[3] = flags; b[4] = mediaType & 0xff; b[5] = widthMm & 0xff; b[6] = lengthMm & 0xff;
    new DataView(b.buffer).setUint32(7, rasterLines >>> 0, true);
    b[11] = 0; b[12] = 0;
    return b;
  },
  modeSettings: (autoCut) => u8(ESC, 0x69, 0x4d, autoCut ? 0x40 : 0x00),          // ESC i M
  advancedMode: (chain) => u8(ESC, 0x69, 0x4b, chain ? 0x00 : 0x08),              // ESC i K (bit3 = no chain)
  margin: (dots) => u8(ESC, 0x69, 0x64, dots & 0xff, (dots >> 8) & 0xff),        // ESC i d
  compression: (on) => u8(0x4d, on ? 0x02 : 0x00),                                 // M
  zeroLine: () => u8(0x5a),                                                         // Z
  rasterLine: (payload) => concat([u8(0x47, payload.length & 0xff, payload.length >> 8), payload]), // G
  print: () => u8(0x1a),                                                            // Ctrl-Z : 인쇄 + 배출
};

// --- TIFF PackBits ------------------------------------------------------------
export function packbits(src) {
  const out = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    let run = 1;
    while (i + run < n && run < 128 && src[i + run] === src[i]) run++;
    if (run >= 2) {
      out.push((257 - run) & 0xff, src[i]);
      i += run;
      continue;
    }
    const start = i;
    while (i < n && i - start < 128) {
      if (i + 1 < n && src[i] === src[i + 1]) break;
      i++;
    }
    out.push(i - start - 1);
    for (let k = start; k < i; k++) out.push(src[k]);
  }
  return new Uint8Array(out);
}

export function unpackbits(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const h = src[i++];
    if (h < 128) { for (let k = 0; k <= h; k++) out.push(src[i++]); }
    else if (h > 128) { const v = src[i++]; for (let k = 0; k < 257 - h; k++) out.push(v); }
  }
  return new Uint8Array(out);
}

// 래스터(16바이트/줄) -> 명령 스트림
export function encodeRaster(raster, compress = true) {
  const parts = [];
  for (let off = 0; off < raster.length; off += BYTES_PER_LINE) {
    const line = raster.subarray(off, off + BYTES_PER_LINE);
    if (line.every((b) => b === 0)) parts.push(cmd.zeroLine());
    else parts.push(cmd.rasterLine(compress ? packbits(line) : line));
  }
  return parts;
}

// --- 상태 응답 (32바이트) -----------------------------------------------------
const ERRORS = [
  '테이프 없음/교체 필요', '확장 버퍼 가득', '통신 오류', '통신 버퍼 가득', '커버 열림',
  '과열/프린터에서 취소', '급지 오류', '시스템 오류', '테이프 미장착', '테이프 끝(라벨이 너무 김)',
  '커터 걸림', '배터리 부족', '프린터 사용 중', '전원 꺼짐', '과전압', '팬 오류',
];
const MEDIA = { 0x00: '없음', 0x01: '라미네이트 TZe', 0x03: '비라미네이트 TZeN', 0x11: '수축튜브 HSe', 0xff: '지원 안 됨' };
const STATUS_TYPES = { 0: '상태 응답', 1: '인쇄 완료', 2: '오류', 3: 'IF 모드 종료', 4: '전원 꺼짐', 5: '알림', 6: '단계 변경' };
const POWER = { 0: '배터리 가득', 1: '배터리 절반', 2: '배터리 부족', 3: '배터리 매우 부족', 4: 'AC 전원' };
const MODELS = { 0x72: 'PT-P300BT' };

export function parseStatus(b) {
  if (!b || b.length !== 32) throw new Error('상태 응답은 32바이트여야 합니다');
  if (b[0] !== 0x80 || b[1] !== 0x20 || b[2] !== 0x42) throw new Error('잘못된 상태 응답 헤더');
  const err = (b[8] << 8) | b[9];
  const errors = [];
  for (let i = 0; i < 16; i++) if (err & (1 << i)) errors.push(ERRORS[i]);
  return {
    model: MODELS[b[4]] || `0x${b[4].toString(16)}`,
    power: POWER[b[7]],
    err,
    errors,
    tapeWidth: b[10],
    mediaType: b[11],
    mediaName: MEDIA[b[11]] ?? `0x${b[11].toString(16)}`,
    tapeLength: b[17],
    statusType: b[18],
    statusName: STATUS_TYPES[b[18]] ?? `0x${b[18].toString(16)}`,
    phaseType: b[19],
    phase: (b[20] << 8) | b[21],
    notification: b[22],
  };
}

export function buildJob(raster, tape, opts = {}) {
  const { compress = true, chain = false, autoCut = false, marginDots = 0 } = opts;
  const lines = raster.length / BYTES_PER_LINE;
  return [
    cmd.invalidate(), cmd.initialize(), cmd.rasterMode(),
    cmd.printInfo(tape.mediaType, tape.tapeWidth, tape.tapeLength, lines),
    cmd.advancedMode(chain), cmd.modeSettings(autoCut), cmd.margin(marginDots),
    cmd.compression(compress),
    ...encodeRaster(raster, compress),
  ];
}

// --- Web Serial (Bluetooth Classic SPP) ---------------------------------------
const SPP_UUID = '00001101-0000-1000-8000-00805f9b34fb';

export class SerialLink {
  static supported() {
    return typeof navigator !== 'undefined' && !!navigator.serial && typeof navigator.serial.requestPort === 'function';
  }

  static async choose() {
    try {
      return await navigator.serial.requestPort({ allowedBluetoothServiceClassIds: [SPP_UUID] });
    } catch (e) {
      if (e && e.name === 'NotFoundError') throw new Error('프린터를 선택하지 않았습니다');
      return await navigator.serial.requestPort();
    }
  }

  constructor(port) {
    this.port = port;
    this.buf = new Uint8Array(0);
    this.reading = false;
  }

  async open() {
    await this.port.open({ baudRate: 9600 });
    try { await this.port.setSignals({ dataTerminalReady: true, requestToSend: true }); } catch { /* 선택 */ }
    this.writer = this.port.writable.getWriter();
    this.reading = true;
    this.reader = this.port.readable.getReader();
    (async () => {
      try {
        while (this.reading) {
          const { value, done } = await this.reader.read();
          if (done) break;
          if (value?.length) this.buf = concat([this.buf, value]);
        }
      } catch { /* 닫힘 */ }
      this.reading = false;
    })();
  }

  async write(bytes) { await this.writer.write(bytes); }

  clear() { this.buf = new Uint8Array(0); }

  async read(n, timeoutMs) {
    const end = Date.now() + timeoutMs;
    while (this.buf.length < n && Date.now() < end) await new Promise((r) => setTimeout(r, 10));
    const k = Math.min(n, this.buf.length);
    const out = this.buf.slice(0, k);
    this.buf = this.buf.slice(k);
    return out;
  }

  async close() {
    this.reading = false;
    try { await this.reader?.cancel(); this.reader?.releaseLock(); } catch { /* 무시 */ }
    try { this.writer?.releaseLock(); } catch { /* 무시 */ }
    try { await this.port.close(); } catch { /* 무시 */ }
  }
}

export async function queryStatus(link, log = () => {}) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    await link.write(cmd.invalidate());
    await link.write(cmd.initialize());
    link.clear();
    await link.write(cmd.statusRequest());
    const r = await link.read(32, 1200);
    if (r.length === 32) return parseStatus(r);
    log(`상태 응답 대기 중… (${attempt}/6)`);
  }
  throw new Error('프린터가 응답하지 않습니다. 전원과 블루투스 페어링을 확인하세요.');
}

export async function printRaster(link, raster, opts = {}, log = () => {}, progress = () => {}) {
  const st = await queryStatus(link, log);
  log(`${st.model} · 테이프 ${st.tapeWidth}mm (${st.mediaName}) · ${st.power ?? ''}`);
  if (st.err) throw new Error('프린터 오류: ' + st.errors.join(', '));
  if (st.phaseType !== 0 || st.phase !== 0) throw new Error('프린터가 준비 상태가 아닙니다');
  if (st.mediaType === 0) throw new Error('테이프가 장착되지 않았습니다');

  const parts = buildJob(raster, st, opts);
  for (let i = 0; i < parts.length; i++) {
    await link.write(parts[i]);
    if (i % 16 === 0) progress(i / parts.length);
  }
  progress(1);
  link.clear();
  await link.write(cmd.print());
  log('데이터 전송 완료, 인쇄 중…');

  const end = Date.now() + 60000;
  while (Date.now() < end) {
    const r = await link.read(32, 1000);
    if (r.length < 32) continue;
    const s = parseStatus(r);
    if (s.err || s.statusType === 2) throw new Error('인쇄 중 오류: ' + (s.errors.join(', ') || '알 수 없음'));
    if (s.statusType === 1) { log('인쇄 완료'); return st; }
    if (s.statusType === 4) throw new Error('인쇄 중 전원이 꺼졌습니다');
  }
  throw new Error('인쇄 완료 응답을 받지 못했습니다 (60초)');
}
