/* ARCAPAY: Pagar un pendiente, marcar una tarea y el recibo. */
'use strict';
trozo('pagar', '1.32.0');
async function modalVerPago(x) {
  let docs = [], pago = x.pago || null;
  if (x.archivos || x.pago === undefined) {
    const b = busy('Abriendo…');
    try { const det = await api(x.tipo === 'sol' ? 'sol.get' : 'rec.get', { id: x.id }, { limite: 10000 }); docs = det.archivos || []; if (det.pago !== undefined) pago = det.pago; }
    catch (e) { docs = []; } finally { b.close(); }
  }
  const tarea = esTarea(x);
  const ct = conTarea(x);
  const enCola = SALIDA.de(x);
  const quien = dispDe(x) ? '' : x.encargado_id ? (x.encargado_id === S.user.id ? (tarea || ct ? 'La haces tú' : 'Lo pagas tú') : (tarea || ct ? 'La hace ' : 'Lo paga ') + nomUser(x.encargado_id)) : '';
  const cuando = [x.fecha ? fdate(x.fecha) : '', (tarea || v1130()) && x.hora ? horario(x) : '', quien, x.frecuencia && x.frecuencia !== 'unica' ? freqTxt(x) : ''].filter(Boolean);
  
  const yaComp = !tarea && v160() && (x.tipo === 'sol' || x.frecuencia === 'unica') && docs.some((a) => TIPOS_COMPROBANTE.includes(a.tipo_doc) && !esXml(a.mime));
  modal({
    title: tarea ? 'Tarea' : ct ? 'Tarea con pago' : 'Pago por hacer',
    body: `<p class="pg-t"><b>${esc(x.concepto)}</b><br><small class="muted">${esc([nomArea(x.area_id), nomCat(x.categoria_id), nomProv(x.proveedor_id)].filter(Boolean).join(' · '))}</small></p>
      ${tarea ? '' : sobreOculto(x) ? `<p class="sobre-n" data-sobre-nota>${ic('eyeoff')}Sobre cerrado</p>`
        : montoPend(x) ? `<div class="det-pc"><b>Monto por confirmar</b>${puedePonerMonto(x) ? '<button type="button" class="btn sm primary" data-vp-monto>Poner monto</button>' : ''}</div>`
          : x.monto ? `<div class="det-amt" style="margin:0 0 6px">${money(x.monto, x.moneda)}</div>` : ''}
      <p class="vp-cuando"><span class="pill ${esc(x.estado || '')}">${esc(cuandoPend(x))}</span>${cuando.length ? ' · ' + esc(cuando.join(' · ')) : ''}</p>
      ${tarea && x.vuelo && v1120() ? `<p class="vp-vuelo"><span>${ic('avion')}Vuelo <b>${esc(vueloBonito(x.vuelo))}</b></span><button type="button" class="btn sm" data-vp-vuelo>Ver vuelo</button></p>` : ''}
      ${x.notas ? `<p class="hint" style="margin:0 0 12px;font-size:13px">Indicaciones: ${esc(x.notas)}</p>` : ''}
      ${!tarea && truthy(x.oculto) ? `<p class="hint" style="margin:0 0 12px;font-size:13px">${sobreOculto(x) ? 'Entrégalo tal como te lo dieron. Cuando lo entregues, regístralo aquí: no hay que escribir el monto.' : 'Sobre cerrado: quien lo entrega no ve el monto, ni aquí ni en sus correos.'}</p>` : ''}
      ${montoPend(x) ? `<p class="hint" data-pc-nota style="margin:0 0 12px;font-size:13px">${puedePonerMonto(x) ? 'El monto de este pago cambia cada vez y falta el de esta vez.' : 'El monto de este pago cambia cada vez y todavía no está el de esta vez. En cuanto te lo pongan, aquí aparece «Registrar pago».'}</p>` : ''}
      ${pedido(x) ? `<p class="hint ${pedido(x).por === S.user.id ? 'ok' : ''}" data-pedido-nota style="margin:-6px 0 12px;font-size:13px${puedePonerMonto(x) ? ';color:var(--warn)' : ''}">${pedidoHtml(pedido(x))}</p>` : ''}
      ${rbEncTxt(x) ? `<p class="hint" data-rb-nota style="margin:0 0 12px;font-size:13px">${esc(rbEncTxt(x))}: al registrar el pago queda en «Por cobrar».</p>` : ''}
      ${dispersaOn() && x.tipo === 'rec' && !tarea && !truthy(x.oculto) ? '<div data-disp></div>' : ''}
      ${tarea ? '' : bloquePago(pago, x)}
      ${docs.length ? `<div class="fld"><span>Adjuntos</span><div class="chips-row">${docs.map((a) => `<button type="button" class="fchip" data-doc="${esc(a.id)}">${ic('file')}${esc(a.tipo_doc)}</button>`).join('')}</div></div>` : ''}
      ${tarea ? (!docs.length && !x.notas ? '<p class="hint" style="margin:0 0 12px">No tiene indicaciones ni adjuntos.</p>' : '') : !pago && !docs.length && !x.notas ? '<p class="hint" style="margin:0 0 12px">No tiene indicaciones, datos bancarios ni adjuntos.</p>' : ''}
      ${tarea ? (x.puede_pagar ? '<p class="hint" style="margin:0">Cuando la hagas, márcala como hecha.</p>' : '')
        : entregaDe(x) ? '' : x.pide_firma && x.puede_pagar ? `<p class="hint" data-comp-nota style="margin:0">Si lo pagas en efectivo, pide a quien recibe que firme de recibido en tu celular.</p>`
        : x.pide_comprobante && x.puede_pagar ? `<p class="hint" data-comp-nota style="margin:0">${yaComp ? 'El comprobante ya viene adjunto: al registrarlo no se vuelve a pedir.' : 'Cuando lo pagues, regístralo con su comprobante.'}</p>` : ''}`,
    actions: [x.tipo === 'rec' && can('asistente') ? { label: 'Editar', onClick: async () => {
      const r = await recPorId(x.id);
      if (!r) throw new Error('No se pudo abrir este encargo. Revisa tu internet e inténtalo otra vez.');
      setTimeout(() => editarEncargo(r), 0);
    } } : null, x.tipo === 'sol' ? { label: 'Abrir la solicitud', onClick: () => { go('#/solicitud/' + x.id); } } : null, '|', { label: 'Cerrar', cls: 'ghost' },
      enCola ? { label: 'Ver en «Por enviar»', cls: 'primary', onClick: () => { go('#/porenviar'); } } : null,
      tarea && x.puede_pagar && !enCola ? { label: 'Marcar hecha', cls: 'primary', onClick: () => { modalHecha(x); } } : null,
      
      !tarea && x.puede_pagar && !enCola && !esperaMonto(x) ? { label: sobreOculto(x) ? 'Registrar entrega' : ct ? 'Hecha y pagada' : entregaDe(x) ? 'Ya lo pagó' : 'Registrar pago', cls: puedePonerMonto(x) || (dispDe(x) && !entregaDe(x)) ? '' : 'primary', onClick: async () => { await modalPagar(Object.assign({}, x, { pago })); } } : null,
      
      puedePedirMonto(x) ? { label: pedirTxt(x), cls: 'primary', onClick: async () => { await pedirMonto(x); } } : null].filter(Boolean),
    onMount: (el, cerrar) => {
      $$('[data-doc]', el).forEach((b) => b.addEventListener('click', () => verArchivo(docs.find((a) => a.id === b.dataset.doc), null)));
      const bvu = $('[data-vp-vuelo]', el); if (bvu) bvu.addEventListener('click', () => modalVuelo(x));
      const cd = $('[data-disp]', el);
      if (cd) montarDisp(cd, x, { alCambiar: () => { cerrar(); router(); } });
      const bm = $('[data-vp-monto]', el);
      if (bm) bm.addEventListener('click', () => { cerrar(); modalMonto(x); });
    }
  });
}

// Ya se registró sin señal y falta mandarlo: no se captura otra vez.
function yaCapturado(x) {
  if (!SALIDA.de(x)) return false;
  toast('Esto ya lo registraste y está por enviarse. Revísalo en «Por enviar».');
  go('#/porenviar');
  return true;
}
function modalHecha(x) {
  if (yaCapturado(x)) return;
  modal({
    title: 'Marcar como hecha',
    body: `<p class="pg-t"><b>${esc(x.concepto)}</b><br><small class="muted">${esc([nomArea(x.area_id), x.fecha ? fdate(x.fecha) : '', x.hora ? horario(x) : ''].filter(Boolean).join(' · '))}</small></p>
      ${x.notas ? `<p class="hint" style="margin:0 0 12px">Indicaciones: ${esc(x.notas)}</p>` : ''}
      ${listaResumen(x)}
      <label class="fld"><span>Nota (opcional)</span><input name="nota" maxlength="300" placeholder="Algo que deba saberse: ya están en casa, lo dejé en recepción…"></label>
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Ya quedó', cls: 'primary', onClick: async (el) => {
      const r = await apiGuarda('tareas.hecha', { id: x.id, nota: $('[name=nota]', el).value.trim() },
        { rev: { pend: { tipo: 'rec', id: x.id, fecha: x.fecha || '' } }, resumen: { clase: 'Tarea', concepto: x.concepto, area_id: x.area_id } });
      S.recs = null;
      if (r.local) { toastS('listo', GUARDADO_LOCAL); router(); return; }
      toastS('listo', r.recurrente && r.recurrente.activo && r.recurrente.proxima ? `Listo. La siguiente es el ${fdate(r.recurrente.proxima)}` : 'Listo, quedó marcada como hecha');
      router();
    } }]
  });
}

// Se pagó antes de tiempo y la siguiente fecha se recorrió: se ofrece dejar el día de siempre.
function ofrecerDia(mo, x, r, pagado, alListo) {
  const p = r && r.recurrente && r.recurrente.proxima, normal = fechaPeriodo(x.fecha, x.frecuencia, 1);
  if (!p || !normal || !can('asistente') || !(pagado < x.fecha) || !(p < normal)) return;
  mo.opcion(`Como lo adelantaste, el siguiente se recorrió al ${fechaDia(p)}.`, `Dejarlo el ${fechaDia(normal)}`, async () => {
    const k = await guardarEncargo(x.id, { proxima: normal });
    if (k.proxima !== normal) throw new Error(`Quedó para el ${fechaDia(k.proxima)}.`);
    if (alListo) alListo(k);
    return `Listo. El siguiente es el ${fechaDia(normal)}`;
  });
}
async function modalPagar(x) {
  if (esTarea(x)) return modalHecha(x);
  if (yaCapturado(x)) return;
  if (!v15()) return go(`#/gasto/nuevo?${x.tipo}=${encodeURIComponent(x.id)}`); 
  const files = [];
  let docs = [], pago = x.pago || null;
  if (x.archivos || (v152() && x.pago === undefined)) {
    try { const det = await api(x.tipo === 'sol' ? 'sol.get' : 'rec.get', { id: x.id }, { limite: 10000 }); docs = det.archivos || []; if (det.pago !== undefined) pago = det.pago; } catch (e) { docs = []; }
  }
  
  
  const ent = entregaDe(x); // ya se le transfirió a quien dispersa: solo se marca
  const sobre = sobreOculto(x);
  const previos = v160() && (x.tipo === 'sol' || x.frecuencia === 'unica') ? docs.filter((a) => TIPOS_COMPROBANTE.includes(a.tipo_doc) && !esXml(a.mime)) : [];
  const yaComp = previos.length > 0, pideYa = !!x.pide_comprobante && !yaComp && !ent;
  const pideFirma = v1180() && (x.tipo === 'rec' || (v1200() && x.tipo === 'sol')) && !!x.pide_firma && !ent; 
  
  
  const tope = v1130() && +x.presupuesto > 0 ? +x.presupuesto : 0;
  const conFondo = v1130() && !sobre && !ent && !!(S.cat.efectivo && S.cat.efectivo.tiene);
  
  const edPago = v1170() && (x.tipo === 'rec' || (v1200() && x.tipo === 'sol')) ? String(x.efectivo_de || '') : ''; 
  const ct = conTarea(x); 
  modal({
    title: x.nominaB ? `${ent ? 'Marcar el pago a' : 'Pagar a'} ${x.nominaNombre || 'esta persona'}` : sobre ? 'Registrar entrega' : ct ? 'Hecha y pagada' : 'Registrar pago',
    body: `<p class="pg-t"><b>${esc(x.concepto)}</b><br><small class="muted">${esc([nomArea(x.area_id), nomCat(x.categoria_id), nomProv(x.proveedor_id)].filter(Boolean).join(' · '))}</small></p>
      ${x.notas ? `<p class="hint" style="margin:0 0 12px">Indicaciones: ${esc(x.notas)}</p>` : ''}
      ${ent ? `<p class="tope-n" data-ent>${ic('check')}<span>Sale de lo que ya le transferiste a <b>${esc(dispDe(x) ? dispDe(x).nombre : '')}</b>.</span></p>` : dispDe(x) ? `<p class="hint" data-disp-ojo style="margin:0 0 12px;color:var(--warn)">Este pago lo dispersa ${esc(dispDe(x).nombre)}. Regístralo aquí solo si lo pagaste tú.</p>` : ''}
      ${listaResumen(x)}
      ${tope ? `<p class="tope-n" data-tope>${ic('billete')}<span>Presupuesto: hasta <b>${esc(money(tope, 'MXN'))}</b>. Anota cuánto fue o toma la foto del ticket y se llena solo.</span></p>` : ''}
      ${montoPend(x) ? '<p class="hint" data-pc-nota style="margin:0 0 12px;color:var(--warn)">El monto de esta vez no está puesto: lo que escribas aquí queda como el monto de este pago.</p>' : ''}
      ${rbEncTxt(x) ? `<p class="hint" data-rb-nota style="margin:0 0 12px">${esc(rbEncTxt(x))}: al registrarlo queda en «Por cobrar».${x.tipo === 'rec' && !x.nominaB && puedePonerMonto(x) ? ' <button type="button" class="link" data-rb-parte>Me reembolsan solo una parte</button>' : ''}</p>` : ''}
      ${pago && !ent ? `<details class="more pay-mas"><summary>${ic('copy')}<span>Datos para pagar${resumenCorto(pago) ? ' · ' + esc(resumenCorto(pago)) : ''}</span></summary>${bloquePago(pago, x, true)}</details>` : ''}
      ${docs.length ? `<div class="chips-row" style="margin-bottom:12px">${docs.map((a) => `<button type="button" class="fchip" data-doc="${esc(a.id)}">${ic('file')}${esc(a.tipo_doc)}</button>`).join('')}</div>` : ''}
      ${sobre ? `<p class="sobre-n" data-sobre-nota>${ic('eyeoff')}Sobre cerrado</p><p class="hint" style="margin:0 0 14px">No hay que escribir el monto: solo confirma que ya lo entregaste.</p>`
        : `<label class="fld"><span>${ent ? '¿Cuánto pagó? *' : '¿Cuánto pagaste? *'}</span><div class="money-in"><input name="monto" inputmode="decimal" placeholder="0.00" value="${tope ? '' : esc(fmtMonto(x.monto))}"><select name="moneda" disabled><option>${esc(x.moneda || 'MXN')}</option></select></div></label>
          <p class="hint" data-tk-monto role="status" hidden></p><p class="hint tope-mas" data-tope-mas role="status" hidden></p>`}
      <div class="grid2 stack"><label class="fld"><span>${sobre ? '¿Cómo lo entregaste?' : ent ? '¿Cómo salió el dinero?' : '¿Cómo lo pagaste?'}</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((t) => ({ value: t, label: t })), (ent && ent.tipo_pago) || x.tipo_pago, '—')}</select></label>
        <label class="fld"><span>Fecha</span><input type="date" name="fecha" value="${today()}"></label></div>
      ${!conFondo ? '' : edPago ? `<p class="hint" data-fondo data-fondo-nota hidden style="margin:-6px 0 14px">${ic('billete')} ${edPago === 'fondo' ? 'Sale del efectivo que te dieron: se descuenta de tu efectivo.' : 'Este efectivo te lo dan aparte: no se descuenta de tu efectivo.'}</p>`
        : `<label class="chk" data-fondo hidden><input type="checkbox" name="del_fondo" checked><span><b>Con el efectivo que me dieron</b><small>Se descuenta de tu efectivo</small></span></label>`}
      <div class="fld"><span data-comp-lbl>Comprobante ${yaComp ? '(ya viene adjunto)' : pideYa ? '(obligatorio)' : '(si lo tienes)'}</span>
        ${yaComp ? `<p class="ya-comp" data-ya-comp>${ic('check')}<span>Ya está adjunto: ${esc(previos.map((a) => a.tipo_doc).join(', '))}. No hace falta subirlo otra vez; si tienes otro, puedes agregarlo.</span></p>` : ''}
        <div id="pgFiles"></div>
        <div class="row-btns"><button type="button" class="btn sm" data-f="scan">${ic('camera')}Tomar foto</button><button type="button" class="btn sm" data-f="file">${ic('upload')}Subir archivo</button><button type="button" class="btn sm" data-f="firma" hidden>${ic('firma')}Firma de recibido</button></div>
        <p class="hint" data-firma-hint hidden>En efectivo, pide a quien recibe que firme en tu celular: queda como comprobante.</p></div>
      <label class="fld"><span data-nota-lbl>Nota (opcional)</span><input name="notas" maxlength="300" placeholder="${ct ? 'Cómo quedó, algo que deba saberse…' : 'Algo que deba saberse de este pago'}"></label>
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: sobre ? 'Ya lo entregué' : ct ? 'Hecha y pagada' : ent ? (x.nominaB ? 'Ya le pagó' : 'Ya lo pagó') : 'Ya lo pagué', cls: 'primary', onClick: async (el) => {
      const v = (k) => { const c = $(`[name=${k}]`, el); return c ? c.value.trim() : ''; };
      const monto = sobre ? 0 : parseMonto(v('monto'));
      if (!sobre && !(monto > 0)) throw new Error(ent ? 'Escribe cuánto pagó' : 'Escribe cuánto pagaste');
      if (tope && monto > tope && !v('notas')) { $('[name=notas]', el).focus(); throw new Error(`Fueron ${money(monto - tope, 'MXN')} más del presupuesto: agrega una nota para ajustarlo la próxima vez.`); }
      const delFondo = conFondo && esEfectivo(v('tipo_pago')) && !!$('[name=del_fondo]', el) && $('[name=del_fondo]', el).checked;
      if (pideFirma && esEfectivo(v('tipo_pago')) && !files.some((f) => f.firma)) throw new Error('Falta la firma de quien recibe: toca «Firma de recibido».');
      if (pideYa && !files.length) throw new Error('Este pago pide comprobante: toma la foto del ticket o sube la captura.');
      
      const firma = files.find((f) => f.firma) || null;
      const mo = momentoPago({ concepto: x.concepto, monto, moneda: x.moneda || 'MXN', sobre, area_id: x.area_id, proveedor: nomProv(x.proveedor_id), tipo_pago: v('tipo_pago'), firma });
      let r;
      try {
        const pp = { tipo: x.tipo, id: x.id, monto, fecha: v('fecha'), tipo_pago: v('tipo_pago'), notas: v('notas'), archivos: [] };
        if (delFondo) pp.del_fondo = true;
        if (x.nominaB) { pp.b = x.nominaB; delete pp.tipo; } 
        r = await apiGuarda(x.nominaB ? 'nomina.pagar' : 'pagos.pagar', pp, { archivos: files.slice(0, 5), juntos: Math.min(5, files.length),
          rev: { pend: x.nominaB ? { tipo: x.tipo, id: x.id, b: x.nominaB } : { tipo: x.tipo, id: x.id, fecha: x.fecha || '' } },
          resumen: { clase: sobre ? 'Entrega' : 'Pago', concepto: x.concepto, monto, moneda: x.moneda || 'MXN', area_id: x.area_id, fecha: v('fecha'), quien: nomProv(x.proveedor_id), forma: v('tipo_pago') } });
      } catch (e) { mo.fallo(); throw e; }
      S.recs = null;
      if (r.local) {
        mo.guardado();
        mo.alCerrar(() => { files.forEach((f) => { if (f.url) URL.revokeObjectURL(f.url); }); });
        if (x.alNominar) x.alNominar({}); else router();
        return;
      }
      if (x.nominaB) {
        
        const faltan = (r.nomina || []).filter((q) => !q.estado).length;
        mo.ok(r, (r.recurrente ? `Listo, ya se le pagó a todos${r.recurrente.proxima ? '. La siguiente nómina es el ' + fdate(r.recurrente.proxima) : ''}` : `Listo. ${faltan === 1 ? 'Falta 1 persona' : faltan ? `Faltan ${faltan} personas` : 'Quedó registrado'}`)
          + (r.efectivo ? `. ${fondoTxt(r.efectivo.saldo)}` : ''));
        mo.alCerrar(() => { files.forEach((f) => { if (f.url) URL.revokeObjectURL(f.url); }); });
        if (r.gasto) RECUERDA.poner('cg_fprev', r.gasto.id, x.fecha);
        ofrecerDia(mo, x, r, v('fecha'));
        if (x.alNominar) x.alNominar(r);
        return;
      }
      mo.ok(r, (r.recurrente && r.recurrente.proxima ? `Listo. El siguiente es el ${fdate(r.recurrente.proxima)}${r.recurrente.por_confirmar ? ', con monto por confirmar' : ''}` : (sobre ? 'Listo, quedó registrada la entrega' : ct ? 'Listo, quedó hecha y pagada' : 'Listo, quedó registrado')) + (rbEncOn() && r.heredado ? `. Queda por cobrar a ${r.heredado.nombre}` : '')
        + (r.efectivo ? `. ${fondoTxt(r.efectivo.saldo)}` : ''));
      if (r.gasto && x.tipo === 'rec') { RECUERDA.poner('cg_fprev', r.gasto.id, x.fecha); ofrecerDia(mo, x, r, v('fecha'), () => router()); }
      mo.alCerrar(() => {
        files.forEach((f) => { if (f.url) URL.revokeObjectURL(f.url); });
        if (r.avisar && can('admin')) avisarGasto(r.gasto.id);
      });
      router();
    } }],
    onMount: (el, cerrar) => {
      const bp = $('[data-rb-parte]', el); if (bp) bp.addEventListener('click', () => { cerrar(); modalMonto(x, modalPagar); });
      const fm = $('[name=monto]', el);
      if (fm) {
        fm.addEventListener('focus', () => fm.select());
        fm.addEventListener('blur', () => { const n = parseMonto(fm.value); fm.value = n ? fmtMonto(n) : ''; });
      }
      const pintar = () => {
        $('#pgFiles', el).innerHTML = files.map((f, i) => `<div class="att"><div class="th">${f.url ? `<img src="${f.url}" alt="">` : f.mime === 'text/xml' ? 'XML' : 'PDF'}</div><div class="meta"><b>${esc(f.name)}</b><small>${kb(f.file.size)} · ${esc(f.tipo_doc)}</small></div><button type="button" class="icon-btn" data-quitar="${i}" aria-label="Quitar">${ic('x')}</button></div>`).join('');
        $$('[data-quitar]', el).forEach((b) => b.addEventListener('click', () => { files.splice(+b.dataset.quitar, 1); pintar(); }));
      };
      $$('[data-f]', el).forEach((b) => b.addEventListener('click', async () => {
        const r = b.dataset.f === 'firma' ? await firmaRecibido({ concepto: x.concepto, monto: sobre ? 0 : parseMonto($('[name=monto]', el) ? $('[name=monto]', el).value : 0), moneda: x.moneda })
          : b.dataset.f === 'scan' ? await escanear() : await elegirArchivos();
        (Array.isArray(r) ? r : r ? [r] : []).forEach((f) => files.push(f));
        $('.err', el).textContent = '';
        pintar();
        
        const fmL = $('[name=monto]', el), nuevo = (Array.isArray(r) ? r : r ? [r] : []).find((f) => f && (f.mime === 'application/pdf' || /^image\x2F/.test(f.mime || '')));
        if (v1130() && v1100() && !sobre && fmL && !parseMonto(fmL.value) && nuevo && b.dataset.f !== 'firma') {
          const tkm = $('[data-tk-monto]', el);
          tkm.hidden = false; tkm.innerHTML = '<span class="spin"></span> Leyendo el ticket…';
          try {
            const lt = await tkLeer(nuevo, x.area_id);
            if (lt && lt.monto > 0 && !parseMonto(fmL.value)) {
              fmL.value = fmtMonto(lt.monto); fmL.dispatchEvent(new Event('ticket'));
              tkm.textContent = `Leí ${money(lt.monto, 'MXN')} del ticket. Revísalo antes de guardar.`;
            } else tkm.textContent = 'No pude leer el total del ticket: escríbelo.';
          } catch (e) { tkm.textContent = sinSenal() ? 'Sin señal no se puede leer el ticket: escribe el total.' : 'No pude leer el ticket: escribe el total.'; }
        }
      }));
      
      
      const compLbl = $('[data-comp-lbl]', el), compTxt = compLbl.textContent, bFirma = $('[data-f=firma]', el);
      if (pideFirma) { bFirma.classList.add('primary'); bFirma.parentNode.prepend(bFirma); }
      const tpSel = $('[name=tipo_pago]', el), verFirma = () => {
        const ef = esEfectivo(tpSel.value); bFirma.hidden = !ef; $('[data-firma-hint]', el).hidden = !ef;
        if (pideFirma) compLbl.textContent = ef ? 'Firma de quien recibe (obligatoria)' : compTxt;
      };
      tpSel.addEventListener('change', verFirma); verFirma();
      
      const cf = $('[data-fondo]', el);
      if (cf) { const verFondo = () => { cf.hidden = !esEfectivo(tpSel.value); }; tpSel.addEventListener('change', verFondo); verFondo(); }
      
      const fmT = $('[name=monto]', el), mas = $('[data-tope-mas]', el);
      if (tope && fmT && mas) {
        const verTope = () => {
          const m = parseMonto(fmT.value), sobra = m - tope;
          mas.hidden = !(m > 0);
          mas.classList.toggle('pasa', sobra > 0);
          mas.textContent = sobra > 0 ? `Fueron ${money(sobra, 'MXN')} más del presupuesto: agrega una nota para ajustarlo la próxima vez.` : m > 0 ? `Quedan ${money(-sobra, 'MXN')} del presupuesto.` : '';
          $('[data-nota-lbl]', el).textContent = sobra > 0 ? 'Nota (para ajustar el presupuesto) *' : 'Nota (opcional)';
        };
        fmT.addEventListener('input', verTope); fmT.addEventListener('blur', verTope); fmT.addEventListener('ticket', verTope);
      }
      $$('[data-doc]', el).forEach((b) => b.addEventListener('click', () => verArchivo(docs.find((a) => a.id === b.dataset.doc), null)));
    }
  });
}

function listaResumen(x) {
  const l = v1110() && Array.isArray(x.lista) ? vaLista(x.lista) : [];
  if (!l.length) return '';
  const ok = l.filter((i) => i.estado === 'ok').length, no = l.filter((i) => i.estado === 'no'), sin = l.length - ok - no.length;
  return `<p class="hint lst-sum" style="margin:0 0 12px">${ic('carrito')}<span>Lista: ${ok} de ${l.length} comprados${no.length ? `. No había: ${esc(no.map((i) => i.nombre).join(', '))}; se anota solo` : ''}${sin ? `. <b>${plural(sin, 'producto')} sin marcar</b>` : ''}.</span></p>`;
}


const vibrar = (p) => { try { if (navigator.vibrate && !matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate(p); } catch (e) {  } };

function momentoPago(info) {
  const w = document.createElement('div');
  w.className = 'momento'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'moT');
  const sello = info.sobre ? 'Entregado' : 'Pagado';
  w.innerHTML = `<div class="mo-c">
    <div class="mo-sello" aria-hidden="true"><span>${sello}</span></div>
    <p class="mo-monto" id="moT">${info.sobre ? 'Sobre cerrado' : esc(money(info.monto, info.moneda))}</p>
    <p class="mo-con">${esc(info.concepto)}</p>
    <p class="mo-meta">${esc([nomArea(info.area_id), info.proveedor].filter(Boolean).join(' · '))}</p>
    <p class="mo-est" aria-live="polite"><span class="spin"></span><span>${info.sobre ? 'Registrando la entrega…' : 'Registrando el pago…'}</span></p>
    <div class="mo-acc" hidden><button type="button" class="btn" data-mo-recibo>${ic('share')}Enviar recibo</button><button type="button" class="btn primary" data-mo-listo>Listo</button></div>
  </div>`;
  document.body.appendChild(w);
  let alCerrar = null, gasto = null;
  const cerrar = () => { w.remove(); document.removeEventListener('keydown', esc_); if (alCerrar) alCerrar(); };
  const esc_ = (ev) => { if (ev.key === 'Escape' && w.classList.contains('ok')) { ev.preventDefault(); cerrar(); } };
  document.addEventListener('keydown', esc_);
  $('[data-mo-listo]', w).addEventListener('click', cerrar);
  $('[data-mo-recibo]', w).addEventListener('click', async (ev) => {
    const b = ev.currentTarget; b.disabled = true;
    try { await compartirRecibo(Object.assign({}, info, { gasto })); } catch (e) { if (e && e.name !== 'AbortError') toast(e.message || 'No se pudo armar el recibo', 'err'); }
    finally { b.disabled = false; }
  });
  return {
    ok(r, nota) {
      gasto = r && r.gasto ? r.gasto : null;
      w.classList.add('ok');
      $('.mo-est', w).innerHTML = `${ic('check')}<span></span>`;
      $('.mo-est span', w).textContent = nota || (info.sobre ? 'Listo, quedó registrada la entrega' : 'Listo, quedó registrado');
      $('.mo-acc', w).hidden = false;
      sonar('pago');
      vibrar([18, 50, 26]); 
      $('[data-mo-listo]', w).focus();
    },
    // Una decisión más antes de cerrar. hacer() devuelve lo que se dice al terminar; si falla, se explica y todo queda como estaba.
    opcion(texto, boton, hacer) {
      const c = document.createElement('div');
      c.className = 'mo-op';
      c.innerHTML = `<p>${esc(texto)}</p><button type="button" class="btn block">${esc(boton)}</button>`;
      $('.mo-acc', w).before(c);
      $('button', c).addEventListener('click', async (ev) => {
        const b = ev.currentTarget; b.disabled = true; b.innerHTML = '<span class="spin"></span> Guardando…';
        try { $('.mo-est span', w).textContent = await hacer(); c.remove(); $('[data-mo-listo]', w).focus(); }
        catch (e) { cerrar(); toast(`El pago sí quedó registrado, pero no se cambió la fecha. ${e.message}`, 'err'); }
      });
    },
    // Sin señal: todavía no está pagado para los demás, así que no lleva el sello de «Pagado» ni recibo.
    guardado() {
      w.classList.add('ok', 'local');
      $('.mo-sello span', w).textContent = 'Por enviar';
      $('.mo-est', w).innerHTML = `${ic('nube')}<span></span>`;
      $('.mo-est span', w).textContent = GUARDADO_LOCAL;
      $('[data-mo-recibo]', w).hidden = true; $('.mo-acc', w).hidden = false;
      sonar('listo');
      $('[data-mo-listo]', w).focus();
    },
    fallo() { w.remove(); document.removeEventListener('keydown', esc_); },
    alCerrar(fn) { alCerrar = fn; },
    el: w,
  };
}

async function reciboPng(info) {
  try { await Promise.all(['400', '500', '700'].map((p) => document.fonts.load(`${p} 20px Montserrat`))); } catch (e) {  }
  const W = 1080, P = 72, firmaImg = info.firma ? await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = info.firma.url; }) : null;
  const area = S.M.area[info.area_id] || {}, logoImg = area.logo ? await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = area.logo; }) : null;
  
  const g = info.gasto || {}, cuando = info.cuando === undefined ? new Date() : info.cuando;
  const filas = [
    ['Fecha', fdate(g.fecha || today()) + (cuando ? ' · ' + cuando.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : '')],
    info.proveedor ? ['Para', info.proveedor] : null,
    info.tipo_pago ? [info.sobre ? 'Forma de entrega' : 'Forma de pago', info.tipo_pago] : null,
    [info.sobre ? 'Entregó' : 'Pagó', info.pago || primerNom(S.user.nombre) || S.user.usuario],
    g.id ? ['Folio', String(g.id)] : null,
  ].filter(Boolean);
  const c = document.createElement('canvas'); c.width = W; c.height = 10;
  let x = c.getContext('2d');
  const F = (p, t) => `${p} ${t}px Montserrat, system-ui, sans-serif`;
  
  x.font = F('500', 36);
  const palabras = String(info.concepto || '').split(/\s+/); let lin = '', lineas = [];
  palabras.forEach((p) => { const t = lin ? lin + ' ' + p : p; if (x.measureText(t).width > W - 2 * P - 16 && lin) { lineas.push(lin); lin = p; } else lin = t; });
  if (lin) lineas.push(lin);
  const nLin = Math.min(2, lineas.length);
  const H = Math.max(1120, 130 + 190 + 70 + nLin * 48 + 40 + 70 + filas.length * 70 + (firmaImg ? 310 : 0) + 160);
  c.height = H; x = c.getContext('2d');
  const VERDE = '#1f5546', TINTA = '#1d2622', SUAVE = '#5d6b65';
  x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect ? x.roundRect(40, 40, W - 80, H - 80, 36) : x.rect(40, 40, W - 80, H - 80); x.fill();
  let y = 130;
  if (logoImg) { const s = 96 / Math.max(logoImg.width, logoImg.height); x.drawImage(logoImg, P + 8, y - 70, logoImg.width * s, logoImg.height * s); }
  x.fillStyle = TINTA; x.font = F('700', 34); x.textAlign = 'left';
  x.fillText(String(area.nombre || 'ARCAPAY'), P + 8 + (logoImg ? 120 : 0), y);
  x.fillStyle = SUAVE; x.font = F('500', 26); x.fillText('Comprobante de pago', P + 8 + (logoImg ? 120 : 0), y + 40);
  
  const sello = info.sobre ? 'ENTREGADO' : 'PAGADO';
  x.font = F('700', 46);
  const sw = Math.ceil(x.measureText(sello).width) + 76; 
  x.save(); x.translate(W - P - 14 - sw / 2, y + 10); x.rotate(-0.14);
  x.strokeStyle = VERDE; x.lineWidth = 7; x.beginPath(); x.roundRect ? x.roundRect(-sw / 2, -52, sw, 104, 16) : x.rect(-sw / 2, -52, sw, 104); x.stroke();
  x.fillStyle = VERDE; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sello, 0, 2);
  x.restore(); x.textBaseline = 'alphabetic';
  y += 190;
  x.textAlign = 'left'; x.fillStyle = TINTA;
  if (info.sobre) { x.font = F('700', 64); x.fillText('Sobre cerrado', P + 8, y); }
  else { x.font = F('700', 96); x.fillText(money(info.monto, info.moneda), P + 8, y); }
  y += 70;
  x.font = F('500', 36); x.fillStyle = TINTA;
  lineas.slice(0, 2).forEach((l, i) => { x.fillText(i === 1 && lineas.length > 2 ? l + '…' : l, P + 8, y + i * 48); });
  y += nLin * 48 + 40;
  x.strokeStyle = '#e4e0d6'; x.lineWidth = 2; x.beginPath(); x.moveTo(P + 8, y); x.lineTo(W - P - 8, y); x.stroke();
  y += 70;
  filas.forEach(([k, v]) => {
    x.font = F('500', 28); x.fillStyle = SUAVE; x.fillText(k, P + 8, y);
    x.font = F('500', 32); x.fillStyle = TINTA; x.textAlign = 'right'; x.fillText(String(v).slice(0, 44), W - P - 8, y); x.textAlign = 'left';
    y += 70;
  });
  if (firmaImg) {
    y += 10;
    x.font = F('500', 28); x.fillStyle = SUAVE; x.fillText('Recibió' + (info.firma.firma ? ': ' + info.firma.firma : ''), P + 8, y);
    const s = Math.min((W - 2 * P - 16) / firmaImg.width, 240 / firmaImg.height);
    x.drawImage(firmaImg, P + 8, y + 24, firmaImg.width * s, firmaImg.height * s);
    y += 300;
  }
  x.font = F('400', 24); x.fillStyle = SUAVE; x.textAlign = 'center';
  x.fillText('Generado con ARCAPAY', W / 2, H - 92);
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  return new File([blob], `Comprobante ${g.fecha || today()}.png`, { type: 'image/png' });
}

async function reciboDeGasto(g, archivos) {
  const fa = (archivos || []).find((a) => a.tipo_doc === 'Firma de recibido' && /^image\x2F/.test(a.mime || ''));
  let firma = null;
  if (fa) {
    try { const d = await api('files.get', { id: fa.id }); firma = { url: URL.createObjectURL(b64Blob(d.data, d.mime)), firma: '' }; } catch (e) { firma = null; }
  }
  const t = g.creado ? new Date(String(g.creado).replace(' ', 'T')) : null;
  try {
    return await reciboPng({ concepto: g.concepto, monto: g.monto, moneda: g.moneda || 'MXN', sobre: sobreOculto(g), area_id: g.area_id, proveedor: nomProv(g.proveedor_id),
      tipo_pago: g.tipo_pago, firma, gasto: g, pago: primerNom(nomUser(g.creado_por)) || '', cuando: t && !isNaN(t) ? t : null });
  } finally { if (firma) URL.revokeObjectURL(firma.url); }
}
async function compartirRecibo(info) {
  const f = await reciboPng(info);
  if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Recibo de pago' }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  toast('Recibo descargado');
}
