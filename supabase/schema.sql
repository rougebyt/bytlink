-- ─── Enable UUID extension ────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ─── Profiles (extends Supabase Auth) ─────────────────────────────────────────
create table profiles (
  id                 uuid primary key references auth.users on delete cascade,
  full_name          text,
  country            text,
  avatar_url         text,
  plan               text not null default 'free'
                       check (plan in ('free', 'pro', 'agency')),
  stripe_customer_id text,
  created_at         timestamp with time zone default now()
);

-- ─── Clients ──────────────────────────────────────────────────────────────────
create table clients (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references profiles(id) on delete cascade,
  name       text not null,
  email      text,
  company    text,
  avatar_url text,
  created_at timestamp with time zone default now()
);

-- ─── Projects ─────────────────────────────────────────────────────────────────
create table projects (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references profiles(id) on delete cascade,
  client_id   uuid not null references clients(id) on delete cascade,
  title       text not null,
  description text,
  status      text not null default 'todo'
                check (status in ('todo', 'progress', 'review', 'done')),
  due_date    date,
  created_at  timestamp with time zone default now()
);

-- ─── Project Files ────────────────────────────────────────────────────────────
create table project_files (
  id          uuid primary key default uuid_generate_v4(),
  project_id  uuid not null references projects(id) on delete cascade,
  file_name   text not null,
  file_path   text not null,
  file_size   bigint,
  uploaded_by uuid references profiles(id) on delete set null,
  created_at  timestamp with time zone default now()
);

-- ─── Invoices ─────────────────────────────────────────────────────────────────
create table invoices (
  id                uuid primary key default uuid_generate_v4(),
  user_id           uuid not null references profiles(id) on delete cascade,
  project_id        uuid not null references projects(id) on delete cascade,
  amount            numeric(12,2) not null,
  currency          text not null default 'USD',
  status            text not null default 'pending'
                      check (status in ('pending', 'paid', 'overdue')),
  due_date          date,
  chapa_tx_ref      text,
  stripe_session_id text,
  paid_at           timestamp with time zone,
  created_at        timestamp with time zone default now()
);

-- ─── Portal Tokens ────────────────────────────────────────────────────────────
create table portal_tokens (
  id         uuid primary key default uuid_generate_v4(),
  client_id  uuid not null references clients(id) on delete cascade,
  token      text unique not null,
  expires_at timestamp with time zone,
  created_at timestamp with time zone default now()
);

-- ─── Activity Log ─────────────────────────────────────────────────────────────
create table activity_log (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references profiles(id) on delete cascade,
  entity_type text check (entity_type in ('project', 'invoice', 'file', 'client')),
  entity_id   uuid,
  action      text check (action in ('created', 'updated', 'paid', 'uploaded', 'deleted')),
  meta        jsonb,
  created_at  timestamp with time zone default now()
);

-- ─── Webhook Logs ─────────────────────────────────────────────────────────────
create table webhook_logs (
  id           uuid primary key default uuid_generate_v4(),
  provider     text not null check (provider in ('stripe', 'chapa')),
  event_type   text not null,
  payload      jsonb not null,
  processed_at timestamp with time zone default now()
);

-- ─── Trigger: auto-create profile on signup ────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
