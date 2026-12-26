/* ARCAPAY: «Por enviar», lo capturado sin señal que sigue en este teléfono. */
'use strict';
trozo('porenviar', '1.30.0');
const PE_ESTADO = { espera: ['Se manda solo cuando haya señal.', 'esp'], duda: ['Se cortó la señal al mandarlo. Se comprueba y se manda solo.', 'esp'], enviando: ['Enviando…', 'esp'] };
const horaLocal = (t) => { const f = new Date(t), p = (n) => String(n).padStart(2, '0'), d = `${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}`; return `${d === today() ? 'hoy' : 'el ' + fdate(d)} a las ${horaTxt(p(f.getHours()) + ':' + p(f.getMinutes()))}`; };
function peLista(e) {
  const n = e.marcas.length, mal = e.estado === 'error';
  return `<div class="pe" data-pe="${esc(e.id)}"><div class="pe-h"><div><b>${esc(e.resumen.concepto || 'Lista de compras')}</b>
      <small>${esc(['Lista de compras', e.resumen.area_id ? nomArea(e.resumen.area_id) : ''].filter(Boolean).join(' · '))}</small>
      <small>${esc(`${plural(n, 'producto marcado', 'productos marcados')} desde ${horaLocal(e.t)}`)}</small></div></div>
    <p class="pe-e ${mal ? 'mal' : 'esp'}">${esc(mal ? e.error : PE_ESTADO.espera[0])}</p>
    <div class="actions"><button type="button" class="btn sm ghost" data-a="quitar">Quitar</button>${mal ? '<button type="button" class="btn sm primary" data-a="otra">Intentar otra vez</button>' : ''}</div></div>`;
}
function peItem(e) {
  if (e.lista) return peLista(e);
  const r = e.resumen, mal = e.estado === 'error' || e.estado === 'revisar', [txt, cls] = mal ? [e.error, 'mal'] : PE_ESTADO[e.estado] || PE_ESTADO.espera;
  return `<div class="pe" data-pe="${esc(e.id)}"><div class="pe-h"><div><b>${esc(r.concepto || 'Captura')}</b>
      <small>${esc([r.clase, r.area_id ? nomArea(r.area_id) : '', r.quien].filter(Boolean).join(' · '))}</small>
      <small>${esc(['Capturado ' + horaLocal(e.t), e.archivos.length ? plural(e.archivos.length, 'comprobante') : ''].filter(Boolean).join(' · '))}</small></div>
      ${+r.monto > 0 ? `<b class="pe-m">${esc(money(r.monto, r.moneda || 'MXN'))}</b>` : ''}</div>
    <p class="pe-e ${cls}">${esc(txt)}${e.estado === 'revisar' ? ' Búscalo en la app antes de decidir.' : ''}</p>
    <div class="actions"><button type="button" class="btn sm ghost" data-a="ver">Ver</button>
      ${e.estado === 'revisar' ? '<button type="button" class="btn sm" data-a="forzar">No está, enviarlo</button><button type="button" class="btn sm primary" data-a="ya">Ya está, quitarlo</button>'
    : e.estado === 'error' ? '<button type="button" class="btn sm" data-a="quitar">Quitar</button><button type="button" class="btn sm primary" data-a="otra">Intentar otra vez</button>'
      : e.estado === 'enviando' ? '' : '<button type="button" class="btn sm ghost" data-a="quitar">Quitar</button>'}</div></div>`;
}
async function vPorEnviar() {
  const ok = guard();
  await SALIDA.refrescar();
  if (!ok()) return;
  const l = SALIDA.todo(), hay = l.some((e) => !['error', 'revisar'].includes(e.estado));
  view(`<a class="back" href="#/inicio">${ic('chevL')}Inicio</a>
    <header class="ph"><div><h1>Por enviar</h1><p class="sub">Lo que registraste sin señal. Está guardado en ${ESTE} y todavía no lo ve nadie más.</p></div></header>
    ${hay ? `<button type="button" class="btn primary block" id="bEnviar" style="margin-bottom:14px">${ic('send')}Enviar ahora</button>` : ''}
    <section class="card">${l.map(peItem).join('') || empty('Todo está enviado', 'check')}</section>
    ${l.length ? '<p class="hint">No borres los datos de Chrome ni desinstales la app mientras tengas capturas aquí: se perderían.</p>' : ''}`);
  const be = $('#bEnviar');
  if (be) be.addEventListener('click', async () => { be.disabled = true; be.innerHTML = '<span class="spin"></span> Enviando…'; await SALIDA.mandar(true); if (ok()) router(); });
  $$('[data-pe]').forEach((el) => el.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-a]'), e = b && l.find((x) => x.id === el.dataset.pe);
    if (!e) return;
    const a = b.dataset.a, nombre = (e.resumen && e.resumen.concepto) || 'esta captura';
    if (a === 'ver') { modalPorEnviar(e); return; }
    if (a === 'quitar' && !(await confirmar('¿Quitar sin enviar?', e.lista ? `Lo que marcaste en «${nombre}» se borra de ${ESTE} y los demás no lo verán.` : e.gid ? `«${nombre}» ya quedó registrado; lo que se quita es el comprobante que falta subir.` : `«${nombre}» y sus comprobantes se borran de ${ESTE} y no llegan a ARCAPAY.`, 'Quitar', true))) return;
    if (a === 'ya' && !(await confirmar('¿Ya está registrado?', `«${nombre}» se quita de ${ESTE} sin mandarlo otra vez.`, 'Sí, quitarlo'))) return;
    if (a === 'forzar' && !(await confirmar('¿Enviarlo de todos modos?', 'Si ya estaba registrado, quedará dos veces.', 'Enviarlo'))) return;
    $$('button', el).forEach((x) => { x.disabled = true; });
    try {
      if (e.lista && a === 'quitar') { await ENVIOS.quitarLista(S.user.id, e.rec); toast('Quitado de ' + ESTE); }
      else if (e.lista) { await ENVIOS.reintentarLista(S.user.id, e.rec); await SALIDA.refrescar(); await SALIDA.mandar(true); }
      else if (a === 'quitar' || a === 'ya') { await ENVIOS.quitar(e.id); toast('Quitado de ' + ESTE); }
      else { await ENVIOS.reintentar(e.id, a === 'forzar'); await SALIDA.refrescar(); await SALIDA.mandar(true); }
    } catch (er) { toast('No se pudo. Inténtalo otra vez.', 'err'); }
    if (ok()) router();
  }));
}
function modalPorEnviar(e) {
  const r = e.resumen, urls = [], f = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '');
  const p = e.payload.gasto || e.payload.sol || e.payload;
  modal({
    title: r.clase || 'Captura',
    body: `<p class="pg-t"><b>${esc(r.concepto || '')}</b></p><dl class="kv">${f('Monto', +r.monto > 0 ? money(r.monto, r.moneda || 'MXN') : '')}${f('Área', r.area_id ? nomArea(r.area_id) : '')}${f('Proveedor', r.quien)}${f('Fecha', r.fecha ? fdate(r.fecha) : '')}${f('Forma de pago', r.forma)}${f('Referencia', p.referencia)}${f('Notas', p.notas || p.nota)}${f('Capturado', horaLocal(e.t))}</dl><div class="pe-fotos"></div>`,
    actions: [{ label: 'Cerrar', cls: 'primary' }],
    onClose: () => urls.forEach((u) => URL.revokeObjectURL(u)),
    onMount: async (el) => {
      const caja = $('.pe-fotos', el);
      for (let i = 0; i < e.archivos.length; i++) {
        const b = await ENVIOS.archivo(e, i).catch(() => null);
        if (!el.isConnected) return;
        if (!b) { caja.insertAdjacentHTML('beforeend', '<a>No se pudo abrir</a>'); continue; }
        const u = URL.createObjectURL(b), a = document.createElement('a');
        urls.push(u);
        a.href = u; a.download = e.archivos[i].nombre; a.setAttribute('aria-label', 'Descargar ' + e.archivos[i].nombre);
        if (/^image\//.test(b.type)) { const im = document.createElement('img'); im.src = u; im.alt = e.archivos[i].tipo_doc; a.appendChild(im); } else a.textContent = e.archivos[i].nombre;
        caja.appendChild(a);
      }
    }
  });
}
