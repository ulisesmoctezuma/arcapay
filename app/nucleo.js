/* ARCAPAY: lo que se necesita para abrir. Lo demás está en su propio archivo y se carga al usarse. */
'use strict';
const APP_VERSION = '1.32.0';


const API_APP = 26; // lo mínimo que esta pantalla le pide al servidor; lo nuevo (envíos y avisos) se enciende solo cuando el servidor lo tiene 
const IS_GAS = !!(window.google && google.script && google.script.run);
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const S = { token: LS.get('cg_token'), user: null, cat: null, M: {}, pend: [], nav: 0, recs: null, installEvt: null, shareText: '', vista: null };
const RANK = { admin: 4, asistente: 3, registrador: 2, solicitante: 1, consulta: 1 };
const ROL = {
  admin: ['Administrador', 'Todo: usuarios, áreas, catálogos, validar y eliminar registros.'],
  asistente: ['Asistente', 'Captura y edita en sus áreas, encarga pagos, administra proveedores y ve reportes.'],
  registrador: ['Registrador', 'Hace los pagos que le encargan y captura gastos con su comprobante en sus áreas. Ve todo lo que tiene pendiente, pero no consulta históricos: de lo ya registrado solo ve lo que él capturó hoy.'],
  solicitante: ['Solicitante', 'Pide pagos para sus áreas y adjunta la cotización o factura. Solo ve sus propias solicitudes.'],
  consulta: ['Consulta', 'Solo lectura de sus áreas (por ejemplo, tu contador).']
};
const FREQ = { unica: 'Una sola vez', semanal: 'Cada semana', quincenal: 'Cada quincena', mensual: 'Cada mes', bimestral: 'Cada 2 meses', trimestral: 'Cada 3 meses', semestral: 'Cada 6 meses', anual: 'Cada año' };
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESC = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const ACCEPT = 'image\u002F*,application/pdf,.pdf,.xml,text/xml,application/xml';
const MAX_BYTES = 20 * 1024 * 1024;


const ICONS = {
  deshacer: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  nube: '<path d="M3 3l18 18"/><path d="M8.5 6.2A6 6 0 0 1 17.6 10 4 4 0 0 1 20.7 16.4"/><path d="M6.6 9A4.6 4.6 0 0 0 7 18h10"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  avion: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  billete: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.600"/><path d="M6 9.500v.01M18 14.500v.01"/>',
  carrito: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.4l2.4 11.1a1.6 1.6 0 0 0 1.6 1.3h8.5a1.6 1.6 0 0 0 1.5-1.2L21 7H6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  chart: '<path d="M3 3v18h18"/><path d="M8 16v-5M13 16V7M18 16v-8"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  clip: '<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  minus: '<path d="M5 12h14"/>',
  salud: '<path d="M19.5 12.6 12 20l-7.5-7.4A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 7.5 6.6z"/><path d="M5 12h3l1.5-2.5 2.5 5 1.5-2.5h5"/>',
  garantia: '<path d="M12 3 4.5 6v5.5c0 4.4 3.1 8.1 7.5 9.5 4.4-1.4 7.5-5.1 7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.3-4.4"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  rotate: '<path d="M21 2v6h-6"/><path d="M21 13a9 9 0 1 1-3-7.7L21 8"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
  wand: '<path d="m3 21 12-12M14 4l.5 1.5L16 6l-1.5.5L14 8l-.5-1.5L12 6l1.5-.5zM19 9l.5 1.5L21 11l-1.5.5L19 13l-.5-1.5L17 11l1.5-.5z"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  chevR: '<path d="m9 18 6-6-6-6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M15 8l2 2"/>',
  huella: '<path d="M6.6 5.6A8.5 8.5 0 0 1 20.5 12v1.2"/><path d="M4.2 9A8.5 8.5 0 0 0 3.5 12v1"/><path d="M8 12.2a4 4 0 0 1 8 0v1.3a9.5 9.5 0 0 0 1.3 4.7"/><path d="M12 12.2v2a12.5 12.5 0 0 0 2.2 6.8"/><path d="M8.3 15.6a15.5 15.5 0 0 0 1.7 5.2"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  repeat: '<path d="m17 1 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  dup: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  cobrar: '<circle cx="12" cy="12" r="9.5"/><path d="M15.5 8.5l-7 7M8.5 10v5.5H14"/>',
  eye: '<path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.870M16 3.130a4 4 0 0 1 0 7.750"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  card: '<rect x="1" y="4" width="22" height="16" rx="2"/><path d="M1 10h22"/>',
  tag: '<path d="M20.600 13.400l-7.200 7.200a2 2 0 0 1-2.800 0L2 12V2h10l8.600 8.600a2 2 0 0 1 0 2.800z"/><path d="M7 7h.01"/>',
  chat: '<path d="M21 11.500a8.400 8.400 0 0 1-.900 3.800 8.500 8.500 0 0 1-7.600 4.700 8.400 8.400 0 0 1-3.800-.900L3 21l1.900-5.700a8.400 8.400 0 0 1-.900-3.800 8.500 8.500 0 0 1 4.700-7.600 8.400 8.400 0 0 1 3.800-.900h.500a8.500 8.500 0 0 1 8 8z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  monto: '<path d="M12 1v22M17 5H9.500a3.500 3.500 0 0 0 0 7h5a3.500 3.500 0 0 1 0 7H6"/>',
  eyeoff: '<path d="M10 4.7a9.6 9.6 0 0 1 2-.2c6.5 0 10.5 7.5 10.5 7.5a17 17 0 0 1-2.6 3.6M6.2 6.3A17.300 17.300 0 0 0 1.500 12s4 7.500 10.500 7.500a9.800 9.800 0 0 0 5.700-1.900M9.900 9.900a3 3 0 0 0 4.200 4.200"/><path d="M2 2l20 20"/>',
  refresh: '<path d="M20.500 8A9 9 0 0 0 4.200 7.300L3 9"/><path d="M3 4v5h5"/><path d="M3.500 16a9 9 0 0 0 16.300.700L21 15"/><path d="M21 20v-5h-5"/>',
  chevU: '<path d="m6 15 6-6 6 6"/>',
  chevD: '<path d="m6 9 6 6 6-6"/>',
  parcial: '<circle cx="12" cy="12" r="9.500"/><path d="M8.500 15.500l7-7M10 8.500h5.500V14"/>',
  tarea: '<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><path d="m8 12.300 2.800 2.800L16 9.500"/>',
  orden: '<path d="M7 4v16M3.500 7.500 7 4l3.500 3.500M17 20V4M13.500 16.500 17 20l3.500-3.500"/>',
  down: '<path d="M12 3v13M6.500 10.500 12 16l5.500-5.500"/><path d="M5 21h14"/>',
  office: '<rect x="4" y="3" width="16" height="18" rx="1.500"/><path d="M9 21v-4h6v4M8.500 7h2M13.500 7h2M8.500 11h2M13.500 11h2"/>',
  llamada: '<path d="M22 16.900v3a2 2 0 0 1-2.200 2 19.800 19.800 0 0 1-8.600-3.100 19.500 19.500 0 0 1-6-6A19.800 19.800 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700c.1.900.4 1.800.7 2.700a2 2 0 0 1-.5 2.100L8 9.800a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.4c.9.3 1.800.6 2.700.7a2 2 0 0 1 1.700 2z"/>',
  receipt: '<path d="M5 3h14v18l-2.500-1.600L14 21l-2-1.600L10 21l-2.500-1.600L5 21z"/><path d="M9 8h6M9 12h6"/>',
  car: '<path d="M5 17H4a1 1 0 0 1-1-1v-3l2.100-5.200A2 2 0 0 1 7 6.500h10a2 2 0 0 1 1.900 1.300L21 13v3a1 1 0 0 1-1 1h-1M9 17h6M3 13h18"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  firma: '<path d="M2 17c2-.5 3-5 5-5s1.500 4 3.500 4S13 10 15 10s1.500 5 3.500 5c1 0 2-.7 3.500-2"/><path d="M2 21h20"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  sonido: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.500 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13"/>'
};
const ic = (n, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const LOGO = '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#1f5546"/><g transform="translate(10.9 9.9) scale(.66)"><path fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round" d="M32 10 56 55H8z"/><path fill="none" stroke="#1f5546" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="M21.5 38.5l7.5 7.5 13.5-16"/><path fill="#1f5546" d="M24.5 61 32 51.5 39.5 61z"/></g></svg>';


const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymdOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymdOf(new Date());
const parts = (s) => String(s).slice(0, 10).split('-').map(Number);
const fdate = (s) => { if (!s) return '—'; const [y, m, d] = parts(s); return `${d} ${MESC[m - 1]} ${y}`; };
const fdateS = (s) => {
  if (!s) return '';
  if (s === today()) return 'Hoy';
  if (s === ymdOf(new Date(Date.now() - 864e5))) return 'Ayer';
  const [y, m, d] = parts(s);
  return `${d} ${MESC[m - 1]}` + (String(y) !== today().slice(0, 4) ? ` ${y}` : '');
};

const fdt = (s) => {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/.exec(String(s || ''));
  if (!m) return String(s || '');
  const h = +m[2], dia = m[1] === today() ? 'Hoy' : m[1] === ymdOf(new Date(Date.now() - 864e5)) ? 'Ayer' : fdate(m[1]);
  return `${dia}, ${h % 12 || 12}:${m[3]} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};
const mesLabel = (ym) => { const [y, m] = ym.split('-').map(Number); return `${MES[m - 1]} ${y}`; };
const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const lastDay = (ym) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; };
const money = (n, cur) => { try { return new Intl.NumberFormat('es-MX', { style: 'currency', currency: cur || 'MXN' }).format(+n || 0); } catch (e) { return '$' + (+n || 0).toFixed(2); } };
const kb = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const truthy = (v) => v === true || v === 'TRUE' || v === 'true' || v === 1;
const parseMonto = (s) => { const n = parseFloat(String(s === undefined ? '' : s).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
const fmtMonto = (n) => (n ? Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '');

function parteReembolso(txt, monto) {
  const t = String(txt || '').trim();
  if (!t) return { n: 0, parte: '' };
  let f = null, parte = '', mm = /^(\d+)\s*\x2F\s*(\d+)$/.exec(t);
  if (mm) { f = +mm[2] > 0 ? +mm[1] / +mm[2] : -1; parte = `${+mm[1]}/${+mm[2]}`; }
  mm = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(t);
  if (mm) { parte = mm[1].replace(',', '.') + '%'; f = parseFloat(parte) / 100; }
  if (f === null) return { n: parseMonto(t), parte: '' };
  if (!(f > 0) || f > 1) return { n: 0, parte, mal: 'Escribe una parte de hasta 1 (por ejemplo 2/3) o un porcentaje de hasta 100%.' };
  if (!(monto > 0)) return { n: 0, parte, falta: true, mal: 'Escribe primero el monto para calcular la parte que te reembolsan.' };
  return { n: Math.round(monto * f * 100) / 100, parte };
}

const PARTES_RB = ['', '2/3', '1/2', '1/3'];
// La parte que te reembolsan (2/3, 50%) la guarda el servidor desde la 1.27.9 («partes»). Con uno anterior, que solo guarda el importe,
// se recuerda en este dispositivo mientras falta el monto.
const RECUERDA = {
  leer(caja) { try { return JSON.parse(LS.get(caja) || '{}') || {}; } catch (e) { return {}; } },
  poner(caja, id, v) {
    if (!id) return;
    const o = this.leer(caja); delete o[id]; if (v) o[id] = v;
    const k = Object.keys(o); k.slice(0, Math.max(0, k.length - 80)).forEach((x) => delete o[x]);
    LS.set(caja, JSON.stringify(o));
  }
};
const partesOn = () => !!(S.cat && S.cat.partes);
const parteDe = (x) => {
  const id = x && x.id, l = id && !(+x.monto > 0) ? RECUERDA.leer('cg_rbparte')[id] || '' : '';
  return (partesOn() && String(x && x.rb_parte || '')) || l; // lo recordado aquí antes de actualizar el servidor no se pierde
};

const DIAS_SEM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const diaSem = (ymd) => { const d = ymd ? new Date(ymd + 'T12:00:00') : null; return d && !isNaN(d) ? d.getDay() : -1; };
const MESES_FREC = { mensual: 1, bimestral: 2, trimestral: 3, semestral: 6, anual: 12 };
// Misma fecha, uno o más periodos adelante o atrás (quincenas: de una en una). Vacío si no se repite.
function fechaPeriodo(f, frec, n) {
  if (!f) return '';
  if (frec === 'semanal') { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + 7 * n); return ymdOf(d); }
  const [y, m, d] = f.split('-').map(Number), ult = (a, b) => new Date(a, b, 0).getDate();
  if (frec === 'quincenal') { // las mismas dos fechas de cada mes, igual que las cuenta el servidor: 15 y 30, 1 y 16, 5 y 20
    const m0 = ult(y, m), fin = d >= 30 || (d === m0 && d >= 28);
    if (n > 0) return ymdOf(fin ? new Date(y, m, 15, 12) : d <= 15 ? new Date(y, m - 1, Math.min(d + 15, m0), 12) : new Date(y, m, d - 15, 12));
    return ymdOf(fin ? new Date(y, m - 1, 15, 12) : d > 15 ? new Date(y, m - 1, d - 15, 12) : new Date(y, m - 2, Math.min(d + 15, ult(y, m - 1)), 12));
  }
  const k = MESES_FREC[frec];
  if (!k) return '';
  const t = new Date(y, m - 1 + k * n, 1, 12);
  t.setDate(Math.min(d, ult(t.getFullYear(), t.getMonth() + 1)));
  return ymdOf(t);
}
const fechaDia = (f) => (f ? `${DIAS_SEM[diaSem(f)]} ${fdate(f)}` : '');
const freqTxt = (r) => (r && r.frecuencia === 'semanal' && diaSem(r.proxima || r.fecha) >= 0 ? 'Cada ' + DIAS_SEM[diaSem(r.proxima || r.fecha)] : (r && FREQ[r.frecuencia]) || '');
const partesRb = () => `<div class="chips rb-partes" data-rb-partes role="group" aria-label="Parte que te reembolsan">${PARTES_RB.map((p) => `<button type="button" data-parte="${p}"><span>${p || 'Todo'}</span></button>`).join('')}</div>`;
function enlazarPartesRb(caja, fp, alCambiar) {
  const marcar = () => $$('[data-parte]', caja).forEach((b) => b.classList.toggle('on', b.dataset.parte === fp.value.trim().replace(/\s+/g, '')));
  $$('[data-parte]', caja).forEach((b) => b.addEventListener('click', () => { fp.value = b.dataset.parte; marcar(); alCambiar(); }));
  fp.addEventListener('input', marcar);
  marcar();
  return marcar;
}

function textoReembolso(m, rp, mon, base, quien) {
  if (rp.mal) return rp.mal;
  const pc = rp.n;
  if (m > 0 && pc > m) return `No puede ser mayor al monto del ${quien}.`;
  if (pc > 0 && m > 0 && pc < m) return `${rp.parte ? rp.parte + ' de ' + money(m, mon) + ': te' : 'De ' + money(m, mon) + ', te'} reembolsan ${money(pc, mon)} y ${money(m - pc, mon)} cuentan como gasto tuyo.`;
  return base;
}
const can = (min) => (RANK[S.user && S.user.rol] || 0) >= RANK[min];
const plural = (n, s, p) => `${n} ${n === 1 ? s : (p || s + 's')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function go(hash, replace) {
  if (replace) { history.replaceState(null, '', hash); router(); }
  else if (location.hash === hash) router();
  else location.hash = hash;
}
function guard() { const n = S.nav; return () => n === S.nav; }

/* ---------- Partes de la app que se cargan al usarse ----------
   Cada archivo de app/ define sus funciones con el mismo nombre que el suplente de aquí abajo y lo reemplaza al cargarse. */
const TROZOS = new Map();
const TROZOS_TODOS = ['pagar', 'captura', 'detalle', 'encargos', 'dispersa', 'solicitudes', 'porenviar', 'mas', 'avisos', 'cobrar', 'porpagar', 'reportes', 'seguros', 'admin'];
function trozo(nombre, version) {
  if (version === APP_VERSION) return;
  avisarNuevaVersion();
  throw new Error(`app/${nombre}.js es de la versión ${version}`);
}
function cargar(nombre) {
  if (TROZOS.has(nombre)) return TROZOS.get(nombre);
  const p = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = `app/${nombre}.js?v=${APP_VERSION}`;
    sc.onload = () => res();
    sc.onerror = () => { sc.remove(); TROZOS.delete(nombre); const e = new Error('No se pudo abrir esta parte de la app. Revisa tu internet e inténtalo otra vez.'); e.red = true; rej(e); };
    document.head.appendChild(sc);
  });
  TROZOS.set(nombre, p);
  return p;
}
async function perezosa(nombre, fn, args) {
  const pantalla = /^v[A-Z]/.test(fn), ok = guard();
  try { await cargar(nombre); }
  catch (e) { if (pantalla) throw e; toast(e.message, 'err'); return undefined; }
  if (pantalla && !ok()) return undefined; // ya se fue a otra pantalla
  return window[fn](...args);
}
// Con la primera pantalla ya a la vista se cargan las demás, una por una y sin estorbar.
function cargarResto() {
  const l = can('asistente') || S.user.rol === 'consulta' ? TROZOS_TODOS.slice() : TROZOS_TODOS.slice(0, 8);
  const sig = () => { const n = l.shift(); if (n) cargar(n).catch(() => {}).then(() => (window.requestIdleCallback ? requestIdleCallback(sig, { timeout: 3000 }) : setTimeout(sig, 200))); };
  sig();
}
// Suplentes: cargan su archivo y siguen con la función de verdad.
function leerCfdi(...a) { return perezosa('captura', 'leerCfdi', a); } function vGastoForm(...a) { return perezosa('captura', 'vGastoForm', a); } function firmaRecibido(...a) { return perezosa('captura', 'firmaRecibido', a); }
function editarEncargo(...a) { return perezosa('encargos', 'editarEncargo', a); } function modalDictar(...a) { return perezosa('encargos', 'modalDictar', a); } function vEfectivo(...a) { return perezosa('encargos', 'vEfectivo', a); } function modalVuelo(...a) { return perezosa('encargos', 'modalVuelo', a); } function modalLista(...a) { return perezosa('encargos', 'modalLista', a); } function modalNomina(...a) { return perezosa('encargos', 'modalNomina', a); } function formPago(...a) { return perezosa('encargos', 'formPago', a); } function guardarEncargo(...a) { return perezosa('encargos', 'guardarEncargo', a); } function regresarPendiente(...a) { return perezosa('encargos', 'regresarPendiente', a); } function quitarDeNomina(...a) { return perezosa('encargos', 'quitarDeNomina', a); }
function modalMontoNom(...a) { return perezosa('dispersa', 'modalMontoNom', a); } function montarDisp(...a) { return perezosa('dispersa', 'montarDisp', a); } function modalEntrega(...a) { return perezosa('dispersa', 'modalEntrega', a); }
function pedirMonto(...a) { return perezosa('encargos', 'pedirMonto', a); } function modalMonto(...a) { return perezosa('encargos', 'modalMonto', a); }
function modalFiltros(...a) { return perezosa('detalle', 'modalFiltros', a); } function vGasto(...a) { return perezosa('detalle', 'vGasto', a); } function verArchivo(...a) { return perezosa('detalle', 'verArchivo', a); }
function exportCsv(...a) { return perezosa('reportes', 'exportCsv', a); } function avisoProveedor(...a) { return perezosa('reportes', 'avisoProveedor', a); } function modalReporte(...a) { return perezosa('reportes', 'modalReporte', a); } function vReportes(...a) { return perezosa('reportes', 'vReportes', a); }
function modalVerPago(...a) { return perezosa('pagar', 'modalVerPago', a); } function modalHecha(...a) { return perezosa('pagar', 'modalHecha', a); } function modalPagar(...a) { return perezosa('pagar', 'modalPagar', a); } function reciboDeGasto(...a) { return perezosa('pagar', 'reciboDeGasto', a); }
function avisarGasto(...a) { return perezosa('avisos', 'avisarGasto', a); } function modalAvisar(...a) { return perezosa('avisos', 'modalAvisar', a); } function modalAvisos(...a) { return perezosa('avisos', 'modalAvisos', a); } function modalAvisarHoy(...a) { return perezosa('avisos', 'modalAvisarHoy', a); } function vAvisos(...a) { return perezosa('avisos', 'vAvisos', a); }
function vSeguros(...a) { return perezosa('seguros', 'vSeguros', a); } function vSeguro(...a) { return perezosa('seguros', 'vSeguro', a); } function formGarantia(...a) { return perezosa('seguros', 'formGarantia', a); }
function vPorPagar(...a) { return perezosa('porpagar', 'vPorPagar', a); } function formPrestamo(...a) { return perezosa('porpagar', 'formPrestamo', a); }
function vSols(...a) { return perezosa('solicitudes', 'vSols', a); } function vSolForm(...a) { return perezosa('solicitudes', 'vSolForm', a); } function vSol(...a) { return perezosa('solicitudes', 'vSol', a); }
function modalCobro(...a) { return perezosa('cobrar', 'modalCobro', a); } function verCobro(...a) { return perezosa('cobrar', 'verCobro', a); } function vCobrar(...a) { return perezosa('cobrar', 'vCobrar', a); }
function vAdmin(...a) { return perezosa('admin', 'vAdmin', a); }
function invitarAvisosTel(...a) { return perezosa('mas', 'invitarAvisosTel', a); } function revisarAvisosTel(...a) { return perezosa('mas', 'revisarAvisosTel', a); } function soltarAvisosTel(...a) { return perezosa('mas', 'soltarAvisosTel', a); } function vMas(...a) { return perezosa('mas', 'vMas', a); } function vPassword(...a) { return perezosa('mas', 'vPassword', a); } function activarHuella(...a) { return perezosa('mas', 'activarHuella', a); } function avisarNovedades(...a) { return perezosa('mas', 'avisarNovedades', a); }
function vPorEnviar(...a) { return perezosa('porenviar', 'vPorEnviar', a); }


const RE_LISTAS = /^#\x2F(inicio|gastos|pagos|solicitudes|cobrar|porpagar)(\?|$)/;
const enLista = () => RE_LISTAS.test(location.hash || '#/inicio');
function view(html) {
  const v = $('#view');
  if (!v) return;
  v.innerHTML = html;
  const h = $('header.ph', v);
  if (!h || !enLista()) return;
  let caja = $('.ph-actions', h);
  if (!caja) { caja = document.createElement('div'); caja.className = 'ph-actions'; h.appendChild(caja); }
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'icon-btn act-btn'; b.id = 'bActualizar'; b.title = 'Actualizar';
  b.setAttribute('aria-label', 'Actualizar');
  b.innerHTML = ic('refresh');
  caja.appendChild(b);
  b.addEventListener('click', () => actualizar(b));
}

function cuidarForm(form) {
  form.dataset.ruta = location.hash;
  const marca = () => { if (form.dataset.guardado !== '1') form.dataset.sucio = '1'; };
  form.addEventListener('input', marca);
  form.addEventListener('change', marca);
  const c = $('.sticky-save a.btn.ghost', form);
  if (c) c.addEventListener('click', () => { form.dataset.guardado = '1'; }); 
  return marca; 
}
function ajustarTabs(el) {
  const act = () => { el.classList.toggle('mas-i', el.scrollLeft > 4); el.classList.toggle('mas-d', el.scrollLeft + el.clientWidth < el.scrollWidth - 4); };
  if (!el.dataset.listo) { el.dataset.listo = '1'; el.addEventListener('scroll', act, { passive: true }); }
  const on = $('.on', el);
  if (on && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, on.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft - (el.clientWidth - on.offsetWidth) / 2);
  act();
}
let tabsPend = false;
new MutationObserver(() => {
  if (tabsPend) return;
  tabsPend = true;
  requestAnimationFrame(() => { tabsPend = false; $$('.tabs').forEach((el) => { if (!el.dataset.listo) ajustarTabs(el); }); });
}).observe(document.getElementById('app'), { childList: true, subtree: true });
window.addEventListener('resize', () => $$('.tabs').forEach(ajustarTabs));
function empty(msg, icon) { return `<div class="empty">${ic(icon || 'list')}${esc(msg)}</div>`; }


function ojos(root) {
  $$('input[type=password]', root).forEach((inp) => {
    const w = document.createElement('div');
    w.className = 'pw';
    inp.parentNode.insertBefore(w, inp);
    w.appendChild(inp);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pw-eye'; b.innerHTML = ic('eye');
    b.setAttribute('aria-label', 'Mostrar contraseña');
    w.appendChild(b);
    b.addEventListener('click', (ev) => {
      ev.preventDefault();
      const ver = inp.type === 'password';
      inp.type = ver ? 'text' : 'password';
      b.innerHTML = ic(ver ? 'eyeoff' : 'eye');
      b.setAttribute('aria-label', ver ? 'Ocultar contraseña' : 'Mostrar contraseña');
      inp.focus();
    });
  });
}

function toast(msg, type, accion) {
  const t = document.createElement('div');
  t.className = 't ' + (type || '');
  t.setAttribute('role', type === 'err' ? 'alert' : 'status');
  t.innerHTML = ic(type === 'err' ? 'alert' : type === 'wa' ? 'chat' : 'check') + '<span class="t-m"></span>';
  $('.t-m', t).textContent = msg;
  if (accion) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 't-act'; b.textContent = accion.label;
    b.addEventListener('click', () => { t.remove(); accion.fn(); });
    t.appendChild(b);
  }
  $('#toast').appendChild(t);
  setTimeout(() => t.remove(), accion ? accion.ms || 6000 : type === 'err' ? 5200 : 3200);
}
function busy(msg) {
  const b = document.createElement('div');
  b.className = 'busy';
  b.innerHTML = `<div><span class="spin"></span><span>${esc(msg || 'Procesando…')}</span></div>`;
  document.body.appendChild(b);
  return { set: (m) => { b.querySelector('span:last-child').textContent = m; }, close: () => b.remove() };
}


function apiUrl() { return String(window.CG_API_URL || LS.get('cg_api') || '').trim(); }

function apiRaw(req, ms) {
  if (IS_GAS) {
    return new Promise((res, rej) => google.script.run.withSuccessHandler((t) => res(JSON.parse(t))).withFailureHandler(rej).api(JSON.stringify(req)));
  }
  const ctl = ms && window.AbortController ? new AbortController() : null, corte = ctl ? setTimeout(() => ctl.abort(), ms) : 0;
  return fetch(apiUrl(), { method: 'POST', body: JSON.stringify(req), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: ctl ? ctl.signal : undefined })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .catch((e) => { const er = new Error(e && e.name === 'AbortError' ? 'El servidor no contestó a tiempo.' : (e && e.message) || 'Sin conexión'); er.red = true; er.tiempo = !!(e && e.name === 'AbortError'); throw er; })
    .finally(() => clearTimeout(corte));
}
const ESPERA_CONSULTA = 30000; 
async function api(action, payload, opt) {
  let r;
  const ligero = !!(opt && opt.ligero);
  
  if (S.vista && !S.vista.lee.includes(action)) {
    const ev = new Error(`Estás viendo la app como ${S.vista.nombre}: aquí no se guarda nada. Vuelve a tu usuario para hacerlo.`);
    ev.code = 423;
    throw ev;
  }
  
  const guarda = CM.LEER.includes(action) && CM.activo();
  if (guarda) {
    const e = await CM.leer(action, payload);
    if (e) {
      e.u = Date.now();
      if (CM.vieja(e)) CM.refrescar(action, payload, e);
      anotarTiempo(action, 0, null, true); CM.usada = true;
      if (e.data && typeof e.data === 'object') CM.deGuardado.add(e.data);
      anotarCarga(action, payload, e.data);
      return e.data;
    }
  }
  const tok = S.token, t0 = performance.now();
  
  const escribe = !CM.LEER.includes(action) && !CM.NO_ESCRIBE.includes(action);
  const leer = escribe && !ligero && v1190() && CM.activo() ? CM.paraLeer() : null;
  const req = { action, payload: payload || {}, token: tok };
  if (opt && opt.envio) req.envio = opt.envio; // con este número el servidor nuevo no registra dos veces lo mismo
  if (leer && leer.length) req.leer = leer.map((x) => ({ action: x.a, payload: x.p }));
  try { r = await apiRaw(req, opt && opt.limite ? opt.limite : escribe ? 0 : action === 'files.get' ? 2 * ESPERA_CONSULTA : ESPERA_CONSULTA); }
  catch (e) {
    if (!SALIDA.sinRed) { SALIDA.sinRed = true; pintarSalida(); }
    const er = new Error(navigator.onLine === false ? 'Sin conexión a internet.' : e.tiempo ? 'El servidor no contestó a tiempo: revisa tu internet e inténtalo otra vez.' : 'No se pudo conectar con el servidor. Intenta de nuevo.');
    er.red = true;
    throw er;
  }
  anotarTiempo(action, performance.now() - t0, r && r.ms);
  if (SALIDA.sinRed) { SALIDA.sinRed = false; pintarSalida(); }
  
  if (r && !r.ok && r.code === 401 && tok && S.token && tok !== S.token) return api(action, payload);
  if (!r || !r.ok) {
    const err = new Error((r && r.error) || 'Error desconocido');
    err.code = r && r.code;
    if (err.code === 401 && S.vista) salirVista('La vista terminó. Ya estás de vuelta en tu usuario.');
    else if (err.code === 401 && !['auth.login', 'auth.google', 'huella.entrar', 'huella.reto'].includes(action)) { logoutLocal(); toast(err.message, 'err'); }
    if (err.code === 428 && S.user) { S.user.debe_cambiar = true; go('#/password', true); }
    throw err;
  }
  if (guarda) CM.guardar(action, payload, r.data);
  else if (!CM.NO_ESCRIBE.includes(action)) { if (ligero) CM.marcarVieja(); else CM.trasEscribir(leer, r.leidos); }
  if (escribe && r.cola) colaDespues();
  if (escribe && v1190()) precargaPronto();
  if (action === 'app.init') CM.confirmado = true;
  anotarCarga(action, payload, r.data);
  return r.data;
}


const PULSO = { ms: +window.CG_PULSO_MS || 90000, lento: 300000, nav: -1, vistas: new Map(), ocupado: false, ultimo: Date.now(), toque: Date.now() };
const PULSO_RUTAS = ['dash', 'pagos.pendientes', 'sol.list', 'gastos.list', 'cobrar.list', 'rec.list', 'porpagar.list'];
function anotarCarga(action, payload, data) {
  if (!PULSO_RUTAS.includes(action)) return;
  if (PULSO.nav !== S.nav) { PULSO.nav = S.nav; PULSO.vistas = new Map(); }
  if (PULSO.vistas.size >= 4 && !PULSO.vistas.has(action + '|' + JSON.stringify(payload || {}))) return;
  PULSO.vistas.set(action + '|' + JSON.stringify(payload || {}), { action, payload: payload || {}, json: JSON.stringify(data) });
}

function enUso() {
  const a = document.activeElement;
  return !!$('.modal-wrap') || !!$('.scan') || !!$('.busy') || !!$('.ordenando') || !!(a && a.matches && a.matches('#view input, #view textarea, #view select'));
}
let actualizando = false;
async function actualizar(boton) {
  if (actualizando) return;
  actualizando = true;
  if (boton) boton.classList.add('gira');
  try {
    CM.invalidar();
    await loadInit();
    S.recs = null;
    await router();
    toast('Actualizado');
  } catch (e) {
    if (boton && boton.isConnected) boton.classList.remove('gira');
    if (e.code !== 401) toast(e.message, 'err');
  } finally { actualizando = false; PULSO.ultimo = Date.now(); }
}
async function pulso() {
  if (PULSO.ocupado || actualizando || !S.token || !S.cat || document.visibilityState !== 'visible' || navigator.onLine === false) return;
  if (!enLista() || PULSO.nav !== S.nav || !PULSO.vistas.size || enUso()) return;
  PULSO.ocupado = true;
  const nav = S.nav, token = S.token;
  let cambio = false, ajeno = null;
  try {
    for (const v of Array.from(PULSO.vistas.values())) {
      const r = await apiRaw({ action: v.action, payload: v.payload, token }, ESPERA_CONSULTA);
      if (nav !== S.nav || token !== S.token || !r || !r.ok) return;
      if (CM.LEER.includes(v.action)) CM.guardar(v.action, v.payload, r.data);
      if (JSON.stringify(r.data) !== v.json) {
        cambio = true;
        
        try {
          const antes = new Set(((JSON.parse(v.json) || {}).hechos || []).map((h) => h.tipo + ':' + h.id));
          ajeno = ((r.data || {}).hechos || []).find((h) => !antes.has(h.tipo + ':' + h.id) && h.por && h.por !== S.user.id) || null;
        } catch (e) { ajeno = null; }
        break;
      }
    }
  } catch (e) { return; } finally { PULSO.ocupado = false; PULSO.ultimo = Date.now(); }
  if (!cambio || nav !== S.nav || token !== S.token || enUso()) return;
  const y = window.scrollY;
  S.recs = null;
  await router();
  window.scrollTo(0, y);
  if (ajeno) {
    const quien = primerNom(nomUser(ajeno.por)) || 'Alguien';
    toastS('pago', ajeno.tipo === 'tarea' ? `${quien} marcó como hecha: ${ajeno.concepto}` : `${quien} registró un pago: ${ajeno.concepto}`);
  } else toast('Hay novedades: la pantalla se actualizó');
}
['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, () => { PULSO.toque = Date.now(); }, { passive: true, capture: true }));

setInterval(() => { if (Date.now() - PULSO.ultimo >= (Date.now() - PULSO.toque > 600000 ? Math.max(PULSO.lento, PULSO.ms) : PULSO.ms)) pulso(); }, Math.min(15000, PULSO.ms));


const mayOn = () => !!(S.cat && S.cat.config && S.cat.config.mayusculas);
const may = (v) => { const t = String(v === null || v === undefined ? '' : v); return mayOn() ? t.toUpperCase() : t; };

const MAY = () => (mayOn() ? ' data-may autocapitalize="characters"' : '');
function mayTodo(raiz) {
  if (!mayOn()) return;
  $$('input[data-may]', raiz || document).forEach((i) => { const v = i.value.toUpperCase(); if (v !== i.value) i.value = v; });
}
document.addEventListener('focusout', (ev) => { const t = ev.target; if (t && t.matches && t.matches('input[data-may]')) mayTodo(t.parentNode); });
document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('.modal-f [data-act], button[type=submit]'); if (b) mayTodo(b.closest('.modal-wrap, form') || document); }, true);
document.addEventListener('submit', (ev) => mayTodo(ev.target), true);


async function loadInit() {
  const cat = await api('app.init');
  ponerCat(cat, CM.deGuardado.has(cat) && !CM.confirmado);
  
  if (S.catGuardado) CM.forzar('app.init', {});
}
function ponerCat(cat, guardado) {
  S.cat = cat;
  
  S.catGuardado = !!guardado;
  if (!S.cat.contactos && Array.isArray(S.cat.deudores)) S.cat.contactos = S.cat.deudores;
  S.user = S.cat.user;
  const by = (arr) => Object.fromEntries((arr || []).map((x) => [x.id, x]));
  S.M = { area: by(S.cat.areas), prov: by(S.cat.proveedores), cta: by(S.cat.cuentas), cat: by(S.cat.categorias), user: by(S.cat.usuarios), deu: by(S.cat.contactos) };
  S.recs = null;
  if (!S.vista && S.user && S.user.id) { if (LS.get('cg_uid') && LS.get('cg_uid') !== S.user.id) CM.invalidar(); LS.set('cg_uid', S.user.id); LS.set('cg_rol', S.user.rol); }
  anotarSesion();
}
const areasActivas = () => S.cat.areas.filter((a) => a.activo);
const enArea = (c, a) => !c.area_id || String(c.area_id).split(',').includes(a);
const nomAreas = (v) => (v ? String(v).split(',').map(nomArea).join(', ') : 'Todas las áreas');
const nomArea = (id) => (S.M.area[id] ? S.M.area[id].nombre : '—');
const colArea = (id) => (S.M.area[id] ? S.M.area[id].color : '#999');
const nomProv = (id) => (S.M.prov[id] ? S.M.prov[id].nombre : '');
const nomUser = (id) => (S.M.user[id] ? S.M.user[id].nombre : '');
const tipoPersonas = () => (v15() ? 'Contactos' : 'Deudores');
const nomDeu = (id) => (id && S.M.deu && S.M.deu[id] ? S.M.deu[id].nombre : '');

const ACENTOS = { á: 'a', à: 'a', ä: 'a', â: 'a', é: 'e', è: 'e', ë: 'e', ê: 'e', í: 'i', ì: 'i', ï: 'i', î: 'i', ó: 'o', ò: 'o', ö: 'o', ô: 'o', ú: 'u', ù: 'u', ü: 'u', û: 'u', ñ: 'n' };
const normNombre = (t) => String(t || '').toLowerCase().replace(/[áàäâéèëêíìïîóòöôúùüûñ]/g, (c) => ACENTOS[c]).replace(/[\s.,;:'"()_-]+/g, ' ').trim();
const buscarDeudor = (nombre) => {
  const baja = String(nombre).toLowerCase(), clave = normNombre(nombre), l = S.cat.contactos || [];
  return l.find((x) => String(x.nombre).toLowerCase() === baja) || (clave ? l.find((x) => normNombre(x.nombre) === clave) : undefined);
};

const cobrarOn = () => !!S.cat && Array.isArray(S.cat.contactos) && !['solicitante', 'registrador'].includes(S.user.rol);

const v15 = () => !!S.cat && verCmp(S.cat.version || '0', '1.5.0') >= 0;

const v1280 = () => !!S.cat && S.cat.asistente === true && !S.cat.sinAsistente; // el asistente con Claude: el servidor lo ofrece cuando ya tiene su llave
const v160 = () => !!S.cat && verCmp(S.cat.version || '0', '1.6.0') >= 0;

const v170 = () => !!S.cat && verCmp(S.cat.version || '0', '1.7.0') >= 0;

const v180 = () => !!S.cat && verCmp(S.cat.version || '0', '1.8.0') >= 0;

const v191 = () => !!S.cat && verCmp(S.cat.version || '0', '1.9.1') >= 0;

const v1100 = () => !!S.cat && verCmp(S.cat.version || '0', '1.10.0') >= 0;

const v1110 = () => !!S.cat && verCmp(S.cat.version || '0', '1.11.0') >= 0;

const v1120 = () => !!S.cat && verCmp(S.cat.version || '0', '1.12.0') >= 0;

const v1130 = () => !!S.cat && verCmp(S.cat.version || '0', '1.13.0') >= 0;
const v1170 = () => !!S.cat && verCmp(S.cat.version || '0', '1.17.0') >= 0;

const v1180 = () => !!S.cat && verCmp(S.cat.version || '0', '1.18.0') >= 0;

const v1190 = () => !!S.cat && +(S.cat.api || 0) >= 19;

const v1200 = () => !!S.cat && +(S.cat.api || 0) >= 20;
const v1210 = () => !!S.cat && +(S.cat.api || 0) >= 21;
const v1220 = () => !!S.cat && +(S.cat.api || 0) >= 22;
const v1250 = () => !!S.cat && +(S.cat.api || 0) >= 25;
const v1270 = () => !!S.cat && +(S.cat.api || 0) >= 26;

const esNomina = (x) => !!x && v1270() && truthy(x.es_nomina);

const conTarea = (x) => !!x && !esTarea(x) && v1220() && truthy(x.con_tarea);

const vaLista = (l) => (l || []).filter((i) => i.estado !== 'fuera');

const esPrest = (c) => !!c && c.tipo === 'prestamo';
const r2 = (n) => Math.round((+n || 0) * 100) / 100;

const v151 = () => !!S.cat && verCmp(S.cat.version || '0', '1.5.1') >= 0;
const nomCat = (id) => (S.M.cat[id] ? S.M.cat[id].nombre : '');

const sumaTxt = (o) => Object.keys(o || {}).filter((m) => o[m]).map((m) => money(o[m], m)).join(' + ');
function verCmp(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}
const ctaLabel = (c) => c ? `${c.alias}${c.banco ? ' · ' + c.banco : ''}${c.terminacion ? ' ·· ' + c.terminacion : ''}` : '';
async function getRecs(force) {
  if (!S.recs || force) S.recs = (await api('rec.list', { todos: true })).items;
  return S.recs;
}

async function recPorId(id) {
  if (!id) return null;
  const r = (await getRecs().catch(() => [])).find((y) => y.id === id);
  if (r) return r;
  const x = await api('rec.get', { id }).catch(() => null);
  if (!x || !x.rec) return null;
  S.recs = null; 
  return x.rec;
}


function elegirArea(actual) {
  const aa = areasActivas();
  return new Promise((res) => {
    if (!aa.length) { toast('No tienes áreas asignadas. Pide al administrador que te dé acceso.', 'err'); return res(''); }
    if (aa.length === 1) return res(aa[0].id);
    let hecho = false;
    const m = modal({
      title: '¿De qué área es?',
      body: aa.map((a) => `<button type="button" class="sheet-opt" data-area="${esc(a.id)}">${marcaArea(a, true)}<span>${esc(a.nombre)}${a.descripcion ? `<small>${esc(a.descripcion)}</small>` : ''}</span>${a.id === actual ? ic('check') : ''}</button>`).join(''),
      onClose: () => { if (!hecho) res(''); }
    });
    $$('[data-area]', m.el).forEach((b) => b.addEventListener('click', () => { hecho = true; m.close(); res(b.dataset.area); }));
  });
}

function areaPick(id) {
  return `<div class="area-pick">${marcaArea(id)}<b>${esc(nomArea(id))}</b>${areasActivas().length > 1 ? '<button type="button" class="link" data-cambiar-area>Cambiar</button>' : ''}<input type="hidden" name="area_id" value="${esc(id)}"></div>`;
}
function enlazarArea(root, alCambiar) {
  const b = $('[data-cambiar-area]', root), inp = $('[name=area_id]', root);
  if (!b) return;
  b.addEventListener('click', async () => {
    const a = await elegirArea(inp.value);
    if (!a || a === inp.value || !inp.isConnected) return;
    inp.value = a;
    const caja = inp.closest('.area-pick');
    $('.dot', caja).style.background = colArea(a);
    $('b', caja).textContent = nomArea(a);
    if (alCambiar) alCambiar(a);
  });
}

function regresar(alterno) {
  S.pend.splice(0).forEach((x) => { if (x.url) URL.revokeObjectURL(x.url); });
  if (history.length > 1) history.back(); else go(alterno || '#/inicio', true);
}


let MODAL_N = 0;
function modal(o) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  const acts = o.actions || [], tid = 'mt' + (++MODAL_N), antes = document.activeElement;
  wrap.innerHTML = `<div class="modal ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="${tid}">
    <div class="modal-h"><h3 id="${tid}">${esc(o.title || '')}</h3><button class="icon-btn" data-close aria-label="Cerrar">${ic('x')}</button></div>
    <div class="modal-b">${o.body || ''}</div>
    ${acts.length ? `<div class="modal-f">${acts.map((a, i) => a === '|' ? '<span class="spacer"></span>' : `<button class="btn ${a.cls || ''}" data-act="${i}">${esc(a.label)}</button>`).join('')}</div>` : ''}
  </div>`;
  $('#modal-root').appendChild(wrap);
  
  const tecla = (ev) => {
    if (!wrap.isConnected) return document.removeEventListener('keydown', tecla, true);
    if (wrap !== $('#modal-root').lastElementChild) return;
    if (ev.key === 'Escape') { if (!$('[data-act]:disabled', wrap)) { ev.preventDefault(); salirConCuidado(); } return; }
    if (ev.key !== 'Tab') return;
    const fs = $$('a[href],button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),summary', wrap).filter((x) => x.offsetParent !== null);
    if (!fs.length) return;
    const pri = fs[0], ult = fs[fs.length - 1], en = document.activeElement;
    if (!wrap.contains(en)) { ev.preventDefault(); pri.focus(); }
    else if (ev.shiftKey && en === pri) { ev.preventDefault(); ult.focus(); }
    else if (!ev.shiftKey && en === ult) { ev.preventDefault(); pri.focus(); }
  };
  document.addEventListener('keydown', tecla, true);
  
  let escrito = false;
  wrap.addEventListener('input', (ev) => { if (ev.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=search]),textarea') && $('.modal-f .btn.primary', wrap)) escrito = true; });
  const salirConCuidado = async () => { if (!escrito || await confirmar('¿Descartar lo que escribiste?', 'Si cierras esta ventana se pierde lo que capturaste.', 'Descartar', true)) close(); };
  const close = () => {
    wrap.remove(); document.removeEventListener('keydown', tecla, true);
    if (o.onClose) o.onClose();
    if (antes && antes.isConnected && antes !== document.body && !$('#modal-root').lastElementChild) antes.focus({ preventScroll: true });
  };
  wrap.addEventListener('click', (ev) => { if (ev.target.closest('[data-close]')) close(); else if (ev.target === wrap) salirConCuidado(); });
  const intento = (e) => wrap.dispatchEvent(new CustomEvent('intento', { detail: e }));
  $$('[data-act]', wrap).forEach((b) => b.addEventListener('click', async () => {
    const a = acts[+b.dataset.act];
    if (!a.onClick) return close();
    const old = b.innerHTML;
    b.disabled = true; b.innerHTML = '<span class="spin"></span>';
    try { const r = await a.onClick(wrap, close); intento(r === false ? new Error('No se guardó.') : null); if (r !== false) close(); }
    catch (e) { const er = $('.err', wrap); if (er) er.textContent = e.message; else toast(e.message, 'err'); intento(e); }
    finally { if (b.isConnected) { b.disabled = false; b.innerHTML = old; } }
  }));
  if (o.onMount) o.onMount(wrap, close);
  const first = $('input:not([type=hidden]),select,textarea', wrap);
  if (first && window.innerWidth > 900) setTimeout(() => first.focus(), 60);
  return { el: wrap, close };
}
function confirmar(title, msg, okLabel, danger) {
  return new Promise((res) => {
    let done = false;
    modal({
      title, body: `<p style="margin:0">${esc(msg)}</p>`,
      actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: okLabel || 'Confirmar', cls: danger ? 'danger' : 'primary', onClick: () => { done = true; res(true); } }],
      onClose: () => { if (!done) res(false); }
    });
  });
}
function fieldHtml(f, v) {
  const val = v === undefined || v === null ? (f.def === undefined ? '' : f.def) : v;
  const lab = `<span>${esc(f.label)}${f.req ? ' *' : ''}</span>`;
  switch (f.type) {
    case 'select':
      return `<label class="fld">${lab}<select name="${f.k}">${f.options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(val) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>${f.hint ? `<p class="hint">${esc(f.hint)}</p>` : ''}</label>`;
    case 'check':
      return `<label class="chk"><input type="checkbox" name="${f.k}" ${truthy(val) || val === 'si' ? 'checked' : ''}><span>${esc(f.label)}</span></label>`;
    case 'textarea':
      return `<label class="fld">${lab}<textarea name="${f.k}" rows="${f.rows || 3}">${esc(val)}</textarea>${f.hint ? `<p class="hint">${esc(f.hint)}</p>` : ''}</label>`;
    case 'areas': {
      const sel = String(val || '').split(',').filter(Boolean);
      return `<div class="fld" data-areas="${f.k}">${lab}
        <label class="chk"><input type="checkbox" data-todas ${sel.length ? '' : 'checked'}><span><b>Todas las áreas</b> (incluye las que crees después)</span></label>
        <div data-lista ${sel.length ? '' : 'hidden'}>${S.cat.areas.map((a) => `<label class="chk"><input type="checkbox" value="${esc(a.id)}" ${sel.includes(a.id) ? 'checked' : ''}><span><i class="dot" style="background:${esc(a.color)};margin-right:6px"></i>${esc(a.nombre)}</span></label>`).join('')}</div></div>`;
    }
    case 'color':
      return `<label class="fld">${lab}<input type="color" name="${f.k}" value="${esc(val || '#1f5546')}"></label>`;
    default:
      return `<label class="fld">${lab}<input type="${f.type || 'text'}" name="${f.k}" value="${esc(val)}" ${f.max ? `maxlength="${f.max}"` : ''} ${f.im ? `inputmode="${f.im}"` : ''} ${f.ph ? `placeholder="${esc(f.ph)}"` : ''} ${f.list ? `list="${f.list}"` : ''}${f.may ? MAY() : ''} autocomplete="off">${f.hint ? `<p class="hint">${esc(f.hint)}</p>` : ''}</label>`;
  }
}
function readForm(el, fields) {
  const o = {};
  fields.forEach((f) => {
    if (f.type === 'areas') {
      const box = el.querySelector(`[data-areas="${f.k}"]`);
      const ids = $$('[data-lista] input:checked', box).map((x) => x.value);
      if (!$('[data-todas]', box).checked && !ids.length) throw new Error('Elige al menos un área o marca "Todas las áreas"');
      o[f.k] = $('[data-todas]', box).checked ? '' : ids.join(',');
      return;
    }
    const inp = el.querySelector(`[name="${f.k}"]`);
    if (!inp) return;
    o[f.k] = f.type === 'check' ? inp.checked : inp.value.trim();
    if (f.req && !o[f.k]) throw new Error(`Falta: ${f.label}`);
  });
  return o;
}


function pickFiles(opts) {
  opts = opts || {};
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = opts.camera ? 'image\u002F*' : (opts.accept || ACCEPT);
    if (opts.camera) inp.setAttribute('capture', 'environment');
    inp.multiple = !!opts.multiple;
    inp.style.display = 'none';
    document.body.appendChild(inp);
    let done = false;
    const fin = (v) => { if (done) return; done = true; inp.remove(); res(v); };
    inp.addEventListener('change', () => fin(Array.from(inp.files || [])));
    inp.addEventListener('cancel', () => fin([]));
    inp.click();
  });
}
function mimeOf(f) {
  const n = (f.name || '').toLowerCase();
  if (f.type) return f.type === 'application/xml' ? 'text/xml' : f.type;
  if (n.endsWith('.xml')) return 'text/xml';
  if (n.endsWith('.pdf')) return 'application/pdf';
  if (n.endsWith('.png')) return 'image/png';
  return 'image/jpeg';
}
async function loadBitmap(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) {
    const url = URL.createObjectURL(file);
    try { const img = new Image(); img.src = url; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
}
function toCanvas(src, maxSide) {
  const w0 = src.width, h0 = src.height, k = Math.min(1, maxSide / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const canvasBlob = (c, q) => new Promise((res) => c.toBlob(res, 'image/jpeg', q || 0.82));
async function prepararArchivo(file) {
  const mime = mimeOf(file);
  if (!/^image\x2F|application\x2Fpdf|text\x2Fxml/.test(mime)) throw new Error(`"${file.name}" no es imagen, PDF ni XML`);
  let out = file;
  if (/^image\x2F(jpeg|png|webp)/.test(mime) && file.size > 1.6 * 1024 * 1024) {
    try {
      const bmp = await loadBitmap(file);
      const blob = await canvasBlob(toCanvas(bmp, 2200), 0.85);
      out = new File([blob], (file.name || 'imagen').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch (e) { out = file; }
  }
  if (out.size > MAX_BYTES) throw new Error(`"${file.name}" supera 20 MB`);
  return { file: out, name: out.name || 'archivo', mime: mimeOf(out), tipo_doc: tipoSugerido(out), url: /^image\x2F/.test(mimeOf(out)) ? URL.createObjectURL(out) : '' };
}
function tipoSugerido(f, estatus) {
  const n = (f.name || '').toLowerCase(), m = mimeOf(f);
  if (m === 'text/xml') return 'Factura XML';
  if (/clabe|datos.?(de.?)?pago|datos.?banc/.test(n) && S.cat && (S.cat.tiposDoc || []).includes('Datos de pago')) return 'Datos de pago';
  if (estatus === 'Cotización' || /cotiz/.test(n)) return 'Cotización';
  if (m === 'application/pdf') return /factura|cfdi|invoice/.test(n) ? 'Factura PDF' : 'Comprobante de pago';
  if (/^escaneo/.test(n)) return 'Recibo o ticket';
  return 'Comprobante de pago';
}
function fileB64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = () => rej(new Error('No se pudo leer el archivo'));
    r.readAsDataURL(file);
  });
}
async function subirArchivo(gastoId, p) {
  const data = await fileB64(p.file);
  return api('files.upload', { gasto_id: gastoId, tipo_doc: p.tipo_doc, mime: p.mime, nombre: p.name, data });
}
function descargar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 30000);
}
function b64Blob(b64, mime) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: mime });
}


async function tkLeer(p, areaId, para) {
  let mime = 'image/jpeg', b64;
  if (p.mime === 'application/pdf') {
    if (p.file.size > 4.5 * 1024 * 1024) return null;
    mime = 'application/pdf'; b64 = await fileB64(p.file);
  } else {
    const bmp = await loadBitmap(p.file);
    b64 = await fileB64(await canvasBlob(toCanvas(bmp, 2000), 0.85));
  }
  return api('ticket.leer', Object.assign({ archivo: b64, mime, area_id: areaId || '' }, para ? { para } : {}));
}


async function jpegsToPdf(pages) {
  const enc = new TextEncoder(), chunks = [], offsets = [];
  let len = 0;
  const push = (d) => { const b = typeof d === 'string' ? enc.encode(d) : d; chunks.push(b); len += b.length; };
  const obj = (n, parts) => { offsets[n] = len; push(`${n} 0 obj\n`); parts.forEach(push); push('\nendobj\n'); };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const n = pages.length;
  obj(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
  obj(2, [`<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] /Count ${n} >>`]);
  pages.forEach((p, i) => {
    const W = 595.28, H = +(W * p.h / p.w).toFixed(2), pi = 3 + 3 * i;
    obj(pi, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${pi + 1} 0 R >> >> /Contents ${pi + 2} 0 R >>`]);
    obj(pi + 1, [`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`, p.bytes, '\nendstream']);
    const cs = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
    obj(pi + 2, [`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`]);
  });
  const size = 3 + 3 * n, xref = len;
  push(`xref\n0 ${size}\n0000000000 65535 f \n`);
  for (let k = 1; k < size; k++) push(`${String(offsets[k]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}

async function escanear() {
  const fs = await pickFiles({ camera: true });
  if (!fs.length) return null;
  try { await cargar('captura'); } catch (e) { toast(e.message, 'err'); return null; }
  const f = await Scanner.open(fs);
  return f ? prepararArchivo(f) : null;
}
async function elegirArchivos() {
  const fs = await pickFiles({ multiple: true });
  const out = [];
  for (const f of fs) { try { out.push(await prepararArchivo(f)); } catch (e) { toast(e.message, 'err'); } }
  return out;
}
function nuevoConArchivos(list) { if (!list || !list.length) return; S.pend = list; go('#/gasto/nuevo'); }
function hojaCaptura() {
  const m = modal({
    title: 'Registrar', body: `
      <button class="sheet-opt" data-o="scan">${ic('camera')}<span>Escanear comprobante<small>Foto de ticket, recibo o nota pagada en efectivo</small></span></button>
      <button class="sheet-opt" data-o="file">${ic('upload')}<span>Subir archivo<small>Factura PDF o XML, captura de transferencia, cotización</small></span></button>
      <button class="sheet-opt" data-o="manual">${ic('edit')}<span>Captura manual<small>Sin comprobante por ahora</small></span></button>
      ${cobrarOn() ? `<button class="sheet-opt" data-o="cobrar">${ic('cobrar')}<span>Pagué algo que me reembolsan<small>Queda por cobrar hasta que te lo paguen</small></span></button>` : ''}
      ${v170() && can('asistente') && verTotales() ? `<button class="sheet-opt" data-o="prestamo">${ic('parcial')}<span>Me prestaron dinero<small>Préstamo o crédito: la app lleva lo que debes y tus abonos</small></span></button>` : ''}
      ${can('asistente') ? `<button class="sheet-opt" data-o="encargar">${ic('user')}<span>${v160() ? 'Encargar un pago o una tarea' : 'Encargar un pago'}<small>${v160() ? 'Dile a alguien qué pagar o qué hacer, y para cuándo' : 'Dile a alguien qué pagar y para cuándo'}</small></span></button>` : ''}
      <button class="sheet-opt" data-o="sol">${ic('send')}<span>Solicitar un pago<small>Pide que se autorice y se pague a un proveedor</small></span></button>`
  });
  $$('[data-o]', m.el).forEach((b) => b.addEventListener('click', async () => {
    const o = b.dataset.o;
    m.close();
    if (o === 'manual') return go('#/gasto/nuevo');
    if (o === 'sol') return go('#/solicitud/nueva');
    if (o === 'cobrar') return go('#/gasto/nuevo?cobrar=1');
    if (o === 'encargar') return formPago();
    if (o === 'prestamo') return formPrestamo(null);
    const r = o === 'scan' ? await escanear() : await elegirArchivos();
    nuevoConArchivos(Array.isArray(r) ? r : r ? [r] : []);
  }));
}


const v152 = () => !!S.cat && verCmp(S.cat.version || '0', '1.5.2') >= 0;

const bancaOn = () => v152() && can('asistente');
const CAMPOS_BANCO = ['banco', 'clabe', 'cuenta', 'titular', 'referencia', 'tarjeta'];
const soloNum = (v) => String(v === null || v === undefined ? '' : v).replace(/[\s.\-]/g, '');
function clabeDv(c) { let t = 0; for (let i = 0; i < 17; i++) t += (+c[i] * [3, 7, 1][i % 3]) % 10; return (10 - (t % 10)) % 10; }
const clabeOk = (c) => /^\d{18}$/.test(c) && clabeDv(c) === +c[17];
const clabeFmt = (c) => { c = String(c || ''); return /^\d{18}$/.test(c) ? `${c.slice(0, 3)} ${c.slice(3, 6)} ${c.slice(6, 17)} ${c.slice(17)}` : c; };
const tieneBanco = (p) => !!p && CAMPOS_BANCO.some((k) => p[k]);
const ult4 = (v) => '···' + String(v).slice(-4);
const resumenBanco = (p) => [p.banco, p.clabe ? 'CLABE ' + ult4(p.clabe) : '', p.cuenta ? 'cuenta ' + ult4(p.cuenta) : '', p.tarjeta ? 'tarjeta ' + ult4(p.tarjeta) : ''].filter(Boolean).join(' · ') || 'Con datos para pagar';

const resumenCorto = (p) => [p.banco, p.clabe ? 'CLABE ' + ult4(p.clabe) : p.cuenta ? 'cuenta ' + ult4(p.cuenta) : p.tarjeta ? 'tarjeta ' + ult4(p.tarjeta) : ''].filter(Boolean).join(' · ');


const luhnOk = (c) => {
  if (!/^\d{15,16}$/.test(c)) return false;
  let t = 0;
  for (let i = 0; i < c.length; i++) { let d = +c[c.length - 1 - i]; if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; } t += d; }
  return t % 10 === 0;
};
const tarjetaFmt = (c) => { c = String(c || ''); return /^\d{16}$/.test(c) ? c.replace(/(\d{4})(?=\d)/g, '$1 ') : /^\d{15}$/.test(c) ? `${c.slice(0, 4)} ${c.slice(4, 10)} ${c.slice(10)}` : c; };

function estadoTarjeta(v) {
  const c = soloNum(v);
  if (!c) return { ok: true, msg: '' };
  if (!/^\d+$/.test(c)) return { ok: false, msg: 'El número de tarjeta solo lleva números' };
  if (c.length === 18) return { ok: false, msg: 'Ese número tiene 18 dígitos: es una CLABE. Va en el campo de la CLABE.' };
  if (c.length < 15) return { ok: false, parcial: true, msg: `Van ${c.length} de 16 dígitos` };
  if (c.length > 16) return { ok: false, msg: `Sobran ${c.length - 16}: la tarjeta lleva 16 dígitos` };
  if (luhnOk(c)) return { ok: true, msg: 'Número de tarjeta válido' };
  return c.length === 15 ? { ok: false, parcial: true, msg: 'Van 15 de 16 dígitos' } : { ok: false, msg: 'No es válido: algún dígito no coincide. Revísalo contra la tarjeta.' };
}

function estadoClabe(v) {
  const c = soloNum(v);
  if (!c) return { ok: true, msg: '' };
  if (!/^\d+$/.test(c)) return { ok: false, msg: 'La CLABE solo lleva números' };
  if (c.length < 18) return { ok: false, parcial: true, msg: `Van ${c.length} de 18 dígitos` };
  if (c.length > 18) return { ok: false, msg: `Sobran ${c.length - 18}: la CLABE lleva 18 dígitos` };
  if (!clabeOk(c)) return { ok: false, msg: 'No es válida: algún dígito no coincide. Revísala contra el dato original.' };
  const b = (S.cat.bancos || {})[c.slice(0, 3)] || '';
  return { ok: true, banco: b, msg: 'CLABE válida' + (b ? ' · ' + b : '') };
}

function revisarBanco(d) {
  const clabe = soloNum(d.clabe), cuenta = soloNum(d.cuenta), tarjeta = v160() ? soloNum(d.tarjeta) : '';
  if (clabe) {
    if (!/^\d+$/.test(clabe)) throw new Error('La CLABE solo lleva números');
    if (clabe.length === 15 || clabe.length === 16) throw new Error(v160() ? 'La CLABE lleva 18 dígitos. Si es un número de tarjeta, escríbelo en «Tarjeta para depósito».' : 'La CLABE lleva 18 dígitos. Si es un número de tarjeta, la app no los guarda: pide la CLABE.');
    if (clabe.length !== 18) throw new Error(`La CLABE lleva 18 dígitos y esta tiene ${clabe.length}`);
    if (!clabeOk(clabe)) throw new Error('La CLABE no es válida: algún dígito no coincide. Revísala contra el dato original.');
  }
  if (cuenta) {
    if (!/^\d+$/.test(cuenta)) throw new Error('El número de cuenta solo lleva números');
    if (cuenta.length === 18) throw new Error('Ese número tiene 18 dígitos: es una CLABE. Escríbela en el campo de la CLABE.');
    if (cuenta.length === 15 || cuenta.length === 16) throw new Error(v160() ? 'Eso parece un número de tarjeta: escríbelo en «Tarjeta para depósito».' : 'Eso parece un número de tarjeta. La app no guarda números de tarjeta: pide la CLABE o el número de cuenta.');
    if (cuenta.length < 4 || cuenta.length > 14) throw new Error('Revisa el número de cuenta: lleva de 4 a 14 dígitos');
  }
  if (tarjeta) {
    if (!/^\d+$/.test(tarjeta)) throw new Error('El número de tarjeta solo lleva números');
    if (tarjeta.length === 18) throw new Error('Ese número tiene 18 dígitos: es una CLABE. Escríbela en el campo de la CLABE.');
    if (tarjeta.length !== 16 && tarjeta.length !== 15) throw new Error(`El número de tarjeta lleva 16 dígitos y este tiene ${tarjeta.length}`);
    if (!luhnOk(tarjeta)) throw new Error('El número de tarjeta no es válido: algún dígito no coincide. Revísalo contra la tarjeta.');
  }
  const o = { banco: String(d.banco || '').trim(), clabe, cuenta, titular: may(String(d.titular || '').trim()), referencia: String(d.referencia || '').trim() };
  
  if (v160()) o.tarjeta = tarjeta;
  return o;
}
const NOTA_TARJETA = () => (v160() ? 'De una tarjeta se guarda solo el número, para depositarle: nunca la fecha de vencimiento ni el código de seguridad.' : 'La app no guarda números de tarjeta.');

function camposBanco(p) {
  p = p || {};
  const bancos = Object.values(S.cat.bancos || {}).sort((a, b) => a.localeCompare(b));
  return `<div class="banco-campos" data-banco-campos>
    <label class="fld"><span>CLABE interbancaria (18 dígitos)</span><input name="b_clabe" inputmode="numeric" autocomplete="off" maxlength="26" placeholder="Para transferir desde cualquier banco" value="${esc(clabeFmt(p.clabe))}"><p class="hint" data-clabe-msg></p></label>
    <div class="grid2 stack"><label class="fld"><span>Banco</span><input name="b_banco" maxlength="60" autocomplete="off" list="dlBancos" value="${esc(p.banco || '')}"></label>
      <label class="fld"><span>Número de cuenta</span><input name="b_cuenta" inputmode="numeric" autocomplete="off" maxlength="20" placeholder="Si pagan del mismo banco" value="${esc(p.cuenta || '')}"></label></div>
    <datalist id="dlBancos">${bancos.map((b) => `<option value="${esc(b)}">`).join('')}</datalist>
    ${v160() ? `<label class="fld"><span>Tarjeta para depósito (16 dígitos)</span><input name="b_tarjeta" inputmode="numeric" autocomplete="off" maxlength="23" placeholder="Para depositarle en Practicaja o en tienda" value="${esc(tarjetaFmt(p.tarjeta))}"><p class="hint" data-tarjeta-msg></p></label>` : ''}
    <label class="fld"><span>A nombre de</span><input name="b_titular" maxlength="120" autocomplete="off"${MAY()} placeholder="Si es distinto del nombre del proveedor" value="${esc(p.titular || '')}"></label>
    <label class="fld"><span>Referencia que pide (opcional)</span><input name="b_referencia" maxlength="60" autocomplete="off" placeholder="Número de casa, de cliente o de contrato" value="${esc(p.referencia || '')}"></label>
  </div>`;
}

const numerosDe = (texto) => String(texto || '').split(/[^\d\s.\-]+/).map(soloNum).filter(Boolean);

function enlazarBanco(el) {
  const inC = $('[name=b_clabe]', el), inB = $('[name=b_banco]', el), inN = $('[name=b_cuenta]', el), msg = $('[data-clabe-msg]', el);
  if (!inC) return;
  let puesto = ''; 
  const pintar = () => {
    const e = estadoClabe(inC.value);
    msg.textContent = e.msg;
    msg.className = 'hint' + (!e.msg || e.parcial ? '' : e.ok ? ' ok' : ' bad');
    if (e.ok && e.banco && (!inB.value.trim() || inB.value === puesto)) { inB.value = e.banco; puesto = e.banco; }
  };
  inC.addEventListener('input', pintar);
  inC.addEventListener('blur', () => { const c = soloNum(inC.value); if (/^\d{18}$/.test(c)) inC.value = clabeFmt(c); });
  
  const pegado = (ev) => { const cd = ev.clipboardData || window.clipboardData; return cd ? String(cd.getData('text') || '') : ''; };
  inC.addEventListener('paste', (ev) => {
    const t = pegado(ev);
    if (!/[^\d\s.\-]/.test(t)) return; 
    const nums = numerosDe(t), clabes = nums.filter((x) => x.length === 18), cuentas = nums.filter((x) => x.length >= 7 && x.length <= 14);
    if (clabes.length !== 1) return;
    ev.preventDefault();
    inC.value = clabes[0];
    if (inN && !inN.value.trim() && cuentas.length === 1) inN.value = cuentas[0];
    inC.dispatchEvent(new Event('input', { bubbles: true }));
  });
  if (inN) inN.addEventListener('paste', (ev) => {
    const t = pegado(ev);
    if (!/[^\d\s.\-]/.test(t)) return;
    const cuentas = numerosDe(t).filter((x) => x.length >= 4 && x.length <= 14);
    if (cuentas.length !== 1) return;
    ev.preventDefault();
    inN.value = cuentas[0];
    inN.dispatchEvent(new Event('input', { bubbles: true }));
  });
  
  const inT = $('[name=b_tarjeta]', el), msgT = $('[data-tarjeta-msg]', el);
  if (inT) {
    const pintarT = () => {
      const e = estadoTarjeta(inT.value);
      msgT.textContent = e.msg || 'Solo el número de la tarjeta: nunca la fecha de vencimiento ni el código de seguridad.';
      msgT.className = 'hint' + (!e.msg || e.parcial ? '' : e.ok ? ' ok' : ' bad');
    };
    inT.addEventListener('input', pintarT);
    inT.addEventListener('blur', () => { const c = soloNum(inT.value); if (luhnOk(c)) inT.value = tarjetaFmt(c); });
    inT.addEventListener('paste', (ev) => {
      const t = pegado(ev);
      if (!/[^\d\s.\-]/.test(t)) return;
      const tarjetas = numerosDe(t).filter((x) => x.length === 16 || x.length === 15);
      if (tarjetas.length !== 1) return;
      ev.preventDefault();
      inT.value = tarjetas[0];
      inT.dispatchEvent(new Event('input', { bubbles: true }));
    });
    pintarT();
  }
  pintar();
}
function leerBanco(el) {
  const v = (k) => { const i = $(`[name=b_${k}]`, el); return i ? i.value : ''; };
  return revisarBanco({ banco: v('banco'), clabe: v('clabe'), cuenta: v('cuenta'), titular: v('titular'), referencia: v('referencia'), tarjeta: v('tarjeta') });
}

function bloquePago(pago, x, sinTitulo) {
  if (!pago) return '';
  const fila = (k, v, copia, ok, cls) => (v ? `<div class="pay-r"><div><small>${esc(k)}</small><b class="${cls || ''}">${esc(v)}</b></div>${copia ? `<button type="button" class="btn sm" data-copiar="${esc(copia)}" data-ok="${esc(ok)}" aria-label="Copiar ${esc(k)}">${ic('copy')}Copiar</button>` : ''}</div>` : '');
  const monto = x && +x.monto > 0 ? +x.monto : 0, nombre = pago.titular || pago.nombre;
  return `<div class="pay-box ${sinTitulo ? 'sin-t' : ''}" data-pay>
    ${sinTitulo ? '' : `<div class="pay-h">${ic('copy')}Datos para pagar</div>`}
    ${fila('CLABE', clabeFmt(pago.clabe), pago.clabe, 'CLABE copiada', 'num')}
    ${fila('Número de cuenta', pago.cuenta, pago.cuenta, 'Número de cuenta copiado', 'num')}
    ${fila('Tarjeta para depósito', tarjetaFmt(pago.tarjeta), pago.tarjeta, 'Número de tarjeta copiado', 'num')}
    ${fila('Banco', pago.banco)}
    ${fila('A nombre de', nombre, nombre, 'Nombre copiado')}
    ${fila('Referencia', pago.referencia, pago.referencia, 'Referencia copiada')}
    ${monto ? fila('Monto', money(monto, x.moneda), monto.toFixed(2), 'Monto copiado', 'num') : ''}
    <p class="hint">${pago.act ? `Datos registrados el ${esc(fdate(pago.act))}. ` : ''}Si te piden pagar a otra cuenta, confírmalo antes de pagar.</p>
  </div>`;
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-copiar]');
  if (!b) return;
  ev.preventDefault();
  
  if (!copiarYa(b.dataset.copiar) && !navigator.clipboard) { toast('No se pudo copiar. Mantén presionado el dato para copiarlo.', 'err'); return; }
  toast(b.dataset.ok || 'Copiado');
  if (b.dataset.listo) return;
  const antes = b.innerHTML;
  b.dataset.listo = '1';
  b.innerHTML = ic('check') + 'Copiado';
  setTimeout(() => { if (b.isConnected) { b.innerHTML = antes; delete b.dataset.listo; } }, 1600);
});

function enlazarProvBanco(inp, caja) {
  let abierto = false, de = null;
  const prov = () => { const t = inp.value.trim(); return t ? (S.cat.proveedores.find((x) => x.nombre.toLowerCase() === t.toLowerCase()) || { id: '', nombre: t }) : null; };
  const pintar = () => {
    const p = prov(), clave = p ? (p.id || '*') : '';
    
    if (clave === de) return;
    abierto = false; de = clave;
    if (!p) { caja.innerHTML = `<p class="hint" style="margin:0">Al escribirlo podrás agregar su CLABE${v160() ? ', su cuenta o su tarjeta para depósito' : ' y su cuenta'}, para que quien pague las copie y pegue.</p>`; return; }
    caja.innerHTML = tieneBanco(p)
      ? `<div class="banco-res">${ic('check')}<span><b>${esc(resumenBanco(p))}</b><small>Quien haga el pago los podrá copiar y pegar</small></span><button type="button" class="link" data-banco-abrir>Cambiar</button></div>`
      : `<button type="button" class="link" data-banco-abrir>${ic('plus')}Agregar sus datos bancarios (CLABE, cuenta${v160() ? ' o tarjeta' : ''})</button>`;
    $('[data-banco-abrir]', caja).addEventListener('click', () => {
      abierto = true;
      caja.innerHTML = `${camposBanco(p)}<button type="button" class="link" data-banco-cerrar>${tieneBanco(p) ? 'Dejarlos como estaban' : 'No agregar datos bancarios'}</button>`;
      enlazarBanco(caja);
      $('[data-banco-cerrar]', caja).addEventListener('click', () => { abierto = false; de = null; pintar(); });
      const c = $('[name=b_clabe]', caja);
      if (c) c.focus();
    });
  };
  inp.addEventListener('input', pintar);
  inp.addEventListener('change', pintar);
  pintar();
  return { leer: () => (abierto ? leerBanco(caja) : null) };
}

function tipoParaEncargo(f) {
  const t = (f.name || '').toLowerCase(), hay = (k) => (S.cat.tiposDoc || []).includes(k);
  if (f.mime === 'text/xml') return 'Factura XML';
  if (/cotiz|presupuesto/.test(t) && hay('Cotización')) return 'Cotización';
  if (/clabe|datos.?(de.?)?pago|datos.?banc/.test(t) && hay('Datos de pago')) return 'Datos de pago';
  if (/factura|cfdi|invoice/.test(t) && f.mime === 'application/pdf') return 'Factura PDF';
  return 'Recibo o ticket';
}

function enlazarAdjuntos(el, caja, lista, alAgregar) {
  const tipos = (S.cat.tiposDoc || []).filter((t) => t !== 'Comprobante de pago' && t !== 'Comprobante de reembolso').map((t) => ({ value: t, label: t }));
  const pintar = () => {
    caja.innerHTML = lista.map((f, i) => `<div class="att"><div class="th">${f.url ? `<img src="${f.url}" alt="">` : f.mime === 'text/xml' ? 'XML' : 'PDF'}</div>
      <div class="meta"><b>${esc(f.name)}</b><small>${kb(f.file.size)}</small><select data-tipo="${i}" aria-label="Tipo de documento">${opts(tipos, f.tipo_doc)}</select></div>
      <button type="button" class="icon-btn" data-quitar="${i}" aria-label="Quitar">${ic('x')}</button></div>`).join('');
    $$('[data-tipo]', caja).forEach((x) => x.addEventListener('change', () => { lista[+x.dataset.tipo].tipo_doc = x.value; }));
    $$('[data-quitar]', caja).forEach((b) => b.addEventListener('click', () => { const f = lista.splice(+b.dataset.quitar, 1)[0]; if (f && f.url) URL.revokeObjectURL(f.url); pintar(); }));
  };
  $$('[data-f]', el).forEach((b) => b.addEventListener('click', async () => {
    const x = b.dataset.f === 'scan' ? await escanear() : await elegirArchivos();
    const nuevos = Array.isArray(x) ? x : x ? [x] : [];
    nuevos.forEach((f) => { f.tipo_doc = tipoParaEncargo(f); lista.push(f); });
    pintar();
    if (alAgregar && nuevos.length) alAgregar(nuevos);
  }));
  pintar();
}


function gastoItem(g, marca, egreso) {
  const pend = g.estatus !== 'Pagado';
  
  const rb = cobrarOn() && g.cobrar_a && +g.por_cobrar > 0 ? (g.saldo_cobrar > 0 ? '<span class="tag warn">Por cobrar</span>' : '<span class="tag ok">Cobrado</span>') : '';
  
  
  
  const datos = [['gc-f', fdateS(g.fecha), ''], ['gc-p', nomProv(g.proveedor_id), 1], ['gc-a', nomArea(g.area_id), 1]].filter((x) => x[1])
    .map((x) => `<span class="${x[0]}"${x[2] ? ` title="${esc(x[1])}"` : ''}>${esc(x[1])}</span>`).join('<span class="gc-sep"> · </span>');
  return `<a class="gi" href="#/gasto/${esc(g.id)}" data-gid="${esc(g.id)}">
    <i class="dot" style="background:${esc(colArea(g.area_id))}"></i>
    <div class="gi-b"><div class="gi-l"><div class="gi-t" title="${esc(g.concepto)}">${esc(g.concepto)}</div><div class="gi-m ${pend ? 'dim' : ''}">${sobreOculto(g) ? '<span class="mto-sobre">Sobre cerrado</span>' : money(g.monto, g.moneda)}</div></div>
      <div class="gi-l"><div class="gi-s">${datos}</div>
      <div class="gi-f">${egreso ? '<span class="tag danger tag-mov">Egreso</span>' : ''}${pend ? `<span class="tag ${g.estatus === 'Pendiente' ? 'warn' : ''}">${esc(g.estatus)}</span>` : ''}${rb}${truthy(g.oculto) && verTotales() ? `<span class="mini" title="Sobre cerrado: quien lo entregó no ve el monto">${ic('eyeoff')}</span>` : ''}${truthy(g.prestamo) && v170() ? `<span class="mini" title="Abono a un préstamo: solo sus intereses cuentan como gasto">${ic('parcial')}abono</span>` : g.cxp_id && v160() && verTotales() ? `<span class="mini" title="Anticipo o pago parcial: en su detalle ves cuánto falta">${ic('parcial')}parcial</span>` : ''}
      ${g.archivos ? `<span class="mini" title="Comprobantes" data-clip>${ic('clip')}${g.archivos}</span>` : (pend ? '' : '<span class="mini warn">Sin comprobante</span>')}
      ${truthy(g.validado) ? `<span class="mini ok" title="Validado" aria-label="Validado">${ic('check')}</span>` : ''}${typeof marca === 'string' ? marca : ''}</div></div></div></a>`;
}

function ingresoItem(x) {
  const gs = x.gastos || [], n = +x.n_gastos || gs.length, uno = n === 1 && gs[0];
  const por = uno ? `por ${gs[0].concepto}` : n > 1 ? `por ${plural(n, 'gasto')}` : '';
  const quien = x.deudor || nomDeu(x.deudor_id);
  const datos = [['gc-f', fdateS(x.fecha), ''], ['gc-p', por, 1], ['gc-a', x.area_id ? nomArea(x.area_id) : 'Varias áreas', 1]].filter((y) => y[1])
    .map((y) => `<span class="${y[0]}"${y[2] ? ` title="${esc(y[1])}"` : ''}>${esc(y[1])}</span>`).join('<span class="gc-sep"> · </span>');
  return `<a class="gi gi-ing" href="${uno ? '#/gasto/' + esc(gs[0].id) : '#/cobrar?ver=cobrados'}">
    <i class="dot" style="background:${x.area_id ? esc(colArea(x.area_id)) : 'var(--faint)'}"></i>
    <div class="gi-b"><div class="gi-l"><div class="gi-t">${esc(quien ? 'Pago de ' + quien : 'Pago recibido')}</div><div class="gi-m">+ ${money(x.monto, x.moneda)}</div></div>
      <div class="gi-l"><div class="gi-s">${datos}</div><div class="gi-f"><span class="tag ok tag-mov">Ingreso</span></div></div></div></a>`;
}
const atraso = (n) => `Atrasado ${plural(n, 'día')}`;
function estadoRec(r) {
  if (r.estado === 'inactivo') return r.frecuencia === 'unica' && r.ultimo_pago ? `${esTarea(r) ? 'Hecha' : conTarea(r) ? 'Hecha y pagada' : 'Pagado'} el ${fdate(r.ultimo_pago)}` : 'En pausa';
  if (r.dias < 0) return atraso(-r.dias);
  if (r.dias === 0) return 'Es para hoy';
  if (r.dias === 1) return 'Es para mañana';
  return `En ${r.dias} días`;
}
const cajaFecha = (ymd) => { const [y, m, d] = parts(ymd); return `<b>${d}</b><small>${MESC[m - 1]}${y !== new Date().getFullYear() ? ' ' + String(y).slice(2) : ''}</small>`; };
const PEND = new Map(); 
function cuandoPend(x) {
  if (x.dias === null || x.dias === undefined) return 'Sin fecha';
  if (x.dias < 0) return atraso(-x.dias);
  if (x.dias === 0) return 'Es para hoy';
  if (x.dias === 1) return 'Es para mañana';
  return `En ${x.dias} días`;
}

function recComoPend(r) {
  return {
    tipo: 'rec', id: r.id, area_id: r.area_id, concepto: r.nombre, categoria_id: r.categoria_id || '', proveedor_id: r.proveedor_id, monto: +r.monto || 0, moneda: r.moneda || 'MXN',
    fecha: r.proxima || '', dias: r.dias === 9999 ? null : r.dias, estado: r.estado, encargado_id: r.responsable_id || '', urgente: false, pide_comprobante: truthy(r.pide_comprobante), pide_firma: truthy(r.pide_firma),
    tipo_pago: r.tipo_pago || '', notas: r.notas || '', archivos: v15() ? -1 : 0, avisar: '', frecuencia: r.frecuencia, puede_pagar: can('registrador') && !!r.activo,
    cobrar_a: r.cobrar_a || '', por_cobrar: +r.por_cobrar || 0, rb_parte: r.rb_parte || '', monto_variable: truthy(r.monto_variable), pidio: r.pidio || null,
    orden: +r.orden || 0, oculto: truthy(r.oculto), tarea: truthy(r.tarea), con_tarea: truthy(r.con_tarea), hora: r.hora || '', comprobante_previo: false, cxp_id: r.cxp_id || '', prestamo: false,
    es_nomina: truthy(r.es_nomina), nomina: Array.isArray(r.nomina) ? r.nomina : [], disp: r.disp || null
  };
}


const esTarea = (x) => !!x && truthy(x.tarea);
/* Quién lo dispersa: a veces los pagos se le encargan a alguien (el gerente) y se le transfiere un solo total. El servidor lo ofrece (dispersa).
   disp: { p: proveedor, nombre, siempre, e: la transferencia si ya se le hizo }. Lo ya transferido no se debe: solo falta marcarlo. */
const dispersaOn = () => !!(S.cat && S.cat.dispersa);
const dispDe = (x) => (dispersaOn() && x && x.disp) || null;
const entregaCola = (x) => (dispersaOn() && x && SALIDA.on() ? SALIDA.items.find((e) => e.accion === 'entregas.guardar' && e.payload.items.some((i) => i.tipo === x.tipo && i.id === x.id)) : null) || null;
const entregaDe = (x) => { const d = dispDe(x), q = d && d.e ? null : entregaCola(x); return d && d.e ? d.e : q ? { local: true, fecha: q.payload.fecha, tipo_pago: q.payload.tipo_pago } : null; };
const provPend = (x) => { const d = dispDe(x); return d ? d.p : x.proveedor_id || ''; };
const dispMini = (x) => { const e = entregaDe(x); return !e ? '' : e.local ? `<span class="mini">${ic('nube')}transferencia por enviar</span>` : `<span class="mini ok" data-transferido>${ic('check')}ya se le transfirió</span>`; };

const sobreOculto = (x) => !!x && truthy(x.oculto) && !verTotales();

const horaTxt = (h) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(h || '')); return m ? `${+m[1] % 12 || 12}:${m[2]} ${+m[1] < 12 ? 'a. m.' : 'p. m.'}` : ''; };

const horario = (x) => !x || !x.hora ? '' : x.hora_fin ? `${horaTxt(x.hora)} a ${horaTxt(x.hora_fin)}` : horaTxt(x.hora);

const yaPasoHora = (x) => {
  if (!x || !x.hora || x.fecha !== today()) return false;
  const lim = x.hora_fin || x.hora, d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` > lim;
};

const fondoTxt = (saldo) => (+saldo >= 0 ? `Te quedan ${money(+saldo, 'MXN')} de efectivo` : `Pusiste ${money(-saldo, 'MXN')} de tu bolsa`);
const vueloBonito = (v) => { const m = /^([A-Z0-9]{2,3}?)(\d+[A-Z]?)$/.exec(String(v || '')); return m ? `${m[1]} ${m[2]}` : String(v || ''); };

const horaDe = (s) => horaTxt(String(s || '').slice(11, 16));

const TIPOS_COMPROBANTE = ['Comprobante de pago', 'Recibo o ticket', 'Firma de recibido'];

function efeTxt(x) {
  const mio = x.encargado_id === S.user.id || !verTotales(), ed = String(x.efectivo_de || '');
  if (ed === 'fondo') return mio ? 'de tu efectivo' : 'de su efectivo';
  if (ed === 'cuenta' && !mio) { const c = S.cat.cuentas.find((y) => y.id === x.efectivo_cta); return c ? 'de ' + (c.alias || 'la caja') : 'de tu caja'; }
  return 'efectivo aparte';
}

function campoComprobante(valor) {
  return `<label class="fld" data-comp-pide><span>Al pagarlo, pedir</span><select name="comprobante">
    ${[['', 'Nada'], ['ticket', 'Ticket, captura o factura'], ['firma', 'Firma de quien recibe']].map(([k, t]) => `<option value="${k}"${valor === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
    <p class="hint" data-comp-pide-hint></p></label>`;
}
const valorComprobante = (r, porOmision) => (truthy(r.pide_firma) ? 'firma' : truthy(r.pide_comprobante) ? 'ticket' : porOmision || '');
function textoComprobante(k, ef) {
  return k === 'firma' ? (ef ? 'Quien recibe firma en el celular de quien paga. Si al final se paga de otra forma, basta la captura o el ticket.'
    : 'La firma va cuando se paga en efectivo; si se paga de otra forma, basta la captura o el ticket.')
    : k === 'ticket' ? 'Foto del ticket, captura de la transferencia o factura.' : 'Al pagarlo solo se avisa en la app que ya quedó.';
}

function pintarOpcionesEfe(sel, hint, { area, encargado, previo, cuentaPrevia, admin }) {
  const deFondo = encargado ? (encargado === S.user.id ? 'De tu fondo' : 'Del fondo de ' + String(nomUser(encargado) || '').trim().split(/\s+/)[0]) : 'Del fondo de quien paga';
  const cajas = admin ? S.cat.cuentas.filter((c) => (c.activo || c.id === cuentaPrevia) && enArea(c, area) && /efectivo/i.test(String(c.tipo || ''))) : [];
  const op = [{ value: 'fondo', label: deFondo }].concat(cajas.map((c) => ({ value: 'cta:' + c.id, label: 'De ' + (c.alias || ctaLabel(c)) })));
  if (!cajas.length) op.push({ value: 'aparte', label: 'Se lo doy aparte' });
  sel.innerHTML = opts(op, op.some((o) => o.value === previo) ? previo : 'fondo');
  const vv = sel.value;
  if (hint) hint.textContent = vv === 'fondo' ? 'Al registrar el pago se descuenta de su fondo de efectivo.'
    : vv === 'aparte' ? 'No se descuenta de su fondo: tú se lo das aparte.'
      : `No se descuenta de su fondo: queda como pagado con el efectivo de «${sel.options[sel.selectedIndex].text.replace(/^De /, '')}».`;
}

function leerEfe(sel, tipoPago, d) {
  const ev = esEfectivo(tipoPago) ? sel.value : '';
  d.efectivo_de = ev.startsWith('cta:') ? 'cuenta' : ev;
  if (ev.startsWith('cta:')) d.cuenta_id = ev.slice(4);
}
const botonCola = () => `<a class="btn sm en-cola" href="#/porenviar">${ic('send')}Por enviar</a>`;
function pendItem(x, ordenando) {
  const k = x.tipo + ':' + x.id;
  if (x.lista) x.lista = SALIDA.conMarcas(x, x.lista);
  PEND.set(k, x);
  const tarea = esTarea(x), ct = conTarea(x), comoTarea = tarea || ct;
  const quien = dispDe(x) ? 'Lo dispersa ' + dispDe(x).nombre : x.encargado_id ? (x.encargado_id === S.user.id ? (verTotales() ? (comoTarea ? 'La haces tú' : 'Lo pagas tú') : '') : (comoTarea ? 'La hace ' : 'Lo paga ') + nomUser(x.encargado_id)) : (verTotales() ? 'Sin encargado' : '');
  
  const conDatos = !!x.pago && !tarea;
  const verTxt = conDatos ? `${ic('copy')}Datos para pagar` : 'Ver', verCls = conDatos ? 'btn sm' : 'btn sm ghost';
  const ver = x.tipo === 'sol' ? `<a class="${verCls}" href="#/solicitud/${esc(x.id)}">${verTxt}</a>`
    : v15() ? `<button class="${verCls}" data-ver-pago="${esc(k)}">${verTxt}</button>`
      : (can('asistente') ? `<button class="btn sm ghost" data-edit-rec="${esc(x.id)}" aria-label="Editar">${ic('edit')}</button>` : '');
  
  const comp = tarea ? '' : x.comprobante_previo ? `<span class="mini ok">${ic('check')}comprobante ya adjunto</span>` : x.pide_firma ? `<span class="mini" data-pide-firma>${ic('firma')}con firma</span>` : x.pide_comprobante ? `<span class="mini">${ic('clip')}con comprobante</span>` : '';
  const sobre = !tarea && truthy(x.oculto) && verTotales() ? `<span class="mini">${ic('eyeoff')}sobre cerrado</span>` : '';
  const hora = (tarea || v1130()) && x.hora ? `<span class="mini${yaPasoHora(x) ? ' tarde' : ''}">${ic('clock')}${esc(horario(x))}${yaPasoHora(x) ? ' · ya pasó' : ''}</span>` : '';
  
  const vueloBtn = tarea && x.vuelo && v1120() ? `<button class="btn sm" data-vuelo="${esc(k)}" aria-label="Estado del vuelo ${esc(vueloBonito(x.vuelo))}">${ic('avion')}${esc(vueloBonito(x.vuelo))}</button>` : '';
  const parcial = !tarea && x.cxp_id && verTotales() ? `<span class="mini">${ic('parcial')}${truthy(x.prestamo) ? 'abono a préstamo' : 'pago parcial'}</span>` : '';
  
  const efe = !tarea && v1170() && x.efectivo_de && esEfectivo(x.tipo_pago) ? `<span class="mini" data-efe>${ic('billete')}${esc(efeTxt(x))}</span>` : '';
  
  const lst = v1110() && Array.isArray(x.lista) && x.lista.length && x.tipo === 'rec' ? x.lista : null;
  const lstVa = lst ? vaLista(lst) : [];
  const lstBtn = lst ? `<button class="btn sm" data-compras="${esc(k)}" aria-label="Lista de compras: ${lstVa.filter((i) => i.estado).length} de ${lstVa.length} marcados">${ic('carrito')}${lstVa.filter((i) => i.estado).length}/${lstVa.length}</button>` : '';
  if (lst && !ordenando) return compraItem(x, k, { quien, ver, hora: hora + comp + sobre + parcial + efe + rbEncMini(x) + estadoMonto(x), tarea, lstVa });
  if (esNomina(x) && !ordenando) return nominaItem(x, k, { quien, tags: hora + (entregaDe(x) ? '' : comp) + efe + dispMini(x) });
  
  const acciones = ordenando ? `<span class="ord-b"><button type="button" class="icon-btn" data-mover="-1" aria-label="Subir ${esc(x.concepto)}">${ic('chevU')}</button><button type="button" class="icon-btn" data-mover="1" aria-label="Bajar ${esc(x.concepto)}">${ic('chevD')}</button></span>`
    : SALIDA.de(x) ? `${ver}${botonCola()}`
    : tarea ? `${ver}${vueloBtn}${lstBtn}${x.puede_pagar ? `<button class="btn sm primary" data-hecha="${esc(k)}">Marcar hecha</button>` : ''}`
      : puedePonerMonto(x) ? `${ver}<button class="btn sm primary" data-poner-monto="${esc(k)}">Poner monto</button>`
        : esperaMonto(x) ? `${ver}${puedePedirMonto(x) ? `<button class="btn sm primary" data-pedir-monto="${esc(k)}">${pedirTxt(x)}</button>` : ''}`
          : `${ver}${lstBtn}${x.puede_pagar ? `<button class="btn sm${dispDe(x) && !entregaDe(x) ? '' : ' primary'}" data-pagar="${esc(k)}">${sobreOculto(x) ? 'Registrar entrega' : ct ? 'Hecha y pagada' : entregaDe(x) ? 'Ya lo pagó' : 'Registrar pago'}</button>` : ''}`;
  const ctTag = ct ? `<span class="mini" data-ct>${ic('check')}tarea con pago</span>` : '';
  return `<div class="ri" data-k="${esc(k)}" data-dia="${esc(x.fecha || '')}">
    <div class="ri-date ${esc(x.estado || '')}">${x.fecha ? cajaFecha(x.fecha) : ic('bell')}</div>
    <div class="ri-main"><div class="ri-t"><i class="pend-o" aria-hidden="true"></i>${esc(x.concepto)}${x.urgente ? ' <span class="tag danger">Urgente</span>' : ''}</div>
      <div class="ri-s">${esc([nomArea(x.area_id), nomCat(x.categoria_id), quien].filter(Boolean).join(' · '))}</div>
      <div class="ri-tags"><span class="pill ${esc(x.estado || '')}">${esc(cuandoPend(x))}</span>${ctTag}${hora}${entregaDe(x) ? '' : comp}${sobre}${parcial}${efe}${rbEncMini(x)}${dispMini(x)}${estadoMonto(x)}</div></div>
    <div class="ri-r">${montoFila(x)}</div>
    <div class="ri-act">${acciones}</div>
  </div>`;
}

function compraItem(x, k, o) {
  const va = o.lstVa, ok = va.filter((i) => i.estado === 'ok').length, no = va.filter((i) => i.estado === 'no').length;
  const pct = va.length ? Math.round((ok + no) * 100 / va.length) : 0;
  const tope = !o.tarea && v1130() && +x.presupuesto > 0 ? +x.presupuesto : 0, pi = x.presupuesto_info;
  const presTxt = tope ? `Presupuesto ${money(tope, 'MXN')}${pi && pi.ajuste > 0 ? ' · ajustado esta vez' : pi && pi.auto && pi.calculado > 0 && pi.calculado === tope ? ' · según la lista' : ''}`
    : !o.tarea && !(+x.presupuesto > 0) && +x.monto > 0 && !sobreOculto(x) ? `Monto ${money(x.monto, x.moneda || 'MXN')}`
      : pi && pi.aprox > 0 ? `Aprox. ${money(pi.aprox, 'MXN')}` : '';
  const quien = String(o.quien || '').replace(/^Lo paga /, 'La compra ').replace(/^Lo pagas tú$/, 'La compras tú').replace(/^La hace /, 'La compra ').replace(/^La haces tú$/, 'La compras tú');
  const fin = SALIDA.de(x) ? botonCola() : o.tarea ? (x.puede_pagar ? `<button class="btn sm" data-hecha="${esc(k)}">Marcar hecha</button>` : '')
    : esperaMonto(x) ? '' : x.puede_pagar ? `<button class="btn sm" data-pagar="${esc(k)}">${sobreOculto(x) ? 'Registrar entrega' : 'Registrar pago'}</button>` : '';
  return `<div class="ri ri-compra" data-k="${esc(k)}" data-dia="${esc(x.fecha || '')}">
    <div class="ri-date ${esc(x.estado || '')}">${x.fecha ? cajaFecha(x.fecha) : ic('carrito')}</div>
    <div class="ri-main"><div class="ri-t">${esc(x.concepto)}${x.urgente ? ' <span class="tag danger">Urgente</span>' : ''}</div>
      <div class="ri-s">${esc([nomArea(x.area_id), quien].filter(Boolean).join(' · '))}</div>
      <div class="ri-tags"><span class="pill ${esc(x.estado || '')}">${esc(cuandoPend(x))}</span>${o.hora}</div>
      <div class="cp-av"><span class="cp-bar" aria-hidden="true"><i style="width:${pct}%"></i></span><span>${ok} de ${va.length} en el carrito${no ? ` · ${no} no había` : ''}</span></div>
      ${presTxt ? `<div class="cp-pres">${esc(presTxt)}</div>` : ''}</div>
    <div class="ri-r">${montoFila(x)}</div>
    <div class="ri-act">${o.ver}${fin}<button class="btn sm primary" data-compras="${esc(k)}" aria-label="Abrir la lista: ${ok} de ${va.length} en el carrito">${ic('carrito')}Abrir lista</button></div>
  </div>`;
}

function nominaItem(x, k, o) {
  const va = (x.nomina || []).filter((p) => p.estado !== 'fuera'), pag = va.filter((p) => p.estado === 'pagado').length, mon = x.moneda || 'MXN';
  const pct = va.length ? Math.round(pag * 100 / va.length) : 0, total = +x.monto_total || va.reduce((t, p) => t + (+p.m || 0), 0);
  const quien = String(o.quien || '').replace(/^Lo paga /, 'La paga ').replace(/^Lo pagas tú$/, 'La pagas tú').replace(/^Lo dispersa /, 'La dispersa ');
  const av = !va.length ? 'Nadie va esta vez' : pag ? `${pag} de ${va.length} ${va.length === 1 ? 'pagada' : 'pagadas'}` : plural(va.length, 'persona');
  
  const mto = !va.length ? '' : pag ? `<span class="mto-tope"><small>${entregaDe(x) ? 'por marcar' : 'faltan'}</small><b>${money(+x.monto || 0, mon)}</b></span>` : `<b>${money(total, mon)}</b>`;
  return `<div class="ri ri-compra ri-nom" data-k="${esc(k)}" data-dia="${esc(x.fecha || '')}">
    <div class="ri-date ${esc(x.estado || '')}">${x.fecha ? cajaFecha(x.fecha) : ic('users')}</div>
    <div class="ri-main"><div class="ri-t">${esc(x.concepto)}</div>
      <div class="ri-s">${esc([nomArea(x.area_id), nomCat(x.categoria_id), quien].filter(Boolean).join(' · '))}</div>
      <div class="ri-tags"><span class="pill ${esc(x.estado || '')}">${esc(cuandoPend(x))}</span><span class="mini">${ic('users')}nómina</span>${o.tags}</div>
      <div class="cp-av"><span class="cp-bar" aria-hidden="true"><i style="width:${pct}%"></i></span><span>${esc(av)}</span></div></div>
    <div class="ri-r">${mto}</div>
    <div class="ri-act"><button class="btn sm primary" data-nomina="${esc(k)}" aria-label="Abrir la nómina: ${esc(av)}">${ic('users')}${x.puede_pagar ? 'Abrir nómina' : 'Ver nómina'}</button></div>
  </div>`;
}

function recItem(r) {
  PEND.set('rec:' + r.id, recComoPend(r));
  return `<div class="ri">
    <div class="ri-date ${esc(r.estado)}">${cajaFecha(r.proxima || today())}</div>
    <div class="ri-main"><div class="ri-t">${esc(r.nombre)}</div>
      <div class="ri-s">${esc([nomArea(r.area_id), freqTxt(r), r.responsable_id ? (esTarea(r) || conTarea(r) ? 'La hace ' : 'Lo paga ') + nomUser(r.responsable_id) : 'Sin encargado'].filter(Boolean).join(' · '))}</div>
      <div class="ri-tags"><span class="pill ${esc(r.estado)}">${esc(estadoRec(r))}</span>${conTarea(r) ? `<span class="mini" data-ct>${ic('check')}tarea con pago</span>` : ''}${(esTarea(r) || v1130()) && r.hora ? `<span class="mini">${ic('clock')}${esc(horario(r))}</span>` : ''}${esTarea(r) && r.vuelo && v1120() ? `<span class="mini">${ic('avion')}${esc(vueloBonito(r.vuelo))}</span>` : ''}${!esTarea(r) && truthy(r.oculto) && verTotales() ? `<span class="mini">${ic('eyeoff')}sobre cerrado</span>` : ''}${esNomina(r) ? `<span class="mini">${ic('users')}nómina de ${plural(r.nomina.length, 'persona')}</span>` : ''}${dispDe(r) ? `<span class="mini">${esc((esNomina(r) ? 'la' : 'lo') + ' dispersa ' + dispDe(r).nombre)}</span>${dispMini(Object.assign({ tipo: 'rec' }, r))}` : ''}${rbEncMini(r)}${r.activo ? pedidoMini(recComoPend(r)) : ''}</div></div>
    <div class="ri-r">${montoFila(r)}</div>
    <div class="ri-act">${can('asistente') ? `<button class="btn sm ghost" data-edit-rec="${esc(r.id)}" aria-label="Editar">${ic('edit')}</button>` : ''}${esTarea(r) ? (can('registrador') && r.activo ? `<button class="btn sm" data-hecha="rec:${esc(r.id)}">Marcar hecha</button>` : '')
      : esNomina(r) ? `<button class="btn sm" data-nomina="rec:${esc(r.id)}">${ic('users')}Ver nómina</button>`
      : r.activo && puedePonerMonto(recComoPend(r)) ? `<button class="btn sm primary" data-poner-monto="rec:${esc(r.id)}">Poner monto</button>`
        : can('registrador') && r.activo ? `<button class="btn sm" data-pagar="rec:${esc(r.id)}">${sobreOculto(r) ? 'Registrar entrega' : conTarea(r) ? 'Hecha y pagada' : 'Registrar pago'}</button>` : ''}</div>
  </div>`;
}
document.addEventListener('click', async (ev) => {
  const t = ev.target.closest && ev.target.closest('[data-pagar],[data-edit-rec],[data-ver-pago],[data-poner-monto],[data-pedir-monto],[data-hecha],[data-compras],[data-vuelo],[data-nomina]');
  if (!t) return;
  ev.preventDefault();
  if (t.dataset.nomina) { const xn = PEND.get(t.dataset.nomina); if (xn) modalNomina(xn); return; } 
  if (t.dataset.compras) { const xl = PEND.get(t.dataset.compras); if (xl) modalLista(xl); return; }
  if (t.dataset.vuelo) { const xv = PEND.get(t.dataset.vuelo); if (xv) modalVuelo(xv); return; }
  if (t.dataset.hecha) { const th = PEND.get(t.dataset.hecha); if (th) modalHecha(th); return; }
  if (t.dataset.pedirMonto) { const pm = PEND.get(t.dataset.pedirMonto); if (pm) pedirMonto(pm, t); return; }
  if (t.dataset.ponerMonto) { const m = PEND.get(t.dataset.ponerMonto); if (m) modalMonto(m); return; }
  if (t.dataset.verPago) { const v = PEND.get(t.dataset.verPago); if (v) modalVerPago(v); return; }
  if (t.dataset.pagar) { const x = PEND.get(t.dataset.pagar); if (x) modalPagar(x); return; }
  const r = await recPorId(t.dataset.editRec);
  if (r) editarEncargo(r); else toast('No se pudo abrir este encargo. Revisa tu internet e inténtalo otra vez.', 'err');
});


function saludo() { const h = new Date().getHours(); return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'; }
function quickActions() {
  return `<div class="quick">
    <button class="pri" data-q="scan">${ic('camera')}Escanear</button>
    <button data-q="file">${ic('upload')}Subir archivo</button>
    <button data-q="manual">${ic('edit')}Capturar</button></div>`;
}
function bindQuick() {
  $$('[data-q]').forEach((b) => b.addEventListener('click', async () => {
    const q = b.dataset.q;
    if (q === 'manual') return go('#/gasto/nuevo');
    const r = q === 'scan' ? await escanear() : await elegirArchivos();
    nuevoConArchivos(Array.isArray(r) ? r : r ? [r] : []);
  }));
}

function barEgreso(o, max) {
  const v = +o.v || 0, p = +o.p || 0, b = +o.b || 0, e = r2(v + p + b), mas = e - v > 0.004, pres = +o.pres || 0;
  const w = pres ? Math.min(100, v / pres * 100) : e / max * 100, col = esc(o.color || 'var(--accent)');
  const barra = mas && !pres ? `<i class="eg" style="width:${w.toFixed(1)}%"><b style="width:${(e > 0 ? v / e * 100 : 0).toFixed(1)}%;background:${col}"></b><b style="background:${col}"></b></i>`
    : `<i class="${pres && v > pres ? 'over' : ''}" style="width:${w.toFixed(1)}%;background:${col}"></i>`;
  const partes = mas ? `<span class="bp">Gastado ${money(v)}${pres ? ` de ${money(pres)}` : ''}${p ? ` · Prestado ${money(p)}` : ''}${b ? ` · Abonado ${money(b)}` : ''}</span>` : '';
  const dentro = `<span class="bl">${o.logo ? `<img class="alogo" src="${esc(o.logo)}" alt="">` : o.color ? `<i class="dot" style="background:${col}"></i>` : ''}${esc(o.nombre)}</span><span class="bt">${barra}</span><span class="bv">${money(e)}${pres && !mas ? ` <small>de ${money(pres)}</small>` : ''}</span>${partes}`;
  return o.href ? `<a class="bar-row${mas ? ' con-p' : ''}" href="${o.href}">${dentro}</a>` : `<div class="bar-row${mas ? ' con-p' : ''}">${dentro}</div>`;
}
function barArea(x, max, per) {
  
  const pres = per.todo ? 0 : (+x.a.presupuesto || 0) * per.meses.length, qp = perQsGastos(per);
  return barEgreso({ nombre: x.a.nombre, color: x.a.color, logo: x.a.logo || '', v: x.v, p: x.p, b: x.b, pres, href: `#/gastos?area_id=${esc(x.a.id)}${qp ? '&' + qp : ''}` }, max);
}

const RE_YM = /^\d{4}-\d{2}$/;

function perDe(q) {
  if (q.per === 'todo') return { todo: true, meses: [] };
  const ms = [...new Set(String(q.per || '').split(',').filter((m) => RE_YM.test(m)))].sort();
  if (ms.length) return { todo: false, meses: ms.slice(-120) };
  return { todo: false, meses: [RE_YM.test(q.mes || '') ? q.mes : today().slice(0, 7)] };
}
const perQs = (per) => (per.todo ? '?per=todo' : per.meses.length === 1 ? (per.meses[0] === today().slice(0, 7) ? '' : '?mes=' + per.meses[0]) : '?per=' + per.meses.join(','));
const perQsGastos = (per) => (per.todo ? '' : per.meses.length === 1 ? 'mes=' + per.meses[0] : 'meses=' + per.meses.join(','));
const perSeguidos = (ms) => ms.every((m, i) => !i || m === addMonths(ms[i - 1], 1));

function perTxt(ms) {
  if (ms.length === 1) return mesLabel(ms[0]);
  const a = ms[0].slice(0, 4), mismoA = ms.every((m) => m.slice(0, 4) === a);
  const c = (m, conA) => MESC[+m.slice(5) - 1] + (conA ? ' ' + m.slice(0, 4) : '');
  if (perSeguidos(ms)) return mismoA ? `${c(ms[0])} – ${c(ms[ms.length - 1])} ${a}` : `${c(ms[0], 1)} – ${c(ms[ms.length - 1], 1)}`;
  if (ms.length > 4) return `${ms.length} meses`;
  const partes = ms.map((m) => c(m, !mismoA));
  return partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1] + (mismoA ? ' ' + a : '');
}

const perFrase = (per, prep, primer) => (per.todo ? (primer ? 'desde ' + mesLabel(primer) : 'en total') : `${prep} ${perTxt(per.meses)}`);

const perVs = (ms) => (ms.length === 1 ? MES[+ms[0].slice(5) - 1] : `${MESC[+ms[0].slice(5) - 1]} – ${MESC[+ms[ms.length - 1].slice(5) - 1]}`);
const perChip = (m) => { const t = MESC[+m.slice(5) - 1]; return t[0].toUpperCase() + t.slice(1) + ' ' + m.slice(0, 4); };

function perBotones(per) {
  const hoyM = today().slice(0, 7);
  let desde = addMonths(hoyM, -11);
  if (S.primerMes && S.primerMes < desde) desde = S.primerMes;
  per.meses.forEach((m) => { if (m < desde) desde = m; });
  const meses = per.meses.filter((m) => m > hoyM).reverse();
  for (let m = hoyM; m >= desde && meses.length < 240; m = addMonths(m, -1)) meses.push(m);
  const b = (v, txt, on) => `<button type="button" data-per="${v}" class="${on ? 'on' : ''}" aria-pressed="${on}"><i class="pk" aria-hidden="true">${ic('check')}</i>${txt}</button>`;
  return (v191() ? b('todo', 'Todo', per.todo) : '') + meses.map((m) => b(m, perChip(m), !per.todo && per.meses.includes(m))).join('');
}
const perVTxt = () => (S.perVarios ? `${ic('check')}<span>Listo</span>` : '<span class="hide-m">Elegir varios</span><span class="hide-d">Varios</span>');
function perFila(per) {
  return `<div class="per-fila${S.perVarios ? ' varios' : ''}" id="perFila"><div class="tabs per" id="perTabs" role="group" aria-label="Periodo">${perBotones(per)}</div>
    ${v191() ? `<button type="button" class="btn sm per-v" id="bPerVarios" aria-pressed="${!!S.perVarios}">${perVTxt()}</button>` : ''}</div>
    <p class="hint per-h" id="perHint"${S.perVarios ? '' : ' hidden'}>Toca los meses que quieras sumar.</p>`;
}

function bindPer(per) {
  const nav = $('#perTabs');
  if (!nav) return;
  if (S.perScroll != null) { ajustarTabs(nav); nav.scrollLeft = S.perScroll; nav.dispatchEvent(new Event('scroll')); S.perScroll = null; }
  let actual = { todo: per.todo, meses: per.meses.slice() }, t = null;
  const pintar = () => $$('[data-per]', nav).forEach((b) => { const on = b.dataset.per === 'todo' ? actual.todo : !actual.todo && actual.meses.includes(b.dataset.per); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  nav.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-per]');
    if (!b) return;
    const v = b.dataset.per;
    if (v === 'todo') actual = { todo: true, meses: [] };
    else if (!S.perVarios || actual.todo) actual = { todo: false, meses: [v] };
    else {
      const ms = new Set(actual.meses);
      if (ms.has(v)) { if (ms.size === 1) return; ms.delete(v); } else ms.add(v);
      actual = { todo: false, meses: [...ms].sort() };
    }
    pintar();
    clearTimeout(t);
    
    t = setTimeout(() => { S.perScroll = S.perVarios ? nav.scrollLeft : null; go('#/inicio' + perQs(actual), true); }, S.perVarios ? 450 : 0);
  });
  const bv = $('#bPerVarios');
  if (bv) bv.addEventListener('click', () => {
    S.perVarios = !S.perVarios;
    $('#perFila').classList.toggle('varios', S.perVarios);
    $('#perHint').hidden = !S.perVarios;
    bv.setAttribute('aria-pressed', String(S.perVarios));
    bv.innerHTML = perVTxt();
  });
}
async function vInicioSol(ok) {
  view(`<header class="ph"><div><p class="eyebrow">${saludo()}</p><h1>${esc((S.user.nombre || '').split(' ')[0])}</h1></div></header>
    <div id="invHuella"></div><div id="invAvisos"></div>
    <a class="btn primary block" href="#/solicitud/nueva" style="height:56px;margin-bottom:16px">${ic('send')}Solicitar un pago</a>
    <div id="dash"><div class="skel h200"></div></div>`);
  invitarHuella();
  if (avisosTelOn() && 'Notification' in window && Notification.permission === 'default' && !LS.get('cg_push_no_' + S.user.id)) invitarAvisosTel();
  const items = (await api('sol.list')).items;
  if (!ok()) return;
  const act = items.filter((x) => x.estatus === 'Solicitada' || x.estatus === 'Autorizada'), fin = items.filter((x) => !act.includes(x)).slice(0, 8);
  $('#dash').innerHTML = `<section class="card"><div class="card-h"><h3>En proceso</h3><a class="link" href="#/solicitudes">Ver todas</a></div><div class="list">${act.map(solItem).join('') || empty('No tienes solicitudes en proceso', 'inbox')}</div></section>
    ${fin.length ? `<section class="card"><div class="card-h"><h3>Atendidas</h3></div><div class="list">${fin.map(solItem).join('')}</div></section>` : ''}`;
}
async function vInicio(_, q) {
  const ok = guard();
  if (S.user.rol === 'solicitante') return vInicioSol(ok);
  
  let per = perDe(q);
  if (!v191()) per = { todo: false, meses: [per.todo ? today().slice(0, 7) : per.meses[per.meses.length - 1]] };
  let mes = per.todo ? today().slice(0, 7) : per.meses[per.meses.length - 1];
  const nombre = (S.user.nombre || '').split(' ')[0];
  const esReg = S.user.rol === 'registrador';
  
  const unido = esReg && sinPestanaSol();
  view(`<header class="ph"><div><p class="eyebrow">${saludo()}</p><h1>${esc(nombre)}</h1></div>
      </header>
    ${esReg ? '' : perFila(per)}
    ${S.installEvt ? `<div class="banner">${ic('phone')}<span>Instala la app en este dispositivo</span><button class="btn sm primary" id="bInst">Instalar</button></div>` : ''}
    <div id="invHuella"></div><div id="invAvisos"></div>
    ${can('registrador') && !esReg ? quickActions() : ''}
    ${esReg ? '' : atajoAvisos()}
    <div id="dash"><div class="skel h120"></div><div class="skel h200"></div></div>`);
  bindQuick();
  invitarHuella();
  if (avisosTelOn() && 'Notification' in window && Notification.permission === 'default' && !LS.get('cg_push_no_' + S.user.id)) invitarAvisosTel();
  if (!esReg) bindPer(per);
  const bi = $('#bInst'); if (bi) bi.addEventListener('click', instalar);
  const d = await api('dash', per.todo ? { mes, todo: true } : per.meses.length > 1 ? { mes, meses: per.meses } : { mes });
  if (!ok()) return;
  PEND.clear();
  
  if (!esReg) {
    per = d.todo ? { todo: true, meses: [] } : Array.isArray(d.meses) && d.meses.length ? { todo: false, meses: d.meses } : { todo: false, meses: [d.mes || mes] };
    mes = per.todo ? mes : per.meses[per.meses.length - 1];
    const pm = RE_YM.test(d.primerMes || '') ? d.primerMes : '';
    const nav = $('#perTabs');
    if (nav && (pm && pm !== S.primerMes || nav.querySelectorAll('.on').length !== (per.todo ? 1 : per.meses.length))) {
      if (pm) S.primerMes = pm;
      const x = nav.scrollLeft; nav.innerHTML = perBotones(per); nav.scrollLeft = x; nav.dispatchEvent(new Event('scroll'));
    }
  }
  let izq = '';
  if (!esReg) {
    const tot = d.total.MXN || 0, prev = d.totalPrev.MXN || 0;
    
    
    const dpr = v170() && verTotales() ? (d.prestamos || {}) : {}, MX = (o) => (o && o.MXN) || 0;
    const pre = v170() && cobrarOn() ? MX(d.reembolsable) : 0, abo = v170() ? MX(d.abono) : 0;
    const conEg = v170() && verTotales() && (cobrarOn() || dpr.n > 0 || abo > 0);
    const egr = conEg ? r2(tot + pre + abo) : tot, egrPrev = conEg ? MX(d.egresoPrev) : prev;
    const delta = egrPrev ? Math.round((egr - egrPrev) / egrPrev * 100) : null;
    const filas = S.cat.areas.map((a) => { const x = d.porArea[a.id] || {}; return { a, v: MX(x.mes), p: conEg && cobrarOn() ? MX(x.prestado) : 0, b: conEg ? MX(x.abono) : 0 }; })
      .map((x) => Object.assign(x, { e: r2(x.v + x.p + x.b) })).filter((x) => x.e > 0 || x.a.activo).sort((x, y) => y.e - x.e);
    const max = Math.max(1, ...filas.map((x) => x.e));
    const otras = Object.keys(d.total).filter((m) => m !== 'MXN');
    const reemb = sumaTxt(d.reembolsable);
    const mPrev = Array.isArray(d.mesesPrev) ? d.mesesPrev : (d.mesPrev ? [d.mesPrev] : []);
    const deltaHtml = delta === null || !mPrev.length ? '' : `<div class="delta ${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '+' : ''}${delta}%<small>vs ${perVs(mPrev)}</small></div>`;
    izq += conEg ? `<section class="card kpi" id="kEgreso"><div class="kpi-top"><div><span class="lbl">Egresado ${perFrase(per, 'en', d.primerMes)}</span>
        <div class="big">${money(egr)}</div>${otras.map((m) => `<div class="sub">+ ${money(d.total[m], m)}</div>`).join('')}</div>${deltaHtml}</div>
      <div class="eg-p"><div data-eg="gastado"><span>Gastado</span><b>${money(tot)}</b></div>${cobrarOn() ? `<div data-eg="prestado"><span>Prestado</span><b>${money(pre)}</b></div>` : ''}${abo > 0 || dpr.n > 0 ? `<div data-eg="abonado"><span>Abonado a préstamos</span><b>${money(abo)}</b></div>` : ''}</div>
      <div class="bars">${filas.map((x) => barArea(x, max, per)).join('') || empty('Sin áreas')}</div>
      <div class="kpi-foot">${plural(d.registros, 'pago registrado', 'pagos registrados')}${cobrarOn() ? ' · Prestado es lo que pagaste por otros y te van a reembolsar' : ''}</div></section>`
      : `<section class="card kpi"><div class="kpi-top"><div><span class="lbl">${cobrarOn() ? 'Gasto ' + perFrase(per, 'de', d.primerMes) : 'Pagado ' + perFrase(per, 'en', d.primerMes)}</span>
        <div class="big">${money(tot)}</div>${otras.map((m) => `<div class="sub">+ ${money(d.total[m], m)}</div>`).join('')}</div>${deltaHtml}</div>
      <div class="bars">${filas.map((x) => barArea(x, max, per)).join('') || empty('Sin áreas')}</div>
      <div class="kpi-foot">${plural(d.registros, 'pago registrado', 'pagos registrados')}${reemb ? ` · no incluye ${reemb} que te reembolsan` : ''}</div></section>`;
    
    
    if (v160() && verTotales()) {
      const dpp = d.porPagar || { total: {}, n: 0 }, recib = sumaTxt(dpr.recibido), abon = sumaTxt(dpr.abonado), inte = sumaTxt(dpr.interes);
      const porA = S.cat.areas.map((a) => ({ a, t: sumaTxt((dpr.porArea || {})[a.id]), n: MX((dpr.porArea || {})[a.id]) })).filter((x) => x.t).sort((x, y) => y.n - x.n);
      const mesN = per.todo ? '' : per.meses.length === 1 ? MES[+mes.slice(5) - 1] : perTxt(per.meses);
      const movs = [recib ? `te prestaron ${recib}` : '', abon ? `abonaste ${abon}${inte ? `, más ${inte} de intereses` : ''}` : (inte ? `pagaste ${inte} de intereses` : '')].filter(Boolean);
      const renglon = (k, href, titulo, sub, valor) => `<a class="pp-r" href="${href}" data-pp="${k}"><span class="pp-t"><b>${titulo}</b><small>${sub}</small></span><b class="pp-v${valor ? '' : ' muted'}">${valor || money(0)}</b>${ic('chevR', 'muted')}</a>`;
      izq += `<section class="card" id="kPorPagar"><div class="card-h"><h3>Por pagar</h3></div>
        ${renglon('anticipos', '#/porpagar', 'Anticipos', dpp.n ? `Falta de ${plural(dpp.n, 'cuenta')}` : 'Nada pendiente', sumaTxt(dpp.total))}
        ${v170() ? renglon('prestamos', '#/porpagar?ver=prestamos', 'Préstamos', dpr.n ? `Debes de ${plural(dpr.n, 'préstamo o crédito', 'préstamos y créditos')}` : 'No debes nada', sumaTxt(dpr.debes)) : ''}
        ${porA.length ? `<div class="pr-a">${porA.map((x) => `<div><span>${marcaArea(x.a)}${esc(x.a.nombre)}</span><b>${x.t}</b></div>`).join('')}</div>` : ''}
        ${v170() && (movs.length || dpr.n) ? `<p class="hint" style="margin:10px 0 0" data-pr-mes>${movs.length ? `${mesN ? 'En ' + mesN : 'En total,'} ${movs.join(' y ')}.` : `${mesN ? 'En ' + mesN : 'Nunca'} ${mesN ? 'no hubo' : 'ha habido'} préstamos nuevos ni abonos.`}</p>` : ''}</section>`;
    }
  }
  const al = [], alVer = [], ds = d.sol || {}, dc = d.cobrar || {};
  
  
  const apiSrv = +(S.cat.api || 0);
  const vs = !(can('admin') && S.cat.version && !S.catGuardado) ? 0 : apiSrv ? Math.sign(API_APP - apiSrv) : verCmp(APP_VERSION, S.cat.version);
  if (vs > 0) alVer.push(`<div class="alert warn">${ic('alert')}<span>Esta app ya es la versión ${APP_VERSION}, pero el servidor sigue en la ${esc(S.cat.version)}. Reemplaza <b>Code.gs</b> en Apps Script y publica una versión nueva para usar lo nuevo.</span></div>`);
  if (vs < 0) alVer.push(`<div class="alert warn">${ic('alert')}<span>El servidor ya es la versión ${esc(S.cat.version)} y esta pantalla sigue en la ${APP_VERSION}. ${IS_GAS ? 'Reemplaza también <b>Index.html</b> en Apps Script.' : 'Publica la versión nueva en GitHub; si ya está, cierra la app y vuelve a abrirla.'}</span></div>`);
  const pm = d.pidenMonto || {};
  if (pm.n) al.push(`<a class="alert warn" href="#/pagos" id="aPiden">${ic('monto')}<span>${pm.n === 1 ? `<b>${esc(String(pm.nombre || '').trim().split(/\s+/)[0] || 'Quien paga')}</b> pidió el monto de ${esc(pm.concepto)}` : `<b>${plural(pm.n, 'pago')}</b> esperan que pongas el monto`}</span>${ic('chevR')}</a>`);
  
  const pv = v1250() && can('admin') ? (d.porVencer || []) : [];
  if (pv.length) {
    const x0 = pv[0], ya = pv.filter((y) => y.dias < 0).length;
    al.push(pv.length === 1 ? `<a class="alert warn" id="aVence" href="#/${x0.clase}/${esc(x0.id)}">${ic(x0.clase === 'poliza' ? tipoPol(x0.tipo)[1] : 'garantia')}<span>${x0.clase === 'poliza' ? 'La póliza' : 'La garantía de'} <b>${esc(x0.nombre)}</b> ${esc(venceFrase(x0.dias, x0.vence))}</span>${ic('chevR')}</a>`
      : `<a class="alert warn" id="aVence" href="#/seguros${pv.every((y) => y.clase === 'garantia') ? '?ver=garantias' : ''}">${ic('shield')}<span><b>${plural(pv.length, 'póliza o garantía', 'pólizas y garantías')}</b> por vencer${ya ? ` (${ya === 1 ? '1 ya venció' : ya + ' ya vencieron'})` : ''}</span>${ic('chevR')}</a>`);
  }
  if (d.avisos) al.push(`<a class="alert warn" href="#" id="aAvisos">${ic('send')}<span><b>${plural(d.avisos, 'aviso')}</b> por enviar por WhatsApp</span>${ic('chevR')}</a>`);
  if (ds.porAutorizar) al.push(`<a class="alert warn" href="#/solicitudes?e=Solicitada">${ic('inbox')}<span><b>${plural(ds.porAutorizar, 'solicitud', 'solicitudes')}</b> de pago por autorizar</span>${ic('chevR')}</a>`);
  if (ds.porPagar && !d.porHacer) al.push(`<a class="alert warn" href="#/solicitudes?e=Autorizada">${ic('send')}<span><b>${plural(ds.porPagar, 'pago')}</b> que te encargaron hacer</span>${ic('chevR')}</a>`);
  if (ds.mias && !can('admin')) al.push(`<a class="alert" href="#/solicitudes">${ic('inbox')}<span><b>${plural(ds.mias, 'solicitud tuya', 'solicitudes tuyas')}</b> en proceso</span>${ic('chevR')}</a>`);
  if (dc.n && cobrarOn()) al.push(`<a class="alert" href="#/cobrar">${ic('cobrar')}<span><b>${sumaTxt(dc.total)}</b> por cobrar a ${plural(dc.personas, 'persona')}</span>${ic('chevR')}</a>`);
  
  const qpG = esReg ? 'mes=' + mes : perQsGastos(per), unMes = esReg || (!per.todo && per.meses.length === 1);
  const enPer = unMes ? 'este mes' : per.todo ? '' : 'estos meses';
  if (d.sinComprobante && !esReg) al.push(`<a class="alert warn" href="#/gastos?${qpG ? qpG + '&' : ''}sin=1">${ic('clip')}<span><b>${plural(d.sinComprobante, 'pago')}</b> sin comprobante${enPer ? ' ' + enPer : ''}</span>${ic('chevR')}</a>`);
  if (d.sinCuenta) al.push(`<a class="alert" href="#/gastos?${qpG ? qpG + '&' : ''}estatus=Pagado&sincta=1">${ic('layers')}<span><b>${plural(d.sinCuenta, 'pago')}</b>${enPer ? ' de ' + enPer : ''} sin cuenta indicada</span>${ic('chevR')}</a>`);
  if (d.porValidar) al.push(`<a class="alert" href="#/gastos?validado=no&estatus=Pagado&elegir=1">${ic('check')}<span><b>${d.porValidar}</b> por validar</span>${ic('chevR')}</a>`);
  if (d.pendientes.n && !esReg) al.push(`<a class="alert" href="#/gastos?estatus=Pendiente">${ic('bell')}<span><b>${plural(d.pendientes.n, 'pendiente')}</b> de pago · ${money(d.pendientes.suma.MXN || 0)}</span>${ic('chevR')}</a>`);
  
  let porHacer = d.porHacer || (d.proximos || []).map(recComoPend);
  const total = d.porHacerN || porHacer.length;
  
  if (unido && total > porHacer.length) { porHacer = await cargarPendientes(false); if (!ok()) return; PEND.clear(); }
  await catalogoAlDia(porHacer.map((x) => ({ asignado_id: x.encargado_id, cobrar_a: x.cobrar_a, proveedor_id: x.proveedor_id })));
  if (!ok()) return;
  
  const hechosHoy = v160() && verTotales() ? (d.hechos || []) : [];
  const hechoLnk = hechosHoy.length ? `<a class="hecho-lnk" href="#/pagos?ver=hechos" id="lHechoHoy">${ic('check')}${hechosHoy.length === 1 ? '1 cosa ya quedó hoy' : hechosHoy.length + ' cosas ya quedaron hoy'}</a>` : '';
  const hacer = unido ? `<div id="porHacer"><div id="plist">${gruposPend(porHacer, 'No tienes pendientes')}</div></div>` : `<section class="card" id="porHacer"><div class="card-h"><h3>${esReg ? 'Tus pendientes' : 'Pendientes'}</h3><a class="link" href="#/pagos">Ver todos${total > porHacer.length ? ` (${total})` : ''}</a></div>
      ${hechoLnk}${porHacer.length ? porHacer.map((x) => pendItem(x)).join('') : empty(esReg ? 'No tienes pendientes' : 'Nada pendiente en los próximos días', 'check')}</section>`;
  
  const soloHoy = esReg && v151();
  
  
  const pagadosHoy = soloHoy ? d.recientes.filter((g) => g.estatus === 'Pagado') : [];
  const tareasHoy = soloHoy && v160() ? (d.tareasHoy || []) : [];
  const yaAvisados = avisarHoyOn() ? enviadosDe(pagadosHoy.map((g) => g.id).concat(tareasHoy.map((t) => t.id))) : [];
  const marcaAviso = (id) => (yaAvisados.includes(id) ? '<span class="mini ok" data-enviado>Avisado</span>' : '');
  const tareaHecha = (t) => `<div class="gi" data-tarea-hecha="${esc(t.id)}"><i class="hecho-o">${ic('check')}</i><div class="gi-b"><div class="gi-l"><div class="gi-t" title="${esc(t.nombre)}">${esc(t.nombre)}</div><div class="gi-m"><span class="mto-tarea">Tarea</span></div></div>
      <div class="gi-l"><div class="gi-s">${esc(['Hecha · ' + horaDe(t.hecha), nomArea(t.area_id)].filter(Boolean).join(' · '))}</div><div class="gi-f">${marcaAviso(t.id)}</div></div>
      ${t.nota ? `<span class="hecho-n">Nota: ${esc(t.nota)}</span>` : ''}</div></div>`;
  const rec = `<section class="card" id="recientes"><div class="card-h"><h3>${soloHoy ? 'Registrado hoy' : esReg ? 'Mis capturas recientes' : 'Últimos registros'}</h3>${esReg ? '' : '<a class="link" href="#/gastos">Ver todo</a>'}</div>
      ${avisarHoyHtml(pagadosHoy, tareasHoy)}
      <div class="list">${d.recientes.map((g) => gastoItem(g, marcaAviso(g.id))).join('') + tareasHoy.map(tareaHecha).join('') || empty(soloHoy ? 'Hoy no has registrado nada' : 'Aún no hay registros')}</div>
      ${soloHoy && d.recientes.length ? '<p class="hint" style="margin:10px 0 0">Tócalo para corregirlo o agregarle el comprobante. Mañana ya no aparece aquí.</p>' : ''}</section>`;
  
  
  const atender = alVer.join('') + (al.length ? `<section class="card al-card"><div class="card-h"><h3>Por atender</h3></div>${al.join('')}</section>` : '');
  
  const fondo = esReg && v1130() && S.cat.efectivo && S.cat.efectivo.tiene ? `<section class="card" id="cFondo"><div class="card-h"><h3>Tu efectivo</h3><button type="button" class="link" id="bFondoVer">Ver movimientos</button></div>
      <p class="fondo-big" data-fondo-saldo><span class="spin"></span></p><p class="hint" data-fondo-sub style="margin:0"></p></section>` : '';
  $('#dash').innerHTML = esReg ? `<div class="dash-grid"><div>${hacer}${atender}</div><div>${quickActions()}${fondo}${rec}</div></div>`
    : `<div class="dash-grid"><div>${izq}${atender}</div><div class="dg-b">${hacer}</div><div class="dg-c">${rec}</div></div>`;
  if (esReg) bindQuick();
  if (fondo) pintarFondoMio();
  const be = $('#bAvisarHoy'); if (be) be.addEventListener('click', modalAvisarHoy);
  const aa = $('#aAvisos'); if (aa) aa.addEventListener('click', (ev) => { ev.preventDefault(); modalAvisos(); });
}


const FKEYS = ['q', 'periodo', 'desde', 'hasta', 'mes', 'meses', 'area_id', 'proveedor_id', 'categoria_id', 'cuenta_id', 'tipo_pago', 'estatus', 'validado', 'creado_por', 'recurrente_id', 'sin', 'rb', 'cobrar_a', 'sincta'];
function rango(f) {
  const t = today(), ym = t.slice(0, 7);
  if (f.mes) return [f.mes + '-01', lastDay(f.mes)];
  const ms = mesesF(f);
  if (ms.length) return [ms[0] + '-01', lastDay(ms[ms.length - 1])];
  switch (f.periodo) {
    case 'mes': return [ym + '-01', lastDay(ym)];
    case 'mesant': { const p = addMonths(ym, -1); return [p + '-01', lastDay(p)]; }
    case 'anio': return [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'];
    case 'rango': return [f.desde || '', f.hasta || ''];
    default: return ['', ''];
  }
}

const mesesF = (f) => (f.mes ? [] : [...new Set(String(f.meses || '').split(',').filter((m) => RE_YM.test(m)))].sort());
function filtrosApi(f) {
  const [desde, hasta] = rango(f);
  const o = { desde, hasta };
  if (mesesF(f).length > 1) o.meses = mesesF(f);
  ['q', 'area_id', 'proveedor_id', 'categoria_id', 'cuenta_id', 'tipo_pago', 'estatus', 'validado', 'creado_por', 'recurrente_id'].forEach((k) => { if (f[k]) o[k] = f[k]; });
  if (f.sin) o.sin_comprobante = true;
  if (f.sincta) o.sin_cuenta = true;
  if (f.rb) o.cobrar = f.rb;
  if (f.cobrar_a) o.cobrar_a = f.cobrar_a;
  if (balanceOn()) o.movs = true; 
  return o;
}
function qsDe(f) { const p = new URLSearchParams(); FKEYS.forEach((k) => { if (f[k]) p.set(k, f[k]); }); const s = p.toString(); return s ? '?' + s : ''; }
function chipsFiltro(f) {
  const out = [];
  const add = (k, label) => out.push(`<button class="fchip" data-rm="${k}">${esc(label)}${ic('x')}</button>`);
  if (f.mes) add('mes', mesLabel(f.mes));
  if (mesesF(f).length) add('meses', perTxt(mesesF(f)));
  if (f.periodo) add('periodo', { mes: 'Este mes', mesant: 'Mes anterior', anio: 'Este año', rango: `${fdate(f.desde)} – ${fdate(f.hasta)}` }[f.periodo] || f.periodo);
  if (f.area_id) add('area_id', nomArea(f.area_id));
  if (f.proveedor_id) add('proveedor_id', nomProv(f.proveedor_id) || 'Proveedor');
  if (f.categoria_id) add('categoria_id', nomCat(f.categoria_id) || 'Tipo de pago');
  if (f.cuenta_id) add('cuenta_id', S.M.cta[f.cuenta_id] ? S.M.cta[f.cuenta_id].alias : 'Cuenta');
  if (f.tipo_pago) add('tipo_pago', f.tipo_pago);
  if (f.estatus) add('estatus', f.estatus);
  if (f.validado) add('validado', f.validado === 'si' ? 'Validados' : 'Sin validar');
  if (f.creado_por) add('creado_por', f.creado_por === 'yo' ? 'Capturados por mí' : 'Capturó: ' + nomUser(f.creado_por));
  if (f.recurrente_id) add('recurrente_id', 'Pago por hacer');
  if (f.sin) add('sin', 'Sin comprobante');
  if (f.sincta) add('sincta', 'Sin cuenta indicada');
  if (f.rb) add('rb', { si: 'Me lo reembolsan', pend: 'Por cobrar', cob: 'Ya cobrados' }[f.rb] || 'Reembolso');
  if (f.cobrar_a) add('cobrar_a', 'Reembolsa: ' + (nomDeu(f.cobrar_a) || '—'));
  return out.join('');
}
async function vGastos(_, q) {
  if (sinHistorial()) return go('#/inicio', true);
  const ok = guard();
  const f = {};
  FKEYS.forEach((k) => { if (q[k]) f[k] = q[k]; });
  const nAct = FKEYS.filter((k) => k !== 'q' && f[k] && !['desde', 'hasta'].includes(k)).length;
  view(`<header class="ph nw"><div><h1>${nomLista()}</h1><p class="sub" id="gsum">Cargando…</p></div>
      <div class="ph-actions"><button class="btn sm" id="bCsv" title="Descargar la lista en CSV (abre en Excel)">${ic('download')}<span>Exportar</span></button>
      ${can('registrador') ? `<a class="btn sm primary hide-m" href="#/gasto/nuevo">${ic('plus')}<span>Nuevo gasto</span></a>` : ''}</div></header>
    <div class="searchbar"><label class="search">${ic('search')}<input id="q" type="search" placeholder="Descripción, proveedor, quién reembolsa, folio, monto…" value="${esc(f.q || '')}" enterkeyhint="search"></label>
      <button class="btn" id="bFil">${ic('filter')}<span class="hide-m">Filtros</span>${nAct ? ` (${nAct})` : ''}</button></div>
    <div class="chips-row">${chipsFiltro(f)}</div>
    ${balanceOn() ? '<section class="card bal" id="gbal" aria-live="polite"><div class="skel" style="height:44px"></div></section>' : ''}
    <section class="card" style="padding:4px 12px">${can('admin') ? '<div class="val-h" id="valH" hidden><span id="valHt"></span><button type="button" class="btn sm primary" id="bValVarios">' + ic('check') + 'Validar varios</button></div>' : ''}<div id="glist"><div class="skel h200" style="margin:12px 0"></div></div>
    ${can('admin') ? `<div class="pv-sel" id="valSel" role="status" aria-live="polite" hidden><div class="pv-sel-i"><small id="valSt">Elige los pagos a validar</small><b id="valSb">0 pagos</b><small id="valSd"></small></div>
      <div class="val-bs"><button type="button" class="btn sm" id="valTodos">Todos</button><button type="button" class="btn sm" id="valCancel">Cancelar</button><button type="button" class="btn sm blanco" id="valOk" disabled>${ic('check')}Validar</button></div></div>` : ''}</section>`);
  if (can('admin')) montarValidarVarios(ok, f);
  const elegir = q.elegir === '1' && can('admin');
  if (q.elegir) history.replaceState(null, '', '#/gastos' + qsDe(f));
  $$('[data-rm]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.rm; delete f[k];
    if (k === 'periodo') { delete f.desde; delete f.hasta; }
    go('#/gastos' + qsDe(f));
  }));
  $$('[data-nav=gastos] span').forEach((x) => { x.textContent = nomLista(); }); 
  $('#bFil').addEventListener('click', () => modalFiltros(f));
  $('#bCsv').addEventListener('click', async () => {
    const b = busy('Generando archivo…');
    try {
      const r = await api('gastos.list', Object.assign(filtrosApi(f), { limit: 5000 }));
      exportCsv(r.items, `gastos-${today()}.csv`);
    } catch (e) { toast(e.message, 'err'); } finally { b.close(); }
  });
  let t = null;
  $('#q').addEventListener('input', (ev) => {
    clearTimeout(t);
    t = setTimeout(() => {
      f.q = ev.target.value.trim(); if (!f.q) delete f.q;
      history.replaceState(null, '', '#/gastos' + qsDe(f));
      cargarLista(f, 0, ok);
    }, 380);
  });
  await cargarLista(f, 0, ok);
  if (elegir && ok() && [...VAL.items.values()].some(validable)) { VAL.on = true; pintarValidar(); }
}

const GT_H = '<div class="gt-h" aria-hidden="true"><span>Fecha</span><span>Descripción</span><span>Área</span><span>Proveedor</span><span>Estado</span><span class="r">Monto</span></div>';

const GT_H_BAL = '<div class="gt-h" aria-hidden="true"><span>Fecha</span><span>Descripción</span><span>Área</span><span>Proveedor</span><span>Estado</span><span class="r">Ingreso</span><span class="r">Egreso</span></div>';
const PAGE_GASTOS = 60; 

function pintarBalance(r) {
  const mons = [...new Set([...Object.keys(r.sumas || {}), ...Object.keys(r.cobrado || {})])];
  const t = (o) => (mons.length ? mons.map((m) => money(+(o[m] || 0), m)).join(' + ') : money(0));
  const puso = {};
  mons.forEach((m) => { puso[m] = Math.round((+(r.sumas[m] || 0) - +(r.cobrado[m] || 0)) * 100) / 100; });
  const hay = mons.some((m) => +(r.cobrado[m] || 0) > 0);
  return `<div class="bal-c"><span>Gastado</span><b>${t(r.sumas)}</b></div>
    <div class="bal-c"><span>Te pagaron</span><b class="${hay ? 'ok' : ''}">${hay ? '− ' : ''}${t(r.cobrado)}</b></div>
    <div class="bal-c bal-t"><span>Pusiste tú</span><b>${t(puso)}</b></div>`;
}
async function cargarLista(f, offset, ok) {
  const PAGE = PAGE_GASTOS;
  const r = await api('gastos.list', Object.assign(filtrosApi(f), { limit: PAGE, offset }));
  if (!ok()) return;
  const sum = Object.keys(r.sumas).map((m) => money(r.sumas[m], m)).join(' + ') || money(0);
  const rbs = sumaTxt(r.reembolsable), abs = v170() ? sumaTxt(r.abono) : '';
  const bal = $('#gbal'), movs = !!(bal && r.cobrado && r.n_gastos !== undefined);
  if (movs) {
    
    bal.innerHTML = pintarBalance(r);
    const deben = sumaTxt(r.te_deben);
    $('#gsum').textContent = `${plural(r.n_gastos, 'gasto')}${r.n_ingresos ? ` · ${plural(r.n_ingresos, 'pago recibido', 'pagos recibidos')}` : ''}${deben ? ` · te deben ${deben}` : ''}${abs ? ` · ${abs} abonados a préstamos` : ''}`;
  } else $('#gsum').textContent = `${plural(r.total, 'registro')} · ${sum}${rbs ? ` · ${rbs} reembolsables` : ''}${abs ? ` · ${abs} abonados a préstamos` : ''}`;
  const cont = $('#glist');
  cont.classList.toggle('movs', movs);
  if (!offset) VAL.items.clear();
  r.items.forEach((g) => { if (g.mov !== 'ingreso') VAL.items.set(String(g.id), g); });
  if (!offset) { cont.dataset.lastMes = ''; cont.innerHTML = r.items.length ? (movs ? GT_H_BAL : GT_H) : empty(f.q ? 'Sin resultados para tu búsqueda' : 'No hay registros con estos filtros'); }
  const btn = $('#bMas'); if (btn) btn.remove();
  let lastMes = cont.dataset.lastMes || '';
  let html = '';
  r.items.forEach((g) => {
    const m = String(g.fecha).slice(0, 7);
    if (m !== lastMes) { html += `<div class="group-h"><span>${mesLabel(m)}</span></div>`; lastMes = m; }
    html += g.mov === 'ingreso' ? ingresoItem(g) : gastoItem(g, '', movs);
  });
  cont.dataset.lastMes = lastMes;
  cont.insertAdjacentHTML('beforeend', html);
  if (offset + r.items.length < r.total) {
    cont.insertAdjacentHTML('beforeend', `<div style="padding:14px;text-align:center"><button class="btn" id="bMas">Cargar más</button></div>`);
    $('#bMas').addEventListener('click', (ev) => { ev.target.disabled = true; cargarLista(f, offset + PAGE, ok); });
  }
  if ($('#valH')) pintarValidar();
}
/* Validar varios: elegir en la lista y validar en serie, con opción de deshacer. */
const VAL = { items: new Map(), sel: new Set(), on: false, corriendo: false };
const validable = (g) => !!g && g.mov !== 'ingreso' && g.estatus === 'Pagado' && !truthy(g.validado);
function pintarValidar() {
  const cont = $('#glist'); if (!cont) return;
  const disp = [...VAL.items.values()].filter(validable);
  [...VAL.sel].forEach((id) => { if (!validable(VAL.items.get(id))) VAL.sel.delete(id); });
  const h = $('#valH'), bar = $('#valSel');
  if (h) { h.hidden = VAL.on || !disp.length; $('#valHt').textContent = disp.length ? plural(disp.length, 'pago') + ' sin validar en la lista' : ''; }
  cont.classList.toggle('selm', VAL.on);
  $$('.gi[data-gid]', cont).forEach((a) => {
    const id = a.dataset.gid, okv = VAL.on && validable(VAL.items.get(id));
    a.toggleAttribute('data-vok', okv);
    a.classList.toggle('vsel', okv && VAL.sel.has(id));
    if (VAL.on) { a.setAttribute('role', 'checkbox'); a.setAttribute('aria-checked', okv && VAL.sel.has(id) ? 'true' : 'false'); if (!okv) a.setAttribute('aria-disabled', 'true'); else a.removeAttribute('aria-disabled'); }
    else { a.removeAttribute('role'); a.removeAttribute('aria-checked'); a.removeAttribute('aria-disabled'); }
  });
  if (!bar) return;
  bar.hidden = !VAL.on;
  if (!VAL.on) return;
  const els = [...VAL.sel].map((id) => VAL.items.get(id)), sumas = {};
  els.forEach((g) => { const m = g.moneda || 'MXN'; sumas[m] = Math.round(((sumas[m] || 0) + (+g.monto || 0)) * 100) / 100; });
  const sinC = els.filter((g) => !+g.archivos).length;
  $('#valSt').textContent = VAL.corriendo ? 'Validando…' : els.length ? 'Seleccionados' : 'Toca los pagos a validar';
  if (!VAL.corriendo) $('#valSb').textContent = els.length ? `${plural(els.length, 'pago')} · ${sumaTxt(sumas)}` : `0 de ${disp.length}`;
  $('#valSd').textContent = VAL.corriendo ? '' : sinC ? plural(sinC, 'sin comprobante', 'sin comprobante') : '';
  const todos = disp.length && disp.every((g) => VAL.sel.has(String(g.id)));
  $('#valTodos').textContent = todos ? 'Ninguno' : 'Todos';
  $('#valTodos').disabled = VAL.corriendo || !disp.length;
  $('#valCancel').disabled = VAL.corriendo;
  $('#valOk').disabled = VAL.corriendo || !els.length;
}
async function verComprobanteDe(id) {
  const g = VAL.items.get(id);
  const b = busy('Abriendo…');
  let r;
  try { r = await api('gastos.get', { id }); } catch (e) { toast(e.message, 'err'); return; } finally { b.close(); }
  const arch = (r.archivos || []).slice().sort((x, y) => (/^image\x2F/.test(y.mime) ? 1 : 0) - (/^image\x2F/.test(x.mime) ? 1 : 0) || (x.mime === 'text/xml') - (y.mime === 'text/xml'));
  if (!arch.length) return toast('Este pago no tiene comprobante');
  const okv = validable(g), puesto = VAL.sel.has(id);
  const extra = okv && VAL.on && !VAL.corriendo ? [{ label: puesto ? 'Quitar de la selección' : 'Elegir para validar', cls: puesto ? '' : 'primary', onClick: () => { if (VAL.sel.has(id)) VAL.sel.delete(id); else VAL.sel.add(id); pintarValidar(); } }] : null;
  verArchivo(arch[0], null, null, extra, arch.length > 1 ? `${arch[0].tipo_doc} (1 de ${arch.length})` : '');
}
function montarValidarVarios(ok) {
  VAL.on = false; VAL.sel.clear(); VAL.corriendo = false;
  $('#bValVarios').addEventListener('click', () => { VAL.on = true; pintarValidar(); });
  $('#valCancel').addEventListener('click', () => { VAL.on = false; VAL.sel.clear(); pintarValidar(); });
  $('#valTodos').addEventListener('click', () => {
    const disp = [...VAL.items.values()].filter(validable).map((g) => String(g.id));
    if (disp.every((id) => VAL.sel.has(id))) VAL.sel.clear(); else disp.forEach((id) => VAL.sel.add(id));
    pintarValidar();
  });
  $('#glist').addEventListener('click', (ev) => {
    if (!VAL.on) return;
    const a = ev.target.closest('.gi[data-gid]'); if (!a) return;
    ev.preventDefault();
    if (ev.target.closest('[data-clip]')) { verComprobanteDe(a.dataset.gid); return; }
    if (VAL.corriendo || !a.hasAttribute('data-vok')) return;
    const id = a.dataset.gid;
    if (VAL.sel.has(id)) VAL.sel.delete(id); else VAL.sel.add(id);
    pintarValidar();
  });
  $('#glist').addEventListener('keydown', (ev) => { if (VAL.on && ev.key === ' ' && ev.target.matches('.gi[data-gid]')) { ev.preventDefault(); ev.target.click(); } });
  $('#valOk').addEventListener('click', async () => {
    const ids = [...VAL.sel], els = ids.map((id) => VAL.items.get(id)), sumas = {};
    els.forEach((g) => { const m = g.moneda || 'MXN'; sumas[m] = Math.round(((sumas[m] || 0) + (+g.monto || 0)) * 100) / 100; });
    const sinC = els.filter((g) => !+g.archivos).length;
    if (!(await confirmar(`¿Validar ${plural(ids.length, 'pago')}?`, `Suman ${sumaTxt(sumas)}.${sinC ? ` ${sinC === 1 ? 'Uno no tiene comprobante' : sinC + ' no tienen comprobante'}.` : ''} Quedan como validados por ti.`, 'Validar'))) return;
    const r = await validarEnSerie(ids, true, ok);
    if (!ok()) return;
    VAL.on = false; VAL.sel.clear();
    avisarValidados(r, true);
    router();
  });
}
async function validarEnSerie(ids, validado, ok) {
  VAL.corriendo = true; pintarValidar();
  const hechos = [], fallas = [];
  let corte = '';
  for (let i = 0; i < ids.length; i++) {
    if (ok && ok() && $('#valSb')) $('#valSb').textContent = `${i + 1} de ${ids.length}`;
    try { await api('gastos.validar', { id: ids[i], validado }, { ligero: i < ids.length - 1 }); hechos.push(ids[i]); }
    catch (e) { fallas.push(ids[i]); if (e.red || e.code === 401 || e.code === 423 || e.code === 428) { corte = e.message; break; } if (!corte) corte = e.message; }
  }
  if (hechos.length && fallas.length) CM.marcarVieja();
  VAL.corriendo = false;
  return { hechos, fallas, falta: ids.length - hechos.length - fallas.length, motivo: corte };
}
function avisarValidados(r, validado) {
  const n = r.hechos.length, mal = r.fallas.length + r.falta;
  const txt = validado ? (n === 1 ? 'pago validado' : 'pagos validados') : (n === 1 ? 'validación retirada' : 'validaciones retiradas');
  if (!n) { toast(r.motivo || 'No se pudo', 'err'); return; }
  const msg = mal ? `${n} ${txt}; ${plural(mal, 'no se pudo', 'no se pudieron')}${r.motivo ? ': ' + r.motivo : ''}` : `${n === 1 ? '1' : n} ${txt}`;
  if (!validado) { toast(msg, mal ? 'err' : ''); return; }
  toast(msg, mal ? 'err' : '', { label: 'Deshacer', ms: 12000, fn: async () => {
    const b = busy('Deshaciendo…');
    let r2; try { r2 = await validarEnSerie(r.hechos, false); } finally { b.close(); }
    avisarValidados(r2, false);
    router();
  } });
}
function opts(list, val, vacio) {
  return (vacio !== undefined ? `<option value="">${esc(vacio)}</option>` : '') + list.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(val || '') ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
}
function elegirTipos(list, g) {
  return new Promise((res) => {
    let done = false;
    modal({
      title: 'Tipo de documento',
      body: list.map((p, i) => `<label class="fld"><span>${esc(p.name)}</span><select data-i="${i}">${opts(S.cat.tiposDoc.map((t) => ({ value: t, label: t })), tipoSugerido(p.file, g.estatus))}</select></label>`).join(''),
      actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Subir', cls: 'primary', onClick: (el) => { $$('[data-i]', el).forEach((s) => { list[+s.dataset.i].tipo_doc = s.value; }); done = true; res(list); } }],
      onClose: () => { if (!done) res(null); }
    });
  });
}


let HECHOS_HOY = []; 
async function cargarPendientes(todos) {
  if (v15()) { const r = await api('pagos.pendientes', { todos: !!todos }); HECHOS_HOY = r.hechos || []; return r.items; }
  HECHOS_HOY = [];
  const [recs, sols] = await Promise.all([getRecs(true), api('sol.list')]);
  const out = sols.items.filter((x) => x.estatus === 'Autorizada' && (todos || x.asignado_id === S.user.id)).map((x) => ({
    tipo: 'sol', id: x.id, area_id: x.area_id, concepto: x.concepto, categoria_id: '', proveedor_id: x.proveedor_id, monto: +x.monto || 0, moneda: x.moneda || 'MXN',
    fecha: x.fecha_limite || '', dias: null, estado: 'ok', encargado_id: x.asignado_id || '', urgente: !!x.urgente, pide_comprobante: false, tipo_pago: x.tipo_pago || '',
    notas: x.nota_decision || x.notas || '', archivos: x.archivos || 0, avisar: '', frecuencia: 'unica', puede_pagar: !!x.puede_pagar
  }));
  recs.filter((r) => r.activo && r.dias <= Math.max(7, +r.anticipacion || 0) && (todos || !r.responsable_id || r.responsable_id === S.user.id)).forEach((r) => out.push(recComoPend(r)));
  return out;
}

const MODO_PEND_K = 'cg_pend_modo';
let ULT_PEND = null;
const modoPend = () => { try { return localStorage.getItem(MODO_PEND_K) === 'proveedor' ? 'proveedor' : 'dia'; } catch (e) { return 'dia'; } };

function sumaInfo(l, tambienTransferido) {
  const t = {}; let hasta = false, pc = 0, n = 0;
  l.forEach((x) => {
    if (esTarea(x) || (!tambienTransferido && entregaDe(x))) return;
    n++;
    if (sobreOculto(x)) return;
    const m = x.moneda || 'MXN', tope = +(x.tope !== undefined ? x.tope : x.presupuesto) || 0;
    if (+x.monto > 0) t[m] = (t[m] || 0) + +x.monto;
    else if (tope > 0 && v1130()) { t.MXN = (t.MXN || 0) + tope; hasta = true; }
    else if (montoPend(x)) pc++;
  });
  const txt = Object.keys(t).sort((a, b) => (a === 'MXN' ? -1 : b === 'MXN' ? 1 : a.localeCompare(b))).map((m) => money(t[m], m)).join(' + ');
  return { txt, hasta, pc, n };
}

function montoRes(etiqueta, info, cls, attr) {
  return `<span class="mres ${cls}"><small class="mres-l">${etiqueta}</small><b ${attr}>${info.hasta ? '<i class="mres-h">hasta </i>' : ''}${info.txt || (info.pc ? 'Por confirmar' : '—')}</b>${info.pc && info.txt ? `<small class="mres-pc">+ ${plural(info.pc, 'por confirmar', 'por confirmar')}</small>` : ''}</span>`;
}

function filasPorProveedor(l, dia) {
  const gs = new Map();
  l.forEach((x) => {
    const k = esTarea(x) ? '~tareas' : provPend(x) ? 'p:' + provPend(x) : '~sin';
    if (!gs.has(k)) gs.set(k, []);
    gs.get(k).push(x);
  });
  const mxn = (g) => g.reduce((a, x) => a + (esTarea(x) || sobreOculto(x) || entregaDe(x) || (x.moneda || 'MXN') !== 'MXN' ? 0 : +x.monto || 0), 0);
  const nombre = (k) => (k === '~tareas' ? 'Tareas' : k === '~sin' ? 'Sin proveedor' : nomProv(k.slice(2)) || (dispDe((gs.get(k) || []).find(dispDe)) || {}).nombre || 'Proveedor');
  return [...gs.entries()].sort((a, b) => (a[0].charAt(0) === '~') - (b[0].charAt(0) === '~') || (a[0] === '~tareas') - (b[0] === '~tareas') || mxn(b[1]) - mxn(a[1]) || nombre(a[0]).localeCompare(nombre(b[0])))
    .map(([k, g]) => {
      const n = g.length, cuenta = k === '~tareas' ? plural(n, 'tarea') : plural(n, 'pago');
      
      
      
      const comp = k.charAt(0) === 'p' && !g.every(entregaDe) ? `<button type="button" class="link pv-sh" data-compartir-prov="${esc(k.slice(2))}" data-ks="${esc(g.map((x) => x.tipo + ':' + x.id).join(','))}" aria-label="Compartir con ${esc(nombre(k))} lo que se le va a pagar">${ic('share')}<span>Compartir</span></button>` : '';
      
      const sk = (dia || '') + '|' + k, ks = g.map((x) => x.tipo + ':' + x.id).join(',');
      const ck = k === '~tareas' ? ic('tarea') : `<label class="pv-ck"><input type="checkbox" data-sel-prov="${esc(sk)}" data-ks="${esc(ks)}" ${SEL_PROV.has(sk) ? 'checked' : ''} aria-label="Sumar ${esc(nombre(k))}${dia ? ' (' + esc(dia.toLowerCase()) + ')' : ''}"></label>`;
      return `<div class="pv-g${SEL_PROV.has(sk) && k !== '~tareas' ? ' sel' : ''}" data-prov="${esc(k)}"><div class="pv-h"><span class="pv-n">${ck}<span class="pv-nt"><b>${esc(nombre(k))}</b><span class="pv-cnt"><small>${cuenta}</small>${comp}</span></span></span>${k === '~tareas' ? '' : g.every(entregaDe) ? montoRes('Por marcar', sumaInfo(g, true), 'mres-sub', 'data-subtotal') : montoRes('Subtotal', sumaInfo(g), 'mres-sub', 'data-subtotal')}</div>${can('asistente') && k.charAt(0) === 'p' && g.some((x) => dispDe(x) && !entregaDe(x)) ? `<div class="pv-tr"><span>Le transfieres todo junto y ${esc(nombre(k))} paga.</span><button type="button" class="btn sm primary" data-entrega-prov="${esc(k.slice(2))}">Registrar transferencia</button></div>` : ''}${g.map((x) => pendItem(x)).join('')}</div>`;
    }).join('');
}

const SEL_PROV = new Set();
function pintarSel() {
  const bar = $('#pvSel');
  if (!bar) return;
  const marcadas = $$('[data-sel-prov]').filter((c) => c.checked);
  SEL_PROV.clear(); marcadas.forEach((c) => SEL_PROV.add(c.dataset.selProv));
  $$('[data-sel-prov]').forEach((c) => { const g = c.closest('.pv-g'); if (g) g.classList.toggle('sel', c.checked); });
  if (!marcadas.length) { bar.hidden = true; return; }
  const items = [...new Set(marcadas.flatMap((c) => c.dataset.ks.split(',')))].map((k) => PEND.get(k)).filter(Boolean);
  const si = sumaInfo(items), provs = new Set(marcadas.map((c) => c.dataset.selProv.split('|').slice(1).join('|'))).size;
  $('[data-sel-tit]', bar).textContent = provs === 1 && marcadas.length === 1 ? 'Seleccionaste 1 proveedor' : `Suma de ${plural(provs, 'proveedor', 'proveedores')}`;
  $('[data-sel-total]', bar).innerHTML = (si.hasta ? '<i class="mres-h">hasta </i>' : '') + (si.txt || 'Por confirmar');
  const dias = new Set(marcadas.map((c) => c.dataset.selProv.split('|')[0])).size;
  $('[data-sel-det]', bar).textContent = [plural(si.n, 'pago'), dias > 1 ? 'de ' + plural(dias, 'día') : '', si.pc && si.txt ? `+ ${plural(si.pc, 'por confirmar', 'por confirmar')}` : ''].filter(Boolean).join(' · ');
  bar.hidden = false;
}
document.addEventListener('change', (ev) => { if (ev.target && ev.target.matches && ev.target.matches('[data-sel-prov]')) pintarSel(); });
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-sel-limpiar]');
  if (!b) return;
  $$('[data-sel-prov]').forEach((c) => { c.checked = false; });
  pintarSel();
  const pri = $('[data-sel-prov]'); if (pri) pri.focus();
});

document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-compartir-prov]');
  if (!b) return;
  ev.preventDefault();
  const items = b.dataset.ks.split(',').map((k) => PEND.get(k)).filter(Boolean);
  if (items.length) avisoProveedor(b.dataset.compartirProv, items).catch((e) => toast(e.message, 'err'));
});

document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-entrega-prov]');
  if (b) { ev.preventDefault(); modalEntrega(b.dataset.entregaProv).catch((e) => toast(e.message, 'err')); }
});

document.addEventListener('click', (ev) => {
  const a = ev.target.closest && ev.target.closest('[data-ir-grupo]');
  if (!a) return;
  ev.preventDefault();
  const c = document.querySelector(`[data-grupo][data-gi="${a.dataset.irGrupo}"]`);
  if (c) { c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); const h = c.querySelector('h3'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
});

document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t || t.name !== 'pmodo' || !ULT_PEND) return;
  try { localStorage.setItem(MODO_PEND_K, t.value); } catch (e) {  }
  const caja = t.closest('[data-pend-modo]');
  if (!caja || !caja.parentElement) return;
  const padre = caja.parentElement, marca = document.createElement('i');
  caja.before(marca);
  [...padre.children].filter((e) => e.hasAttribute('data-pg')).forEach((e) => e.remove());
  marca.insertAdjacentHTML('afterend', gruposPend(ULT_PEND.items, ULT_PEND.vacio));
  marca.remove();
  const nuevo = $('[data-pend-modo] input:checked', padre);
  if (nuevo) nuevo.focus();
});

function gruposPend(items, vacio) {
  
  ULT_PEND = { items, vacio };
  const sinFecha = (x) => x.dias === null || x.dias === undefined;
  
  const pagosP = items.filter((x) => !esTarea(x)), conModo = pagosP.length >= 2 && pagosP.some(provPend);
  const porProv = conModo && modoPend() === 'proveedor';
  const proximos = items.filter((x) => !sinFecha(x) && x.dias > 0);
  const diaTit = (f) => { const d = new Date(f + 'T12:00:00'), dd = Math.round((d - new Date(today() + 'T12:00:00')) / 864e5); return dd === 1 ? 'Mañana' : ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d.getDay()] + ' ' + fdate(f).replace(/ \d{4}$/, ''); };
  const grupos = [['Atrasados', items.filter((x) => !sinFecha(x) && x.dias < 0)], ['Para hoy', items.filter((x) => x.dias === 0)]]
    .concat(porProv ? [...new Set(proximos.map((x) => x.fecha))].sort().map((f) => [diaTit(f), proximos.filter((x) => x.fecha === f)]) : [['Próximos días', proximos]])
    .concat([['Sin fecha', items.filter(sinFecha)]]);
  
  const totalGrupo = (l) => { const t = l.reduce((a, x) => a + (x.moneda === 'MXN' && !entregaDe(x) ? +x.monto || 0 : 0), 0); return t > 0 ? money(t) : ''; };
  
  const acomoda = v160() && can('asistente') && !porProv;
  const modo = conModo ? `<div class="seg pend-modo" data-pend-modo data-pg role="radiogroup" aria-label="Cómo ver los pendientes">
      <label><input type="radio" name="pmodo" value="dia" ${porProv ? '' : 'checked'}><span>Por día</span></label>
      <label><input type="radio" name="pmodo" value="proveedor" ${porProv ? 'checked' : ''}><span>Por proveedor</span></label></div>` : '';
  
  const llenos = grupos.filter((gp) => gp[1].length);
  const etiquetaTotal = (t) => (t === 'Atrasados' ? 'Total atrasado' : t === 'Sin fecha' ? 'Total' : 'Total del día');
  const resumen = porProv && llenos.length ? (() => {
    const todo = sumaInfo(items), provs = new Set(items.filter((x) => !esTarea(x)).filter((x) => !entregaDe(x)).map((x) => provPend(x) || '~sin')).size;
    return `<section class="card pv-res" id="pvResumen" data-pg><div class="pv-res-h"><span class="pv-res-l">Total por pagar</span>
        <b class="pv-res-t" data-total>${todo.hasta ? '<i class="mres-h">hasta </i>' : ''}${todo.txt || '—'}</b>
        <small class="pv-res-s">${plural(todo.n, 'pago')} · ${plural(provs, 'proveedor', 'proveedores')}${todo.pc ? ` · ${plural(todo.pc, 'por confirmar', 'por confirmar')}` : ''}</small></div>
      ${llenos.length > 1 ? `<ul class="pv-res-d">${llenos.map((gp, i) => { const si = sumaInfo(gp[1]); return si.n ? `<li><a href="#" data-ir-grupo="${i}"><span>${gp[0]}</span><b>${si.hasta ? '<i class="mres-h">hasta </i>' : ''}${si.txt || 'Por confirmar'}</b></a></li>` : ''; }).join('')}</ul>` : ''}</section>`;
  })() : '';
  return modo + resumen + (llenos.map((gp, gi) => `<section class="card" data-grupo data-pg data-gi="${gi}"><div class="card-h"><h3>${gp[0]}</h3><span class="gh-r">${porProv ? (sumaInfo(gp[1]).n ? montoRes(etiquetaTotal(gp[0]), sumaInfo(gp[1]), 'mres-dia', 'data-total-dia') : '') : `<span class="muted" style="font-size:13px">${totalGrupo(gp[1])}</span>`}${acomoda && gp[1].length > 1 ? '<button type="button" class="link" data-ordenar>Ordenar</button>' : ''}</span></div><div data-filas>${porProv ? filasPorProveedor(gp[1], gp[0]) : gp[1].map((x) => pendItem(x)).join('')}</div></section>`).join('')
    + (porProv && llenos.length ? `<div class="pv-sel" id="pvSel" data-pg role="status" aria-live="polite" hidden><div class="pv-sel-i"><small data-sel-tit>Suma de lo seleccionado</small><b data-sel-total></b><small data-sel-det></small></div>
      <button type="button" class="btn sm" data-sel-limpiar>Quitar selección</button></div>` : '')
    || `<section class="card" data-pg>${empty(vacio, 'check')}</section>`) + (porProv ? (setTimeout(pintarSel, 0), '') : '');
}


function flechasOrden(card) {
  const filas = $$('.ri', card);
  filas.forEach((f, i) => {
    const [sube, baja] = $$('[data-mover]', f);
    if (!sube || !baja) return;
    sube.disabled = !(i > 0 && filas[i - 1].dataset.dia === f.dataset.dia);
    baja.disabled = !(i < filas.length - 1 && filas[i + 1].dataset.dia === f.dataset.dia);
  });
}
function salirOrden(card) {
  card.classList.remove('ordenando');
  const cab = $('.gh-r', card), nota = $('.ord-nota', card);
  if (nota) nota.remove();
  $$('[data-orden-fin]', cab).forEach((b) => b.remove());
  $('[data-ordenar]', cab).hidden = false;
  $('[data-filas]', card).innerHTML = $$('.ri', card).map((f) => pendItem(PEND.get(f.dataset.k))).join('');
}
document.addEventListener('click', async (ev) => {
  const t = ev.target.closest && ev.target.closest('[data-ordenar],[data-mover],[data-orden-fin]');
  if (!t) return;
  ev.preventDefault();
  const card = t.closest('[data-grupo]');
  if (!card) return;
  if (t.dataset.ordenar !== undefined) {
    
    $$('.ordenando').forEach((c) => { c.dataset.antes.split(',').forEach((k) => { const f = $(`.ri[data-k="${k}"]`, c); if (f) $('[data-filas]', c).appendChild(f); }); salirOrden(c); });
    card.classList.add('ordenando');
    card.dataset.antes = $$('.ri', card).map((f) => f.dataset.k).join(',');
    t.hidden = true;
    t.insertAdjacentHTML('afterend', '<button type="button" class="btn sm ghost" data-orden-fin="no">Cancelar</button><button type="button" class="btn sm primary" data-orden-fin="si">Listo</button>');
    const varios = new Set($$('.ri', card).map((f) => f.dataset.dia)).size > 1;
    $('.card-h', card).insertAdjacentHTML('afterend', `<p class="ord-nota">Con las flechas, pon primero lo que debe hacerse primero.${varios ? ' Solo se mueven entre sí los del mismo día.' : ''}</p>`);
    $('[data-filas]', card).innerHTML = $$('.ri', card).map((f) => pendItem(PEND.get(f.dataset.k), true)).join('');
    flechasOrden(card);
    const pri = $('[data-mover]:not(:disabled)', card);
    if (pri) pri.focus();
    return;
  }
  if (t.dataset.mover) {
    const fila = t.closest('.ri'), dir = +t.dataset.mover, otra = dir < 0 ? fila.previousElementSibling : fila.nextElementSibling;
    if (!otra || otra.dataset.dia !== fila.dataset.dia) return;
    if (dir < 0) otra.before(fila); else otra.after(fila);
    flechasOrden(card);
    
    const sig = t.disabled ? $('[data-mover]:not(:disabled)', fila) : t;
    if (sig) sig.focus();
    return;
  }
  if (t.dataset.ordenFin === 'no') {
    card.dataset.antes.split(',').forEach((k) => { const f = $(`.ri[data-k="${k}"]`, card); if (f) $('[data-filas]', card).appendChild(f); });
    return salirOrden(card);
  }
  
  if ($$('.ri', card).map((f) => f.dataset.k).join(',') === card.dataset.antes) return salirOrden(card);
  const items = $$('#plist .ri[data-k]').map((f) => { const i = f.dataset.k.indexOf(':'); return { tipo: f.dataset.k.slice(0, i), id: f.dataset.k.slice(i + 1) }; });
  t.disabled = true;
  try { await api('pagos.ordenar', { items }); toast('Orden guardado. Así lo ve también quien paga.'); S.recs = null; card.classList.remove('ordenando'); router(); }
  catch (e) { t.disabled = false; toast(e.message, 'err'); }
});

function hechosHtml(hechos) {
  if (!hechos.length) return '';
  const fila = (h) => {
    const pago = h.tipo === 'pago';
    const cuerpo = `<i class="hecho-o">${ic('check')}</i><div class="gi-b"><div class="gi-l"><div class="gi-t" title="${esc(h.concepto)}">${esc(h.concepto)}</div><div class="gi-m">${pago ? money(h.monto, h.moneda) : '<span class="mto-tarea">Tarea</span>'}</div></div>
      <div class="gi-l"><div class="gi-s">${esc([horaDe(h.cuando), String(nomUser(h.por) || '').trim().split(/\s+/)[0], nomArea(h.area_id)].filter(Boolean).join(' · '))}</div>
      <div class="gi-f">${truthy(h.oculto) ? `<span class="mini">${ic('eyeoff')}sobre cerrado</span>` : ''}${!h.agenda ? '<span class="mini">no estaba en la agenda</span>' : ''}${pago ? (h.archivos ? `<span class="mini" title="Comprobantes">${ic('clip')}${h.archivos}</span>` : '<span class="mini warn">Sin comprobante</span>') : ''}</div></div>
      ${h.nota ? `<span class="hecho-n">Nota: ${esc(h.nota)}</span>` : ''}</div>`;
    return pago ? `<a class="gi" href="#/gasto/${esc(h.id)}" data-hecho="${esc(h.id)}">${cuerpo}</a>` : `<div class="gi" data-hecho="${esc(h.id)}">${cuerpo}</div>`;
  };
  return `<section class="card" id="hechoHoy"><div class="card-h"><h3>Hecho hoy</h3>${can('asistente') ? `<button type="button" class="btn sm" id="bReporte">${ic('file')}Reporte en PDF</button>` : ''}</div>
    <div class="list">${hechos.slice().reverse().map(fila).join('')}</div></section>`;
}

function avanceHtml(items, hechos) {
  const listos = hechos.filter((h) => h.agenda).length, faltan = items.filter((x) => x.dias !== null && x.dias !== undefined && x.dias <= 0).length, total = listos + faltan;
  if (!total || !listos) return '';
  return `<div class="avance" id="avanceHoy"><div class="av-t"><b>De lo de hoy ya quedaron ${listos} de ${total}</b><span>${faltan ? (faltan === 1 ? 'falta 1' : 'faltan ' + faltan) : 'no falta nada'}</span></div><div class="prog"><i style="width:${(listos / total * 100).toFixed(1)}%"></i></div></div>`;
}
async function vPagos(_, q) {
  
  if (sinPestanaSol()) return go('#/inicio', true);
  const ok = guard();
  const gestiona = can('asistente'), conTabs = gestiona || verTotales();
  const conHechos = conTabs && verTotales();
  const ver = q.ver === 'programados' && conTabs ? 'programados' : q.ver === 'hechos' && conHechos ? 'hechos' : 'pendientes';
  view(`<header class="ph nw"><div><h1>Pendientes</h1></div>
      <div class="ph-actions">${gestiona && v160() ? `<button class="btn sm" id="bDictar" aria-label="${v1280() ? 'Asistente para encargar' : 'Dictar un encargo'}">${ic('mic')}<span>${v1280() ? 'Asistente' : 'Dictar'}</span></button>` : ''}${gestiona ? `<button class="btn sm primary" id="bNuevoPago" aria-label="${v160() ? 'Encargar un pago o una tarea' : 'Encargar pago'}">${ic('plus')}<span class="hide-m">${v160() ? 'Encargar' : 'Encargar pago'}</span><span class="hide-d">Encargar</span></button>` : ''}</div></header>
    ${swPagos('rec')}
    ${conTabs ? `<nav class="tabs"><a href="#/pagos" class="${ver === 'pendientes' ? 'on' : ''}">Por hacer</a><a href="#/pagos?ver=programados" class="${ver === 'programados' ? 'on' : ''}">Programados</a>${conHechos ? `<a href="#/pagos?ver=hechos" class="${ver === 'hechos' ? 'on' : ''}" id="tabHechos">Hecho hoy</a>` : ''}</nav>` : ''}
    <div id="plist"><div class="skel h200"></div></div>`);
  const bn = $('#bNuevoPago'); if (bn) bn.addEventListener('click', () => formPago());
  const bdi = $('#bDictar'); if (bdi) bdi.addEventListener('click', () => modalDictar());
  PEND.clear();
  let html = '';
  if (ver === 'pendientes') {
    const items = await cargarPendientes(verTotales());
    const hechos = verTotales() ? HECHOS_HOY : [];
    await catalogoAlDia(items.map((x) => ({ asignado_id: x.encargado_id, cobrar_a: x.cobrar_a, proveedor_id: x.proveedor_id })).concat(hechos.map((h) => ({ asignado_id: h.por }))));
    if (!ok()) return;
    html = avanceHtml(items, hechos) + gruposPend(items, gestiona ? (v160() ? 'No hay nada pendiente. Con «Encargar» le dices a alguien qué pagar o qué hacer, y para cuándo.' : 'No hay pagos pendientes. Con «Encargar pago» le dices a alguien qué pagar y para cuándo.') : 'No tienes pagos pendientes') + (conHechos ? '' : hechosHtml(hechos));
    if (conHechos) contarHechos(hechos);
  } else if (ver === 'hechos') {
    const items = await cargarPendientes(true);
    const hechos = HECHOS_HOY || [];
    await catalogoAlDia(hechos.map((h) => ({ asignado_id: h.por })));
    if (!ok()) return;
    contarHechos(hechos);
    html = avanceHtml(items, hechos) + (hechos.length ? hechosHtml(hechos)
      : `<section class="card">${empty('Todavía no queda nada hoy. Aquí aparece cada pago, tarea o encargo en cuanto se registra.', 'check')}</section>${can('asistente') ? `<p style="text-align:center"><button type="button" class="btn sm" id="bReporte">${ic('file')}Reporte en PDF</button></p>` : ''}`);
  } else {
    const items = await getRecs(true);
    await catalogoAlDia(items.map((x) => ({ asignado_id: x.responsable_id, cobrar_a: x.cobrar_a })));
    if (!ok()) return;
    const act = items.filter((r) => r.activo), inact = items.filter((r) => !r.activo).sort((a, b) => String(b.ultimo_pago || '').localeCompare(String(a.ultimo_pago || '')));
    html = `<section class="card">${act.map(recItem).join('') || empty('No hay pagos programados', 'repeat')}</section>
      ${inact.length ? `<details class="more" id="recInact"><summary>Ya pagados o en pausa (${inact.length})</summary><section class="card" style="margin-top:10px">${inact.slice(0, 60).map(recItem).join('')}</section></details>` : ''}`;
  }
  $('#plist').innerHTML = html;
  const br = $('#bReporte'); if (br) br.addEventListener('click', () => modalReporte({ fecha: today() }));
}

function contarHechos(hechos) { const t = $('#tabHechos'); if (t) t.textContent = hechos.length ? `Hecho hoy (${hechos.length})` : 'Hecho hoy'; }


const MOV_TXT = { entrega: ['Te dieron', 'Le diste'], devolucion: ['Regresaste', 'Te regresó'], gasto: ['Pagaste', 'Pagó'], ajuste: ['Ajuste', 'Ajuste'] };
const movSigno = (m) => (m.tipo === 'entrega' ? 1 : m.tipo === 'ajuste' ? Math.sign(+m.monto) || 1 : -1);
function movFila(m, admin) {
  const sg = movSigno(m), n = Math.abs(+m.monto);
  const det = [m.fecha ? fdate(m.fecha) : '', m.nota, admin && m.por ? `anotó ${m.por}` : ''].filter(Boolean).join(' · ');
  const quitar = admin && m.tipo !== 'gasto' ? `<button type="button" class="icon-btn" data-mov-quitar="${esc(m.id)}" aria-label="Quitar este movimiento">${ic('x')}</button>` : '';
  const ver = admin && m.tipo === 'gasto' && m.gasto_id ? `<a class="icon-btn" href="#/gasto/${esc(m.gasto_id)}" aria-label="Ver el pago">${ic('chevR')}</a>` : '';
  return `<div class="mov"><div><b>${esc(MOV_TXT[m.tipo] ? MOV_TXT[m.tipo][admin ? 1 : 0] : m.tipo)}</b><small>${esc(det)}</small></div>
    <span class="mov-m ${sg > 0 ? 'pos' : ''}">${sg > 0 ? '+' : '−'}${esc(money(n, 'MXN'))}</span>${quitar}${ver}</div>`;
}
const fondoSub = (saldo, admin, nombre) => (+saldo >= 0 ? (admin ? `${nombre} tiene esto de tu efectivo` : 'Lo que te queda del efectivo que te dieron')
  : (admin ? `${nombre} puso ${money(-saldo, 'MXN')} de su bolsa` : `Pusiste ${money(-saldo, 'MXN')} de tu bolsa`));

async function pintarFondoMio() {
  const c = $('#cFondo');
  if (!c) return;
  let r;
  try { r = await api('efectivo.mio', {}); } catch (e) { $('[data-fondo-saldo]', c).textContent = '—'; $('[data-fondo-sub]', c).textContent = e.message; return; }
  if (!c.isConnected) return;
  const sal = $('[data-fondo-saldo]', c);
  sal.textContent = money(Math.max(0, r.saldo), 'MXN'); sal.classList.toggle('neg', r.saldo < 0);
  $('[data-fondo-sub]', c).textContent = fondoSub(r.saldo, false);
  $('#bFondoVer', c).onclick = () => modal({
    title: 'Tu efectivo',
    body: `<p class="fondo-big${r.saldo < 0 ? ' neg' : ''}" style="margin-top:0">${esc(money(Math.max(0, r.saldo), 'MXN'))}</p><p class="hint" style="margin:0 0 10px">${esc(fondoSub(r.saldo, false))}</p>
      <div class="movs">${r.movimientos.map((m) => movFila(m, false)).join('') || empty('Aún no hay movimientos', 'billete')}</div>`,
    actions: [{ label: 'Cerrar', cls: 'primary' }]
  });
}
const UNI_PL = { pza: 'pzas', paquete: 'paquetes', caja: 'cajas', bolsa: 'bolsas', lata: 'latas', botella: 'botellas', frasco: 'frascos', manojo: 'manojos' };
const fmtCant = (n) => String(Math.round((Number(n) || 0) * 1000) / 1000);
const cantTxt = (c, u) => `${fmtCant(c)} ${Number(c) !== 1 && UNI_PL[u] ? UNI_PL[u] : u}`;


async function cuentasPorPagar() {
  if (!v160()) return [];
  try { return (await api('porpagar.list')).items || []; } catch (e) { return []; }
}

function cajaAnticipo(x, cuentas, conInt) {
  if (!v160()) return '';
  const id = x && x.cxp_id ? x.cxp_id : '';
  
  if (id && !cuentas.some((c) => c.id === id)) return '';
  const hayP = cuentas.some(esPrest), ii = x ? x.cxp_interes : '';
  const intIni = ii === '' || ii === null || ii === undefined ? '' : (+ii ? fmtMonto(ii) : '0.00');
  return `<div class="rb-box" data-cxp>
      <label class="chk"><input type="checkbox" name="es_anticipo" ${id ? 'checked' : ''}><span><b>${hayP ? 'Es anticipo, pago parcial o abono a un préstamo' : 'Es anticipo o pago parcial'}</b><small>${hayP ? 'Es una parte de algo más grande o de lo que te prestaron; la app lleva la cuenta de lo que falta' : 'Es una parte de algo más grande; la app lleva la cuenta de lo que falta'}</small></span></label>
      <div data-cxp-campos ${id ? '' : 'hidden'}>
        <label class="fld" data-cxp-cual><span>¿De qué cuenta?</span><select name="cxp_id"></select></label>
        <label class="fld" data-cxp-nueva><span>Total de la cotización *</span><div class="money-in"><input name="cxp_total" inputmode="decimal" autocomplete="off" placeholder="0.00"><select disabled data-cxp-mon aria-label="Moneda"><option>MXN</option></select></div></label>
        ${conInt && v170() ? `<label class="fld" data-cxp-int hidden><span>Intereses de este pago</span><input name="cxp_interes" inputmode="decimal" autocomplete="off" placeholder="Vacío: se calculan solos" value="${esc(intIni)}"></label>` : ''}
        <p class="hint" data-cxp-hint></p>
      </div></div>`;
}

function enlazarAnticipo(el, x, cuentas, leerMonto, moneda, area) {
  const caja = $('[data-cxp]', el);
  if (!caja) return null;
  const chk = $('[name=es_anticipo]', caja), sel = $('[name=cxp_id]', caja), ft = $('[name=cxp_total]', caja), id0 = x && x.cxp_id ? x.cxp_id : '';
  const fi = $('[name=cxp_interes]', caja), cajaInt = $('[data-cxp-int]', caja);
  const pintarSel = () => {
    const l = cuentas.filter((c) => c.area_id === area() && (c.moneda || 'MXN') === moneda() && (c.estado === 'Abierta' || c.id === id0)), k = sel.value || id0;
    sel.innerHTML = opts(l.map((c) => ({ value: c.id, label: esPrest(c) ? `Préstamo: ${c.concepto} · debes ${money(c.saldo, c.moneda)}` : `${c.concepto} · falta ${money(c.saldo, c.moneda)}` })), l.some((c) => c.id === k) ? k : '', 'Una nueva: escribo el total');
    $('[data-cxp-cual]', caja).hidden = !l.length;
  };
  const pintar = () => {
    $('[data-cxp-campos]', caja).hidden = !chk.checked;
    const c = cuentas.find((y) => y.id === sel.value), m = leerMonto(), mon = moneda(), tot = parseMonto(ft.value);
    $('[data-cxp-nueva]', caja).hidden = !!c;
    $('[data-cxp-mon] option', caja).textContent = mon;
    if (cajaInt) cajaInt.hidden = !esPrest(c);
    let h = 'Escribe cuánto es en total. Este pago es una parte; los demás se van ligando a la misma cuenta.';
    
    if (esPrest(c)) h = `Te prestaron ${money(c.capital, c.moneda)} · has pagado ${money(c.pagado, c.moneda)} · debes ${money(c.saldo, c.moneda)}.` + (cajaInt ? (c.total > c.capital ? ' Los intereses de cada pago se calculan solos; anótalos solo si este pago trae otros.' : ' Si este pago incluye intereses, anótalos: esa parte no baja lo que debes.') : '');
    else if (c) h = `Total ${money(c.total, c.moneda)} · pagado ${money(c.pagado, c.moneda)}${c.camino ? ' · en camino ' + money(c.camino, c.moneda) : ''} · falta ${money(c.saldo, c.moneda)}.`;
    else if (tot > 0 && m > tot) h = 'El total no puede ser menor que este pago.';
    else if (tot > 0 && m > 0) h = `De ${money(tot, mon)}, después de este pago quedan por pagar ${money(tot - m, mon)}.`;
    $('[data-cxp-hint]', caja).textContent = h;
  };
  chk.addEventListener('change', () => { pintar(); if (chk.checked && !$('[data-cxp-nueva]', caja).hidden) ft.focus(); });
  sel.addEventListener('change', pintar);
  ft.addEventListener('input', pintar);
  ft.addEventListener('blur', () => { const n = parseMonto(ft.value); ft.value = n ? fmtMonto(n) : ''; });
  
  if (fi) fi.addEventListener('blur', () => { const t = fi.value.trim(); if (t !== '') { const n = parseMonto(t); fi.value = n ? fmtMonto(n) : '0.00'; } });
  pintarSel(); pintar();
  return {
    pintar: () => { pintarSel(); pintar(); },
    leer: () => {
      if (!chk.checked) return { cxp_id: '' };
      if (sel.value) {
        const o = { cxp_id: sel.value };
        if (fi && esPrest(cuentas.find((y) => y.id === sel.value))) {
          const t = fi.value.trim(), n = parseMonto(t);
          if (t !== '' && (n < 0 || n > leerMonto())) { fi.focus(); throw new Error('Los intereses de este pago no pueden ser más que el pago'); }
          o.interes = t === '' ? '' : n;
        }
        return o;
      }
      const tot = parseMonto(ft.value);
      if (!(tot > 0)) { ft.focus(); throw new Error('Escribe el total de la cotización'); }
      if (leerMonto() > tot) { ft.focus(); throw new Error('El total de la cotización no puede ser menor que este pago'); }
      return { cxp_id: '', cxp_total: tot };
    }
  };
}


const v154 = () => !!S.cat && verCmp(S.cat.version || '0', '1.5.4') >= 0;

const montoPend = (x) => !!x && truthy(x.monto_variable) && !(+x.monto > 0);

const montoFila = (x) => (esTarea(x) ? '<span class="mto-tarea">Tarea</span>' : sobreOculto(x) ? '<span class="mto-sobre">Sobre<br>cerrado</span>'
  : +(x.tope !== undefined ? x.tope : x.presupuesto) > 0 && v1130() ? `<span class="mto-tope"><small>hasta</small><b>${money(x.tope !== undefined ? x.tope : x.presupuesto, 'MXN')}</b></span>`
  : montoPend(x) ? '<span class="mto-pc">Monto por<br>confirmar</span>' : `<b>${x.monto ? money(x.monto, x.moneda) : ''}</b>`);

const puedePonerMonto = (x) => v154() && can('asistente') && x.tipo !== 'sol' && montoPend(x);

const esperaMonto = (x) => montoPend(x) && !(can('asistente') && x.tipo !== 'sol');
const ESPERA_MONTO = 'Espera el monto para pagarlo';


const v156 = () => !!S.cat && verCmp(S.cat.version || '0', '1.5.6') >= 0;

const pedido = (x) => (v156() && montoPend(x) && x.pidio && x.pidio.por ? x.pidio : null);

const pedidoHtml = (p) => `${esc(p.por === S.user.id ? 'Ya pediste' : (String(p.nombre || nomUser(p.por)).trim().split(/\s+/)[0] || 'Quien paga') + ' pidió')} el monto · <span class="no-corta">${esc(fdt(p.el))}</span>`;

const puedePedirMonto = (x) => v156() && esperaMonto(x) && !!x.puede_pagar && !(pedido(x) && pedido(x).hoy);
const pedirTxt = (x) => (pedido(x) ? 'Pedir otra vez' : 'Pedir el monto');

function pedidoMini(x) {
  const p = pedido(x);
  if (!p) return '';
  const mio = p.por === S.user.id;
  return `<span class="mini ri-pedido ${mio ? 'ok' : puedePonerMonto(x) ? 'warn' : ''}">${mio ? ic('check') : ''}${pedidoHtml(p)}</span>`;
}

const estadoMonto = (x) => pedidoMini(x) || (esperaMonto(x) ? `<span class="mini ri-espera">${ESPERA_MONTO}</span>` : '');


const v153 = () => !!S.cat && verCmp(S.cat.version || '0', '1.5.3') >= 0;
const rbEncOn = () => v153() && cobrarOn();

function rbEncTxt(x, minus) {
  if (!rbEncOn() || !x || !x.cobrar_a) return '';
  const n = nomDeu(x.cobrar_a) || 'otra persona', pc = +x.por_cobrar || 0, parte = +x.monto > 0 ? '' : parteDe(x);
  return parte ? `${n} reembolsa ${parte}` : pc > 0 ? `${n} reembolsa ${money(pc, x.moneda)}` : `${minus ? 'lo' : 'Lo'} reembolsa ${n}`;
}
const rbEncMini = (x) => (rbEncTxt(x) ? `<span class="mini rb-mini">${ic('cobrar')}${esc(rbEncTxt(x, true))}</span>` : '');

function cajaReembolso(r) {
  
  const id = r && r.cobrar_a ? r.cobrar_a : '';
  const pc = (id && parteDe(r)) || (id && +r.por_cobrar > 0 ? fmtMonto(r.por_cobrar) : '');
  return `<div class="rb-box" data-rb>
      <label class="chk"><input type="checkbox" name="reembolsable" ${id ? 'checked' : ''}><span><b>Me lo reembolsan</b><small>Se paga por alguien más y me lo van a pagar</small></span></label>
      <div data-rb-campos ${id ? '' : 'hidden'}>
        <div class="grid2 stack">
          <label class="fld"><span>¿Quién te lo reembolsa? *</span><input name="cobrar_nombre" list="dlDeuEnc" maxlength="120" autocomplete="off"${MAY()} placeholder="Escribe o elige" value="${esc(nomDeu(id))}"></label>
          <label class="fld"><span>¿Cuánto te reembolsa?</span><input name="por_cobrar" inputmode="decimal" placeholder="Todo" value="${esc(pc)}"></label>
        </div>
        ${partesRb()}
        <datalist id="dlDeuEnc">${S.cat.contactos.filter((x) => x.activo || x.id === id).map((x) => `<option value="${esc(x.nombre)}">`).join('')}</datalist>
        <p class="hint" data-rb-hint></p>
      </div></div>`;
}

// sinMonto: el encargo se puede guardar aunque todavía no haya monto (la parte se calcula cuando se ponga).
function enlazarReembolso(el, r, leerMonto, moneda, sinMonto) {
  const caja = $('[data-rb]', el);
  if (!caja) return null;
  const chk = $('[name=reembolsable]', caja), fn = $('[name=cobrar_nombre]', caja), fp = $('[name=por_cobrar]', caja);
  const id0 = r && r.cobrar_a && nomDeu(r.cobrar_a) ? r.cobrar_a : '';
  const pintar = () => {
    $('[data-rb-campos]', caja).hidden = !chk.checked;
    const m = leerMonto(), mon = moneda(), rp = parteReembolso(fp.value, m);
    $('[data-rb-hint]', caja).textContent = rp.falta && sinMonto ? `Puedes guardarlo sin monto. Cuando lo pongas se calcula la parte (${rp.parte}).`
      : textoReembolso(m, rp, mon, 'Cuando se registre el pago, pasa solo a «Por cobrar».', 'pago');
  };
  chk.addEventListener('change', () => { pintar(); if (chk.checked && !fn.value) fn.focus(); });
  fp.addEventListener('input', pintar);
  fp.addEventListener('blur', () => { const r = parteReembolso(fp.value, 0); if (!r.parte) fp.value = r.n ? fmtMonto(r.n) : ''; });
  enlazarPartesRb(caja, fp, pintar);
  pintar();
  return {
    pintar,
    parte: () => (chk.checked ? parteReembolso(fp.value, 1).parte : ''),
    leer: () => {
      const d = { cobrar_a: '' }; 
      if (!chk.checked) return d;
      const nombre = fn.value.trim(), m = leerMonto(), rp = parteReembolso(fp.value, m), pc = rp.n;
      if (!nombre) { fn.focus(); throw new Error('Escribe quién te lo va a reembolsar'); }
      if (rp.mal && !(rp.falta && sinMonto)) { fp.focus(); throw new Error(rp.mal); }
      if (m > 0 && pc > m) { fp.focus(); throw new Error('Lo que te reembolsan no puede ser mayor al monto del pago'); }
      const hit = buscarDeudor(nombre);
      if (id0 && nombre.toLowerCase() === nomDeu(id0).toLowerCase()) d.cobrar_a = id0;
      else if (hit) d.cobrar_a = hit.id;
      else d.cobrar_nombre = nombre;
      d.por_cobrar = pc > 0 ? pc : '';
      return d;
    }
  };
}


const AVISO_SIN_DEF = '{saludo}. Ya quedó el pago de {descripcion} por {monto}.';
const avisoDef = (conComprobante) => (conComprobante ? S.cat.config.aviso_def : S.cat.config.aviso_def_sin || AVISO_SIN_DEF) || '';
const esAvisoDef = (m) => !!m && (m === S.cat.config.aviso_def || m === (S.cat.config.aviso_def_sin || AVISO_SIN_DEF));
const esXml = (mime) => /xml$/.test(String(mime || ''));
const saludoHora = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'Buen día' : h >= 12 && h < 19 ? 'Buenas tardes' : 'Buenas noches'; };
function textoAviso(plantilla, g) {
  return String(plantilla || '').replace(/\{saludo\}/gi, saludoHora()).replace(/\{descripcion\}/gi, g.concepto || '')
    .replace(/\{monto\}/gi, money(g.monto, g.moneda)).replace(/\{fecha\}/gi, g.fecha ? fdate(g.fecha) : '');
}
function copiarYa(texto) {
  const t = document.createElement('textarea');
  t.value = texto; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0';
  document.body.appendChild(t);
  t.select();
  let listo = false;
  try { listo = document.execCommand('copy'); } catch (e) { listo = false; }
  t.remove();
  if (!listo && navigator.clipboard) navigator.clipboard.writeText(texto).catch(() => {});
  return listo;
}
function waUrl(tel, texto) {
  let n = String(tel || '').replace(/\D/g, '');
  if (n.length === 10) n = '52' + n;
  return 'https:\u002F/wa.me/' + n + '?text=' + encodeURIComponent(texto);
}

const avisarHoyOn = () => v160();

function enviadosDe(ids) {
  let x = {};
  try { x = JSON.parse(LS.get('cg_env') || '{}') || {}; } catch (e) { x = {}; }
  const mios = x.u === S.user.id && Array.isArray(x.ids) ? x.ids : [];
  return ids.filter((id) => mios.includes(id));
}

function avisarHoyHtml(pagados, tareas) {
  const ids = pagados.map((g) => g.id).concat(tareas.map((t) => t.id));
  if (!avisarHoyOn() || !ids.length) return '';
  const ya = enviadosDe(ids).length, faltan = ids.length - ya;
  const nota = !ya ? 'Cuando acabes, avisa por WhatsApp que ya quedó todo. Los comprobantes ya están aquí: no hay que mandarlos.' : faltan ? `Ya avisaste de ${ya}; ${faltan === 1 ? 'falta 1' : 'faltan ' + faltan}.` : 'Ya avisaste de todo lo de hoy.';
  return `<div class="env-hoy"><button type="button" class="btn sm ${faltan ? 'primary' : ''}" id="bAvisarHoy">${ic('send')}${faltan ? 'Avisar que ya terminé' : 'Volver a avisar'}</button><small>${nota}</small></div>`;
}

function archivoDeApp(app, archivo) {
  let u;
  try { u = new URL(String(app || '')); } catch (e) { return ''; }
  if (!/^https?:$/.test(u.protocol) || /(^|\.)(script\.google\.com|googleusercontent\.com)$/.test(u.hostname)) return '';
  
  const ruta = u.pathname, corte = ruta.lastIndexOf('/') + 1, ultimo = ruta.slice(corte);
  return u.origin + (ultimo && !ultimo.includes('.') ? ruta + '/' : ruta.slice(0, corte)) + archivo;
}


const segurosOn = () => v1250() && !!S.cat.seguros && !!S.cat.seguros.ver && !esSolicitante();
const TIPOS_POL = { auto: ['Auto', 'car'], gmm: ['Gastos médicos mayores', 'salud'], vida: ['Vida', 'shield'], hogar: ['Hogar', 'home'], otro: ['Otro seguro', 'shield'] };
const tipoPol = (t) => TIPOS_POL[t] || TIPOS_POL.otro;

function venceFrase(dias, v) {
  if (dias === null || dias === undefined || !v) return 'sin fecha de vencimiento';
  if (dias < 0) return 'venció ' + cuandoTxt(v);
  if (dias === 0) return 'vence hoy';
  if (dias === 1) return 'vence mañana';
  return 'vence en ' + plural(dias, 'día');
}


const cuandoTxt = (f) => { const t = fdateS(f); return t === 'Hoy' || t === 'Ayer' ? t.toLowerCase() : 'el ' + t; };


const SOL_E = { Solicitada: ['Por autorizar', 'warn'], Autorizada: ['Por pagar', 'accent'], Pagada: ['Pagada', 'ok'], Rechazada: ['Rechazada', 'danger'], Cancelada: ['Cancelada', ''] };
function swPagos(on) {
  
  if (esSolicitante() || sinPestanaSol()) return '';
  return `<nav class="sw hide-d"><a href="#/pagos" class="${on === 'rec' ? 'on' : ''}">Pendientes</a><a href="#/solicitudes" class="${on === 'sol' ? 'on' : ''}">Solicitudes</a>${cobrarOn() && verTotales() ? `<a href="#/cobrar" class="${on === 'cob' ? 'on' : ''}">Por cobrar</a>` : ''}</nav>`;
}

async function catalogoAlDia(list) {
  const falta = list.some((x) => (x.solicitante_id && !S.M.user[x.solicitante_id]) || (x.asignado_id && !S.M.user[x.asignado_id]) || (x.proveedor_id && !S.M.prov[x.proveedor_id]) ||
    (x.cobrar_a && cobrarOn() && !S.M.deu[x.cobrar_a]));
  
  if (falta) { CM.olvidar('app.init', {}); await loadInit().catch(() => {}); }
}
function solItem(s) {
  const e = SOL_E[s.estatus] || [s.estatus, ''];
  const quien = s.estatus === 'Autorizada' && s.asignado_id ? 'Paga: ' + nomUser(s.asignado_id) : 'Pide: ' + nomUser(s.solicitante_id);
  return `<a class="gi" href="#/solicitud/${esc(s.id)}">
    <i class="dot" style="background:${esc(colArea(s.area_id))}"></i>
    <div class="gi-b"><div class="gi-l"><div class="gi-t">${esc(s.concepto)}</div><div class="gi-m">${money(s.monto, s.moneda)}</div></div>
      <div class="gi-l"><div class="gi-s">${esc([quien, nomProv(s.proveedor_id), nomArea(s.area_id)].filter(Boolean).join(' · '))}</div>
      <div class="gi-f">${s.urgente && (s.estatus === 'Solicitada' || s.estatus === 'Autorizada') ? '<span class="tag danger">Urgente</span>' : ''}<span class="tag ${e[1]}">${esc(e[0])}</span>${s.archivos ? `<span class="mini" title="Documentos">${ic('clip')}${s.archivos}</span>` : ''}</div></div></div></a>`;
}
document.addEventListener('click', (ev) => {
  const a = ev.target.closest && ev.target.closest('[data-cobro]');
  if (!a) return;
  ev.preventDefault();
  verCobro(a.dataset.cobro);
});
window.addEventListener('resize', () => { const s = $('.acc-i.on'); if (s && s._medir) s._medir(); });
const ANGOSTO = window.matchMedia('(max-width:899px)');

(ANGOSTO.addEventListener ? (f) => ANGOSTO.addEventListener('change', f) : (f) => ANGOSTO.addListener(f))(() => { if (S.cat && location.hash === '#/admin' && !$('.modal-wrap')) router(); });
const CAT_DEF = {
  areas: { tipo: 'Areas', key: 'areas', nuevo: 'Nueva área',
    fields: [{ k: 'nombre', label: 'Nombre', req: true, max: 80, may: true }, { k: 'color', label: 'Color', type: 'color', def: '#1f5546' }, { k: 'descripcion', label: 'Descripción', max: 200 }, { k: 'presupuesto', label: 'Presupuesto mensual (opcional)', im: 'decimal', ph: 'Para ver el avance en el inicio', def: '' }, { k: 'activo', label: 'Activa', type: 'check', def: true }],
    extra: (a) => (v180() ? campoLogo(a) : ''),
    leerExtra: (el) => (v180() ? { logo: $('[name=__logo]', el).value } : {}),
    enlazar: (el) => enlazarLogo(el),
    row: (a) => `${marcaArea(a, true)}<div class="li-main"><b>${esc(a.nombre)}</b><small>${esc([a.descripcion, a.presupuesto ? 'Presupuesto mensual ' + money(a.presupuesto) : ''].filter(Boolean).join(' · '))}</small></div>${a.activo ? '' : '<span class="tag">Inactiva</span>'}` },
  proveedores: { tipo: 'Proveedores', key: 'proveedores', nuevo: 'Nuevo proveedor', buscar: true,
    fields: [{ k: 'nombre', label: 'Nombre o razón social', req: true, max: 120, may: true }, { k: 'rfc', label: 'RFC', max: 13 }, { k: 'contacto', label: 'Contacto', max: 80 }, { k: 'telefono', label: 'Teléfono', type: 'tel', max: 30 }, { k: 'email', label: 'Correo', type: 'email', max: 120 }, { k: 'notas', label: 'Notas', type: 'textarea' }, { k: 'activo', label: 'Activo', type: 'check', def: true }],
    extra: (p) => (bancaOn() ? `<div class="sep-t">${v160() ? 'Datos para pagarle (transferencia o depósito)' : 'Datos para pagarle por transferencia'}</div>${camposBanco(p)}
      <p class="hint">${p && p.datos_act ? `Registrados el ${esc(fdate(p.datos_act))}${nomUser(p.datos_por) ? ' por ' + esc(nomUser(p.datos_por)) : ''}. ` : ''}Quien tenga encargado un pago a este proveedor los podrá copiar y pegar. ${NOTA_TARJETA()}</p>` : ''),
    leerExtra: (el) => (bancaOn() ? leerBanco(el) : {}),
    row: (p) => `<div class="li-main"><b>${esc(p.nombre)}</b><small>${esc([p.rfc, p.contacto, p.telefono, tieneBanco(p) ? resumenBanco(p) : ''].filter(Boolean).join(' · '))}</small></div>${p.activo === false ? '<span class="tag">Inactivo</span>' : ''}` },
  cuentas: { tipo: 'Cuentas', key: 'cuentas', nuevo: 'Nueva cuenta',
    fields: () => [{ k: 'alias', label: 'Alias', req: true, max: 60, ph: 'BBVA Jardeco, Amex personal…', may: true }, { k: 'banco', label: 'Banco', max: 60 },
      { k: 'terminacion', label: 'Últimos 4 dígitos', max: 4, im: 'numeric', hint: 'Solo los últimos 4. La app no acepta números completos.' },
      { k: 'tipo', label: 'Tipo', type: 'select', options: ['', 'Débito', 'Crédito', 'Cheques', 'Efectivo / caja chica', 'Inversión', 'Otra'].map((x) => ({ value: x, label: x || '—' })) },
      { k: 'area_id', label: 'Áreas donde se usa', type: 'areas' },
      { k: 'activo', label: 'Activa', type: 'check', def: true }],
    row: (c) => `<div class="li-main"><b>${esc(c.alias)}</b><small>${esc([c.banco, c.tipo, c.terminacion ? '·· ' + c.terminacion : '', nomAreas(c.area_id)].filter(Boolean).join(' · '))}</small></div>${c.activo ? '' : '<span class="tag">Inactiva</span>'}` },
  categorias: { tipo: 'Categorias', key: 'categorias', nuevo: 'Nuevo tipo de pago',
    fields: () => [{ k: 'nombre', label: 'Nombre', req: true, max: 80 }, { k: 'area_id', label: 'Áreas donde se usa', type: 'areas' }, { k: 'activo', label: 'Activa', type: 'check', def: true }],
    row: (c) => `<div class="li-main"><b>${esc(c.nombre)}</b><small>${esc(nomAreas(c.area_id))}</small></div>${c.activo ? '' : '<span class="tag">Inactiva</span>'}` },
  personas: { tipo: 'Contactos', key: 'contactos', nuevo: 'Nueva persona',
    fields: () => [{ k: 'nombre', label: 'Nombre', req: true, max: 120, ph: 'Como la identificas: tía Lupe, Lic. Ramírez…', may: true }, { k: 'telefono', label: 'WhatsApp', type: 'tel', max: 30, hint: 'Para avisarle de un pago o recordarle lo que te debe.' },
      { k: 'mensaje', label: 'Mensaje al avisarle de un pago', type: 'textarea', rows: 3, hint: 'Opcional. Donde escribas {saludo} se pone solo Buen día, Buenas tardes o Buenas noches. Ejemplo: {saludo} tía, le mando para usted y mi abuela, ¡un abrazo!' },
      { k: 'email', label: 'Correo', type: 'email', max: 120 }, { k: 'notas', label: 'Notas', type: 'textarea' }, { k: 'activo', label: 'Activa (aparece en las listas)', type: 'check', def: true }].filter((f) => v15() || f.k !== 'mensaje'),
    row: (x) => `<div class="li-main"><b>${esc(x.nombre)}</b><small>${esc([x.telefono, x.mensaje ? 'con mensaje propio' : ''].filter(Boolean).join(' · ') || 'Sin WhatsApp registrado')}</small></div>${x.activo ? '' : '<span class="tag">Inactiva</span>'}` }
};


const SONIDOS = { pago: 'data:audio/mpeg;base64,\u002F/NYwAAAAAAAAAAAAEluZm8AAAAPAAAAEgAADVwAGhoaGhooKCgoKCg1NTU1NUNDQ0NDQ1BQUFBQXl5eXl5ea2tra2t5eXl5eXmGhoaGhpSUlJSUlKGhoaGhoa+vr6+vvLy8vLy8ysrKysrX19fX19fl5eXl5fLy8vLy8v\u002F\u002F\u002F\u002F\u002F/AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQDQAAAAAAAAA1clCrzdwAAAAAAAAAAAAAA\u002F/NYxAAhES5QC1l4ABQf923LcuH5pSgCCGQMa7Jx1nfidb40uYjh3bHtYbQi7liMMS8LYFmC4imkgPwWwI4DkEMMiKxx4b9/HbDkJwdEE0DQUDJT/0fv74pSlPT33ATiGOCnIIXBQAM+CA/l3+s\u002F\u002F/9Z8v4Pn8uf1A+f/uicPlwfP4Pg+D58uH/4kBA5nPid5RVSIEARiJJgB2WyRttVX2utj+QQVGptGV7V4GMfEy00Jsoe\u002F/NYxCIte3KqP5qIAYM9iQcPsNIgItxXGWG6XwuFDnl1CArR7SWDZp3WOgnS+mozEPKCUboWYJUznGzAgY/GaJwjx6KBJ1MA4DIN7iaNnMU02NzQzQp0VWVWmZIsdUgtzrGh8zPorQdNOm66C1Vumk7s5i609SlGGimy6kG1U7roIXTprSey1u2t1+y6nv291dl562tzee7Nz+KO26ywtzKACAEG19iNyufiFO70CR0xJNMV\u002F/NYxBMowcKZk9rAAEpM0xEHwBOmthxc5RIu6gosSPVIAhuGn3AA4TEcn0pZ5gD9QJD9SQZu8ul3fn9xOmdSnptU9M3dCVJqP88t/XjepQ/zWgpYvxNdmJyV63T3rfOY0m6fV+pn3HutXqnb355bzt/jnfYow0xNNaiKAMOEi5d6i6agGoVUlTw/dznqcloICc0tEotWa9Isqa1dC9clLqRORQVOvg7BhwBJXq3hYKGhiGPA\u002F/NYxBcpU2KQAOZGvUJAwYV4R0ku5SS6bwnIGqQ87WduZjPKd9Ga0k9jTXYzAudbVq3Ypc/+VamX9qd5lhzK1SymYrx4CrA627bqcr2dc1TYQqgNUYzY7VaV094ylViS51AsgL7tDtlIlacJTczN1L8zLL2DpoaXI5S3ckkbLXelRzK1QT/IUHdPxGFZ1Hh3q/9GOEvXFov3XsTqgYDVNqeznpRBlLDphMMK9jojEBpMCkQb\u002F/NYxBgmI7aMsOLG2SzhjG/GxwW6r2RonFR48S6LdlG2alBak5Vussx21bcutbeNlm5ubTopG6yJ0+BMTqXfXVMfAMv47Rq8175NOxmzXO8RvyjAtX85m6cpxYpEnlpG5PITDyfU40qnqymZ2Cp1ViqkzEpg7GZ6TPYzIFT1RylM7KfB3WEaDj1WC+wWakAGF+rspf1to3DbWGAggms9a0FxqZfICQ5ZAx+8AOolLH/aTWj9\u002F/NYxCYm5A6E6OGG9SvJXCjiiWBkcZSyR2QgXUkU22Kr0kzY3l68ltjVoS9V5Kqn+0a1PDH+QdQI3PyM/MHmNDO+vUlyl2N2pEkdgtdhbopbPE76Z6kcd480Ogjd0HaVGIHGYM+kdtdyscjpkUZiM1ucdQczbTYEDEnvNenDbPFYvnogACcfrvYPi8JhmBnGMKKmDugICE4wIWBlBm5uGlZAarqJAR5gkYmBmu+cYFXhuTZ+\u002F/NYxDEhoUKFiN8MoWshWbXxJsXTyvXdDs5jRDve9y5ycN/y3XUgsigQsi5aZyHcLPaHeLFUzdfOW9LB6wFT45vwVk7iGfuqSL+GzdZlqiOiYzUuULldLEbLup990CnNFDcqQE0n9mGGS9p0BPBG5EUQlmToUSHcXs1YmBYqcbDiEl/muz8Ij13FyZmFBnOk8yKIJQoGU2OucKAaOqAplGMLnqgtclBkcMzRN7Tdb+qFSpNf\u002F/NYxFEkBAJ80NcGiS1Y862fLrS1NSTL7FKEqxbkdI+73kzLJkIEe55PHJEIjzXl/ItrQUpV1NLkRu5EiHFJz/9ZMmdSJZQSaDEnDgW58rp1d2WSU8Nu6vcwsL1vtVEYoM9hFSRcELVs16BGoQNDoNOo3ptJuLoYZ2UEDRwqFg8iPGkdV9SilKZlFMnTKfSW2k0buvDkPSHmWx78Scppf8usfQs/9bT/lh+V4czrTO5R+lkR\u002F/NYxGgibAZ4SOJGxeWWFKxr86ZnPJ2uXua8aOQYoSrnnpLOlcz8uftbDpgmpj0BubkvVItgZG01yYeR6KpIY89hgEJmcREls7Jg6smgwM9sAT53HmQgIqWIw+wdOdilQaTub8YTvbdGZTci8MwUtDMNGihUkq7JwvXver/FpkQPW8Y6f5y3z5V+d6bdPpwul68zVP68P8wxIR6czKQ3NTY5/xSxy6n9Q8/W/UhSpZTihZY2\u002F/NYxIUie850SOGGzSrLnR/2An3y1+EhqVuD6O4z1s5hUKqEOEBBeZsBCViC5hyziTGT/zpzQgw1hpWnyAtikdQMNlODm7G+YKRnOioZqUnnTIzhxpxBMOnn0oCLGJfuUMiUjpFx+Nl72GV77Pbs5G8FZMOetIci2lTuOJe03f+qRAv4rCJp2KSYWS2jcaVzBIXErcri8sv1u/DGagJRuYaimTFZXSNbdaXgoWvfAgECRm4P\u002F/NYxKIiomZsSOGGyYAACRZgShhAybjFGuFF1msxrKwde0RsnTJPRIDUHDUoe5kR5k46FTMxyX6wabH94+v52E328vfLiiaWdpmevLmr70ipmiHc8tyP26WRnUPnCk0ufG08lPzkRyeqZy/X75F6lfM/P+n2RhKH4AUxJlbtg6oD+1uySiY1apoKaVI2zmLIN+/Y6iOqZcaNmCI+VgZYNBPE3TiWOGDn5bJ82TBcezkrQOKZ\u002F/NYxL4iU6poSOJGytEqHQjZeYacuL2vJUk8ctA5sLAinzB/k+hFrk+wApGC/uZLbsV3XVuGk+of5+tpv4ZuhN8b1qufBh9/7R1tXQ1wbuOpldMNoWdy5OFmN39/deJVjs096O8Ot1Ya/EsY+YgCDJTAABMKg02aSjDoSFhMYm7IlbVhXFWMmFa3bzlz9ZXa8SpZTjljrlGFCRRBylRiBDEYWG7vgsQrxouFrYV6eRM1fNg2\u002F/NYxNshiUZkUNcMiarKQsix2JSaNkCXTjDu4fc1QGeRN8uyp3XpsnlTYpAkKiiV4lCE5rLLY1o4ftrGJy9Tjvu4R2nPJLPVitbm00E3p0LL+l4lBL5dlWnRffDNfKqWbbbMPpUfINkS34czYCyhmAjASgpi8CDwVCoEAhFNDBoDAwFAswRURr2pbJDOVO95Rxu1Xy3uHTHkGOTWQLe+xqOqALFkMKnEDr8SfNl0XIhOqQc1\u002F/NYxPsq1BZMAODNPBxMw94fjg6SiSq1xqjULihtiMqtV4hkq1Xgoho5D0sFSYzBlYxo0cUfbFxVaptikVYVzQy1MGkPR0McmCR0qGos+wRYwkKiHiEAVaFBI/YywqA9hTGMdBHK5l7C1SNhbVDZDZmyRMmaK1gRAzlbxJiouABk4xtKCgvObdHnQKquluq+kLjUtiZSYKolXkF2pI8lQ562rgnj9GCWtbqpj5ztLEiXlTbQ\u002F/NYxPYq1BJIKOGHEFWmRx88yz98mZfPTz+6v2S3NyZqnba8oeqqmfHtrnC0a18O2K6XeEtKs2Z3ubOe8/dHJfDnRd0ZQSacf+u1V8/cjgLeZrS3NSZcm4dTZvau+cr9HJBRt2ZtbnryjOVWmoI6mFZiBAEt6y2WJzNTcgDAQNHjMywIJkJogCDN0YiVgoZHFxwiWgNZBBSXqYLI3VnpazSU6HSp0jBZ6KOskcLKIQfcgpHi\u002F/NYxPEqrBY4CNbMbKMO2JNja2uLJNJN4FmbXa4sk1mWpXWVKVUOmvyhaaZijp+wUAhJoKj88lEiSRdzJEpeVOsS7VWkdzSMEjSM0SJEkvppHf63vJF4sjPOJV+/rW2XKsjhxJKv+ajT/u2sSrtTb+1byWVRLZk0A3nlHNw7Hip7kcpMQU1FMy4xMDAQ1CulQaZ4HkhKeRKSRS5bmFDi+kiF1E6EiF3JwcaoZ2xfXl5jeR5o\u002F/NYxO0u5BYMLNoM/NW2c63n7rCgy4uB5HI+5Ef/8jIj+ZEaaZkZ\u002F\u002F\u002F\u002F\u002F\u002F\u002F/5kZkaaEZEfssBVD\u002F\u002F\u002F/7YZGrBQQIOhl/JfI1a1DL+WykZMslL9lkqGTK1sP9WB1MQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV\u002F/NYxM8drBWMDHhHWFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV', listo: 'data:audio/mpeg;base64,\u002F/NYwAAAAAAAAAAAAEluZm8AAAAPAAAABgAABOwASUlJSUlJSUlJSUlJSUlJSW1tbW1tbW1tbW1tbW1tbW1tkpKSkpKSkpKSkpKSkpKSkra2tra2tra2tra2tra2tra229vb29vb29vb29vb29vb29v\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F/AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQDpQAAAAAAAATsd/Kx9QAAAAAAAAAAAAAA\u002F/NYxAAfE7JpQUFAAQDcYxjHIY5AmyG4FGO7+iImm7wKA0DyhRCxcXeEr\u002F/lxQUFBQUSXdERKl3v+EQxJIFERESv\u002F\u002F/0FA4BoHg4sBQFgeGIKChkigoZX/6IKJX/8IKCiSKCgoKIn\u002F/olaVLvf07u/xX\u002F/+\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F/pXu72gufgAOiGZj8A8PVh7VYY3iVfStmZjeQSMRl23XkEVIi/U+VWexixS025an3NkbxFINNoFC2\u002F/NYxCovm1rq/5h4ATZ045akTkHyop5pDFZEbztTbCrXbiXk7n16RIyscFYhXajLcZneYxdY+b9jZ4/lhRvI+xB3jWcYp4lNbxo05XUHUOFGYjdkWZsUlzs3XOm/4mb/+6Ov/Xattu17O3v9cPrf49/e+833T/WNP7bta0vxmuM43asDEX51\u002F/8bk3959KelKR7v92Uj/BrcKgv5nVcoc79qBapJ6KJdvdMsOucvXG8O1rYf\u002F/NYxBIli/ad6c9YAXg1F1BOoSyuc6W7YSrk1a2HOUAdAnEoBsY6R5tcXDnbWtiAJicXfonc1a74dc1udNbWw5I9UO5a1rb2/tqTyh4ei5E1q4dfLWuUHavI+kky4dPLfclbuPdFtjiai/5a1tf/zFxtdxDnOdf8Xy3vh1x7v+P3NNW1uhI9Xt\u002F\u002F\u002F/OFJ5NzSlUGcNCWyFS4nihduM8lO6W/5WBha1TmiufTn6lf8RoEtoXx\u002F/NYxCIoFA5piMPQfWtnD6/+fBrAYwJ0Wlij1xb3qOfjKPBaKrkrFiqXKtc1r891DKq/F/61rV+srNEiLw38SsxE2AseIojAIhCSKklX3dDTeUmf4aL1r\u002F/4a6m2zkOZVKOa9VqSmtxXRrlaZiha6FY2iWoa23/qUc1kmObzUrQ0wBIAMOOkYIZo6dUGHGDHMznw0zFgtLSvtFqtK7MCw1f5+OvquzFa1/SJQUbL+d/pyMOC\u002F/NYxCgspBYoAMGS/KyKJyZGnytcFCSgEkRNCUZNhIsiSsjFUS2d/nCS5nmo85c83TkmOpqJScl\u002F/svn/8tiqzKVksFxSMmBVNDl4tTUtZ8akqoKn+W9Fnj/GtvYw2kSuWrBpVJ6GBFFV0rypTWJpoeq5Fd545W0iWRbEs8UpNfqwlW9FDalHPSKKz0OKwFU9qQWIwAoGtUZMAFwUESQf5iH2jVEwqrFTi6RUaD4fKF1JrFR\u002F/NYxBwgG42ADHpGXaD4yUXhNJUsdKlF4TpNJM6pNLLAYOOX\u002F\u002F/9k/6ygpZZQwUECBo8sBggQNHlgMECBo/ZZL\u002F\u002F\u002F/8tl/oYGDlnFDAwcs4oYGDBOXLLZf7LZ\u002F/3\u002F\u002F\u002F/2sln1goIFZeyggVM7TRf+VUqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq', firma: 'data:audio/mpeg;base64,\u002F/NYwAAAAAAAAAAAAEluZm8AAAAPAAAADQAACdgAJCQkJCQkJDY2NjY2NjY2SUlJSUlJSUlbW1tbW1tbbW1tbW1tbW2AgICAgICAgJKSkpKSkpKkpKSkpKSkpLa2tra2tra2ycnJycnJydvb29vb29vb7e3t7e3t7e3\u002F\u002F\u002F\u002F\u002F\u002F\u002F\u002F/AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQDKwAAAAAAAAnYLqEQPwAAAAAAAAAAAAAA\u002F/NYxAAjk/5IAUJYAAAk4GBgYG5zvoT/qBjsNJJZPPwaGg7zeCQHgPA6DoIYAABA+JjeOsn2aDvJ5+GV7Dc/cIGhxn/sYynmhoxn/8MZy98G5+9n/TK9773v/e98Pff\u002F/sZ738v9iBpSY7B2HJebvthubv\u002F\u002F\u002F\u002F/5e9\u002F\u002F\u002F/72Vy/9j7YgcZvv\u002F\u002F/e99wxjL+GV7HvvYxjJNDlCeQVhhmClxyATBNHlqtQp/4XwG9gVhoNYYJ4\u002F/NYxBgrS1q29Y9IATW2qO5zKRqbwoKQNnGSpEHwoRliRIbIVmxKPIiyEnKm4SQtTZSTWVm1DqIMigRTkiYg4M7bHmoSZOSN7ZS1FVG1kZJk/C/OmJqQrZpq9d7KsZfyS/3/fBTEbo+dZf8ktgy1J+Z6rcZ2D4fz31ntu/v/27j419jbump7v7vqafys\u002F/8OxmDka/cL9olGWXJY6ScbBmfjKtRo9VYMSQWg0omyBC2m5UHs\u002F/NYxBEpk8reX49YAQwICFRNDwJWhSlfWPN4oWXOHAJB0GKhmfVLbXATLh0EMN5lCPEMyQdMgSx/a02JVzDmIMKx3j+QY63QqO2Gtfzbbs32bDQvbLGtVd3P/5uuf3ve9G/2N5/tlf/474N0Cwn3sq45ltf/Mf\u002F\u002F\u002F/sYP7Ob6e5dY3K75r/9vLZ\u002F\u002F/iv\u002F/3S2Kq6PoHKfChw0SOn66x/0QjsqgaMjMIvxBhMlEsqOz62YkZ6\u002F/NYxBEfElaYF89YANyufKKMfyiUV60UqwThtARJumcupa1QlGzjYdxqSQQR0jtNTU7HtnmHXNJGxs51/t9rW/uSJR5drX8zO1sun/hzvd7vmP4c7bHKJ1rfdf9cW6HJWCsrOnmOWd/lQC5Snwl9zawCCsNbwaPEqlMWTxYo1BxJeENCSjXdXfxYWMKxO/8da7FpYy97HrRduKLmSwtRCcZpiGa4HWaaiqrC/LkyZkJ4kK8B\u002F/NYxDswTBZQAMsNKDRxEW7hkCLMjwWB6NmSIsA8vKpwfqTE54stRiaWEZRJUx4kQRHaiAwGkNsCRE9UlVmmdzKx6dHG7NRvqLbJkvJ2dfNZtZT4257pvn8Xze3uN1AnSCB9KTqF7UbbFu0xbS073wtPmkkBejyBpJA/4917rvZmZZUnO8Ug9K/l3dGf3Zpf/tiOVXOWesQFzMeh0O0WWCwPKIHnXKllmBYbgaSXYe3Rvq5L\u002F/NYxCAp225IAVhYAZIYklUPoIpUVND8WniUZprpqQUGh42cVSWw1LRNj2u8+xplOcNWHGomrk2uiHS26OFxSvNScXurO2xzEYr0rVqZl+ym3XfShcky5d6jprmt0U3iTinNr7mVETT91y5iirncu2xxxMOiG9NmnQ58Z2LbK2iy/3ouW3zgekh16qmFKJukigysC6pKeqr/pxyKRuRtJE4RttitBtkETMFssZLen+2vWrS1\u002F/NYxB8s7AJtn49IAbaSUqD2aR8kLWMOxMYABqzKqC5RuYGAwEgw6ri0deTmJF9WYC5OeKLki0E7lG0EpRKwTXgSMcTpyQlNTr/WMk7+bJRB13HyBmexhCE6nf+XCK23bCiGTaq0kkEmTLySIrjL3nyv3SzKjKvueVbcftvfuy891fa8Mq7v+vX/rwyv726uO/b9+oeq++c/Dzf6j2124h2Fr7845EkdtYYUYWCcWykK6HhD\u002F/NYxBIp27allYxYADA3c65go1DmDgewH5jaI22aUOwjgTkssG4EZrWHB3m7y4nweJbTVqpqPhIOH4YSB3j+0vXSuEVnH0z5MJhw3aS7QQ2w5LuM3ec7ZVZMOH1zZqsxUw6Yd8vOMo3e9nwz3wfevTjz/5n2uuYYy5s57/ZXoqs2vfzVLn1zl\u002F/t/mv+X3Xx73vZ1f024l7qe/SZaK7yS8FdarZddJlYmyGECUprOqPYAgr8\u002F/NYxBEpw66uXYxYAOTs3JRXD45YLjvk1W+sboLyNx0dI2k8d5eO8nA4H5IjE8jpRjsNF3pl47Sw+Sz5x0lBYcTegbJvOuNjS2rs/e/e9rqNjblWbO1T5YyufdxJ2WOpGmpqPl8dnGv/38GstWd2xtXfd7Hw/vOV17\u002F/v6pZsX/w51tphpG/99ws26/+X+ytlP/9vExNRFnUj0iIQlofwgCd6LPpoQBVtzJWBYkkhQ1GKyaK\u002F/NYxBEgahaqQclgALEljcYIhURphGHkGONGSqp0feyTYmjK/ssCEP4NVLS6i7XWlzLtuy2raPfX5rk163zmW1b35WZ2ZmdmtZnLTX69b9632/VuPTuV61v1aAgVBIChLHhICgyEgqdyRHU91T+Cuss+Ik+JazvCUREpIl99ChFKE8WYVpoBk+bdOaJYrdj548bLyKP9AiKoJcsJ2EiKdunZENcVavJ46mKHViTaVZjtQllQ\u002F/NYxDYgeYpdQmPG0NpS1aoGDChwpDQew4RNyqUUE1cZjaCofROSEss9S0qWdOhNsctyCzzoamQaiF15IOyPYkcCTVE5FUYGRZZU8Hmsa+vvDVoqkORdw1SlWbQoTgAj5UzHFSFlMEV1DQCpo0l9oT0A6kylRXhjXonmWudWgyTvboa8BcIINSAbO0qgs4qU7ZQszSvtJow6TaWmZUDoPrtabWmbWv/Yk0bl/zDf/4sIa5g4\u002F/NYxFshkbowAEvQzSjoqorGDKK/LxX/Bd\u002F/li7Hg0UNFcOhHGgv/i/Ib9huUxzf/kcdCORCr9yqQgIhKNtQBBOIMrLYZf+ZGTKGCggQdHSyyWZGstn/ZbL8VgYOOhkZf/q1kdDJllsv/3n7KGBg5ZZy2fy/+0IMtRyNWslRyMvs\u002F\u002F\u002F\u002F/kuZHZbDJlaghUV+sVFiRoGRQSGgKFRYSP9QtUxBTUUzLjEwMFVVVVVVVVVVVVVV\u002F/NYxHsZqxmk/hhH4FVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV' };
const VOLUMEN = { pago: 0.5, listo: 0.35, firma: 0.55 };
const sonidosOn = () => LS.get('cg_sonidos') !== 'no';
const AUDIOS = {};
function sonar(k) {
  if (!sonidosOn() || !SONIDOS[k]) return;
  try {
    const a = AUDIOS[k] || (AUDIOS[k] = new Audio(SONIDOS[k]));
    a.volume = VOLUMEN[k] || 0.4;
    a.currentTime = 0;
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
    if (k === 'pago' && navigator.vibrate) navigator.vibrate(12);
  } catch (e) {  }
}

function toastS(k, msg, type) { if (type !== 'err') sonar(k); toast(msg, type); }


const logoArea = (id) => (S.M.area && S.M.area[id] && S.M.area[id].logo) || '';

function marcaArea(a, grande) {
  const x = typeof a === 'string' ? S.M.area[a] : a;
  if (x && x.logo) return `<img class="alogo${grande ? ' lg' : ''}" src="${esc(x.logo)}" alt="">`;
  return `<i class="dot" style="background:${esc(x ? x.color : '#999')}${grande ? ';width:14px;height:14px' : ''}"></i>`;
}

async function reducirLogo(file) {
  if (!/^image\x2F(png|jpeg|webp|svg\+xml|gif)$/.test(file.type || '')) throw new Error('Usa una imagen PNG, JPG, WebP o SVG.');
  if (file.size > 8 * 1024 * 1024) throw new Error('La imagen pesa más de 8 MB. Usa una más ligera.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No se pudo abrir la imagen. Prueba con un PNG o JPG.')); i.src = url; });
    const w0 = img.naturalWidth || 192, h0 = img.naturalHeight || 192;
    for (const lado of [192, 160, 128, 96]) {
      const k = Math.min(1, lado / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(img, 0, 0, w, h);
      let d = c.toDataURL('image/webp', 0.9);
      if (!/^data:image\x2Fwebp/.test(d)) d = c.toDataURL('image/png');
      if (d.length <= 38000) return d;
    }
    throw new Error('La imagen tiene demasiado detalle. Prueba con una versión más simple del imagotipo.');
  } finally { URL.revokeObjectURL(url); }
}
function campoLogo(a) {
  const l = a && a.logo ? a.logo : '';
  return `<div class="fld"><span>Imagotipo (opcional)</span>
    <div class="logo-ed"><div class="logo-prev" data-logo-prev>${l ? `<img src="${esc(l)}" alt="Imagotipo de ${esc(a.nombre || 'el área')}">` : ic('image')}</div>
      <div class="logo-btns"><button type="button" class="btn sm" data-logo-subir>${ic('upload')}<span>${l ? 'Cambiar imagen' : 'Subir imagen'}</span></button>
      <button type="button" class="btn sm ghost danger" data-logo-quitar${l ? '' : ' hidden'}>Quitar</button></div></div>
    <p class="hint">PNG, JPG, WebP o SVG. Se ve mejor cuadrado y con fondo transparente; la app lo reduce sola.</p><p class="ferr" data-logo-err role="alert"></p>
    <input type="hidden" name="__logo" value="${esc(l)}"></div>`;
}
function enlazarLogo(el) {
  const sub = $('[data-logo-subir]', el), qui = $('[data-logo-quitar]', el), prev = $('[data-logo-prev]', el), inp = $('[name=__logo]', el), er = $('[data-logo-err]', el);
  if (!sub) return;
  const pintar = () => {
    prev.innerHTML = inp.value ? `<img src="${esc(inp.value)}" alt="Imagotipo">` : ic('image');
    qui.hidden = !inp.value;
    $('span', sub).textContent = inp.value ? 'Cambiar imagen' : 'Subir imagen';
  };
  sub.addEventListener('click', () => {
    const f = document.createElement('input');
    f.type = 'file'; f.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
    f.addEventListener('change', async () => {
      const file = f.files && f.files[0];
      if (!file) return;
      er.textContent = '';
      try { inp.value = await reducirLogo(file); pintar(); }
      catch (e) { er.textContent = e.message; }
    });
    f.click();
  });
  qui.addEventListener('click', () => { inp.value = ''; er.textContent = ''; pintar(); });
}


const TEL_ERR = 'Escribe los 10 dígitos del celular (ej. 998 123 4567) o el número con lada de país.';
function telWa(v) {
  const t = String(v || '').trim();
  let d = t.replace(/\D/g, '');
  if (!t) return { ok: true, num: '' };
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 10) d = '52' + d;
  else if (d.length === 13 && d.startsWith('521')) d = '52' + d.slice(3);
  const ok = /^\d{11,15}$/.test(d) && !(d.startsWith('52') && d.length !== 12);
  return ok ? { ok: true, num: d } : { ok: false, num: '', err: TEL_ERR };
}
const telBonito = (d) => { d = String(d || ''); return /^52\d{10}$/.test(d) ? `+52 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}` : d ? '+' + d : ''; };

function revisarCel(inp, er) {
  const r = telWa(inp.value);
  er.textContent = r.ok ? '' : r.err;
  inp.setAttribute('aria-invalid', r.ok ? 'false' : 'true');
  return r.ok ? r.num : null;
}


const esEfectivo = (t) => /efectivo/i.test(String(t || ''));
const avisosOn = () => can('admin') && v180() && !S.vista;
const primerNom = (n) => { const w = String(n || '').trim().split(/\s+/)[0] || ''; return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''; };
function atajoAvisos() {
  if (!avisosOn()) return '';
  return `<a class="atajo" href="#/avisos" id="aAvisosWa"><span class="k-ic">${ic('chat')}</span><span class="t2"><b>Avisos</b><small>Mensajes rápidos por WhatsApp</small></span>${ic('chevR', 'muted')}</a>`;
}


const v190 = () => !!S.cat && verCmp(S.cat.version || '0', '1.9.0') >= 0;


const TIEMPOS = { api: [], pantallas: [], apertura: null, t0: performance.now() };
function anotarTiempo(a, ms, srv, cache) {
  TIEMPOS.api.push({ a, ms: Math.round(ms), srv: typeof srv === 'number' ? Math.round(srv) : null, cache: !!cache });
  if (TIEMPOS.api.length > 80) TIEMPOS.api.shift();
}
function anotarPantalla(ruta, ms, cache) {
  TIEMPOS.pantallas.push({ ruta, ms: Math.round(ms), cache: !!cache });
  if (TIEMPOS.pantallas.length > 40) TIEMPOS.pantallas.shift();
  
  if (TIEMPOS.apertura === null) TIEMPOS.apertura = { ms: Math.round(performance.now()), cache: !!cache };
}


const CM = {
  LEER: ['app.init', 'dash', 'pagos.pendientes', 'pagos.resumen', 'gastos.list', 'sol.list', 'rec.list', 'porpagar.list', 'cobrar.list'],
  
  NO_ESCRIBE: ['ping', 'lote', 'ticket.leer', 'dictado.entender', 'productos.buscar', 'productos.fotos', 'vuelo.estado', 'efectivo.mio', 'efectivo.list', 'huella.reto', 'huella.lista', 'gastos.get', 'sol.get', 'rec.get', 'cobrar.get', 'files.get', 'recados.get', 'users.list',
    'config.get', 'bitacora', 'datos.resumen', 'avisos.list', 'auth.verComo', 'envios.ver', 'push.alta', 'push.baja', 'push.probar'],
  FRESCO: 3000, VIEJO: 7 * 86400000,
  
  
  corte: (() => { try { return +(localStorage.getItem('cg_cm_corte') || 0); } catch (e) { return 0; } })(),
  vieja(e) { return Date.now() - e.t > this.FRESCO || e.t < this.corte; },
  mem: new Map(), vuelo: new Map(), n: 0, rehacer: false, db: null, llave: null, abierta: null, gen: 0, deGuardado: new WeakSet(),
  activo() { return !IS_GAS && !S.vista && !!window.indexedDB && !!(window.crypto && crypto.subtle) && window.isSecureContext && !!LS.get('cg_uid') && LS.get('cg_cache') !== 'no'; },
  clave(a, p) { return LS.get('cg_uid') + '|' + a + '|' + JSON.stringify(p || {}); },
  abrir() {
    if (this.abierta) return this.abierta;
    this.abierta = new Promise((res) => {
      let rq;
      try { rq = indexedDB.open('arcapay', 1); } catch (e) { return res(null); }
      rq.onupgradeneeded = () => { const d = rq.result; if (!d.objectStoreNames.contains('k')) d.createObjectStore('k'); if (!d.objectStoreNames.contains('c')) d.createObjectStore('c'); };
      rq.onsuccess = async () => {
        this.db = rq.result;
        try {
          this.llave = await this.op('k', 'readonly', (s) => s.get('aes'));
          if (!this.llave) {
            this.llave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
            await this.op('k', 'readwrite', (s) => s.put(this.llave, 'aes'));
          }
          res(this.db);
        } catch (e) { this.db = null; res(null); }
      };
      rq.onerror = () => res(null);
      rq.onblocked = () => res(null);
    });
    return this.abierta;
  },
  op(store, modo, fn) {
    return new Promise((res, rej) => {
      try {
        const tx = this.db.transaction(store, modo), r = fn(tx.objectStore(store));
        tx.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
        tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
      } catch (e) { rej(e); }
    });
  },
  async leer(a, p) {
    if (!this.activo()) return null;
    const k = this.clave(a, p);
    if (this.mem.has(k)) return this.mem.get(k);
    try {
      if (!(await this.abrir()) || !this.llave) return null;
      const e = await this.op('c', 'readonly', (s) => s.get(k));
      if (!e || Date.now() - e.t > this.VIEJO) return null;
      const txt = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: e.iv }, this.llave, e.ct));
      const ent = { data: JSON.parse(txt), t: e.t };
      if (!this.mem.has(k)) this.mem.set(k, ent);
      return this.mem.get(k);
    } catch (e) { return null; }
  },
  guardar(a, p, data) {
    if (!this.activo()) return;
    const k = this.clave(a, p), t = Date.now(), gen = this.gen;
    this.mem.set(k, { data, t, u: t });
    (async () => {
      try {
        if (!(await this.abrir()) || !this.llave) return;
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.llave, new TextEncoder().encode(JSON.stringify(data)));
        if (gen === this.gen) await this.op('c', 'readwrite', (s) => s.put({ iv, ct, t }, k));
      } catch (e) {  }
    })();
  },
  olvidar(a, p) {
    const k = this.clave(a, p);
    this.mem.delete(k);
    if (this.db) this.op('c', 'readwrite', (s) => s.delete(k)).catch(() => {});
  },
  
  paraLeer() {
    const pre = LS.get('cg_uid') + '|', xs = [{ a: 'app.init', p: {}, o: 2, u: 0 }];
    this.mem.forEach((e, k) => {
      if (!k.startsWith(pre)) return;
      const i = k.indexOf('|', pre.length), a = k.slice(pre.length, i);
      if (a === 'app.init' || !this.LEER.includes(a)) return;
      let p; try { p = JSON.parse(k.slice(i + 1)); } catch (x) { return; }
      xs.push({ a, p, o: ['pagos.pendientes', 'dash'].includes(a) ? 1 : 0, u: e.u || e.t });
    });
    return xs.sort((x, y) => (y.o - x.o) || (y.u - x.u)).slice(0, 6).map(({ a, p }) => ({ a, p }));
  },
  
  trasEscribir(leer, leidos) {
    if (!leer || !Array.isArray(leidos) || !this.activo()) return this.invalidar(); 
    this.gen++; 
    this.corte = Date.now(); LS.set('cg_cm_corte', String(this.corte));
    leidos.forEach((x, i) => {
      const q = leer[i];
      if (!q || !x || !x.ok) return;
      this.guardar(q.a, q.p, x.data);
      if (q.a === 'app.init' && S.cat && JSON.stringify(x.data) !== JSON.stringify(S.cat)) ponerCat(x.data);
    });
  },
  marcarVieja() { this.gen++; this.corte = Date.now(); LS.set('cg_cm_corte', String(this.corte)); },
  invalidar() {
    this.gen++; this.mem.clear();
    if (this.db) this.op('c', 'readwrite', (s) => s.clear()).catch(() => {});
    else if (window.indexedDB && !IS_GAS) this.abrir().then((d) => { if (d) this.op('c', 'readwrite', (s) => s.clear()).catch(() => {}); });
  },
  forzar(a, p) { const e = this.mem.get(this.clave(a, p)); if (e) this.refrescar(a, p, e); },
  
  refrescar(a, p, viejo) {
    const k = this.clave(a, p);
    if (this.vuelo.has(k)) return;
    const nav = S.nav, token = S.token, t0 = performance.now(), gen0 = this.gen;
    this.n++; indicadorRefresco();
    const pr = apiRaw({ action: a, payload: p || {}, token }, ESPERA_CONSULTA).then((r) => {
      anotarTiempo(a, performance.now() - t0, r && r.ms);
      if (token !== S.token || gen0 !== this.gen) return; 
      if (!r || !r.ok) {
        if (r && r.code === 401) { logoutLocal(); toast(r.error || 'Tu sesión terminó. Vuelve a entrar.', 'err'); }
        return;
      }
      this.guardar(a, p, r.data);
      if (a === 'app.init') this.confirmado = true;
      if (a === 'app.init' && S.catGuardado) {
        
        S.catGuardado = false;
        if (verCmp(APP_VERSION, (r.data && r.data.version) || '0') !== 0) this.rehacer = true;
      }
      if (JSON.stringify(r.data) === JSON.stringify(viejo.data)) return;
      
      if (a === 'app.init') { ponerCat(r.data); this.rehacer = true; } else if (nav === S.nav) this.rehacer = true;
    }).catch(() => {}).finally(() => {
      this.vuelo.delete(k); this.n--; indicadorRefresco();
      if (!this.n && this.rehacer) {
        this.rehacer = false;
        if (!S.token || !S.cat || enUso() || $('.bloqueo')) return;
        const y = window.scrollY; S.recs = null;
        router().then(() => window.scrollTo(0, y));
      }
    });
    this.vuelo.set(k, pr);
  },
};
/* ---------- Guardar sin señal ----------
   La cola vive en app/envios.js. Aquí se decide cuándo usarla, cuándo mandarla y cómo se ve. */
const SALIDA = {
  items: [], marcas: [], curso: new Map(), red: Promise.resolve(), sinRed: false, mandando: false, prox: 0, fallas: 0,
  on() { return !IS_GAS && !S.vista && !!S.user && !!window.ENVIOS && ENVIOS.sirve(); },
  // Lo que ya se capturó de un pendiente y todavía no se manda (para no registrarlo dos veces).
  de(x, b) {
    if (!x || !this.on()) return null;
    return this.items.find((e) => { const p = e.rev && e.rev.pend; return p && p.tipo === x.tipo && p.id === x.id && (p.b || '') === (b || x.nominaB || ''); }) || entregaCola(x);
  },
  // Lo palomeado de una lista que todavía no se manda.
  marcasDe(id) { return this.marcas.filter((e) => e.marca.rec === id); },
  conMarcas(x, lista) {
    const m = this.on() ? this.marcasDe(x.id).filter((e) => e.estado !== 'error' && (e.marca.fecha || '') === (x.fecha || '')) : [];
    return m.length ? lista.map((i) => { const e = m.find((y) => y.payload.p === i.p); return e ? Object.assign({}, i, { estado: e.payload.estado }) : i; }) : lista;
  },
  // En «Por enviar» cada lista cuenta como una sola captura, con todo lo que se palomeó.
  listas() {
    const g = new Map();
    this.marcas.filter((e) => !this.curso.has(e.id)).forEach((e) => {
      const k = e.marca.rec, o = g.get(k) || { id: 'lista:' + k, rec: k, lista: true, resumen: e.resumen, t: e.t, estado: 'espera', error: '', archivos: [], marcas: [] };
      o.marcas.push(e); o.t = Math.min(o.t, e.t);
      if (e.estado === 'error') { o.estado = 'error'; o.error = e.error; }
      g.set(k, o);
    });
    return [...g.values()];
  },
  todo() { return this.on() ? this.items.concat(this.listas()).sort((a, b) => a.t - b.t) : []; },
  async refrescar() {
    if (!this.on()) { this.items = []; this.marcas = []; pintarSalida(); return; }
    const uid = S.user.id;
    try { const l = await ENVIOS.lista(uid); if (S.user && S.user.id === uid) { this.items = l.filter((e) => !e.marca); this.marcas = l.filter((e) => e.marca); } } catch (e) { /* sin guardado en este dispositivo */ }
    pintarSalida();
    document.dispatchEvent(new Event('salida'));
  },
  async mandar(yaMismo) {
    if (!this.on() || this.mandando || !this.todo().some((e) => !['revisar', 'error'].includes(e.estado))) return;
    if (!yaMismo && Date.now() < this.prox) return;
    this.mandando = true; pintarSalida();
    let r = 'red';
    try { r = await ENVIOS.enviar(); } catch (e) { /* se vuelve a intentar */ }
    this.mandando = false;
    if (r === 'red') { this.fallas++; this.prox = Date.now() + Math.min(600000, 20000 * Math.pow(2, Math.min(5, this.fallas))); }
    else { this.fallas = 0; this.prox = 0; }
    if (r === 'listo') this.sinRed = false;
    await this.refrescar();
    if (yaMismo && r === 'red') toast('Todavía no hay señal. Lo tuyo sigue guardado en ' + ESTE + '.', 'err');
  }
};
// La sesión se le deja a la cola (cifrada) para que sw.js pueda mandar lo pendiente con la app cerrada.
let sesionEnvios = '';
function anotarSesion() {
  if (IS_GAS || S.vista || !window.ENVIOS || !ENVIOS.sirve()) return;
  const s = S.token && S.user ? { uid: S.user.id, rol: S.user.rol, todos: verTotales(), token: S.token, url: apiUrl(), envios: !!(S.cat && S.cat.envios) } : null, j = JSON.stringify(s);
  if (j === sesionEnvios) return;
  sesionEnvios = j;
  ENVIOS.sesion(s).catch(() => { sesionEnvios = ''; });
}
/* Registra algo nuevo. Si no hay señal, o se corta antes de la respuesta, se queda en el teléfono y devuelve { local: true }.
   o: archivos (los que preparó la app), juntos (cuántos van dentro del mismo envío), resumen, rev (con qué se comprueba si ya estaba). */
async function apiGuarda(accion, payload, o) {
  const fs = (o.archivos || []).map((p) => ({ file: p.file, tipo_doc: p.tipo_doc, mime: p.mime, nombre: p.name })), n = Math.min(o.juntos || 0, fs.length);
  const listo = async () => {
    if (!o.juntos) return payload;
    const p = Object.assign({}, payload), l = [];
    for (const f of fs.slice(0, n)) l.push({ tipo_doc: f.tipo_doc, mime: f.mime, nombre: f.nombre, data: await fileB64(f.file) });
    if (p.gasto) p.gasto = Object.assign({}, p.gasto, { archivos: l }); else p.archivos = l;
    return p;
  };
  if (!SALIDA.on()) return api(accion, await listo());
  const id = ENVIOS.nuevoId(), pend = o.rev && o.rev.pend, faltan = () => (pend && pend.tipo === 'rec' ? SALIDA.marcasDe(pend.id).filter((e) => e.estado !== 'error').length : 0);
  let intentado = false;
  // Primero sale lo palomeado de esa lista: al registrar el pago la lista se cierra.
  if (navigator.onLine !== false && faltan()) { await ENVIOS.enviar().catch(() => {}); await SALIDA.refrescar(); }
  if (navigator.onLine !== false && !faltan()) {
    try { return await api(accion, await listo(), { envio: id, limite: ENVIOS.limite(fs.slice(0, n).reduce((t, f) => t + f.file.size, 0)) }); }
    catch (e) { if (!e.red) throw e; intentado = true; }
  }
  try { await ENVIOS.agregar({ id, uid: S.user.id, accion, payload, archivos: fs, juntos: n, resumen: o.resumen, rev: o.rev, intentado, numerado: !!S.cat.envios }); }
  catch (e) { throw new Error(/quota/i.test((e && e.name) || '') ? 'No hay señal y a ' + ESTE + ' no le queda espacio para guardarlo. Libera espacio o espera a tener señal; no cierres esta pantalla.' : 'No hay señal y no se pudo guardar en ' + ESTE + '. No cierres esta pantalla e inténtalo otra vez.'); }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* opcional */ }
  if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then((r) => r.sync && r.sync.register('arcapay-envios')).catch(() => {});
  SALIDA.fallas = 0; SALIDA.prox = intentado ? Date.now() + 20000 : 0;
  await SALIDA.refrescar();
  return { local: true };
}
/* Palomear una lista. Se guarda primero en el teléfono y luego se manda: si se va la señal o se cierra la app no se pierde.
   Solo cuenta lo último que se marcó de cada producto, así que mandarlo dos veces no cambia nada. */
async function marcaGuarda(x, p, estado) {
  const manda = () => api('lista.marcar', { id: x.id, p, estado }, { limite: 15000 }); // con señal floja no se espera más: se manda después
  if (!SALIDA.on()) return manda();
  const cola = SALIDA.marcasDe(x.id).some((e) => !SALIDA.curso.has(e.id) && e.estado !== 'error');
  let e;
  try { e = await ENVIOS.marcar({ uid: S.user.id, rec: x.id, fecha: x.fecha || '', p, estado, resumen: { clase: 'Lista de compras', concepto: x.concepto, area_id: x.area_id } }); }
  catch (er) { return manda(); }
  if (!sinSenal() && !cola) {
    const c = SALIDA.curso; c.set(e.id, (c.get(e.id) || 0) + 1);
    const r = SALIDA.red.then(() => { if (sinSenal()) throw Object.assign(new Error('Sin señal'), { red: true }); return manda(); });
    SALIDA.red = r.catch(() => {});
    try { const d = await r; await ENVIOS.quitarMarca(e.id, e.v); return d; }
    catch (er) { if (!er.red) { await ENVIOS.quitarMarca(e.id, e.v); throw er; } }
    finally { const n = c.get(e.id) - 1; if (n > 0) c.set(e.id, n); else c.delete(e.id); }
  }
  if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then((r) => r.sync && r.sync.register('arcapay-envios')).catch(() => {});
  await SALIDA.refrescar();
  if (navigator.onLine !== false) SALIDA.mandar();
  return { local: true };
}
// Avisos en el teléfono: se encienden solos cuando el servidor trae su clave pública.
const avisosTelOn = () => !IS_GAS && !S.vista && !!(S.cat && S.cat.push && S.cat.push.clave);
// En la laptop no se dice «teléfono».
const ESTE = matchMedia('(pointer: coarse)').matches ? 'este teléfono' : 'esta computadora';
const GUARDADO_LOCAL = 'Guardado en ' + ESTE + '. Se manda solo cuando vuelva la señal.';
const sinSenal = () => navigator.onLine === false || SALIDA.sinRed;
function pintarSalida() {
  const el = $('#salida');
  if (!el) return;
  const l = SALIDA.todo(), ver = l.filter((e) => e.estado === 'revisar' || e.estado === 'error').length, esp = l.length - ver;
  const cls = ver ? 'mal' : esp ? 'esp' : sinSenal() ? 'sin' : '';
  el.hidden = !cls;
  if (!cls) { el.innerHTML = ''; return; }
  const porEnviar = esp ? (SALIDA.mandando && !sinSenal() ? `Enviando ${plural(esp, 'captura')}…` : `${plural(esp, 'captura')} por enviar${sinSenal() ? (esp === 1 ? ' · se manda sola al volver la señal' : ' · se mandan solas al volver la señal') : ''}`) : '';
  const t = ver ? `${ver === 1 ? '1 captura necesita' : ver + ' capturas necesitan'} que la${ver === 1 ? '' : 's'} revises${porEnviar ? ' · ' + porEnviar : ''}` : porEnviar || 'Sin señal. Lo que registres se guarda en ' + ESTE + ' y se manda después.';
  const html = `${ic(ver ? 'alert' : esp ? 'send' : 'nube')}<span>${esc(t)}</span>${l.length ? ic('chevR') : ''}`;
  if (el.dataset.t === t && el.className === 'salida ' + cls) return;
  el.dataset.t = t; el.className = 'salida ' + cls; el.innerHTML = html;
  if (l.length) el.setAttribute('href', '#/porenviar'); else el.removeAttribute('href');
}
if (window.ENVIOS && ENVIOS.sirve() && !IS_GAS) {
  let juntar = null;
  ENVIOS.alCambiar((m) => {
    if (!S.user) return;
    if (m.tipo === 'enviado' && m.uid === S.user.id) {
      CM.marcarVieja(); S.recs = null;
      toastS('listo', `Se envió: ${(m.resumen && m.resumen.concepto) || 'tu captura'}`);
    }
    if (m.tipo === 'cerrada' && m.uid === S.user.id) { CM.marcarVieja(); S.recs = null; toast(`«${m.resumen.concepto || 'La lista'}» ya se había cerrado: lo que marcaste sin señal ya no hizo falta.`); }
    clearTimeout(juntar);
    juntar = setTimeout(async () => {
      const antes = SALIDA.todo().length;
      await SALIDA.refrescar();
      if (/^#\/porenviar/.test(location.hash) ? !$('.modal-wrap') : m.tipo === 'enviado' && SALIDA.todo().length < antes && enLista() && !enUso()) { const y = window.scrollY; await router(); window.scrollTo(0, y); }
    }, 250);
  });
  window.addEventListener('online', () => { SALIDA.sinRed = false; SALIDA.prox = 0; pintarSalida(); setTimeout(() => SALIDA.mandar(), 1500); });
  window.addEventListener('offline', pintarSalida);
  setInterval(() => { if (document.visibilityState === 'visible') SALIDA.mandar(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') SALIDA.refrescar().then(() => SALIDA.mandar()); });
}

function indicadorRefresco() {
  let el = $('#refresco');
  if (!el) { el = document.createElement('div'); el.id = 'refresco'; el.className = 'refresco'; el.setAttribute('role', 'status'); el.innerHTML = '<span class="spin"></span><span>Actualizando…</span>'; document.body.appendChild(el); }
  el.classList.toggle('on', CM.n > 0);
}

let despertado = 0;
function despertar() {
  if (IS_GAS || !apiUrl() || Date.now() - despertado < 60000) return;
  despertado = Date.now();
  apiRaw({ action: 'ping' }, 15000).catch(() => {});
}

async function precargar() {
  if (!CM.activo() || await CM.leer('app.init', {})) return;
  const rol = LS.get('cg_rol'), acc = [{ action: 'app.init', payload: {} }];
  if (rol === 'solicitante') acc.push({ action: 'sol.list', payload: {} });
  else if (rol) acc.push({ action: 'dash', payload: { mes: today().slice(0, 7) } });
  try {
    const t0 = performance.now(), r = await apiRaw({ action: 'lote', payload: { acciones: acc }, token: S.token }, ESPERA_CONSULTA);
    anotarTiempo('lote', performance.now() - t0, r && r.ms);
    if (!r || !r.ok || !r.data || !Array.isArray(r.data.res)) return; 
    r.data.res.forEach((x, i) => { if (x && x.ok) CM.guardar(acc[i].action, acc[i].payload, x.data); });
    if (r.data.res[0] && r.data.res[0].ok) CM.confirmado = true; 
  } catch (e) {  }
}


let colaT = null;
function colaDespues() {
  clearTimeout(colaT);
  colaT = setTimeout(() => { if (S.token) apiRaw({ action: 'cola.procesar', payload: {}, token: S.token }).catch(() => {}); }, 300);
}

function consultasPrincipales() {
  if (!S.user || !S.cat) return [];
  if (S.user.rol === 'solicitante') return [['sol.list', {}]];
  const q = [['dash', { mes: today().slice(0, 7) }]];
  if (v15()) q.push(['pagos.pendientes', { todos: !!verTotales() }]);
  if (!sinHistorial()) q.push(['gastos.list', Object.assign(filtrosApi({}), { limit: PAGE_GASTOS, offset: 0 })]);
  q.push(['sol.list', {}]);
  if (can('asistente')) q.push(['rec.list', { todos: true }]);
  if (v160() && verTotales()) q.push(['porpagar.list', {}]);
  if (cobrarOn()) q.push(['cobrar.list', {}]);
  return q;
}

let precargando = false, precargaT = null;
async function precargarTodo() {
  if (precargando || !S.token || !S.cat || S.vista || !v1190() || !CM.activo()) return;
  precargando = true;
  try {
    const acc = [];
    for (const [a, p] of consultasPrincipales()) {
      const e = await CM.leer(a, p);
      if ((!e || CM.vieja(e)) && !CM.vuelo.has(CM.clave(a, p))) acc.push({ action: a, payload: p });
    }
    if (!acc.length) return;
    const gen = CM.gen, token = S.token, t0 = performance.now();
    const r = await apiRaw({ action: 'lote', payload: { acciones: acc.slice(0, 10) }, token }, ESPERA_CONSULTA);
    anotarTiempo('lote', performance.now() - t0, r && r.ms);
    if (!r || !r.ok || !r.data || !Array.isArray(r.data.res) || gen !== CM.gen || token !== S.token) return;
    r.data.res.forEach((x, i) => { if (x && x.ok && acc[i]) CM.guardar(acc[i].action, acc[i].payload, x.data); });
  } catch (e) {  } finally { precargando = false; }
}
function precargaPronto(ms) { clearTimeout(precargaT); precargaT = setTimeout(precargarTodo, ms === undefined ? 4000 : ms); }


const b64u = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\x2F/g, '_').replace(/=+$/, ''); };
const deB64u = (s) => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
const HUELLA = {
  disp: null,
  async disponible() {
    if (this.disp !== null) return this.disp;
    let ok = false;
    try { ok = !IS_GAS && window.isSecureContext && !!window.PublicKeyCredential && typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function' && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
    catch (e) { ok = false; }
    this.disp = !!ok;
    return this.disp;
  },
  local() { try { const l = JSON.parse(LS.get('cg_huella') || 'null'); return l && l.id ? l : null; } catch (e) { return null; } },
  mia() { const l = this.local(); return !!(l && S.user && l.uid === S.user.id); },
};
const BLOQUEO_MIN = 5;
function errHuella(e) {
  if (e && (e.name === 'NotAllowedError' || e.name === 'AbortError')) return new Error('No se leyó la huella. Vuelve a intentarlo.');
  if (e && e.name === 'InvalidStateError') return new Error('Este dispositivo ya tenía la huella activada.');
  if (e && e.name === 'SecurityError') return new Error('La huella solo funciona en la app instalada.');
  return e instanceof Error ? e : new Error('No se pudo usar la huella.');
}

const RETO = {
  k: 'cg_reto',
  tomar() {
    let o = null;
    try { o = JSON.parse(LS.get(this.k) || 'null'); } catch (e) { o = null; }
    LS.del(this.k);
    return o && o.r && +o.hasta > Date.now() ? o : null;
  },
  
  devolver(o) { if (o && +o.hasta > Date.now() && !LS.get(this.k)) LS.set(this.k, JSON.stringify(o)); },
  pidiendo: false,
  async guardar() {
    if (this.pidiendo || IS_GAS || !HUELLA.local()) return;
    try { const o = JSON.parse(LS.get(this.k) || 'null'); if (o && +o.hasta - Date.now() > 30 * 60000) return; } catch (e) {  }
    this.pidiendo = true;
    try {
      const r = await api('huella.reto', { largo: true });
      
      if (r && r.reto) LS.set(this.k, JSON.stringify({ r: r.reto, hasta: Date.now() + Math.max(0, (+r.seg || 300) - 120) * 1000 }));
    } catch (e) {  } finally { this.pidiendo = false; }
  }
};
async function firmarHuella(sinReto) {
  const loc = HUELLA.local();
  if (!loc) throw new Error('Este dispositivo no tiene la huella activada.');
  const guardado = RETO.tomar();
  // Sin señal no hay reto del servidor: el teléfono igual confirma la huella y solo sirve para desbloquear (ver entrarHuella).
  const reto = guardado ? guardado.r : sinReto && navigator.onLine === false ? b64u(crypto.getRandomValues(new Uint8Array(32))) : (await api('huella.reto', undefined, { limite: 12000 })).reto;
  let a;
  try {
    a = await navigator.credentials.get({ publicKey: { challenge: deB64u(reto), rpId: location.hostname, allowCredentials: [{ type: 'public-key', id: deB64u(loc.id) }], userVerification: 'required', timeout: 60000 } });
  } catch (e) { RETO.devolver(guardado); throw errHuella(e); }
  return { id: a.id, clientData: b64u(a.response.clientDataJSON), authData: b64u(a.response.authenticatorData), firma: b64u(a.response.signature), agente: navigator.userAgent.slice(0, 100) };
}
async function entrarHuella(reemplaza) {
  const d = await firmarHuella(!!reemplaza);
  if (reemplaza) d.reemplaza = reemplaza;
  let r;
  try { r = await api('huella.entrar', d, { limite: 15000 }); }
  catch (e) {
    // Solo para desbloquear una sesión que ya estaba abierta aquí: el teléfono confirmó la huella y el servidor revisa la sesión en la siguiente consulta.
    if (!e.red || !reemplaza || S.token !== reemplaza) throw e;
    marcarActividad(); sonar('listo');
    return null;
  }
  S.token = r.token; LS.set('cg_token', r.token); LS.set('cg_user', r.user.usuario);
  if (LS.get('cg_uid') !== r.user.id) { CM.invalidar(); LS.set('cg_uid', r.user.id); }
  marcarActividad(); anotarSesion();
  sonar('listo');
  setTimeout(() => RETO.guardar(), 4000); 
  return r;
}
function marcarActividad() { LS.set('cg_act', String(Date.now())); }
const tocaBloquear = () => {
  const l = HUELLA.local(), act = +LS.get('cg_act') || 0;
  return !!(S.token && l && l.uid === LS.get('cg_uid') && !S.vista && Date.now() - act > BLOQUEO_MIN * 60000);
};
setInterval(() => { if (document.visibilityState === 'visible' && S.token && !$('.bloqueo')) marcarActividad(); }, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (S.token && !$('.bloqueo')) { marcarActividad(); RETO.guardar(); } return; }
  despertar();
  if (S.cat && tocaBloquear() && !$('.bloqueo')) HUELLA.disponible().then((ok) => { if (ok) mostrarBloqueo(); });
});

function mostrarBloqueo(alSalir) {
  if ($('.bloqueo')) return;
  const loc = HUELLA.local() || {};
  const w = document.createElement('div');
  w.className = 'bloqueo'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'blT');
  w.innerHTML = `<div class="bl-c">${LOGO.replace('class="logo"', 'class="logo" style="width:56px;height:56px"')}
    <h1 id="blT">Hola${loc.nombre ? ', ' + esc(loc.nombre) : ''}</h1><p class="muted">ARCAPAY está bloqueada.</p>
    <button type="button" class="btn primary block hb" id="bDesb">${ic('huella')}Desbloquear con huella</button>
    <p class="err" role="alert"></p>
    <button type="button" class="link bl-pw" id="bBlPw">Entrar con contraseña</button></div>`;
  document.body.appendChild(w);
  document.body.classList.add('bloqueada');
  const b = $('#bDesb', w), er = $('.err', w);
  const intentar = async () => {
    b.disabled = true; er.textContent = '';
    try {
      await entrarHuella(S.token);
      w.remove(); document.body.classList.remove('bloqueada');
      if (alSalir) await alSalir(); else alDesbloquear();
    } catch (e) { er.textContent = e.message; b.disabled = false; b.focus(); }
  };
  b.addEventListener('click', intentar);
  $('#bBlPw', w).addEventListener('click', () => { w.remove(); document.body.classList.remove('bloqueada'); logoutLocal(); });
  b.focus();
  despertar();
  intentar();
}

function algoAMedias() {
  const ff = $('#fg, #fs, #fa');
  return enUso() || !!(ff && ff.dataset.sucio === '1' && ff.dataset.guardado !== '1');
}

function alDesbloquear() {
  CM.mem.clear();
  const quieto = algoAMedias(), nav0 = S.nav;
  loadInit().then(() => {
    if (!(quieto || S.nav !== nav0 || algoAMedias())) go('#/inicio', true);
    precargaPronto(1500);
  }).catch(() => {});
}

async function invitarHuella() {
  const box = $('#invHuella');
  if (!box || !S.user || !v190() || !S.cat.huella || S.vista || HUELLA.local() || LS.get('cg_huella_no_' + S.user.id) || !(await HUELLA.disponible())) return;
  if (!box.isConnected) return;
  box.innerHTML = `<div class="banner inv-h">${ic('huella')}<span><b>Entra más rápido con tu huella</b><small>La próxima vez, sin escribir tu contraseña.</small></span>
    <button class="btn sm primary" id="bInvH">Activar</button><button class="icon-btn" id="bInvNo" aria-label="Ahora no">${ic('x')}</button></div>`;
  $('#bInvNo').addEventListener('click', () => { LS.set('cg_huella_no_' + S.user.id, '1'); box.innerHTML = ''; });
  $('#bInvH').addEventListener('click', async (ev) => {
    const b = ev.currentTarget; b.disabled = true;
    try { await activarHuella(); box.innerHTML = ''; toastS('listo', 'Listo: la próxima vez entra con tu huella'); }
    catch (e) { b.disabled = false; toast(e.message, 'err'); }
  });
}


const verTotales = () => !['registrador', 'solicitante'].includes(S.user.rol);

const sinHistorial = () => S.user.rol === 'registrador';

const sinPestanaSol = () => sinHistorial() && v15();

const balanceOn = () => cobrarOn() && verTotales() && v1210();
const nomLista = () => (balanceOn() ? 'Balance' : 'Gastos');
const listaGastos = () => (sinHistorial() ? ['#/inicio', 'Inicio'] : ['#/gastos', nomLista()]);
const esSolicitante = () => S.user.rol === 'solicitante';
function navItems() {
  if (esSolicitante()) return [['inicio', '#/inicio', 'home', 'Inicio'], ['solicitudes', '#/solicitudes', 'inbox', 'Mis solicitudes']];
  const n = [['inicio', '#/inicio', 'home', 'Inicio'], ['gastos', '#/gastos', 'list', nomLista()], ['pagos', '#/pagos', 'repeat', 'Pendientes'], ['solicitudes', '#/solicitudes', 'inbox', sinPestanaSol() ? 'Mis solicitudes' : 'Solicitudes']];
  if (sinHistorial()) n.splice(1, 1); 
  if (sinPestanaSol()) n.splice(1, 1); 
  if (cobrarOn() && verTotales()) n.push(['cobrar', '#/cobrar', 'cobrar', 'Por cobrar']);
  if (v160() && verTotales()) n.push(['porpagar', '#/porpagar', 'parcial', 'Por pagar']);
  if (v1130() && can('admin')) n.push(['efectivo', '#/efectivo', 'billete', 'Efectivo']);
  if (segurosOn()) n.push(['seguros', '#/seguros', 'shield', 'Pólizas y garantías']); 
  if (verTotales()) n.push(['reportes', '#/reportes', 'chart', 'Reportes']);
  if (avisosOn()) n.push(['avisos', '#/avisos', 'chat', 'Avisos']);
  if (can('asistente')) n.push(['admin', '#/admin', 'sliders', can('admin') ? 'Administración' : 'Proveedores']);
  return n;
}
function renderShell() {
  const items = navItems();
  document.body.classList.toggle('en-vista', !!S.vista);
  $('#app').innerHTML = `${S.vista ? `<div class="vista" id="vista" role="status">${ic('eye')}<span class="vista-t">Viendo como <b>${esc(S.vista.nombre)}</b><span class="hide-m"> · solo para mirar: aquí no se guarda nada</span></span><button type="button" class="btn" id="bSalirVista">Volver a mi usuario</button></div>` : ''}<div class="shell">
    <aside class="side"><div class="brand">${LOGO}<div><b class="wm">ARCA<span>PAY</span></b><small>${esc(S.user.nombre)}</small></div></div>
      ${can('registrador') ? `<button class="btn primary block" id="sideNew" style="margin-bottom:16px">${ic('plus')}Registrar gasto</button>` : ''}
      ${esSolicitante() ? `<a class="btn primary block" href="#/solicitud/nueva" style="margin-bottom:16px">${ic('send')}Solicitar pago</a>` : ''}
      <nav class="nav">${items.map(([k, h, i, l]) => `<a href="${h}" data-nav="${k}">${ic(i)}<span>${l}</span></a>`).join('')}</nav>
      <div class="side-foot nav">${avisosTelOn() ? `<a href="#/mas" data-nav="mas">${ic('more')}<span>Más</span></a>` : ''}<a href="#/password" data-nav="password">${ic('key')}<span>Contraseña</span></a><a href="#" data-logout>${ic('logout')}<span>Cerrar sesión</span></a></div></aside>
    <main class="main"><a class="salida" id="salida" role="status" hidden></a><div id="view"></div></main>
    <nav class="tabbar">
      <a href="#/inicio" data-nav="inicio">${ic('home')}<span>Inicio</span></a>
      ${esSolicitante() ? `<a href="#/solicitudes" data-nav="solicitudes">${ic('inbox')}<span>Solicitudes</span></a><a class="fab" href="#/solicitud/nueva" aria-label="Solicitar pago">${ic('plus')}</a>`
        : sinPestanaSol() ? `<button class="fab" id="fab" aria-label="Registrar">${ic('plus')}</button>`
        : sinHistorial() ? `<a href="#/pagos" data-nav="pagos">${ic('repeat')}<span>Pendientes</span></a>
      <button class="fab" id="fab" aria-label="Registrar">${ic('plus')}</button>
      <a href="#/solicitudes" data-nav="solicitudes">${ic('inbox')}<span>Solicitudes</span></a>`
        : `<a href="#/gastos" data-nav="gastos">${ic('list')}<span>${nomLista()}</span></a>
      ${can('registrador') ? `<button class="fab" id="fab" aria-label="Registrar">${ic('plus')}</button>` : ''}
      <a href="#/pagos" data-nav="pagos">${ic('repeat')}<span>Pendientes</span></a>`}
      <a href="#/mas" data-nav="mas">${ic('more')}<span>Más</span></a>
    </nav></div>`;
  pintarSalida();
  const fab = $('#fab'); if (fab) fab.addEventListener('click', hojaCaptura);
  const sn = $('#sideNew'); if (sn) sn.addEventListener('click', hojaCaptura);
  const sv = $('#bSalirVista'); if (sv) sv.addEventListener('click', () => salirVista());
}
async function salirVista(aviso) {
  const v = S.vista;
  if (!v) return;
  const pase = S.token;
  S.vista = null; S.token = v.token; S.user = v.user; S.pend = [];
  apiRaw({ action: 'auth.logout', payload: {}, token: pase }).catch(() => {}); 
  $$('.modal-wrap').forEach((x) => x.remove());
  try { await loadInit(); } catch (e) { return; } 
  renderShell();
  go('#/admin/usuarios');
  if (aviso) toast(aviso);
}
document.addEventListener('click', async (ev) => {
  const lo = ev.target.closest('[data-logout]');
  if (!lo) return;
  ev.preventDefault();
  if (S.vista) { salirVista(); return; }
  const n = SALIDA.todo().length;
  if (n && !(await confirmar(`Tienes ${plural(n, 'captura')} por enviar`, 'Se quedan guardadas en ' + ESTE + ' y se mandan cuando vuelvas a entrar con tu usuario.', 'Cerrar sesión'))) return;
  if (avisosTelOn() && LS.get('cg_push')) await soltarAvisosTel().catch(() => {});
  try { await api('auth.logout'); } catch (e) {}
  logoutLocal();
});


document.addEventListener('click', (ev) => {
  const a = ev.target.closest && ev.target.closest('a[data-nav]');
  if (!a || a.getAttribute('href') !== (location.hash || '#/inicio') || $('.modal-wrap')) return;
  ev.preventDefault();
  router();
});
function setNav(key) {
  
  
  const conSol = !!$('.tabbar [data-nav=solicitudes]'), enMas = ['reportes', 'admin', 'password', 'porpagar', 'avisos', 'seguros'].concat(sinPestanaSol() ? ['solicitudes'] : []);
  if (key === 'gastos' && !$('[data-nav=gastos]')) key = 'inicio'; 
  $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === key || (!!a.closest('.tabbar') && a.dataset.nav === 'mas' && enMas.includes(key)) ||
    (!!a.closest('.tabbar') && a.dataset.nav === 'pagos' && (key === 'cobrar' || (key === 'solicitudes' && !conSol && !sinPestanaSol())))));
  $$('[data-nav]').forEach((a) => { if (a.classList.contains('on')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
const ROUTES = [
  ['inicio', /^\x2Finicio$/, vInicio], ['gastos', /^\x2Fgastos$/, vGastos], ['gastos', /^\x2Fgasto\x2Fnuevo$/, vGastoForm],
  ['gastos', /^\x2Fgasto\x2F([A-Za-z0-9]+)\x2Feditar$/, vGastoForm], ['gastos', /^\x2Fgasto\x2F([A-Za-z0-9]+)$/, vGasto],
  ['solicitudes', /^\x2Fsolicitudes$/, vSols], ['solicitudes', /^\x2Fsolicitud\x2Fnueva$/, vSolForm],
  ['solicitudes', /^\x2Fsolicitud\x2F([A-Za-z0-9]+)\x2Feditar$/, vSolForm], ['solicitudes', /^\x2Fsolicitud\x2F([A-Za-z0-9]+)$/, vSol],
  ['pagos', /^\x2Fpagos$/, vPagos], ['cobrar', /^\x2Fcobrar$/, vCobrar], ['porpagar', /^\x2Fporpagar$/, vPorPagar], ['reportes', /^\x2Freportes$/, vReportes], ['admin', /^\x2Fadmin(?:\x2F([a-z]+))?$/, vAdmin],
  ['mas', /^\x2Fporenviar$/, vPorEnviar], ['mas', /^\x2Fmas$/, vMas], ['password', /^\x2Fpassword$/, vPassword], ['avisos', /^\x2Favisos$/, vAvisos], ['efectivo', /^\x2Fefectivo$/, vEfectivo],
  ['seguros', /^\x2Fseguros$/, vSeguros], ['seguros', /^\x2F(poliza|garantia)\x2F([A-Za-z0-9]+)$/, vSeguro] 
];
async function router() {
  if (!S.token || !S.cat || !$('#view')) return;
  
  
  if (S.volver) { S.volver = false; return; }
  const ff = $('#fg, #fs, #fa');
  if (ff && ff.dataset.sucio === '1' && ff.dataset.guardado !== '1' && ff.dataset.ruta !== (location.hash || '#/inicio')) {
    if (S.preguntando) return;
    S.preguntando = true;
    const salir = await confirmar('¿Salir sin guardar?', 'Se perderá lo que capturaste en este formulario.', 'Salir sin guardar', true);
    S.preguntando = false;
    if (!salir) { if (location.hash !== ff.dataset.ruta) { S.volver = true; location.hash = ff.dataset.ruta; } return; }
    ff.dataset.guardado = '1';
  }
  S.nav++;
  ultimaCarga = Date.now();
  const h = (location.hash || '#/inicio').slice(1);
  if (!/^\x2Finicio(\?|$)/.test(h)) { S.perVarios = false; S.perScroll = null; } 
  const [path, qs] = h.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  if (S.user.debe_cambiar && path !== '/password') return go('#/password', true);
  for (const [key, re, fn] of ROUTES) {
    const m = path.match(re);
    if (!m) continue;
    setNav(key);
    $$('.modal-wrap').forEach((x) => x.remove());
    window.scrollTo(0, 0);
    const t0 = performance.now(); CM.usada = false;
    try { await fn(m.slice(1), q); anotarPantalla(path, performance.now() - t0, CM.usada); }
    catch (e) {
      if (e.code === 401) return;
      view(`<section class="card">${empty(e.message || 'Ocurrió un error', 'alert')}<div style="text-align:center"><button class="btn" id="bRe">Reintentar</button></div></section>`);
      const b = $('#bRe'); if (b) b.addEventListener('click', router);
    }
    return;
  }
  go('#/inicio', true);
}
document.addEventListener('change', (ev) => {
  if (!ev.target.matches || !ev.target.matches('[data-todas]')) return;
  const lista = ev.target.closest('[data-areas]').querySelector('[data-lista]');
  lista.hidden = ev.target.checked;
});
window.addEventListener('hashchange', router);

let ultimaCarga = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !S.cat || Date.now() - ultimaCarga < 45000) return;
  if (!enLista() || enUso()) return;
  const nav0 = S.nav; 
  loadInit().catch(() => {}).then(() => { if (S.nav === nav0 && !enUso()) router(); });
});
function logoutLocal() {
  S.token = null; S.cat = null; S.user = null; LS.del('cg_token'); SALIDA.items = []; SALIDA.marcas = []; anotarSesion();
  CM.invalidar(); CM.confirmado = false; LS.del('cg_uid');
  const bl = $('.bloqueo'); if (bl) { bl.remove(); document.body.classList.remove('bloqueada'); }
  $$('.modal-wrap').forEach((x) => x.remove());
  renderLogin();
}
function renderLogin(msg, auto) {
  $('#app').innerHTML = `<div class="auth"><form class="auth-card" id="fl">${LOGO}
    <h1 class="wm">ARCA<span>PAY</span></h1><p class="muted">Entra con el usuario que te asignaron.</p>
    <div id="hbox"></div>
    <label class="fld"><span>Usuario</span><input name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(LS.get('cg_user') || '')}"></label>
    <label class="fld"><span>Contraseña</span><input name="password" type="password" autocomplete="current-password"></label>
    <label class="chk"><input type="checkbox" name="recordar" checked><span>Mantener sesión iniciada en este dispositivo</span></label>
    <p class="err" role="alert">${esc(msg || '')}</p>
    <button class="btn primary block" type="submit">Entrar</button>
    <div id="gbox"></div>
    <p class="hint" style="text-align:center;margin-top:16px">¿Olvidaste tu contraseña? Pídele al administrador que te la restablezca.</p>
    ${!IS_GAS && !window.CG_API_URL ? `<p class="hint" style="text-align:center;margin-top:18px"><a href="#" id="lCon" class="link">Cambiar servidor</a></p>` : ''}
  </form></div>`;
  const f = $('#fl');
  ojos(f);
  (f.usuario.value ? f.password : f.usuario).focus();
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const b = $('button[type=submit]', f), er = $('.err', f);
    
    const falta = !f.usuario.value.trim() ? f.usuario : !f.password.value ? f.password : null;
    [f.usuario, f.password].forEach((c) => c.removeAttribute('aria-invalid'));
    if (falta) { er.textContent = falta === f.usuario ? 'Escribe tu usuario' : 'Escribe tu contraseña'; falta.setAttribute('aria-invalid', 'true'); falta.focus(); return; }
    b.disabled = true; b.innerHTML = '<span class="spin"></span>'; er.textContent = '';
    try {
      const r = await api('auth.login', { usuario: f.usuario.value.trim(), password: f.password.value, recordar: f.recordar.checked, agente: navigator.userAgent.slice(0, 100), llave: (HUELLA.local() || {}).id });
      S.token = r.token; LS.set('cg_token', r.token); LS.set('cg_user', f.usuario.value.trim().toLowerCase());
      alEntrar(r);
      await entrar();
    } catch (e) { er.textContent = e.message; b.disabled = false; b.textContent = 'Entrar'; f.password.setAttribute('aria-invalid', 'true'); f.password.focus(); f.password.select(); }
  });
  const lc = $('#lCon'); if (lc) lc.addEventListener('click', (e) => { e.preventDefault(); renderConectar(); });
  if (!IS_GAS && window.ENVIOS && ENVIOS.sirve()) ENVIOS.deOtros('').then((n) => {
    if (n && f.isConnected) $('.err', f).insertAdjacentHTML('beforebegin', `<p class="salida esp">${ic('send')}<span>En ${ESTE} hay ${plural(n, 'captura')} por enviar. Se ${n === 1 ? 'manda' : 'mandan'} al entrar con el usuario que ${n === 1 ? 'la' : 'las'} hizo.</span></p>`);
  }).catch(() => {});
  montarGoogle();
  montarHuellaLogin(!!auto && !msg);
}

function alEntrar(r) {
  if (!r || !r.user) return;
  if (LS.get('cg_uid') !== r.user.id) CM.invalidar();
  LS.set('cg_uid', r.user.id); LS.set('cg_rol', r.user.rol);
  marcarActividad();
}

async function montarHuellaLogin(auto) {
  const loc = HUELLA.local(), box = $('#hbox');
  if (!loc || !box || !(await HUELLA.disponible()) || !box.isConnected) return;
  box.innerHTML = `<p class="hola">Hola, ${esc(loc.nombre || loc.usuario || '')}</p><button type="button" class="btn primary block hb" id="bHuella">${ic('huella')}Entrar con huella</button>
    <p class="err" id="hErr" role="alert"></p><p class="o-pw">o con tu contraseña</p>`;
  const f = $('#fl'), sub = $('button[type=submit]', f);
  if (sub) sub.classList.remove('primary');
  if (f && !f.usuario.value) f.usuario.value = loc.usuario || '';
  const b = $('#bHuella'), er = $('#hErr');
  const ir = async () => {
    b.disabled = true; er.textContent = '';
    try { const r = await entrarHuella(); alEntrar(r); await entrar(); }
    catch (e) { if (!b.isConnected) return; er.textContent = e.message; b.disabled = false; b.focus(); }
  };
  b.addEventListener('click', ir);
  b.focus();
  despertar();
  if (auto) ir();
}
function cargarGis() {
  return new Promise((res, rej) => {
    if (window.google && window.google.accounts && window.google.accounts.id) return res();
    const sc = document.createElement('script');
    sc.src = 'https:\u002F/accounts.google.com/gsi/client'; sc.async = true; sc.onload = res; sc.onerror = rej;
    document.head.appendChild(sc);
  });
}

async function montarGoogle() {
  if (IS_GAS) return;
  let cid = '';
  try { cid = (await api('ping')).google || ''; await (cid ? cargarGis() : Promise.resolve()); } catch (e) { return; }
  const box = $('#gbox');
  if (!cid || !box) return;
  window.google.accounts.id.initialize({
    client_id: cid, auto_select: false, cancel_on_tap_outside: true,
    callback: async (resp) => {
      const er = $('#fl .err'); if (er) er.textContent = '';
      const b = busy('Entrando…');
      try {
        const r = await api('auth.google', { credential: resp.credential, recordar: true, agente: navigator.userAgent.slice(0, 100), llave: (HUELLA.local() || {}).id });
        S.token = r.token; LS.set('cg_token', r.token);
        alEntrar(r);
        await entrar();
      } catch (e) { const er2 = $('#fl .err'); if (er2) er2.textContent = e.message; else toast(e.message, 'err'); }
      finally { b.close(); }
    }
  });
  box.innerHTML = '<p class="muted" style="text-align:center;font-size:12px;margin:16px 0 10px">o entra con tu cuenta</p><div id="gbtn" style="display:flex;justify-content:center;min-height:44px"></div>';
  window.google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'es', width: Math.min(340, box.clientWidth || 320) });
}
function renderSinRed(msg) {
  $('#app').innerHTML = `<div class="auth"><div class="auth-card" role="alert">${LOGO}<h1>Sin conexión</h1>
    <p class="muted">${esc(msg)}</p><p class="muted">Revisa tu internet (prueba con datos móviles si estás en Wi‑Fi) y vuelve a intentarlo.</p>
    <button class="btn primary block" type="button" id="bReintentar">Reintentar</button></div></div>`;
  $('#bReintentar').addEventListener('click', () => location.reload());
  $('#bReintentar').focus();
}
function renderConectar() {
  $('#app').innerHTML = `<div class="auth"><form class="auth-card" id="fc">${LOGO}
    <h1>Conectar</h1><p class="muted">Pega la dirección de tu aplicación web de Apps Script (termina en <b>/exec</b>).</p>
    <label class="fld"><span>Dirección del servidor</span><input name="url" inputmode="url" placeholder="https:\u002F/script.google.com/macros/s/…/exec" value="${esc(apiUrl())}"></label>
    <p class="err"></p><button class="btn primary block" type="submit">Conectar</button></form></div>`;
  $('#fc').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const url = ev.target.url.value.trim(), er = $('.err', ev.target);
    if (!API_RE.test(url) && !window.CG_DEV) { er.textContent = 'La dirección debe verse como https:\u002F/script.google.com/macros/s/…/exec'; return; }
    LS.set('cg_api', url);
    try { await api('ping'); renderLogin(); } catch (e) { er.textContent = 'No respondió. Revisa que la implementación tenga acceso "Cualquier persona".'; }
  });
}
const NOV_K = 'cg_novedades';
async function entrar() {
  await precargar();
  await loadInit();
  marcarActividad();
  renderShell();
  const guardado = SALIDA.refrescar();
  if (S.pend.length) { go('#/gasto/nuevo', true); return; }
  if (!location.hash || location.hash === '#' || location.hash === '#/') history.replaceState(null, '', '#/inicio');
  // Lo guardado sin señal se lee antes de pintar los pendientes, para que ya salga marcado. Si tarda, no se espera.
  let tarde = true;
  await Promise.race([guardado.then(() => { tarde = false; }), sleep(400)]);
  router();
  if (tarde) guardado.then(() => { if (SALIDA.todo().length && enLista() && !enUso()) router(); });
  if (LS.get(NOV_K) !== APP_VERSION) avisarNovedades();
  precargaPronto(1500);
  guardado.then(() => SALIDA.mandar());
  setTimeout(cargarResto, 2500);
  if (avisosTelOn()) setTimeout(() => { if (S.user) revisarAvisosTel(); }, 6000);
}
async function leerCompartidos() {
  if (!/[?&]share=1/.test(location.search) || !('caches' in window)) return;
  try {
    const c = await caches.open('cg-share');
    const keys = await c.keys();
    for (const k of keys) {
      const res = await c.match(k);
      if (/\x2Ftext$/.test(k.url)) { S.shareText = await res.text(); continue; }
      const blob = await res.blob();
      const name = decodeURIComponent(res.headers.get('X-Name') || 'compartido');
      try { S.pend.push(await prepararArchivo(new File([blob], name, { type: blob.type }))); } catch (e) { toast(e.message, 'err'); }
    }
    await caches.delete('cg-share');
  } catch (e) { console.warn(e); }
  history.replaceState(null, '', location.pathname + '#/gasto/nuevo');
}
function instalar() {
  if (!S.installEvt) return;
  S.installEvt.prompt();
  S.installEvt.userChoice.finally(() => { S.installEvt = null; if (location.hash.startsWith('#/inicio') || location.hash.startsWith('#/mas')) router(); });
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; });
const API_RE = /^https:\x2F\x2Fscript\.google\.com\x2Fmacros\x2Fs\x2F[\w-]+\x2Fexec$/;


let nuevaAvisada = false;
function avisarNuevaVersion() {
  if (IS_GAS || nuevaAvisada) return;
  nuevaAvisada = true;
  toast('Hay una versión nueva de ARCAPAY', '', { label: 'Actualizar', ms: 20000, fn: async () => {
    const ff = $('#fg, #fs, #fa');
    if (ff && ff.dataset.sucio === '1' && ff.dataset.guardado !== '1' && !(await confirmar('¿Actualizar sin guardar?', 'Se perderá lo que capturaste en este formulario.', 'Actualizar', true))) { nuevaAvisada = false; return; }
    location.reload();
  } });
}
async function boot() {
  if (!IS_GAS && 'serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.addEventListener('message', (ev) => {
      const m = ev.data || {};
      if (m.tipo === 'arcapay-nueva' && m.version !== APP_VERSION) avisarNuevaVersion();
      if (m.tipo === 'arcapay-ir' && /^#\x2F/.test(m.ruta || '')) { if (S.cat) go(m.ruta); else history.replaceState(null, '', m.ruta); }
    });
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  const qp = new URLSearchParams(location.search);
  if (!IS_GAS && qp.get('api')) {
    
    if (!window.CG_API_URL && API_RE.test(qp.get('api'))) LS.set('cg_api', qp.get('api'));
    history.replaceState(null, '', location.pathname + location.hash);
  }
  await leerCompartidos();
  if (!IS_GAS && !apiUrl()) return renderConectar();
  despertar();
  if (!S.token) return renderLogin(undefined, true);
  $('#app').innerHTML = `<div class="auth"><div style="text-align:center">${LOGO.replace('class="logo"', 'class="logo" style="width:48px;height:48px"')}<p class="muted"><span class="spin"></span></p></div></div>`;
  
  const arrancar = async () => { try { await entrar(); } catch (e) { if (e.code === 401) renderLogin(); else if (e.red) renderSinRed(e.message); else renderLogin(e.message); } };
  
  
  const reabierta = (performance.getEntriesByType('navigation')[0] || {}).type !== 'navigate';
  if (tocaBloquear() && await HUELLA.disponible()) {
    precargar();
    mostrarBloqueo(async () => { if (reabierta && !S.pend.length) history.replaceState(null, '', location.pathname + '#/inicio'); await arrancar(); });
    return;
  }
  await arrancar();
  setTimeout(() => RETO.guardar(), 8000); 
}
window.__cg = { S, archivoDeApp, CM, TIEMPOS, SALIDA, cargar };
boot();
