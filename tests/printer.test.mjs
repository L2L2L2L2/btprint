// node tests/printer.test.mjs — 프린터 프로토콜 단위 테스트 (외부 의존성 없음)
import assert from 'node:assert/strict';
import { packbits, unpackbits, cmd, encodeRaster, buildJob, parseStatus, printRaster, BYTES_PER_LINE } from '../js/printer.js';

let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log('✓', name); };

await test('packbits 왕복', () => {
  const cases = [
    [], [1], [0, 0], [1, 2, 3], new Array(300).fill(7), [1, 1, 2, 3, 3, 3, 4, 5, 6, 6],
    Array.from({ length: 16 }, (_, i) => (i * 37) & 0xff),
  ];
  for (let k = 0; k < 200; k++) cases.push(Array.from({ length: 1 + (k % 40) }, () => (Math.random() < 0.5 ? 0 : (Math.random() * 4) | 0)));
  for (const c of cases) assert.deepEqual([...unpackbits(packbits(Uint8Array.from(c)))], c);
});

await test('packbits 알려진 값 (TIFF 예제)', () => {
  const src = Uint8Array.from([0xaa, 0xaa, 0xaa, 0x80, 0x00, 0x2a, 0xaa, 0xaa, 0xaa, 0xaa, 0x80, 0x00, 0x2a, 0x22, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa]);
  assert.deepEqual([...unpackbits(packbits(src))], [...src]);
  assert.deepEqual([...packbits(Uint8Array.from([5, 5, 5, 5]))], [0xfd, 5]);
});

await test('명령 바이트', () => {
  assert.deepEqual([...cmd.initialize()], [0x1b, 0x40]);
  assert.deepEqual([...cmd.statusRequest()], [0x1b, 0x69, 0x53]);
  assert.deepEqual([...cmd.rasterMode()], [0x1b, 0x69, 0x61, 0x01]);
  assert.deepEqual([...cmd.printInfo(0x01, 12, 0, 300)], [0x1b, 0x69, 0x7a, 0xc4, 0x01, 12, 0, 0x2c, 0x01, 0, 0, 0, 0]);
  assert.deepEqual([...cmd.advancedMode(false)], [0x1b, 0x69, 0x4b, 0x08]);
  assert.deepEqual([...cmd.advancedMode(true)], [0x1b, 0x69, 0x4b, 0x00]);
  assert.deepEqual([...cmd.modeSettings(true)], [0x1b, 0x69, 0x4d, 0x40]);
  assert.deepEqual([...cmd.margin(14)], [0x1b, 0x69, 0x64, 14, 0]);
  assert.deepEqual([...cmd.compression(true)], [0x4d, 0x02]);
  assert.equal(cmd.invalidate().length, 64);
});

await test('래스터 인코딩: 빈 줄은 Z, 나머지는 G + 길이', () => {
  const r = new Uint8Array(BYTES_PER_LINE * 2);
  r[BYTES_PER_LINE + 4] = 0xff;
  const parts = encodeRaster(r, false);
  assert.deepEqual([...parts[0]], [0x5a]);
  assert.equal(parts[1][0], 0x47);
  assert.equal(parts[1][1] | (parts[1][2] << 8), 16);
  const pc = encodeRaster(r, true);
  assert.deepEqual([...unpackbits(pc[1].subarray(3))], [...r.subarray(16)]);
});

const statusBytes = (o = {}) => {
  const b = new Uint8Array(32);
  b.set([0x80, 0x20, 0x42, 0x30, 0x72]);
  b[10] = o.width ?? 12; b[11] = o.media ?? 1; b[18] = o.type ?? 0;
  b[8] = o.e1 ?? 0; b[9] = o.e2 ?? 0;
  return b;
};

await test('상태 파싱', () => {
  const s = parseStatus(statusBytes({ e2: 0x10 }));
  assert.equal(s.model, 'PT-P300BT');
  assert.equal(s.tapeWidth, 12);
  assert.deepEqual(s.errors, ['커버 열림']);
  assert.throws(() => parseStatus(new Uint8Array(10)));
});

await test('인쇄 작업 흐름 (가짜 프린터)', async () => {
  const written = [];
  let queue = [];
  const fake = {
    async write(b) {
      written.push(b);
      if (b.length === 3 && b[0] === 0x1b && b[2] === 0x53) queue.push(statusBytes());
      if (b.length === 1 && b[0] === 0x1a) queue.push(statusBytes({ type: 1 }));
    },
    clear() {},
    async read(k) { return queue.shift() ?? new Uint8Array(0); },
  };
  const raster = new Uint8Array(BYTES_PER_LINE * 10);
  raster[40] = 0x0f;
  await printRaster(fake, raster, { compress: true });
  const info = written.find((b) => b[0] === 0x1b && b[2] === 0x7a);
  assert.equal(info[5], 12);
  assert.equal(info[7], 10);
  assert.equal(written.filter((b) => b[0] === 0x5a && b.length === 1).length, 9);
  assert.deepEqual([...written.at(-1)], [0x1a]);
  assert.equal(buildJob(raster, { mediaType: 1, tapeWidth: 12, tapeLength: 0 }).length, 8 + 10);
});

console.log(`\n${n}개 테스트 통과`);
