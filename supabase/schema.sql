-- =========================================================
-- Finanças: estrutura do banco de dados no Supabase
-- Cole este arquivo inteiro em SQL Editor > New query > Run.
-- Pode ser executado de novo sem perder dados.
-- =========================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tabelas ----------

-- Um perfil por conta: o nome de usuário e se a pessoa é administradora
create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  usuario text not null unique check (usuario ~ '^[a-z0-9._-]{3,30}$'),
  admin boolean not null default false,
  trocar_senha boolean not null default false,
  criado_em timestamptz not null default now()
);

-- Os dados do Finanças de cada conta, num único documento
create table if not exists public.dados (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  conteudo jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- Pedidos de nova senha, atendidos pelo administrador
create table if not exists public.pedidos_senha (
  id bigint generated always as identity primary key,
  usuario text not null references public.perfis (usuario) on update cascade on delete cascade,
  criado_em timestamptz not null default now(),
  atendido_em timestamptz
);

-- ---------- Regras de acesso ----------
-- Cada pessoa só lê e grava o próprio perfil e os próprios dados.
-- Os pedidos de senha não têm acesso direto: só pelas funções abaixo.

alter table public.perfis enable row level security;
alter table public.dados enable row level security;
alter table public.pedidos_senha enable row level security;

drop policy if exists "perfil: ler o próprio" on public.perfis;
create policy "perfil: ler o próprio" on public.perfis
  for select to authenticated using (auth.uid() = id);

drop policy if exists "dados: ler os próprios" on public.dados;
create policy "dados: ler os próprios" on public.dados
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "dados: criar os próprios" on public.dados;
create policy "dados: criar os próprios" on public.dados
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "dados: alterar os próprios" on public.dados;
create policy "dados: alterar os próprios" on public.dados
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- Automatismos ----------

-- A data de atualização vem sempre do relógio do servidor
create or replace function public.tocar_atualizado_em()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists dados_atualizado_em on public.dados;
create trigger dados_atualizado_em
  before insert or update on public.dados
  for each row execute function public.tocar_atualizado_em();

-- Ao cadastrar uma conta, cria o perfil. O nome de usuário vem do endereço interno
-- (usuario@usuarios.financas.invalid) que o site monta, e não de um campo livre:
-- assim ninguém cadastra um login com o nome de usuário de outra pessoa. Endereços
-- de outros domínios são recusados.
create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_usuario text := lower(split_part(coalesce(new.email, ''), '@', 1));
begin
  if lower(coalesce(new.email, '')) <> v_usuario || '@usuarios.financas.invalid' then
    raise exception 'Cadastro aceito só pelo site do Finanças' using errcode = '22023';
  end if;
  insert into public.perfis (id, usuario) values (new.id, v_usuario);
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil();

-- ---------- Funções chamadas pelo site ----------

-- Qualquer pessoa pode pedir uma nova senha para um usuário.
-- Não revela se o usuário existe e guarda no máximo um pedido aberto por usuário.
create or replace function public.pedir_nova_senha(p_usuario text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_usuario text := lower(trim(p_usuario));
begin
  if exists (select 1 from public.perfis where usuario = v_usuario)
     and not exists (select 1 from public.pedidos_senha where usuario = v_usuario and atendido_em is null) then
    insert into public.pedidos_senha (usuario) values (v_usuario);
  end if;
end $$;

-- A pessoa logada marca que já trocou a senha temporária
create or replace function public.senha_trocada()
returns void language sql security definer set search_path = '' as $$
  update public.perfis set trocar_senha = false where id = auth.uid();
$$;

create or replace function public.eh_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select admin from public.perfis where id = auth.uid()), false);
$$;

-- Administrador: lista os pedidos de nova senha em aberto
create or replace function public.listar_pedidos()
returns table (id bigint, usuario text, criado_em timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eh_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  return query
    select p.id, p.usuario, p.criado_em
    from public.pedidos_senha p
    where p.atendido_em is null
    order by p.criado_em;
end $$;

-- Administrador: gera uma senha temporária para o pedido e a devolve.
-- A senha antiga nunca é lida; a nova fica guardada só como hash (bcrypt).
create or replace function public.redefinir_senha(p_pedido bigint)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_usuario text;
  v_senha text;
  v_alfabeto constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
begin
  if not public.eh_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  select usuario into v_usuario
  from public.pedidos_senha
  where id = p_pedido and atendido_em is null;
  if v_usuario is null then
    raise exception 'Pedido não encontrado ou já atendido' using errcode = 'P0002';
  end if;

  -- 10 caracteres aleatórios, sem letras e números que se confundem (l, 1, o, 0, i)
  select string_agg(substr(v_alfabeto, 1 + get_byte(x.b, i) % length(v_alfabeto), 1), '')
  into v_senha
  from (select extensions.gen_random_bytes(10) as b) x, generate_series(0, 9) as i;

  update auth.users
  set encrypted_password = extensions.crypt(v_senha, extensions.gen_salt('bf', 10)),
      updated_at = now()
  where id = (select id from public.perfis where usuario = v_usuario);

  update public.perfis set trocar_senha = true where usuario = v_usuario;
  update public.pedidos_senha set atendido_em = now() where id = p_pedido;

  return v_senha;
end $$;

-- Administrador: descarta um pedido sem trocar a senha
create or replace function public.descartar_pedido(p_pedido bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.eh_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  update public.pedidos_senha set atendido_em = now() where id = p_pedido and atendido_em is null;
end $$;

-- ---------- Permissões das funções ----------

revoke all on function public.pedir_nova_senha(text) from public;
revoke all on function public.senha_trocada() from public;
revoke all on function public.eh_admin() from public;
revoke all on function public.listar_pedidos() from public;
revoke all on function public.redefinir_senha(bigint) from public;
revoke all on function public.descartar_pedido(bigint) from public;
revoke all on function public.criar_perfil() from public;
revoke all on function public.tocar_atualizado_em() from public;

grant execute on function public.pedir_nova_senha(text) to anon, authenticated;
grant execute on function public.senha_trocada() to authenticated;
grant execute on function public.eh_admin() to authenticated;
grant execute on function public.listar_pedidos() to authenticated;
grant execute on function public.redefinir_senha(bigint) to authenticated;
grant execute on function public.descartar_pedido(bigint) to authenticated;

grant select on public.perfis to authenticated;
grant select, insert, update on public.dados to authenticated;
