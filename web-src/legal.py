"""Textos legales de Infinite Leads (aviso legal, privacidad, condiciones y cookies).
Los genera build.py en /legal/. Los datos del titular salen de web-src/config.json.
Son una base razonable para empezar; conviene que los revise un abogado antes de cobrar."""

def _c(cfg):
    mail = cfg.get("contact_email") or ""
    contacto = f'<a href="mailto:{mail}">{mail}</a>' if mail else "el correo de contacto indicado en esta web"
    return cfg.get("titular", ""), cfg.get("nif", ""), cfg.get("domicilio", ""), contacto


def paginas(cfg, fecha):
    t, nif, dom, contacto = _c(cfg)
    ident = f"<p><b>Titular:</b> {t}<br><b>NIF:</b> {nif}<br><b>Domicilio:</b> {dom}<br><b>Contacto:</b> {contacto}</p>"
    return {
"aviso-legal": ("Aviso legal", f"""
<p>En cumplimiento de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico (LSSI-CE), se informa de los datos del titular de este sitio web y de la aplicación Infinite Leads:</p>
{ident}
<h2>Objeto</h2><p>Este sitio web informa sobre Infinite Leads, una aplicación web para comerciales que permite encontrar empresas por ubicación y sector, planificar rutas de visitas, gestionar una agenda y una cartera de clientes, y contratar planes de pago.</p>
<h2>Condiciones de uso del sitio</h2><p>El acceso al sitio es gratuito. Quien lo usa se compromete a hacerlo de forma lícita, sin dañar el sitio ni a terceros. El uso de la aplicación se rige además por las <a href="condiciones.html">condiciones de uso</a>.</p>
<h2>Propiedad intelectual</h2><p>Los textos, diseños, logotipos y el código de la web y de la aplicación pertenecen a su titular o se usan con licencia. Los datos de empresas mostrados proceden de fuentes públicas como OpenStreetMap (© colaboradores de OpenStreetMap, licencia ODbL) y Overture Maps Foundation (datos de Meta, BrightQuery, Microsoft y otros, licencia CDLA Permissive 2.0; AllThePlaces, CC0; y Foursquare Open Source Places, Copyright 2024 Foursquare Labs, Inc., licencia Apache 2.0), seleccionados y resumidos por nosotros. Pueden contener errores o estar desactualizados. Si es tu negocio y quieres corregirlo o que no aparezca, escríbenos a info@infiniteleads.es.</p>
<h2>Responsabilidad</h2><p>El titular no responde de la exactitud de los datos de terceros (direcciones, teléfonos u horarios de empresas) ni de los daños derivados de un uso indebido de la web. Los enlaces a sitios de terceros se ofrecen solo como referencia.</p>
<h2>Legislación aplicable</h2><p>Este aviso se rige por la legislación española.</p>"""),

"privacidad": ("Política de privacidad", f"""
<h2>Responsable del tratamiento</h2>{ident}
<h2>Qué datos tratamos</h2><ul>
<li><b>Datos de tu cuenta:</b> nombre, correo, contraseña (cifrada), y si nos los das, empresa, teléfono y sector.</li>
<li><b>Datos de uso:</b> plan contratado, número de búsquedas y de empresas nuevas vistas cada mes, fechas de alta y de último acceso.</li>
<li><b>Datos que guardas en la app:</b> tus clientes, notas, agenda, rutas y ajustes, para que puedas usarlos desde cualquier dispositivo.</li>
<li><b>Datos de pago:</b> los gestiona Stripe. Nosotros no vemos ni guardamos el número de tu tarjeta; solo el estado de tu suscripción y tus facturas.</li>
<li>Si te apuntas a una lista de espera o nos escribes, los datos que nos facilites.</li></ul>
<h2>Para qué los usamos y con qué base legal</h2><ul>
<li>Prestarte el servicio, gestionar tu cuenta, tu plan y tus pagos: <b>ejecución del contrato</b>.</li>
<li>Emitir facturas y cumplir obligaciones fiscales: <b>obligación legal</b>.</li>
<li>Avisarte de cambios importantes del servicio y de la lista de espera: <b>interés legítimo</b> o tu <b>consentimiento</b>.</li>
<li>Enviarte por correo consejos de venta, novedades y ofertas de Infinite Leads (boletín), solo si lo aceptas: tu <b>consentimiento</b>. Es opcional y puedes retirarlo cuando quieras desde el enlace de baja de cada correo o en «Mi cuenta».</li>
<li>Seguridad y prevención de abusos: <b>interés legítimo</b>.</li></ul>
<h2>Datos de tus propios clientes</h2><p>Los datos de empresas y contactos que guardas en la app los decides tú. Para esos datos tú eres el responsable y nosotros actuamos como encargado del tratamiento: solo los guardamos para que tú los uses, no los vendemos ni los usamos para otra cosa, y el administrador del servicio no tiene acceso a ellos desde su panel. Tú debes asegurarte de que puedes tratarlos y de respetar la normativa de comunicaciones comerciales (por ejemplo, la Lista Robinson y las reglas sobre llamadas comerciales).</p>
<h2>Asistente personal con inteligencia artificial</h2><p>Si usas el asistente, le enviamos lo que escribes o dictas y los datos necesarios para responderte: tu agenda de los próximos días, el nombre, el pueblo y la etapa de tus clientes, y la ficha de aquellos por los que preguntas. No enviamos los teléfonos ni los correos guardados en sus fichas, salvo que los escribas o dictes tú o estén en tus notas. Nosotros no guardamos el audio. Las respuestas pueden contener errores y ningún cambio se guarda sin que lo confirmes. No dictes datos de salud u otros datos sensibles de nadie, ni grabes a tus clientes. Si no lo usas, no se envía nada.</p>
<h2>Si formas parte de un equipo</h2><p>Si aceptas la invitación de un equipo (plan Team), la persona responsable de ese equipo puede ver tus clientes, citas, notas e historial, y tu nombre, correo, teléfono y último acceso, mientras sigas en él. Tus compañeros solo ven tu nombre y qué empresas llevas ya. Te lo explicamos antes de aceptar y puedes salir cuando quieras.</p>
<h2>Quién más trata los datos (encargados)</h2><ul>
<li><b>Supabase</b> (base de datos y cuentas de usuario).</li>
<li><b>Stripe</b> (pagos y facturación).</li>
<li><b>GitHub</b> (alojamiento de la web).</li>
<li><b>OpenStreetMap / Overpass</b> (búsqueda de empresas y mapas) y <b>GitHub</b> (descarga de los datos abiertos de empresas de Overture Maps).</li>
<li><b>Anthropic</b> (asistente personal) y <b>OpenAI</b> (pasar tu voz a texto), solo si usas el asistente.</li></ul>
<p>Algunos de estos proveedores pueden tratar datos fuera del Espacio Económico Europeo con las garantías previstas en el RGPD (como cláusulas contractuales tipo o el Marco de Privacidad de Datos UE‑EE. UU.).</p>
<h2>Cuánto tiempo los guardamos</h2><p>Mientras tengas la cuenta. Si la borras, eliminamos tus datos en un plazo razonable, salvo los que debamos conservar por ley (por ejemplo, las facturas).</p>
<h2>Tus derechos</h2><p>Puedes pedir acceso, rectificación, supresión, oposición, limitación y portabilidad de tus datos escribiendo a {contacto}. Si crees que no hemos atendido bien tu solicitud, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es" rel="noopener">www.aepd.es</a>).</p>"""),

"condiciones": ("Condiciones de uso y contratación", f"""
{ident}
<h2>1. El servicio</h2><p>Infinite Leads es una aplicación web para comerciales: búsqueda de empresas por ubicación y sector, rutas de visitas, agenda y gestión de clientes. Las funciones de cada plan y sus límites se describen en la <a href="../index.html#precios">página de precios</a>. Las funciones marcadas como «próximamente» no forman parte de lo contratado hasta que estén disponibles.</p>
<h2>2. Cuenta</h2><p>Para usar la app necesitas una cuenta con datos verdaderos. Eres responsable de guardar tu contraseña. Podemos suspender cuentas que incumplan estas condiciones.</p>
<h2>3. Planes, precios y pago</h2><ul>
<li>El plan Gratis no tiene coste y tiene límites de uso.</li>
<li>Los planes de pago se cobran por adelantado cada mes con tarjeta a través de Stripe. Los precios publicados no incluyen IVA, que se añade en el momento del pago.</li>
<li>La suscripción se renueva automáticamente cada mes hasta que la canceles.</li>
<li>Puedes cambiar de plan cuando quieras desde «Mi cuenta». Los cambios se prorratean automáticamente.</li>
<li>Si un pago falla, intentaremos cobrarlo de nuevo; si no se consigue, la cuenta pasará al plan Gratis.</li></ul>
<h2>4. Cancelación y desistimiento</h2><p>No hay permanencia. Puedes cancelar en cualquier momento desde «Mi cuenta» → «Facturas, tarjeta o darme de baja»; seguirás teniendo tu plan hasta el final del periodo ya pagado y después pasarás al plan Gratis. El servicio está dirigido a profesionales. Si contratas como consumidor, tienes derecho a desistir en 14 días naturales desde la contratación; si empiezas a usar el servicio de pago dentro de ese plazo, aceptas que se te cobre la parte proporcional del servicio ya prestado.</p>
<h2>5. Uso aceptable</h2><p>Te comprometes a usar la app de forma lícita y, en especial, a respetar la normativa de protección de datos y de comunicaciones comerciales (llamadas, correos y mensajes a empresas o particulares). Los datos de empresas proceden de fuentes de terceros y pueden contener errores.</p>
<h2>6. Disponibilidad y responsabilidad</h2><p>Trabajamos para que el servicio esté disponible y tus datos seguros, pero no podemos garantizar que funcione sin interrupciones. No respondemos de ventas o beneficios no obtenidos ni de los datos de terceros mostrados. Te recomendamos descargar copias de seguridad de tus datos de vez en cuando.</p>
<h2>7. Cambios</h2><p>Podemos modificar estas condiciones o los precios avisándote con antelación. Si no estás de acuerdo, puedes cancelar antes de que se apliquen.</p>
<h2>8. Ley aplicable</h2><p>Estas condiciones se rigen por la legislación española.</p>"""),

"cookies": ("Política de cookies", f"""
<p>Esta web y la aplicación no usan cookies publicitarias ni de análisis.</p>
<p>Solo se usa almacenamiento técnico del navegador, necesario para que el servicio funcione:</p><ul>
<li><b>Sesión de tu cuenta</b> (Supabase): para que no tengas que entrar cada vez.</li>
<li><b>Datos de la app</b> (almacenamiento local): tus clientes, rutas y ajustes en tu dispositivo.</li>
<li><b>Pago</b> (Stripe): solo en la página de pago, para procesarlo de forma segura.</li></ul>
<p>Al ser imprescindibles, no requieren consentimiento. Puedes borrarlos desde los ajustes de tu navegador, aunque entonces tendrás que volver a entrar.</p>
<p>Titular: {t} · NIF {nif}.</p>"""),
    }
