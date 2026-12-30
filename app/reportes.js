/* ARCAPAY: Reportes y PDF. */
'use strict';
trozo('reportes', '1.32.0');
function exportCsv(items, nombre) {
  const cols = [
    ['Fecha', (g) => g.fecha], ['Área', (g) => nomArea(g.area_id)], ['Descripción', (g) => g.concepto], ['Proveedor', (g) => nomProv(g.proveedor_id)],
    ['RFC', (g) => (S.M.prov[g.proveedor_id] || {}).rfc || ''], ['Tipo de pago', (g) => nomCat(g.categoria_id)],
    ['Monto', (g) => Number(g.monto).toFixed(2)], ['Moneda', (g) => g.moneda], ['Forma de pago', (g) => g.tipo_pago],
    ['Cuenta', (g) => ctaLabel(S.M.cta[g.cuenta_id])], ['Referencia', (g) => g.referencia], ['Estatus', (g) => g.estatus],
    ['Factura', (g) => (truthy(g.factura) ? 'Sí' : 'No')], ['UUID', (g) => g.uuid], ['Validado', (g) => (truthy(g.validado) ? 'Sí' : 'No')],
    ['Comprobantes', (g) => g.archivos || 0], ['Capturó', (g) => nomUser(g.creado_por)], ['Notas', (g) => g.notas], ['ID', (g) => g.id]
  ];
  if (cobrarOn()) {
    const imp = (g, k) => (g.cobrar_a ? Number(g[k] || 0).toFixed(2) : '');
    cols.splice(8, 0, ['Reembolsa', (g) => nomDeu(g.cobrar_a)], ['A reembolsar', (g) => imp(g, 'por_cobrar')], ['Cobrado', (g) => imp(g, 'cobrado')],
      ['Por cobrar', (g) => imp(g, 'saldo_cobrar')], ['Gasto neto', (g) => (Number(g.monto) - (Number(g.por_cobrar) || 0) - (v170() ? Number(g.capital) || 0 : 0)).toFixed(2)]);
  }
  
  if (v170() && items.some((g) => truthy(g.prestamo))) {
    const de = (g, k) => (truthy(g.prestamo) ? Number(g[k] || 0).toFixed(2) : '');
    cols.splice(cols.findIndex((c) => c[0] === 'Moneda') + 1, 0, ['Abono a capital', (g) => de(g, 'capital')], ['Intereses', (g) => de(g, 'interes')]);
  }
  
  if (items.some((g) => g.mov === 'ingreso')) {
    const im = cols.findIndex((c) => c[0] === 'Monto'), ing = (g) => g.mov === 'ingreso';
    cols.splice(im, 1, ['Ingreso', (g) => (ing(g) ? Number(g.monto).toFixed(2) : '')], ['Egreso', (g) => (ing(g) ? '' : Number(g.monto).toFixed(2))]);
    cols.unshift(['Movimiento', (g) => (ing(g) ? 'Ingreso' : 'Egreso')]);
    const deIng = { Movimiento: 1, Fecha: 1, 'Área': 1, 'Descripción': 1, Ingreso: 1, Egreso: 1, Moneda: 1, 'Forma de pago': 1, Cuenta: 1, Referencia: 1, Notas: 1, ID: 1, Reembolsa: 1 };
    const desc = (g) => `Pago de ${g.deudor || nomDeu(g.deudor_id)}${(g.gastos || []).length ? ' por ' + g.gastos.map((x) => x.concepto).join(', ') : ''}`;
    cols.forEach((c) => {
      const fn = c[1];
      c[1] = (g) => (!ing(g) ? fn(g) : !deIng[c[0]] ? '' : c[0] === 'Descripción' ? desc(g) : c[0] === 'Reembolsa' ? (g.deudor || nomDeu(g.deudor_id)) : c[0] === 'Área' ? (g.area_id ? nomArea(g.area_id) : 'Varias áreas') : fn(g));
    });
  }
  const cell = (v) => {
    v = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@]/.test(v) && isNaN(+v)) v = "'" + v;
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  const csv = '﻿' + [cols.map((c) => c[0])].concat(items.map((g) => cols.map((c) => c[1](g)))).map((r) => r.map(cell).join(',')).join('\r\n');
  descargar(new Blob([csv], { type: 'text/csv;charset=utf-8' }), nombre);
}
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const diaLargo = (f) => { const d = new Date(f + 'T12:00:00'); return `${['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getDay()]} ${d.getDate()} de ${MESES_L[d.getMonth()]}${String(d.getFullYear()) !== today().slice(0, 4) ? ' de ' + d.getFullYear() : ''}`; };

function pagoParaProv(x) {
  const tope = +(x.tope !== undefined ? x.tope : x.presupuesto) || 0;
  const monto = sobreOculto(x) ? 'Sobre cerrado' : +x.monto > 0 ? money(x.monto, x.moneda || 'MXN') : tope > 0 && v1130() ? 'hasta ' + money(tope, 'MXN') : 'Por confirmar';
  const hora = x.hora ? (x.hora_fin ? `De ${x.hora} a ${x.hora_fin}` : `A las ${x.hora}`) : '';
  const quien = x.encargado_id && x.encargado_id !== S.user.id ? 'Paga ' + primerNom(nomUser(x.encargado_id)) : '';
  return { concepto: x.concepto, monto, sub: [hora, x.tipo_pago, quien].filter(Boolean).join(' · ') };
}

async function avisoProvPng(o) {
  try { await Promise.all(['400', '500', '600', '700'].map((p) => document.fonts.load(`${p} 20px Montserrat`))); } catch (e) {  }
  const W = 1080, P = 80, ANCHO = W - 2 * P;
  const areas = [...new Set(o.items.map((x) => x.area_id))], area = areas.length === 1 ? S.M.area[areas[0]] || {} : {};
  const logoImg = area.logo ? await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = area.logo; }) : null;
  const marca = logoImg ? area.nombre : (S.user.nombre || S.user.usuario);
  const c = document.createElement('canvas'); c.width = W; c.height = 10;
  let x = c.getContext('2d');
  const F = (p, t) => `${p} ${t}px Montserrat, system-ui, sans-serif`;
  const partir = (t, ancho, font, max) => { x.font = font; const out = []; let lin = ''; String(t || '').split(/\s+/).forEach((w) => { const z = lin ? lin + ' ' + w : w; if (x.measureText(z).width > ancho && lin) { out.push(lin); lin = w; } else lin = z; }); if (lin) out.push(lin); return out.length > max ? out.slice(0, max - 1).concat([out.slice(max - 1).join(' ').slice(0, 60) + '…']) : out; };
  const nomL = partir(o.proveedor, ANCHO, F('700', 46), 2);
  const filas = o.filas.map((f) => ({ f, l: partir(f.concepto, ANCHO - 300, F('500', 32), 2) }));
  const altoFila = (r) => 22 + r.l.length * 42 + (r.f.sub ? 36 : 0) + 22;
  const H = 120 + 110 + 60 + nomL.length * 56 + 70 + 40 + filas.reduce((a, r) => a + altoFila(r), 0) + 40 + (o.filas.length > 1 ? 130 : 30) + (o.nota ? 50 : 0) + 140;
  c.height = H; x = c.getContext('2d');
  const VERDE = '#1f5546', TINTA = '#1d2622', SUAVE = '#5d6b65', LINEA = '#e4e0d6';
  x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect ? x.roundRect(40, 40, W - 80, H - 80, 36) : x.rect(40, 40, W - 80, H - 80); x.fill();
  let y = 130;
  if (logoImg) { const sc = 88 / Math.max(logoImg.width, logoImg.height); x.drawImage(logoImg, P, y - 64, logoImg.width * sc, logoImg.height * sc); }
  const xm = P + (logoImg ? 112 : 0);
  x.textAlign = 'left'; x.fillStyle = TINTA; x.font = F('700', 32); x.fillText(String(marca).slice(0, 34), xm, y);
  x.fillStyle = SUAVE; x.font = F('500', 26); x.fillText('Aviso de pago', xm, y + 38);
  
  x.font = F('700', 24); const et = 'PROGRAMADO', ew = x.measureText(et).width + 44;
  x.strokeStyle = VERDE; x.lineWidth = 3; x.beginPath(); x.roundRect ? x.roundRect(W - P - ew, y - 40, ew, 52, 26) : x.rect(W - P - ew, y - 40, ew, 52); x.stroke();
  x.fillStyle = VERDE; x.textAlign = 'center'; x.fillText(et, W - P - ew / 2, y - 5); x.textAlign = 'left';
  y += 110;
  x.fillStyle = SUAVE; x.font = F('500', 28); x.fillText('Para', P, y); y += 60;
  x.fillStyle = TINTA; x.font = F('700', 46); nomL.forEach((l) => { x.fillText(l, P, y); y += 56; });
  y += 14; x.fillStyle = VERDE; x.font = F('600', 32); x.fillText(o.cuandoTitulo, P, y); y += 40;
  x.strokeStyle = LINEA; x.lineWidth = 2; x.beginPath(); x.moveTo(P, y + 10); x.lineTo(W - P, y + 10); x.stroke(); y += 40;
  filas.forEach((r, i) => {
    let yy = y + 22 + 32;
    x.fillStyle = TINTA; x.font = F('500', 32); r.l.forEach((l) => { x.fillText(l, P, yy); yy += 42; });
    x.textAlign = 'right'; x.font = F('600', 32); x.fillText(r.f.monto, W - P, y + 22 + 32); x.textAlign = 'left';
    if (r.f.sub) { x.fillStyle = SUAVE; x.font = F('500', 24); x.fillText(r.f.sub.slice(0, 60), P, yy - 6); }
    y += altoFila(r);
    if (i < filas.length - 1) { x.strokeStyle = LINEA; x.lineWidth = 1.5; x.beginPath(); x.moveTo(P, y); x.lineTo(W - P, y); x.stroke(); }
  });
  y += 20;
  if (o.filas.length > 1) {
    x.strokeStyle = TINTA; x.lineWidth = 3; x.beginPath(); x.moveTo(P, y); x.lineTo(W - P, y); x.stroke();
    y += 78;
    x.fillStyle = TINTA; x.font = F('600', 32); x.fillText('Total', P, y);
    x.textAlign = 'right'; x.font = F('700', 56); x.fillText(o.total, W - P, y + 6); x.textAlign = 'left';
    y += 52;
  }
  if (o.nota) { x.fillStyle = SUAVE; x.font = F('500', 24); x.textAlign = 'right'; x.fillText(o.nota, W - P, y); x.textAlign = 'left'; }
  x.font = F('400', 24); x.fillStyle = SUAVE; x.textAlign = 'center'; x.fillText('Generado con ARCAPAY', W / 2, H - 92);
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  
  const limpio = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return new File([blob], `Aviso de pago ${limpio(o.proveedor)} ${o.fecha || today()}.png`, { type: 'image/png' });
}

async function avisoProveedor(pid, items) {
  const pagos = items.filter((x) => !esTarea(x) && !entregaDe(x)); // lo que ya se le transfirió no se anuncia otra vez
  if (!pagos.length) return;
  const prov = S.M.prov[pid] || {}, nombre = prov.nombre || nomProv(pid) || 'Proveedor';
  const d0 = Math.min(...pagos.map((x) => (x.dias === null || x.dias === undefined ? 9999 : x.dias)));
  const f0 = (pagos.find((x) => x.dias === d0) || {}).fecha || '';
  const hoyF = today(), fecha = d0 <= 0 ? hoyF : d0 === 9999 ? '' : f0;
  const cuando = d0 <= 0 ? 'hoy' : d0 === 1 ? 'mañana' : d0 === 9999 ? 'próximamente' : 'el ' + diaLargo(f0);
  const cuandoTitulo = d0 <= 0 ? 'Hoy, ' + diaLargo(hoyF) : d0 === 1 ? 'Mañana, ' + diaLargo(f0) : d0 === 9999 ? 'Próximamente' : diaLargo(f0).charAt(0).toUpperCase() + diaLargo(f0).slice(1);
  const filas = pagos.map(pagoParaProv), suma = sumaInfo(pagos);
  const total = (suma.hasta ? 'hasta ' : '') + (suma.txt || 'Por confirmar');
  const nota = suma.pc && suma.txt ? `+ ${plural(suma.pc, 'pago por confirmar', 'pagos por confirmar')}` : '';
  const texto = `Hola, ${cuando} te mandaré a pagar:\n` + filas.map((f) => `• ${f.concepto}: ${f.monto}${f.sub ? ' (' + f.sub + ')' : ''}`).join('\n') + (filas.length > 1 ? `\nTotal: ${total}${nota ? ' ' + nota : ''}` : '');
  const b = busy('Preparando la imagen…');
  let file;
  try { file = await avisoProvPng({ proveedor: nombre, cuandoTitulo, filas, total, nota, items: pagos, fecha }); } finally { b.close(); }
  const url = URL.createObjectURL(file);
  let puede = false;
  try { puede = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { puede = false; }
  const tel = prov.telefono || '';
  modal({
    title: 'Compartir con ' + nombre,
    body: `<img src="${url}" alt="Aviso de pago para ${esc(nombre)}: ${esc(filas.length === 1 ? filas[0].monto : 'total ' + total)}" class="pv-img" id="pvImg">
      <label class="fld"><span>Mensaje</span><textarea name="txt" rows="${Math.min(9, filas.length * 2 + 2)}">${esc(texto)}</textarea></label>
      <p class="hint" id="pvEstado">${puede ? 'Al compartir, elige WhatsApp y el chat del proveedor. El mensaje también queda copiado, por si hay que pegarlo.' : 'Desde aquí no se puede mandar la imagen junto con el mensaje: descárgala y adjúntala en el chat.'}</p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, tel ? { label: 'Solo el mensaje', onClick: (el) => { window.open(waUrl(tel, $('[name=txt]', el).value.trim()), '_blank', 'noopener'); return false; } } : null,
      puede ? { label: 'Compartir', cls: 'primary', onClick: async (el) => {
        const t = $('[name=txt]', el).value.trim();
        copiarYa(t);
        try { await navigator.share({ files: [file], text: t }); }
        catch (e) { if (e && e.name === 'AbortError') return false; throw new Error('No se pudo abrir el menú para compartir. Descarga la imagen y adjúntala en el chat.'); }
        toast('Listo');
      } } : { label: 'Descargar imagen', cls: 'primary', onClick: (el) => { copiarYa($('[name=txt]', el).value.trim()); descargar(file, file.name); toast('Imagen descargada; el mensaje quedó copiado'); return false; } }
    ].filter(Boolean),
    onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000)
  });
}
async function enParalelo(lista, n, fn) {
  let i = 0;
  const sigue = async () => { while (i < lista.length) { const x = lista[i++]; await fn(x); } };
  await Promise.all(Array.from({ length: Math.min(n, lista.length) }, sigue));
}


const PDFLIB = { archivo: 'pdf-lib.min.js', huella: 'sha384-BcRbGROz3cx4LSKcOw2L5YxAxiJPWIEmXRMrYbXu87aSiU5uMQ4qB9v8FEjrBhhq', red: 'https:\u002F/cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.11.1/dist/pdf-lib.min.js' };
let pdfLibP = null;
function cargarPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (pdfLibP) return pdfLibP;
  
  const fuentes = [], suya = IS_GAS ? archivoDeApp(S.cat && S.cat.config.url_app, PDFLIB.archivo) : PDFLIB.archivo;
  if (suya) fuentes.push(suya);
  fuentes.push(PDFLIB.red);
  const intenta = (i) => new Promise((si, no) => {
    if (i >= fuentes.length) return no(new Error('no se pudo cargar lo necesario para armarlo. Revisa tu conexión e inténtalo otra vez.'));
    const s = document.createElement('script');
    s.src = fuentes[i]; s.integrity = PDFLIB.huella; s.crossOrigin = 'anonymous';
    const otra = () => { s.remove(); intenta(i + 1).then(si, no); };
    s.onload = () => (window.PDFLib ? si(window.PDFLib) : otra());
    s.onerror = otra;
    document.head.appendChild(s);
  });
  pdfLibP = intenta(0).catch((e) => { pdfLibP = null; throw e; });
  return pdfLibP;
}


const PDF_K = 2.5, PDF_IMG_K = 3, PDF_MAX_HOJAS = 12;
const PDF_LETRA = "Montserrat, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const PDF_TINTA = '#1d1f1c', PDF_GRIS = '#6b6f68', PDF_RAYA = '#d9d6cf';
function lienzoPdf(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * PDF_K); c.height = Math.round(h * PDF_K);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.scale(PDF_K, PDF_K);
  x.textBaseline = 'alphabetic';
  return [c, x];
}
const letraPdf = (x, peso, tam, color) => { x.font = `${peso} ${tam}px ${PDF_LETRA}`; x.fillStyle = color || PDF_TINTA; };
function recortaPdf(x, texto, max) {
  const t = String(texto === null || texto === undefined ? '' : texto).replace(/\s+/g, ' ').trim();
  if (x.measureText(t).width <= max) return t;
  const cs = Array.from(t);
  while (cs.length > 1 && x.measureText(cs.join('').trimEnd() + '…').width > max) cs.pop();
  return cs.join('').trimEnd() + '…';
}
const rayaPdf = (x, x0, x1, y, color) => { x.strokeStyle = color || PDF_RAYA; x.lineWidth = 0.6; x.beginPath(); x.moveTo(x0, y); x.lineTo(x1, y); x.stroke(); };
const bytesDe = (c, tipo, q) => new Promise((si, no) => c.toBlob((b) => (b ? b.arrayBuffer().then(si, no) : no(new Error('no se pudo dibujar la página'))), tipo, q));
async function tiraPdf(doc, w, h, dibuja) {
  const [c, x] = lienzoPdf(w, h);
  dibuja(x);
  return doc.embedPng(await bytesDe(c, 'image/png'));
}

async function fotoPdf(doc, blob, maxW, maxH) {
  const bmp = await loadBitmap(blob);
  const w0 = bmp.width, h0 = bmp.height;
  if (!w0 || !h0) throw new Error('imagen vacía');
  const s = Math.min(maxW / w0, maxH / h0, 1), w = w0 * s, h = h0 * s;
  const k = Math.min(1, (w * PDF_IMG_K) / w0);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  return { imagen: await doc.embedJpg(await bytesDe(c, 'image/jpeg', 0.86)), w, h };
}

async function hojasDePdf(doc, L, blob) {
  
  const src = await L.PDFDocument.load(new Uint8Array(await blob.arrayBuffer()), { password: '' });
  const todas = src.getPages(), pags = todas.slice(0, PDF_MAX_HOJAS).filter((p) => !!p.node.Contents());
  if (!pags.length) throw new Error('sin páginas');
  const cajas = pags.map((p) => { const b = p.getCropBox(); return { left: b.x, bottom: b.y, right: b.x + b.width, top: b.y + b.height }; });
  
  const ensayo = await L.PDFDocument.create();
  await Promise.all((await ensayo.embedPages(pags, cajas)).map((e) => e.embed()));
  const embs = await doc.embedPages(pags, cajas);
  return { hojas: embs.map((e, i) => ({ pagina: e, w: e.width, h: e.height, giro: ((pags[i].getRotation().angle % 360) + 360) % 360 })), sobran: Math.max(0, todas.length - PDF_MAX_HOJAS) };
}

async function armarPdfPagos(sel, info, archivos) {
  const L = await cargarPdfLib();
  try { await Promise.all(['400', '600', '700'].map((p) => document.fonts.load(`${p} 12px Montserrat`))); } catch (e) {  }
  const doc = await L.PDFDocument.create();
  const W = 612, H = 792, M = 48, AN = W - 2 * M, ARR = 84, ALTO = H - ARR - 56; 
  const [ay, am, ad] = parts(info.hoy);
  const titulo = `Pagos del ${ad} de ${MES[am - 1]} de ${ay}`, corto = `Pagos del ${fdate(info.hoy)}`;
  const fallas = [], recortes = [], hojas = [];
  const num = new Map(sel.map((x, i) => [x.id, i + 1])), pags = new Map(sel.map((x) => [x.id, []]));
  for (const x of sel) {
    for (const a of x.archivos) {
      const c = archivos.get(a.id) || { error: 'no se pudo descargar' };
      try {
        if (c.error) throw Object.assign(new Error(c.error), { motivo: 'no se pudo descargar' });
        if (c.mime === 'application/pdf') {
          const r = await hojasDePdf(doc, L, c.blob);
          if (r.sobran) recortes.push({ concepto: x.concepto, van: PDF_MAX_HOJAS, de: PDF_MAX_HOJAS + r.sobran });
          r.hojas.forEach((e, i) => hojas.push({ x, a, hoja: r.hojas.length > 1 ? `hoja ${i + 1} de ${r.hojas.length}` : '', pdf: e }));
        } else if (/^image\x2F/.test(c.mime)) hojas.push({ x, a, hoja: '', foto: await fotoPdf(doc, c.blob, AN, ALTO) });
        else throw new Error('formato no compatible');
      } catch (e) {
        const motivo = e.motivo || (/encrypt|password/i.test(e.message) ? 'es un PDF protegido con contraseña' : c.mime === 'image/heic' ? 'está en formato HEIC' : 'el archivo no se pudo leer');
        fallas.push({ concepto: x.concepto, motivo, reintentar: !!c.error });
        hojas.push({ x, a, hoja: '', nota: motivo });
      }
    }
  }
  
  const tot = {};
  sel.forEach((x) => { tot[x.moneda] = Math.round(((tot[x.moneda] || 0) + (+x.monto || 0)) * 100) / 100; });
  const renglones = sel.map((x) => ({ x })).concat(sel.length > 1 ? [{ total: sumaTxt(tot) }] : []);
  const R1 = 19, R2 = 21, portadas = [renglones.slice(0, R1)];
  for (let i = R1; i < renglones.length; i += R2) portadas.push(renglones.slice(i, i + R2));
  const paginas = portadas.length + hojas.length;
  hojas.forEach((h, i) => pags.get(h.x.id).push(portadas.length + i + 1));
  const pie = (x, n) => {
    letraPdf(x, 400, 7.5, PDF_GRIS);
    x.textAlign = 'left'; x.fillText(recortaPdf(x, `ARCAPAY · ${corto} · ${info.quien}`, AN - 60), 0, 9);
    x.textAlign = 'right'; x.fillText(`${n} / ${paginas}`, AN, 9);
  };
  const COL = { n: M, pago: M + 22, area: M + 250, monto: M + 434, comp: M + AN };
  for (let k = 0; k < portadas.length; k++) {
    const [c, x] = lienzoPdf(W, H);
    let y = 60;
    letraPdf(x, 700, 10); x.textAlign = 'left';
    try { x.letterSpacing = '0.6px'; } catch (e) {  }
    x.fillText('ARCA', M, y);
    const wA = x.measureText('ARCA').width;
    letraPdf(x, 400, 10); x.fillText('PAY', M + wA, y);
    try { x.letterSpacing = '0px'; } catch (e) {  }
    if (k === 0) {
      y = 100; letraPdf(x, 600, 20); x.fillText(recortaPdf(x, titulo, AN), M, y);
      y = 120; letraPdf(x, 400, 10.5, PDF_GRIS);
      x.fillText(recortaPdf(x, `${sel.length === 1 ? 'Registrado' : 'Registrados'} por ${info.quien} · ${plural(sel.length, 'pago')} · ${sumaTxt(tot)}`, AN), M, y);
      y = 150;
    } else {
      y = 84; letraPdf(x, 600, 12); x.fillText(recortaPdf(x, `${titulo} (continúa)`, AN), M, y);
      y = 106;
    }
    letraPdf(x, 600, 7.5, PDF_GRIS);
    x.fillText('#', COL.n, y); x.fillText('PAGO', COL.pago, y); x.fillText('ÁREA', COL.area, y);
    x.textAlign = 'right'; x.fillText('MONTO', COL.monto, y); x.fillText('COMPROBANTE', COL.comp, y);
    y += 8; rayaPdf(x, M, M + AN, y, PDF_TINTA);
    portadas[k].forEach((r) => {
      x.textAlign = 'left';
      if (r.total) {
        letraPdf(x, 600, 10.5); x.fillText('Total', COL.pago, y + 19);
        x.textAlign = 'right'; x.fillText(recortaPdf(x, r.total, COL.monto - COL.pago - 50), COL.monto, y + 19);
      } else {
        const g = r.x, det = [g.proveedor, g.tipo_pago, info.varios ? String(nomUser(g.por) || '').trim().split(/\s+/)[0] : '', g.fecha && g.fecha !== info.hoy ? 'pagado el ' + fdate(g.fecha) : ''].filter(Boolean).join(' · ');
        letraPdf(x, 400, 10.5, PDF_GRIS); x.fillText(String(num.get(g.id)), COL.n, y + (det ? 13 : 19));
        letraPdf(x, 600, 10.5); x.fillText(recortaPdf(x, g.concepto, COL.area - COL.pago - 10), COL.pago, y + (det ? 13 : 19));
        if (det) { letraPdf(x, 400, 8.5, PDF_GRIS); x.fillText(recortaPdf(x, det, COL.area - COL.pago - 10), COL.pago, y + 24); }
        letraPdf(x, 600, 10.5);
        const precio = money(g.monto, g.moneda), wP = x.measureText(precio).width;
        letraPdf(x, 400, 8.5); x.fillText(recortaPdf(x, nomArea(g.area_id), Math.min(92, COL.monto - wP - 8 - COL.area)), COL.area, y + 19);
        x.textAlign = 'right';
        letraPdf(x, 600, 10.5); x.fillText(precio, COL.monto, y + 19);
        const p = pags.get(g.id);
        letraPdf(x, 400, 8.5, PDF_GRIS);
        x.fillText(!p.length ? 'sin comprobante' : p.length === 1 ? `pág. ${p[0]}` : `págs. ${p[0]}–${p[p.length - 1]}`, COL.comp, y + 19);
      }
      y += 30; rayaPdf(x, M, M + AN, y);
    });
    x.save(); x.translate(M, H - 40); pie(x, k + 1); x.restore();
    const hoja = doc.addPage([W, H]);
    hoja.drawImage(await doc.embedPng(await bytesDe(c, 'image/png')), { x: 0, y: 0, width: W, height: H });
  }
  
  for (let i = 0; i < hojas.length; i++) {
    const h = hojas[i], g = h.x, hoja = doc.addPage([W, H]);
    const cab = await tiraPdf(doc, AN, 34, (x) => {
      letraPdf(x, 600, 11); x.textAlign = 'right';
      const precio = money(g.monto, g.moneda), wP = x.measureText(precio).width;
      x.fillText(precio, AN, 12);
      x.textAlign = 'left'; x.fillText(recortaPdf(x, `${num.get(g.id)}. ${g.concepto}`, AN - wP - 16), 0, 12);
      letraPdf(x, 400, 8.5, PDF_GRIS);
      x.fillText(recortaPdf(x, [nomArea(g.area_id), fdate(g.fecha), h.a.tipo_doc, h.hoja].filter(Boolean).join(' · '), AN), 0, 25);
      rayaPdf(x, 0, AN, 33.4);
    });
    hoja.drawImage(cab, { x: M, y: H - 40 - 34, width: AN, height: 34 });
    if (h.foto) hoja.drawImage(h.foto.imagen, { x: M + (AN - h.foto.w) / 2, y: H - ARR - h.foto.h, width: h.foto.w, height: h.foto.h });
    else if (h.pdf) {
      const e = h.pdf, acostada = e.giro % 180 !== 0, vw = acostada ? e.h : e.w, vh = acostada ? e.w : e.h;
      const s = Math.min(AN / vw, ALTO / vh, 1.25), w = vw * s, alto = vh * s, x0 = M + (AN - w) / 2, y1 = H - ARR, y0 = y1 - alto;
      const op = { xScale: s, yScale: s, x: x0, y: y0 };
      if (e.giro === 90) Object.assign(op, { y: y1, rotate: L.degrees(-90) });
      else if (e.giro === 180) Object.assign(op, { x: x0 + w, y: y1, rotate: L.degrees(180) });
      else if (e.giro === 270) Object.assign(op, { x: x0 + w, rotate: L.degrees(90) });
      hoja.drawPage(e.pagina, op);
    } else {
      const nota = await tiraPdf(doc, AN, 60, (x) => {
        x.textAlign = 'center';
        letraPdf(x, 600, 12); x.fillText('Este comprobante no se pudo incluir en el PDF', AN / 2, 18);
        letraPdf(x, 400, 10, PDF_GRIS); x.fillText(recortaPdf(x, `Motivo: ${h.nota}.`, AN), AN / 2, 36);
        x.fillText('Está en la app, en el detalle del pago.', AN / 2, 51);
      });
      hoja.drawImage(nota, { x: M, y: H - ARR - 120, width: AN, height: 60 });
    }
    hoja.drawImage(await tiraPdf(doc, AN, 12, (x) => pie(x, portadas.length + i + 1)), { x: M, y: 28, width: AN, height: 12 });
  }
  doc.setTitle(titulo); doc.setAuthor(String(info.quien || '')); doc.setCreator('ARCAPAY'); doc.setProducer('ARCAPAY');
  return { blob: new Blob([await doc.save()], { type: 'application/pdf' }), paginas, fallas, recortes };
}

function modalReporte(pre) {
  const pagadores = (S.cat.usuarios || []).filter((u) => RANK[u.rol] >= RANK.registrador).map((u) => ({ value: u.id, label: u.nombre })).sort((a, b) => a.label.localeCompare(b.label));
  let conArchivo = false;
  try { conArchivo = !!(navigator.canShare && navigator.canShare({ files: [new File(['%PDF-'], 'pagos.pdf', { type: 'application/pdf' })] })); } catch (e) { conArchivo = false; }
  const bajados = new Map(), bajando = new Map();
  
  const baja = (a) => {
    if (!bajando.has(a.id)) bajando.set(a.id, api('files.get', { id: a.id }).then((d) => { bajados.set(a.id, { blob: b64Blob(d.data, d.mime), mime: d.mime }); }).finally(() => bajando.delete(a.id)));
    return bajando.get(a.id);
  };
  
  const quien0 = pre && pre.usuario_id !== undefined ? pre.usuario_id : (pagadores.some((u) => u.value === LS.get('cg_rep')) ? LS.get('cg_rep') : '');
  let items = [], marcados = new Set(), dia = (pre && pre.fecha) || today(), pdf = null, vuelta = 0, carga = 0, cerrado = false, espera = 0;
  const elegidos = () => items.filter((x) => marcados.has(x.id));
  const nombrePdf = () => { const q = $('#repQuien'), n = q && q.value ? ' ' + (String(nomUser(q.value) || '').trim().split(/\s+/)[0] || '') : ''; return `Pagos ${dia}${n}.pdf`.replace(/\s+\./, '.'); };
  return modal({
    title: 'Reporte de pagos en PDF',
    body: `<div class="grid2 stack"><label class="fld"><span>Lo registrado el día</span><input type="date" id="repDia" name="fecha" max="${today()}" value="${esc(dia)}"></label>
        <label class="fld"><span>¿De quién?</span><select id="repQuien" name="quien">${opts(pagadores, quien0, 'De todos')}</select></label></div>
      <div class="fld"><span>Pagos que van en el reporte</span><div class="env-caja" id="envLista"></div></div>
      <div class="fld" style="margin-bottom:0"><span>PDF con la lista y los comprobantes</span><div class="env-pdf" id="envEstado" role="status"></div></div>
      <p class="err"></p>`,
    actions: [{ label: 'Cerrar', cls: 'ghost' },
      { label: 'Descargar', onClick: () => { if (pdf) descargar(pdf.blob, pdf.file.name); return false; } },
      { label: 'Compartir', cls: 'primary', onClick: async () => {
        if (!pdf) throw new Error('El PDF aún se está preparando. Espera un momento.');
        try { await navigator.share({ files: [pdf.file], text: pdf.texto }); }
        catch (e) { if (e && e.name === 'AbortError') return false; throw new Error('No se pudo abrir el menú para compartir. Descarga el PDF y adjúntalo desde tu WhatsApp o tu correo.'); }
        return false;
      } }],
    onClose: () => { cerrado = true; clearTimeout(espera); },
    onMount: (el) => {
      const estado = $('#envEstado', el), lista = $('#envLista', el), fDia = $('#repDia', el), fQuien = $('#repQuien', el);
      const [bBajar, bComp] = $$('.modal-f [data-act]', el).slice(1);
      const botones = () => { bBajar.disabled = !pdf; bComp.disabled = !pdf; bComp.hidden = !conArchivo; bBajar.classList.toggle('primary', !conArchivo); };
      const di = (html) => { estado.innerHTML = html; };
      const cargando = (texto) => di(`<p class="env-ok"><span class="spin"></span>${texto}</p>`);
      const preparar = async () => {
        const mia = ++vuelta, sel = elegidos(), archs = sel.reduce((l, x) => l.concat(x.archivos), []);
        pdf = null; botones();
        if (!sel.length) return di(items.length ? '<p>Elige al menos un pago.</p>' : '');
        const sigue = () => mia === vuelta && !cerrado;
        try {
          const faltan = archs.filter((a) => !bajados.has(a.id));
          let van = archs.length - faltan.length;
          const avance = () => cargando(archs.length ? `Preparando el PDF… ${van} de ${plural(archs.length, 'comprobante')}` : 'Preparando el PDF…');
          avance();
          const errores = new Map();
          await enParalelo(faltan, 2, async (a) => {
            if (!sigue()) return;
            try { await baja(a); } catch (e) { errores.set(a.id, { error: e.message }); }
            van++; if (sigue()) avance();
          });
          if (!sigue()) return;
          cargando('Preparando el PDF… armando las páginas');
          const listos = new Map(bajados);
          errores.forEach((v, k) => listos.set(k, v));
          const quienes = Array.from(new Set(sel.map((x) => x.por)));
          const res = await armarPdfPagos(sel, { hoy: dia, quien: quienes.length === 1 ? (nomUser(quienes[0]) || 'una persona') : `${quienes.length} personas`, varios: quienes.length > 1 }, listos);
          if (!sigue()) return;
          const tot = {};
          sel.forEach((x) => { tot[x.moneda] = Math.round(((tot[x.moneda] || 0) + (+x.monto || 0)) * 100) / 100; });
          pdf = Object.assign(res, { file: new File([res.blob], nombrePdf(), { type: 'application/pdf' }), texto: `${sel.length === 1 ? 'Pago' : 'Pagos'} del ${fdate(dia)}: ${plural(sel.length, 'pago')}, ${sumaTxt(tot)}.` });
          botones();
          const avisos = res.fallas.map((f) => `<p class="env-ojo">No se pudo incluir el comprobante de <b>${esc(f.concepto)}</b>: ${esc(f.motivo)}. En su lugar va una nota.</p>`)
            .concat(res.recortes.map((x) => `<p class="env-ojo">De <b>${esc(x.concepto)}</b> van las primeras ${x.van} hojas de ${x.de}.</p>`));
          if (res.fallas.some((f) => f.reintentar)) avisos.push('<p><a href="#" class="link" id="envOtra">Reintentar</a></p>');
          di(`<p class="env-ok">${ic('check')}<span><b>PDF listo</b> · ${plural(res.paginas, 'página')} · ${kb(res.blob.size)}</span></p>${avisos.join('')}
            ${archs.length ? '' : `<p>${sel.length === 1 ? 'Este pago no tiene' : 'Estos pagos no tienen'} comprobante: el PDF lleva solo la lista.</p>`}`);
          const otra = $('#envOtra', el); if (otra) otra.addEventListener('click', (ev) => { ev.preventDefault(); preparar(); });
        } catch (e) {
          if (!sigue()) return;
          di(`<p class="env-ojo">No se pudo armar el PDF: ${esc(e.message)}</p><p><a href="#" class="link" id="envOtra">Reintentar</a></p>`);
          $('#envOtra', el).addEventListener('click', (ev) => { ev.preventDefault(); preparar(); });
        }
      };
      const pintarLista = () => {
        lista.innerHTML = items.map((x) => `<label class="chk env-it"><input type="checkbox" data-env="${esc(x.id)}" ${marcados.has(x.id) ? 'checked' : ''}>
          <span class="env-n"><b>${esc(x.concepto)}</b><small>${esc([nomArea(x.area_id), fQuien.value ? '' : String(nomUser(x.por) || '').trim().split(/\s+/)[0], x.archivos.length > 1 ? x.archivos.length + ' comprobantes' : x.archivos.length ? 'con comprobante' : 'sin comprobante', truthy(x.oculto) ? 'sobre cerrado' : ''].filter(Boolean).join(' · '))}</small></span>
          <span class="env-m">${money(x.monto, x.moneda)}</span></label>`).join('') || `<p class="hint" style="margin:12px 0" id="repVacio">${fQuien.value ? esc(String(nomUser(fQuien.value) || 'Esa persona').trim().split(/\s+/)[0]) + ' no registró pagos' : 'No se registraron pagos'} el ${esc(fdate(dia))}.</p>`;
      };
      
      const cargar = async () => {
        const mia = ++carga;
        vuelta++; pdf = null; botones();
        dia = fDia.value || today();
        lista.innerHTML = '<div class="skel" style="height:60px;margin:10px 0"></div>'; di('');
        let r;
        try { r = await api('pagos.resumen', { fecha: dia, usuario_id: fQuien.value }); }
        catch (e) { if (mia === carga && !cerrado) { lista.innerHTML = ''; di(`<p class="env-ojo">${esc(e.message)}</p>`); } return; }
        if (mia !== carga || cerrado) return;
        items = r.items || []; dia = r.fecha || dia;
        marcados = new Set(items.map((x) => x.id));
        await catalogoAlDia(items.map((x) => ({ asignado_id: x.por })));
        if (mia !== carga || cerrado) return;
        pintarLista();
        preparar();
      };
      fDia.addEventListener('change', cargar);
      fQuien.addEventListener('change', () => { LS.set('cg_rep', fQuien.value); cargar(); });
      lista.addEventListener('change', (ev) => {
        const c = ev.target.closest('[data-env]');
        if (!c) return;
        if (c.checked) marcados.add(c.dataset.env); else marcados.delete(c.dataset.env);
        pdf = null; vuelta++; botones();
        if (elegidos().length) cargando('Preparando el PDF…'); else di('<p>Elige al menos un pago.</p>');
        clearTimeout(espera); espera = setTimeout(preparar, 500);
      });
      botones();
      cargar();
    }
  });
}


async function vReportes(_, q) {
  const ok = guard();
  if (!verTotales()) return go('#/inicio', true);
  const t = today(), ym = t.slice(0, 7);
  const per = q.p || 'mes';
  const rangos = {
    mes: [ym + '-01', lastDay(ym), 'Este mes'], mesant: [addMonths(ym, -1) + '-01', lastDay(addMonths(ym, -1)), 'Mes anterior'],
    trim: [addMonths(ym, -2) + '-01', lastDay(ym), 'Últimos 3 meses'], anio: [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31', 'Este año'],
    anioant: [(+t.slice(0, 4) - 1) + '-01-01', (+t.slice(0, 4) - 1) + '-12-31', 'Año anterior'], rango: [q.desde || ym + '-01', q.hasta || t, 'Personalizado']
  };
  const [desde, hasta] = rangos[per] || rangos.mes;
  const area = q.area_id || '';
  view(`<header class="ph"><div><h1>Reportes</h1><p class="sub">${esc(fdate(desde))} – ${esc(fdate(hasta))}</p></div>
      <div class="ph-actions">${v160() && can('asistente') ? `<button class="btn sm" id="bRepPdf" title="Los pagos de un día, con sus comprobantes, en un solo PDF">${ic('file')}<span>Pagos en PDF</span></button>` : ''}<button class="btn sm" id="bCsv" title="Descargar el detalle en CSV (abre en Excel)">${ic('download')}<span>Exportar</span></button></div></header>
    <div class="grid2 stack"><label class="fld"><span>Periodo</span><select id="rp">${opts(Object.keys(rangos).map((k) => ({ value: k, label: rangos[k][2] })), per)}</select></label>
      <label class="fld"><span>Área</span><select id="ra">${opts(S.cat.areas.map((a) => ({ value: a.id, label: a.nombre })), area, 'Todas')}</select></label></div>
    <div class="grid2" id="rr" ${per === 'rango' ? '' : 'hidden'}><label class="fld"><span>Desde</span><input type="date" id="rd" value="${esc(desde)}"></label><label class="fld"><span>Hasta</span><input type="date" id="rh" value="${esc(hasta)}"></label></div>
    <div id="rep"><div class="skel h120"></div><div class="skel h200"></div></div>`);
  const brp = $('#bRepPdf'); if (brp) brp.addEventListener('click', () => modalReporte({}));
  const nav = () => {
    const p = new URLSearchParams({ p: $('#rp').value });
    if ($('#ra').value) p.set('area_id', $('#ra').value);
    if ($('#rp').value === 'rango') { p.set('desde', $('#rd').value); p.set('hasta', $('#rh').value); }
    go('#/reportes?' + p.toString());
  };
  $('#rp').addEventListener('change', () => { if ($('#rp').value === 'rango') $('#rr').hidden = false; else nav(); });
  $('#ra').addEventListener('change', nav);
  $('#rd').addEventListener('change', nav); $('#rh').addEventListener('change', nav);
  const r = await api('gastos.list', { desde, hasta, area_id: area, limit: 5000 });
  if (!ok()) return;
  $('#bCsv').addEventListener('click', () => exportCsv(r.items, `reporte-${desde}-a-${hasta}.csv`));
  
  const cap = (g) => (v170() ? +g.capital || 0 : 0);
  const neto = (g) => Math.round((+g.monto - (+g.por_cobrar || 0) - cap(g)) * 100) / 100;
  const pag = r.items.filter((g) => g.estatus === 'Pagado' && (g.moneda || 'MXN') === 'MXN');
  const pen = r.items.filter((g) => g.estatus === 'Pendiente');
  const otras = r.items.filter((g) => g.estatus === 'Pagado' && g.moneda && g.moneda !== 'MXN');
  const total = pag.reduce((s, g) => s + neto(g), 0);
  const reemb = pag.reduce((s, g) => s + (+g.por_cobrar || 0), 0), falta = pag.reduce((s, g) => s + (+g.saldo_cobrar || 0), 0);
  const abon = r2(pag.reduce((s, g) => s + cap(g), 0)), conEg = v170() && (reemb > 0.004 || abon > 0.004);
  
  const porArea = () => {
    const o = {};
    pag.forEach((g) => { const k = g.area_id; o[k] = o[k] || { v: 0, p: 0, b: 0 }; o[k].v += neto(g); o[k].p += +g.por_cobrar || 0; o[k].b += cap(g); });
    const rows = Object.keys(o).map((k) => ({ nombre: nomArea(k), color: colArea(k), v: r2(o[k].v), p: r2(o[k].p), b: r2(o[k].b) })).filter((x) => x.v + x.p + x.b > 0.004).sort((a, b) => (b.v + b.p + b.b) - (a.v + a.p + a.b));
    const max = Math.max(1, ...rows.map((x) => x.v + x.p + x.b));
    return `<div class="bars">${rows.map((x) => barEgreso(x, max)).join('') || empty('Sin datos')}</div>`;
  };
  const agrupa = (fn) => { const o = {}; pag.forEach((g) => { const k = fn(g) || '—'; o[k] = (o[k] || 0) + neto(g); }); return Object.entries(o).filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]); };
  const barras = (rows, colorFn, limit) => {
    const max = Math.max(1, ...rows.map((x) => x[1]));
    return `<div class="bars">${rows.slice(0, limit || 50).map(([k, v]) => `<div class="bar-row"><span class="bl">${colorFn ? `<i class="dot" style="background:${esc(colorFn(k))}"></i>` : ''}${esc(k)}</span><span class="bt"><i style="width:${(v / max * 100).toFixed(1)}%;${colorFn ? 'background:' + esc(colorFn(k)) : ''}"></i></span><span class="bv">${money(v)}</span></div>`).join('') || empty('Sin datos')}</div>`;
  };
  const colorPorNombre = Object.fromEntries(S.cat.areas.map((a) => [a.nombre, a.color]));
  const meses = {};
  pag.forEach((g) => { const m = String(g.fecha).slice(0, 7); meses[m] = (meses[m] || 0) + neto(g); });
  const listaMeses = []; for (let m = desde.slice(0, 7); m <= hasta.slice(0, 7) && listaMeses.length < 36; m = addMonths(m, 1)) listaMeses.push(m);
  const maxM = Math.max(1, ...listaMeses.map((m) => meses[m] || 0));
  const sinComp = pag.filter((g) => !g.archivos).length;
  $('#rep').innerHTML = `<div class="kpis">
      ${conEg ? `<div class="card" data-k="egresado"><span>Egresado</span><b>${money(r2(total + reemb + abon))}</b><small>${plural(pag.length, 'pago')}</small></div>
      <div class="card" data-k="gastado"><span>Gastado</span><b>${money(total)}</b><small>Lo que te costó a ti</small></div>
      ${reemb > 0.004 ? `<div class="card" data-k="prestado"><span>Prestado</span><b>${money(reemb)}</b><small>${falta > 0.004 ? `Falta cobrar ${money(falta)}` : 'Ya te lo reembolsaron'}</small></div>` : ''}
      ${abon > 0.004 ? `<div class="card" data-k="abonado"><span>Abonado a préstamos</span><b>${money(abon)}</b><small>Capital que devolviste</small></div>` : ''}`
      : `<div class="card"><span>${reemb ? 'Gasto neto' : 'Total pagado'}</span><b>${money(total)}</b>${reemb ? `<small>${plural(pag.length, 'pago')}</small>` : ''}</div>
      ${reemb ? `<div class="card"><span>Te reembolsan</span><b>${money(reemb)}</b><small>${falta > 0.004 ? `Falta cobrar ${money(falta)}` : 'Ya cobrado'}</small></div>` : `<div class="card"><span>Pagos</span><b>${pag.length}</b></div>`}`}
      <div class="card"><span>Pendiente de pago</span><b>${money(pen.reduce((s, g) => s + (g.moneda === 'MXN' ? +g.monto : 0), 0))}</b></div>
      <div class="card"><span>Sin comprobante</span><b>${sinComp}</b></div></div>
    ${conEg ? `<p class="hint" style="margin:-4px 0 14px">Egresado = gastado${reemb > 0.004 ? ' + prestado (lo que pagaste por otros y te reembolsan)' : ''}${abon > 0.004 ? ' + abonado a préstamos' : ''}. «Por área» trae las partes; las demás gráficas son de lo gastado${abon > 0.004 ? ' (de los préstamos, solo los intereses)' : ''}.</p>`
      : reemb ? '<p class="hint" style="margin:-4px 0 14px">Los importes son netos: lo que te reembolsan no cuenta como gasto.</p>' : ''}
    ${otras.length ? `<div class="alert">${ic('alert')}<span>Además hay ${plural(otras.length, 'pago')} en otras monedas (${[...new Set(otras.map((g) => g.moneda))].join(', ')}) que no se suman aquí.</span></div>` : ''}
    ${listaMeses.length > 1 ? `<section class="card"><div class="card-h"><h3>Por mes</h3></div><div class="vchart">${listaMeses.map((m) => `<div title="${esc(mesLabel(m))}: ${money(meses[m] || 0)}"><i style="height:${((meses[m] || 0) / maxM * 100).toFixed(1)}%"></i><small>${MESC[+m.slice(5) - 1]}</small></div>`).join('')}</div></section>` : ''}
    <div class="dash-grid"><div>
      <section class="card" id="repArea"><div class="card-h"><h3>Por área</h3></div>${conEg ? porArea() : barras(agrupa((g) => nomArea(g.area_id)), (k) => colorPorNombre[k] || '#999')}</section>
      <section class="card"><div class="card-h"><h3>Por tipo de pago</h3></div>${barras(agrupa((g) => nomCat(g.categoria_id) || 'Sin tipo'))}</section>
    </div><div>
      <section class="card"><div class="card-h"><h3>Principales proveedores</h3></div>${barras(agrupa((g) => nomProv(g.proveedor_id) || 'Sin proveedor'), null, 10)}</section>
      <section class="card"><div class="card-h"><h3>Por forma de pago</h3></div>${barras(agrupa((g) => g.tipo_pago || 'Sin especificar'))}</section>
      <section class="card"><div class="card-h"><h3>Por cuenta</h3></div>${barras(agrupa((g) => (S.M.cta[g.cuenta_id] ? ctaLabel(S.M.cta[g.cuenta_id]) : 'Sin cuenta')))}</section>
    </div></div>`;
}
