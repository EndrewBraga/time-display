'use strict';

const VERSION = 'v16';
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// ---- Ajustes (salvos no aparelho) ----
const FONTS = {
  inter: { label: 'Inter', stack: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  orbitron: { label: 'Orbitron', stack: "'Orbitron', 'Inter', sans-serif" },
  oswald: { label: 'Oswald', stack: "'Oswald', 'Inter', sans-serif" },
  mono: { label: 'JetBrains Mono', stack: "'JetBrains Mono', ui-monospace, monospace" },
};
const DEFAULTS = {
  showDate: true, showWeather: true, showDetails: true, showSeconds: false, hour12: false,
  timeColor: '#f5f5f5', textColor: '#8a8a8a',
  font: 'inter', weight: 200, layout: 'auto', size: 100, brightness: 100, burnIn: true,
};
const COLORS = ['#f5f5f5', '#ffb347', '#4dd0e1', '#7cff9e', '#ff6b9a', '#ff5252', '#b39dff'];
const TEXT_COLORS = ['#8a8a8a', '#c9c9c9', ...COLORS.slice(1)];
const clamp = (v, lo, hi, fallback) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);

// Aceita só valores válidos: dados antigos ou corrompidos no localStorage não quebram o app.
function sanitize(raw) {
  const s = { ...DEFAULTS, ...(raw && typeof raw === 'object' ? raw : {}) };
  for (const k of ['showDate', 'showWeather', 'showDetails', 'showSeconds', 'hour12', 'burnIn']) s[k] = s[k] === true;
  for (const k of ['timeColor', 'textColor']) if (!/^#[0-9a-f]{6}$/i.test(s[k])) s[k] = DEFAULTS[k];
  if (!FONTS[s.font]) s.font = DEFAULTS.font;
  if (![200, 400, 600].includes(s.weight)) s.weight = DEFAULTS.weight;
  if (!['auto', 'stack', 'side'].includes(s.layout)) s.layout = DEFAULTS.layout;
  s.size = clamp(Number(s.size), 60, 120, DEFAULTS.size);
  s.brightness = clamp(Number(s.brightness), 15, 100, DEFAULTS.brightness);
  return s;
}
let settings = sanitize(store.get('settings'));

// Tamanho estável da janela. Ao puxar a barra de notificações o Android encolhe a janela por
// instantes; o conteúdo usa o maior tamanho já visto (unidades --vw/--vh/--vmin) para não
// redimensionar. Uma janela menor só é adotada se durar (ex.: redimensionar no computador).
const stable = { w: innerWidth, h: innerHeight, top: window.screenY || 0 };
let shrinkTimer = null;
const SHRINK_ADOPT_MS = 10000;

function applyStable() {
  const root = document.documentElement.style;
  root.setProperty('--vw', stable.w / 100 + 'px');
  root.setProperty('--vh', stable.h / 100 + 'px');
  root.setProperty('--vmin', Math.min(stable.w, stable.h) / 100 + 'px');
}
function updateStable() {
  clearTimeout(shrinkTimer);
  const w = innerWidth, h = innerHeight, top = window.screenY || 0;
  if ((w > h) !== (stable.w > stable.h)) {          // girou a tela: adota na hora
    Object.assign(stable, { w, h, top });
  } else {
    if (w > stable.w || h > stable.h) stable.top = top;  // janela cresceu: guarda a posição de referência
    stable.w = Math.max(stable.w, w); stable.h = Math.max(stable.h, h);
    if (w < stable.w || h < stable.h) {
      shrinkTimer = setTimeout(() => {
        Object.assign(stable, { w: innerWidth, h: innerHeight, top: window.screenY || 0 });
        applyStable(); updateLayout(); fit(); compensate();
      }, SHRINK_ADOPT_MS);
    }
  }
  applyStable();
}

// Quando as barras do sistema empurram a janela, devolve o conteúdo ao mesmo lugar da tela.
// Usa window.screenY; se o navegador não informar mudança de posição, não faz nada.
function compensate() {
  const top = window.screenY || 0;
  const dy = top !== stable.top ? stable.top + stable.h / 2 - (top + innerHeight / 2) : 0;
  document.documentElement.style.setProperty('--dy', dy.toFixed(1) + 'px');
  showDiag();
}
function showDiag() {
  // Linha de diagnóstico na barra de controles: versão, tamanho da janela e posição (y).
  $('version').textContent = `${VERSION} · ${innerWidth}×${innerHeight} · y${window.screenY || 0}`;
}

// Disposição efetiva: "auto" vira lado a lado em paisagem e empilhado em retrato.
function updateLayout() {
  const auto = stable.w > stable.h ? 'side' : 'stack';
  $('content').dataset.eff = settings.layout === 'auto' ? auto : settings.layout;
}

// Reduz a hora se a fonte escolhida for larga demais para a tela.
function fit() {
  const root = document.documentElement.style;
  root.setProperty('--fit', '1');
  const sideBySide = $('content').dataset.eff === 'side' && settings.showWeather;
  const available = stable.w * (sideBySide ? 0.5 : 0.86);
  const natural = $('time').scrollWidth;
  if (natural > available) root.setProperty('--fit', (available / natural).toFixed(3));
}

function apply() {
  const root = document.documentElement.style, s = settings;
  root.setProperty('--fg', s.timeColor);
  root.setProperty('--text', s.textColor);
  root.setProperty('--font', FONTS[s.font].stack);
  root.setProperty('--w', s.weight);
  root.setProperty('--scale', s.size / 100);
  // Sem filtro a 100 %: evita uma camada extra de composição na GPU (e um possível halo).
  $('content').style.filter = s.brightness < 100 ? 'brightness(' + s.brightness / 100 + ')' : '';
  $('weatherCol').hidden = !s.showWeather;
  $('divider').hidden = !s.showWeather;
  $('date').hidden = !s.showDate;
  $('feels').hidden = $('range').hidden = !s.showDetails;
  $('ss').hidden = !s.showSeconds;
  $('ampm').hidden = !s.hour12;
  if (!s.burnIn) $('content').style.transform = '';
  lastMinute = -1;
  updateLayout();
  renderClock(new Date());
  fit();
}

function update(patch) {
  const before = settings;
  settings = sanitize({ ...settings, ...patch });
  store.set('settings', settings);
  apply();
  syncUI();
  if (settings.showWeather && !before.showWeather) loadWeather();
}

// ---- Relógio ----
const weekdayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' });
let fitMinute = -1;

function renderClock(now) {
  let h = now.getHours();
  if (settings.hour12) {
    $('ampm').textContent = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
  }
  $('hh').textContent = settings.hour12 ? String(h) : pad(h);
  $('mm').textContent = pad(now.getMinutes());
  $('ss').textContent = ':' + pad(now.getSeconds());
  $('date').innerHTML = weekdayFmt.format(now) + '<span class="sep">·</span>' + dayFmt.format(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  if (minute !== fitMinute) { fitMinute = minute; fit(); } // fontes sem números tabulares mudam de largura
}

function tick() {
  const now = new Date();
  renderClock(now);
  if (settings.burnIn) shift(now);
  setTimeout(tick, 1000 - now.getMilliseconds());
}

// Desloca o conteúdo alguns pixels a cada minuto contra burn-in em OLED.
let lastMinute = -1;
function shift(now) {
  const m = now.getHours() * 60 + now.getMinutes();
  if (m === lastMinute) return;
  lastMinute = m;
  const x = ((m * 7) % 21) - 10, y = ((m * 5) % 21) - 10;
  $('content').style.transform = 'translate(' + x + 'px,' + y + 'px)';
}

// ---- Clima (Open-Meteo) ----
// Ícones vetoriais (grade 24x24, traço fino para combinar com a hora).
const rays = (cx, cy, r1, r2, n, skip = []) => Array.from({ length: n }, (_, i) => {
  if (skip.includes(i)) return '';
  const a = (i * 2 * Math.PI) / n;
  const f = (r) => [(cx + Math.cos(a) * r).toFixed(2), (cy + Math.sin(a) * r).toFixed(2)];
  const [x1, y1] = f(r1), [x2, y2] = f(r2);
  return `M${x1} ${y1}L${x2} ${y2}`;
}).join('');
const CLOUD = 'M7.5 18.5h9.2a3.8 3.8 0 0 0 .6-7.55 5.4 5.4 0 0 0-10.3 1.2A3.2 3.2 0 0 0 7.5 18.5z';
const MOON = 'M20 14.6A8 8 0 1 1 9.4 4a6.4 6.4 0 0 0 10.6 10.6z';
const cloudAt = (dx, dy, k = 1, fill = '#000') =>
  `<path transform="translate(${dx} ${dy}) scale(${k})" d="${CLOUD}" fill="${fill}"/>`;
const ICONS = {
  sun: `<circle cx="12" cy="12" r="4.2"/><path d="${rays(12, 12, 7.2, 9.6, 8)}"/>`,
  moon: `<path d="${MOON}"/>`,
  partly: `<circle cx="9" cy="8.8" r="3.2"/><path d="${rays(9, 8.8, 5.4, 6.9, 8, [0, 1, 2])}"/>${cloudAt(3.2, 2.6, 0.82)}`,
  partlyNight: `<path transform="translate(1 .6) scale(.62)" d="${MOON}"/>${cloudAt(3.2, 2.6, 0.82)}`,
  cloud: cloudAt(0, 0, 1, 'none'),
  fog: `${cloudAt(0, -3.4, 1, 'none')}<path d="M5.5 18.2h13M8 21.2h8"/>`,
  drizzle: `${cloudAt(0, -3.4, 1, 'none')}<path d="M9 18.6v.01M12 20.4v.01M15 18.6v.01" stroke-width="2.2"/>`,
  rain: `${cloudAt(0, -3.4, 1, 'none')}<path d="M8.6 18l-1 2.8M12.6 18l-1 2.8M16.6 18l-1 2.8"/>`,
  snow: `${cloudAt(0, -3.4, 1, 'none')}<path d="M8.5 18.6v.01M12 18.6v.01M15.5 18.6v.01M10.2 21.4v.01M13.8 21.4v.01" stroke-width="1.8"/>`,
  thunder: `${cloudAt(0, -3.4, 1, 'none')}<path d="M12.8 14.6l-2.6 3.6h3l-1.8 3.4"/>`,
};
const NIGHT = { sun: 'moon', partly: 'partlyNight' };
const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// Códigos WMO da Open-Meteo: [ícone, texto de dia, texto de noite (opcional)]
const WMO = {
  0: ['sun', 'Céu limpo', 'Noite limpa'], 1: ['partly', 'Predomínio de sol', 'Poucas nuvens'],
  2: ['partly', 'Parcialmente nublado'], 3: ['cloud', 'Nublado'],
  45: ['fog', 'Neblina'], 48: ['fog', 'Neblina com geada'],
  51: ['drizzle', 'Garoa fraca'], 53: ['drizzle', 'Garoa'], 55: ['drizzle', 'Garoa forte'],
  56: ['drizzle', 'Garoa congelante'], 57: ['drizzle', 'Garoa congelante forte'],
  61: ['rain', 'Chuva fraca'], 63: ['rain', 'Chuva'], 65: ['rain', 'Chuva forte'],
  66: ['rain', 'Chuva congelante'], 67: ['rain', 'Chuva congelante forte'],
  71: ['snow', 'Neve fraca'], 73: ['snow', 'Neve'], 75: ['snow', 'Neve forte'], 77: ['snow', 'Grãos de neve'],
  80: ['rain', 'Pancadas de chuva fracas'], 81: ['rain', 'Pancadas de chuva'], 82: ['rain', 'Pancadas de chuva fortes'],
  85: ['snow', 'Pancadas de neve'], 86: ['snow', 'Pancadas de neve fortes'],
  95: ['thunder', 'Trovoada'], 96: ['thunder', 'Trovoada com granizo'], 99: ['thunder', 'Trovoada com granizo forte'],
};

const REFRESH_MS = 15 * 60 * 1000;

function showWeather(w) {
  const info = WMO[w.code] || ['cloud', 'Indisponível'];
  const night = !w.isDay;
  const icon = night && NIGHT[info[0]] ? NIGHT[info[0]] : info[0];
  $('icon').innerHTML = svg(icon);
  $('temp').textContent = w.temp + '°';
  $('desc').textContent = night && info[2] ? info[2] : info[1];
  $('feels').textContent = 'Sensação ' + w.feels + '°';
  $('range').textContent = 'Mín ' + w.min + '° · Máx ' + w.max + '°';
  $('weather').hidden = false;
  $('msg').hidden = true;
}

function showMessage(text) {
  if (!$('weather').hidden) return; // mantém o último clima válido na tela
  $('msg').textContent = text;
  $('msg').hidden = false;
}

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('sem geolocalização'));
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false, maximumAge: 60 * 60 * 1000, timeout: 20000,
    });
  });
}

async function loadWeather() {
  if (!settings.showWeather) return;
  try {
    let loc = store.get('loc');
    try {
      const pos = await getPosition();
      loc = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      store.set('loc', loc);
    } catch (err) {
      if (!loc) {
        showMessage(err && err.code === 1 ? 'Permita a localização para ver o clima' : 'Localização indisponível');
        return;
      }
    }
    const q = new URLSearchParams({
      latitude: loc.lat, longitude: loc.lon,
      current: 'temperature_2m,apparent_temperature,weather_code,is_day',
      daily: 'temperature_2m_max,temperature_2m_min',
      timezone: 'auto', forecast_days: 1,
    });
    const res = await fetch('https://api.open-meteo.com/v1/forecast?' + q);
    if (!res.ok) throw new Error('Open-Meteo ' + res.status);
    const d = await res.json();
    const w = {
      temp: Math.round(d.current.temperature_2m), feels: Math.round(d.current.apparent_temperature),
      min: Math.round(d.daily.temperature_2m_min[0]), max: Math.round(d.daily.temperature_2m_max[0]),
      code: d.current.weather_code, isDay: d.current.is_day === 1,
    };
    store.set('weather', w);
    showWeather(w);
  } catch {
    const cached = store.get('weather');
    if (cached) showWeather(cached); else showMessage('Clima indisponível');
  }
}

// ---- Tela sempre ligada ----
let wakeLock = null;
async function keepAwake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch {}
}
document.addEventListener('visibilitychange', keepAwake);


// ---- Painel de Ajustes ----
const UI = [
  { title: 'Mostrar', rows: [
    { type: 'toggle', key: 'showDate', label: 'Data' },
    { type: 'toggle', key: 'showWeather', label: 'Clima' },
    { type: 'toggle', key: 'showDetails', label: 'Sensação, mínima e máxima' },
    { type: 'toggle', key: 'showSeconds', label: 'Segundos' },
    { type: 'chips', key: 'hour12', label: 'Formato da hora', options: [[false, '24 h'], [true, '12 h']] },
    { type: 'actions', label: 'Atalhos', actions: [
      ['Só o relógio', { showDate: false, showWeather: false, showSeconds: false }],
      ['Mostrar tudo', { showDate: true, showWeather: true, showDetails: true }],
    ] },
  ] },
  { title: 'Cores', rows: [
    { type: 'color', key: 'timeColor', label: 'Hora e temperatura', presets: COLORS },
    { type: 'color', key: 'textColor', label: 'Data e textos', presets: TEXT_COLORS },
  ] },
  { title: 'Fonte', rows: [
    { type: 'chips', key: 'font', label: 'Estilo', options: Object.entries(FONTS).map(([k, f]) => [k, f.label]) },
    { type: 'chips', key: 'weight', label: 'Espessura', options: [[200, 'Fina'], [400, 'Normal'], [600, 'Grossa']] },
  ] },
  { title: 'Layout', rows: [
    { type: 'chips', key: 'layout', label: 'Disposição', options: [['auto', 'Automático'], ['stack', 'Empilhado'], ['side', 'Lado a lado']] },
    { type: 'range', key: 'size', label: 'Tamanho da hora', min: 60, max: 120, step: 5 },
    { type: 'range', key: 'brightness', label: 'Brilho', min: 15, max: 100, step: 5 },
  ] },
  { title: 'Tela', rows: [
    { type: 'toggle', key: 'burnIn', label: 'Mover levemente a cada minuto (evita burn-in)' },
    { type: 'actions', label: 'Restaurar', actions: [['Restaurar padrão', DEFAULTS]] },
  ] },
];

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const syncers = []; // funções que refletem o estado atual na interface

function buildRow(row) {
  const ctl = el('div', { className: 'ctl' });
  if (row.type === 'toggle') {
    const input = el('input', { type: 'checkbox', className: 'switch' });
    input.addEventListener('change', () => update({ [row.key]: input.checked }));
    ctl.append(input);
    syncers.push(() => { input.checked = settings[row.key]; });
  } else if (row.type === 'chips') {
    const chips = row.options.map(([value, text]) => {
      const b = el('button', { type: 'button', className: 'chip', textContent: text });
      b.addEventListener('click', () => update({ [row.key]: value }));
      return [value, b];
    });
    ctl.append(...chips.map(([, b]) => b));
    syncers.push(() => chips.forEach(([v, b]) => b.classList.toggle('on', settings[row.key] === v)));
  } else if (row.type === 'color') {
    const swatches = row.presets.map((c) => {
      const b = el('button', { type: 'button', className: 'swatch', ariaLabel: c });
      b.style.background = c;
      b.addEventListener('click', () => update({ [row.key]: c }));
      return [c, b];
    });
    const input = el('input', { type: 'color', ariaLabel: 'Cor personalizada' });
    input.addEventListener('input', () => update({ [row.key]: input.value }));
    ctl.append(...swatches.map(([, b]) => b), input);
    syncers.push(() => {
      swatches.forEach(([c, b]) => b.classList.toggle('on', settings[row.key].toLowerCase() === c));
      input.value = settings[row.key];
    });
  } else if (row.type === 'range') {
    const input = el('input', { type: 'range', min: row.min, max: row.max, step: row.step });
    const val = el('span', { className: 'val' });
    input.addEventListener('input', () => update({ [row.key]: Number(input.value) }));
    ctl.append(input, val);
    syncers.push(() => { input.value = settings[row.key]; val.textContent = settings[row.key] + '%'; });
  } else if (row.type === 'actions') {
    ctl.append(...row.actions.map(([text, patch]) => {
      const b = el('button', { type: 'button', className: 'act', textContent: text });
      b.addEventListener('click', () => update(patch));
      return b;
    }));
  }
  return el('div', { className: 'row' }, el('div', { className: 'label', textContent: row.label }), ctl);
}

function buildSettings() {
  $('set-body').append(...UI.flatMap((g) => [el('h3', { textContent: g.title }), ...g.rows.map(buildRow)]));
}
function syncUI() { syncers.forEach((f) => f()); }

function openSettings() {
  $('controls').classList.remove('show');
  clearTimeout(hideTimer);
  $('settings').hidden = false;
}
function closeSettings() { $('settings').hidden = true; }

// Toque longo (2 s) busca a versão nova e recarrega o app.
const LONG_PRESS_MS = 2000, MOVE_TOLERANCE = 12;
let pressTimer = null, pressStart = null, longPressed = false;

async function refreshApp() {
  $('version').textContent = 'Atualizando…';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update();
  } catch {}
  location.reload();
}
function cancelPress() { clearTimeout(pressTimer); pressTimer = null; }

document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#controls, #settings')) return;
  longPressed = false;
  pressStart = { x: e.clientX, y: e.clientY };
  cancelPress();
  pressTimer = setTimeout(() => { longPressed = true; refreshApp(); }, LONG_PRESS_MS);
});
document.addEventListener('pointermove', (e) => {
  if (pressTimer && Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > MOVE_TOLERANCE) cancelPress();
});
['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, cancelPress));
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- Controles ocultos ----
// Um toque mostra os botões por 4 s e reforça o wake lock. Não usamos requestFullscreen:
// a tela cheia vem do manifest no app instalado (evita o aviso do Chrome a cada toque).
const HIDE_MS = 4000;
let hideTimer = null, toastTimer = null;

function showControls() {
  showDiag();
  $('controls').classList.add('show');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => $('controls').classList.remove('show'), HIDE_MS);
}
function hideControls() {
  clearTimeout(hideTimer);
  $('controls').classList.remove('show');
}
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3000);
}

document.addEventListener('click', (e) => {
  if (longPressed || e.target.closest('#controls, #settings')) return;
  // Um toque alterna: mostra a barra; outro toque a esconde.
  if ($('controls').classList.contains('show')) hideControls();
  else showControls();
  if (!wakeLock) keepAwake();
});

// Girar: trava a orientação oposta à atual e guarda a escolha.
async function lockOrientation(target) {
  await screen.orientation.lock(target);
  store.set('orientation', target);
}
$('btn-rotate').addEventListener('click', async () => {
  showControls();
  const current = (screen.orientation && screen.orientation.type) || '';
  const target = current.startsWith('landscape') ? 'portrait' : 'landscape';
  try {
    await lockOrientation(target);
  } catch {
    toast('Não foi possível girar. Use o app instalado ou ative a rotação automática.');
  }
});
// Tela cheia: só por toque neste botão (o Chrome exige gesto e mostra um aviso ao entrar).
// Útil quando o gesto de voltar tira o app da tela cheia.
$('btn-fullscreen').addEventListener('click', async () => {
  showControls();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    toast('Tela cheia indisponível neste modo.');
  }
});
document.addEventListener('fullscreenchange', () => {
  $('btn-fullscreen').textContent = document.fullscreenElement ? '⛶ Sair da tela cheia' : '⛶ Tela cheia';
});
$('btn-refresh').addEventListener('click', refreshApp);
$('btn-settings').addEventListener('click', openSettings);
$('set-close').addEventListener('click', closeSettings);
$('settings').addEventListener('click', (e) => { if (e.target === $('settings')) closeSettings(); });

// Reaplica a orientação escolhida (só funciona onde o navegador permite).
const savedOrientation = store.get('orientation');
if (savedOrientation && screen.orientation && screen.orientation.lock) {
  screen.orientation.lock(savedOrientation).catch(() => {});
}

// ---- Início ----
buildSettings();
syncUI();
applyStable();
apply();
addEventListener('resize', () => {
  updateStable(); updateLayout(); fit(); compensate();
  setTimeout(compensate, 300); // screenY pode atualizar depois do evento de resize
});
if (document.fonts) document.fonts.addEventListener('loadingdone', fit);
const cached = store.get('weather');
if (cached) showWeather(cached);
showDiag();
tick();
loadWeather();
setInterval(loadWeather, REFRESH_MS);
keepAwake();

// Compara a versão publicada com a que está rodando. Não depende de o sw.js mudar:
// um app que fica ligado dias seguidos nunca recarrega sozinho, então conferimos aqui.
const UPDATE_CHECK_MS = 15 * 60 * 1000;
async function checkForUpdate() {
  try {
    const last = store.get('lastAutoUpdate') || 0;
    if (Date.now() - last < 5 * 60 * 1000) return; // evita laço de recarga se o servidor servir versões misturadas
    const res = await fetch('app.js', { cache: 'no-store' });
    const published = /const VERSION = '([^']+)'/.exec(await res.text());
    if (published && published[1] !== VERSION) {
      store.set('lastAutoUpdate', Date.now());
      refreshApp();
    }
  } catch {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkForUpdate();
});
setInterval(checkForUpdate, UPDATE_CHECK_MS);

// Atualização automática do service worker: busca versão nova ao voltar para o app e recarrega quando ela assume.
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) location.reload(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  }).catch(() => {});
}
