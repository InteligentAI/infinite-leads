/* Infinite Leads · Demostración: respuestas de ejemplo del asistente, hechas con reglas sencillas sobre los datos ficticios.
   En la app de verdad contesta una inteligencia artificial, que entiende cualquier pregunta. */
(function () {
  const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const larga = f => new Date(f + 'T12:00').toLocaleDateString('es-ES', {weekday: 'long', day: 'numeric', month: 'long'});
  const DS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  function fecha(t) {
    const h = new Date(), mas = n => ymd(new Date(h.getFullYear(), h.getMonth(), h.getDate() + n)); let m;
    if (/pasado manana/.test(t)) return mas(2); if (/(?<!por la |de la )manana/.test(t)) return mas(1); if (/\bhoy\b|esta tarde/.test(t)) return mas(0);
    for (let i = 0; i < 7; i++) if (new RegExp('\\b' + DS[i] + '\\b').test(t)) return mas(((i - h.getDay() + 7) % 7 || 7) + (/que viene no|dentro de dos/.test(t) ? 7 : 0));
    if ((m = t.match(/en (\d+|una|dos|tres|cuatro) semanas?/))) return mas(7 * ({una: 1, dos: 2, tres: 3, cuatro: 4}[m[1]] || +m[1]));
    return /semana que viene|proxima semana/.test(t) ? mas((8 - (h.getDay() || 7)) || 7) : '';
  }
  function hora(t) { const m = t.match(/(?:a las?|sobre las?) (\d{1,2})(?:[:.](\d{2})| y (media|cuarto))?/) || t.match(/\b(\d{1,2}):(\d{2})\b/); if (!m) return ''; let h = +m[1]; if (h < 8 || (/de la tarde/.test(t) && h < 12)) h += 12; return h < 24 ? `${pad(h)}:${m[2] || {media: '30', cuarto: '15'}[m[3]] || '00'}` : ''; }
  const acc = (tipo, x) => ({tipo, cliente: 0, fecha: '', hora: '', hasta: '', texto: '', campo: '', ...x});
  const CONSEJO = [
    [/car[oa]|precio|barat|descuento|presupuesto alto/, 'No defiendas el precio todavía. Averigua primero con qué lo compara:\n\n«Lo entiendo. ¿Caro comparado con lo que paga ahora o con lo que esperaba?»\n\n- Si es con lo de ahora, compara lo mismo con lo mismo: qué incluye cada uno y qué le cuesta cada problema que tiene hoy.\n- Si es con lo que esperaba, pregunta qué parte no necesita y ajusta la propuesta.\n\nBaja el precio solo a cambio de algo: más plazo, más servicios o decidirlo hoy.'],
    [/pensar|pienso|piense/, '«Me lo tengo que pensar» suele esconder una duda concreta. Ayúdale a decirla:\n\n«Claro. Para que lo piense con todo delante, ¿qué es lo que menos le convence: el precio, el momento o si va a funcionar?»\n\nResuelve esa duda y cierra siempre con día y hora para volver a hablar.'],
    [/ya (tengo|tiene|trabaj)|proveedor|contento|competencia/, 'No critiques a su proveedor. Busca el hueco:\n\n«Me alegro de que le vaya bien. Si pudiera mejorar una sola cosa de cómo trabajan, ¿cuál sería?»\n\nSi te la dice, ya tienes motivo para una propuesta. Si no, pregunta cuándo vence su contrato y deja la fecha apuntada.'],
    [/permanencia|contrato/, 'Pide la fecha exacta del fin de contrato y trabaja hacia atrás:\n\n«¿Le parece que lo preparemos con tiempo y lo revisamos un mes antes de que venza?»\n\nApúntalo como próxima acción para que no se pierda.'],
    [/correo|email|mandame|enviame|informacion/, 'Cuando piden «mándame información», acepta y consigue una cita:\n\n«Se la envío hoy. Para mandarle solo lo que le sirve, ¿qué es lo que más le preocupa ahora? Y lo vemos el jueves cinco minutos, ¿le va bien a las 10?»'],
    [/cerrar|cierre|firm/, 'Para cerrar, resume y propone el siguiente paso con naturalidad:\n\n«Entonces quedamos en esto: le resuelve lo de las incidencias y entra en el presupuesto. ¿Lo dejamos firmado hoy y empezamos el lunes?»\n\nDespués, calla y espera la respuesta.'],
    [/objecion|truco|consejo|frio|entrar|presentar/, 'Un comienzo que funciona en puerta fría, en menos de veinte segundos:\n\n«Hola, soy Laura. Trabajo con negocios de esta calle y quería hacerle una sola pregunta: ¿quién lleva aquí este tema?»\n\nPregunta antes de explicar. Si no está quien decide, sal con su nombre y una hora para volver.']];
  function chat(b) {
    const c = b.contexto, t = norm(b.mensajes[b.mensajes.length - 1].texto), ayer = norm(b.mensajes.map(m => m.texto).join(' ')), F = c.fichas || [], hoy = c.agenda[0];
    const sig = c.agenda.flatMap(d => d.citas.filter(x => !x.hecha && (d.fecha !== hoy.fecha || x.hora >= c.hoy.slice(-5))).map(x => ({...x, fecha: d.fecha})))[0];
    const nombrado = F.find(f => t.includes(norm(f.nombre)) || norm(f.nombre).split(/[^a-z0-9ñ]+/).some(p => p.length > 4 && t.includes(p))), f = nombrado || (b.mensajes.length > 1 ? F.find(x => ayer.includes(norm(x.nombre))) : null);
    const r = (respuesta, acciones = []) => ({respuesta, acciones}), fe = fecha(t), ho = hora(t);
    if (/prepar/.test(t) && /visita|reunion|cita|cliente/.test(t) || (/prepar/.test(t) && nombrado)) {
      const x = nombrado || (sig && F.find(y => y.n === sig.n)); if (!x) return r('No tienes ninguna visita pendiente en los próximos días. Dime el nombre de un cliente y te la preparo.');
      const u = x.historial[x.historial.length - 1];
      return r([`${x.nombre}${sig && sig.n === x.n ? `, ${larga(sig.fecha)} a las ${sig.hora}` : ''}.`, '', `- Situación: está en «${x.etapa}»${x.interes ? `, interés ${x.interes.toLowerCase()}` : ''}.`, !x.contacto ? null : `- Pregunta por ${x.contacto}.`, !x.productos_interes ? null : `- Le interesa: ${x.productos_interes}.`, !x.notas ? null : `- A tener en cuenta: ${x.notas}`, !u ? null : `- Lo último: ${u}`, '', x.etapa === 'Por visitar' || x.etapa === 'Cita' ? 'Para empezar: «¿Cómo lo están llevando ahora y qué es lo que más guerra les da?»' : 'Para empezar: «La última vez me comentó lo que le preocupaba. ¿Ha cambiado algo desde entonces?»', 'Sal con un siguiente paso y una fecha.'].filter(s => s != null).join('\n'), [acc('abrir', {cliente: x.n})]);
    }
    if (/complet|busca(me)? (el|los|su) (telefono|email|correo|dato)/.test(t)) return f ? r(f.falta.length ? `A ${f.nombre} le falta: ${f.falta.join(', ')}. Lo busco si me lo confirmas.` : `${f.nombre} ya tiene todos sus datos.`, f.falta.length ? [acc('completar', {cliente: f.n})] : []) : r('¿De qué cliente? Dime su nombre y busco lo que le falte.');
    if (/\b(nota|anota|apunta que)\b/.test(t) && f) return r(`Te dejo preparada la nota para ${f.nombre}.`, [acc('nota', {cliente: f.n, texto: b.mensajes[b.mensajes.length - 1].texto.replace(/^.*?(?:nota|que)\s*:?\s*/i, '').replace(/^./, x => x.toUpperCase())})]);
    if (/\b(cita|agendame|ponme|quedar|quedado)\b/.test(t) && !/que (citas|tengo)/.test(t)) {
      if (!f) return r('¿Con qué cliente? Dime su nombre, el día y la hora, y te dejo la cita preparada.');
      const d = fe && ho ? {fecha: fe, hora: ho} : c.huecos_libres.map(x => ({fecha: x.slice(0, 10), hora: x.slice(11)})).find(x => !fe || x.fecha === fe);
      return d ? r(fe && ho ? `Te dejo preparada la cita con ${f.nombre}.` : `Este es tu primer hueco libre${fe ? ' ese día' : ''} para ${f.nombre}.`, [acc('cita', {cliente: f.n, ...d})]) : r('Ese día no te quedan huecos libres en tus horarios. ¿Miramos otro?');
    }
    if (/recuerda|recordar|llamar a|proxima accion/.test(t) && f) return r(`Te lo dejo como próxima acción de ${f.nombre}.`, [acc('proxima', {cliente: f.n, texto: /llam/.test(t) ? 'Llamar' : 'Hacer seguimiento', fecha: fe || c.agenda[1].fecha})]);
    if (/como ha ido|contar(te)? (una|la)|vengo de|he (estado|visitado)|acabo de/.test(t)) return r('Cuéntamela y te preparo la ficha.', [acc('contar_visita', {cliente: f ? f.n : 0})]);
    if (/pendiente|seguimiento|contestar|propuesta|a quien|olvid/.test(t)) {
      const h = hoy.fecha, p = c.clientes.filter(x => (x.proxima && x.proxima.slice(0, 10) <= h && /^\d/.test(x.proxima)) || x.etapa === 'Propuesta').sort((a, z) => (a.proxima || '9').localeCompare(z.proxima || '9')).slice(0, 5);
      return p.length ? r('Empieza por estos:\n\n' + p.map(x => `- ${x.nombre}${x.pueblo ? ` (${x.pueblo})` : ''}: ${x.proxima ? x.proxima.replace(/^\S+: /, '').replace(/^./, y => y.toLowerCase()) || 'seguimiento' : 'espera respuesta a la propuesta'}${/^\d/.test(x.proxima || '') && x.proxima.slice(0, 10) < h ? ', con retraso' : ''}.`).join('\n'), [acc('abrir', {cliente: p[0].n})]) : r('No tienes seguimientos atrasados ni propuestas esperando respuesta.');
    }
    const con = CONSEJO.find(x => x[0].test(t)); if (con && !/agenda|que tengo/.test(t)) return r(con[1]);
    if (/hoy|manana|agenda|semana|que tengo|citas|visitas/.test(t) || fe) {
      if (/semana/.test(t)) { const d = c.agenda.slice(0, 7).filter(x => x.citas.length || x.tareas.length); return r(d.length ? 'Tu semana:\n\n' + d.map(x => `- ${x.dia[0].toUpperCase() + x.dia.slice(1)}: ${x.citas.length ? `${x.citas.length} ${x.citas.length === 1 ? 'visita' : 'visitas'}, la primera a las ${x.citas[0].hora}` : 'sin visitas'}${x.tareas.length ? `, y ${x.tareas.map(y => y.titulo.toLowerCase()).join(', ')}` : ''}.`).join('\n') : 'No tienes nada en los próximos siete días.'); }
      const d = c.agenda.find(x => x.fecha === (fe || hoy.fecha)) || hoy, es = d === hoy ? 'hoy' : 'el ' + d.dia;
      const it = [...d.citas.map(x => [x.hora, `${x.nombre}${x.pueblo ? `, ${x.pueblo}` : ''}${x.hecha ? ' (hecha)' : ''}`]), ...d.tareas.map(x => [x.de, x.titulo])].sort((a, z) => (a[0] || '').localeCompare(z[0] || ''));
      const hu = c.huecos_libres.filter(x => x.startsWith(d.fecha)).map(x => x.slice(11));
      if (!it.length) { const n = c.agenda.find(x => x.fecha > d.fecha && x.citas.length); return r(`No tienes nada ${d === hoy ? 'hoy' : es}.${n ? ` Lo siguiente es el ${n.dia}: ${n.citas.map(x => `${x.hora} ${x.nombre}`).join(', ')}.` : ''}`); }
      return r(`Esto es lo que tienes ${es}:\n\n${it.map(x => `- ${x[0] || 'Todo el día'} ${x[1]}`).join('\n')}${hu.length ? `\n\nTe queda libre a las ${hu.slice(0, 3).join(', ')}.` : ''}`, d.citas.find(x => !x.hecha) ? [acc('abrir', {cliente: d.citas.find(x => !x.hecha).n})] : []);
    }
    return r('En esta demostración solo tengo respuestas de ejemplo. Prueba con «¿Qué tengo mañana?», «Prepárame la próxima visita», «Me dicen que se lo tienen que pensar» o «Ponme una cita con» y el nombre de un cliente.\n\nEn la app de verdad puedes preguntarme con tus palabras.');
  }
  const PEGAS = [[/car[oa]\b|precio|presupuesto/, 'el precio'], [/permanencia/, 'la permanencia'], [/soci[oa]|su mujer|su marido|herman[oa]/, 'tiene que consultarlo con otra persona'], [/pensar/, 'quiere pensarlo'], [/contrato|vence/, 'tiene contrato en vigor'], [/ya (tiene|trabaja)|proveedor/, 'ya trabaja con otro proveedor'], [/obra|corte|instala/, 'le preocupa la instalación']];
  function visita(b) {
    const o = b.texto.trim(), t = norm(o), f = b.contexto.fichas[0] || {}, datos = [], frases = o.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || [o];
    const resultado = /no estaba|cerrado|no habia nadie/.test(t) ? 'No estaba' : /no (le|les) interesa|no quiere|no esta interesad/.test(t) ? 'No interesado' : /propuesta|presupuesto|oferta/.test(t) ? 'Pide propuesta' : /interesad|le gusta|le encaja|le ha gustado/.test(t) ? 'Interesado' : 'Volver a visitar';
    const ob = PEGAS.filter(x => x[0].test(t)).map(x => x[1]).slice(0, 3);
    const p = o.match(/(?:con|a|es|llama) ([A-ZÁÉÍÓÚ][a-záéíóúñ]+(?: [A-ZÁÉÍÓÚ][a-záéíóúñ]+)?)(?:,? (?:que es )?(?:la|el) (gerente|dueñ[oa]|encargad[oa]|propietari[oa]|directora?|responsable|administrador[a]?))?/);
    if (p) { datos.push({campo: 'contacto', valor: p[1]}); if (p[2]) datos.push({campo: 'cargo', valor: p[2][0].toUpperCase() + p[2].slice(1)}); }
    const m = o.match(/[67]\d{2}[ .]?\d{2,3}[ .]?\d{2,3}[ .]?\d{0,2}/), em = o.match(/[\w.+-]+@[\w-]+\.[\w.]+\w/); if (m && m[0].replace(/\D/g, '').length === 9) datos.push({campo: 'movil', valor: m[0].replace(/\D+$/, '')}); if (em) datos.push({campo: 'email_contacto', valor: em[0]});
    const fe = fecha(t), ho = hora(t), hayCita = fe && ho;
    return {resumen: frases.map(x => x.trim()).filter(Boolean).map(x => x[0].toUpperCase() + x.slice(1) + (/[.!?]$/.test(x) ? '' : '.')).join(' ').slice(0, 900), resultado, interes: resultado === 'No interesado' ? 'Frío' : /muy interesad|le urge|cuanto antes/.test(t) || resultado === 'Pide propuesta' ? 'Caliente' : resultado === 'Interesado' ? 'Templado' : '', objeciones: ob,
      siguiente: resultado === 'Pide propuesta' ? 'Preparar y enviar la propuesta' : resultado === 'No interesado' ? '' : resultado === 'No estaba' ? 'Volver a pasar' : 'Volver a hablar con ' + (p ? p[1] : 'el cliente'), siguiente_fecha: resultado === 'No interesado' ? '' : fe || ymd(new Date(Date.now() + 3 * 864e5)), cita_fecha: hayCita ? fe : '', cita_hora: hayCita ? ho : '', datos,
      consejo: ob[0] === 'el precio' ? 'Lleva la comparación con lo que paga hoy, partida por partida, y empieza por el problema que más le molesta, no por el precio.' : resultado === 'No estaba' ? 'Llama antes de volver y pregunta a qué hora suele estar quien decide.' : resultado === 'No interesado' ? 'Apunta cuándo vence lo que tiene ahora y vuelve a llamarle un mes antes.' : 'Empieza recordándole lo que te contó en esta visita: notará que le escuchaste.'};
  }
  window.IL_DEMO_IA = b => b.tipo === 'visita' ? visita(b) : chat(b);
  window.IL_DEMO_VOZ = (modo, l) => modo === 'chat' ? '¿Qué tengo mañana?' : 'He hablado con Ana Ferrer, la gerente. Están contentos con el servicio que tienen, pero les parece caro y nadie les coge el teléfono cuando hay un problema. Me ha pedido una propuesta para el lunes. Su móvil es el 600 000 199.';
})();
