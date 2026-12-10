-- Historias de usuario por proyecto | Supabase / PostgreSQL 15+ | Revisión de diciembre de 2026.
-- Este archivo sirve tanto para una instalación nueva como para la actualización del esquema anterior.
-- Ejecutar una sola vez con el propietario en el SQL Editor. Ambos caminos se completan en una transacción.
-- Conserva registros e identificadores. Los datos que no existían se completan con información real.
-- El esquema historias_privado está dedicado a esta aplicación y debe quedar fuera de la Data API.
begin;
do $preparar$
begin
    if to_regclass('public.auditoria_cambios') is not null then
        raise exception 'La revisión con auditoría ya está instalada o existe otro objeto con ese nombre.';
    end if;
    if to_regclass('public.historias_usuario') is null then
        -- Estructura común. Se incorporan abajo las relaciones y permisos de la revisión actual.
        create schema historias_privado;
        revoke all on schema historias_privado from public, anon, authenticated;
        grant usage on schema historias_privado to authenticated;

        create type public.rol_proyecto as enum ('administrador', 'editor', 'lector');
        create type public.estado_historia as enum ('borrador', 'lista', 'en_desarrollo', 'en_revision', 'aceptada');
        create type public.prioridad_historia as enum ('baja', 'media', 'alta');
        create type public.estado_criterio as enum ('pendiente', 'cumplido', 'no_cumplido');

        -- Identidad y acceso a proyectos.
        create table public.perfiles (
            id uuid primary key references auth.users (id) on delete cascade,
            nombre text check (btrim(nombre) <> '')
        );

        create table public.proyectos (
            id uuid primary key default gen_random_uuid(),
            codigo text not null unique check (codigo ~ '^[A-Z][A-Z0-9_]{0,19}$'),
            nombre text not null check (btrim(nombre) <> ''),
            descripcion text,
            creado_en timestamptz not null default now()
        );

        create table public.miembros_proyecto (
            proyecto_id uuid not null references public.proyectos (id) on delete cascade,
            usuario_id uuid not null references public.perfiles (id) on delete restrict,
            rol public.rol_proyecto not null,
            primary key (proyecto_id, usuario_id)
        );
        create index miembros_por_usuario on public.miembros_proyecto (usuario_id, proyecto_id);
        create unique index un_administrador_por_proyecto on public.miembros_proyecto (proyecto_id)
            where rol = 'administrador';

        -- La numeración de historias y la de criterios son globales e independientes.
        create table public.historias_usuario (
            id bigint generated always as identity primary key,
            proyecto_id uuid not null references public.proyectos (id) on delete cascade,
            titulo text not null check (btrim(titulo) <> ''),
            como text not null check (btrim(como) <> ''),
            quiero text not null check (btrim(quiero) <> ''),
            para text not null check (btrim(para) <> ''),
            prioridad public.prioridad_historia not null default 'media',
            estado public.estado_historia not null default 'borrador',
            creada_por uuid default auth.uid() references public.perfiles (id) on delete set null,
            creada_en timestamptz not null default now(),
            actualizada_en timestamptz not null default now(),
            unique (id, proyecto_id)
        );
        create index historias_por_proyecto_estado on public.historias_usuario (proyecto_id, estado, id);
        create index historias_por_autor on public.historias_usuario (creada_por) where creada_por is not null;

        create table public.criterios_aceptacion (
            id bigint generated always as identity primary key,
            historia_id bigint not null references public.historias_usuario (id) on delete cascade,
            orden integer not null check (orden > 0),
            enunciado text not null check (btrim(enunciado) <> ''),
            dado text check (btrim(dado) <> ''),
            cuando text check (btrim(cuando) <> ''),
            entonces text check (btrim(entonces) <> ''),
            estado public.estado_criterio not null default 'pendiente',
            constraint escenario_completo check (num_nonnulls(dado, cuando, entonces) in (0, 3)),
            unique (historia_id, orden) deferrable initially immediate
        );

        create table public.disenos_pantalla (
            id bigint generated always as identity primary key,
            proyecto_id uuid not null references public.proyectos (id) on delete cascade,
            nombre text not null check (btrim(nombre) <> ''),
            url text not null check (
                octet_length(url) <= 2048 and url ~ '^https://[^/[:space:]?#]+([/?#][^[:space:]]*)?$'
            ),
            unique (proyecto_id, url),
            unique (id, proyecto_id)
        );

        -- Las dos claves foráneas compuestas exigen que historia y pantalla pertenezcan al mismo proyecto.
        create table public.historia_diseno (
            historia_id bigint not null,
            diseno_id bigint not null,
            proyecto_id uuid not null,
            primary key (historia_id, diseno_id),
            foreign key (historia_id, proyecto_id)
                references public.historias_usuario (id, proyecto_id) on delete cascade,
            foreign key (diseno_id, proyecto_id)
                references public.disenos_pantalla (id, proyecto_id) on delete cascade
        );
        create index vinculos_por_diseno on public.historia_diseno (diseno_id, proyecto_id);
    else
        if not exists(select 1 from pg_enum where enumtypid=to_regtype('public.rol_proyecto') and enumlabel='administrador') then
            raise exception 'La estructura existente no corresponde a la versión anterior de esta aplicación.';
        end if;
        lock table public.proyectos,public.miembros_proyecto,public.historias_usuario,public.criterios_aceptacion,
             public.disenos_pantalla,public.historia_diseno,public.perfiles in access exclusive mode;
    end if;
end;
$preparar$;

-- Sustituye únicamente las reglas, vistas y funciones de la versión anterior.
drop view if exists public.v_ficha_historia,public.v_ficha_criterio;
drop trigger if exists historias_alta_perfil on auth.users;
drop trigger if exists historia_actualizada on public.historias_usuario;
drop policy if exists perfiles_del_equipo on public.perfiles;
drop policy if exists editar_mi_nombre on public.perfiles;
drop policy if exists leer_proyecto on public.proyectos;
drop policy if exists editar_proyecto on public.proyectos;
drop policy if exists leer_equipo on public.miembros_proyecto;
drop policy if exists agregar_integrante on public.miembros_proyecto;
drop policy if exists cambiar_rol on public.miembros_proyecto;
drop policy if exists retirar_integrante on public.miembros_proyecto;
drop policy if exists leer_historias on public.historias_usuario;
drop policy if exists agregar_historia on public.historias_usuario;
drop policy if exists editar_historia on public.historias_usuario;
drop policy if exists eliminar_historia on public.historias_usuario;
drop policy if exists leer_criterios on public.criterios_aceptacion;
drop policy if exists agregar_criterio on public.criterios_aceptacion;
drop policy if exists editar_criterio on public.criterios_aceptacion;
drop policy if exists eliminar_criterio on public.criterios_aceptacion;
drop policy if exists leer_disenos on public.disenos_pantalla;
drop policy if exists agregar_diseno on public.disenos_pantalla;
drop policy if exists editar_diseno on public.disenos_pantalla;
drop policy if exists eliminar_diseno on public.disenos_pantalla;
drop policy if exists leer_vinculos on public.historia_diseno;
drop policy if exists vincular_pantalla on public.historia_diseno;
drop policy if exists desvincular_pantalla on public.historia_diseno;
drop function if exists public.crear_proyecto(text,text,text),public.transferir_administracion(uuid,uuid);
drop function if exists historias_privado.crear_proyecto(text,text,text),historias_privado.transferir_administracion(uuid,uuid),
    historias_privado.mi_rol(uuid),historias_privado.alta_perfil(),historias_privado.marcar_actualizacion();

-- Campos de negocio y relaciones de la segunda versión.
create temporary table membresias_hu_previas on commit drop as
select proyecto_id, usuario_id, to_jsonb(m) as fila from public.miembros_proyecto m;
drop index public.un_administrador_por_proyecto;
alter type public.rol_proyecto rename to rol_proyecto_v1;
create type public.rol_proyecto as enum ('product_owner','scrum_master','desarrollador','lector');
alter table public.miembros_proyecto alter column rol type public.rol_proyecto
using (case when rol::text = 'administrador' then 'product_owner' else 'lector' end)::public.rol_proyecto;
drop type public.rol_proyecto_v1;
create unique index un_product_owner_por_proyecto on public.miembros_proyecto (proyecto_id)
where rol = 'product_owner';

create table public.departamentos (
    id bigint generated always as identity primary key,
    nombre text not null unique check (btrim(nombre) <> '')
);
alter table public.perfiles
    add column apellidos text check (btrim(apellidos) <> ''),
    add column departamento_id bigint references public.departamentos(id);
create index perfiles_por_departamento on public.perfiles(departamento_id);
alter table public.proyectos
    add column departamento_id bigint references public.departamentos(id),
    add column costo_aprobado_crc numeric check (
        costo_aprobado_crc >= 0 and costo_aprobado_crc < 'Infinity'::numeric
        and costo_aprobado_crc = round(costo_aprobado_crc,2)
    ),
    add constraint proyecto_ficha_completa check (
        departamento_id is not null and costo_aprobado_crc is not null
        and descripcion is not null and btrim(descripcion) <> ''
    ) not valid;
-- NOT VALID conserva filas históricas incompletas. PostgreSQL exige los datos al crear o editar proyectos.
create index proyectos_por_departamento on public.proyectos(departamento_id);

create table public.sistemas (
    id bigint generated always as identity primary key,
    proyecto_id uuid not null references public.proyectos(id) on delete cascade,
    nombre text not null check (btrim(nombre) <> ''),
    unique(proyecto_id,nombre), unique(id,proyecto_id)
);
create table public.epicas (
    id bigint generated always as identity primary key,
    proyecto_id uuid not null references public.proyectos(id) on delete cascade,
    sistema_id bigint not null,
    nombre text not null check (btrim(nombre) <> ''),
    descripcion text not null check (btrim(descripcion) <> ''),
    foreign key(sistema_id,proyecto_id) references public.sistemas(id,proyecto_id),
    unique(id,proyecto_id)
);
create index epicas_por_sistema on public.epicas(sistema_id,proyecto_id);
create index epicas_por_proyecto on public.epicas(proyecto_id);
create table public.roles_funcionales (
    id bigint generated always as identity primary key,
    proyecto_id uuid not null references public.proyectos(id) on delete cascade,
    nombre text not null check (btrim(nombre) <> ''),
    unique(proyecto_id,nombre), unique(id,proyecto_id)
);

alter table public.historias_usuario
    add column epica_id bigint,
    add column rol_usuario_id bigint,
    add column descripcion text check (btrim(descripcion) <> ''),
    add column estimacion_puntos numeric check (
        estimacion_puntos >= 0 and estimacion_puntos < 'Infinity'::numeric
    ),
    add column notas text,
    add foreign key(epica_id,proyecto_id) references public.epicas(id,proyecto_id),
    add foreign key(rol_usuario_id,proyecto_id) references public.roles_funcionales(id,proyecto_id);
-- El UUID del autor es histórico y persiste después de la baja de su cuenta.
alter table public.historias_usuario drop constraint historias_usuario_creada_por_fkey;
insert into public.roles_funcionales(proyecto_id,nombre)
select distinct proyecto_id,como from public.historias_usuario;
update public.historias_usuario h set rol_usuario_id = r.id
from public.roles_funcionales r where r.proyecto_id=h.proyecto_id and r.nombre=h.como;
alter table public.historias_usuario alter column rol_usuario_id set not null, drop column como;
create index historias_por_epica on public.historias_usuario(epica_id,proyecto_id);
create index historias_por_rol_funcional on public.historias_usuario(rol_usuario_id,proyecto_id);

alter table public.disenos_pantalla add column tipo text not null default 'pantalla'
    check (tipo in ('wireframe','pantalla','prototipo'));
-- El proyecto del criterio se conserva en su fila para auditar incluso un borrado en cascada.
alter table public.criterios_aceptacion add column proyecto_id uuid;
update public.criterios_aceptacion c set proyecto_id = h.proyecto_id
from public.historias_usuario h where h.id=c.historia_id;
alter table public.criterios_aceptacion alter column proyecto_id set not null,
    drop constraint criterios_aceptacion_historia_id_fkey,
    add foreign key(historia_id,proyecto_id) references public.historias_usuario(id,proyecto_id) on delete cascade;
create index criterios_por_proyecto on public.criterios_aceptacion(proyecto_id);

create table public.dependencias_historia (
    proyecto_id uuid not null,
    historia_id bigint not null,
    depende_de_id bigint not null,
    primary key(historia_id,depende_de_id),
    check (historia_id <> depende_de_id),
    foreign key(historia_id,proyecto_id) references public.historias_usuario(id,proyecto_id) on delete cascade,
    foreign key(depende_de_id,proyecto_id) references public.historias_usuario(id,proyecto_id) on delete cascade
);
create index dependencias_inversas on public.dependencias_historia(depende_de_id,proyecto_id);
create table historias_privado.control_dependencias (
    proyecto_id uuid primary key references public.proyectos(id) on delete cascade,
    revision bigint not null
);
revoke all on historias_privado.control_dependencias from public, anon, authenticated, service_role;

create table public.auditoria_cambios (
    id bigint generated always as identity primary key,
    fecha timestamptz not null default clock_timestamp(),
    transaccion bigint not null default txid_current(),
    operacion text not null check (operacion in ('BASE','INSERT','UPDATE','DELETE')),
    entidad text not null, clave jsonb not null,
    proyecto_id uuid, historia_id bigint, perfil_id uuid,
    actor_id uuid, actor_nombre text, rol_actor public.rol_proyecto, rol_bd text not null,
    antes jsonb, despues jsonb
);
-- Los identificadores históricos sobreviven a bajas de personas, historias y proyectos.
create index auditoria_por_proyecto on public.auditoria_cambios(proyecto_id,id);
create index auditoria_por_historia on public.auditoria_cambios(historia_id,id) where historia_id is not null;
create index auditoria_por_perfil on public.auditoria_cambios(perfil_id,id) where perfil_id is not null;

-- Cuentas, membresías y acceso desde Supabase Auth.
create function historias_privado.alta_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    insert into public.perfiles(id,nombre,apellidos) values(
        new.id, coalesce(nullif(btrim(new.raw_user_meta_data->>'nombre'),''),
                         nullif(btrim(new.raw_user_meta_data->>'full_name'),'')),
        nullif(btrim(new.raw_user_meta_data->>'apellidos'),''));
    return new;
end;
$$;
create trigger historias_alta_perfil after insert on auth.users
for each row execute function historias_privado.alta_perfil();
insert into public.perfiles(id,nombre,apellidos)
select id, coalesce(nullif(btrim(raw_user_meta_data->>'nombre'),''),
                    nullif(btrim(raw_user_meta_data->>'full_name'),'')),
       nullif(btrim(raw_user_meta_data->>'apellidos'),'')
from auth.users on conflict(id) do nothing;

create function historias_privado.mi_rol(p_proyecto_id uuid) returns public.rol_proyecto
language sql stable security definer set search_path = '' as $$
    select rol from public.miembros_proyecto
    where proyecto_id=p_proyecto_id and usuario_id=(select auth.uid());
$$;
create function historias_privado.perfil_completo() returns boolean
language sql stable security definer set search_path = '' as $$
    select exists(select 1 from public.perfiles where id=(select auth.uid())
        and nombre is not null and apellidos is not null and departamento_id is not null);
$$;
create function historias_privado.es_po(p_proyecto_id uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
    select historias_privado.mi_rol(p_proyecto_id)='product_owner' and historias_privado.perfil_completo();
$$;
create function historias_privado.crear_proyecto(p_codigo text,p_nombre text,p_descripcion text,
    p_departamento_id bigint,p_costo_aprobado_crc numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_proyecto uuid;
begin
    if not historias_privado.perfil_completo() or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
        raise exception 'Se requiere una cuenta registrada con perfil completo.' using errcode='42501';
    end if;
    insert into public.proyectos(codigo,nombre,descripcion,departamento_id,costo_aprobado_crc)
    values(upper(btrim(p_codigo)),btrim(p_nombre),p_descripcion,p_departamento_id,p_costo_aprobado_crc)
    returning id into v_proyecto;
    insert into public.miembros_proyecto(proyecto_id,usuario_id,rol)
    values(v_proyecto,auth.uid(),'product_owner');
    return v_proyecto;
end;
$$;
create function public.crear_proyecto(p_codigo text,p_nombre text,p_descripcion text,
    p_departamento_id bigint,p_costo_aprobado_crc numeric) returns uuid
language sql security invoker set search_path = '' as $$
    select historias_privado.crear_proyecto(p_codigo,p_nombre,p_descripcion,p_departamento_id,p_costo_aprobado_crc);
$$;

create function historias_privado.transferir_product_owner(p_proyecto_id uuid,p_nuevo_po uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_actual uuid := auth.uid();
begin
    perform 1 from public.miembros_proyecto where proyecto_id=p_proyecto_id and usuario_id=v_actual
        and rol='product_owner' and historias_privado.perfil_completo() for update;
    if not found then raise exception 'Se requiere el Product Owner del proyecto.' using errcode='42501'; end if;
    if p_nuevo_po=v_actual then return; end if;
    perform 1 from public.miembros_proyecto m
    join public.perfiles p on p.id=m.usuario_id where m.proyecto_id=p_proyecto_id
        and m.usuario_id=p_nuevo_po and p.nombre is not null and p.apellidos is not null
        and p.departamento_id is not null for update of m;
    if not found then raise exception 'La nueva persona debe integrar el proyecto y completar su perfil.'
        using errcode='23503'; end if;
    update public.miembros_proyecto set rol='lector' where proyecto_id=p_proyecto_id and usuario_id=v_actual;
    update public.miembros_proyecto set rol='product_owner' where proyecto_id=p_proyecto_id and usuario_id=p_nuevo_po;
end;
$$;
create function public.transferir_product_owner(p_proyecto_id uuid,p_nuevo_po uuid) returns void
language sql security invoker set search_path = '' as $$
    select historias_privado.transferir_product_owner(p_proyecto_id,p_nuevo_po);
$$;

create function historias_privado.validar_historia() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
    if tg_op='INSERT' then
        if new.epica_id is null or new.descripcion is null then
            raise exception 'La historia requiere épica y descripción.' using errcode='23514';
        end if;
        new.creada_por := auth.uid();
        new.creada_en := statement_timestamp();
        new.actualizada_en := new.creada_en;
        return new;
    end if;
    if (old.id,old.proyecto_id,old.creada_por,old.creada_en) is distinct from
       (new.id,new.proyecto_id,new.creada_por,new.creada_en) then
        raise exception 'Identidad, proyecto y autoría de origen son inmutables.' using errcode='42501';
    end if;
    if current_user='authenticated' and historias_privado.mi_rol(old.proyecto_id) is distinct from 'product_owner'
       and (to_jsonb(new) - array['estimacion_puntos','notas']) is distinct from
           (to_jsonb(old) - array['estimacion_puntos','notas']) then
        raise exception 'Este rol solo puede actualizar la estimación y las notas.' using errcode='42501';
    end if;
    if (old.epica_id is not null and new.epica_id is null)
       or (old.descripcion is not null and new.descripcion is null) then
        raise exception 'La historia debe conservar la épica y la descripción.' using errcode='23514';
    end if;
    if new is distinct from old then new.actualizada_en := statement_timestamp(); end if;
    return new;
end;
$$;
create trigger validar_historia before insert or update on public.historias_usuario
for each row execute function historias_privado.validar_historia();

create function historias_privado.proyecto_del_criterio() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
    select h.proyecto_id into new.proyecto_id from public.historias_usuario h where h.id=new.historia_id;
    if not found then raise exception 'La historia debe existir y ser visible.' using errcode='23503'; end if;
    return new;
end;
$$;
create trigger completar_proyecto_criterio before insert on public.criterios_aceptacion
for each row execute function historias_privado.proyecto_del_criterio();

create function historias_privado.validar_dependencia() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if current_setting('role',true)='authenticated' and not coalesce(historias_privado.es_po(new.proyecto_id),false) then
        raise exception 'Se requiere el Product Owner del proyecto.' using errcode='42501';
    end if;
    if tg_op='UPDATE' then
        raise exception 'Para reemplazar una dependencia, retire el vínculo anterior.' using errcode='23514';
    end if;
    -- Escribir en la fila de control serializa las altas del mismo proyecto, aun con dos sesiones.
    insert into historias_privado.control_dependencias as c(proyecto_id,revision) values(new.proyecto_id,1)
    on conflict(proyecto_id) do update set revision=c.revision+1;
    if exists (
        with recursive previas(id) as (
            select new.depende_de_id
            union
            select d.depende_de_id from public.dependencias_historia d join previas p on d.historia_id=p.id
            where d.proyecto_id=new.proyecto_id
        ) select 1 from previas where id=new.historia_id
    ) then raise exception 'La dependencia formaría un ciclo.' using errcode='23514'; end if;
    return new;
end;
$$;
create trigger validar_dependencia before insert or update on public.dependencias_historia
for each row execute function historias_privado.validar_dependencia();

-- Auditoría transaccional. La huella de identidad conserva los UUID aunque una cuenta se dé de baja.
create function historias_privado.escribir_evento(p_entidad text,p_operacion text,p_antes jsonb,p_despues jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
    v_fila jsonb := coalesce(p_despues,p_antes);
    v_actor uuid := auth.uid();
    v_nombre text;
    v_rol public.rol_proyecto;
    v_clave jsonb;
    v_proyecto uuid;
    v_historia bigint;
    v_perfil uuid;
begin
    if p_entidad='proyectos' then v_proyecto := (v_fila->>'id')::uuid;
    else v_proyecto := (v_fila->>'proyecto_id')::uuid; end if;
    if p_entidad='historias_usuario' then v_historia := (v_fila->>'id')::bigint;
    else v_historia := (v_fila->>'historia_id')::bigint; end if;
    if p_entidad='perfiles' then v_perfil := (v_fila->>'id')::uuid; end if;
    v_clave := case p_entidad
        when 'miembros_proyecto' then jsonb_build_object('proyecto_id',v_proyecto,'usuario_id',v_fila->'usuario_id')
        when 'historia_diseno' then jsonb_build_object('historia_id',v_historia,'diseno_id',v_fila->'diseno_id')
        when 'dependencias_historia' then jsonb_build_object('historia_id',v_historia,'depende_de_id',v_fila->'depende_de_id')
        else jsonb_build_object('id',v_fila->'id') end;
    if v_actor is not null then
        select nullif(btrim(concat_ws(' ',nombre,apellidos)),'') into v_nombre
        from public.perfiles where id=v_actor;
        if p_entidad='miembros_proyecto' and (v_fila->>'usuario_id')::uuid=v_actor
           and p_operacion in ('UPDATE','DELETE') then
            v_rol := (p_antes->>'rol')::public.rol_proyecto;
        elsif v_proyecto is not null then
            select rol into v_rol from public.miembros_proyecto
            where proyecto_id=v_proyecto and usuario_id=v_actor;
        end if;
    end if;
    insert into public.auditoria_cambios(
        operacion,entidad,clave,proyecto_id,historia_id,perfil_id,actor_id,actor_nombre,rol_actor,rol_bd,antes,despues)
    values(p_operacion,p_entidad,v_clave,v_proyecto,v_historia,v_perfil,v_actor,v_nombre,v_rol,
           coalesce(nullif(current_setting('role',true),'none'),session_user),p_antes,p_despues);
end;
$$;
create function historias_privado.auditar_fila() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_antes jsonb; v_despues jsonb;
begin
    if tg_op <> 'INSERT' then v_antes := to_jsonb(old); end if;
    if tg_op <> 'DELETE' then v_despues := to_jsonb(new); end if;
    if v_antes is distinct from v_despues then
        perform historias_privado.escribir_evento(tg_table_name,tg_op,v_antes,v_despues);
    end if;
    return null;
end;
$$;
create function historias_privado.bloquear_reescritura() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
    raise exception 'Operación bloqueada para preservar el historial de cambios.' using errcode='42501';
end;
$$;
create trigger auditoria_solo_anexar before update or delete on public.auditoria_cambios
for each statement execute function historias_privado.bloquear_reescritura();
create trigger auditoria_sin_truncado before truncate on public.auditoria_cambios
for each statement execute function historias_privado.bloquear_reescritura();

do $instalar_auditoria$
declare tabla text;
begin
    foreach tabla in array array['departamentos','perfiles','proyectos','miembros_proyecto','sistemas',
        'epicas','roles_funcionales','historias_usuario','criterios_aceptacion','disenos_pantalla',
        'historia_diseno','dependencias_historia'] loop
        -- BASE es el estado conocido al instalar la auditoría. Para membresías retiene el rol previo.
        if tabla='miembros_proyecto' then
            perform historias_privado.escribir_evento(tabla,'BASE',prev.fila,to_jsonb(m))
            from public.miembros_proyecto m join pg_temp.membresias_hu_previas prev using(proyecto_id,usuario_id);
        else
            execute format('select historias_privado.escribir_evento(%L,''BASE'',null,to_jsonb(t)) from public.%I t',
                           tabla,tabla);
        end if;
        execute format('create trigger registrar_cambio after insert or update or delete on public.%I
            for each row execute function historias_privado.auditar_fila()',tabla);
        execute format('create trigger exigir_baja_por_fila before truncate on public.%I
            for each statement execute function historias_privado.bloquear_reescritura()',tabla);
    end loop;
end;
$instalar_auditoria$;

-- La API consulta los datos con sesión. Los permisos de columna protegen identificadores y fechas.
do $permisos$
declare tabla text; columnas text;
begin
    foreach tabla in array array['departamentos','perfiles','proyectos','miembros_proyecto','sistemas',
        'epicas','roles_funcionales','historias_usuario','criterios_aceptacion','disenos_pantalla',
        'historia_diseno','dependencias_historia','auditoria_cambios'] loop
        execute format('alter table public.%I enable row level security',tabla);
        execute format('revoke all on table public.%I from public,anon,authenticated',tabla);
        select string_agg(quote_ident(a.attname),',' order by a.attnum) into columnas
        from pg_attribute a where a.attrelid=format('public.%I',tabla)::regclass and a.attnum>0 and not a.attisdropped;
        execute format('revoke all (%s) on table public.%I from public,anon,authenticated',columnas,tabla);
        execute format('grant select on public.%I to authenticated',tabla);
    end loop;
end;
$permisos$;
grant usage on schema public,historias_privado to authenticated;
revoke all on all functions in schema historias_privado from public,anon,authenticated,service_role;
grant execute on function historias_privado.mi_rol(uuid),historias_privado.perfil_completo(),
    historias_privado.es_po(uuid),historias_privado.crear_proyecto(text,text,text,bigint,numeric),
    historias_privado.transferir_product_owner(uuid,uuid) to authenticated;
revoke all on function public.crear_proyecto(text,text,text,bigint,numeric),
    public.transferir_product_owner(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.crear_proyecto(text,text,text,bigint,numeric),
    public.transferir_product_owner(uuid,uuid) to authenticated;
revoke all on sequence public.departamentos_id_seq,public.sistemas_id_seq,public.epicas_id_seq,
    public.roles_funcionales_id_seq,public.historias_usuario_id_seq,public.criterios_aceptacion_id_seq,
    public.disenos_pantalla_id_seq,public.auditoria_cambios_id_seq from public,anon,authenticated;
-- service_role también queda sin escritura directa en auditoría.
revoke all on public.auditoria_cambios from service_role;
revoke all on sequence public.auditoria_cambios_id_seq from service_role;
grant select on public.auditoria_cambios to service_role;

grant update(nombre,apellidos,departamento_id) on public.perfiles to authenticated;
grant update(nombre,descripcion,departamento_id,costo_aprobado_crc) on public.proyectos to authenticated;
grant insert(proyecto_id,usuario_id,rol),update(rol),delete on public.miembros_proyecto to authenticated;
grant insert(proyecto_id,nombre),update(nombre),delete on public.sistemas,public.roles_funcionales to authenticated;
grant insert(proyecto_id,sistema_id,nombre,descripcion),update(sistema_id,nombre,descripcion),delete on public.epicas to authenticated;
grant insert(proyecto_id,titulo,epica_id,rol_usuario_id,quiero,para,prioridad,estimacion_puntos,descripcion,notas,estado),
    update(titulo,epica_id,rol_usuario_id,quiero,para,prioridad,estimacion_puntos,descripcion,notas,estado),
    delete on public.historias_usuario to authenticated;
grant insert(historia_id,orden,enunciado,dado,cuando,entonces,estado),
    update(orden,enunciado,dado,cuando,entonces,estado),delete on public.criterios_aceptacion to authenticated;
grant insert(proyecto_id,nombre,url,tipo),update(nombre,url,tipo),delete on public.disenos_pantalla to authenticated;
grant insert(proyecto_id,historia_id,diseno_id),delete on public.historia_diseno to authenticated;
grant insert(proyecto_id,historia_id,depende_de_id),delete on public.dependencias_historia to authenticated;

create policy consultar_departamentos on public.departamentos for select to authenticated using(true);
create policy consultar_perfiles on public.perfiles for select to authenticated
using(id=(select auth.uid()) or exists(select 1 from public.miembros_proyecto m where m.usuario_id=perfiles.id));
create policy completar_mi_perfil on public.perfiles for update to authenticated
using(id=(select auth.uid()))
with check(id=(select auth.uid()) and nombre is not null and apellidos is not null and departamento_id is not null);

create policy consultar_proyecto on public.proyectos for select to authenticated using(historias_privado.mi_rol(id) is not null);
create policy modificar_proyecto on public.proyectos for update to authenticated
using(historias_privado.es_po(id)) with check(historias_privado.es_po(id));
create policy consultar_equipo on public.miembros_proyecto for select to authenticated
using(historias_privado.mi_rol(proyecto_id) is not null);
create policy agregar_integrante on public.miembros_proyecto for insert to authenticated
with check(historias_privado.es_po(proyecto_id) and rol <> 'product_owner');
create policy cambiar_rol on public.miembros_proyecto for update to authenticated
using(historias_privado.es_po(proyecto_id) and rol <> 'product_owner')
with check(historias_privado.es_po(proyecto_id) and rol <> 'product_owner');
create policy retirar_integrante on public.miembros_proyecto for delete to authenticated
using(historias_privado.es_po(proyecto_id) and rol <> 'product_owner');

create policy consultar_historias on public.historias_usuario for select to authenticated
using(historias_privado.mi_rol(proyecto_id) is not null);
create policy crear_historia on public.historias_usuario for insert to authenticated
with check(historias_privado.es_po(proyecto_id) and creada_por=(select auth.uid()));
-- El trigger validar_historia comprueba además los campos que puede modificar cada rol.
create policy modificar_historia on public.historias_usuario for update to authenticated
using(historias_privado.mi_rol(proyecto_id) in ('product_owner','scrum_master','desarrollador') and (select historias_privado.perfil_completo()))
with check(historias_privado.mi_rol(proyecto_id) in ('product_owner','scrum_master','desarrollador') and (select historias_privado.perfil_completo()));
create policy eliminar_historia on public.historias_usuario for delete to authenticated using(historias_privado.es_po(proyecto_id));

do $politicas_contenido$
declare tabla text;
begin
    foreach tabla in array array['sistemas','epicas','roles_funcionales','criterios_aceptacion','disenos_pantalla',
                                 'historia_diseno','dependencias_historia'] loop
        execute format('create policy leer_equipo on public.%I for select to authenticated
            using(historias_privado.mi_rol(proyecto_id) is not null)',tabla);
        execute format('create policy alta_po on public.%I for insert to authenticated with check(historias_privado.es_po(proyecto_id))',tabla);
        execute format('create policy baja_po on public.%I for delete to authenticated using(historias_privado.es_po(proyecto_id))',tabla);
        if tabla not in ('historia_diseno','dependencias_historia') then
            execute format('create policy edicion_po on public.%I for update to authenticated
                using(historias_privado.es_po(proyecto_id)) with check(historias_privado.es_po(proyecto_id))',tabla);
        end if;
    end loop;
end;
$politicas_contenido$;
create policy leer_historial on public.auditoria_cambios for select to authenticated
using ((proyecto_id is not null and historias_privado.mi_rol(proyecto_id) is not null)
       or (entidad='perfiles' and perfil_id=(select auth.uid())));

-- Dos consultas para el sitio. Las colecciones se agregan por separado para evitar duplicados.
create view public.v_ficha_historia with (security_invoker=true) as
select h.id,'HU-'||h.id as codigo_historia,h.proyecto_id,p.codigo as codigo_proyecto,p.nombre as nombre_proyecto,
       h.titulo,r.nombre as como,h.quiero,h.para,h.prioridad,h.estado,h.creada_por,h.creada_en,h.actualizada_en,
       coalesce((select jsonb_agg(jsonb_build_object(
           'id',c.id,'codigo','CA-'||c.id,'orden',c.orden,'enunciado',c.enunciado,'dado',c.dado,
           'cuando',c.cuando,'entonces',c.entonces,'estado',c.estado) order by c.orden)
           from public.criterios_aceptacion c where c.historia_id=h.id),'[]'::jsonb) as criterios,
       coalesce(pantallas.disenos,'[]'::jsonb) as disenos,
       h.epica_id,'EP-'||e.id as codigo_epica,e.nombre as epica,e.descripcion as descripcion_epica,
       e.sistema_id,s.nombre as sistema,h.rol_usuario_id,h.estimacion_puntos,h.descripcion,h.notas,
       coalesce(pantallas.wireframes,'[]'::jsonb) as wireframes,
       coalesce((select jsonb_agg(jsonb_build_object('id',prev.id,'codigo','HU-'||prev.id,'titulo',prev.titulo)
                                    order by prev.id)
           from public.dependencias_historia d join public.historias_usuario prev on prev.id=d.depende_de_id
           where d.historia_id=h.id),'[]'::jsonb) as dependencias
from public.historias_usuario h join public.proyectos p on p.id=h.proyecto_id
join public.roles_funcionales r on r.id=h.rol_usuario_id
left join public.epicas e on e.id=h.epica_id left join public.sistemas s on s.id=e.sistema_id
left join lateral (
    select jsonb_agg(x.dato order by x.nombre,x.id) as disenos,
           jsonb_agg(x.dato order by x.nombre,x.id) filter(where x.tipo='wireframe') as wireframes
    from (
        select d.id,d.nombre,d.tipo,jsonb_build_object('id',d.id,'nombre',d.nombre,'url',d.url,'tipo',d.tipo) as dato
        from public.historia_diseno hd join public.disenos_pantalla d on d.id=hd.diseno_id
        where hd.historia_id=h.id
    ) x
) pantallas on true;

create view public.v_ficha_criterio with (security_invoker=true) as
select c.id,'CA-'||c.id as codigo_criterio,c.enunciado,c.dado,c.cuando,c.entonces,c.orden,c.estado,
       h.id as historia_id,'HU-'||h.id as codigo_historia,h.titulo as titulo_historia,
       p.id as proyecto_id,p.codigo as codigo_proyecto,p.nombre as nombre_proyecto,h.epica_id,e.nombre as epica
from public.criterios_aceptacion c join public.historias_usuario h on h.id=c.historia_id
join public.proyectos p on p.id=h.proyecto_id left join public.epicas e on e.id=h.epica_id;
revoke all on public.v_ficha_historia,public.v_ficha_criterio from public,anon,authenticated;
grant select on public.v_ficha_historia,public.v_ficha_criterio to authenticated;
commit;

-- Puesta en uso en Supabase (esquema public expuesto y esquema historias_privado sin exponer).
-- 1. Dar de alta los departamentos reales desde el SQL Editor o una operación administrativa autorizada.
--    Ejemplo: insert into public.departamentos(nombre) values ('Innovación Estratégica') returning id;
-- 2. Cada usuario autenticado actualiza su propia fila de perfiles con nombre, apellidos y departamento_id.
-- 3. Con la sesión de ese usuario, crear el proyecto (el importe 0 es válido):
--    supabase.rpc('crear_proyecto', {p_codigo:'APP',p_nombre:'App CFIA',p_descripcion:'Servicios móviles',
--        p_departamento_id:departamentoId,p_costo_aprobado_crc:0})
-- 4. El Product Owner crea el sistema, la épica y el rol funcional, e incorpora a los integrantes por UUID.
--    La nueva historia referencia epica_id y rol_usuario_id. El servidor asigna el código HU y la autoría.
-- 5. Edición parcial del Scrum Máster o Desarrollador con su sesión:
--    supabase.from('historias_usuario').update({estimacion_puntos:5,notas:'Revisado en refinamiento'}).eq('id',historiaId)
-- 6. Fichas e historial. Usar identificadores reales del proyecto:
--    select * from public.v_ficha_historia where id=42;
--    select * from public.v_ficha_criterio where id=108;
--    select fecha,entidad,operacion,actor_id,actor_nombre,rol_actor,rol_bd,antes,despues
--    from public.auditoria_cambios where historia_id=42 order by id;
--    Para cambios de definición compartida (p. ej. renombrar una épica o editar la URL de un diseño),
--    consultar el historial por proyecto_id y la clave de la entidad.
