# Guía para escribir una entrada nueva del blog de Infinite Leads

Esta guía la sigue la tarea programada que publica una entrada cada 3 días. Mantén siempre el mismo estilo que las entradas que ya hay en `web-src/posts/`.

## Pasos

1. Lee `web-src/TEMAS.md` y elige **el primer tema sin marcar** (`- [ ]`). Si no queda ninguno, inventa uno nuevo de la misma línea (ventas, comerciales de calle, aumentar ventas, rentabilidad, ahorrar tiempo, organización) que no repita ningún tema ya publicado.
2. Lee 2 o 3 entradas de `web-src/posts/` para copiar el tono, la estructura y el formato.
3. Escribe la entrada nueva en `web-src/posts/NN-slug-corto.md` (NN = siguiente número).
4. Marca el tema como hecho en `TEMAS.md` (`- [x]` y añade la fecha y el slug).
5. Desde la raíz del repositorio: `python3 web-src/build.py` y después `python3 web-src/covers.py` (crea la portada de la entrada nueva).
6. Comprueba: que `build.py` dice «portadas que faltan: ninguna», que existe `blog/<slug>.html` y que la entrada aparece la primera en `blog/index.html`.
7. `git add -A && git commit -m "Blog: <título>" && git push`.

## Formato del archivo

```
---
slug: palabras-clave-separadas-por-guiones
order: 11
date: AAAA-MM-DD   (la fecha de hoy)
cat: una de: Venta en la calle · Técnicas de venta · Prospección · Organización · Productividad · Rentabilidad · Herramientas · Inteligencia artificial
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
