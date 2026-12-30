/* ARCAPAY: Quién dispersa. El monto de esta vez de una persona, encargarle los pagos a alguien (el gerente) y transferirle un solo total. */
'use strict';
trozo('dispersa', '1.32.0');
const artDisp = (x) => (esNomina(x) ? 'la' : 'lo');
// De una nómina, lo que falta pagar esta vez; de un pago con presupuesto, lo más que puede gastar.
const importeDisp = (x) => (esNomina(x) ? r2((x.nomina || []).reduce((t, p) => t + (p.estado ? 0 : +p.m || 0), 0)) : +x.monto > 0 ? +x.monto : +(x.tope !== undefined ? x.tope : x.presupuesto) || 0);

/* Cuánto se le paga a una persona solo esta vez. Su monto de siempre no se toca. */
function modalMontoNom(x, p, alGuardar) {
  const normal = +(p.normal || p.m), mon = x.moneda || 'MXN';
  const guardar = async (monto) => { alGuardar(await api('nomina.monto', { id: x.id, b: p.b, monto })); };
  modal({
    title: 'Monto de esta vez',
    body: `<p class="pg-t"><b>${esc(p.nombre)}</b><br><small class="muted">Lo de siempre: ${esc(money(normal, mon))}</small></p>
      <label class="fld"><span>¿Cuánto se le paga esta vez?</span><div class="money-in"><input name="monto" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(fmtMonto(p.m))}"><select disabled aria-label="Moneda"><option>${esc(mon)}</option></select></div></label>
      <p class="hint" data-mn-dif role="status"></p><p class="err"></p>`,
    actions: [p.normal ? { label: 'Usar lo de siempre', onClick: async () => { await guardar(''); } } : null, '|', { label: 'Cancelar', cls: 'ghost' },
      { label: 'Guardar monto', cls: 'primary', onClick: async (el) => {
        const i = $('[name=monto]', el), n = parseMonto(i.value);
        if (!(n > 0)) { i.focus(); throw new Error('Escribe cuánto se le paga esta vez. Si no le toca, quítale la palomita de «Esta vez».'); }
        await guardar(n === normal ? '' : n);
      } }].filter(Boolean),
    onMount: (el) => {
      const i = $('[name=monto]', el), d = $('[data-mn-dif]', el), pinta = () => {
        const n = parseMonto(i.value), k = r2(n - normal);
        d.textContent = !(n > 0) || !k ? 'Solo cuenta para esta vez.' : `${money(Math.abs(k), mon)} ${k > 0 ? 'más' : 'menos'}, solo esta vez. La siguiente vuelve a ${money(normal, mon)}.`;
      };
      i.addEventListener('input', pinta); pinta();
      setTimeout(() => { i.focus(); i.select(); }, 60);
    }
  });
}

/* Encargarle un pago (o la nómina) a alguien más, o tomarlo de vuelta. */
function modalDispersa(x, alGuardar) {
  const d = dispDe(x), art = artDisp(x), ini = d ? d.nombre : nomProv(LS.get('cg_disp_ult') || '') || '';
  const guardar = async (el, q) => {
    const r = await api('dispersa.asignar', Object.assign({ id: x.id, siempre: $('[name=cuanto]:checked', el).value === 'siempre' }, q));
    S.recs = null; x.disp = r.disp;
    if (r.disp) { LS.set('cg_disp_ult', r.disp.p); if (!S.M.prov[r.disp.p]) await loadInit().catch(() => {}); }
    alGuardar(r.disp);
  };
  const hallar = (t) => { t = String(t || '').trim().toLowerCase(); return t ? S.cat.proveedores.find((y) => String(y.nombre).toLowerCase() === t) || null : null; };
  modal({
    title: `¿Quién ${art} dispersa?`,
    body: `<p class="pg-t"><b>${esc(x.concepto)}</b></p>
      <label class="fld"><span>Persona</span><input name="quien" list="dlDisp" maxlength="120" autocomplete="off"${MAY()} placeholder="El gerente, por ejemplo" value="${esc(ini)}"><small class="hint" data-dp-nuevo role="status"></small></label>
      <datalist id="dlDisp">${S.cat.proveedores.filter((y) => y.activo !== false).map((y) => `<option value="${esc(y.nombre)}">`).join('')}</datalist>
      <div class="fld"><span id="dpC">¿Cuándo?</span><div class="seg" role="radiogroup" aria-labelledby="dpC" style="margin-bottom:6px">
        <label><input type="radio" name="cuanto" value="vez" ${d && d.siempre ? '' : 'checked'}><span>Solo esta vez</span></label>
        <label><input type="radio" name="cuanto" value="siempre" ${d && d.siempre ? 'checked' : ''}><span>Siempre</span></label></div>
        <small class="hint" data-dp-hint></small></div>
      <p class="err"></p>`,
    actions: [d ? { label: `${art === 'la' ? 'La' : 'Lo'} pago yo`, onClick: async (el) => { await guardar(el, { proveedor_id: '' }); } } : null, '|', { label: 'Cancelar', cls: 'ghost' },
      { label: 'Encargar', cls: 'primary', onClick: async (el) => {
        const i = $('[name=quien]', el), n = may(i.value.trim()), h = hallar(n);
        if (!n) { i.focus(); throw new Error('Escribe quién lo dispersa'); }
        await guardar(el, h ? { proveedor_id: h.id } : { proveedor_nombre: n });
      } }].filter(Boolean),
    onMount: (el) => {
      const i = $('[name=quien]', el), pinta = () => {
        $('[data-dp-nuevo]', el).textContent = i.value.trim() && !hallar(i.value) ? 'No está en tus proveedores: se agrega al guardar.' : '';
        $('[data-dp-hint]', el).textContent = $('[name=cuanto]:checked', el).value === 'siempre' ? 'Así queda también para las siguientes.' : 'La siguiente vez vuelve a como estaba.';
      };
      i.addEventListener('input', () => { pinta(); $('.err', el).textContent = ''; });
      $$('[name=cuanto]', el).forEach((c) => c.addEventListener('change', pinta));
      pinta();
    }
  });
}

/* Lo que está a nombre de una persona y todavía no se le transfiere. x0: el que se está viendo (puede ser de más adelante). */
async function porTransferir(pid, x0) {
  const l = (await cargarPendientes(true)).filter((y) => !esTarea(y) && !truthy(y.oculto) && provPend(y) === pid && !entregaDe(y) && (y.tipo === 'rec' || y.puede_pagar));
  if (x0 && provPend(x0) === pid && !entregaDe(x0)) { const i = l.findIndex((y) => y.tipo === x0.tipo && y.id === x0.id); if (i < 0) l.unshift(x0); }
  return l;
}
const subDisp = (x) => (esNomina(x) ? plural((x.nomina || []).filter((p) => !p.estado).length, 'persona') : [dispDe(x) ? nomProv(x.proveedor_id) : '', nomCat(x.categoria_id)].filter(Boolean).join(' · '));
const mismaMon = (l, mon) => l.filter((y) => (y.moneda || 'MXN') === mon);

/* «Ya le transferí»: un solo movimiento por todo lo que va a pagar. */
async function modalEntrega(pid, x0, alGuardar) {
  const b = busy('Sumando lo que le toca…');
  let l;
  try { l = await porTransferir(pid, x0); } finally { b.close(); }
  const mon = (x0 && x0.moneda) || (l.find((y) => importeDisp(y) > 0) || {}).moneda || 'MXN';
  l = mismaMon(l, mon);
  if (!l.some((y) => importeDisp(y) > 0)) { toast('No hay nada por transferirle'); return; }
  const nombre = nomProv(pid) || ((l.find((y) => dispDe(y)) || {}).disp || {}).nombre || 'esta persona', prov = S.M.prov[pid], files = [], k = (y) => y.tipo + ':' + y.id;
  // De entrada va lo que ya toca o es del mismo día; lo de más adelante se puede agregar.
  const fmax = [x0 && x0.fecha, ...l.filter((y) => y.dias !== null && y.dias <= 1).map((y) => y.fecha)].filter(Boolean).sort().pop() || '';
  const va = (y) => importeDisp(y) > 0 && (!fmax || !y.fecha || y.fecha <= fmax);
  const esAdm = can('admin'), ctas = esAdm ? S.cat.cuentas.filter((c) => c.activo && l.some((y) => enArea(c, y.area_id))) : [];
  let tocado = false;
  modal({
    title: 'Transferencia a ' + nombre,
    body: `<fieldset class="tr-l"><legend>¿Qué va a pagar con este dinero?</legend>
        ${l.map((y) => { const m = importeDisp(y); return `<label class="tr-i${m > 0 ? '' : ' sin'}"><input type="checkbox" data-tr="${esc(k(y))}" ${va(y) ? 'checked' : ''}${m > 0 ? '' : ' disabled'}>
          <span class="tr-n"><b>${esc(y.concepto)}</b><small>${esc([subDisp(y), y.fecha ? fdateS(y.fecha) : ''].filter(Boolean).join(' · '))}</small></span>
          <span class="tr-m">${m > 0 ? esc(money(m, mon)) : 'Sin monto'}</span></label>`; }).join('')}</fieldset>
      <p class="tr-tot"><span>Total a transferirle</span><b data-tr-tot role="status"></b></p>
      ${prov && tieneBanco(prov) ? `<details class="more pay-mas"><summary>${ic('copy')}<span>Datos para transferirle${resumenCorto(prov) ? ' · ' + esc(resumenCorto(prov)) : ''}</span></summary><div data-tr-pago></div></details>` : ''}
      <label class="fld"><span>¿Cuánto le transferiste? *</span><div class="money-in"><input name="monto" inputmode="decimal" autocomplete="off" placeholder="0.00"><select disabled aria-label="Moneda"><option>${esc(mon)}</option></select></div><small class="hint" data-tr-dif role="status"></small></label>
      <div class="grid2 stack"><label class="fld"><span>¿Cómo?</span><select name="tipo_pago">${opts(S.cat.tiposPago.map((t) => ({ value: t, label: t })), S.cat.tiposPago.includes('Transferencia') ? 'Transferencia' : '', '—')}</select></label>
        <label class="fld"><span>Fecha</span><input type="date" name="fecha" value="${today()}"></label></div>
      ${ctas.length ? `<label class="fld"><span>¿De qué cuenta salió?</span><select name="cuenta_id">${opts(ctas.map((c) => ({ value: c.id, label: ctaLabel(c) })), '', 'Sin indicar')}</select></label>` : ''}
      <div class="fld"><span data-tr-comp></span><div data-tr-files></div>
        <div class="row-btns"><button type="button" class="btn sm" data-f="scan">${ic('camera')}Tomar foto</button><button type="button" class="btn sm" data-f="file">${ic('upload')}Subir archivo</button></div></div>
      <p class="hint" data-tr-nota></p><p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Ya le transferí', cls: 'primary', onClick: async (el) => {
      const v = (n) => { const c = $(`[name=${n}]`, el); return c ? c.value.trim() : ''; }, el_ = elegidos(el), monto = parseMonto(v('monto'));
      if (!el_.length) throw new Error('Elige al menos un pago');
      if (!(monto > 0)) { $('[name=monto]', el).focus(); throw new Error('Escribe cuánto le transferiste'); }
      if (!v('fecha')) { $('[name=fecha]', el).focus(); throw new Error('Pon la fecha'); }
      if (el_.some((y) => y.pide_comprobante) && !files.length) throw new Error('Falta el comprobante de la transferencia: sube la captura.');
      const r = await apiGuarda('entregas.guardar', { proveedor_id: pid, items: el_.map((y) => ({ tipo: y.tipo, id: y.id })), monto, fecha: v('fecha'), tipo_pago: v('tipo_pago'), cuenta_id: v('cuenta_id'), archivos: [] },
        { archivos: files.slice(0, 5), juntos: Math.min(5, files.length), rev: null, resumen: { clase: 'Transferencia', concepto: 'Transferencia a ' + nombre, monto, moneda: mon, area_id: el_[0].area_id, fecha: v('fecha'), quien: nombre, forma: v('tipo_pago') } });
      S.recs = null; files.forEach((f) => { if (f.url) URL.revokeObjectURL(f.url); });
      if (r.local) toastS('listo', GUARDADO_LOCAL);
      else if (r.fallas && r.fallas.length) toast(`La transferencia quedó registrada. Falta marcar como pagado: ${r.fallas.join(', ')}.`, 'err');
      else toastS('listo', el_.some((y) => !directoDisp(y)) ? 'Transferencia registrada. Marca cada pago cuando ' + nombre + ' lo haga.' : 'Listo, quedó pagado');
      if (alGuardar) alGuardar(r); else router();
    } }],
    onMount: (el) => {
      const fm = $('[name=monto]', el), dif = $('[data-tr-dif]', el), pago = $('[data-tr-pago]', el);
      const pinta = () => {
        const s = elegidos(el), t = r2(s.reduce((a, y) => a + importeDisp(y), 0)), dir = s.filter(directoDisp);
        $('[data-tr-tot]', el).textContent = money(t, mon);
        if (!tocado) fm.value = t ? fmtMonto(t) : '';
        const n = parseMonto(fm.value), k2 = r2(n - t);
        dif.textContent = n > 0 && k2 ? `${money(Math.abs(k2), mon)} ${k2 > 0 ? 'más' : 'menos'} que el total.` : '';
        $('[data-tr-comp]', el).textContent = `Comprobante de la transferencia ${s.some((y) => y.pide_comprobante) ? '(obligatorio)' : '(si lo tienes)'}`;
        $('[data-tr-nota]', el).textContent = [s.length > dir.length ? 'Cada pago cuenta como gasto cuando marques que ya se hizo; la transferencia sola no, para no contarlo dos veces.' : '',
          dir.length ? `${dir.map((y) => y.concepto).join(', ')}: es para ${nombre}, queda pagado de una vez.` : ''].filter(Boolean).join(' ');
        if (pago) pago.innerHTML = bloquePago(prov, { monto: n || t, moneda: mon }, true);
      };
      const pintaF = () => {
        $('[data-tr-files]', el).innerHTML = files.map((f, i) => `<div class="att"><div class="th">${f.url ? `<img src="${f.url}" alt="">` : f.mime === 'text/xml' ? 'XML' : 'PDF'}</div><div class="meta"><b>${esc(f.name)}</b><small>${kb(f.file.size)}</small></div><button type="button" class="icon-btn" data-quitar="${i}" aria-label="Quitar ${esc(f.name)}">${ic('x')}</button></div>`).join('');
      };
      el.addEventListener('change', (ev) => { if (ev.target.matches('[data-tr]')) { pinta(); $('.err', el).textContent = ''; } });
      fm.addEventListener('input', () => { tocado = true; pinta(); $('.err', el).textContent = ''; });
      fm.addEventListener('blur', () => { const n = parseMonto(fm.value); fm.value = n ? fmtMonto(n) : ''; });
      $('[data-tr-files]', el).addEventListener('click', (ev) => { const q = ev.target.closest('[data-quitar]'); if (q) { const f = files.splice(+q.dataset.quitar, 1)[0]; if (f && f.url) URL.revokeObjectURL(f.url); pintaF(); } });
      $$('[data-f]', el).forEach((bt) => bt.addEventListener('click', async () => {
        const r = bt.dataset.f === 'scan' ? await escanear() : await elegirArchivos();
        (Array.isArray(r) ? r : r ? [r] : []).forEach((f) => { f.tipo_doc = 'Comprobante de pago'; files.push(f); });
        $('.err', el).textContent = ''; pintaF();
      }));
      pinta();
    }
  });
  function elegidos(el) { const s = new Set($$('[data-tr]', el).filter((c) => c.checked).map((c) => c.dataset.tr)); return l.filter((y) => s.has(k(y))); }
}
// Lo que es para la misma persona que dispersa queda pagado con la transferencia; lo demás se marca aparte.
const directoDisp = (y) => y.tipo === 'sol' || (!dispDe(y) && !esNomina(y) && +y.monto > 0 && !(+y.presupuesto > 0) && !(y.lista && y.lista.length));

/* La nómina que ya pagó quien dispersa: se marca a todas las personas de una vez. */
async function marcarTodos(x, l, alMarcar) {
  const f = l.filter((p) => !p.estado && !SALIDA.de(x, p.b)), e = entregaDe(x), t = r2(f.reduce((a, p) => a + (+p.m || 0), 0));
  if (!f.length || !e) return;
  if (!(await confirmar(f.length === 1 ? `¿${dispDe(x).nombre} ya le pagó a ${f[0].nombre}?` : `¿${dispDe(x).nombre} ya les pagó a las ${f.length} personas?`, `Se registran ${money(t, x.moneda || 'MXN')} con lo que le toca a cada quien. Si a alguien le pagó otra cantidad, márcalo primero aparte.`, 'Sí, ya les pagó'))) return;
  const b = busy('Registrando…'); let n = 0, r = null, local = false, mal = '';
  try {
    for (const p of f) {
      b.set(`Registrando ${n + 1} de ${f.length}…`);
      r = await apiGuarda('nomina.pagar', { id: x.id, b: p.b, monto: p.m, fecha: today(), tipo_pago: e.tipo_pago || x.tipo_pago || '', notas: '', archivos: [] },
        { rev: { pend: { tipo: 'rec', id: x.id, b: p.b } }, resumen: { clase: 'Pago', concepto: `${x.concepto} · ${p.nombre}`, monto: p.m, moneda: x.moneda || 'MXN', area_id: x.area_id, fecha: today(), quien: p.nombre } });
      n++; if (r.local) local = true;
    }
  } catch (er) { mal = er.message; } finally { b.close(); }
  S.recs = null;
  if (mal) toast(`${n ? `Se registraron ${n} de ${f.length}. ` : ''}${mal}`, 'err');
  else toastS('listo', local ? GUARDADO_LOCAL : `Listo, ya se le pagó a todos${r && r.recurrente && r.recurrente.proxima ? '. La siguiente es el ' + fdate(r.recurrente.proxima) : ''}`);
  alMarcar(n ? r || {} : {});
}

/* El recuadro «quién lo dispersa» de una nómina o de un pago. o: { personas(), alCambiar(r) }. */
async function montarDisp(caja, x, o) {
  const manda = can('asistente'), mon = x.moneda || 'MXN', nom = esNomina(x), La = nom ? 'La' : 'Lo';
  const pinta = async () => {
    const d = dispDe(x), e = entregaDe(x);
    if (!caja.isConnected) return;
    caja.className = 'dp' + (d || e ? ' on' : '');
    if (e && e.local) { caja.innerHTML = `<p class="dp-t">${ic('nube')}<span><b>Transferencia por enviar</b><small>Está guardada en ${ESTE}. Cuando vuelva la señal podrás marcar cada pago.</small></span></p>`; return; }
    if (!d) {
      if (!manda || x.activo === false) { caja.hidden = true; return; }
      caja.innerHTML = `<div class="dp-h"><p class="dp-t"><span><b>¿${La} va a dispersar alguien más?</b><small>Le transfieres un solo total y esa persona paga.</small></span></p><button type="button" class="btn sm" data-dp="cambiar">Encargar a alguien</button></div>`;
      return;
    }
    caja.hidden = false;
    if (!e) {
      const cab = `<div class="dp-h"><p class="dp-t">${ic('users')}<span><b>${La} dispersa ${esc(d.nombre)}</b><small>${d.siempre ? 'Siempre' : 'Solo esta vez'}</small></span></p>${manda ? '<button type="button" class="btn sm ghost" data-dp="cambiar">Cambiar</button>' : ''}</div>`;
      if (!manda) { caja.innerHTML = cab + '<p class="hint">Antes de pagarle a alguien, confirma que no lo haya hecho ya.</p>'; return; }
      const lista = (l, mas) => { const con = mismaMon(l, mon).filter((y) => importeDisp(y) > 0), sin = l.length - con.length;
        return `<ul class="dp-l">${con.map((y) => `<li><span>${esc(y.concepto)}${subDisp(y) ? ` <small>${esc(subDisp(y))}</small>` : ''}</span><b>${esc(money(importeDisp(y), mon))}</b></li>`).join('')}
          <li class="dp-tot"><span>Total para ${esc(d.nombre)}</span><b>${mas ? '<span class="spin"></span>' : esc(money(r2(con.reduce((a, y) => a + importeDisp(y), 0)), mon))}</b></li></ul>${sin ? `<p class="hint">${plural(sin, 'pago')} todavía sin monto.</p>` : ''}`; };
      const boton = '<button type="button" class="btn primary block" data-dp="transferir">Registrar transferencia</button>';
      caja.innerHTML = cab + lista([x], true) + boton;
      let l; try { l = await porTransferir(d.p, x); } catch (er) { l = [x]; }
      if (!caja.isConnected || dispDe(x) !== d || entregaDe(x)) return;
      caja.innerHTML = cab + lista(l) + boton;
      return;
    }
    const cab = `<p class="dp-t ok">${ic('check')}<span><b>${e.monto !== undefined ? `Ya se le transfirieron ${esc(money(e.monto, mon))}` : 'Ya se le transfirió'} a ${esc(d.nombre)}</b><small>${esc([fdate(e.fecha), e.tipo_pago].filter(Boolean).join(' · '))}</small></span></p>`;
    if (e.monto === undefined) { caja.innerHTML = cab + '<p class="hint">No le pagues otra vez: marca cada pago cuando confirme que ya lo hizo.</p>'; return; }
    const dif = r2(e.monto - e.marcado - e.por_marcar), nums = [['Ya marcado', e.marcado], ['Falta marcar', e.por_marcar]].concat(dif ? [[dif > 0 ? 'Le sobra' : 'Le falta', Math.abs(dif)]] : []);
    const faltan = nom && o.personas ? o.personas().filter((p) => !p.estado).length : 0;
    caja.innerHTML = `${cab}<div class="rb-nums">${nums.map(([t, n]) => `<div><span>${t}</span><b>${esc(money(n, mon))}</b></div>`).join('')}</div>
      <div class="dp-b">${e.archivos && e.archivos.length ? `<button type="button" class="btn sm" data-dp="ver">${ic('clip')}Comprobante</button>` : ''}${e.puede_quitar && manda ? '<button type="button" class="btn sm ghost" data-dp="quitar">Deshacer</button>' : ''}
      ${faltan ? `<button type="button" class="btn sm primary" data-dp="todos">${faltan === 1 ? 'Marcar como pagada' : 'Marcar a todas como pagadas'}</button>` : ''}</div>`;
  };
  const cambio = (r) => { o.alCambiar(r || {}); pinta(); };
  caja.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-dp]'); if (!b) return;
    const a = b.dataset.dp, d = dispDe(x), e = entregaDe(x);
    if (a === 'cambiar') return modalDispersa(x, () => cambio());
    if (a === 'transferir') return modalEntrega(d.p, x, (r) => cambio(Object.assign({ releer: true }, r)));
    if (a === 'ver') return verArchivo(e.archivos[0], null);
    if (a === 'todos') return marcarTodos(x, o.personas(), (r) => cambio(Object.assign({ releer: true }, r)));
    if (a === 'quitar' && await confirmar('¿Deshacer la transferencia?', `Se quita el registro de ${money(e.monto, mon)} a ${d.nombre}, también de lo demás que incluía. El dinero no se mueve: solo es el registro.`, 'Deshacer', true)) {
      try { await api('entregas.quitar', { id: e.id }); S.recs = null; toast('Transferencia deshecha'); cambio({ releer: true }); } catch (er) { toast(er.message, 'err'); }
    }
  });
  await pinta();
  return { pinta };
}
