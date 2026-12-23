-- Manutenção: inclui o Passe da Temporada e o Sobre.
-- O banco passa a conferir só o formato da chave. A lista de áreas fica no app
-- (src/lib/maintenance.ts) e o servidor a valida antes de gravar, então uma aba
-- nova não precisa mais de SQL.
alter table public.app_area_maintenance
  drop constraint if exists app_area_maintenance_area_key_check;

alter table public.app_area_maintenance
  add constraint app_area_maintenance_area_key_check check (area_key ~ '^[a-z][a-z_]{1,39}$');

insert into public.app_area_maintenance (area_key, enabled, message)
select area_key, false, 'Esta seção está passando por uma manutenção temporária. Voltaremos em breve.'
from unnest(array['pass','about']) as area_key
on conflict (area_key) do nothing;
