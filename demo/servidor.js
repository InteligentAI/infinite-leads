/* Infinite Leads · Demostración: un «servidor» de mentira dentro del navegador.
   Usa la misma app que los clientes, pero no toca las cuentas reales: todo se guarda solo en este dispositivo. */
(function () {
  const D = window.IL_DEMO_DATOS, V = 5, LS = window.localStorage, KDB = 'ildemo:db', KSES = 'ildemo:sesion', KLOC = 'ildemo:local';
  const lee = k => { try { return JSON.parse(LS.getItem(k)); } catch (e) { return null; } }, pon = (k, v) => LS.setItem(k, JSON.stringify(v));
  const CLAVE = 'demo2027', CORREO = {gratis: 'gratis@infiniteleads.demo', starter: 'starter@infiniteleads.demo', pro: 'pro@infiniteleads.demo', jefa: 'team@infiniteleads.demo', pablo: 'pablo@infiniteleads.demo', nerea: 'nerea@infiniteleads.demo'};
  const copia = x => JSON.parse(JSON.stringify(x));

  function sembrar() {
    const db = {v: V, hecho: Date.now(), us: {}, eq: {id: 'eq1', nombre: 'Equipo Levante', dueno: 'jefa', extra: 1, miembros: [{id: 'jefa', rol: 'jefe'}, {id: 'pablo', rol: 'comercial'}, {id: 'nerea', rol: 'comercial'}], inv: [], env: [], n: 1}};
    for (const [id, u] of Object.entries(D.U)) {
      const c = D.crear(id), paga = u.plan !== 'gratis', alta = new Date(Date.now() - u.alta * 864e5), r = new Date(); r.setDate(r.getDate() + 17);
      db.us[id] = {perfil: {id, email: CORREO[id], nombre: u.nombre, empresa: u.empresa, telefono: u.tel, sector: u.sector, plan: u.plan, estado: 'activo', rol: 'usuario', newsletter: false, creado: alta.toISOString(),
        ultimo_acceso: new Date(Date.now() - ({pablo: 2, nerea: 20}[id] || 5) * 36e5).toISOString(), stripe_customer_id: paga ? 'demo' : null, stripe_subscription_id: paga ? 'demo' : null, suscripcion_estado: paga ? 'active' : null, plan_hasta: paga ? r.toISOString() : null},
        datos: c.datos, faltan: c.faltan, uso: {contactos: u.uso[0], busquedas: u.uso[1], completados: u.uso[2], consultas: {gratis: 4, starter: 37, pro: 164, jefa: 92, pablo: 118, nerea: 71}[id], visitas: {gratis: 1, starter: 12, pro: 48, jefa: 14, pablo: 39, nerea: 27}[id]}};
    }
    pon(KDB, db); LS.removeItem(KLOC); return db;
  }
  const db = () => { const d = lee(KDB); return d && d.v === V && Date.now() - d.hecho < 5 * 864e5 ? d : sembrar(); };
  const cambia = f => { const d = db(), r = f(d); pon(KDB, d); return r; };
  window.IL_DEMO = {reiniciar() { LS.removeItem(KDB); LS.removeItem(KLOC); LS.removeItem(KSES); sembrar(); }, CORREO, CLAVE};
  if (!window.IL_DEMO_PLANES) return; // en la portada solo hace falta lo de arriba

  // Almacén aparte: la demostración nunca mezcla sus datos con los de una cuenta real abierta en este navegador
  const caja = (leer, guardar) => { let o = leer() || {}; return new Proxy({}, {
    get: (_, k) => k === 'getItem' ? x => x in o ? o[x] : null : k === 'setItem' ? (x, v) => { o[x] = String(v); guardar(o); } : k === 'removeItem' ? x => { delete o[x]; guardar(o); } : o[k],
    ownKeys: () => Object.keys(o), has: (_, k) => k in o, getOwnPropertyDescriptor: (_, k) => k in o ? {value: o[k], enumerable: true, configurable: true} : undefined}); };
  db();
  const q = new URLSearchParams(location.search), pedido = q.get('u');
  if (pedido && CORREO[pedido]) { if (lee(KSES) !== pedido) LS.removeItem(KLOC); pon(KSES, pedido); history.replaceState(null, '', location.pathname + location.hash); }
  window.demoLS = caja(() => lee(KLOC), o => pon(KLOC, o));
  window.demoSS = caja(() => { try { return JSON.parse(sessionStorage.getItem('ildemo:ss')); } catch (e) { return null; } }, o => sessionStorage.setItem('ildemo:ss', JSON.stringify(o)));
  window.IL_CFG = {supabaseUrl: 'demo', supabaseKey: 'demo', web: '../'};

  // ---------- Mismas reglas que la base de datos real ----------
  const P = id => copia(window.IL_DEMO_PLANES.find(p => p.id === id)), yo = () => lee(KSES);
  const miembro = (d, u) => d.eq.miembros.find(m => m.id === u), activo = (d, u) => !!miembro(d, u) && d.us[d.eq.dueno].perfil.plan === 'team';
  const plazas = d => P('team').usuarios + d.eq.extra;
  function cupos(d, u) {
    const eq = activo(d, u), l = P(eq ? 'team' : d.us[u].perfil.plan); if (eq) { l.contactos_mes += d.eq.extra * 2000; l.completar_mes += d.eq.extra * 500; l.asistente_mes += d.eq.extra * 500; l.visitas_mes += d.eq.extra * 150; }
    const gente = eq ? d.eq.miembros.map(m => m.id) : [u], s = k => gente.reduce((a, g) => a + (d.us[g].uso[k] || 0), 0);
    return {plan: l, uso: {contactos: s('contactos'), busquedas: s('busquedas'), completados: s('completados'), consultas: s('consultas'), visitas: s('visitas')}};
  }
  const falla = t => { throw new Error(t); };
  const jefe = (d, u) => { const m = miembro(d, u); if (!m || m.rol !== 'jefe' || !activo(d, u)) falla('Solo el jefe de un equipo con el plan Team activo puede hacer esto'); };
  const RPC = {
    mi_cuenta: (d, u) => { const x = d.us[u], m = miembro(d, u); x.perfil.ultimo_acceso = new Date().toISOString(); return {perfil: x.perfil, asistente: true, ...cupos(d, u), equipo: m ? {id: d.eq.id, nombre: d.eq.nombre, rol: m.rol, jefe: d.us[d.eq.dueno].perfil.nombre, activo: activo(d, u), pendientes: d.eq.env.filter(e => e.para === u).length} : null}; },
    usar_contactos: (d, u, a) => { const c = cupos(d, u), ok = Math.max(0, Math.min(a.n, c.plan.contactos_mes - c.uso.contactos)); d.us[u].uso.contactos += ok; d.us[u].uso.busquedas++; return {ok: true, permitidos: ok, usados: c.uso.contactos + ok, limite: c.plan.contactos_mes}; },
    equipo_panel: (d, u) => { const me = miembro(d, u); if (!me) return null; const j = me.rol === 'jefe' && activo(d, u);
      return {nombre: d.eq.nombre, rol: me.rol, activo: activo(d, u), plazas: plazas(d), invitaciones: j ? d.eq.inv : null, miembros: d.eq.miembros.map(m => { const x = d.us[m.id]; return {id: m.id, rol: m.rol, nombre: x.perfil.nombre, ...(j ? {email: x.perfil.email, telefono: x.perfil.telefono, ultimo_acceso: x.perfil.ultimo_acceso, contactos: x.uso.contactos, clientes: x.datos['il-leads'] || [], por_recoger: d.eq.env.filter(e => e.para === m.id).reduce((s, e) => s + e.clientes.length, 0)} : {clientes: null})}; })}; },
    equipo_cartera: (d, u) => activo(d, u) ? d.eq.miembros.filter(m => m.id !== u).flatMap(m => (d.us[m.id].datos['il-leads'] || []).filter(l => l.stage !== 'No interesado').map(l => ({n: l.name, t: l.tel, la: l.lat, lo: l.lon, q: d.us[m.id].perfil.nombre.split(' ')[0]}))) : [],
    equipo_crear: (d, u) => falla(miembro(d, u) ? 'Ya perteneces a un equipo' : 'En la demostración ya hay un equipo creado: entra como Marta (plan Team) para probarlo'),
    equipo_invitar: (d, u, a) => { jefe(d, u); if (d.eq.miembros.length + d.eq.inv.length >= plazas(d)) falla('Has usado todos los usuarios de tu plan. Anula una invitación o amplía usuarios.'); const c = crypto.randomUUID(); d.eq.inv.push({codigo: c, nombre: a.p_nombre, caduca: new Date(Date.now() + 7 * 864e5).toISOString()}); return {ok: true, codigo: c}; },
    equipo_cancelar: (d, u, a) => { jefe(d, u); d.eq.inv = d.eq.inv.filter(i => i.codigo !== a.p_codigo); },
    equipo_ver_invitacion: (d, u, a) => d.eq.inv.some(i => i.codigo === a.p_codigo) ? {equipo: d.eq.nombre, jefe: d.us[d.eq.dueno].perfil.nombre} : null,
    equipo_unirse: (d, u, a) => { if (miembro(d, u)) falla('Ya perteneces a un equipo. Sal de él antes de unirte a otro.'); if (!d.eq.inv.some(i => i.codigo === a.p_codigo)) falla('La invitación ya se ha usado o ha caducado. Pide otra a tu responsable.'); d.eq.inv = d.eq.inv.filter(i => i.codigo !== a.p_codigo); d.eq.miembros.push({id: u, rol: 'comercial'}); return {ok: true}; },
    equipo_quitar: (d, u, a) => { const m = miembro(d, a.p_usuario); if (!m || m.rol === 'jefe') falla('No se puede quitar a esa persona'); if (u !== a.p_usuario) jefe(d, u); d.eq.env = d.eq.env.filter(e => e.para !== m.id || e.clientes.length).map(e => e.para === m.id ? {...e, para: d.eq.dueno, quitar: []} : e); d.eq.miembros = d.eq.miembros.filter(x => x !== m); return {ok: true}; },
    equipo_enviar: (d, u, a) => { jefe(d, u); if (!miembro(d, a.p_para)) falla('Esa persona no está en tu equipo'); d.eq.env.push({id: d.eq.n++, de: u, para: a.p_para, clientes: copia(a.p_clientes), quitar: []}); if (a.p_de && a.p_de !== a.p_para) d.eq.env.push({id: d.eq.n++, de: u, para: a.p_de, clientes: [], quitar: a.p_clientes.map(c => c.k)}); return {ok: true}; },
    equipo_recoger: (d, u) => d.eq.env.filter(e => e.para === u).map(e => ({...e, de: d.us[e.de].perfil.nombre})),
    equipo_recibido: (d, u, a) => { d.eq.env = d.eq.env.filter(e => e.para !== u || !a.p_ids.includes(e.id)); },
  };
  const espera = (v, ms = 90) => new Promise(ok => setTimeout(() => ok(v), ms));
  function completar(d, u, items) {
    const c = cupos(d, u), lim = c.plan.completar_mes, us = c.uso.completados; if (us >= lim) return {ok: false, motivo: 'cupo', usados: us, limite: lim, resultados: []};
    let n = 0; const res = items.slice(0, lim - us).map(it => { const x = d.us[u].faltan[it.name], r = {i: it.i}; if (x) ['tel', 'mail', 'web', 'addr'].forEach(k => { if (!it[k] && x[k]) { r[k] = x[k]; if (k === 'addr') { r.lat = x.lat; r.lon = x.lon; } } }); if (Object.keys(r).length > 1) n++; return r; });
    d.us[u].uso.completados += n; return {ok: true, resultados: res, usados: us + n, limite: lim, procesados: res.length};
  }
  function asistente(d, u, b) {
    const c = cupos(d, u), v = b.tipo === 'visita', k = v ? 'visitas' : 'consultas', lim = v ? c.plan.visitas_mes : c.plan.asistente_mes, us = c.uso[k];
    if (us >= lim) return {ok: false, motivo: 'cupo', usados: us, limite: lim};
    d.us[u].uso[k]++; return {ok: true, ...window.IL_DEMO_IA(b), usados: us + 1, limite: lim};
  }
  const AV = 'Esto es una demostración: ';
  const lista = filas => { const o = {select: () => o, eq: () => o, order: () => o, limit: () => o, single: () => espera({data: filas()[0], error: null}), maybeSingle: () => espera({data: filas()[0] || null, error: null}), then: (a, b) => espera({data: filas(), error: null}).then(a, b)}; return o; };
  window.supabase = {createClient: () => ({
    auth: {
      getSession: () => espera({data: {session: yo() ? {user: {id: yo()}} : null}}, 10), onAuthStateChange() {},
      signInWithPassword: ({email, password}) => { const id = Object.keys(CORREO).find(k => CORREO[k] === String(email).trim().toLowerCase()); if (!id || password !== CLAVE) return espera({data: {}, error: {message: 'Invalid login credentials'}}, 300); pon(KSES, id); return espera({data: {session: {user: {id}}}, error: null}, 300); },
      signUp: () => espera({data: {}, error: {message: AV + 'las cuentas nuevas se crean en la app de verdad.'}}), signOut: () => { LS.removeItem(KSES); return espera({error: null}); },
      resetPasswordForEmail: () => espera({error: {message: AV + 'la contraseña de todos los usuarios está en la portada.'}}), updateUser: () => espera({error: {message: AV + 'aquí no se cambian contraseñas.'}})},
    rpc: (n, a) => { try { const r = cambia(d => RPC[n](d, yo(), a || {})); return espera({data: r == null ? null : copia(r), error: null}); } catch (e) { return espera({data: null, error: {message: e.message}}); } },
    from: t => t === 'planes' ? lista(() => copia(window.IL_DEMO_PLANES)) : t === 'datos' ? Object.assign(lista(() => [{datos: db().us[yo()].datos, actualizado: db().us[yo()].act || '2026-01-01T00:00:00Z'}]), {upsert: v => { cambia(d => { d.us[v.user_id].datos = copia(v.datos); d.us[v.user_id].act = v.actualizado; }); return espera({error: null}, 20); }})
      : Object.assign(lista(() => [db().us[yo()].perfil]), {update: v => { cambia(d => Object.assign(d.us[yo()].perfil, v)); return {eq: () => espera({error: null})}; }}),
    functions: {invoke: (fn, o) => {
      if (fn === 'completar') return espera({data: cambia(d => completar(d, yo(), o.body.items)), error: null}, 700);
      if (fn === 'asistente') return espera({data: cambia(d => asistente(d, yo(), o.body)), error: null}, 900);
      if (fn === 'crear-pago') { cambia(d => { Object.assign(d.us[yo()].perfil, {plan: o.body.plan, stripe_customer_id: 'demo', stripe_subscription_id: 'demo', suscripcion_estado: 'active', plan_hasta: new Date(Date.now() + 30 * 864e5).toISOString()}); }); return espera({data: {url: `app.html?pago=${Date.now()}#cuenta-pago=ok`}, error: null}, 500); }
      return espera({data: null, error: {message: AV + 'aquí se abriría la página segura de Stripe con tus facturas y tu tarjeta.'}});
    }}
  })};

  // ---------- Aviso de demostración, y nada de llamar o escribir a contactos inventados ----------
  const aviso = t => { const x = document.getElementById('toast'); if (x) { x.textContent = t; x.classList.add('show'); setTimeout(() => x.classList.remove('show'), 2600); } };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || !/^(tel:|mailto:|https:\/\/wa\.me\/|https?:\/\/[^/]+\.example)/.test(a.getAttribute('href'))) return;
    e.preventDefault(); e.stopPropagation(); aviso('Contacto ficticio: en tu cuenta real se abriría aquí');
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('div'); b.style.cssText = 'background:#ffc94d;color:#0b1a33;font:600 14px/1.35 "Hanken Grotesk",system-ui,sans-serif;padding:8px 16px;display:flex;gap:4px 14px;flex-wrap:wrap;justify-content:center';
    b.innerHTML = '<span>Demostración con datos ficticios</span><a href="./" style="color:#0b1a33">Cambiar de usuario</a>'; document.body.prepend(b);
  });
})();
