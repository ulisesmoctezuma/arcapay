/* ARCAPAY: Detalle de un gasto, filtros y visor de archivos. */
'use strict';
trozo('detalle', '1.32.0');
const v1240 = () => !!S.cat && +(S.cat.api || 0) >= 24;
function siguienteSinValidar(id) {
  const xs = [...VAL.items.values()], i = xs.findIndex((g) => String(g.id) === String(id));
  if (i < 0) return null;
  return xs.slice(i + 1).concat(xs.slice(0, i)).find(validable) || null;
}
function modalFiltros(f) {
  const per = f.mes ? 'mes:' + f.mes : mesesF(f).length ? 'meses:' + mesesF(f).join(',') : (f.periodo || '');
  const perOpts = [{ value: '', label: 'Todo' }, { value: 'mes', label: 'Este mes' }, { value: 'mesant', label: 'Mes anterior' }, { value: 'anio', label: 'Este año' }, { value: 'rango', label: 'Elegir fechas…' }];
  if (f.mes) perOpts.push({ value: per, label: mesLabel(f.mes) });
  else if (mesesF(f).length) perOpts.push({ value: per, label: perTxt(mesesF(f)) });
  const users = S.cat.usuarios.map((u) => ({ value: u.id, label: u.nombre }));
  const m = modal({
    title: 'Filtros', body: `
      <label class="fld"><span>Periodo</span><select name="periodo">${opts(perOpts, per)}</select></label>
      <div class="grid2" id="frango" ${f.periodo === 'rango' ? '' : 'hidden'}><label class="fld"><span>Desde</span><input type="date" name="desde" value="${esc(f.desde || '')}"></label><label class="fld"><span>Hasta</span><input type="date" name="hasta" value="${esc(f.hasta || '')}"></label></div>
      <label class="fld"><span>Área</span><select name="area_id">${opts(S.cat.areas.map((a) => ({ value: a.id, label: a.nombre })), f.area_id, 'Todas')}</select></label>
      <label class="fld"><span>Proveedor</span><select name="proveedor_id">${opts(S.cat.proveedores.map((p) => ({ value: p.id, label: p.nombre })).sort((a, b) => a.label.localeCompare(b.label)), f.proveedor_id, 'Todos')}</select></label>
      <div class="grid2 stack"><label class="fld"><span>Estatus</span><select name="estatus">${opts(S.cat.estatus.map((x) => ({ value: x, label: x })), f.estatus, 'Todos')}</select></label>
      <label class="fld"><span>Forma de pago</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((x) => ({ value: x, label: x })), f.tipo_pago, 'Todas')}</select></label></div>
      <div class="grid2 stack"><label class="fld"><span>Tipo de pago</span><select name="categoria_id">${opts(S.cat.categorias.map((c) => ({ value: c.id, label: c.nombre })).sort((a, b) => a.label.localeCompare(b.label)), f.categoria_id, 'Todos')}</select></label>
      <label class="fld"><span>Cuenta</span><select name="cuenta_id">${opts(S.cat.cuentas.map((c) => ({ value: c.id, label: ctaLabel(c) })), f.cuenta_id, 'Todas')}</select></label></div>
      <div class="grid2 stack"><label class="fld"><span>Validación</span><select name="validado">${opts([{ value: 'si', label: 'Validados' }, { value: 'no', label: 'Sin validar' }], f.validado, 'Todos')}</select></label>
      <label class="fld"><span>Capturado por</span><select name="creado_por">${opts([{ value: 'yo', label: 'Yo' }].concat(users), f.creado_por, 'Cualquiera')}</select></label></div>
      ${cobrarOn() ? `<div class="grid2 stack"><label class="fld"><span>Reembolso</span><select name="rb">${opts([{ value: 'si', label: 'Me lo reembolsan (todos)' }, { value: 'pend', label: 'Por cobrar' }, { value: 'cob', label: 'Ya cobrados' }], f.rb, 'Todos')}</select></label>
      <label class="fld"><span>Quién reembolsa</span><select name="cobrar_a">${opts(S.cat.contactos.map((x) => ({ value: x.id, label: x.nombre })).sort((a, b) => a.label.localeCompare(b.label)), f.cobrar_a, 'Cualquiera')}</select></label></div>` : ''}
      <label class="chk"><input type="checkbox" name="sin" ${f.sin ? 'checked' : ''}><span>Solo pagos sin comprobante</span></label>
      ${can('admin') && v15() ? `<label class="chk"><input type="checkbox" name="sincta" ${f.sincta ? 'checked' : ''}><span>Solo pagos sin cuenta indicada</span></label>` : ''}`,
    actions: [{ label: 'Limpiar', cls: 'ghost', onClick: () => go('#/gastos' + (f.q ? '?q=' + encodeURIComponent(f.q) : '')) }, '|',
      { label: 'Aplicar', cls: 'primary', onClick: (el) => {
        const n = { q: f.q };
        const v = (k) => $(`[name=${k}]`, el).value;
        const pv = v('periodo');
        if (pv.startsWith('mes:')) n.mes = pv.slice(4);
        else if (pv.startsWith('meses:')) n.meses = pv.slice(6);
        else if (pv) { n.periodo = pv; if (pv === 'rango') { n.desde = v('desde'); n.hasta = v('hasta'); } }
        ['area_id', 'proveedor_id', 'estatus', 'tipo_pago', 'categoria_id', 'cuenta_id', 'validado', 'creado_por'].forEach((k) => { if (v(k)) n[k] = v(k); });
        ['rb', 'cobrar_a'].forEach((k) => { const x = $(`[name=${k}]`, el); if (x && x.value) n[k] = x.value; });
        if ($('[name=sin]', el).checked) n.sin = '1';
        if ($('[name=sincta]', el) && $('[name=sincta]', el).checked) n.sincta = '1';
        go('#/gastos' + qsDe(n));
      } }],
    onMount: (el) => { $('[name=periodo]', el).addEventListener('change', (ev) => { $('#frango', el).hidden = ev.target.value !== 'rango'; }); }
  });
  return m;
}


function listaGastoCard(l) {
  const grupos = [
    { e: 'ok', t: 'Comprado', cls: 'g-ok', icon: 'check' },
    { e: 'no', t: 'No había', cls: 'g-no', icon: 'x' },
    { e: '', t: 'Sin marcar', cls: 'g-sin', icon: 'minus' }
  ].map((x) => Object.assign(x, { items: l.filter((i) => (i.estado || '') === x.e) })).filter((x) => x.items.length);
  const ok = l.filter((i) => i.estado === 'ok').length;
  const res = [`Compró ${ok} de ${l.length}`].concat(grupos.filter((x) => x.e !== 'ok').map((x) => `${x.t.toLowerCase()}: ${x.items.length}`)).join(' · ');
  const fila = (i, x) => `<li class="${x.cls}">${ic(x.icon)}<b>${esc(i.nombre)}</b><small>${esc(cantTxt(i.c, i.u))}</small></li>`;
  return `<section class="card" id="lsCard">
      <div class="card-h"><h3>Lista de compras</h3><span class="tag ${ok === l.length ? 'ok' : 'warn'}">${ok} de ${l.length}</span></div>
      <p class="hint" style="margin:0 0 4px" data-ls-res>${esc(res)}.</p>
      ${grupos.map((x) => `${grupos.length > 1 ? `<h4 class="lst-gh">${x.t} (${x.items.length})</h4>` : ''}<ul class="lst-g" data-ls="${x.e || 'sin'}">${x.items.map((i) => fila(i, x)).join('')}</ul>`).join('')}
    </section>`;
}

const fechaMas = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return ymdOf(d); };
/* Un pago registrado en el pendiente equivocado: se separa (o se elimina) y el pendiente vuelve a su fecha. */
async function modalDeshacer(g, rec0) {
  const b = busy('Abriendo…');
  let rec, otros;
  try {
    const [x, l] = await Promise.all([api('rec.get', { id: rec0.id }), api('gastos.list', { recurrente_id: rec0.id, limit: 60, offset: 0 })]);
    rec = Object.assign({}, rec0, x.rec); otros = (l.items || []).filter((y) => y.id !== g.id);
  } finally { b.close(); }
  const nom = esNomina(rec) ? rec.nomina || [] : [], mio = nom.find((p) => p.g === g.id && p.estado === 'pagado');
  // Si después de este ya se pagó otra vez, la fecha del pendiente ya no depende de este pago.
  const lim = nom.length ? fechaMas(g.fecha, rec.frecuencia === 'semanal' ? 3 : 7) : g.fecha;
  const despues = !mio && (otros.some((y) => y.fecha > lim || (!nom.length && y.fecha === g.fecha && String(y.creado || '') > String(g.creado || ''))) || nom.some((p) => p.estado === 'pagado'));
  const mueve = !mio && !despues;
  const antes = !mueve ? '' : RECUERDA.leer('cg_fprev')[g.id] || (rec.frecuencia === 'unica' || !rec.proxima ? g.fecha : fechaPeriodo(rec.proxima, rec.frecuencia, -1) || g.fecha);
  const nota = mio ? `La nómina sigue en curso: ${mio.nombre} vuelve a quedar por pagar.` : `Después de este ya hay otro pago de «${rec.nombre}», así que su fecha no se mueve.`;
  modal({
    title: 'Deshacer pago',
    body: `<p class="pg-t"><b>${esc(g.concepto)}</b><br><small class="muted">${esc([sobreOculto(g) ? '' : money(g.monto, g.moneda), fdate(g.fecha), 'Registrado en «' + rec.nombre + '»'].filter(Boolean).join(' · '))}</small></p>
      <fieldset class="dh"><legend>¿Qué pasó?</legend>
        <label class="chk"><input type="radio" name="que" value="otra" checked><span><b>Sí se pagó, pero era otra cosa</b><small>Se queda en tus gastos y corriges qué fue.</small></span></label>
        ${can('admin') ? '<label class="chk"><input type="radio" name="que" value="error"><span><b>No se pagó, fue un error</b><small>Se elimina de tus gastos.</small></span></label>' : ''}</fieldset>
      ${mueve ? `<label class="fld"><span>«${esc(rec.nombre)}» regresa a pendientes para el</span><input type="date" name="fecha" value="${esc(antes)}"><small class="hint" data-dh-dia></small></label>
        ${nom.length > 1 ? '<p class="hint">Vuelven a salir todas las personas. A quien sí le pagaste, quítale la palomita de <b>Esta vez</b>.</p>' : ''}` : `<p class="hint">${esc(nota)}</p>`}
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Continuar', cls: 'primary', onClick: async (el) => {
      const fecha = mueve ? $('[name=fecha]', el).value : '';
      if (mueve && !fecha) { $('[name=fecha]', el).focus(); throw new Error('Pon la fecha a la que regresa'); }
      if ($('[name=que]:checked', el).value === 'otra') {
        S.separar = { gid: g.id, rec: rec.id, nombre: rec.nombre, fecha, nom: mio ? mio.b : '', quien: mio ? mio.nombre : '' };
        go(`#/gasto/${encodeURIComponent(g.id)}/editar?sep=1`);
        return;
      }
      if (mio) await quitarDeNomina(rec.id, mio.b, mio.nombre);
      await api('gastos.delete', { id: g.id });
      S.recs = null; RECUERDA.poner('cg_fprev', g.id, '');
      if (!fecha) toast('Pago eliminado');
      go('#/gastos', true);
      setTimeout(() => regresarPendiente(rec.id, rec.nombre, fecha), 300);
    } }],
    onMount: (el) => {
      const f = $('[name=fecha]', el), ok = $('.modal-f .btn.primary', el), dia = () => { $('[data-dh-dia]', el).textContent = f.value ? `Es ${fechaDia(f.value)}. Revisa que sea el día que tenía.` : ''; };
      if (f) { f.addEventListener('input', dia); dia(); }
      $$('[name=que]', el).forEach((c) => c.addEventListener('change', () => { ok.textContent = c.value === 'error' ? 'Eliminar pago' : 'Continuar'; }));
    }
  });
}
async function vGasto(params) {
  const ok = guard();
  const id = params[0];
  view('<div class="skel h120"></div><div class="skel h200"></div>');
  const r = await api('gastos.get', { id });
  if (!ok()) return;
  const g = r.gasto, prov = S.M.prov[g.proveedor_id], cta = S.M.cta[g.cuenta_id];
  const rec = g.recurrente_id ? await recPorId(g.recurrente_id) : null;
  if (!ok()) return;
  const fila = (k, v) => (v ? `<dt>${esc(k)}</dt><dd>${v}</dd>` : '');
  const iconoDe = (m) => (m === 'text/xml' ? 'code' : m === 'application/pdf' ? 'file' : 'image');
  const rb = cobrarOn() ? r.reembolso : null, mon = g.moneda || 'MXN';
  const av = r.aviso || null, ponCuenta = can('admin') && v15() && g.estatus === 'Pagado';
  const sig = can('admin') && g.estatus === 'Pagado' && !truthy(g.validado) ? siguienteSinValidar(g.id) : null;
  const avCard = av ? `<section class="card" id="avCard">
      <div class="card-h"><h3>Aviso</h3><span class="tag ${av.estado === 'pendiente' ? 'warn' : av.estado === 'enviado' ? 'ok' : ''}">${{ pendiente: 'Por enviar', enviado: 'Enviado', omitido: 'No se avisó' }[av.estado] || ''}</span></div>
      <p style="margin:0 0 12px">${av.estado === 'enviado' ? 'Ya le avisaste a' : 'Avísale a'} <b>${esc(av.contacto.nombre || 'la persona')}</b> ${av.estado === 'enviado' ? 'de este pago.' : 'que ya quedó este pago.'}</p>
      <div class="actions"><button class="btn sm ${av.estado === 'pendiente' ? 'primary' : ''}" id="bAvisar">${ic('send')}${av.estado === 'pendiente' ? 'Avisar por WhatsApp' : 'Volver a avisar'}</button></div>
    </section>` : '';
  const rbCard = rb ? `<section class="card" id="rbCard">
      <div class="card-h"><h3>Reembolso</h3><span class="tag ${rb.saldo > 0 ? 'warn' : 'ok'}">${rb.saldo > 0 ? 'Por cobrar' : 'Cobrado'}</span></div>
      <p style="margin:0">Te lo reembolsa <b>${esc(rb.deudor.nombre || 'alguien')}</b></p>
      <div class="rb-nums"><div><span>A reembolsar</span><b>${money(rb.por_cobrar, mon)}</b></div><div><span>Cobrado</span><b>${money(rb.cobrado, mon)}</b></div><div><span>Falta</span><b>${money(rb.saldo, mon)}</b></div></div>
      <div class="prog"><i style="width:${rb.por_cobrar > 0 ? Math.min(100, rb.cobrado / rb.por_cobrar * 100).toFixed(1) : 0}%"></i></div>
      ${rb.por_cobrar < +g.monto ? `<p class="hint" style="margin:0 0 10px">De ${money(g.monto, mon)}, ${money(+g.monto - rb.por_cobrar, mon)} cuentan como gasto tuyo.</p>` : ''}
      ${rb.cobros.length ? `<div class="list">${rb.cobros.map((c) => `<a class="gi" href="#" data-cobro="${esc(c.id)}">${ic('cobrar')}<div class="gi-main"><div class="gi-t">Te pagó el ${esc(fdate(c.fecha))}</div><div class="gi-s">${esc([c.tipo_pago, nomUser(c.creado_por) ? 'Registró ' + nomUser(c.creado_por) : ''].filter(Boolean).join(' · '))}</div></div><div class="gi-r"><div class="gi-m">${money(c.monto, mon)}</div></div></a>`).join('')}</div>` : ''}
      ${rb.puede_cobrar || rb.puede_condonar ? `<div class="actions" style="margin-top:12px">
        ${rb.puede_cobrar ? `<button class="btn sm primary" id="bCobrar">${ic('check')}Registrar cobro</button>` : ''}
        ${rb.puede_condonar ? `<button class="btn sm ghost" id="bCondonar">Ya no se cobrará</button>` : ''}</div>` : ''}
    </section>` : '';
  
  
  const cx = g.cxp_id && v160() && verTotales() ? (await cuentasPorPagar()).find((c) => c.id === g.cxp_id) || null : null;
  if (!ok()) return;
  const verCx = cx ? `<a class="link" href="#/porpagar?${esPrest(cx) ? 'ver=prestamos&' : cx.estado === 'Abierta' ? '' : 'ver=cerradas&'}abre=${encodeURIComponent(cx.id)}">${esPrest(cx) ? 'Ver el préstamo' : 'Ver la cuenta'}</a>` : '';
  const quedaCx = cx ? (cx.estado === 'Cerrada' ? 'Cerrada: lo que faltaba ya no se va a pagar.' : cx.saldo > 0 ? `${esPrest(cx) ? 'Debes' : 'Falta por pagar'} <b>${money(cx.saldo, cx.moneda)}</b>${!esPrest(cx) && cx.camino > 0 ? ` (${money(cx.camino, cx.moneda)} ya en camino)` : ''}.` : 'Ya quedó liquidada.') : '';
  
  const prCard = v170() && truthy(g.prestamo) ? `<section class="card" id="prCard">
      <div class="card-h"><h3>Abono a préstamo</h3>${verCx || (g.cxp_id ? `<a class="link" href="#/porpagar?ver=prestamos&abre=${encodeURIComponent(g.cxp_id)}">Ver el préstamo</a>` : '')}</div>
      ${cx ? `<p style="margin:0 0 10px" data-cx-falta><b>${esc(cx.concepto)}</b><br>${esPrest(cx) && cx.estado === 'Liquidada' ? 'Ya quedó liquidado.' : quedaCx}</p>` : ''}
      <div class="rb-nums"><div><span>Este pago</span><b>${money(g.monto, mon)}</b></div><div><span>A capital</span><b>${money(g.capital, mon)}</b></div><div><span>Intereses</span><b>${money(g.interes, mon)}</b></div></div>
      <p class="hint" style="margin:0">${+g.interes > 0 ? 'Solo los intereses cuentan como gasto; lo que va a capital es devolver lo que te prestaron.' : 'No cuenta como gasto: es devolver lo que te prestaron.'}${+g.interes > 0 && !truthy(g.interes_fijo) ? ' Los intereses se calcularon en proporción a lo pactado.' : ''}</p>
    </section>` : '';
  const deshace = !!rec && !esTarea(rec) && can('asistente') && g.puede_editar && g.estatus === 'Pagado' && !g.cxp_id;
  const cxCard = cx && !esPrest(cx) ? `<section class="card" id="cxCard">
      <div class="card-h"><h3>Anticipo o pago parcial</h3>${verCx}</div>
      <p style="margin:0 0 10px" data-cx-falta>Es parte de <b>${esc(cx.concepto)}</b>.<br>${quedaCx}</p>
      <div class="rb-nums"><div><span>Total</span><b>${money(cx.total, cx.moneda)}</b></div><div><span>Pagado</span><b>${money(cx.pagado, cx.moneda)}</b></div><div><span>Falta</span><b>${money(cx.saldo, cx.moneda)}</b></div></div>
      <div class="prog" style="margin-bottom:0"><i style="width:${cx.total > 0 ? Math.min(100, cx.pagado / cx.total * 100).toFixed(1) : 0}%"></i></div>
    </section>` : '';
  
  const lsCard = v1240() && Array.isArray(g.lista) && g.lista.length ? listaGastoCard(g.lista) : '';
  view(`<a class="back" href="${listaGastos()[0]}">${ic('chevL')}${listaGastos()[1]}</a>
    <div class="form-cols"><div>
    <section class="card">
      <p class="eyebrow eb-area">${marcaArea(g.area_id)}${esc(nomArea(g.area_id))} · ${esc(fdate(g.fecha))}</p>
      <h1 style="font-size:20px;margin:4px 0 6px">${esc(g.concepto)}</h1>
      ${sobreOculto(g) ? `<p class="sobre-n" data-sobre-nota>${ic('eyeoff')}Sobre cerrado</p>` : `<div class="det-amt">${money(g.monto, g.moneda)}</div>`}
      <div class="det-tags"><span class="tag ${g.estatus === 'Pagado' ? 'accent' : g.estatus === 'Pendiente' ? 'warn' : ''}">${esc(g.estatus)}</span>
        ${truthy(g.oculto) && verTotales() ? '<span class="tag">Sobre cerrado</span>' : ''}
        ${truthy(g.validado) ? `<span class="tag ok">Validado${g.validado_por ? ' por ' + esc(nomUser(g.validado_por)) : ''}</span>` : '<span class="tag">Sin validar</span>'}
        ${truthy(g.factura) ? '<span class="tag">Con factura</span>' : ''}</div>
      <div class="actions" style="margin-top:16px">
        ${can('admin') ? `<button class="btn sm ${!truthy(g.validado) && g.estatus === 'Pagado' && !sig ? 'primary' : ''}" id="bVal">${ic('check')}${truthy(g.validado) ? 'Quitar validación' : 'Validar'}</button>` : ''}
        ${sig ? `<button class="btn sm primary" id="bValSig">${ic('check')}Validar y seguir</button>` : ''}
        ${g.puede_editar ? `<a class="btn sm" href="#/gasto/${esc(g.id)}/editar">${ic('edit')}Editar</a>` : ''}
        ${can('asistente') && g.estatus === 'Pagado' ? `<button class="btn sm" id="bCompartir">${ic('share')}Compartir</button>` : ''}
        ${can('registrador') && !sobreOculto(g) ? `<a class="btn sm" href="#/gasto/nuevo?dup=${esc(g.id)}">${ic('dup')}Duplicar</a>` : ''}
        ${segurosOn() && can('admin') && !sobreOculto(g) ? `<button class="btn sm" id="bGarantia">${ic('garantia')}Garantía</button>` : ''}
        ${deshace ? `<button class="btn sm" id="bDeshacer">${ic('deshacer')}Deshacer pago</button>` : ''}
        ${can('admin') ? `<button class="btn sm ghost danger fin" id="bDel">${ic('trash')}Eliminar</button>` : ''}
      </div>
    </section>
    ${lsCard}${cxCard}${avCard}${rbCard}${prCard}</div>
    <section class="card">
      <dl class="kv">
        ${fila('Proveedor', prov ? `${esc(prov.nombre)}${prov.rfc ? `<br><small class="muted">${esc(prov.rfc)}</small>` : ''}` : '')}
        ${fila('Tipo de pago', esc(nomCat(g.categoria_id)))}
        ${fila('Forma de pago', esc(g.tipo_pago))}
        ${ponCuenta ? `<dt>Cuenta</dt><dd>${cta ? esc(ctaLabel(cta)) : '<span class="muted">Sin indicar</span>'} · <a href="#" class="link" id="lCta">${cta ? 'Cambiar' : 'Indicar'}</a></dd>` : fila('Cuenta', esc(ctaLabel(cta)))}
        ${fila('Referencia', esc(g.referencia))}
        ${fila('UUID', g.uuid ? `<small>${esc(g.uuid)}</small>` : '')}
        ${fila('Lo dispersó', r.entrega ? `${esc(r.entrega.nombre)}<br><small class="muted">Con la transferencia del ${esc(fdate(r.entrega.fecha))}</small>` : '')}
        ${fila('Pago por hacer', rec ? `${esc(rec.nombre)}${rec.activo ? `<br><small class="muted">Siguiente: ${esc(fdate(rec.proxima))}</small>` : ''}` : '')}
        ${fila('Notas', esc(g.notas).replace(/\n/g, '<br>'))}
        ${fila('Solicitud', g.solicitud_id ? `<a class="link" href="#/solicitud/${esc(g.solicitud_id)}">Ver la solicitud de pago</a>` : '')}
        ${fila('Capturó', `${esc(nomUser(g.creado_por))}<br><small class="muted">${esc(fdt(g.creado))}</small>`)}
        ${fila('Modificó', g.actualizado ? `${esc(nomUser(g.actualizado_por))}<br><small class="muted">${esc(g.actualizado)}</small>` : '')}
      </dl>
    </section></div>
    <section class="card">
      <div class="card-h"><h3>Comprobantes (${r.archivos.length})</h3></div>
      <div class="files">${r.archivos.map((a) => `<div class="ftile" data-ver="${esc(a.id)}">${ic(iconoDe(a.mime))}<b>${a.de_entrega ? 'Transferencia a quien dispersó' : esc(a.tipo_doc)}</b><small>${kb(a.bytes)} · ${esc(fdateS(String(a.creado).slice(0, 10)))}</small></div>`).join('')}</div>
      ${r.archivos.length ? '' : empty(g.estatus === 'Pagado' ? 'Falta el comprobante de este pago' : 'Sin documentos', 'clip')}
      ${can('registrador') ? `<div class="row-btns" style="margin-top:12px"><button class="btn" id="bScan">${ic('camera')}Escanear</button><button class="btn" id="bPick">${ic('upload')}Subir archivo</button></div>` : ''}
    </section>`);
  $$('[data-ver]').forEach((el) => el.addEventListener('click', () => verArchivo(r.archivos.find((a) => a.id === el.dataset.ver), g)));
  const subirYRecargar = async (list) => {
    if (!list || !list.length) return;
    const tipos = await elegirTipos(list, g);
    if (!tipos) return;
    const b = busy('Subiendo…');
    try { for (let i = 0; i < list.length; i++) { b.set(`Subiendo ${i + 1} de ${list.length}…`); await subirArchivo(g.id, list[i]); } toast('Comprobante agregado'); }
    catch (e) { toast(e.message, 'err'); } finally { b.close(); }
    router();
  };
  const bs = $('#bScan'); if (bs) bs.addEventListener('click', async () => { const p = await escanear(); if (p) subirYRecargar([p]); });
  const bp = $('#bPick'); if (bp) bp.addEventListener('click', async () => subirYRecargar(await elegirArchivos()));
  const bv = $('#bVal');
  if (bv) bv.addEventListener('click', async () => { bv.disabled = true; try { await api('gastos.validar', { id: g.id, validado: !truthy(g.validado) }); toast(truthy(g.validado) ? 'Validación retirada' : 'Validado'); router(); } catch (e) { toast(e.message, 'err'); bv.disabled = false; } });
  const bvs = $('#bValSig');
  if (bvs) bvs.addEventListener('click', async () => {
    bvs.disabled = true; if (bv) bv.disabled = true;
    try {
      await api('gastos.validar', { id: g.id, validado: true });
      const yo = VAL.items.get(String(g.id)); if (yo) yo.validado = true;
      const otro = siguienteSinValidar(g.id);
      toast(otro ? 'Validado. Sigue el siguiente' : 'Validado. Ya no quedan sin validar en la lista');
      go(otro ? '#/gasto/' + encodeURIComponent(otro.id) : '#/gastos?validado=no&estatus=Pagado');
    } catch (e) { toast(e.message, 'err'); bvs.disabled = false; if (bv) bv.disabled = false; }
  });
  const bdh = $('#bDeshacer'); if (bdh) bdh.addEventListener('click', async () => { bdh.disabled = true; try { await modalDeshacer(g, rec); } catch (e) { toast(e.message, 'err'); } finally { bdh.disabled = false; } });
  const bd = $('#bDel');
  if (bd) bd.addEventListener('click', async () => {
    if (!(await confirmar('Eliminar registro', `Se quitará "${g.concepto}" de los listados y reportes. Los comprobantes se conservan en tu Drive y la acción queda en la bitácora.`, 'Eliminar', true))) return;
    try { await api('gastos.delete', { id: g.id }); toast('Registro eliminado'); go('#/gastos', true); } catch (e) { toast(e.message, 'err'); }
  });
  const ba = $('#bAvisar'); if (ba) ba.addEventListener('click', () => modalAvisar({ gasto: g, archivos: r.archivos, aviso: av }));
  
  const bga = $('#bGarantia'); if (bga) bga.addEventListener('click', () => formGarantia(null, { articulo: g.concepto, tienda: prov ? prov.nombre : '', compra: g.fecha, monto: g.monto, moneda: g.moneda, area_id: g.area_id, gasto_id: g.id }));
  const bsh = $('#bCompartir'); if (bsh) bsh.addEventListener('click', () => modalAvisar({ gasto: g, archivos: r.archivos, aviso: null }));
  const lc = $('#lCta');
  if (lc) lc.addEventListener('click', (ev) => {
    ev.preventDefault();
    const ctas = S.cat.cuentas.filter((c) => (c.activo || c.id === g.cuenta_id) && enArea(c, g.area_id)).map((c) => ({ value: c.id, label: ctaLabel(c) }));
    modal({
      title: '¿Con qué se pagó?',
      body: `<label class="fld"><span>Forma de pago</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((x) => ({ value: x, label: x })), g.tipo_pago, '—')}</select></label>
        <label class="fld"><span>Cuenta de la que salió</span><select name="cuenta_id">${opts(ctas, g.cuenta_id, ctas.length ? 'Sin indicar' : 'Sin cuentas registradas')}</select>
          ${ctas.length ? '' : '<p class="hint">Da de alta tus cuentas en Administración › Cuentas.</p>'}</label><p class="err"></p>`,
      actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar', cls: 'primary', onClick: async (el) => {
        await api('gastos.cuenta', { id: g.id, cuenta_id: $('[name=cuenta_id]', el).value, tipo_pago: $('[name=tipo_pago]', el).value });
        toast('Listo'); router();
      } }]
    });
  });
  const bc = $('#bCobrar');
  if (bc) bc.addEventListener('click', () => modalCobro({ deudor: rb.deudor, items: [{ id: g.id, concepto: g.concepto, fecha: g.fecha, moneda: mon, area_id: g.area_id, por_cobrar: rb.por_cobrar, saldo_cobrar: rb.saldo }] }));
  const bn = $('#bCondonar');
  if (bn) bn.addEventListener('click', () => modal({
    title: 'Ya no se cobrará',
    body: `<p style="margin-top:0">Los <b>${money(rb.saldo, mon)}</b> que faltan dejarán de estar por cobrar y contarán como gasto tuyo.${rb.cobrado > 0 ? ` Lo que ya te pagaron (${money(rb.cobrado, mon)}) se conserva.` : ''}</p>
      <label class="fld"><span>Motivo (opcional, queda en las notas del gasto)</span><input name="motivo" maxlength="200" placeholder="Lo invité yo, ya no procede…"></label><p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Dejar de cobrar', cls: 'danger', onClick: async (el) => {
      await api('cobrar.condonar', { gasto_id: g.id, motivo: $('[name=motivo]', el).value.trim() });
      toast('Listo, ya no está por cobrar'); router();
    } }]
  }));
}
async function verArchivo(a, g, alQuitar, extra, titulo) {
  const b = busy('Abriendo…');
  let data;
  try { data = await api('files.get', { id: a.id }); } catch (e) { b.close(); return toast(e.message, 'err'); }
  b.close();
  const blob = b64Blob(data.data, data.mime), url = URL.createObjectURL(blob);
  let body = '';
  if (/^image\x2F/.test(data.mime)) body = `<img src="${url}" alt="" style="width:100%;border-radius:10px;display:block">`;
  else if (data.mime === 'application/pdf') body = window.innerWidth > 900 ? `<iframe src="${url}" style="width:100%;height:65vh;border:0;border-radius:10px" title="PDF"></iframe>` : `<p class="muted">Ábrelo o descárgalo para verlo completo.</p>`;
  else {
    const c = await leerCfdi(new File([blob], 'f.xml'));
    body = c ? `<dl class="kv"><dt>Emisor</dt><dd>${esc(c.nombre)}<br><small class="muted">${esc(c.rfc)}</small></dd><dt>Total</dt><dd>${money(parseMonto(c.total), c.moneda || 'MXN')}</dd><dt>Fecha</dt><dd>${esc(fdate(c.fecha))}</dd><dt>UUID</dt><dd><small>${esc(c.uuid)}</small></dd><dt>Concepto</dt><dd>${esc(c.concepto)}</dd></dl>` : '<p class="muted">Archivo XML.</p>';
  }
  const acts = [];
  if (g && g.puede_editar && !a.de_entrega) acts.push({ label: 'Quitar', cls: 'danger', onClick: async () => {
    if (!(await confirmar('Quitar comprobante', 'Se quitará de este registro. El archivo se conserva en tu Drive.', 'Quitar', true))) return false;
    await api('files.delete', { id: a.id }); toast('Comprobante quitado'); if (alQuitar) alQuitar(); else router();
  } });
  acts.push('|');
  if (a.drive_id) acts.push({ label: 'Abrir en Drive', onClick: () => { window.open('https:\u002F/drive.google.com/file/d/' + encodeURIComponent(a.drive_id) + '/view', '_blank', 'noopener'); return false; } });
  acts.push({ label: 'Descargar', onClick: () => { descargar(blob, data.nombre); return false; } });
  acts.push({ label: 'Abrir', cls: extra ? '' : 'primary', onClick: () => { window.open(url, '_blank'); return false; } });
  if (extra) acts.push(...extra);
  modal({ title: titulo || a.tipo_doc, body, actions: acts, wide: /^image\x2F|pdf/.test(data.mime), onClose: () => setTimeout(() => URL.revokeObjectURL(url), 60000) });
}
