-- Manutenção v2:
--  * block_admins: quando true, nem o Admin entra na área (padrão: Admin entra para testar).
--  * auto_release: quando true, a área volta sozinha ao passar a previsão de retorno.
--  * Novas áreas: streak, exam, wallet, marketplace, notifications e "all" (app inteiro).
alter table public.app_area_maintenance
  add column if not exists block_admins boolean not null default false,
  add column if not exists auto_release boolean not null default true;

alter table public.app_area_maintenance
  drop constraint if exists app_area_maintenance_area_key_check;

alter table public.app_area_maintenance
  add constraint app_area_maintenance_area_key_check check (
    area_key in (
      'all',
      'social','review','library','study','duels','challenges','rank','achievements',
      'shop','inventory','enemies','news','profile','forge','settings',
      'streak','exam','wallet','marketplace','notifications'
    )
  );

insert into public.app_area_maintenance (area_key, enabled, message)
select area_key, false, 'Esta seção está passando por uma manutenção temporária. Voltaremos em breve.'
from unnest(array['all','streak','exam','wallet','marketplace','notifications']) as area_key
on conflict (area_key) do nothing;
