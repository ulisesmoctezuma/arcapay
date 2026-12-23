/* ARCAPAY: Por pagar: anticipos, saldos y préstamos. */
'use strict';
trozo('porpagar', '1.29.0');
const v1230 = () => !!S.cat && +(S.cat.api || 0) >= 23;


const CXP = new Map(); 
async function vPorPagar(_, q) {
  const ok = guard();
  if (!v160() || !verTotales()) return go('#/inicio', true);
  
  const conP = v170(), puede = can('asistente');
  const ver = q.ver === 'cerradas' ? 'cerradas' : q.ver === 'prestamos' && conP ? 'prestamos' : 'abiertas';
  view(`<header class="ph nw"><div><h1>Por pagar</h1><p class="sub">${conP ? 'Lo que se paga en partes y lo que te prestaron' : 'Anticipos y saldos de lo que se paga en partes'}</p></div>
      <div class="ph-actions">${ver === 'prestamos' && puede ? `<button class="btn sm primary" id="bPrestamo" aria-label="Registrar préstamo o crédito">${ic('plus')}<span class="hide-m">Registrar préstamo</span><span class="hide-d">Registrar</span></button>` : ''}</div></header>
    <nav class="tabs"><a href="#/porpagar" class="${ver === 'abiertas' ? 'on' : ''}">${conP ? 'Anticipos<span class="hide-m"> y saldos</span>' : 'Con saldo'}</a>${conP ? `<a href="#/porpagar?ver=prestamos" class="${ver === 'prestamos' ? 'on' : ''}" id="tPrestamos">Préstamos<span class="hide-m"> y créditos</span></a>` : ''}<a href="#/porpagar?ver=cerradas" class="${ver === 'cerradas' ? 'on' : ''}">${conP ? 'Liquidados<span class="hide-m"> y cerrados</span>' : 'Liquidadas y cerradas'}</a></nav>
    <div id="cxp"><div class="skel h120"></div><div class="skel h200"></div></div>`);
  const bp = $('#bPrestamo'); if (bp) bp.addEventListener('click', () => formPrestamo(null));
  const items = (await api('porpagar.list')).items;
  await catalogoAlDia(items);
  if (!ok()) return;
  CXP.clear();
  items.forEach((c) => CXP.set(c.id, c));
  const lista = items.filter((c) => (ver === 'cerradas' ? c.estado !== 'Abierta' : c.estado === 'Abierta' && esPrest(c) === (ver === 'prestamos'))), tot = {};
  lista.forEach((c) => { tot[c.moneda] = Math.round(((tot[c.moneda] || 0) + (+c.saldo || 0)) * 100) / 100; });
  const kpi = ver === 'cerradas' || !lista.length ? ''
    : ver === 'prestamos' ? `<section class="card kpi" id="cxpTotal"><span class="lbl">Debes</span><div class="big">${sumaTxt(tot)}</div><div class="kpi-foot">${plural(lista.length, 'préstamo o crédito', 'préstamos y créditos')} por pagar</div></section>`
      : `<section class="card kpi" id="cxpTotal"><span class="lbl">Falta por pagar</span><div class="big">${sumaTxt(tot)}</div><div class="kpi-foot">${plural(lista.length, 'cuenta')} con saldo</div></section>`;
  const vacio = ver === 'prestamos' ? `No debes ningún préstamo ni crédito. Cuando te presten dinero, ${puede ? 'toca «Registrar préstamo»' : 'quien administra lo registra aquí'}: la app lleva la cuenta de lo que debes y de lo que vas abonando.`
    : ver === 'abiertas' ? 'No hay nada que se esté pagando en partes. Al solicitar o encargar un pago, marca «Es anticipo o pago parcial» y escribe el total: aquí verás cuánto falta.'
      : conP ? 'Aún no hay nada liquidado ni cerrado' : 'Aún no hay cuentas liquidadas ni cerradas';
  $('#cxp').innerHTML = kpi + (lista.length ? `<section class="card" style="padding:4px 12px" id="cxpLista">${lista.map(cxpItem).join('')}</section>` : `<section class="card">${empty(vacio, ver === 'prestamos' ? 'parcial' : 'check')}</section>`);
  $$('[data-cxp-id]').forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); modalCuenta(CXP.get(a.dataset.cxpId)); }));
  
  if (q.abre && CXP.get(q.abre)) modalCuenta(CXP.get(q.abre));
}

const pagoFijo = (c) => (c.pagos || []).find((x) => x.tipo === 'rec' && x.frecuencia && x.frecuencia !== 'unica') || null;
const estadoCxp = (c) => (esPrest(c) ? { Liquidada: 'Liquidado', Cerrada: 'Cerrado' }[c.estado] || c.estado : c.estado);
function cxpItem(c) {
  const p = esPrest(c), base = p ? (+c.por_devolver || +c.total) : +c.total, fijo = p ? pagoFijo(c) : null;
  const pct = base > 0 ? Math.min(100, c.pagado / base * 100) : 0;
  return `<a class="li cxp-i" href="#" data-cxp-id="${esc(c.id)}">
    <div class="li-main"><b>${esc(c.concepto)}</b><small>${esc([p && c.estado !== 'Abierta' ? 'Préstamo' : '', nomArea(c.area_id), nomProv(c.proveedor_id)].filter(Boolean).join(' · '))}</small>
      <div class="prog" style="margin:8px 0 6px"><i style="width:${pct.toFixed(1)}%"></i></div>
      <small>Pagado ${money(c.pagado, c.moneda)} de ${money(base, c.moneda)}${!p && c.camino ? ` · en camino ${money(c.camino, c.moneda)}` : ''}</small>${fijo && c.estado === 'Abierta' ? `<small data-prox>Próximo pago: ${money(fijo.monto, c.moneda)} ${esc(cuandoTxt(fijo.fecha))}</small>` : ''}</div>
    <div class="cxp-s">${c.estado === 'Abierta' ? `<b>${money(c.saldo, c.moneda)}</b><small>${p ? 'debes' : 'falta'}</small>` : `<span class="tag ${c.estado === 'Liquidada' ? 'ok' : ''}">${esc(estadoCxp(c))}</span>`}</div>${ic('chevR', 'muted')}</a>`;
}

function modalPrestamo(c) {
  const puede = can('asistente'), M = (n) => money(n, c.moneda), dev = +c.por_devolver || +c.total, intP = r2(dev - c.capital), fijo = pagoFijo(c), abierto = c.estado === 'Abierta';
  const fila = (p) => {
    const sub = [p === fijo ? 'Programado' : p.estado, p.fecha ? fdate(p.fecha) : '', p.estado === 'Pagado' && p.interes > 0 ? `capital ${M(r2(p.monto - p.interes))} + intereses ${M(p.interes)}` : ''].filter(Boolean).join(' · ');
    const cuerpo = `<div><b>${esc(p.concepto)}</b><small>${esc(sub)}</small></div><span class="${p.estado === 'Pagado' ? '' : 'muted'}">${M(p.monto)}</span>`;
    return p.tipo === 'gasto' ? `<a class="cx-p" href="#/gasto/${esc(p.id)}">${cuerpo}</a>` : `<div class="cx-p">${cuerpo}</div>`;
  };
  modal({
    title: 'Préstamo o crédito',
    body: `<div class="pr-h"><p class="pg-t"><b>${esc(c.concepto)}</b><br><small class="muted">${esc([nomArea(c.area_id), nomProv(c.proveedor_id) ? 'Te prestó ' + nomProv(c.proveedor_id) : '', c.fecha ? 'el ' + fdate(c.fecha) : '', abierto ? '' : estadoCxp(c)].filter(Boolean).join(' · '))}</small></p>${puede ? '<button type="button" class="btn sm" data-pr-editar>Editar</button>' : ''}</div>
      <div class="rb-nums"><div><span>Te prestaron</span><b>${M(c.capital)}</b></div><div><span>Has pagado</span><b>${M(c.pagado)}</b></div><div><span>Debes</span><b>${M(c.saldo)}</b></div></div>
      <div class="prog"><i style="width:${dev > 0 ? Math.min(100, c.pagado / dev * 100).toFixed(1) : 0}%"></i></div>
      ${intP > 0 ? `<p class="hint" style="margin:0 0 8px" data-pr-int>Vas a devolver ${M(dev)} en total: lo prestado más ${M(intP)} de intereses.</p>` : ''}
      ${c.pagado > 0 && c.interes_pagado > 0 ? `<p class="hint" style="margin:0 0 8px" data-pr-partes>De lo pagado, ${M(c.capital_pagado)} fueron a capital y ${M(c.interes_pagado)} de intereses. Solo los intereses cuentan como gasto.</p>` : ''}
      ${c.estado === 'Cerrada' && c.saldo > 0 ? '<p class="hint" style="margin:0 0 8px">Se cerró sin liquidar: lo que falta ya no se va a pagar.</p>' : ''}
      ${abierto ? `<p class="hint" style="margin:0 0 12px" data-pr-fijo>${fijo ? `Pago fijo: ${M(fijo.monto)} ${esc((FREQ[fijo.frecuencia] || '').toLowerCase())}; el próximo, el ${esc(fdate(fijo.fecha))}.${puede ? ' <a href="#" class="link" data-fijo-edit>Cambiar</a>' : ''}` : 'Sin pagos fijos: se abona cuando se pueda.'}</p>` : ''}
      ${c.notas ? `<p class="hint" style="margin:0 0 12px">Notas: ${esc(c.notas)}</p>` : ''}
      <div class="fld" style="margin-bottom:0"><span>Pagos</span>${c.pagos.length ? `<div class="cx-l">${c.pagos.map(fila).join('')}</div>` : '<p class="hint" style="margin:0">Todavía no has pagado nada.</p>'}</div>`,
    actions: ['|',
      puede && abierto ? { label: 'Encargar pago', onClick: () => { formPago(null, { area_id: c.area_id, cxp_id: c.id, proveedor_id: c.proveedor_id, nombre: c.concepto, monto: '', moneda: c.moneda }); } } : null,
      puede && abierto ? { label: 'Registrar abono', cls: 'primary', onClick: () => { go('#/gasto/nuevo?cxp=' + encodeURIComponent(c.id)); } } : { label: 'Volver', cls: 'ghost' }].filter(Boolean),
    onMount: (el, cerrar) => {
      const be = $('[data-pr-editar]', el); if (be) be.addEventListener('click', () => { cerrar(); formPrestamo(c); });
      const a = $('[data-fijo-edit]', el);
      if (a) a.addEventListener('click', async (ev) => {
        ev.preventDefault();
        const r = await recPorId(fijo.id);
        if (!r) return toast('Ese pago ya no está en la agenda. Actualiza la pantalla.', 'err');
        cerrar(); formPago(r);
      });
    }
  });
}

async function formPrestamo(c) {
  const nuevo = !c, area = nuevo ? await elegirArea() : c.area_id;
  if (!area) return;
  const mon0 = nuevo ? (S.cat.config.moneda_def || 'MXN') : (c.moneda || 'MXN'), conInt0 = !nuevo && +c.total > +c.capital;
  const ult = JSON.parse(LS.get('cg_ult') || '{}'), frecs = S.cat.frecuencias.filter((x) => x !== 'unica');
  const candidatos = (a) => S.cat.usuarios.filter((u) => u.activo && RANK[u.rol] >= RANK.registrador && (u.rol === 'admin' || u.areas === '*' || String(u.areas).split(',').includes(a)));
  const unMesDespues = (ymd) => { const [y, m, d] = parts(ymd), f = new Date(y, m, 1), fin = new Date(y, m + 1, 0).getDate(); return ymdOf(new Date(f.getFullYear(), f.getMonth(), Math.min(d, fin))); };
  const guardar = async (cambios, aviso) => { await api('porpagar.save', { cuenta: Object.assign({ id: c.id }, cambios) }); toast(aviso); router(); };
  modal({
    title: nuevo ? 'Registrar préstamo o crédito' : 'Editar préstamo',
    body: `${nuevo ? areaPick(area) : `<div class="area-pick">${marcaArea(area)}<b>${esc(nomArea(area))}</b><input type="hidden" name="area_id" value="${esc(area)}"></div>`}
      <label class="fld"><span>¿Quién te prestó? *</span><input name="proveedor_nombre" list="dlProvP" maxlength="120" autocomplete="off"${MAY()} placeholder="Banco, persona o empresa" value="${esc(nuevo ? '' : nomProv(c.proveedor_id))}"></label>
      <datalist id="dlProvP">${S.cat.proveedores.filter((x) => x.activo !== false).map((x) => `<option value="${esc(x.nombre)}">`).join('')}</datalist>
      <div class="grid2 stack">
        <label class="fld"><span>¿Cuánto te prestaron? *</span><div class="money-in"><input name="capital" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(nuevo ? '' : fmtMonto(c.capital))}"><select name="moneda" aria-label="Moneda" ${nuevo ? '' : 'disabled'}>${opts(S.cat.monedas.map((x) => ({ value: x, label: x })), mon0)}</select></div></label>
        <label class="fld"><span>¿Cuándo? *</span><input type="date" name="fecha" value="${esc(nuevo ? today() : c.fecha || '')}"></label>
      </div>
      <div class="rb-box" data-pr-int>
        <label class="chk"><input type="checkbox" name="con_int" ${conInt0 ? 'checked' : ''}><span><b>Lleva intereses</b><small>Vas a devolver más de lo que te prestaron</small></span></label>
        <div data-int ${conInt0 ? '' : 'hidden'}>
          <label class="fld"><span>¿Cuánto vas a devolver en total? *</span><input name="total" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(conInt0 ? fmtMonto(c.total) : '')}"></label>
          <p class="hint" data-int-hint></p>
        </div></div>
      ${nuevo ? `<div class="rb-box" data-pr-plan>
        <label class="chk"><input type="checkbox" name="con_plan"><span><b>Lo pago en pagos fijos</b><small>Se agenda solo, con recordatorio, hasta que quede liquidado</small></span></label>
        <div data-plan hidden>
          <div class="grid2 stack"><label class="fld"><span>De cuánto es cada pago *</span><input name="plan_monto" inputmode="decimal" autocomplete="off" placeholder="0.00"></label>
            <label class="fld"><span>Cada cuándo</span><select name="plan_frec">${opts(frecs.map((x) => ({ value: x, label: FREQ[x] || x })), frecs.includes('mensual') ? 'mensual' : frecs[0])}</select></label></div>
          <div class="grid2 stack"><label class="fld"><span>Primer pago *</span><input type="date" name="plan_primera" value="${esc(unMesDespues(today()))}"></label>
            <label class="fld"><span>¿Quién lo paga?</span><select name="plan_resp"></select></label></div>
          <p class="hint" data-plan-hint></p>
        </div></div>` : ''}
      <details class="more" ${nuevo ? '' : 'open'}><summary>Más detalles</summary>
        <label class="fld"><span>Descripción${nuevo ? '' : ' *'}</span><input name="concepto" maxlength="200"${MAY()} placeholder="Si la dejas vacía: Préstamo de quien te prestó" value="${esc(nuevo ? '' : c.concepto)}"></label>
        <label class="fld"><span>Notas</span><textarea name="notas" rows="2" maxlength="500" placeholder="Para qué fue, qué se acordó…">${esc(nuevo ? '' : c.notas || '')}</textarea></label>
      </details>
      ${nuevo ? '<p class="hint">El dinero que te prestan no es un gasto: lo que compres con él se registra aparte, como siempre. De cada pago, solo los intereses cuentan como gasto.</p>'
        : `<p class="hint">${c.estado === 'Cerrada' ? 'Está cerrado: ya no cuenta en lo que debes.' : 'Si ya no vas a pagar lo que falta (te lo perdonaron o se canceló), ciérralo: deja de contar en lo que debes y sus pagos se conservan.'}</p>`}
      <p class="err"></p>`,
    actions: [!nuevo && can('admin') ? { label: 'Quitar', cls: 'danger', onClick: async () => {
      if (!(await confirmar('Quitar préstamo', `Se quitará "${c.concepto}" de «Por pagar». Los pagos que tenía se conservan como gastos normales y su pago fijo deja de agendarse.`, 'Quitar', true))) return false;
      await api('porpagar.delete', { id: c.id }); S.recs = null; toast('Préstamo quitado'); router();
    } } : null,
      nuevo ? null : c.estado === 'Cerrada' ? { label: 'Reabrir', onClick: () => guardar({ estatus: 'Abierta' }, 'Préstamo reabierto') }
        : c.estado === 'Abierta' ? { label: 'Cerrar préstamo', onClick: async () => {
          if (!(await confirmar('Cerrar préstamo', `Debes ${money(c.saldo, c.moneda)} de "${c.concepto}". Al cerrarlo ya no cuenta en lo que debes y su pago fijo deja de agendarse.`, 'Cerrar préstamo'))) return false;
          S.recs = null; await guardar({ estatus: 'Cerrada' }, 'Préstamo cerrado');
        } } : null,
      '|', { label: 'Cancelar', cls: 'ghost' }, { label: nuevo ? 'Registrar préstamo' : 'Guardar', cls: 'primary', onClick: async (el) => {
        const q = (k) => $(`[name=${k}]`, el), v = (k) => (q(k) ? q(k).value.trim() : '');
        const falta = (k, msj) => { q(k).focus(); return new Error(msj); };
        const pn = v('proveedor_nombre'), capital = parseMonto(v('capital'));
        if (!pn) throw falta('proveedor_nombre', 'Escribe quién te prestó');
        if (!(capital > 0)) throw falta('capital', 'Escribe cuánto te prestaron');
        if (!v('fecha')) throw falta('fecha', 'Indica cuándo te lo prestaron');
        let total = '';
        if (q('con_int').checked) {
          total = parseMonto(v('total'));
          if (!(total > 0)) throw falta('total', 'Escribe cuánto vas a devolver en total');
          if (total < capital) throw falta('total', 'Lo que vas a devolver no puede ser menos de lo que te prestaron');
        }
        if (!nuevo && !v('concepto')) throw falta('concepto', 'Escribe la descripción');
        const hit = S.cat.proveedores.find((x) => x.nombre.toLowerCase() === pn.toLowerCase());
        const d = { tipo: 'prestamo', area_id: v('area_id'), capital, total, fecha: v('fecha'), concepto: v('concepto'), notas: v('notas') };
        if (hit) d.proveedor_id = hit.id; else d.proveedor_nombre = pn;
        if (!nuevo) { await api('porpagar.save', { cuenta: Object.assign({ id: c.id }, d) }); if (!hit) await loadInit().catch(() => {}); S.recs = null; toast('Préstamo guardado'); router(); return; }
        d.moneda = v('moneda') || mon0;
        if (q('con_plan').checked) {
          const pm = parseMonto(v('plan_monto'));
          if (!(pm > 0)) throw falta('plan_monto', 'Escribe de cuánto es cada pago');
          if (pm > (total || capital)) throw falta('plan_monto', 'Cada pago no puede ser mayor que lo que vas a devolver');
          if (!v('plan_primera')) throw falta('plan_primera', 'Indica la fecha del primer pago');
          d.plan = { monto: pm, frecuencia: v('plan_frec'), primera: v('plan_primera'), responsable_id: v('plan_resp'), pide_comprobante: true };
        }
        await api('porpagar.save', { cuenta: d });
        if (d.plan) LS.set('cg_ult', JSON.stringify(Object.assign({}, ult, { encargado: d.plan.responsable_id })));
        if (!hit) await loadInit().catch(() => {});
        S.recs = null;
        toastS('listo', d.plan ? (d.plan.responsable_id && d.plan.responsable_id !== S.user.id ? `Préstamo registrado. Sus pagos quedaron encargados a ${nomUser(d.plan.responsable_id)}` : 'Préstamo registrado y sus pagos agendados') : 'Préstamo registrado');
        if (/^#\x2Fporpagar\?ver=prestamos/.test(location.hash)) router(); else go('#/porpagar?ver=prestamos');
      } }].filter(Boolean),
    onMount: (el) => {
      const q = (k) => $(`[name=${k}]`, el);
      const dinero = (k) => { const f = q(k); if (f) f.addEventListener('blur', () => { const n = parseMonto(f.value); f.value = n ? fmtMonto(n) : ''; }); };
      ['capital', 'total', 'plan_monto'].forEach(dinero);
      const mon = () => (q('moneda') && q('moneda').value) || mon0;
      const pintar = () => {
        const cap = parseMonto(q('capital').value), conI = q('con_int').checked, tot = conI ? parseMonto(q('total').value) : cap;
        $('[data-int]', el).hidden = !conI;
        $('[data-int-hint]', el).textContent = !conI ? '' : !(tot > 0) || !(cap > 0) ? 'Es todo lo que vas a pagar: lo prestado más los intereses.'
          : tot < cap ? 'No puede ser menos de lo que te prestaron.' : `Intereses: ${money(r2(tot - cap), mon())} (${(Math.round((tot - cap) / cap * 1000) / 10).toLocaleString('es-MX')}% de lo prestado). Cada pago lleva su parte.`;
        if (!q('con_plan')) return;
        const conP = q('con_plan').checked, pm = parseMonto(q('plan_monto').value), debe = tot >= cap ? tot : cap;
        $('[data-plan]', el).hidden = !conP;
        let h = 'Sale en la agenda de quien lo paga, con su recordatorio. Cuando el préstamo quede liquidado deja de agendarse.';
        if (conP && pm > 0 && debe > 0) {
          const n = Math.ceil(debe / pm - 1e-9), ultimo = r2(debe - pm * (n - 1));
          h = pm > debe ? 'Cada pago no puede ser mayor que lo que vas a devolver.' : n === 1 ? `Un solo pago de ${money(debe, mon())}.`
            : `Serían ${n} pagos${ultimo < pm - 0.004 ? `; el último, de ${money(ultimo, mon())}` : ''}. Al liquidarse deja de agendarse solo.`;
        }
        $('[data-plan-hint]', el).textContent = conP ? h : '';
      };
      const pintarResp = () => {
        if (!q('plan_resp')) return;
        const cs = candidatos(q('area_id').value), k = q('plan_resp').value || (cs.some((u) => u.id === ult.encargado) ? ult.encargado : '');
        q('plan_resp').innerHTML = opts(cs.map((u) => ({ value: u.id, label: u.id === S.user.id ? `${u.nombre} (yo)` : u.nombre })), cs.some((u) => u.id === k) ? k : '', 'Nadie en específico');
      };
      pintarResp(); pintar();
      enlazarArea(el, pintarResp);
      el.addEventListener('input', () => { $('.err', el).textContent = ''; pintar(); });
      el.addEventListener('change', pintar);
      q('con_int').addEventListener('change', () => { if (q('con_int').checked) q('total').focus(); });
      if (q('con_plan')) q('con_plan').addEventListener('change', () => { if (q('con_plan').checked) q('plan_monto').focus(); });
      
      if (q('plan_primera')) {
        let tocada = false;
        q('plan_primera').addEventListener('input', () => { tocada = true; });
        q('fecha').addEventListener('change', () => { if (!tocada && q('fecha').value) q('plan_primera').value = unMesDespues(q('fecha').value); });
      }
    }
  });
}

function modalCuenta(c) {
  if (!c) return;
  if (esPrest(c)) return modalPrestamo(c);
  const puede = can('asistente');
  const fila = (p) => `<div class="cx-p"><div><b>${esc(p.concepto)}</b><small>${esc([p.estado, p.fecha ? fdate(p.fecha) : ''].filter(Boolean).join(' · '))}</small></div><span class="${p.estado === 'Pagado' ? '' : 'muted'}">${money(p.monto, c.moneda)}</span></div>`;
  modal({
    title: 'Cuenta por pagar',
    body: `<p class="pg-t"><b>${esc(c.concepto)}</b><br><small class="muted">${esc([nomArea(c.area_id), nomProv(c.proveedor_id), c.estado === 'Abierta' ? '' : c.estado].filter(Boolean).join(' · '))}</small></p>
      <div class="rb-nums"><div><span>Total</span><b>${money(c.total, c.moneda)}</b></div><div><span>Pagado</span><b>${money(c.pagado, c.moneda)}</b></div><div><span>Falta</span><b>${money(c.saldo, c.moneda)}</b></div></div>
      <div class="prog"><i style="width:${c.total > 0 ? Math.min(100, c.pagado / c.total * 100).toFixed(1) : 0}%"></i></div>
      ${c.estado !== 'Abierta' ? (c.estado === 'Cerrada' && c.saldo > 0 ? '<p class="hint" style="margin:0 0 12px">Se cerró sin liquidar: lo que falta ya no se va a pagar.</p>' : '')
        : c.camino ? `<p class="hint" style="margin:0 0 12px">De lo que falta, ${money(c.camino, c.moneda)} ya ${c.camino === c.saldo ? 'está' : 'están'} en camino (pedido o encargado, aún sin pagar)${c.por_encargar > 0 ? ` y ${money(c.por_encargar, c.moneda)} todavía no se encargan` : ''}.</p>`
          : '<p class="hint" style="margin:0 0 12px">De lo que falta todavía no hay nada pedido ni encargado.</p>'}
      ${c.notas ? `<p class="hint" style="margin:0 0 12px">Notas: ${esc(c.notas)}</p>` : ''}
      ${c.cobrar_a && nomDeu(c.cobrar_a) ? `<p class="hint" data-cx-rb style="margin:0 0 12px">Te reembolsa ${esc(nomDeu(c.cobrar_a))}: ${esc(c.rb_parte && !/^[\d.]+$/.test(c.rb_parte) ? c.rb_parte + ', ' : '')}${money(c.reembolso, c.moneda)} de ${money(c.total, c.moneda)}. Cada pago queda por cobrar en su parte.</p>` : ''}
      <div class="fld" style="margin-bottom:0"><span>Pagos de esta cuenta</span>${c.pagos.length ? `<div class="cx-l">${c.pagos.map(fila).join('')}</div>` : '<p class="hint" style="margin:0">Todavía no tiene pagos.</p>'}</div>`,
    actions: [puede ? { label: 'Editar', onClick: () => { modalCuentaEditar(c); } } : null, '|', { label: 'Volver', cls: 'ghost' },
      puede && c.estado === 'Abierta' ? { label: 'Encargar pago', cls: 'primary', onClick: () => {
        formPago(null, { area_id: c.area_id, cxp_id: c.id, proveedor_id: c.proveedor_id, nombre: c.concepto, monto: c.por_encargar > 0 ? c.por_encargar : '', moneda: c.moneda });
      } } : null].filter(Boolean)
  });
}

const rbCuentaOn = () => v1230() && cobrarOn() && verTotales();
function cajaRbCuenta(c) {
  const id = c.cobrar_a && nomDeu(c.cobrar_a) ? c.cobrar_a : '', parte = id ? String(c.rb_parte || '') : '';
  const val = /^[\d.]+$/.test(parte) ? fmtMonto(+parte) : parte;
  return `<div class="rb-box" data-rb>
      <label class="chk"><input type="checkbox" name="reembolsable" ${id ? 'checked' : ''}><span><b>Me lo reembolsan</b><small>Una parte la ponen otros (tus socios) y te la van a pagar</small></span></label>
      <div data-rb-campos ${id ? '' : 'hidden'}>
        <div class="grid2 stack">
          <label class="fld"><span>¿Quién te lo reembolsa? *</span><input name="cobrar_nombre" list="dlDeuCx" maxlength="120" autocomplete="off"${MAY()} placeholder="Escribe o elige" value="${esc(nomDeu(id))}"></label>
          <label class="fld"><span>¿Cuánto te reembolsa?</span><input name="rb_parte" inputmode="decimal" placeholder="Todo" value="${esc(val)}"></label>
        </div>
        ${partesRb()}
        <datalist id="dlDeuCx">${S.cat.contactos.filter((x) => x.activo || x.id === id).map((x) => `<option value="${esc(x.nombre)}">`).join('')}</datalist>
        <p class="hint" data-rb-hint></p>
      </div></div>`;
}

function enlazarRbCuenta(el, c, leerTotal, mon) {
  const caja = $('[data-rb]', el);
  if (!caja) return null;
  const chk = $('[name=reembolsable]', caja), fn = $('[name=cobrar_nombre]', caja), fp = $('[name=rb_parte]', caja);
  const id0 = c.cobrar_a && nomDeu(c.cobrar_a) ? c.cobrar_a : '';
  const pintar = () => {
    $('[data-rb-campos]', caja).hidden = !chk.checked;
    const t = leerTotal(), rp = parteReembolso(fp.value, t), pc = fp.value.trim() ? rp.n : t;
    $('[data-rb-hint]', caja).textContent = rp.mal ? rp.mal : pc > t ? 'No puede ser mayor al total de la cuenta.'
      : `${rp.parte ? rp.parte + ' de ' + money(t, mon) + ': te' : 'De ' + money(t, mon) + ', te'} reembolsan ${money(pc, mon)}${pc < t ? ` y ${money(t - pc, mon)} cuentan como gasto tuyo` : ''}. Se aplica a sus pagos, los ya hechos y los que vengan.`;
  };
  chk.addEventListener('change', () => { pintar(); if (chk.checked && !fn.value) fn.focus(); });
  fp.addEventListener('input', pintar);
  fp.addEventListener('blur', () => { const r = parteReembolso(fp.value, 0); if (!r.parte) fp.value = r.n ? fmtMonto(r.n) : ''; });
  enlazarPartesRb(caja, fp, pintar);
  pintar();
  return {
    pintar,
    leer: () => {
      const d = { cobrar_a: '' };
      if (!chk.checked) return d;
      const nombre = fn.value.trim(), t = leerTotal(), rp = parteReembolso(fp.value, t);
      if (!nombre) { fn.focus(); throw new Error('Escribe quién te lo va a reembolsar'); }
      if (rp.mal) { fp.focus(); throw new Error(rp.mal); }
      if (!rp.parte && rp.n > t) { fp.focus(); throw new Error('Lo que te reembolsan no puede ser mayor al total de la cuenta'); }
      const hit = buscarDeudor(nombre);
      if (id0 && nombre.toLowerCase() === nomDeu(id0).toLowerCase()) d.cobrar_a = id0;
      else if (hit) d.cobrar_a = hit.id;
      else { delete d.cobrar_a; d.cobrar_nombre = nombre; }
      d.rb_parte = rp.parte || (rp.n > 0 ? String(rp.n) : '');
      return d;
    }
  };
}

function modalCuentaEditar(c) {
  let rb = null; 
  const guardar = async (cambios, aviso) => { await api('porpagar.save', { cuenta: Object.assign({ id: c.id }, cambios) }); toast(aviso); router(); };
  modal({
    title: 'Editar cuenta por pagar',
    body: `<label class="fld"><span>Descripción *</span><input name="concepto" maxlength="200"${MAY()} value="${esc(c.concepto)}"></label>
      <label class="fld"><span>Total de la cotización *</span><div class="money-in"><input name="total" inputmode="decimal" value="${esc(fmtMonto(c.total))}"><select disabled aria-label="Moneda"><option>${esc(c.moneda)}</option></select></div></label>
      <label class="fld"><span>Notas</span><textarea name="notas" rows="2" maxlength="500" placeholder="Qué incluye, con quién se acordó…">${esc(c.notas || '')}</textarea></label>
      ${rbCuentaOn() ? cajaRbCuenta(c) : ''}
      <p class="hint">${c.estado === 'Cerrada' ? 'Está cerrada: ya no cuenta en lo que falta por pagar.' : 'Si ya no se va a pagar lo que falta, ciérrala: deja de contar en «Por pagar» y sus pagos se conservan.'}</p>
      <p class="err"></p>`,
    actions: [can('admin') ? { label: 'Quitar', cls: 'danger', onClick: async () => {
      if (!(await confirmar('Quitar cuenta por pagar', `Se quitará "${c.concepto}" de «Por pagar». Los pagos que tenía se conservan; solo dejan de sumarse a esta cuenta.`, 'Quitar', true))) return false;
      await api('porpagar.delete', { id: c.id }); toast('Cuenta quitada'); router();
    } } : null,
      c.estado === 'Cerrada' ? { label: 'Reabrir', onClick: () => guardar({ estatus: 'Abierta' }, 'Cuenta reabierta') }
        : c.estado === 'Abierta' ? { label: 'Cerrar cuenta', onClick: async () => {
          if (!(await confirmar('Cerrar cuenta', `Faltan ${money(c.saldo, c.moneda)} de "${c.concepto}". Al cerrarla ya no cuenta en lo que falta por pagar.`, 'Cerrar cuenta'))) return false;
          await guardar({ estatus: 'Cerrada' }, 'Cuenta cerrada');
        } } : null,
      '|', { label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar', cls: 'primary', onClick: async (el) => {
        const v = (k) => $(`[name=${k}]`, el).value.trim(), total = parseMonto(v('total'));
        if (!v('concepto')) throw new Error('Escribe la descripción');
        if (!(total > 0)) throw new Error('Escribe el total de la cotización');
        await guardar(Object.assign({ concepto: v('concepto'), total, notas: v('notas') }, rb ? rb.leer() : {}), 'Cuenta guardada');
      } }].filter(Boolean),
    onMount: (el) => {
      const ft = $('[name=total]', el);
      ft.addEventListener('blur', () => { const n = parseMonto(ft.value); ft.value = n ? fmtMonto(n) : ''; });
      rb = enlazarRbCuenta(el, c, () => parseMonto(ft.value), c.moneda);
      ft.addEventListener('input', () => { if (rb) rb.pintar(); });
      el.addEventListener('input', () => { $('.err', el).textContent = ''; });
    }
  });
}
