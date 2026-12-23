/* ARCAPAY: Administración: usuarios, catálogos, configuración y bitácora. */
'use strict';
trozo('admin', '1.29.0');
const v158 = () => !!S.cat && verCmp(S.cat.version || '0', '1.5.8') >= 0;


const TABS = [['usuarios', 'Usuarios'], ['areas', 'Áreas'], ['proveedores', 'Proveedores'], ['cuentas', 'Cuentas'], ['categorias', 'Tipos de pago'], ['personas', 'Personas'], ['config', 'Configuración'], ['bitacora', 'Bitácora']];

const SECC = {
  usuarios: ['users', 'Quién entra y qué puede hacer'], areas: ['grid', 'Negocios o rubros y su presupuesto'], proveedores: ['briefcase', 'A quién le pagas y sus datos bancarios'],
  cuentas: ['card', 'De dónde sale el dinero'], categorias: ['tag', 'Luz, renta, nómina… para clasificar'], personas: ['chat', 'A quién avisas o quién te reembolsa'],
  config: ['sliders', 'Recordatorios y tus datos'], bitacora: ['clock', 'Quién hizo qué y cuándo']
};
async function vAdmin(params) {
  const ok = guard();
  const tab = params[0] || (can('admin') ? 'usuarios' : 'proveedores');
  if (!can('admin') && !(tab === 'proveedores' && can('asistente'))) return go('#/inicio', true);
  const tabs = (can('admin') ? TABS : TABS.filter((t) => t[0] === 'proveedores')).filter((t) => t[0] !== 'personas' || cobrarOn());
  
  if (!tabs.some((t) => t[0] === tab)) return go('#/admin', true);
  const conMenu = tabs.length > 1; 
  if (conMenu && !params[0] && ANGOSTO.matches) {
    view(`<header class="ph"><div><h1>Administración</h1><p class="sub">Elige qué quieres administrar</p></div></header>
      <nav class="card" id="admMenu" style="padding:4px 12px" aria-label="Secciones de Administración">${tabs.map(([k, l]) => `<a class="li" href="#/admin/${k}">${ic(SECC[k][0])}<div class="li-main"><b>${l}</b><small>${SECC[k][1]}</small></div>${ic('chevR', 'muted')}</a>`).join('')}</nav>`);
    return;
  }
  
  const titulo = tabs.find((t) => t[0] === tab)[1];
  
  view(`<header class="ph"><div>${conMenu ? `<a class="back hide-d" href="#/admin">${ic('chevL')}Administración</a>` : ''}<h1>${conMenu ? `<span class="hide-m">Administración</span><span class="hide-d">${titulo}</span>` : titulo}</h1></div><div class="ph-actions" id="adAct"></div></header>
    ${conMenu ? `<nav class="tabs hide-m">${tabs.map(([k, l]) => `<a href="#/admin/${k}" class="${k === tab ? 'on' : ''}"${k === tab ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>` : ''}
    <div id="adm"><div class="skel h200"></div></div>`);
  const cont = $('#adm'), act = $('#adAct');
  
  const btnNuevo = (txt) => `<button class="btn sm primary" id="bNew" aria-label="${esc(txt)}">${ic('plus')}<span class="hide-m">${esc(txt)}</span><span class="hide-d">${esc(txt.split(' ')[0])}</span></button>`;
  if (CAT_DEF[tab]) {
    const def = CAT_DEF[tab];
    await loadInit();
    if (!ok()) return;
    const items = S.cat[def.key].slice().sort((a, b) => String(a.nombre || a.alias).localeCompare(String(b.nombre || b.alias)));
    act.innerHTML = btnNuevo(def.nuevo);
    cont.innerHTML = `${def.buscar ? `<div class="searchbar"><label class="search">${ic('search')}<input id="cq" type="search" placeholder="Buscar…"></label></div>` : ''}
      <section class="card" style="padding:4px 12px" id="clist">${items.map((x) => `<div class="li" data-id="${esc(x.id)}">${def.row(x)}${ic('chevR', 'muted')}</div>`).join('') || empty('Sin registros')}</section>`;
    const abrir = (x) => {
      const fields = typeof def.fields === 'function' ? def.fields() : def.fields;
      modal({ title: x ? 'Editar' : def.nuevo, body: fields.map((f) => fieldHtml(f, x ? (f.k === 'presupuesto' ? (x[f.k] || '') : x[f.k]) : undefined)).join('') + (def.extra ? def.extra(x) : '') + '<p class="err"></p>',
        actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar', cls: 'primary', onClick: async (el) => {
          const d = readForm(el, fields); if (x) d.id = x.id;
          if (def.leerExtra) Object.assign(d, def.leerExtra(el));
          await api('cat.save', { tipo: def.key === 'contactos' ? tipoPersonas() : def.tipo, item: d }); toast('Guardado'); router();
        } }],
        onMount: (el) => { if (def.enlazar) def.enlazar(el, x); else if (def.extra) { enlazarBanco(el); el.addEventListener('input', () => { $('.err', el).textContent = ''; }); } } });
    };
    $('#bNew').addEventListener('click', () => abrir(null));
    $$('.li', cont).forEach((li) => li.addEventListener('click', () => abrir(items.find((x) => x.id === li.dataset.id))));
    const cq = $('#cq');
    if (cq) cq.addEventListener('input', () => { const s = cq.value.toLowerCase(); $$('.li', cont).forEach((li) => { li.hidden = !li.textContent.toLowerCase().includes(s); }); });
    return;
  }
  if (tab === 'usuarios') {
    const r = await api('users.list');
    if (!ok()) return;
    act.innerHTML = btnNuevo('Nuevo usuario');
    const areasTxt = (u) => (u.rol === 'admin' || u.areas === '*' ? 'Todas las áreas' : u.areas.split(',').filter(Boolean).map(nomArea).join(', ') || 'Sin áreas');
    cont.innerHTML = `<section class="card" style="padding:4px 12px">${r.items.map((u) => `<div class="li" data-id="${esc(u.id)}">
        <div class="li-main"><b>${esc(u.nombre)} <span class="muted" style="font-weight:500">@${esc(u.usuario)}</span></b><small>${esc(ROL[u.rol] ? ROL[u.rol][0] : u.rol)} · ${esc(areasTxt(u))}</small>
        <small>${u.ultimo_acceso ? 'Último acceso: ' + esc(fdt(u.ultimo_acceso)) : 'Aún no entra'}</small>
        ${v158() && u.activo && u.rol !== 'admin' ? `<div style="margin-top:8px"><button type="button" class="btn sm" data-ver-como="${esc(u.id)}">${ic('eye')}Ver como ${esc(String(u.nombre || '').trim().split(/\s+/)[0] || u.usuario)}</button></div>` : ''}</div>
        ${u.activo ? (u.debe_cambiar ? '<span class="tag warn">Contraseña temporal</span>' : '') : '<span class="tag danger">Inactivo</span>'}${ic('chevR', 'muted')}</div>`).join('')}</section>
      <p class="hint">${ic('shield')} Las contraseñas se guardan cifradas: nadie puede verlas, ni tú. Si alguien olvida la suya, restablécela aquí y se genera una temporal.${v158() ? ' Con <b>Ver como…</b> abres la app tal como la ve esa persona, sin su contraseña y solo para mirar: desde ahí no se guarda nada.' : ''}</p>`;
    $('#bNew').addEventListener('click', () => formUsuario(null));
    $$('.li', cont).forEach((li) => li.addEventListener('click', () => formUsuario(r.items.find((u) => u.id === li.dataset.id))));
    $$('[data-ver-como]', cont).forEach((bt) => bt.addEventListener('click', (ev) => { ev.stopPropagation(); verComo(r.items.find((u) => u.id === bt.dataset.verComo)); }));
    return;
  }
  if (tab === 'config') {
    const c = await api('config.get');
    if (!ok()) return;
    const fields = [
      { k: 'email_admin', label: 'Correo para recordatorios (administrador)', type: 'email' },
      { k: 'url_app', label: 'Dirección de la app (se incluye en correos e invitaciones)', ph: 'https:\u002F/…' },
      { k: 'google_client_id', label: 'ID de cliente de Google (activa "Iniciar sesión con Google")', ph: '…apps.googleusercontent.com', hint: 'Déjalo vacío para usar solo usuario y contraseña. Cada persona entra con el correo registrado en su usuario; la guía explica cómo obtener el ID.' },
      { k: 'calendario', label: 'Agendar los pendientes en mi Google Calendar', type: 'check' },
      { k: 'invitar_responsable', label: 'Invitar a quien paga al evento del calendario', type: 'check' },
      { k: 'correo_pagos', label: 'Avisarme por correo cuando alguien registre un pago que encargué', type: 'check' },
      { k: 'hora_recordatorio', label: 'Hora del correo diario de recordatorios', type: 'select', options: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((h) => ({ value: String(h), label: `${h}:00` })) },
      { k: 'cobrar_dias', label: 'Recordarme lo que me deben a partir de (días)', type: 'number', hint: 'Cada lunes te llega al correo lo que lleva esos días o más sin cobrarse. Con 0 no se envía.' },
      { k: 'sesion_dias', label: 'Días que dura la sesión con "Mantener sesión"', type: 'number' },
      { k: 'moneda_def', label: 'Moneda predeterminada', type: 'select', options: ['MXN', 'USD', 'EUR'].map((x) => ({ value: x, label: x })) },
      { k: 'tipos_pago', label: 'Formas de pago (una por renglón)', type: 'textarea', rows: 6 }
    ];
    if (v160()) {
      fields.splice(fields.findIndex((f) => f.k === 'hora_recordatorio'), 0,
        { k: 'wa_admin', label: 'Tu WhatsApp, para que quien paga te avise al terminar', type: 'tel', max: 30, ph: '10 dígitos', hint: 'Opcional. Con él, «Avisar que ya terminé» abre directo tu chat; si lo dejas vacío, quien avisa elige el chat en su WhatsApp.' });
      fields.splice(fields.findIndex((f) => f.k === 'tipos_pago'), 0,
        { k: 'mayusculas', label: 'Escribir siempre en MAYÚSCULAS las descripciones y los nombres (proveedores, personas, áreas y cuentas)', type: 'check' });
    }
    if (!cobrarOn()) fields.splice(fields.findIndex((f) => f.k === 'cobrar_dias'), 1);
    if (!v15()) fields.splice(fields.findIndex((f) => f.k === 'correo_pagos'), 1);
    if (avisosTelOn()) {
      // Con avisos en el teléfono, a quien administra ya no se le manda correo: se quitan esos ajustes y los que quedan hablan de avisos.
      const de = (k) => fields.find((f) => f.k === k);
      fields.splice(fields.indexOf(de('email_admin')), 1);
      const cp = de('correo_pagos'), hr = de('hora_recordatorio'), cd = de('cobrar_dias');
      if (cp) cp.label = 'Avisarme en el teléfono cuando alguien registre un pago que encargué';
      if (hr) { hr.label = 'Hora del aviso diario de pendientes y pólizas'; hr.hint = 'Llega al teléfono de cada persona que encendió los avisos en «Más». El resto del equipo sigue recibiendo su correo mientras no los encienda.'; }
      if (cd) cd.hint = 'Cada lunes te llega un aviso con lo que lleva esos días o más sin cobrarse. Con 0 no se envía.';
    }
    let encA = {};
    try { encA = JSON.parse(c.encargados || '{}') || {}; } catch (e) { encA = {}; }
    const pagadores = S.cat.usuarios.filter((u) => u.activo && RANK[u.rol] >= RANK.registrador).map((u) => ({ value: u.id, label: u.nombre }));
    const tiposAct = String(c.tipos_pago || '').split('\n').map((x) => x.trim()).filter(Boolean);
    cont.innerHTML = `<section class="card"><form id="fc">${fields.map((f) => fieldHtml(f, f.type === 'check' ? c[f.k] === 'si' : c[f.k])).join('')}
      <div class="fld"><span>Encargado de los pagos solicitados, según la forma de pago</span>
        ${tiposAct.map((t) => `<div class="grid2" style="align-items:center;margin-bottom:6px"><span style="font-size:14px">${esc(t)}</span><select data-enc="${esc(t)}" style="height:40px;font-size:14px">${opts(pagadores, encA[t], 'Lo decido en cada solicitud')}</select></div>`).join('')}
        <p class="hint">Al autorizar una solicitud se propone a esta persona; siempre puedes cambiarla en ese momento.</p></div>
      <p class="err"></p><button class="btn primary" type="submit">Guardar configuración</button></form></section>
      <section class="card"><div class="card-h"><h3>Tus datos en Drive</h3></div>
        <div class="actions"><a class="btn sm" href="${esc(c.db_url)}" target="_blank" rel="noopener">${ic('external')}Base de datos</a>
        <a class="btn sm" href="${esc(c.carpeta_url)}" target="_blank" rel="noopener">${ic('external')}Carpeta de comprobantes</a>
        <button class="btn sm" id="bTest">${ic('bell')}${avisosTelOn() ? 'Enviar los avisos ahora' : 'Enviar recordatorios ahora'}</button></div>
        <p class="hint">Todo vive en tu Drive, sin compartir con nadie. Los usuarios de la app solo ven lo que su rol y sus áreas permiten.</p></section>
      ${v1110() ? `<section class="card" id="cBrave"><div class="card-h"><h3>Búsqueda de productos con foto</h3></div>
        <p class="hint" style="margin-top:0">Al armar una lista de compras, busca el producto en la web y elige su foto y su nombre exacto. Usa Brave Search con tu propia llave: se guarda en tu proyecto de Apps Script, no en la hoja, y nadie más la ve.</p>
        <p style="margin:10px 0 0;font-size:14px">${S.cat.config.brave ? `<span style="color:var(--ok)">${ic('check')}</span> Configurada · la llave termina en <b>${esc(S.cat.config.brave_fin || '')}</b>` : 'Sin llave: las listas se arman escribiendo el producto, sin foto.'}</p>
        <form id="fBrave" style="margin-top:12px" autocomplete="off"><label class="fld"><span>${S.cat.config.brave ? 'Cambiar la llave' : 'Llave de Brave Search (API key)'}</span>
          <input name="llave" type="password" maxlength="200" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="Pega aquí tu llave"></label>
          <p class="err"></p><div class="actions"><button class="btn sm primary" type="submit">Guardar llave</button>${S.cat.config.brave ? '<button class="btn sm danger" type="button" id="bBraveQuitar">Quitar llave</button>' : ''}</div></form>
        <p class="hint">La llave se saca en el panel de Brave Search API (plan Search). Brave cobra por búsqueda y da un crédito mensual; ahí mismo ves tu consumo.</p></section>` : ''}
      ${v1120() ? `<section class="card" id="cVuelos"><div class="card-h"><h3>Estado de vuelos</h3></div>
        <p class="hint" style="margin-top:0">Cuando una tarea lleva vuelo, quien la hace ve aquí mismo si viene a tiempo, la terminal, la puerta y la banda. Usa FlightAware con tu propia llave: se guarda en tu proyecto de Apps Script, no en la hoja, y nadie más la ve. Sin llave, el vuelo se abre en Google.</p>
        <p style="margin:10px 0 0;font-size:14px">${S.cat.config.vuelos ? `<span style="color:var(--ok)">${ic('check')}</span> Configurada · la llave termina en <b>${esc(S.cat.config.vuelos_fin || '')}</b>` : 'Sin llave: el vuelo se abre en Google.'}</p>
        <form id="fVuelos" style="margin-top:12px" autocomplete="off"><label class="fld"><span>${S.cat.config.vuelos ? 'Cambiar la llave' : 'Llave de FlightAware AeroAPI'}</span>
          <input name="llave" type="password" maxlength="200" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="Pega aquí tu llave"></label>
          <p class="err"></p><div class="actions"><button class="btn sm primary" type="submit">Guardar llave</button>${S.cat.config.vuelos ? '<button class="btn sm danger" type="button" id="bVuelosQuitar">Quitar llave</button>' : ''}</div></form>
        <p class="hint">La llave se saca en FlightAware AeroAPI (plan Personal). Cobra por consulta y da un crédito mensual; cada vuelo se consulta como mucho cada 5 minutos.</p></section>` : ''}
      ${v151() ? `<section class="card" id="cPruebas"><div class="card-h"><h3>Datos de prueba</h3></div>
        <p class="hint" style="margin-top:0">Prueba la app con confianza: registra, encarga y paga lo que quieras. Antes de empezar a usarla con tu equipo, borra aquí todo lo registrado para arrancar en limpio. Se conservan los usuarios, las áreas, los tipos de pago, las cuentas y estos ajustes.</p>
        <p class="hint">Mientras pruebas, los avisos y las invitaciones del calendario sí se envían: si le encargas un pago a alguien, le llega el aviso.</p>
        <div class="actions" style="margin-top:12px"><button class="btn sm danger" id="bBorrarTodo">${ic('trash')}Borrar todo lo registrado</button></div>
        ${c.ult_borrado ? `<div id="cDeshacer" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><p class="hint" style="margin-top:0">Último borrado: <b>${esc(fdate(c.ult_borrado))}, ${esc(String(c.ult_borrado).slice(11, 16))}</b>. Si fue un error, se puede deshacer: regresa todo lo que se borró, y los comprobantes mientras sigan en la papelera de tu Drive (30 días).</p>
          <div class="actions" style="margin-top:10px"><button class="btn sm" id="bDeshacer">${ic('repeat')}Deshacer el último borrado</button></div></div>` : ''}</section>` : ''}`;
    const bb = $('#bBorrarTodo'); if (bb) bb.addEventListener('click', modalBorrarTodo);
    const fv = $('#fVuelos');
    if (fv) {
      fv.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const b = $('button[type=submit]', fv), k = fv.llave.value.trim();
        $('.err', fv).textContent = '';
        if (!k) { $('.err', fv).textContent = 'Pega la llave'; fv.llave.focus(); return; }
        b.disabled = true;
        try { await api('config.vuelos', { llave: k }); fv.llave.value = ''; await loadInit(); toast('Llave guardada: el estado de los vuelos ya se ve en la app'); router(); }
        catch (e) { $('.err', fv).textContent = e.message; } finally { if (b.isConnected) b.disabled = false; }
      });
      const bqv = $('#bVuelosQuitar');
      if (bqv) bqv.addEventListener('click', async () => {
        if (!(await confirmar('Quitar la llave', 'Los vuelos se seguirán pudiendo abrir en Google, pero no dentro de la app.', 'Quitar', true))) return;
        try { await api('config.vuelos', { quitar: true }); await loadInit(); toast('Llave quitada'); router(); } catch (e) { toast(e.message, 'err'); }
      });
    }
    const fb = $('#fBrave');
    if (fb) {
      fb.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const b = $('button[type=submit]', fb), k = fb.llave.value.trim();
        $('.err', fb).textContent = '';
        if (!k) { $('.err', fb).textContent = 'Pega la llave'; fb.llave.focus(); return; }
        b.disabled = true;
        try { await api('config.brave', { llave: k }); fb.llave.value = ''; await loadInit(); toast('Llave guardada: ya puedes buscar productos con foto'); router(); }
        catch (e) { $('.err', fb).textContent = e.message; } finally { if (b.isConnected) b.disabled = false; }
      });
      const bq = $('#bBraveQuitar');
      if (bq) bq.addEventListener('click', async () => {
        if (!(await confirmar('Quitar la llave', 'Las listas se seguirán armando, pero sin buscar fotos en la web.', 'Quitar', true))) return;
        try { await api('config.brave', { quitar: true }); await loadInit(); toast('Llave quitada'); router(); } catch (e) { toast(e.message, 'err'); }
      });
    }
    const bd = $('#bDeshacer'); if (bd) bd.addEventListener('click', () => deshacerBorrado(c.ult_borrado));
    $('#fc').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const d = readForm(ev.target, fields);
        d.calendario = d.calendario ? 'si' : 'no'; d.invitar_responsable = d.invitar_responsable ? 'si' : 'no';
        if ('correo_pagos' in d) d.correo_pagos = d.correo_pagos ? 'si' : 'no';
        if ('mayusculas' in d) d.mayusculas = d.mayusculas ? 'si' : 'no';
        const enc = {};
        $$('[data-enc]', ev.target).forEach((x) => { if (x.value) enc[x.dataset.enc] = x.value; });
        d.encargados = JSON.stringify(enc);
        await api('config.save', { config: d }); await loadInit(); toast('Configuración guardada');
      } catch (e) { $('.err', ev.target).textContent = e.message; }
    });
    $('#bTest').addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      try {
        const x = await api('recordatorios.probar'), partes = [];
        if (x.pendientes) partes.push(`${plural(x.pendientes, 'pago')} por atender`);
        if (x.porCobrar) partes.push(`${plural(x.porCobrar, 'persona')} con saldo por cobrar`);
        toast(partes.length ? `${partes.join(' · ')} · ${x.avisos !== undefined ? plural(x.avisos, 'aviso enviado', 'avisos enviados') + (x.correos ? ` y ${plural(x.correos, 'correo')}` : '') : plural(x.correos, 'correo enviado', 'correos enviados')}` : 'No hay pagos por atender ni cobros atrasados');
      }
      catch (e) { toast(e.message, 'err'); } finally { ev.target.disabled = false; }
    });
    return;
  }
  if (tab === 'bitacora') {
    const r = await api('bitacora', { limit: 300 });
    if (!ok()) return;
    cont.innerHTML = `<section class="card"><div class="tbl-wrap"><table class="tbl bit"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>
      ${r.items.map((b) => `<tr><td style="white-space:nowrap">${esc(fdt(b.fecha))}</td><td>${esc(b.usuario)}</td><td>${esc(String(b.accion).replace(/_/g, ' '))} <span class="muted">${esc(b.entidad)}</span></td><td>${esc(b.detalle)}</td></tr>`).join('')}
      </tbody></table></div></section>`;
  }
}

async function modalBorrarTodo() {
  const b = busy('Revisando lo registrado…');
  let n;
  try { n = await api('datos.resumen'); } catch (e) { toast(e.message, 'err'); return; } finally { b.close(); }
  const lista = [[n.gastos, 'gasto o pago registrado', 'gastos y pagos registrados'], [n.solicitudes, 'solicitud de pago', 'solicitudes de pago'], [n.pagos, 'pago por hacer', 'pagos por hacer'],
    [n.cobros, 'cobro', 'cobros'], [n.polizas, 'póliza', 'pólizas'], [n.garantias, 'garantía', 'garantías'], [n.archivos, 'comprobante o documento', 'comprobantes y documentos']].filter((x) => x[0]).map((x) => plural(x[0], x[1], x[2]));
  modal({
    title: 'Borrar todo lo registrado',
    body: `<p style="margin-top:0" id="btLista">${lista.length ? `Se borrará: <b>${esc(lista.join(', '))}</b>, además de los avisos y el historial de la bitácora.` : 'No hay registros a la vista. Se limpiarán las hojas, los avisos y el historial de la bitácora.'}</p>
      ${n.dias > 14 ? `<div class="alert warn" style="margin-bottom:12px">${ic('alert')}<span>Hay registros desde el <b>${esc(fdate(n.desde))}</b>. Si ya usas la app con datos reales, no sigas: esto lo borra todo.</span></div>` : ''}
      <p class="hint">Se conservan los usuarios y sus contraseñas, las áreas, los tipos de pago, las cuentas y los ajustes.</p>
      ${n.proveedores ? `<label class="chk"><input type="checkbox" name="proveedores"><span>Borrar también los proveedores${v152() ? ', con sus datos bancarios' : ''} (${n.proveedores})</span></label>` : ''}
      ${n.personas ? `<label class="chk"><input type="checkbox" name="personas"><span>Borrar también las personas a las que se avisa o se cobra (${n.personas})</span></label>` : ''}
      <p class="hint">Antes de borrar se guarda un respaldo de la base en tu Drive (carpeta Respaldos). Los comprobantes se van a la papelera de Drive, de donde se pueden recuperar durante 30 días.</p>
      <label class="fld" style="margin-top:16px"><span>Para confirmar, escribe BORRAR</span><input name="confirmar" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="BORRAR"></label>
      <p class="err"></p>`,
    onMount: (el) => { $('[name=confirmar]', el).addEventListener('input', () => { $('.err', el).textContent = ''; }); },
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Borrar todo', cls: 'danger', onClick: async (el) => {
      const q = (k) => $(`[name=${k}]`, el);
      if (q('confirmar').value.trim().toUpperCase() !== 'BORRAR') throw new Error('Escribe la palabra BORRAR para confirmar');
      const r = await api('datos.borrar', { confirmar: 'BORRAR', proveedores: !!(q('proveedores') && q('proveedores').checked), personas: !!(q('personas') && q('personas').checked) });
      S.recs = null;
      await loadInit().catch(() => {});
      await router();
      modal({
        title: 'La app quedó en limpio',
        body: `<p style="margin-top:0">Se borró todo lo registrado.${r.papelera ? ` ${r.papelera === 1 ? '1 documento se fue' : r.papelera + ' documentos se fueron'} a la papelera de tu Drive.` : ''}</p>
          ${r.quedaron ? `<p class="hint">${r.quedaron === 1 ? '1 documento no se pudo mandar a la papelera; si sigue' : r.quedaron + ' documentos no se pudieron mandar a la papelera; si siguen'} en tu carpeta de comprobantes, puedes borrarlos a mano.</p>` : ''}
          <p class="hint">Si fue un error, aquí mismo en Configuración puedes deshacerlo con «Deshacer el último borrado».</p>
          <p class="hint">Respaldo guardado en tu Drive: ${esc(r.respaldo)}</p>`,
        actions: [{ label: 'Entendido', cls: 'primary' }]
      });
    } }]
  });
}

async function deshacerBorrado(cuando) {
  if (!(await confirmar('Deshacer el último borrado', `Regresa todo lo que se borró el ${fdate(cuando)} a las ${String(cuando).slice(11, 16)}. Lo que se haya registrado después se conserva.`, 'Deshacer'))) return;
  const b = busy('Regresando lo que se borró…');
  let r;
  try { r = await api('datos.deshacer'); } catch (e) { toast(e.message, 'err'); return; } finally { b.close(); }
  S.recs = null;
  await loadInit().catch(() => {});
  await router();
  const x = r.restaurado, lista = [[x.gastos, 'gasto o pago registrado', 'gastos y pagos registrados'], [x.solicitudes, 'solicitud de pago', 'solicitudes de pago'], [x.pagos, 'pago por hacer', 'pagos por hacer'],
    [x.cobros, 'cobro', 'cobros'], [x.proveedores, 'proveedor', 'proveedores'], [x.personas, 'persona', 'personas']].filter((y) => y[0]).map((y) => plural(y[0], y[1], y[2]));
  modal({
    title: 'Borrado deshecho',
    body: `<p style="margin-top:0">${lista.length ? `Regresaron: <b>${esc(lista.join(', '))}</b>.` : 'No había nada que regresar.'}${r.documentos ? ` ${r.documentos === 1 ? '1 documento salió' : r.documentos + ' documentos salieron'} de la papelera de tu Drive.` : ''}</p>
      ${r.perdidos ? `<p class="hint">${r.perdidos === 1 ? '1 documento ya no estaba' : r.perdidos + ' documentos ya no estaban'} en la papelera de Drive: su registro regresó, pero el archivo no se podrá abrir.</p>` : ''}`,
    actions: [{ label: 'Entendido', cls: 'primary' }]
  });
}
function formUsuario(u) {
  const areas = S.cat.areas;
  const sel = u ? (u.areas === '*' ? ['*'] : u.areas.split(',')) : [];
  const m = modal({
    title: u ? 'Editar usuario' : 'Nuevo usuario',
    body: `<label class="fld"><span>Nombre *</span><input name="nombre" maxlength="80" value="${esc(u ? u.nombre : '')}"></label>
      <label class="fld"><span>Usuario para entrar *</span><input name="usuario" maxlength="40" autocapitalize="none" value="${esc(u ? u.usuario : '')}" placeholder="ana, beto.r…"></label>
      <label class="fld"><span>Correo (para entrar con Google, recordatorios e invitaciones)</span><input name="email" type="email" maxlength="120" value="${esc(u ? u.email : '')}"></label>
      ${v180() ? `<label class="fld"><span>Celular WhatsApp</span><input name="celular_wa" type="tel" inputmode="tel" autocomplete="off" maxlength="25" placeholder="998 123 4567" value="${esc(u && u.celular_wa ? telBonito(u.celular_wa) : '')}" aria-describedby="celH">
        <p class="hint" id="celH">Opcional. Para mandarle avisos rápidos por WhatsApp: 10 dígitos o el número con lada de país.</p><p class="ferr" data-cel-err role="alert"></p></label>` : ''}
      <label class="fld"><span>Rol *</span><select name="rol">${opts(Object.keys(ROL).map((k) => ({ value: k, label: ROL[k][0] })), u ? u.rol : 'registrador')}</select><p class="hint" id="rolDesc"></p></label>
      <div class="fld" id="areasBox"><span>Áreas que puede ver y capturar</span>
        <label class="chk"><input type="checkbox" name="todas" ${sel.includes('*') ? 'checked' : ''}><span><b>Todas</b> (incluye las que crees después)</span></label>
        <div id="areasList">${areas.map((a) => `<label class="chk"><input type="checkbox" name="area" value="${esc(a.id)}" ${sel.includes(a.id) ? 'checked' : ''}><span><i class="dot" style="background:${esc(a.color)};margin-right:6px"></i>${esc(a.nombre)}</span></label>`).join('')}</div></div>
      ${u ? `<label class="chk"><input type="checkbox" name="activo" ${u.activo ? 'checked' : ''}><span>Activo (desactívalo para quitarle el acceso de inmediato)</span></label>` : ''}
      <p class="err"></p>`,
    actions: [u ? { label: 'Restablecer contraseña', cls: 'ghost', onClick: async () => {
      if (!(await confirmar('Restablecer contraseña', `Se generará una contraseña temporal para ${u.nombre} y se cerrarán sus sesiones abiertas.`, 'Restablecer'))) return false;
      const r = await api('users.reset', { id: u.id }); mostrarCredenciales(u.nombre, r.usuario, r.temporal);
    } } : null, '|', { label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar', cls: 'primary', onClick: async (el) => {
      const v = (k) => $(`[name=${k}]`, el).value.trim();
      const rol = v('rol');
      const todas = $('[name=todas]', el).checked || rol === 'admin';
      const d = { id: u ? u.id : '', nombre: v('nombre'), usuario: v('usuario'), email: v('email'), rol,
        areas: todas ? '*' : $$('[name=area]:checked', el).map((x) => x.value), activo: u ? $('[name=activo]', el).checked : true };
      const fc = $('[name=celular_wa]', el);
      if (fc) { const num = revisarCel(fc, $('[data-cel-err]', el)); if (num === null) { fc.focus(); return false; } d.celular_wa = num; }
      if (!todas && !d.areas.length) throw new Error('Asigna al menos un área');
      const r = await api('users.save', { user: d });
      await loadInit();
      router(); 
      if (r.temporal) mostrarCredenciales(r.user.nombre, r.user.usuario, r.temporal); else toast('Usuario guardado');
    } }].filter(Boolean),
    onMount: (el) => {
      const upd = () => {
        const rol = $('[name=rol]', el).value, todas = $('[name=todas]', el).checked;
        $('#rolDesc', el).textContent = ROL[rol][1];
        $('#areasBox', el).hidden = rol === 'admin';
        $('#areasList', el).hidden = todas;
      };
      $('[name=rol]', el).addEventListener('change', upd); $('[name=todas]', el).addEventListener('change', upd); upd();
      const fc = $('[name=celular_wa]', el);
      if (fc) { fc.addEventListener('blur', () => { if (fc.value.trim()) revisarCel(fc, $('[data-cel-err]', el)); }); fc.addEventListener('input', () => { $('[data-cel-err]', el).textContent = ''; }); }
    }
  });
  return m;
}
function mostrarCredenciales(nombre, usuario, temporal) {
  const cfgUrl = S.cat.config.url_app || '';
  let url = cfgUrl;
  if (!IS_GAS && (!cfgUrl || /script\.google\.com/.test(cfgUrl))) {
    url = location.origin + location.pathname + (window.CG_API_URL ? '' : '?api=' + encodeURIComponent(apiUrl()));
  }
  const txt = `Hola ${nombre.split(' ')[0]}, te di acceso a ARCAPAY.\n\nEntra aquí: ${url}\nUsuario: ${usuario}\nContraseña temporal: ${temporal}\n\nAl entrar te pedirá cambiarla. En Android, abre el enlace en Chrome y elige "Instalar app".`;
  modal({
    title: 'Acceso listo', body: `<p style="margin-top:0">Comparte estos datos con ${esc(nombre)}. La contraseña temporal solo se muestra esta vez.</p><div class="cred" id="credTxt">${esc(txt)}</div>`,
    actions: [{ label: 'Copiar', onClick: async () => {
      try { await navigator.clipboard.writeText(txt); toast('Copiado'); }
      catch (e) { const r = document.createRange(); r.selectNodeContents($('#credTxt')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Selecciona y copia el texto'); }
      return false;
    } }].concat(navigator.share ? [{ label: 'Compartir', cls: 'primary', onClick: () => { navigator.share({ text: txt }).catch(() => {}); return false; } }] : [{ label: 'Listo', cls: 'primary' }])
  });
}

async function verComo(u) {
  const b = busy('Abriendo su pantalla…'), yo = { token: S.token, user: S.user };
  try {
    const r = await api('auth.verComo', { id: u.id });
    S.vista = { token: yo.token, user: yo.user, nombre: String(r.user.nombre || '').trim().split(/\s+/)[0] || r.user.usuario, lee: r.lee || [] };
    S.token = r.token; S.user = r.user; S.pend = [];
    await loadInit();
  } catch (e) {
    if (S.vista) { S.vista = null; S.token = yo.token; S.user = yo.user; await loadInit().catch(() => {}); }
    b.close();
    toast(e.message, 'err');
    return;
  }
  b.close();
  $$('.modal-wrap').forEach((x) => x.remove());
  renderShell();
  go('#/inicio');
  toast(`Estás viendo la app como ${S.vista.nombre}. Es solo para mirar: aquí no se guarda nada.`);
}
