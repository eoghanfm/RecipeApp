-- =============================================================================
-- Personal Kitchen & Shareable Recipe App — Initial Schema & RLS Policies
-- Paste this entire file into the Supabase SQL Editor and click "Run".
-- =============================================================================

-- Required for gen_random_uuid()
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Helper trigger function to keep updated_at current
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. recipes
-- -----------------------------------------------------------------------------
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  cover_image_url text,
  ingredients jsonb not null default '[]'::jsonb
    check (jsonb_typeof(ingredients) = 'array'),
  steps jsonb not null default '[]'::jsonb
    check (jsonb_typeof(steps) = 'array'),
  is_public boolean not null default false,
  share_slug text unique,
  forked_from_id uuid references public.recipes(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recipes_user_id_updated_at_idx
  on public.recipes (user_id, updated_at desc);

create index if not exists recipes_share_slug_public_idx
  on public.recipes (share_slug)
  where is_public = true and share_slug is not null;

drop trigger if exists set_recipes_updated_at on public.recipes;
create trigger set_recipes_updated_at
  before update on public.recipes
  for each row
  execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 2. meal_logs
-- -----------------------------------------------------------------------------
create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  photo_url text not null,
  notes text,
  cooked_at timestamptz not null default now()
);

create index if not exists meal_logs_user_id_cooked_at_idx
  on public.meal_logs (user_id, cooked_at desc);

create index if not exists meal_logs_recipe_id_idx
  on public.meal_logs (recipe_id);

-- -----------------------------------------------------------------------------
-- 3. shopping_items
-- -----------------------------------------------------------------------------
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  amount text,
  checked boolean not null default false,
  recipe_id uuid references public.recipes(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists shopping_items_user_id_idx
  on public.shopping_items (user_id, checked, created_at desc);

-- -----------------------------------------------------------------------------
-- 4. staples
-- -----------------------------------------------------------------------------
create table if not exists public.staples (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists staples_user_id_name_unique_idx
  on public.staples (user_id, lower(btrim(name)));

-- =============================================================================
-- Role Grants & Row Level Security (RLS)
-- =============================================================================

grant usage on schema public to anon, authenticated;

-- Public links (/r/[slug]) only need anon SELECT on recipes; RLS restricts to is_public = true.
grant select on table public.recipes to anon;
grant select, insert, update, delete on table public.recipes to authenticated;

-- Private tables: authenticated users only (includes anonymous guests); RLS enforces auth.uid() = user_id.
grant select, insert, update, delete on table public.meal_logs to authenticated;
grant select, insert, update, delete on table public.shopping_items to authenticated;
grant select, insert, update, delete on table public.staples to authenticated;

alter table public.recipes enable row level security;
alter table public.meal_logs enable row level security;
alter table public.shopping_items enable row level security;
alter table public.staples enable row level security;

-- -----------------------------------------------------------------------------
-- RLS: recipes
-- - Anyone (anon or authenticated) can SELECT rows where is_public = true.
-- - Authenticated users (including anonymous guests) can SELECT/INSERT/UPDATE/DELETE
--   their own rows (auth.uid() = user_id).
-- - Anonymous users are blocked from setting is_public = true.
-- -----------------------------------------------------------------------------
drop policy if exists "Public recipes are viewable by anyone" on public.recipes;
create policy "Public recipes are viewable by anyone"
  on public.recipes
  for select
  to anon, authenticated
  using (is_public = true);

drop policy if exists "Users can view their own recipes" on public.recipes;
create policy "Users can view their own recipes"
  on public.recipes
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own recipes" on public.recipes;
create policy "Users can insert their own recipes"
  on public.recipes
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (
      is_public = false
      or (auth.jwt()->>'is_anonymous')::boolean is not true
    )
  );

drop policy if exists "Users can update their own recipes" on public.recipes;
create policy "Users can update their own recipes"
  on public.recipes
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      is_public = false
      or (auth.jwt()->>'is_anonymous')::boolean is not true
    )
  );

drop policy if exists "Users can delete their own recipes" on public.recipes;
create policy "Users can delete their own recipes"
  on public.recipes
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- RLS: meal_logs (strictly private to owner)
-- -----------------------------------------------------------------------------
drop policy if exists "Users can view their own meal logs" on public.meal_logs;
create policy "Users can view their own meal logs"
  on public.meal_logs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own meal logs" on public.meal_logs;
create policy "Users can insert their own meal logs"
  on public.meal_logs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own meal logs" on public.meal_logs;
create policy "Users can update their own meal logs"
  on public.meal_logs
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own meal logs" on public.meal_logs;
create policy "Users can delete their own meal logs"
  on public.meal_logs
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- RLS: shopping_items (strictly private to owner)
-- -----------------------------------------------------------------------------
drop policy if exists "Users can view their own shopping items" on public.shopping_items;
create policy "Users can view their own shopping items"
  on public.shopping_items
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own shopping items" on public.shopping_items;
create policy "Users can insert their own shopping items"
  on public.shopping_items
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own shopping items" on public.shopping_items;
create policy "Users can update their own shopping items"
  on public.shopping_items
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own shopping items" on public.shopping_items;
create policy "Users can delete their own shopping items"
  on public.shopping_items
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- RLS: staples (strictly private to owner)
-- -----------------------------------------------------------------------------
drop policy if exists "Users can view their own staples" on public.staples;
create policy "Users can view their own staples"
  on public.staples
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own staples" on public.staples;
create policy "Users can insert their own staples"
  on public.staples
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own staples" on public.staples;
create policy "Users can update their own staples"
  on public.staples
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own staples" on public.staples;
create policy "Users can delete their own staples"
  on public.staples
  for delete
  to authenticated
  using (auth.uid() = user_id);
