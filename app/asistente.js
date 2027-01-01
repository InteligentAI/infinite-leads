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
  let sb = null, cuenta = () => null, claves = null, modo = 'chat', hilo = [], cli = null, res = null, ocupado = false, rec = null, busca = '';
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
  function contexto(texto, fijo) {
    const ls = leads(), hoy = new Date(), h = ymd(hoy), c = cuenta(), num = l => ls.indexOf(l) + 1, t = ' ' + norm(texto) + ' ';
    const corto = l => ({n: num(l), nombre: l.name, pueblo: A().pueblo(l), etapa: l.stage, ...(l.visit ? {cita: `${l.visit.date} ${l.visit.time}${l.status === 'visitada' ? ' (hecha)' : ''}`} : {}), ...(l.next?.text || l.next?.date ? {proxima: `${l.next.date || 'sin fecha'}: ${l.next.text || ''}`} : {}), ...(l.log.length ? {ultima: l.log[l.log.length - 1].date.split(' ')[0]} : {})});
    const nombrado = l => { const p = norm(l.name).split(/[^a-z0-9ñ]+/).filter(x => x.length > 3 && !/^(restaurante|hotel|bar|cafeteria|clinica|farmacia|taller|talleres|panaderia|peluqueria|ferreteria|asesoria|gimnasio|supermercado|inmobiliaria|dental|centro|grupo)$/.test(x)); return t.includes(norm(l.name)) || (p.length && p.every(x => t.includes(x))); };
    const ficha = l => ({n: num(l), nombre: l.name, sector: (l.sec || []).join(', '), direccion: l.addr, horario: A().horario(l), etapa: l.stage, interes: l.heat !== '' ? A().heat[+l.heat] : '', contacto: [l.contact?.name, l.contact?.role].filter(Boolean).join(', '), operador: l.provTel, luz_gas: l.provEnergy, gasto_mensual: l.spend, lineas_empleados: l.size, productos_interes: l.interest,
      proxima: l.next, cita: l.visit, notas: (l.notes || '').slice(0, 800), falta: [['teléfono', l.tel], ['email', l.mail], ['web', l.web], ['dirección', l.addr]].filter(x => !x[1]).map(x => x[0]), historial: l.log.filter(g => g.type !== 'estado').slice(-8).map(g => `${g.date} ${g.type}: ${g.result || ''} ${(g.text || '').slice(0, 400)}`)});
    const dias = [...Array(8)].map((_, i) => { const f = ymd(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i)), d = A().dia(f); return {fecha: f, dia: fdia(f), cuando: i === 0 ? 'hoy' : i === 1 ? 'mañana' : `dentro de ${i} días`, horario: d.trabaja, citas: d.citas.map(l => ({n: num(l), hora: l.visit.time, nombre: l.name, pueblo: A().pueblo(l), hecha: l.status === 'visitada'})), tareas: d.tareas}; });
    const peso = l => (l.visit && l.visit.date >= h ? 0 : l.next?.date ? 1 : ['Propuesta', 'Interesado'].includes(l.stage) ? 2 : l.stage === 'Por visitar' ? 3 : ['Importados', 'No interesado'].includes(l.stage) ? 5 : 4);
    const ya = h + ' ' + pad(hoy.getHours()) + ':' + pad(hoy.getMinutes()), sig = ls.filter(l => l.visit && l.status !== 'visitada' && `${l.visit.date} ${l.visit.time}` >= ya).sort((a, b) => (a.visit.date + a.visit.time).localeCompare(b.visit.date + b.visit.time))[0];
    const fichas = [...new Set([fijo, ...ls.filter(nombrado).slice(0, 3), sig].filter(Boolean))].slice(0, 4);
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
  const voz = () => DEMO || (claves?.voz && navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const ayudaVoz = () => voz() ? '' : 'Para dictar, usa el micrófono del teclado de tu móvil.';
  function pinta() {
    const esta = $('asC'), abajo = modo === 'chat';
    ov.innerHTML = `<div class="asH"><div><h2>Asistente</h2><small>${DEMO ? 'Demostración: respuestas de ejemplo' : esc(resto())}</small></div><button type="button" class="asX" data-as="cerrar" aria-label="Cerrar">✕</button></div>
      <div class="asT" role="group" aria-label="Qué quieres hacer"><button type="button" data-as="modo" data-m="chat" aria-pressed="${modo === 'chat'}">Preguntar</button><button type="button" data-as="modo" data-m="visita" aria-pressed="${modo === 'visita'}">Contar una visita</button></div>
      <div class="asC" id="asC" aria-live="polite">${modo === 'chat' ? vChat() : res ? vRes() : vVisita()}</div>
      ${modo === 'chat' ? `<div class="asF"><div class="asR"><textarea id="asT" rows="1" placeholder="Pregúntame algo…" aria-label="Tu pregunta"></textarea>${voz() ? `<button type="button" class="btn" data-as="grabar">Hablar</button>` : ''}<button type="button" class="btn pri" data-as="enviar">Enviar</button></div><small id="asS">${DEMO ? esc(resto()) : ayudaVoz()}</small></div>` : ''}`;
    if (esta || abajo) $('asC').scrollTop = abajo && hilo.length ? 1e9 : 0;
  }
  const privado = () => `<p class="asN">Para responderte, tu mensaje y los datos necesarios de tu agenda y tus clientes se procesan con inteligencia artificial. Puede equivocarse: revisa lo importante. <a href="${LEGAL}privacidad.html" target="_blank" rel="noopener">Privacidad</a></p>`;
  function vChat() {
    if (!hilo.length) return `<p style="margin:0 0 4px;font-size:18px">Hola${cuenta()?.perfil.nombre ? ', ' + esc(cuenta().perfil.nombre.split(' ')[0]) : ''}. ¿En qué te ayudo?</p>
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
      ${voz() ? `<button type="button" class="btn pri wide" data-as="grabar" style="min-height:64px;font-size:18px"${ocupado ? ' disabled' : ''}>${ocupado ? 'Preparando la ficha…' : 'Grabar mi resumen'}</button><p class="asN">Habla tú, al salir. No grabes la conversación con el cliente.</p>` : ''}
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
    let flujo; try { flujo = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (e) { return A().aviso('Da permiso al micrófono para poder dictar'); }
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

  // ---------- Abrir, cerrar y botones ----------
  async function abrir(o = {}) {
    modo = o.modo || 'chat'; if ('cliente' in o) { cli = o.cliente; res = null; borrador = ''; } ov.hidden = false; document.body.style.overflow = 'hidden'; pinta();
    if (!claves && !DEMO) { try { const {data} = await sb.functions.invoke('asistente', {method: 'GET'}); claves = data || {}; if (!ov.hidden && !ocupado && !res && !$('asT')?.value && !$('asV')?.value) pinta(); } catch (e) {} }
  }
  function cerrar() { suelta(); ov.hidden = true; document.body.style.overflow = $('sheet')?.hidden === false ? 'hidden' : ''; }
  btn.addEventListener('click', () => abrir({cliente: null}));
  document.addEventListener('click', e => { if (e.target.closest('[data-asis]')) abrir({modo: 'visita', cliente: A().actual()}); });
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-as]'); if (!b) return; const a = b.dataset.as;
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
