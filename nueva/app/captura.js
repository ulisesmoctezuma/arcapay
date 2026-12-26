/* ARCAPAY: Registrar un gasto: formulario, escáner, factura y firma de recibido. */
'use strict';
trozo('captura', '1.30.0');
const FORMA_PAGO = { '01': 'Efectivo', '02': 'Cheque', '03': 'Transferencia', '04': 'Tarjeta de crédito', '28': 'Tarjeta de débito' };
async function leerCfdi(file) {
  try {
    const doc = new DOMParser().parseFromString(await file.text(), 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) return null;
    const root = doc.documentElement;
    if (root.localName !== 'Comprobante') return null;
    const el = (n) => doc.getElementsByTagNameNS('*', n)[0];
    const at = (e, n) => (e ? e.getAttribute(n) || e.getAttribute(n.toLowerCase()) || '' : '');
    const em = el('Emisor'), tfd = el('TimbreFiscalDigital'), con = el('Concepto');
    return {
      total: at(root, 'Total'), fecha: at(root, 'Fecha').slice(0, 10), moneda: at(root, 'Moneda'),
      formaPago: at(root, 'FormaPago'), metodo: at(root, 'MetodoPago'), tipo: at(root, 'TipoDeComprobante'),
      rfc: at(em, 'Rfc'), nombre: at(em, 'Nombre'), uuid: at(tfd, 'UUID'), concepto: at(con, 'Descripcion'),
      folio: (at(root, 'Serie') + ' ' + at(root, 'Folio')).trim()
    };
  } catch (e) { return null; }
}


const Scanner = (function () {
  let pages = [], cur = 0, root = null, cropping = false, box = null, resolver = null;
  function rotated(p) {
    const s = p.src, r = ((p.rot % 360) + 360) % 360, c = document.createElement('canvas');
    const swap = r === 90 || r === 270;
    c.width = swap ? s.height : s.width; c.height = swap ? s.width : s.height;
    const x = c.getContext('2d');
    x.translate(c.width / 2, c.height / 2); x.rotate(r * Math.PI / 180);
    x.drawImage(s, -s.width / 2, -s.height / 2);
    return c;
  }
  function filtro(c, modo) {
    if (modo === 'orig') return c;
    const w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: true });
    const img = x.getImageData(0, 0, w, h), d = img.data;
    
    const sw = Math.max(8, Math.round(w / 28)), sh = Math.max(8, Math.round(h / 28));
    const sm = document.createElement('canvas'); sm.width = sw; sm.height = sh;
    const sx = sm.getContext('2d', { willReadFrequently: true }); sx.imageSmoothingQuality = 'high'; sx.drawImage(c, 0, 0, sw, sh);
    const sd = sx.getImageData(0, 0, sw, sh);
    let g = new Float32Array(sw * sh);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = 0.299 * sd.data[i] + 0.587 * sd.data[i + 1] + 0.114 * sd.data[i + 2];
    for (let pass = 0; pass < 2; pass++) {
      const o = new Float32Array(g.length);
      for (let yy = 0; yy < sh; yy++) for (let xx = 0; xx < sw; xx++) {
        let m = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const X = Math.min(sw - 1, Math.max(0, xx + dx)), Y = Math.min(sh - 1, Math.max(0, yy + dy));
          const v = g[Y * sw + X]; if (v > m) m = v;
        }
        o[yy * sw + xx] = m;
      }
      g = o;
    }
    for (let i = 0, j = 0; j < g.length; i += 4, j++) { sd.data[i] = sd.data[i + 1] = sd.data[i + 2] = g[j]; sd.data[i + 3] = 255; }
    sx.putImageData(sd, 0, 0);
    const bg = document.createElement('canvas'); bg.width = w; bg.height = h;
    const bx = bg.getContext('2d', { willReadFrequently: true }); bx.imageSmoothingEnabled = true; bx.imageSmoothingQuality = 'high'; bx.drawImage(sm, 0, 0, w, h);
    const b = bx.getImageData(0, 0, w, h).data;
    if (modo === 'doc') {
      for (let i = 0; i < d.length; i += 4) {
        const gr = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        let v = gr / Math.max(b[i], 30) * 255;
        v = (v - 70) * 255 / 165;
        v = v <= 0 ? 0 : v >= 255 ? 255 : 255 * Math.pow(v / 255, 1.35);
        d[i] = d[i + 1] = d[i + 2] = v;
      }
    } else {
      for (let i = 0; i < d.length; i += 4) {
        const k = 245 / Math.max(b[i], 40);
        for (let ch = 0; ch < 3; ch++) { let v = (d[i + ch] * k - 25) * 1.12; d[i + ch] = v < 0 ? 0 : v > 255 ? 255 : v; }
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  }
  
  function detectarHoja(c) {
    try {
      const k = 180 / Math.max(c.width, c.height), w = Math.max(16, Math.round(c.width * k)), h = Math.max(16, Math.round(c.height * k));
      const sm = document.createElement('canvas'); sm.width = w; sm.height = h;
      const x = sm.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), hist = new Uint32Array(256);
      for (let i = 0, j = 0; j < g.length; i += 4, j++) { g[j] = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0; hist[g[j]]++; }
      let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
      let sumB = 0, wB = 0, best = 0, thr = 128;
      for (let t = 0; t < 256; t++) {
        wB += hist[t]; if (!wB) continue;
        const wF = g.length - wB; if (!wF) break;
        sumB += t * hist[t];
        const between = wB * wF * Math.pow(sumB / wB - (sum - sumB) / wF, 2);
        if (between > best) { best = between; thr = t; }
      }
      const col = new Uint32Array(w), row = new Uint32Array(h);
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (g[yy * w + xx] > thr) { col[xx]++; row[yy]++; }
      const tramo = (arr) => {
        let m = 0; arr.forEach((v) => { if (v > m) m = v; });
        const lim = m * 0.3; let mej = [0, -1], s0 = -1;
        for (let i = 0; i <= arr.length; i++) {
          const on = i < arr.length && arr[i] >= lim;
          if (on && s0 < 0) s0 = i;
          if (!on && s0 >= 0) { if (i - 1 - s0 > mej[1] - mej[0]) mej = [s0, i - 1]; s0 = -1; }
        }
        return mej;
      };
      const [x0, x1] = tramo(col), [y0, y1] = tramo(row);
      const area = ((x1 - x0 + 1) / w) * ((y1 - y0 + 1) / h);
      if (area < 0.12 || area > 0.9) return null;
      const m = 0.012;
      return [Math.max(0, x0 / w - m), Math.max(0, y0 / h - m), Math.min(1, (x1 + 1) / w + m), Math.min(1, (y1 + 1) / h + m)];
    } catch (e) { return null; }
  }
  function procesada(p) {
    const key = `${p.rot}|${p.filter}|${p.crop ? p.crop.join(',') : ''}`;
    if (p.out && p.key === key) return p.out;
    const r = rotated(p);
    let c = r;
    if (p.crop) {
      const [x0, y0, x1, y1] = p.crop;
      c = document.createElement('canvas');
      c.width = Math.max(1, Math.round((x1 - x0) * r.width)); c.height = Math.max(1, Math.round((y1 - y0) * r.height));
      c.getContext('2d').drawImage(r, Math.round(x0 * r.width), Math.round(y0 * r.height), c.width, c.height, 0, 0, c.width, c.height);
    }
    p.out = filtro(c, p.filter); p.key = key;
    return p.out;
  }
  async function addFile(file) {
    const bmp = await loadBitmap(file);
    const src = toCanvas(bmp, 2000);
    pages.push({ src, rot: 0, filter: 'doc', crop: detectarHoja(src) });
    cur = pages.length - 1;
  }
  function render() {
    if (!root) return;
    const p = pages[cur];
    const cv = $('canvas', root), ctx = cv.getContext('2d');
    const img = cropping ? rotated(p) : procesada(p);
    cv.width = img.width; cv.height = img.height;
    ctx.drawImage(img, 0, 0);
    $('.scan-top span', root).textContent = `Página ${cur + 1} de ${pages.length}`;
    const cb = $('.crop', root);
    cb.classList.toggle('hide', !cropping);
    if (cropping) placeBox();
    $('[data-t=crop]', root).classList.toggle('on', cropping);
    $('[data-t=crop] span', root).textContent = cropping ? 'Aplicar' : 'Recortar';
    $('[data-t=filter] span', root).textContent = { doc: 'Documento', color: 'Color', orig: 'Original' }[p.filter];
    $('.scan-thumbs', root).innerHTML = pages.map((q, i) => `<button class="${i === cur ? 'on' : ''}" data-pg="${i}" aria-label="Página ${i + 1}">${i + 1}</button>`).join('') +
      `<button class="add" data-t="add" aria-label="Agregar página">${ic('plus')}</button>`;
  }
  function placeBox() {
    const cb = $('.crop', root);
    cb.style.left = (box[0] * 100) + '%'; cb.style.top = (box[1] * 100) + '%';
    cb.style.width = ((box[2] - box[0]) * 100) + '%'; cb.style.height = ((box[3] - box[1]) * 100) + '%';
  }
  function bindCrop() {
    const cb = $('.crop', root), cv = $('canvas', root);
    let drag = null;
    const pos = (ev) => { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height]; };
    cb.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      const h = ev.target.dataset.h || 'move';
      drag = { h, start: pos(ev), box: box.slice() };
      cb.setPointerCapture(ev.pointerId);
    });
    cb.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      const [x, y] = pos(ev), cl = (v) => Math.min(1, Math.max(0, v)), MIN = 0.06;
      const b = drag.box.slice();
      if (drag.h === 'move') {
        const dx = x - drag.start[0], dy = y - drag.start[1], w = b[2] - b[0], hh = b[3] - b[1];
        b[0] = Math.min(1 - w, Math.max(0, b[0] + dx)); b[1] = Math.min(1 - hh, Math.max(0, b[1] + dy)); b[2] = b[0] + w; b[3] = b[1] + hh;
      } else {
        if (drag.h.includes('l')) b[0] = Math.min(cl(x), b[2] - MIN);
        if (drag.h.includes('r')) b[2] = Math.max(cl(x), b[0] + MIN);
        if (drag.h.includes('t')) b[1] = Math.min(cl(y), b[3] - MIN);
        if (drag.h.includes('b')) b[3] = Math.max(cl(y), b[1] + MIN);
      }
      box = b; placeBox();
    });
    const end = () => { drag = null; };
    cb.addEventListener('pointerup', end); cb.addEventListener('pointercancel', end);
  }
  async function terminar() {
    const b = busy('Preparando documento…');
    try {
      const outs = [];
      for (const p of pages) {
        const c = procesada(p), blob = await canvasBlob(c, 0.8);
        outs.push({ blob, w: c.width, h: c.height, bytes: new Uint8Array(await blob.arrayBuffer()) });
      }
      const st = new Date(), stamp = `${ymdOf(st).replace(/-/g, '')}-${pad(st.getHours())}${pad(st.getMinutes())}`;
      const file = outs.length === 1
        ? new File([outs[0].blob], `escaneo-${stamp}.jpg`, { type: 'image/jpeg' })
        : new File([await jpegsToPdf(outs)], `escaneo-${stamp}.pdf`, { type: 'application/pdf' });
      cerrar(file);
    } catch (e) { toast('No se pudo preparar el escaneo: ' + e.message, 'err'); }
    finally { b.close(); }
  }
  function cerrar(result) { if (root) root.remove(); root = null; const r = resolver; resolver = null; pages = []; if (r) r(result || null); }
  async function open(files) {
    pages = []; cur = 0; cropping = false;
    const b = busy('Procesando imagen…');
    try { for (const f of files) await addFile(f); } catch (e) { b.close(); toast('No se pudo abrir la imagen', 'err'); return null; }
    b.close();
    root = document.createElement('div');
    root.className = 'scan';
    root.innerHTML = `<div class="scan-top"><button class="btn ghost" data-t="cancel">Cancelar</button><span></span><button class="btn primary" data-t="done">${ic('check')} Listo</button></div>
      <div class="scan-stage"><div class="stage-inner stage-clip"><canvas></canvas><div class="crop hide"><i data-h="tl"></i><i data-h="tr"></i><i data-h="bl"></i><i data-h="br"></i></div></div></div>
      <div class="scan-thumbs"></div>
      <div class="scan-tools">
        <button data-t="rotate">${ic('rotate')}<span>Girar</span></button>
        <button data-t="crop">${ic('crop')}<span>Recortar</span></button>
        <button data-t="filter">${ic('wand')}<span>Documento</span></button>
        <button data-t="del">${ic('trash')}<span>Quitar</span></button>
      </div>`;
    document.body.appendChild(root);
    bindCrop();
    root.addEventListener('click', async (ev) => {
      const t = ev.target.closest('[data-t],[data-pg]');
      if (!t) return;
      if (t.dataset.pg !== undefined) { cropping = false; cur = +t.dataset.pg; return render(); }
      const p = pages[cur];
      switch (t.dataset.t) {
        case 'cancel': return cerrar(null);
        case 'done': if (cropping) { p.crop = box; cropping = false; } return terminar();
        case 'rotate': p.rot = (p.rot + 90) % 360; p.crop = detectarHoja(rotated(p)); cropping = false; return render();
        case 'crop':
          if (cropping) { p.crop = (box[0] < 0.01 && box[1] < 0.01 && box[2] > 0.99 && box[3] > 0.99) ? null : box; cropping = false; }
          else { cropping = true; box = p.crop ? p.crop.slice() : [0.04, 0.04, 0.96, 0.96]; }
          return render();
        case 'filter': p.filter = { doc: 'color', color: 'orig', orig: 'doc' }[p.filter]; return render();
        case 'del':
          if (pages.length === 1) return cerrar(null);
          pages.splice(cur, 1); cur = Math.max(0, cur - 1); cropping = false; return render();
        case 'add': {
          const fs = await pickFiles({ camera: true });
          if (!fs.length) return;
          const bb = busy('Procesando imagen…');
          try { await addFile(fs[0]); } catch (e) { toast('No se pudo abrir la imagen', 'err'); }
          bb.close(); cropping = false; return render();
        }
      }
    });
    render();
    return new Promise((res) => { resolver = res; });
  }
  return { open };
})();


async function vGastoForm(params, q) {
  const ok = guard();
  const id = params[0];
  if (!can('registrador')) return go('#/gastos', true);
  view('<div class="skel h60"></div><div class="skel h200"></div><div class="skel h200"></div>');
  const ult = JSON.parse(LS.get('cg_ult') || '{}');
  
  const recsP = getRecs().catch(() => []);
  const cuentasP0 = can('asistente') && verTotales() && (id || (!q.rec && !q.sol)) ? cuentasPorPagar() : null;
  let g = { fecha: today(), estatus: 'Pagado', moneda: S.cat.config.moneda_def || 'MXN', area_id: '', tipo_pago: '', cuenta_id: '' };
  let titulo = 'Nuevo gasto', cuentasPre = null, volverCx = null;
  if (id) {
    const r = await api('gastos.get', { id });
    if (!r.gasto.puede_editar) { toast('Este registro ya no se puede editar', 'err'); return go('#/gasto/' + id, true); }
    g = r.gasto; titulo = 'Editar gasto';
  } else if (q.dup) {
    const r = await api('gastos.get', { id: q.dup });
    g = Object.assign({}, r.gasto, { id: '', fecha: today(), validado: false, referencia: '', uuid: '', factura: false, cobrado: 0, saldo_cobrar: 0, cxp_id: '', oculto: false, interes_fijo: false });
    titulo = 'Nuevo gasto (copia)';
  } else if (q.rec) {
    const rec = await recPorId(q.rec);
    if (rec && esperaMonto(recComoPend(rec))) { toast('Falta el monto de esta vez. Lo pone quien te encargó el pago.', 'err'); return go(sinPestanaSol() ? '#/inicio' : '#/pagos', true); }
    if (rec) {
      g = Object.assign(g, { area_id: rec.area_id, concepto: rec.nombre, proveedor_id: rec.proveedor_id, categoria_id: rec.categoria_id, monto: rec.monto, moneda: rec.moneda, tipo_pago: rec.tipo_pago, cuenta_id: rec.cuenta_id, recurrente_id: rec.id, oculto: truthy(rec.oculto) });
      titulo = 'Registrar pago';
    }
  } else if (q.sol) {
    const so = (await api('sol.get', { id: q.sol })).sol;
    if (!so.puede_pagar) { toast('Esta solicitud no está pendiente de pago o no te fue encargada', 'err'); return go('#/solicitud/' + so.id, true); }
    g = Object.assign(g, { area_id: so.area_id, concepto: so.concepto, proveedor_id: so.proveedor_id, categoria_id: so.categoria_id || '', monto: so.monto, moneda: so.moneda, tipo_pago: so.tipo_pago, cuenta_id: so.cuenta_id, estatus: 'Pagado', solicitud_id: so.id });
    titulo = 'Registrar pago solicitado';
  } else if (q.cxp && v170() && can('asistente') && verTotales()) {
    
    cuentasPre = await cuentasPorPagar();
    const cx = cuentasPre.find((c) => c.id === q.cxp && c.estado === 'Abierta');
    if (cx) {
      g = Object.assign(g, { area_id: cx.area_id, concepto: cx.concepto, proveedor_id: cx.proveedor_id, moneda: cx.moneda || g.moneda, cxp_id: cx.id });
      titulo = esPrest(cx) ? 'Registrar abono' : 'Registrar pago';
      volverCx = ['#/porpagar' + (esPrest(cx) ? '?ver=prestamos' : ''), 'Por pagar'];
    }
  }
  
  g.cxp_interes = truthy(g.interes_fijo) ? g.interes : '';
  if (!id && S.shareText) { g.notas = String(S.shareText).slice(0, 1000); S.shareText = ''; }
  const rbOn = cobrarOn();
  if (rbOn && g.cobrar_a && !S.M.deu[g.cobrar_a]) await loadInit().catch(() => {});
  if (!ok()) return;
  
  const tk = { prom: null, firma: '', listo: false };
  const tkIniciar = (list) => {
    if (tk.prom || id || !v1100() || sobreOculto(g) || !list || !list.length || list.some((p) => p.mime === 'text/xml')) return;
    const p = list.find((x) => /^image\x2F|^application\x2Fpdf$/.test(x.mime));
    if (p) tk.prom = tkLeer(p, g.area_id).catch(() => null);
  };
  tkIniciar(S.pend);
  
  if (!g.area_id || !S.M.area[g.area_id]) {
    g.area_id = await elegirArea();
    if (!ok()) return;
    if (!g.area_id) return regresar(listaGastos()[0]);
  }
  
  const rbId0 = rbOn && g.cobrar_a && +g.por_cobrar > 0 ? g.cobrar_a : '', rbFijo = !!(id && rbId0 && g.cobrado > 0);
  const rbMonto = rbId0 && +g.por_cobrar < +g.monto ? fmtMonto(g.por_cobrar) : '';
  let rbCheck = !!rbId0, rbNombre = nomDeu(rbId0);
  if (rbOn && !id && !rbId0 && q.cobrar) {
    const act = S.cat.contactos.filter((x) => x.activo), u0 = S.M.deu[ult.deudor];
    rbCheck = true; rbNombre = u0 && u0.activo ? u0.nombre : (act.length === 1 ? act[0].nombre : '');
  }
  const sep = id && q.sep && S.separar && S.separar.gid === id ? S.separar : null; // «Deshacer pago»: era otra cosa
  if (sep) g = Object.assign({}, g, { recurrente_id: '' });
  const pend = S.pend.splice(0);
  const recs = await recsP;
  if (!ok()) return;
  const provNombre = nomProv(g.proveedor_id), esAdm = can('admin');
  
  
  const sobre = sobreOculto(g);
  const cuentas = can('asistente') && verTotales() && (id || (!q.rec && !q.sol)) ? (cuentasPre || await (cuentasP0 || cuentasPorPagar())) : null;
  const atras = id ? ['#/gasto/' + esc(id), 'Detalle'] : volverCx || listaGastos(), guardarTxt = titulo === 'Registrar abono' ? 'Guardar abono' : 'Guardar gasto';
  if (!ok()) return;
  let anticipo = null;
  const masAbierto = g.estatus !== 'Pagado' || truthy(g.factura) || g.uuid || g.notas || g.referencia || (g.recurrente_id && !q.rec) || (esAdm && g.cuenta_id);
  view(`<a class="back" href="${atras[0]}">${ic('chevL')}${atras[1]}</a>
    <header class="ph"><div><h1>${esc(titulo)}</h1>${g.recurrente_id && !id ? `<p class="sub">Al guardarlo como pagado se programa la siguiente fecha automáticamente.</p>` : ''}${g.solicitud_id && !id ? `<p class="sub">Adjunta el comprobante del pago. Al guardar, la solicitud queda como pagada y se avisa a quien la pidió.</p>` : ''}</div></header>
    ${sep ? `<div class="sep-n" role="note">${ic('alert')}<p><b>Corrige qué fue este pago.</b> Cambia la descripción y lo que haga falta. Al guardar se separa de «${esc(sep.nombre)}»${sep.fecha ? `, que regresa a pendientes para el ${esc(fechaDia(sep.fecha))}` : ''}.</p></div>` : ''}
    <form id="fg" novalidate autocomplete="off"><div class="form-cols">
      <section class="card">
        <div class="card-h"><h3>Comprobantes</h3></div>
        <div id="attList"></div>
        <p class="tk-est" id="tkEst" role="status" hidden></p>
        <div class="dropzone hide-m" id="drop">Arrastra aquí fotos, PDF o XML</div>
        <div class="row-btns"><button type="button" class="btn" id="bScan">${ic('camera')}Escanear</button><button type="button" class="btn" id="bPick">${ic('upload')}Subir archivo</button><button type="button" class="btn" id="bFirma" hidden>${ic('firma')}Firma de recibido</button></div>
        <p class="hint">${id ? 'Los comprobantes ya guardados se administran desde el detalle. Aquí puedes agregar nuevos.' : (v1100() ? 'Foto del ticket o recibo, factura PDF/XML, captura de transferencia o cotización. Con la foto del ticket o el XML de la factura, los datos se llenan solos.' : 'Foto del ticket o recibo, factura PDF/XML, captura de transferencia o cotización. Con el XML de la factura los datos se llenan solos.')}</p>
      </section>
      <section class="card">
        ${areaPick(g.area_id)}
        <label class="fld"><span>Tipo de pago</span><select name="categoria_id"></select></label>
        <label class="fld"><span>Descripción *</span><input name="concepto" maxlength="200"${MAY()} placeholder="¿Qué se pagó?" value="${esc(g.concepto || '')}"></label>
        <div class="grid2 stack">
          ${sobre ? `<div class="fld"><span>Monto</span><p class="sobre-n" data-sobre-nota style="margin:8px 0 0">${ic('eyeoff')}Sobre cerrado</p><input type="hidden" name="monto" value=""><input type="hidden" name="moneda" value="${esc(g.moneda || 'MXN')}"></div>`
            : `<label class="fld"><span>Monto *</span><div class="money-in"><input name="monto" inputmode="decimal" placeholder="0.00" value="${esc(fmtMonto(g.monto))}"><select name="moneda">${opts(S.cat.monedas.map((m) => ({ value: m, label: m })), g.moneda)}</select></div></label>`}
          <label class="fld"><span>Fecha *</span><input type="date" name="fecha" value="${esc(g.fecha)}"></label>
        </div>
        <label class="fld"><span>Proveedor</span><input name="proveedor_nombre" list="dlProv" maxlength="120"${MAY()} placeholder="Escribe o elige; si es nuevo se da de alta" value="${esc(provNombre)}"></label>
        <datalist id="dlProv">${S.cat.proveedores.filter((p) => p.activo !== false).map((p) => `<option value="${esc(p.nombre)}">${esc(p.rfc || '')}</option>`).join('')}</datalist>
        <input type="hidden" name="proveedor_rfc" value="">
        <label class="fld"><span>Forma de pago</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((x) => ({ value: x, label: x })), g.tipo_pago, '—')}</select></label>
        ${!id && v1130() && S.cat.efectivo && S.cat.efectivo.tiene && !truthy(g.oculto) ? '<label class="chk" id="chkFondo" hidden><input type="checkbox" name="del_fondo" checked><span><b>Con el efectivo que me dieron</b><small>Se descuenta de tu efectivo</small></span></label>' : ''}
        ${rbOn ? `<div class="rb-box" id="rbBox">
          <label class="chk"><input type="checkbox" name="reembolsable" ${rbCheck ? 'checked' : ''} ${rbFijo ? 'disabled' : ''}><span><b>Me lo reembolsan</b><small>Lo pagué por alguien más y me lo van a pagar</small></span></label>
          <div id="rbCampos" ${rbCheck ? '' : 'hidden'}>
            <div class="grid2 stack">
              <label class="fld"><span>¿Quién te lo reembolsa? *</span><input name="cobrar_nombre" list="dlDeu" maxlength="120"${MAY()} placeholder="Escribe o elige" value="${esc(rbNombre)}" ${rbFijo ? 'readonly' : ''}></label>
              <label class="fld"><span>¿Cuánto te reembolsa?</span><input name="por_cobrar" inputmode="decimal" placeholder="Todo" value="${esc(rbMonto)}" aria-describedby="rbHint"></label>
            </div>
            ${partesRb()}
            <datalist id="dlDeu">${S.cat.contactos.filter((x) => x.activo).map((x) => `<option value="${esc(x.nombre)}">`).join('')}</datalist>
            <p class="hint" id="rbHint"></p>
          </div><p class="hint" id="rbEnc" hidden></p></div>` : ''}
        ${cuentas ? cajaAnticipo(g, cuentas, true) : ''}
        <details class="more" ${masAbierto ? 'open' : ''}><summary>Más detalles</summary>
          <div class="fld"><span>¿Ya se pagó?</span><div class="seg" style="margin-bottom:0">${S.cat.estatus.map((e) => `<label><input type="radio" name="estatus" value="${esc(e)}" ${g.estatus === e ? 'checked' : ''}><span>${esc(e)}</span></label>`).join('')}</div></div>
          <label class="fld"><span>Referencia / folio</span><input name="referencia" maxlength="120" placeholder="Folio de transferencia, ticket…" value="${esc(g.referencia || '')}"></label>
          ${esAdm ? `<label class="fld"><span>Cuenta de la que salió</span><select name="cuenta_id"></select></label>` : ''}
          <label class="chk"><input type="checkbox" name="factura" ${truthy(g.factura) ? 'checked' : ''}><span>Tiene factura (CFDI)</span></label>
          <label class="fld"><span>UUID / folio fiscal</span><input name="uuid" maxlength="40" value="${esc(g.uuid || '')}" placeholder="Se llena al subir el XML"></label>
          <label class="fld"><span>Corresponde a un pago por hacer</span><select name="recurrente_id"></select></label>
          <label class="fld"><span>Notas</span><textarea name="notas" rows="3" maxlength="1000">${esc(g.notas || '')}</textarea></label>
        </details>
      </section>
    </div>
    <p class="err" id="ferr"></p>
    <div class="sticky-save"><a class="btn ghost" href="${atras[0]}">Cancelar</a><button class="btn primary" type="submit" id="bSave">${ic('check')}${guardarTxt}</button></div>
    </form>`);
  const form = $('#fg'), tocado = cuidarForm(form);
  form.addEventListener('input', () => { $('#ferr').textContent = ''; });
  
  ['input', 'change'].forEach((t) => form.addEventListener(t, (ev) => { if (ev.isTrusted && ev.target.name) ev.target.dataset.tocado = '1'; }));
  const files = pend;
  if (files.length) tocado();
  const fv = (n) => form.elements[n];
  const areaSel = () => fv('area_id').value;
  const estSel = () => (form.querySelector('[name=estatus]:checked') || {}).value || 'Pagado';
  function refrescarSelects() {
    const a = areaSel();
    const keep = (n) => (fv(n) ? fv(n).value : '') || g[n] || '';
    const cats = S.cat.categorias.filter((c) => (c.activo || c.id === g.categoria_id) && enArea(c, a)).map((c) => ({ value: c.id, label: c.nombre })).sort((x, y) => x.label.localeCompare(y.label));
    const rr = recs.filter((r) => !esTarea(r) && (r.activo || r.id === g.recurrente_id) && (!a || r.area_id === a)).map((r) => ({ value: r.id, label: `${r.nombre} · ${freqTxt(r)}` }));
    
    if (g.recurrente_id && !rr.some((x) => x.value === g.recurrente_id)) rr.unshift({ value: g.recurrente_id, label: 'El pago que se encargó (ya hecho)' });
    const kc = keep('categoria_id'), kt = keep('cuenta_id'), kr = keep('recurrente_id');
    fv('categoria_id').innerHTML = opts(cats, kc, cats.length ? 'Elige…' : 'Sin tipos de pago para esta área');
    fv('recurrente_id').innerHTML = opts(rr, kr, 'Ninguno');
    if (fv('cuenta_id')) {
      const ctas = S.cat.cuentas.filter((c) => (c.activo || c.id === g.cuenta_id) && enArea(c, a)).map((c) => ({ value: c.id, label: ctaLabel(c) }));
      fv('cuenta_id').innerHTML = opts(ctas, kt, ctas.length ? 'Sin indicar' : 'Sin cuentas registradas');
    }
  }
  refrescarSelects();
  anticipo = cuentas ? enlazarAnticipo(form, g, cuentas, () => parseMonto(fv('monto').value), () => fv('moneda').value, areaSel) : null;
  enlazarArea(form, () => { refrescarSelects(); pintarRb(); if (anticipo) anticipo.pintar(); });
  if (anticipo) { fv('monto').addEventListener('input', anticipo.pintar); fv('moneda').addEventListener('change', anticipo.pintar); }
  if (!sobre) fv('monto').addEventListener('blur', (ev) => { const n = parseMonto(ev.target.value); ev.target.value = n ? fmtMonto(n) : ''; });
  function pintarRb() {
    if (!rbOn) return;
    $('#rbBox').hidden = estSel() !== 'Pagado';
    $('#rbCampos').hidden = !fv('reembolsable').checked;
    const m = parseMonto(fv('monto').value), mon = fv('moneda').value;
    let h = textoReembolso(m, parteReembolso(fv('por_cobrar').value, m), mon, 'Queda en «Por cobrar» hasta que registres que te pagaron. Mientras tanto no cuenta como gasto tuyo.', 'gasto');
    if (rbFijo) h += ` Ya te pagaron ${money(g.cobrado, mon)}: para cambiar a la persona, primero elimina esos cobros.`;
    $('#rbHint').textContent = h;
    
    const enc = !id && !fv('reembolsable').checked ? recs.find((x) => x.id === fv('recurrente_id').value) : null, te = enc ? rbEncTxt(enc) : '';
    $('#rbEnc').hidden = !te;
    $('#rbEnc').textContent = te ? `${te} (así se encargó este pago): al guardar queda en «Por cobrar».` : '';
  }
  if (rbOn) {
    $$('[name=estatus]', form).forEach((x) => x.addEventListener('change', pintarRb));
    fv('reembolsable').addEventListener('change', () => { pintarRb(); if (fv('reembolsable').checked && !fv('cobrar_nombre').value) fv('cobrar_nombre').focus(); });
    ['monto', 'por_cobrar'].forEach((k) => fv(k).addEventListener('input', pintarRb));
    fv('moneda').addEventListener('change', pintarRb);
    fv('por_cobrar').addEventListener('blur', (ev) => { const r = parteReembolso(ev.target.value, 0); if (!r.parte) ev.target.value = r.n ? fmtMonto(r.n) : ''; }); 
    enlazarPartesRb($('#rbCampos'), fv('por_cobrar'), pintarRb);
    fv('recurrente_id').addEventListener('change', pintarRb);
    pintarRb();
  }
  function pintarAdjuntos() {
    const est = estSel();
    $('#attList').innerHTML = files.map((p, i) => `<div class="att">
        <div class="th">${p.url ? `<img src="${p.url}" alt="">` : p.mime === 'text/xml' ? 'XML' : 'PDF'}</div>
        <div class="meta"><b>${esc(p.name)}</b><small>${kb(p.file.size)}</small>
          <select data-tipo="${i}">${opts(S.cat.tiposDoc.map((t) => ({ value: t, label: t })), p.tipo_doc || tipoSugerido(p.file, est))}</select></div>
        <button type="button" class="icon-btn" data-quitar="${i}" aria-label="Quitar">${ic('x')}</button></div>`).join('');
    $$('[data-tipo]', form).forEach((x) => x.addEventListener('change', () => { files[+x.dataset.tipo].tipo_doc = x.value; }));
    $$('[data-quitar]', form).forEach((b) => b.addEventListener('click', () => { files.splice(+b.dataset.quitar, 1); pintarAdjuntos(); }));
  }
  async function aplicarXml(p) {
    const c = await leerCfdi(p.file);
    if (!c) return;
    if (c.tipo && c.tipo !== 'I') toast(`Ojo: el XML es de tipo "${c.tipo}" (no es factura de ingreso)`);
    if (c.total) { fv('monto').value = fmtMonto(parseMonto(c.total)); pintarRb(); }
    if (c.fecha && !id) fv('fecha').value = c.fecha;
    if (['MXN', 'USD', 'EUR'].includes(c.moneda)) fv('moneda').value = c.moneda;
    const pr = S.cat.proveedores.find((x) => c.rfc && String(x.rfc).toUpperCase() === c.rfc.toUpperCase());
    fv('proveedor_nombre').value = pr ? pr.nombre : (c.nombre || c.rfc);
    fv('proveedor_rfc').value = c.rfc || '';
    if (c.uuid) { fv('uuid').value = c.uuid; fv('factura').checked = true; $('details.more', form).open = true; }
    if (!fv('concepto').value && c.concepto) fv('concepto').value = c.concepto.slice(0, 200);
    if (!fv('referencia').value && c.folio) fv('referencia').value = 'Factura ' + c.folio;
    const tp = FORMA_PAGO[c.formaPago];
    if (tp && !fv('tipo_pago').value && S.cat.tiposPago.includes(tp)) fv('tipo_pago').value = tp;
    toast('Datos tomados de la factura ' + (c.nombre ? 'de ' + c.nombre : ''));
  }
  async function agregar(list) {
    for (const p of list) { files.push(p); tocado(); if (p.mime === 'text/xml') await aplicarXml(p); }
    pintarAdjuntos();
    if (!files.some((p) => p.mime === 'text/xml')) { tkIniciar(list); tkAplicar(); }
  }
  
  async function tkAplicar() {
    if (!tk.prom || tk.listo) return;
    const est = $('#tkEst');
    est.className = 'tk-est'; est.hidden = false;
    est.innerHTML = '<i class="spin" aria-hidden="true"></i><span>Leyendo el ticket…</span>';
    const r = await tk.prom;
    if (!ok() || !document.body.contains(est) || tk.listo) return;
    tk.listo = true;
    if (!r || !r.leido) { est.innerHTML = `${ic('alert')}<span>${sinSenal() ? 'Sin señal no se puede leer el ticket' : 'No se pudo leer el ticket'}. Llena los datos a mano.</span>`; return; }
    tk.firma = r.firma || '';
    const area = areaSel(), su = r.sugeridos || {}, sa = (su.porArea || {})[area] || {}, llenos = [];
    const vacio = (n) => !!fv(n) && !fv(n).value && !fv(n).dataset.tocado;
    const marca = (n) => { const el = fv(n); el.classList.add('tk-auto'); setTimeout(() => el.classList.remove('tk-auto'), 2600); };
    const hay = (n, v) => !!fv(n) && [...fv(n).options].some((o) => o.value === v);
    const pon = (n, v, txt) => { if (!v || !vacio(n) || (fv(n).tagName === 'SELECT' && !hay(n, v))) return; fv(n).value = v; marca(n); llenos.push(txt); };
    let aviso = '';
    if (vacio('proveedor_nombre') && (r.proveedor || r.nuevo)) {
      fv('proveedor_nombre').value = r.proveedor ? r.proveedor.nombre : r.nuevo.nombre;
      fv('proveedor_rfc').value = r.proveedor ? '' : (r.nuevo.rfc || '');
      marca('proveedor_nombre'); llenos.push('proveedor');
      if (!r.proveedor) aviso = `<b>${esc(r.nuevo.nombre)}</b> no está dado de alta: se da de alta al guardar${r.nuevo.rfc ? ', con su RFC' : ''}.`;
    }
    let otroMonto = 0;
    if (!sobre && r.monto > 0) {
      if (vacio('monto')) { fv('monto').value = fmtMonto(r.monto); marca('monto'); llenos.push('monto'); }
      else if (Math.abs(parseMonto(fv('monto').value) - r.monto) > 0.004) otroMonto = r.monto;
    }
    if (r.fecha && !fv('fecha').dataset.tocado && fv('fecha').value !== r.fecha) { fv('fecha').value = r.fecha; marca('fecha'); llenos.push('fecha'); }
    const forma = S.cat.tiposPago.includes(r.forma) ? r.forma : (sa.tipo_pago || su.tipo_pago || '');
    pon('tipo_pago', forma, 'forma de pago');
    pon('categoria_id', sa.categoria_id, 'tipo de pago');
    pon('concepto', sa.concepto || su.concepto, 'descripción');
    pon('referencia', r.folio ? 'Ticket ' + r.folio : '', 'folio');
    if (fv('cuenta_id')) pon('cuenta_id', sa.cuenta_id, 'cuenta');
    if (llenos.includes('folio') && !$('details.more', form).open) $('details.more', form).open = true;
    pintarRb(); if (anticipo) anticipo.pintar();
    const de = r.proveedor ? ` de <b>${esc(r.proveedor.nombre)}</b>` : '';
    const lista = llenos.length ? llenos.slice(0, -1).join(', ') + (llenos.length > 1 ? ' y ' : '') + llenos[llenos.length - 1] : '';
    est.className = 'tk-est ok';
    est.innerHTML = `${ic('check')}<span>${llenos.length ? `Datos tomados del ticket${de}: ${lista}. Revísalos antes de guardar.` : `Se leyó el ticket${de}, pero no trae datos claros. Llénalos a mano.`}${aviso ? ' ' + aviso : ''}${otroMonto ? ` El ticket dice <b>${money(otroMonto)}</b>. <button type="button" class="link" id="tkMonto">Usar ese monto</button>` : ''}</span>`;
    const bm = $('#tkMonto');
    if (bm) bm.addEventListener('click', () => { fv('monto').value = fmtMonto(otroMonto); fv('monto').dataset.tocado = '1'; marca('monto'); pintarRb(); if (anticipo) anticipo.pintar(); bm.remove(); });
  }
  pintarAdjuntos();
  tkAplicar();
  for (const p of files) if (p.mime === 'text/xml') await aplicarXml(p);
  $('#bScan').addEventListener('click', async () => { const p = await escanear(); if (p) agregar([p]); });
  $('#bPick').addEventListener('click', async () => agregar(await elegirArchivos()));
  
  const verFirmaG = () => { $('#bFirma').hidden = !esEfectivo(fv('tipo_pago').value); };
  fv('tipo_pago').addEventListener('change', verFirmaG); verFirmaG();
  
  const chF = $('#chkFondo');
  if (chF) { const verF = () => { chF.hidden = !esEfectivo(fv('tipo_pago').value); }; fv('tipo_pago').addEventListener('change', verF); verF(); }
  $('#bFirma').addEventListener('click', async () => { const p = await firmaRecibido({ concepto: fv('concepto').value.trim(), monto: parseMonto(fv('monto').value), moneda: fv('moneda').value }); if (p) agregar([p]); });
  const dz = $('#drop');
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', async (e) => {
    e.preventDefault(); dz.classList.remove('over');
    const out = [];
    for (const f of Array.from(e.dataTransfer.files)) { try { out.push(await prepararArchivo(f)); } catch (er) { toast(er.message, 'err'); } }
    agregar(out);
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('#ferr'); err.textContent = '';
    const d = {
      id: id || '', area_id: areaSel(), estatus: estSel(),
      monto: parseMonto(fv('monto').value), moneda: fv('moneda').value, fecha: fv('fecha').value, concepto: fv('concepto').value.trim(),
      tipo_pago: fv('tipo_pago').value, categoria_id: fv('categoria_id').value,
      referencia: fv('referencia').value.trim(), factura: fv('factura').checked, uuid: fv('uuid').value.trim(),
      recurrente_id: fv('recurrente_id').value, notas: fv('notas').value.trim(), solicitud_id: id ? '' : (g.solicitud_id || '')
    };
    
    d.cuenta_id = fv('cuenta_id') ? fv('cuenta_id').value : (g.cuenta_id || '');
    if (!d.area_id) { err.textContent = 'Elige el área'; return; }
    if (!d.concepto) { err.textContent = 'Escribe la descripción'; fv('concepto').focus(); return; }
    if (!sobre && !(d.monto > 0)) { err.textContent = 'Escribe el monto'; fv('monto').focus(); return; }
    if (!d.fecha) { err.textContent = 'Indica la fecha'; return; }
    if (anticipo) { try { Object.assign(d, anticipo.leer()); } catch (e) { err.textContent = e.message; return; } }
    const pn = fv('proveedor_nombre').value.trim();
    const hit = S.cat.proveedores.find((p) => p.nombre.toLowerCase() === pn.toLowerCase());
    if (hit) d.proveedor_id = hit.id; else if (pn) { d.proveedor_nombre = pn; d.proveedor_rfc = fv('proveedor_rfc').value; }
    if (pn && tk.firma) d.ticket_firma = tk.firma; 
    if (rbOn) {
      d.cobrar_a = ''; 
      if (d.estatus === 'Pagado' && fv('reembolsable').checked) {
        const dn = fv('cobrar_nombre').value.trim(), rp = parteReembolso(fv('por_cobrar').value, d.monto), pc = rp.n;
        if (rp.mal) { err.textContent = rp.mal; fv('por_cobrar').focus(); return; }
        const dh = dn ? buscarDeudor(dn) : null;
        if (rbId0 && (rbFijo || dn.toLowerCase() === nomDeu(rbId0).toLowerCase())) d.cobrar_a = rbId0;
        else if (dh) d.cobrar_a = dh.id;
        else if (dn) d.cobrar_nombre = dn;
        else { err.textContent = 'Escribe quién te lo va a reembolsar'; fv('cobrar_nombre').focus(); return; }
        if (pc > d.monto) { err.textContent = 'Lo que te reembolsan no puede ser mayor al monto del gasto'; fv('por_cobrar').focus(); return; }
        d.por_cobrar = pc > 0 ? pc : '';
      }
    }
    if (chF && !chF.hidden && fv('del_fondo').checked && d.estatus === 'Pagado') d.del_fondo = true;
    const btn = $('#bSave'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Guardando…';
    
    const enLinea = v15() && !id && files.length ? 1 : 0;
    let res;
    try {
      if (v15() && !id) d.archivos = [];
      if (sep && sep.nom) { await quitarDeNomina(sep.rec, sep.nom, sep.quien); sep.nom = ''; }
      if (id) res = await api('gastos.save', { gasto: d });
      else {
        const rc = d.recurrente_id ? recs.find((x) => x.id === d.recurrente_id) : null;
        const pendDe = rc ? { tipo: 'rec', id: rc.id, fecha: rc.proxima || '' } : d.solicitud_id ? { tipo: 'sol', id: d.solicitud_id } : null;
        res = await apiGuarda('gastos.save', { gasto: d }, { archivos: files, juntos: enLinea, rev: { gasto: true, pend: pendDe },
          resumen: { clase: 'Gasto', concepto: d.concepto, monto: d.monto, moneda: d.moneda, area_id: d.area_id, fecha: d.fecha, quien: pn, forma: d.tipo_pago } });
      }
    } catch (e) { err.textContent = e.message; btn.disabled = false; btn.innerHTML = ic('check') + guardarTxt; return; }
    form.dataset.guardado = '1';
    if (res.local) {
      LS.set('cg_ult', JSON.stringify(Object.assign({}, ult, { area_id: d.area_id })));
      files.forEach((p) => { if (p.url) URL.revokeObjectURL(p.url); });
      toastS('listo', GUARDADO_LOCAL);
      go('#/inicio', true);
      return;
    }
    LS.set('cg_ult', JSON.stringify(Object.assign({}, ult, { area_id: d.area_id, deudor: res.gasto.cobrar_a || ult.deudor || '' })));
    if ((!hit && pn) || d.cobrar_nombre) await loadInit().catch(() => {});
    const gid = res.gasto.id;
    let fallos = 0;
    for (let i = enLinea; i < files.length; i++) {
      btn.innerHTML = `<span class="spin"></span> Subiendo ${i + 1} de ${files.length}…`;
      try { await subirArchivo(gid, files[i]); } catch (e) { fallos++; toast(`No se subió ${files[i].name}: ${e.message}`, 'err'); }
    }
    files.forEach((p) => { if (p.url) URL.revokeObjectURL(p.url); });
    if (res.recurrente) { S.recs = null; toast(res.recurrente.liquidado ? `Con este pago quedó liquidado "${res.recurrente.nombre}"` : res.recurrente.proxima ? `Siguiente pago de "${res.recurrente.nombre}": ${fdate(res.recurrente.proxima)}` : `"${res.recurrente.nombre}" quedó cubierto`); }
    else toastS('listo', fallos ? 'Guardado, pero faltaron comprobantes' : (!id && rbOn && res.gasto.cobrar_a ? `Guardado. Queda por cobrar a ${nomDeu(res.gasto.cobrar_a) || 'quien te lo reembolsa'}` : 'Guardado'));
    if (rbEncOn() && res.heredado && !d.cobrar_a && !d.cobrar_nombre) toast(`Queda por cobrar a ${res.heredado.nombre}`);
    if (res.aviso) toast(res.aviso, 'err');
    if (res.efectivo) toast(fondoTxt(res.efectivo.saldo));
    go('#/gasto/' + gid, true);
    if (sep) { S.separar = null; RECUERDA.poner('cg_fprev', gid, ''); setTimeout(() => regresarPendiente(sep.rec, sep.nombre, sep.fecha), 300); }
    if (res.avisar && can('admin')) avisarGasto(gid);
  });
}
const tipoFirma = () => ((S.cat.tiposDoc || []).includes('Firma de recibido') ? 'Firma de recibido' : 'Recibo o ticket');

function firmaRecibido(o) {
  return new Promise((res) => {
    let hecho = false, trazos = [], actual = null, cv = null, cx = null;
    const redibujar = () => {
      if (!cx) return;
      const r = window.devicePixelRatio || 1;
      cx.setTransform(r, 0, 0, r, 0, 0);
      cx.clearRect(0, 0, cv.width, cv.height);
      cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.strokeStyle = '#1d1f1c'; cx.lineWidth = 2.6;
      trazos.forEach((t) => {
        cx.beginPath();
        t.forEach((p, i) => { if (!i) cx.moveTo(p[0], p[1]); else { const q = t[i - 1]; cx.quadraticCurveTo(q[0], q[1], (q[0] + p[0]) / 2, (q[1] + p[1]) / 2); } });
        if (t.length === 1) cx.lineTo(t[0][0] + 0.1, t[0][1]);
        cx.stroke();
      });
    };
    const m = modal({
      title: 'Firma de recibido',
      body: `<p class="fr-res"><b>${esc(o.concepto || 'Pago en efectivo')}</b>${o.monto ? `<span>${money(o.monto, o.moneda)}</span>` : ''}</p>
        <p class="hint" style="margin:0 0 12px">Entrega el celular a quien recibe el dinero para que escriba su nombre y firme con el dedo.</p>
        <label class="fld"><span>Nombre de quien recibe *</span><input name="fr_nombre" maxlength="80" autocomplete="off" autocapitalize="words" enterkeyhint="done"><p class="ferr" data-fr-nombre role="alert"></p></label>
        <div class="fld"><span id="frLbl">Firma *</span><div class="fr-pad"><canvas id="frCanvas" role="img" aria-labelledby="frLbl"></canvas><span class="fr-linea">Firme aquí</span></div><p class="ferr" data-fr-firma role="alert"></p></div>
        <p class="err"></p>`,
      actions: [{ label: 'Borrar firma', cls: 'ghost', onClick: () => { trazos = []; redibujar(); return false; } }, '|', { label: 'Cancelar', cls: 'ghost' },
        { label: 'Guardar firma', cls: 'primary', onClick: async (el) => {
          const nom = $('[name=fr_nombre]', el), en = $('[data-fr-nombre]', el), ef = $('[data-fr-firma]', el);
          const nombre = nom.value.trim().replace(/\s+/g, ' ');
          const puntos = trazos.reduce((n, t) => n + t.length, 0);
          en.textContent = nombre ? '' : 'Escribe el nombre de quien recibe.';
          ef.textContent = puntos >= 8 ? '' : 'Falta la firma: que firme con el dedo en el recuadro.';
          if (!nombre) { nom.focus(); return false; }
          if (puntos < 8) return false;
          const blob = await reciboFirmado(o, nombre, trazos, cv.clientWidth, cv.clientHeight);
          const file = new File([blob], `firma-recibido-${today()}.png`, { type: 'image/png' });
          hecho = true;
          sonar('firma');
          res({ file, name: file.name, mime: 'image/png', tipo_doc: tipoFirma(), url: URL.createObjectURL(file), firma: nombre });
        } }],
      onClose: () => { if (!hecho) res(null); },
      onMount: (el) => {
        cv = $('#frCanvas', el); cx = cv.getContext('2d');
        const medir = () => { const r = window.devicePixelRatio || 1; cv.width = Math.round(cv.clientWidth * r); cv.height = Math.round(cv.clientHeight * r); redibujar(); };
        requestAnimationFrame(medir);
        window.addEventListener('resize', medir);
        const pos = (ev) => { const b = cv.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; };
        cv.addEventListener('pointerdown', (ev) => { ev.preventDefault(); cv.setPointerCapture(ev.pointerId); actual = [pos(ev)]; trazos.push(actual); $('[data-fr-firma]', el).textContent = ''; redibujar(); });
        cv.addEventListener('pointermove', (ev) => { if (!actual) return; ev.preventDefault(); actual.push(pos(ev)); redibujar(); });
        const fin = () => { actual = null; };
        cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
        $('[name=fr_nombre]', el).addEventListener('input', () => { $('[data-fr-nombre]', el).textContent = ''; });
      }
    });
    return m;
  });
}

async function reciboFirmado(o, nombre, trazos, w0, h0) {
  const W = 900, H = 640, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d'), F = (p, t) => `${p} ${t}px Montserrat, system-ui, sans-serif`;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#1f5546'; x.fillRect(0, 0, W, 10);
  x.fillStyle = '#6b6f68'; x.font = F(600, 20); x.fillText('RECIBO DE EFECTIVO', 48, 66);
  x.fillStyle = '#1d1f1c'; x.font = F(700, 34);
  const linea = o.monto ? `Recibí ${money(o.monto, o.moneda)}` : 'Recibí el pago';
  x.fillText(linea, 48, 116);
  x.font = F(500, 22); x.fillStyle = '#3a3d38';
  const concepto = String(o.concepto || '').trim();
  if (concepto) x.fillText(('Por: ' + concepto).slice(0, 70), 48, 156);
  
  const bx = 48, by = 190, bw = W - 96, bh = 300;
  const k = Math.min(bw / (w0 || bw), bh / (h0 || bh));
  x.save(); x.translate(bx + (bw - (w0 || bw) * k) / 2, by); x.scale(k, k);
  x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#1d1f1c'; x.lineWidth = 2.6;
  trazos.forEach((t) => { x.beginPath(); t.forEach((p, i) => { if (!i) x.moveTo(p[0], p[1]); else { const q = t[i - 1]; x.quadraticCurveTo(q[0], q[1], (q[0] + p[0]) / 2, (q[1] + p[1]) / 2); } }); if (t.length === 1) x.lineTo(t[0][0] + 0.1, t[0][1]); x.stroke(); });
  x.restore();
  x.strokeStyle = '#c9c6bd'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(48, by + bh + 8); x.lineTo(W - 48, by + bh + 8); x.stroke();
  x.fillStyle = '#1d1f1c'; x.font = F(700, 24); x.fillText(nombre.slice(0, 60), 48, by + bh + 44);
  x.fillStyle = '#6b6f68'; x.font = F(500, 18);
  const ahora = new Date(), hh = ahora.getHours();
  const cuando = `${fdate(today())}, ${hh % 12 || 12}:${pad(ahora.getMinutes())} ${hh < 12 ? 'a. m.' : 'p. m.'}`;
  x.fillText(`Firmó de recibido el ${cuando}`, 48, by + bh + 74);
  x.fillText(`Entregó: ${String(S.user.nombre || '').slice(0, 60)} · ARCAPAY`, 48, by + bh + 100);
  return new Promise((r) => c.toBlob(r, 'image/png'));
}
