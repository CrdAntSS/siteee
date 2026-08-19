-- Rode este script no SQL Editor do seu projeto Supabase
-- (Painel do Supabase → SQL Editor → New query → colar e rodar)

create extension if not exists "pgcrypto";

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric not null,
  cost numeric not null,
  stock integer not null default 0,
  category text not null,
  emoji text default '📦',
  rating numeric default 4.5,
  created_at timestamptz default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  buyer text not null,
  items jsonb not null,
  total numeric not null,
  created_at timestamptz default now()
);

create table if not exists visitors (
  id integer primary key,
  count integer not null default 0
);
insert into visitors (id, count) values (1, 0)
on conflict (id) do nothing;

-- Habilita Row Level Security
alter table products enable row level security;
alter table orders enable row level security;
alter table visitors enable row level security;

-- ATENÇÃO: estas políticas liberam leitura e escrita para a chave "anon"
-- (necessário porque o site faz as chamadas direto do navegador, sem login
-- de usuário). Isso é aceitável para uma demo/MVP, mas antes de operar com
-- dinheiro real de verdade, o ideal é restringir escrita (insert/update/delete)
-- a um usuário autenticado (ex.: usando Supabase Auth para o painel admin).

create policy "Leitura pública de produtos" on products for select using (true);
create policy "Escrita pública de produtos" on products for insert with check (true);
create policy "Atualização pública de produtos" on products for update using (true);
create policy "Exclusão pública de produtos" on products for delete using (true);

create policy "Leitura pública de pedidos" on orders for select using (true);
create policy "Escrita pública de pedidos" on orders for insert with check (true);

create policy "Leitura pública de visitantes" on visitors for select using (true);
create policy "Atualização pública de visitantes" on visitors for update using (true);
