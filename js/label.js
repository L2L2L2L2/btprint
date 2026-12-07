// 라벨 렌더링: 텍스트 → 회색조 캔버스 → 1비트 → 프린터 래스터(128 dot/줄)
import { HEAD_DOTS, BYTES_PER_LINE, MM_PER_DOT, MAX_LENGTH_DOTS } from './printer.js?v=dev';
import { cssFamily } from './fonts.js?v=dev';

export const TAPES = [
  { mm: 12, dots: 64 },
  { mm: 9, dots: 48 },
  { mm: 6, dots: 32 },
  { mm: 3.5, dots: 19 },
];

export function printableDots(tapeMm) {
  return TAPES.find((t) => t.mm === Number(tapeMm))?.dots ?? 64;
}

export const mmToDots = (mm) => Math.round(mm / MM_PER_DOT);
export const dotsToMm = (d) => d * MM_PER_DOT;

const REF_GLYPHS = '가힣韓H';
const BASE = 200; // 측정용 기준 크기(px)

function makeCtx(w = 4, h = 4) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c.getContext('2d', { willReadFrequently: true });
}

function fontString(s, size) {
  return `${s.italic ? 'italic ' : ''}${s.weight || 400} ${size}px ${cssFamily(s.family)}, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
}

function setFont(ctx, s, size) {
  ctx.font = fontString(s, size);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(s.letterSpacing || 0) * size / 100}px`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fontKerning = 'normal';
}

// 크기 size에서 줄 배치 측정
function measure(ctx, s, lines, size) {
  setFont(ctx, s, size);
  const ref = ctx.measureText(REF_GLYPHS);
  const pitch = size * (s.lineSpacing || 1.15);
  const out = [];
  let top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity;
  lines.forEach((line, i) => {
    const m = ctx.measureText(line || ' ');
    let asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
    if (!line.trim()) { asc = ref.actualBoundingBoxAscent; desc = 0; }
    if (!s.tightFit) { asc = Math.max(asc, ref.actualBoundingBoxAscent); desc = Math.max(desc, ref.actualBoundingBoxDescent); }
    const inkL = line.trim() ? -m.actualBoundingBoxLeft : 0;
    const inkR = line.trim() ? m.actualBoundingBoxRight : 0;
    const y = i * pitch;
    out.push({ text: line, y, inkL, inkR, width: inkR - inkL });
    top = Math.min(top, y - asc); bottom = Math.max(bottom, y + desc);
    left = Math.min(left, inkL); right = Math.max(right, inkR);
  });
  const blockW = Math.max(0, ...out.map((l) => l.width));
  return { lines: out, top, bottom, height: bottom - top, blockW };
}

// 설정 → 회색조 라벨 캔버스 (높이 = 인쇄 가능 dot 수)
export function renderLabel(s, k = 1) {
  const H = printableDots(s.tapeMm);
  const lines = String(s.text ?? '').replace(/\r/g, '').split('\n');
  const border = s.border !== 'none' ? Math.max(1, s.borderWidth | 0) : 0;
  const inset = border ? border + Math.max(1, s.borderGap | 0) : 0;
  const availH = Math.max(4, H - inset * 2 - (s.vPad | 0) * 2);
  const pad = mmToDots(s.padMm ?? 2);
  const fixedLen = s.lengthMode === 'fixed' ? Math.min(MAX_LENGTH_DOTS, Math.max(8, mmToDots(s.lengthMm || 30))) : 0;
  const availW = fixedLen ? Math.max(4, fixedLen - pad * 2 - inset * 2) : Infinity;

  const ctx = makeCtx();
  const hasText = lines.some((l) => l.trim());
  let size;
  if (s.sizeMode === 'fixed') {
    size = Math.max(4, Number(s.sizeDots) || 40);
  } else {
    const m0 = measure(ctx, s, lines, BASE);
    const sh = m0.height > 0 ? BASE * availH / m0.height : BASE;
    const sw = m0.blockW > 0 && Number.isFinite(availW) ? BASE * availW / m0.blockW : Infinity;
    size = Math.min(sh, sw);
    // 측정 반올림 보정: 넘치면 조금씩 줄임
    for (let k = 0; k < 20; k++) {
      const m = measure(ctx, s, lines, size);
      if (m.height <= availH + 0.01 && (m.blockW <= availW + 0.01)) break;
      size *= 0.98;
    }
    size *= (s.scale || 100) / 100;
    size = Math.max(4, Math.floor(size)); // 정수 크기 (Pillow와 같게)
  }
  const m = measure(ctx, s, lines, size);

  const contentW = hasText ? Math.ceil(m.blockW) : 0;
  const W = Math.min(MAX_LENGTH_DOTS, fixedLen || Math.max(8, contentW + pad * 2 + inset * 2));

  const out = makeCtx(W * k, H * k);
  const cv = out.canvas;
  out.scale(k, k);
  const fg = s.invert ? '#fff' : '#000';
  out.fillStyle = s.invert ? '#000' : '#fff';
  out.fillRect(0, 0, W, H);

  if (border) {
    out.strokeStyle = fg;
    out.lineWidth = border;
    const r = s.border === 'round' ? Math.min(H / 2, 12) : 0;
    const b2 = border / 2;
    out.beginPath();
    if (out.roundRect) out.roundRect(b2, b2, W - border, H - border, r);
    else out.rect(b2, b2, W - border, H - border);
    out.stroke();
  }

  if (hasText) {
    setFont(out, s, size);
    out.fillStyle = fg;
    const innerL = inset + pad, innerR = W - inset - pad;
    const innerW = innerR - innerL;
    let blockX;
    if (s.align === 'left') blockX = innerL;
    else if (s.align === 'right') blockX = innerR - m.blockW;
    else blockX = innerL + (innerW - m.blockW) / 2;
    const yShift = (H - m.height) / 2 - m.top + (s.vOffset || 0);
    for (const l of m.lines) {
      if (!l.text) continue;
      let x;
      if (s.align === 'left') x = blockX;
      else if (s.align === 'right') x = blockX + m.blockW - l.width;
      else x = blockX + (m.blockW - l.width) / 2;
      const x0 = x - l.inkL, y0 = l.y + yShift;
      // 인쇄용(k=1): 글자마다 점 격자에 맞춰 그려 획 가장자리를 반듯하게 (Pillow/FreeType 방식과 같게)
      const parts = k === 1 ? glyphRuns(out, l.text, x0) : [[l.text, x0]];
      const by = k === 1 ? Math.round(y0) : y0;
      if (s.strokeDots > 0) {
        out.strokeStyle = fg;
        out.lineWidth = s.strokeDots;
        out.lineJoin = 'round';
      }
      for (const [t, gx] of parts) {
        out.fillText(t, gx, by);
        if (s.strokeDots > 0) out.strokeText(t, gx, by);
      }
    }
  }
  return { canvas: cv, size, width: W, height: H, overflow: m.blockW > availW + 1 };
}

// 한 줄을 글자(그래핌) 단위로 나누고 각 글자의 시작 위치를 정수 점으로 맞춤.
// 위치는 앞부분 전체 폭으로 재므로 자간·커닝은 그대로 유지됨
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
function glyphRuns(ctx, text, x0) {
  const gs = segmenter ? [...segmenter.segment(text)].map((g) => g.segment) : [...text];
  const runs = [];
  let prefix = '';
  for (const g of gs) {
    if (g.trim()) runs.push([g, Math.round(x0 + (prefix ? ctx.measureText(prefix).width : 0))]);
    prefix += g;
  }
  return runs;
}

// 회색조 → 1비트 (true = 잉크)
export function toBits(canvas, threshold = 128) {
  const { width: W, height: H } = canvas;
  const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const bits = new Uint8Array(W * H);
  for (let i = 0, p = 0; p < bits.length; i += 4, p++) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    bits[p] = lum < threshold ? 1 : 0;
  }
  return { bits, width: W, height: H };
}

// 1비트 라벨 → 프린터 래스터 (라벨의 각 세로 열 = 래스터 한 줄)
export function toRaster({ bits, width: W, height: H }) {
  const raster = new Uint8Array(W * BYTES_PER_LINE);
  const x0 = Math.floor((HEAD_DOTS - H) / 2);
  for (let x = 0; x < W; x++) {
    const row = x * BYTES_PER_LINE;
    for (let y = 0; y < H; y++) {
      if (!bits[y * W + x]) continue;
      const c = x0 + y;
      raster[row + (c >> 3)] |= 0x80 >> (c & 7);
    }
  }
  return raster;
}

// 미리보기: 실제 테이프 모양(테이프 폭 전체 + 인쇄 영역)
export function drawPreview(target, bitsObj, opts) {
  const { bits, width: W, height: H } = bitsObj;
  const tapeDots = mmToDots(opts.tapeMm);
  const lead = opts.showLead ? 8 : 0;
  const zoom = opts.zoom;
  const cw = (W + lead * 2) * zoom, ch = tapeDots * zoom;
  target.width = Math.round(cw * devicePixelRatio);
  target.height = Math.round(ch * devicePixelRatio);
  target.style.width = `${cw}px`;
  target.style.height = `${ch}px`;
  const ctx = target.getContext('2d');
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  ctx.fillStyle = opts.tapeColor || '#fff';
  ctx.fillRect(0, 0, cw, ch);
  const top = Math.floor((tapeDots - H) / 2);

  const img = new ImageData(W, H);
  const ink = hexRgb(opts.inkColor || '#111');
  const bg = hexRgb(opts.tapeColor || '#fff');
  for (let p = 0; p < bits.length; p++) {
    const c = bits[p] ? ink : bg;
    img.data.set([c[0], c[1], c[2], 255], p * 4);
  }
  let tmp = document.createElement('canvas');
  tmp.width = W; tmp.height = H;
  tmp.getContext('2d').putImageData(img, 0, 0);
  if (opts.gray) {
    // 기본 미리보기: 글꼴을 화면 해상도로 그린 매끈한 모양.
    // 흑백 렌더를 테이프 색 위에 곱하기로 얹어 테이프 색·반전이 그대로 보이게 함
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(opts.gray, lead * zoom, top * zoom, W * zoom, H * zoom);
    ctx.globalCompositeOperation = 'source-over';
  } else {
  ctx.imageSmoothingEnabled = zoom * devicePixelRatio < 1.5; // 축소 표시일 때는 점이 사라지지 않게 부드럽게
  ctx.drawImage(tmp, lead * zoom, top * zoom, W * zoom, H * zoom);
  }

  if (opts.guides) {
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(230,60,60,.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lead * zoom + 0.5, top * zoom + 0.5, W * zoom - 1, H * zoom - 1);
    ctx.setLineDash([]);
  }
}

function hexRgb(h) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(h) || /^#?([\da-f])([\da-f])([\da-f])$/i.exec(h);
  if (!m) return [0, 0, 0];
  return m.slice(1).map((x) => parseInt(x.length === 1 ? x + x : x, 16));
}
