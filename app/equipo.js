/* Infinite Leads · Equipo (plan Team).
   El jefe ve la cartera y la agenda de sus comerciales, les reparte clientes y los invita.
   El comercial solo ve quiénes son sus compañeros y recibe los clientes que le pasan. */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const dia = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const fLarga = s => dia(s).toLocaleDateString('es-ES', {weekday: 'long', day: 'numeric', month: 'long'});
  const fCorta = s => dia(s).toLocaleDateString('es-ES', {day: 'numeric', month: 'short'});
  const pueblo = l => (l.addr || '').split(',').pop().replace(/\d{5}/, '').trim();
  const pl = (n, s, p) => `${n} ${n === 1 ? s : p || s + 's'}`;
  const INV = 'ilequipo-inv';
  let sb = null, cuenta = null, subir = null, panel = null, tab = 'resumen', cartera = [], ultima = 0;
  const f = {de: '', pueblo: '', sec: '', etapa: '', q: '', sel: new Set(), para: '', dias: 7, quien: ''};

  // Guardamos la invitación aunque haya que registrarse antes de aceptarla
  const mInv = location.hash.match(/^#equipo=([0-9a-f-]{36})/i);
  if (mInv) { try { localStorage.setItem(INV, mInv[1]); } catch (e) {} history.replaceState(null, '', location.pathname + location.search); }

  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#equipo=')) location.reload(); }); // enlace abierto con la app ya abierta

  const st = document.createElement('style');
  st.textContent = `
  .eqOv{position:fixed;inset:0;z-index:1500;background:var(--bg);overflow:auto}.eqOv[hidden]{display:none}
  .eqW{max-width:1000px;margin:0 auto;padding:16px 16px 40px}
  .eqH{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.eqH h2{display:block;font-size:26px;margin:0;line-height:1.15}
  .eqW p{margin:6px 0;color:var(--mute)}.eqW h3{margin:22px 0 8px;font-size:18px}
  .eqX{min-width:48px;min-height:48px;border-radius:12px;border:1px solid var(--line);background:#0e2040;color:var(--ink);font-size:20px}
  .eqT{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:16px 0;position:sticky;top:0;background:var(--bg);padding:8px 0;z-index:2}
  .eqT button{min-height:46px;border-radius:12px;border:1px solid var(--line);background:#0e2040;color:var(--ink);font-weight:700;font-size:14px;padding:0 4px}
  .eqT button[aria-pressed=true]{background:var(--acc);color:var(--acc-ink);border-color:var(--acc)}
  .eqC{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:16px;margin-top:10px}
  .eqN{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:12px 10px;margin-top:12px}
  .eqN b{display:block;font-size:24px;line-height:1.1;font-variant-numeric:tabular-nums}.eqN small{color:var(--mute);font-size:13px;line-height:1.3;display:block}
  .eqP{display:flex;justify-content:space-between;gap:10px;align-items:baseline;flex-wrap:wrap}.eqP b{font-size:18px}
  .eqL{list-style:none;margin:0;padding:0}.eqL.eqC{padding:6px 16px;margin-top:10px}.eqDia{display:block}.eqDia::first-letter{text-transform:uppercase}.eqL li{border-top:1px solid var(--line);padding:12px 0}.eqL li:first-child{border-top:0}
  .eqL .h{display:grid;grid-template-columns:58px minmax(0,1fr);gap:10px}.eqL .h>b{color:var(--acc);font-variant-numeric:tabular-nums}
  .eqL small,.eqC small{color:var(--mute)}
  .eqL details summary{cursor:pointer;min-height:44px;display:block;padding:4px 0}.eqL details>div{padding:4px 0 4px;color:var(--mute);font-size:15px}
  .eqF{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.eqF label,.eqU label{font-size:13px;font-weight:600;color:var(--mute);display:block}
  .eqW select,.eqW input[type=text],.eqW input[type=search]{width:100%;min-height:48px;border-radius:12px;border:1px solid var(--line);background:#0e2040;color:var(--ink);padding:0 12px;font-size:16px;margin-top:4px}
  .eqK{display:grid;grid-template-columns:28px minmax(0,1fr);gap:10px;cursor:pointer;min-height:44px}.eqK input{width:22px;height:22px;accent-color:var(--acc);margin-top:2px}
  .eqG{position:sticky;bottom:0;background:var(--panel);border:1px solid var(--acc);border-radius:16px;padding:12px;margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:end}
  @media(max-width:520px){.eqG{grid-template-columns:1fr}}
  .eqB{height:8px;border-radius:99px;background:#0e2040;overflow:hidden;margin-top:6px}.eqB i{display:block;height:100%;background:var(--acc)}
  .eqM{overflow-wrap:anywhere;color:var(--acc);font-size:15px}.eqM.err{color:var(--warn)}
  .eqTag{display:inline-block;font-size:12px;font-weight:700;border:1px solid var(--line);border-radius:99px;padding:1px 8px;color:var(--mute)}
  .eqA{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.eqA .btn{min-height:44px}
  .eqL a,.eqC a{color:var(--acc)}`;
  document.head.appendChild(st);
  const ov = document.createElement('div'); ov.className = 'eqOv'; ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Equipo');
  ov.innerHTML = '<div class="eqW" id="eqW"></div>'; document.body.appendChild(ov);
  const pinta = h => { $('eqW').innerHTML = h; };
  const abre = () => { ov.hidden = false; document.body.style.overflow = 'hidden'; };
  const cierra = () => { ov.hidden = true; document.body.style.overflow = ''; };
  const msg = (t, err) => { const m = $('eqM'); if (m) { m.textContent = t; m.className = 'eqM' + (err ? ' err' : ''); } };
  const rpc = async (n, a) => { const {data, error} = await sb.rpc(n, a || {}); if (error) throw new Error(error.message); return data; };
  const cab = (t, s) => `<div class="eqH"><div><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}</div><button type="button" class="eqX" data-eq="cerrar" aria-label="Cerrar">✕</button></div>`;

  // ---------- Cuentas de cada comercial ----------
  function fechaLog(s) { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || ''); return m ? `${m[3]}-${pad(+m[2])}-${pad(+m[1])}` : ''; }
  const citaViva = (l, hoy) => l.visit && l.visit.date >= hoy && l.status !== 'visitada';
  function cifras(ls) {
    const hoy = ymd(new Date()), d7 = ymd(new Date(Date.now() - 7 * 864e5)), mes = hoy.slice(0, 7);
    const c = {clientes: ls.filter(l => l.stage !== 'No interesado').length, citas: 0, visitas: 0, propuestas: 0, ganados: 0, atrasados: 0};
    ls.forEach(l => {
      if (citaViva(l, hoy)) c.citas++;
      if (l.stage === 'Propuesta') c.propuestas++;
      if (l.next?.date && l.next.date < hoy && !['Ganado', 'No interesado'].includes(l.stage)) c.atrasados++;
      (l.log || []).forEach(g => { const d = fechaLog(g.date); if (g.type === 'visita' && d >= d7) c.visitas++; if (g.type === 'estado' && /→ Ganado$/.test(g.result || '') && d.startsWith(mes)) c.ganados++; });
    });
    return c;
  }
  const NUM = [['citas', 'Citas próximas'], ['visitas', 'Visitas en 7 días'], ['propuestas', 'Propuestas abiertas'], ['ganados', 'Ganados este mes'], ['atrasados', 'Seguimientos atrasados']];
  const numeros = c => `<div class="eqN">${NUM.map(([k, n]) => `<div><b${k === 'atrasados' && c[k] ? ' style="color:var(--warn)"' : ''}>${c[k]}</b><small>${n}</small></div>`).join('')}</div>`;
  const hace = s => { if (!s) return 'todavía no ha entrado'; const h = (Date.now() - new Date(s)) / 36e5; return h < 1 ? 'activo ahora' : h < 24 ? `hace ${Math.round(h)} h` : `hace ${pl(Math.round(h / 24), 'día')}`; };
  const soyYo = m => m.id === cuenta.perfil.id;
  const clientesDe = m => soyYo(m) ? window.ilApp.leads() : (m.clientes || []);
  const nom = m => esc(m.nombre) + (soyYo(m) ? ' (tú)' : '');

  function ficha(l, m) {
    const logs = [...(l.log || [])].reverse().filter(g => g.type !== 'estado').slice(0, 3);
    return `<li><details><summary><b>${esc(l.name)}</b> <span class="eqTag">${esc(l.stage)}</span><br><small>${esc([(l.sec || []).join(' · '), l.addr].filter(Boolean).join(' · '))}</small></summary><div>
      ${l.contact?.name ? `Contacto: ${esc(l.contact.name)}${l.contact.role ? ', ' + esc(l.contact.role) : ''}<br>` : ''}${l.tel ? `Teléfono: <a href="tel:${esc(l.tel.replace(/\s/g, ''))}">${esc(l.tel)}</a><br>` : ''}
      ${l.visit && l.status !== 'visitada' ? `Cita: ${esc(fCorta(l.visit.date))}, ${esc(l.visit.time)}<br>` : ''}${l.next?.text ? `Próximo paso: ${esc(l.next.text)}${l.next.date ? ` (${esc(fCorta(l.next.date))})` : ''}<br>` : ''}
      ${logs.map(g => `<div style="margin-top:6px"><small>${esc(g.date)}</small><br>${esc([g.result, g.text].filter(Boolean).join(': '))}</div>`).join('') || 'Sin gestiones todavía.'}</div></details></li>`;
  }

  // ---------- Pantallas del jefe ----------
  const TABS = [['resumen', 'Resumen'], ['agenda', 'Agenda'], ['repartir', 'Repartir'], ['usuarios', 'Usuarios']];
  function verJefe() {
    const ms = panel.miembros, u = cuenta.uso, l = cuenta.plan;
    let h = cab(esc(panel.nombre), `${ms.length} de ${panel.plazas} usuarios`) + `<div class="eqT">${TABS.map(([k, n]) => `<button type="button" data-eq="tab" data-k="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div><div class="eqM" id="eqM" role="status"></div>`;
    if (tab === 'resumen') {
      const todos = ms.flatMap(clientesDe), m = ms.find(x => x.id === f.quien);
      if (m) {
        const ls = clientesDe(m), q = norm(f.q), vis = ls.filter(x => !q || norm(x.name + ' ' + x.addr + ' ' + x.stage).includes(q));
        h += `<button type="button" class="btn" data-eq="ver" data-id="">← Todo el equipo</button><div class="eqC"><div class="eqP"><b>${nom(m)}</b><small>${esc(hace(m.ultimo_acceso))}</small></div>${numeros(cifras(ls))}</div>
          <h3>${pl(ls.length, 'cliente')}</h3><input type="search" id="eqQ" value="${esc(f.q)}" placeholder="Buscar por nombre, población o etapa" aria-label="Buscar clientes"><ul class="eqL" id="eqFichas">${vis.slice(0, 150).map(x => ficha(x, m)).join('') || '<li><small>Ningún cliente.</small></li>'}</ul>`;
      } else {
        h += `<div class="eqC"><div class="eqP"><b>Todo el equipo</b><small>${pl(todos.length, 'cliente')}</small></div>${numeros(cifras(todos))}
          <div style="margin-top:16px"><small>Contactos nuevos este mes: ${u.contactos.toLocaleString('es-ES')} de ${l.contactos_mes.toLocaleString('es-ES')}</small><div class="eqB"><i style="width:${Math.min(100, 100 * u.contactos / Math.max(1, l.contactos_mes))}%"></i></div></div></div>
          ${ms.map(x => `<div class="eqC"><div class="eqP"><b>${nom(x)}</b><small>${esc(hace(x.ultimo_acceso))}</small></div>${numeros(cifras(clientesDe(x)))}<div class="eqA"><button type="button" class="btn" data-eq="ver" data-id="${esc(x.id)}">Ver sus ${pl(clientesDe(x).length, 'cliente')}</button></div></div>`).join('')}`;
        if (ms.length < 2) h += `<div class="eqC"><b>Todavía estás solo en el equipo</b><p>Invita a tus comerciales y verás aquí su actividad.</p><button type="button" class="btn pri" data-eq="tab" data-k="usuarios">Invitar</button></div>`;
      }
    }
    if (tab === 'agenda') {
      const hoy = ymd(new Date()), fin = ymd(new Date(Date.now() + f.dias * 864e5)), citas = ms.flatMap(m => clientesDe(m).filter(x => citaViva(x, hoy) && x.visit.date <= fin).map(x => [x, m])).sort(([a], [b]) => (a.visit.date + a.visit.time).localeCompare(b.visit.date + b.visit.time));
      const dias = [...new Set(citas.map(([x]) => x.visit.date))];
      h += `<label class="eqU"><small>Ver los próximos</small><select id="eqDias">${[[7, '7 días'], [14, '14 días'], [30, '30 días']].map(([n, t]) => `<option value="${n}"${n === f.dias ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` +
        (dias.map(d => `<div class="eqC"><b class="eqDia">${esc(fLarga(d))}</b><ul class="eqL">${citas.filter(([x]) => x.visit.date === d).map(([x, m]) => `<li class="h"><b>${esc(x.visit.time)}</b><div>${esc(x.name)} <span class="eqTag">${nom(m)}</span><br><small>${esc(x.addr || 'Sin dirección')}</small></div></li>`).join('')}</ul></div>`).join('') || '<div class="eqC">No hay citas en estos días.</div>');
    }
    if (tab === 'repartir') {
      if (!ms.some(m => m.id === f.de)) f.de = cuenta.perfil.id;
      const m = ms.find(x => x.id === f.de), ls = clientesDe(m), uniq = a => [...new Set(a.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
      const op = (v, arr, t) => `<option value="">${t}</option>` + arr.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('');
      const vis = filtrados(), otros = ms.filter(x => x.id !== f.de); if (!otros.some(x => x.id === f.para)) f.para = otros[0]?.id || '';
      const n = vis.filter(x => f.sel.has(x.k)).length;
      h += `<p>Pasa clientes de una persona a otra con todo su historial. Le llegarán en cuanto abra la app.</p><div class="eqF">
        <label>Clientes de<select data-f="de">${ms.map(x => `<option value="${esc(x.id)}"${x.id === f.de ? ' selected' : ''}>${nom(x)}</option>`).join('')}</select></label>
        <label>Población<select data-f="pueblo">${op(f.pueblo, uniq(ls.map(pueblo)), 'Todas')}</select></label>
        <label>Sector<select data-f="sec">${op(f.sec, uniq(ls.flatMap(x => x.sec || [])), 'Todos')}</select></label>
        <label>Etapa<select data-f="etapa">${op(f.etapa, uniq(ls.map(x => x.stage)), 'Todas')}</select></label></div>
        <div class="eqA"><button type="button" class="btn" data-eq="todos">${n === vis.length && n ? 'Quitar marcas' : `Marcar los ${vis.length}`}</button></div>
        <ul class="eqL">${vis.slice(0, 300).map(x => `<li><label class="eqK"><input type="checkbox" data-sel="${esc(x.k)}"${f.sel.has(x.k) ? ' checked' : ''}><span><b>${esc(x.name)}</b> <span class="eqTag">${esc(x.stage)}</span><br><small>${esc([(x.sec || []).join(' · '), x.addr].filter(Boolean).join(' · '))}</small></span></label></li>`).join('') || '<li><small>Ningún cliente con estos filtros.</small></li>'}</ul>
        ${otros.length ? `<div class="eqG"><label>Pasar a<select data-f="para">${otros.map(x => `<option value="${esc(x.id)}"${x.id === f.para ? ' selected' : ''}>${nom(x)}</option>`).join('')}</select></label><button type="button" class="btn pri" data-eq="pasar" ${n ? '' : 'disabled'}>Pasar ${pl(n, 'cliente')}</button></div>` : '<div class="eqC">Invita primero a algún comercial en «Usuarios».</div>'}`;
    }
    if (tab === 'usuarios') {
      const libres = panel.plazas - ms.length - panel.invitaciones.length;
      h += `<ul class="eqL eqC">${ms.map(x => `<li><div class="eqP"><b>${nom(x)}</b><span class="eqTag">${x.rol === 'jefe' ? 'Responsable' : 'Comercial'}</span></div><small>${esc([x.email, x.telefono].filter(Boolean).join(' · '))}<br>Último acceso: ${esc(hace(x.ultimo_acceso))}${x.por_recoger ? ` · ${pl(x.por_recoger, 'cliente')} por recoger` : ''}</small>
          ${x.rol !== 'jefe' ? `<div class="eqA"><button type="button" class="btn" data-eq="quitar" data-id="${esc(x.id)}">Quitar del equipo</button></div>` : ''}</li>`).join('')}
        ${panel.invitaciones.map(i => `<li><div class="eqP"><b>${esc(i.nombre || 'Invitación')}</b><span class="eqTag">Invitación enviada</span></div><small>Caduca el ${new Date(i.caduca).toLocaleDateString('es-ES')}</small><div class="eqA"><button type="button" class="btn" data-eq="compartir" data-c="${esc(i.codigo)}">Copiar enlace</button><button type="button" class="btn" data-eq="anular" data-c="${esc(i.codigo)}">Anular</button></div></li>`).join('')}</ul>
        <h3>Invitar a un comercial</h3>${libres > 0 ? `<p>Te damos un enlace para enviárselo por WhatsApp o correo. Sirve una sola vez y caduca en 7 días. Te ${libres === 1 ? 'queda 1 usuario' : `quedan ${libres} usuarios`}.</p><div class="eqU"><label>Nombre<input type="text" id="eqNom" maxlength="80" autocomplete="off" placeholder="Ej.: Pablo Navarro"></label><div class="eqA"><button type="button" class="btn pri" data-eq="invitar">Crear invitación</button></div></div>` : '<p>Has usado todos los usuarios de tu plan. Cada usuario adicional cuesta 39 €/mes + IVA. <a href="mailto:info@infiniteleads.es?subject=Ampliar%20usuarios%20del%20equipo" style="color:var(--acc)">Escríbenos</a> y te los activamos.</p>'}`;
    }
    pinta(h);
  }
  function filtrados() {
    const m = panel.miembros.find(x => x.id === f.de);
    return clientesDe(m).filter(l => (!f.pueblo || pueblo(l) === f.pueblo) && (!f.sec || (l.sec || []).includes(f.sec)) && (!f.etapa || l.stage === f.etapa));
  }
  function verComercial() {
    const jefe = panel.miembros.find(m => m.rol === 'jefe');
    pinta(cab(esc(panel.nombre), `Tu responsable es ${esc(jefe?.nombre || '—')}`) + `${panel.activo ? '' : '<div class="eqC">El plan del equipo no está activo ahora mismo. Mientras tanto usas tu propio plan.</div>'}
      <div class="eqC"><b>Tus compañeros</b><ul class="eqL">${panel.miembros.map(m => `<li>${nom(m)} <span class="eqTag">${m.rol === 'jefe' ? 'Responsable' : 'Comercial'}</span></li>`).join('')}</ul></div>
      <div class="eqC"><b>Qué se comparte</b><p>Tu responsable puede ver tus clientes, citas, notas e historial, y pasarte clientes nuevos. Tus compañeros solo ven si una empresa ya la lleva alguien del equipo.</p></div>
      <div class="eqA"><button type="button" class="btn" data-eq="quitar" data-id="${esc(cuenta.perfil.id)}">Salir del equipo</button></div><div class="eqM" id="eqM" role="status"></div>`);
  }
  function verCrear() {
    pinta(cab('Crea tu equipo', 'Tu plan incluye varios usuarios. Ponle un nombre y luego invita a tus comerciales.') + `<div class="eqC eqU"><label>Nombre del equipo<input type="text" id="eqNom" maxlength="80" value="${esc(cuenta.perfil.empresa || '')}" placeholder="Ej.: Equipo Levante"></label><div class="eqA"><button type="button" class="btn pri" data-eq="crear">Crear equipo</button></div><div class="eqM" id="eqM" role="status"></div></div>`);
  }
  async function cargar() {
    panel = await rpc('equipo_panel');
    if (!panel) return cuenta.plan.id === 'team' ? verCrear() : cierra();
    panel.rol === 'jefe' && panel.activo ? verJefe() : verComercial();
  }
  async function abrir() {
    abre(); pinta(cab('Equipo') + '<p>Cargando…</p>');
    try { await cargar(); } catch (e) { pinta(cab('Equipo', esc(e.message))); }
  }

  // ---------- Invitación ----------
  async function invitacion() {
    let c; try { c = localStorage.getItem(INV); } catch (e) {} if (!c) return;
    const fuera = () => { try { localStorage.removeItem(INV); } catch (e) {} };
    if (cuenta.equipo) return fuera();
    let i; try { i = await rpc('equipo_ver_invitacion', {p_codigo: c}); } catch (e) { return; }
    abre();
    if (!i) { fuera(); return pinta(cab('Invitación no válida', 'Ya se ha usado o ha caducado. Pide otra a tu responsable.')); }
    pinta(cab(`Únete a ${esc(i.equipo)}`, `${esc(i.jefe)} te invita a su equipo en Infinite Leads.`) + `<div class="eqC"><b>Antes de aceptar</b><p>Mientras estés en el equipo, ${esc(i.jefe)} podrá ver tus clientes, citas, notas e historial, y pasarte clientes. Puedes salir cuando quieras.</p><p>Usarás las funciones del plan Team sin pagar nada.${cuenta.perfil.stripe_subscription_id ? ' <b style="color:var(--ink)">Tu suscripción actual seguirá activa: si no la necesitas, cancélala en «Mi cuenta».</b>' : ''}</p>
      <div class="eqA"><button type="button" class="btn pri" data-eq="unirme" data-c="${esc(c)}">Unirme al equipo</button><button type="button" class="btn" data-eq="ahorano">No, gracias</button></div><div class="eqM" id="eqM" role="status"></div></div>`);
  }

  // ---------- Recoger los clientes que me han pasado ----------
  let recogiendo = false;
  async function recoger() {
    if (!cuenta?.equipo || recogiendo || !window.ilApp || window.ilApp.ocupado()) return;
    recogiendo = true; ultima = Date.now();
    try {
      const env = await rpc('equipo_recoger'); if (!env?.length) return;
      let n = 0, menos = 0, de = '';
      env.forEach(x => { if (x.clientes?.length) { n += window.ilApp.anadir(x.clientes, x.de); de = x.de; } if (x.quitar?.length) menos += window.ilApp.quitar(x.quitar); });
      if (await subir()) await rpc('equipo_recibido', {p_ids: env.map(x => x.id)});
      if (n || menos) window.ilApp.aviso([n && `${de} te ha pasado ${pl(n, 'cliente')}`, menos && `${pl(menos, 'cliente')} ${menos === 1 ? 'ha pasado' : 'han pasado'} a un compañero`].filter(Boolean).join(' · '));
    } catch (e) { console.warn('Equipo:', e.message); } finally { recogiendo = false; }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ultima > 60000) recoger(); });

  // ¿Esta empresa ya la lleva un compañero? (mismo teléfono, o mismo nombre a menos de 300 m)
  const ult9 = t => String(t || '').split(/[;,/]/).map(x => x.replace(/\D/g, '').slice(-9)).filter(d => d.length === 9);
  let porTel = new Map(), porNom = new Map();
  window.ilLoLleva = x => {
    for (const t of ult9(x.tel)) if (porTel.has(t)) return porTel.get(t);
    return (porNom.get(norm(x.name)) || []).find(c => c.la == null || x.lat == null || Math.hypot((c.la - x.lat) * 111, (c.lo - x.lon) * 85) < .3)?.q || '';
  };
  async function bajarCartera() {
    try { cartera = await rpc('equipo_cartera') || []; } catch (e) { cartera = []; }
    porTel = new Map(); porNom = new Map();
    cartera.forEach(c => { ult9(c.t).forEach(t => porTel.set(t, c.q)); const k = norm(c.n); (porNom.get(k) || porNom.set(k, []).get(k)).push(c); });
  }

  const enlace = c => `${location.origin}${location.pathname}#equipo=${c}`;
  async function copiar(c) {
    const t = `Únete a mi equipo en Infinite Leads: ${enlace(c)}`;
    if (navigator.share && /android|iphone|ipad/i.test(navigator.userAgent)) { try { await navigator.share({text: t}); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(t); msg('Enlace copiado. Pégalo en WhatsApp o en un correo.'); } catch (e) { msg(enlace(c)); }
  }

  ov.addEventListener('click', async e => {
    const b = e.target.closest('[data-eq]'); if (!b) return;
    const a = b.dataset.eq, ds = b.dataset;
    const haz = async (fn, ok) => { b.disabled = true; try { await fn(); if (ok) msg(ok); } catch (err) { msg(err.message, true); b.disabled = false; } };
    if (a === 'cerrar') return cierra();
    if (a === 'tab') { tab = ds.k; f.quien = ''; f.q = ''; verJefe(); return ov.scrollTo(0, 0); }
    if (a === 'ver') { f.quien = ds.id; f.q = ''; verJefe(); return ov.scrollTo(0, 0); }
    if (a === 'crear') return haz(async () => { await rpc('equipo_crear', {p_nombre: $('eqNom').value}); await window.ilRecargarCuenta(); tab = 'usuarios'; await cargar(); }, 'Equipo creado. Ya puedes invitar.');
    if (a === 'invitar') return haz(async () => { const r = await rpc('equipo_invitar', {p_nombre: $('eqNom').value}); await cargar(); msg('Invitación creada.'); await copiar(r.codigo); });
    if (a === 'compartir') return copiar(ds.c);
    if (a === 'anular') return haz(async () => { await rpc('equipo_cancelar', {p_codigo: ds.c}); await cargar(); }, 'Invitación anulada.');
    if (a === 'quitar') {
      if (ds.seguro !== '1') { ds.seguro = '1'; b.textContent = soyYo({id: ds.id}) ? '¿Salir del equipo? Toca otra vez' : '¿Seguro? Conservará sus clientes. Toca otra vez'; return; }
      return haz(async () => { await rpc('equipo_quitar', {p_usuario: ds.id}); if (ds.id === cuenta.perfil.id) return location.reload(); await cargar(); }, 'Ya no está en el equipo.');
    }
    if (a === 'ahorano') { try { localStorage.removeItem(INV); } catch (err) {} return cierra(); }
    if (a === 'unirme') return haz(async () => { await rpc('equipo_unirse', {p_codigo: ds.c}); try { localStorage.removeItem(INV); } catch (err) {} location.reload(); });
    if (a === 'todos') { const v = filtrados(), t = v.every(l => f.sel.has(l.k)); v.forEach(l => t ? f.sel.delete(l.k) : f.sel.add(l.k)); return verJefe(); }
    if (a === 'pasar') return haz(async () => {
      const ls = filtrados().filter(l => f.sel.has(l.k)), yo = cuenta.perfil.id, para = panel.miembros.find(m => m.id === f.para);
      await rpc('equipo_enviar', {p_para: f.para, p_clientes: ls, p_de: f.de === yo ? null : f.de});
      if (f.de === yo) { window.ilApp.quitar(ls.map(l => l.k)); await subir(); }
      else { const m = panel.miembros.find(x => x.id === f.de); m.clientes = m.clientes.filter(l => !f.sel.has(l.k)); }
      para.por_recoger = (para.por_recoger || 0) + ls.length;
      if (f.para === yo) await recoger();
      f.sel.clear(); verJefe(); msg(f.para === yo ? `${pl(ls.length, 'cliente')} en tu cartera.` : `${pl(ls.length, 'cliente')} para ${para.nombre}. Le llegarán cuando abra la app.`); ov.scrollTo({top: 0, behavior: 'smooth'});
    });
  });
  ov.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.sel != null) { t.checked ? f.sel.add(t.dataset.sel) : f.sel.delete(t.dataset.sel); const n = filtrados().filter(x => f.sel.has(x.k)).length, g = ov.querySelector('[data-eq=pasar]'); if (g) { g.disabled = !n; g.textContent = `Pasar ${pl(n, 'cliente')}`; } return; }
    if (t.dataset.f) { f[t.dataset.f] = t.value; if (t.dataset.f !== 'para') f.sel.clear(); if (t.dataset.f === 'de') f.pueblo = f.sec = f.etapa = ''; return verJefe(); }
    if (t.id === 'eqDias') { f.dias = +t.value; verJefe(); }
  });
  ov.addEventListener('input', e => {
    if (e.target.id !== 'eqQ') return; f.q = e.target.value;
    const m = panel.miembros.find(x => x.id === f.quien), q = norm(f.q);
    $('eqFichas').innerHTML = clientesDe(m).filter(x => !q || norm(x.name + ' ' + x.addr + ' ' + x.stage).includes(q)).slice(0, 150).map(x => ficha(x, m)).join('') || '<li><small>Ningún cliente.</small></li>';
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.hidden) cierra(); });

  window.ilEquipo = {
    boton: c => (c.equipo || c.plan.id === 'team') ? '<button type="button" id="eqBtn">👥 Equipo</button>' : '',
    abrir,
    cuenta: c => { cuenta = c; },
    async iniciar(cliente, c, subirAhora) {
      sb = cliente; cuenta = c; subir = subirAhora;
      await invitacion();
      if (cuenta.equipo) { await recoger(); if (cuenta.equipo.activo) await bajarCartera(); }
    }
  };
  document.addEventListener('click', e => { if (e.target.closest('#eqBtn')) abrir(); });
})();
