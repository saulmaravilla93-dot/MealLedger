begin;
insert into auth.users (id, email) values
('a0000000-0000-4000-8000-000000000001','rls-fixture-one@example.invalid'),
('b0000000-0000-4000-8000-000000000002','rls-fixture-two@example.invalid');
set local role authenticated;
do $$
declare
  a uuid := 'a0000000-0000-4000-8000-000000000001';
  b uuid := 'b0000000-0000-4000-8000-000000000002';
  saved uuid;
  draft jsonb := '{"name":"Fixture","original_servings":4,"target_servings":8,"packaging":0,"labor":0,"overhead":0,"margin":30,"ingredients":[{"name":"Rice","quantity":300,"unit":"g","package_quantity":1,"package_unit":"kg","package_price":4}]}';
begin
  perform set_config('request.jwt.claim.sub', a::text, true);
  insert into public.profiles(id, mode) values (a, 'business');
  saved := public.save_meal_recipe(null, draft);
  if (select count(*) from public.recipes where id=saved) <> 1
      or (select count(*) from public.recipe_ingredients where recipe_id=saved) <> 1 then
    raise exception 'Save/read failed';
  end if;
  perform public.save_meal_recipe(saved, draft || '{"name":"Edited"}');
  if not exists (select 1 from public.recipes where id=saved and name='Edited') then raise exception 'Edit failed'; end if;
  begin
    perform public.save_meal_recipe(saved, draft || '{"name":"Bad edit","ingredients":[{"name":"Invalid"}]}');
    raise exception 'Expected invalid ingredient to fail';
  exception when not_null_violation then null;
  end;
  if not exists (select 1 from public.recipes where id=saved and name='Edited')
      or (select count(*) from public.recipe_ingredients where recipe_id=saved) <> 1 then raise exception 'Atomicity failed'; end if;
  for i in 1..5 loop if not public.take_extraction_slot() then raise exception 'Quota slot missing'; end if; end loop;
  if public.take_extraction_slot() then raise exception 'Quota exceeded'; end if;
  perform set_config('request.jwt.claim.sub', b::text, true);
  if exists(select 1 from public.recipes where id=saved)
      or exists(select 1 from public.recipe_ingredients where recipe_id=saved)
      or exists(select 1 from public.profiles where id=a) then raise exception 'Cross-user read'; end if;
  if not public.take_extraction_slot() then raise exception 'Quota shared across accounts'; end if;
  update public.recipes set name='Other' where id=saved;
  if found then raise exception 'Cross-user update'; end if;
  delete from public.recipes where id=saved;
  if found then raise exception 'Cross-user delete'; end if;
  begin
    insert into public.recipe_ingredients(recipe_id, position, name, quantity, unit, package_unit)
      values(saved,2,'Other',1,'g','g');
    raise exception 'Cross-user ingredient insert';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', a::text, true);
  delete from public.recipes where id=saved;
  if not found then raise exception 'Own deletion failed'; end if;
end;
$$;
reset role;
do $$
begin
  if has_table_privilege('anon','public.recipes','select') or
     has_table_privilege('anon','public.profiles','select') or
     has_table_privilege('anon','public.recipe_ingredients','select') then raise exception 'Anonymous data access'; end if;
end;
$$;
rollback;
select 'Persistence, atomic edits, RLS, anonymous access and quota checks passed' as result;
