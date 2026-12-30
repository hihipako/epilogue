/* Epilogue — 나만의 노트 만들기
   저장: 브라우저 IndexedDB (이 기기·이 브라우저에만 저장)
   PDF: html2canvas + jsPDF 로 바로 다운로드 (A4 가로, 페이지 링크 유지) / 인쇄도 가능 */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const p2 = n => String(n).padStart(2, '0');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ───────── 달력 데이터 ───────── */
const YEAR = 2027;
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
// 2027 대한민국 공휴일 (대체공휴일 포함)
const HOL = {
  '1-1': '신정',
  '2-6': '설날 연휴', '2-7': '설날', '2-8': '설날 연휴', '2-9': '대체공휴일',
  '3-1': '삼일절', '5-5': '어린이날', '5-13': '부처님오신날', '6-6': '현충일',
  '8-15': '광복절', '8-16': '대체공휴일',
  '9-14': '추석 연휴', '9-15': '추석', '9-16': '추석 연휴',
  '10-3': '개천절', '10-4': '대체공휴일', '10-9': '한글날', '10-11': '대체공휴일',
  '12-25': '성탄절', '12-27': '대체공휴일'
};
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayNo = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const back = (d, ws) => addDays(d, -((d.getDay() - ws + 7) % 7));
function weekStarts(ws) {
  const L = [], end = new Date(YEAR, 11, 31);
  for (let d = back(new Date(YEAR, 0, 1), ws); d <= end; d = addDays(d, 7)) L.push(d);
  return L;
}
const holName = (n, d) => n.s.holidays && d.getFullYear() === YEAR ? HOL[(d.getMonth() + 1) + '-' + d.getDate()] || '' : '';
const dayCls = (n, d) => (d.getDay() === 0 || holName(n, d)) ? 'red' : d.getDay() === 6 ? 'blue' : '';

/* ───────── 꾸미기 옵션 ───────── */
const FONTS = [
  ['Pretendard', '\'Pretendard Variable\',Pretendard,sans-serif', '깔끔한 기본'],
  ['Noto Sans KR', '\'Noto Sans KR\',sans-serif', '반듯한 고딕'],
  ['IBM Plex Sans KR', '\'IBM Plex Sans KR\',sans-serif', '모던 고딕'],
  ['Gowun Dodum', '\'Gowun Dodum\',sans-serif', '부드러운 돋움'],
  ['Noto Serif KR', '\'Noto Serif KR\',serif', '단정한 명조'],
  ['Nanum Myeongjo', '\'Nanum Myeongjo\',serif', '클래식 명조'],
  ['Gowun Batang', '\'Gowun Batang\',serif', '따뜻한 바탕'],
  ['Hahmlet', '\'Hahmlet\',serif', '개성 있는 명조'],
  ['Gaegu', '\'Gaegu\',cursive', '귀여운 손글씨'],
  ['Nanum Pen Script', '\'Nanum Pen Script\',cursive', '펜 손글씨']
];
const ACCENTS = ['#1f1f1f', '#4a4a48', '#2f4a7a', '#3f6b5a', '#8a5a44', '#b5475b', '#6b5b95', '#c08a2e'];
const PAPERS = ['#ffffff', '#fbfaf7', '#f7f4ee', '#f3f5f7', '#fdf6f6'];
const COVERS = ['#d9d4cc', '#1f1f1f', '#e8e2d6', '#c9d6df', '#d8e2d0', '#ecd5d1', '#2f4a7a', '#b5475b'];

function newNote() {
  return {
    id: uid(), template: 'year2027', title: 'Make your year 2027',
    created: Date.now(), updated: Date.now(),
    s: {
      font: 'Pretendard', accent: '#1f1f1f', paper: '#ffffff',
      cover: '#d9d4cc', side: '#ffffff', coverImg: null,
      holidays: true, weekStart: 1, tabs: true,
      calbg: '#ffffff', calImg: null, calop: 0.3, monthImg: {}, bgAll: false,
      free: { grid: 0, lined: 0, blank: 0 }
    },
    c: { 'cover-sub': 'Make your year', 'cover-title': '2027 다이어리', 'cover-name': '' },
    img: {}
  };
}

/* ───────── 저장소 (IndexedDB) ───────── */
const Store = (() => {
  let dbp = null; const mem = new Map();
  const open = () => dbp ??= new Promise(res => {
    try {
      const r = indexedDB.open('epilogue', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('notes', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch { res(null); }
  });
  const tx = async (mode, fn) => {
    const db = await open();
    if (!db) return fn(null);
    return new Promise((res, rej) => {
      const t = db.transaction('notes', mode), st = t.objectStore('notes');
      const q = fn(st);
      t.oncomplete = () => res(q?.result);
      t.onerror = () => rej(t.error);
    });
  };
  return {
    all: () => tx('readonly', st => st ? st.getAll() : { result: [...mem.values()] }).then(a => a || []),
    get: id => tx('readonly', st => st ? st.get(id) : { result: mem.get(id) }),
    put: n => tx('readwrite', st => st ? st.put(n) : (mem.set(n.id, n), null)),
    del: id => tx('readwrite', st => st ? st.delete(id) : (mem.delete(id), null))
  };
})();

/* ───────── 페이지 목록 ───────── */
function pageList(n) {
  const L = [{ id: 'cover', type: 'cover', label: '표지' }];
  for (let m = 1; m <= 12; m++) L.push({ id: 'm' + m, type: 'month', m, label: m + '월' });
  weekStarts(n.s.weekStart).forEach((d, i) => L.push({ id: 'w' + (i + 1), type: 'week', i, start: d, label: 'W' + (i + 1) }));
  const names = { grid: '모눈종이', lined: '줄 노트', blank: '무지' };
  for (const k of ['grid', 'lined', 'blank'])
    for (let j = 1; j <= (n.s.free[k] || 0); j++) L.push({ id: `f-${k}-${j}`, type: 'free', kind: k, label: `${names[k]} ${j}` });
  return L;
}

/* ───────── 페이지 그리기 ───────── */
const ed = (k, cls = '', ph = '') => `<div class="ce ${cls}" contenteditable="true" spellcheck="false" data-k="${k}" data-ph="${esc(ph)}"></div>`;

function tabs(n, on, firstFree) {
  if (!n.s.tabs) return '';
  let h = '<nav class="tabs">';
  for (let m = 1; m <= 12; m++) h += `<a href="#p-m${m}" class="${m === on ? 'on' : ''}">${MON[m - 1].slice(0, 3).toUpperCase()}</a>`;
  if (firstFree) h += `<a href="#p-${firstFree}" class="nt ${on === 'free' ? 'on' : ''}">NOTE</a>`;
  return h + '</nav>';
}
function bg(n, img) {
  return `<div class="bg">${img ? `<div class="bgi" style="background-image:url('${img}')"></div>` : ''}</div>`;
}
function coverHTML(n) {
  const img = n.s.coverImg ? `background-image:url('${n.s.coverImg}')` : '';
  return `<article class="page cover" id="p-cover">
    <div class="cl" style="${img}"></div>
    <div class="cr">
      <div class="cs">${ed('cover-sub', '', '부제목')}</div>
      <div class="ct">${ed('cover-title', '', '2027 다이어리')}</div>
      <div class="cn"><span>NAME</span>${ed('cover-name', '', '')}</div>
    </div>
    <div class="layer" data-p="cover"></div>
  </article>`;
}
function monthHTML(n, m, ctx) {
  const ws = n.s.weekStart, first = new Date(YEAR, m - 1, 1), last = new Date(YEAR, m, 0);
  const w0 = dayNo(ctx.weeks[0]);
  let head = '<span></span>';
  for (let i = 0; i < 7; i++) { const d = (ws + i) % 7; head += `<span class="${d === 0 ? 'sun' : d === 6 ? 'sat' : ''}">${WD[d]}</span>`; }
  let body = '', rows = 0;
  for (let r = back(first, ws); r <= last; r = addDays(r, 7)) {
    rows++;
    const wi = Math.floor((dayNo(r) - w0) / 7) + 1;
    body += `<a class="wk" href="#p-w${wi}">W${wi}</a>`;
    for (let i = 0; i < 7; i++) {
      const d = addDays(r, i);
      if (d.getMonth() !== m - 1) { body += `<div class="cell out"><div class="ch"><span class="dn">${d.getDate()}</span></div></div>`; continue; }
      body += `<div class="cell ${dayCls(n, d)}"><div class="ch"><span class="dn">${d.getDate()}</span><span class="hn">${holName(n, d)}</span><button class="addev" data-add="${ymd(d)}" aria-label="${m}월 ${d.getDate()}일 일정 추가">+</button></div><div class="evs" data-ev="${ymd(d)}"></div>${ed('c' + ymd(d))}</div>`;
    }
  }
  return `<article class="page month ${n.s.tabs ? '' : 'notabs'}" id="p-m${m}">
    ${bg(n, n.s.monthImg[m] || n.s.calImg)}
    <div class="in">
      <div class="mside">
        <div class="mnum">${p2(m)}</div>
        <div class="mname">${MON[m - 1]}</div>
        <div class="myr">${YEAR}</div>
        <div class="mbox"><span>GOALS</span>${ed('m' + m + '-goal', 'lines', '')}</div>
        <div class="mbox grow"><span>MEMO</span>${ed('m' + m + '-memo', 'lines', '')}</div>
      </div>
      <div class="cal"><div class="wh">${head}</div><div class="body" style="grid-template-rows:repeat(${rows},minmax(0,1fr))">${body}</div></div>
    </div>
    ${tabs(n, m, ctx.firstFree)}
    <div class="layer" data-p="m${m}"></div>
  </article>`;
}
function weekHTML(n, p, ctx) {
  const days = [...Array(7)].map((_, k) => addDays(p.start, k));
  const a = days[0], b = days[6];
  const fmt = d => (d.getFullYear() !== YEAR ? d.getFullYear() + '.' : '') + p2(d.getMonth() + 1) + '.' + p2(d.getDate());
  const months = [...new Set(days.filter(d => d.getFullYear() === YEAR).map(d => d.getMonth() + 1))];
  const thu = days.find(d => d.getDay() === 4);
  const on = thu.getFullYear() === YEAR ? thu.getMonth() + 1 : (thu.getFullYear() < YEAR ? 1 : 12);
  const boxes = days.map((d, k) => {
    const showM = k === 0 || d.getDate() === 1;
    return `<div class="day ${dayCls(n, d)}"><div class="dh"><b>${d.getDate()}</b><span>${WD[d.getDay()]}</span><em>${holName(n, d)}</em>${showM ? `<i>${d.getMonth() + 1}월</i>` : ''}<button class="addev" data-add="${ymd(d)}" aria-label="${d.getMonth() + 1}월 ${d.getDate()}일 일정 추가">+</button></div><div class="evs" data-ev="${ymd(d)}"></div>${ed('d' + ymd(d), 'lines')}</div>`;
  }).join('');
  const tint = n.s.bgAll ? bg(n, n.s.calImg) : '';
  return `<article class="page week ${n.s.tabs ? '' : 'notabs'}" id="p-${p.id}">
    ${tint}
    <div class="in">
      <div class="whd">
        <div class="wt"><b>WEEK ${p2(p.i + 1)}</b><span>${fmt(a)} — ${fmt(b)}</span></div>
        <div class="ml">${months.map(m => `<a href="#p-m${m}">${m}월</a>`).join('')}</div>
      </div>
      <div class="days">${boxes}<div class="day note"><div class="dh"><b>NOTES</b></div>${ed(p.id + '-note', 'lines')}</div></div>
    </div>
    ${tabs(n, on, ctx.firstFree)}
    <div class="layer" data-p="${p.id}"></div>
  </article>`;
}
function freeHTML(n, p, ctx) {
  const tint = n.s.bgAll ? bg(n, n.s.calImg) : '';
  const name = { grid: 'GRID', lined: 'LINED', blank: 'NOTE' }[p.kind];
  return `<article class="page free ${n.s.tabs ? '' : 'notabs'}" id="p-${p.id}">
    ${tint}
    <div class="in">
      <div class="fh"><span>${name}</span><span class="dt">DATE.&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;/&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;/</span></div>
      ${ed(p.id + '-t', 'paper ' + p.kind)}
    </div>
    ${tabs(n, 'free', ctx.firstFree)}
    <div class="layer" data-p="${p.id}"></div>
  </article>`;
}
function pageHTML(n, p, ctx) {
  if (p.type === 'cover') return coverHTML(n);
  if (p.type === 'month') return monthHTML(n, p.m, ctx);
  if (p.type === 'week') return weekHTML(n, p, ctx);
  return freeHTML(n, p, ctx);
}
// 두 색 섞기 (a를 t만큼, 나머지는 b)
function mix(a, b, t) {
  const h = c => { c = c.replace('#', ''); if (c.length === 3) c = [...c].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); };
  const A = h(a), B = h(b);
  return '#' + A.map((v, i) => Math.round(v * t + B[i] * (1 - t)).toString(16).padStart(2, '0')).join('');
}
function varsOf(n) {
  const f = FONTS.find(x => x[0] === n.s.font) || FONTS[0];
  return `--font:${f[1]};--tab:${mix(n.s.accent, n.s.paper, .07)};--accent:${n.s.accent};--paper:${n.s.paper};--cover:${n.s.cover};--side:${n.s.side};--calbg:${n.s.calbg};--calop:${n.s.calop}`;
}
function imgHTML(o) {
  return `<div class="pimg" data-i="${o.id}" style="left:${o.x}%;top:${o.y}%;width:${o.w}%"><img src="${o.src}" alt="" draggable="false"><button class="fw" title="맨 앞으로" aria-label="맨 앞으로">↑</button><button class="del" title="삭제" aria-label="사진 삭제">×</button><span class="rz"></span></div>`;
}
function fillContent(root, n) {
  for (const el of $$('[data-k]', root)) el.innerHTML = n.c[el.dataset.k] ?? '';
  for (const ly of $$('.layer', root)) ly.innerHTML = (n.img[ly.dataset.p] || []).map(imgHTML).join('');
  fillEvents(root, n);
}

/* ───────── 일정 (캘린더) ───────── */
const EVC = ['#2f6bff', '#d9473b', '#2e9d6a', '#e08a1e', '#8a5cc7', '#6f6f6b'];
const eventsOn = (n, k) => (n.ev || []).filter(e => k >= e.date && k <= (e.end || e.date))
  .sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title));
const chip = e => `<button class="evc" data-evid="${e.id}" style="--c:${e.color};--cb:${mix(e.color, '#ffffff', .14)};--cd:${mix(e.color, '#000000', .75)}" title="${esc((e.time ? e.time + ' ' : '') + e.title)}">${e.time ? `<b>${e.time}</b> ` : ''}${esc(e.title)}</button>`;
function fillEvents(root, n) {
  for (const box of $$('.evs', root)) box.innerHTML = eventsOn(n, box.dataset.ev).map(chip).join('');
}
const dlabel = k => { const [y, m, d] = k.split('-').map(Number); const dt = new Date(y, m - 1, d); return `${m}월 ${d}일 (${'일월화수목금토'[dt.getDay()]})`; };
function evDialog(e) {
  const isNew = !e.id;
  const v = { title: '', end: '', time: '', color: EVC[0], ...e };
  dialog(`<h3>${isNew ? '일정 추가' : '일정 수정'}</h3>
    <form id="evf" class="fld" style="gap:14px">
      <div class="fld"><label for="ev-t">일정</label><input id="ev-t" class="inp" maxlength="40" required value="${esc(v.title)}" placeholder="예: 친구 생일, 병원 예약"></div>
      <div class="row">
        <div class="fld" style="flex:1 1 150px"><label for="ev-d">날짜</label><input id="ev-d" class="inp" type="date" required min="2026-12-26" max="2028-01-08" value="${v.date}"></div>
        <div class="fld" style="flex:1 1 150px"><label for="ev-e">끝나는 날 (선택)</label><input id="ev-e" class="inp" type="date" min="2026-12-26" max="2028-01-08" value="${v.end || ''}"></div>
      </div>
      <div class="fld"><label for="ev-time">시간 (비우면 하루 종일)</label><input id="ev-time" class="inp" type="time" value="${v.time}"></div>
      <div class="fld"><span class="lab">색</span><div class="row" id="ev-c">${EVC.map(c => `<button type="button" class="sw ${c === v.color ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="색 ${c}"></button>`).join('')}</div></div>
      <div class="acts">${isNew ? '' : '<button type="button" class="btn danger" id="ev-del" style="margin-right:auto">삭제</button>'}<button type="button" class="btn" data-close>취소</button><button class="btn primary">저장</button></div>
    </form>`, (d, close) => {
    let color = v.color;
    $('#ev-c', d).onclick = x => {
      const b = x.target.closest('[data-c]'); if (!b) return;
      color = b.dataset.c;
      for (const sw of $$('#ev-c .sw', d)) sw.classList.toggle('on', sw === b);
    };
    $('#ev-del', d)?.addEventListener('click', () => { cur.ev = cur.ev.filter(x => x.id !== v.id); close(); evChanged(); toast('일정을 지웠어요'); });
    $('#evf', d).onsubmit = x => {
      x.preventDefault();
      const title = $('#ev-t', d).value.trim(), date = $('#ev-d', d).value;
      let end = $('#ev-e', d).value;
      if (!title || !date) return;
      if (end && end < date) { toast('끝나는 날이 시작 날보다 빨라요'); return; }
      if (end === date) end = '';
      const o = { id: v.id || uid(), title, date, end, time: $('#ev-time', d).value, color };
      cur.ev = (cur.ev || []).filter(q => q.id !== o.id).concat(o);
      close(); evChanged(); toast(isNew ? '일정을 넣었어요' : '일정을 고쳤어요');
    };
    setTimeout(() => $('#ev-t', d).focus(), 30);
  });
}
function evChanged() { fillEvents(pagesEl, cur); if (panelTab === 'ev') renderPanel(); touch(); }
function evPanel() {
  const L = [...(cur.ev || [])].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  let h = '<button class="btn primary" data-evnew>+ 일정 추가</button><p class="hint">달력 칸이나 주간 날짜 옆의 <b>+</b>를 눌러도 일정을 넣을 수 있어요. 일정은 월간 달력과 주간 페이지에 함께 나오고 PDF에도 인쇄돼요.</p>';
  if (!L.length) return h + '<div class="evempty">아직 일정이 없어요</div>';
  h += '<div class="evlist">';
  let last = 0;
  for (const e of L) {
    const y = +e.date.slice(0, 4), m = +e.date.slice(5, 7), key = y * 100 + m;
    if (key !== last) { h += `<h4 class="evm">${y !== YEAR ? y + '년 ' : ''}${m}월</h4>`; last = key; }
    h += `<button class="evrow" data-evid="${e.id}"><i style="background:${e.color}"></i><span><b>${esc(e.title)}</b><small>${dlabel(e.date)}${e.end ? ' ~ ' + dlabel(e.end) : ''}${e.time ? ' · ' + e.time : ''}</small></span></button>`;
  }
  return h + '</div>';
}

// 갤러리·홈용 작은 표지 미리보기
function miniCover(n, box, html = coverHTML(n)) {
  box.innerHTML = `<div class="mini" style="${varsOf(n)}">${html}</div>`;
  const mini = box.firstChild, page = mini.firstElementChild;
  fillContent(mini, n);
  for (const e of $$('[contenteditable]', mini)) e.removeAttribute('contenteditable');
  page.removeAttribute('id');
  const fit = () => { const w = mini.clientWidth; if (w) page.style.transform = `scale(${w / page.offsetWidth})`; };
  fit(); new ResizeObserver(fit).observe(mini);
}

/* ───────── 이미지 불러오기 (자동 축소) ───────── */
const fileIn = $('#file');
function pick(accept, multiple = false) {
  return new Promise(res => {
    fileIn.value = ''; fileIn.accept = accept; fileIn.multiple = multiple;
    fileIn.onchange = () => res([...fileIn.files]);
    fileIn.click();
  });
}
function readImg(file, max = 2000) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error('이미지를 읽을 수 없어요'));
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const alpha = /png|gif|webp|svg/.test(file.type);
        res({ src: c.toDataURL(alpha ? 'image/png' : 'image/jpeg', .9), w: c.width, h: c.height });
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function pickImage(max) {
  const [f] = await pick('image/*');
  if (!f) return null;
  try { return await readImg(f, max); } catch (e) { toast(e.message || '이미지를 불러오지 못했어요'); return null; }
}

/* ───────── 알림 · 대화상자 ───────── */
let tt;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); }
const modal = $('#modal');
function dialog(html, bind) {
  modal.innerHTML = `<div class="dlg" role="dialog" aria-modal="true">${html}</div>`;
  modal.hidden = false;
  const close = () => { modal.hidden = true; modal.innerHTML = ''; };
  modal.onclick = e => { if (e.target === modal || e.target.closest('[data-close]')) close(); };
  bind?.(modal.firstChild, close);
  modal.querySelector('button')?.focus();
}
function confirmBox(title, msg, okLabel, onOk) {
  dialog(`<h3>${esc(title)}</h3><p>${esc(msg)}</p><div class="acts"><button class="btn" data-close>취소</button><button class="btn primary danger-ok" id="ok">${esc(okLabel)}</button></div>`,
    (d, close) => { $('#ok', d).onclick = () => { close(); onOk(); }; });
}
addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) { modal.hidden = true; modal.innerHTML = ''; } });

/* ───────── 라우터 ───────── */
const views = { home: $('#v-home'), gallery: $('#v-gallery'), editor: $('#v-editor') };
function show(v) {
  for (const k in views) views[k].hidden = k !== v;
  document.body.classList.toggle('editing', v === 'editor');
  for (const a of $$('[data-nav]')) a.classList.toggle('on', a.dataset.nav === v);
}
async function route() {
  const h = location.hash.slice(1);
  if (h.startsWith('p-')) return;              // 페이지 내부 링크
  if (cur && !h.startsWith('edit-')) { await flush(); cur = null; }
  if (h.startsWith('edit-')) {
    const n = await Store.get(h.slice(5));
    if (!n) { toast('노트를 찾을 수 없어요'); location.hash = 'gallery'; return; }
    show('editor'); openEditor(n);
  } else if (h === 'gallery') { show('gallery'); renderGallery(); scrollTo(0, 0); }
  else {
    show('home');
    if (h === 'start') $('#start').scrollIntoView();
    else scrollTo(0, 0);
  }
}
addEventListener('hashchange', route);

async function createNote() {
  const n = newNote();
  await Store.put(n);
  location.hash = 'edit-' + n.id;
}
$('#hero-start').onclick = e => { e.preventDefault(); createNote(); };
$('#tpl-make').onclick = createNote;

/* ───────── 갤러리 ───────── */
const fmtDate = t => { const d = new Date(t); return `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
async function renderGallery() {
  const list = (await Store.all()).sort((a, b) => b.updated - a.updated);
  const g = $('#g-list');
  if (!list.length) {
    g.innerHTML = `<div class="empty"><p>아직 만든 노트가 없어요.</p><a href="#start" class="btn primary">첫 노트 만들기</a></div>`;
    return;
  }
  g.innerHTML = list.map(n => `<article class="card" data-id="${esc(n.id)}">
    <div class="thumb" data-act="open" role="button" tabindex="0" aria-label="${esc(n.title)} 열기"></div>
    <div><h3>${esc(n.title)}</h3><div class="meta">Make your year 2027 · 수정 ${fmtDate(n.updated)}</div></div>
    <div class="acts">
      <button class="btn sm" data-act="open">편집</button>
      <button class="btn sm" data-act="copy">복제</button>
      <button class="btn sm" data-act="backup">백업 저장</button>
      <button class="btn sm danger" data-act="del">삭제</button>
    </div></article>`).join('');
  for (const c of $$('.card', g)) miniCover(list.find(n => n.id === c.dataset.id), $('.thumb', c));
}
$('#g-list').addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = b.closest('.card').dataset.id, n = await Store.get(id);
  if (!n) return;
  const act = b.dataset.act;
  if (act === 'open') location.hash = 'edit-' + id;
  if (act === 'copy') { const c = structuredClone(n); c.id = uid(); c.title = n.title + ' (복사본)'; c.created = c.updated = Date.now(); await Store.put(c); renderGallery(); toast('복제했어요'); }
  if (act === 'backup') downloadBackup(n);
  if (act === 'del') confirmBox('노트를 삭제할까요?', `"${n.title}"을(를) 지우면 되돌릴 수 없어요. 필요하면 먼저 백업 저장을 해 두세요.`, '삭제', async () => { await Store.del(id); renderGallery(); toast('삭제했어요'); });
});
$('#g-list').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.thumb')) e.target.click(); });
function downloadBackup(n) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(n)], { type: 'application/json' }));
  a.download = `epilogue-${n.title.replace(/[\\/:*?"<>|]/g, '_')}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('백업 파일을 저장했어요');
}
$('#g-import').onclick = async () => {
  const [f] = await pick('.json,application/json');
  if (!f) return;
  try {
    const n = JSON.parse(await f.text());
    if (n.template !== 'year2027' || !n.s || !n.c) throw 0;
    const base = newNote();
    n.s = { ...base.s, ...n.s, free: { ...base.s.free, ...n.s.free } };
    n.img ||= {}; n.ev ||= [];
    if (await Store.get(n.id)) n.id = uid();
    n.updated = Date.now();
    await Store.put(n); renderGallery(); toast('노트를 불러왔어요');
  } catch { toast('Epilogue 백업 파일이 아니에요'); }
};

/* ───────── 편집기 ───────── */
let cur = null, pages = [], saveT = null, dirty = false, zoom = null, panelTab = 'cover';
const pagesEl = $('#pages'), stage = $('#stage');

function openEditor(n) {
  cur = n; dirty = false; n.ev ||= [];
  $('#e-title').value = n.title;
  status('저장됨');
  renderPages(); renderPanel();
  stage.scrollTop = 0;
  requestAnimationFrame(() => setZoom(zoom ?? 'fit'));
}
function status(t) { $('#e-status').textContent = t; }
function applyVars() { pagesEl.setAttribute('style', varsOf(cur) + `;--z:${zoomVal()}`); }

function renderPages() {
  pages = pageList(cur);
  const ctx = { weeks: weekStarts(cur.s.weekStart), firstFree: pages.find(p => p.type === 'free')?.id };
  pagesEl.innerHTML = pages.map(p => `<section class="pwrap" data-id="${p.id}" data-type="${p.type}">
      <div class="phead"><b>${p.label}</b><button class="btn" data-addimg="${p.id}">사진 추가</button></div>
      <div class="pbox">${pageHTML(cur, p, ctx)}</div></section>`).join('');
  fillContent(pagesEl, cur);
  applyVars();
  renderNav();
}
function renderNav() {
  const g = t => pages.filter(p => p.type === t);
  const a = p => `<a href="#p-${p.id}" data-go="${p.id}">${p.label}</a>`;
  const free = g('free');
  $('#e-nav').innerHTML = `${a(pages[0])}<h4>월간</h4>${g('month').map(a).join('')}
    <h4>주간</h4><div class="wks">${g('week').map(p => `<a href="#p-${p.id}" data-go="${p.id}">${p.i + 1}</a>`).join('')}</div>
    ${free.length ? `<h4>자유 페이지</h4>${free.map(a).join('')}` : ''}`;
  watchVisible();
}
let io;
function watchVisible() {
  io?.disconnect();
  io = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) {
      for (const x of $$('#e-nav a.on')) x.classList.remove('on');
      const l = $(`#e-nav [data-go="${e.target.dataset.id}"]`);
      l?.classList.add('on'); l?.scrollIntoView({ block: 'nearest' });
    }
  }, { root: stage, rootMargin: '-45% 0px -50% 0px' });
  for (const w of $$('.pwrap', pagesEl)) io.observe(w);
}
function goPage(id) { $(`.pwrap[data-id="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#p-"]');
  if (!a || !cur) return;
  e.preventDefault(); goPage(a.getAttribute('href').slice(3));
});

/* 확대/축소 */
const PAGE_W = 297 * 96 / 25.4;
function zoomVal() { return typeof zoom === 'number' ? zoom : fitZoom(); }
function fitZoom() { return Math.max(.25, Math.min(1.25, (stage.clientWidth - 48) / PAGE_W)); }
function setZoom(z) { zoom = z; applyVars(); }
$('#z-in').onclick = () => setZoom(Math.min(2, +(zoomVal() + .1).toFixed(2)));
$('#z-out').onclick = () => setZoom(Math.max(.25, +(zoomVal() - .1).toFixed(2)));
$('#z-fit').onclick = () => setZoom('fit');
new ResizeObserver(() => { if (cur && zoom === 'fit') applyVars(); }).observe(stage);

/* 저장 */
function touch() {
  dirty = true; status('저장 중…');
  clearTimeout(saveT); saveT = setTimeout(flush, 700);
}
async function flush() {
  clearTimeout(saveT);
  if (!cur || !dirty) return;
  cur.updated = Date.now(); dirty = false;
  try { await Store.put(cur); status('저장됨 · ' + fmtDate(cur.updated).slice(11)); }
  catch (e) { dirty = true; status('저장 실패'); toast('저장하지 못했어요. 사진 용량이 너무 클 수 있어요.'); }
}
$('#e-save').onclick = async () => { dirty = true; await flush(); if (!dirty) toast('갤러리에 저장했어요'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
addEventListener('beforeunload', e => { if (dirty) { flush(); e.preventDefault(); } });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && cur) { e.preventDefault(); $('#e-save').click(); } });

$('#e-hol').onclick = () => { setS('holidays', !cur.s.holidays); toast('공휴일 표시를 ' + (cur.s.holidays ? '켰어요' : '껐어요')); };
$('#e-title').addEventListener('input', e => { cur.title = e.target.value.trim() || 'Make your year 2027'; touch(); });

/* 페이지에 글쓰기 */
pagesEl.addEventListener('input', e => {
  const el = e.target.closest('[data-k]'); if (!el) return;
  const h = el.innerHTML;
  cur.c[el.dataset.k] = (h === '<br>' ? '' : h);
  if (h === '<br>') el.innerHTML = '';
  touch();
});
pagesEl.addEventListener('paste', e => {   // 서식 없이 붙여넣기
  if (!e.target.closest('[data-k]')) return;
  const t = e.clipboardData?.getData('text/plain');
  if (t == null) return;
  e.preventDefault();
  document.execCommand('insertText', false, t);
});

/* 페이지에 사진 넣기 · 옮기기 · 크기 */
pagesEl.addEventListener('click', async e => {
  const ad = e.target.closest('[data-add]');
  if (ad) { evDialog({ date: ad.dataset.add }); return; }
  const ch = e.target.closest('.evc');
  if (ch) { const ev = cur.ev.find(x => x.id === ch.dataset.evid); if (ev) evDialog(ev); return; }
  const add = e.target.closest('[data-addimg]');
  if (add) {
    const r = await pickImage(2000); if (!r) return;
    const pid = add.dataset.addimg, w = 30, ar = r.h / r.w;
    const hPct = w * ar * 297 / 210;
    const o = { id: uid(), src: r.src, x: 50 - w / 2, y: Math.max(2, 50 - hPct / 2), w };
    (cur.img[pid] ||= []).push(o);
    const ly = $(`.layer[data-p="${pid}"]`, pagesEl);
    ly.insertAdjacentHTML('beforeend', imgHTML(o));
    select(ly.lastElementChild); touch();
    toast('사진을 끌어서 옮기고, 모서리 점으로 크기를 바꿔요');
    return;
  }
  const im = e.target.closest('.pimg');
  if (im && e.target.closest('.del')) {
    const pid = im.parentElement.dataset.p;
    cur.img[pid] = cur.img[pid].filter(o => o.id !== im.dataset.i);
    im.remove(); touch(); return;
  }
  if (im && e.target.closest('.fw')) {
    const pid = im.parentElement.dataset.p, L = cur.img[pid], i = L.findIndex(o => o.id === im.dataset.i);
    L.push(...L.splice(i, 1)); im.parentElement.append(im); touch(); return;
  }
});
function select(el) {
  for (const x of $$('.pimg.sel', pagesEl)) if (x !== el) x.classList.remove('sel');
  el?.classList.add('sel');
}
pagesEl.addEventListener('pointerdown', e => {
  const el = e.target.closest('.pimg');
  if (!el) { select(null); return; }
  if (e.target.closest('button')) return;
  select(el);
  const pid = el.parentElement.dataset.p, o = cur.img[pid].find(x => x.id === el.dataset.i);
  const r = el.closest('.page').getBoundingClientRect();
  const sx = e.clientX, sy = e.clientY, { x: ox, y: oy, w: ow } = o;
  const rz = e.target.classList.contains('rz');
  e.preventDefault();
  el.setPointerCapture(e.pointerId);
  const mv = ev => {
    const dx = (ev.clientX - sx) / r.width * 100, dy = (ev.clientY - sy) / r.height * 100;
    if (rz) o.w = Math.max(4, Math.min(140, ow + dx));
    else { o.x = Math.max(-o.w + 5, Math.min(95, ox + dx)); o.y = Math.max(-20, Math.min(95, oy + dy)); }
    el.style.left = o.x + '%'; el.style.top = o.y + '%'; el.style.width = o.w + '%';
  };
  const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); if (o.x !== ox || o.y !== oy || o.w !== ow) touch(); };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
});
addEventListener('keydown', e => {
  const el = $('.pimg.sel', pagesEl);
  if (el && (e.key === 'Delete' || e.key === 'Backspace') && !e.target.closest('[contenteditable],input')) { e.preventDefault(); $('.del', el).click(); }
});

/* ───────── 꾸미기 패널 ───────── */
const panel = $('#e-panel-box');
$('#e-panel').onclick = () => panel.classList.toggle('open');
const swatches = (list, key) => list.map(c => `<button class="sw ${cur.s[key] === c ? 'on' : ''}" style="background:${c}" data-sw="${key}" data-v="${c}" aria-label="${c}"></button>`).join('')
  + `<input type="color" data-s="${key}" value="${cur.s[key]}" aria-label="직접 고르기">`;
const imgSlot = (key, label, val, m) => `<div class="imgpick ${val ? 'has' : ''}" data-img="${key}" ${m ? `data-m="${m}"` : ''} role="button" tabindex="0" style="${val ? `background-image:url('${val}')` : ''}">${label}${val ? `<button class="x" data-rm="${key}" ${m ? `data-m="${m}"` : ''} aria-label="사진 빼기">×</button>` : ''}</div>`;
const toggle = (key, label) => `<label class="toggle">${label}<input type="checkbox" data-s="${key}" ${cur.s[key] ? 'checked' : ''}></label>`;
const stepper = (k, label) => `<div class="step"><span>${label}</span><div class="ctl"><button data-st="${k}" data-d="-1" aria-label="${label} 줄이기">−</button><input type="number" min="0" max="60" data-s="free.${k}" value="${cur.s.free[k]}" aria-label="${label} 장 수"><button data-st="${k}" data-d="1" aria-label="${label} 늘리기">+</button></div></div>`;

function renderPanel() {
  const s = cur.s;
  const T = {
    cover: `
      <div class="fld"><span class="lab">메인 이미지 (왼쪽)</span>${imgSlot('coverImg', '사진 고르기', s.coverImg)}<small>사진을 넣지 않으면 아래 색이 단색 배경이 돼요.</small></div>
      <div class="fld"><span class="lab">왼쪽 배경색</span><div class="row">${swatches(COVERS, 'cover')}</div></div>
      <div class="fld"><span class="lab">오른쪽 배경색</span><div class="row">${swatches(PAPERS, 'side')}</div></div>
      <p class="hint">표지의 "2027 다이어리", 부제목, 이름은 페이지에서 눌러 바로 고칠 수 있어요.</p>`,
    cal: `
      <div class="fld">${toggle('holidays', '공휴일 표시')}${toggle('tabs', '인덱스 탭 (굿노트에서 누르면 이동)')}</div>
      <div class="fld"><span class="lab">한 주의 시작</span><div class="seg"><button data-ws="1" class="${s.weekStart === 1 ? 'on' : ''}">월요일</button><button data-ws="0" class="${s.weekStart === 0 ? 'on' : ''}">일요일</button></div></div>
      <div class="fld"><span class="lab">달력 배경색</span><div class="row">${swatches(PAPERS.concat(['#eef1ec', '#f1eef6']), 'calbg')}</div></div>
      <div class="fld"><span class="lab">달력 배경 사진 (전체)</span>${imgSlot('calImg', '사진 고르기', s.calImg)}</div>
      <div class="fld"><span class="lab">사진 진하기</span><input type="range" min="0.05" max="1" step="0.05" data-s="calop" value="${s.calop}" aria-label="배경 사진 진하기"></div>
      <div class="fld"><span class="lab">달마다 다른 배경 사진</span><div class="mgrid">${[...Array(12)].map((_, i) => imgSlot('monthImg', (i + 1) + '월', s.monthImg[i + 1], i + 1)).join('')}</div><small>달마다 사진을 넣으면 전체 사진 대신 그 사진이 쓰여요.</small></div>
      <div class="fld">${toggle('bgAll', '주간·자유 페이지에도 배경 적용')}</div>`,
    ev: evPanel(),
    page: `
      <div class="fld"><div class="step"><span>표지</span><span class="lock">필수 · 1장</span></div>
        <div class="step"><span>월별 달력</span><span class="lock">필수 · 12장</span></div>
        <div class="step"><span>주간 다이어리</span><span class="lock">필수 · ${pages.filter(p => p.type === 'week').length}장</span></div></div>
      <div class="fld"><span class="lab">자유 페이지 (선택)</span>${stepper('grid', '모눈종이')}${stepper('lined', '줄 노트')}${stepper('blank', '무지')}<small>자유 페이지는 다이어리 맨 뒤에 붙어요. 지금 모두 ${pages.length}장이에요.</small></div>`,
    style: `
      <div class="fld"><span class="lab">글꼴</span><div class="fonts">${FONTS.map(f => `<button data-font="${f[0]}" class="${s.font === f[0] ? 'on' : ''}" style="font-family:${f[1].replace(/"/g, "'")}">2027 다이어리 <small>${f[0]} · ${f[2]}</small></button>`).join('')}</div></div>
      <div class="fld"><span class="lab">포인트 색</span><div class="row">${swatches(ACCENTS, 'accent')}</div></div>
      <div class="fld"><span class="lab">종이 색</span><div class="row">${swatches(PAPERS, 'paper')}</div></div>`
  };
  const names = { cover: '표지', cal: '달력', ev: '일정', page: '페이지', style: '글꼴·색' };
  const hb = $('#e-hol'); hb.textContent = '공휴일 ' + (s.holidays ? 'ON' : 'OFF'); hb.classList.toggle('on', s.holidays); hb.setAttribute('aria-pressed', s.holidays);
  panel.innerHTML = `<div class="ptabs">${Object.keys(T).map(k => `<button data-tab="${k}" class="${panelTab === k ? 'on' : ''}">${names[k]}</button>`).join('')}</div><div class="pbody">${T[panelTab]}</div>`;
}
const LIVE = ['accent', 'paper', 'cover', 'side', 'calbg', 'calop', 'font'];
function setS(key, v, rerenderPanel = true) {
  if (key.startsWith('free.')) cur.s.free[key.slice(5)] = Math.max(0, Math.min(60, v | 0));
  else cur.s[key] = v;
  if (LIVE.includes(key)) applyVars();
  else { const y = stage.scrollTop; renderPages(); stage.scrollTop = y; }
  if (rerenderPanel) renderPanel();
  touch();
}
panel.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-evnew]')) { evDialog({ date: '2027-01-01' }); return; }
  const er = t.closest('.evrow');
  if (er) { const ev = cur.ev.find(x => x.id === er.dataset.evid); if (ev) { goPage('m' + (ev.date.startsWith(String(YEAR)) ? +ev.date.slice(5, 7) : (ev.date < String(YEAR) ? 1 : 12))); evDialog(ev); } return; }
  const tab = t.closest('[data-tab]'); if (tab) { panelTab = tab.dataset.tab; renderPanel(); return; }
  const rm = t.closest('[data-rm]');
  if (rm) { e.stopPropagation(); if (rm.dataset.m) { delete cur.s.monthImg[rm.dataset.m]; setS('monthImg', cur.s.monthImg); } else setS(rm.dataset.rm, null); return; }
  const slot = t.closest('[data-img]');
  if (slot) {
    const r = await pickImage(2400); if (!r) return;
    if (slot.dataset.m) { cur.s.monthImg[slot.dataset.m] = r.src; setS('monthImg', cur.s.monthImg); }
    else setS(slot.dataset.img, r.src);
    return;
  }
  const sw = t.closest('[data-sw]'); if (sw) { setS(sw.dataset.sw, sw.dataset.v); return; }
  const f = t.closest('[data-font]'); if (f) { setS('font', f.dataset.font); return; }
  const ws = t.closest('[data-ws]'); if (ws) { setS('weekStart', +ws.dataset.ws); return; }
  const st = t.closest('[data-st]'); if (st) { setS('free.' + st.dataset.st, (cur.s.free[st.dataset.st] || 0) + +st.dataset.d); return; }
});
panel.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-img]')) e.target.click(); });
panel.addEventListener('input', e => {
  const k = e.target.dataset.s; if (!k) return;
  if (e.target.type === 'color' || e.target.type === 'range') setS(k, e.target.type === 'range' ? +e.target.value : e.target.value, false);
});
panel.addEventListener('change', e => {
  const k = e.target.dataset.s; if (!k) return;
  if (e.target.type === 'checkbox') setS(k, e.target.checked);
  else if (e.target.type === 'number') setS(k, +e.target.value);
  else renderPanel();
});

/* ───────── PDF · 인쇄 ───────── */
$('#e-pdf').onclick = () => {
  const opt = m => [...Array(12)].map((_, i) => `<option value="${i + 1}" ${i + 1 === m ? 'selected' : ''}>${i + 1}월</option>`).join('');
  const hasFree = pages.some(p => p.type === 'free');
  dialog(`<h3>PDF 다운로드 · 인쇄</h3>
    <div class="fld">
      <label class="toggle">표지<input type="checkbox" id="pr-cover" checked></label>
      <label class="toggle">월별 달력<input type="checkbox" id="pr-month" checked></label>
      <label class="toggle">주간 다이어리<input type="checkbox" id="pr-week" checked></label>
      ${hasFree ? '<label class="toggle">자유 페이지<input type="checkbox" id="pr-free" checked></label>' : ''}
      <div class="row"><span style="font-size:15px">기간</span><select id="pr-a" aria-label="시작 월">${opt(1)}</select> ~ <select id="pr-b" aria-label="끝 월">${opt(12)}</select></div>
    </div>
    <div class="fld"><span class="lab">화질</span><div class="seg" id="pr-q"><button data-q="1.6" class="on">보통 (빠름)</button><button data-q="2.5">높음 (인쇄용)</button></div>
      <small>PDF 안의 월 탭과 날짜를 누르면 해당 페이지로 이동해요. 굿노트에서도 돼요.</small></div>
    <div class="acts"><button class="btn" id="pr-print" style="margin-right:auto">인쇄하기</button><button class="btn" data-close>취소</button><button class="btn primary" id="pr-go">PDF 다운로드</button></div>`,
    (d, close) => {
      let q = 1.6;
      $('#pr-q', d).onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; q = +b.dataset.q; for (const x of $$('#pr-q button', d)) x.classList.toggle('on', x === b); };
      const chosen = () => {
        const inc = { cover: $('#pr-cover', d).checked, month: $('#pr-month', d).checked, week: $('#pr-week', d).checked, free: $('#pr-free', d)?.checked ?? true };
        let a = +$('#pr-a', d).value, b = +$('#pr-b', d).value; if (a > b) [a, b] = [b, a];
        return pages.filter(p => {
          let on = inc[p.type];
          if (p.type === 'month') on &&= p.m >= a && p.m <= b;
          if (p.type === 'week') {
            const days = [...Array(7)].map((_, k) => addDays(p.start, k));
            on &&= days.some(x => x.getFullYear() === YEAR && x.getMonth() + 1 >= a && x.getMonth() + 1 <= b) || (a === 1 && days[0].getFullYear() < YEAR);
          }
          return on;
        });
      };
      $('#pr-go', d).onclick = async () => {
        const list = chosen();
        if (!list.length) { toast('넣을 페이지를 하나 이상 골라 주세요'); return; }
        close(); select(null); document.activeElement?.blur();
        await flush();
        exportPDF(list, q);
      };
      $('#pr-print', d).onclick = async () => {
        const list = chosen();
        if (!list.length) { toast('넣을 페이지를 하나 이상 골라 주세요'); return; }
        const ids = new Set(list.map(p => p.id));
        for (const p of pages) $(`.pwrap[data-id="${p.id}"]`, pagesEl).classList.toggle('noprint', !ids.has(p.id));
        close(); select(null); document.activeElement?.blur();
        await flush();
        try { await document.fonts.ready; } catch {}
        setTimeout(() => window.print(), 60);
      };
    });
};

/* PDF 파일 바로 만들기: 페이지마다 그림으로 바꿔 넣고, 탭·날짜 링크를 다시 붙임 */
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];
const loadScript = src => new Promise((res, rej) => {
  if ($(`script[src="${src}"]`)) return res();
  const s = document.createElement('script');
  s.src = src; s.onload = res; s.onerror = () => rej(new Error('인터넷 연결을 확인해 주세요'));
  document.head.append(s);
});
async function exportPDF(list, scale) {
  let stop = false;
  dialog(`<h3>PDF 만드는 중</h3><p id="px-t">준비하고 있어요…</p><div class="bar"><i id="px-b"></i></div>
    <div class="acts"><button class="btn" id="px-c">취소</button></div>`, (d, close) => { $('#px-c', d).onclick = () => { stop = true; close(); }; });
  modal.onclick = null;
  const t = $('#px-t'), bar = $('#px-b');
  const box = document.createElement('div');
  box.className = 'sheets exporting';
  box.setAttribute('style', varsOf(cur) + ';position:fixed;left:0;top:0;z-index:-1;width:297mm;height:210mm;pointer-events:none');
  document.body.append(box);
  try {
    for (const src of LIBS) await loadScript(src);
    try { await document.fonts.ready; } catch {}
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    const num = new Map(list.map((p, i) => [p.id, i + 1]));
    for (let i = 0; i < list.length; i++) {
      if (stop) break;
      t.textContent = `${i + 1} / ${list.length}쪽 만드는 중 · ${list[i].label}`;
      bar.style.width = (i / list.length * 100) + '%';
      const page = $('#p-' + list[i].id, pagesEl).cloneNode(true);
      page.removeAttribute('id');
      box.replaceChildren(page);
      const canvas = await html2canvas(page, { scale, backgroundColor: cur.s.paper, logging: false, useCORS: true });
      if (stop) break;
      if (i) pdf.addPage('a4', 'landscape');
      pdf.addImage(canvas.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
      const pr = page.getBoundingClientRect(), k = 297 / pr.width;
      for (const a of $$('a[href^="#p-"]', page)) {
        const to = num.get(a.getAttribute('href').slice(3));
        if (!to) continue;
        const r = a.getBoundingClientRect();
        pdf.link((r.left - pr.left) * k, (r.top - pr.top) * k, r.width * k, r.height * k, { pageNumber: to });
      }
      await new Promise(r => setTimeout(r));
    }
    if (!stop) {
      bar.style.width = '100%'; t.textContent = '파일을 저장하고 있어요…';
      pdf.save((cur.title || 'Epilogue').replace(/[\\/:*?"<>|]/g, '_') + '.pdf');
      modal.hidden = true; modal.innerHTML = '';
      toast('PDF 파일을 다운로드했어요');
    }
  } catch (e) {
    console.error(e);
    modal.hidden = true; modal.innerHTML = '';
    toast('PDF를 만들지 못했어요. ' + (e.message || ''));
  } finally { box.remove(); }
}
addEventListener('afterprint', () => { for (const w of $$('.pwrap.noprint', pagesEl)) w.classList.remove('noprint'); });

/* ───────── 시작 ───────── */
{
  const demo = newNote();
  miniCover(demo, $('#tpl-prev'));
  // 홈 대표 이미지: 월간 달력 위에 표지를 겹쳐 보여 줌
  const art = newNote(); art.s.cover = '#2f4a7a'; art.s.accent = '#2f4a7a'; art.s.font = 'Gowun Batang';
  art.c['cover-name'] = 'Epilogue';
  art.c['c2027-01-01'] = '새해 첫날'; art.c['m1-goal'] = '매일 한 줄 쓰기';
  const ha = $('#hero-art');
  ha.innerHTML = '<div class="ha-back"></div><div class="ha-front"></div>';
  miniCover(art, $('.ha-back', ha), monthHTML(art, 1, { weeks: weekStarts(1) }));
  miniCover(art, $('.ha-front', ha));
}
route();
}
