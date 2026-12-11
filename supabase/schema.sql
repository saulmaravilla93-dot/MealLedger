begin;
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  mode text not null default 'personal' check (mode in ('personal','business'))
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  original_servings integer not null check (original_servings between 1 and 1000),
  target_servings integer not null check (target_servings between 1 and 1000),
  budget numeric check (budget between 0 and 100000000),
  packaging numeric not null check (packaging between 0 and 100000000),
  labor numeric not null check (labor between 0 and 100000000),
  overhead numeric not null check (overhead between 0 and 100000000),
  margin numeric not null check (margin between 0 and 99.99),
  updated_at timestamptz not null default now()
);
create index recipes_owner_updated_idx on public.recipes (owner_id, updated_at desc);

create type public.meal_unit as enum ('g','kg','lb','oz','mL','L','count');
create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  position integer not null check (position between 1 and 50),
  name text not null check (length(trim(name)) between 1 and 100),
  quantity numeric not null check (quantity between 0.000001 and 100000000),
  unit public.meal_unit not null,
  package_quantity numeric check (package_quantity between 0.000001 and 100000000),
  package_unit public.meal_unit not null,
  package_price numeric check (package_price between 0 and 100000000),
  unique (recipe_id, position)
);

alter table public.profiles enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
revoke all on public.profiles, public.recipes, public.recipe_ingredients from public, anon, authenticated;
grant select, insert, update, delete on public.profiles, public.recipes, public.recipe_ingredients to authenticated;

create policy own_profile on public.profiles for all to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own_recipe on public.recipes for all to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_ingredients on public.recipe_ingredients for all to authenticated
using (recipe_id in (select r.id from public.recipes r where r.owner_id = (select auth.uid())))
with check (recipe_id in (select r.id from public.recipes r where r.owner_id = (select auth.uid())));

create function public.save_meal_recipe(recipe_id uuid, draft jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  saved uuid;
  details public.recipes;
begin
  if auth.uid() is null or coalesce(jsonb_array_length(draft->'ingredients'),0) not between 1 and 50 then
    raise exception 'Invalid recipe';
  end if;
  details := jsonb_populate_record(null::public.recipes, draft);
  if recipe_id is null then
    insert into public.recipes (name, original_servings, target_servings, budget, packaging, labor, overhead, margin)
      values (details.name, details.original_servings, details.target_servings, details.budget, details.packaging, details.labor, details.overhead, details.margin)
      returning id into saved;
  else
    update public.recipes r set
      name = details.name, original_servings = details.original_servings, target_servings = details.target_servings,
      budget = details.budget, packaging = details.packaging, labor = details.labor, overhead = details.overhead,
      margin = details.margin, updated_at = now()
    where r.id = save_meal_recipe.recipe_id returning r.id into saved;
    if saved is null then raise exception 'Recipe unavailable'; end if;
    delete from public.recipe_ingredients i where i.recipe_id = saved;
  end if;
  insert into public.recipe_ingredients (recipe_id, position, name, quantity, unit, package_quantity, package_unit, package_price)
  select saved, ordinality::integer, i.name, i.quantity, i.unit, i.package_quantity, i.package_unit, i.package_price
  from jsonb_array_elements(draft->'ingredients') with ordinality as entry(item, ordinality)
  cross join lateral jsonb_populate_record(null::public.recipe_ingredients, entry.item) as i;
  return saved;
end;
$$;
revoke execute on function public.save_meal_recipe(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.save_meal_recipe(uuid,jsonb) to authenticated;

create schema if not exists mealledger_private;
grant usage on schema mealledger_private to authenticated;
create table mealledger_private.extraction_quota (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null default now(),
  attempts integer not null default 0 check (attempts between 0 and 5)
);
alter table mealledger_private.extraction_quota enable row level security;

create function mealledger_private.take_extraction_slot() returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  insert into mealledger_private.extraction_quota as q (owner_id, attempts) values (uid, 1)
  on conflict (owner_id) do update
    set attempts = case when q.window_start <= now() - interval '1 hour' then 1 else q.attempts + 1 end,
        window_start = case when q.window_start <= now() - interval '1 hour' then now() else q.window_start end
    where q.attempts < 5 or q.window_start <= now() - interval '1 hour';
  return found;
end;
$$;
revoke execute on function mealledger_private.take_extraction_slot() from public, anon;
grant execute on function mealledger_private.take_extraction_slot() to authenticated;
create function public.take_extraction_slot() returns boolean
language sql security invoker set search_path = '' as $$ select mealledger_private.take_extraction_slot(); $$;
revoke execute on function public.take_extraction_slot() from public, anon;
grant execute on function public.take_extraction_slot() to authenticated;
commit;
