# Guía para escribir una entrada nueva del blog de Infinite Leads

Esta guía la sigue la tarea programada que publica una entrada cada 3 días. Mantén siempre el mismo estilo que las entradas que ya hay en `web-src/posts/`.

## Pasos

1. Lee `web-src/TEMAS.md` y elige **el primer tema sin marcar** (`- [ ]`). Si no queda ninguno, inventa uno nuevo de la misma línea (ventas, comerciales de calle, aumentar ventas, rentabilidad, ahorrar tiempo, organización) que no repita ningún tema ya publicado.
2. Lee 2 o 3 entradas de `web-src/posts/` para copiar el tono, la estructura y el formato.
3. Escribe la entrada nueva en `web-src/posts/NN-slug-corto.md` (NN = siguiente número).
4. Marca el tema como hecho en `TEMAS.md` (`- [x]` y añade la fecha y el slug).
5. Desde la raíz del repositorio: `python3 web-src/build.py`, después `python3 web-src/covers.py` (portada de la entrada nueva). Vuelve a ejecutar `build.py`.
6. Comprueba: que `build.py` dice «portadas que faltan: ninguna», que existe `blog/<slug>.html` y que la entrada aparece la primera en `blog/index.html`.
7. `git add -A && git commit -m "Blog: <título>" && git push`.

## Formato del archivo

```
---
slug: palabras-clave-separadas-por-guiones
order: 11
date: AAAA-MM-DD   (la fecha de hoy)
cat: la que pone entre corchetes en TEMAS.md. Solo valen: Venta en la calle · Técnicas de venta · Prospección · Motivación y hábitos · Historias reales · Organización y rutas · Rentabilidad · Clientes y renovaciones · IA y herramientas · Agenda
title: Título largo y atractivo con la palabra clave principal (60-75 caracteres)
short: Título corto para menús (3-6 palabras)
seo: Título para Google con la palabra clave al principio (máx. 60 caracteres)
desc: Meta descripción con la palabra clave y un beneficio claro (120-155 caracteres)
kw: palabra clave principal, 3-4 variantes y búsquedas relacionadas
alt: Descripción de la imagen de portada (qué se vería en la escena)
motif: uno de: door, route, pin, shield, phone, handshake, loop, crm, clock, ai
related: slug-1, slug-2, slug-3   (tres entradas existentes relacionadas)
---
Texto en Markdown…
```

## Enganche y llamadas a la acción (obligatorio en todas las publicaciones)

- **Primera frase = gancho.** Abre con una escena de la calle que el comercial reconozca, una pregunta incómoda o una afirmación que rompa lo que todos creen. Ejemplos de estilo: «Son las 12:30, llevas seis puertas y ninguna firma.» · «¿Y si el problema no es el precio, sino a quién se lo estás diciendo?». Nunca empieces con «En este artículo…» ni con definiciones.
- Usa **títulos con promesa concreta** (número, resultado o error que evitar).
- Mete **micro‑ganchos** al empezar algunas secciones («Aquí es donde la mayoría falla.», «Este truco cambia el día entero.»).
- **Llamadas a la acción:** el `[CTA]` a mitad del texto (lo pone la plantilla) + una frase final que invite a hacer algo hoy y enlace a la app con `[…]({{APP}})`. Si el tema toca llamadas, citas o ahorrar tiempo, añade también la lista de espera de las llamadas con IA: `[apúntate a la lista de espera]({{WAIT}})`. La plantilla añade además un recuadro final con los dos botones.
- Las llamadas con IA **aún no están disponibles**: preséntalas siempre como «muy pronto» o «lista de espera», nunca como algo que ya se puede usar.

## Textos para redes sociales (EN PAUSA: no hacer hasta que Edu abra sus redes)

Por cada entrada nueva crea también `web-src/social/<slug>.md` con este formato exacto:

```
## LinkedIn
(1.ª línea: gancho fuerte, máx. 15 palabras)
(3-6 párrafos muy cortos con la idea principal y 3 consejos prácticos, en primera persona como Edu Pons, comercial de calle)
(Pregunta final para que comenten)
👉 Artículo completo: https://infiniteleads.es/blog/<slug>.html
#ventas #comerciales #(3 hashtags más del tema)

## Instagram
(1.ª línea: gancho, máx. 10 palabras, con un emoji)
(3-5 líneas cortas con los consejos en lista con emojis)
(CTA: «Guárdalo para tu próxima ruta 📌» o similar y «Artículo completo: enlace en la bio»)
(8-12 hashtags en español: #ventas #comercial #ventasB2B #emprendedores #autonomos …)
```

Las imágenes las crea `python3 web-src/social_img.py` (img/social/<slug>-ig.jpg para Instagram y <slug>-li.jpg para LinkedIn).

## Reglas de contenido

- Español de España, tono cercano y práctico, de comercial a comercial. Tutea al lector.
- 1.000-1.400 palabras. Párrafos cortos. Frases claras.
- La **palabra clave principal en negrita** en el primer párrafo, en al menos un `##` y en la conclusión, de forma natural.
- Estructura: introducción corta → 5-9 secciones `##` (con `###` si hace falta) → «## En resumen» al final.
- Incluye al menos una lista y, si encaja, una tabla.
- Pon `[CTA]` en una línea sola, más o menos a mitad del artículo (se convierte en el recuadro de «Probar gratis»).
- Enlaza al menos 3 entradas existentes con `[[slug]]` o `[[slug|texto del enlace]]`.
- Si encaja, usa una captura de la app: `![texto alternativo](img/app-buscar.jpg)` (también `app-visitas.jpg`, `app-agenda.jpg`, `app-clientes.jpg`).
- Termina con una frase que lleve a la app con el enlace `[prueba Infinite Leads gratis]({{APP}})` cuando tenga sentido.
- **Nunca inventes estadísticas, estudios, porcentajes, nombres de empresas reales ni citas.** Usa ejemplos genéricos («una clínica dental», «un taller»).
- Nada de promesas exageradas. Consejos aplicables mañana mismo.
- Autor: Edu Pons (lo pone la plantilla, no hace falta escribirlo).

## Enlaces a las páginas de soluciones (SEO)
- En cada entrada, enlaza al menos una vez a la página de soluciones que mejor encaje, con un texto natural. Desde `web-src/posts/` el enlace es relativo a `blog/`, así que usa `../soluciones/<slug>.html`:
  - Telecomunicaciones: `app-comerciales-telecomunicaciones` · Energía: `app-comerciales-energia` · Seguros: `app-comerciales-seguros`
  - Distribución y hostelería: `app-comerciales-distribucion-horeca` · Alarmas: `app-comerciales-alarmas-seguridad` · Renting: `app-comerciales-renting` · Material de oficina: `app-comerciales-material-oficina` · Servicios a empresas: `app-comerciales-servicios-empresas`
  - Rutas: `planificador-rutas-comerciales` · Prospección por zona: `buscador-empresas-por-zona` · Importar y completar contactos: `importar-completar-contactos`
- Ejemplo: «si vendes luz y gas, mira cómo organizar tus visitas en [la app para comerciales de energía](../soluciones/app-comerciales-energia.html)».

## Categoría «Historias reales» (reglas propias)
- Solo personas reales y hechos comprobados. Antes de escribir, busca en internet y confirma cada dato en al menos **dos fuentes fiables** (biografías, entrevistas, prensa, web oficial). Enlaza las fuentes al final, en «## Fuentes».
- Aquí sí se puede nombrar a la persona y su empresa. No inventes escenas, diálogos, cifras ni citas; si las fuentes no coinciden, dilo o quita el dato.
- Dedica al menos la mitad del texto a lo que un comercial de calle puede aplicar hoy.
- No des a entender que esa persona usa o recomienda Infinite Leads.
- Si no puedes comprobar la historia, salta al siguiente tema de la lista.
