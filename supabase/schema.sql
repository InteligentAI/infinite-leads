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
  ('pro_ia','Pro + Llamadas IA',79.90,2000,130,20,null,true,true,true,true,300,1,false),
  ('team','Team',149,6000,130,20,null,true,true,true,true,0,3,true)
on conflict (id) do update set nombre=excluded.nombre, precio_mes=excluded.precio_mes, contactos_mes=excluded.contactos_mes,
  max_sectores=excluded.max_sectores, radio_km=excluded.radio_km, max_clientes=excluded.max_clientes, rutas_varios_dias=excluded.rutas_varios_dias,
  agenda=excluded.agenda, google=excluded.google, horarios=excluded.horarios, llamadas_ia_min=excluded.llamadas_ia_min, usuarios=excluded.usuarios;
-- (a_la_venta y stripe_price_id no se pisan al volver a ejecutar)
alter table public.planes add column if not exists completar_mes int not null default 0;
update public.planes set completar_mes = case id when 'starter' then 100 when 'pro' then 500 when 'pro_ia' then 500 when 'team' then 1500 else 0 end where completar_mes = 0;
-- Asistente personal: consultas de chat y visitas contadas al mes
alter table public.planes add column if not exists asistente_mes int not null default 0;
alter table public.planes add column if not exists visitas_mes   int not null default 0;
update public.planes set asistente_mes = case id when 'gratis' then 10 when 'starter' then 100 when 'pro' then 500 when 'pro_ia' then 500 when 'team' then 1500 else 0 end where asistente_mes = 0;
update public.planes set visitas_mes = case id when 'gratis' then 3 when 'starter' then 30 when 'pro' then 150 when 'pro_ia' then 150 when 'team' then 450 else 0 end where visitas_mes = 0;

-- ---------- Ajustes generales (los cambia el admin) ----------
-- asistente: activo = lo ven todos los usuarios (apagado, solo lo ve el admin) · tope_usd = gasto máximo de IA al mes entre todos
create table if not exists public.ajustes (
  clave text primary key,
  valor jsonb not null default '{}'::jsonb
);
insert into public.ajustes (clave, valor) values ('asistente', '{"activo": false, "tope_usd": 20}') on conflict (clave) do nothing;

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

-- Usuarios de más en el plan Team, aparte de los incluidos (los pone el admin)
alter table public.perfiles add column if not exists plazas_extra int not null default 0;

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
alter table public.uso add column if not exists consultas int not null default 0;  -- preguntas al asistente
alter table public.uso add column if not exists visitas   int not null default 0;  -- visitas contadas al asistente

-- Lo que cuesta la IA de cada usuario cada mes, en dólares (solo lo ve el admin)
create table if not exists public.asistente_gasto (
  user_id uuid references public.perfiles(id) on delete cascade,
  mes     text not null,
  usd     numeric(12,6) not null default 0,
  primary key (user_id, mes)
);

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
    new.email := old.email; new.baja_token := old.baja_token; new.plazas_extra := old.plazas_extra;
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

-- ---------- Equipos (plan Team) ----------
-- El jefe contrata el plan Team; los comerciales que se unen con su invitación usan ese plan mientras esté activo.
create table if not exists public.equipos (
  id      uuid primary key default gen_random_uuid(),
  nombre  text not null,
  dueno   uuid not null unique references public.perfiles(id) on delete cascade,
  creado  timestamptz not null default now()
);
create table if not exists public.equipo_miembros (
  user_id   uuid primary key references public.perfiles(id) on delete cascade,
  equipo_id uuid not null references public.equipos(id) on delete cascade,
  rol       text not null default 'comercial' check (rol in ('jefe','comercial')),
  alta      timestamptz not null default now()
);
create index if not exists equipo_miembros_eq on public.equipo_miembros(equipo_id);
create table if not exists public.equipo_invitaciones (
  codigo    uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references public.equipos(id) on delete cascade,
  nombre    text,
  creado    timestamptz not null default now(),
  caduca    timestamptz not null default now() + interval '7 days'
);
-- Clientes que el jefe reparte: esperan aquí hasta que la app del comercial los recoge
create table if not exists public.equipo_envios (
  id        bigserial primary key,
  equipo_id uuid not null references public.equipos(id) on delete cascade,
  de        uuid references public.perfiles(id) on delete set null,
  para      uuid not null references public.perfiles(id) on delete cascade,
  clientes  jsonb not null default '[]'::jsonb,   -- clientes que se añaden
  quitar    jsonb not null default '[]'::jsonb,   -- claves de clientes que pasan a otra persona
  creado    timestamptz not null default now()
);
create index if not exists equipo_envios_para on public.equipo_envios(para);

-- Equipo ACTIVO de un usuario (el dueño tiene el plan Team y su cuenta está activa)
create or replace function public.equipo_activo(u uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select m.equipo_id from public.equipo_miembros m join public.equipos e on e.id = m.equipo_id join public.perfiles d on d.id = e.dueno
  where m.user_id = u and d.plan = 'team' and d.estado = 'activo';
$$;
create or replace function public.equipo_plazas(eq uuid) returns int
language sql stable security definer set search_path = public as $$
  select l.usuarios + greatest(0, d.plazas_extra) from public.equipos e join public.perfiles d on d.id = e.dueno join public.planes l on l.id = 'team' where e.id = eq;
$$;
-- Plan y cupos que se aplican a un usuario. En un equipo, los cupos son comunes y crecen con cada usuario de más.
create or replace function public.cupos(u uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare p public.perfiles; l public.planes; eq uuid; extra int := 0; c int; f int; b int; q int; v int; m text := to_char(now() at time zone 'Europe/Madrid','YYYY-MM');
begin
  select * into p from public.perfiles where id = u; if not found then return null; end if;
  eq := public.equipo_activo(u);
  select * into l from public.planes where id = case when eq is not null then 'team' else p.plan end;
  if eq is not null then
    extra := public.equipo_plazas(eq) - l.usuarios;
    select coalesce(sum(contactos),0), coalesce(sum(completados),0), coalesce(sum(busquedas),0), coalesce(sum(consultas),0), coalesce(sum(visitas),0) into c, f, b, q, v
      from public.uso where mes = m and user_id in (select user_id from public.equipo_miembros where equipo_id = eq);
  else
    if p.plan = 'team' then extra := greatest(0, p.plazas_extra); end if;
    select coalesce(sum(contactos),0), coalesce(sum(completados),0), coalesce(sum(busquedas),0), coalesce(sum(consultas),0), coalesce(sum(visitas),0) into c, f, b, q, v from public.uso where mes = m and user_id = u;
  end if;
  return json_build_object('estado', p.estado, 'plan', l.id, 'equipo', eq, 'mes', m,
    'contactos', c, 'completados', f, 'busquedas', b, 'consultas', q, 'visitas', v,
    'lim_consultas', l.asistente_mes + extra * 500, 'lim_visitas', l.visitas_mes + extra * 150,
    'lim_contactos', l.contactos_mes + extra * 2000, 'lim_completar', l.completar_mes + extra * 500);
end $$;

-- Mi plan y mi uso de este mes (lo llama la app al entrar)
create or replace function public.mi_cuenta() returns json
language plpgsql security definer set search_path = public as $$
declare p public.perfiles; l public.planes; c json; eq json;
begin
  select * into p from public.perfiles where id = auth.uid();
  if not found then return null; end if;
  update public.perfiles set ultimo_acceso = now() where id = p.id;
  c := public.cupos(p.id);
  select * into l from public.planes where id = c->>'plan';
  l.contactos_mes := (c->>'lim_contactos')::int; l.completar_mes := (c->>'lim_completar')::int;
  l.asistente_mes := (c->>'lim_consultas')::int; l.visitas_mes := (c->>'lim_visitas')::int;
  select json_build_object('id', e.id, 'nombre', e.nombre, 'rol', m.rol, 'jefe', coalesce(d.nombre, d.email), 'activo', c->>'equipo' is not null,
           'pendientes', (select count(*) from public.equipo_envios x where x.para = p.id)) into eq
    from public.equipo_miembros m join public.equipos e on e.id = m.equipo_id join public.perfiles d on d.id = e.dueno where m.user_id = p.id;
  return json_build_object('perfil', row_to_json(p), 'plan', row_to_json(l), 'equipo', eq,
    'asistente', p.rol = 'admin' or coalesce((select (valor->>'activo')::boolean from public.ajustes where clave = 'asistente'), false),
    'uso', json_build_object('mes', c->>'mes', 'contactos', (c->>'contactos')::int, 'busquedas', (c->>'busquedas')::int, 'completados', (c->>'completados')::int,
      'consultas', (c->>'consultas')::int, 'visitas', (c->>'visitas')::int));
end $$;

-- Apuntar contactos nuevos de una búsqueda. Devuelve cuántos se permiten (puede ser menos de los pedidos).
create or replace function public.usar_contactos(n int) returns json
language plpgsql security definer set search_path = public as $$
declare p public.perfiles; c json; usados int; limite int; permitidos int; eq uuid;
begin
  select * into p from public.perfiles where id = auth.uid();
  if not found or p.estado <> 'activo' then return json_build_object('ok', false, 'motivo', coalesce(p.estado,'sin_cuenta'), 'permitidos', 0); end if;
  eq := public.equipo_activo(p.id);
  perform pg_advisory_xact_lock(hashtext(coalesce(eq, p.id)::text));  -- dos búsquedas a la vez no pueden pasarse del cupo
  c := public.cupos(p.id); usados := (c->>'contactos')::int; limite := (c->>'lim_contactos')::int;
  permitidos := greatest(0, least(greatest(n,0), limite - usados));
  insert into public.uso (user_id, mes, contactos, busquedas) values (p.id, c->>'mes', permitidos, 1)
    on conflict (user_id, mes) do update set contactos = public.uso.contactos + excluded.contactos, busquedas = public.uso.busquedas + 1;
  return json_build_object('ok', true, 'permitidos', permitidos, 'usados', usados + permitidos, 'limite', limite);
end $$;

-- ---------- Asistente: lo llama solo el servidor (función «asistente») ----------
-- Gasta una consulta ('consulta') o una visita contada ('visita'). Si no se puede, dice por qué y no gasta nada.
create or replace function public.usar_asistente(u uuid, tipo text) returns json
language plpgsql security definer set search_path = public as $$
declare p public.perfiles; c json; aj jsonb; eq uuid; usados int; limite int; es_v boolean := tipo = 'visita';
begin
  select * into p from public.perfiles where id = u;
  if not found or p.estado <> 'activo' then return json_build_object('ok', false, 'motivo', 'cuenta'); end if;
  select valor into aj from public.ajustes where clave = 'asistente';
  if p.rol <> 'admin' and not coalesce((aj->>'activo')::boolean, false) then return json_build_object('ok', false, 'motivo', 'apagado'); end if;
  if (select coalesce(sum(usd),0) from public.asistente_gasto where mes = to_char(now() at time zone 'Europe/Madrid','YYYY-MM')) >= coalesce((aj->>'tope_usd')::numeric, 20) then
    return json_build_object('ok', false, 'motivo', 'tope'); end if;
  eq := public.equipo_activo(u);
  perform pg_advisory_xact_lock(hashtext(coalesce(eq, u)::text));
  c := public.cupos(u);
  usados := (c->>case when es_v then 'visitas' else 'consultas' end)::int; limite := (c->>case when es_v then 'lim_visitas' else 'lim_consultas' end)::int;
  if usados >= limite then return json_build_object('ok', false, 'motivo', 'cupo', 'usados', usados, 'limite', limite); end if;
  insert into public.uso (user_id, mes, consultas, visitas) values (u, c->>'mes', case when es_v then 0 else 1 end, case when es_v then 1 else 0 end)
    on conflict (user_id, mes) do update set consultas = public.uso.consultas + excluded.consultas, visitas = public.uso.visitas + excluded.visitas;
  return json_build_object('ok', true, 'usados', usados + 1, 'limite', limite);
end $$;
-- Al terminar: apunta lo que ha costado y, si falló, devuelve la consulta al usuario
create or replace function public.cerrar_asistente(u uuid, tipo text, p_usd numeric, p_devolver boolean) returns void
language plpgsql security definer set search_path = public as $$
declare m text := to_char(now() at time zone 'Europe/Madrid','YYYY-MM');
begin
  if p_usd > 0 then
    insert into public.asistente_gasto (user_id, mes, usd) values (u, m, p_usd) on conflict (user_id, mes) do update set usd = public.asistente_gasto.usd + excluded.usd;
  end if;
  if p_devolver then
    update public.uso set consultas = greatest(0, consultas - case when tipo = 'visita' then 0 else 1 end), visitas = greatest(0, visitas - case when tipo = 'visita' then 1 else 0 end) where user_id = u and mes = m;
  end if;
end $$;

-- ---------- Equipo: lo que puede hacer cada uno ----------
create or replace function public.equipo_crear(p_nombre text) returns json
language plpgsql security definer set search_path = public as $$
declare p public.perfiles; eq uuid;
begin
  select * into p from public.perfiles where id = auth.uid();
  if p.id is null or p.plan <> 'team' or p.estado <> 'activo' then raise exception 'Crear un equipo está en el plan Team'; end if;
  if exists (select 1 from public.equipo_miembros where user_id = p.id) then raise exception 'Ya perteneces a un equipo'; end if;
  insert into public.equipos (nombre, dueno) values (left(coalesce(nullif(trim(p_nombre),''), 'Mi equipo'), 80), p.id) returning id into eq;
  insert into public.equipo_miembros (user_id, equipo_id, rol) values (p.id, eq, 'jefe');
  return json_build_object('ok', true, 'id', eq);
end $$;

-- Comprueba que quien llama es el jefe de un equipo activo y devuelve el equipo
create or replace function public.mi_equipo_jefe() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare eq uuid;
begin
  select m.equipo_id into eq from public.equipo_miembros m where m.user_id = auth.uid() and m.rol = 'jefe' and public.equipo_activo(m.user_id) = m.equipo_id;
  if eq is null then raise exception 'Solo el jefe de un equipo con el plan Team activo puede hacer esto'; end if;
  return eq;
end $$;

create or replace function public.equipo_invitar(p_nombre text) returns json
language plpgsql security definer set search_path = public as $$
declare eq uuid := public.mi_equipo_jefe(); cod uuid; n int;
begin
  perform pg_advisory_xact_lock(hashtext(eq::text));
  select (select count(*) from public.equipo_miembros where equipo_id = eq) + (select count(*) from public.equipo_invitaciones where equipo_id = eq and caduca > now()) into n;
  if n >= public.equipo_plazas(eq) then raise exception 'Has usado todos los usuarios de tu plan. Anula una invitación o amplía usuarios.'; end if;
  insert into public.equipo_invitaciones (equipo_id, nombre) values (eq, left(nullif(trim(p_nombre),''), 80)) returning codigo into cod;
  return json_build_object('ok', true, 'codigo', cod);
end $$;
create or replace function public.equipo_cancelar(p_codigo uuid) returns void
language plpgsql security definer set search_path = public as $$
declare eq uuid := public.mi_equipo_jefe();
begin delete from public.equipo_invitaciones where codigo = p_codigo and equipo_id = eq; end $$;

create or replace function public.equipo_ver_invitacion(p_codigo uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('equipo', e.nombre, 'jefe', coalesce(d.nombre, 'tu responsable')) from public.equipo_invitaciones i
    join public.equipos e on e.id = i.equipo_id join public.perfiles d on d.id = e.dueno
  where i.codigo = p_codigo and i.caduca > now() and auth.uid() is not null;
$$;
create or replace function public.equipo_unirse(p_codigo uuid) returns json
language plpgsql security definer set search_path = public as $$
declare i public.equipo_invitaciones; p public.perfiles;
begin
  select * into p from public.perfiles where id = auth.uid();
  if p.id is null or p.estado <> 'activo' then raise exception 'Tu cuenta no está activa'; end if;
  if exists (select 1 from public.equipo_miembros where user_id = p.id) then raise exception 'Ya perteneces a un equipo. Sal de él antes de unirte a otro.'; end if;
  select * into i from public.equipo_invitaciones where codigo = p_codigo and caduca > now() for update;
  if not found then raise exception 'La invitación ya se ha usado o ha caducado. Pide otra a tu responsable.'; end if;
  perform pg_advisory_xact_lock(hashtext(i.equipo_id::text));
  if (select count(*) from public.equipo_miembros where equipo_id = i.equipo_id) >= public.equipo_plazas(i.equipo_id) then raise exception 'El equipo ya está completo'; end if;
  insert into public.equipo_miembros (user_id, equipo_id) values (p.id, i.equipo_id);
  delete from public.equipo_invitaciones where codigo = p_codigo;
  insert into public.eventos (user_id, tipo, a, origen) values (p.id, 'equipo', 'entra', 'usuario');
  return json_build_object('ok', true);
end $$;

-- El jefe quita a un comercial, o el comercial sale por su cuenta. Lo que tuviera pendiente de recoger vuelve al jefe.
create or replace function public.equipo_quitar(p_usuario uuid) returns json
language plpgsql security definer set search_path = public as $$
declare m public.equipo_miembros; jefe uuid;
begin
  select * into m from public.equipo_miembros where user_id = p_usuario;
  if not found or m.rol = 'jefe' then raise exception 'No se puede quitar a esa persona'; end if;
  select dueno into jefe from public.equipos where id = m.equipo_id;
  if auth.uid() is null or auth.uid() not in (jefe, p_usuario) then raise exception 'No tienes permiso'; end if;
  update public.equipo_envios set para = jefe, quitar = '[]'::jsonb where para = p_usuario and equipo_id = m.equipo_id and jsonb_array_length(clientes) > 0;
  delete from public.equipo_envios where para = p_usuario and equipo_id = m.equipo_id;
  delete from public.equipo_miembros where user_id = p_usuario;
  insert into public.eventos (user_id, tipo, a, origen) values (p_usuario, 'equipo', 'sale', case when auth.uid() = p_usuario then 'usuario' else 'jefe' end);
  return json_build_object('ok', true);
end $$;

-- Panel: el jefe ve la cartera y la agenda de todos; el comercial solo ve los nombres de sus compañeros
create or replace function public.equipo_panel() returns json
language plpgsql security definer set search_path = public as $$
declare me public.equipo_miembros; e public.equipos; es_jefe boolean; mes_ text := to_char(now() at time zone 'Europe/Madrid','YYYY-MM');
begin
  select * into me from public.equipo_miembros where user_id = auth.uid();
  if not found then return null; end if;
  select * into e from public.equipos where id = me.equipo_id;
  es_jefe := me.rol = 'jefe' and public.equipo_activo(me.user_id) is not null;
  return json_build_object('nombre', e.nombre, 'rol', me.rol, 'activo', public.equipo_activo(me.user_id) is not null, 'plazas', public.equipo_plazas(e.id),
    'miembros', (select json_agg(json_build_object('id', m.user_id, 'rol', m.rol, 'nombre', coalesce(p.nombre, split_part(p.email, '@', 1)), 'alta', m.alta,
        'email', case when es_jefe then p.email end, 'telefono', case when es_jefe then p.telefono end, 'ultimo_acceso', case when es_jefe then p.ultimo_acceso end,
        'contactos', case when es_jefe then coalesce(u.contactos, 0) end,
        'clientes', case when es_jefe then coalesce(d.datos->'il-leads', '[]'::jsonb) end,
        'actualizado', case when es_jefe then d.actualizado end,
        'por_recoger', case when es_jefe then (select coalesce(sum(jsonb_array_length(x.clientes)), 0) from public.equipo_envios x where x.para = m.user_id) end
      ) order by m.rol desc, m.alta)
      from public.equipo_miembros m join public.perfiles p on p.id = m.user_id left join public.datos d on d.user_id = m.user_id left join public.uso u on u.user_id = m.user_id and u.mes = mes_
      where m.equipo_id = e.id),
    'invitaciones', case when es_jefe then (select coalesce(json_agg(json_build_object('codigo', codigo, 'nombre', nombre, 'caduca', caduca) order by creado), '[]'::json) from public.equipo_invitaciones where equipo_id = e.id and caduca > now()) end);
end $$;

-- Qué empresas lleva ya un compañero (solo nombre, teléfono y quién): evita que dos comerciales visiten la misma
create or replace function public.equipo_cartera() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('n', c->>'name', 't', c->>'tel', 'la', c->'lat', 'lo', c->'lon', 'q', split_part(coalesce(p.nombre, p.email), ' ', 1))), '[]'::json)
  from public.equipo_miembros m join public.perfiles p on p.id = m.user_id join public.datos d on d.user_id = m.user_id
    cross join lateral jsonb_array_elements(case when jsonb_typeof(d.datos->'il-leads') = 'array' then d.datos->'il-leads' else '[]'::jsonb end) c
  where m.equipo_id = public.equipo_activo(auth.uid()) and m.user_id <> auth.uid() and coalesce(c->>'stage','') <> 'No interesado';
$$;

-- El jefe pasa clientes a una persona del equipo. Si eran de otra, se le quitan cuando abra la app.
create or replace function public.equipo_enviar(p_para uuid, p_clientes jsonb, p_de uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare eq uuid := public.mi_equipo_jefe();
begin
  if jsonb_typeof(p_clientes) <> 'array' or jsonb_array_length(p_clientes) not between 1 and 1000 then raise exception 'Elige entre 1 y 1.000 clientes'; end if;
  if not exists (select 1 from public.equipo_miembros where user_id = p_para and equipo_id = eq) then raise exception 'Esa persona no está en tu equipo'; end if;
  insert into public.equipo_envios (equipo_id, de, para, clientes) values (eq, auth.uid(), p_para, p_clientes);
  if p_de is not null and p_de <> p_para and p_de <> auth.uid() then
    if not exists (select 1 from public.equipo_miembros where user_id = p_de and equipo_id = eq) then raise exception 'Esa persona no está en tu equipo'; end if;
    insert into public.equipo_envios (equipo_id, de, para, quitar) values (eq, auth.uid(), p_de, (select jsonb_agg(c->'k') from jsonb_array_elements(p_clientes) c));
  end if;
  return json_build_object('ok', true);
end $$;
create or replace function public.equipo_recoger() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', x.id, 'clientes', x.clientes, 'quitar', x.quitar, 'de', coalesce(p.nombre, 'tu responsable')) order by x.id), '[]'::json)
  from public.equipo_envios x left join public.perfiles p on p.id = x.de where x.para = auth.uid();
$$;
create or replace function public.equipo_recibido(p_ids bigint[]) returns void
language sql security definer set search_path = public as $$ delete from public.equipo_envios where para = auth.uid() and id = any(p_ids); $$;

-- ---------- Seguridad: cada usuario solo ve lo suyo; el admin lo ve todo ----------
alter table public.planes   enable row level security;
alter table public.perfiles enable row level security;
alter table public.eventos  enable row level security;
alter table public.uso      enable row level security;
alter table public.datos    enable row level security;
-- Equipos: el admin puede ver qué equipos hay. Los usuarios solo entran por las funciones equipo_…, que comprueban quién eres.
alter table public.equipos             enable row level security;
alter table public.equipo_miembros     enable row level security;
alter table public.equipo_invitaciones enable row level security;
alter table public.equipo_envios       enable row level security;

alter table public.ajustes         enable row level security;
alter table public.asistente_gasto enable row level security;
drop policy if exists ajustes_admin on public.ajustes;
create policy ajustes_admin on public.ajustes for all using (public.es_admin()) with check (public.es_admin());
drop policy if exists gasto_admin on public.asistente_gasto;
create policy gasto_admin on public.asistente_gasto for select using (public.es_admin());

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

drop policy if exists equipos_admin on public.equipos;
create policy equipos_admin on public.equipos for select using (public.es_admin());
drop policy if exists miembros_admin on public.equipo_miembros;
create policy miembros_admin on public.equipo_miembros for select using (public.es_admin());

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
         coalesce(u.contactos,0) as contactos_mes_usados, l.contactos_mes as contactos_mes_limite,
         coalesce(u.consultas,0) as consultas_mes, coalesce(u.visitas,0) as visitas_contadas_mes, coalesce(g.usd,0) as ia_usd_mes,
         e.nombre as equipo, m.rol as equipo_rol
  from public.perfiles p
  join public.planes l on l.id = p.plan
  left join public.uso u on u.user_id = p.id and u.mes = to_char(now() at time zone 'Europe/Madrid','YYYY-MM')
  left join public.asistente_gasto g on g.user_id = p.id and g.mes = to_char(now() at time zone 'Europe/Madrid','YYYY-MM')
  left join public.equipo_miembros m on m.user_id = p.id left join public.equipos e on e.id = m.equipo_id;

-- ---------- Permisos de la API (las políticas de arriba siguen filtrando fila a fila) ----------
grant usage on schema public to anon, authenticated, service_role;
grant select on public.planes to anon, authenticated;
grant update on public.planes to authenticated;
grant select, update on public.perfiles to authenticated;
grant select, insert on public.eventos to authenticated;
grant select on public.uso to authenticated;
grant select, update on public.ajustes to authenticated;
grant select on public.asistente_gasto to authenticated;
grant select, insert, update, delete on public.datos to authenticated;
grant select on public.equipos, public.equipo_miembros to authenticated;
grant select on public.admin_usuarios to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.mi_cuenta() to authenticated;
grant execute on function public.usar_contactos(int) to authenticated;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.baja_newsletter(uuid) to anon, authenticated;
-- Funciones internas: nadie las llama desde fuera
revoke execute on function public.equipo_activo(uuid), public.equipo_plazas(uuid), public.cupos(uuid), public.mi_equipo_jefe() from public, anon, authenticated;
grant execute on function public.cupos(uuid) to service_role;
revoke execute on function public.usar_asistente(uuid, text), public.cerrar_asistente(uuid, text, numeric, boolean) from public, anon, authenticated;
grant execute on function public.usar_asistente(uuid, text), public.cerrar_asistente(uuid, text, numeric, boolean) to service_role;
revoke execute on function public.equipo_crear(text), public.equipo_invitar(text), public.equipo_cancelar(uuid), public.equipo_ver_invitacion(uuid), public.equipo_unirse(uuid),
  public.equipo_quitar(uuid), public.equipo_panel(), public.equipo_cartera(), public.equipo_enviar(uuid, jsonb, uuid), public.equipo_recoger(), public.equipo_recibido(bigint[]) from public, anon;
grant execute on function public.equipo_crear(text), public.equipo_invitar(text), public.equipo_cancelar(uuid), public.equipo_ver_invitacion(uuid), public.equipo_unirse(uuid),
  public.equipo_quitar(uuid), public.equipo_panel(), public.equipo_cartera(), public.equipo_enviar(uuid, jsonb, uuid), public.equipo_recoger(), public.equipo_recibido(bigint[]) to authenticated;

-- ---------- Para hacerte admin a ti mismo (después de registrarte en la app) ----------
-- update public.perfiles set rol = 'admin' where email = 'TU_CORREO_AQUI';
