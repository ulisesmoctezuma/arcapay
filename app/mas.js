/* ARCAPAY: Más: novedades, contraseña, huella y velocidad. */
'use strict';
trozo('mas', '1.32.0');
function vMas() {
  view(`<header class="ph"><div><h1>Más</h1><p class="sub">${esc(S.user.nombre)} · ${esc(ROL[S.user.rol][0])}</p></div></header>
    <section class="card" style="padding:4px 12px">
      ${esSolicitante() ? '' : sinPestanaSol() ? `<a class="li" href="#/solicitudes" id="lMias">${ic('inbox')}<div class="li-main"><b>Mis solicitudes</b><small>Lo que tú pediste y cómo va</small></div>${ic('chevR', 'muted')}</a>`
        : `<a class="li" href="#/solicitudes">${ic('inbox')}<div class="li-main"><b>Solicitudes de pago</b><small>Pedir, autorizar y dar seguimiento</small></div>${ic('chevR', 'muted')}</a>`}
      ${cobrarOn() && verTotales() ? `<a class="li" href="#/cobrar">${ic('cobrar')}<div class="li-main"><b>Por cobrar</b><small>Lo que te van a reembolsar</small></div>${ic('chevR', 'muted')}</a>` : ''}
      ${v160() && verTotales() ? `<a class="li" href="#/porpagar">${ic('parcial')}<div class="li-main"><b>Por pagar</b><small>${v170() ? 'Anticipos, saldos y lo que te prestaron' : 'Anticipos y saldos de lo que se paga en partes'}</small></div>${ic('chevR', 'muted')}</a>` : ''}
      ${v1130() && can('admin') ? `<a class="li" href="#/efectivo" id="lEfectivo">${ic('billete')}<div class="li-main"><b>Efectivo</b><small>El que le das a tu equipo y cuánto le queda</small></div>${ic('chevR', 'muted')}</a>` : ''}
      ${segurosOn() ? `<a class="li" href="#/seguros" id="lSeguros">${ic('shield')}<div class="li-main"><b>Pólizas y garantías</b><small>${can('admin') ? 'Seguros de auto y de gastos médicos, y garantías' : 'Las que te compartieron, para consultarlas'}</small></div>${ic('chevR', 'muted')}</a>` : ''}
      ${verTotales() ? `<a class="li" href="#/reportes">${ic('chart')}<div class="li-main"><b>Reportes</b><small>Totales por área, tipo de pago y proveedor</small></div>${ic('chevR', 'muted')}</a>` : ''}
      ${avisosOn() ? `<a class="li" href="#/avisos" id="lAvisos">${ic('chat')}<div class="li-main"><b>Avisos por WhatsApp</b><small>Mensajes rápidos, ya escritos</small></div>${ic('chevR', 'muted')}</a>` : ''}
      ${can('asistente') ? `<a class="li" href="#/admin">${ic('sliders')}<div class="li-main"><b>${can('admin') ? 'Administración' : 'Proveedores'}</b><small>${can('admin') ? 'Usuarios, áreas, cuentas y configuración' : 'Catálogo de proveedores'}</small></div>${ic('chevR', 'muted')}</a>` : ''}
      ${S.installEvt ? `<a class="li" href="#" id="lInst">${ic('phone')}<div class="li-main"><b>Instalar app</b><small>Ícono en tu pantalla de inicio</small></div></a>` : ''}
      <label class="li" for="swSon">${ic('sonido')}<div class="li-main"><b>Sonidos</b><small>Uno discreto al registrar un pago o guardar</small></div><input type="checkbox" id="swSon" class="switch" role="switch" ${sonidosOn() ? 'checked' : ''}></label>
      ${avisosTelOn() ? `<label class="li" for="swAv">${ic('bell')}<div class="li-main"><b>Avisos en ${ESTE}</b><small id="avSub">${can('admin') ? 'Lo que vence y las pólizas por renovar' : 'Tus pendientes que vencen'}, aunque la app esté cerrada</small></div><input type="checkbox" id="swAv" class="switch" role="switch" aria-describedby="avSub"></label>` : ''}
      <a class="li" href="#" id="lNov">${ic('wand')}<div class="li-main"><b>Novedades</b><small>Lo que trae cada versión de ARCAPAY</small></div>${ic('chevR', 'muted')}</a>
      <a class="li" href="#/password">${ic('key')}<div class="li-main"><b>Cambiar contraseña</b></div>${ic('chevR', 'muted')}</a>
      <a class="li" href="#" data-logout>${ic('logout')}<div class="li-main"><b>Cerrar sesión</b></div></a>
    </section><div id="masHuella"></div><div id="masVel"></div><p class="hint" style="text-align:center">ARCAPAY v${APP_VERSION}${S.cat.version && S.cat.version !== APP_VERSION ? ` · servidor v${esc(S.cat.version)}` : ''}</p>`);
  const li = $('#lInst'); if (li) li.addEventListener('click', (e) => { e.preventDefault(); instalar(); });
  $('#lNov').addEventListener('click', (e) => { e.preventDefault(); verNovedades(NOVEDADES.filter((n) => !n.si || n.si()), 'Novedades'); });
  $('#swSon').addEventListener('change', (e) => { LS.set('cg_sonidos', e.target.checked ? 'si' : 'no'); if (e.target.checked) sonar('listo'); toast(e.target.checked ? 'Sonidos encendidos' : 'Sonidos apagados'); });
  if (avisosTelOn()) enlazarAvisosTel();
  seccionHuella();
  seccionVelocidad();
}
function vPassword() {
  const forzado = S.user.debe_cambiar;
  view(`<header class="ph"><div><h1>${forzado ? 'Crea tu contraseña' : 'Cambiar contraseña'}</h1>${forzado ? '<p class="sub">Por seguridad, reemplaza la contraseña temporal antes de continuar.</p>' : ''}</div></header>
    <section class="card" style="max-width:460px"><form id="fp">
      <label class="fld"><span>Contraseña actual${forzado ? ' (la temporal)' : ''}</span><input type="password" name="actual" autocomplete="current-password"></label>
      <label class="fld"><span>Nueva contraseña</span><input type="password" name="nueva" autocomplete="new-password"><p class="hint">Mínimo 8 caracteres, con letras y números.</p></label>
      <label class="fld"><span>Confirmar nueva contraseña</span><input type="password" name="conf" autocomplete="new-password"></label>
      <p class="err"></p><button class="btn primary block" type="submit">Guardar contraseña</button></form></section>`);
  ojos($('#fp'));
  $('#fp').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target, er = $('.err', f), b = $('button[type=submit]', f);
    if (f.nueva.value !== f.conf.value) { er.textContent = 'Las contraseñas no coinciden'; return; }
    b.disabled = true;
    try {
      const r = await api('auth.password', { actual: f.actual.value, nueva: f.nueva.value, agente: navigator.userAgent.slice(0, 100), llave: (HUELLA.local() || {}).id });
      S.token = r.token; LS.set('cg_token', r.token); S.user = r.user; S.cat.user = r.user;
      toast('Contraseña actualizada');
      renderShell(); go('#/inicio', true);
    } catch (e) { er.textContent = e.message; b.disabled = false; }
  });
}
const seg = (ms) => (ms < 100 ? 'menos de 0.1 s' : (ms / 1000).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s');
function equipoTxt() {
  const u = navigator.userAgent;
  const so = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iPhone' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'Dispositivo';
  const nav = /Edg\x2F/.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung' : /Chrome\x2F/.test(u) ? 'Chrome' : /Firefox\x2F/.test(u) ? 'Firefox' : /Safari\x2F/.test(u) ? 'Safari' : '';
  return nav ? so + ' · ' + nav : so;
}
async function activarHuella() {
  const { reto } = await api('huella.reto');
  let cred;
  try {
    cred = await navigator.credentials.create({ publicKey: {
      challenge: deB64u(reto), rp: { name: 'ARCAPAY', id: location.hostname },
      user: { id: new TextEncoder().encode(S.user.id), name: S.user.usuario, displayName: S.user.nombre || S.user.usuario },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      timeout: 60000, attestation: 'none' } });
  } catch (e) { throw errHuella(e); }
  const rs = cred.response, pk = rs.getPublicKey ? rs.getPublicKey() : null, ad = rs.getAuthenticatorData ? rs.getAuthenticatorData() : null;
  if (!pk || !ad) throw new Error('Este navegador no permite usar la huella aquí. Actualiza Chrome.');
  const r = await api('huella.alta', { id: cred.id, clientData: b64u(rs.clientDataJSON), authData: b64u(ad), llave: b64u(pk), alg: rs.getPublicKeyAlgorithm(), equipo: equipoTxt() });
  LS.set('cg_huella', JSON.stringify({ id: cred.id, kid: r.id, uid: S.user.id, usuario: S.user.usuario, nombre: primerNom(S.user.nombre) }));
  marcarActividad();
  setTimeout(() => RETO.guardar(), 2000);
  return r;
}

async function seccionHuella() {
  const box = $('#masHuella');
  if (!box || !v190() || !S.cat.huella || S.vista || !(await HUELLA.disponible())) return;
  let items = [];
  try { items = (await api('huella.lista')).items || []; } catch (e) { items = []; }
  if (!box.isConnected) return;
  const loc = HUELLA.local(), aqui = HUELLA.mia() && items.some((k) => k.id === loc.kid);
  if (HUELLA.local() && !aqui && HUELLA.mia()) LS.del('cg_huella'); 
  const otros = items.filter((k) => !(aqui && k.id === loc.kid));
  box.innerHTML = `<section class="card" style="padding:4px 12px">
    <label class="li" for="swHuella">${ic('huella')}<div class="li-main"><b>Entrar con huella</b><small>En este dispositivo. Si la app se queda abierta sin usar, se bloquea sola a los ${BLOQUEO_MIN} minutos.</small></div><input type="checkbox" id="swHuella" class="switch" role="switch" ${aqui ? 'checked' : ''}></label>
    ${otros.length ? `<div class="hu-otros"><p class="hint">Otros dispositivos con tu huella</p>${otros.map((k) => `<div class="hu-k"><span>${esc(k.equipo)}<small>${k.usado ? 'Usada el ' + esc(fdate(String(k.usado).slice(0, 10))) : 'Activada el ' + esc(fdate(String(k.creado).slice(0, 10)))}</small></span><button type="button" class="btn sm" data-hu-quitar="${esc(k.id)}" aria-label="Quitar la huella de ${esc(k.equipo)}">Quitar</button></div>`).join('')}</div>` : ''}
  </section>`;
  const sw = $('#swHuella', box);
  sw.addEventListener('change', async () => {
    sw.disabled = true;
    try {
      if (sw.checked) { await activarHuella(); toastS('listo', 'Listo: la próxima vez entra con tu huella'); }
      else { const l = HUELLA.local(); if (l && l.kid) await api('huella.quitar', { id: l.kid }).catch(() => {}); LS.del('cg_huella'); toast('Huella quitada de este dispositivo'); }
    } catch (e) { sw.checked = !sw.checked; toast(e.message, 'err'); }
    finally { sw.disabled = false; seccionHuella(); }
  });
  $$('[data-hu-quitar]', box).forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await api('huella.quitar', { id: b.dataset.huQuitar }); toast('Huella quitada de ese dispositivo'); seccionHuella(); }
    catch (e) { b.disabled = false; toast(e.message, 'err'); }
  }));
}

function seccionVelocidad() {
  const box = $('#masVel');
  if (!box || !can('admin')) return;
  const red = TIEMPOS.api.filter((x) => !x.cache && x.srv !== null && x.a !== 'ping');
  const prom = (arr, k) => (arr.length ? arr.reduce((s, x) => s + x[k], 0) / arr.length : 0);
  const pant = TIEMPOS.pantallas.filter((x) => x.ruta !== '/mas'), alInstante = pant.filter((x) => x.cache).length;
  const ap = TIEMPOS.apertura;
  box.innerHTML = `<section class="card vel"><div class="card-h"><h3>${ic('clock')}Velocidad de la app</h3></div>
    <div class="vel-g">
      <div><small>Al abrir, la primera pantalla apareció en</small><b>${ap ? seg(ap.ms) : '—'}</b><small>${ap ? (ap.cache ? 'con lo guardado en este dispositivo' : 'esperando al servidor') : ''}</small></div>
      <div><small>Cada consulta al servidor tarda</small><b>${red.length ? seg(prom(red, 'ms')) : '—'}</b><small>${red.length ? `Google ${seg(prom(red, 'srv'))} + internet ${seg(Math.max(0, prom(red, 'ms') - prom(red, 'srv')))}` : 'aún no hay mediciones'}</small></div>
      <div><small>Pantallas que aparecieron sin esperar</small><b>${pant.length ? `${alInstante} de ${pant.length}` : '—'}</b><small>se actualizan solas en segundo plano</small></div>
    </div><p class="hint" style="margin:8px 0 4px">Mediciones de este dispositivo desde que se abrió la app.</p></section>`;
}
/* Novedades: se muestran una vez por versión, la primera vez que se abre la versión nueva. La más nueva va primero. */
const NOVEDADES = [
  { v: '1.32.0', si: () => dispersaOn(), get puntos() { return can('asistente') ? ['Nómina: junto al monto de cada persona, «Cambiar» lo ajusta solo por esta vez. La siguiente vuelve a lo de siempre.', '¿La va a dispersar alguien más? En la nómina o en cualquier pago toca «Encargar a alguien»: ves un solo total con lo que le toca pagar.', 'Cuando le transfieras, registra una sola transferencia. Cada sueldo o pago cuenta como gasto cuando marcas que ya lo hizo, así nada se cuenta dos veces.'] : ['En cada pago ves si lo va a dispersar alguien más y si ya se le transfirió, para no pagarlo dos veces.']; } },
  { v: '1.31.0', si: () => avisosTelOn() || partesOn(), get puntos() { return ['Los avisos llegan a tu teléfono, aunque ARCAPAY esté cerrada: enciéndelos en Más › «Avisos en este teléfono». Tócalos y se abre justo ese pago.', 'La parte que te reembolsan (2/3, la mitad…) se queda guardada en el pago: la ves en cualquier equipo y se calcula sola cada vez que pones el monto.', '«Deshacer pago» también sirve en una nómina a medias: esa persona vuelve a quedar por pagar.', ...(can('admin') ? ['Garantías: toma la foto del ticket y ARCAPAY llena la tienda, la fecha, el artículo y su precio. La foto se guarda con la garantía.'] : [])]; } },
  { v: '1.30.0', puntos: ['Las listas de compras se palomean sin señal: lo que marques se guarda y se manda solo.', 'Al poner el monto eliges ahí mismo la parte que te reembolsan (2/3, la mitad…), y puedes cambiar la fecha de un pago aunque todavía no sepas el monto.', 'Si adelantas un pago y la siguiente fecha se recorre, un botón la deja en el día de siempre.', '«Deshacer pago», en el detalle: separa un pago registrado donde no era y regresa el pendiente a su fecha.'] },
  { v: '1.29.0', puntos: ['Ya puedes registrar sin señal: gastos, pagos, tareas hechas y solicitudes se guardan en tu teléfono con sus fotos y se mandan solos al volver la señal.', 'Arriba de la pantalla ves lo que falta por enviar. Tócalo para revisarlo o mandarlo en ese momento.', 'La app abre más rápido: carga primero lo que usas y lo demás después.'] },
  { v: '1.28.0', si: () => v1280(), puntos: ['En Pendientes, «Asistente» abre un chat con Claude: escribe o habla, y si te falta decir el día, el monto o quién lo hace, te lo pregunta.', 'También le puedes pedir «en la despensa de hoy agrega leche y huevo»: abre esa lista con los productos ya puestos para que la guardes.', 'Nada se guarda desde el chat: cada encargo lo revisas en el formulario de siempre.'] },
  { v: '1.27.7', puntos: ['El dictado entiende mejor: «Registra una tarea para Saúl…», «y que la guarde», «a cualquier hora», «anótalo en Hogar» o «para mí» ya se acomodan solos y la descripción queda limpia.', 'Si dictas de madrugada, «mañana» es el día que empieza al despertar.'] },
  { v: '1.27.6', puntos: ['Dictar encargos: en Pendientes toca «Dictar» y di algo como «Que Saúl pague la luz el viernes, 1,200». ARCAPAY llena el encargo con quién, qué, monto, fecha y hora.', 'Siempre lo revisas antes de guardarlo, y lo que dictas se entiende en tu teléfono, sin mandarlo a otro servidor.'] },
  { v: '1.27.5', puntos: ['Validar varios pagos a la vez: en la lista, toca «Validar varios», marca los que quieras o «Todos» y confirma. Al terminar puedes deshacerlo con un toque.', 'Mientras eliges, toca el clip de un pago para ver su comprobante sin salir de la lista. El aviso «por validar» de Inicio ya abre la lista lista para elegir.', 'En el detalle de un pago, «Validar y seguir» lo valida y te lleva al siguiente sin validar.', 'Pendientes tiene la pestaña «Hecho hoy» con los pagos, tareas y encargos que ya quedaron en el día; «Por hacer» muestra solo lo que falta.'] },
  { v: '1.27.4', puntos: ['Cuando ARCAPAY se actualiza, aquí te cuenta qué trae la versión nueva.', 'Puedes volver a verlo cuando quieras en Más › Novedades.'] },
  { v: '1.27.3', puntos: ['«Editar» en un pago encargado ya abre siempre, aunque se haya encargado desde otro equipo.'] },
  { v: '1.27.2', puntos: ['Abre al instante desde el teléfono, aunque el internet esté lento.', 'Cuando hay una versión nueva te avisa con un botón para actualizar, y antes te pregunta si dejaste algo sin guardar.', 'La letra ya viene con la app y no espera a Google para verse.'] },
  { v: '1.27.1', puntos: ['En la laptop, los botones y los montos de Pendientes quedan alineados en una sola columna, también en la nómina y en la lista de compras.'] },
  { v: '1.27.0', puntos: ['Nómina: en Encargar › Una nómina pones a cada persona con su monto y sus datos; quien paga lo ve como un solo pendiente y sube el comprobante de cada persona.'] }
];
function verNovedades(lista, titulo, alCerrar) {
  return modal({
    title: titulo,
    body: lista.map((n, i) => `${lista.length > 1 ? `<p class="hint" style="margin:${i ? '14px' : '0'} 0 4px">Versión ${esc(n.v)}</p>` : ''}<ul style="margin:0;padding-left:20px;line-height:1.5">${n.puntos.map((x) => `<li style="margin:4px 0">${esc(x)}</li>`).join('')}</ul>`).join(''),
    actions: [{ label: 'Entendido', cls: 'primary' }],
    onClose: alCerrar
  });
}
function novedadesPendientes(visto) {
  if (visto === APP_VERSION) return [];
  const hasta = NOVEDADES.filter((n) => verCmp(n.v, APP_VERSION) <= 0 && (!n.si || n.si()));
  const nuevas = visto ? hasta.filter((n) => verCmp(n.v, visto) > 0) : hasta.slice(0, 3);
  return nuevas.slice(0, 3);
}
function avisarNovedades() {
  if (!S.user || S.user.debe_cambiar || S.pend.length) return;
  const lista = novedadesPendientes(LS.get(NOV_K));
  if (!lista.length) { LS.set(NOV_K, APP_VERSION); return; }
  setTimeout(() => {
    if (!S.user || S.user.debe_cambiar || $('#modal-root').lastElementChild || !/^#\/inicio/.test(location.hash)) return;
    verNovedades(lista, 'Lo nuevo en ARCAPAY', () => LS.set(NOV_K, APP_VERSION));
  }, 700);
}

/* ---------- Avisos en el teléfono (Web Push) ----------
   El servidor los manda; aquí solo se da permiso y se registra este teléfono a nombre de quien tiene la sesión. */
const PUSH = {
  sirve: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  mio() { try { const o = JSON.parse(LS.get('cg_push') || 'null'); return o && S.user && o.uid === S.user.id ? o : null; } catch (e) { return null; } },
  async sub() { const r = await navigator.serviceWorker.ready; return r.pushManager.getSubscription(); },
  async cambio(s) { const k = s && s.options && s.options.applicationServerKey; return !!k && b64u(k) !== b64u(deB64u(S.cat.push.clave)); },
  async alta() {
    const r = await navigator.serviceWorker.ready, clave = deB64u(S.cat.push.clave);
    let s = await r.pushManager.getSubscription();
    const suya = s && s.options && s.options.applicationServerKey ? b64u(s.options.applicationServerKey) : '';
    if (s && suya && suya !== b64u(clave)) { await s.unsubscribe(); s = null; }
    if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave });
    const j = s.toJSON();
    await api('push.alta', { endpoint: s.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, equipo: equipoTxt() });
    LS.set('cg_push', JSON.stringify({ uid: S.user.id, endpoint: s.endpoint }));
  }
};
async function encenderAvisosTel() {
  if (!PUSH.sirve()) throw new Error(/iPhone|iPad/.test(navigator.userAgent) ? 'En iPhone, primero agrega ARCAPAY a tu pantalla de inicio y ábrela desde ahí.' : 'Este navegador no permite avisos. Abre ARCAPAY en Chrome.');
  const p = await Notification.requestPermission();
  if (p === 'denied') throw new Error('Los avisos están bloqueados para ARCAPAY. Actívalos en los ajustes de Chrome, en Notificaciones.');
  if (p !== 'granted') throw new Error('Falta tu permiso para mostrar avisos.');
  try { await PUSH.alta(); } catch (e) { throw e.code || e.red ? e : new Error('No se pudieron encender los avisos. Revisa tu internet e inténtalo otra vez.'); }
}
// Aviso de prueba: si el servidor no pudo mandarlo, se dice, para que nadie se confíe.
async function probarAvisosTel() {
  const r = await api('push.probar', { endpoint: PUSH.mio().endpoint }).catch(() => null);
  if (!r || r.avisos === 0) toast('Los avisos quedaron encendidos, pero el de prueba no salió. Apágalos y enciéndelos más tarde.', 'err');
}
async function soltarAvisosTel() {
  const m = PUSH.mio(), s = PUSH.sirve() ? await PUSH.sub().catch(() => null) : null;
  LS.del('cg_push');
  if (s) await s.unsubscribe().catch(() => {});
  if (m) await api('push.baja', { endpoint: m.endpoint }, { limite: 8000 }).catch(() => {}); // si no llega, el servidor lo quita al primer aviso que ya no entre
}
// Al abrir: si el registro de este teléfono cambió se renueva, y si era de otra persona se quita.
async function revisarAvisosTel() {
  if (!PUSH.sirve() || !LS.get('cg_push')) return;
  try {
    const m = PUSH.mio(), s = await PUSH.sub();
    if (!m) { LS.del('cg_push'); if (s) await s.unsubscribe(); return; }
    if (Notification.permission !== 'granted') return;
    if (!s || s.endpoint !== m.endpoint || await PUSH.cambio(s)) await PUSH.alta();
  } catch (e) { /* se intenta la próxima vez que se abra */ }
}
function enlazarAvisosTel() {
  const sw = $('#swAv'), sub = $('#avSub');
  if (!sw) return;
  sw.checked = !!PUSH.mio() && PUSH.sirve() && Notification.permission === 'granted';
  sw.addEventListener('change', async () => {
    const quiere = sw.checked;
    sw.disabled = true;
    try {
      if (quiere) { await encenderAvisosTel(); toastS('listo', 'Avisos encendidos en ' + ESTE); await probarAvisosTel(); }
      else { await soltarAvisosTel(); toast('Avisos apagados en ' + ESTE); }
    } catch (e) { sw.checked = !quiere; if (sub) sub.textContent = e.message; toast(e.message, 'err'); }
    sw.disabled = false;
  });
}
function invitarAvisosTel() {
  const box = $('#invAvisos');
  if (!box || box.firstChild || !PUSH.sirve()) return;
  box.innerHTML = `<div class="banner inv-h">${ic('bell')}<span><b>Recibe tus pendientes en ${ESTE}</b><small>Te avisa lo que vence, aunque la app esté cerrada.</small></span>
    <button class="btn sm primary" id="bInvA">Activar</button><button class="icon-btn" id="bInvANo" aria-label="Ahora no">${ic('x')}</button></div>`;
  $('#bInvANo').addEventListener('click', () => { LS.set('cg_push_no_' + S.user.id, '1'); box.innerHTML = ''; });
  $('#bInvA').addEventListener('click', async (ev) => {
    const b = ev.currentTarget; b.disabled = true;
    try { await encenderAvisosTel(); box.innerHTML = ''; toastS('listo', 'Avisos encendidos en ' + ESTE); probarAvisosTel(); }
    catch (e) { toast(e.message, 'err'); b.disabled = false; }
  });
}
