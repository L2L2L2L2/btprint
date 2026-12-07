import { FontManager, CATEGORIES, cssFamily, availableWeights } from './fonts.js?v=dev';
import { renderLabel, toBits, toRaster, drawPreview, dotsToMm, printableDots } from './label.js?v=dev';
import { SerialLink, printRaster, queryStatus, MM_PER_DOT } from './printer.js?v=dev';

// CSS 1px = 1/96인치 → 1 dot(0.141mm)을 화면 실제 크기로 보이는 배율
const REAL_ZOOM = (96 / 25.4) * MM_PER_DOT;

const $ = (id) => document.getElementById(id);
const LS_SETTINGS = 'btprint.settings';

const DEFAULTS = {
  text: '한글 라벨',
  fontId: 'g:Noto Sans KR',
  weight: 700,
  italic: false,
  sizeMode: 'auto',
  sizeDots: 48,
  scale: 100,
  tightFit: true, // 원래 프로그램처럼 글자 자체를 인쇄 높이에 꽉 맞춤
  align: 'center',
  lineSpacing: 1.1,
  letterSpacing: 0,
  strokeDots: 0,
  vOffset: 0,
  tapeMm: 12,
  lengthMode: 'auto',
  lengthMm: 40,
  padMm: 1,
  border: 'none',
  borderWidth: 2,
  borderGap: 2,
  invert: false,
  threshold: 180, // 원래 프로그램(printlabel)과 같은 기준: 밝기 180 미만이면 검은 점
  tapeColor: '#ffffff',
  guides: false,
  chain: false,
  endMargin: 0,
  compress: true,
  copies: 1,
  zoom: 4,
  zoomFit: true,
  smooth: false,
};

const TAPE_COLORS = [
  ['#ffffff', '흰색'], ['#f7f1d0', '크림'], ['#f5c542', '노랑'], ['#9fd8f5', '하늘'],
  ['#f6a5c0', '분홍'], ['#b5e3a1', '연두'], ['#e8e8e8', '투명(회색 표시)'],
];

let S = { ...DEFAULTS };
try { S = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(LS_SETTINGS) || '{}') }; } catch { /* 기본값 */ }
// 예전 기본 농도(140)를 쓰던 저장값은 새 기본값으로 옮김
if (!S.v2) {
  if (S.threshold === 140) S.threshold = DEFAULTS.threshold;
  if (S.tightFit === false) S.tightFit = DEFAULTS.tightFit;
  if (S.padMm === 2) S.padMm = DEFAULTS.padMm;
  S.v2 = true;
}
const save = () => localStorage.setItem(LS_SETTINGS, JSON.stringify(S));

const fonts = new FontManager();
let link = null;
let current = null; // { bits, raster, width }
let busy = false;
let lastSize = 48; // 마지막으로 그린 글자 크기(dot)

// 탭별 초기화 대상
const RESET_KEYS = {
  style: ['sizeMode', 'sizeDots', 'scale', 'tightFit', 'align', 'lineSpacing', 'letterSpacing', 'strokeDots', 'vOffset'],
  label: ['tapeMm', 'lengthMode', 'lengthMm', 'padMm', 'border', 'borderWidth', 'invert', 'threshold', 'tapeColor', 'guides'],
};
const syncers = []; // 설정값 → 화면 컨트롤 반영 함수들
const syncControls = () => { syncers.forEach((f) => f()); syncShow(); };
const FORMAT = {
  sizeDots: (v) => `${v} dot · ${dotsToMm(v).toFixed(1)} mm`,
  scale: (v) => `${v}%`,
  lineSpacing: (v) => `${Number(v).toFixed(2)}배`,
  letterSpacing: (v) => `${v}%`,
  padMm: (v) => `${v} mm`,
};

// --------------------------------------------------------------------------
// 로그 / 상태
// --------------------------------------------------------------------------
function log(msg) {
  const el = $('log');
  const t = new Date().toLocaleTimeString('ko-KR', { hour12: false });
  el.textContent += `[${t}] ${msg}\n`;
  el.scrollTop = el.scrollHeight;
}
function status(msg, isErr = false) {
  const el = $('status');
  el.textContent = msg;
  el.classList.toggle('error', isErr);
  if (isErr) log('오류: ' + msg);
}

// --------------------------------------------------------------------------
// 미리보기 렌더
// --------------------------------------------------------------------------
let renderToken = 0;
let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}

async function render() {
  const token = ++renderToken;
  const font = fonts.get(S.fontId) || fonts.get(DEFAULTS.fontId);
  try {
    await fonts.ensure(font, S.weight, S.text);
  } catch (e) {
    status(`글꼴을 불러오지 못했습니다: ${e.message || e}`, true);
  }
  if (token !== renderToken) return;
  syncWeights(font);
  const r = renderLabel({ ...S, family: font.family });
  const bits = toBits(r.canvas, S.threshold);
  current = { bits, width: r.width };
  let zoom = S.zoom;
  if (S.zoomFit) {
    const avail = $('preview-scroll').clientWidth - 32;
    zoom = Math.max(0.5, Math.min(6, avail / (r.width + 16)));
    $('zoom').value = zoom;
  }
  drawPreview($('preview'), bits, {
    gray: S.smooth ? renderLabel({ ...S, family: font.family }, Math.min(8, Math.max(1, Math.ceil(zoom * devicePixelRatio)))).canvas : null,
    tapeMm: S.tapeMm, zoom, tapeColor: S.tapeColor,
    inkColor: S.tapeColor === '#e8e8e8' ? '#111' : '#151515', guides: S.guides, showLead: true,
  });
  const lenMm = dotsToMm(r.width);
  $('meta-length').textContent = `길이 ${lenMm.toFixed(1)} mm`;
  lastSize = r.size;
  $('meta-size').textContent = `글자 ${r.size.toFixed(0)} dot (${dotsToMm(r.size).toFixed(1)} mm)`;
  $('meta-time').textContent = `인쇄 약 ${Math.max(1, Math.ceil((lenMm + 25) / 20))}초`;
  const warn = $('meta-warn');
  warn.hidden = !r.overflow;
  warn.textContent = r.overflow ? '⚠ 글자가 라벨 길이를 넘칩니다' : '';
  $('cur-font-name').textContent = font.label + (font.label !== font.family && font.source !== 'upload' ? ` (${font.family})` : '');
  $('cur-font-name').style.fontFamily = cssFamily(font.family);
}

// 선택한 글꼴에 실제로 있는 굵기만 보여 주기
const WEIGHT_NAMES = { 100: '얇게', 200: '아주 가늘게', 300: '가늘게', 400: '보통', 500: '중간', 600: '조금 굵게', 700: '굵게', 800: '더 굵게', 900: '아주 굵게' };
let weightsFor = '';
let weightList = [400];
function syncWeights(font) {
  const avail = availableWeights(font);
  const key = font.id + ':' + (avail || 'any');
  const range = $('weight');
  if (key !== weightsFor) {
    weightsFor = key;
    weightList = avail || [100, 200, 300, 400, 500, 600, 700, 800, 900];
    range.max = String(Math.max(0, weightList.length - 1));
    range.disabled = weightList.length < 2;
    range.title = avail
      ? (avail.length < 2 ? `이 글꼴은 굵기가 ${avail[0]} 한 가지뿐입니다` : `이 글꼴에 있는 굵기 ${avail.length}가지`)
      : '굵기 정보가 없는 글꼴: 파일에 없는 굵기는 브라우저가 흉내 내어 그립니다';
    $('weight-ticks').innerHTML = weightList.map((w) => `<span data-w="${w}">${w}</span>`).join('');
  }
  if (!weightList.includes(S.weight)) {
    S.weight = weightList.reduce((b, w) => (Math.abs(w - S.weight) < Math.abs(b - S.weight) ? w : b), weightList[0]);
    save();
  }
  showWeight();
}
function showWeight() {
  $('weight').value = String(weightList.indexOf(S.weight));
  $('weight-name').textContent = `${WEIGHT_NAMES[S.weight] || ''} ${S.weight}${weightList.length < 2 ? ' (고정)' : ''}`;
  $('weight-ticks').querySelectorAll('span').forEach((t) => t.classList.toggle('on', Number(t.dataset.w) === S.weight));
}

// --------------------------------------------------------------------------
// 컨트롤 바인딩
// --------------------------------------------------------------------------
function bindControls() {
  const text = $('text');
  text.value = S.text;
  text.addEventListener('input', () => { S.text = text.value; save(); scheduleRender(); scheduleFontListSample(); });

  const ranges = ['sizeDots', 'scale', 'lineSpacing', 'letterSpacing', 'strokeDots', 'vOffset', 'padMm', 'borderWidth', 'threshold'];
  for (const id of ranges) {
    const el = $(id);
    const out = el.nextElementSibling;
    const sync = () => { if (out?.tagName === 'OUTPUT') out.textContent = (FORMAT[id] || String)(el.value); };
    syncers.push(() => { el.value = S[id]; sync(); });
    el.addEventListener('input', () => { S[id] = Number(el.value); sync(); save(); scheduleRender(); });
  }
  for (const id of ['lengthMm', 'endMargin', 'copies']) {
    const el = $(id);
    syncers.push(() => { el.value = S[id]; });
    el.addEventListener('input', () => { const v = Number(el.value); if (Number.isFinite(v)) { S[id] = v; save(); scheduleRender(); } });
  }
  for (const id of ['italic', 'tightFit', 'invert', 'guides', 'chain', 'compress']) {
    const el = $(id);
    syncers.push(() => { el.checked = !!S[id]; });
    el.addEventListener('change', () => { S[id] = el.checked; save(); scheduleRender(); });
  }
  const w = $('weight');
  w.addEventListener('input', () => { S.weight = weightList[Number(w.value)] ?? S.weight; showWeight(); save(); scheduleRender(); });
  $('weight-ticks').addEventListener('click', (e) => {
    const t = e.target.closest('span');
    if (!t) return;
    S.weight = Number(t.dataset.w); showWeight(); save(); scheduleRender();
  });

  document.querySelectorAll('.tabpage .seg[data-name]').forEach((seg) => {
    const key = seg.dataset.name;
    const sync = () => seg.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.v === String(S[key])));
    syncers.push(sync);
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const v = key === 'tapeMm' ? Number(b.dataset.v) : b.dataset.v;
      // 자동 → 직접 지정으로 바꿀 때 지금 보이는 크기에서 시작
      if (key === 'sizeMode' && v === 'fixed' && S.sizeMode !== 'fixed') {
        S.sizeDots = Math.max(6, Math.min(120, Math.round(lastSize)));
        syncControls();
      }
      S[key] = v;
      sync(); syncShow(); save(); scheduleRender();
    });
  });

  const zoom = $('zoom');
  zoom.value = S.zoom;
  zoom.addEventListener('input', () => { S.zoom = Number(zoom.value); S.zoomFit = false; syncZoom(); save(); scheduleRender(); });
  $('zoom-fit').addEventListener('click', () => { S.zoomFit = !S.zoomFit; syncZoom(); save(); scheduleRender(); });
  $('smooth').addEventListener('click', () => { S.smooth = !S.smooth; syncZoom(); save(); scheduleRender(); });
  $('zoom-real').addEventListener('click', () => { S.zoomFit = false; S.zoom = REAL_ZOOM; zoom.value = REAL_ZOOM; syncZoom(); save(); scheduleRender(); });
  const syncZoom = () => {
    $('zoom-fit').classList.toggle('active', !!S.zoomFit);
    $('smooth').classList.toggle('active', !!S.smooth);
    $('smooth').textContent = S.smooth ? '원본 글꼴 보는 중' : '원본 글꼴 비교';
    $('zoom-real').classList.toggle('active', !S.zoomFit && Math.abs(S.zoom - REAL_ZOOM) < 0.01);
  };
  syncZoom();
  new ResizeObserver(() => { if (S.zoomFit) scheduleRender(); }).observe($('preview-scroll'));

  const sw = $('tape-colors');
  for (const [c, name] of TAPE_COLORS) {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.style.background = c;
    b.title = name;
    b.dataset.c = c;
    b.addEventListener('click', () => { S.tapeColor = c; syncSwatches(); save(); scheduleRender(); });
    sw.appendChild(b);
  }
  const syncSwatches = () => sw.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('active', b.dataset.c === S.tapeColor));
  syncers.push(syncSwatches);

  document.querySelectorAll('[data-reset]').forEach((b) => b.addEventListener('click', () => {
    const page = b.dataset.reset;
    for (const k of RESET_KEYS[page]) S[k] = DEFAULTS[k];
    save(); syncControls(); scheduleRender();
    status(`${page === 'style' ? '서식' : '라벨'} 설정을 처음 값으로 되돌렸습니다`);
  }));
  syncControls();

  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
    document.querySelectorAll('.tabpage').forEach((p) => p.classList.toggle('active', p.dataset.page === t.dataset.tab));
  }));

  syncShow();
}

function syncShow() {
  document.querySelectorAll('[data-show]').forEach((el) => {
    const m = /^(\w+)(!?=)(.+)$/.exec(el.dataset.show);
    const eq = String(S[m[1]]) === m[3];
    el.hidden = m[2] === '=' ? !eq : eq;
  });
}

// --------------------------------------------------------------------------
// 글꼴 목록
// --------------------------------------------------------------------------
let fontFilter = 'all';
let observer = null;
const SRC_LABEL = { google: '구글', noonnu: '눈누', system: '내 컴퓨터', upload: '파일', css: '웹폰트' };

function sampleText(font) {
  const s = $('font-sample').value.trim() || S.text.split('\n').find((l) => l.trim()) || '';
  return s.slice(0, 40) || '가나다라 한글 ABC 123';
}

function matchesFilter(f) {
  switch (fontFilter) {
    case 'all': return f.source !== 'system' || f.korean;
    case 'mine': return !!f.custom;
    case 'system': return f.source === 'system';
    case 'noonnu': return f.source === 'noonnu';
    case 'google': return f.source === 'google';
    default: return f.cat === fontFilter;
  }
}

function renderFontList() {
  const list = $('font-list');
  const q = $('font-search').value.trim().toLowerCase();
  list.innerHTML = '';
  observer?.disconnect();
  observer = new IntersectionObserver(onFontVisible, { root: list, rootMargin: '100px' });

  const items = fonts.all().filter((f) => matchesFilter(f) && (!q || `${f.label} ${f.family} ${CATEGORIES[f.cat] || ''}`.toLowerCase().includes(q)));
  if (!items.length) {
    const msg = fontFilter === 'system'
      ? '아직 불러온 컴퓨터 폰트가 없습니다. 아래 “내 컴퓨터 폰트 불러오기”를 누르세요.'
      : fontFilter === 'mine' ? '추가한 폰트가 없습니다. 파일이나 웹폰트를 추가해 보세요.' : '검색 결과가 없습니다.';
    list.innerHTML = `<div class="font-empty">${msg}</div>`;
    return;
  }
  for (const f of items) {
    const el = document.createElement('div');
    el.className = 'font-item' + (f.id === S.fontId ? ' active' : '');
    el.tabIndex = 0;
    el.dataset.id = f.id;
    const name = document.createElement('div');
    name.className = 'name';
    const src = document.createElement('span');
    src.className = `src ${f.source}`;
    src.textContent = SRC_LABEL[f.source] || f.source;
    const label = document.createElement('span');
    label.textContent = f.label + (f.source === 'system' && f.korean ? '' : '') + (CATEGORIES[f.cat] ? ` · ${CATEGORIES[f.cat]}` : '');
    name.append(src, label);
    el.append(name);
    if (f.custom) {
      const del = document.createElement('button');
      del.className = 'del';
      del.title = '삭제';
      del.textContent = '✕';
      del.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!confirm(`"${f.label}" 글꼴을 목록에서 삭제할까요?`)) return;
        if (f.source === 'upload') await fonts.removeUpload(f.id); else fonts.removeCustom(f.id);
        if (S.fontId === f.id) selectFont(DEFAULTS.fontId);
      });
      el.append(del);
    } else {
      el.append(document.createElement('span'));
    }
    const sample = document.createElement('div');
    sample.className = 'sample';
    sample.textContent = sampleText(f);
    sample.style.fontFamily = `${cssFamily(previewFamily(f))}, "Noto Sans KR", sans-serif`;
    el.append(sample);
    el.addEventListener('click', () => selectFont(f.id));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectFont(f.id); } });
    list.append(el);
    observer.observe(el);
  }
}

function previewFamily(f) {
  return f.source === 'google' && !fonts.loaded.has(f.id) ? `__pv_${f.family}` : f.family;
}

const previewKeys = new Set();
async function onFontVisible(entries) {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    const f = fonts.get(en.target.dataset.id);
    if (!f) continue;
    observer.unobserve(en.target);
    try {
      if (f.source === 'google' && !fonts.loaded.has(f.id)) {
        const text = [...new Set(sampleText(f) + f.label)].join('');
        const key = `${f.family}|${text}`;
        if (previewKeys.has(key)) continue;
        previewKeys.add(key);
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(f.family).replace(/%20/g, '+')}&text=${encodeURIComponent(text)}`)).text();
        const st = document.createElement('style');
        st.textContent = css.replace(/font-family:\s*'[^']+'/g, `font-family: '__pv_${f.family}'`);
        document.head.append(st);
      } else if (f.source === 'noonnu' || f.source === 'css') {
        await fonts.ensure(f, 400, sampleText(f));
      }
    } catch { /* 미리보기 실패는 무시 */ }
  }
}

let sampleTimer = 0;
function scheduleFontListSample() {
  if ($('font-sample').value.trim()) return;
  clearTimeout(sampleTimer);
  sampleTimer = setTimeout(renderFontList, 500);
}

function selectFont(id) {
  S.fontId = id;
  save();
  document.querySelectorAll('.font-item').forEach((el) => el.classList.toggle('active', el.dataset.id === id));
  const f = fonts.get(id);
  status(f ? `글꼴: ${f.label}` : '');
  scheduleRender();
}

function bindFontUi() {
  $('font-search').addEventListener('input', renderFontList);
  $('font-sample').addEventListener('input', () => { clearTimeout(sampleTimer); sampleTimer = setTimeout(renderFontList, 300); });
  $('font-filter').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    fontFilter = b.dataset.f;
    document.querySelectorAll('#font-filter .chip').forEach((c) => c.classList.toggle('active', c === b));
    renderFontList();
  });

  // 내 컴퓨터 폰트
  $('btn-system').addEventListener('click', async () => {
    if (fonts.canQueryLocal) {
      try {
        status('내 컴퓨터 폰트를 읽는 중…');
        const list = await fonts.loadSystem();
        const kr = list.filter((f) => f.korean).length;
        status(`내 컴퓨터 폰트 ${list.length}개를 불러왔습니다 (한글 지원 ${kr}개)`);
        setFilter('system');
        return;
      } catch (e) {
        status(e.message, true);
      }
    }
    const found = fonts.detectCommonSystem();
    $('sys-msg').textContent = (fonts.canQueryLocal ? '' : '이 브라우저는 폰트 목록 읽기(Local Font Access)를 지원하지 않습니다. ')
      + (found.length ? `자주 쓰는 한글 폰트 ${found.length}개를 찾아 추가했습니다. ` : '')
      + '다른 폰트는 이름을 직접 입력해 추가하세요.';
    $('sys-error').hidden = true;
    $('dlg-system').showModal();
    setFilter('system');
  });
  $('sys-add').addEventListener('click', () => {
    try {
      const f = fonts.addSystemByName($('sys-name').value);
      $('dlg-system').close();
      $('sys-name').value = '';
      selectFont(f.id);
      renderFontList();
    } catch (e) {
      $('sys-error').textContent = e.message;
      $('sys-error').hidden = false;
    }
  });

  // 파일 업로드
  $('btn-upload').addEventListener('click', () => $('file-font').click());
  $('file-font').addEventListener('change', async (e) => {
    let last = null;
    for (const file of e.target.files) {
      try {
        last = await fonts.addFile(file);
        status(`폰트 파일 추가: ${last.label}`);
      } catch (err) {
        status(`"${file.name}" 폰트를 읽을 수 없습니다: ${err.message || err}`, true);
      }
    }
    e.target.value = '';
    if (last) { setFilter('mine'); selectFont(last.id); }
  });
  // 파일 끌어다 놓기
  document.addEventListener('dragover', (e) => { if ([...e.dataTransfer.items].some((i) => i.kind === 'file')) e.preventDefault(); });
  document.addEventListener('drop', async (e) => {
    const files = [...e.dataTransfer.files].filter((f) => /\.(ttf|otf|woff2?)$/i.test(f.name));
    if (!files.length) return;
    e.preventDefault();
    let last = null;
    for (const file of files) {
      try { last = await fonts.addFile(file); } catch (err) { status(`"${file.name}": ${err.message || err}`, true); }
    }
    if (last) { setFilter('mine'); selectFont(last.id); status(`폰트 파일 ${files.length}개 추가`); }
  });

  // 웹폰트
  let wfMode = 'noonnu';
  $('btn-webfont').addEventListener('click', () => { $('wf-error').hidden = true; $('dlg-webfont').showModal(); });
  $('wf-mode').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    wfMode = b.dataset.v;
    $('wf-mode').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('[data-wf]').forEach((p) => { p.hidden = p.dataset.wf !== wfMode; });
  });
  $('wf-add').addEventListener('click', async () => {
    const btn = $('wf-add');
    btn.disabled = true;
    $('wf-error').hidden = true;
    try {
      const f = wfMode === 'google'
        ? await fonts.addGoogle($('wf-google').value)
        : await fonts.addCss($('wf-css').value, $('wf-label').value.trim());
      $('dlg-webfont').close();
      $('wf-css').value = ''; $('wf-label').value = ''; $('wf-google').value = '';
      setFilter('mine');
      selectFont(f.id);
      status(`웹폰트 추가: ${f.label}`);
    } catch (e) {
      $('wf-error').textContent = e.message || String(e);
      $('wf-error').hidden = false;
    } finally {
      btn.disabled = false;
    }
  });

  fonts.onchange = renderFontList;
}

function setFilter(f) {
  fontFilter = f;
  document.querySelectorAll('#font-filter .chip').forEach((c) => c.classList.toggle('active', c.dataset.f === f));
  renderFontList();
}

// --------------------------------------------------------------------------
// 프린터
// --------------------------------------------------------------------------
function setConn(state) {
  const b = $('conn-badge');
  b.className = 'badge ' + (state === 'on' ? 'on' : state === 'busy' ? 'busy' : 'off');
  b.textContent = state === 'on' ? '연결됨' : state === 'busy' ? '작업 중…' : '연결 안 됨';
  $('btn-connect').textContent = link ? '연결 끊기' : '프린터 연결';
}

async function connect() {
  if (link) {
    await link.close();
    link = null;
    setConn('off');
    log('연결 해제');
    return;
  }
  try {
    status('브라우저의 “직렬 포트” 선택 창에서 PT-P300BT(또는 블루투스 표준 직렬 COM 포트)를 고르세요. 블루투스 직렬 포트 방식이라 정상입니다.');
    const port = await SerialLink.choose();
    link = new SerialLink(port);
    await link.open();
    setConn('on');
    log('프린터 포트 열림');
    status('프린터에 연결되었습니다');
    try { await checkStatus(); } catch (e) { status(e.message, true); }
  } catch (e) {
    link = null;
    setConn('off');
    status(`연결 실패: ${e.message || e}`, true);
  }
}

async function checkStatus() {
  if (!link) throw new Error('먼저 프린터를 연결하세요');
  const st = await queryStatus(link, log);
  log(`모델 ${st.model} · 테이프 ${st.tapeWidth}mm ${st.mediaName} · ${st.power ?? ''} · 오류: ${st.errors.join(', ') || '없음'}`);
  const tw = st.tapeWidth === 4 ? 3.5 : st.tapeWidth;
  if ([12, 9, 6, 3.5].includes(tw) && tw !== S.tapeMm) {
    S.tapeMm = tw;
    save();
    document.querySelectorAll('.seg[data-name=tapeMm] button').forEach((b) => b.classList.toggle('active', Number(b.dataset.v) === tw));
    status(`장착된 테이프(${tw}mm)에 맞춰 라벨 폭을 바꿨습니다`);
    scheduleRender();
  } else {
    status(`프린터 준비됨 · 테이프 ${st.tapeWidth}mm`);
  }
  return st;
}

async function doPrint() {
  if (busy) return;
  if (!SerialLink.supported()) { status('이 브라우저에서는 인쇄할 수 없습니다. Chrome 또는 Edge를 사용하세요.', true); return; }
  if (!link) { await connect(); if (!link) return; }
  await render();
  if (!current) return;
  const raster = toRaster(current.bits);
  const copies = Math.max(1, Math.min(50, S.copies | 0));
  busy = true;
  $('btn-print').disabled = true;
  setConn('busy');
  const prog = document.querySelector('.progress');
  prog.hidden = false;
  try {
    for (let i = 0; i < copies; i++) {
      log(`인쇄 시작 ${i + 1}/${copies} (${current.width} 줄, ${dotsToMm(current.width).toFixed(1)}mm)`);
      status(`인쇄 중… ${i + 1}/${copies}`);
      await printRaster(link, raster, {
        compress: S.compress, chain: S.chain, marginDots: S.endMargin | 0,
      }, log, (p) => { $('progress-bar').style.width = `${((i + p) / copies) * 100}%`; });
    }
    status(`인쇄 완료 (${copies}장)`);
  } catch (e) {
    status(e.message || String(e), true);
  } finally {
    busy = false;
    $('btn-print').disabled = false;
    setConn(link ? 'on' : 'off');
    setTimeout(() => { prog.hidden = true; $('progress-bar').style.width = '0'; }, 1200);
  }
}

function savePng() {
  if (!current) return;
  const { bits, width: W, height: H } = current.bits;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  for (let p = 0; p < bits.length; p++) {
    const v = bits[p] ? 0 : 255;
    img.data.set([v, v, v, 255], p * 4);
  }
  ctx.putImageData(img, 0, 0);
  const a = document.createElement('a');
  a.download = `label-${(S.text.split('\n')[0] || 'label').slice(0, 20).replace(/[\\/:*?"<>|\s]+/g, '_')}.png`;
  a.href = c.toDataURL('image/png');
  a.click();
}

// --------------------------------------------------------------------------
// 시작
// --------------------------------------------------------------------------
async function main() {
  bindControls();
  bindFontUi();
  await fonts.init();
  if (!fonts.get(S.fontId)) S.fontId = DEFAULTS.fontId;
  renderFontList();
  render();

  $('btn-connect').addEventListener('click', connect);
  $('btn-print').addEventListener('click', doPrint);
  $('btn-png').addEventListener('click', savePng);
  $('btn-status').addEventListener('click', async () => {
    try { await checkStatus(); } catch (e) { status(e.message, true); }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'p') { e.preventDefault(); doPrint(); }
  });

  if (!SerialLink.supported()) {
    const b = $('banner');
    b.hidden = false;
    b.innerHTML = '이 브라우저는 <b>Web Serial</b>을 지원하지 않아 프린터로 바로 인쇄할 수 없습니다. 미리보기와 PNG 저장은 사용할 수 있어요. 인쇄하려면 <b>Chrome</b> 또는 <b>Edge</b>(PC·안드로이드)를 사용하세요.';
    $('btn-connect').disabled = true;
  } else {
    navigator.serial.addEventListener('disconnect', (e) => {
      if (link && e.target === link.port) { link = null; setConn('off'); status('프린터 연결이 끊어졌습니다', true); }
    });
  }
  window.__btprint = { S, fonts, render, get current() { return current; }, toRaster, printableDots };
}

main();
