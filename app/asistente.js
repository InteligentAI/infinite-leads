/* Infinite Leads · Asistente personal.
   Responde sobre la agenda y los clientes, da consejos de venta y convierte «cómo ha ido la visita» en la ficha rellena.
   Nunca cambia nada solo: propone, y el comercial confirma. */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const esDia = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(new Date(s + 'T12:00')), esHora = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '');
  const fdia = s => new Date(s + 'T12:00').toLocaleDateString('es-ES', {weekday: 'long', day: 'numeric', month: 'long'});
  const DEMO = (window.IL_CFG || {}).supabaseUrl === 'demo', LEGAL = ((window.IL_CFG || {}).web || '../') + 'legal/';
  const MAX_SEG = 180;
  // campo → [nombre, sitio en la ficha]
  const CAMPO = {contacto: ['Persona de contacto', 'contact.name'], cargo: ['Cargo', 'contact.role'], movil: ['Móvil del contacto', 'contact.phone'], email_contacto: ['Email del contacto', 'contact.email'], telefono: ['Teléfono', 'tel'], email: ['Email', 'mail'], web: ['Web', 'web'], direccion: ['Dirección', 'addr'],
    operador: ['Operador actual', 'provTel'], luz_gas: ['Luz / gas actual', 'provEnergy'], gasto_mensual: ['Gasto mensual (€)', 'spend'], empleados_lineas: ['Líneas / empleados', 'size'], productos_interes: ['Productos de interés', 'interest']};
  const cifra = v => (String(v).replace(/\.(?=\d{3}\b)/g, '').replace(',', '.').match(/\d+(\.\d+)?/) || [''])[0];
  const saca = (o, p) => p.split('.').reduce((a, k) => a?.[k], o) ?? '';
  let sb = null, cuenta = () => null, claves = null, modo = 'chat', hilo = [], cli = null, res = null, ocupado = false, rec = null, busca = '', ll = null;
  const A = () => window.ilApp, leads = () => A().leads();

  const st = document.createElement('style');
  st.textContent = `
  #asBtn{position:fixed;right:14px;bottom:calc(74px + env(safe-area-inset-bottom));z-index:900;min-height:52px;border-radius:999px;border:0;background:var(--acc);color:var(--acc-ink);font-weight:800;font-size:16px;padding:0 18px 0 14px;display:flex;gap:8px;align-items:center;box-shadow:0 6px 20px rgba(0,0,0,.45)}
  #asBtn[hidden]{display:none}#asBtn.alto{bottom:calc(140px + env(safe-area-inset-bottom))}
  .asOv{position:fixed;inset:0;z-index:1700;background:var(--bg);display:flex;flex-direction:column}.asOv[hidden]{display:none}
  .asH,.asF{width:100%;max-width:760px;margin:0 auto;padding:12px 16px}
  .asH{display:flex;justify-content:space-between;gap:10px;align-items:center;border-bottom:1px solid var(--line)}.asH h2{display:block;margin:0;font-size:22px}.asH small{color:var(--mute);display:block}
  .asC{flex:1;overflow:auto;width:100%;max-width:760px;margin:0 auto;padding:14px 16px}
  .asX{min-width:48px;min-height:48px;border-radius:12px;border:1px solid var(--line);background:#0e2040;color:var(--ink);font-size:20px}
  .asT{display:grid;grid-template-columns:1fr 1fr;gap:6px;width:100%;max-width:760px;margin:0 auto;padding:10px 16px 0}
  .asT button{min-height:46px;border-radius:12px;border:1px solid var(--line);background:#0e2040;color:var(--ink);font-weight:700}.asT button[aria-pressed=true]{background:var(--acc);color:var(--acc-ink);border-color:var(--acc)}
  .asM{max-width:88%;border-radius:16px;padding:10px 14px;margin:0 0 10px;white-space:pre-wrap;overflow-wrap:anywhere}
  .asM.yo{margin-left:auto;background:#1b3566}.asM.ia{background:var(--panel);border:1px solid var(--line)}.asM.mal{border-color:var(--warn);color:var(--warn)}
  .asA{border:1px solid var(--acc);border-radius:14px;padding:12px;margin:0 0 10px;max-width:88%}.asA b{display:block}.asA small{color:var(--mute);display:block}.asA .al{color:#ffc94d}
  .asA .btn{min-height:44px;margin:8px 6px 0 0}.asA.ok{border-color:var(--line)}
  .asQ{display:grid;gap:8px;margin-top:14px}.asQ button{min-height:48px;text-align:left;border-radius:12px;border:1px solid var(--line);background:#0e2040;color:var(--ink);padding:8px 14px;font-weight:600;font-size:16px}
  .asF{border-top:1px solid var(--line);padding-bottom:calc(12px + env(safe-area-inset-bottom))}.asR{display:flex;gap:8px;align-items:flex-end}.asR textarea{min-height:50px;max-height:140px;flex:1;padding:12px}
  .asR button{min-height:50px;flex:none}.asF small{color:var(--mute);display:block;margin-top:6px}
  .asRec{background:#ff5c8a!important;color:#1a0510!important;border-color:#ff5c8a!important}
  .asC label.fld{margin-top:12px}.asC h3{margin:18px 0 6px;font-size:17px}.asC .opts{display:flex;flex-wrap:wrap;gap:6px}
  .asC select,.asC input[type=text],.asC input[type=search]{width:100%;min-height:48px;border-radius:12px;border:1px solid var(--line);background:#0e2040;color:var(--ink);padding:0 12px;font-size:16px}
  .asP{display:grid;grid-template-columns:1fr 1fr;gap:8px}.asD{display:flex;gap:10px;align-items:flex-start;padding:8px 0;min-height:44px}.asD input{width:22px;height:22px;flex:none;accent-color:var(--acc)}.asD small{color:var(--mute);display:block}
  .asN{color:var(--mute);margin:6px 0;font-size:15px}.asN a{color:var(--acc)}.asE{color:var(--warn);min-height:20px;margin:8px 0 0}.asU{background:#1b3566;border-radius:12px;padding:10px 12px;margin-top:14px}
  .asL button{display:block;width:100%;text-align:left;min-height:52px;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font-size:16px;padding:8px 0}.asL small{color:var(--mute);display:block}`;
  document.head.appendChild(st);
  const ico = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h7"/></svg>';
  const btn = document.createElement('button'); btn.id = 'asBtn'; btn.type = 'button'; btn.hidden = true; btn.innerHTML = ico + 'Asistente'; document.body.appendChild(btn);
  const ov = document.createElement('div'); ov.className = 'asOv'; ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Asistente'); document.body.appendChild(ov);
  const sitio = () => btn.classList.toggle('alto', !/visitas|agenda|horarios|clientes|llamadas/.test(location.hash) || document.body.classList.contains('picking'));
  window.addEventListener('hashchange', sitio); document.addEventListener('click', () => setTimeout(sitio, 60));

  // ---------- Lo que el asistente necesita saber (sin teléfonos ni correos de nadie) ----------
  function contexto(texto, fijo, voz, soloFicha) { // voz: versión corta para las llamadas, que releen los datos en cada turno
    const ls = leads(), hoy = new Date(), h = ymd(hoy), c = cuenta(), num = l => ls.indexOf(l) + 1, t = ' ' + norm(texto) + ' ';
    const corto = l => ({n: num(l), nombre: l.name, pueblo: A().pueblo(l), etapa: l.stage, ...(l.visit ? {cita: `${l.visit.date} ${l.visit.time}${l.status === 'visitada' ? ' (hecha)' : ''}`} : {}), ...(l.next?.text || l.next?.date ? {proxima: `${l.next.date || 'sin fecha'}: ${l.next.text || ''}`} : {}), ...(l.log.length ? {ultima: l.log[l.log.length - 1].date.split(' ')[0]} : {})});
    const nombrado = l => { const p = norm(l.name).split(/[^a-z0-9ñ]+/).filter(x => x.length > 3 && !/^(restaurante|hotel|bar|cafeteria|clinica|farmacia|taller|talleres|panaderia|peluqueria|ferreteria|asesoria|gimnasio|supermercado|inmobiliaria|dental|centro|grupo)$/.test(x)); return t.includes(norm(l.name)) || (p.length && p.every(x => t.includes(x))); };
    const ficha = l => ({n: num(l), nombre: l.name, sector: (l.sec || []).join(', '), direccion: l.addr, horario: A().horario(l), etapa: l.stage, interes: l.heat !== '' ? A().heat[+l.heat] : '', contacto: [l.contact?.name, l.contact?.role].filter(Boolean).join(', '), operador: l.provTel, luz_gas: l.provEnergy, gasto_mensual: l.spend, lineas_empleados: l.size, productos_interes: l.interest,
      proxima: l.next, cita: l.visit, notas: (l.notes || '').slice(0, 800), falta: [['teléfono', l.tel], ['email', l.mail], ['web', l.web], ['dirección', l.addr]].filter(x => !x[1]).map(x => x[0]), historial: l.log.filter(g => g.type !== 'estado').slice(-8).map(g => `${g.date} ${g.type}: ${g.result || ''} ${(g.text || '').slice(0, 400)}`)});
    const dias = [...Array(8)].map((_, i) => { const f = ymd(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i)), d = A().dia(f); return {fecha: f, dia: fdia(f), cuando: i === 0 ? 'hoy' : i === 1 ? 'mañana' : `dentro de ${i} días`, horario: d.trabaja, citas: d.citas.map(l => ({n: num(l), hora: l.visit.time, nombre: l.name, pueblo: A().pueblo(l), hecha: l.status === 'visitada'})), tareas: d.tareas}; });
    const peso = l => (l.visit && l.visit.date >= h ? 0 : l.next?.date ? 1 : ['Propuesta', 'Interesado'].includes(l.stage) ? 2 : l.stage === 'Por visitar' ? 3 : ['Importados', 'No interesado'].includes(l.stage) ? 5 : 4);
    const ya = h + ' ' + pad(hoy.getHours()) + ':' + pad(hoy.getMinutes()), sig = ls.filter(l => l.visit && l.status !== 'visitada' && `${l.visit.date} ${l.visit.time}` >= ya).sort((a, b) => (a.visit.date + a.visit.time).localeCompare(b.visit.date + b.visit.time))[0];
    const fichas = [...new Set([fijo, ...ls.filter(nombrado).slice(0, 3), sig].filter(Boolean))].slice(0, 4);
    if (voz) return {hoy: `${fdia(h)} (${h}), ${pad(hoy.getHours())}:${pad(hoy.getMinutes())}`, comercial: {nombre: c?.perfil.nombre, vende: c?.perfil.sector}, ...(fijo ? {hablamos_de: ficha(fijo)} : {}), siguiente_visita: sig && sig !== fijo ? ficha(sig) : undefined, agenda: dias.filter(d => d.citas.length || d.tareas.length || d.cuando === 'hoy'), huecos_libres: A().huecos(7, fijo || undefined).slice(0, 12).map(x => `${x.date} ${x.time}`), clientes: [...ls].sort((a, b) => peso(a) - peso(b)).slice(0, 50).map(l => `${num(l)} ${l.name} (${l.stage})`)};
    if (soloFicha) return ficha(fijo);
    return {hoy: `${fdia(h)} (${h}), ${pad(hoy.getHours())}:${pad(hoy.getMinutes())}`, comercial: {nombre: c?.perfil.nombre, empresa: c?.perfil.empresa, vende: c?.perfil.sector}, total_clientes: ls.length, fichas: fichas.map(ficha), agenda: dias, huecos_libres: A().huecos(14, fijo || undefined).map(x => `${x.date} ${x.time}`), clientes: [...ls].sort((a, b) => peso(a) - peso(b)).slice(0, 130).map(corto)};
  }
  async function pide(body) {
    const {data, error} = await sb.functions.invoke('asistente', {body});
    if (error) { let m = 'No hay conexión con el asistente. Prueba otra vez.'; try { const j = await error.context.json(); m = j.error || m; if (j.motivo === 'sin_voz') claves = {...claves, voz: false}; } catch (e) { if (DEMO) m = error.message; } throw new Error(m); }
    const c = cuenta(), k = body.tipo === 'visita' ? 'visitas' : 'consultas';
    if (data?.usados != null && c) c.uso[k] = data.usados;
    if (data && data.ok === false) { if (data.motivo === 'cupo') { const t = body.tipo === 'visita' ? `Has usado las ${data.limite} visitas contadas de este mes. Se renuevan el día 1, o puedes pasarte a un plan superior.` : `Has usado las ${data.limite} consultas de este mes. Se renuevan el día 1, o puedes pasarte a un plan superior.`; const e = new Error(t); e.cupo = true; throw e; } throw new Error(data.error || 'El asistente no está disponible'); }
    return data;
  }

  // ---------- Pantalla ----------
  const resto = () => { const c = cuenta(); if (!c) return ''; const q = Math.max(0, c.plan.asistente_mes - c.uso.consultas), v = Math.max(0, c.plan.visitas_mes - c.uso.visitas); return `Este mes te quedan ${q.toLocaleString('es-ES')} ${q === 1 ? 'consulta' : 'consultas'} y ${v} ${v === 1 ? 'visita' : 'visitas'} por contar`; };
  // Pide el micrófono y, si no se puede, explica la causa y cómo arreglarlo
  async function abreMic(opc) {
    try { return await navigator.mediaDevices.getUserMedia({audio: opc}); }
    catch (e) {
      console.warn('micrófono', e.name, e.message);
      if (!['NotAllowedError', 'SecurityError', 'NotFoundError', 'NotReadableError'].includes(e.name)) try { return await navigator.mediaDevices.getUserMedia({audio: true}); } catch (x) { e = x; }
      const ua = navigator.userAgent, nav = /; wv\)/.test(ua) ? '' : /MiuiBrowser/i.test(ua) ? 'Mi Browser' : /OPR|Opera/i.test(ua) ? 'Opera' : /SamsungBrowser/i.test(ua) ? 'Internet de Samsung' : /Firefox/i.test(ua) ? 'Firefox' : /Edg/i.test(ua) ? 'Edge' : /iPhone|iPad/i.test(ua) ? 'Safari' : 'Chrome';
      let est = ''; try { est = (await navigator.permissions.query({name: 'microphone'})).state; } catch (x) {}
      const cod = ` (Código: ${e.name}${est ? ', ' + est : ''}, ${nav || 'dentro de otra app'})`;
      if (e.name === 'NotFoundError') throw new Error('No se encuentra ningún micrófono. Si llevas auriculares Bluetooth, desconéctalos y prueba otra vez.' + cod);
      if (e.name === 'NotReadableError') throw new Error('Otra app está usando el micrófono. Cierra llamadas o grabaciones y prueba otra vez.' + cod);
      if (!nav) throw new Error('Has abierto Infinite Leads dentro de otra aplicación, y ahí no hay micrófono. Ábrela en Chrome: infiniteleads.es/app' + cod);
      if (/iPhone|iPad/i.test(ua)) throw new Error('El micrófono está bloqueado. Ve a Ajustes del iPhone, Safari, Micrófono, y elige Permitir. Después cierra la app y ábrela otra vez.' + cod);
      if (/Android/i.test(ua)) throw new Error(est === 'denied' ? `El micrófono está bloqueado para esta web. Abre infiniteleads.es/app en ${nav}, toca el icono que hay a la izquierda de la dirección, entra en Permisos y activa Micrófono. Después cierra la app y ábrela otra vez.` + cod : `El móvil no deja usar el micrófono a ${nav}. Ve a Ajustes del móvil, Aplicaciones, ${nav}, Permisos, Micrófono, y elige «Permitir solo mientras se usa». Después prueba otra vez.` + cod);
      throw new Error('El micrófono está bloqueado. Pulsa el icono que hay a la izquierda de la dirección de la página, activa Micrófono y recarga.' + cod);
    }
  }
  const voz = () => DEMO || (claves?.voz && navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const puedeLlamar = () => !DEMO && window.ilAdmin?.() && navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && window.WebSocket;
  const bLlamar = t => puedeLlamar() ? `<button type="button" class="btn pri wide" data-as="llamar" style="min-height:60px;font-size:18px;margin:10px 0">${t}</button>${claves && !claves.llamada ? '<p class="asN">Falta poner la clave de Google en Supabase.</p>' : ''}` : '';
  const ayudaVoz = () => voz() ? '' : 'Para dictar, usa el micrófono del teclado de tu móvil.';
  function pinta() {
    if (ll) return;
    const esta = $('asC'), abajo = modo === 'chat';
    ov.innerHTML = `<div class="asH"><div><h2>Asistente</h2><small>${DEMO ? 'Demostración: respuestas de ejemplo' : esc(resto())}</small></div><button type="button" class="asX" data-as="cerrar" aria-label="Cerrar">✕</button></div>
      <div class="asT" role="group" aria-label="Qué quieres hacer"><button type="button" data-as="modo" data-m="chat" aria-pressed="${modo === 'chat'}">Preguntar</button><button type="button" data-as="modo" data-m="visita" aria-pressed="${modo === 'visita'}">Contar una visita</button></div>
      <div class="asC" id="asC" aria-live="polite">${modo === 'chat' ? vChat() : res ? vRes() : vVisita()}</div>
      ${modo === 'chat' ? `<div class="asF"><div class="asR"><textarea id="asT" rows="1" placeholder="Pregúntame algo…" aria-label="Tu pregunta"></textarea>${voz() ? `<button type="button" class="btn" data-as="grabar">Hablar</button>` : ''}<button type="button" class="btn pri" data-as="enviar">Enviar</button></div><small id="asS">${DEMO ? esc(resto()) : ayudaVoz()}</small></div>` : ''}`;
    if (esta || abajo) $('asC').scrollTop = abajo && hilo.length ? 1e9 : 0;
  }
  const privado = () => `<p class="asN">Para responderte, tu mensaje y los datos necesarios de tu agenda y tus clientes se procesan con inteligencia artificial. Puede equivocarse: revisa lo importante. <a href="${LEGAL}privacidad.html" target="_blank" rel="noopener">Privacidad</a></p>`;
  function vChat() {
    if (!hilo.length) return `<p style="margin:0 0 4px;font-size:18px">Hola${cuenta()?.perfil.nombre ? ', ' + esc(cuenta().perfil.nombre.split(' ')[0]) : ''}. ¿En qué te ayudo?</p>${bLlamar('Hablar con el asistente')}
      <div class="asQ">${['¿Qué tengo hoy?', '¿A quién tengo pendiente de contestar?', 'Prepárame la próxima visita', 'Me dicen que es caro. ¿Qué contesto?'].map(q => `<button type="button" data-as="rapida">${q}</button>`).join('')}</div>${privado()}`;
    return hilo.map((m, i) => `<div class="asM ${m.de}${m.mal ? ' mal' : ''}">${esc(m.texto)}</div>${(m.acc || []).map((a, j) => vAcc(a, i, j)).join('')}`).join('') + (ocupado ? '<div class="asM ia">Pensando…</div>' : '<button type="button" class="btn" data-as="nueva">Empezar otra conversación</button>');
  }
  const TXT = {cita: a => ['Cita', `${fdia(a.fecha)} a las ${a.hora}`, 'Guardar cita'], proxima: a => ['Próxima acción', `${a.texto}${a.fecha ? ' · ' + fdia(a.fecha) : ''}`, 'Guardar'], nota: a => ['Nota', a.texto, 'Guardar nota'], dato: a => [CAMPO[a.campo][0], (saca(a.l, CAMPO[a.campo][1]) ? `${saca(a.l, CAMPO[a.campo][1])} → ` : '') + a.texto, 'Cambiar'], completar: () => ['Completar datos', 'Busco el teléfono, email, web y dirección que falten', 'Completar'], abrir: () => ['Ficha del cliente', '', 'Abrir ficha'], tarea: a => ['Tarea en tu agenda', `${a.texto} · ${fdia(a.fecha)}${a.hora ? ` de ${a.hora} a ${a.hasta}` : ''}`, 'Guardar tarea'], contar_visita: () => ['Contar la visita', '', 'Empezar']};
  function vAcc(a, i, j) {
    const [t, d, b] = a.txt ||= TXT[a.tipo](a);
    return `<div class="asA${a.hecho ? ' ok' : ''}">${a.l ? `<small>${esc(a.l.name)}</small>` : ''}<b>${esc(t)}</b>${d ? esc(d) : ''}${a.tipo === 'cita' && !a.hecho && A().ocupa(a.l, a.fecha, a.hora) ? '<small class="al">Ojo: ya tienes algo a esa hora</small>' : ''}${a.hecho ? `<small>${esc(a.hecho)}</small>` : `<div><button type="button" class="btn pri" data-as="acc" data-i="${i}" data-j="${j}">${b}</button>${a.tipo === 'abrir' ? '' : `<button type="button" class="btn" data-as="noacc" data-i="${i}" data-j="${j}">No</button>`}</div>`}</div>`;
  }
  // Solo se muestran propuestas completas y de clientes que existen
  function valida(acc) {
    const ls = leads();
    return (acc || []).slice(0, 5).map(a => ({...a, ...(a.campo === 'gasto_mensual' ? {texto: cifra(a.texto)} : {}), l: ls[a.cliente - 1] || null})).filter(a => TXT[a.tipo] && (a.l || ['tarea', 'contar_visita'].includes(a.tipo)) && (!a.fecha || esDia(a.fecha)) && (a.tipo !== 'cita' || (esDia(a.fecha) && esHora(a.hora))) && (!['nota', 'dato', 'proxima', 'tarea'].includes(a.tipo) || a.texto) && (a.tipo !== 'dato' || CAMPO[a.campo]) && (a.tipo !== 'tarea' || (esDia(a.fecha) && (!a.hora || (esHora(a.hora) && esHora(a.hasta) && a.hasta > a.hora)))));
  }
  async function enviar(texto, audio) {
    texto = (texto || '').trim(); if (ocupado || (!texto && !audio)) return;
    hilo.push({de: 'yo', texto: texto || 'Mensaje de voz'}); ocupado = true; pinta();
    const mio = hilo[hilo.length - 1], h = hilo;
    try {
      const men = hilo.filter(m => !m.mal && !(audio && m === mio)).map(m => ({de: m.de, texto: m.texto + (m.acc?.length ? `\n[Propuestas: ${m.acc.map(a => `${a.txt ? a.txt[0] : a.tipo} ${a.l?.name || ''}${a.hecho ? ' – ' + a.hecho : ''}`).join('; ')}]` : '')}));
      const ult = hilo.slice(-5).map(m => m.texto + ' ' + (m.acc || []).map(a => a.l?.name || '').join(' ')).join(' ');
      const d = await pide({tipo: 'chat', mensajes: men, contexto: contexto(ult, cli), ...(audio || {})});
      if (d.oido) mio.texto = d.oido;
      h.push({de: 'ia', texto: d.respuesta || '', acc: valida(d.acciones)});
    } catch (e) { h.push({de: 'ia', texto: e.message, mal: true}); if (e.cupo) window.ilGate?.('mejorar', e.message); }
    ocupado = false; if (modo === 'chat' && !ov.hidden) pinta();
  }
  async function hacer(a) {
    if (a.l && !leads().includes(a.l)) { a.hecho = 'Ese cliente ya no está'; return pinta(); }
    if (a.tipo === 'abrir') { cerrar(); return A().abrir(a.l); }
    if (a.tipo === 'contar_visita') { cli = a.l; res = null; modo = 'visita'; return pinta(); }
    if (['cita', 'tarea'].includes(a.tipo) && window.ilPlan?.() && !window.ilPlan().agenda) return window.ilGate('mejorar', 'La Agenda está en el plan Starter y superiores.');
    a.hecho = 'Guardado';
    if (a.tipo === 'cita') A().cita(a.l, a.fecha, a.hora);
    if (a.tipo === 'proxima') A().proxima(a.l, a.texto, a.fecha);
    if (a.tipo === 'nota') A().registrar(a.l, 'nota', '', a.texto);
    if (a.tipo === 'dato') A().dato(a.l, CAMPO[a.campo][1], a.texto);
    if (a.tipo === 'tarea') A().tarea(a.texto, a.fecha, a.hora, a.hasta);
    if (a.tipo === 'completar') { a.hecho = 'Buscando…'; pinta(); const r = await A().completar(a.l, t => { a.hecho = t; pinta(); }); if (!r) a.hecho = ''; }
    pinta();
  }

  // ---------- Contar una visita ----------
  function sugeridos() {
    const h = ymd(new Date()), q = norm(busca), ls = leads();
    if (q) return ls.filter(l => norm(l.name + ' ' + (l.addr || '') + ' ' + (l.contact?.name || '')).includes(q)).slice(0, 12);
    const con = ls.filter(l => l.visit && l.visit.date <= h && l.status !== 'visitada').sort((a, b) => (b.visit.date + b.visit.time).localeCompare(a.visit.date + a.visit.time));
    return [...new Set([...con, ...ls.filter(l => l.stage === 'Por visitar'), ...ls.filter(l => !['Importados', 'No interesado'].includes(l.stage))])].slice(0, 8);
  }
  const lista = () => sugeridos().map(l => `<button type="button" data-as="cli" data-n="${leads().indexOf(l)}">${esc(l.name)}<small>${esc([l.visit ? `Cita: ${fdia(l.visit.date)}, ${l.visit.time}` : l.stage, A().pueblo(l)].filter(Boolean).join(' · '))}</small></button>`).join('') || '<p class="asN">No encuentro ese cliente. Créalo antes en «Clientes».</p>';
  function vVisita() {
    if (!cli) return `<h3 style="margin-top:0">¿A quién has visitado?</h3><input type="search" id="asB" placeholder="Buscar cliente" aria-label="Buscar cliente" value="${esc(busca)}"><div class="asL" id="asL" style="margin-top:8px">${lista()}</div>`;
    return `<h3 style="margin-top:0">${esc(cli.name)}</h3><button type="button" class="btn" data-as="otro">Cambiar de cliente</button>
      <p class="asN">Cuéntalo como se lo contarías a un compañero: con quién has hablado, qué necesita, qué pegas ha puesto y en qué habéis quedado.</p>
      ${bLlamar('Contarlo hablando')}${voz() ? `<button type="button" class="btn pri wide" data-as="grabar" style="min-height:64px;font-size:18px"${ocupado ? ' disabled' : ''}>${ocupado ? 'Preparando la ficha…' : 'Grabar mi resumen'}</button><p class="asN">Habla tú, al salir. No grabes la conversación con el cliente.</p>` : ''}
      <label class="fld">${voz() ? 'O escríbelo' : 'Cómo ha ido'}<textarea id="asV" placeholder="Ej.: He hablado con Ana, la gerente. Le parece caro, pero quiere la propuesta el lunes…"></textarea></label>
      ${voz() ? '' : `<p class="asN">${ayudaVoz()}</p>`}
      <button type="button" class="btn pri wide" data-as="analizar" style="margin-top:10px"${ocupado ? ' disabled' : ''}>${ocupado ? 'Preparando la ficha…' : 'Preparar la ficha'}</button><p class="asE" id="asE" role="alert"></p>
      <p class="asN">${DEMO ? esc(resto()) : ''}</p>${privado()}`;
  }
  async function analizar(audio) {
    const texto = ($('asV')?.value || '').trim(); if (ocupado) return;
    if (!texto && !audio) { $('asE').textContent = 'Cuéntame primero cómo ha ido'; return; }
    const l = cli; borrador = texto; ocupado = true; pintaV();
    try {
      const d = await pide({tipo: 'visita', texto, contexto: (({clientes, ...x}) => x)(contexto('', l)), ...(audio || {})});
      const obj = (d.objeciones || []).filter(Boolean);
      res = {l, resultado: A().res.includes(d.resultado) ? d.resultado : 'Interesado', texto: [d.resumen, obj.length ? 'Objeciones: ' + obj.join('; ') + '.' : ''].filter(Boolean).join('\n'), interes: A().heat.indexOf(d.interes), siguiente: d.siguiente || '', fecha: esDia(d.siguiente_fecha) ? d.siguiente_fecha : '',
        cf: esDia(d.cita_fecha) && esHora(d.cita_hora) ? d.cita_fecha : '', ch: esDia(d.cita_fecha) && esHora(d.cita_hora) ? d.cita_hora : '', consejo: d.consejo || '', oido: d.oido || '',
        datos: (d.datos || []).map(x => x.campo === 'gasto_mensual' ? {...x, valor: cifra(x.valor)} : x).filter(x => CAMPO[x.campo] && x.valor && norm(saca(l, CAMPO[x.campo][1])) !== norm(x.valor)).map(x => ({...x, on: true}))};
      borrador = '';
      ocupado = false; if (modo === 'visita' && cli === l) pinta();
    } catch (e) { ocupado = false; if (modo !== 'visita') return; pintaV(); $('asE').textContent = e.message; if (e.cupo) window.ilGate?.('mejorar', e.message); }
  }
  let borrador = '';
  const pintaV = () => { pinta(); if ($('asV')) $('asV').value = borrador; };
  function vRes() {
    const op = (v, t, s) => `<option value="${esc(v)}"${s ? ' selected' : ''}>${esc(t)}</option>`;
    return `<h3 style="margin-top:0">${esc(res.l.name)}</h3><p class="asN">Revisa y cambia lo que haga falta. Aún no se ha guardado nada.</p>
      <div class="asP"><label class="fld">Resultado<select id="rvR">${A().res.map(x => op(x, x, x === res.resultado)).join('')}</select></label><label class="fld">Interés<select id="rvH">${op('', 'Sin cambios', res.interes < 0)}${A().heat.map((x, i) => op(i, x, i === res.interes)).join('')}</select></label></div>
      <label class="fld">Lo que queda en el historial<textarea id="rvT">${esc(res.texto)}</textarea></label>
      <div class="asP"><label class="fld">Siguiente paso<input type="text" id="rvN" value="${esc(res.siguiente)}"></label><label class="fld">Para el día<input type="date" id="rvF" value="${esc(res.fecha)}"></label></div>
      ${window.ilPlan?.() && !window.ilPlan().agenda ? '' : `<div class="asP"><label class="fld">Próxima cita (si la hay)<input type="date" id="rvCF" value="${esc(res.cf)}"></label><label class="fld">Hora<input type="time" id="rvCH" value="${esc(res.ch)}"></label></div>`}
      ${res.datos.length ? `<h3>Datos nuevos para la ficha</h3>${res.datos.map((x, i) => { const a = saca(res.l, CAMPO[x.campo][1]); return `<label class="asD"><input type="checkbox" data-rd="${i}" checked><span>${esc(CAMPO[x.campo][0])}: <b>${esc(x.valor)}</b>${a ? `<small>Ahora pone: ${esc(a)}</small>` : ''}</span></label>`; }).join('')}` : ''}
      ${res.consejo ? `<div class="asU"><b>Para la próxima vez</b><br>${esc(res.consejo)}</div>` : ''}
      <p class="asE" id="asE" role="alert"></p><button type="button" class="btn pri wide" data-as="guardar">Guardar en la ficha</button><button type="button" class="btn wide" data-as="descartar" style="margin-top:8px">Descartar</button>
      ${res.oido ? `<details class="asN" style="margin-top:14px"><summary style="min-height:44px">Ver lo que he entendido del audio</summary>${esc(res.oido)}</details>` : ''}`;
  }
  function guardar() {
    const l = res.l, cf = $('rvCF')?.value || '', ch = $('rvCH')?.value || '', t = $('rvT').value.trim();
    if (!leads().includes(l)) { $('asE').textContent = 'Ese cliente ya no está en tu cartera'; return; }
    if (!!cf !== !!ch) { $('asE').textContent = 'Para la próxima cita pon el día y la hora'; return; }
    if (cf && cf < ymd(new Date())) { $('asE').textContent = 'La próxima cita no puede ser en el pasado'; return; }
    document.querySelectorAll('[data-rd]').forEach(c => { if (c.checked) { const x = res.datos[+c.dataset.rd]; A().dato(l, CAMPO[x.campo][1], x.valor); } });
    if ($('rvH').value !== '') l.heat = +$('rvH').value;
    A().registrar(l, 'visita', $('rvR').value, t, $('rvN').value.trim(), $('rvF').value);
    if (cf) A().cita(l, cf, ch);
    res = null; cli = null; busca = ''; cerrar(); A().abrir(l); A().aviso('Visita guardada en la ficha');
  }

  // ---------- Micrófono ----------
  async function grabar(b) {
    if (rec) return rec.stop();
    if (DEMO) { const t = $(modo === 'chat' ? 'asT' : 'asV'); t.value = window.IL_DEMO_VOZ(modo, cli); t.focus(); A().aviso('En la demostración no se graba tu voz: te pongo un ejemplo'); return; }
    let flujo; try { flujo = await abreMic(true); } catch (e) { const x = $('asE'); return x ? (x.textContent = e.message) : A().aviso(e.message); }
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(m => MediaRecorder.isTypeSupported(m)) || '', r = new MediaRecorder(flujo, {...(mime ? {mimeType: mime} : {}), audioBitsPerSecond: 32000}), trozos = [], t0 = Date.now(), antes = b.textContent, suyo = modo;
    const reloj = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); b.textContent = `Parar ${Math.floor(s / 60)}:${pad(s % 60)}`; if (s >= MAX_SEG) r.stop(); }, 250);
    b.classList.add('asRec'); b.textContent = 'Parar 0:00';
    r.ondataavailable = e => e.data.size && trozos.push(e.data);
    r.onstop = async () => {
      clearInterval(reloj); flujo.getTracks().forEach(t => t.stop()); const tirar = rec.tirar; rec = null; b.classList.remove('asRec'); b.textContent = antes;
      const segundos = Math.round((Date.now() - t0) / 1000); if (tirar) return; if (segundos < 1) return A().aviso('Demasiado corto: pulsa, habla y vuelve a pulsar');
      const blob = new Blob(trozos, {type: r.mimeType || mime}), audio = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
      const a = {audio, mime: blob.type, segundos}; suyo === 'chat' ? enviar('', a) : analizar(a);
    };
    rec = {stop: () => r.state !== 'inactive' && r.stop()}; r.start(1000);
  }
  const suelta = () => { if (rec) { rec.tirar = true; rec.stop(); } };

  // ---------- Llamada hablada ----------
  // El móvil habla directamente con Gemini Live con un pase de un solo uso. Todo lo que se guarda pasa por aquí y exige un «sí» del comercial.
  const SI = /(^|[^a-zñ])(si|vale|ok|okay|venga|claro|correcto|perfecto|exacto|eso es|de acuerdo|guarda\w*|apunta\w*|hazlo|dale|adelante|genial|estupendo|por supuesto)([^a-zñ]|$)/;
  const NO = /(^|[^a-zñ])(no|espera|para|cambia\w*|mejor)([^a-zñ]|$)/;
  const VOCES = [['Kore', 'Mujer 1'], ['Aoede', 'Mujer 2'], ['Charon', 'Hombre 1'], ['Puck', 'Hombre 2']];
  const miVoz = () => { try { return localStorage.getItem('il-asvoz') || 'Kore'; } catch (e) { return 'Kore'; } };
  const WORKLET = `registerProcessor('il-mic', class extends AudioWorkletProcessor {
    constructor() { super(); this.r = sampleRate / 16000; this.pos = 0; this.sum = 0; this.n = 0; this.b = new Int16Array(1600); this.i = 0; }
    process(e) { const c = e[0][0]; if (!c) return true;
      for (let k = 0; k < c.length; k++) { this.sum += c[k]; this.n++; this.pos++; if (this.pos >= this.r) { this.pos -= this.r; const v = Math.max(-1, Math.min(1, this.sum / this.n)); this.b[this.i++] = v * 32767; this.sum = 0; this.n = 0; if (this.i === 1600) { this.port.postMessage(this.b.slice().buffer); this.i = 0; } } }
      return true; } });`;
  const b64 = buf => { const u = new Uint8Array(buf); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); };
  const manda = o => ll?.ws?.readyState === 1 && ll.ws.send(JSON.stringify(o));
  function estado(e) { if (!ll) return; ll.est = e; const x = $('llE'); if (x) { x.textContent = ll.mudo && e === 'oye' ? 'Micrófono apagado' : {con: 'Conectando…', oye: 'Te escucho', habla: 'Hablando…', fin: 'Llamada terminada'}[e]; $('llO').className = 'llO ' + (ll.mudo && e === 'oye' ? '' : e); } }
  function vLlamada() {
    ov.innerHTML = `<div class="asH"><div><h2>Asistente</h2><small id="llT">0:00</small></div><button type="button" class="asX" data-as="cerrar" aria-label="Cerrar">✕</button></div>
      <div class="asC" id="asC" style="display:flex;flex-direction:column"><div class="llO con" id="llO" aria-hidden="true"></div><p id="llE" role="status" style="text-align:center;font-size:20px;font-weight:700;margin:0 0 14px">Conectando…</p><div id="llX" style="flex:1"></div><div id="llG"></div></div>
      <div class="asF"><div class="asR" id="llB"><button type="button" class="btn" data-as="mudo" style="flex:1">Silenciar</button><button type="button" class="btn asRec" data-as="colgar" style="flex:1">Colgar</button></div></div>`;
  }
  const llSt = document.createElement('style'); llSt.textContent = `.llO{flex:none;width:96px;height:96px;border-radius:50%;margin:10px auto 14px;background:#1b3566;border:3px solid var(--line)}.llO.oye{border-color:var(--acc)}.llO.habla{background:var(--acc);border-color:var(--acc);animation:llp 1s ease-in-out infinite}.llO.con{opacity:.5}@keyframes llp{50%{transform:scale(1.12)}}@media (prefers-reduced-motion:reduce){.llO.habla{animation:none}}.llV{display:grid;grid-template-columns:1fr 1fr;gap:6px}.llV button[aria-pressed=true]{background:var(--acc);color:var(--acc-ink)}`; document.head.appendChild(llSt);
  function dicho(de, t) {
    if (!t || !ll) return; const u = [...ll.txt].reverse().find(m => m.de === de && !m.fin); // la transcripción llega a trozos y a veces tarde
    if (u) u.t += t; else ll.txt.push({de, t});
    const x = $('llX'); if (x) { x.innerHTML = ll.txt.slice(-6).map(m => `<div class="asM ${m.de}">${esc(m.t.trim())}</div>`).join(''); $('asC').scrollTop = 1e9; }
  }
  const apunta = (l, t) => { ll.hecho.push({l, t}); const g = $('llG'); if (g) g.innerHTML = ll.hecho.map(h => `<div class="asA ok"><small>${esc(h.l?.name || 'Agenda')}</small><b>Guardado</b>${esc(h.t)}</div>`).join(''); };
  // Solo se guarda si el asistente ha preguntado antes si lo guarda y lo último que ha dicho el comercial es que sí
  function confirmado() {
    const i = ll.txt.map(m => m.de).lastIndexOf('yo'); if (i < 1) return false;
    const t = norm(ll.txt[i].t), antes = norm(ll.txt.slice(0, i).reverse().find(m => m.de === 'ia')?.t);
    return /guard|apunt|anot|confirm|correcto|te parece/.test(antes) && SI.test(t) && !/no (lo |la |me )?(guard|apunt)/.test(t) && (!NO.test(t) || /^\W*(si|vale|perfecto)|guard|apunt/.test(t));
  }
  const PIDE = {ok: false, error: 'No se ha guardado. Antes resume lo que vas a guardar, pregunta «¿lo guardo?» y espera a que diga que sí.'};
  function herramienta(n, a = {}) {
    const ls = leads(), l = ls[a.cliente - 1] || null, agenda = !window.ilPlan?.() || window.ilPlan().agenda, hoy = ymd(new Date());
    if (n === 'colgar') { ll.adios = true; setTimeout(() => ll?.adios && despide(), 400); return {ok: true}; }
    if (n === 'ver_cliente') {
      const q = norm(a.nombre), p = q.split(/\s+/).filter(x => x.length > 2), c = ls.filter(x => norm(x.name).includes(q)), d = (c.length ? c : ls.filter(x => p.length && p.every(w => norm(x.name).includes(w)))).slice(0, 5);
      return !d.length ? {ok: false, error: 'No hay ningún cliente con ese nombre en su cartera'} : d.length > 1 ? {ok: true, varios: d.map(x => ({n: ls.indexOf(x) + 1, nombre: x.name, pueblo: A().pueblo(x)}))} : {ok: true, ficha: contexto('', d[0], false, true)};
    }
    if (!confirmado()) return PIDE;
    if (n === 'guardar_visita') {
      if (!l) return {ok: false, error: 'Falta saber qué cliente es'};
      if (!A().res.includes(a.resultado) || !a.resumen) return {ok: false, error: 'Falta el resultado o el resumen'};
      const cf = esDia(a.cita_fecha) && esHora(a.cita_hora) ? a.cita_fecha : ''; if (cf && cf < hoy) return {ok: false, error: 'La cita no puede ser en el pasado'};
      const mal = []; (a.datos || []).forEach(x => { const v = x.campo === 'gasto_mensual' ? cifra(x.valor) : x.valor; if (CAMPO[x.campo] && v) A().dato(l, CAMPO[x.campo][1], String(v)); });
      const h = A().heat.indexOf(a.interes); if (h >= 0) l.heat = h;
      A().registrar(l, 'visita', a.resultado, a.resumen, a.siguiente || '', esDia(a.siguiente_fecha) ? a.siguiente_fecha : '');
      if (cf && agenda) A().cita(l, cf, a.cita_hora); else if (a.cita_fecha) mal.push('la cita no se ha guardado: falta el día o la hora, o la Agenda no está en su plan');
      apunta(l, `Visita: ${a.resultado}${cf && agenda ? ` · cita ${fdia(cf)} a las ${a.cita_hora}` : ''}`); return {ok: true, ...(mal.length ? {aviso: mal.join('; ')} : {})};
    }
    if (n === 'guardar') {
      const v = valida([{...a, cliente: +a.cliente || 0, texto: a.texto || '', fecha: a.fecha || '', hora: a.hora || '', hasta: a.hasta || '', campo: a.campo || ''}])[0];
      if (!v) return {ok: false, error: 'Faltan datos: revisa el cliente, el día, la hora o el texto'};
      if (['cita', 'tarea'].includes(v.tipo) && !agenda) return {ok: false, error: 'La Agenda no está en su plan'};
      if (v.tipo === 'cita' && v.fecha < hoy) return {ok: false, error: 'La cita no puede ser en el pasado'};
      const t = TXT[v.tipo](v), ojo = v.tipo === 'cita' && A().ocupa(v.l, v.fecha, v.hora);
      if (v.tipo === 'cita') A().cita(v.l, v.fecha, v.hora); if (v.tipo === 'proxima') A().proxima(v.l, v.texto, v.fecha); if (v.tipo === 'nota') A().registrar(v.l, 'nota', '', v.texto);
      if (v.tipo === 'dato') A().dato(v.l, CAMPO[v.campo][1], v.texto); if (v.tipo === 'tarea') A().tarea(v.texto, v.fecha, v.hora, v.hasta);
      apunta(v.l, `${t[0]}: ${t[1]}`); return {ok: true, ...(ojo ? {aviso: 'Guardada, pero ya tenía otra cosa a esa hora: díselo'} : {})};
    }
    return {ok: false, error: 'No existe esa herramienta'};
  }
  function suena(d) {
    const r = atob(d), n = r.length >> 1, f = ll.ac.createBuffer(1, n || 1, 24000), c = f.getChannelData(0);
    for (let i = 0; i < n; i++) { const v = r.charCodeAt(2 * i) | r.charCodeAt(2 * i + 1) << 8; c[i] = (v > 32767 ? v - 65536 : v) / 32768; }
    const s = ll.ac.createBufferSource(); s.buffer = f; s.connect(ll.ac.destination); ll.cola = Math.max(ll.cola, ll.ac.currentTime + .05); s.start(ll.cola); ll.cola += f.duration; ll.src.add(s); ll.vivo = Date.now(); estado('habla');
    s.onended = () => { if (!ll) return; ll.src.delete(s); ll.vivo = Date.now(); if (!ll.src.size) { estado('oye'); if (ll.adios) despide(); } };
  }
  const calla = () => { ll.src.forEach(s => { s.onended = null; try { s.stop(); } catch (e) {} }); ll.src.clear(); ll.cola = 0; estado('oye'); };
  const despide = () => { if (ll && !ll.src.size) colgar(); };
  function cuentaUso(u) {
    const s = (d, m) => (d || []).filter(x => (x.modality === 'AUDIO') === m).reduce((a, x) => a + (x.tokenCount || 0), 0), p = u.promptTokensDetails, r = u.responseTokensDetails;
    ll.uso.audio_in += s(p, true); ll.uso.texto_in += p ? s(p, false) : u.promptTokenCount || 0; ll.uso.audio_out += r ? s(r, true) : u.responseTokenCount || 0; ll.uso.texto_out += s(r, false);
  }
  async function recibe(e) {
    const yo = ll; let m; try { m = JSON.parse(typeof e.data === 'string' ? e.data : await e.data.text()); } catch (x) { return; } if (ll !== yo || !ll) return;
    if (m.setupComplete) { ll.listo = true; ll.t0 = Date.now(); ll.vivo = Date.now(); estado('oye'); manda({realtimeInput: {text: ll.cli ? `(Empieza la llamada. Saluda en una frase y pregunta qué tal la visita a ${ll.cli.name}.)` : '(Empieza la llamada. Saluda por su nombre en una frase corta y pregunta en qué le ayudas.)'}}); return; }
    const s = m.serverContent;
    if (s) {
      if (s.interrupted) { calla(); ll.txt.forEach(x => x.fin = true); }
      if (s.inputTranscription?.text) { ll.adios = false; ll.vivo = Date.now(); dicho('yo', s.inputTranscription.text); }
      if (s.outputTranscription?.text) dicho('ia', s.outputTranscription.text);
      (s.modelTurn?.parts || []).forEach(p => p.inlineData?.data && suena(p.inlineData.data));
      if (s.turnComplete) ll.txt.forEach(x => x.fin = true);
    }
    if (m.toolCall) (async () => {
      const fs = m.toolCall.functionCalls || [];
      // el «sí» escrito puede llegar un instante después que la orden de guardar
      if (fs.some(f => /^guardar/.test(f.name))) for (let k = 0; k < 10 && ll === yo && !confirmado(); k++) await new Promise(ok => setTimeout(ok, 150));
      if (ll !== yo || yo.acabada) return;
      manda({toolResponse: {functionResponses: fs.map(f => { let r; try { r = herramienta(f.name, f.args); } catch (x) { console.error(x); r = {ok: false, error: 'No se ha podido'}; } return {id: f.id, name: f.name, response: r}; })}});
    })();
    if (m.usageMetadata) cuentaUso(m.usageMetadata);
  }
  async function llamar() {
    if (ll || ocupado) return; suelta();
    const yo = ll = {txt: [], hecho: [], src: new Set(), cola: 0, uso: {texto_in: 0, audio_in: 0, texto_out: 0, audio_out: 0}, cli: modo === 'visita' ? cli : null, est: 'con', vivo: Date.now()};
    vLlamada();
    try {
      // El audio se abre aquí, con el toque del usuario: si no, el iPhone no deja que suene
      ll.ac = new (window.AudioContext || window.webkitAudioContext)(); ll.ac.resume();
      const mic = await abreMic({echoCancellation: true, noiseSuppression: true, autoGainControl: true}); yo.mic = mic;
      if (ll !== yo) return yo.mic.getTracks().forEach(t => t.stop());
      const d = await pide({tipo: 'llamada', voz: miVoz(), contexto: contexto('', yo.cli, true)}); if (ll !== yo) return;
      const u = URL.createObjectURL(new Blob([WORKLET], {type: 'text/javascript'})); await yo.ac.audioWorklet.addModule(u); URL.revokeObjectURL(u); if (ll !== yo) return;
      const n = new AudioWorkletNode(yo.ac, 'il-mic'), z = yo.ac.createGain(); z.gain.value = 0; yo.ac.createMediaStreamSource(yo.mic).connect(n); n.connect(z).connect(yo.ac.destination);
      n.port.onmessage = e => { if (ll === yo && yo.listo && !yo.mudo) manda({realtimeInput: {audio: {data: b64(e.data), mimeType: 'audio/pcm;rate=16000'}}}); };
      const ws = yo.ws = new WebSocket(d.url); ws.onopen = () => ws.send(JSON.stringify({setup: d.setup})); ws.onmessage = e => { yo.fila = (yo.fila || Promise.resolve()).then(() => recibe(e)); };
      ws.onclose = e => { if (ll !== yo || yo.acabada) return; console.warn('llamada', e.code, e.reason); colgar(yo.listo ? (e.code === 1000 ? '' : 'Se ha cortado la llamada.') : `No se ha podido conectar${e.reason ? `: ${e.reason}` : ''}`); };
      try { yo.luz = await navigator.wakeLock?.request('screen'); } catch (e) {}
      yo.espera = setTimeout(() => ll === yo && !yo.listo && !yo.acabada && colgar('No se ha podido conectar. Prueba otra vez.'), 15000);
      yo.reloj = setInterval(() => {
        if (!yo.listo) return; const s = Math.floor((Date.now() - yo.t0) / 1000); if ($('llT')) $('llT').textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`;
        if (s >= d.max - 30 && !yo.aviso) { yo.aviso = true; manda({realtimeInput: {text: '(Quedan 30 segundos de llamada: cierra lo que falte y despídete.)'}}); }
        if (s >= d.max) colgar('La llamada ha llegado al máximo de 5 minutos.'); else if (Date.now() - yo.vivo > 45000) colgar('He colgado porque no se oía nada.');
      }, 500);
    } catch (e) { if (ll === yo) colgar(e.message); }
  }
  async function colgar(motivo = '') {
    const c = ll; if (!c || c.acabada) return; c.acabada = true; clearInterval(c.reloj); clearTimeout(c.espera);
    c.src.forEach(s => { s.onended = null; try { s.stop(); } catch (e) {} }); c.mic?.getTracks().forEach(t => t.stop()); try { c.ws?.close(); } catch (e) {} c.ac?.close().catch(() => {}); c.luz?.release?.().catch(() => {});
    const seg = c.listo ? Math.round((Date.now() - c.t0) / 1000) : 0;
    if (!ov.hidden) {
      estado('fin'); $('llB').innerHTML = '<button type="button" class="btn" data-as="volver" style="flex:1">Volver</button><button type="button" class="btn pri" data-as="otra" style="flex:1">Llamar otra vez</button>';
      $('llX').innerHTML = `${motivo ? `<p class="asE" role="alert">${esc(motivo)}</p>` : ''}${c.hecho.length ? '' : seg ? '<p class="asN">No se ha guardado nada en esta llamada.</p>' : ''}${c.hecho.filter((h, i) => h.l && c.hecho.findIndex(x => x.l === h.l) === i).map(h => `<button type="button" class="btn wide" data-as="ficha" data-n="${leads().indexOf(h.l)}" style="margin:0 0 8px">Ver la ficha de ${esc(h.l.name)}</button>`).join('')}
        ${c.txt.length ? `<details class="asN"><summary style="min-height:44px">Leer la conversación</summary>${c.txt.map(m => `<div class="asM ${m.de}">${esc(m.t.trim())}</div>`).join('')}</details>` : ''}
        <p class="asN" style="margin-top:14px">Voz del asistente</p><div class="llV">${VOCES.map(([v, n]) => `<button type="button" class="btn" data-as="voz" data-v="${v}" aria-pressed="${miVoz() === v}">${n}</button>`).join('')}</div><p class="asN" id="llC"></p>`;
    }
    if (seg) try { const r = await pide({tipo: 'llamada_fin', segundos: seg, uso: c.uso}); if ($('llC') && ll === c) $('llC').textContent = `Solo lo ves tú: ${Math.floor(seg / 60)}:${pad(seg % 60)} de llamada, unos ${(r.usd || 0).toFixed(3).replace('.', ',')} $.`; } catch (e) {}
  }

  // ---------- Abrir, cerrar y botones ----------
  async function abrir(o = {}) {
    modo = o.modo || 'chat'; if ('cliente' in o) { cli = o.cliente; res = null; borrador = ''; } ov.hidden = false; document.body.style.overflow = 'hidden'; pinta();
    if (!claves && !DEMO) { try { const {data} = await sb.functions.invoke('asistente', {method: 'GET'}); claves = data || {}; if (!ov.hidden && !ocupado && !res && !$('asT')?.value && !$('asV')?.value) pinta(); } catch (e) {} }
  }
  function cerrar() { suelta(); ov.hidden = true; if (ll) { colgar(); ll = null; } document.body.style.overflow = $('sheet')?.hidden === false ? 'hidden' : ''; }
  btn.addEventListener('click', () => abrir({cliente: null}));
  document.addEventListener('click', e => { if (e.target.closest('[data-asis]')) abrir({modo: 'visita', cliente: A().actual()}); });
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-as]'); if (!b) return; const a = b.dataset.as;
    if (a === 'llamar') return llamar();
    if (a === 'colgar') return colgar();
    if (a === 'otra') { ll = null; return llamar(); }
    if (a === 'mudo') { ll.mudo = !ll.mudo; b.textContent = ll.mudo ? 'Activar micrófono' : 'Silenciar'; return estado(ll.est); }
    if (a === 'voz') { try { localStorage.setItem('il-asvoz', b.dataset.v); } catch (e) {} ov.querySelectorAll('[data-as=voz]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    if (a === 'volver') { ll = null; return pinta(); }
    if (a === 'ficha') { const l = leads()[+b.dataset.n]; ll = null; cerrar(); return A().abrir(l); }
    if (a === 'cerrar') return cerrar();
    if (a === 'modo') { suelta(); modo = b.dataset.m; return pinta(); }
    if (a === 'rapida') return enviar(b.textContent);
    if (a === 'enviar') return enviar($('asT').value);
    if (a === 'nueva') { hilo = []; cli = null; return pinta(); }
    if (a === 'acc') return hacer(hilo[+b.dataset.i].acc[+b.dataset.j]);
    if (a === 'noacc') { hilo[+b.dataset.i].acc.splice(+b.dataset.j, 1); return pinta(); }
    if (a === 'grabar') return grabar(b);
    if (a === 'cli') { cli = leads()[+b.dataset.n]; borrador = ''; return pinta(); }
    if (a === 'otro') { suelta(); cli = null; return pinta(); }
    if (a === 'analizar') return analizar();
    if (a === 'guardar') return guardar();
    if (a === 'descartar') { res = null; return pinta(); }
  });
  ov.addEventListener('input', e => { if (e.target.id === 'asB') { busca = e.target.value; $('asL').innerHTML = lista(); } });
  ov.addEventListener('keydown', e => { if (e.target.id === 'asT' && e.key === 'Enter' && !e.shiftKey && matchMedia('(hover:hover)').matches) { e.preventDefault(); enviar(e.target.value); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.hidden) { e.stopImmediatePropagation(); cerrar(); } }, true);

  window.ilAsis = {
    ver: () => !!cuenta()?.asistente,
    iniciar(cliente, c) { sb = cliente; cuenta = c; btn.hidden = !this.ver(); document.body.style.paddingBottom = this.ver() ? '140px' : ''; sitio(); }
  };
})();
