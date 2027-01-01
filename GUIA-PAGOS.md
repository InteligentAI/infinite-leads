# Puesta en marcha de cuentas, pagos y zona admin

Todo el código ya está en el repositorio. Mientras no hagas estos pasos, la app sigue funcionando como siempre (sin cuentas, datos solo en el móvil). Empieza **en modo pruebas**: Stripe no cobra nada de verdad hasta que lo actives.

Tiempo aproximado: 45-60 minutos la primera vez.

## 1. Supabase (cuentas y base de datos)

1. Crea una cuenta en **supabase.com** y un proyecto nuevo. Nombre: `infinite-leads`. Región: **Frankfurt (eu-central-1)**. Guarda la contraseña de la base de datos.
2. Menú **SQL Editor → New query**: pega todo el archivo `supabase/schema.sql` y pulsa **Run**.
3. Menú **Authentication → URL Configuration**:
   - Site URL: `https://infiniteleads.es/app/`
   - Redirect URLs: añade `https://infiniteleads.es/app/**`
4. Menú **Project Settings → API**: copia la **Project URL** y la clave **anon public** (o *publishable*). **Pásamelas** y las pongo en `app/config.js`. Son públicas, no pasa nada por compartirlas. **Nunca compartas la clave `service_role`.**
5. Entra en la app y **regístrate**. Luego, en el SQL Editor, ejecuta esto con tu correo para hacerte administrador:
   `update public.perfiles set rol = 'admin' where email = 'TU_CORREO';`
6. Zona admin: `https://infiniteleads.es/admin/`

## 2. Stripe (pagos)

> La cuenta de Stripe debe estar a nombre del titular que figura en el aviso legal (María Trinidad Valenzuela Molina, NIF 44257728R). Stripe pedirá su DNI y una cuenta bancaria a su nombre.

1. Crea la cuenta en **stripe.com**. Deja activado **«Modo de prueba»** (arriba a la derecha).
2. **Catálogo de productos → Añadir producto**, uno por plan, con precio **recurrente mensual** en EUR y el impuesto como **«no incluido en el precio»**:
   - Infinite Leads Starter: 19,90 €
   - Infinite Leads Pro: 39,90 €
   - Infinite Leads Team: 149,00 €
   Copia el identificador de cada precio (empieza por `price_`).
3. En la zona admin → **Planes y precios**, pega cada `price_…` en su plan y pulsa **Guardar**.
4. **IVA**: en Stripe → **Impuestos → Tipos impositivos**, crea «IVA 21 %», no incluido, España. Copia su identificador (`txr_…`) para el paso 4 de abajo. (Si prefieres que Stripe calcule el IVA solo, usa *Stripe Tax* y en el paso 4 pon `STRIPE_AUTOMATIC_TAX = true` en lugar de `STRIPE_TAX_RATE`.)
5. **Configuración → Facturación → Portal de clientes**: activa *cambiar de plan* (entre los tres productos, con prorrateo), *cancelar al final del periodo*, *actualizar método de pago* y *ver facturas*. Guarda.
6. **Configuración → Emails**: activa el envío de recibos/facturas a los clientes.

## 3. Funciones del servidor (Supabase Edge Functions)

En Supabase → **Edge Functions → Deploy a new function → Via editor**, crea estas tres funciones pegando el archivo entero de cada una:

| Nombre de la función | Archivo |
|---|---|
| `crear-pago` | `supabase/functions/crear-pago/index.ts` |
| `portal` | `supabase/functions/portal/index.ts` |
| `stripe-webhook` | `supabase/functions/stripe-webhook/index.ts` |
| `completar` | `supabase/functions/completar/index.ts` |

En las cuatro funciones, desactiva **«Verify JWT with legacy secret»**: `stripe-webhook` porque Stripe no envía sesión, y las demás porque ya comprueban ellas mismas quién es el usuario.

## 4. Claves secretas del servidor

Supabase → **Edge Functions → Secrets** (Gestionar secretos). Añade:

| Nombre | Valor |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe → Desarrolladores → Claves de API → **Clave secreta** (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | la del paso 5 (`whsec_…`) |
| `STRIPE_TAX_RATE` | el `txr_…` del IVA |
| `APP_URL` | `https://infiniteleads.es/app/` |

Estas claves **no se comparten con nadie**, tampoco conmigo: las pegas tú directamente en Supabase.

## 5. Avisos de Stripe (webhook)

Stripe → **Desarrolladores → Webhooks → Añadir endpoint**:
- URL: `https://TU-PROYECTO.supabase.co/functions/v1/stripe-webhook`
- Eventos: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`
- Copia el **secreto de firma** (`whsec_…`) y ponlo como `STRIPE_WEBHOOK_SECRET` (paso 4).

## 6. Probar

1. Entra en la app con una cuenta de prueba → **Mi cuenta → Elegir Starter**.
2. Paga con la tarjeta de prueba **4242 4242 4242 4242**, cualquier fecha futura y cualquier CVC.
3. Vuelves a la app con el plan Starter activo. En la zona admin verás el usuario «Pagando ahora» y el movimiento en «Actividad».
4. Prueba también: cambiar a Pro desde «Facturas, tarjeta o darme de baja», cancelar, y la tarjeta que falla **4000 0000 0000 0341**.

## 7. Pasar a cobros reales

1. Revisa los textos de `/legal/` (mejor con un abogado o gestor) y añade el correo de contacto en `web-src/config.json` (`contact_email`).
2. En Stripe, completa la verificación del titular y desactiva el modo de prueba.
3. Repite en modo real: productos y precios (paso 2), IVA, portal, webhook, y cambia en Supabase los secretos por las claves `sk_live_…` y el nuevo `whsec_…`. Pega los nuevos `price_…` en la zona admin.

## Cómo funciona (resumen)

- **Registro**: cualquiera crea su cuenta y entra en el plan **Gratis** al momento, con sus límites (50 contactos/mes, 3 sectores, 2 km, 25 clientes, sin Agenda ni rutas de varios días). Desde admin puedes ponerlo en **pendiente** o **bloqueado**.
- **Pago**: Stripe cobra cada mes; el aviso de Stripe cambia el plan del usuario automáticamente (sube, baja, impago o baja → vuelve a Gratis). Todo queda en el historial de cada usuario.
- **Cambio manual**: en admin puedes regalar o cambiar un plan a mano (por ejemplo, a un cliente tuyo). Si esa persona paga con Stripe, cámbialo en Stripe para no descuadrar el cobro.
- **Datos en la nube**: los clientes, agenda y rutas de cada usuario se guardan en su cuenta y aparecen en cualquier dispositivo. Por protección de datos, la zona admin **no** muestra los clientes de cada usuario, solo su perfil, plan y uso.
- **Team (3 usuarios)**: de momento es un plan con más límites para una sola cuenta. Compartir clientes entre 3 personas es una fase posterior.

## Completar datos de clientes (planes de pago)

- La función `completar` busca lo que falta de cada cliente importado: dirección, teléfono y web en OpenStreetMap, y el email (y el teléfono si falta) en la propia web de la empresa (inicio, contacto, aviso legal).
- Cupo al mes por plan (columna `completar_mes` de la tabla `planes`): Gratis 0, Starter 100, Pro 500, Pro + Llamadas IA 500, Team 1.500. Solo cuentan los clientes en los que encuentra algún dato.
- **Opcional, para encontrar muchos más datos:** crea en Google Cloud una clave de **Places API (New)** *sin* restricción de sitio web (restríngela solo a esa API) y guárdala en Supabase → Edge Functions → Secrets como `GOOGLE_PLACES_KEY`. Cada búsqueda cuesta unos 0,03 € (las primeras de cada mes son gratis en Google).


## Asistente personal

- Función `asistente` de Supabase. Secretos: `ANTHROPIC_API_KEY` (obligatorio) y `OPENAI_API_KEY` (opcional, para dictar con el micrófono dentro de la app).
- Está **apagado** para los usuarios hasta que lo enciendas en la zona admin → **Asistente**. Mientras, solo lo ve la cuenta de administrador.
- Límites por plan (admin → Planes y precios): columnas `asistente_mes` y `visitas_mes`. Tope de gasto mensual entre todos: admin → Asistente. Pon también un límite de gasto en las cuentas de Anthropic y OpenAI.
- Al encenderlo hay que quitar «próximamente» de la web (`web-src/build.py`).
