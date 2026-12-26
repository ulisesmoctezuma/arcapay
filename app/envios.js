/* ARCAPAY: lo que se captura sin señal. Se guarda cifrado en este teléfono y se manda solo cuando vuelve la señal.
   Lo usan la pantalla y sw.js (que lo manda aunque la app esté cerrada), así que aquí no se toca nada de la pantalla.
   Reglas: cada captura es de un solo usuario y solo se manda con su sesión; antes de repetir un envío del que no
   hubo respuesta se comprueba si ya había llegado, y si no se puede saber se le pregunta a la persona. */
'use strict';
(function (raiz) {
  const BD = 'arcapay-envios', CANDADO = 'arcapay-envios', ESPERA = 30000;
  const canal = raiz.BroadcastChannel ? new BroadcastChannel('arcapay-envios') : null;
  const oyentes = new Set();
  if (canal) canal.onmessage = (ev) => oyentes.forEach((f) => f(ev.data));
  const avisar = (m) => { oyentes.forEach((f) => f(m)); if (canal) canal.postMessage(m); };

  /* ---------- Guardado cifrado ---------- */
  let abierta = null, llave = null;
  function abrir() {
    if (abierta) return abierta;
    abierta = new Promise((res, rej) => {
      const rq = indexedDB.open(BD, 1);
      rq.onupgradeneeded = () => { const d = rq.result; d.createObjectStore('k'); d.createObjectStore('q', { keyPath: 'id' }); d.createObjectStore('f'); };
      rq.onsuccess = () => { rq.result.onversionchange = () => { rq.result.close(); abierta = null; }; res(rq.result); };
      rq.onerror = () => rej(rq.error);
      rq.onblocked = () => rej(new Error('ocupada'));
    }).then(async (d) => {
      llave = await tx(d, ['k'], 'readonly', (s) => s('k').get('aes'));
      if (!llave) {
        const nueva = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
        // «add» no pisa la llave si la otra parte (pantalla o sw.js) la creó en el mismo instante.
        await tx(d, ['k'], 'readwrite', (s) => s('k').add(nueva, 'aes')).catch(() => {});
        llave = await tx(d, ['k'], 'readonly', (s) => s('k').get('aes'));
      }
      return d;
    });
    abierta.catch(() => { abierta = null; });
    return abierta;
  }
  function tx(d, tiendas, modo, fn) {
    return new Promise((res, rej) => {
      const t = d.transaction(tiendas, modo, modo === 'readwrite' ? { durability: 'strict' } : undefined), r = fn((n) => t.objectStore(n));
      t.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
      t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('No se pudo guardar'));
    });
  }
  const cifrar = async (buf) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv, ct: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, buf) }; };
  const abrirCifrado = (o) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.iv }, llave, o.ct);
  const cifrarJson = (o) => cifrar(new TextEncoder().encode(JSON.stringify(o)));
  const leerJson = async (o) => JSON.parse(new TextDecoder().decode(await abrirCifrado(o)));

  /* ---------- Sesión con la que se manda ---------- */
  async function sesion(s) {
    const d = await abrir();
    if (s === undefined) { const o = await tx(d, ['k'], 'readonly', (g) => g('k').get('sesion')); return o ? leerJson(o) : null; }
    if (s === null) return tx(d, ['k'], 'readwrite', (g) => g('k').delete('sesion'));
    const c = await cifrarJson(s);
    return tx(d, ['k'], 'readwrite', (g) => g('k').put(c, 'sesion'));
  }

  /* ---------- Capturas ----------
     estado: espera (no se ha intentado) · duda (se intentó y no hubo respuesta) · enviando · revisar (decide la persona) · error (el servidor la rechazó) */
  async function poner(e) {
    const d = await abrir(), c = await cifrarJson(e);
    await tx(d, ['q'], 'readwrite', (g) => g('q').put({ id: e.id, uid: e.uid, t: e.t, c }));
  }
  async function agregar(o) {
    const d = await abrir(), fs = [];
    for (const a of o.archivos || []) fs.push({ meta: { tipo_doc: a.tipo_doc, mime: a.mime, nombre: a.nombre, bytes: a.file.size }, c: await cifrar(await a.file.arrayBuffer()) });
    const e = { id: o.id || nuevoId(), uid: o.uid, t: Date.now(), accion: o.accion, payload: o.payload, resumen: o.resumen || {}, rev: o.rev || null, juntos: o.juntos || 0,
      archivos: fs.map((x) => x.meta), estado: o.intentado ? 'duda' : 'espera', intento: o.intentado ? Date.now() : 0, intentos: o.intentado ? 1 : 0, numerado: !!o.numerado, paso: 0, gid: '', error: '' };
    const c = await cifrarJson(e);
    // Los datos y sus fotos entran juntos o no entra nada.
    await tx(d, ['q', 'f'], 'readwrite', (g) => { fs.forEach((x, i) => g('f').put(x.c, e.id + '/' + i)); g('q').put({ id: e.id, uid: e.uid, t: e.t, c }); });
    avisar({ tipo: 'cambio' });
    return e;
  }
  async function lista(uid) {
    const d = await abrir(), rs = (await tx(d, ['q'], 'readonly', (g) => g('q').getAll())) || [];
    const out = [];
    for (const r of rs) if (r.uid === uid) { try { out.push(await leerJson(r.c)); } catch (e) { /* dañada: se deja donde está */ } }
    return out.sort((a, b) => a.t - b.t);
  }
  /* Palomear una lista: un registro por producto, y lo último que se marcó pisa lo anterior. «v» dice si alguien lo cambió mientras se mandaba. */
  let turno = Promise.resolve();
  function marcar(o) {
    const una_ = async () => {
      const d = await abrir(), id = ['m', o.uid, o.rec, o.p].join('-'), v = nuevoId(), t = Date.now();
      const e = { id, uid: o.uid, t, v, accion: 'lista.marcar', payload: { id: o.rec, p: o.p, estado: o.estado }, marca: { rec: o.rec, fecha: o.fecha || '' }, resumen: o.resumen || {}, rev: null, juntos: 0, archivos: [], estado: 'espera', intentos: 0, error: '' };
      const c = await cifrarJson(e);
      await tx(d, ['q'], 'readwrite', (g) => g('q').put({ id, uid: o.uid, t, v, c }));
      return e;
    };
    const r = turno.then(una_); turno = r.catch(() => {});
    return r;
  }
  // Solo toca el registro si sigue siendo el mismo que se leyó.
  async function siSigue(id, v, nuevo) {
    const d = await abrir(), c = nuevo ? await cifrarJson(nuevo) : null;
    await tx(d, ['q'], 'readwrite', (g) => { const s = g('q'), r = s.get(id); r.onsuccess = () => { if (r.result && r.result.v === v) { if (c) s.put({ id, uid: nuevo.uid, t: nuevo.t, v, c }); else s.delete(id); } }; });
  }
  const quitarMarca = (id, v) => siSigue(id, v, null);
  const quitarLista = (uid, rec) => conCandado(async () => { for (const e of await lista(uid)) if (e.marca && e.marca.rec === rec) await siSigue(e.id, e.v, null); avisar({ tipo: 'cambio' }); });
  const reintentarLista = (uid, rec) => conCandado(async () => { for (const e of await lista(uid)) if (e.marca && e.marca.rec === rec && e.estado === 'error') await siSigue(e.id, e.v, Object.assign(e, { estado: 'espera', error: '', intentos: 0 })); avisar({ tipo: 'cambio' }); });
  async function deOtros(uid) { const d = await abrir(); return ((await tx(d, ['q'], 'readonly', (g) => g('q').getAll())) || []).filter((r) => r.uid !== uid).length; }
  async function una(id) { const d = await abrir(), r = await tx(d, ['q'], 'readonly', (g) => g('q').get(id)); return r ? leerJson(r.c) : null; }
  async function archivo(e, i) { const d = await abrir(), o = await tx(d, ['f'], 'readonly', (g) => g('f').get(e.id + '/' + i)); return o ? new Blob([await abrirCifrado(o)], { type: e.archivos[i].mime }) : null; }
  async function borrar(e) { const d = await abrir(); await tx(d, ['q', 'f'], 'readwrite', (g) => { g('q').delete(e.id); e.archivos.forEach((x, i) => g('f').delete(e.id + '/' + i)); }); }
  // Lo que decide la persona pasa por el mismo candado: nunca se quita ni se repite algo a medio enviar.
  const conCandado = (fn, si) => (navigator.locks ? navigator.locks.request(CANDADO, si ? { ifAvailable: true } : {}, (c) => (c || !si ? fn() : 'ocupado')) : fn());
  const quitar = (id) => conCandado(async () => { const e = await una(id); if (e) await borrar(e); avisar({ tipo: 'cambio' }); });
  const reintentar = (id, forzar) => conCandado(async () => {
    const e = await una(id); if (!e) return;
    e.estado = forzar || !e.dudoso ? 'espera' : 'duda'; e.forzar = !!forzar; e.error = ''; e.dudoso = false;
    await poner(e); avisar({ tipo: 'cambio' });
  });

  /* ---------- Hablar con el servidor ---------- */
  async function llamar(s, action, payload, extra, ms) {
    const ctl = new AbortController(), corte = setTimeout(() => ctl.abort(), ms || ESPERA);
    try {
      const r = await fetch(s.url, { method: 'POST', body: JSON.stringify(Object.assign({ action, payload, token: s.token }, extra)), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { const er = new Error('red'); er.red = true; throw er; } finally { clearTimeout(corte); }
  }
  // Un envío con fotos tarda más: 30 s y lo que toma subirlas con señal floja (unos 40 KB por segundo).
  const limite = (bytes) => ESPERA + Math.round((bytes || 0) * 1.37 / 40);
  function b64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  async function conDatos(e, i) {
    const f = await archivo(e, i), m = e.archivos[i];
    if (!f) throw Object.assign(new Error('No se encontró en el teléfono el archivo ' + m.nombre), { perdido: true });
    return { tipo_doc: m.tipo_doc, mime: m.mime, nombre: m.nombre, data: b64(await f.arrayBuffer()) };
  }
  const igual = (a, b) => String(a || '').trim().replace(/\s+/g, ' ').toUpperCase() === String(b || '').trim().replace(/\s+/g, ' ').toUpperCase();
  const mismoMonto = (a, b) => Math.abs((+a || 0) - (+b || 0)) < 0.005;
  const dia = (t) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  /* ¿Ya estaba? «no» = se puede mandar · «si» = ya aparece · «nose» = no hay forma de saberlo. Solo pregunta; nunca escribe. */
  async function pendienteSigue(s, p) {
    if (p.tipo === 'sol') { const r = await llamar(s, 'sol.get', { id: p.id }); return !r.ok ? (r.code === 401 ? r : 'nose') : r.data.sol && r.data.sol.estatus === 'Autorizada' ? 'no' : 'si'; }
    if (p.b) {
      const r = await llamar(s, 'nomina.ver', { id: p.id });
      if (!r.ok) return r.code === 401 ? r : 'nose';
      const q = r.data.es_nomina === false ? null : (r.data.nomina || []).find((x) => x.b === p.b);
      return q && !q.estado ? 'no' : 'si';
    }
    const l = await llamar(s, 'pagos.pendientes', { todos: !!s.todos });
    if (l.code === 401) return l;
    if (l.ok && (l.data.items || []).some((x) => x.tipo === 'rec' && x.id === p.id && String(x.fecha || '') === String(p.fecha || ''))) return 'no';
    const r = await llamar(s, 'rec.get', { id: p.id });
    if (!r.ok) return r.code === 401 ? r : 'nose';
    const k = r.data.rec;
    return k && (k.activo === true || k.activo === 'si' || k.activo === 'TRUE' || k.activo === 'true' || k.activo === 1) && String(k.proxima || '') === String(p.fecha || '') ? 'no' : 'si';
  }
  async function yaLlego(s, e) {
    const v = e.rev || {};
    if (v.pend) { const x = await pendienteSigue(s, v.pend); if (x !== 'no' || !v.gasto) return x; }
    if (e.estado !== 'duda') return 'no';
    if (v.gasto) {
      const g = e.payload.gasto, hallado = (l) => (l || []).some((x) => mismoMonto(x.monto, g.monto) && igual(x.concepto, g.concepto) && (!x.area_id || x.area_id === g.area_id) && String(x.fecha || '').slice(0, 10) === g.fecha);
      let completo = false;
      const r = await llamar(s, 'gastos.list', { desde: g.fecha, hasta: g.fecha, limit: 200, offset: 0 });
      if (r.code === 401) return r;
      if (r.ok) { if (hallado(r.data.items)) return 'si'; completo = s.rol !== 'registrador' && (r.data.items || []).length >= (r.data.total || 0); }
      if (!completo) {
        // Quien registra solo ve lo que capturó hoy: si el intento fue otro día, no hay cómo saberlo.
        const d = await llamar(s, 'dash', { mes: g.fecha.slice(0, 7) });
        if (d.code === 401) return d;
        if (d.ok && hallado(d.data.recientes)) return 'si';
        completo = d.ok && dia(e.intento) === dia(Date.now()) && (d.data.recientes || []).length < 8;
      }
      return completo ? 'no' : 'nose';
    }
    if (v.solicitud) {
      const q = e.payload.sol, r = await llamar(s, 'sol.list', {});
      if (!r.ok) return r.code === 401 ? r : 'nose';
      return (r.data.items || []).some((x) => mismoMonto(x.monto, q.monto) && igual(x.concepto, q.concepto) && x.area_id === q.area_id && String(x.creado || '9').slice(0, 10) >= new Date(e.t - 864e5).toISOString().slice(0, 10)) ? 'si' : 'no';
    }
    return 'nose';
  }
  const SEPUEDE = { si: 'Parece que esto ya está registrado en ARCAPAY.', nose: 'Se cortó la señal al mandarlo y no se puede saber si llegó.' };

  /* ---------- Mandar ---------- */
  async function mandarUna(s, e) {
    const cerrar = async (estado, error) => { e.estado = estado; e.error = error || ''; await poner(e); avisar({ tipo: 'cambio' }); return estado; };
    if (e.estado === 'enviando') e.estado = 'duda'; // se cerró a medio envío
    try {
      if (!e.gid) {
        let hecho = null;
        if (e.estado === 'duda' && s.envios && !e.forzar) {
          const r = await llamar(s, 'envios.ver', { envio: e.id });
          if (r.code === 401) return 'sesion';
          if (r.ok && r.data.estado === 'proceso') return 'red';
          if (r.ok && r.data.estado === 'hecho') hecho = { ok: true, data: r.data.data || {} };
          // «nada» solo vale si el intento ya se hizo con número; si no, se comprueba en las listas.
          else if (r.ok && r.data.estado === 'nada' && e.numerado) e.estado = 'espera';
        }
        if (!hecho && !e.forzar && (e.estado === 'duda' || (e.rev && e.rev.pend))) {
          const x = await yaLlego(s, e);
          if (x && x.code === 401) return 'sesion';
          if (x !== 'no') { await cerrar('revisar', SEPUEDE[x]); return 'revisar'; }
        }
        if (!hecho) {
          const p = JSON.parse(JSON.stringify(e.payload)), n = e.juntos;
          let bytes = 0;
          if (n) { const l = []; for (let i = 0; i < n; i++) { l.push(await conDatos(e, i)); bytes += e.archivos[i].bytes; } if (p.gasto) p.gasto.archivos = l; else p.archivos = l; }
          e.previo = e.estado; e.intento = Date.now(); e.numerado = !!s.envios;
          await cerrar('enviando'); // queda escrito antes de mandarlo: si se cierra aquí, después se comprueba
          try { hecho = await llamar(s, e.accion, p, { envio: e.id }, limite(bytes)); }
          catch (er) { e.forzar = false; e.intentos++; await cerrar('duda'); return 'red'; } // pudo llegar aunque no haya respuesta
        }
        if (!hecho.ok) {
          if (hecho.code === 401) { await cerrar(e.previo || 'espera'); return 'sesion'; }
          if (hecho.code === 409 && hecho.envio === 'proceso') { await cerrar('duda'); return 'red'; }
          e.dudoso = !hecho.code || hecho.code >= 500; e.forzar = false;
          await cerrar('error', hecho.error || 'El servidor no lo aceptó.');
          return 'error';
        }
        const d = hecho.data || {};
        e.gid = (d.gasto && d.gasto.id) || (d.sol && d.sol.id) || d.id || 'ok'; e.paso = e.juntos; e.dudaArchivo = false;
        await poner(e);
      }
      while (e.paso < e.archivos.length) {
        const i = e.paso;
        if (e.dudaArchivo && !s.envios) {
          const r = await llamar(s, e.accion === 'sol.save' ? 'sol.get' : 'gastos.get', { id: e.gid });
          if (r.code === 401) return 'sesion';
          if (r.ok && (r.data.archivos || []).some((a) => +a.bytes === e.archivos[i].bytes)) { e.paso++; e.dudaArchivo = false; await poner(e); continue; }
        }
        const f = await conDatos(e, i);
        e.estado = 'enviando'; e.dudaArchivo = true; await poner(e); avisar({ tipo: 'cambio' });
        const r = await llamar(s, 'files.upload', Object.assign({ gasto_id: e.gid }, f), { envio: e.id + '-' + i }, limite(e.archivos[i].bytes));
        if (!r.ok && r.code === 401) { e.dudaArchivo = false; await cerrar('duda'); return 'sesion'; }
        if (!r.ok) { await cerrar('error', `Ya quedó registrado, pero no se subió ${e.archivos[i].nombre}: ${r.error || 'el servidor no lo aceptó'}`); return 'error'; }
        e.paso++; e.dudaArchivo = false; await poner(e);
      }
    } catch (er) {
      if (er.red) { await cerrar(e.estado === 'enviando' ? 'duda' : e.estado, e.error); return 'red'; }
      await cerrar('error', er.message || 'No se pudo preparar el envío.');
      return 'error';
    }
    await borrar(e);
    avisar({ tipo: 'enviado', uid: e.uid, resumen: e.resumen, accion: e.accion });
    return 'listo';
  }
  /* Una marca de la lista se puede repetir sin riesgo, así que no se le pregunta nada a la persona. Lo único que se cuida es
     no marcar la lista siguiente: si esa compra ya se cerró, la marca se descarta. */
  async function mandarMarca(s, e, sigue) {
    const k = e.marca.rec + '|' + e.marca.fecha;
    try {
      if (!sigue.has(k)) sigue.set(k, await pendienteSigue(s, { tipo: 'rec', id: e.marca.rec, fecha: e.marca.fecha }));
      const x = sigue.get(k);
      if (x && x.code === 401) { sigue.delete(k); return 'sesion'; }
      if (x === 'si') { await siSigue(e.id, e.v, null); return 'cerrada'; }
      const r = await llamar(s, e.accion, e.payload);
      if (r.ok) { await siSigue(e.id, e.v, null); return 'listo'; }
      if (r.code === 401) return 'sesion';
      e.intentos++;
      if ((!r.code || r.code >= 500) && e.intentos < 4) { await siSigue(e.id, e.v, e); return 'red'; }
      await siSigue(e.id, e.v, Object.assign(e, { estado: 'error', error: r.error || 'El servidor no lo aceptó.' }));
      return 'error';
    } catch (er) { if (er.red) return 'red'; throw er; }
  }
  /* Manda en orden lo del usuario con sesión. Devuelve listo · red · sesion · ocupado. */
  function enviar() {
    return conCandado(async () => {
      const s0 = await sesion();
      if (!s0 || !s0.token || !s0.url) return 'sesion';
      // El teléfono dice que no hay señal: se confirma con una consulta que no guarda nada antes de mandar algo.
      if (navigator.onLine === false) { try { await llamar(s0, 'ping', {}, null, 8000); } catch (e) { return 'red'; } }
      const sigue = new Map(), avisos = new Map(); // de cada lista se avisa una sola vez, al terminar
      const cerrarListas = async () => {
        if (!avisos.size) return;
        const faltan = new Set((await lista(s0.uid)).filter((e) => e.marca && e.estado !== 'error').map((e) => e.marca.rec));
        avisos.forEach((a, rec) => { if (!faltan.has(rec)) avisar({ tipo: a.como === 'listo' ? 'enviado' : 'cerrada', uid: s0.uid, resumen: a.resumen, accion: 'lista.marcar' }); });
        avisar({ tipo: 'cambio' });
      };
      for (const x of await lista(s0.uid)) {
        const s = await sesion(); // pudo cambiar (huella, contraseña u otro usuario)
        if (!s || s.uid !== s0.uid) { await cerrarListas(); return 'sesion'; }
        const e = await una(x.id);
        if (!e || e.uid !== s.uid || e.estado === 'revisar' || e.estado === 'error') continue;
        const r = e.marca ? await mandarMarca(s, e, sigue) : await mandarUna(s, e);
        if (e.marca && (r === 'listo' || r === 'cerrada')) { const a = avisos.get(e.marca.rec); if (!a || r === 'listo') avisos.set(e.marca.rec, { como: r, resumen: e.resumen }); }
        if (r === 'red' || r === 'sesion') { await cerrarListas(); avisar({ tipo: 'cambio' }); return r; }
      }
      await cerrarListas();
      return 'listo';
    }, true);
  }
  function nuevoId() { const b = crypto.getRandomValues(new Uint8Array(12)); return 'e' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''); }

  raiz.ENVIOS = { abrir, sesion, agregar, marcar, quitarMarca, quitarLista, reintentarLista, lista, deOtros, archivo, quitar, reintentar, enviar, nuevoId, limite, alCambiar: (f) => oyentes.add(f),
    sirve: () => !!(raiz.indexedDB && raiz.crypto && crypto.subtle && raiz.isSecureContext) };
})(self);
