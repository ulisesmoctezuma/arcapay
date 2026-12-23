/* ARCAPAY: Solicitudes de pago. */
'use strict';
trozo('solicitudes', '1.29.0');
function modalDatosBanco(p, alGuardar) {
  modal({
    title: 'Datos para pagar',
    body: `<p class="pg-t"><b>${esc(p.nombre)}</b></p>${camposBanco(p)}<p class="hint">Quien tenga encargado un pago a este proveedor los podrá copiar y pegar en su banca electrónica. ${NOTA_TARJETA()}</p><p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar', cls: 'primary', onClick: async (el) => {
      const d = Object.assign({ id: p.id, nombre: p.nombre, rfc: p.rfc || '', contacto: p.contacto || '', telefono: p.telefono || '', email: p.email || '', notas: p.notas || '', activo: p.activo !== false }, leerBanco(el));
      await api('cat.save', { tipo: 'Proveedores', item: d });
      await loadInit().catch(() => {});
      toast('Datos guardados');
      if (alGuardar) alGuardar(); else router();
    } }],
    onMount: (el) => { enlazarBanco(el); el.addEventListener('input', () => { $('.err', el).textContent = ''; }); }
  });
}
async function vSols(_, q) {
  const ok = guard();
  const e = q.e || 'activas';
  
  const soloMias = sinPestanaSol();
  view(`<header class="ph"><div><h1>${esSolicitante() || soloMias ? 'Mis solicitudes' : 'Solicitudes de pago'}</h1><p class="sub">${can('admin') ? 'Lo que te piden pagar: autoriza y encárgale el pago a alguien' : soloMias ? 'Lo que tú pediste y cómo va' : 'Pagos solicitados y su seguimiento'}</p></div>
      <div class="ph-actions">${S.user.rol !== 'consulta' ? `<a class="btn sm primary" href="#/solicitud/nueva">${ic('plus')}<span>Solicitar pago</span></a>` : ''}</div></header>
    ${swPagos('sol')}<div id="stabs"></div>
    <section class="card" style="padding:4px 12px"><div id="slist"><div class="skel h200" style="margin:12px 0"></div></div></section>`);
  const todas = (await api('sol.list')).items, items = soloMias ? todas.filter((x) => String(x.solicitante_id) === String(S.user.id)) : todas;
  await catalogoAlDia(items);
  if (!ok()) return;
  const enProceso = ['activas', 'En proceso', (x) => x.estatus === 'Solicitada' || x.estatus === 'Autorizada'], deHoy = ['hoy', 'Atendidas hoy', (x) => x.estatus !== 'Solicitada' && x.estatus !== 'Autorizada'];
  const filtros = soloMias ? [enProceso].concat(v151() ? [deHoy] : [])
    : [enProceso, ['Solicitada', 'Por autorizar', (x) => x.estatus === 'Solicitada'], ['Autorizada', 'Por pagar', (x) => x.estatus === 'Autorizada'], ['Pagada', 'Pagadas', (x) => x.estatus === 'Pagada'], ['todas', 'Todas', () => true]];
  const act = filtros.find((f) => f[0] === e) || filtros[0];
  $('#stabs').innerHTML = `<nav class="tabs">${filtros.map((f) => { const n = items.filter(f[2]).length; return `<a href="#/solicitudes${f[0] === 'activas' ? '' : '?e=' + f[0]}" class="${f === act ? 'on' : ''}">${f[1]}${n && f[0] !== 'todas' && f[0] !== 'Pagada' ? ' · ' + n : ''}</a>`; }).join('')}</nav>`;
  $('#slist').innerHTML = `<div class="list">${items.filter(act[2]).map(solItem).join('')}</div>` + (items.filter(act[2]).length ? ''
    : empty(soloMias ? (act[0] === 'activas' ? 'No has pedido ningún pago. Lo que te toca pagar está en tu inicio.' : 'Hoy no se atendió ninguna solicitud tuya') : e === 'activas' ? 'No hay solicitudes en proceso' : 'Sin solicitudes en esta vista', 'inbox'));
}
async function vSolForm(params) {
  const ok = guard();
  const id = params[0];
  if (S.user.rol === 'consulta') return go('#/solicitudes', true);
  view('<div class="skel h60"></div><div class="skel h200"></div>');
  let s = { moneda: S.cat.config.moneda_def || 'MXN', area_id: '', tipo_pago: '', categoria_id: '' };
  if (id) {
    const r = await api('sol.get', { id });
    if (!ok()) return;
    if (!r.sol.puede_editar) { toast('Esta solicitud ya fue atendida y no se puede editar', 'err'); return go('#/solicitud/' + id, true); }
    s = r.sol;
  }
  
  if (!s.area_id || !S.M.area[s.area_id]) {
    s.area_id = await elegirArea();
    if (!ok()) return;
    if (!s.area_id) return regresar('#/solicitudes');
  }
  const files = S.pend.splice(0);
  files.forEach((p) => { p.tipo_doc = tipoSugerido(p.file, 'Cotización'); });
  
  const cuentas = await cuentasPorPagar();
  if (!ok()) return;
  let anticipo = null;
  view(`<a class="back" href="#/${id ? 'solicitud/' + esc(id) : 'solicitudes'}">${ic('chevL')}Solicitudes</a>
    <header class="ph"><div><h1>${id ? 'Editar solicitud' : 'Solicitar un pago'}</h1><p class="sub">Se envía a autorización. Te avisamos cuando se autorice y cuando se pague.</p></div></header>
    <form id="fs" novalidate autocomplete="off"><div class="form-cols">
      <section class="card">
        <div class="card-h"><h3>Cotización o factura</h3></div>
        <div id="attList"></div>
        <div class="row-btns"><button type="button" class="btn" id="bScan">${ic('camera')}Escanear</button><button type="button" class="btn" id="bPick">${ic('upload')}Subir archivo</button></div>
        <p class="hint">Adjunta lo que respalde el pago: cotización, factura (PDF o XML), datos bancarios del proveedor.</p>
      </section>
      <section class="card">
        ${areaPick(s.area_id)}
        <label class="fld"><span>Tipo de pago</span><select name="categoria_id"></select></label>
        <label class="fld"><span>Descripción *</span><input name="concepto" maxlength="200"${MAY()} placeholder="Renta de maquinaria, compra de planta…" value="${esc(s.concepto || '')}"></label>
        <label class="fld"><span>Monto a pagar *</span><div class="money-in"><input name="monto" inputmode="decimal" placeholder="0.00" value="${esc(fmtMonto(s.monto))}"><select name="moneda">${opts(S.cat.monedas.map((m) => ({ value: m, label: m })), s.moneda)}</select></div></label>
        ${cajaAnticipo(s, cuentas)}
        <label class="fld"><span>Proveedor</span><input name="proveedor_nombre" list="dlProvS" maxlength="120"${MAY()} placeholder="A quién se le paga" value="${esc(nomProv(s.proveedor_id))}"></label>
        <datalist id="dlProvS">${S.cat.proveedores.filter((p) => p.activo !== false).map((p) => `<option value="${esc(p.nombre)}">`).join('')}</datalist>
        <input type="hidden" name="proveedor_rfc" value="">
        <div class="grid2 stack">
          <label class="fld"><span>Cómo pide que le paguen</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((x) => ({ value: x, label: x })), s.tipo_pago, 'No sé / indistinto')}</select></label>
          <label class="fld"><span>Fecha límite</span><input type="date" name="fecha_limite" value="${esc(s.fecha_limite || '')}"></label>
        </div>
        <label class="chk"><input type="checkbox" name="urgente" ${s.urgente ? 'checked' : ''}><span>Es urgente</span></label>
        <label class="fld"><span>Notas</span><textarea name="notas" rows="3" maxlength="1000" placeholder="Detalles para quien autoriza o paga">${esc(s.notas || '')}</textarea></label>
      </section>
    </div>
    <p class="err" id="ferr"></p>
    <div class="sticky-save"><a class="btn ghost" href="#/${id ? 'solicitud/' + esc(id) : 'solicitudes'}">Cancelar</a><button class="btn primary" type="submit" id="bSave">${ic('send')}${id ? 'Guardar solicitud' : 'Enviar solicitud'}</button></div>
    </form>`);
  const form = $('#fs'), fv = (n) => form.elements[n], tocado = cuidarForm(form);
  form.addEventListener('input', () => { $('#ferr').textContent = ''; });
  const pintarTipos = () => {
    const a = fv('area_id').value, k = fv('categoria_id').value || s.categoria_id || '';
    const cats = S.cat.categorias.filter((c) => (c.activo || c.id === s.categoria_id) && enArea(c, a)).map((c) => ({ value: c.id, label: c.nombre })).sort((x, y) => x.label.localeCompare(y.label));
    fv('categoria_id').innerHTML = opts(cats, k, cats.length ? 'Elige…' : 'Sin tipos de pago para esta área');
  };
  pintarTipos();
  anticipo = enlazarAnticipo(form, s, cuentas, () => parseMonto(fv('monto').value), () => fv('moneda').value, () => fv('area_id').value);
  enlazarArea(form, () => { pintarTipos(); if (anticipo) anticipo.pintar(); });
  if (anticipo) { fv('monto').addEventListener('input', anticipo.pintar); fv('moneda').addEventListener('change', anticipo.pintar); }
  fv('monto').addEventListener('blur', (ev) => { const n = parseMonto(ev.target.value); ev.target.value = n ? fmtMonto(n) : ''; });
  const pintar = () => {
    $('#attList').innerHTML = files.map((p, i) => `<div class="att"><div class="th">${p.url ? `<img src="${p.url}" alt="">` : p.mime === 'text/xml' ? 'XML' : 'PDF'}</div>
      <div class="meta"><b>${esc(p.name)}</b><small>${kb(p.file.size)}</small><select data-tipo="${i}">${opts(S.cat.tiposDoc.map((t) => ({ value: t, label: t })), p.tipo_doc)}</select></div>
      <button type="button" class="icon-btn" data-quitar="${i}" aria-label="Quitar">${ic('x')}</button></div>`).join('');
    $$('[data-tipo]', form).forEach((x) => x.addEventListener('change', () => { files[+x.dataset.tipo].tipo_doc = x.value; }));
    $$('[data-quitar]', form).forEach((b) => b.addEventListener('click', () => { files.splice(+b.dataset.quitar, 1); pintar(); }));
  };
  const agregar = async (list) => {
    for (const p of list) {
      p.tipo_doc = tipoSugerido(p.file, 'Cotización');
      files.push(p); tocado();
      const c = p.mime === 'text/xml' ? await leerCfdi(p.file) : null;
      if (!c) continue;
      if (c.total && !parseMonto(fv('monto').value)) fv('monto').value = fmtMonto(parseMonto(c.total));
      if (!fv('proveedor_nombre').value) { fv('proveedor_nombre').value = c.nombre || c.rfc; fv('proveedor_rfc').value = c.rfc || ''; }
      if (!fv('concepto').value && c.concepto) fv('concepto').value = c.concepto.slice(0, 200);
      toast('Datos tomados de la factura');
    }
    pintar();
  };
  pintar();
  $('#bScan').addEventListener('click', async () => { const p = await escanear(); if (p) agregar([p]); });
  $('#bPick').addEventListener('click', async () => agregar(await elegirArchivos()));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('#ferr'); err.textContent = '';
    const d = { id: id || '', area_id: fv('area_id').value, categoria_id: fv('categoria_id').value, monto: parseMonto(fv('monto').value), moneda: fv('moneda').value, concepto: fv('concepto').value.trim(),
      tipo_pago: fv('tipo_pago').value, fecha_limite: fv('fecha_limite').value, urgente: fv('urgente').checked, notas: fv('notas').value.trim() };
    if (!d.area_id) { err.textContent = 'Elige el área'; return; }
    if (!d.concepto) { err.textContent = 'Escribe la descripción del pago'; fv('concepto').focus(); return; }
    if (!(d.monto > 0)) { err.textContent = 'Escribe el monto'; fv('monto').focus(); return; }
    if (anticipo) { try { Object.assign(d, anticipo.leer()); } catch (e) { err.textContent = e.message; return; } }
    const pn = fv('proveedor_nombre').value.trim(), hit = S.cat.proveedores.find((p) => p.nombre.toLowerCase() === pn.toLowerCase());
    if (hit) d.proveedor_id = hit.id; else if (pn) { d.proveedor_nombre = pn; d.proveedor_rfc = fv('proveedor_rfc').value; }
    const btn = $('#bSave'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Enviando…';
    let res;
    try {
      res = id ? await api('sol.save', { sol: d }) : await apiGuarda('sol.save', { sol: d }, { archivos: files, rev: { solicitud: true },
        resumen: { clase: 'Solicitud', concepto: d.concepto, monto: d.monto, moneda: d.moneda, area_id: d.area_id, quien: pn, forma: d.tipo_pago } });
    }
    catch (e) { err.textContent = e.message; btn.disabled = false; btn.innerHTML = ic('send') + (id ? 'Guardar solicitud' : 'Enviar solicitud'); return; }
    form.dataset.guardado = '1';
    if (res.local) {
      files.forEach((p) => { if (p.url) URL.revokeObjectURL(p.url); });
      toastS('listo', GUARDADO_LOCAL);
      go('#/inicio', true);
      return;
    }
    if (!hit && pn) await loadInit().catch(() => {});
    let fallos = 0;
    for (let i = 0; i < files.length; i++) {
      btn.innerHTML = `<span class="spin"></span> Subiendo ${i + 1} de ${files.length}…`;
      try { await subirArchivo(res.sol.id, files[i]); } catch (e) { fallos++; toast(`No se subió ${files[i].name}: ${e.message}`, 'err'); }
    }
    files.forEach((p) => { if (p.url) URL.revokeObjectURL(p.url); });
    toastS('listo', fallos ? 'Solicitud guardada, pero faltaron archivos' : id ? 'Solicitud actualizada' : 'Solicitud enviada');
    go('#/solicitud/' + res.sol.id, true);
  });
}
async function modalAutorizar(s) {
  
  const cuentas = await cuentasPorPagar();
  let anticipo = null;
  const cands = S.cat.usuarios.filter((u) => u.activo && RANK[u.rol] >= RANK.registrador && (u.rol === 'admin' || u.areas === '*' || u.areas.split(',').includes(s.area_id)));
  const enc = S.cat.config.encargados || {};
  const sugerido = (tipo) => (cands.some((u) => u.id === enc[tipo]) ? enc[tipo] : (s.asignado_id || S.user.id));
  const ctas = S.cat.cuentas.filter((c) => c.activo && enArea(c, s.area_id)).map((c) => ({ value: c.id, label: ctaLabel(c) }));
  const personas = (S.cat.contactos || []).filter((c) => c.activo || c.id === s.avisar_id).map((c) => ({ value: c.id, label: c.nombre }));
  const yaAut = s.estatus === 'Autorizada', conFecha = v151();
  
  const conPago = v152(), provSol = s.proveedor_id ? S.M.prov[s.proveedor_id] || null : null, provLibre = !s.proveedor_id, adj = [];
  let banco = null, rb = null;
  
  const hoyA = today(), fechaSug = yaAut ? (s.fecha_pago || s.fecha_limite || '') : (s.fecha_limite && s.fecha_limite >= hoyA ? s.fecha_limite : hoyA);
  modal({
    title: yaAut ? (conFecha ? 'Cambiar encargado o fecha' : 'Cambiar encargado') : 'Autorizar y encargar',
    body: `<p style="margin-top:0"><b>${esc(s.concepto)}</b> · ${money(s.monto, s.moneda)}</p>
      <label class="fld"><span>Encargado del pago *</span><select name="asignado_id">${opts(cands.map((u) => ({ value: u.id, label: u.id === S.user.id ? `${u.nombre} (yo)` : `${u.nombre} (${ROL[u.rol][0]})` })), sugerido(s.tipo_pago))}</select>
        <p class="hint">Solo aparecen personas con acceso a ${esc(nomArea(s.area_id))} que pueden hacer pagos.</p></label>
      ${conFecha ? `<label class="fld"><span>Fecha de pago ordenada</span><input type="date" name="fecha_pago" value="${esc(fechaSug)}">
        <p class="hint">${s.fecha_limite ? `Fecha límite que pidió ${esc(nomUser(s.solicitante_id) || 'quien lo solicitó')}: ${esc(fdate(s.fecha_limite))}. ` : ''}Ese día le aparece al encargado; si no lo paga ese día, le sigue apareciendo como atrasado hasta que lo registre.</p></label>` : ''}
      <div class="grid2 stack"><label class="fld"><span>Forma de pago</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((x) => ({ value: x, label: x })), s.tipo_pago, '—')}</select></label>
        <label class="fld" data-cta><span>Cuenta de la que sale</span><select name="cuenta_id">${opts(ctas, s.cuenta_id, '—')}</select></label></div>
      ${v1200() ? `<label class="fld" data-efe hidden><span>¿De dónde sale el efectivo?</span><select name="efectivo_de"></select></label>
        <p class="hint" data-efe-hint style="margin:-6px 0 14px" hidden></p>` : ''}
      ${v1200() ? campoComprobante(valorComprobante(s, yaAut ? '' : 'ticket'))
        : v15() ? `<label class="chk"><input type="checkbox" name="pide" ${!yaAut || s.pide_comprobante ? 'checked' : ''}><span>Pedir comprobante del pago</span></label>` : ''}
      ${rbEncOn() ? cajaReembolso(s) : ''}
      ${cajaAnticipo(s, cuentas)}
      ${v15() && cobrarOn() && personas.length ? `<label class="fld"><span>Al pagarse, avisar por WhatsApp a</span><select name="avisar_id">${opts(personas, s.avisar_id, 'Nadie')}</select></label>` : ''}
      ${conPago && (provSol || provLibre) ? `<div class="fld"><span>¿A quién se le paga?</span>${provSol ? `<p class="pv-fijo">${esc(provSol.nombre)}</p><input type="hidden" name="proveedor_nombre" value="${esc(provSol.nombre)}">`
        : `<input name="proveedor_nombre" list="dlProvA" maxlength="120" autocomplete="off"${MAY()} placeholder="Proveedor o persona (opcional)"><datalist id="dlProvA">${S.cat.proveedores.filter((x) => x.activo !== false).map((x) => `<option value="${esc(x.nombre)}">`).join('')}</datalist>`}</div>
        <div class="banco-caja" id="auBanco"></div>` : ''}
      ${conPago ? `<div class="fld"><span>Adjuntos para quien paga</span><div id="auDocs"></div>
        <div class="row-btns"><button type="button" class="btn sm" data-f="scan">${ic('camera')}Tomar foto</button><button type="button" class="btn sm" data-f="file">${ic('upload')}Subir archivo</button></div>
        <p class="hint">Cotización, datos de pago… Se suman a los documentos de la solicitud.</p></div>` : ''}
      <label class="fld"><span>Indicaciones (opcional)</span><textarea name="nota" rows="2" maxlength="500" placeholder="Pagar antes del viernes, pedir factura…">${esc(yaAut ? s.nota_decision || '' : '')}</textarea></label>
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: yaAut ? 'Guardar' : 'Autorizar', cls: 'primary', onClick: async (el) => {
      const q = (k) => $(`[name=${k}]`, el), v = (k) => q(k).value.trim();
      if (!v('asignado_id')) throw new Error('Elige al encargado del pago');
      const d = { id: s.id, accion: 'autorizar', tipo_pago: v('tipo_pago'), asignado_id: v('asignado_id'), cuenta_id: v('cuenta_id'), nota: v('nota') };
      if (q('pide')) d.pide_comprobante = q('pide').checked;
      
      if (q('comprobante')) { d.pide_comprobante = v('comprobante') !== ''; d.pide_firma = v('comprobante') === 'firma'; }
      if (q('efectivo_de')) { if (esEfectivo(d.tipo_pago)) d.cuenta_id = ''; leerEfe(q('efectivo_de'), d.tipo_pago, d); }
      if (q('avisar_id')) d.avisar_id = v('avisar_id');
      if (q('fecha_pago')) d.fecha_pago = v('fecha_pago');
      if (rb) Object.assign(d, rb.leer());
      if (anticipo) Object.assign(d, anticipo.leer());
      let provNuevo = false;
      if (conPago && provLibre && q('proveedor_nombre') && v('proveedor_nombre')) {
        const hit = S.cat.proveedores.find((x) => x.nombre.toLowerCase() === v('proveedor_nombre').toLowerCase());
        if (hit) d.proveedor_id = hit.id; else { d.proveedor_nombre = v('proveedor_nombre'); provNuevo = true; }
      }
      const datosBanco = banco ? banco.leer() : null;
      if (datosBanco) d.datos_pago = datosBanco;
      await api('sol.decidir', d);
      let fallos = 0;
      for (const f of adj) { try { await subirArchivo(s.id, f); } catch (e) { fallos++; toast(`No se subió ${f.name}: ${e.message}`, 'err'); } }
      adj.forEach((f) => { if (f.url) URL.revokeObjectURL(f.url); });
      if (provNuevo || datosBanco || d.cobrar_nombre) await loadInit().catch(() => {});
      toast(fallos ? 'Autorizada, pero faltó subir un documento' : v('asignado_id') === S.user.id ? 'Autorizada. Quedó a tu cargo.' : 'Autorizada y encargada a ' + nomUser(v('asignado_id')));
      router();
    } }],
    onMount: (el) => {
      $('[name=tipo_pago]', el).addEventListener('change', (ev) => { $('[name=asignado_id]', el).value = sugerido(ev.target.value); });
      
      const tpA = $('[name=tipo_pago]', el), selE = $('[name=efectivo_de]', el), csA = $('[name=comprobante]', el);
      const pintarA = () => {
        const ef = esEfectivo(tpA.value);
        if (selE) {
          $('[data-efe]', el).hidden = !ef; $('[data-efe-hint]', el).hidden = !ef; $('[data-cta]', el).hidden = ef;
          pintarOpcionesEfe(selE, $('[data-efe-hint]', el), { area: s.area_id, encargado: $('[name=asignado_id]', el).value, cuentaPrevia: s.cuenta_id, admin: true,
            previo: selE.value || (s.efectivo_de === 'cuenta' ? 'cta:' + (s.cuenta_id || '') : s.efectivo_de || 'fondo') });
        }
        if (csA) $('[data-comp-pide-hint]', el).textContent = textoComprobante(csA.value, ef);
      };
      [tpA, $('[name=asignado_id]', el), selE, csA].forEach((x) => { if (x) x.addEventListener('change', pintarA); });
      pintarA();
      const cajaBanco = $('#auBanco', el), cajaDocs = $('#auDocs', el);
      if (cajaBanco) banco = enlazarProvBanco($('[name=proveedor_nombre]', el), cajaBanco);
      if (cajaDocs) enlazarAdjuntos(el, cajaDocs, adj);
      rb = enlazarReembolso(el, s, () => +s.monto || 0, () => s.moneda || 'MXN');
      anticipo = enlazarAnticipo(el, s, cuentas, () => +s.monto || 0, () => s.moneda || 'MXN', () => s.area_id);
      el.addEventListener('input', () => { $('.err', el).textContent = ''; });
    }
  });
}
async function vSol(params) {
  const ok = guard();
  view('<div class="skel h120"></div><div class="skel h200"></div>');
  const r = await api('sol.get', { id: params[0] });
  await catalogoAlDia([r.sol]);
  
  const cxp = r.sol.cxp_id && v160() ? (await cuentasPorPagar()).find((c) => c.id === r.sol.cxp_id) || null : null;
  if (!ok()) return;
  const s = r.sol, prov = S.M.prov[s.proveedor_id], e = SOL_E[s.estatus] || [s.estatus, ''];
  const fila = (k, v) => (v ? `<dt>${esc(k)}</dt><dd>${v}</dd>` : '');
  const iconoDe = (m) => (m === 'text/xml' ? 'code' : m === 'application/pdf' ? 'file' : 'image');
  const fecha = (x) => `<small class="muted">${esc(fdt(x))}</small>`;
  if (s.puede_pagar) PEND.set('sol:' + s.id, { tipo: 'sol', id: s.id, area_id: s.area_id, concepto: s.concepto, categoria_id: s.categoria_id || '', proveedor_id: s.proveedor_id, monto: +s.monto || 0,
    moneda: s.moneda || 'MXN', pide_comprobante: !!s.pide_comprobante, pide_firma: !!s.pide_firma, efectivo_de: s.efectivo_de || '', efectivo_cta: s.efectivo_de === 'cuenta' && can('admin') ? s.cuenta_id || '' : '',
    encargado_id: s.asignado_id || '', tipo_pago: s.tipo_pago || '', notas: s.nota_decision || s.notas || '', archivos: r.archivos.length, pago: r.pago,
    cobrar_a: s.cobrar_a || '', por_cobrar: +s.por_cobrar || 0, frecuencia: 'unica' });
  const enCurso = s.estatus === 'Solicitada' || s.estatus === 'Autorizada';
  const esMia = String(s.solicitante_id) === String(S.user.id);
  const vuelve = sinPestanaSol() ? (esMia ? ['#/solicitudes', 'Mis solicitudes'] : ['#/inicio', 'Inicio']) : ['#/solicitudes', 'Solicitudes'];
  if (sinPestanaSol() && !esMia) setNav('inicio');
  view(`<a class="back" href="${vuelve[0]}">${ic('chevL')}${vuelve[1]}</a>
    <div class="form-cols">
    <section class="card">
      <p class="eyebrow"><i class="dot" style="background:${esc(colArea(s.area_id))};margin-right:6px"></i>${esc(nomArea(s.area_id))} · Solicitud ${esc(s.folio)}</p>
      <h1 style="font-size:20px;margin:4px 0 6px">${esc(s.concepto)}</h1>
      <div class="det-amt">${money(s.monto, s.moneda)}</div>
      <div class="det-tags"><span class="tag ${e[1]}">${esc(e[0])}</span>${s.urgente ? '<span class="tag danger">Urgente</span>' : ''}
        ${s.estatus === 'Autorizada' && s.asignado_id ? `<span class="tag">Paga: ${esc(nomUser(s.asignado_id))}</span>` : ''}</div>
      <div class="actions" style="margin-top:16px">
        ${s.puede_pagar ? `<button class="btn sm primary" data-pagar="sol:${esc(s.id)}">${ic('check')}Registrar pago</button>` : ''}
        ${s.puede_decidir ? `<button class="btn sm ${s.estatus === 'Solicitada' ? 'primary' : ''}" id="bAut">${ic(s.estatus === 'Solicitada' ? 'check' : 'user')}${s.estatus === 'Solicitada' ? 'Autorizar y encargar' : (v151() ? 'Cambiar encargado o fecha' : 'Cambiar encargado')}</button><button class="btn sm danger" id="bRech">${ic('x')}Rechazar</button>` : ''}
        ${s.puede_editar ? `<a class="btn sm" href="#/solicitud/${esc(s.id)}/editar">${ic('edit')}Editar</a>` : ''}
        ${s.puede_cancelar && !can('admin') ? `<button class="btn sm" id="bCan">${ic('trash')}Cancelar solicitud</button>` : ''}
        ${s.estatus === 'Pagada' && s.gasto_id && s.ve_pago !== false ? `<a class="btn sm" href="#/gasto/${esc(s.gasto_id)}">${ic('file')}Ver el pago</a>` : ''}
      </div>
      ${r.pago && enCurso ? `<div style="margin-top:16px">${bloquePago(r.pago, s)}</div>` : ''}
      ${bancaOn() && prov && enCurso ? `<button type="button" class="link banco-mas" id="bBanco">${ic(tieneBanco(prov) ? 'edit' : 'plus')}${tieneBanco(prov) ? 'Cambiar los datos bancarios' : 'Agregar datos bancarios de ' + esc(prov.nombre)}</button>` : ''}
    </section>
    <section class="card">
      <dl class="kv">
        ${fila('Proveedor', prov ? `${esc(prov.nombre)}${prov.rfc ? `<br><small class="muted">${esc(prov.rfc)}</small>` : ''}` : '')}
        ${fila('Solicitó', `${esc(nomUser(s.solicitante_id))}<br>${fecha(s.creado)}`)}
        ${fila('Fecha límite', s.fecha_limite ? esc(fdate(s.fecha_limite)) : '')}
        ${fila('Fecha de pago ordenada', s.fecha_pago && (s.estatus === 'Autorizada' || s.estatus === 'Pagada') ? esc(fdate(s.fecha_pago)) : '')}
        ${fila('Tipo de pago', esc(nomCat(s.categoria_id)))}
        ${fila('Forma de pago', esc(s.tipo_pago))}
        ${fila('Cuenta', esc(ctaLabel(S.M.cta[s.cuenta_id])))}
        ${fila(esPrest(cxp) ? 'Abono al préstamo' : 'Anticipo o pago parcial de', cxp ? `${esc(cxp.concepto)}<br><small class="muted">${esPrest(cxp) ? `Te prestaron ${money(cxp.capital, cxp.moneda)} · has pagado ${money(cxp.pagado, cxp.moneda)} · debes ${money(cxp.saldo, cxp.moneda)}` : `Total ${money(cxp.total, cxp.moneda)} · pagado ${money(cxp.pagado, cxp.moneda)} · falta ${money(cxp.saldo, cxp.moneda)}`}</small>` : '')}
        ${fila('Efectivo', s.estatus === 'Autorizada' && v1200() && s.efectivo_de && esEfectivo(s.tipo_pago) ? esc(s.efectivo_de === 'fondo' ? 'Del fondo de ' + (nomUser(s.asignado_id) || 'quien paga') : s.efectivo_de === 'cuenta' ? 'De ' + ((S.M.cta[s.cuenta_id] || {}).alias || 'la caja') : 'Se lo dan aparte') : '')}
        ${fila('Comprobante', s.estatus === 'Autorizada' && v1200() && s.pide_firma ? 'Firma de quien recibe (si se paga en efectivo)' : s.estatus === 'Autorizada' && v15() ? (s.pide_comprobante ? (v160() && r.archivos.some((a) => TIPOS_COMPROBANTE.includes(a.tipo_doc) && !esXml(a.mime)) ? 'Ya viene adjunto' : 'Obligatorio al pagar') : 'No se pide') : '')}
        ${fila('Al pagarse, avisar a', s.estatus === 'Autorizada' ? esc(nomDeu(s.avisar_id)) : '')}
        ${fila('Reembolso', s.estatus === 'Autorizada' && rbEncTxt(s) ? esc(rbEncTxt(s)) + '<br><small class="muted">Al registrarse el pago queda en «Por cobrar»</small>' : '')}
        ${fila('Notas', esc(s.notas).replace(/\n/g, '<br>'))}
        ${fila(s.estatus === 'Rechazada' ? 'Rechazó' : 'Autorizó', s.decidido_por ? `${esc(nomUser(s.decidido_por))}<br>${fecha(s.decidido)}` : '')}
        ${fila(s.estatus === 'Rechazada' ? 'Motivo' : 'Indicaciones', esc(s.nota_decision))}
        ${fila('Encargado del pago', s.asignado_id ? esc(nomUser(s.asignado_id)) : '')}
        ${fila('Pagado', s.pagado ? fecha(s.pagado) : '')}
      </dl>
    </section></div>
    <section class="card">
      <div class="card-h"><h3>Documentos (${r.archivos.length})</h3></div>
      <div class="files">${r.archivos.map((a) => `<div class="ftile" data-ver="${esc(a.id)}">${ic(iconoDe(a.mime))}<b>${esc(a.tipo_doc)}</b><small>${kb(a.bytes)} · ${esc(fdateS(String(a.creado).slice(0, 10)))}</small></div>`).join('')}</div>
      ${r.archivos.length ? '' : empty('Sin cotización ni factura adjunta', 'clip')}
      ${s.puede_adjuntar ? `<div class="row-btns" style="margin-top:12px"><button class="btn" id="bScan">${ic('camera')}Escanear</button><button class="btn" id="bPick">${ic('upload')}Subir archivo</button></div>` : ''}
    </section>`);
  $$('[data-ver]').forEach((el) => el.addEventListener('click', () => verArchivo(r.archivos.find((a) => a.id === el.dataset.ver), { puede_editar: s.puede_editar })));
  const subir = async (list) => {
    if (!list || !list.length) return;
    if (!(await elegirTipos(list, { estatus: 'Cotización' }))) return;
    const b = busy('Subiendo…');
    try { for (let i = 0; i < list.length; i++) { b.set(`Subiendo ${i + 1} de ${list.length}…`); await subirArchivo(s.id, list[i]); } toast('Documento agregado'); }
    catch (er) { toast(er.message, 'err'); } finally { b.close(); }
    router();
  };
  const on = (sel, fn) => { const b = $(sel); if (b) b.addEventListener('click', fn); };
  on('#bScan', async () => { const p = await escanear(); if (p) subir([p]); });
  on('#bPick', async () => subir(await elegirArchivos()));
  on('#bAut', () => modalAutorizar(s));
  on('#bBanco', () => modalDatosBanco(prov));
  on('#bRech', () => modal({
    title: 'Rechazar solicitud', body: `<label class="fld"><span>Motivo (se le envía a ${esc(nomUser(s.solicitante_id))}) *</span><textarea name="nota" rows="3" maxlength="500"></textarea></label><p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Rechazar', cls: 'danger', onClick: async (el) => {
      const nota = $('[name=nota]', el).value.trim();
      if (!nota) throw new Error('Escribe el motivo');
      await api('sol.decidir', { id: s.id, accion: 'rechazar', nota }); toast('Solicitud rechazada'); router();
    } }]
  }));
  on('#bCan', async () => {
    if (!(await confirmar('Cancelar solicitud', `Se cancelará la solicitud "${s.concepto}".`, 'Cancelar solicitud', true))) return;
    try { await api('sol.cancelar', { id: s.id }); toast('Solicitud cancelada'); router(); } catch (er) { toast(er.message, 'err'); }
  });
}
