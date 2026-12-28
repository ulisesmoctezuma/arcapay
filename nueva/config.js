/* Servidor simulado de ARCAPAY para pruebas. Datos inventados; no habla con nadie. */
(function (raiz) {
  const hoy = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const mas = (n) => { const d = new Date(Date.now() + n * 864e5), p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const ahora = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
  function inicial(nuevo) {
    const e = { nuevo: !!nuevo, n: 100, gastos: [], sols: [], archivos: [], envios: {}, push: [], log: [], sesiones: { tAdmin: 'u1', tSaul: 'u2' },
      usuarios: [{ id: 'u1', nombre: 'Admin Prueba', usuario: 'admin', rol: 'admin', areas: '*', activo: true, email: 'admin@example.com' }, { id: 'u2', nombre: 'Saul Prueba', usuario: 'saul', rol: 'registrador', areas: '*', activo: true, email: 'saul@example.com' }],
      recs: [
        { id: 'r1', nombre: 'Luz del local', area_id: 'a1', categoria_id: 'c1', proveedor_id: 'p1', monto: 1200, moneda: 'MXN', frecuencia: 'mensual', proxima: hoy(), dias: 0, estado: 'hoy', responsable_id: 'u2', activo: true, tipo_pago: 'Transferencia', pide_comprobante: false },
        { id: 'r2', nombre: 'Regar jardín', area_id: 'a1', categoria_id: '', proveedor_id: '', monto: 0, moneda: 'MXN', frecuencia: 'semanal', proxima: hoy(), dias: 0, estado: 'hoy', responsable_id: 'u2', activo: true, tarea: true },
        { id: 'r3', nombre: 'Nómina quincenal', area_id: 'a2', categoria_id: 'c2', proveedor_id: '', monto: 5000, moneda: 'MXN', frecuencia: 'quincenal', proxima: mas(1), dias: 1, estado: 'pronto', responsable_id: 'u2', activo: true, es_nomina: true, nomina: [{ b: 'p1', nombre: 'Persona Uno', m: 2500, estado: '' }, { b: 'p2', nombre: 'Persona Dos', m: 2500, estado: '' }] },
        { id: 'r4', nombre: 'Despensa', area_id: 'a2', categoria_id: 'c1', proveedor_id: '', monto: 0, moneda: 'MXN', presupuesto: 900, frecuencia: 'semanal', proxima: hoy(), dias: 0, estado: 'hoy', responsable_id: 'u2', activo: true, tipo_pago: 'Efectivo', lista: ['Leche', 'Huevo', 'Pan', 'Jabón', 'Café'].map((n, i) => ({ p: 'pr' + (i + 1), nombre: n, c: 1, u: 'pza', estado: '' })) },
        { id: 'r5', nombre: 'Mantenimiento casa', area_id: 'a1', categoria_id: 'c1', proveedor_id: 'p2', monto: 0, monto_variable: true, moneda: 'MXN', frecuencia: 'mensual', proxima: mas(3), dias: 3, estado: 'pronto', responsable_id: 'u1', activo: true, tipo_pago: 'Transferencia', cobrar_a: 'k1', por_cobrar: '' },
        { id: 'r6', nombre: 'Nómina semanal', area_id: 'a2', categoria_id: 'c2', proveedor_id: '', monto: 1800, moneda: 'MXN', frecuencia: 'semanal', proxima: mas(2), dias: 2, estado: 'pronto', responsable_id: 'u1', activo: true, es_nomina: true, nomina: [{ b: 'p1', nombre: 'Persona Uno', m: 1800, estado: '' }] }
      ] };
    for (let i = 0; i < 240; i++) e.gastos.push({ id: 'g' + i, area_id: i % 2 ? 'a1' : 'a2', concepto: 'Gasto de muestra ' + i, monto: 100 + i, moneda: 'MXN', fecha: mas(-1 - (i % 28)), estatus: 'Pagado', tipo_pago: 'Efectivo', categoria_id: 'c1', proveedor_id: i % 3 ? 'p1' : 'p2', creado_por: 'u1', creado: mas(-1 - (i % 28)) + ' 10:00:00', archivos: 1 });
    return e;
  }
  const pend = (r) => ({ rb_parte: r.rb_parte || '', tipo: 'rec', id: r.id, area_id: r.area_id, concepto: r.nombre, categoria_id: r.categoria_id, proveedor_id: r.proveedor_id, monto: r.monto, moneda: r.moneda, fecha: r.proxima, dias: r.dias, estado: r.estado, encargado_id: r.responsable_id, puede_pagar: true, tipo_pago: r.tipo_pago || '', frecuencia: r.frecuencia, tarea: !!r.tarea, pide_comprobante: !!r.pide_comprobante, pago: null, archivos: 0, es_nomina: !!r.es_nomina, nomina: r.nomina || [], lista: r.lista, presupuesto: r.presupuesto || 0, monto_variable: !!r.monto_variable, cobrar_a: r.cobrar_a || '', por_cobrar: +r.por_cobrar || 0 });
  function atender(e, q) {
    const p = q.payload || {}, ok = (data) => ({ ok: true, data, ms: 5 }), no = (code, error) => ({ ok: false, code, error });
    const LIBRE = ['ping', 'auth.login'];
    if (q.action === 'ping') return ok({ google: '' });
    if (q.action === 'auth.login') { const u = e.usuarios.find((x) => x.usuario === p.usuario); if (!u) return no(400, 'Usuario o contraseña incorrectos'); const t = 't' + (++e.n); e.sesiones[t] = u.id; return ok({ token: t, user: u }); }
    const uid = e.sesiones[q.token], u = e.usuarios.find((x) => x.id === uid);
    if (!u && !LIBRE.includes(q.action)) return no(401, 'Tu sesión terminó. Vuelve a entrar.');
    if (q.action === 'lote') return ok({ res: p.acciones.map((a) => atender(e, { action: a.action, payload: a.payload, token: q.token })) });
    const escribe = ['lista.marcar', 'rec.save', 'rec.monto', 'gastos.delete', 'nomina.marcar', 'gastos.save', 'pagos.pagar', 'nomina.pagar', 'tareas.hecha', 'sol.save', 'files.upload', 'seguros.save'].includes(q.action);
    if (escribe && e.nuevo && q.envio) { const y = e.envios[q.envio]; if (y) { e.log.push('repetido ' + q.action); return ok(y); } }
    const r = accion(e, q, p, u, ok, no);
    if (r.ok && q.leer) r.leidos = q.leer.map((x) => { const y = accion(e, { action: x.a || x.action, payload: x.p || x.payload || {} }, x.p || x.payload || {}, u, ok, no); return y; });
    if (escribe) { e.log.push((r.ok ? '' : 'rechazo ') + q.action + ' ' + (q.envio || 'sin-numero')); if (r.ok && e.nuevo && q.envio) e.envios[q.envio] = r.data; }
    return r;
  }
  function guardarArch(e, gid, l) { (l || []).forEach((a) => e.archivos.push({ id: 'f' + (++e.n), gasto_id: gid, tipo_doc: a.tipo_doc, mime: a.mime, nombre: a.nombre, bytes: Math.floor(a.data.length * 3 / 4) - (a.data.endsWith('==') ? 2 : a.data.endsWith('=') ? 1 : 0), creado: ahora() })); }
  function accion(e, q, p, u, ok, no) {
    const reg = u.rol === 'registrador';
    const nuevoGasto = (g, arch) => { const x = Object.assign({ moneda: 'MXN', estatus: 'Pagado' }, g, { id: 'g' + (++e.n), creado_por: u.id, creado: ahora(), archivos: (arch || []).length, puede_editar: true }); delete x.data; x.archivos = (arch || []).length; e.gastos.unshift(x); guardarArch(e, x.id, arch); return x; };
    // Como en el caso real: al adelantar un pago, la siguiente fecha se cuenta desde el día en que se pagó.
    const dias = (r) => { r.dias = Math.round((new Date(r.proxima + 'T12:00') - new Date(hoy() + 'T12:00')) / 864e5); r.estado = r.dias < 0 ? 'vencido' : r.dias === 0 ? 'hoy' : r.dias <= 3 ? 'pronto' : 'ok'; };
    const avanza = (r) => { if (r.frecuencia === 'unica') { r.activo = false; return; } const d = { semanal: 7, quincenal: 15, mensual: 30 }[r.frecuencia] || 30;
      if (e.nuevo) { const [y, m, k] = r.proxima.split('-').map(Number), f = r.frecuencia === 'mensual' ? new Date(y, m, Math.min(k, new Date(y, m + 1, 0).getDate()), 12) : new Date(y, m - 1, k + d, 12); r.proxima = f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0'); } else r.proxima = mas(d); // el servidor real cuenta desde la fecha programada
      if (r.rb_parte && r.monto_variable) r.por_cobrar = ''; dias(r); if (r.nomina) r.nomina.forEach((n) => { n.estado = ''; n.g = ''; }); if (r.lista) r.lista.forEach((n) => { n.estado = ''; }); if (r.monto_variable) r.monto = 0; };
    const parte = (m, t) => { const a = String(t).split('/'); return Math.round(m * (a[1] ? a[0] / a[1] : parseFloat(t) / 100) * 100) / 100; };
    switch (q.action) {
      case 'app.init': return ok({ version: e.nuevo ? '1.27.10' : '1.27.0', api: 26, envios: e.nuevo || undefined, partes: e.nuevo || undefined, asistente: e.asistente || undefined, push: e.nuevo ? { clave: raiz.SIM_CLAVE || 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8' } : undefined, user: u, huella: false, seguros: { ver: true },
        areas: [{ id: 'a1', nombre: 'Área Uno', color: '#1f5546', activo: true }, { id: 'a2', nombre: 'Área Dos', color: '#9a6212', activo: true }],
        proveedores: [{ id: 'p1', nombre: 'Proveedor Uno', activo: true }, { id: 'p2', nombre: 'Proveedor Dos', activo: true }], cuentas: [], categorias: [{ id: 'c1', nombre: 'Servicios', activo: true }, { id: 'c2', nombre: 'Nómina', activo: true }], usuarios: e.usuarios, contactos: [{ id: 'k1', nombre: 'Papá Prueba', telefono: '', mensaje: '', activo: true }], productos: [], unidades: [],
        config: { moneda_def: 'MXN', url_app: '' }, monedas: ['MXN', 'USD'], tiposPago: ['Efectivo', 'Transferencia', 'Tarjeta'], tiposDoc: ['Comprobante de pago', 'Recibo o ticket', 'Factura PDF', 'Factura XML', 'Cotización', 'Firma de recibido'], estatus: ['Pagado', 'Pendiente'], frecuencias: ['unica', 'semanal', 'quincenal', 'mensual'] });
      case 'dash': { const mes = p.mes || hoy().slice(0, 7), l = e.gastos.filter((g) => g.fecha.startsWith(mes)), por = {}; l.forEach((g) => { por[g.area_id] = por[g.area_id] || { mes: { MXN: 0 } }; por[g.area_id].mes.MXN += g.monto; });
        return ok({ mes, meses: [mes], total: { MXN: l.reduce((t, g) => t + g.monto, 0) }, totalPrev: { MXN: 1 }, egresoPrev: {}, porArea: por, registros: l.length, pendientes: { n: 0, suma: {} }, sol: {}, porHacer: e.recs.filter((r) => r.activo && r.dias <= 7).map(pend), porHacerN: e.recs.filter((r) => r.activo && r.dias <= 7).length,
          recientes: (reg ? e.gastos.filter((g) => g.creado_por === u.id && g.creado.slice(0, 10) === ahora().slice(0, 10)) : e.gastos).slice(0, 8), porVencer: e.nuevo && u.rol === 'admin' ? [] : [], hechos: [], tareasHoy: [] }); }
      case 'pagos.pendientes': return ok({ items: e.recs.filter((r) => r.activo && r.dias <= 7 && (p.todos || r.responsable_id === u.id)).map(pend), hechos: [] });
      case 'rec.list': return ok({ items: e.recs });
      case 'rec.get': { const r = e.recs.find((x) => x.id === p.id); return r ? ok({ rec: r, archivos: [], pago: null }) : no(404, 'Ese encargo ya no existe'); }
      case 'gastos.list': { let l = e.gastos.filter((g) => (!p.recurrente_id || g.recurrente_id === p.recurrente_id) && (!p.desde || g.fecha >= p.desde) && (!p.hasta || g.fecha <= p.hasta)); if (reg) l = l.filter((g) => g.creado_por === u.id && g.creado.slice(0, 10) === ahora().slice(0, 10)); return ok({ items: l.slice(p.offset || 0, (p.offset || 0) + (p.limit || 60)), total: l.length, sumas: { MXN: l.reduce((t, g) => t + g.monto, 0) } }); }
      case 'gastos.get': { const g = e.gastos.find((x) => x.id === p.id); return g ? ok({ gasto: g, archivos: e.archivos.filter((a) => a.gasto_id === g.id) }) : no(404, 'No existe'); }
      case 'gastos.save': { const g = Object.assign({}, p.gasto); if (!(g.monto > 0)) return no(400, 'Escribe el monto'); if (g.concepto === 'RECHAZAR') return no(400, 'El área ya no está activa'); if (g.id) { const y = e.gastos.find((z) => z.id === g.id); if (!y) return no(404, 'No existe'); Object.assign(y, g, { archivos: y.archivos }); return ok({ gasto: y }); } const arch = g.archivos || []; const x = nuevoGasto(g, arch); if (g.recurrente_id) { const r = e.recs.find((y) => y.id === g.recurrente_id); if (r) avanza(r); } return ok({ gasto: x }); }
      case 'pagos.pagar': { const r = e.recs.find((x) => x.id === p.id); if (!r || !r.activo) return no(400, 'Este pago ya se registró'); const x = nuevoGasto({ area_id: r.area_id, concepto: r.nombre, monto: p.monto, fecha: p.fecha, tipo_pago: p.tipo_pago, recurrente_id: r.id, cobrar_a: r.cobrar_a || '', por_cobrar: e.nuevo && r.rb_parte ? parte(p.monto, r.rb_parte) : r.por_cobrar || (r.cobrar_a ? p.monto : '') }, p.archivos); avanza(r); return ok({ gasto: x, recurrente: r }); }
      case 'nomina.ver': { const r = e.recs.find((x) => x.id === p.id); return r ? ok({ es_nomina: true, nomina: r.nomina, recientes: [] }) : no(404, 'No existe'); }
      case 'nomina.pagar': { const r = e.recs.find((x) => x.id === p.id), n = r && r.nomina.find((y) => y.b === p.b); if (!n || n.estado) return no(400, 'Ya se le pagó'); const x = nuevoGasto({ area_id: r.area_id, concepto: r.nombre + ' · ' + n.nombre, monto: p.monto, fecha: p.fecha, recurrente_id: r.id }, p.archivos); n.estado = 'pagado'; n.pagado = p.monto; n.g = x.id; if (r.nomina.every((y) => y.estado)) { avanza(r); return ok({ gasto: x, nomina: r.nomina, recurrente: r }); } return ok({ gasto: x, nomina: r.nomina }); }
      case 'nomina.marcar': { const r = e.recs.find((x) => x.id === p.id), n = r && r.nomina.find((y) => y.b === p.b); if (!n) return no(404, 'No existe'); if (n.estado === 'pagado' && !raiz.SIM_QUITA && !(e.nuevo && p.deshacer)) return no(400, 'A esa persona ya se le pagó'); n.estado = p.estado; n.g = ''; return ok({ nomina: r.nomina }); }
      case 'lista.marcar': { const r = e.recs.find((x) => x.id === p.id), i = r && (r.lista || []).find((y) => y.p === p.p); if (!r) return no(404, 'Ese encargo ya no existe'); if (!i) return no(400, 'Ese producto ya no está en la lista'); i.estado = p.estado; (e.marcas = e.marcas || []).push([p.p, p.estado, r.proxima]); return ok({ lista: r.lista, presupuesto_info: { fijo: 900 } }); }
      case 'rec.monto': { const r = e.recs.find((x) => x.id === p.id); if (!(p.monto > 0)) return no(400, 'Escribe el monto'); r.monto = p.monto; (e.montos = e.montos || []).push(p); if (e.nuevo) { if (p.rb_parte !== undefined) { r.rb_parte = p.rb_parte; r.por_cobrar = p.por_cobrar; } else if (r.rb_parte) r.por_cobrar = parte(p.monto, r.rb_parte); } return ok({ rec: r, avisado: false }); }
      case 'rec.save': { const d = p.rec; if (!d.nombre) return no(400, 'Falta la descripción'); (e.guardados = e.guardados || []).push(JSON.parse(JSON.stringify(d))); let r = e.recs.find((x) => x.id === d.id); if (!r) { r = { id: 'r' + (++e.n) }; e.recs.push(r); } const li = r.lista, no_ = r.nomina; Object.assign(r, d, { id: r.id }); if (!e.nuevo) delete r.rb_parte; if (li && d.lista) r.lista = li; if (no_ && d.nomina) r.nomina = no_; dias(r); return ok({ rec: r }); }
      case 'gastos.delete': { if (u.rol !== 'admin') return no(403, 'Solo el administrador'); e.gastos = e.gastos.filter((x) => x.id !== p.id); return ok({}); }
      case 'tareas.hecha': { const r = e.recs.find((x) => x.id === p.id); if (!r) return no(404, 'No existe'); avanza(r); return ok({ recurrente: r }); }
      case 'sol.list': return ok({ items: e.sols.filter((s) => !reg || s.solicitante_id === u.id) });
      case 'sol.get': { const s = e.sols.find((x) => x.id === p.id); return s ? ok({ sol: s, archivos: e.archivos.filter((a) => a.gasto_id === s.id) }) : no(404, 'No existe'); }
      case 'sol.save': { const s = Object.assign({}, p.sol, { id: 's' + (++e.n), estatus: 'Solicitada', solicitante_id: u.id, creado: ahora() }); e.sols.unshift(s); return ok({ sol: s }); }
      case 'files.upload': if (raiz.SIM_SINARCH) return no(500, 'No se pudo guardar el archivo'); guardarArch(e, p.gasto_id, [{ tipo_doc: p.tipo_doc, mime: p.mime, nombre: p.nombre, data: p.data }]); return ok({ id: 'f' + e.n });
      case 'envios.ver': return e.nuevo ? ok(e.envios[p.envio] ? { estado: 'hecho', data: e.envios[p.envio] } : { estado: 'nada' }) : no(400, 'Acción desconocida');
      case 'push.alta': e.push.push({ uid: u.id, endpoint: p.endpoint, p256dh: p.p256dh, auth: p.auth }); return ok({});
      case 'push.baja': e.push = e.push.filter((x) => x.endpoint !== p.endpoint); return ok({});
      case 'push.probar': return ok({ avisos: 1 });
      case 'auth.logout': delete e.sesiones[q.token]; return ok({});
      case 'porpagar.list': return ok({ items: [] });
      case 'cobrar.list': return ok({ items: [], deudores: [], personas: [], total: {} });
      case 'config.get': return ok({ email_admin: 'admin@example.com', correo_pagos: 'si', hora_recordatorio: '8', cobrar_dias: '7', sesion_dias: '30', moneda_def: 'MXN', tipos_pago: 'Efectivo\nTransferencia', calendario: 'no', invitar_responsable: 'no', db_url: '#', carpeta_url: '#', encargados: '{}' });
      case 'users.list': return ok({ items: e.usuarios });
      case 'seguros.list': return ok({ garantias: e.garantias || [], polizas: [{ clase: 'poliza', id: 'pol1', tipo: 'auto', nombre: 'Auto de muestra', aseguradora: 'Aseguradora', fin: mas(20), dias: 20 }] });
      case 'recados.get': return ok({ v: 2, destinos: [{ id: 'u2', tipo: 'usuario', nombre: 'Saul Prueba', celular_wa: '' }], botones: [{ id: 'b1', para: 'u2', texto: 'Ya voy', icono: 'car', color: '' }], personas: [] });
      case 'avisos.list': return ok({ items: [] });
      case 'seguros.save': { const g = p.garantia; e.garantias = e.garantias || []; let x = e.garantias.find((y) => y.id === g.id); if (!x) { x = { clase: 'garantia', id: 'gar' + (++e.n), archivos: [] }; e.garantias.push(x); } Object.assign(x, g, { id: x.id, dias: 300 }); return ok({ item: x }); }
      case 'seguros.get': { const x = (e.garantias || []).find((y) => y.id === p.id); return x ? ok({ item: Object.assign({}, x, { archivos: e.archivos.filter((a) => a.gasto_id === x.id) }) }) : no(404, 'No está'); }
      case 'ticket.leer': { if (raiz.SIM_ILEGIBLE) return ok({ leido: false }); const r = { leido: true, monto: 10699, fecha: mas(-8), forma: '', folio: '', rfc: '', firma: '', proveedor: null, nuevo: { nombre: 'TIENDA DE MUESTRA', rfc: '' }, sugeridos: {} };
        if (e.nuevo && p.para === 'garantia') r.garantia = { tienda: 'TIENDA DE MUESTRA', ticket: '12345678901234567890', extendida: 30, articulos: [{ codigo: '2', nombre: 'CABLE HDMI 2M', precio: 199, descuento: 0, monto: 199 }, { codigo: '1', nombre: 'PANTALLA SAMSUNG 65 PULGADAS', precio: 12000, descuento: 1500, monto: 10500 }] };
        return ok(r); }
      default: return no(400, 'Acción desconocida: ' + q.action);
    }
  }
  raiz.SIM = { inicial, atender };
})(typeof self !== 'undefined' ? self : globalThis);
/* Pruebas: sustituye la red por el servidor simulado. Nunca llama al servidor de verdad. */
(function (raiz) {
  const API = 'https://sim.invalid/exec', real = raiz.fetch.bind(raiz), pagina = typeof document !== 'undefined';
  raiz.CG_API_URL = API;
  let bd = null;
  const abrir = () => bd || (bd = new Promise((res) => { const q = indexedDB.open('sim', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => res(q.result); }));
  const lee = async (k) => { const d = await abrir(); return new Promise((r) => { const q = d.transaction('s').objectStore('s').get(k); q.onsuccess = () => r(q.result); }); };
  const pon = async (k, v) => { const d = await abrir(); return new Promise((r) => { const t = d.transaction('s', 'readwrite'); t.objectStore('s').put(v, k); t.oncomplete = r; }); };
  let red = 'ok';
  const traeRed = async () => { red = (await lee('red')) || 'ok'; return red; };
  Object.defineProperty(raiz.navigator, 'onLine', { get: () => red !== 'cortada', configurable: true });
  raiz.fetch = async (u, o) => {
    const url = String(u && u.url || u); await traeRed();
    if (!url.startsWith(API)) { if (red === 'cortada') throw new TypeError('Failed to fetch (simulado)'); return real(u, o); }
    if (red === 'cortada') throw new TypeError('Failed to fetch (simulado)');
    const q = JSON.parse(o.body);
    await new Promise((r) => setTimeout(r, 250));
    if (red === 'corte' && !['ping'].includes(q.action)) throw new TypeError('Failed to fetch (simulado)');
    const r = await navigator.locks.request('sim', async () => { const e = (await lee('estado')) || raiz.SIM.inicial(false); const x = JSON.parse(JSON.stringify(raiz.SIM.atender(e, q))); e.origen = (e.origen || []).concat(/save|pagar|hecha|upload/.test(q.action) ? [(pagina ? 'pantalla ' : 'fondo ') + q.action] : []).slice(-40); await pon('estado', e); return x; });
    if (red === 'sinrespuesta' && /save|pagar|hecha|upload/.test(q.action)) throw new TypeError('Failed to fetch (simulado)');
    return new Response(JSON.stringify(r), { headers: { 'Content-Type': 'application/json' } });
  };
  if (!pagina) return;
  traeRed();
  raiz.SIMU = { lee, pon, async red(v) { await pon('red', v); red = v; raiz.dispatchEvent(new Event(v === 'cortada' ? 'offline' : 'online')); } };
  if (raiz.top !== raiz) return;
  raiz.addEventListener('DOMContentLoaded', () => {
    const d = document.createElement('details');
    d.id = 'simp'; d.style.cssText = 'position:fixed;right:6px;top:4px;z-index:999;background:#222;color:#fff;font:12px sans-serif;padding:4px 8px;border-radius:8px;max-width:94vw';
    d.innerHTML = '<summary>Simulador</summary><p id="simt" style="margin:6px 0;white-space:pre-wrap"></p>' + [['ok', 'Con señal'], ['cortada', 'Cortar señal'], ['corte', 'Falla al mandar'], ['sinrespuesta', 'Perder respuesta']].map(([k, t]) => `<button data-r="${k}">${t}</button> `).join('') + '<br><button data-x="actual">Reiniciar servidor actual</button> <button data-x="nuevo">Reiniciar servidor nuevo</button> <button data-x="admin">Entrar admin</button> <button data-x="saul">Entrar saul</button> <button data-x="otro">Otro ya pagó la luz</button> <button data-x="ver">Ver estado</button>';
    document.body.appendChild(d);
    const ver = async () => { const e = (await lee('estado')) || {}, m = (e.gastos || []).filter((g) => !/muestra/.test(g.concepto)); const qs = raiz.ENVIOS ? (await raiz.ENVIOS.lista('u1')).concat(await raiz.ENVIOS.lista('u2')) : [];
      d.querySelector('#simt').textContent = `red: ${await lee('red') || 'ok'} · servidor: ${e.nuevo ? 'nuevo' : 'actual'}\nregistrados: ${m.map((g) => g.concepto + ' $' + g.monto + ' (' + (e.archivos || []).filter((a) => a.gasto_id === g.id).length + ' fotos)').join('; ') || 'ninguno'}\nsolicitudes: ${(e.sols || []).length}\nen cola: ${qs.map((x) => x.estado).join(', ') || 'nada'}\norigen: ${(e.origen || []).join(', ')}`; };
    d.addEventListener('toggle', ver);
    d.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.r) await raiz.SIMU.red(b.dataset.r);
      const x = b.dataset.x;
      if (x === 'actual' || x === 'nuevo') await pon('estado', raiz.SIM.inicial(x === 'nuevo'));
      if (x === 'admin' || x === 'saul') { localStorage.setItem('cg_token', x === 'admin' ? 'tAdmin' : 'tSaul'); localStorage.setItem('cg_uid', x === 'admin' ? 'u1' : 'u2'); localStorage.setItem('cg_novedades', '1.30.0'); location.hash = '#/inicio'; location.reload(); return; }
      if (x === 'otro') { const e = await lee('estado'); raiz.SIM.atender(e, { action: 'pagos.pagar', token: 'tAdmin', payload: { id: 'r1', monto: 1200, fecha: '2026-12-22' } }); await pon('estado', e); }
      ver();
    });
  });
})(self);
