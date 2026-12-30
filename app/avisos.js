/* ARCAPAY: Avisos por WhatsApp. */
'use strict';
trozo('avisos', '1.32.0');
const COMPARTE_DEF = '{saludo}. Comparto el comprobante del pago de {descripcion} por {monto}, hecho el {fecha}.';
const COMPARTE_SIN = '{saludo}. Ya quedó el pago de {descripcion} por {monto}, hecho el {fecha}.';

const mensajeAviso = (m, conComprobante) => (!m || esAvisoDef(m) ? avisoDef(conComprobante) : m);
async function avisarGasto(gastoId) {
  const b = busy('Preparando…');
  let r;
  try { r = await api('gastos.get', { id: gastoId }); } catch (e) { b.close(); return toast(e.message, 'err'); }
  b.close();
  modalAvisar({ gasto: r.gasto, archivos: r.archivos, aviso: r.aviso || null });
}

function modalAvisar(o) {
  
  const g = o.gasto, av = o.aviso, con = av ? av.contacto : (o.para || null);
  
  
  
  const docs = (o.archivos || []).filter((a) => !esXml(a.mime) && !a.de_entrega); // el de la transferencia a quien dispersó trae el total: no se comparte
  const sello = !av && g.estatus === 'Pagado' ? { id: 'sello', tipo_doc: 'Comprobante con sello «' + (sobreOculto(g) ? 'Entregado' : 'Pagado') + '»', sello: true } : null;
  const envia = !sello ? docs : docs.every((a) => a.tipo_doc === 'Firma de recibido') ? [sello].concat(docs) : docs.concat([sello]);
  const personas = (S.cat.contactos || []).filter((c) => c.activo && c.telefono);
  let archivo = null, blob = null, nombreArch = '';
  const marcar = async (estado) => { if (av && av.estado !== estado) { try { await api('avisos.resolver', { id: av.id, estado }); } catch (e) { toast(e.message, 'err'); } } };
  const m = modal({
    title: av ? `Avisar a ${con.nombre || 'la persona'}` : con ? `Compartir con ${con.nombre || 'la persona'}` : 'Compartir por WhatsApp',
    body: `${!con && personas.length ? `<label class="fld"><span>¿A quién?</span><select name="para">${opts(personas.map((c) => ({ value: c.id, label: c.nombre })), '', 'Lo elijo en WhatsApp')}</select></label>` : ''}
      <label class="fld"><span>Mensaje (puedes editarlo)</span><textarea name="txt" rows="5">${esc(o.texto ? o.texto(envia.length > 0) : textoAviso(av ? mensajeAviso(av.mensaje, envia.length > 0) : envia.length ? COMPARTE_DEF : COMPARTE_SIN, g))}</textarea></label>
      ${envia.length ? `<div class="fld"><span>Comprobante que se envía</span>
        ${envia.length > 1 ? `<select name="arch">${opts(envia.map((a) => ({ value: a.id, label: a.sello ? a.tipo_doc : `${a.tipo_doc} · ${kb(a.bytes)}` })), envia[0].id)}</select>` : `<p style="margin:0;font-size:14px">${esc(envia[0].tipo_doc)}${envia[0].sello ? '' : ' · ' + kb(envia[0].bytes)}</p>`}
        <p class="hint" id="avEstado">Preparando el comprobante…</p></div>` : '<p class="hint">Este pago no tiene comprobante: se envía solo el mensaje.</p>'}
      <p class="err"></p>`,
    actions: [
      av && av.estado === 'pendiente' ? { label: 'No avisar', cls: 'ghost', onClick: async () => { await marcar('omitido'); toast('Aviso descartado'); router(); } } : null,
      { label: 'Copiar', onClick: async (el) => {
        const ta = $('[name=txt]', el);
        try { await navigator.clipboard.writeText(ta.value); toast('Copiado'); } catch (e) { ta.focus(); ta.select(); toast('Selecciona y copia el texto'); }
        return false;
      } }, '|',
      { label: envia.length ? 'Solo el mensaje' : 'Abrir WhatsApp', cls: envia.length ? '' : 'primary', onClick: async (el) => {
        const sel = $('[name=para]', el), tel = con ? con.telefono : (sel && S.M.deu[sel.value] ? S.M.deu[sel.value].telefono : '');
        window.open(waUrl(tel, $('[name=txt]', el).value.trim()), '_blank', 'noopener'); 
        await marcar('enviado');
        if (av) { toast('Quedó como enviado'); router(); return; }
        return false;
      } },
      envia.length ? { label: 'Enviar con comprobante', cls: 'primary', onClick: async (el) => {
        if (!archivo) throw new Error('El comprobante aún se está preparando. Espera un momento.');
        const texto = $('[name=txt]', el).value.trim();
        
        copiarYa(texto);
        try { await navigator.share({ files: [archivo], text: texto }); }
        catch (e) { if (e && e.name === 'AbortError') return false; throw new Error('No se pudo abrir el menú para compartir. Usa «Solo el mensaje» y adjunta el comprobante en el chat.'); }
        await marcar('enviado');
        if (av) { toast('Quedó como enviado'); router(); return; }
        toast('Listo');
      } } : null
    ].filter(Boolean),
    onMount: (el) => {
      if (!envia.length) return;
      const estado = $('#avEstado', el), bCon = $$('.modal-f [data-act]', el).pop(), bSolo = $$('.modal-f [data-act]', el).slice(-2)[0];
      const sinCompartir = () => { bCon.hidden = true; bSolo.textContent = 'Abrir WhatsApp'; bSolo.classList.add('primary'); };
      bCon.disabled = true;
      const preparar = async (id) => {
        archivo = null; bCon.disabled = true; estado.textContent = 'Preparando el comprobante…';
        try {
          let f;
          if (id === 'sello') { f = await reciboDeGasto(g, o.archivos); blob = f; nombreArch = f.name; }
          else { const d = await api('files.get', { id }); blob = b64Blob(d.data, d.mime); nombreArch = d.nombre; f = new File([blob], d.nombre, { type: d.mime }); }
          if (navigator.canShare && navigator.canShare({ files: [f] })) {
            archivo = f; bCon.disabled = false;
            estado.textContent = (con ? `Al enviar, elige WhatsApp y el chat de ${con.nombre}.` : 'Al enviar, elige WhatsApp y el chat.') + ' El mensaje también queda copiado, por si hay que pegarlo.';
          } else {
            sinCompartir();
            estado.innerHTML = 'Desde aquí no se puede mandar el archivo junto con el mensaje. <a href="#" class="link" id="avBajar">Descarga el comprobante</a> y adjúntalo en el chat.';
            $('#avBajar', el).addEventListener('click', (ev) => { ev.preventDefault(); descargar(blob, nombreArch); });
          }
        } catch (e) { estado.textContent = 'No se pudo preparar el comprobante: ' + e.message; sinCompartir(); }
      };
      const sel = $('[name=arch]', el);
      if (sel) sel.addEventListener('change', () => preparar(sel.value));
      preparar(envia[0].id);
    }
  });
  return m;
}

async function modalAvisos() {
  const b = busy('Cargando…');
  let items;
  try { items = (await api('avisos.list')).items; } catch (e) { b.close(); return toast(e.message, 'err'); }
  b.close();
  if (items.length === 1) return avisarGasto(items[0].gasto.id);
  const m = modal({
    title: 'Avisos por enviar',
    body: items.map((x) => `<a class="gi" href="#" data-av="${esc(x.gasto.id)}">${ic('send')}<div class="gi-main"><div class="gi-t">${esc(x.contacto.nombre || 'Aviso')}</div><div class="gi-s">${esc([x.gasto.concepto, fdateS(x.gasto.fecha), nomUser(x.gasto.creado_por) ? 'pagó ' + nomUser(x.gasto.creado_por) : ''].filter(Boolean).join(' · '))}</div></div><div class="gi-r"><div class="gi-m">${money(x.gasto.monto, x.gasto.moneda)}</div></div></a>`).join('') || empty('No hay avisos por enviar', 'check'),
    actions: [{ label: 'Cerrar', cls: 'primary' }]
  });
  $$('[data-av]', m.el).forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); m.close(); avisarGasto(a.dataset.av); }));
}
function anotarEnviados(ids, vigentes) {
  if (S.vista) return; 
  LS.set('cg_env', JSON.stringify({ u: S.user.id, ids: Array.from(new Set(enviadosDe(vigentes).concat(ids))) }));
}

function textoTermine(pagos, tareas, hoy) {
  const tot = {};
  const sobres = pagos.filter((x) => truthy(x.oculto) && !(+x.monto > 0)).length;
  pagos.forEach((x) => { if (+x.monto > 0) tot[x.moneda] = Math.round(((tot[x.moneda] || 0) + (+x.monto || 0)) * 100) / 100; });
  const lp = pagos.map((x, i) => `${i + 1}. ${x.concepto}: ${truthy(x.oculto) && !(+x.monto > 0) ? 'sobre cerrado, entregado' : money(x.monto, x.moneda)}`);
  const lt = tareas.map((t) => `- ${t.nombre}${t.nota ? ': ' + t.nota : ''}`);
  const partes = [`${saludoHora()}. Ya quedó lo de hoy, ${fdate(hoy)}.`];
  if (lp.length) partes.push('', pagos.length === 1 ? 'Pago hecho:' : 'Pagos hechos:', ...lp);
  
  if (pagos.filter((x) => +x.monto > 0).length > 1) partes.push(`Total: ${sumaTxt(tot)}${sobres ? (sobres === 1 ? ' (sin contar el sobre cerrado)' : ' (sin contar los sobres cerrados)') : ''}`);
  if (lt.length) partes.push('', tareas.length === 1 ? 'Tarea hecha:' : 'Tareas hechas:', ...lt);
  const conComp = pagos.filter((x) => (x.archivos || []).length).length;
  partes.push('', !pagos.length ? 'Ya está marcado en ARCAPAY.' : conComp === pagos.length ? 'Todo está registrado en ARCAPAY, con sus comprobantes.' : conComp ? 'Todo está registrado en ARCAPAY; los comprobantes que hay ya están ahí.' : 'Todo está registrado en ARCAPAY.');
  return partes.join('\n');
}

async function modalAvisarHoy() {
  const b = busy('Cargando…');
  let r;
  try { r = await api('pagos.resumen'); } catch (e) { b.close(); return toast(e.message, 'err'); }
  b.close();
  const pagos = r.items || [], tareas = r.tareas || [], ids = pagos.map((x) => x.id).concat(tareas.map((t) => t.id));
  if (!ids.length) { toast('Hoy no has registrado nada'); return router(); }
  const tel = String((S.cat.config && S.cat.config.wa_admin) || '');
  const jefes = (S.cat.usuarios || []).filter((u) => u.rol === 'admin' && u.activo), jefe = jefes.length === 1 ? String(jefes[0].nombre || '').trim().split(/\s+/)[0] : '';
  return modal({
    title: 'Avisar que ya terminé',
    body: `<p class="hint" id="avDestino" style="margin:0 0 12px;font-size:13px">${tel ? `Se abre WhatsApp con este mensaje${jefe ? ' para ' + esc(jefe) : ''}.` : `Se abre WhatsApp con este mensaje: elige el chat${jefe ? ' de ' + esc(jefe) : ''}.`} Los comprobantes no se mandan: ya están en la app.</p>
      <div class="fld" style="margin-bottom:0"><span class="env-msj"><label for="avTxt">Mensaje (puedes editarlo)</label><a href="#" class="link" id="avCopiar">Copiar</a></span><textarea name="txt" id="avTxt" rows="10"></textarea></div>
      <p class="err"></p>`,
    actions: [{ label: 'Cancelar', cls: 'ghost' }, { label: 'Abrir WhatsApp', cls: 'primary', onClick: (el) => {
      const texto = $('[name=txt]', el).value.trim();
      if (!texto) throw new Error('Escribe el mensaje');
      window.open(waUrl(tel, texto), '_blank', 'noopener'); 
      anotarEnviados(ids, ids);
      toast('Listo');
      router();
    } }],
    onMount: (el) => {
      const ta = $('[name=txt]', el);
      ta.value = textoTermine(pagos, tareas, r.hoy);
      $('#avCopiar', el).addEventListener('click', async (ev) => {
        ev.preventDefault();
        try { await navigator.clipboard.writeText(ta.value); toast('Copiado'); } catch (e) { ta.focus(); ta.select(); toast('Selecciona y copia el texto'); }
      });
    }
  });
}


const RECADO_IC = [['down', 'Bajando'], ['office', 'Oficina'], ['phone', 'Llamada'], ['receipt', 'Pago'], ['car', 'Auto'], ['clock', 'Hora'], ['chat', 'Mensaje']];
const icRecado = (k) => ic({ phone: 'llamada' }[k] || (RECADO_IC.some((x) => x[0] === k) ? k : 'chat'));
const v181 = () => !!S.cat && verCmp(S.cat.version || '0', '1.8.1') >= 0;
const AVISOS_POR_PERSONA = 12;

async function cargarAvisos() {
  if (v181()) return api('recados.get', { v: 2 });
  const r = await api('recados.get'), p = r.para;
  return { v: 1, destinos: p ? [{ id: p.id, tipo: 'usuario', nombre: p.nombre, rol: p.rol, celular_wa: p.celular_wa || '' }] : [],
    botones: r.botones.map((b) => Object.assign({}, b, { para: p ? p.id : '' })), personas: r.personas || [] };
}

async function guardarAvisos(R, extra) {
  const cel = (extra && extra.celulares) || {};
  if (v181()) {
    return api('recados.save', { v: 2,
      destinos: R.destinos.map((d) => (d.tipo === 'usuario' ? Object.assign({ id: d.id }, cel[d.id] !== undefined ? { celular: cel[d.id] } : {})
        : { id: d.id || '', ref: d.ref || '', nombre: d.nombre, celular: d.celular_wa || '' })),
      botones: R.botones.map((b) => ({ icono: b.icono, texto: b.texto, mensaje: b.mensaje, para: b.para })) });
  }
  
  const d = R.destinos[0], pl = {};
  if (d && (!extra || !extra.soloCelular)) pl.botones = R.botones.filter((b) => b.para === d.id).map((b) => ({ icono: b.icono, texto: b.texto, mensaje: b.mensaje }));
  if (extra && extra.para_id) pl.para_id = extra.para_id;
  if (d && cel[d.id] !== undefined) pl.celular = cel[d.id];
  await api('recados.save', pl);
  return cargarAvisos();
}
async function vAvisos() {
  if (!avisosOn()) {
    if (can('admin') && !S.vista && !v180()) {
      view(`<header class="ph"><div><h1>Avisos</h1></div></header><section class="card">${empty('Para usar Avisos falta publicar el servidor nuevo: reemplaza Code.gs en Apps Script y publica una versión nueva.', 'alert')}</section>`);
      return;
    }
    return go('#/inicio', true);
  }
  const ok = guard();
  view(`<header class="ph"><div><h1>Avisos</h1><p class="sub">Toca un aviso y WhatsApp se abre con el mensaje listo; tú das Enviar.</p></div></header>
    <div id="avs"><div class="skel h60"></div><div class="skel h200"></div></div>`);
  const R0 = await cargarAvisos();
  if (!ok()) return;
  const A = { R: R0, editar: false, det: '' };
  const raiz = $('#avs');
  const dest = (id) => A.R.destinos.find((d) => d.id === id);
  const deQuien = (id) => A.R.botones.filter((b) => b.para === id).length;
  const enlace = (b, d, det) => (d && d.celular_wa ? 'https:\u002F/wa.me/' + d.celular_wa + '?text=' + encodeURIComponent(b.mensaje + (det ? '\n' + det : '')) : '#');
  const det = () => { const x = $('#avDet'); return x ? x.value.trim() : ''; };
  const copia = () => ({ destinos: A.R.destinos.map((d) => Object.assign({}, d)), botones: A.R.botones.map((b) => Object.assign({}, b)) });
  const usuariosLibres = () => (A.R.personas || []).filter((p) => !A.R.destinos.some((d) => d.id === p.id));
  const puedeAgregarPersona = () => v181() ? A.R.destinos.length < 8 : !A.R.destinos.length;
  const tecla = (b, i, k, n, d) => {
    const cls = k === 0 ? ' wide' : (k === n - 1 && (n - 1) % 2 === 1 ? ' span' : '');
    const cuerpo = `<span class="k-ic">${icRecado(b.icono)}</span><span class="k-tx"><b>${esc(b.texto)}</b><small><span class="k-plus">+ detalle · </span>${esc(b.mensaje)}</small></span>`;
    if (!A.editar) return `<a class="key${cls}" data-k="${i}" href="${esc(enlace(b, d, A.det))}" target="_blank" rel="noopener" aria-label="${esc(b.texto)}, para ${esc(d.nombre)}: ${esc(b.mensaje)}">${cuerpo}<i class="lamp" aria-hidden="true"></i></a>`;
    return `<div class="key ed${cls}" data-k="${i}"><button type="button" class="k-main" data-av-editar="${i}" aria-label="Cambiar el aviso ${esc(b.texto)}">${cuerpo}<span class="k-pen">${ic('edit')}</span></button>
      <span class="k-ord"><button type="button" class="icon-btn" data-av-mv="-1" data-i="${i}" aria-label="Subir ${esc(b.texto)}"${k === 0 ? ' disabled' : ''}>${ic('chevU')}</button><button type="button" class="icon-btn" data-av-mv="1" data-i="${i}" aria-label="Bajar ${esc(b.texto)}"${k === n - 1 ? ' disabled' : ''}>${ic('chevD')}</button></span></div>`;
  };
  const seccion = (d) => {
    const bs = A.R.botones.map((b, i) => [b, i]).filter(([b]) => b.para === d.id);
    return `<section class="card av-sec" data-dest="${esc(d.id)}">
      <div class="av-to"><span class="k-ic">${ic('user')}</span><div class="li-main"><small>Para</small><b>${esc(d.nombre)}</b><small data-av-num>${d.celular_wa ? `<span class="nw">${esc(telBonito(d.celular_wa))}</span>` : '<span class="av-falta">Sin celular registrado</span>'}${d.tipo === 'contacto' ? ' · no usa la app' : ''}</small></div>
        <button type="button" class="btn sm${d.celular_wa ? '' : ' primary'}" data-av-persona="${esc(d.id)}" aria-label="${d.celular_wa ? 'Editar a ' + esc(d.nombre) : 'Agregar el celular de ' + esc(d.nombre)}">${ic(d.celular_wa ? 'edit' : 'phone')}<span>${d.celular_wa ? 'Editar' : 'Agregar celular'}</span></button></div>
      ${bs.length ? `<div class="plate${A.det && !A.editar ? ' plus' : ''}" role="group" aria-label="Avisos para ${esc(d.nombre)}">${bs.map(([b, i], k) => tecla(b, i, k, bs.length, d)).join('')}</div>`
        : `<div class="plate vacio"><p>Aún no hay avisos para ${esc(primerNom(d.nombre))}.</p><button type="button" class="btn sm primary" data-av-nuevo="${esc(d.id)}">${ic('plus')}Agregar aviso</button></div>`}
    </section>`;
  };
  const pintar = (foco) => {
    const ds = A.R.destinos;
    raiz.innerHTML = `<div class="av-bar"><button type="button" class="btn primary" id="avNuevo">${ic('plus')}Agregar aviso</button>
        ${ds.length ? `<button type="button" class="btn${A.editar ? ' on' : ''}" id="avEditar" aria-pressed="${A.editar}">${ic(A.editar ? 'check' : 'edit')}${A.editar ? 'Listo' : 'Editar avisos'}</button>` : ''}</div>
      ${A.editar ? '<p class="hint av-ed-h">Toca un aviso para cambiarlo o eliminarlo; con las flechas cambias el orden. El primero de cada persona sale en grande.</p>'
        : ds.length ? `<label class="fld av-det"><span>Agregar detalle (opcional)</span><input id="avDet" maxlength="300" autocomplete="off" enterkeyhint="done" placeholder="Ej. trae los oficios firmados" value="${esc(A.det)}">
        <p class="hint">Se suma al mensaje del aviso que toques y luego se borra.</p></label>` : ''}
      ${ds.length ? ds.map(seccion).join('') : `<section class="card plate vacio" id="avVacio"><p>Agrega a la persona a quien le mandas avisos: alguien que usa la app o cualquier otra (con su celular).</p></section>`}
      ${puedeAgregarPersona() ? `<button type="button" class="btn" id="avPersona">${ic('user')}Agregar persona</button>` : ''}`;
    enlazar();
    if (foco) { const f = $(foco, raiz); if (f && !f.disabled) f.focus(); }
  };
  
  const aplicar = async (nuevo, extra, msg, deshacer, foco) => {
    const previo = A.R;
    A.R = Object.assign({}, A.R, nuevo);
    pintar(foco);
    try {
      A.R = await guardarAvisos(A.R, extra);
      pintar(foco);
      if (msg) { sonar('listo'); toast(msg, '', deshacer ? { label: 'Deshacer', ms: 6000, fn: deshacer } : null); }
    } catch (e) { A.R = previo; pintar(foco); toast(e.message, 'err'); }
  };
  const enlazar = () => {
    $('#avNuevo').addEventListener('click', () => (A.R.destinos.length ? formAviso(null) : formPersona(null)));
    const be = $('#avEditar'); if (be) be.addEventListener('click', () => { A.editar = !A.editar; A.det = det() || A.det; pintar('#avEditar'); });
    const bp = $('#avPersona'); if (bp) bp.addEventListener('click', () => formPersona(null));
    $$('[data-av-persona]', raiz).forEach((b) => b.addEventListener('click', () => formPersona(dest(b.dataset.avPersona))));
    $$('[data-av-nuevo]', raiz).forEach((b) => b.addEventListener('click', () => formAviso(null, b.dataset.avNuevo)));
    $$('[data-av-editar]', raiz).forEach((b) => b.addEventListener('click', () => formAviso(+b.dataset.avEditar)));
    $$('[data-av-mv]', raiz).forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.i, paso = +b.dataset.avMv, bs = A.R.botones, para = bs[i].para;
      let j = i + paso;
      while (j >= 0 && j < bs.length && bs[j].para !== para) j += paso;
      if (j < 0 || j >= bs.length) return;
      const n = copia();
      [n.botones[i], n.botones[j]] = [n.botones[j], n.botones[i]];
      aplicar(n, null, '', null, `[data-av-mv="${paso}"][data-i="${j}"]`);
    }));
    const dt = $('#avDet');
    if (dt) dt.addEventListener('input', () => {
      A.det = det();
      $$('.plate', raiz).forEach((p) => { if (!p.classList.contains('vacio')) p.classList.toggle('plus', !!A.det); });
      $$('a.key', raiz).forEach((a) => { const b = A.R.botones[+a.dataset.k]; a.href = enlace(b, dest(b.para), A.det); });
    });
    $$('a.key', raiz).forEach((a) => a.addEventListener('click', (ev) => {
      const b = A.R.botones[+a.dataset.k], d = dest(b.para);
      if (!d.celular_wa) { ev.preventDefault(); formPersona(d); return; }
      
      a.classList.add('on');
      setTimeout(() => a.classList.remove('on'), 1600);
      toast('Abriendo WhatsApp: revisa y toca Enviar.', 'wa');
      setTimeout(() => { const x = $('#avDet'); if (x && x.value) { x.value = ''; A.det = ''; $$('.plate', raiz).forEach((p) => p.classList.remove('plus')); $$('a.key', raiz).forEach((y) => { const c = A.R.botones[+y.dataset.k]; y.href = enlace(c, dest(c.para), ''); }); } }, 1500);
    }));
  };
  
  const formAviso = (i, paraId) => {
    const ds = A.R.destinos, nuevo = i === null;
    const b = nuevo ? { icono: 'chat', texto: '', mensaje: '', para: paraId || ds[0].id } : Object.assign({}, A.R.botones[i]);
    const saludo = (id) => { const d = dest(id); return d ? primerNom(d.nombre) + ', ' : ''; };
    if (nuevo) b.mensaje = saludo(b.para);
    modal({
      title: nuevo ? 'Nuevo aviso' : 'Cambiar aviso',
      body: `${ds.length > 1 ? `<label class="fld"><span>Para</span><select name="para">${ds.map((d) => `<option value="${esc(d.id)}"${d.id === b.para ? ' selected' : ''}>${esc(d.nombre)}</option>`).join('')}</select></label>`
          : `<p class="av-para1">Para <b>${esc(ds[0].nombre)}</b></p><input type="hidden" name="para" value="${esc(ds[0].id)}">`}
        <div class="av-g"><label class="fld"><span>Ícono</span><select name="icono">${RECADO_IC.map(([k, l]) => `<option value="${k}"${b.icono === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="fld"><span>Texto del botón *</span><input name="texto" maxlength="28" autocomplete="off" value="${esc(b.texto)}" placeholder="Ej. Trae los oficios"><p class="ferr" data-e="texto" role="alert"></p></label></div>
        <label class="fld"><span>Mensaje *</span><textarea name="mensaje" rows="3" maxlength="600">${esc(b.mensaje)}</textarea><p class="ferr" data-e="mensaje" role="alert"></p>
          <p class="hint">Así se escribe en WhatsApp; ahí todavía lo puedes cambiar antes de enviarlo.</p></label>
        <p class="err"></p>`,
      actions: [nuevo ? null : { label: 'Eliminar', cls: 'ghost danger', onClick: () => {
        const quitado = A.R.botones[i], n = copia();
        n.botones.splice(i, 1);
        setTimeout(() => aplicar(n, null, `Aviso «${quitado.texto}» eliminado.`, () => { const m = copia(); m.botones.splice(Math.min(i, m.botones.length), 0, quitado); aplicar(m, null, 'Aviso restaurado.'); }), 0);
      } }, '|', { label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar aviso', cls: 'primary', onClick: async (el) => {
        const v = (k) => $(`[name=${k}]`, el).value.trim();
        const x = { icono: v('icono'), texto: v('texto'), mensaje: v('mensaje'), para: v('para') };
        $('[data-e=texto]', el).textContent = x.texto ? '' : 'Escribe el texto del botón.';
        $('[data-e=mensaje]', el).textContent = x.mensaje && x.mensaje !== saludo(x.para).trim() ? '' : 'Escribe el mensaje que se va a mandar.';
        if (!x.texto) { $('[name=texto]', el).focus(); return false; }
        if ($('[data-e=mensaje]', el).textContent) { $('[name=mensaje]', el).focus(); return false; }
        if ((nuevo || x.para !== b.para) && deQuien(x.para) >= AVISOS_POR_PERSONA) throw new Error(`Caben hasta ${AVISOS_POR_PERSONA} avisos por persona.`);
        const n = copia();
        if (nuevo) n.botones.push(x);
        else if (x.para === b.para) n.botones[i] = x;
        else { n.botones.splice(i, 1); n.botones.push(x); }
        A.R = await guardarAvisos(Object.assign({}, A.R, n));
        pintar(nuevo ? '#avNuevo' : null);
        toastS('listo', nuevo ? `Aviso agregado para ${primerNom(dest(x.para).nombre)}.` : 'Aviso guardado.');
      } }].filter(Boolean),
      onMount: (el) => {
        const sp = $('select[name=para]', el), tm = $('[name=mensaje]', el);
        if (sp && nuevo) sp.addEventListener('change', () => { const ant = Object.values(A.R.destinos).map((d) => primerNom(d.nombre) + ', ').find((s) => tm.value.startsWith(s)); if (ant !== undefined || !tm.value) tm.value = saludo(sp.value) + tm.value.slice(ant ? ant.length : 0); });
        $$('[name=texto],[name=mensaje]', el).forEach((f) => f.addEventListener('input', () => { $(`[data-e=${f.name}]`, el).textContent = ''; }));
        setTimeout(() => { const f = $('[name=texto]', el); if (f && nuevo) f.focus(); }, 80);
      }
    });
  };
  
  const formPersona = (d) => {
    const nuevo = !d, libres = usuariosLibres();
    const soloUsuarios = !v181();
    if (nuevo && !puedeAgregarPersona()) return;
    const celDe = (id) => { const p = (A.R.personas || []).find((x) => x.id === id); return p ? p.celular_wa || '' : ''; };
    modal({
      title: nuevo ? 'Agregar persona' : d.tipo === 'usuario' ? `Celular de ${primerNom(d.nombre)}` : `Editar a ${primerNom(d.nombre)}`,
      body: `${nuevo ? `<label class="fld"><span>¿Quién?</span><select name="quien">${libres.map((p) => `<option value="${esc(p.id)}">${esc(p.nombre)} · ${esc(ROL[p.rol] ? ROL[p.rol][0] : p.rol)}</option>`).join('')}${soloUsuarios ? '' : '<option value="__otra">Otra persona (no usa la app)</option>'}</select></label>` : ''}
        ${nuevo || d.tipo === 'contacto' ? `<label class="fld" data-nom${nuevo && libres.length ? ' hidden' : ''}><span>Nombre *</span><input name="nombre" maxlength="60" autocomplete="off" placeholder="Ej. Laura (asistente)" value="${esc(d ? d.nombre : '')}"><p class="ferr" data-e="nombre" role="alert"></p></label>` : ''}
        <label class="fld"><span>Celular WhatsApp${!nuevo && d.tipo === 'contacto' ? ' *' : ''}</span><input name="cel" type="tel" inputmode="tel" autocomplete="off" maxlength="25" placeholder="998 123 4567" value="${esc(telBonito(d ? d.celular_wa : libres[0] ? libres[0].celular_wa : ''))}" aria-describedby="avCelH">
          <p class="hint" id="avCelH">10 dígitos o el número con lada de país. ${d && d.tipo === 'contacto' ? 'Se guarda en Avisos, no en este dispositivo.' : '<span data-cel-u>Se guarda en su registro de usuario, no en este dispositivo.</span>'}</p><p class="ferr" data-cel-err role="alert"></p></label>
        <p class="err"></p>`,
      actions: [!nuevo && v181() ? { label: 'Quitar de Avisos', cls: 'ghost danger', onClick: () => {
        const antes = copia(), n = copia(), cuantos = deQuien(d.id);
        n.destinos = n.destinos.filter((x) => x.id !== d.id); n.botones = n.botones.filter((x) => x.para !== d.id);
        setTimeout(() => aplicar(n, null, `${primerNom(d.nombre)} ya no está en Avisos${cuantos ? ` (con ${plural(cuantos, 'aviso')})` : ''}.`, () => aplicar(antes, null, `${primerNom(d.nombre)} regresó a Avisos.`)), 0);
      } } : null, '|', { label: 'Cancelar', cls: 'ghost' }, { label: 'Guardar', cls: 'primary', onClick: async (el) => {
        const sel = $('[name=quien]', el), otra = !d && (!sel || sel.value === '__otra'), esContacto = otra || (d && d.tipo === 'contacto');
        const fn = $('[name=nombre]', el), nombre = fn ? fn.value.trim().replace(/\s+/g, ' ') : '';
        if (esContacto && !nombre) { $('[data-e=nombre]', el).textContent = 'Escribe su nombre.'; fn.focus(); return false; }
        const inp = $('[name=cel]', el), num = revisarCel(inp, $('[data-cel-err]', el));
        if (num === null) { inp.focus(); return false; }
        if (esContacto && !num) { $('[data-cel-err]', el).textContent = 'Escribe su celular: sin él no se le pueden mandar avisos.'; inp.focus(); return false; }
        const n = copia(), extra = { celulares: {} };
        let quien = '';
        if (otra) { n.destinos.push({ id: '', ref: 'n' + Date.now(), tipo: 'contacto', nombre, celular_wa: num }); quien = nombre; }
        else if (!d) {
          const p = libres.find((x) => x.id === sel.value);
          n.destinos.push({ id: p.id, tipo: 'usuario', nombre: p.nombre, rol: p.rol, celular_wa: num });
          if (num !== (p.celular_wa || '')) extra.celulares[p.id] = num;
          if (!v181()) extra.para_id = p.id;
          quien = p.nombre;
        } else if (d.tipo === 'contacto') { const x = n.destinos.find((y) => y.id === d.id); x.nombre = nombre; x.celular_wa = num; quien = nombre; }
        else { if (num !== (d.celular_wa || '')) extra.celulares[d.id] = num; extra.soloCelular = true; quien = d.nombre; }
        A.R = await guardarAvisos(Object.assign({}, A.R, n), extra);
        pintar(nuevo ? '#avNuevo' : `[data-av-persona="${d.id}"]`);
        toastS('listo', nuevo ? `${primerNom(quien)} quedó en Avisos.` : 'Listo, quedó guardado.');
      } }].filter(Boolean),
      onMount: (el) => {
        const sel = $('[name=quien]', el), inp = $('[name=cel]', el), boxN = $('[data-nom]', el), cu = $('[data-cel-u]', el);
        const ver = () => { if (!sel) return; const otra = sel.value === '__otra'; if (boxN) boxN.hidden = !otra; if (cu) cu.textContent = otra ? 'Se guarda en Avisos, no en este dispositivo.' : 'Se guarda en su registro de usuario, no en este dispositivo.'; if (!otra) inp.value = telBonito(celDe(sel.value)); else inp.value = ''; $('[data-cel-err]', el).textContent = ''; };
        if (sel) { sel.addEventListener('change', ver); ver(); }
        inp.addEventListener('blur', () => { if (inp.value.trim()) revisarCel(inp, $('[data-cel-err]', el)); });
        inp.addEventListener('input', () => { $('[data-cel-err]', el).textContent = ''; });
        const fn = $('[name=nombre]', el); if (fn) fn.addEventListener('input', () => { $('[data-e=nombre]', el).textContent = ''; });
        setTimeout(() => { if (!d || d.tipo === 'usuario' || !d.celular_wa) inp.focus(); }, 80);
      }
    });
  };
  pintar();
}
