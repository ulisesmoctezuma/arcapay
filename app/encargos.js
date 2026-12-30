/* ARCAPAY: Encargar pagos y tareas, listas de compras, nómina, dictado y asistente. */
'use strict';
trozo('encargos', '1.32.0');
const diasSemana = () => `<div class="dias-sem" data-dias hidden><div class="chips" role="group" aria-label="Día de la semana">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button type="button" data-dia="${i}" aria-pressed="false" aria-label="${DIAS_SEM[i]}"><span>${['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][i]}</span></button>`).join('')}</div><small class="hint" data-dias-tx></small></div>`;
function enlazarDiasSemana(el) {
  const caja = $('[data-dias]', el), fr = $('[name=frecuencia]', el), fp = $('[name=proxima]', el);
  if (!caja || !fr || !fp) return;
  const pintar = () => {
    caja.hidden = fr.value !== 'semanal';
    const d = diaSem(fp.value);
    $$('[data-dia]', caja).forEach((b) => { const on = +b.dataset.dia === d; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('[data-dias-tx]', caja).textContent = d >= 0 ? `Se repite cada ${DIAS_SEM[d]}, a partir del ${fdate(fp.value)}.` : 'Elige el día de la semana.';
  };
  $$('[data-dia]', caja).forEach((b) => b.addEventListener('click', () => {
    
    const hoy = today(), quiere = +b.dataset.dia;
    let base = hoy;
    if (fp.value && fp.value > hoy) { const f = new Date(fp.value + 'T12:00:00'); f.setDate(f.getDate() - ((f.getDay() + 6) % 7)); base = ymdOf(f) > hoy ? ymdOf(f) : hoy; }
    const d = new Date(base + 'T12:00:00');
    while (d.getDay() !== quiere) d.setDate(d.getDate() + 1);
    fp.value = ymdOf(d);
    fp.dispatchEvent(new Event('input', { bubbles: true })); fp.dispatchEvent(new Event('change', { bubbles: true }));
    pintar();
  }));
  fr.addEventListener('change', pintar); fp.addEventListener('input', pintar); fp.addEventListener('change', pintar);
  pintar();
}
const v1140 = () => !!S.cat && verCmp(S.cat.version || '0', '1.14.0') >= 0;

const v1160 = () => !!S.cat && verCmp(S.cat.version || '0', '1.16.0') >= 0;

const uPrecio = (u) => (u === 'g' ? 'kg' : u === 'ml' ? 'L' : u || 'pza');
const importeIt = (it) => (+it.pr > 0 ? Math.round(+it.pr * (it.u === 'g' || it.u === 'ml' ? (+it.c || 0) / 1000 : (+it.c || 0)) * 100) / 100 : 0);
const margenLista = () => { const n = Number(S.cat && S.cat.config ? S.cat.config.margen_lista : NaN); return isFinite(n) && n >= 0 ? n : 10; };

const calcPres = (aprox) => (aprox > 0 ? Math.ceil(Math.round(aprox * 100) * (100 + margenLista()) / 100000 - 1e-9) * 10 : 0);
const estLista = (l) => { const va = vaLista(l); return { aprox: Math.round(va.reduce((a, i) => a + importeIt(i), 0) * 100) / 100, sin: va.filter((i) => !(+i.pr > 0)).length, n: va.length }; };

function editarEncargo(r, pre) { return esTarea(r) ? formTarea(r, pre) : esNomina(r) ? formNomina(r, pre) : formPago(r, pre); }
/* Cambiar solo la fecha, el monto o la parte que reembolsan. Pasa por el mismo formulario de «Editar» para mandar exactamente lo mismo
   que si lo hiciera la persona. Si no se puede guardar, el formulario se queda a la vista con el motivo. */
async function guardarEncargo(id, cambios) {
  const b = busy('Guardando…');
  try {
    const x = await api('rec.get', { id });
    if (!x || !x.rec) throw new Error('No se encontró ese encargo.');
    const r = Object.assign({}, await recPorId(id), x.rec);
    await new Promise((res, rej) => { Promise.resolve(editarEncargo(r, { guardar: Object.assign({}, cambios, { fin: (e) => (e ? rej(e) : res()) }) })).catch(rej); });
    S.recs = null;
    return (await api('rec.get', { id })).rec;
  } finally { b.close(); }
}
function guardarSolo(el, g) {
  const q = (n) => $(`[name=${n}]`, el), pon = (n, v) => { const c = q(n); if (!c || v === undefined) return; c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); };
  el.classList.add('solo');
  if (g.activo && q('activo')) q('activo').checked = true;
  pon('proxima', g.proxima);
  if (g.monto) pon('monto', fmtMonto(g.monto));
  pon('por_cobrar', g.reembolso);
  el.addEventListener('intento', (ev) => { el.classList.remove('solo'); g.fin(ev.detail); }, { once: true });
  $('.modal-f .btn.primary', el).click();
}
// El pago ya se separó: su pendiente vuelve a la fecha en que estaba.
async function regresarPendiente(id, nombre, fecha) {
  if (!fecha) return;
  try {
    const r = await guardarEncargo(id, { proxima: fecha, activo: true });
    if (r.proxima === fecha) toastS('listo', `Listo. «${nombre}» regresó a pendientes para el ${fechaDia(fecha)}`);
    else toast(`El pago ya se separó, pero «${nombre}» quedó para el ${fechaDia(r.proxima)}. Edítalo para cambiar la fecha.`, 'err');
    router();
  } catch (e) { toast(`El pago ya se separó, pero falta la fecha de «${nombre}»: edítalo y ponle el ${fdate(fecha)}. ${e.message}`, 'err'); }
}
// Una nómina a medias tiene marcada a la persona como pagada. Si el servidor no deja quitarle la marca, no se toca nada.
async function quitarDeNomina(id, b, nombre) {
  let r = null;
  try { r = await api('nomina.marcar', { id, b, estado: '', deshacer: true }); } catch (e) { if (e.red) throw e; }
  const p = r && (r.nomina || []).find((y) => y.b === b);
  if (!p || p.estado === 'pagado') throw new Error(`Esta nómina va a medias y todavía no se puede quitar el pago de ${nombre || 'esta persona'} desde aquí. No se cambió nada.`);
}
/* Dictar un encargo: se entiende aquí mismo, en el teléfono, sin mandar el texto a ningún servidor. Nada se guarda sin pasar por el formulario. */
const DIC_SIN = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const DIC_DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const DIC_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIC_NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, cien: 100 };
const DIC_VERBOS = { pague: 'Pagar', pagues: 'Pagar', paga: 'Pagar', pagar: 'Pagar', deposite: 'Depositar', deposita: 'Depositar', depositar: 'Depositar', transfiera: 'Transferir', transfiere: 'Transferir', transferir: 'Transferir', compre: 'Comprar', compra: 'Comprar', comprar: 'Comprar', lleve: 'Llevar', lleva: 'Llevar', llevar: 'Llevar', recoja: 'Recoger', recoge: 'Recoger', recoger: 'Recoger', vaya: 'Ir', va: 'Ir', ir: 'Ir', haga: 'Hacer', hace: 'Hacer', hacer: 'Hacer', revise: 'Revisar', revisa: 'Revisar', revisar: 'Revisar', llame: 'Llamar', llama: 'Llamar', llamar: 'Llamar', limpie: 'Limpiar', limpia: 'Limpiar', limpiar: 'Limpiar', entregue: 'Entregar', entrega: 'Entregar', entregar: 'Entregar', abone: 'Abonar', abona: 'Abonar', abonar: 'Abonar', renueve: 'Renovar', renueva: 'Renovar', renovar: 'Renovar', cobre: 'Cobrar', cobra: 'Cobrar', cobrar: 'Cobrar', baje: 'Bajar', baja: 'Bajar', bajar: 'Bajar', suba: 'Subir', sube: 'Subir', subir: 'Subir', guarde: 'Guardar', guarda: 'Guardar', guardar: 'Guardar', saque: 'Sacar', saca: 'Sacar', sacar: 'Sacar', ponga: 'Poner', pon: 'Poner', poner: 'Poner', mande: 'Mandar', manda: 'Mandar', mandar: 'Mandar', envie: 'Enviar', envia: 'Enviar', enviar: 'Enviar', acomode: 'Acomodar', acomoda: 'Acomodar', acomodar: 'Acomodar', tire: 'Tirar', tira: 'Tirar', tirar: 'Tirar', lave: 'Lavar', lava: 'Lavar', lavar: 'Lavar', arregle: 'Arreglar', arregla: 'Arreglar', arreglar: 'Arreglar', cambie: 'Cambiar', cambia: 'Cambiar', cambiar: 'Cambiar', traiga: 'Traer', trae: 'Traer', traer: 'Traer', busque: 'Buscar', busca: 'Buscar', buscar: 'Buscar', agende: 'Agendar', agenda: 'Agendar', agendar: 'Agendar', reserve: 'Reservar', reserva: 'Reservar', reservar: 'Reservar', firme: 'Firmar', firma: 'Firmar', firmar: 'Firmar', imprima: 'Imprimir', imprime: 'Imprimir', imprimir: 'Imprimir' };
const DIC_INF = (w) => { const m = String(w).match(/^(\w+?)(lo|la|los|las|le|les)?$/); if (!m) return null; const v = DIC_VERBOS[m[1]] || DIC_VERBOS[w]; if (!v) return /(ar|er|ir)(lo|la|los|las|le|les)?$/.test(w) ? w : null; return DIC_VERBOS[w] ? v.toLowerCase() : v.toLowerCase() + (m[2] || ''); };
const DIC_PAGO = /\b(pag[aeuo]\w*|deposit\w*|transfier\w*|transferi\w*|abon\w*|compr\w*|renov\w*|recarg\w*|liquid\w*|\$|pesos|mxn|dolares|usd)\b|\$/;
const DIC_FREC = [[/\bcada semana\b|\bsemanal(mente)?\b|\btodas las semanas\b/, 'semanal'], [/\bcada quincena\b|\bquincenal(mente)?\b/, 'quincenal'], [/\bcada mes\b|\bmensual(mente)?\b|\btodos los meses\b/, 'mensual'], [/\bcada dos meses\b|\bcada 2 meses\b|\bbimestral\b/, 'bimestral'], [/\bcada tres meses\b|\bcada 3 meses\b|\btrimestral\b/, 'trimestral'], [/\bcada seis meses\b|\bcada 6 meses\b|\bsemestral\b/, 'semestral'], [/\bcada ano\b|\banual(mente)?\b/, 'anual']];
function dicFecha(hoy, dy) { const [y, m, d] = hoy.split('-').map(Number); const f = new Date(y, m - 1, d + dy); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`; }
function entenderDictado(texto, ctx) {
  const orig = String(texto || '').replace(/\s+/g, ' ').trim();
  const out = { tipo: '', nombre: '', monto: null, proxima: '', hora: '', hora_fin: '', responsable_id: '', area_id: '', proveedor_id: '', frecuencia: '', partes: [] };
  if (!orig) return out;
  let t = ' ' + DIC_SIN(orig) + ' ';
  const quitar = (re) => { t = t.replace(re, ' '); };
  const hoy = ctx.hoy;
  // Frecuencia
  for (const [re, f] of DIC_FREC) if (re.test(t) && (!ctx.frecuencias || ctx.frecuencias.includes(f))) { out.frecuencia = f; quitar(re); break; }
  // Sin hora fija
  quitar(/\b(a cualquier hora|a la hora que (sea|pueda|puedas)|cuando (pueda|puedas|tenga tiempo)|en el transcurso del dia|durante el dia)\b/);
  // Hora (antes que el monto, para no confundir "a las 5" con dinero)
  let mh = t.match(/\b(?:a las|a la|como a las|tipo|entre las)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:y\s+(media|cuarto))?\s*(?:(?:de la|en la|por la)\s+(manana|tarde|noche)|(am|pm|a\.?\s?m\.?|p\.?\s?m\.?))?(?:\s*(?:y|a)\s+(?:las\s+)?(\d{1,2})(?:[:.](\d{2}))?)?/);
  if (!mh) mh = t.match(/\b(\d{1,2})[:](\d{2})\s*(?:(?:de la|en la)\s+(manana|tarde|noche)|(am|pm))?/);
  if (mh) {
    const conv = (h, mi, mer) => {
      h = +h; mi = +(mi || 0);
      const pm = mer && /tarde|noche|p/.test(mer), am = mer && /manana|a/.test(mer) && !pm;
      if (pm && h < 12) h += 12; else if (am && h === 12) h = 0; else if (!mer && h >= 1 && h <= 6) h += 12;
      return h <= 23 && mi <= 59 ? `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}` : '';
    };
    if (mh.length > 6) {
      const mi = mh[2] || (mh[3] === 'media' ? '30' : mh[3] === 'cuarto' ? '15' : '');
      out.hora = conv(mh[1], mi, mh[4] || mh[5]);
      if (mh[6]) out.hora_fin = conv(mh[6], mh[7], mh[4] || mh[5]);
    } else out.hora = conv(mh[1], mh[2], mh[3] || mh[4]);
    if (out.hora) t = t.replace(mh[0], ' '); else out.hora_fin = '';
  }
  // Fecha
  const mf = [
    [/\bpasado manana\b/, () => dicFecha(hoy, ctx.madrugada ? 1 : 2)],
    [/\b(para |el )?manana\b(?!\s*(a las|en la))/, () => dicFecha(hoy, ctx.madrugada ? 0 : 1)],
    [/\b(para )?hoy\b/, () => hoy],
    [/\ben (\d{1,2}|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince) (dias|semanas?)\b/, (m) => dicFecha(hoy, (+(m[1]) || DIC_NUM[m[1]] || 0) * (m[2].startsWith('semana') ? 7 : 1))],
    [/\b(la )?(proxima|siguiente) semana\b/, () => { const d = new Date(hoy + 'T12:00:00').getDay(); return dicFecha(hoy, ((8 - d) % 7) || 7); }],
    [/\b(?:el |este |para el |el proximo |este proximo )?(domingo|lunes|martes|miercoles|jueves|viernes|sabado)\b/, (m) => { const d = new Date(hoy + 'T12:00:00').getDay(), w = DIC_DIAS.indexOf(m[1]); return dicFecha(hoy, ((w - d + 7) % 7) || 7); }],
    [/\b(?:el |para el )?(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/, (m) => { const [y, mm, dd] = hoy.split('-').map(Number), mes = DIC_MESES.indexOf(m[2]) + 1; let yy = y; if (mes < mm || (mes === mm && +m[1] < dd)) yy++; return `${yy}-${String(mes).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`; }],
    [/\b(?:el dia|el|para el) (\d{1,2})\b(?! (pesos|mil|de |dolares|mxn))/, (m) => { const [y, mm, dd] = hoy.split('-').map(Number), n = +m[1]; if (n < 1 || n > 31) return ''; let yy = y, mes = mm; if (n < dd) { mes++; if (mes > 12) { mes = 1; yy++; } } return `${yy}-${String(mes).padStart(2, '0')}-${String(n).padStart(2, '0')}`; }]
  ];
  for (const [re, fn] of mf) { const m = t.match(re); if (m) { const f = fn(m); if (f) { out.proxima = f; t = t.replace(m[0], ' '); break; } } }
  // Monto
  const num = (s) => { s = String(s); if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ''); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); else s = s.replace(',', '.'); return +s; };
  let mm = t.match(/\$\s?([\d.,]+)(?:\s*mil\b)?/) || t.match(/\b([\d.,]+|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|cuarenta|cincuenta|cien)\s*(mil)?\s*(pesos|varos|mxn|dolares|usd)\b/) || t.match(/\b([\d.,]+|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|cuarenta|cincuenta|cien)\s+mil\b/);
  if (mm) {
    let v = /\d/.test(mm[1]) ? num(mm[1]) : DIC_NUM[mm[1]];
    if (/\bmil\b/.test(mm[0])) v *= 1000;
    if (v > 0) { out.monto = Math.round(v * 100) / 100; t = t.replace(mm[0], ' '); }
  } else {
    const ns = [...t.matchAll(/\b(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{3,}(?:\.\d+)?)\b/g)].map((x) => [x[0], num(x[1])]).filter((x) => x[1] >= 50);
    if (ns.length) { ns.sort((a, b) => b[1] - a[1]); out.monto = ns[0][1]; t = t.replace(ns[0][0], ' '); }
  }
  const yo = /\b(me toca|lo hago yo|la hago yo|lo pago yo|yo lo pago|yo pago|yo hago|yo lo hago)\b|\bpara mi\b(?=\s*[:,.;]|\s*$)/;
  let esYo = false;
  if (yo.test(t) && ctx.yo) { esYo = true; quitar(yo); }
  // Lo que se pide al asistente: «registra una tarea para…», «anota un pago…»
  let tipoDicho = '';
  const mando = /\b(?:oye\s+)?(?:por favor\s+)?(?:registra(?:le|me)?|anota(?:le|me)?|apunta(?:le|me)?|agrega(?:le|me)?|crea(?:le|me)?|pon(?:le|me)?|encarga(?:le|me)?|haz(?:le|me)?|genera(?:le|me)?|programa(?:le|me)?|necesito|quiero|hay que)?\s*(?:una?\s+)?(tarea|pago|encargo|pendiente|recordatorio)\b\s*(?:(?:para|a|de)\s+)?/;
  const mm0 = t.match(mando);
  if (mm0 && mm0.index < 25) { tipoDicho = mm0[1] === 'pago' ? 'pago' : mm0[1] === 'tarea' || mm0[1] === 'recordatorio' ? 'tarea' : ''; t = t.replace(mm0[0], ' '); }
  // Quién
  if (esYo) out.responsable_id = ctx.yo;
  else {
    let mejor = null;
    (ctx.usuarios || []).filter((u) => u.activo !== false).forEach((u) => {
      const full = DIC_SIN(u.nombre).trim(), pri = full.split(/\s+/)[0];
      [full, pri].forEach((n) => { if (n && n.length >= 3) { const i = t.search(new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b')); if (i >= 0 && (!mejor || n.length > mejor.n.length)) mejor = { u, n, i }; } });
    });
    if (mejor) { out.responsable_id = mejor.u.id; t = t.replace(new RegExp('\\b(dile a |que |a )?' + mejor.n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'), ' '); }
  }
  // Área y proveedor (el nombre más largo que aparezca)
  const buscar = (lista) => { let b = null; (lista || []).forEach((x) => { const n = DIC_SIN(x.nombre).trim(); if (n.length >= 3 && x.activo !== false && new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t) && (!b || n.length > b.n.length)) b = { x, n }; }); return b; };
  const ar = buscar(ctx.areas);
  if (ar) { out.area_id = ar.x.id; t = t.replace(new RegExp('\\b((anot|apunt|registr|carg|pon|met|agreg|guard)\\w*\\s+)?((en|a|al|a la|para)\\s+)?((los\\s+|las\\s+)?(pendientes|gastos|area|cuenta|seccion)\\s+)?((de|del|de la)\\s+)?' + ar.n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b'), ' '); }
  const pr = buscar(ctx.proveedores);
  if (pr) out.proveedor_id = pr.x.id;
  // Tipo
  out.tipo = tipoDicho || (out.monto || DIC_PAGO.test(t) ? 'pago' : 'tarea');
  // Qué: lo que queda, en palabras de quien dictó
  t = t.replace(/\b(oye|por favor|porfa|encarga(le)?|encargo|registra|apunta|anota|agrega)\b/g, ' ').replace(/^\s*(que|para que|a que)\b/, ' ').replace(/\s+/g, ' ').trim();
  t = t.split(' ').map((w) => w.replace(/[,.;:]+$/, '')).filter((w) => w && !/^[,.;:]+$/.test(w)).join(' ');
  // «y que la guardarla» / «y que la guarde» → «y guardarla»
  t = t.replace(/\b(y|e)\s+que\s+(?:(lo|la|los|las|le|les)\s+)?(\w+)/g, (m0, y, cl, v) => { const inf = DIC_INF(v); if (!inf) return m0; return y + ' ' + (cl && !/(lo|la|los|las|le|les)$/.test(inf) && inf !== v ? inf + cl : inf); });
  t = t.replace(/\b(gracias|porfa|por favor|ok|oki)\b/g, ' ').replace(/\s+/g, ' ').trim();
  for (let k = 0; k < 4; k++) t = t.replace(/^(que|y|a|el|para|de|una?|tarea|pago|encargo|tiene que|tienes que|debe de|debe|necesita|hay que|le toca|va a|vas a)\s+/, '');
  t = t.replace(/\s+(el|la|de|para|y|a|que|por)$/, '').replace(/[,.;:]+$/, '').trim();
  const pal = t.split(' ');
  if (pal.length) { const inf = DIC_INF(pal[0]); if (inf && inf !== pal[0]) pal[0] = inf; }
  // Recuperar mayúsculas y acentos del original cuando la palabra coincide
  const origPal = orig.split(/\s+/), mapa = {};
  origPal.forEach((w) => { const k = DIC_SIN(w).replace(/[^\w$]/g, ''); if (k && !mapa[k]) mapa[k] = w.replace(/[,.;:]+$/, ''); });
  let nombre = pal.map((w, i) => (i === 0 && DIC_INF(w) ? w : (mapa[w] || w))).join(' ').trim();
  if (nombre && out.tipo === 'pago' && tipoDicho === 'pago' && !DIC_INF(pal[0])) nombre = 'Pago de ' + nombre;
  if (nombre) nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
  out.nombre = nombre.slice(0, 120);
  return out;
}

function dictadoCtx() {
  return { hoy: today(), hora: new Date().toTimeString().slice(0, 5), madrugada: new Date().getHours() < 5, yo: S.user.id, yo_nombre: S.user.nombre, frecuencias: S.cat.frecuencias, usuarios: S.cat.usuarios.filter((u) => u.activo && RANK[u.rol] >= RANK.registrador), areas: areasActivas(), proveedores: S.cat.proveedores };
}
function dictadoPre(e) {
  const pre = { nombre: String(e.nombre || '').slice(0, 120) };
  if (e.area_id && S.M.area[e.area_id]) pre.area_id = e.area_id;
  if (e.responsable_id && S.M.user[e.responsable_id]) pre.responsable_id = e.responsable_id;
  if (e.proveedor_id && S.M.prov[e.proveedor_id]) pre.proveedor_id = e.proveedor_id;
  if (/^\d{4}-\d{2}-\d{2}$/.test(e.proxima || '')) pre.proxima = e.proxima;
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(e.hora || '')) pre.hora = e.hora;
  if (pre.hora && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.hora_fin || '')) pre.hora_fin = e.hora_fin;
  if (e.frecuencia && S.cat.frecuencias.includes(e.frecuencia)) pre.frecuencia = e.frecuencia;
  if (e.notas) pre.notas = String(e.notas).slice(0, 300);
  if (e.tipo === 'pago' && +e.monto > 0) pre.monto = Math.round(+e.monto * 100) / 100;
  return pre;
}
function abrirDictado(e) { const pre = dictadoPre(e); setTimeout(() => (e.tipo === 'pago' ? formPago(null, pre) : formTarea(null, pre)), 0); }
/* Asistente tipo chat (servidor 1.28.0 o mayor): pregunta lo que falte, propone encargos y agrega cosas a listas.
   Nada se guarda desde el chat: cada encargo o lista se revisa y guarda en el formulario de siempre. */
async function abrirListaDictada(l) {
  const recs = await getRecs().catch(() => []);
  const r = (recs || []).find((x) => String(x.id) === String(l.encargo_id));
  if (!r) { toast('No encontré ese encargo. Ábrelo desde Pendientes.', 'err'); return; }
  const pre = { agregarLista: (l.productos || []).slice(0, 30) };
  setTimeout(() => (esTarea(r) ? formTarea(r, pre) : formPago(r, pre)), 0);
}
async function asistenteCtx() {
  const c = dictadoCtx();
  const recs = await getRecs().catch(() => []);
  const conLista = (recs || []).filter((r) => r.activo !== false && Array.isArray(r.lista) && r.lista.length)
    .sort((a, b) => String(a.proxima || '').localeCompare(String(b.proxima || ''))).slice(0, 40)
    .map((r) => ({ id: r.id, nombre: r.nombre, proxima: r.proxima || '', responsable: r.responsable_id ? nomUser(r.responsable_id) : '', productos: r.lista.length }));
  return { hoy: c.hoy, hora: c.hora, yo: c.yo, yo_nombre: c.yo_nombre, frecuencias: c.frecuencias, unidades: (S.cat.unidades && S.cat.unidades.length ? S.cat.unidades : UNIDADES_DEF).slice(0, 40),
    usuarios: c.usuarios.map((u) => ({ id: u.id, nombre: u.nombre })), areas: c.areas.map((a) => ({ id: a.id, nombre: a.nombre })),
    proveedores: (c.proveedores || []).filter((x) => x.activo !== false).slice(0, 400).map((x) => ({ id: x.id, nombre: x.nombre })), listas: conLista };
}
function modalAsistente() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const hist = [];
  let rec = null, oyendo = false, ocupado = false, ctx = null, el = null;
  const fila = (k, v) => `<dt>${esc(k)}</dt><dd>${v ? esc(v) : '<span class="falta">Lo eliges en el formulario</span>'}</dd>`;
  const tarjeta = (e, i, t) => {
    const cuando = e.proxima ? fdate(e.proxima) + (e.hora ? ' · ' + e.hora + (e.hora_fin ? ' a ' + e.hora_fin : '') : '') : '';
    const quien = e.responsable_id && S.M.user[e.responsable_id] ? (e.responsable_id === S.user.id ? 'Tú' : nomUser(e.responsable_id)) : '';
    return `<div class="dic-ent"><div class="dic-h"><b>${e.tipo === 'pago' ? 'Pago' : 'Tarea'}</b><button type="button" class="btn sm primary" data-rev="${t}:${i}">Revisar y encargar</button></div><dl>${fila('Qué', e.nombre)}${fila('Quién', quien)}
      ${e.tipo === 'pago' ? fila('Monto', +e.monto > 0 ? money(+e.monto, S.cat.config.moneda_def || 'MXN') : '') : ''}${fila('Para cuándo', cuando)}${fila('Área', e.area_id && S.M.area[e.area_id] ? nomArea(e.area_id) : '')}
      ${e.proveedor_id && S.M.prov[e.proveedor_id] ? fila('A quién se le paga', nomProv(e.proveedor_id)) : ''}${e.frecuencia && e.frecuencia !== 'unica' && FREQ[e.frecuencia] ? fila('Se repite', FREQ[e.frecuencia]) : ''}${e.notas ? fila('Indicaciones', e.notas) : ''}</dl></div>`;
  };
  const tarjetaLista = (l, i, t) => {
    const enc = ctx && (ctx.listas || []).find((x) => String(x.id) === String(l.encargo_id));
    return `<div class="dic-ent"><div class="dic-h"><b>Agregar a «${esc(enc ? enc.nombre : 'la lista')}»</b><button type="button" class="btn sm primary" data-lista="${t}:${i}">Revisar y agregar</button></div>
      <ul class="ch-prods">${(l.productos || []).map((x) => `<li>${esc(x.nombre)}${+x.cantidad > 0 ? ` <small>${esc(fmtCant(+x.cantidad))} ${esc(x.unidad || 'pza')}</small>` : ''}</li>`).join('')}</ul></div>`;
  };
  const turnos = [];
  const log = () => $('[data-log]', el);
  const bajar = () => { const l = log(); if (l) l.scrollTop = l.scrollHeight; };
  const burbuja = (quien, html) => { log().insertAdjacentHTML('beforeend', `<div class="ch-b ch-${quien}">${html}</div>`); bajar(); };
  const pintarTurno = (t) => {
    const r = turnos[t];
    burbuja('a', `${r.mensaje ? `<p>${esc(r.mensaje).replace(/\n/g, '<br>')}</p>` : ''}${(r.encargos || []).map((e, i) => tarjeta(e, i, t)).join('')}${(r.listas || []).map((l, i) => tarjetaLista(l, i, t)).join('')}`);
  };
  const enviar = async (texto) => {
    texto = String(texto || '').trim();
    if (!texto || ocupado) return;
    ocupado = true; parar();
    const ta = $('[name=ch]', el); ta.value = ''; ajustar();
    burbuja('u', esc(texto).replace(/\n/g, '<br>'));
    hist.push({ role: 'user', content: texto.slice(0, 1500) });
    log().insertAdjacentHTML('beforeend', '<div class="ch-b ch-a ch-esp" data-esp><span class="spin"></span>Pensando…</div>'); bajar();
    try {
      if (!ctx) ctx = await asistenteCtx();
      const r = await api('dictado.entender', { mensajes: hist.slice(-20), ctx });
      const esp = $('[data-esp]', el); if (esp) esp.remove();
      if (!r || r.activo === false) {
        hist.pop();
        burbuja('a', `<p>El asistente todavía no está activado en el servidor. Mientras, puedes usar el dictado sencillo.</p><button type="button" class="btn sm" data-local>${ic('mic')}Dictado sencillo</button>`);
        return;
      }
      const t = turnos.length;
      turnos.push({ mensaje: String(r.mensaje || '').slice(0, 1200), encargos: (r.encargos || []).filter((e) => e && e.nombre).slice(0, 10), listas: (r.listas || []).filter((l) => l && l.encargo_id && (l.productos || []).length).slice(0, 5) });
      hist.push({ role: 'assistant', content: JSON.stringify(turnos[t]).slice(0, 4000) });
      pintarTurno(t);
    } catch (e) {
      const esp = $('[data-esp]', el); if (esp) esp.remove();
      hist.pop();
      if (e.code === 401 || e.code === 423 || e.code === 428) { toast(e.message, 'err'); return; }
      if (e.code === 404) { S.cat.sinAsistente = true; burbuja('a', `<p>El asistente todavía no está en el servidor. Mientras, usa el dictado sencillo.</p><button type="button" class="btn sm" data-local>${ic('mic')}Dictado sencillo</button>`); return; }
      burbuja('a', `<p>No pude hablar con el asistente: ${esc(e.message || 'sin conexión')}. Vuelve a intentarlo o usa el dictado sencillo.</p><button type="button" class="btn sm" data-local>${ic('mic')}Dictado sencillo</button>`);
      $('[name=ch]', el).value = texto; ajustar();
    } finally { ocupado = false; const b = $('[data-send]', el); if (b) b.disabled = !$('[name=ch]', el).value.trim(); }
  };
  const ajustar = () => { const ta = $('[name=ch]', el); ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; const b = $('[data-send]', el); if (b) b.disabled = ocupado || !ta.value.trim(); };
  const parar = () => { if (rec) try { rec.stop(); } catch (e) {} };
  const m = modal({
    title: 'Asistente', wide: true,
    body: `<div class="ch-log" data-log aria-live="polite"><div class="ch-b ch-a"><p>Hola, ¿qué encargamos? Dime pagos o tareas, para quién y para cuándo. También puedo agregar cosas a una lista, como «en la despensa de hoy agrega leche y huevo».</p></div></div>
      <p class="dic-oido" data-oido aria-live="polite"></p>
      <div class="ch-in">${SR ? `<button type="button" class="icon-btn ch-mic" data-mic aria-label="Hablar">${ic('mic')}</button>` : ''}
        <textarea name="ch" rows="1" maxlength="1500" placeholder="${SR ? 'Escribe o toca el micrófono' : 'Escribe, o usa el micrófono del teclado'}" aria-label="Mensaje para el asistente"></textarea>
        <button type="button" class="btn sm primary ch-send" data-send disabled aria-label="Enviar">${ic('send')}</button></div>
      <p class="hint" style="margin:8px 0 0">Nada se guarda desde aquí: cada encargo lo revisas en el formulario de siempre.</p>`,
    actions: [],
    onMount: (w) => {
      el = w;
      const ta = $('[name=ch]', el);
      ta.addEventListener('input', ajustar);
      ta.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.shiftKey && window.innerWidth > 700) { ev.preventDefault(); enviar(ta.value); } });
      $('[data-send]', el).addEventListener('click', () => enviar(ta.value));
      log().addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-rev],[data-lista],[data-local]'); if (!b) return;
        parar();
        if (b.hasAttribute('data-local')) { m.close(); setTimeout(() => modalDictar(true), 0); return; }
        const [t, i] = (b.dataset.rev || b.dataset.lista).split(':').map(Number), r = turnos[t]; if (!r) return;
        if (b.hasAttribute('data-rev')) abrirDictado(r.encargos[i]); else abrirListaDictada(r.listas[i]);
        b.textContent = 'Abrir otra vez'; b.classList.remove('primary');
      });
      asistenteCtx().then((c) => { ctx = c; }).catch(() => {});
      const bm = $('[data-mic]', el); if (!bm) { if (window.innerWidth > 700) setTimeout(() => ta.focus(), 80); return; }
      const oido = $('[data-oido]', el);
      const estado = (on) => { oyendo = on; bm.classList.toggle('oye', on); bm.setAttribute('aria-label', on ? 'Terminar de hablar' : 'Hablar'); };
      let dicho = '';
      bm.addEventListener('click', () => {
        if (oyendo) { parar(); return; }
        if (ocupado) return;
        try {
          dicho = '';
          rec = new SR(); rec.lang = 'es-MX'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
          rec.onresult = (ev) => {
            let fin = '', medio = '';
            for (let k = ev.resultIndex; k < ev.results.length; k++) { const x = ev.results[k][0].transcript; if (ev.results[k].isFinal) fin += x; else medio += x; }
            oido.textContent = medio;
            if (fin) { dicho = (dicho ? dicho + ' ' : '') + fin.trim(); oido.textContent = ''; }
          };
          rec.onerror = (ev) => { oido.textContent = ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'Permite el micrófono para ARCAPAY o usa el del teclado.' : ev.error === 'no-speech' ? 'No te escuché. Toca otra vez y habla.' : 'No se pudo usar el micrófono. Usa el del teclado.'; };
          rec.onend = () => { estado(false); if (dicho) { const x = (ta.value.trim() ? ta.value.trim() + ' ' : '') + dicho; dicho = ''; enviar(x); } };
          rec.start(); estado(true); oido.textContent = 'Te escucho…';
        } catch (e) { estado(false); oido.textContent = 'No se pudo usar el micrófono. Usa el del teclado.'; }
      });
    },
    onClose: parar
  });
}
function modalDictar(forzarLocal) {
  if (v1280() && !forzarLocal) return modalAsistente();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, oyendo = false, ent = null;
  const fila = (k, v) => `<dt>${esc(k)}</dt><dd>${v ? esc(v) : '<span class="falta">Lo eliges en el formulario</span>'}</dd>`;
  const pintar = (el) => {
    ent = entenderDictado($('[name=dic]', el).value, dictadoCtx());
    const box = $('[data-dic-ent]', el), b = $('[data-act="1"]', el);
    if (b) b.disabled = !ent.nombre;
    if (!ent.nombre) { box.hidden = true; return; }
    box.hidden = false;
    const cuando = ent.proxima ? fdate(ent.proxima) + (ent.hora ? ' · ' + ent.hora + (ent.hora_fin ? ' a ' + ent.hora_fin : '') : '') : '';
    box.innerHTML = `<b>Lo que entendí</b><dl>${fila('Encargo', ent.tipo === 'pago' ? 'Un pago' : 'Una tarea')}${fila('Qué', ent.nombre)}${fila('Quién', ent.responsable_id ? (ent.responsable_id === S.user.id ? 'Tú' : nomUser(ent.responsable_id)) : '')}
      ${ent.tipo === 'pago' ? fila('Monto', ent.monto ? money(ent.monto, S.cat.config.moneda_def || 'MXN') : '') : ''}${fila('Para cuándo', cuando)}${fila('Área', ent.area_id ? nomArea(ent.area_id) : '')}
      ${ent.proveedor_id ? fila('A quién se le paga', nomProv(ent.proveedor_id)) : ''}${ent.frecuencia && ent.frecuencia !== 'unica' ? fila('Se repite', FREQ[ent.frecuencia]) : ''}</dl>`;
  };
  const parar = () => { if (rec) try { rec.stop(); } catch (e) {} };
  modal({
    title: 'Dictar un encargo',
    body: `${SR ? `<button type="button" class="btn dic-mic" data-mic>${ic('mic')}<span>Toca y habla</span></button><p class="dic-oido" data-oido aria-live="polite"></p>` : ''}
      <label class="fld"><span>${SR ? 'O escríbelo' : 'Díctalo con el micrófono de tu teclado o escríbelo'}</span><textarea name="dic" rows="3" maxlength="400" placeholder="Que Saúl pague la luz de la oficina el viernes, 1,200"></textarea></label>
      <div class="dic-ent" data-dic-ent hidden></div>
      <p class="hint" style="margin:10px 0 0">Antes de guardar lo revisas en el formulario de siempre. Puedes decir quién, qué, cuánto, el día, la hora, el área y si se repite.</p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Revisar y encargar', cls: 'primary', onClick: () => {
      parar();
      if (!ent || !ent.nombre) return false;
      const pre = { nombre: ent.nombre };
      ['area_id', 'proxima', 'responsable_id', 'proveedor_id', 'hora', 'hora_fin', 'frecuencia'].forEach((k) => { if (ent[k]) pre[k] = ent[k]; });
      if (ent.tipo === 'pago' && ent.monto) pre.monto = ent.monto;
      setTimeout(() => (ent.tipo === 'pago' ? formPago(null, pre) : formTarea(null, pre)), 0);
    } }],
    onMount: (el) => {
      const ta = $('[name=dic]', el);
      ta.addEventListener('input', () => pintar(el));
      pintar(el);
      const bm = $('[data-mic]', el); if (!bm) { setTimeout(() => ta.focus(), 80); return; }
      const oido = $('[data-oido]', el);
      const estado = (on) => { oyendo = on; bm.classList.toggle('oye', on); $('span', bm).textContent = on ? 'Te escucho… toca para terminar' : 'Toca y habla'; };
      bm.addEventListener('click', () => {
        if (oyendo) { parar(); return; }
        try {
          rec = new SR(); rec.lang = 'es-MX'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
          rec.onresult = (ev) => {
            let fin = '', medio = '';
            for (let i = ev.resultIndex; i < ev.results.length; i++) { const x = ev.results[i][0].transcript; if (ev.results[i].isFinal) fin += x; else medio += x; }
            oido.textContent = medio;
            if (fin) { ta.value = (ta.value.trim() ? ta.value.trim() + ' ' : '') + fin.trim(); oido.textContent = ''; pintar(el); }
          };
          rec.onerror = (ev) => { oido.textContent = ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'Permite el micrófono para ARCAPAY o usa el del teclado.' : ev.error === 'no-speech' ? 'No te escuché. Toca otra vez y habla.' : 'No se pudo usar el micrófono. Usa el del teclado.'; };
          rec.onend = () => estado(false);
          rec.start(); estado(true);
        } catch (e) { estado(false); oido.textContent = 'No se pudo usar el micrófono. Usa el del teclado.'; }
      });
    },
    onClose: parar
  });
}
const cualEncargo = (actual) => (v160() ? `<div class="seg" data-que role="radiogroup" aria-label="¿Qué quieres encargar?">
    <label><input type="radio" name="que" value="pago" ${actual === 'pago' ? 'checked' : ''}><span>Un pago</span></label>
    <label><input type="radio" name="que" value="tarea" ${actual === 'tarea' ? 'checked' : ''}><span>Una tarea</span></label>${v1270() ? `
    <label><input type="radio" name="que" value="nomina" ${actual === 'nomina' ? 'checked' : ''}><span>Una nómina</span></label>` : ''}</div>` : '');
function enlazarCualEncargo(el, cerrar, actual) {
  $$('[name=que]', el).forEach((x) => x.addEventListener('change', () => {
    if (!x.checked || x.value === actual) return;
    cambiarEncargo(el, cerrar, x.value);
  }));
}

function cambiarEncargo(el, cerrar, a, extra) {
  const v = (k) => { const c = $(`[name=${k}]`, el); return c ? c.value : ''; };
  const pre = Object.assign({ area_id: v('area_id'), nombre: v('nombre').trim(), proxima: v('proxima'), responsable_id: v('responsable_id'), notas: v('notas').trim(), frecuencia: v('frecuencia') }, extra || {});
  const hs = $('[name=horario]', el) ? v('horario') : (v('hora') ? 'exacta' : '');
  if (hs && v('hora')) { pre.hora = v('hora'); if (hs === 'rango' && v('hora_fin')) pre.hora_fin = v('hora_fin'); }
  const lb = $('[data-lst]', el); 
  if (lb && lb.listaCruda) { const l = lb.listaCruda(); if (l.length) pre.lista = l; }
  cerrar();
  if (a === 'tarea') formTarea(null, pre); else if (a === 'nomina') formNomina(null, pre); else formPago(null, pre);
}

async function vEfectivo() {
  if (!can('admin') || !v1130()) return go('#/inicio', true);
  const ok = guard();
  view(`<header class="ph"><div><h1>Efectivo</h1><p class="sub">El efectivo que le das a tu equipo para pagar. Lo que pagan en efectivo se descuenta solo.</p></div></header>
    <div id="efe"><div class="skel h200"></div></div>`);
  let R;
  try { R = await api('efectivo.list', {}); } catch (e) { if (ok()) $('#efe').innerHTML = `<section class="card">${empty(e.message, 'alert')}</section>`; return; }
  if (!ok()) return;
  const con = R.personas.filter((p) => p.tiene), otros = R.personas.filter((p) => !p.tiene && p.activo);
  $('#efe').innerHTML = `${con.length ? `<div class="efe-grid">${con.map((p) => `<section class="card efe-p">
      <div class="card-h"><h3>${esc(p.nombre)}</h3><button type="button" class="link" data-efe-ver="${esc(p.id)}">Movimientos</button></div>
      <p class="fondo-big${p.saldo < 0 ? ' neg' : ''}">${esc(money(Math.max(0, p.saldo), 'MXN'))}</p><p class="hint" style="margin:0 0 12px">${esc(fondoSub(p.saldo, true, p.nombre))}</p>
      <div class="row-btns"><button type="button" class="btn sm primary" data-efe="entrega" data-u="${esc(p.id)}">${ic('plus')}Le di efectivo</button>
        <button type="button" class="btn sm" data-efe="devolucion" data-u="${esc(p.id)}"${p.saldo > 0 ? '' : ' disabled'}>Me regresó</button>
        <button type="button" class="btn sm ghost" data-efe="ajuste" data-u="${esc(p.id)}">Ajustar</button></div></section>`).join('')}</div>`
    : `<section class="card">${empty('Aún no le has dado efectivo a nadie. Cuando le des, anótalo aquí: cada pago que registre en efectivo se descuenta solo y ve cuánto le queda.', 'billete')}</section>`}
    ${otros.length ? `<section class="card"><div class="card-h"><h3>${con.length ? 'Darle efectivo a alguien más' : 'Darle efectivo a alguien'}</h3></div>
      <div class="efe-otro"><label class="fld" style="margin:0"><span>¿A quién?</span><select id="efeQuien">${opts(otros.map((p) => ({ value: p.id, label: p.nombre })), '', 'Elige…')}</select></label>
      <button type="button" class="btn primary" id="bEfeOtro">${ic('plus')}Le di efectivo</button></div></section>` : ''}`;
  const persona = (id) => R.personas.find((p) => p.id === id);
  $$('[data-efe]', $('#efe')).forEach((b) => b.addEventListener('click', () => modalMovEfectivo(b.dataset.efe, persona(b.dataset.u))));
  $$('[data-efe-ver]', $('#efe')).forEach((b) => b.addEventListener('click', () => modalMovsEfectivo(persona(b.dataset.efeVer))));
  const bo = $('#bEfeOtro');
  if (bo) bo.addEventListener('click', () => { const id = $('#efeQuien').value; if (!id) { $('#efeQuien').focus(); toast('Elige a quién le diste', 'err'); return; } modalMovEfectivo('entrega', persona(id)); });
}

function modalMovEfectivo(tipo, p) {
  const titulo = { entrega: `Le di efectivo a ${p.nombre}`, devolucion: `${p.nombre} me regresó`, ajuste: `Ajustar el efectivo de ${p.nombre}` }[tipo];
  modal({
    title: titulo,
    body: `${tipo === 'ajuste' ? `<p class="hint" style="margin:0 0 12px">Para que coincida con lo que tiene ahora. En la app: ${esc(money(p.saldo, 'MXN'))}.</p>` : ''}
      <div class="grid2 stack"><label class="fld"><span>${tipo === 'ajuste' ? 'Ajuste (en negativo si falta) *' : '¿Cuánto? *'}</span><input name="monto" inputmode="${tipo === 'ajuste' ? 'text' : 'decimal'}" placeholder="0.00" value="${tipo === 'devolucion' && p.saldo > 0 ? esc(fmtMonto(p.saldo)) : ''}"></label>
        <label class="fld"><span>Fecha</span><input type="date" name="fecha" value="${today()}"></label></div>
      <label class="fld"><span>${tipo === 'ajuste' ? 'Nota: ¿por qué el ajuste? *' : 'Nota (opcional)'}</span><input name="nota" maxlength="200" placeholder="${tipo === 'entrega' ? 'Para la despensa, para la semana…' : tipo === 'devolucion' ? 'El cambio de la despensa…' : 'Faltaron al contar…'}"></label>
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: tipo === 'entrega' ? 'Anotar lo que le di' : tipo === 'devolucion' ? 'Anotar lo que me regresó' : 'Anotar el ajuste', cls: 'primary', onClick: async (el) => {
      const raw = $('[name=monto]', el).value.trim(), neg = tipo === 'ajuste' && /^\s*-/.test(raw);
      const monto = parseMonto(raw.replace(/^\s*-/, '')) * (neg ? -1 : 1);
      if (!monto) { $('[name=monto]', el).focus(); throw new Error('Escribe cuánto'); }
      const r = await api('efectivo.mover', { usuario_id: p.id, tipo, monto, fecha: $('[name=fecha]', el).value, nota: $('[name=nota]', el).value.trim() });
      toastS('listo', r.saldo >= 0 ? `Listo. ${p.nombre} tiene ${money(r.saldo, 'MXN')}` : `Listo. ${p.nombre} puso ${money(-r.saldo, 'MXN')} de su bolsa`);
      router();
    } }],
    onMount: (el) => { const m = $('[name=monto]', el); m.focus(); m.addEventListener('blur', () => { const neg = /^\s*-/.test(m.value), n = parseMonto(m.value.replace(/^\s*-/, '')); m.value = n ? (neg ? '-' : '') + fmtMonto(n) : ''; }); }
  });
}

async function modalMovsEfectivo(p) {
  let cambio = false;
  const m = modal({ title: `Efectivo de ${p.nombre}`, body: '<div class="movs" data-movs><div class="skel h200"></div></div>', actions: [{ label: 'Cerrar', cls: 'primary' }], onClose: () => { if (cambio) router(); } });
  const caja = $('[data-movs]', m.el);
  const pintar = async () => {
    const r = await api('efectivo.list', { usuario_id: p.id });
    if (!caja.isConnected) return;
    const q = r.personas.find((x) => x.id === p.id) || p;
    caja.innerHTML = `<p class="fondo-big${q.saldo < 0 ? ' neg' : ''}" style="margin-top:0">${esc(money(Math.max(0, q.saldo), 'MXN'))}</p><p class="hint" style="margin:0 0 10px">${esc(fondoSub(q.saldo, true, p.nombre))}</p>
      ${(r.movimientos || []).map((x) => movFila(x, true)).join('') || empty('Aún no hay movimientos', 'billete')}`;
    $$('[data-mov-quitar]', caja).forEach((b) => b.addEventListener('click', async () => {
      if (!(await confirmar('Quitar movimiento', 'Se quita este movimiento y el saldo se recalcula.', 'Quitar', true))) return;
      try { await api('efectivo.borrar', { id: b.dataset.movQuitar }); cambio = true; await pintar(); } catch (e) { toast(e.message, 'err'); }
    }));
  };
  try { await pintar(); } catch (e) { caja.innerHTML = empty(e.message, 'alert'); }
}


function enlazarHorario(el) {
  const sel = $('[name=horario]', el), horas = $('[data-horas]', el), fin = $('[data-hfin]', el), hl = $('[data-hl]', el);
  sel.addEventListener('change', () => {
    const hs = sel.value;
    horas.hidden = !hs; fin.hidden = hs !== 'rango'; hl.textContent = hs === 'rango' ? 'Desde' : 'Hora';
    if (hs) { const h = $('[name=hora]', el); if (!h.value) h.focus(); }
  });
  const bv = $('[data-add-vuelo]', el), caja = $('[data-vuelo-box]', el), inp = $('[name=vuelo]', el);
  if (!bv) return; 
  bv.addEventListener('click', () => { caja.hidden = false; bv.hidden = true; inp.focus(); });
  inp.addEventListener('blur', () => { inp.value = inp.value.toUpperCase().replace(/\s+/g, ' ').trim(); });
}

const vuHora = (s, fecha) => !s ? '' : `${horaTxt(s.slice(11, 16)).replace(/ /g, '\u00a0')}${s.slice(0, 10) !== fecha ? ` del ${fdate(s.slice(0, 10))}` : ''}`;

function vuLado(l, fecha, llega) {
  const t = [l.terminal ? `Terminal <b>${esc(l.terminal)}</b>` : '', l.puerta ? `Puerta <b>${esc(l.puerta)}</b>` : '', llega && l.banda ? `Banda <b>${esc(l.banda)}</b>` : ''].filter(Boolean).join(' · ');
  const cuando = l.real ? `${llega ? 'Llegó' : 'Salió'} a las <b>${esc(vuHora(l.real, fecha))}</b>${l.prog && l.prog !== l.real ? ` <span class="muted">(programada ${esc(vuHora(l.prog, fecha))})</span>` : ''}`
    : l.est && l.est !== l.prog ? `${llega ? 'Llega' : 'Sale'} a las <b>${esc(vuHora(l.est, fecha))}</b> <span class="muted">(programada ${esc(vuHora(l.prog, fecha))})</span>`
      : l.prog ? `${llega ? 'Llega' : 'Sale'} a las <b>${esc(vuHora(l.prog, fecha))}</b>` : '';
  return `<div class="vu-l"><small>${llega ? 'Llega a' : 'Sale de'}</small><p class="vu-c"><b>${esc(l.codigo || '—')}</b> ${esc(l.ciudad || '')}</p>
    ${t ? `<p class="vu-t">${t}</p>` : '<p class="vu-t muted">Terminal y puerta: aún sin dato</p>'}${cuando ? `<p class="vu-h">${cuando}</p>` : ''}</div>`;
}

function modalVuelo(x) {
  const v = vueloBonito(x.vuelo), con = !!(S.cat.config && S.cat.config.vuelos);
  const google = `https:\u002F/www.google.com/search?q=${encodeURIComponent('vuelo ' + v)}`;
  const sinLlave = `<p style="margin:0 0 6px">Ábrelo en Google para ver si viene a tiempo, la terminal y la puerta.</p>${can('admin') ? '<p class="hint">Para verlo aquí mismo, pon tu llave de FlightAware en Administración › Configuración.</p>' : ''}`;
  const pintar = (r) => {
    if (r.pronto) return `<p style="margin:0">El estado del vuelo se puede ver desde 2 días antes. Mientras, ábrelo en Google.</p>`;
    if (r.viejo) return `<p style="margin:0">Ese vuelo ya pasó.</p>`;
    if (!r.encontrado) return `<p style="margin:0">No encontré el vuelo ${esc(v)} del ${esc(fdate(x.fecha))}. Revisa el número en el pase de abordar o ábrelo en Google.</p>`;
    const cls = r.cancelado || r.desviado ? 'mal' : /tarde|Retrasado/.test(r.estado) ? 'tarde' : /Aterrizó|Llegó/.test(r.estado) ? 'bien' : '';
    return `<p class="vu-est ${cls}" role="status">${esc(r.estado)}</p>
      <div class="vu-ruta">${vuLado(r.sale, x.fecha, false)}<div class="vu-bar" aria-hidden="true" style="--p:${Math.max(0, Math.min(100, +r.progreso || 0))}%"><i></i>${ic('avion')}</div>${vuLado(r.llega, x.fecha, true)}</div>
      <p class="hint" style="margin:10px 0 0">Consultado a las ${esc(horaDe(r.consultado))} (FlightAware). Puede cambiar: revísalo otra vez antes de salir.</p>`;
  };
  let caja = null;
  const cargar = async () => {
    caja.innerHTML = '<p class="hint lst-esp"><span class="spin"></span> Consultando el vuelo…</p>';
    try { caja.innerHTML = pintar(await api('vuelo.estado', { id: x.id })); }
    catch (e) { caja.innerHTML = e.code === 412 ? sinLlave : `<p class="err" style="margin:0">${esc(e.message)}</p>`; }
  };
  const m = modal({
    title: `Vuelo ${v}`,
    body: `${x.concepto ? `<p class="muted" style="margin:0 0 10px;font-size:13px">${esc(x.concepto)} · ${esc(fdate(x.fecha))}${x.hora ? ` · <span style="white-space:nowrap">${esc(horario(x))}</span>` : ''}</p>` : ''}
      <div data-vu>${con ? '' : sinLlave}</div>
      <p style="margin:14px 0 0"><a class="btn sm" href="${esc(google)}" target="_blank" rel="noopener noreferrer">${ic('external')}Ver en Google</a></p>`,
    actions: [{ label: 'Cerrar', cls: con ? 'ghost' : 'primary' }, con ? { label: 'Actualizar', cls: 'primary', onClick: async () => { await cargar(); return false; } } : null].filter(Boolean)
  });
  caja = $('[data-vu]', m.el);
  if (con) cargar();
}


const UNIDADES_DEF = ['pza', 'kg', 'g', 'L', 'ml', 'paquete', 'caja', 'bolsa', 'lata', 'botella', 'frasco', 'manojo'];
const normProd = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();

const FOTOS = new Map();
async function cargarFotos(ids) {
  const faltan = [...new Set(ids)].filter((id) => id && !FOTOS.has(id)).slice(0, 100);
  if (!faltan.length) return;
  try { const r = await api('productos.fotos', { ids: faltan }); faltan.forEach((id) => FOTOS.set(id, (r.fotos && r.fotos[id]) || '')); }
  catch (e) {  }
}
function pintarFotos(root) {
  $$('img[data-foto]', root).forEach((im) => { const u = FOTOS.get(im.dataset.foto); if (u && im.getAttribute('src') !== u) { im.src = u; im.hidden = false; } });
}
const fotoProd = (it, cls) => `<span class="lst-f ${cls || ''}" aria-hidden="true"><b>${esc(String(it.nombre || '?').trim().charAt(0).toUpperCase())}</b>${it.foto ? `<img data-foto="${esc(it.p)}" alt="" hidden>` : ''}</span>`;

function listaBox() {
  const brave = !!(S.cat.config && S.cat.config.brave);
  return `<div class="fld lst" data-lst><span>Lista de compras <span class="muted" style="font-weight:400">(opcional)</span></span>
    <input type="hidden" data-lst-marca>
    <ul class="lst-items" data-lst-items hidden></ul>
    <p class="hint lst-est" data-lst-est hidden></p>
    <div class="lst-add"><input type="search" data-lst-q maxlength="80" autocomplete="off" autocapitalize="sentences" enterkeyhint="${brave ? 'search' : 'done'}"
        placeholder="${brave ? 'Busca: yogurt griego, leche…' : 'Escribe: yogurt griego, leche…'}" aria-label="Agregar un producto a la lista">
      ${brave ? `<button type="button" class="btn sm" data-lst-buscar>${ic('search')}Buscar</button>` : ''}</div>
    <div class="lst-res" data-lst-res aria-live="polite"></div>
    ${!brave && can('admin') ? '<p class="hint">Para buscar productos con foto en la web, pon tu llave de Brave Search en Administración › Configuración.</p>' : ''}
  </div>`;
}

function listaEditor(el, inicial, opc) {
  const precios = !!(opc && opc.precios); 
  const box = $('[data-lst]', el);
  if (!box) return null;
  const ul = $('[data-lst-items]', box), q = $('[data-lst-q]', box), res = $('[data-lst-res]', box), bBus = $('[data-lst-buscar]', box);
  const unidades = S.cat.unidades && S.cat.unidades.length ? S.cat.unidades : UNIDADES_DEF;
  const brave = !!(S.cat.config && S.cat.config.brave);
  const prPorId = (id) => { const pr = (S.cat.productos || []).find((y) => y.id === id); return pr ? +pr.precio || 0 : 0; };
  const items = (Array.isArray(inicial) ? inicial : []).filter((x) => x && x.p).map((x) => ({ p: x.p, nombre: x.nombre, c: Number(x.c) || 1, u: x.u || 'pza', foto: !!x.foto, pr: x.pr !== undefined ? +x.pr || 0 : prPorId(x.p) }));
  let web = null, eligiendo = null, buscando = 0;
  
  const tocado = () => $('[data-lst-marca]', box).dispatchEvent(new Event('input', { bubbles: true }));
  const pintar = () => {
    ul.innerHTML = items.map((it, i) => `<li class="lst-it" data-i="${i}">${fotoProd(it)}<span class="lst-n">${esc(it.nombre)}${precios ? `<button type="button" class="lst-pr${importeIt(it) ? '' : ' sin'}" data-precio aria-label="${importeIt(it) ? `Precio aproximado de ${esc(it.nombre)}: ${money(importeIt(it), 'MXN')}. Cambiarlo` : `Poner el precio aproximado de ${esc(it.nombre)}`}">${importeIt(it) ? `≈ ${money(importeIt(it), 'MXN')}` : 'Poner precio'}${ic('edit')}</button>` : ''}</span>
      <span class="lst-c"><input data-c inputmode="decimal" maxlength="8" value="${esc(fmtCant(it.c))}" aria-label="Cantidad de ${esc(it.nombre)}">
        <select data-u aria-label="Unidad de ${esc(it.nombre)}">${unidades.map((u) => `<option value="${esc(u)}"${u === it.u ? ' selected' : ''}>${esc(u)}</option>`).join('')}</select></span>
      <button type="button" class="icon-btn lst-x" data-quitar aria-label="Quitar ${esc(it.nombre)} de la lista">${ic('x')}</button></li>`).join('');
    ul.hidden = !items.length;
    const est = $('[data-lst-est]', box), e = estLista(items);
    if (est) { est.hidden = !precios || !items.length; est.innerHTML = e.aprox > 0 ? `Aprox. <b>${money(e.aprox, 'MXN')}</b>${e.sin ? ` · ${plural(e.sin, 'producto')} sin precio` : ''}` : 'Toca <b>Poner precio</b> en cada producto para calcular el presupuesto.'; }
    const conFoto = items.filter((x) => x.foto).map((x) => x.p);
    pintarFotos(ul);
    if (conFoto.some((id) => !FOTOS.has(id))) cargarFotos(conFoto).then(() => pintarFotos(ul));
  };
  const agregar = (pr) => {
    const ya = items.findIndex((x) => x.p === pr.id);
    if (ya >= 0) { toast(`${pr.nombre} ya está en la lista`); }
    else { items.push({ p: pr.id, nombre: pr.nombre, c: 1, u: 'pza', foto: !!pr.foto, pr: +pr.precio || 0 }); pintar(); tocado(); }
    q.value = ''; web = null; eligiendo = null; resultados();
    const inp = $(`[data-i="${ya >= 0 ? ya : items.length - 1}"] [data-c]`, ul);
    if (inp) { inp.focus({ preventScroll: true }); inp.select(); inp.scrollIntoView({ block: 'nearest' }); }
  };
  const guardarProd = async (nombre, foto, pagina, btn) => {
    nombre = String(nombre || '').replace(/\s+/g, ' ').trim();
    if (nombre.length < 2) throw new Error('Escribe el nombre del producto');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span>'; }
    try {
      const r = await api('productos.guardar', foto ? { nombre, foto, pagina: pagina || '' } : { nombre });
      const pr = r.producto;
      const i = (S.cat.productos = S.cat.productos || []).findIndex((x) => x.id === pr.id);
      if (i >= 0) S.cat.productos[i] = pr; else S.cat.productos.push(pr);
      if (pr.foto && foto && !FOTOS.get(pr.id)) FOTOS.set(pr.id, foto); 
      agregar(pr);
    } finally { if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = 'Agregar a la lista'; } }
  };
  
  const resultados = () => {
    const t = q.value.trim(), n = normProd(t);
    if (eligiendo) {
      const r = eligiendo;
      res.innerHTML = `<div class="lst-conf"><img src="${esc(r.foto)}" alt="" referrerpolicy="no-referrer">
        <label class="fld" style="margin:0"><span>Nombre del producto</span><input data-cn maxlength="120"${MAY()} value="${esc(r.nombre)}"></label>
        <p class="hint" style="margin:0">${esc(r.fuente || '')}${r.fuente ? ' · ' : ''}Corrige el nombre si hace falta: así lo verá quien compra.</p>
        <p class="err" data-cerr></p>
        <div class="actions"><button type="button" class="btn sm ghost" data-volver>Volver</button><button type="button" class="btn sm primary" data-cok>Agregar a la lista</button></div></div>`;
      return;
    }
    if (!n) { res.innerHTML = ''; return; }
    const usados = new Set(items.map((x) => x.p)), palabras = n.split(' ');
    const loc = (S.cat.productos || []).filter((x) => !usados.has(x.id) && palabras.every((w) => normProd(x.nombre).includes(w))).slice(0, 6);
    const exacto = (S.cat.productos || []).some((x) => normProd(x.nombre) === n);
    let h = '';
    if (loc.length) h += `<p class="lst-tit">Ya los tienes</p><div class="lst-loc">${loc.map((x) => `<button type="button" class="lst-chip" data-loc="${esc(x.id)}">${fotoProd({ p: x.id, nombre: x.nombre, foto: x.foto }, 'sm')}<span>${esc(x.nombre)}</span>${ic('plus')}</button>`).join('')}</div>`;
    if (web) {
      if (web.cargando) h += `<p class="hint lst-esp"><span class="spin"></span> Buscando «${esc(web.q)}» en la web…</p>`;
      else if (web.error) h += `<p class="err" style="margin:8px 0 0">${esc(web.error)}</p>`;
      else if (!web.resultados.length) h += `<p class="hint">No encontré fotos de «${esc(web.q)}». Prueba con otras palabras o agrégalo sin foto.</p>`;
      else h += `${web.corregido ? `<p class="hint" style="margin:8px 0 0">Busqué «${esc(web.corregido)}».</p>` : ''}<p class="lst-tit">En la web · toca el producto correcto</p>
        <div class="lst-web">${web.resultados.map((r, i) => `<button type="button" class="lst-wi" data-web="${i}"><img src="${esc(r.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${esc(r.nombre)}</span><small>${esc(r.fuente || '')}</small></button>`).join('')}</div>`;
    } else if (brave && t.length >= 2) h += `<p class="hint" style="margin:8px 0 0">Toca <b>Buscar</b> para ver fotos y nombres exactos de la web.</p>`;
    if (!exacto && t.length >= 2) h += `<button type="button" class="btn sm ghost lst-sin" data-sinfoto>${ic('plus')}Agregar «${esc(t)}»${brave ? ' sin foto' : ''}</button>`;
    res.innerHTML = h;
  };
  const buscarWeb = async () => {
    const t = q.value.replace(/\s+/g, ' ').trim();
    if (t.length < 2) { q.focus(); return; }
    const yo = ++buscando;
    eligiendo = null; web = { q: t, cargando: true }; resultados();
    try { const r = await api('productos.buscar', { q: t }); if (yo === buscando) web = { q: t, corregido: r.corregido || '', resultados: r.resultados || [] }; }
    catch (e) { if (yo === buscando) web = { q: t, error: e.message }; }
    if (yo === buscando && q.value.replace(/\s+/g, ' ').trim() === t) resultados();
  };
  q.addEventListener('input', () => { if (web && !web.cargando) web = null; eligiendo = null; resultados(); });
  q.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    if (brave) return buscarWeb();
    const n = normProd(q.value), hit = (S.cat.productos || []).find((x) => normProd(x.nombre) === n);
    if (hit) agregar(hit); else if (n.length >= 2) guardarProd(q.value).catch((e) => { res.insertAdjacentHTML('beforeend', `<p class="err">${esc(e.message)}</p>`); });
  });
  if (bBus) bBus.addEventListener('click', buscarWeb);
  res.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.loc) { const pr = (S.cat.productos || []).find((x) => x.id === b.dataset.loc); if (pr) agregar(pr); }
      else if (b.dataset.web) { eligiendo = web.resultados[+b.dataset.web]; resultados(); const cn = $('[data-cn]', res); if (cn) cn.focus({ preventScroll: true }); res.scrollIntoView({ block: 'nearest' }); }
      else if (b.hasAttribute('data-volver')) { eligiendo = null; resultados(); }
      else if (b.hasAttribute('data-cok')) await guardarProd($('[data-cn]', res).value, eligiendo.foto, eligiendo.pagina, b);
      else if (b.hasAttribute('data-sinfoto')) await guardarProd(q.value, '', '', null);
    } catch (e) { const er = $('[data-cerr]', res); if (er) er.textContent = e.message; else toast(e.message, 'err'); }
  });
  res.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.matches('[data-cn]')) { ev.preventDefault(); const b = $('[data-cok]', res); if (b && !b.disabled) b.click(); } });
  ul.addEventListener('click', (ev) => {
    const bp = ev.target.closest('[data-precio]');
    if (bp) { 
      const it = items[+bp.closest('[data-i]').dataset.i];
      if (it) modalPrecio(it, '', (r) => { items.forEach((i) => { if (i.p === it.p) i.pr = r.producto.precio; }); pintar(); tocado(); });
      return;
    }
    const b = ev.target.closest('[data-quitar]');
    if (!b) return;
    const i = +b.closest('[data-i]').dataset.i;
    items.splice(i, 1); pintar(); tocado();
    resultados();
  });
  ul.addEventListener('change', (ev) => {
    const li = ev.target.closest('[data-i]');
    if (!li) return;
    const it = items[+li.dataset.i];
    if (ev.target.matches('[data-u]')) it.u = ev.target.value;
    if (ev.target.matches('[data-c]')) { const c = parseFloat(String(ev.target.value).replace(',', '.')); if (c > 0 && c <= 9999) { it.c = Math.round(c * 1000) / 1000; ev.target.value = fmtCant(it.c); } }
    if (precios) pintar();
    tocado();
  });
  pintar();
  box.listaCruda = () => items.map((it) => Object.assign({}, it));
  const agregarNombres = (lista) => {
    const faltan = [];
    (lista || []).forEach((x) => {
      const n = normProd(x.nombre); if (n.length < 2) return;
      const ps = S.cat.productos || [], pal = n.split(' ');
      const pr = ps.find((y) => normProd(y.nombre) === n) || ps.find((y) => pal.every((w) => normProd(y.nombre).includes(w)));
      if (!pr) { faltan.push(String(x.nombre).slice(0, 60)); return; }
      const c = +x.cantidad > 0 && +x.cantidad < 10000 ? Math.round(+x.cantidad * 1000) / 1000 : 1, u = unidades.includes(x.unidad) ? x.unidad : 'pza';
      const ya = items.find((y) => y.p === pr.id);
      if (ya) { ya.c = c; ya.u = u; } else items.push({ p: pr.id, nombre: pr.nombre, c, u, foto: !!pr.foto, pr: +pr.precio || 0 });
    });
    pintar(); tocado();
    if (faltan.length) {
      q.value = faltan[0]; resultados();
      res.insertAdjacentHTML('afterbegin', `<p class="hint lst-dic">${faltan.length === 1 ? 'Este producto no está en tu catálogo' : 'Estos productos no están en tu catálogo'}: <b>${esc(faltan.join(', '))}</b>. Agrégalo${faltan.length === 1 ? '' : 's'} aquí abajo.</p>`);
    }
    setTimeout(() => box.scrollIntoView({ block: 'center' }), 120);
  };
  return {
    agregarNombres,
    cuantos: () => items.length,
    estimado: () => estLista(items),
    items: () => items.map((it, i) => {
      const inp = $(`[data-i="${i}"] [data-c]`, ul), c = parseFloat(String(inp ? inp.value : it.c).replace(',', '.'));
      if (!(c > 0) || c > 9999) { if (inp) inp.focus(); throw new Error(`Revisa la cantidad de «${it.nombre}»`); }
      return { p: it.p, c: Math.round(c * 1000) / 1000, u: it.u };
    })
  };
}

function modalLista(x) {
  const tarea = esTarea(x), puede = !!x.puede_pagar || can('asistente');
  
  
  const encarga = v1140() && can('asistente');
  let lista = SALIDA.conMarcas(x, x.lista || []).map((i) => Object.assign({}, i)), cola = Promise.resolve();
  
  const conPrecios = v1160() && !tarea;
  let info = x.presupuesto_info || null;
  const topeLocal = () => {
    if (!info) return +x.presupuesto || 0;
    if (info.ajuste > 0) return +info.ajuste;
    if (info.auto) { const c = calcPres(estLista(lista).aprox); if (c > 0) return c; }
    return +info.fijo || 0;
  };
  const presHtml = () => {
    const e = estLista(lista), tope = topeLocal(), partes = [];
    if (e.aprox > 0) partes.push(`Aprox. <b>${money(e.aprox, 'MXN')}</b>`);
    if (tope > 0) partes.push(`Presupuesto <b>${money(tope, 'MXN')}</b>${info && info.ajuste > 0 ? ' <small>(ajustado esta vez)</small>' : info && info.auto && calcPres(e.aprox) === tope ? ` <small>(+${margenLista()} %)</small>` : ''}`);
    if (encarga && e.sin) partes.push(`<span class="lst-sinp">${plural(e.sin, 'producto')} sin precio</span>`);
    return partes.join(' · ') + (encarga && info ? `${partes.length ? ' ' : ''}<button type="button" class="link" data-ajustar>Ajustar presupuesto</button>` : '');
  };
  const pintarPres = () => { const el = $('[data-pres]', m.el); if (el) { el.innerHTML = presHtml(); el.hidden = !el.innerHTML; } };
  const precioHtml = (it) => {
    if (!conPrecios) return '';
    const imp = importeIt(it);
    if (encarga) return `<button type="button" class="lst-pr${imp ? '' : ' sin'}" data-precio aria-label="${imp ? `Precio aproximado de ${esc(it.nombre)}: ${money(imp, 'MXN')}. Cambiarlo` : `Poner el precio aproximado de ${esc(it.nombre)}`}">${imp ? `≈ ${money(imp, 'MXN')}` : 'Poner precio'}${ic('edit')}</button>`;
    return imp ? `<small class="lst-prx">≈ ${money(imp, 'MXN')}</small>` : '';
  };
  const prog = () => {
    const va = vaLista(lista), ok = va.filter((i) => i.estado === 'ok').length, no = va.filter((i) => i.estado === 'no').length, fuera = lista.length - va.length;
    const extra = encarga && fuera ? ` · ${fuera} no ${fuera === 1 ? 'va' : 'van'} esta vez` : '';
    return (ok + no === va.length ? `Lista completa: ${ok} de ${va.length} comprados` : `${ok} de ${va.length} comprados`) + (no ? ` · ${no} no había` : '') + extra;
  };
  const fila = (it) => {
    const fuera = it.estado === 'fuera';
    return `<li class="lst-v ${it.estado ? 'e-' + it.estado : ''}${encarga ? ' con-va' : ''}" data-p="${esc(it.p)}">${encarga ? `<label class="lst-va" title="Esta vez"><input type="checkbox" data-va ${fuera ? '' : 'checked'} aria-label="${esc(it.nombre)}: va esta vez"><span>Esta vez</span></label>` : ''}${fotoProd(it, 'big')}
    <span class="lst-n"><b>${esc(it.nombre)}</b><small>${esc(cantTxt(it.c, it.u))}${it.estado === 'no' ? ' · No había' : fuera ? ' · No va esta vez' : ''}</small>${precioHtml(it)}</span>
    ${puede && !fuera ? `<span class="lst-b"><button type="button" class="btn sm lst-ok" data-m="ok" aria-pressed="${it.estado === 'ok'}">${ic('check')}Comprado</button>
      <button type="button" class="btn sm lst-no" data-m="no" aria-pressed="${it.estado === 'no'}">No había</button></span>` : ''}</li>`;
  };
  const acciones = [{ label: 'Cerrar', cls: 'ghost' }];
  if (x.puede_pagar && tarea) acciones.push({ label: 'Marcar hecha', cls: 'primary', onClick: async () => { await cola; setTimeout(() => modalHecha(x), 0); } });
  else if (x.puede_pagar && !esperaMonto(x)) acciones.push({ label: sobreOculto(x) ? 'Registrar entrega' : 'Registrar pago', cls: 'primary', onClick: async () => { await cola; x.presupuesto_info = info; if (info) x.presupuesto = topeLocal(); setTimeout(() => modalPagar(x), 0); } });
  const m = modal({
    title: x.concepto || 'Lista de compras',
    body: `<p class="lst-prog" data-prog role="status">${esc(prog())}</p>
      <p class="lst-cola" data-cola role="status" hidden></p>
      ${conPrecios ? '<p class="lst-pres" data-pres hidden></p>' : ''}
      <ul class="lst-ver" data-ver>${lista.map(fila).join('')}</ul>
      ${encarga ? `<p class="hint">Quita la palomita de <b>Esta vez</b> a lo que no se necesita: a quien compra ya no le aparece. La próxima vez la lista vuelve completa.</p>` : ''}
      ${puede ? `<p class="hint">Toca <b>Comprado</b> al echarlo al carrito. Lo que marques <b>No había</b> se anota solo al terminar, para que se sepa.</p>` : ''}`,
    actions: acciones,
    
    onClose: () => {
      x.lista = lista;
      x.presupuesto_info = info; if (info) x.presupuesto = topeLocal();
      
      $$('.ri-compra').forEach((row) => { if (PEND.get(row.dataset.k) === x) row.outerHTML = pendItem(x); });
      const va = vaLista(lista), n = va.filter((i) => i.estado).length;
      $$('[data-compras]').filter((b) => !b.closest('.ri-compra')).forEach((b) => { if (PEND.get(b.dataset.compras) === x) { b.innerHTML = `${ic('carrito')}${n}/${va.length}`; b.setAttribute('aria-label', `Lista de compras: ${n} de ${va.length} marcados`); } });
    }
  });
  pintarPres();
  // Qué pasa con lo que se palomea sin señal. Se actualiza solo cuando se va mandando.
  const pintarCola = () => {
    const el = $('[data-cola]', m.el);
    if (!m.el.isConnected) { document.removeEventListener('salida', pintarCola); return; }
    if (!puede || !SALIDA.on()) return;
    const l = SALIDA.marcasDe(x.id).filter((e) => !SALIDA.curso.has(e.id)), mal = l.find((e) => e.estado === 'error');
    el.hidden = !l.length && !sinSenal();
    el.classList.toggle('mal', !!mal);
    el.innerHTML = `${ic(mal ? 'alert' : 'nube')}<span>${mal ? `Algo no se pudo mandar: ${esc(mal.error)} Revísalo en «Por enviar».` : l.length ? `${plural(l.length, 'marca')} por enviar. ${l.length === 1 ? 'Se guardó en ' + ESTE + ' y se manda sola' : 'Se guardaron en ' + ESTE + ' y se mandan solas'} al volver la señal.` : 'Sin señal. Sigue marcando: se guarda en ' + ESTE + ' y se manda solo.'}</span>`;
  };
  document.addEventListener('salida', pintarCola); pintarCola();
  const ul = $('[data-ver]', m.el);
  cargarFotos(lista.filter((i) => i.foto).map((i) => i.p)).then(() => pintarFotos(ul));
  pintarFotos(ul);
  
  
  let enVuelo = 0;
  const repintar = (pid) => { const it = lista.find((i) => i.p === pid), vivo = $(`[data-p="${CSS.escape(pid)}"]`, ul); if (it && vivo) { vivo.outerHTML = fila(it); pintarFotos(ul); } $('[data-prog]', m.el).textContent = prog(); pintarPres(); };
  const marcar = (pid, nuevo) => {
    const it = lista.find((i) => i.p === pid);
    if (!it) return;
    const antes = it.estado;
    it.estado = nuevo;
    repintar(pid);
    if (nuevo === 'ok' && navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {  } }
    enVuelo++;
    const env = marcaGuarda(x, pid, nuevo).then((r) => {
      enVuelo--;
      if (r && r.local) return;
      if (!enVuelo && r && Array.isArray(r.lista)) { lista = SALIDA.conMarcas(x, r.lista).map((i) => Object.assign({}, i)); if (r.presupuesto_info !== undefined) info = r.presupuesto_info; ul.innerHTML = lista.map(fila).join(''); pintarFotos(ul); $('[data-prog]', m.el).textContent = prog(); pintarPres(); }
    }).catch((e) => { enVuelo--; const v = lista.find((i) => i.p === pid); if (v && v.estado === nuevo) { v.estado = antes; repintar(pid); } toast(e.message, 'err'); });
    cola = Promise.all([cola, env]);
  };
  ul.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-m]');
    if (!b) return;
    const li = b.closest('[data-p]'), it = li && lista.find((i) => i.p === li.dataset.p);
    if (!it) return;
    marcar(it.p, it.estado === b.dataset.m ? '' : b.dataset.m);
  });
  
  ul.addEventListener('change', (ev) => {
    const c = ev.target.closest('[data-va]');
    if (!c) return;
    const li = c.closest('[data-p]');
    if (li) marcar(li.dataset.p, c.checked ? '' : 'fuera');
  });
  
  m.el.addEventListener('click', (ev) => {
    const bp = ev.target.closest('[data-precio]'), ba = ev.target.closest('[data-ajustar]');
    if (bp) {
      const li = bp.closest('[data-p]'), it = li && lista.find((i) => i.p === li.dataset.p);
      if (it) modalPrecio(it, x.id, (r) => { lista.forEach((i) => { if (i.p === it.p) i.pr = r.producto.precio; }); if (r.presupuesto_info !== undefined) info = r.presupuesto_info; repintar(it.p); });
    } else if (ba) {
      modalAjustePres(x, info, topeLocal(), estLista(lista), (r) => { if (r.presupuesto_info !== undefined) info = r.presupuesto_info; pintarPres(); });
    }
  });
}

function modalPrecio(it, recId, alGuardar) {
  const u = uPrecio(it.u), uTxt = { pza: 'pieza', L: 'litro', kg: 'kilo' }[u] || u;
  modal({
    title: 'Precio aproximado',
    body: `<p class="pg-t"><b>${esc(it.nombre)}</b><br><small class="muted">En la lista: ${esc(cantTxt(it.c, it.u))}</small></p>
      <label class="fld"><span>Precio aprox. por ${esc(uTxt)}</span><div class="money-in"><input name="precio" inputmode="decimal" placeholder="0.00" value="${+it.pr > 0 ? esc(fmtMonto(it.pr)) : ''}"><select disabled aria-label="Moneda"><option>MXN</option></select></div></label>
      <p class="hint">Con los precios se calcula el presupuesto de la lista. Si no lo sabes, déjalo vacío.</p><p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar precio', cls: 'primary', onClick: async (el) => {
      const pr = parseMonto($('[name=precio]', el).value);
      const r = await api('productos.precio', { id: it.p, precio: pr > 0 ? pr : 0, rec: recId || '' });
      const i = (S.cat.productos || []).findIndex((y) => y.id === it.p);
      if (i >= 0) S.cat.productos[i] = Object.assign({}, S.cat.productos[i], { precio: r.producto.precio });
      alGuardar(r);
    } }],
    onMount: (el) => {
      const inp = $('[name=precio]', el);
      setTimeout(() => { inp.focus(); inp.select(); }, 60);
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); $('.modal-f .primary', el).click(); } });
    }
  });
}

function modalAjustePres(x, info, tope, e, alGuardar) {
  const calc = info && info.auto ? calcPres(e.aprox) : 0, base = calc || (info ? +info.fijo || 0 : 0);
  const guardar = async (monto) => { const r = await api('lista.presupuesto', { id: x.id, monto }); x.presupuesto = r.presupuesto; x.presupuesto_info = r.presupuesto_info; alGuardar(r); };
  modal({
    title: 'Presupuesto de esta vez',
    body: `<p class="hint" style="margin:0 0 12px">${calc ? `Según la lista: aprox. ${money(e.aprox, 'MXN')} + ${margenLista()} % = <b>${money(calc, 'MXN')}</b>.` : base ? `El de siempre: <b>${money(base, 'MXN')}</b>.` : 'Todavía no hay precios para calcularlo.'}${e.sin ? ` ${e.sin === 1 ? 'Hay un producto' : `Hay ${e.sin} productos`} sin precio.` : ''}</p>
      <label class="fld"><span>Presupuesto de esta vez</span><div class="money-in"><input name="monto" inputmode="decimal" placeholder="0.00" value="${tope > 0 ? esc(fmtMonto(tope)) : ''}"><select disabled aria-label="Moneda"><option>MXN</option></select></div></label>
      <p class="hint">Solo para esta vez: al registrar el pago, la siguiente ${calc ? 'se vuelve a calcular con la lista' : 'vuelve al de siempre'}.</p><p class="err"></p>`,
    actions: [info && info.ajuste > 0 ? { label: calc ? 'Usar el calculado' : 'Usar el de siempre', onClick: async () => { await guardar(0); } } : null, '|', { label: 'Cancelar', cls: 'ghost' },
      { label: 'Guardar', cls: 'primary', onClick: async (el) => {
        const n = parseMonto($('[name=monto]', el).value);
        if (!(n > 0)) { $('[name=monto]', el).focus(); throw new Error('Escribe el presupuesto de esta vez'); }
        await guardar(n === base ? 0 : n);
      } }].filter(Boolean),
    onMount: (el) => { const inp = $('[name=monto]', el); setTimeout(() => { inp.focus(); inp.select(); }, 60); }
  });
}


const inicialNom = (n) => esc(String(n || '?').trim().charAt(0).toUpperCase());

function modalNomina(x) {
  const encarga = can('asistente'), paga = !!x.puede_pagar && x.activo !== false, mon = x.moneda || 'MXN';
  let l = (x.nomina || []).map((p) => Object.assign({}, p)), recientes = [], cambio = false, cola = Promise.resolve();
  const va = () => l.filter((p) => p.estado !== 'fuera');
  const progTxt = () => {
    const v = va(), pag = v.filter((p) => p.estado === 'pagado'), falta = v.filter((p) => !p.estado).reduce((t, p) => t + (+p.m || 0), 0), fuera = l.length - v.length;
    const base = !v.length ? 'Nadie va esta vez' : !pag.length ? `${plural(v.length, 'persona')} · ${money(v.reduce((t, p) => t + (+p.m || 0), 0), mon)}`
      : pag.length === v.length ? `Ya se le pagó a ${v.length === 1 ? 'la persona' : `las ${v.length} personas`}` : `Pagado a ${pag.length} de ${v.length} · faltan ${money(falta, mon)}`;
    return base + (encarga && fuera ? ` · ${fuera} no ${fuera === 1 ? 'va' : 'van'} esta vez` : '');
  };
  const fila = (p) => {
    const ent = entregaDe(x), fuera = p.estado === 'fuera', pagado = p.estado === 'pagado', cola1 = !pagado && !fuera && !!SALIDA.de(x, p.b), puede = paga && !pagado && !fuera && !cola1;
    const edita = encarga && dispersaOn() && x.tipo === 'rec' && x.activo !== false && !pagado && !fuera && !cola1;
    const sub = pagado ? `Pagado${+p.pagado !== +p.m ? ' ' + money(p.pagado, mon) : ''}${p.fecha && p.fecha !== today() ? ' el ' + fdate(p.fecha) : ''}`
      : fuera ? 'No va esta vez' : cola1 ? (ent && ent.local ? 'Transferencia por enviar' : 'Pagado en ' + ESTE + ', por enviar') : ent ? 'Falta marcarlo' : p.pago ? resumenCorto(p.pago) || 'Con datos para pagar' : 'Sin datos para pagar';
    return `<li class="lst-v nm-p${p.estado ? ' e-' + p.estado : ''}${encarga ? ' con-va' : ''}" data-b="${esc(p.b)}">
      ${encarga ? `<label class="lst-va" title="Esta vez"><input type="checkbox" data-va ${fuera ? '' : 'checked'}${pagado ? ' disabled' : ''} aria-label="${esc(p.nombre)}: va esta vez"><span>Esta vez</span></label>` : ''}
      <span class="lst-f big" aria-hidden="true">${pagado ? ic('check') : `<b>${inicialNom(p.nombre)}</b>`}</span>
      <span class="lst-n"><b>${esc(p.nombre)}</b><span class="nm-m">${esc(money(pagado ? p.pagado : p.m, mon))}${edita ? `<button type="button" class="link nm-mb" data-nm-monto aria-label="Cambiar el monto de ${esc(p.nombre)} solo esta vez">${ic('edit')}Cambiar</button>` : ''}</span>${p.normal && !pagado && !fuera ? `<small class="nm-aj">Solo esta vez · siempre ${esc(money(p.normal, mon))}</small>` : ''}<small${!pagado && !fuera && !ent && !p.pago ? ' class="warn"' : ''}>${esc(sub)}</small></span>
      <span class="lst-b">${!pagado && !fuera && !ent && p.pago ? `<button type="button" class="btn sm" data-nm-datos aria-expanded="false">${ic('copy')}Datos para pagar</button>` : ''}
        ${puede ? `<button type="button" class="btn sm${dispDe(x) ? '' : ' primary'}" data-nm-pagar>${ent ? 'Ya le pagó' : 'Pagar'}</button>` : ''}
        ${pagado && encarga && p.g ? `<button type="button" class="btn sm" data-nm-compartir aria-label="Compartir su comprobante con ${esc(p.nombre)}">${ic('send')}Compartir</button>` : ''}</span>
      ${!pagado && !fuera && p.pago ? `<div class="nm-d" hidden>${bloquePago(p.pago, { monto: p.m, moneda: mon }, true)}</div>` : ''}
    </li>`;
  };
  const recHtml = () => {
    const ya = new Set(l.map((p) => p.g).filter(Boolean)), antes = recientes.filter((g) => !ya.has(g.id));
    if (!antes.length) return '';
    return `<p class="lst-gh">Pagado antes · para compartir su comprobante</p><ul class="lst-g nm-ant">${antes.slice(0, 20).map((g) => `<li data-g="${esc(g.id)}">${ic(g.archivos ? 'clip' : 'check')}
      <b>${esc(g.nombre || '—')}</b><small>${esc(fdateS(g.fecha))} · ${esc(money(g.monto, g.moneda || mon))}</small>
      <button type="button" class="btn sm" data-nm-compartir aria-label="Compartir su comprobante con ${esc(g.nombre)}">${ic('send')}Compartir</button></li>`).join('')}</ul>`;
  };
  const acciones = [];
  if (encarga && x.tipo === 'rec') acciones.push({ label: 'Editar', onClick: async () => { const r = await recPorId(x.id); if (!r) throw new Error('No se pudo abrir esta nómina. Revisa tu internet e inténtalo otra vez.'); setTimeout(() => editarEncargo(r), 0); } }, '|');
  acciones.push({ label: 'Cerrar', cls: 'primary' });
  const m = modal({
    title: x.concepto || 'Nómina',
    body: `<p class="lst-prog" data-prog role="status"></p>
      ${dispersaOn() && x.tipo === 'rec' ? '<div data-disp></div>' : ''}
      <ul class="lst-ver nm-l" data-nm></ul>
      ${encarga ? '<p class="hint">Quita la palomita de <b>Esta vez</b> a quien no se le paga esta vez: a quien paga ya no le aparece. La siguiente vez la lista vuelve completa.</p>' : ''}
      ${paga ? '<p class="hint" data-nm-como></p>' : ''}
      ${encarga ? '<div data-nm-rec></div>' : ''}`,
    actions: acciones,
    onClose: () => { if (cambio) router(); }
  });
  const ul = $('[data-nm]', m.el), cajaRec = $('[data-nm-rec]', m.el);
  const pintar = () => { ul.innerHTML = l.map(fila).join('') || empty('Esta nómina no tiene personas', 'users'); $('[data-prog]', m.el).textContent = progTxt(); if (cajaRec) cajaRec.innerHTML = recHtml(); const c = $('[data-nm-como]', m.el);
    if (c) c.innerHTML = entregaDe(x) ? `Toca <b>Ya le pagó</b> en cada persona, o márcalas todas juntas. Con la última, la nómina queda lista.` : `Toca <b>Pagar</b> en cada persona${x.pide_comprobante ? ' y sube su comprobante' : ''}. Con la última, la nómina queda lista.`; };
  pintar();
  const cajaD = $('[data-disp]', m.el);
  let disp = null;
  const releer = () => api('nomina.ver', { id: x.id }).then((r) => { if (r && m.el.isConnected) { x.disp = r.disp || null; nueva(r); } }).catch(() => {});
  if (cajaD) Promise.resolve(montarDisp(cajaD, x, { personas: () => l, alCambiar: (r) => {
    cambio = true;
    if (r.recurrente) { m.close(); return; }
    pintar(); if (r.releer) releer();
  } })).then((d) => { disp = d; });
  
  api('nomina.ver', { id: x.id }).then((r) => {
    if (!m.el.isConnected || !r) return;
    if (r.es_nomina) l = (r.nomina || []).map((p) => Object.assign({}, p));
    recientes = r.recientes || [];
    const antes = JSON.stringify(x.disp || null); const de = JSON.stringify(l) !== JSON.stringify(x.nomina || []), otra = dispersaOn() && antes !== JSON.stringify(r.disp || null);
    x.nomina = l; if (otra) x.disp = r.disp || null;
    pintar(); if (disp && (de || otra)) disp.pinta();
  }).catch(() => {});
  const nueva = (r) => {
    cambio = true;
    if (Array.isArray(r.nomina)) l = r.nomina.map((p) => Object.assign({}, p));
    x.nomina = l;
    x.monto = va().filter((p) => !p.estado).reduce((t, p) => r2(t + (+p.m || 0)), 0);
    if (r.recurrente && r.recurrente.id) { m.close(); return; } 
    if (m.el.isConnected) { pintar(); if (disp) disp.pinta(); }
  };
  const compartir = async (gid, nombre, tel) => {
    const b = busy('Preparando el comprobante…');
    let r;
    try { r = await api('gastos.get', { id: gid }); } catch (e) { b.close(); toast(e.message, 'err'); return; }
    b.close();
    const montoG = money(r.gasto.monto, r.gasto.moneda || mon), fechaG = r.gasto.fecha ? fdate(r.gasto.fecha) : '';
    modalAvisar({ gasto: r.gasto, archivos: r.archivos, para: { nombre, telefono: tel || '' },
      texto: (con) => `${saludoHora()}, ${primerNom(nombre)}. ${con ? 'Te comparto el comprobante de tu pago' : 'Ya quedó tu pago'} por ${montoG}${fechaG ? ', hecho el ' + fechaG : ''}.` });
  };
  m.el.addEventListener('click', (ev) => {
    const li = ev.target.closest('[data-b]'), p = li && l.find((y) => y.b === li.dataset.b);
    const bd = ev.target.closest('[data-nm-datos]');
    if (bd && li) { const d = $('.nm-d', li); d.hidden = !d.hidden; bd.setAttribute('aria-expanded', String(!d.hidden)); return; }
    if (ev.target.closest('[data-nm-monto]') && p) { modalMontoNom(x, p, nueva); return; }
    if (ev.target.closest('[data-nm-pagar]') && p) {
      modalPagar(Object.assign({}, x, { nominaB: p.b, nominaNombre: p.nombre, concepto: `${x.concepto} · ${p.nombre}`, monto: p.m, proveedor_id: p.b, pago: p.pago || null,
        archivos: 0, lista: null, presupuesto: 0, oculto: false, comprobante_previo: false, alNominar: (r) => { nueva(r); if (entregaDe(x) && !(r && r.recurrente)) releer(); } }));
      return;
    }
    const bc = ev.target.closest('[data-nm-compartir]');
    if (bc) {
      if (p && p.g) compartir(p.g, p.nombre, p.tel);
      else { const gl = bc.closest('[data-g]'), g = gl && recientes.find((y) => y.id === gl.dataset.g); if (g) compartir(g.id, g.nombre, g.tel); }
    }
  });
  
  ul.addEventListener('change', (ev) => {
    const c = ev.target.closest('[data-va]'), li = c && c.closest('[data-b]'), p = li && l.find((y) => y.b === li.dataset.b);
    if (!p) return;
    const antes = p.estado;
    p.estado = c.checked ? '' : 'fuera';
    pintar();
    cola = cola.then(() => api('nomina.marcar', { id: x.id, b: p.b, estado: p.estado }).then(nueva).catch((e) => { const q = l.find((y) => y.b === p.b); if (q) q.estado = antes; pintar(); toast(e.message, 'err'); }));
  });
}

function modalPersonaNom(p, otros, alGuardar) {
  const prov = (t) => { t = String(t || '').trim().toLowerCase(); return t ? S.cat.proveedores.find((y) => String(y.nombre).toLowerCase() === t) || null : null; };
  const de = p ? (p.banca || (p.b && S.M.prov[p.b]) || p.pago || {}) : {};
  const telIni = p ? (p.tel !== undefined ? p.tel : '') : '';
  modal({
    title: p ? 'Cambiar persona' : 'Agregar persona',
    body: `<label class="fld"><span>¿Quién? *</span><input name="pn" list="dlProvNom" maxlength="120" autocomplete="off"${MAY()} placeholder="Nombre de la persona" value="${esc(p ? p.nombre : '')}"></label>
      <datalist id="dlProvNom">${S.cat.proveedores.filter((y) => y.activo !== false).map((y) => `<option value="${esc(y.nombre)}">`).join('')}</datalist>
      <label class="fld"><span>¿Cuánto se le paga cada vez? *</span><div class="money-in"><input name="pm" inputmode="decimal" placeholder="0.00" value="${p ? esc(fmtMonto(p.m)) : ''}"><select disabled aria-label="Moneda"><option>MXN</option></select></div></label>
      <label class="fld"><span>WhatsApp (para mandarle su comprobante)</span><input name="pt" type="tel" inputmode="tel" maxlength="30" autocomplete="off" placeholder="998 123 4567" value="${esc(telBonito(telIni))}"><p class="hint" data-tel-msg></p></label>
      <p class="nm-bh">Datos para pagar <span class="muted">(opcional)</span></p>
      <div data-banco>${camposBanco(de)}</div>
      <p class="hint">Quien paga los podrá copiar y pegar en su banca. ${NOTA_TARJETA()}</p>
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: p ? 'Guardar' : 'Agregar', cls: 'primary', onClick: async (el) => {
      const nombre = may($('[name=pn]', el).value.trim()), m = parseMonto($('[name=pm]', el).value);
      if (!nombre) { $('[name=pn]', el).focus(); throw new Error('Escribe el nombre de la persona'); }
      if (!(m > 0)) { $('[name=pm]', el).focus(); throw new Error('Escribe cuánto se le paga'); }
      const hit = prov(nombre), b = hit ? hit.id : (p && p.b && String(p.nombre).toLowerCase() === nombre.toLowerCase() ? p.b : '');
      if (otros.some((y) => (b && y.b === b) || String(y.nombre).toLowerCase() === nombre.toLowerCase())) { $('[name=pn]', el).focus(); throw new Error(`${nombre} ya está en la nómina`); }
      const t = telWa($('[name=pt]', el).value);
      if (!t.ok) { $('[name=pt]', el).focus(); throw new Error(t.err); }
      const banca = leerBanco($('[data-banco]', el)); 
      const antes = hit || (p && p.b ? S.M.prov[p.b] : null) || {};
      const igual = CAMPOS_BANCO.every((k) => String(banca[k] === undefined ? '' : banca[k]) === String(antes[k] || ''));
      const telAntes = String((hit ? hit.telefono : (p ? p.tel : '')) || '');
      alGuardar({ b, nombre, m, tel: t.num, telCambio: t.num !== telAntes, banca: igual ? null : banca, pago: tieneBanco(banca) ? banca : null });
    } }],
    onMount: (el) => {
      enlazarBanco(el);
      const pm = $('[name=pm]', el); pm.addEventListener('blur', () => { const n = parseMonto(pm.value); pm.value = n ? fmtMonto(n) : ''; });
      const pt = $('[name=pt]', el), tm = $('[data-tel-msg]', el);
      pt.addEventListener('blur', () => { const t = telWa(pt.value); tm.textContent = t.ok ? '' : t.err; tm.className = 'hint' + (t.ok ? '' : ' bad'); if (t.ok && t.num) pt.value = telBonito(t.num); });
      
      $('[name=pn]', el).addEventListener('change', () => {
        const h = prov($('[name=pn]', el).value), caja = $('[data-banco]', el);
        if (!h) return;
        const vacios = CAMPOS_BANCO.every((k) => { const i = $(`[name=b_${k}]`, caja); return !i || !i.value.trim(); });
        if (vacios && tieneBanco(h)) { caja.innerHTML = camposBanco(h); enlazarBanco(caja); }
        if (!pt.value.trim() && h.telefono) pt.value = telBonito(telWa(h.telefono).num || h.telefono);
      });
      el.addEventListener('input', () => { $('.err', el).textContent = ''; });
    }
  });
}

async function formNomina(r, pre) {
  const nuevo = !r, ult = JSON.parse(LS.get('cg_ult') || '{}');
  if (nuevo) {
    const a = pre && pre.area_id && S.M.area[pre.area_id] ? pre.area_id : await elegirArea();
    if (!a) return;
    r = Object.assign({ anticipacion: 3, moneda: 'MXN', activo: true, proxima: today(), pide_comprobante: true, responsable_id: '' }, pre || {}, { area_id: a });
    
    if (!r.frecuencia || r.frecuencia === 'unica' || !S.cat.frecuencias.includes(r.frecuencia)) r.frecuencia = S.cat.frecuencias.includes('quincenal') ? 'quincenal' : 'mensual';
    if (!r.proxima) r.proxima = today();
  } else {
    let b = null; const tb = setTimeout(() => { b = busy('Abriendo…'); }, 250);
    try { const x = await api('rec.get', { id: r.id }); r = Object.assign({}, r, x.rec); } catch (e) {  } finally { clearTimeout(tb); if (b) b.close(); }
  }
  const esAdm = can('admin');
  let gente = (r.nomina || []).map((p) => ({ b: p.b, nombre: p.nombre, m: +(p.normal || p.m) || 0, vez: p.normal ? +p.m : 0, tel: p.tel || '', pago: p.pago || null, estado: p.estado || '' }));
  const candidatos = (a) => S.cat.usuarios.filter((u) => u.activo && RANK[u.rol] >= RANK.registrador && (u.rol === 'admin' || u.areas === '*' || String(u.areas).split(',').includes(a)));
  modal({
    title: nuevo ? 'Encargar una nómina' : 'Editar nómina',
    body: `${areaPick(r.area_id)}
      ${nuevo ? cualEncargo('nomina') : ''}
      <label class="fld"><span>Descripción *</span><input name="nombre" maxlength="120"${MAY()} placeholder="Nómina de jardineros, nómina de la casa…" value="${esc(r.nombre || '')}"></label>
      <label class="fld"><span>Tipo de pago</span><select name="categoria_id"></select></label>
      <div class="fld nm-ed"><span>Personas *</span>
        <ul class="nm-ed-l" data-gente></ul>
        <p class="nm-tot" data-nm-tot role="status"></p>
        <button type="button" class="btn sm" data-nm-add>${ic('plus')}Agregar persona</button></div>
      <div class="grid2 stack"><label class="fld"><span>Fecha de pago *</span><input type="date" name="proxima" value="${esc(r.proxima || '')}"></label>
        <label class="fld"><span>¿Se repite?</span><select name="frecuencia">${opts(S.cat.frecuencias.map((y) => ({ value: y, label: y === 'unica' ? 'No, es una sola vez' : FREQ[y] })), r.frecuencia)}</select></label></div>
      ${diasSemana()}
      <label class="fld"><span>¿Quién la paga?</span><select name="responsable_id"></select></label>
      <div class="grid2 stack"><label class="fld"><span>¿Con qué paga?</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((y) => ({ value: y, label: y })), r.tipo_pago, 'Lo que elija al pagar')}</select></label>
        ${esAdm ? `<label class="fld" data-cta><span>¿De qué tarjeta o cuenta?</span><select name="cuenta_id"></select></label>` : ''}</div>
      ${v1170() ? `<label class="fld" data-efe hidden><span>¿De dónde sale el efectivo?</span><select name="efectivo_de"></select></label>` : ''}
      <p class="hint" data-efe-hint style="margin:-6px 0 14px" hidden></p>
      ${campoComprobante(valorComprobante(r, nuevo ? 'ticket' : ''))}
      <label class="fld"><span>Indicaciones para quien paga</span><textarea name="notas" rows="2" maxlength="1000" placeholder="Algo que deba saberse: horario, si alguno cobra en efectivo…">${esc(r.notas || '')}</textarea></label>
      <details class="more"><summary>Más detalles</summary>
        <label class="fld"><span>Recordar con (días)</span><input name="anticipacion" type="number" min="1" max="28" value="${esc(r.anticipacion || 3)}"></label>
        ${nuevo ? '' : `<label class="chk"><input type="checkbox" name="activo" ${r.activo !== false ? 'checked' : ''}><span>Activa</span></label>`}
        ${S.cat.config.calendario === 'si' ? '<p class="hint">También se agenda en tu Google Calendar con aviso a las 9:00 a. m.</p>' : ''}
      </details>
      <p class="err"></p>`,
    actions: [!nuevo ? { label: 'Eliminar', cls: 'danger', onClick: async () => {
      if (!(await confirmar('Eliminar nómina', `Se eliminará "${r.nombre}" de los pendientes. Los pagos ya registrados se conservan.`, 'Eliminar', true))) return false;
      await api('rec.delete', { id: r.id }); S.recs = null; toast('Eliminada'); router();
    } } : null, '|', { label: 'Cancelar', cls: 'ghost' }, { label: nuevo ? 'Encargar nómina' : 'Guardar nómina', cls: 'primary', onClick: async (el) => {
      const q = (k) => $(`[name=${k}]`, el), v = (k) => (q(k) ? q(k).value.trim() : '');
      if (!v('nombre')) { q('nombre').focus(); throw new Error('Escribe la descripción de la nómina'); }
      if (!gente.length) { $('[data-nm-add]', el).focus(); throw new Error('Agrega a las personas de la nómina'); }
      if (!v('proxima')) { q('proxima').focus(); throw new Error('Indica la fecha de pago'); }
      const total = gente.reduce((t, p) => t + Math.round(p.m * 100), 0) / 100;
      const d = { id: r.id || '', nombre: v('nombre'), area_id: v('area_id'), categoria_id: v('categoria_id'), monto: total, moneda: 'MXN', frecuencia: v('frecuencia'), proxima: v('proxima'),
        anticipacion: v('anticipacion'), responsable_id: v('responsable_id'), tipo_pago: v('tipo_pago'), notas: v('notas'), activo: q('activo') ? q('activo').checked : true,
        cuenta_id: q('cuenta_id') ? v('cuenta_id') : (r.cuenta_id || ''), oculto: false, presupuesto: 0, presupuesto_auto: false, monto_variable: false, con_tarea: false, hora: '', hora_fin: '',
        pide_comprobante: v('comprobante') !== '', pide_firma: v('comprobante') === 'firma',
        montos: 'normal', nomina: gente.map((p) => { const o = { m: p.m }; if (p.b) o.b = p.b; else o.nombre = p.nombre; if (p.banca) o.datos_pago = p.banca; if (p.telCambio) o.tel = p.tel; return o; }) };
      if (esEfectivo(d.tipo_pago) && q('cuenta_id')) d.cuenta_id = '';
      if (q('efectivo_de')) leerEfe(q('efectivo_de'), d.tipo_pago, d);
      const res = await api('rec.save', { rec: d });
      LS.set('cg_ult', JSON.stringify(Object.assign({}, ult, { encargado: d.responsable_id })));
      if (gente.some((p) => !p.b || p.banca || p.telCambio)) await loadInit().catch(() => {});
      S.recs = null;
      if (pre && pre.guardar) return;
      toastS('listo', nuevo && d.responsable_id && d.responsable_id !== S.user.id ? `Encargada a ${nomUser(d.responsable_id)}` : res.rec && res.rec.proxima && res.rec.proxima !== d.proxima ? `Guardada. La siguiente es el ${fdate(res.rec.proxima)}` : 'Guardada');
      router();
    } }].filter(Boolean),
    onMount: (el, cerrar) => {
      const q = (k) => $(`[name=${k}]`, el);
      if (nuevo) enlazarCualEncargo(el, cerrar, 'nomina');
      enlazarDiasSemana(el);
      const ulG = $('[data-gente]', el), tot = $('[data-nm-tot]', el);
      const pintarGente = () => {
        ulG.innerHTML = gente.map((p, i) => {
          const datos = [p.pago ? resumenCorto(p.pago) : '', p.tel ? 'WhatsApp ' + telBonito(p.tel) : ''].filter(Boolean).join(' · ');
          return `<li class="nm-e" data-i="${i}"><span class="lst-f" aria-hidden="true"><b>${inicialNom(p.nombre)}</b></span>
            <button type="button" class="nm-e-n" data-nm-edit aria-label="Cambiar a ${esc(p.nombre)}"><b>${esc(p.nombre)}</b><small${p.pago ? '' : ' class="warn"'}>${esc(datos || 'Sin datos para pagar')}</small>${p.vez ? `<small class="warn">Esta vez ${esc(money(p.vez, 'MXN'))}</small>` : ''}</button>
            <span class="nm-e-m">${esc(money(p.m, 'MXN'))}</span>
            <button type="button" class="icon-btn" data-nm-del aria-label="Quitar a ${esc(p.nombre)}"${p.estado === 'pagado' ? ' disabled title="Ya se le pagó esta vez"' : ''}>${ic('x')}</button></li>`;
        }).join('');
        ulG.hidden = !gente.length;
        const total = gente.reduce((t, p) => t + Math.round(p.m * 100), 0) / 100;
        tot.innerHTML = gente.length ? `Total: <b>${esc(money(total, 'MXN'))}</b> · ${plural(gente.length, 'persona')}` : 'Agrega a cada persona con lo que se le paga. Quien paga verá una sola nómina con la lista.';
      };
      pintarGente();
      const editar = (i) => modalPersonaNom(i === null ? null : gente[i], gente.filter((y, j) => j !== i), (np) => {
        const prev = i === null ? null : gente[i];
        const nuevoP = Object.assign({}, np, { estado: prev && prev.b === np.b ? prev.estado : '' });
        if (!np.banca && prev && prev.b === np.b) { nuevoP.pago = prev.pago; nuevoP.banca = prev.banca || null; }
        if (prev && prev.b === np.b) nuevoP.vez = prev.vez;
        if (!np.telCambio && prev && prev.b === np.b) { nuevoP.telCambio = !!prev.telCambio; }
        if (i === null) gente.push(nuevoP); else gente[i] = nuevoP;
        pintarGente();
        $('.err', el).textContent = '';
      });
      $('[data-nm-add]', el).addEventListener('click', () => editar(null));
      ulG.addEventListener('click', (ev) => {
        const li = ev.target.closest('[data-i]');
        if (!li) return;
        const i = +li.dataset.i;
        if (ev.target.closest('[data-nm-del]')) { gente.splice(i, 1); pintarGente(); return; }
        if (ev.target.closest('[data-nm-edit]')) editar(i);
      });
      
      function pintarEfe() {
        const sel = q('efectivo_de');
        if (!sel) return;
        pintarOpcionesEfe(sel, $('[data-efe-hint]', el), { area: q('area_id').value, encargado: q('responsable_id').value, cuentaPrevia: r.cuenta_id, admin: esAdm,
          previo: sel.value || (r.efectivo_de === 'cuenta' ? 'cta:' + (r.cuenta_id || '') : r.efectivo_de || 'fondo') });
      }
      const tp = q('tipo_pago'), pintarTp = () => { const ef = esEfectivo(tp.value), c = $('[data-cta]', el); if (c) c.hidden = ef; $('[data-efe-hint]', el).hidden = !ef; const fe = $('[data-efe]', el); if (fe) fe.hidden = !ef; pintarEfe(); };
      tp.addEventListener('change', pintarTp);
      const cs = q('comprobante');
      if (cs) { const pintarComp = () => { $('[data-comp-pide-hint]', el).textContent = textoComprobante(cs.value, esEfectivo(tp.value)); }; cs.addEventListener('change', pintarComp); tp.addEventListener('change', pintarComp); pintarComp(); }
      const pintarSelects = () => {
        const a = q('area_id').value, kc = q('categoria_id').value || r.categoria_id || '';
        const cats = S.cat.categorias.filter((c) => (c.activo || c.id === r.categoria_id) && enArea(c, a)).map((c) => ({ value: c.id, label: c.nombre })).sort((x1, y1) => x1.label.localeCompare(y1.label));
        q('categoria_id').innerHTML = opts(cats, kc, cats.length ? 'Elige…' : 'Sin tipos de pago para esta área');
        const cs2 = candidatos(a), kr = q('responsable_id').value || r.responsable_id || (nuevo && cs2.some((u) => u.id === ult.encargado) ? ult.encargado : '');
        q('responsable_id').innerHTML = opts(cs2.map((u) => ({ value: u.id, label: u.id === S.user.id ? `${u.nombre} (yo)` : u.nombre })), cs2.some((u) => u.id === kr) ? kr : '', 'Nadie en específico');
        if (q('cuenta_id')) {
          const ctas = S.cat.cuentas.filter((c) => (c.activo || c.id === r.cuenta_id) && enArea(c, a)).map((c) => ({ value: c.id, label: ctaLabel(c) }));
          q('cuenta_id').innerHTML = opts(ctas, q('cuenta_id').value || r.cuenta_id, ctas.length ? 'Sin indicar' : 'Sin cuentas registradas');
        }
        pintarEfe();
      };
      pintarSelects(); pintarTp();
      if (q('efectivo_de')) { q('efectivo_de').addEventListener('change', pintarEfe); q('responsable_id').addEventListener('change', pintarEfe); }
      enlazarArea(el, pintarSelects);
      el.addEventListener('input', () => { $('.err', el).textContent = ''; });
      if (pre && pre.guardar) guardarSolo(el, pre.guardar);
    }
  });
}
async function formPago(r, pre) {
  const nuevo = !r, ult = JSON.parse(LS.get('cg_ult') || '{}');
  
  const cuentasP = cuentasPorPagar();
  if (nuevo) {
    
    const a = pre && pre.area_id && S.M.area[pre.area_id] ? pre.area_id : await elegirArea();
    if (!a) return;
    r = Object.assign({ frecuencia: S.cat.frecuencias.includes('unica') ? 'unica' : 'mensual', anticipacion: 3, moneda: S.cat.config.moneda_def || 'MXN', activo: true, proxima: today(), pide_comprobante: true, responsable_id: '' }, pre || {}, { area_id: a });
    if (!r.proxima) r.proxima = today();
    if (!S.cat.frecuencias.includes(r.frecuencia)) r.frecuencia = S.cat.frecuencias.includes('unica') ? 'unica' : 'mensual';
  }
  
  
  const cuentas = [];
  let anticipo = null;
  let docs = [];
  const tardias = nuevo && !r.cxp_id;
  if (!nuevo) {
    let b = null; const tb = setTimeout(() => { b = busy('Abriendo…'); }, 250);
    try {
      const [x, cs] = await Promise.all([v15() ? api('rec.get', { id: r.id }).catch(() => null) : null, cuentasP]);
      if (x) { docs = x.archivos || []; r = Object.assign({}, r, x.rec); }
      cuentas.push(...cs);
      
      await catalogoAlDia([{ cobrar_a: r.cobrar_a }]);
    } finally { clearTimeout(tb); if (b) b.close(); }
  } else if (!tardias) cuentas.push(...(await cuentasP));
  const nuevosDocs = [], esAdm = can('admin'), conAviso = esAdm && v15() && cobrarOn();
  let banco = null; 
  let rb = null; 
  let listaP = null; 
  let provLeido = null; 
  
  const tope0 = v1130() && (+r.presupuesto > 0 || (v1160() && truthy(r.presupuesto_auto))), conLista = v1110() && Array.isArray(r.lista) && r.lista.length > 0;
  
  const auto0 = v1160() && (nuevo ? true : truthy(r.presupuesto_auto));
  const candidatos = (a) => S.cat.usuarios.filter((u) => u.activo && RANK[u.rol] >= RANK.registrador && (u.rol === 'admin' || u.areas === '*' || String(u.areas).split(',').includes(a)));
  const personas = (S.cat.contactos || []).filter((c) => c.activo || c.id === r.avisar_id).map((c) => ({ value: c.id, label: c.nombre })).sort((a, b) => a.label.localeCompare(b.label));
  const msjDe = (cid, conComprobante) => (cid && cid === r.avisar_id && r.avisar_msj) || (S.M.deu[cid] && S.M.deu[cid].mensaje) || avisoDef(conComprobante);
  
  const ct = v1220() && truthy(r.con_tarea) && !esTarea(r);
  const fldTipo = '<label class="fld"><span>Tipo de pago</span><select name="categoria_id"></select></label>';
  const fldNombre = ct ? `<label class="fld"><span>¿Qué hay que hacer? *</span><input name="nombre" maxlength="120"${MAY()} placeholder="Recibir al fumigador, al plomero…" value="${esc(r.nombre || '')}"></label>`
    : `<label class="fld"><span>Descripción *</span><input name="nombre" maxlength="120"${MAY()} placeholder="Recibo de luz de enero, depósito a mi tía…" value="${esc(r.nombre || '')}"></label>`;
  const fldNotas = `<label class="fld"><span>${ct ? 'Indicaciones' : 'Indicaciones para quien paga'}</span><textarea name="notas" rows="2" maxlength="1000" placeholder="${ct ? 'Qué revisar, dirección, con quién preguntar…' : 'Dónde se paga, número de servicio, horario…'}">${esc(r.notas || '')}</textarea></label>`;
  modal({
    title: ct ? (nuevo ? 'Encargar una tarea con pago' : 'Editar tarea con pago') : nuevo ? 'Encargar un pago' : 'Editar pago',
    body: `${areaPick(r.area_id)}
      ${nuevo ? cualEncargo(ct ? 'tarea' : 'pago') : ''}
      ${ct && nuevo ? `<p class="hint ct-nota">Es una tarea que incluye un pago: quien la haga la cierra con «Hecha y pagada». <button type="button" class="link" data-quitar-pago>Quitar el pago</button></p>` : ''}
      ${ct ? fldNombre + fldTipo : fldTipo + fldNombre}
      ${v1130() ? `<div class="seg seg-sm" data-cuanto role="radiogroup" aria-label="¿Cuánto se paga?">
        <label><input type="radio" name="cuanto" value="fijo" ${tope0 ? '' : 'checked'}><span>Monto fijo</span></label>
        <label><input type="radio" name="cuanto" value="tope" ${tope0 ? 'checked' : ''}><span>Con presupuesto</span></label></div>` : ''}
      <label class="fld" data-monto-fld${tope0 ? ' hidden' : ''}><span data-monto-lbl>Monto</span><div class="money-in"><input name="monto" inputmode="decimal" placeholder="0.00" value="${esc(fmtMonto(r.monto))}"><select name="moneda">${opts(S.cat.monedas.map((x) => ({ value: x, label: x })), r.moneda)}</select></div></label>
      ${v1130() ? `<label class="fld" data-tope-fld${tope0 ? '' : ' hidden'}><span>Presupuesto: hasta *</span><div class="money-in"><input name="presupuesto" inputmode="decimal" placeholder="0.00" value="${tope0 ? esc(fmtMonto(r.presupuesto)) : ''}"><select disabled aria-label="Moneda"><option>MXN</option></select></div>
        <small class="hint">Lo que calculas que se va a gastar. Quien paga anota cuánto fue (o lo lee del ticket); si fue más, agrega una nota para ajustarlo.</small></label>` : ''}
      ${v1160() ? `<label class="chk" data-pauto hidden><input type="checkbox" name="presupuesto_auto" ${auto0 ? 'checked' : ''}><span><b>Calcularlo con los precios de la lista</b><small data-pauto-txt></small></span></label>` : ''}
      ${v160() ? `<label class="chk" data-sin-tope><input type="checkbox" name="oculto" ${truthy(r.oculto) ? 'checked' : ''}><span><b>Sobre cerrado</b><small>Quien lo entrega no ve el monto, ni en la app ni en sus correos</small></span></label>` : ''}
      <div class="grid2 stack"><label class="fld"><span>${ct ? '¿Para qué día? *' : 'Fecha de pago ordenada *'}</span><input type="date" name="proxima" value="${esc(r.proxima || '')}"></label>
        <label class="fld"><span>¿Se repite?</span><select name="frecuencia">${opts(S.cat.frecuencias.map((x) => ({ value: x, label: x === 'unica' ? 'No, es una sola vez' : FREQ[x] })), r.frecuencia)}</select></label></div>
      ${diasSemana()}
      ${v1130() ? `<label class="fld"><span>¿A qué hora?</span><select name="horario">${opts([{ value: '', label: 'En el transcurso del día' }, { value: 'exacta', label: 'A una hora exacta' }, { value: 'rango', label: 'Entre una hora y otra' }], r.hora_fin ? 'rango' : r.hora ? 'exacta' : '')}</select></label>
      <div class="grid2 stack" data-horas${r.hora ? '' : ' hidden'}><label class="fld"><span data-hl>${r.hora_fin ? 'Desde' : 'Hora'}</span><input type="time" name="hora" value="${esc(r.hora || '')}"></label>
        <label class="fld" data-hfin${r.hora_fin ? '' : ' hidden'}><span>Hasta</span><input type="time" name="hora_fin" value="${esc(r.hora_fin || '')}"></label></div>` : ''}
      ${v154() ? `<div data-mv data-sin-tope hidden><label class="chk"><input type="checkbox" name="monto_variable" ${truthy(r.monto_variable) ? 'checked' : ''}><span><b>El monto cambia cada vez</b><small>Después de cada pago se borra y tú pones el de la siguiente vez</small></span></label>
        <p class="hint" data-mv-hint style="margin:-6px 0 14px" hidden>Si aún no sabes el de esta vez, deja el monto vacío: quien paga verá «Monto por confirmar». La descripción se repite igual: no le pongas fecha.</p></div>` : ''}
      <label class="fld"><span>${ct ? '¿Quién la hace?' : 'Encargado del pago'}</span><select name="responsable_id"></select></label>
      ${ct ? fldNotas : ''}
      ${v1130() ? `<div class="grid2 stack"><label class="fld"><span>¿Con qué paga?</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((x) => ({ value: x, label: x })), r.tipo_pago, 'Lo que elija al pagar')}</select></label>
        ${esAdm ? `<label class="fld" data-cta><span>¿De qué tarjeta o cuenta?</span><select name="cuenta_id"></select></label>` : ''}</div>
      ${v1170() ? `<label class="fld" data-efe hidden><span>¿De dónde sale el efectivo?</span><select name="efectivo_de"></select></label>` : ''}
      <p class="hint" data-efe-hint style="margin:-6px 0 14px" hidden>Con el efectivo que le das: al registrar el pago se descuenta de su fondo de efectivo.</p>
      <button type="button" class="btn sm ghost add-vuelo" data-add-lista${conLista ? ' hidden' : ''}>${ic('carrito')}Agregar lista de compras</button>
      <div data-lista-box${conLista ? '' : ' hidden'}>${listaBox()}</div>` : ''}
      <label class="fld"><span>¿A quién se le paga?</span><input name="proveedor_nombre" list="dlProvR" maxlength="120" autocomplete="off"${MAY()} placeholder="Proveedor o persona (opcional)" value="${esc(nomProv(r.proveedor_id))}"></label>
      <datalist id="dlProvR">${S.cat.proveedores.map((x) => `<option value="${esc(x.nombre)}">`).join('')}</datalist>
      ${bancaOn() ? '<div class="banco-caja" id="pgBanco"></div>' : ''}
      ${v15() ? `<div class="fld"><span>Adjuntos para quien paga</span>
        <div class="chips-row">${docs.map((a) => `<button type="button" class="fchip" data-doc="${esc(a.id)}">${ic('file')}${esc(a.tipo_doc)}</button>`).join('')}</div>
        <div id="pgNuevos"></div>
        <p class="tk-est" id="pgTk" role="status" hidden></p>
        <div class="row-btns"><button type="button" class="btn sm" data-f="scan">${ic('camera')}Tomar foto</button><button type="button" class="btn sm" data-f="file">${ic('upload')}Subir archivo</button></div>
        <p class="hint">Cotización, datos de pago, recibo… Quien haga el pago los podrá abrir.${v1100() ? ' Al adjuntar la cotización o la factura, se toman de ahí el proveedor y el monto.' : ''}</p></div>` : ''}
      ${v1180() ? campoComprobante(valorComprobante(r))
        : v15() ? `<label class="chk"><input type="checkbox" name="pide_comprobante" ${truthy(r.pide_comprobante) ? 'checked' : ''}><span>Pedir comprobante (foto del ticket, captura o factura)</span></label>` : ''}
      ${rbEncOn() ? `<div data-sin-tope>${cajaReembolso(r)}</div>` : ''}
      <div data-sin-tope>${cajaAnticipo(Object.assign({}, r, { cxp_interes: r.interes === undefined || r.interes === null ? '' : r.interes }), cuentas, true)}</div>
      ${conAviso ? `<div class="fld"><span>Al pagarse, avisar por WhatsApp a</span>
        <select name="avisar_id">${opts(personas, r.avisar_id, 'Nadie')}<option value="__nueva">Otra persona…</option></select>
        <div id="avNueva" style="display:grid;gap:8px;margin-top:8px" hidden><input name="av_nombre" maxlength="120"${MAY()} placeholder="Nombre"><input name="av_tel" type="tel" inputmode="tel" maxlength="30" placeholder="WhatsApp (10 dígitos)"></div>
        <div id="avMsj" style="margin-top:8px" hidden><textarea name="avisar_msj" rows="3" maxlength="600"></textarea>
          <p class="hint">Donde escribas {saludo} se pone solo Buen día, Buenas tardes o Buenas noches. Se verá así:</p><p class="av-prev" id="avPrev"></p></div></div>` : ''}
      <details class="more"${(conLista && !v1130()) || (nuevo && !ct && r.notas) ? ' open' : ''}><summary>Más detalles</summary>
        ${v1130() ? `<label class="fld"><span>Recordar con (días)</span><input name="anticipacion" type="number" min="1" max="28" value="${esc(r.anticipacion || 3)}"></label>`
        : `<div class="grid2 stack"><label class="fld"><span>Forma de pago sugerida</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((x) => ({ value: x, label: x })), r.tipo_pago, '—')}</select></label>
          <label class="fld"><span>Recordar con (días)</span><input name="anticipacion" type="number" min="1" max="28" value="${esc(r.anticipacion || 3)}"></label></div>
        ${esAdm ? `<label class="fld"><span>Cuenta de la que sale</span><select name="cuenta_id"></select></label>` : ''}`}
        ${ct ? '' : fldNotas}
        ${v1110() && !v1130() ? listaBox() : ''}
        ${nuevo ? '' : `<label class="chk"><input type="checkbox" name="activo" ${r.activo !== false ? 'checked' : ''}><span>Activo</span></label>`}
        ${S.cat.config.calendario === 'si' ? '<p class="hint">También se agenda en tu Google Calendar con aviso a las 9:00 a. m.</p>' : ''}
      </details>
      <p class="err"></p>`,
    actions: [!nuevo ? { label: 'Eliminar', cls: 'danger', onClick: async () => {
      if (!(await confirmar(ct ? 'Eliminar tarea' : 'Eliminar pago', `Se eliminará "${r.nombre}" de los pendientes. Los pagos ya registrados se conservan.`, 'Eliminar', true))) return false;
      await api('rec.delete', { id: r.id }); S.recs = null; toast('Eliminado'); router();
    } } : null, '|', { label: 'Cancelar', cls: 'ghost' }, { label: ct ? (nuevo ? 'Encargar tarea' : 'Guardar tarea') : nuevo ? 'Encargar pago' : 'Guardar pago', cls: 'primary', onClick: async (el) => {
      const q = (k) => $(`[name=${k}]`, el), v = (k) => (q(k) ? q(k).value.trim() : '');
      if (!v('nombre')) throw new Error(ct ? 'Escribe qué hay que hacer' : 'Escribe la descripción del pago');
      if (!v('proxima')) throw new Error(ct ? 'Indica para qué día es' : 'Indica la fecha de pago ordenada');
      const pn = v('proveedor_nombre'), hit = S.cat.proveedores.find((x) => x.nombre.toLowerCase() === pn.toLowerCase());
      const d = { id: r.id || '', nombre: v('nombre'), area_id: v('area_id'), categoria_id: v('categoria_id'), monto: parseMonto(v('monto')), moneda: v('moneda'), frecuencia: v('frecuencia'),
        proxima: v('proxima'), anticipacion: v('anticipacion'), responsable_id: v('responsable_id'), tipo_pago: v('tipo_pago'), notas: v('notas'),
        activo: q('activo') ? q('activo').checked : true, cuenta_id: q('cuenta_id') ? v('cuenta_id') : (r.cuenta_id || '') };
      if (v1220()) d.con_tarea = ct; 
      if (q('pide_comprobante')) d.pide_comprobante = q('pide_comprobante').checked;
      if (q('comprobante')) { d.pide_comprobante = v('comprobante') !== ''; d.pide_firma = v('comprobante') === 'firma'; } 
      if (listaP) d.lista = listaP.items();
      
      const cq = $('[name=cuanto]:checked', el), tope = v1130() && !!cq && cq.value === 'tope';
      if (v1130()) {
        d.presupuesto = 0;
        
        
        const auto = v1160() && tope && !!listaP && listaP.cuantos() > 0 && q('presupuesto_auto') && q('presupuesto_auto').checked;
        if (v1160()) d.presupuesto_auto = !!auto;
        const calcA = auto ? calcPres(listaP.estimado().aprox) : 0;
        if (tope && calcA > 0) {
          d.presupuesto = calcA;
          d.monto = 0; d.moneda = 'MXN'; d.monto_variable = false; d.oculto = false;
        } else if (tope) {
          d.presupuesto = parseMonto(v('presupuesto'));
          if (!(d.presupuesto > 0)) { q('presupuesto').focus(); throw new Error('Escribe el presupuesto: hasta cuánto se puede gastar'); }
          d.monto = 0; d.moneda = 'MXN'; d.monto_variable = false; d.oculto = false;
        }
        const hs = v('horario');
        d.hora = hs ? v('hora') : ''; d.hora_fin = hs === 'rango' ? v('hora_fin') : '';
        if (hs && !d.hora) { q('hora').focus(); throw new Error(hs === 'rango' ? 'Pon desde qué hora' : 'Pon la hora'); }
        if (hs === 'rango' && !d.hora_fin) { q('hora_fin').focus(); throw new Error('Pon hasta qué hora'); }
        if (hs === 'rango' && d.hora_fin <= d.hora) { q('hora_fin').focus(); throw new Error('La hora «hasta» debe ser después de la hora «desde»'); }
        if (esEfectivo(d.tipo_pago) && q('cuenta_id')) d.cuenta_id = '';
        
        if (q('efectivo_de')) leerEfe(q('efectivo_de'), d.tipo_pago, d);
      }
      
      if (q('monto_variable') && !tope) d.monto_variable = d.frecuencia !== 'unica' && q('monto_variable').checked;
      
      if (q('oculto') && !tope) {
        d.oculto = q('oculto').checked;
        if (d.oculto && !(d.monto > 0)) { q('monto').focus(); throw new Error('Sobre cerrado: escribe el monto. Quien lo entrega no lo va a ver.'); }
        if (d.oculto) d.monto_variable = false;
      }
      
      if (anticipo && !tope) Object.assign(d, anticipo.leer());
      if (hit) d.proveedor_id = hit.id; else if (pn) d.proveedor_nombre = pn;
      if (!hit && pn && provLeido && provLeido.rfc && provLeido.nombre.toLowerCase() === pn.toLowerCase()) d.proveedor_rfc = provLeido.rfc;
      
      const datosBanco = banco && pn ? banco.leer() : null;
      if (datosBanco) d.datos_pago = datosBanco;
      
      if (rb && !tope) { Object.assign(d, rb.leer()); if (partesOn()) d.rb_parte = rb.parte(); }
      let otraPersona = false;
      if (conAviso) {
        let cid = v('avisar_id');
        const msj = v('avisar_msj');
        if (cid === '__nueva') {
          if (!v('av_nombre')) throw new Error('Escribe el nombre de la persona a la que se avisa');
          const ya = buscarDeudor(v('av_nombre'));
          if (ya) cid = ya.id;
          else {
            
            const it = (await api('cat.save', { tipo: 'Contactos', item: { nombre: v('av_nombre'), telefono: v('av_tel'), mensaje: esAvisoDef(msj) ? '' : msj } })).item;
            S.cat.contactos.push(it); S.M.deu[it.id] = it; 
            cid = it.id; otraPersona = true;
          }
        }
        d.avisar_id = cid;
        
        
        
        const suyo = cid && S.M.deu[cid] ? (S.M.deu[cid].mensaje || '') : '';
        d.avisar_msj = !cid || msj === suyo || (!suyo && (v159() ? esAvisoDef(msj) : msj === (S.cat.config.aviso_def || ''))) ? '' : msj;
      }
      const res = await api('rec.save', { rec: d });
      if (nuevo && pre && typeof pre.alGuardar === 'function') { try { await pre.alGuardar(res.rec); } catch (e) { toast(e.message, 'err'); } } 
      let fallos = 0;
      for (const f of nuevosDocs) { try { await subirArchivo(res.rec.id, f); } catch (e) { fallos++; toast(`No se subió ${f.name}: ${e.message}`, 'err'); } }
      nuevosDocs.forEach((f) => { if (f.url) URL.revokeObjectURL(f.url); });
      LS.set('cg_ult', JSON.stringify(Object.assign({}, ult, { encargado: d.responsable_id })));
      if ((!hit && pn) || otraPersona || datosBanco || d.cobrar_nombre) await loadInit().catch(() => {});
      S.recs = null;
      if (rb && !tope) RECUERDA.poner('cg_rbparte', res.rec.id, partesOn() ? '' : rb.parte());
      if (pre && pre.guardar) return;
      toastS('listo', fallos ? 'Guardado, pero faltó subir un documento' : nuevo && d.responsable_id && d.responsable_id !== S.user.id ? `${ct ? 'Encargada' : 'Encargado'} a ${nomUser(d.responsable_id)}` : ct ? 'Guardada' : 'Guardado');
      router();
    } }].filter(Boolean),
    onMount: (el, cerrar) => {
      const q = (k) => $(`[name=${k}]`, el);
      if (nuevo) enlazarCualEncargo(el, cerrar, ct ? 'tarea' : 'pago');
      enlazarDiasSemana(el); 
      const qp = $('[data-quitar-pago]', el); if (qp) qp.addEventListener('click', () => cambiarEncargo(el, cerrar, 'tarea')); 
      if (v1110()) listaP = listaEditor(el, r.lista, { precios: v1160() });
      if (listaP && pre && pre.agregarLista && !nuevo) listaP.agregarNombres(pre.agregarLista);
      if (v1130()) {
        
        enlazarHorario(el);
        const pintarCuanto = () => {
          const t = $('[name=cuanto]:checked', el).value === 'tope';
          el.classList.toggle('con-tope', t); $('[data-monto-fld]', el).hidden = t; $('[data-tope-fld]', el).hidden = !t;
          if (t && !q('presupuesto').value && parseMonto(q('monto').value) > 0) q('presupuesto').value = fmtMonto(parseMonto(q('monto').value));
        };
        $$('[name=cuanto]', el).forEach((x) => x.addEventListener('change', () => { pintarCuanto(); pintarAuto(); (x.value === 'tope' && !q('presupuesto').readOnly ? q('presupuesto') : x.value === 'tope' ? q('presupuesto_auto') : q('monto')).focus(); }));
        
        const pintarAuto = () => {
          const box = $('[data-pauto]', el), fp0 = q('presupuesto');
          if (!box || !listaP) return;
          box.hidden = !($('[name=cuanto]:checked', el).value === 'tope' && listaP.cuantos() > 0);
          const marc = !box.hidden && q('presupuesto_auto').checked, e = listaP.estimado(), c = calcPres(e.aprox), on = marc && c > 0;
          if (on && !fp0.readOnly) fp0.dataset.escrito = fp0.value; 
          if (on) fp0.value = fmtMonto(c);
          else if (fp0.readOnly) fp0.value = fp0.dataset.escrito || '';
          fp0.readOnly = on;
          $('[data-pauto-txt]', el).textContent = e.aprox > 0 ? `Aprox. ${money(e.aprox, 'MXN')} + ${margenLista()} % = ${money(c, 'MXN')}${e.sin ? ` (${plural(e.sin, 'producto')} sin precio)` : ''}. Cada vez se calcula con lo que va, y en la lista lo puedes ajustar.`
            : 'Cuando los productos tengan precio aproximado (toca «Poner precio» en cada uno), se calcula solo. Mientras, vale el que escribas.';
        };
        if (q('presupuesto_auto')) { q('presupuesto_auto').addEventListener('change', pintarAuto); const mk = $('[data-lst-marca]', el); if (mk) mk.addEventListener('input', pintarAuto); }
        pintarCuanto(); pintarAuto();
        const fp = q('presupuesto'); fp.addEventListener('blur', () => { const n = parseMonto(fp.value); fp.value = n ? fmtMonto(n) : ''; });
        const tp = q('tipo_pago'), pintarTp = () => { const ef = esEfectivo(tp.value), c = $('[data-cta]', el); if (c) c.hidden = ef; $('[data-efe-hint]', el).hidden = !ef; const fe = $('[data-efe]', el); if (fe) fe.hidden = !ef; pintarEfe(); };
        tp.addEventListener('change', pintarTp); pintarTp();
        if (q('efectivo_de')) { q('efectivo_de').addEventListener('change', pintarEfe); q('responsable_id').addEventListener('change', pintarEfe); }
        
        const cs = q('comprobante');
        if (cs) {
          const pintarComp = () => { $('[data-comp-pide-hint]', el).textContent = textoComprobante(cs.value, esEfectivo(tp.value)); };
          cs.addEventListener('change', pintarComp); tp.addEventListener('change', pintarComp); pintarComp();
        }
        const ba = $('[data-add-lista]', el);
        ba.addEventListener('click', () => { ba.hidden = true; $('[data-lista-box]', el).hidden = false; $('[data-lst-q]', el).focus(); });
      }
      anticipo = enlazarAnticipo(el, r, cuentas, () => parseMonto(q('monto').value), () => q('moneda').value, () => q('area_id').value);
      if (tardias) cuentasP.then((cs) => {
        if (!cs.length || !document.body.contains(el)) return;
        cuentas.push(...cs);
        const lb = $('[data-cxp] > .chk', el);
        if (lb && cs.some(esPrest)) {
          $('b', lb).textContent = 'Es anticipo, pago parcial o abono a un préstamo';
          $('small', lb).textContent = 'Es una parte de algo más grande o de lo que te prestaron; la app lleva la cuenta de lo que falta';
        }
        if (anticipo) anticipo.pintar();
      });
      
      
      function pintarEfe() {
        const sel = q('efectivo_de');
        if (!sel) return;
        pintarOpcionesEfe(sel, $('[data-efe-hint]', el), { area: q('area_id').value, encargado: q('responsable_id').value, cuentaPrevia: r.cuenta_id, admin: esAdm,
          previo: sel.value || (r.efectivo_de === 'cuenta' ? 'cta:' + (r.cuenta_id || '') : r.efectivo_de || 'fondo') });
      }
      const pintarSelects = () => {
        const a = q('area_id').value, kc = q('categoria_id').value || r.categoria_id || '';
        const cats = S.cat.categorias.filter((c) => (c.activo || c.id === r.categoria_id) && enArea(c, a)).map((c) => ({ value: c.id, label: c.nombre })).sort((x, y) => x.label.localeCompare(y.label));
        q('categoria_id').innerHTML = opts(cats, kc, cats.length ? 'Elige…' : 'Sin tipos de pago para esta área');
        const cs = candidatos(a), kr = q('responsable_id').value || r.responsable_id || (nuevo && cs.some((u) => u.id === ult.encargado) ? ult.encargado : '');
        q('responsable_id').innerHTML = opts(cs.map((u) => ({ value: u.id, label: u.id === S.user.id ? `${u.nombre} (yo)` : u.nombre })), cs.some((u) => u.id === kr) ? kr : '', 'Nadie en específico');
        if (q('cuenta_id')) {
          const ctas = S.cat.cuentas.filter((c) => (c.activo || c.id === r.cuenta_id) && enArea(c, a)).map((c) => ({ value: c.id, label: ctaLabel(c) }));
          q('cuenta_id').innerHTML = opts(ctas, q('cuenta_id').value || r.cuenta_id, ctas.length ? 'Sin indicar' : 'Sin cuentas registradas');
        }
        pintarEfe();
      };
      pintarSelects();
      enlazarArea(el, () => { pintarSelects(); if (anticipo) anticipo.pintar(); });
      const fm = q('monto');
      fm.addEventListener('blur', () => { const n = parseMonto(fm.value); fm.value = n ? fmtMonto(n) : ''; });
      if (anticipo) { fm.addEventListener('input', anticipo.pintar); q('moneda').addEventListener('change', anticipo.pintar); }
      if (conAviso) {
        const previa = () => { $('#avPrev', el).textContent = textoAviso(q('avisar_msj').value, { concepto: q('nombre').value || 'el pago', monto: parseMonto(fm.value), moneda: q('moneda').value, fecha: q('proxima').value }); };
        const conComp = () => q('comprobante') ? q('comprobante').value !== '' : !q('pide_comprobante') || q('pide_comprobante').checked; 
        const pintarAviso = (cambio) => {
          const cid = q('avisar_id').value;
          $('#avNueva', el).hidden = cid !== '__nueva';
          $('#avMsj', el).hidden = !cid;
          if (cambio || !q('avisar_msj').value) q('avisar_msj').value = cid === '__nueva' ? avisoDef(conComp()) : msjDe(cid, conComp());
          previa();
          if (cambio && cid === '__nueva') q('av_nombre').focus();
        };
        q('avisar_id').addEventListener('change', () => pintarAviso(true));
        
        const casComp = q('comprobante') || q('pide_comprobante');
        if (casComp) casComp.addEventListener('change', () => {
          if (esAvisoDef(q('avisar_msj').value)) q('avisar_msj').value = avisoDef(conComp());
          previa();
        });
        ['avisar_msj', 'nombre', 'monto'].forEach((k) => q(k).addEventListener('input', previa));
        pintarAviso(false);
      }
      const cajaDocs = $('#pgNuevos', el);
      if (cajaDocs) enlazarAdjuntos(el, cajaDocs, nuevosDocs, v1100() ? leerCotizacion : null);
      
      let cotLeida = false;
      async function leerCotizacion(nuevos) {
        const xml = nuevos.find((f) => f.mime === 'text/xml'), doc = xml || nuevos.find((f) => /^image\x2F|^application\x2Fpdf$/.test(f.mime));
        if (cotLeida || !doc) return;
        cotLeida = true;
        const est = $('#pgTk', el), td = String(doc.tipo_doc || ''), cual = /factura/i.test(td) ? 'la factura' : /recibo/i.test(td) ? 'el recibo' : 'la cotización';
        est.className = 'tk-est'; est.hidden = false;
        est.innerHTML = `<i class="spin" aria-hidden="true"></i><span>Leyendo ${cual}…</span>`;
        let lx = null;
        try {
          if (xml) {
            const c = await leerCfdi(xml.file);
            if (c) {
              const pr = S.cat.proveedores.find((x) => c.rfc && String(x.rfc).toUpperCase() === c.rfc.toUpperCase());
              lx = { leido: true, monto: parseMonto(c.total), moneda: c.moneda, concepto: c.concepto, proveedor: pr ? { nombre: pr.nombre } : null, nuevo: pr || !(c.nombre || c.rfc) ? null : { nombre: c.nombre || c.rfc, rfc: c.rfc || '' } };
            }
          } else lx = await tkLeer(doc, q('area_id').value);
        } catch (e) { lx = null; }
        if (!document.body.contains(est)) return;
        if (!lx || !lx.leido) { est.innerHTML = `${ic('alert')}<span>No se pudo leer ${cual}. Llena los datos a mano.</span>`; return; }
        const llenos = [], dispara = (n, t) => q(n).dispatchEvent(new Event(t, { bubbles: true }));
        const vacio = (n) => !!q(n) && !q(n).readOnly && !String(q(n).value).trim();
        const marca = (n) => { const x = q(n); x.classList.add('tk-auto'); setTimeout(() => x.classList.remove('tk-auto'), 2600); };
        const hay = (n, v) => !!q(n) && [...q(n).options].some((o) => o.value === v);
        const pon = (n, v, txt) => { if (!v || !vacio(n) || (q(n).tagName === 'SELECT' && !hay(n, v))) return; q(n).value = v; dispara(n, 'change'); marca(n); llenos.push(txt); };
        let aviso = '';
        const prov = lx.proveedor ? lx.proveedor.nombre : lx.nuevo ? lx.nuevo.nombre : '';
        if (prov && vacio('proveedor_nombre')) {
          q('proveedor_nombre').value = prov; marca('proveedor_nombre'); llenos.push('proveedor');
          dispara('proveedor_nombre', 'input'); dispara('proveedor_nombre', 'change');
          if (!lx.proveedor) {
            provLeido = { nombre: prov, rfc: lx.nuevo.rfc || '' };
            aviso = `<b>${esc(prov)}</b> no está dado de alta: se da de alta al encargar${provLeido.rfc ? ', con su RFC' : ''}.`;
          }
        }
        
        const ck = $('[name=cuanto]:checked', el), tope = !!ck && ck.value === 'tope', ant = $('[name=es_anticipo]', el);
        const campo = tope ? 'presupuesto' : ant && ant.checked && !$('[data-cxp-nueva]', el).hidden ? 'cxp_total' : 'monto';
        let otro = 0;
        if (lx.monto > 0 && q(campo) && !q(campo).readOnly) {
          if (!(parseMonto(q(campo).value) > 0)) {
            if (campo === 'monto' && ['MXN', 'USD', 'EUR'].includes(lx.moneda) && hay('moneda', lx.moneda)) { q('moneda').value = lx.moneda; dispara('moneda', 'change'); }
            q(campo).value = fmtMonto(lx.monto); dispara(campo, 'input'); marca(campo);
            llenos.push(campo === 'monto' ? 'monto' : campo === 'presupuesto' ? 'presupuesto' : 'total de la cotización');
          } else if (Math.abs(parseMonto(q(campo).value) - lx.monto) > 0.004) otro = lx.monto;
        }
        
        const su = lx.sugeridos || {}, sa = (su.porArea || {})[q('area_id').value] || {};
        pon('nombre', lx.concepto || sa.concepto || su.concepto, 'descripción');
        pon('categoria_id', sa.categoria_id, 'tipo de pago');
        pon('tipo_pago', sa.tipo_pago || su.tipo_pago, 'con qué paga');
        if (q('cuenta_id')) pon('cuenta_id', sa.cuenta_id, 'cuenta');
        const de = prov ? ` de <b>${esc(prov)}</b>` : '', Cual = cual.charAt(0).toUpperCase() + cual.slice(1);
        const pintarEst = () => {
          const lista = llenos.length ? llenos.slice(0, -1).join(', ') + (llenos.length > 1 ? ' y ' : '') + llenos[llenos.length - 1] : '';
          est.className = 'tk-est ok';
          est.innerHTML = `${ic('check')}<span>${llenos.length ? `Datos tomados de ${cual}${de}: ${lista}. Revísalos antes de ${nuevo ? 'encargar' : 'guardar'}.` : `Se leyó ${cual}${de}, pero no trae datos claros. Llénalos a mano.`}${aviso ? ' ' + aviso : ''}${otro ? ` ${Cual} dice <b>${money(otro)}</b>. <button type="button" class="link" id="pgTkMonto">Usar ese monto</button>` : ''}</span>`;
          const bm = $('#pgTkMonto', el);
          if (bm) bm.addEventListener('click', () => {
            q(campo).value = fmtMonto(otro); dispara(campo, 'input'); marca(campo);
            llenos.push(campo === 'monto' ? 'monto' : campo === 'presupuesto' ? 'presupuesto' : 'total de la cotización'); otro = 0; pintarEst();
          });
        };
        pintarEst();
      }
      const cajaBanco = $('#pgBanco', el);
      if (cajaBanco) banco = enlazarProvBanco(q('proveedor_nombre'), cajaBanco);
      rb = enlazarReembolso(el, r, () => parseMonto(fm.value), () => q('moneda').value, true);
      if (rb) { fm.addEventListener('input', rb.pintar); q('moneda').addEventListener('change', rb.pintar); }
      
      const cajaMv = $('[data-mv]', el);
      if (cajaMv) {
        const pintarMv = () => {
          
          const sobre = !!q('oculto') && q('oculto').checked, repite = q('frecuencia').value !== 'unica' && !sobre, on = repite && q('monto_variable').checked;
          cajaMv.hidden = !repite;
          $('[data-mv-hint]', el).hidden = !on;
          $('[data-monto-lbl]', el).textContent = on ? 'Monto de esta vez' : sobre ? 'Monto (quien lo entrega no lo ve)' : 'Monto';
        };
        q('frecuencia').addEventListener('change', pintarMv);
        q('monto_variable').addEventListener('change', pintarMv);
        if (q('oculto')) q('oculto').addEventListener('change', pintarMv);
        pintarMv();
      }
      el.addEventListener('input', () => { $('.err', el).textContent = ''; });
      $$('[data-doc]', el).forEach((b) => b.addEventListener('click', () => verArchivo(docs.find((a) => a.id === b.dataset.doc), { puede_editar: can('asistente') }, () => b.remove())));
      if (pre && pre.guardar) guardarSolo(el, pre.guardar);
    }
  });
}

async function formTarea(r, pre) {
  const nuevo = !r, ult = JSON.parse(LS.get('cg_ult') || '{}');
  if (nuevo) {
    const a = pre && pre.area_id && S.M.area[pre.area_id] ? pre.area_id : await elegirArea();
    if (!a) return;
    r = Object.assign({ frecuencia: 'unica', anticipacion: 1, activo: true, proxima: today(), responsable_id: '', hora: '' }, pre || {}, { area_id: a });
    if (!r.proxima) r.proxima = today();
  }
  let docs = [];
  if (!nuevo) { try { const x = await api('rec.get', { id: r.id }); docs = x.archivos || []; r = Object.assign({}, r, x.rec); } catch (e) { docs = []; } }
  const nuevosDocs = [];
  let listaT = null;
  const candidatos = (a) => S.cat.usuarios.filter((u) => u.activo && RANK[u.rol] >= RANK.registrador && (u.rol === 'admin' || u.areas === '*' || String(u.areas).split(',').includes(a)));
  modal({
    title: nuevo ? 'Encargar una tarea' : 'Editar tarea',
    body: `${areaPick(r.area_id)}
      ${nuevo ? cualEncargo('tarea') : ''}
      <label class="fld"><span>¿Qué hay que hacer? *</span><input name="nombre" maxlength="120"${MAY()} placeholder="Ir por mis papás al aeropuerto, recoger un paquete…" value="${esc(r.nombre || '')}"></label>
      ${v1120() ? `<div class="grid2 stack"><label class="fld"><span>¿Para qué día? *</span><input type="date" name="proxima" value="${esc(r.proxima || '')}"></label>
        <label class="fld"><span>¿A qué hora?</span><select name="horario">${opts([{ value: '', label: 'A cualquier hora' }, { value: 'exacta', label: 'A una hora exacta' }, { value: 'rango', label: 'Entre una hora y otra' }], r.hora_fin ? 'rango' : r.hora ? 'exacta' : '')}</select></label></div>
      <div class="grid2 stack" data-horas${r.hora ? '' : ' hidden'}><label class="fld"><span data-hl>${r.hora_fin ? 'Desde' : 'Hora'}</span><input type="time" name="hora" value="${esc(r.hora || '')}"></label>
        <label class="fld" data-hfin${r.hora_fin ? '' : ' hidden'}><span>Hasta</span><input type="time" name="hora_fin" value="${esc(r.hora_fin || '')}"></label></div>
      <label class="fld" data-vuelo-box${r.vuelo ? '' : ' hidden'}><span>Vuelo</span><input name="vuelo" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="AM 403" value="${esc(vueloBonito(r.vuelo))}">
        <small class="hint">Como viene en el pase de abordar. El día de la tarea es el día en que sale o llega el vuelo.</small></label>
      <button type="button" class="btn sm ghost add-vuelo" data-add-vuelo${r.vuelo ? ' hidden' : ''}>${ic('avion')}Agregar vuelo</button>`
      : `<div class="grid2 stack"><label class="fld"><span>¿Para qué día? *</span><input type="date" name="proxima" value="${esc(r.proxima || '')}"></label>
        <label class="fld"><span>Hora (opcional)</span><input type="time" name="hora" value="${esc(r.hora || '')}"></label></div>`}
      <label class="fld"><span>¿Quién la hace?</span><select name="responsable_id"></select></label>
      ${nuevo && v160() ? `<div class="con-pago"><button type="button" class="btn sm" data-con-pago>${ic('billete')}Incluir un pago</button>
        <small class="hint">${v1220() ? 'Si hay que pagarle a alguien (el fumigador, el plomero…): cuánto, de qué cuenta sale y qué pedir al pagar. Sigue siendo una tarea.' : 'Para pagarle a alguien (el fumigador, el plomero…): cuánto, de qué cuenta sale y qué pedir al pagar. Lo que ya escribiste se conserva.'}</small></div>` : ''}
      <label class="fld"><span>Indicaciones</span><textarea name="notas" rows="2" maxlength="1000" placeholder="${v1120() ? 'Dirección, con quién preguntar, qué llevar…' : 'Número de vuelo, dirección, con quién preguntar…'}">${esc(r.notas || '')}</textarea></label>
      ${v1110() ? listaBox() : ''}
      <div class="fld"><span>Adjuntos (opcional)</span>
        <div class="chips-row">${docs.map((a) => `<button type="button" class="fchip" data-doc="${esc(a.id)}">${ic('file')}${esc(a.tipo_doc)}</button>`).join('')}</div>
        <div id="pgNuevos"></div>
        <div class="row-btns"><button type="button" class="btn sm" data-f="scan">${ic('camera')}Tomar foto</button><button type="button" class="btn sm" data-f="file">${ic('upload')}Subir archivo</button></div></div>
      <details class="more" ${r.frecuencia && r.frecuencia !== 'unica' ? 'open' : ''}><summary>Más detalles</summary>
        <div class="grid2 stack"><label class="fld"><span>¿Se repite?</span><select name="frecuencia">${opts(S.cat.frecuencias.map((x) => ({ value: x, label: x === 'unica' ? 'No, es una sola vez' : FREQ[x] })), r.frecuencia)}</select></label>
          <label class="fld"><span>Recordar con (días)</span><input name="anticipacion" type="number" min="1" max="28" value="${esc(r.anticipacion || 1)}"></label></div>
        ${diasSemana()}
        ${nuevo ? '' : `<label class="chk"><input type="checkbox" name="activo" ${r.activo !== false ? 'checked' : ''}><span>Activa</span></label>`}
        ${S.cat.config.calendario === 'si' ? '<p class="hint">También se agenda en tu Google Calendar.</p>' : ''}
      </details>
      <p class="err"></p>`,
    actions: [!nuevo ? { label: 'Eliminar', cls: 'danger', onClick: async () => {
      if (!(await confirmar('Eliminar tarea', `Se eliminará "${r.nombre}" de la agenda.`, 'Eliminar', true))) return false;
      await api('rec.delete', { id: r.id }); S.recs = null; toast('Eliminada'); router();
    } } : null, '|', { label: 'Cancelar', cls: 'ghost' }, { label: nuevo ? 'Encargar tarea' : 'Guardar tarea', cls: 'primary', onClick: async (el) => {
      const q = (k) => $(`[name=${k}]`, el), v = (k) => (q(k) ? q(k).value.trim() : '');
      if (!v('nombre')) { q('nombre').focus(); throw new Error('Escribe qué hay que hacer'); }
      if (!v('proxima')) { q('proxima').focus(); throw new Error('Indica para qué día es'); }
      const d = { id: r.id || '', tipo: 'tarea', nombre: v('nombre'), area_id: v('area_id'), monto: 0, frecuencia: v('frecuencia'), proxima: v('proxima'), hora: v('hora'),
        anticipacion: v('anticipacion'), responsable_id: v('responsable_id'), notas: v('notas'), activo: q('activo') ? q('activo').checked : true };
      if (v1120()) {
        
        const hs = v('horario');
        d.hora = hs ? v('hora') : ''; d.hora_fin = hs === 'rango' ? v('hora_fin') : '';
        if (hs && !d.hora) { q('hora').focus(); throw new Error(hs === 'rango' ? 'Pon desde qué hora' : 'Pon la hora'); }
        if (hs === 'rango' && !d.hora_fin) { q('hora_fin').focus(); throw new Error('Pon hasta qué hora'); }
        if (hs === 'rango' && d.hora_fin <= d.hora) { q('hora_fin').focus(); throw new Error('La hora «hasta» debe ser después de la hora «desde»'); }
        d.vuelo = $('[data-vuelo-box]', el).hidden ? '' : v('vuelo');
      }
      if (listaT) d.lista = listaT.items();
      const res = await api('rec.save', { rec: d });
      let fallos = 0;
      for (const f of nuevosDocs) { try { await subirArchivo(res.rec.id, f); } catch (e) { fallos++; toast(`No se subió ${f.name}: ${e.message}`, 'err'); } }
      nuevosDocs.forEach((f) => { if (f.url) URL.revokeObjectURL(f.url); });
      LS.set('cg_ult', JSON.stringify(Object.assign({}, ult, { encargado: d.responsable_id })));
      S.recs = null;
      if (pre && pre.guardar) return;
      toastS('listo', fallos ? 'Guardada, pero faltó subir un documento' : nuevo && d.responsable_id && d.responsable_id !== S.user.id ? `Encargada a ${nomUser(d.responsable_id)}` : 'Guardada');
      router();
    } }].filter(Boolean),
    onMount: (el, cerrar) => {
      const q = (k) => $(`[name=${k}]`, el);
      if (v1110()) listaT = listaEditor(el, r.lista);
      if (listaT && pre && pre.agregarLista && !nuevo) listaT.agregarNombres(pre.agregarLista);
      if (v1120()) enlazarHorario(el);
      if (nuevo) enlazarCualEncargo(el, cerrar, 'tarea');
      enlazarDiasSemana(el); 
      
      const cp = $('[data-con-pago]', el); if (cp) cp.addEventListener('click', () => cambiarEncargo(el, cerrar, 'pago', v1220() ? { con_tarea: true } : null));
      const pintarQuien = () => {
        const cs = candidatos(q('area_id').value), kr = q('responsable_id').value || r.responsable_id || (nuevo && cs.some((u) => u.id === ult.encargado) ? ult.encargado : '');
        q('responsable_id').innerHTML = opts(cs.map((u) => ({ value: u.id, label: u.id === S.user.id ? `${u.nombre} (yo)` : u.nombre })), cs.some((u) => u.id === kr) ? kr : '', 'Nadie en específico');
      };
      pintarQuien();
      enlazarArea(el, pintarQuien);
      enlazarAdjuntos(el, $('#pgNuevos', el), nuevosDocs);
      el.addEventListener('input', () => { $('.err', el).textContent = ''; });
      $$('[data-doc]', el).forEach((b) => b.addEventListener('click', () => verArchivo(docs.find((a) => a.id === b.dataset.doc), { puede_editar: can('asistente') }, () => b.remove())));
      if (pre && pre.guardar) guardarSolo(el, pre.guardar);
    }
  });
}

const porDonde = (r) => (r.canal === 'telefono' ? 'en su teléfono' : 'por correo');
async function pedirMonto(x, boton) {
  if (boton) boton.disabled = true;
  const b = busy('Pidiendo el monto…');
  try {
    const r = await api('rec.pedirMonto', { id: x.id });
    toast(r.ya ? 'El monto ya se había pedido hoy' : r.avisado ? `Listo. Se le avisó a ${r.a_quien || 'quien te encargó el pago'} ${porDonde(r)}` : 'Listo, quedó pedido. Quien te encargó el pago lo verá en la app');
  } catch (e) { toast(e.message, 'err'); }
  finally { b.close(); }
  
  S.recs = null;
  router();
}

// alListo: a dónde seguir (por ejemplo, a registrar el pago) con el monto ya puesto.
function modalMonto(x, alListo) {
  const quien = x.encargado_id && x.encargado_id !== S.user.id ? nomUser(x.encargado_id) : '';
  const conRb = rbEncOn() && !!x.cobrar_a, deu = conRb ? nomDeu(x.cobrar_a) || 'otra persona' : '', antes = +x.por_cobrar > 0;
  modal({
    title: 'Poner monto',
    body: `<p class="pg-t"><b>${esc(x.concepto)}</b><br><small class="muted">${esc([nomArea(x.area_id), x.fecha ? fdate(x.fecha) : '', quien ? 'Lo paga ' + quien : ''].filter(Boolean).join(' · '))}</small></p>
      <label class="fld"><span>Monto de esta vez *</span><div class="money-in"><input name="monto" inputmode="decimal" autocomplete="off" placeholder="0.00"><select name="moneda" disabled><option>${esc(x.moneda || 'MXN')}</option></select></div></label>
      ${conRb ? `<div class="rb-box"><label class="fld"><span>¿Cuánto te reembolsa ${esc(deu)}?</span><input name="por_cobrar" inputmode="decimal" autocomplete="off" placeholder="Todo" value="${esc(parteDe(x) || (antes ? fmtMonto(x.por_cobrar) : ''))}"></label>
        ${partesRb()}<p class="hint" data-rb-hint></p></div>` : ''}
      <p class="hint" style="margin:0 0 4px">Después de este pago vuelve a quedar por confirmar.</p>
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar monto', cls: 'primary', onClick: async (el) => {
      const f = $('[name=monto]', el), monto = parseMonto(f.value);
      if (!(monto > 0)) { f.focus(); throw new Error('Escribe el monto de esta vez'); }
      const fp = $('[name=por_cobrar]', el), rp = fp ? parteReembolso(fp.value, monto) : { n: 0, parte: '' };
      if (rp.mal) { fp.focus(); throw new Error(rp.mal); }
      if (rp.n > monto) { fp.focus(); throw new Error('Lo que te reembolsan no puede ser mayor al monto del pago'); }
      // El servidor nuevo guarda el monto y la parte en un solo paso.
      const junto = conRb && partesOn(), r = await api('rec.monto', junto ? { id: x.id, monto, rb_parte: rp.parte, por_cobrar: rp.n > 0 ? rp.n : '' } : { id: x.id, monto });
      S.recs = null;
      let falta = false;
      if (junto) RECUERDA.poner('cg_rbparte', x.id, '');
      else if (conRb) {
        if (rp.n > 0 || antes) {
          try {
            const k = await guardarEncargo(x.id, { monto, reembolso: rp.n > 0 ? fmtMonto(rp.n) : '' }), pc = +k.por_cobrar || 0;
            falta = Math.abs((pc || monto) - (rp.n || monto)) > 0.004;
          } catch (e) { falta = true; }
        }
        RECUERDA.poner('cg_rbparte', x.id, rp.parte);
      }
      if (falta) {
        const abierto = $('.modal-wrap [name=cobrar_nombre]'); // el formulario quedó a la vista con el motivo
        toast('El monto quedó guardado, pero no la parte que te reembolsan. ' + (abierto ? 'Revísala aquí y guarda.' : 'Abre el pago con «Editar» y elígela ahí.'), 'err');
        if (!abierto) router();
        return;
      }
      toast(r.avisado && quien ? `Monto guardado. Se le avisó a ${quien} ${porDonde(r)}` : rp.n > 0 && rp.n < monto ? `Monto guardado. ${deu} te reembolsa ${money(rp.n, x.moneda)}` : 'Monto guardado');
      router();
      if (alListo) setTimeout(() => alListo(Object.assign({}, x, { monto, por_cobrar: rp.n || 0, rb_parte: rp.parte })), 0);
    } }],
    onMount: (el) => {
      const f = $('[name=monto]', el);
      f.addEventListener('blur', () => { const n = parseMonto(f.value); f.value = n ? fmtMonto(n) : ''; });
      f.addEventListener('input', () => { $('.err', el).textContent = ''; });
      const fp = $('[name=por_cobrar]', el);
      if (fp) {
        const pintar = () => { const m = parseMonto(f.value), rp = parteReembolso(fp.value, m); $('.err', el).textContent = ''; $('[data-rb-hint]', el).textContent = rp.falta ? `Se calcula al escribir el monto (${rp.parte}).` : textoReembolso(m, rp, x.moneda, `${deu} te reembolsa todo.`, 'pago'); };
        f.addEventListener('input', pintar); fp.addEventListener('input', pintar); enlazarPartesRb(el, fp, pintar); pintar();
      }
      f.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); $('.modal-f .btn.primary', el).click(); } });
      setTimeout(() => f.focus(), 80);
    }
  });
}


const v159 = () => !!S.cat && verCmp(S.cat.version || '0', '1.5.9') >= 0;
