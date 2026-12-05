// 폰트 관리: 기본 한글 폰트 목록(구글 폰트 · 눈누), 내 컴퓨터 폰트, 파일 업로드, 웹폰트 코드 추가

const GF = 'google';
const NN = 'noonnu';

// 구글 폰트 (https://fonts.google.com/?lang=ko_Kore)
// weights: 요청할 굵기 목록. 가변 폰트는 범위 'a..b'
const GOOGLE_FONTS = [
  ['Noto Sans KR', '본고딕', 'gothic', '100..900'],
  ['Noto Serif KR', '본명조', 'serif', '200..900'],
  ['Nanum Gothic', '나눔고딕', 'gothic', '400;700;800'],
  ['Nanum Myeongjo', '나눔명조', 'serif', '400;700;800'],
  ['Nanum Gothic Coding', '나눔고딕코딩', 'mono', '400;700'],
  ['Gothic A1', '고딕 A1', 'gothic', '100;200;300;400;500;600;700;800;900'],
  ['IBM Plex Sans KR', 'IBM Plex Sans KR', 'gothic', '100;200;300;400;500;600;700'],
  ['Hahmlet', '함렛', 'serif', '100..900'],
  ['Gowun Dodum', '고운돋움', 'gothic', '400'],
  ['Gowun Batang', '고운바탕', 'serif', '400;700'],
  ['Black Han Sans', '검은고딕', 'display', '400'],
  ['Do Hyeon', '도현', 'display', '400'],
  ['Jua', '주아', 'display', '400'],
  ['Gugi', '구기', 'display', '400'],
  ['Orbit', '오르빗', 'display', '400'],
  ['Bagel Fat One', '베이글', 'display', '400'],
  ['Gasoek One', '가석', 'display', '400'],
  ['Song Myung', '송명', 'serif', '400'],
  ['Diphylleia', '산하엽', 'serif', '400'],
  ['Nanum Pen Script', '나눔손글씨 펜', 'hand', '400'],
  ['Nanum Brush Script', '나눔손글씨 붓', 'hand', '400'],
  ['Gaegu', '개구', 'hand', '300;400;700'],
  ['Hi Melody', '하이멜로디', 'hand', '400'],
  ['Gamja Flower', '감자꽃', 'hand', '400'],
  ['Poor Story', '서툰이야기', 'hand', '400'],
  ['Single Day', '싱글데이', 'hand', '400'],
  ['Yeon Sung', '연성', 'hand', '400'],
  ['Stylish', '스타일리시', 'hand', '400'],
  ['Cute Font', '귀여운 폰트', 'hand', '400'],
  ['Dongle', '동글', 'hand', '300;400;700'],
  ['Dokdo', '독도', 'hand', '400'],
  ['East Sea Dokdo', '동해 독도', 'hand', '400'],
  ['Kirang Haerang', '기랑해랑', 'hand', '400'],
  ['Black And White Picture', '흑백사진', 'display', '400'],
].map(([family, label, cat, weights]) => ({ id: `g:${family}`, source: GF, family, label, cat, weights }));

// 눈누 (https://noonnu.cc) — 각 폰트 페이지의 "웹폰트로 사용" 코드에서 가져온 주소
const J = 'https://cdn.jsdelivr.net/gh/projectnoonnu/';
const NOONNU_FONTS = [
  ['Pretendard', '프리텐다드', 'gothic', [[100, 'Thin'], [200, 'ExtraLight'], [300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold'], [800, 'ExtraBold'], [900, 'Black']].map(([w, n]) => [w, `${J}pretendard@1.0/Pretendard-${n}.woff2`])],
  ['SUIT', '수트', 'gothic', [[300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold'], [800, 'ExtraBold'], [900, 'Heavy']].map(([w, n]) => [w, `${J}noonfonts_suit@1.0/SUIT-${n}.woff2`])],
  ['GmarketSans', 'G마켓 산스', 'gothic', [[300, `${J}noonfonts_2001@1.1/GmarketSansLight.woff`], [500, `${J}noonfonts_2001@1.1/GmarketSansMedium.woff`], [700, `${J}noonfonts_2001@1.1/GmarketSansBold.woff`]]],
  ['S-CoreDream', '에스코어드림', 'gothic', [[300, '3Light'], [400, '4Regular'], [500, '5Medium'], [600, '6Bold'], [700, '7ExtraBold'], [900, '9Black']].map(([w, n]) => [w, `${J}noonfonts_six@1.2/S-CoreDream-${n}.woff`])],
  ['Paperlogy', '페이퍼로지', 'gothic', [[400, '4Regular'], [500, '5Medium'], [600, '6SemiBold'], [700, '7Bold'], [800, '8ExtraBold'], [900, '9Black']].map(([w, n]) => [w, `${J}2408-3@1.0/Paperlogy-${n}.woff2`])],
  ['Freesentation', '프리젠테이션', 'gothic', [[400, '4Regular'], [500, '5Medium'], [600, '6SemiBold'], [700, '7Bold'], [900, '9Black']].map(([w, n]) => [w, `${J}2404@1.0/Freesentation-${n}.woff2`])],
  ['NanumSquareRound', '나눔스퀘어라운드', 'gothic', [[400, `${J}noonfonts_two@1.0/NanumSquareRound.woff`]]],
  ['KoPubDotum', 'KoPub돋움', 'gothic', [[500, `${J}noonfonts_two@1.0/KoPubDotumMedium.woff`]]],
  ['ChosunGu', '조선굴림체', 'gothic', [[400, `${J}noonfonts_20-04@1.0/ChosunGu.woff`]]],
  ['MaruBuri', '마루 부리', 'serif', [[400, 'https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-Regular.woff2'], [700, 'https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-Bold.woff2']]],
  ['BookkMyungjo', '부크크 명조', 'serif', [[700, `${J}noonfonts_2302@1.0/BookkMyungjo-Bd.woff2`]]],
  ['yg-jalnan', '여기어때 잘난체', 'display', [[700, `${J}noonfonts_four@1.2/JalnanOTF00.woff`]]],
  ['Cafe24Ssurround', '카페24 써라운드', 'display', [[700, `${J}noonfonts_2105_2@1.0/Cafe24Ssurround.woff`]]],
  ['SBAggro', '어그로체', 'display', [[700, `${J}noonfonts_2108@1.1/SBAggroB.woff`]]],
  ['Gyeonggi_Title', '경기천년제목', 'display', [[500, `${J}2410-3@1.0/Title_Medium.woff`]]],
  ['Ownglyph_ParkDaHyun', '온글잎 박다현체', 'hand', [[400, `${J}2411-3@1.0/Ownglyph_ParkDaHyun.woff2`]]],
  ['memomentKkukKkuk', '메모먼트 꾹꾹체', 'hand', [[400, `${J}2508-2@1.0/memomentKkukKkuk.woff2`]]],
].map(([family, label, cat, faces]) => ({ id: `n:${family}`, source: NN, family, label, cat, faces: faces.map(([weight, url]) => ({ weight, url })) }));

export const CATEGORIES = { gothic: '고딕', serif: '명조', display: '제목/장식', hand: '손글씨', mono: '고정폭' };

// 시스템에 흔히 설치된 한글 폰트 (Local Font Access 미지원 브라우저용)
export const COMMON_SYSTEM_KR = [
  '맑은 고딕', 'Malgun Gothic', 'Apple SD Gothic Neo', 'AppleGothic', 'AppleMyungjo', '나눔고딕', 'NanumGothic',
  '나눔명조', 'NanumMyeongjo', '나눔스퀘어', 'NanumSquare', '굴림', 'Gulim', '돋움', 'Dotum', '바탕', 'Batang',
  '궁서', 'Gungsuh', 'Noto Sans CJK KR', 'Noto Sans KR', 'Noto Serif CJK KR', 'Pretendard', 'Spoqa Han Sans Neo',
  '한컴 고딕', '함초롬돋움', 'HCR Dotum', '함초롬바탕', 'HCR Batang', 'UnDotum', 'Baekmuk Gulim',
];

const KR_NAME_HINT = /[가-힣]|gothic|myeongjo|myungjo|batang|gulim|dotum|gungsuh|malgun|nanum|apple ?sd|\bKR\b|CJK ?KR|korean|hangul|hcr|spoqa|pretendard|suit|gmarket|bm |jalnan|kopub|naver|d2coding|undotum|baekmuk/i;

// ----------------------------------------------------------------------------
// IndexedDB (업로드한 폰트 파일 저장)
// ----------------------------------------------------------------------------
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('btprint-fonts', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbAll() {
  const db = await idb();
  return new Promise((res, rej) => {
    const q = db.transaction('files').objectStore('files').getAll();
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
async function idbPut(v) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction('files', 'readwrite');
    t.objectStore('files').put(v);
    t.oncomplete = res; t.onerror = () => rej(t.error);
  });
}
async function idbDel(id) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction('files', 'readwrite');
    t.objectStore('files').delete(id);
    t.oncomplete = res; t.onerror = () => rej(t.error);
  });
}

// ----------------------------------------------------------------------------
// @font-face CSS 파싱 (눈누 "웹폰트로 사용" 코드, 기타 웹폰트 CSS)
// ----------------------------------------------------------------------------
export function parseFontFaceCss(css) {
  const out = [];
  const blocks = css.match(/@font-face\s*\{[^}]*\}/gi) || [];
  for (const b of blocks) {
    const fam = /font-family\s*:\s*(['"]?)([^;'"]+)\1\s*;?/i.exec(b);
    const srcs = [...b.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)].map((m) => m[2].trim());
    if (!fam || !srcs.length) continue;
    const wRaw = (/font-weight\s*:\s*([^;}]+)/i.exec(b)?.[1] || '400').trim().toLowerCase();
    const weight = wRaw === 'bold' ? 700 : wRaw === 'normal' ? 400 : parseInt(wRaw, 10) || 400;
    const style = /font-style\s*:\s*italic/i.test(b) ? 'italic' : 'normal';
    const url = srcs.find((s) => /woff2/i.test(s)) || srcs.find((s) => /woff/i.test(s)) || srcs[0];
    out.push({ family: fam[2].trim(), url, weight, style });
  }
  return out;
}

// ----------------------------------------------------------------------------
// FontManager
// ----------------------------------------------------------------------------
const LS_CUSTOM = 'btprint.customFonts';

export class FontManager {
  constructor() {
    this.loaded = new Map();      // id -> Promise
    this.custom = [];             // 사용자가 추가한 웹폰트 (구글/CSS)
    this.uploaded = [];           // 업로드 파일
    this.system = [];             // 내 컴퓨터 폰트
    this.systemAccess = 'unknown'; // unknown | granted | unsupported | denied | manual
    this.onchange = () => {};
  }

  async init() {
    try { this.custom = JSON.parse(localStorage.getItem(LS_CUSTOM) || '[]'); } catch { this.custom = []; }
    try {
      const files = await idbAll();
      for (const f of files) await this._registerUpload(f);
    } catch (e) { console.warn('업로드 폰트 복원 실패', e); }
    try {
      const sys = JSON.parse(localStorage.getItem('btprint.manualSystemFonts') || '[]');
      if (sys.length) { this.system = sys.map((f) => this._sysEntry(f)); this.systemAccess = 'manual'; }
    } catch { /* 무시 */ }
  }

  get builtin() { return [...NOONNU_FONTS, ...GOOGLE_FONTS]; }

  all() { return [...this.uploaded, ...this.custom, ...this.builtin, ...this.system]; }

  get(id) { return this.all().find((f) => f.id === id); }

  // 폰트가 사용할 수 있도록 로드 (canvas 렌더 전 반드시 호출)
  async ensure(font, weight = 400, sample = '가나다ABC') {
    if (!font) return;
    if (font.source === GF) {
      if (!this.loaded.has(font.id)) {
        const p = this._loadGoogleCss(font).catch((e) => { this.loaded.delete(font.id); throw e; });
        this.loaded.set(font.id, p);
      }
      await this.loaded.get(font.id);
    } else if (font.source === NN || font.source === 'css') {
      const faces = font.faces || [];
      const face = pickFace(faces, weight);
      if (face) {
        const key = `${font.id}@${face.weight}${face.style || ''}`;
        if (!this.loaded.has(key)) {
          const ff = new FontFace(font.family, `url("${encodeURI(decodeURI(face.url))}")`, { weight: String(face.weight), style: face.style || 'normal' });
          const p = ff.load().then((f) => { document.fonts.add(f); }).catch((e) => { this.loaded.delete(key); throw e; });
          this.loaded.set(key, p);
        }
        await this.loaded.get(key);
      }
    }
    // 실제 사용할 글자 셋으로 로드 (구글 폰트는 unicode-range 조각 단위)
    try { await document.fonts.load(`${weight} 40px ${cssFamily(font.family)}`, sample || '가'); } catch { /* 무시 */ }
  }

  _loadGoogleCss(font) {
    return new Promise((res, rej) => {
      const w = font.weights || '400';
      const spec = w.includes('..') ? `:wght@${w}` : w === '400' ? '' : `:wght@${w}`;
      const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font.family).replace(/%20/g, '+')}${spec}&display=swap`;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = res;
      link.onerror = () => rej(new Error(`구글 폰트를 찾을 수 없습니다: ${font.family}`));
      document.head.appendChild(link);
    });
  }

  // --- 사용자 추가: 구글 폰트 이름 -------------------------------------------
  async addGoogle(name) {
    const family = name.trim().replace(/^.*family=([^:&]+).*$/i, (_, f) => decodeURIComponent(f.replace(/\+/g, ' ')));
    if (!family) throw new Error('폰트 이름을 입력하세요');
    // 가변 굵기 지원 여부 확인 → 실패하면 기본 굵기만
    // (오류 응답에는 CORS 헤더가 없어 fetch가 예외를 던지므로 false로 처리)
    const test = async (w) => {
      try { return (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}${w ? `:wght@${w}` : ''}`)).ok; } catch { return false; }
    };
    let weights = '100..900';
    if (!(await test(weights))) {
      const all = [100, 200, 300, 400, 500, 600, 700, 800, 900];
      const ok = await Promise.all(all.map((w) => test(String(w))));
      const found = all.filter((_, i) => ok[i]);
      if (!found.length) throw new Error(`구글 폰트에서 "${family}"를 찾을 수 없습니다. 영문 이름(예: Noto Sans KR)을 대소문자까지 정확히 입력하세요.`);
      weights = found.join(';');
    }
    const font = { id: `g:${family}`, source: GF, family, label: family, cat: 'custom', weights, custom: true };
    this.custom = this.custom.filter((f) => f.id !== font.id);
    this.custom.unshift(font);
    this._saveCustom();
    return font;
  }

  // --- 사용자 추가: @font-face CSS (눈누 코드) --------------------------------
  async addCss(css, label) {
    const faces = parseFontFaceCss(css);
    if (!faces.length) {
      // CSS 파일 주소 (예: pretendard.css)
      const m = /https?:\/\/\S+\.css\S*/i.exec(css);
      if (m) {
        const txt = await (await fetch(m[0])).text();
        const base = m[0];
        const abs = txt.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (_, q, u) => `url("${new URL(u, base).href}")`);
        return this.addCss(abs, label);
      }
      throw new Error('@font-face 코드에서 font-family와 url을 찾지 못했습니다');
    }
    const byFamily = new Map();
    for (const f of faces) {
      if (!byFamily.has(f.family)) byFamily.set(f.family, []);
      byFamily.get(f.family).push({ weight: f.weight, style: f.style, url: f.url });
    }
    const added = [];
    for (const [family, fcs] of byFamily) {
      const font = { id: `c:${family}`, source: 'css', family, label: label || family, cat: 'custom', faces: fcs, custom: true };
      await this.ensure(font, fcs[0].weight); // 바로 검증
      this.custom = this.custom.filter((f) => f.id !== font.id);
      this.custom.unshift(font);
      added.push(font);
    }
    this._saveCustom();
    return added[0];
  }

  removeCustom(id) {
    this.custom = this.custom.filter((f) => f.id !== id);
    this._saveCustom();
  }

  _saveCustom() {
    localStorage.setItem(LS_CUSTOM, JSON.stringify(this.custom));
    this.onchange();
  }

  // --- 파일 업로드 -----------------------------------------------------------
  async addFile(file) {
    const buf = await file.arrayBuffer();
    const meta = readFontName(buf);
    const base = file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '');
    const label = meta.family || base;
    const rec = { id: `u:${label}:${Date.now()}`, label, data: buf, weight: meta.weight || 400, fileName: file.name };
    await this._registerUpload(rec);
    await idbPut(rec);
    this.onchange();
    return this.uploaded[0];
  }

  async _registerUpload(rec) {
    const family = `__up_${rec.id.replace(/[^\w가-힣]/g, '_')}`;
    const ff = new FontFace(family, rec.data);
    await ff.load();
    document.fonts.add(ff);
    this.uploaded = this.uploaded.filter((f) => f.id !== rec.id);
    this.uploaded.unshift({ id: rec.id, source: 'upload', family, label: rec.label, cat: 'upload', fileName: rec.fileName, custom: true });
  }

  async removeUpload(id) {
    await idbDel(id);
    this.uploaded = this.uploaded.filter((f) => f.id !== id);
    this.onchange();
  }

  // --- 내 컴퓨터 폰트 --------------------------------------------------------
  get canQueryLocal() { return typeof window.queryLocalFonts === 'function'; }

  async loadSystem() {
    if (!this.canQueryLocal) { this.systemAccess = 'unsupported'; throw new Error('이 브라우저는 내 컴퓨터 폰트 목록 읽기를 지원하지 않습니다 (Chrome/Edge 권장). 아래에 폰트 이름을 직접 입력할 수 있어요.'); }
    let list;
    try { list = await window.queryLocalFonts(); } catch (e) {
      this.systemAccess = 'denied';
      throw new Error('폰트 접근 권한이 거부되었습니다. 주소창 왼쪽 사이트 설정에서 "글꼴" 권한을 허용하세요.');
    }
    const fam = new Map();
    for (const f of list) {
      if (!fam.has(f.family)) fam.set(f.family, { family: f.family, styles: [] });
      fam.get(f.family).styles.push(f.style);
    }
    this.system = [...fam.values()].map((f) => this._sysEntry(f.family, f.styles));
    this.systemAccess = 'granted';
    // 한글 지원 판별
    for (const f of this.system) f.korean = KR_NAME_HINT.test(f.family) || supportsHangul(f.family);
    this.system.sort((a, b) => (b.korean - a.korean) || a.label.localeCompare(b.label, 'ko'));
    this.onchange();
    return this.system;
  }

  addSystemByName(name) {
    const n = name.trim();
    if (!n) throw new Error('폰트 이름을 입력하세요');
    if (!isFontInstalled(n)) throw new Error(`"${n}" 폰트가 이 컴퓨터에 설치되어 있지 않은 것 같습니다`);
    const e = this._sysEntry(n);
    e.korean = supportsHangul(n);
    this.system = [e, ...this.system.filter((f) => f.id !== e.id)];
    if (this.systemAccess !== 'granted') {
      this.systemAccess = 'manual';
      localStorage.setItem('btprint.manualSystemFonts', JSON.stringify(this.system.map((f) => f.family)));
    }
    this.onchange();
    return e;
  }

  detectCommonSystem() {
    const found = [];
    for (const n of COMMON_SYSTEM_KR) {
      if (this.system.some((f) => f.family === n)) continue;
      if (isFontInstalled(n)) { const e = this._sysEntry(n); e.korean = true; found.push(e); }
    }
    if (found.length) {
      this.system = [...this.system, ...found];
      if (this.systemAccess !== 'granted') {
        this.systemAccess = 'manual';
        localStorage.setItem('btprint.manualSystemFonts', JSON.stringify(this.system.map((f) => f.family)));
      }
      this.onchange();
    }
    return found;
  }

  _sysEntry(family, styles = []) {
    return { id: `s:${family}`, source: 'system', family, label: family, cat: 'system', styles, korean: KR_NAME_HINT.test(family) };
  }
}

// 글꼴이 실제로 가진 굵기 목록 (null = 알 수 없음/모든 굵기 가능)
export function availableWeights(font) {
  if (!font) return null;
  if (font.faces) return [...new Set(font.faces.map((f) => f.weight))].sort((a, b) => a - b);
  if (font.source === 'google') {
    const w = font.weights || '400';
    if (w.includes('..')) {
      const [a, b] = w.split('..').map(Number);
      return [100, 200, 300, 400, 500, 600, 700, 800, 900].filter((x) => x >= a && x <= b);
    }
    return w.split(';').map(Number);
  }
  return null;
}

function pickFace(faces, weight) {
  if (!faces.length) return null;
  return faces.reduce((best, f) => (Math.abs(f.weight - weight) < Math.abs(best.weight - weight) ? f : best), faces[0]);
}

export function cssFamily(name) {
  return `"${String(name).replace(/["\\]/g, '\\$&')}"`;
}

// 캔버스 렌더 결과 비교로 폰트 설치/한글 지원 여부 확인
let probeCtx;
function probe(font, text) {
  if (!probeCtx) { const c = document.createElement('canvas'); c.width = 400; c.height = 60; probeCtx = c.getContext('2d', { willReadFrequently: true }); }
  const ctx = probeCtx;
  ctx.clearRect(0, 0, 400, 60);
  ctx.font = font;
  ctx.textBaseline = 'top';
  ctx.fillText(text, 2, 2);
  const d = ctx.getImageData(0, 0, 400, 60).data;
  let h = 0;
  for (let i = 3; i < d.length; i += 16) h = (h * 31 + d[i]) | 0;
  return `${ctx.measureText(text).width.toFixed(2)}:${h}`;
}

export function isFontInstalled(name) {
  const t = 'mmmWWiil 가나다한글 0123';
  return ['monospace', 'serif', 'sans-serif'].some((fb) => probe(`40px ${cssFamily(name)}, ${fb}`, t) !== probe(`40px ${fb}`, t));
}

export function supportsHangul(name) {
  const t = '한글뷁똠';
  const a = probe(`40px ${cssFamily(name)}, monospace`, t);
  const b = probe(`40px ${cssFamily(name)}, serif`, t);
  return a === b && a !== probe('40px monospace', t);
}

// OpenType/TrueType name 테이블에서 패밀리 이름 읽기 (가능하면 한글 이름)
export function readFontName(buf) {
  try {
    const dv = new DataView(buf);
    const tag = dv.getUint32(0);
    if (tag === 0x774f4646 || tag === 0x774f4632) return {}; // WOFF/WOFF2: 생략
    const num = dv.getUint16(4);
    let nameOff = -1, os2Off = -1;
    for (let i = 0; i < num; i++) {
      const r = 12 + i * 16;
      const t = String.fromCharCode(dv.getUint8(r), dv.getUint8(r + 1), dv.getUint8(r + 2), dv.getUint8(r + 3));
      if (t === 'name') nameOff = dv.getUint32(r + 8);
      if (t === 'OS/2') os2Off = dv.getUint32(r + 8);
    }
    const res = {};
    if (os2Off >= 0) res.weight = dv.getUint16(os2Off + 4);
    if (nameOff < 0) return res;
    const count = dv.getUint16(nameOff + 2);
    const strOff = nameOff + dv.getUint16(nameOff + 4);
    const names = [];
    for (let i = 0; i < count; i++) {
      const r = nameOff + 6 + i * 12;
      const platform = dv.getUint16(r), lang = dv.getUint16(r + 4), id = dv.getUint16(r + 6);
      const len = dv.getUint16(r + 8), off = dv.getUint16(r + 10);
      if (platform !== 3 || (id !== 1 && id !== 16)) continue;
      let s = '';
      for (let k = 0; k < len; k += 2) s += String.fromCharCode(dv.getUint16(strOff + off + k));
      names.push({ id, lang, s });
    }
    const pref = (l) => names.find((n) => n.id === 16 && n.lang === l) || names.find((n) => n.id === 1 && n.lang === l);
    const pick = pref(0x0412) || pref(0x0409) || names[0];
    if (pick) res.family = pick.s;
    return res;
  } catch { return {}; }
}
