-- =====================================================================
-- Infinite Leads · Base de datos (Supabase)
-- Pégalo entero en Supabase → SQL Editor → New query → Run.
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

-- ---------- Planes y sus límites ----------
create table if not exists public.planes (
  id            text primary key,          -- gratis, starter, pro, pro_ia, team
  nombre        text not null,
  precio_mes    numeric(8,2) not null default 0,   -- sin IVA
  contactos_mes int  not null,             -- empresas nuevas al mes por ubicación
  max_sectores  int  not null,             -- sectores por búsqueda
  radio_km      numeric(5,2) not null,     -- radio máximo
  max_clientes  int,                       -- null = ilimitados
  rutas_varios_dias boolean not null default false,
  agenda        boolean not null default false,
  google        boolean not null default false,
  horarios      boolean not null default false,
  llamadas_ia_min int not null default 0,
  usuarios      int  not null default 1,
  a_la_venta    boolean not null default true,
  completar_mes int  not null default 0,  -- clientes al mes a los que la app completa datos (teléfono, email, web…)
  stripe_price_id text                     -- se rellena al crear el precio en Stripe
);

insert into public.planes (id,nombre,precio_mes,contactos_mes,max_sectores,radio_km,max_clientes,rutas_varios_dias,agenda,google,horarios,llamadas_ia_min,usuarios,a_la_venta) values
  ('gratis','Gratis',0,50,3,2,25,false,false,false,false,0,1,true),
  ('starter','Starter',19.90,500,130,10,null,false,true,false,false,0,1,true),
  ('pro','Pro',39.90,2000,130,20,null,true,true,true,true,0,1,true),
  ('pro_ia','Pro + IA',79.90,2000,130,20,null,true,true,true,true,300,1,false),
  ('team','Team',99,6000,130,20,null,true,true,true,true,0,3,true)
on conflict (id) do update set nombre=excluded.nombre, precio_mes=excluded.precio_mes, contactos_mes=excluded.contactos_mes,
  max_sectores=excluded.max_sectores, radio_km=excluded.radio_km, max_clientes=excluded.max_clientes, rutas_varios_dias=excluded.rutas_varios_dias,
  agenda=excluded.agenda, google=excluded.google, horarios=excluded.horarios, llamadas_ia_min=excluded.llamadas_ia_min, usuarios=excluded.usuarios;
-- (a_la_venta y stripe_price_id no se pisan al volver a ejecutar)
alter table public.planes add column if not exists completar_mes int not null default 0;
update public.planes set completar_mes = case id when 'starter' then 100 when 'pro' then 500 when 'pro_ia' then 500 when 'team' then 1500 else 0 end where completar_mes = 0;

-- ---------- Perfiles de usuario ----------
create table if not exists public.perfiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  nombre      text,
  empresa     text,
  telefono    text,
  sector      text,
  plan        text not null default 'gratis' references public.planes(id),
  estado      text not null default 'activo' check (estado in ('pendiente','activo','bloqueado')),
  rol         text not null default 'usuario' check (rol in ('usuario','admin')),
  stripe_customer_id     text,
  stripe_subscription_id text,
  suscripcion_estado     text,             -- active, trialing, past_due, canceled…
  plan_hasta  timestamptz,                 -- fin del periodo pagado
  notas_admin text,
  creado      timestamptz not null default now(),
  ultimo_acceso timestamptz
);

-- Boletín por correo: null = todavía no se le ha preguntado, true = lo ha aceptado, false = no quiere
alter table public.perfiles add column if not exists newsletter boolean;
alter table public.perfiles add column if not exists newsletter_fecha timestamptz;
alter table public.perfiles add column if not exists baja_token uuid not null default gen_random_uuid();
create unique index if not exists perfiles_baja_token on public.perfiles(baja_token);

-- ---------- Historial de cambios de plan/estado ----------
create table if not exists public.eventos (
  id       bigserial primary key,
  user_id  uuid references public.perfiles(id) on delete cascade,
  tipo     text not null,      -- alta, plan, estado, pago, pago_fallido, baja
  de       text,
  a        text,
  origen   text,               -- usuario, admin, stripe, sistema
  detalle  text,
  creado   timestamptz not null default now()
);
create index if not exists eventos_user on public.eventos(user_id, creado desc);

-- ---------- Uso mensual ----------
create table if not exists public.uso (
  user_id   uuid references public.perfiles(id) on delete cascade,
  mes       text not null,     -- AAAA-MM
  contactos int  not null default 0,
  busquedas int  not null default 0,
  completados int not null default 0,  -- clientes completados con «Completar datos»
  primary key (user_id, mes)
);
alter table public.uso add column if not exists completados int not null default 0;

-- ---------- Datos de la app en la nube (clientes, agenda, rutas…) ----------
create table if not exists public.datos (
  user_id     uuid primary key references public.perfiles(id) on delete cascade,
  datos       jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now()
);

-- ---------- Funciones auxiliares ----------
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and rol = 'admin');
$$;

-- Alta automática del perfil al registrarse
create or replace function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, email, nombre, empresa, telefono, sector, newsletter, newsletter_fecha)
  values (new.id, new.email,
          new.raw_user_meta_data->>'nombre', new.raw_user_meta_data->>'empresa',
          new.raw_user_meta_data->>'telefono', new.raw_user_meta_data->>'sector',
          (new.raw_user_meta_data->>'newsletter') = 'true', case when new.raw_user_meta_data ? 'newsletter' then now() end)
  on conflict (id) do nothing;
  insert into public.eventos (user_id, tipo, a, origen) values (new.id, 'alta', 'gratis', 'usuario');
  if (new.raw_user_meta_data->>'newsletter') = 'true' then
    insert into public.eventos (user_id, tipo, a, origen, detalle) values (new.id, 'newsletter', 'si', 'usuario', 'casilla del registro');
  end if;
  return new;
end $$;
drop trigger if exists al_registrarse on auth.users;
create trigger al_registrarse after insert on auth.users for each row execute function public.nuevo_usuario();

-- Un usuario normal no puede cambiarse el plan, el estado ni el rol (solo admin o el servidor)
create or replace function public.proteger_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.es_admin() then
    new.plan := old.plan; new.estado := old.estado; new.rol := old.rol;
    new.stripe_customer_id := old.stripe_customer_id; new.stripe_subscription_id := old.stripe_subscription_id;
    new.suscripcion_estado := old.suscripcion_estado; new.plan_hasta := old.plan_hasta; new.notas_admin := old.notas_admin;
    new.email := old.email; new.baja_token := old.baja_token;
  end if;
  -- Solo la propia persona puede aceptar el boletín (el admin puede darla de baja, nunca de alta)
  if new.newsletter is true and old.newsletter is distinct from true and auth.uid() is distinct from old.id then new.newsletter := old.newsletter; end if;
  if new.newsletter is distinct from old.newsletter then
    new.newsletter_fecha := now();
    insert into public.eventos (user_id, tipo, de, a, origen) values (new.id, 'newsletter', case old.newsletter when true then 'si' when false then 'no' end, case when new.newsletter then 'si' else 'no' end,
      case when auth.uid() is null then 'enlace de baja' when auth.uid() = old.id then 'usuario' else 'admin' end);
  else new.newsletter_fecha := old.newsletter_fecha;
  end if;
  if new.plan is distinct from old.plan then
    insert into public.eventos (user_id, tipo, de, a, origen) values (new.id, 'plan', old.plan, new.plan, case when auth.uid() is null then 'stripe' else 'admin' end);
  end if;
  if new.estado is distinct from old.estado then
    insert into public.eventos (user_id, tipo, de, a, origen) values (new.id, 'estado', old.estado, new.estado, case when auth.uid() is null then 'sistema' else 'admin' end);
  end if;
  return new;
end $$;
drop trigger if exists proteger on public.perfiles;
create trigger proteger before update on public.perfiles for each row execute function public.proteger_perfil();

-- Quien marcó o no la casilla del boletín antes de existir esta columna: recuperamos lo que eligió al registrarse
alter table public.perfiles disable trigger proteger;
update public.perfiles p set newsletter = (u.raw_user_meta_data->>'newsletter') = 'true', newsletter_fecha = u.created_at
  from auth.users u where u.id = p.id and p.newsletter is null and u.raw_user_meta_data ? 'newsletter';
alter table public.perfiles enable trigger proteger;

-- Baja del boletín desde el enlace del correo (sin iniciar sesión)
create or replace function public.baja_newsletter(t uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.perfiles set newsletter = false where baja_token = t;
  return found;
end $$;

-- Mi plan y mi uso de este mes (lo llama la app al entrar)
create or replace function public.mi_cuenta() returns json
language plpgsql security definer set search_path = public as $$
declare p public.perfiles; l public.planes; u public.uso; m text := to_char(now() at time zone 'Europe/Madrid','YYYY-MM');
begin
  select * into p from public.perfiles where id = auth.uid();
  if not found then return null; end if;
  update public.perfiles set ultimo_acceso = now() where id = p.id;
  select * into l from public.planes where id = p.plan;
  select * into u from public.uso where user_id = p.id and mes = m;
  return json_build_object('perfil', row_to_json(p), 'plan', row_to_json(l),
    'uso', json_build_object('mes', m, 'contactos', coalesce(u.contactos,0), 'busquedas', coalesce(u.busquedas,0), 'completados', coalesce(u.completados,0)));
end $$;

-- Apuntar contactos nuevos de una búsqueda. Devuelve cuántos se permiten (puede ser menos de los pedidos).
create or replace function public.usar_contactos(n int) returns json
language plpgsql security definer set search_path = public as $$
declare p public.perfiles; l public.planes; usados int; permitidos int; m text := to_char(now() at time zone 'Europe/Madrid','YYYY-MM');
begin
  select * into p from public.perfiles where id = auth.uid();
  if not found or p.estado <> 'activo' then return json_build_object('ok', false, 'motivo', coalesce(p.estado,'sin_cuenta'), 'permitidos', 0); end if;
  select * into l from public.planes where id = p.plan;
  insert into public.uso (user_id, mes) values (p.id, m) on conflict do nothing;
  select contactos into usados from public.uso where user_id = p.id and mes = m for update;
  permitidos := greatest(0, least(greatest(n,0), l.contactos_mes - usados));
  update public.uso set contactos = contactos + permitidos, busquedas = busquedas + 1 where user_id = p.id and mes = m;
  return json_build_object('ok', true, 'permitidos', permitidos, 'usados', usados + permitidos, 'limite', l.contactos_mes);
end $$;

-- ---------- Seguridad: cada usuario solo ve lo suyo; el admin lo ve todo ----------
alter table public.planes   enable row level security;
alter table public.perfiles enable row level security;
alter table public.eventos  enable row level security;
alter table public.uso      enable row level security;
alter table public.datos    enable row level security;

drop policy if exists planes_leer on public.planes;
create policy planes_leer on public.planes for select using (true);
drop policy if exists planes_admin on public.planes;
create policy planes_admin on public.planes for update using (public.es_admin());

drop policy if exists perfil_leer on public.perfiles;
create policy perfil_leer on public.perfiles for select using (id = auth.uid() or public.es_admin());
drop policy if exists perfil_editar on public.perfiles;
create policy perfil_editar on public.perfiles for update using (id = auth.uid() or public.es_admin());

drop policy if exists eventos_leer on public.eventos;
create policy eventos_leer on public.eventos for select using (user_id = auth.uid() or public.es_admin());
drop policy if exists eventos_admin on public.eventos;
create policy eventos_admin on public.eventos for insert with check (public.es_admin());

drop policy if exists uso_leer on public.uso;
create policy uso_leer on public.uso for select using (user_id = auth.uid() or public.es_admin());

drop policy if exists datos_propios on public.datos;
create policy datos_propios on public.datos for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists datos_admin_ver on public.datos;
-- El admin NO ve los clientes de cada usuario (protección de datos). Solo ve perfil, plan y uso.

-- ---------- Vista para la zona admin ----------
drop view if exists public.admin_usuarios;
create view public.admin_usuarios with (security_invoker = on) as
  select p.*, l.nombre as plan_nombre, l.precio_mes,
         coalesce(u.contactos,0) as contactos_mes_usados, l.contactos_mes as contactos_mes_limite
  from public.perfiles p
  join public.planes l on l.id = p.plan
  left join public.uso u on u.user_id = p.id and u.mes = to_char(now() at time zone 'Europe/Madrid','YYYY-MM');

-- ---------- Permisos de la API (las políticas de arriba siguen filtrando fila a fila) ----------
grant usage on schema public to anon, authenticated, service_role;
grant select on public.planes to anon, authenticated;
grant update on public.planes to authenticated;
grant select, update on public.perfiles to authenticated;
grant select, insert on public.eventos to authenticated;
grant select on public.uso to authenticated;
grant select, insert, update, delete on public.datos to authenticated;
grant select on public.admin_usuarios to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.mi_cuenta() to authenticated;
grant execute on function public.usar_contactos(int) to authenticated;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.baja_newsletter(uuid) to anon, authenticated;

-- ---------- Para hacerte admin a ti mismo (después de registrarte en la app) ----------
-- update public.perfiles set rol = 'admin' where email = 'TU_CORREO_AQUI';
