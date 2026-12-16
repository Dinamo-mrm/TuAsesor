create table perfiles(id uuid primary key references auth.users on delete cascade, nombre text not null default '',
 rol text not null default 'usuario' check (rol in ('root','admin','usuario')), puede_pruebas boolean not null default false);
create table preguntas(id bigint generated always as identity primary key, enunciado text not null, opciones jsonb not null);
create table claves(pregunta_id bigint primary key references preguntas on delete cascade, correcta int not null);
create table resultados(id bigint generated always as identity primary key, usuario uuid not null references perfiles on delete cascade, puntaje int not null, creado timestamptz not null default now());
create table citas(id bigint generated always as identity primary key, usuario uuid not null default auth.uid() references perfiles on delete cascade, tipo text not null, inicio timestamptz not null);
create function mi_rol() returns text language sql stable security definer set search_path=public as $$ select rol from perfiles where id=auth.uid() $$;
create function nuevo_perfil() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into perfiles(id) values(new.id); return new; end $$;
create trigger al_registrar after insert on auth.users for each row execute function nuevo_perfil();
alter table perfiles enable row level security; alter table preguntas enable row level security; alter table claves enable row level security;
alter table resultados enable row level security; alter table citas enable row level security;
create policy ver on perfiles for select using (id=auth.uid() or mi_rol() in ('root','admin'));
-- admin solo gestiona usuarios; no puede elevar roles
create policy editar on perfiles for update using (mi_rol()='root' or (mi_rol()='admin' and rol='usuario')) with check (mi_rol()='root' or (mi_rol()='admin' and rol='usuario'));
create policy ver on preguntas for select using (mi_rol() in ('root','admin') or exists(select 1 from perfiles where id=auth.uid() and puede_pruebas));
create policy gestionar on preguntas for all using (mi_rol() in ('root','admin'));
create policy gestionar on claves for all using (mi_rol() in ('root','admin'));
create policy ver on resultados for select using (usuario=auth.uid() or mi_rol() in ('root','admin'));
create policy gestionar on citas for all using (usuario=auth.uid() or mi_rol() in ('root','admin'));
