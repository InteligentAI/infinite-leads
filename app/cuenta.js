/* Infinite Leads · Cuentas, planes, pagos y datos en la nube.
   Solo se activa si config.js tiene supabaseUrl y supabaseKey. Si no, la app funciona en modo local como siempre. */
(function () {
  const CFG = window.IL_CFG || {};
  if (!CFG.supabaseUrl || !CFG.supabaseKey) return;

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const eur = n => Number(n || 0).toLocaleString('es-ES', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' €';
  const LEGAL = (CFG.web || '../') + 'legal/';
  let sb = null, acct = null, planes = [], pushTimer = null, syncing = false;

  // ---------- Estilos ----------
  const css = `
  #ilAcct{margin-top:10px}
  #ilAcct button{min-height:40px;border-radius:999px;border:1px solid var(--line);background:#0e2040;color:var(--ink);padding:0 14px;font-weight:700;font-size:14px}
  #ilAcct button b{color:var(--acc)}
  .ilOv{position:fixed;inset:0;z-index:2000;background:rgba(3,8,18,.82);display:flex;align-items:flex-end;justify-content:center}
  .ilOv[hidden]{display:none}
  .ilBox{background:var(--panel);width:100%;max-width:560px;max-height:96vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px 18px calc(24px + env(safe-area-inset-bottom))}
  @media(min-width:700px){.ilOv{align-items:center}.ilBox{border-radius:18px}}
  .ilBox h2{margin:0 0 4px;font-size:24px;display:block}
  .ilBox p{color:var(--mute);margin:6px 0}
  .ilBox label{display:block;margin-top:10px;font-weight:600;font-size:14px}
  .ilBox input[type=text],.ilBox input[type=email],.ilBox input[type=password],.ilBox input[type=tel]{width:100%;min-height:48px;border-radius:12px;border:1px solid var(--line);background:#0e2040;color:var(--ink);padding:0 14px;font-size:16px;margin-top:4px}
  .ilPw{position:relative}.ilPw input{padding-right:92px!important}.ilPw button{position:absolute;right:4px;bottom:2px;min-height:44px;min-width:60px;padding:0 12px;border:0;background:transparent;color:var(--acc);font-weight:700;font-size:15px}
  .ilBox .btn{width:100%;margin-top:12px}
  .ilTabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:12px 0 4px}
  .ilTabs button{min-height:44px;border-radius:12px;border:1px solid var(--line);background:#0e2040;color:var(--ink);font-weight:700}
  .ilTabs button[aria-pressed=true]{background:var(--acc);color:var(--acc-ink);border-color:var(--acc)}
  .ilMsg{min-height:20px;font-size:14px;margin-top:8px}
  .ilMsg.err{color:var(--warn)} .ilMsg.ok{color:var(--acc)}
  .ilChk{display:flex;gap:10px;align-items:flex-start;margin-top:12px;font-size:14px;color:var(--mute)}
  .ilChk input{width:22px;height:22px;accent-color:var(--acc);flex:none}
  .ilChk a,.ilBox a{color:var(--acc)}
  .ilPlans{display:grid;gap:8px;margin-top:10px}
  .ilPlan{border:1px solid var(--line);border-radius:14px;padding:12px;background:#0e2040}
  .ilPlan.cur{box-shadow:inset 0 0 0 2px var(--acc)}
  .ilPlan b{font-size:17px} .ilPlan .pr{float:right;font-weight:800;color:var(--acc)}
  .ilPlan small{display:block;color:var(--mute);margin-top:4px}
  .ilPlan .btn{min-height:42px;margin-top:8px}
  .ilBar{height:10px;border-radius:99px;background:#0e2040;overflow:hidden;margin-top:6px}
  .ilBar i{display:block;height:100%;background:var(--acc)}
  .ilUp{background:#1b3566;border-radius:12px;padding:10px 12px;margin:10px 0;color:var(--ink)}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- Ventanas ----------
  const ov = document.createElement('div'); ov.className = 'ilOv'; ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.innerHTML = '<div class="ilBox" id="ilBox"></div>'; document.body.appendChild(ov);
  const open = html => { $('ilBox').innerHTML = html; ov.hidden = false; document.body.style.overflow = 'hidden'; };
  const close = () => { ov.hidden = true; document.body.style.overflow = ''; };
  const msg = (t, cls = '') => { const m = $('ilMsg'); if (m) { m.textContent = t; m.className = 'ilMsg ' + cls; } };
  // Contraseña con botón para verla mientras se escribe
  const campoClave = (t, ac) => `<label for="ilPass">${t}</label><div class="ilPw"><input type="password" id="ilPass" autocomplete="${ac}" autocapitalize="none" autocorrect="off" spellcheck="false" minlength="8" required><button type="button" data-ver aria-controls="ilPass" aria-pressed="false" aria-label="Ver la contraseña">Ver</button></div>`;
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-ver]'); if (!b) return;
    const i = $('ilPass'), ver = i.type === 'password'; i.type = ver ? 'text' : 'password';
    b.textContent = ver ? 'Ocultar' : 'Ver'; b.setAttribute('aria-pressed', ver); b.setAttribute('aria-label', ver ? 'Ocultar la contraseña' : 'Ver la contraseña'); i.focus();
  });
  let forced = false; // la ventana de acceso no se puede cerrar
  ov.addEventListener('click', e => { if (e.target === ov && !forced) close(); });

  // ---------- Acceso / registro ----------
  function showLogin(tab = 'in', note = '') {
    forced = true;
    const reg = tab === 'up';
    open(`<h2>Infinite <b style="color:var(--acc)">Leads</b></h2>
      <p>${reg ? 'Crea tu cuenta gratis: 50 empresas nuevas al mes para probarla en tu zona.' : 'Entra con tu cuenta para ver tus clientes en cualquier dispositivo.'}</p>
      ${note ? `<div class="ilUp">${note}</div>` : ''}
      <div class="ilTabs"><button type="button" data-il="tab-in" aria-pressed="${!reg}">Entrar</button><button type="button" data-il="tab-up" aria-pressed="${reg}">Crear cuenta</button></div>
      <form id="ilForm" novalidate>
        ${reg ? `<label>Nombre y apellidos<input type="text" id="ilNom" autocomplete="name" required></label>
        <label>Empresa (opcional)<input type="text" id="ilEmp" autocomplete="organization"></label>
        <label>Teléfono (opcional)<input type="tel" id="ilTel" autocomplete="tel"></label>
        <label>¿Qué vendes? (opcional)<input type="text" id="ilSec" placeholder="Telecos, energía, seguros…"></label>` : ''}
        <label>Correo<input type="email" id="ilMail" autocomplete="email" required></label>
        ${campoClave('Contraseña', reg ? 'new-password' : 'current-password')}
        ${reg ? `<label class="ilChk"><input type="checkbox" id="ilOk"> <span>Acepto las <a href="${LEGAL}condiciones.html" target="_blank" rel="noopener">condiciones de uso</a> y la <a href="${LEGAL}privacidad.html" target="_blank" rel="noopener">política de privacidad</a>.</span></label>
        <label class="ilChk"><input type="checkbox" id="ilNews"> <span>Quiero recibir por correo consejos de venta, novedades y ofertas de Infinite Leads. Puedo darme de baja cuando quiera. (Opcional)</span></label>` : ''}
        <button class="btn pri" type="submit">${reg ? 'Crear cuenta gratis' : 'Entrar'}</button>
        ${reg ? '' : '<button class="btn" type="button" data-il="reset">He olvidado la contraseña</button>'}
        <div class="ilMsg" id="ilMsg" role="status"></div>
      </form>`);
    $('ilForm').addEventListener('submit', async e => {
      e.preventDefault();
      const email = $('ilMail').value.trim(), password = $('ilPass').value;
      if (!/\S+@\S+\.\S+/.test(email)) return msg('Escribe un correo válido', 'err');
      if (password.length < 8) return msg('La contraseña debe tener al menos 8 caracteres', 'err');
      if (reg) {
        if (!$('ilNom').value.trim()) return msg('Escribe tu nombre', 'err');
        if (!$('ilOk').checked) return msg('Tienes que aceptar las condiciones y la privacidad', 'err');
        msg('Creando tu cuenta…');
        const {data, error} = await sb.auth.signUp({email, password, options: {emailRedirectTo: location.origin + location.pathname,
          data: {nombre: $('ilNom').value.trim(), empresa: $('ilEmp').value.trim(), telefono: $('ilTel').value.trim(), sector: $('ilSec').value.trim(), newsletter: $('ilNews').checked}}});
        if (error) return msg(traduce(error.message), 'err');
        if (!data.session) return showLogin('in', `Te hemos enviado un correo a <b>${esc(email)}</b>. Abre el enlace para confirmar tu cuenta y después entra aquí.`);
        return entrar(data.session);
      }
      // Los usuarios de prueba viven en la demostración: si alguien los escribe aquí, lo llevamos allí
      const demo = /^(gratis|starter|pro|team|pablo|nerea)@infiniteleads\.demo$/i.exec(email);
      if (demo && window.IL_CFG.supabaseUrl !== 'demo') { if (password !== 'demo2027') return msg('Correo o contraseña incorrectos', 'err'); location.href = '../demo/app.html?u=' + (demo[1].toLowerCase() === 'team' ? 'jefa' : demo[1].toLowerCase()); return; }
      msg('Entrando…');
      const {data, error} = await sb.auth.signInWithPassword({email, password});
      if (error) return msg(traduce(error.message), 'err');
      entrar(data.session);
    });
  }
  function traduce(m) {
    if (/invalid login/i.test(m)) return 'Correo o contraseña incorrectos';
    if (/not confirmed/i.test(m)) return 'Confirma primero tu correo con el enlace que te enviamos';
    if (/already registered|already exists/i.test(m)) return 'Ese correo ya tiene cuenta. Entra con él.';
    if (/rate limit/i.test(m)) return 'Demasiados intentos. Espera un minuto.';
    return m;
  }

  // ---------- Mi cuenta ----------
  async function cargarCuenta() {
    const {data, error} = await sb.rpc('mi_cuenta');
    if (error || !data) throw new Error(error?.message || 'No se pudo cargar tu cuenta');
    acct = data;
    window.ilEquipo?.cuenta(acct); window.ilApp?.comercial(acct.perfil.nombre);
    if (!planes.length) { const r = await sb.from('planes').select('*').order('precio_mes'); planes = r.data || []; }
    pintarBoton();
    return acct;
  }
  function pintarBoton() {
    $('ilAcct').innerHTML = `<button type="button" data-il="cuenta">👤 ${esc(acct.perfil.nombre || acct.perfil.email)} · Plan <b>${esc(acct.plan.nombre)}</b></button> ${window.ilEquipo?.boton(acct) || ''}`;
  }
  // ---------- Boletín por correo ----------
  async function guardarNews(v) {
    const {error} = await sb.from('perfiles').update({newsletter: v}).eq('id', acct.perfil.id);
    if (error) { msg('No se ha podido guardar. Inténtalo otra vez.', 'err'); return false; }
    acct.perfil.newsletter = v; return true;
  }
  // A quien ya tenía cuenta se le pregunta una sola vez
  function preguntarNews() {
    forced = false;
    open(`<h2>📬 ¿Te mandamos lo mejor por correo?</h2>
      <p>Consejos de venta en la calle, novedades de la app y ofertas de Infinite Leads. Puedes darte de baja cuando quieras, desde cada correo o en «Mi cuenta».</p>
      <button class="btn pri" type="button" data-il="news-si">Sí, quiero recibirlos</button>
      <button class="btn" type="button" data-il="news-no">No, gracias</button>
      <div class="ilMsg" id="ilMsg" role="status"></div>
      <p style="font-size:13px;margin-top:12px"><a href="${LEGAL}privacidad.html" target="_blank" rel="noopener">Política de privacidad</a></p>`);
  }
  window.ilRecargarCuenta = () => cargarCuenta();
  function showCuenta(nota = '') {
    forced = false;
    const p = acct.perfil, l = acct.plan, u = acct.uso, pct = Math.min(100, Math.round(100 * u.contactos / Math.max(1, l.contactos_mes)));
    const enEquipo = acct.equipo && acct.equipo.activo && acct.equipo.rol === 'comercial'; // el plan lo paga su responsable
    const venta = enEquipo ? [] : planes.filter(x => x.a_la_venta && x.id !== 'gratis');
    open(`<h2>Mi cuenta</h2><p>${esc(p.nombre || '')}${p.empresa ? ' · ' + esc(p.empresa) : ''}<br>${esc(p.email)}</p>
      ${nota ? `<div class="ilUp">${nota}</div>` : ''}
      <div class="ilPlan cur"><b>Plan ${esc(l.nombre)}</b><span class="pr">${enEquipo ? 'De tu equipo' : l.precio_mes ? eur(l.precio_mes) + '/mes + IVA' : 'Gratis'}</span>
        <small>Empresas nuevas ${acct.equipo?.activo ? 'del equipo ' : ''}este mes: ${u.contactos.toLocaleString('es-ES')} de ${l.contactos_mes.toLocaleString('es-ES')}</small><div class="ilBar"><i style="width:${pct}%"></i></div>
        ${acct.asistente ? `<small>Asistente este mes: ${u.consultas} de ${l.asistente_mes} consultas · ${u.visitas} de ${l.visitas_mes} visitas contadas</small>` : ''}
        ${l.completar_mes ? `<small>Clientes completados este mes: ${u.completados || 0} de ${l.completar_mes}</small>` : ''}
        ${p.plan_hasta ? `<small>${p.suscripcion_estado === 'past_due' ? '⚠️ Pago pendiente. Revisa tu tarjeta.' : 'Próxima renovación: ' + new Date(p.plan_hasta).toLocaleDateString('es-ES')}</small>` : ''}</div>
      ${enEquipo ? `<p>Estás en el equipo <b>${esc(acct.equipo.nombre)}</b>. El plan lo lleva ${esc(acct.equipo.jefe)}.</p>` : ''}<h3 style="margin:16px 0 0;font-size:16px"${enEquipo ? ' hidden' : ''}>${p.stripe_subscription_id ? 'Cambiar de plan' : 'Mejorar mi plan'}</h3>
      <div class="ilPlans">${venta.map(x => `<div class="ilPlan${x.id === l.id ? ' cur' : ''}"><b>${esc(x.nombre)}</b><span class="pr">${eur(x.precio_mes)}/mes + IVA</span>
        <small>${x.contactos_mes.toLocaleString('es-ES')} empresas nuevas/mes · radio ${String(x.radio_km).replace('.', ',')} km · ${x.max_clientes == null ? 'clientes ilimitados' : x.max_clientes + ' clientes'}${x.rutas_varios_dias ? ' · rutas de varios días' : ''} · búsqueda ampliada${x.id === 'team' ? ` · ${x.usuarios} usuarios y panel de equipo` : ''}${x.completar_mes ? ' · rellena los datos que falten a ' + x.completar_mes.toLocaleString('es-ES') + ' clientes/mes' : ''}${acct.asistente && x.asistente_mes ? ` · asistente: ${x.asistente_mes.toLocaleString('es-ES')} consultas y ${x.visitas_mes} visitas contadas` : ''}</small>
        ${x.id === l.id ? '<small>✓ Tu plan actual</small>' : `<button class="btn pri" type="button" data-il="pagar" data-plan="${x.id}">Elegir ${esc(x.nombre)}</button>`}</div>`).join('')}
        <div class="ilPlan"${enEquipo ? ' hidden' : ''}><b>Pro + Llamadas IA</b><span class="pr">Próximamente</span><small>Todo lo del plan Pro y un asistente que llama y te consigue citas.</small></div></div>
      ${'newsletter' in p ? `<label class="ilChk"><input type="checkbox" id="ilNewsC"${p.newsletter ? ' checked' : ''}> <span>Quiero recibir por correo consejos de venta, novedades y ofertas de Infinite Leads. Puedo darme de baja cuando quiera.</span></label>` : ''}
      ${p.stripe_customer_id ? '<button class="btn" type="button" data-il="portal">Facturas, tarjeta o darme de baja</button>' : ''}
      <button class="btn" type="button" data-il="salir">Cerrar sesión</button>
      <button class="btn" type="button" data-il="cerrar">Volver a la app</button>
      <div class="ilMsg" id="ilMsg" role="status"></div>
      <p style="font-size:13px;margin-top:12px"><a href="${LEGAL}condiciones.html" target="_blank" rel="noopener">Condiciones</a> · <a href="${LEGAL}privacidad.html" target="_blank" rel="noopener">Privacidad</a> · <a href="${LEGAL}aviso-legal.html" target="_blank" rel="noopener">Aviso legal</a></p>`);
    $('ilNewsC')?.addEventListener('change', async ev => { const v = ev.target.checked; if (await guardarNews(v)) msg(v ? 'Apuntado: te llegará el próximo boletín' : 'Hecho: ya no recibirás el boletín', 'ok'); else ev.target.checked = !v; });
  }
  async function irAPago(fn, body) {
    msg('Abriendo el pago seguro…');
    try {
      const {data, error} = await sb.functions.invoke(fn, {body: body || {}});
      if (error || !data?.url) throw new Error(data?.error || error?.message || 'No se pudo abrir');
      location.href = data.url;
    } catch (e) { msg(e.message, 'err'); }
  }

  // ---------- Datos en la nube ----------
  const KEYS = () => Object.keys(localStorage).filter(k => k.startsWith('il-') && k !== 'il-gkey');
  function snapshot() { const o = {}; KEYS().forEach(k => { try { o[k] = JSON.parse(localStorage.getItem(k)); } catch (e) {} }); return o; }
  async function bajarDatos() {
    const uid = acct.perfil.id;
    const {data, error} = await sb.from('datos').select('datos,actualizado').eq('user_id', uid).maybeSingle();
    if (error) throw new Error('No se han podido cargar tus datos. Revisa tu conexión.'); // sin esto, un fallo de red parecería una cuenta vacía
    const nube = data?.datos || {};
    const localUid = localStorage.getItem('il-uid'); // de quién son los datos de este móvil
    if (!Object.keys(nube).length) {                 // primera vez: subimos lo que haya en el móvil
      if (localUid && JSON.parse(localUid) !== uid) limpiarLocal();
      localStorage.setItem('il-uid', JSON.stringify(uid));
      return subirDatos(true);
    }
    const local = snapshot(); delete local['il-uid'];
    const igual = JSON.stringify(Object.keys(nube).sort().map(k => [k, nube[k]])) === JSON.stringify(Object.keys(local).sort().map(k => [k, local[k]]));
    const mio = localUid && JSON.parse(localUid) === uid;
    if (igual && mio) return apuntaSync(data.actualizado);
    // Acabamos de bajar los datos y recargar: lo que cambia son valores por defecto de la app. No hay que pisar nada.
    if (mio && sessionStorage.getItem('il-recarga')) return apuntaSync(data.actualizado);
    // Quedaron cambios de este móvil sin subir (sin cobertura, app cerrada de golpe) y nadie ha tocado la nube desde entonces: se suben
    if (mio && localStorage.getItem('ilpend') === uid && +new Date(data.actualizado) === +localStorage.getItem('ilsync')) return void await subirDatos(true);
    syncing = true;
    limpiarLocal();
    Object.entries(nube).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
    localStorage.setItem('il-uid', JSON.stringify(uid));
    if (!sessionStorage.getItem('il-recarga')) { sessionStorage.setItem('il-recarga', '1'); location.reload(); return 'recarga'; }
  }
  const apuntaSync = f => { localStorage.setItem('ilsync', String(+new Date(f))); localStorage.removeItem('ilpend'); };
  function limpiarLocal() { KEYS().forEach(k => localStorage.removeItem(k)); }
  async function subirDatos(now) {
    if (!acct || syncing) return false;
    clearTimeout(pushTimer); pushTimer = null;
    const go = async () => {
      pushTimer = null; const d = snapshot(), f = new Date().toISOString(); delete d['il-uid'];
      const {error} = await sb.from('datos').upsert({user_id: acct.perfil.id, datos: d, actualizado: f});
      if (error) console.warn('No se pudo guardar en la nube:', error.message);
      else if (!pushTimer) apuntaSync(f); // si mientras tanto hubo más cambios, siguen pendientes
      return !error;
    };
    if (now) return go();
    pushTimer = setTimeout(go, 2500);
  }
  window.ilOnSet = k => { if (k === 'il-gkey' || k === 'il-uid') return; if (acct && !syncing) localStorage.setItem('ilpend', acct.perfil.id); subirDatos(); };
  window.addEventListener('pagehide', () => { if (pushTimer) subirDatos(true); });

  // ---------- Límites del plan (los usa la app) ----------
  window.ilAdmin = () => acct?.perfil?.rol === 'admin';
  window.ilPlan = () => acct ? acct.plan : null;
  window.ilUso = () => acct ? {usadas: acct.uso.contactos || 0, limite: acct.plan.contactos_mes, equipo: !!acct.equipo?.activo} : null;
  window.ilGate = (f, texto) => {
    if (!acct) { showLogin('in'); return false; }
    if (f === 'buscar') {
      if (acct.perfil.estado === 'bloqueado') { showBloqueo(); return false; }
      if (acct.perfil.estado === 'pendiente') { showPendiente(); return false; }
      return true;
    }
    if (f === 'mejorar') { showCuenta(esc(texto || 'Esta función está en un plan superior.')); return false; }
    if (f === 'completar') {
      if (acct.perfil.estado === 'bloqueado') { showBloqueo(); return false; }
      if (acct.perfil.estado === 'pendiente') { showPendiente(); return false; }
      if (!(acct.plan.completar_mes > 0)) { showCuenta('✨ <b>Completar datos automáticamente</b> (dirección, teléfono, email y web) está en los planes de pago. Elige uno y la app rellenará sola lo que falte de tus clientes.'); return false; }
      if ((acct.uso.completados || 0) >= acct.plan.completar_mes) { showCuenta(`✨ Has usado los ${acct.plan.completar_mes} clientes de «Completar datos» de este mes. Se renuevan el día 1, o puedes pasarte a un plan superior.`); return false; }
      return true;
    }
    return true;
  };
  // Completar datos de clientes (dirección, teléfono, email, web) en el servidor
  window.ilCompletar = async items => {
    const {data, error} = await sb.functions.invoke('completar', {body: {items}});
    if (error) {
      let m = error.message; try { const j = await error.context.json(); m = j.error || m; if (j.motivo === 'plan') window.ilGate('completar'); } catch (e) {}
      throw new Error(m);
    }
    if (data?.usados != null) { acct.uso.completados = data.usados; }
    if (data && data.ok === false && data.motivo === 'cupo') window.ilGate('completar');
    return data;
  };
  window.ilCupoCompletar = () => acct ? {usados: acct.uso.completados || 0, limite: acct.plan.completar_mes || 0} : null;
  window.ilContactos = async res => {
    const seen = new Set(JSON.parse(localStorage.getItem('il-seen') || '[]'));
    const visto = x => seen.has(x.k) || (x.k2 && seen.has(x.k2)); // k2: la misma empresa en la otra fuente
    const nuevos = res.filter(x => !visto(x));
    if (!nuevos.length) return res;
    const {data, error} = await sb.rpc('usar_contactos', {n: nuevos.length});
    if (error || !data) { console.warn(error); return res; }
    if (!data.ok) { window.ilGate('buscar'); return res.filter(visto); }
    const ok = new Set(nuevos.slice(0, data.permitidos).map(x => x.k));
    ok.forEach(k => seen.add(k)); nuevos.forEach(x => { if (x.k2 && ok.has(x.k)) seen.add(x.k2); });
    localStorage.setItem('il-seen', JSON.stringify([...seen])); subirDatos();
    acct.uso.contactos = data.usados;
    if (data.permitidos < nuevos.length) {
      setTimeout(() => showCuenta(`Has llegado al límite de <b>${data.limite.toLocaleString('es-ES')} empresas nuevas</b> de este mes de tu plan ${esc(acct.plan.nombre)}. Te muestro ${data.permitidos} nuevas${seen.size ? ' y las que ya habías visto' : ''}. Mejora tu plan para ver más.`), 400);
    }
    return res.filter(visto);
  };

  function showBloqueo() { forced = true; open(`<h2>Cuenta bloqueada</h2><p>Tu cuenta está bloqueada. Si crees que es un error, escríbenos.</p><button class="btn" type="button" data-il="salir">Cerrar sesión</button>`); }
  function showPendiente() { forced = true; open(`<h2>Cuenta pendiente de aprobación</h2><p>Estamos revisando tu alta. Te avisaremos por correo en cuanto esté activa.</p><button class="btn" type="button" data-il="recargar">Comprobar de nuevo</button><button class="btn" type="button" data-il="salir">Cerrar sesión</button>`); }

  // ---------- Botones ----------
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-il]'); if (!b) return;
    const a = b.dataset.il;
    if (a === 'tab-in') return showLogin('in');
    if (a === 'tab-up') return showLogin('up');
    if (a === 'cuenta') { try { await cargarCuenta(); } catch (err) {} return showCuenta(); }
    if (a === 'cerrar') return close();
    if (a === 'news-si' || a === 'news-no') { if (await guardarNews(a === 'news-si')) close(); return; }
    if (a === 'pagar') return irAPago('crear-pago', {plan: b.dataset.plan});
    if (a === 'portal') return irAPago('portal');
    if (a === 'recargar') return location.reload();
    if (a === 'salir') { await subirDatos(true); await sb.auth.signOut(); limpiarLocal(); localStorage.removeItem('il-uid'); location.reload(); }
    if (a === 'reset') {
      const email = ($('ilMail')?.value || '').trim();
      if (!/\S+@\S+\.\S+/.test(email)) return msg('Escribe arriba tu correo y vuelve a pulsar', 'err');
      const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname + '#nueva-clave'});
      return msg(error ? traduce(error.message) : 'Te hemos enviado un correo para cambiar la contraseña', error ? 'err' : 'ok');
    }
    if (a === 'guardar-clave') {
      const p = $('ilPass').value; if (p.length < 8) return msg('Al menos 8 caracteres', 'err');
      const {error} = await sb.auth.updateUser({password: p});
      if (error) return msg(traduce(error.message), 'err');
      history.replaceState(null, '', location.pathname); close(); location.reload();
    }
  });

  // ---------- Arranque ----------
  async function entrar(session) {
    if (!session) return showLogin('in');
    try {
      await cargarCuenta();
      if (acct.perfil.estado === 'bloqueado') return showBloqueo();
      if (acct.perfil.estado === 'pendiente') return showPendiente();
      close(); forced = false;
      if (await bajarDatos() === 'recarga') return;
      sessionStorage.removeItem('il-recarga');
      const h = location.hash;
      if (h.startsWith('#cuenta')) {
        if (h.includes('pago=ok')) { setTimeout(async () => { await cargarCuenta(); showCuenta('✅ ¡Pago recibido! Tu plan ya está activo. Si aún no ves el cambio, espera unos segundos y vuelve a abrir Mi cuenta.'); }, 2500); }
        else showCuenta(h.includes('pago=cancelado') ? 'Has cancelado el pago. No se te ha cobrado nada.' : '');
        history.replaceState(null, '', location.pathname + '#buscar');
      } else if (acct.perfil.newsletter === null) preguntarNews();
      window.ilPintaUso?.();
      window.ilAsis?.iniciar(sb, () => acct);
      window.ilEquipo?.iniciar(sb, acct, () => subirDatos(true)).catch(e => console.warn('Equipo:', e.message));
    } catch (err) { forced = true; open(`<h2>No se pudo conectar</h2><p>${esc(err.message)}</p><button class="btn pri" type="button" data-il="recargar">Reintentar</button>`); }
  }
  function cargarLibreria() {
    return new Promise((ok, ko) => {
      if (window.supabase) return ok();
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
      s.onload = ok; s.onerror = () => ko(new Error('No se pudo cargar el sistema de cuentas. Revisa tu conexión.'));
      document.head.appendChild(s);
    });
  }
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#cuenta') && acct) showCuenta(); });
  cargarLibreria().then(async () => {
    sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}});
    sb.auth.onAuthStateChange((ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') { forced = true; open(`<h2>Nueva contraseña</h2>${campoClave('Contraseña nueva', 'new-password')}<button class="btn pri" type="button" data-il="guardar-clave">Guardar</button><div class="ilMsg" id="ilMsg"></div>`); }
    });
    const {data} = await sb.auth.getSession();
    if (location.hash.startsWith('#nueva-clave') || /type=recovery/.test(location.hash)) return;
    data.session ? entrar(data.session) : showLogin(location.hash.includes('registro') ? 'up' : 'in');
  }).catch(err => { forced = true; open(`<h2>No se pudo conectar</h2><p>${esc(err.message)}</p><button class="btn pri" type="button" data-il="recargar">Reintentar</button>`); });
})();
