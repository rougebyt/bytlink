-- ─── Enable RLS on all tables ────────────────────────────────────────────────
alter table profiles      enable row level security;
alter table clients       enable row level security;
alter table projects      enable row level security;
alter table project_files enable row level security;
alter table invoices      enable row level security;
alter table portal_tokens enable row level security;
alter table activity_log  enable row level security;
alter table webhook_logs  enable row level security;

-- ─── Profiles ─────────────────────────────────────────────────────────────────
create policy "Users can view own profile"
  on profiles for select using (auth.uid() = id);

create policy "Users can update own profile"
  on profiles for update using (auth.uid() = id);

-- ─── Clients ──────────────────────────────────────────────────────────────────
create policy "Users can CRUD own clients"
  on clients for all using (auth.uid() = user_id);

-- ─── Projects ─────────────────────────────────────────────────────────────────
create policy "Users can CRUD own projects"
  on projects for all using (auth.uid() = user_id);

-- ─── Project Files ────────────────────────────────────────────────────────────
create policy "Users can CRUD files on own projects"
  on project_files for all
  using (
    exists (
      select 1 from projects
      where projects.id = project_files.project_id
        and projects.user_id = auth.uid()
    )
  );

-- ─── Invoices ─────────────────────────────────────────────────────────────────
create policy "Users can CRUD own invoices"
  on invoices for all using (auth.uid() = user_id);

-- ─── Portal Tokens ────────────────────────────────────────────────────────────
-- Freelancer manages tokens; client reads via public API route (no RLS needed there)
create policy "Users can manage tokens for own clients"
  on portal_tokens for all
  using (
    exists (
      select 1 from clients
      where clients.id = portal_tokens.client_id
        and clients.user_id = auth.uid()
    )
  );

-- ─── Activity Log ─────────────────────────────────────────────────────────────
create policy "Users can view own activity"
  on activity_log for select using (auth.uid() = user_id);

create policy "Users can insert own activity"
  on activity_log for insert with check (auth.uid() = user_id);

-- ─── Webhook Logs ─────────────────────────────────────────────────────────────
-- Only service role (server-side) should write; no user access needed
create policy "No direct user access to webhook_logs"
  on webhook_logs for all using (false);

-- ─── Storage Bucket RLS (run after creating bucket in Supabase dashboard) ─────
-- Bucket name: project-files
-- In Supabase Dashboard: Storage → project-files → Policies → add these:

-- SELECT: user owns the project
-- INSERT: user owns the project
-- DELETE: user owns the project
-- Path format: {user_id}/{project_id}/{filename}
