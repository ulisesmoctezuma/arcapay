/* ARCAPAY: Pólizas y garantías. */
'use strict';
trozo('seguros', '1.31.0');
const FORMAS_POL = { anual: 'Anual', semestral: 'Semestral', trimestral: 'Trimestral', mensual: 'Mensual' };
const PAGOS_AL_ANO = { anual: 1, semestral: 2, trimestral: 4, mensual: 12 };
const nomSeguro = (x) => (x.clase === 'poliza' ? x.nombre || x.aseguradora || 'Póliza' : x.articulo);

function venceTag(x) {
  const v = x.clase === 'poliza' ? x.fin : x.vence, d = x.dias;
  if (!v) return '<span class="tag">Sin vencimiento</span>';
  if (d < 0) return `<span class="tag danger">${x.clase === 'poliza' ? 'Vencida' : 'Ya venció'}</span>`;
  if (d <= 30) return `<span class="tag warn">${esc(venceFrase(d, v).replace(/^v/, 'V'))}</span>`;
  return `<span class="tag ok">${x.clase === 'poliza' ? 'Vigente' : 'Con garantía'}</span>`;
}
function seguroSub(x, conTipo = true) {
  if (x.clase === 'poliza') return [conTipo ? tipoPol(x.tipo)[0] : '', x.nombre ? x.aseguradora : '', x.numero ? 'No. ' + x.numero : ''].filter(Boolean).join(' · ');
  return [[x.marca, x.modelo].filter(Boolean).join(' '), x.tienda].filter(Boolean).join(' · ');
}
function seguroItem(x) {
  const p = x.clase === 'poliza', v = p ? x.fin : x.vence, pg = p && x.pago;
  return `<a class="li seg-i" href="#/${p ? 'poliza' : 'garantia'}/${esc(x.id)}" data-seg="${esc(x.id)}">${ic(p ? tipoPol(x.tipo)[1] : 'garantia')}
    <div class="li-main"><b>${esc(nomSeguro(x))}</b>${seguroSub(x) ? `<small>${esc(seguroSub(x))}</small>` : ''}
      ${v ? `<small>${p ? 'Vigente hasta el' : 'Garantía hasta el'} ${esc(fdate(v))}</small>` : ''}
      ${pg && pg.tipo === 'rec' && pg.proxima ? `<small data-prox>Próximo pago: ${money(pg.monto, pg.moneda)}, ${esc(cuandoTxt(pg.proxima))}</small>` : ''}</div>
    <div class="seg-s">${venceTag(x)}</div>${ic('chevR', 'muted')}</a>`;
}
async function vSeguros(_, q) {
  const ok = guard();
  if (!segurosOn()) return go('#/inicio', true);
  const ver = q.ver === 'garantias' ? 'garantias' : 'polizas', adm = can('admin');
  view(`<header class="ph nw"><div><h1>Pólizas y garantías</h1><p class="sub">${adm ? 'Tus seguros con su pago y sus documentos, y las garantías de lo que compras' : 'Las que te compartieron, para consultarlas'}</p></div>
      ${adm ? `<div class="ph-actions"><button class="btn sm primary" id="bNuevoSeg">${ic('plus')}<span>${ver === 'garantias' ? 'Nueva garantía' : 'Nueva póliza'}</span></button></div>` : ''}</header>
    <nav class="tabs"><a href="#/seguros" class="${ver === 'polizas' ? 'on' : ''}" id="tPol">Pólizas</a><a href="#/seguros?ver=garantias" class="${ver === 'garantias' ? 'on' : ''}" id="tGar">Garantías</a></nav>
    <div id="segs"><div class="skel h200"></div></div>`);
  const nb = $('#bNuevoSeg'); if (nb) nb.addEventListener('click', () => (ver === 'garantias' ? formGarantia(null) : formPoliza(null)));
  const r = await api('seguros.list');
  if (!ok()) return;
  $('#tPol').textContent = `Pólizas (${r.polizas.length})`; $('#tGar').textContent = `Garantías (${r.garantias.length})`;
  const lista = ver === 'garantias' ? r.garantias : r.polizas;
  const vacio = ver === 'garantias' ? (adm ? 'Aún no hay garantías. Guarda aquí la garantía y el ticket de lo que compras (también desde el gasto, con «Garantía»): te aviso 30 días antes de que venza.' : 'No te han compartido garantías')
    : adm ? 'Aún no hay pólizas. Toca «Nueva póliza» y sube su PDF: lleno sus datos por ti y aquí verás su vigencia, su pago y a quién llamar en un siniestro. Te aviso 30 días antes de que venza.' : 'No te han compartido pólizas';
  $('#segs').innerHTML = lista.length ? `<section class="card" style="padding:4px 12px" id="segLista">${lista.map(seguroItem).join('')}</section>` : `<section class="card">${empty(vacio, ver === 'garantias' ? 'garantia' : 'shield')}</section>`;
}
async function vSeguro([clase, id]) {
  const ok = guard();
  if (!segurosOn()) return go('#/inicio', true);
  view('<div class="skel h120"></div><div class="skel h200"></div>');
  const x = (await api('seguros.get', { id })).item;
  if (!ok()) return;
  const p = x.clase === 'poliza', t = tipoPol(x.tipo), M = (n) => money(n, x.moneda || 'MXN'), adm = x.puede_editar;
  const telA = (n, label, id2) => (n ? `<a class="btn sm" id="${id2}" href="tel:${esc(String(n).replace(/[^0-9+]/g, ''))}">${ic('llamada')}${label}</a>` : '');
  const fila = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
  const vig = p ? (x.inicio && x.fin ? `Del ${fdate(x.inicio)} al ${fdate(x.fin)}` : x.fin ? `Hasta el ${fdate(x.fin)}` : '') : x.vence ? `Garantía hasta el ${fdate(x.vence)}` : '';
  const multi = (v) => esc(v).replace(/\n/g, '<br>');
  const datos = p ? [
    fila('Aseguradora', esc(x.aseguradora)), fila('Número de póliza', x.numero ? `<span data-copiar>${esc(x.numero)}</span>` : ''),
    fila('Vehículo', x.tipo === 'auto' ? esc(x.vehiculo) : ''), fila('Titular', esc(x.titular)), fila('Asegurados', x.tipo !== 'auto' ? multi(x.asegurados) : ''),
    fila('Suma asegurada', esc(x.suma)), fila('Deducible', esc(x.deducible)), fila('Coaseguro', esc(x.coaseguro)),
    fila('Prima', x.prima !== '' && x.prima !== undefined && +x.prima > 0 ? `${M(x.prima)}${x.forma_pago ? `<br><small class="muted">Pago ${esc(FORMAS_POL[x.forma_pago] || x.forma_pago).toLowerCase()}</small>` : ''}` : ''),
    fila('Agente', x.agente || x.agente_tel ? `${esc(x.agente)}${x.agente_tel ? `<br><a class="link" href="tel:${esc(String(x.agente_tel).replace(/[^0-9+]/g, ''))}">${esc(x.agente_tel)}</a>` : ''}` : ''),
    fila('Siniestros y asistencia', x.tel_siniestros ? `<a class="link" href="tel:${esc(String(x.tel_siniestros).replace(/[^0-9+]/g, ''))}">${esc(x.tel_siniestros)}</a>` : ''),
    fila('Área', esc(nomArea(x.area_id))), fila('Notas', multi(x.notas))
  ] : [
    fila('Marca y modelo', esc([x.marca, x.modelo].filter(Boolean).join(' '))), fila('Número de serie', esc(x.serie)), fila('Tienda o proveedor', esc(x.tienda)),
    fila('Fecha de compra', x.compra ? esc(fdate(x.compra)) : ''), fila('Precio', x.monto !== '' && +x.monto > 0 ? M(x.monto) : ''),
    fila('Compra registrada', x.gasto ? `<a class="link" href="#/gasto/${esc(x.gasto.id)}">${esc(x.gasto.concepto)}</a><br><small class="muted">${esc(fdate(x.gasto.fecha))} · ${money(x.gasto.monto, x.gasto.moneda)}</small>` : ''),
    fila('Área', esc(nomArea(x.area_id))), fila('Notas', multi(x.notas))
  ];
  
  let pagoCard = '';
  if (p && adm) {
    const pg = x.pago, pagos = x.pagos || [];
    const cab = !pg ? `<p class="hint" style="margin-top:0">Liga esta póliza a su pago programado o a su cuenta por pagar para ver aquí el próximo pago y los que ya se hicieron.</p>
        <div class="row-btns"><button class="btn sm primary" id="bProgPago">${ic('repeat')}Programar su pago</button><button class="btn sm" id="bLigarPago">${ic('layers')}Ligar un pago que ya existe</button></div>`
      : pg.tipo === 'rec' ? `<p style="margin:0 0 4px"><b>${esc(pg.nombre)}</b></p><p class="hint" style="margin:0 0 8px" data-pago-prox>${pg.proxima ? `Próximo pago: <b>${money(pg.monto, pg.moneda)}</b>, ${esc(cuandoTxt(pg.proxima))} · ${esc(freqTxt(pg))}` : 'Sin pagos programados por ahora'}</p>
        <a class="link" href="#/pagos?ver=programados">Ver en Programados</a>`
        : `<p style="margin:0 0 4px"><b>${esc(pg.concepto)}</b></p><p class="hint" style="margin:0 0 8px" data-pago-prox>${pg.estado === 'Abierta' ? `Falta <b>${money(pg.saldo, pg.moneda)}</b> de ${money(pg.total, pg.moneda)}` : esc(pg.estado)}</p>
        <a class="link" href="#/porpagar?abre=${esc(pg.id)}">Ver la cuenta por pagar</a>`;
    pagoCard = `<section class="card" id="segPago"><div class="card-h"><h3>Su pago</h3></div>${cab}
      ${pg ? `<h4 class="lst-gh">Pagos hechos (${pagos.length})</h4>${pagos.length ? `<div data-pagos>${pagos.map((g) => `<a class="li" href="#/gasto/${esc(g.id)}"><div class="li-main"><b>${esc(fdate(g.fecha))}</b><small>${esc(g.estatus)}</small></div><b class="seg-m">${money(g.monto, g.moneda)}</b>${ic('chevR', 'muted')}</a>`).join('')}</div>` : '<p class="hint" style="margin:4px 0 0">Aún no hay pagos registrados.</p>'}` : ''}</section>`;
  }
  const docs = x.archivos || [];
  view(`<a class="back" href="#/seguros${p ? '' : '?ver=garantias'}">${ic('chevL')}Pólizas y garantías</a>
    <div class="form-cols"><div>
    <section class="card" id="segMain">
      <p class="eyebrow seg-eb">${ic(p ? t[1] : 'garantia')}${esc(p ? t[0] : 'Garantía')}</p>
      <h1 style="font-size:20px;margin:4px 0 6px">${esc(nomSeguro(x))}</h1>
      ${seguroSub(x, false) ? `<p class="muted" style="margin:0 0 8px">${esc(seguroSub(x, false))}</p>` : ''}
      <div class="det-tags">${venceTag(x)}${adm && x.compartida ? '<span class="tag">Compartida</span>' : ''}</div>
      ${vig ? `<p style="margin:10px 0 0" data-vig>${esc(vig)}</p>` : ''}
      <div class="actions" style="margin-top:16px">${p ? telA(x.tel_siniestros, 'Llamar a siniestros', 'bTelSin') + telA(x.agente_tel, 'Llamar al agente', 'bTelAg') : ''}
        ${adm ? `<button class="btn sm" id="bEditSeg">${ic('edit')}Editar</button><button class="btn sm ghost danger fin" id="bDelSeg">${ic('trash')}Eliminar</button>` : ''}</div>
    </section>
    ${pagoCard}</div>
    <section class="card"><dl class="kv">${datos.join('') || '<dt>Datos</dt><dd class="muted">Sin datos</dd>'}</dl></section></div>
    <section class="card" id="segDocs">
      <div class="card-h"><h3>Documentos (${docs.length})</h3></div>
      <div class="files">${docs.map((a) => `<div class="ftile" data-ver="${esc(a.id)}">${ic(a.mime === 'application/pdf' ? 'file' : 'image')}<b>${esc(a.tipo_doc)}</b><small>${kb(a.bytes)} · ${esc(fdateS(String(a.creado).slice(0, 10)))}</small></div>`).join('')}</div>
      ${docs.length ? '' : empty(p ? (adm ? 'Sube aquí la póliza en PDF, la credencial o tarjeta y los recibos' : 'Sin documentos') : (adm ? 'Sube aquí la garantía, el ticket o la factura y el manual' : 'Sin documentos'), 'clip')}
      ${adm ? `<div class="row-btns" style="margin-top:12px"><button class="btn" id="bScanSeg">${ic('camera')}Escanear</button><button class="btn" id="bPickSeg">${ic('upload')}Subir archivo</button></div>` : ''}
    </section>`);
  $$('[data-ver]').forEach((el) => el.addEventListener('click', () => verArchivo(docs.find((a) => a.id === el.dataset.ver), { puede_editar: adm }, () => router())));
  const tipos = (p ? S.cat.seguros.docs_poliza : S.cat.seguros.docs_garantia) || ['Otro'];
  const subir = async (list) => {
    if (!list || !list.length) return;
    const elegidos = await elegirTiposSeguro(list, tipos, p);
    if (!elegidos) return;
    const b = busy('Subiendo…');
    try { for (let i = 0; i < elegidos.length; i++) { b.set(`Subiendo ${i + 1} de ${elegidos.length}…`); await subirArchivo(x.id, elegidos[i]); } toastS('listo', elegidos.length === 1 ? 'Documento agregado' : 'Documentos agregados'); }
    catch (e) { toast(e.message, 'err'); } finally { b.close(); }
    router();
  };
  const bs = $('#bScanSeg'); if (bs) bs.addEventListener('click', async () => { const f = await escanear(); if (f) subir([f]); });
  const bp = $('#bPickSeg'); if (bp) bp.addEventListener('click', async () => subir(await elegirArchivos()));
  const be = $('#bEditSeg'); if (be) be.addEventListener('click', () => (p ? formPoliza(x) : formGarantia(x)));
  const bd = $('#bDelSeg');
  if (bd) bd.addEventListener('click', async () => {
    if (!(await confirmar(p ? 'Eliminar póliza' : 'Eliminar garantía', `Se quitará «${nomSeguro(x)}» de la lista. Sus documentos se conservan en tu Drive y queda en la bitácora.${p && x.pago ? ' Su pago no se toca.' : ''}`, 'Eliminar', true))) return;
    try { await api('seguros.delete', { id: x.id }); toast(p ? 'Póliza eliminada' : 'Garantía eliminada'); go('#/seguros' + (p ? '' : '?ver=garantias'), true); } catch (e) { toast(e.message, 'err'); }
  });
  const bpp = $('#bProgPago');
  if (bpp) bpp.addEventListener('click', () => {
    const n = PAGOS_AL_ANO[x.forma_pago] || 1, frec = x.forma_pago && S.cat.frecuencias.includes(x.forma_pago) ? x.forma_pago : 'unica';
    formPago(null, { area_id: x.area_id, nombre: 'Póliza ' + nomSeguro(x) + (x.aseguradora && x.nombre ? ' ' + x.aseguradora : ''), monto: +x.prima > 0 ? Math.round(x.prima / n * 100) / 100 : '', moneda: x.moneda || 'MXN',
      frecuencia: frec, proxima: x.fin && x.fin >= today() && n === 1 ? x.fin : today(),
      alGuardar: async (rec) => { await api('seguros.save', { poliza: { id: x.id, rec_id: rec.id } }); } });
  });
  const blp = $('#bLigarPago'); if (blp) blp.addEventListener('click', () => formPoliza(x, true));
}
function elegirTiposSeguro(list, tipos, poliza) {
  const sug = (f) => { const m = f.mime || (f.file ? mimeOf(f.file) : ''); return poliza ? (m === 'application/pdf' ? 'Póliza' : 'Credencial o tarjeta') : (m === 'application/pdf' ? 'Garantía' : 'Ticket o factura'); };
  return new Promise((res) => {
    let done = false;
    modal({
      title: 'Tipo de documento',
      body: list.map((f, i) => `<label class="fld"><span>${esc(f.name)}</span><select data-i="${i}">${opts(tipos.map((t) => ({ value: t, label: t })), tipos.includes(sug(f)) ? sug(f) : tipos[0])}</select></label>`).join(''),
      actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Subir', cls: 'primary', onClick: (el) => { $$('[data-i]', el).forEach((s2) => { list[+s2.dataset.i].tipo_doc = s2.value; }); done = true; res(list); } }],
      onClose: () => { if (!done) res(null); }
    });
  });
}


const PDFJS = { lib: 'pdfjs.min.mjs', worker: 'pdfjs.worker.min.mjs', huellaLib: 'sha384-YzR7Q88uWohu1vX4vuDiPCeT46Pk8qPXuDLcDO7a/LOb6syUvYvYYcQclRT2VSPT',
  huellaWorker: 'sha384-xmo046yHKZIFB8fX6VJCV8nUAOARH/5lJdjB/bgsbvRwnVXay7R4ebX/EkVjhHoT', red: 'https:\u002F/cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/legacy/build/' };
function b64DeBytes(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}

async function traeConHuella(fuentes, huella) {
  for (const u of fuentes) {
    try {
      const r = await fetch(u, { credentials: 'omit' });
      if (!r.ok) continue;
      const buf = await r.arrayBuffer();
      if ('sha384-' + b64DeBytes(await crypto.subtle.digest('SHA-384', buf)) !== huella) continue;
      return URL.createObjectURL(new Blob([buf], { type: 'text/javascript' }));
    } catch (e) {  }
  }
  throw new Error('No pude cargar el lector de PDF. Revisa tu conexión e inténtalo otra vez.');
}
let pdfJsP = null;
function cargarPdfJs() {
  if (pdfJsP) return pdfJsP;
  
  const fuentes = (archivo, enRed) => { const f = [], suya = IS_GAS ? archivoDeApp(S.cat && S.cat.config.url_app, archivo) : archivo; if (suya) f.push(suya); f.push(PDFJS.red + enRed); return f; };
  pdfJsP = (async () => {
    const [lib, wk] = await Promise.all([traeConHuella(fuentes(PDFJS.lib, 'pdf.min.mjs'), PDFJS.huellaLib), traeConHuella(fuentes(PDFJS.worker, 'pdf.worker.min.mjs'), PDFJS.huellaWorker)]);
    const m = await import(lib);
    m.GlobalWorkerOptions.workerSrc = wk;
    return m;
  })().catch((e) => { pdfJsP = null; throw e; });
  return pdfJsP;
}

async function piezasPdf(file, maxHojas) {
  const pdfjs = await cargarPdfJs();
  const tarea = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, disableFontFace: true, verbosity: 0 });
  let doc;
  try { doc = await tarea.promise; }
  catch (e) { tarea.destroy(); throw new Error(e && e.name === 'PasswordException' ? 'El PDF tiene contraseña y no lo pude abrir.' : 'No pude abrir ese PDF.'); }
  try {
    const hojas = [];
    for (let p = 1; p <= Math.min(doc.numPages, maxHojas || 8); p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      hojas.push(tc.items.filter((it) => it.str && it.str.trim()).map((it) => ({ s: it.str.normalize('NFC').replace(/\s+/g, ' ').trim(), x: it.transform[4], y: it.transform[5], w: it.width })));
    }
    return hojas;
  } finally { tarea.destroy(); }
}


const PL_MESES = { ENE: 1, JAN: 1, FEB: 2, MAR: 3, ABR: 4, APR: 4, MAY: 5, JUN: 6, JUL: 7, AGO: 8, AUG: 8, SEP: 9, SET: 9, OCT: 10, NOV: 11, DIC: 12, DEC: 12 };
const PL_ROTULO = /^(NOMBRE|CODIGO|CLAVE|R\.?F\.?C|DIRECCION|DOMICILIO|FECHA|MONEDA|FORMA|PLAZO|CONDUCTO|AGENTE|POLIZA|NO\.|NUMERO|VIGENCIA|DESDE|HASTA|CATEGORIA|DESCRIPCION|SERIE|MODELO|PLACAS?|MOTOR|USO|PROCEDENCIA|SUMA|DEDUCIBLE|COASEGURO|EDAD|SEXO|REFERENCIA|TELEFONO|CORREO|PRIMA|IMPORTE|TOTAL|CONTRATANTE|ASEGURADO|BENEFICIARIO|CONDUCTOR)\b/;
const PL_ASEG = [[/GRUPO NACIONAL PROVINCIAL|\bGNP\b/, 'GNP'], [/\bAXA\b/, 'AXA'], [/QUALITAS/, 'Qualitas'], [/\bHDI\b/, 'HDI'], [/\bCHUBB\b/, 'Chubb'], [/METLIFE/, 'MetLife'],
  [/ALLIANZ/, 'Allianz'], [/MAPFRE/, 'Mapfre'], [/\bBUPA\b/, 'BUPA'], [/SEGUROS MONTERREY|NEW YORK LIFE/, 'Seguros Monterrey'], [/INBURSA/, 'Inbursa'], [/BANORTE/, 'Banorte'],
  [/ZURICH/, 'Zurich'], [/SEGUROS ATLAS/, 'Seguros Atlas'], [/\bSURA\b/, 'SURA'], [/PLAN SEGURO/, 'Plan Seguro'], [/AFIRME/, 'Afirme'], [/EL POTOSI/, 'El Potosí'], [/\bGMX\b/, 'GMX']];
const plN = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').toUpperCase().replace(/\s+/g, ' ').trim();

function plFecha(t) {
  for (const m of String(t).matchAll(/(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\s?[/.\- ]\s?([A-Z]{3,10}|\d{1,2})\s?[/.\- ]\s?(\d{4})|(\d{1,2}) DE ([A-Z]+) DEL? (\d{4})/g)) {
    const [a, mm, d] = m[1] ? [+m[1], m[2], +m[3]] : m[4] ? [+m[6], m[5], +m[4]] : [+m[9], m[8], +m[7]];
    const mes = /^\d+$/.test(mm) ? +mm : PL_MESES[mm.slice(0, 3)];
    if (!mes || a < 1990 || a > 2100) continue;
    const f = `${a}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (ymdOf(new Date(f + 'T12:00:00')) === f) return f;
  }
  return '';
}

function plCifra(s) {
  const m = plN(s).replace(/ ?\(\d\)$/, '').match(/^(US)?\$? ?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?) ?(PESOS|M\.?N\.?|MXN|DLS\.?|USD|DOLARES)?$/);
  return m ? { n: +m[2].replace(/,/g, ''), usd: !!m[1] || /DLS|USD|DOLAR/.test(m[3] || '') } : null;
}
const plMonto = (s) => { const c = plCifra(s); return c ? c.n : 0; };
const plDinero = (s) => { const c = plCifra(s); return c && c.n ? (c.usd ? 'US$' : '$') + c.n.toLocaleString('es-MX', { maximumFractionDigits: 2 }) : ''; };
const plPct = (s) => { const m = plN(s).match(/^(\d{1,3}(?:\.\d+)?)\s?%$/); return m ? m[1] + '%' : ''; };

const plTitulo = (s) => (s !== s.toUpperCase() ? s : s.toLowerCase().replace(/(^|[\s.'-])(\p{L})/gu, (x, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y) /g, (x) => x.toLowerCase()));
const plFrase = (s) => { const t = String(s).toLowerCase(); return (t.charAt(0).toUpperCase() + t.slice(1)).replace(/\b(gnp|rc|dm|axa|hdi)\b/g, (x) => x.toUpperCase()); };
const plNombre = (o) => { const w = o.n.split(' '); return w.length >= 2 && w.length <= 8 && /^[A-ZÑ][A-ZÑ0-9&.,' -]+$/.test(o.n) && (o.n.match(/[A-ZÑ]/g) || []).length >= o.n.length * 0.7 && !PL_ROTULO.test(o.n); };
function plModelo(hojas) {
  const todas = [], lineas = [];
  hojas.forEach((items, pg) => {
    let cur = null;
    items.map((it) => Object.assign({ pg, n: plN(it.s) }, it)).filter((it) => it.n).sort((a, b) => b.y - a.y || a.x - b.x).forEach((it) => {
      todas.push(it);
      if (cur && Math.abs(cur.y - it.y) <= 3) cur.items.push(it); else { cur = { pg, y: it.y, items: [it] }; lineas.push(cur); }
    });
  });
  lineas.forEach((l) => { l.items.sort((a, b) => a.x - b.x); l.t = l.items.map((i) => i.n).join(' '); });
  return { todas, lineas, texto: lineas.map((l) => l.t).join('\n') };
}
const plDerecha = (M, it, max) => M.todas.filter((o) => o !== it && o.pg === it.pg && Math.abs(o.y - it.y) <= 3 && o.x >= it.x + it.w - 2 && o.x - (it.x + it.w) <= (max || 260)).sort((a, b) => a.x - b.x);
function plAbajo(M, it) {
  const c = M.todas.filter((o) => o !== it && o.pg === it.pg && o.y < it.y - 3 && o.y > it.y - 30 && o.x < it.x + it.w + 6 && o.x + o.w > it.x - 6);
  if (!c.length) return [];
  const y = Math.max(...c.map((o) => o.y));
  return c.filter((o) => y - o.y <= 3).sort((a, b) => a.x - b.x);
}

function plValor(M, re, ok) {
  for (const it of M.todas) {
    if (!re.test(it.n)) continue;
    for (const o of [plDerecha(M, it)[0], plAbajo(M, it)[0]]) if (o && !PL_ROTULO.test(o.n) && (!ok || ok(o))) return o.s;
  }
  
  for (const it of M.todas) {
    const k = it.n.indexOf(':');
    if (k < 1 || !re.test(it.n.slice(0, k))) continue;
    const s = it.s.slice(k + 1).trim(), o = { s, n: plN(s) };
    if (o.n && !PL_ROTULO.test(o.n) && (!ok || ok(o))) return s;
  }
  return '';
}

function plCoberturas(M) {
  const cab = M.lineas.find((l) => l.items.some((i) => /^SUMA ASEGURADA$/.test(i.n)) && l.items.some((i) => /^DEDUCIBLE$/.test(i.n)));
  if (!cab) return [];
  const col = (k, re) => { const i = cab.items.find((o) => re.test(o.n)); return i ? { k, c: i.x + i.w / 2, x: i.x, fin: i.x + i.w } : null; };
  const cols = [col('suma', /^SUMA ASEGURADA$/), col('ded', /^DEDUCIBLE$/), col('coa', /^COASEGURO$/)].filter(Boolean);
  
  const x0 = Math.min(...cols.map((c) => c.x)) - 2, xMax = Math.max(...cols.map((c) => c.fin)) + 12;
  const out = [], conector = /\b(DE|DEL|EL|LA|LOS|LAS|EN|POR|Y|A|PARA|CON)$/;
  let pend = [], antes = cab.y;
  for (const l of M.lineas.filter((o) => o.pg === cab.pg && o.y < cab.y - 3)) {
    const items = l.items.filter((i) => i.x < xMax);
    if (!items.length) continue;
    if (antes - l.y > 40 || out.length >= 30) break;
    antes = l.y;
    const nom = items.filter((i) => i.x + i.w <= x0), vals = items.filter((i) => i.x + i.w > x0);
    const txt = nom.map((i) => i.s).join(' ').replace(/^[-\u2010-\u2015\u2212]\s*/, '').trim(), n = plN(txt);
    if (/^TOTAL/.test(n) || items.some((i) => /^TOTAL/.test(i.n))) break;
    if (!vals.length) {
      if (!n) continue;
      
      const ult = out[out.length - 1];
      if (ult && !pend.length && (/^[a-záéíóúñ]/.test(txt) || conector.test(ult.n))) { ult.nombre += ' ' + txt; ult.n = plN(ult.nombre); } else pend.push(txt);
      continue;
    }
    const nombre = pend.concat(txt ? [txt] : []).join(' ').trim();
    pend = [];
    if (!nombre) continue;
    const f = { nombre, n: plN(nombre), suma: '', ded: '', coa: '' };
    vals.forEach((v) => { const c = v.x + v.w / 2, k = cols.slice().sort((a, b) => Math.abs(a.c - c) - Math.abs(b.c - c))[0].k; f[k] = f[k] || v.s; });
    out.push(f);
  }
  return out;
}

function plAsegurados(M) {
  const lista = M.todas.find((x) => /^(ASEGURADO ?\(S\)|ASEGURADOS|LISTADO DE ASEGURADOS|RELACION DE ASEGURADOS)$/.test(x.n) && M.todas.some((o) => o.pg === x.pg && o.y < x.y && x.y - o.y < 60 && /^NOMBRE( DEL ASEGURADO)?$/.test(o.n)));
  if (!lista) return [];
  const et = M.todas.filter((o) => o.pg === lista.pg && o.y < lista.y && lista.y - o.y < 60 && /^NOMBRE( DEL ASEGURADO)?$/.test(o.n)).sort((a, b) => b.y - a.y)[0];
  const nombres = [];
  let antes = et.y;
  for (const l of M.lineas.filter((o) => o.pg === et.pg && o.y < et.y - 3)) {
    if (antes - l.y > 25 || nombres.length >= 20) break;
    const n = l.items.find((o) => o.x < et.x + et.w + 6 && o.x + o.w > et.x - 6 && plNombre(o));
    if (!n) { if (nombres.length) break; continue; }
    antes = l.y;
    nombres.push(n.s);
  }
  const marca = M.todas.find((x) => /\(TITULAR\)$/.test(x.n)), tit = marca && plAbajo(M, marca).find(plNombre);
  return nombres.map((s) => plTitulo(s) + (tit && plN(tit.s) === plN(s) ? ' (titular)' : ''));
}

function plTel(M, re) {
  for (let i = 0; i < M.lineas.length; i++) {
    const m0 = M.lineas[i].t.match(re);
    if (!m0) continue;
    const t = M.lineas[i].t.slice(m0.index) + ' ' + (M.lineas[i + 1] && M.lineas[i + 1].pg === M.lineas[i].pg ? M.lineas[i + 1].t : '');
    const m = t.match(/(?:\+?52[ .-]?)?(?:\(?\d{2,3}\)?[ .-])?\d{3,4}[ .-]\d{4}\b/);
    if (m && m[0].replace(/\D/g, '').length >= 10) return m[0].trim();
  }
  return '';
}

function leerPoliza(hojas) {
  const M = plModelo(hojas), T = M.texto, o = {};
  if (!M.todas.length) return o;
  
  const aseg = PL_ASEG.map(([re, nom]) => [nom, (T.match(new RegExp(re.source, 'g')) || []).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1])[0];
  if (aseg) o.aseguradora = aseg[0];
  
  const veh = /VEHICULO ASEGURADO|DATOS DEL VEHICULO|\bPLACAS?\b/.test(T);
  o.tipo = veh ? 'auto' : /GASTOS MEDICOS MAYORES|\bGMM\b|SEGURO MEDICO|GASTOS MEDICOS/.test(T) ? 'gmm' : /SEGURO DE VIDA|\bVIDA (INDIVIDUAL|ENTERA|TEMPORAL)/.test(T) ? 'vida' : /\bHOGAR\b|CASA HABITACION/.test(T) ? 'hogar' : '';
  if (!o.tipo) delete o.tipo;
  
  o.numero = plValor(M, /^(NO\.?|NUM\.?|NUMERO|N[°º])? ?(DE )?POLIZA:?$|^POLIZA (NO\.?|NUM(ERO)?\.?|#):?$/, (x) => /^[A-Z0-9][A-Z0-9/ -]{3,}$/.test(x.n) && /\d/.test(x.n));
  if (!o.numero) for (const m of T.matchAll(/POLIZA ?(?:NO\.?|NUM(?:ERO)?\.?|#)? ?:? ?([A-Z0-9][A-Z0-9/-]{4,})/g)) if (/\d/.test(m[1])) { o.numero = m[1]; break; }
  
  const pares = [];
  for (let i = T.indexOf('DESDE'); i >= 0; i = T.indexOf('DESDE', i + 1)) {
    const a = plFecha(T.slice(i, i + 60)), j = T.indexOf('HASTA', i);
    const b = a && j > i && j - i < 400 ? plFecha(T.slice(j, j + 60)) : '';
    if (b > a) pares.push([a, b]);
  }
  
  for (let i = T.indexOf('VIGENCIA'); !pares.length && i >= 0; i = T.indexOf('VIGENCIA', i + 1)) {
    const t = T.slice(i, i + 160).replace(/\n/g, ' '), m = [...t.matchAll(/\d{1,2} ?[/.\- ] ?(?:[A-Z]{3,10}|\d{1,2}) ?[/.\- ] ?\d{4}|\d{4}-\d{2}-\d{2}/g)].map((x) => plFecha(x[0])).filter(Boolean);
    if (m.length >= 2 && m[1] > m[0]) pares.push([m[0], m[1]]);
  }
  const dura = (p) => new Date(p[1]) - new Date(p[0]);
  if (pares.length) [o.inicio, o.fin] = pares.sort((a, b) => dura(b) - dura(a))[0];
  
  
  const pagar = M.todas.find((x) => x.n === 'PAGAR' && M.todas.some((o) => o.pg === x.pg && /^IMPORTE TOTAL A$/.test(o.n) && o.y > x.y && o.y - x.y < 16 && Math.abs(o.x - x.x) < 4));
  const pagarV = pagar ? (plDerecha(M, pagar).find((x) => plMonto(x.s) > 0) || {}).s : '';
  const prima = [/^IMPORTE TOTAL ACTUAL:?$/, /^PRIMA TOTAL( ANUAL)?:?$/, /^IMPORTE POR PAGAR:?$/].map((re) => plValor(M, re, (x) => plMonto(x.s) > 0)).find(Boolean) || pagarV
    || [/^(IMPORTE )?TOTAL A PAGAR:?$/, /^TOTAL FACTURADO:?$/, /^IMPORTE TOTAL:?$/].map((re) => plValor(M, re, (x) => plMonto(x.s) > 0)).find(Boolean);
  if (prima) o.prima = plMonto(prima);
  else { const m = T.match(/(?:PRIMA TOTAL|IMPORTE POR PAGAR|TOTAL A PAGAR) ?:? ?\$? ?(\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})/); if (m) o.prima = plMonto(m[1]); }
  const mon = plN(plValor(M, /^MONEDA:?$/, (x) => /NACIONAL|PESOS|M\.?N\.?|MXN|DOLAR|USD|DLLS/.test(x.n)) || (T.match(/MONEDA:? (NACIONAL|PESOS|DOLARES|USD|MXN)/) || [])[1] || '');
  if (mon) o.moneda = /DOLAR|USD|DLLS/.test(mon) ? 'USD' : 'MXN';
  const formas = (s) => (/ANUAL|CONTADO|UNA EXHIBICION|PAGO UNICO/.test(s) ? 'anual' : /SEMESTRAL/.test(s) ? 'semestral' : /TRIMESTRAL/.test(s) ? 'trimestral' : /MENSUAL/.test(s) ? 'mensual' : '');
  o.forma_pago = formas(plN(plValor(M, /^FORMA DE PAGO:?$/, (x) => !!formas(x.n)))) || formas((T.match(/FORMA DE PAGO:? ([A-Z ]{5,20})/) || [])[1] || '');
  const plazo = +((plN(plValor(M, /^PLAZO (PARA|DE) (EL )?PAGO:?$/, (x) => /^\d+ ?DIAS?\b/.test(x.n))).match(/^\d+/) || [])[0] || (T.match(/PLAZO (?:PARA|DE) (?:EL )?PAGO:? (\d+) ?DIAS/) || [])[1] || 0);
  
  const tit = plValor(M, /^(CONTRATANTE|NOMBRE DEL CONTRATANTE):?$/, plNombre) || plValor(M, /^NOMBRE:?$/, plNombre) || plValor(M, /^(ASEGURADO( TITULAR)?|TITULAR|NOMBRE DEL ASEGURADO):?$/, plNombre);
  if (tit) o.titular = plTitulo(tit);
  
  const ag = plValor(M, /^(AGENTE|NOMBRE DEL AGENTE|AGENTE DE SEGUROS):?$/, (x) => plNombre({ n: x.n.replace(/^\d+ /, '') }));
  if (ag) o.agente = plTitulo(ag.replace(/^\d+\s+/, ''));
  o.agente_tel = plTel(M, /^(TEL(EFONO)?|CEL(ULAR)?)\.?:? (DEL )?AGENTE|^(AGENTE|NOMBRE DEL AGENTE):? .*\b(TEL|TELEFONO|CEL|CELULAR|WHATSAPP)\b/);
  o.tel_siniestros = plTel(M, /SINIESTRO|CABINA|EMERGENCIA|ACCIDENTE|ASISTENCIA VIAL/) || plTel(M, /LINEA UNICA DE ATENCION|LINEA [A-Z]+ AL\b/);
  const notas = [];
  if (o.tipo === 'auto') {
    
    const cab = M.todas.find((x) => /^(VEHICULO ASEGURADO|DATOS DEL VEHICULO)$/.test(x.n));
    let desc = '';
    if (cab) {
      const et = M.todas.filter((x) => x.pg === cab.pg && x.y < cab.y && cab.y - x.y < 45 && /^(DESCRIPCION|VEHICULO|MARCA Y MODELO|UNIDAD):?$/.test(x.n)).sort((a, b) => b.y - a.y)[0];
      const v = et && [plAbajo(M, et)[0], plDerecha(M, et)[0]].find((x) => x && !PL_ROTULO.test(x.n));
      if (v) desc = v.s;
    }
    if (!desc) desc = plValor(M, /^(DESCRIPCION DEL VEHICULO|VEHICULO|MARCA Y MODELO|UNIDAD):?$/, (x) => /[A-Z]{3}/.test(x.n));
    if (!desc) desc = [plValor(M, /^MARCA:?$/), plValor(M, /^(SUBMARCA|LINEA|VERSION):?$/)].filter(Boolean).join(' ');
    const anio = plValor(M, /^(MODELO|ANO|ANO MODELO):?$/, (x) => /^(19|20)\d{2}$/.test(x.n));
    const placas = plValor(M, /^(PLACAS?|NO\.? DE PLACAS?):?$/, (x) => /^[A-Z0-9-]{5,10}$/.test(x.n) && /\d/.test(x.n) && /[A-Z]/.test(x.n));
    const serie = plValor(M, /^(SERIE|NO\.? DE SERIE|NUMERO DE SERIE|NIV|VIN):?$/, (x) => /^[A-HJ-NPR-Z0-9]{17}$/.test(x.n));
    o.vehiculo = [desc && desc + (anio && !desc.includes(anio) ? ' ' + anio : ''), placas && 'Placas ' + placas, serie && 'Serie ' + serie].filter(Boolean).join(' · ');
    if (desc) o.nombre = plTitulo(plN(desc).split(' ').slice(0, 2).join(' ')) + (anio ? ' ' + anio : '');
    
    const cob = plCoberturas(M), dm = cob.find((f) => /^DANOS MATERIALES( PERDIDA TOTAL)?$/.test(f.n)) || cob.find((f) => /^DANOS MATERIALES/.test(f.n)), robo = cob.find((f) => /^ROBO/.test(f.n));
    const ded = (s) => plDinero(s) || plPct(s);
    const valor = /VALOR CONVENIDO/.test(T) ? 'Valor convenido' : /VALOR COMERCIAL/.test(T) ? 'Valor comercial' : /VALOR FACTURA/.test(T) ? 'Valor factura' : '';
    if (dm && plDinero(dm.suma)) o.suma = [plDinero(dm.suma), valor].filter(Boolean).join(' · ');
    o.deducible = [dm && ded(dm.ded) && 'DM ' + ded(dm.ded), robo && ded(robo.ded) && 'Robo ' + ded(robo.ded)].filter(Boolean).join(' · ');
    const paquete = /\bAMPLIA PLUS\b/.test(T) ? 'Cobertura amplia plus' : /\bAMPLIA\b/.test(T) ? 'Cobertura amplia' : /\bLIMITADA\b/.test(T) ? 'Cobertura limitada' : '';
    if (paquete || valor) notas.push([paquete, valor].filter(Boolean).join(' · '));
    const otras = cob.filter((f) => !/^DANOS MATERIALES|^ROBO/.test(f.n)).map((f) => {
      const s = plDinero(f.suma) || (/AMPARAD/.test(plN(f.suma)) ? '' : f.suma), d = ded(f.ded);
      return plFrase(f.nombre) + (s ? ' ' + s : '') + (d ? ` (deducible ${d})` : '');
    });
    if (otras.length) notas.push('Coberturas: ' + otras.join(' · '));
  } else {
    
    const cob = plCoberturas(M), base = cob.find((f) => plMonto(f.suma) > 0);
    o.suma = plDinero(base ? base.suma : plValor(M, /^SUMA ASEGURADA( TOTAL)?:?$/, (x) => plMonto(x.s) > 0)) || plDinero((T.match(/SUMA ASEGURADA:? ?\$? ?(\d{1,3}(?:,\d{3})+(?:\.\d{2})?)/) || [])[1] || '');
    if (o.suma && base && /\(1\) UNICA POR PADECIMIENTO/.test(T)) o.suma += ' · única por padecimiento';
    const d = base && (plMonto(base.ded) > 0 || plPct(base.ded)) ? base.ded : plValor(M, /^DEDUCIBLE:?$/, (x) => plMonto(x.s) > 0 || !!plPct(x.s));
    o.deducible = plDinero(d) || plPct(d);
    o.coaseguro = plPct(base && plPct(base.coa) ? base.coa : plValor(M, /^COASEGURO:?$/, (x) => !!plPct(x.s)) || (T.match(/COASEGURO:? (\d{1,3} ?%)/) || [])[1] || '');
    
    const pct = o.coaseguro && M.todas.find((x) => x.n.replace(/ /g, '') === o.coaseguro && M.todas.some((c) => c.pg === x.pg && /^COASEGURO CONTRATADO$/.test(c.n) && c.y > x.y && c.y - x.y < 30));
    const tope = pct && plAbajo(M, pct).find((x) => plMonto(x.s) > 0);
    if (tope) o.coaseguro += ' · tope ' + plDinero(tope.s);
    
    const plan = [['', /^PLAN:?$/], ['', /^BENEFICIOS:?$/], ['Tabulador médico ', /^NIVEL DE TABULADOR( MEDICO)?:?$/], ['Acceso hospitalario ', /^ACCESO HOSPITALARIO:?$/], ['Participación ', /^PARTICIPACION:?$/]]
      .map(([pre, re]) => { const v = plValor(M, re, (x) => !/:$/.test(x.n)); return v ? pre + (pre ? (v.length <= 2 ? v : v.toLowerCase()) : plTitulo(v).replace(/\bGnp\b/, 'GNP')) : ''; }).filter(Boolean);
    if (plan.length) notas.push((/^PLAN:?$/.test(plN(plan[0])) ? '' : 'Plan ') + plan.join(' · '));
    const otras = cob.filter((f) => f !== base).map((f) => {
      const s = plDinero(f.suma), dd = plDinero(f.ded) || plPct(f.ded), cc = plPct(f.coa);
      const det = [dd && 'deducible ' + dd, cc && 'coaseguro ' + cc].filter(Boolean).join(', ');
      return plFrase(f.nombre) + (s ? ' ' + s : '') + (det ? ` (${det})` : '');
    });
    if (otras.length) notas.push('Coberturas: ' + otras.join(' · '));
    const parto = T.match(/PARTO NORMAL O CESAREA:? ?\$? ?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?)/);
    if (parto) notas.push('Maternidad (parto o cesárea): ' + plDinero(parto[1]));
    
    const aseg = plAsegurados(M);
    if (aseg.length) o.asegurados = aseg.join('\n');
    if (o.tipo === 'gmm' && aseg.length) {
      const pal = aseg.map((s) => s.replace(/ \(titular\)$/, '').split(' ')), ap = {};
      pal.forEach((w) => { if (w.length >= 3) { const k = w[w.length - 2]; ap[k] = (ap[k] || 0) + 1; } });
      const [fam, cuantos] = Object.entries(ap).sort((a, b) => b[1] - a[1])[0] || [];
      o.nombre = aseg.length > 1 && cuantos > 1 ? 'GMM familia ' + fam : 'GMM ' + pal[0][0] + (pal[0].length >= 3 ? ' ' + pal[0][pal[0].length - 2] : '');
    }
  }
  if (plazo > 0 && plazo < 120) {
    const lim = o.inicio ? new Date(o.inicio + 'T12:00:00') : null;
    if (lim) lim.setDate(lim.getDate() + plazo);
    notas.push(`Plazo para pagar: ${plazo} días${lim ? ` desde el inicio (hasta el ${fdate(ymdOf(lim))})` : ''}`);
  }
  if (notas.length) o.notas = notas.join('\n');
  Object.keys(o).forEach((k) => { if (o[k] === '' || o[k] === undefined || o[k] === null) delete o[k]; });
  return o;
}
const areasOpts = (sel) => opts(S.cat.areas.filter((a) => a.activo || a.id === sel).map((a) => ({ value: a.id, label: a.nombre })), sel);

async function formPoliza(x, soloPago) {
  const nuevo = !x;
  x = Object.assign({ tipo: 'auto', area_id: (S.cat.areas.find((a) => a.activo) || S.cat.areas[0] || {}).id || '', moneda: S.cat.config.moneda_def || 'MXN', forma_pago: 'anual', compartida: true }, x || {});
  const b = busy('Abriendo…');
  let recs = [], cxps = [];
  try { [recs, cxps] = await Promise.all([getRecs(true).catch(() => []), cuentasPorPagar()]); } finally { b.close(); }
  const ligado = x.rec_id ? 'rec:' + x.rec_id : x.cxp_id ? 'cxp:' + x.cxp_id : '';
  const rOpts = recs.filter((r) => r.tipo !== 'tarea' && (r.activo !== false || 'rec:' + r.id === ligado)).map((r) => `<option value="rec:${esc(r.id)}" ${'rec:' + r.id === ligado ? 'selected' : ''}>${esc(r.nombre)} · ${esc(freqTxt(r))}${+r.monto > 0 ? ' · ' + money(r.monto, r.moneda) : ''}</option>`).join('');
  const cOpts = cxps.filter((c) => c.estado === 'Abierta' || 'cxp:' + c.id === ligado).map((c) => `<option value="cxp:${esc(c.id)}" ${'cxp:' + c.id === ligado ? 'selected' : ''}>${esc(c.concepto)} · falta ${money(c.saldo, c.moneda)}</option>`).join('');
  const aseg = [...new Set((S.segAseg || []).concat(['GNP', 'AXA', 'Qualitas', 'HDI', 'Chubb', 'MetLife', 'Allianz', 'Mapfre', 'BUPA', 'Seguros Monterrey']))];
  const v = (k) => esc(x[k] === undefined || x[k] === null ? '' : x[k]);
  let pdfPol = null; 
  modal({
    title: nuevo ? 'Nueva póliza' : 'Editar póliza',
    body: `${soloPago ? '' : `<div class="pol-pdf" id="polPdf">
        <button type="button" class="sheet-opt" id="bPdfPol">${ic('upload')}<span data-pdf-tit>${nuevo ? 'Subir el PDF de la póliza' : 'Actualizar con el PDF de la póliza'}<small>Lleno los datos por ti y se guarda con la póliza</small></span></button>
        <div class="pol-pdf-f" data-pdf-file hidden></div>
        <p class="hint" data-pdf-msg role="status" aria-live="polite" hidden></p></div>`}
      <div class="grid2 stack"><label class="fld"><span>Tipo de seguro *</span><select name="tipo">${opts(Object.keys(TIPOS_POL).map((k) => ({ value: k, label: TIPOS_POL[k][0] })), x.tipo)}</select></label>
        <label class="fld"><span>Área *</span><select name="area_id">${areasOpts(x.area_id)}</select></label></div>
      <label class="fld"><span>¿Cómo la llamas?</span><input name="nombre" maxlength="80" value="${v('nombre')}" placeholder="Tesla, GMM familia, Casa…"></label>
      <div class="grid2 stack"><label class="fld"><span>Aseguradora</span><input name="aseguradora" maxlength="80" list="dlAseg" value="${v('aseguradora')}" autocomplete="off"><datalist id="dlAseg">${aseg.map((a) => `<option value="${esc(a)}">`).join('')}</datalist></label>
        <label class="fld"><span>Número de póliza</span><input name="numero" maxlength="60" value="${v('numero')}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label></div>
      <div class="grid2 stack"><label class="fld"><span>Vigente desde</span><input type="date" name="inicio" value="${v('inicio')}"></label>
        <label class="fld"><span>Vence el</span><input type="date" name="fin" value="${v('fin')}"></label></div>
      <p class="hint" data-vig-tx style="margin:-4px 0 12px"></p>
      <label class="fld" data-solo-auto><span>Vehículo</span><input name="vehiculo" maxlength="200" value="${v('vehiculo')}" placeholder="Marca, modelo, año y placas"></label>
      <label class="fld"><span>Titular</span><input name="titular" maxlength="120" value="${v('titular')}" placeholder="Quien la contrata" autocomplete="off"></label>
      <label class="fld" data-sin-auto><span>Asegurados</span><textarea name="asegurados" rows="${Math.min(8, Math.max(3, String(x.asegurados || '').split('\n').length))}" maxlength="1000" placeholder="Uno por renglón">${v('asegurados')}</textarea></label>
      <div class="grid2 stack"><label class="fld"><span>Prima total</span><div class="money-in"><input name="prima" inputmode="decimal" placeholder="0.00" value="${+x.prima > 0 ? esc(fmtMonto(x.prima)) : ''}"><select name="moneda">${opts(S.cat.monedas.map((m) => ({ value: m, label: m })), x.moneda)}</select></div></label>
        <label class="fld"><span>Forma de pago</span><select name="forma_pago">${opts(Object.keys(FORMAS_POL).map((k) => ({ value: k, label: FORMAS_POL[k] })), x.forma_pago, '—')}</select></label></div>
      <label class="fld" id="fPagoLig"><span>Su pago en ARCAPAY</span><select name="pago"><option value="">Ninguno</option>${rOpts ? `<optgroup label="Pagos programados">${rOpts}</optgroup>` : ''}${cOpts ? `<optgroup label="Cuentas por pagar">${cOpts}</optgroup>` : ''}</select>
        <small class="hint">${rOpts || cOpts ? 'Así ves en la póliza su próximo pago y los que ya se hicieron. El pago sigue en Pendientes como siempre.' : 'Aún no hay pagos programados. Después de guardar, en la póliza toca «Programar su pago».'}</small></label>
      <details class="more" ${x.suma || x.deducible || x.coaseguro ? 'open' : ''}><summary>Cobertura</summary>
        <label class="fld"><span>Suma asegurada</span><input name="suma" maxlength="60" value="${v('suma')}" placeholder="$5,000,000 · Valor comercial"></label>
        <div class="grid2 stack"><label class="fld"><span>Deducible</span><input name="deducible" maxlength="60" value="${v('deducible')}" placeholder="$25,000 · 5%"></label>
          <label class="fld"><span>Coaseguro</span><input name="coaseguro" maxlength="60" value="${v('coaseguro')}" placeholder="10%"></label></div></details>
      <details class="more" ${x.agente || x.agente_tel || x.tel_siniestros ? 'open' : ''}><summary>Agente y teléfonos</summary>
        <label class="fld"><span>Agente</span><input name="agente" maxlength="120" value="${v('agente')}" autocomplete="off"></label>
        <div class="grid2 stack"><label class="fld"><span>Teléfono del agente</span><input name="agente_tel" type="tel" inputmode="tel" maxlength="30" value="${v('agente_tel')}" autocomplete="off"></label>
          <label class="fld"><span>Siniestros y asistencia</span><input name="tel_siniestros" type="tel" inputmode="tel" maxlength="30" value="${v('tel_siniestros')}" autocomplete="off" placeholder="800…"></label></div></details>
      <label class="chk"><input type="checkbox" name="compartida" ${x.compartida ? 'checked' : ''}><span>Que también la consulte quien registra pagos en esta área (sin poder cambiarla)</span></label>
      <label class="fld"><span>Notas</span><textarea name="notas" rows="2" maxlength="1000">${v('notas')}</textarea></label>
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: nuevo ? 'Guardar póliza' : 'Guardar cambios', cls: 'primary', onClick: async (el) => {
      const q = (k) => $(`[name=${k}]`, el), val = (k) => q(k).value.trim();
      const pago = q('pago').value, d = { tipo: q('tipo').value, area_id: q('area_id').value, nombre: val('nombre'), aseguradora: val('aseguradora'), numero: val('numero'),
        inicio: q('inicio').value, fin: q('fin').value, vehiculo: val('vehiculo'), titular: val('titular'), asegurados: q('asegurados').value.trim(),
        prima: val('prima') ? parseMonto(val('prima')) : '', moneda: q('moneda').value, forma_pago: q('forma_pago').value,
        rec_id: pago.startsWith('rec:') ? pago.slice(4) : '', cxp_id: pago.startsWith('cxp:') ? pago.slice(4) : '',
        suma: val('suma'), deducible: val('deducible'), coaseguro: val('coaseguro'), agente: val('agente'), agente_tel: val('agente_tel'), tel_siniestros: val('tel_siniestros'),
        compartida: q('compartida').checked, notas: q('notas').value.trim() };
      if (!d.nombre && !d.aseguradora) throw new Error('Ponle un nombre o escribe la aseguradora');
      if (d.inicio && d.fin && d.fin < d.inicio) throw new Error('La vigencia termina antes de empezar');
      if (!nuevo) d.id = x.id;
      const r = await api('seguros.save', { poliza: d });
      if (d.aseguradora) S.segAseg = [...new Set([d.aseguradora].concat(S.segAseg || []))];
      if (!S.cat.seguros.ver) { S.cat.seguros.ver = true; renderShell(); }
      
      let pdfOk = false;
      if (pdfPol) {
        try { await subirArchivo(r.item.id, Object.assign({}, pdfPol, { tipo_doc: 'Póliza' })); pdfOk = true; }
        catch (e) { toast(`${nuevo ? 'La póliza se guardó' : 'Los cambios se guardaron'}, pero el PDF no se subió: súbelo desde la póliza. ${e.message}`, 'err'); }
      }
      if (!pdfPol || pdfOk) toastS('listo', pdfOk ? (nuevo ? 'Póliza y PDF guardados' : 'Cambios y PDF guardados') : nuevo ? 'Póliza guardada' : 'Cambios guardados');
      if (nuevo) go('#/poliza/' + r.item.id); else router();
    } }],
    onMount: (el) => {
      const q = (k) => $(`[name=${k}]`, el);
      let tocoComp = !nuevo;
      q('compartida').addEventListener('change', () => { tocoComp = true; });
      const pintar = () => {
        const auto = q('tipo').value === 'auto';
        $('[data-solo-auto]', el).hidden = !auto; $('[data-sin-auto]', el).hidden = auto;
        if (!tocoComp) q('compartida').checked = auto; 
        const a = q('inicio').value, f = q('fin').value, tx = $('[data-vig-tx]', el);
        tx.textContent = f ? (f < today() ? 'Esta vigencia ya terminó.' : `Te aviso 30 días antes de que venza (el ${fdate(f)}).`) : 'Pon la fecha en que vence para que te avise 30 días antes.';
        if (a && !f && !q('fin').dataset.toco) { const d = new Date(a + 'T12:00:00'); d.setFullYear(d.getFullYear() + 1); q('fin').value = ymdOf(d); pintar(); }
      };
      q('tipo').addEventListener('change', pintar);
      q('inicio').addEventListener('change', pintar);
      q('fin').addEventListener('input', () => { q('fin').dataset.toco = '1'; pintar(); });
      pintar();
      if (soloPago) setTimeout(() => { const f = $('#fPagoLig', el); f.scrollIntoView({ block: 'center' }); q('pago').focus(); }, 60);
      
      const bPdf = $('#bPdfPol', el);
      if (!bPdf) return;
      const caja = $('#polPdf', el), msg = $('[data-pdf-msg]', el), ficha = $('[data-pdf-file]', el);
      const aviso = (t, cls) => { msg.hidden = !t; msg.textContent = t || ''; msg.className = 'hint' + (cls ? ' ' + cls : ''); };
      const marcar = (k) => {
        const f = q(k).closest('.fld');
        f.classList.add('del-pdf');
        if (!f.querySelector('.pdf-tag')) f.querySelector(':scope > span').insertAdjacentHTML('beforeend', ' <em class="pdf-tag">del PDF</em>');
      };
      el.addEventListener('input', (ev) => {
        if (ev.detail && ev.detail.pdf) return;
        const f = ev.target.closest && ev.target.closest('.fld.del-pdf');
        if (f) { f.classList.remove('del-pdf'); const t = f.querySelector('.pdf-tag'); if (t) t.remove(); }
      });
      
      const hayTrabajo = () => q('numero').dispatchEvent(new CustomEvent('input', { bubbles: true, detail: { pdf: true } }));
      const llenar = (o) => {
        const hechos = new Set(); 
        const poner = (k, val) => {
          const inp = q(k);
          if (!inp || val === undefined || val === '' || ((k === 'nombre' || k === 'notas') && inp.value.trim())) return;
          if (inp.tagName === 'SELECT' && ![...inp.options].some((op) => op.value === val)) return;
          inp.value = val; marcar(k); hechos.add(inp.closest('.fld'));
          if (inp.tagName === 'TEXTAREA') inp.rows = Math.min(8, Math.max(inp.rows, String(val).split('\n').length));
        };
        poner('tipo', o.tipo);
        pintar();
        ['nombre', 'aseguradora', 'numero', 'inicio', 'fin', 'titular', 'moneda', 'forma_pago', 'suma', 'deducible', 'coaseguro', 'agente', 'agente_tel', 'tel_siniestros', 'notas'].forEach((k) => poner(k, o[k]));
        if (o.fin) q('fin').dataset.toco = '1';
        if (o.prima > 0) poner('prima', fmtMonto(o.prima));
        if (q('tipo').value === 'auto') poner('vehiculo', o.vehiculo); else poner('asegurados', o.asegurados);
        pintar();
        $$('details.more', el).forEach((dt) => { if (dt.querySelector('.del-pdf')) dt.open = true; });
        return hechos.size;
      };
      const quitar = () => {
        pdfPol = null; ficha.hidden = true; ficha.innerHTML = ''; aviso('');
        $('[data-pdf-tit]', el).firstChild.textContent = nuevo ? 'Subir el PDF de la póliza' : 'Actualizar con el PDF de la póliza';
        $('[data-pdf-tit] small', el).hidden = false;
        bPdf.focus();
      };
      bPdf.addEventListener('click', async () => {
        const [file] = await pickFiles({ accept: 'application/pdf,.pdf' });
        if (!file) return;
        let p;
        try { p = await prepararArchivo(file); } catch (e) { return aviso(e.message, 'bad'); }
        if (p.mime !== 'application/pdf') return aviso('Elige el PDF de la póliza.', 'bad');
        pdfPol = p;
        hayTrabajo();
        ficha.innerHTML =`${ic('file')}<div class="pf-main"><b>${esc(p.name)}</b><small>${kb(p.file.size)} · se guarda con la póliza</small></div><button type="button" class="btn sm ghost" data-pdf-quitar>Quitar</button>`;
        ficha.hidden = false;
        $('[data-pdf-quitar]', ficha).addEventListener('click', quitar);
        $('[data-pdf-tit]', el).firstChild.textContent = 'Elegir otro PDF';
        $('[data-pdf-tit] small', el).hidden = true;
        caja.classList.add('leyendo'); bPdf.disabled = true;
        aviso('Leyendo el PDF…');
        try {
          const leido = leerPoliza(await piezasPdf(p.file));
          if (pdfPol !== p) return;
          const n = llenar(leido), sinTel = ['auto', 'gmm'].includes(q('tipo').value) && !q('tel_siniestros').value.trim();
          aviso(n ? `Llené ${n} ${n === 1 ? 'dato' : 'datos'} del PDF: revisa los marcados antes de guardar.${sinTel ? ' No trae el teléfono de siniestros: agrégalo en «Agente y teléfonos».' : ''}`
            : 'No encontré datos que reconozca en este PDF (quizá es una imagen escaneada). Llénalos a mano; el PDF se guarda con la póliza.', n ? 'ok' : '');
        } catch (e) {
          if (pdfPol === p) aviso(`${e.message} Llena los datos a mano; el PDF se guarda con la póliza.`, 'bad');
        } finally { caja.classList.remove('leyendo'); bPdf.disabled = false; }
      });
    }
  });
}

function formGarantia(x, pre) {
  const nuevo = !x;
  x = Object.assign({ area_id: (S.cat.areas.find((a) => a.activo) || S.cat.areas[0] || {}).id || '', moneda: S.cat.config.moneda_def || 'MXN', compartida: false, compra: today() }, pre || {}, x || {});
  const v = (k) => esc(x[k] === undefined || x[k] === null ? '' : x[k]);
  const plazos = [[6, '6 meses'], [12, '1 año'], [24, '2 años'], [36, '3 años'], [60, '5 años']];
  let tkGar = null; // la foto o el PDF del ticket: se sube con la garantía al guardar
  modal({
    title: nuevo ? 'Nueva garantía' : 'Editar garantía',
    body: `${v1100() ? `<div class="pol-pdf gar-tk" id="garTk">
        <div data-tk-bts><button type="button" class="sheet-opt" data-tk="foto">${ic('camera')}<span>Tomar foto del ticket<small>Leo la tienda, la fecha y el precio</small></span></button>
          <button type="button" class="sheet-opt" data-tk="archivo">${ic('upload')}<span>Subir foto o PDF<small>Del ticket o de la factura</small></span></button></div>
        <div class="pol-pdf-f" data-tk-file hidden></div>
        <p class="hint" data-tk-msg role="status" aria-live="polite" hidden></p>
        <fieldset class="gtk-arts" data-tk-arts hidden><legend>¿Cuál es el artículo?</legend><div data-tk-lista></div></fieldset></div>` : ''}
      <label class="fld"><span>¿Qué es? *</span><input name="articulo" maxlength="120" value="${v('articulo')}" placeholder="Refrigerador, laptop, colchón…"></label>
      <div class="grid2 stack"><label class="fld"><span>Marca</span><input name="marca" maxlength="80" value="${v('marca')}" autocomplete="off"></label>
        <label class="fld"><span>Modelo</span><input name="modelo" maxlength="80" value="${v('modelo')}" autocomplete="off"></label></div>
      <div class="grid2 stack"><label class="fld"><span>Número de serie</span><input name="serie" maxlength="80" value="${v('serie')}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
        <label class="fld"><span>Tienda o proveedor</span><input name="tienda" maxlength="120" value="${v('tienda')}" list="dlTiendaG" autocomplete="off"><datalist id="dlTiendaG">${S.cat.proveedores.filter((pv) => pv.activo !== false).slice(0, 300).map((pv) => `<option value="${esc(pv.nombre)}">`).join('')}</datalist></label></div>
      <div class="grid2 stack"><label class="fld"><span>Fecha de compra</span><input type="date" name="compra" value="${v('compra')}"></label>
        <label class="fld"><span>Garantía hasta</span><input type="date" name="vence" value="${v('vence')}"></label></div>
      <div class="chips rb-partes" data-plazos role="group" aria-label="Duración de la garantía">${plazos.map(([m, t]) => `<button type="button" data-meses="${m}"><span>${t}</span></button>`).join('')}</div>
      <p class="hint" data-vence-tx style="margin:6px 0 12px"></p>
      <div class="grid2 stack"><label class="fld"><span>Precio</span><div class="money-in"><input name="monto" inputmode="decimal" placeholder="0.00" value="${+x.monto > 0 ? esc(fmtMonto(x.monto)) : ''}"><select name="moneda">${opts(S.cat.monedas.map((m) => ({ value: m, label: m })), x.moneda)}</select></div></label>
        <label class="fld"><span>Área *</span><select name="area_id">${areasOpts(x.area_id)}</select></label></div>
      <label class="chk"><input type="checkbox" name="compartida" ${x.compartida ? 'checked' : ''}><span>Que también la consulte quien registra pagos en esta área (sin poder cambiarla)</span></label>
      <label class="fld"><span>Notas</span><textarea name="notas" rows="2" maxlength="1000" placeholder="Cómo hacerla válida, a quién llamar…">${v('notas')}</textarea></label>
      ${pre && pre.gasto_id ? '<p class="hint">Queda ligada a este gasto. Después de guardar, sube la garantía y el ticket.</p>' : ''}
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: nuevo ? 'Guardar garantía' : 'Guardar cambios', cls: 'primary', onClick: async (el) => {
      const q = (k) => $(`[name=${k}]`, el), val = (k) => q(k).value.trim();
      const d = { articulo: val('articulo'), marca: val('marca'), modelo: val('modelo'), serie: val('serie'), tienda: val('tienda'), compra: q('compra').value, vence: q('vence').value,
        monto: val('monto') ? parseMonto(val('monto')) : '', moneda: q('moneda').value, area_id: q('area_id').value, compartida: q('compartida').checked, notas: q('notas').value.trim() };
      if (!d.articulo) throw new Error('Escribe qué artículo es');
      if (d.compra && d.vence && d.vence < d.compra) throw new Error('La garantía no puede vencer antes de la compra');
      if (nuevo && x.gasto_id) d.gasto_id = x.gasto_id;
      if (!nuevo) d.id = x.id;
      const r = await api('seguros.save', { garantia: d });
      if (!S.cat.seguros.ver) { S.cat.seguros.ver = true; renderShell(); }
      // (1.31.0) La garantía ya quedó guardada: si la foto del ticket no se sube, se avisa y se puede subir desde la garantía
      let tkOk = false;
      if (tkGar) {
        try { await subirArchivo(r.item.id, Object.assign({}, tkGar, { tipo_doc: 'Ticket o factura' })); tkOk = true; }
        catch (e) { toast(`${nuevo ? 'La garantía se guardó' : 'Los cambios se guardaron'}, pero el ticket no se subió: súbelo desde la garantía. ${e.message}`, 'err'); }
      }
      if (!tkGar || tkOk) toastS('listo', tkOk ? (nuevo ? 'Garantía y ticket guardados' : 'Cambios y ticket guardados') : nuevo ? 'Garantía guardada' : 'Cambios guardados');
      if (nuevo) go('#/garantia/' + r.item.id); else router();
    } }],
    onMount: (el) => {
      const q = (k) => $(`[name=${k}]`, el);
      const pintar = () => {
        const c = q('compra').value, f = q('vence').value;
        $$('[data-meses]', el).forEach((b2) => { const d = new Date((c || today()) + 'T12:00:00'); d.setMonth(d.getMonth() + +b2.dataset.meses); b2.classList.toggle('on', !!f && ymdOf(d) === f); });
        $('[data-vence-tx]', el).textContent = f ? (f < today() ? 'Esta garantía ya venció.' : `Te aviso 30 días antes de que venza (el ${fdate(f)}).`) : 'Elige cuánto dura (desde la compra) o pon la fecha en que vence.';
      };
      $$('[data-meses]', el).forEach((b2) => b2.addEventListener('click', () => {
        const d = new Date((q('compra').value || today()) + 'T12:00:00'); d.setMonth(d.getMonth() + +b2.dataset.meses);
        q('vence').value = ymdOf(d); pintar();
      }));
      q('compra').addEventListener('change', pintar); q('vence').addEventListener('input', pintar); q('vence').addEventListener('change', pintar);
      pintar();
      if ($('#garTk', el)) tkGarantia(el, q, pintar, { nuevo, pre, poner: (p) => { tkGar = p; } });
    }
  });
}
/** (1.31.0) El ticket de una garantía: se toma la foto (o se sube), se lee y llena lo que reconoce; si trae varios artículos se elige cuál es.
 *  Lo llenado queda marcado «del ticket» hasta que se cambia; lo que la persona escribió no se toca. */
const TK_MARCAS = { SAMSUNG: 'Samsung', LG: 'LG', SONY: 'Sony', HISENSE: 'Hisense', TCL: 'TCL', PHILIPS: 'Philips', PANASONIC: 'Panasonic', APPLE: 'Apple', IPHONE: 'Apple', IPAD: 'Apple', MACBOOK: 'Apple',
  XIAOMI: 'Xiaomi', HUAWEI: 'Huawei', MOTOROLA: 'Motorola', LENOVO: 'Lenovo', HP: 'HP', DELL: 'Dell', ASUS: 'Asus', ACER: 'Acer', WHIRLPOOL: 'Whirlpool', MABE: 'Mabe', FRIGIDAIRE: 'Frigidaire',
  ELECTROLUX: 'Electrolux', BOSCH: 'Bosch', KITCHENAID: 'KitchenAid', OSTER: 'Oster', NINJA: 'Ninja', DYSON: 'Dyson', BOSE: 'Bose', JBL: 'JBL', NINTENDO: 'Nintendo', XBOX: 'Xbox', PLAYSTATION: 'PlayStation',
  PS5: 'PlayStation', DEWALT: 'DeWalt', TRUPER: 'Truper', MAKITA: 'Makita', ROKU: 'Roku', JVC: 'JVC', SHARP: 'Sharp', HAIER: 'Haier', MIDEA: 'Midea', MIRAGE: 'Mirage', ATVIO: 'Atvio', GARMIN: 'Garmin', TESLA: 'Tesla' };
const tkNombre = (t) => String(t || '').split(' ').map((w, i) => (i && /^(DE|DEL|LA|LAS|EL|LOS|Y|CON|PARA)$/.test(w) ? w.toLowerCase() : w.length > 3 && /^[A-ZÑ]+$/.test(w) ? w[0] + w.slice(1).toLowerCase() : w)).join(' ');
const tkMarca = (t) => { const w = String(t || '').toUpperCase().split(/[^A-Z0-9]+/).find((x) => TK_MARCAS[x]); return w ? TK_MARCAS[w] : ''; };
function tkGarantia(el, q, pintar, o) {
  const caja = $('#garTk', el), msg = $('[data-tk-msg]', el), ficha = $('[data-tk-file]', el), bts = $('[data-tk-bts]', el), arts = $('[data-tk-arts]', el);
  const aviso = (t, cls) => { msg.hidden = !t; msg.textContent = t || ''; msg.className = 'hint' + (cls ? ' ' + cls : ''); };
  // Lo que el ticket puede llenar: lo vacío, lo que ya llenó él y la fecha que se puso sola al abrir. Lo que se escribió a mano, no.
  const delTk = new Set(o.nuevo && !(o.pre && o.pre.compra) ? ['compra'] : []), aMano = new Set();
  const marcar = (k, si) => {
    const f = q(k).closest('.fld'), t = f.querySelector('.pdf-tag');
    f.classList.toggle('del-pdf', si);
    if (si && !t) f.querySelector(':scope > span').insertAdjacentHTML('beforeend', ' <em class="pdf-tag">del ticket</em>');
    if (!si && t) t.remove();
  };
  el.addEventListener('input', (ev) => {
    if (ev.detail && ev.detail.tk) return;
    const k = ev.target.name;
    if (!k || k === 'tkArt' || !q(k)) return;
    aMano.add(k); delTk.delete(k);
    if (q(k).closest('.fld.del-pdf')) marcar(k, false);
  });
  // Con un ticket elegido la ventana ya tiene trabajo: tocar fuera o Esc pregunta antes de descartarlo
  const hayTrabajo = () => q('articulo').dispatchEvent(new CustomEvent('input', { bubbles: true, detail: { tk: true } }));
  const poner = (k, val, forzar) => {
    const inp = q(k);
    if (!inp || val === undefined || val === null || val === '' || aMano.has(k)) return false;
    if (inp.value.trim() && !delTk.has(k) && !forzar) return false;
    inp.value = val; delTk.add(k); marcar(k, true);
    if (inp.tagName === 'TEXTAREA') inp.rows = Math.min(6, Math.max(inp.rows, String(val).split('\n').length));
    return true;
  };
  const vaciar = (k) => { if (delTk.has(k) && !aMano.has(k)) { q(k).value = ''; marcar(k, false); } };
  // El artículo elegido llena qué es, la marca (si se reconoce) y el precio con su descuento
  let lista = [], actual = null;
  const elegir = (i, forzar) => {
    const a = lista[i];
    if (!a) { ['articulo', 'marca', 'monto'].forEach(vaciar); return; }
    poner('articulo', tkNombre(a.nombre), forzar);
    const mk = tkMarca(a.nombre);
    if (mk) poner('marca', mk, forzar); else vaciar('marca');
    poner('monto', fmtMonto(a.monto), forzar);
  };
  const pintarLista = (todos) => {
    const n = todos ? lista.length : Math.min(6, lista.length);
    const fila = (a, i) => `<label class="gtk-a"><input type="radio" name="tkArt" value="${i}"><span><b>${esc(tkNombre(a.nombre))}</b>${a.descuento > 0 ? `<small>${money(a.precio)} − ${money(a.descuento)} de descuento</small>` : ''}</span><em>${money(a.monto)}</em></label>`;
    $('[data-tk-lista]', arts).innerHTML = lista.slice(0, n).map(fila).join('')
      + (n < lista.length ? `<button type="button" class="btn sm ghost" data-tk-todos>Ver los ${lista.length} artículos</button>` : '')
      + '<label class="gtk-a"><input type="radio" name="tkArt" value=""><span><b>Ninguno: lo escribo yo</b></span></label>';
    const t = $('[data-tk-todos]', arts);
    if (t) t.addEventListener('click', () => { const sel = $('[name=tkArt]:checked', arts); pintarLista(true); if (sel) { const r = $(`[name=tkArt][value="${sel.value}"]`, arts); if (r) r.checked = true; } });
    $$('[name=tkArt]', arts).forEach((r) => r.addEventListener('change', () => elegir(r.value === '' ? -1 : +r.value, true)));
  };
  const quitar = () => {
    o.poner(null); actual = null; caja.classList.remove('leyendo'); ficha.hidden = true; ficha.innerHTML = ''; aviso(''); arts.hidden = true; lista = [];
    bts.hidden = false; $('[data-tk]', bts).focus();
  };
  const leer = async (p) => {
    o.poner(p); actual = p;
    hayTrabajo();
    ficha.innerHTML = `${p.url ? `<img class="gtk-min" src="${esc(p.url)}" alt="">` : ic('file')}<div class="pf-main"><b>${esc(p.name)}</b><small>${kb(p.file.size)} · se guarda con la garantía</small></div><button type="button" class="btn sm ghost" data-tk-quitar>Quitar</button>`;
    ficha.hidden = false; bts.hidden = true; arts.hidden = true; lista = [];
    $('[data-tk-quitar]', ficha).addEventListener('click', quitar);
    caja.classList.add('leyendo');
    aviso('Leyendo el ticket…');
    let r = null, falla = '';
    try { r = await tkLeer(p, q('area_id').value, 'garantia'); } catch (e) { falla = e.message || ''; }
    if (actual !== p) return; // lo quitaron o lo cambiaron mientras se leía
    caja.classList.remove('leyendo');
    if (!r || !r.leido) {
      return aviso(falla ? 'No pude leer el ticket ahora (sin conexión o tardó demasiado). Llena los datos a mano; la foto se guarda con la garantía.'
        : 'No pude leer este ticket (quizá salió borroso o cortado). Llena los datos a mano; la foto se guarda con la garantía.', falla ? 'bad' : '');
    }
    const g = r.garantia || null, hechos = [];
    const tienda = g ? g.tienda : r.proveedor ? r.proveedor.nombre : r.nuevo ? r.nuevo.nombre : '';
    if (poner('tienda', tkNombre(tienda))) hechos.push('la tienda');
    if (r.fecha && poner('compra', r.fecha)) hechos.push('la fecha');
    lista = g ? (g.articulos || []).slice().sort((a, b) => b.monto - a.monto) : [];
    if (lista.length) {
      const libre = !q('articulo').value.trim() || delTk.has('articulo');
      if (libre) elegir(0, false);
      if (lista.length > 1) { pintarLista(false); if (libre) $('[name=tkArt]', arts).checked = true; arts.hidden = false; }
      if (libre) hechos.push(lista.length > 1 ? 'el artículo más caro' : 'el artículo', 'su precio');
    }
    if (g) {
      const notas = [g.ticket ? 'Ticket ' + g.ticket : '', g.extendida > 0 && r.fecha ? `Garantía extendida: se puede comprar hasta el ${fdate(ymdOf(new Date(new Date(r.fecha + 'T12:00:00').getTime() + g.extendida * 864e5)))} (${g.extendida} días después de la compra)` : ''].filter(Boolean).join('\n');
      if (notas && (!q('notas').value.trim() || delTk.has('notas'))) poner('notas', notas, true);
    }
    pintar();
    const y = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0]);
    const falta = q('vence').value ? '' : ' Elige cuánto dura la garantía.';
    if (!hechos.length) {
      return aviso(lista.length > 1 ? 'Ya tenías los datos llenos: si quieres los del ticket, elige el artículo abajo. La foto se guarda con la garantía.'
        : tienda || r.fecha || lista.length ? 'Ya tenías los datos llenos, así que no cambié nada. La foto se guarda con la garantía.'
          : 'Leí el ticket, pero no encontré datos que pueda llenar. Escríbelos a mano; la foto se guarda con la garantía.');
    }
    aviso(`Llené ${y(hechos)} del ticket: revisa los marcados.${lista.length > 1 ? ' Si es otro artículo, elígelo abajo.' : ''}${!g ? ' Escribe qué artículo es y su precio.' : ''}${falta}`, 'ok');
  };
  $$('[data-tk]', bts).forEach((b) => b.addEventListener('click', async () => {
    let p = null;
    try {
      if (b.dataset.tk === 'foto') p = await escanear();
      else { const [file] = await pickFiles({ accept: 'image/*,application/pdf,.pdf' }); if (file) p = await prepararArchivo(file); }
    } catch (e) { return aviso(e.message, 'bad'); }
    if (!p) return;
    if (!/^image\/|^application\/pdf$/.test(p.mime)) return aviso('Elige una foto o un PDF del ticket.', 'bad');
    leer(p);
  }));
}
