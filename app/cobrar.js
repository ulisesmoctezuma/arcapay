/* ARCAPAY: Por cobrar. */
'use strict';
trozo('cobrar', '1.29.0');
function modalCobro(ctx) {
  const porMon = {};
  ctx.items.forEach((x) => { const k = x.moneda || 'MXN'; (porMon[k] = porMon[k] || []).push(x); });
  const mons = Object.keys(porMon).sort((a, b) => (a === 'MXN' ? -1 : b === 'MXN' ? 1 : a.localeCompare(b)));
  const c100 = (n) => Math.round((+n || 0) * 100);
  const files = [];
  
  const marca = (x) => !ctx.marcar || ctx.marcar.has(x.id), variasAreas = new Set(ctx.items.map((x) => String(x.area_id))).size > 1;
  let mon = ((ctx.marcar && ctx.items.find(marca)) || {}).moneda || mons[0], auto = true, calc = () => ({ sel: [], total: 0, monto: 0 });
  if (!porMon[mon]) mon = mons[0];
  modal({
    title: 'Registrar cobro',
    body: `<p style="margin:0 0 12px">Lo que te pagó <b>${esc(ctx.deudor.nombre)}</b></p>
      <label class="fld"><span>¿Cuánto te pagó? *</span><div class="money-in"><input name="monto" inputmode="decimal" placeholder="0.00"><select name="moneda" ${mons.length > 1 ? '' : 'disabled'}>${opts(mons.map((x) => ({ value: x, label: x })), mon)}</select></div></label>
      <div class="mc-res" id="mcRes"></div>
      <div id="mcItems"></div>
      <div class="grid2 stack"><label class="fld"><span>Fecha *</span><input type="date" name="fecha" value="${today()}"></label>
        <label class="fld"><span>¿Cómo te pagó?</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((x) => ({ value: x, label: x })), '', '—')}</select></label></div>
      <div class="grid2 stack"><label class="fld"><span>Cuenta donde lo recibiste</span><select name="cuenta_id">${opts(S.cat.cuentas.filter((c) => c.activo).map((c) => ({ value: c.id, label: ctaLabel(c) })), '', '—')}</select></label>
        <label class="fld"><span>Referencia o nota</span><input name="referencia" maxlength="120" placeholder="Folio de la transferencia…"></label></div>
      <div id="mcFiles"></div>
      <div class="row-btns"><button type="button" class="btn sm" data-f="scan">${ic('camera')}Escanear comprobante</button><button type="button" class="btn sm" data-f="file">${ic('upload')}Subir archivo</button></div>
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar cobro', cls: 'primary', onClick: async (el) => {
      const v = (k) => $(`[name=${k}]`, el).value.trim();
      const c = calc();
      if (!c.sel.length) throw new Error('Marca al menos un pago');
      if (!(c.monto > 0)) throw new Error('Escribe cuánto te pagó');
      if (c.monto > c.total) throw new Error(`Es más de lo que te debe (${money(c.total / 100, mon)})`);
      if (!v('fecha')) throw new Error('Indica la fecha');
      const r = await api('cobrar.save', { cobro: { deudor_id: ctx.deudor.id, fecha: v('fecha'), monto: c.monto / 100, moneda: mon, tipo_pago: v('tipo_pago'), cuenta_id: v('cuenta_id'), referencia: v('referencia'), gastos: c.sel.map((x) => x.id) } });
      let fallos = 0;
      for (const p of files) { try { await subirArchivo(r.cobro.id, p); } catch (e) { fallos++; toast(`No se subió ${p.name}: ${e.message}`, 'err'); } }
      files.forEach((p) => { if (p.url) URL.revokeObjectURL(p.url); });
      toastS('pago', fallos ? 'Cobro guardado, pero faltó el comprobante' : r.saldo_restante > 0 ? `Cobro guardado. Faltan ${money(r.saldo_restante, mon)}` : 'Cobro guardado. Quedó saldado');
      router();
    } }],
    onMount: (el) => {
      const fm = $('[name=monto]', el);
      const marcados = () => porMon[mon].filter((x) => { const cb = $(`[data-g="${x.id}"]`, el); return !cb || cb.checked; });
      calc = () => {
        const sel = marcados(), total = sel.reduce((a, x) => a + c100(x.saldo_cobrar), 0), monto = c100(parseMonto(fm.value));
        let rem = monto;
        porMon[mon].forEach((x) => {
          const out = $(`[data-ap="${x.id}"]`, el), s = c100(x.saldo_cobrar), a = sel.includes(x) ? Math.min(s, Math.max(0, rem)) : 0;
          rem -= a;
          if (out) { out.textContent = a > 0 ? money(a / 100, mon) : ''; out.className = a >= s ? 'ok' : ''; }
        });
        const res = $('#mcRes', el);
        const pinta = (cls, txt) => { res.className = 'mc-res ' + cls; res.textContent = txt; };
        if (!sel.length) pinta('danger', 'Marca al menos un pago');
        else if (!(monto > 0)) pinta('warn', `Te debe ${money(total / 100, mon)}`);
        else if (monto > total) pinta('danger', `Es más de lo que te debe (${money(total / 100, mon)})`);
        else if (monto === total) pinta('', 'Con esto queda saldado');
        else pinta('warn', `Pago parcial: quedarán ${money((total - monto) / 100, mon)} por cobrar`);
        return { sel, total, monto };
      };
      const todo = () => { fm.value = fmtMonto(marcados().reduce((a, x) => a + c100(x.saldo_cobrar), 0) / 100); };
      const fila = (x) => `<span>${esc(x.concepto)}<small>${esc([fdateS(x.fecha), variasAreas ? nomArea(x.area_id) : ''].filter(Boolean).join(' · '))} · falta ${money(x.saldo_cobrar, mon)}</small></span>`;
      const pintarItems = () => {
        const its = porMon[mon];
        $('#mcItems', el).innerHTML = `<div class="fld"><span>${its.length > 1 ? 'Se abona a (del más antiguo al más reciente)' : 'Se abona a'}</span>${its.length > 1
          ? its.map((x) => `<label class="ap"><input type="checkbox" data-g="${esc(x.id)}" ${marca(x) ? 'checked' : ''}>${fila(x)}<b data-ap="${esc(x.id)}"></b></label>`).join('')
          : `<div class="ap">${fila(its[0])}</div>`}</div>`;
        $$('[data-g]', el).forEach((cb) => cb.addEventListener('change', () => { if (auto) todo(); calc(); }));
      };
      const pintarFiles = () => {
        $('#mcFiles', el).innerHTML = files.map((p, i) => `<div class="att"><div class="th">${p.url ? `<img src="${p.url}" alt="">` : p.mime === 'text/xml' ? 'XML' : 'PDF'}</div><div class="meta"><b>${esc(p.name)}</b><small>${kb(p.file.size)} · Comprobante de reembolso</small></div><button type="button" class="icon-btn" data-quitar="${i}" aria-label="Quitar">${ic('x')}</button></div>`).join('');
        $$('[data-quitar]', el).forEach((b) => b.addEventListener('click', () => { files.splice(+b.dataset.quitar, 1); pintarFiles(); }));
      };
      fm.addEventListener('input', () => { auto = false; calc(); });
      fm.addEventListener('focus', () => fm.select());
      fm.addEventListener('blur', () => { const n = parseMonto(fm.value); fm.value = n ? fmtMonto(n) : ''; });
      $('[name=moneda]', el).addEventListener('change', (ev) => { mon = ev.target.value; auto = true; pintarItems(); todo(); calc(); });
      $$('[data-f]', el).forEach((b) => b.addEventListener('click', async () => {
        const r = b.dataset.f === 'scan' ? await escanear() : await elegirArchivos();
        (Array.isArray(r) ? r : r ? [r] : []).forEach((p) => { p.tipo_doc = 'Comprobante de reembolso'; files.push(p); });
        pintarFiles();
      }));
      pintarItems(); todo(); calc();
    }
  });
}

async function verCobro(id) {
  const b = busy('Abriendo…');
  let r;
  try { r = await api('cobrar.get', { id }); } catch (e) { b.close(); return toast(e.message, 'err'); }
  b.close();
  const c = r.cobro;
  const fila = (k, v) => (v ? `<dt>${esc(k)}</dt><dd>${v}</dd>` : '');
  const iconoDe = (m) => (m === 'text/xml' ? 'code' : m === 'application/pdf' ? 'file' : 'image');
  const m = modal({
    title: 'Cobro recibido',
    body: `<div class="det-amt" style="font-size:28px">${money(c.monto, c.moneda)}</div>
      <p class="muted" style="margin:2px 0 14px">${esc([c.deudor_nombre, fdate(c.fecha)].filter(Boolean).join(' · '))}</p>
      <dl class="kv" style="margin-bottom:14px">${fila('Forma de pago', esc(c.tipo_pago))}${fila('Cuenta', esc(ctaLabel(S.M.cta[c.cuenta_id])))}${fila('Referencia', esc(c.referencia))}${fila('Registró', `${esc(nomUser(c.creado_por))}<br><small class="muted">${esc(fdt(c.creado))}</small>`)}</dl>
      <div class="fld"><span>Se abonó a</span><div class="list">${c.aplicado.map((a) => `<a class="gi" href="#/gasto/${esc(a.gasto_id)}"><i class="dot" style="background:${esc(colArea(a.area_id))}"></i><div class="gi-main"><div class="gi-t">${esc(a.concepto)}</div><div class="gi-s">${esc(nomArea(a.area_id))} · ${esc(fdateS(a.fecha))}</div></div><div class="gi-r"><div class="gi-m">${money(a.monto, c.moneda)}</div></div></a>`).join('')}</div></div>
      <div class="fld"><span>Comprobante del reembolso (${r.archivos.length})</span>
        <div class="files">${r.archivos.map((a) => `<div class="ftile" data-ver="${esc(a.id)}">${ic(iconoDe(a.mime))}<b>${esc(a.tipo_doc)}</b><small>${kb(a.bytes)} · ${esc(fdateS(String(a.creado).slice(0, 10)))}</small></div>`).join('')}</div>
        ${r.archivos.length ? '' : '<p class="hint" style="margin-top:0">Aún sin comprobante.</p>'}
        ${c.puede_eliminar ? `<div class="row-btns" style="margin-top:10px"><button type="button" class="btn sm" data-f="scan">${ic('camera')}Escanear</button><button type="button" class="btn sm" data-f="file">${ic('upload')}Subir archivo</button></div>` : ''}</div>`,
    actions: [c.puede_eliminar ? { label: 'Eliminar cobro', cls: 'danger', onClick: async () => {
      if (!(await confirmar('Eliminar cobro', `Se quitará este cobro de ${money(c.monto, c.moneda)} y ese importe volverá a quedar por cobrar.`, 'Eliminar', true))) return false;
      await api('cobrar.delete', { id: c.id }); toast('Cobro eliminado'); router();
    } } : null, '|', { label: 'Cerrar', cls: 'primary' }].filter(Boolean),
    onMount: (el) => {
      $$('[data-ver]', el).forEach((t) => t.addEventListener('click', () => verArchivo(r.archivos.find((a) => a.id === t.dataset.ver), { puede_editar: c.puede_eliminar })));
      $$('[data-f]', el).forEach((bt) => bt.addEventListener('click', async () => {
        const x = bt.dataset.f === 'scan' ? await escanear() : await elegirArchivos();
        const list = Array.isArray(x) ? x : x ? [x] : [];
        if (!list.length) return;
        const bb = busy('Subiendo…');
        try { for (const p of list) { p.tipo_doc = 'Comprobante de reembolso'; await subirArchivo(c.id, p); } toast('Comprobante agregado'); }
        catch (e) { toast(e.message, 'err'); } finally { bb.close(); }
        m.close(); verCobro(c.id);
      }));
    }
  });
}

function textoRecordatorio(p) {
  const lineas = p.items.map((x) => {
    const mon = x.moneda || 'MXN';
    return `• ${fdate(x.fecha)} · ${x.concepto}: ${money(x.saldo_cobrar, mon)}${x.saldo_cobrar < x.por_cobrar ? ` (resto de ${money(x.por_cobrar, mon)})` : ''}`;
  });
  return `${saludoHora()}, ${p.deudor.nombre}.\n\nComparto el detalle de lo que pagué y está pendiente de reembolso:\n\n${lineas.join('\n')}\n\nTotal: ${sumaTxt(p.saldos)}\n\nQuedo al pendiente. Gracias.`;
}
function modalRecordar(p) {
  const d = p.deudor, conTel = can('asistente');
  modal({
    title: 'Recordatorio de pago',
    body: `<label class="fld"><span>Mensaje para ${esc(d.nombre)} (puedes editarlo)</span><textarea name="txt" rows="14">${esc(textoRecordatorio(p))}</textarea></label>
      ${conTel ? `<label class="fld"><span>WhatsApp de ${esc(d.nombre)}</span><input name="tel" type="tel" inputmode="tel" maxlength="30" placeholder="10 dígitos" value="${esc(d.telefono || '')}"><p class="hint">Opcional; se guarda para la próxima vez. Sin número, WhatsApp te deja elegir el contacto.</p></label>` : ''}
      <p class="err"></p>`,
    actions: [{ label: 'Copiar', onClick: async (el) => {
      const ta = $('[name=txt]', el);
      try { await navigator.clipboard.writeText(ta.value); toast('Copiado'); } catch (e) { ta.focus(); ta.select(); toast('Selecciona y copia el texto'); }
      return false;
    } }, navigator.share ? { label: 'Compartir', onClick: (el) => { navigator.share({ text: $('[name=txt]', el).value }).catch(() => {}); return false; } } : null, '|',
    { label: 'Abrir WhatsApp', cls: 'primary', onClick: async (el) => {
      const inp = $('[name=tel]', el), tel = inp ? inp.value.trim() : String(d.telefono || '');
      const n = tel.replace(/\D/g, '');
      if (tel && (n.length < 10 || n.length > 15)) throw new Error('Revisa el número: son 10 dígitos (o con clave de país)');
      
      window.open(waUrl(tel, $('[name=txt]', el).value.trim()), '_blank', 'noopener');
      if (inp && tel !== String(d.telefono || '')) {
        try {
          await api('cat.save', { tipo: tipoPersonas(), item: { id: d.id, nombre: d.nombre, telefono: tel, email: d.email || '', notas: d.notas || '', mensaje: (S.M.deu[d.id] || {}).mensaje || '', activo: d.activo !== false } });
          d.telefono = tel; await loadInit();
        } catch (e) { toast('No se guardó el número: ' + e.message, 'err'); }
      }
      return false;
    } }].filter(Boolean)
  });
}
function formDeudor(d) {
  d = Object.assign({}, S.M.deu[d.id] || {}, d, { mensaje: (S.M.deu[d.id] || {}).mensaje || '' });
  const fields = CAT_DEF.personas.fields();
  modal({
    title: 'Editar persona', body: fields.map((f) => fieldHtml(f, d[f.k])).join('') + '<p class="err"></p>',
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar', cls: 'primary', onClick: async (el) => {
      const x = readForm(el, fields); x.id = d.id;
      await api('cat.save', { tipo: tipoPersonas(), item: x }); await loadInit(); toast('Guardado'); router();
    } }]
  });
}

const COB = { area: '', top: 0, orden: 'fecha-desc' };
const COB_ORDEN = [['fecha-desc', 'Más recientes primero'], ['fecha-asc', 'Más antiguos primero'], ['monto-desc', 'Monto mayor primero'], ['monto-asc', 'Monto menor primero']];
function ordenarCob(items, orden) {
  const [k, dir] = String(orden || 'fecha-desc').split('-'), s = dir === 'asc' ? 1 : -1;
  const porFecha = (a, b) => String(a.fecha).localeCompare(String(b.fecha)) || String(a.creado || '').localeCompare(String(b.creado || ''));
  return items.slice().sort((a, b) => (k === 'monto' ? (Math.round(+a.saldo_cobrar * 100) - Math.round(+b.saldo_cobrar * 100)) * s || -porFecha(a, b) : porFecha(a, b) * s));
}
const diasDesde = (f) => Math.max(0, Math.round((Date.parse(today() + 'T12:00:00') - Date.parse(String(f || today()).slice(0, 10) + 'T12:00:00')) / 864e5) || 0);

function rielScroll(box, riel) {
  const th = riel.firstElementChild;
  const pinta = () => {
    const sh = box.scrollHeight, ch = box.clientHeight, hay = sh > ch + 2;
    riel.hidden = !hay;
    box.parentElement.classList.toggle('con-riel', hay);
    if (!hay) return;
    const tr = riel.clientHeight, h = Math.max(32, Math.round(tr * ch / sh));
    th.style.height = h + 'px';
    th.style.transform = `translateY(${Math.round((tr - h) * box.scrollTop / Math.max(1, sh - ch))}px)`;
  };
  box.addEventListener('scroll', pinta, { passive: true });
  riel.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const r = riel.getBoundingClientRect(), h = th.offsetHeight, k = (box.scrollHeight - box.clientHeight) / Math.max(1, r.height - h);
    if (ev.target !== th) box.scrollTop = (ev.clientY - r.top - h / 2) * k; 
    const y0 = ev.clientY, s0 = box.scrollTop;
    try { riel.setPointerCapture(ev.pointerId); } catch (e) {  }
    riel.classList.add('arr');
    const mv = (e) => { box.scrollTop = s0 + (e.clientY - y0) * k; };
    const fin = () => { riel.classList.remove('arr'); riel.removeEventListener('pointermove', mv); riel.removeEventListener('pointerup', fin); riel.removeEventListener('pointercancel', fin); };
    riel.addEventListener('pointermove', mv); riel.addEventListener('pointerup', fin); riel.addEventListener('pointercancel', fin);
  });
  pinta();
  return pinta;
}
async function vCobrar(_, q) {
  const ok = guard();
  if (!cobrarOn() || !verTotales()) return go('#/inicio', true);
  const ver = q.ver === 'cobrados' ? 'cobrados' : 'pendientes';
  view(`<header class="ph nw"><div><h1>Por cobrar</h1><p class="sub">Lo que pagaste por alguien más y te van a reembolsar</p></div>
      <div class="ph-actions">${can('registrador') ? `<a class="btn sm primary" href="#/gasto/nuevo?cobrar=1" aria-label="Agregar algo que pagaste y te van a reembolsar">${ic('plus')}<span class="hide-m">Agregar por cobrar</span><span class="hide-d">Agregar</span></a>` : ''}</div></header>
    ${swPagos('cob')}
    <div id="cob"><div class="skel h120"></div><div class="skel h200"></div></div>`);
  const r = await api('cobrar.list');
  if (!ok()) return;
  const c100 = (n) => Math.round((+n || 0) * 100), pesosDe = (o) => Object.fromEntries(Object.entries(o).map(([m, c]) => [m, c / 100]));
  
  const areas = {}, nomP = {};
  r.personas.forEach((p) => {
    nomP[p.deudor.id] = p.deudor.nombre;
    p.items.forEach((g) => {
      const k = String(g.area_id || ''), mon = g.moneda || 'MXN';
      const A = areas[k] || (areas[k] = { id: k, items: [], saldos: {}, per: {} });
      A.items.push(g);
      A.saldos[mon] = (A.saldos[mon] || 0) + c100(g.saldo_cobrar);
      const P = A.per[p.deudor.id] || (A.per[p.deudor.id] = { p, items: [], saldos: {}, desde: g.fecha });
      P.items.push(g);
      P.saldos[mon] = (P.saldos[mon] || 0) + c100(g.saldo_cobrar);
      if (String(g.fecha) < String(P.desde)) P.desde = g.fecha;
    });
  });
  const ordenCat = S.cat.areas.map((a) => String(a.id));
  const pos = (id) => { const i = ordenCat.indexOf(id); return i < 0 ? 1e9 : i; };
  const lista = Object.values(areas).sort((a, b) => pos(a.id) - pos(b.id) || nomArea(a.id).localeCompare(nomArea(b.id)));
  const nGastos = r.personas.reduce((a, p) => a + p.items.length, 0), otras = Object.keys(r.total).filter((k) => k !== 'MXN' && r.total[k]);
  const delMes = sumaTxt(r.cobradoMes);
  const resumen = `<div class="cob-fijo" id="cobFijo"><section class="card cob-res" aria-label="Resumen de lo que te deben">
      <div class="cob-tot"><span class="lbl">Te deben</span><span class="cob-big">${money(r.total.MXN || 0)}${otras.map((k) => `<small>+ ${money(r.total[k], k)}</small>`).join('')}</span></div>
      <div class="kpi-foot">${nGastos ? `${plural(nGastos, 'gasto')} de ${plural(r.personas.length, 'persona')}` : 'Sin pendientes'}${delMes ? ` · cobrado en ${MES[+today().slice(5, 7) - 1]}: ${delMes}` : ''}</div>
      ${lista.length ? `<div class="tabs cob-chips" role="group" aria-label="Áreas con algo por cobrar">${lista.map((A) => `<button type="button" class="cob-ch" data-ir="${esc(A.id)}" aria-pressed="false"><i class="dot" style="background:${esc(colArea(A.id))}"></i><span>${esc(nomArea(A.id))}</span><b>${esc(sumaTxt(pesosDe(A.saldos)))}</b></button>`).join('')}</div>` : ''}
    </section></div>`;
  const fila = (g, muchos) => `<a class="gi" href="#/gasto/${esc(g.id)}">
      <div class="gi-main"><div class="gi-t">${esc(g.concepto)}</div><div class="gi-s">${esc([fdateS(g.fecha), muchos ? nomP[g.cobrar_a] : ''].filter(Boolean).join(' · '))}</div>${g.cobrado > 0 ? `<div class="gi-s">Ya pagó ${money(g.cobrado, g.moneda)} de ${money(g.por_cobrar, g.moneda)}</div>` : ''}</div>
      <div class="gi-r"><div class="gi-m">${money(g.saldo_cobrar, g.moneda)}</div>${g.archivos ? `<div class="gi-f"><span class="mini">${ic('clip')}${g.archivos}</span></div>` : ''}</div></a>`;
  const quien = (A, P) => {
    const d = P.p.deudor, dias = diasDesde(P.desde);
    return `<div class="acc-who" data-persona="${esc(d.id)}">
      <div class="pc-h"><div class="pc-main"><div class="acc-who-n"><b>${esc(d.nombre)}</b>${r.puede_cobrar && can('asistente') ? `<button type="button" class="icon-btn" data-editar="${esc(d.id)}" title="Editar los datos de ${esc(d.nombre)}" aria-label="Editar los datos de ${esc(d.nombre)}">${ic('edit')}</button>` : ''}</div><small class="${dias >= 30 ? 'danger' : dias >= 7 ? 'warn' : ''}">${plural(P.items.length, 'gasto')} · ${dias ? `desde hace ${plural(dias, 'día')}` : 'desde hoy'}</small></div>
        <div class="pc-amt">${Object.keys(P.saldos).map((k) => `<div>${money(P.saldos[k] / 100, k)}</div>`).join('')}</div></div>
      ${r.puede_cobrar ? `<div class="pc-act"><button type="button" class="btn sm primary" data-cobrar="${esc(d.id)}">${ic('check')}Registrar cobro</button><button type="button" class="btn sm" data-recordar="${esc(d.id)}">${ic('send')}Recordarle</button></div>` : ''}
    </div>`;
  };
  const seccion = (A, i) => {
    const pers = Object.values(A.per), nom = nomArea(A.id);
    return `<section class="acc-i" data-area="${esc(A.id)}">
      <h2 class="acc-hh"><button type="button" class="acc-h" aria-expanded="false" aria-controls="accp${i}"><i class="dot" style="background:${esc(colArea(A.id))}"></i>
        <span class="acc-n"><b>${esc(nom)}</b><small>${plural(A.items.length, 'gasto')} · ${pers.length === 1 ? esc(pers[0].p.deudor.nombre) : plural(pers.length, 'persona')}</small></span>
        <span class="acc-m">${Object.keys(A.saldos).map((k) => `<span>${money(A.saldos[k] / 100, k)}</span>`).join('')}</span>${ic('chevD')}</button></h2>
      <div class="acc-p" id="accp${i}" role="region" aria-label="Gastos de ${esc(nom)}" hidden>
        <div class="acc-tool"><span class="acc-cnt">${plural(A.items.length, 'gasto')}</span><label class="acc-ord"><span>Ordenar</span><select data-orden aria-label="Ordenar los gastos de ${esc(nom)}">${COB_ORDEN.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label></div>
        <div class="acc-sc"><div class="list acc-list" tabindex="0" aria-label="Gastos por cobrar de ${esc(nom)}"></div><div class="riel" aria-hidden="true" hidden><i></i></div></div>
        ${pers.map((P) => quien(A, P)).join('')}
      </div></section>`;
  };
  const cobro = (c) => `<a class="gi" href="#" data-cobro="${esc(c.id)}">${ic('cobrar')}
      <div class="gi-main"><div class="gi-t">${esc(c.deudor_nombre || 'Cobro')}</div><div class="gi-s">${esc([fdateS(c.fecha), c.tipo_pago, c.aplicado.map((a) => a.concepto).join(', ')].filter(Boolean).join(' · '))}</div></div>
      <div class="gi-r"><div class="gi-m">${money(c.monto, c.moneda)}</div>${c.archivos ? `<div class="gi-f"><span class="mini">${ic('clip')}${c.archivos}</span></div>` : ''}</div></a>`;
  let cuerpo = '';
  if (ver === 'pendientes') {
    cuerpo = lista.length ? `<div class="acc">${lista.map(seccion).join('')}</div>`
      : `<section class="card">${empty('Nadie te debe nada. Cuando pagues algo por alguien, marca «Me lo reembolsan» al registrarlo o al encargar el pago.', 'cobrar')}</section>`;
  } else {
    let ultimo = '';
    cuerpo = `<section class="card" style="padding:4px 12px">${r.historial.map((c) => {
      const mm = String(c.fecha).slice(0, 7), cab = mm !== ultimo ? `<div class="group-h"><span>${mesLabel(mm)}</span></div>` : '';
      ultimo = mm;
      return cab + cobro(c);
    }).join('') || empty('Aún no registras cobros', 'cobrar')}</section>`;
  }
  const cont = $('#cob');
  cont.innerHTML = `${resumen}
    <nav class="tabs"><a href="#/cobrar" class="${ver === 'pendientes' ? 'on' : ''}">Pendientes${nGastos ? ' · ' + nGastos : ''}</a><a href="#/cobrar?ver=cobrados" class="${ver === 'cobrados' ? 'on' : ''}">Cobrados</a></nav>
    ${cuerpo}`;
  
  const fijo = $('#cobFijo', cont);
  const arriba = () => (document.body.classList.contains('en-vista') ? 44 : 0) + (fijo ? fijo.offsetHeight : 0);
  const marcarAlto = () => cont.style.setProperty('--cob-fijo', arriba() + 'px');
  marcarAlto();
  const persona = (id) => r.personas.find((p) => String(p.deudor.id) === String(id));
  const sec = (id) => $$('.acc-i', cont).find((s) => s.dataset.area === id);
  const pintarLista = (s) => {
    const A = areas[s.dataset.area], box = $('.acc-list', s);
    box.innerHTML = ordenarCob(A.items, COB.orden).map((g) => fila(g, Object.keys(A.per).length > 1)).join('');
    $('[data-orden]', s).value = COB.orden;
  };
  const abrir = (id, o) => {
    o = o || {};
    if (ver !== 'pendientes') return go('#/cobrar?area=' + encodeURIComponent(id));
    if (id && !areas[id]) id = '';
    $$('.acc-i', cont).forEach((s) => {
      const on = s.dataset.area === id;
      s.classList.toggle('on', on);
      $('.acc-h', s).setAttribute('aria-expanded', on ? 'true' : 'false');
      $('.acc-p', s).hidden = !on;
      if (!on) $('.acc-list', s).innerHTML = '';
    });
    $$('.cob-ch', cont).forEach((b) => { const on = b.dataset.ir === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const ch = $('.cob-ch.on', cont), fila0 = $('.cob-chips', cont);
    if (ch && fila0) fila0.scrollLeft = Math.max(0, ch.offsetLeft - (fila0.clientWidth - ch.offsetWidth) / 2);
    if (COB.area !== id) { COB.area = id; COB.top = 0; }
    history.replaceState(null, '', '#/cobrar' + (id ? '?area=' + encodeURIComponent(id) : ''));
    if (!id) return;
    const s = sec(id), box = $('.acc-list', s);
    pintarLista(s);
    if (!s._riel) {
      s._riel = rielScroll(box, $('.riel', s));
      box.addEventListener('scroll', () => { if (COB.area === s.dataset.area) COB.top = box.scrollTop; }, { passive: true });
    }
    s._medir = () => {
      marcarAlto();
      const tb = $('.tabbar'), abajo = tb && getComputedStyle(tb).display !== 'none' ? tb.offsetHeight : 0;
      const otros = $('.acc-h', s).offsetHeight + $('.acc-tool', s).offsetHeight + $$('.acc-who', s).reduce((a, x) => a + x.offsetHeight, 0);
      box.style.maxHeight = Math.max(220, window.innerHeight - arriba() - abajo - otros - 32) + 'px';
      s._riel();
    };
    s._medir();
    box.scrollTop = o.restaurar ? COB.top : 0;
    s._riel();
    if (o.desplazar) s.scrollIntoView({ block: 'start', behavior: o.suave && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
  };
  cont.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || !cont.contains(b)) return;
    if (b.dataset.ir !== undefined) return abrir(b.dataset.ir, { desplazar: true, suave: true });
    if (b.classList.contains('acc-h')) { const s = b.closest('.acc-i'); return abrir(s.classList.contains('on') ? '' : s.dataset.area, { desplazar: !s.classList.contains('on'), suave: true }); }
    const s = b.closest('.acc-i'), A = s ? areas[s.dataset.area] : null;
    if (b.dataset.cobrar !== undefined) { const p = persona(b.dataset.cobrar); if (p && A) modalCobro({ deudor: p.deudor, items: p.items, marcar: new Set(A.per[p.deudor.id].items.map((g) => g.id)) }); }
    else if (b.dataset.recordar !== undefined) { const p = persona(b.dataset.recordar); if (p) modalRecordar(p); }
    else if (b.dataset.editar !== undefined) { const p = persona(b.dataset.editar); if (p) formDeudor(p.deudor); }
  });
  cont.addEventListener('change', (ev) => {
    if (!ev.target.matches('[data-orden]')) return;
    COB.orden = ev.target.value;
    const s = ev.target.closest('.acc-i');
    pintarLista(s);
    $('.acc-list', s).scrollTop = 0; COB.top = 0;
    s._riel();
  });
  if (ver === 'pendientes' && lista.length) {
    const pedida = q.area && areas[q.area] ? q.area : lista.length === 1 ? lista[0].id : '';
    if (pedida) abrir(pedida, { restaurar: pedida === COB.area, desplazar: !!q.area && lista.length > 1 });
    else if (COB.area) { COB.area = ''; COB.top = 0; }
  }
}
