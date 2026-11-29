-- 20261129185800 ampliar_acoes_regras_personalizadas
alter table public.personalized_rules drop constraint personalized_rules_acao_check, add constraint personalized_rules_acao_check check (acao in ('mensagem','orientacao','alerta','substituir_exercicio','suspender_exercicio','suspender_treino')), add constraint personalized_rules_variaveis_restritas_check check (campo not in ('mood','activity_level','airway_dryness') or acao in ('mensagem','orientacao','alerta'));

-- 20261129190514 estrutura_adaptacoes_treino
alter table public.personalized_rules add column exercicio_alvo_id uuid, add column exercicio_alternativo_id uuid, add column exercicio_alternativo jsonb, add column prescricao_alternativa jsonb, add constraint regras_adaptacao_config check (acao not in ('substituir_exercicio','suspender_exercicio','suspender_treino') or (not ativa and exercicio_alvo_id is null and exercicio_alternativo_id is null and exercicio_alternativo is null and prescricao_alternativa is null));
alter table public.personalized_rule_events add column exercicio_alvo_id uuid, add column exercicio_alternativo_id uuid, add column exercicio_alternativo jsonb, add column prescricao_alternativa jsonb, add column data_referencia date;
update public.personalized_rule_events set data_referencia=(executed_at at time zone 'America/Sao_Paulo')::date where data_referencia is null;
alter table public.personalized_rule_events alter column data_referencia set default ((now() at time zone 'America/Sao_Paulo')::date), alter column data_referencia set not null;

-- 20261129190625 gatilho_diario_adaptacoes
CREATE OR REPLACE FUNCTION private.executar_regras_diario()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record; v jsonb; ok boolean;

begin
 if tg_op='UPDATE' then
 for r in select * from public.personalized_rule_events where registro_id=new.id and invalidated_at is null loop
 v:=to_jsonb(new)->(r.condicao->>'campo');
 if v is not distinct from (to_jsonb(old)->(r.condicao->>'campo')) then continue; end if;
 ok:=case when v is null or v='null'::jsonb or jsonb_typeof(v)<>jsonb_typeof(r.condicao->'valor') then false
 else case r.condicao->>'operador' when 'eq' then v=r.condicao->'valor' when 'ne' then v<>r.condicao->'valor'
 when 'gt' then v>r.condicao->'valor' when 'gte' then v>=r.condicao->'valor' when 'lt' then v<r.condicao->'valor' when 'lte' then v<=r.condicao->'valor' else false end end;
 if not ok then update public.personalized_rule_events set invalidated_at=now() where id=r.id; end if;
 end loop;
 end if;
 for r in select * from public.personalized_rules where patient_id=new.patient_id and ativa
 and private.is_professional(physiotherapist_id) and private.has_care_link(physiotherapist_id,patient_id)
 loop
 v:=to_jsonb(new)->r.campo;
 if tg_op='UPDATE' then if v is not distinct from (to_jsonb(old)->r.campo) then continue; end if; end if;
 if v is null or v='null'::jsonb or jsonb_typeof(v)<>jsonb_typeof(r.valor) then continue; end if;
 ok:=case r.operador when 'eq' then v=r.valor when 'ne' then v<>r.valor
 when 'gt' then v>r.valor when 'gte' then v>=r.valor when 'lt' then v<r.valor when 'lte' then v<=r.valor else false end;
 if ok then
 insert into public.personalized_rule_events(regra_id,registro_id,patient_id,physiotherapist_id,versao,acao,conteudo,condicao,exercicio_alvo_id,exercicio_alternativo_id,exercicio_alternativo,prescricao_alternativa,data_referencia)
 values(r.id,new.id,new.patient_id,r.physiotherapist_id,r.versao,r.acao,r.conteudo,
 jsonb_build_object('campo',r.campo,'operador',r.operador,'valor',r.valor,'observado',v),r.exercicio_alvo_id,r.exercicio_alternativo_id,r.exercicio_alternativo,r.prescricao_alternativa,(new.recorded_at at time zone 'America/Sao_Paulo')::date)
 on conflict(regra_id,registro_id) do update set invalidated_at=null where public.personalized_rule_events.invalidated_at is not null and public.personalized_rule_events.versao=excluded.versao and public.personalized_rule_events.acao=excluded.acao;
 end if;
 end loop;
 return new;
exception when others then
 raise warning 'Falha na execução das regras personalizadas';
 return new;
end $function$;

-- 20261129190832 protecao_conclusao_treino_adaptado
alter policy events_access on public.personalized_rule_events using ((patient_id=auth.uid() and acao in ('mensagem','orientacao','substituir_exercicio','suspender_exercicio','suspender_treino')) or (physiotherapist_id=auth.uid() and private.is_professional(auth.uid()) and private.has_care_link(auth.uid(),patient_id)));
create or replace function private.proteger_conclusao_adaptada() returns trigger language plpgsql security invoker set search_path='' as $$
declare e record; item jsonb;
begin
 for e in select * from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and acao in ('suspender_treino','suspender_exercicio','substituir_exercicio') loop
 if e.acao='suspender_treino' then raise exception 'Treino suspenso hoje'; end if;
 for item in select value from jsonb_array_elements(new.exercises) loop
 if item->>'exercise_id' is null then raise exception 'Identificação do exercício obrigatória para treino adaptado'; end if;
 if e.acao='suspender_exercicio' and (item->>'exercise_id'=e.exercicio_alvo_id::text or item->>'exercicio_original_id'=e.exercicio_alvo_id::text) then raise exception 'Exercício suspenso hoje'; end if;
 if e.acao='substituir_exercicio' and item->>'exercise_id'=e.exercicio_alvo_id::text then raise exception 'Exercício original substituído hoje'; end if;
 if e.acao='substituir_exercicio' and item->>'exercicio_original_id'=e.exercicio_alvo_id::text and (item->>'exercise_id' is distinct from e.exercicio_alternativo_id::text or item->>'evento_regra_id' is distinct from e.id::text) then raise exception 'Substituição incompatível'; end if;
 end loop;
 end loop;
 return new;
end $$;
create trigger proteger_conclusao_adaptada before insert on public.workout_sessions for each row execute function private.proteger_conclusao_adaptada();

-- 20261129190935 validacao_configuracao_adaptativa
alter table public.personalized_rules drop constraint regras_adaptacao_config, add constraint regras_adaptacao_config check (
(acao in ('mensagem','orientacao','alerta','suspender_treino') and exercicio_alvo_id is null and exercicio_alternativo_id is null and exercicio_alternativo is null and prescricao_alternativa is null)
or (acao='suspender_exercicio' and exercicio_alvo_id is not null and exercicio_alternativo_id is null and exercicio_alternativo is null and prescricao_alternativa is null)
or (acao='substituir_exercicio' and exercicio_alvo_id is not null and exercicio_alternativo_id is not null and exercicio_alvo_id<>exercicio_alternativo_id and exercicio_alternativo is not null and prescricao_alternativa is not null));
alter table public.personalized_rules add constraint regras_adaptacao_ativacao_preventiva check (not ativa or acao in ('mensagem','orientacao','alerta'));
grant insert(exercicio_alvo_id,exercicio_alternativo_id,prescricao_alternativa), update(exercicio_alvo_id,exercicio_alternativo_id,prescricao_alternativa) on public.personalized_rules to authenticated;
create or replace function private.validar_config_adaptativa() returns trigger language plpgsql security invoker set search_path='' as $$
declare p jsonb; alt jsonb;
begin
 if new.exercicio_alvo_id is not null and not exists(select 1 from public.plan_exercises e join public.care_plans c on c.id=e.plan_id where e.id=new.exercicio_alvo_id and c.patient_id=new.patient_id and c.physiotherapist_id=new.physiotherapist_id) then raise exception 'Exercício original fora do plano'; end if;
 if new.acao='substituir_exercicio' then
 select to_jsonb(e) into alt from public.plan_exercises e join public.care_plans c on c.id=e.plan_id where e.id=new.exercicio_alternativo_id and c.patient_id=new.patient_id and c.physiotherapist_id=new.physiotherapist_id;
 if alt is null then raise exception 'Exercício alternativo fora do plano'; end if;
 p:=new.prescricao_alternativa;
 if p is null or jsonb_typeof(p)<>'object' or coalesce(jsonb_typeof(p->'series'),'')<>'number' or coalesce(p->>'series','') !~ '^[1-9][0-9]*$' or coalesce(jsonb_typeof(p->'frequency'),'')<>'string' or coalesce(jsonb_typeof(p->'instructions'),'')<>'string' or coalesce(btrim(p->>'frequency'),'')='' or coalesce(btrim(p->>'instructions'),'')='' or (coalesce(btrim(p->>'repetitions'),'')='' and coalesce(btrim(p->>'duration'),'')='') then raise exception 'Prescrição alternativa incompleta'; end if;
 new.exercicio_alternativo:=alt;
 else new.exercicio_alternativo:=null; end if;
 if tg_op='UPDATE' then
 if row(new.exercicio_alvo_id,new.exercicio_alternativo_id,new.prescricao_alternativa) is distinct from row(old.exercicio_alvo_id,old.exercicio_alternativo_id,old.prescricao_alternativa) then new.ativa:=false; new.versao:=old.versao+1; end if;
 end if;
 return new;
end $$;
create trigger zz_validar_config_adaptativa before insert or update on public.personalized_rules for each row execute function private.validar_config_adaptativa();

-- 20261129191149 prevenir_conflitos_regras_adaptativas
create or replace function private.prevenir_conflitos_regras() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not new.ativa or new.acao not in ('substituir_exercicio','suspender_exercicio','suspender_treino') then return new; end if;
 if auth.uid() is distinct from new.physiotherapist_id or not coalesce(private.is_professional(auth.uid()),false) or not coalesce(private.has_care_link(auth.uid(),new.patient_id),false) then raise exception 'Operação não autorizada'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.patient_id::text,0));
 if exists(select 1 from (
 select acao,exercicio_alvo_id,exercicio_alternativo_id from public.personalized_rules where patient_id=new.patient_id and id is distinct from new.id and ativa
 union all
 select acao,exercicio_alvo_id,exercicio_alternativo_id from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and (regra_id is distinct from new.id or versao is distinct from new.versao)
 ) r where r.acao in ('substituir_exercicio','suspender_exercicio','suspender_treino') and (new.acao='suspender_treino' or r.acao='suspender_treino' or r.exercicio_alvo_id=new.exercicio_alvo_id or r.exercicio_alvo_id=new.exercicio_alternativo_id or r.exercicio_alternativo_id=new.exercicio_alvo_id or r.exercicio_alternativo_id=new.exercicio_alternativo_id)) then raise exception using errcode='23514',message='Existe uma regra adaptativa incompatível. Revise as regras antes de ativar.'; end if;
 return new;
end $$;
revoke all on function private.prevenir_conflitos_regras() from public,anon,authenticated;
drop trigger if exists zzz_prevenir_conflitos on public.personalized_rules;
create trigger zzz_prevenir_conflitos before insert or update on public.personalized_rules for each row execute function private.prevenir_conflitos_regras();

-- 20261129191334 liberar_ativacao_regras_adaptativas
alter table public.personalized_rules drop constraint regras_adaptacao_ativacao_preventiva;

-- AUD-01: validar identidade e prescrição no servidor, sem confiar no JSON do cliente.
create or replace function private.proteger_conclusao_adaptada() returns trigger language plpgsql security invoker set search_path='' as $$
declare e record; item jsonb; original_id text; prescricao jsonb; chave text; tem_adaptacao boolean;
begin
 select exists(select 1 from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and acao in ('suspender_treino','suspender_exercicio','substituir_exercicio')) into tem_adaptacao;
 if not tem_adaptacao then return new; end if;
 if exists(select 1 from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and acao='suspender_treino') then raise exception 'Treino suspenso hoje'; end if;
 for item in select value from jsonb_array_elements(new.exercises) loop
  if item->>'exercise_id' is null then raise exception 'Identificação do exercício obrigatória para treino adaptado'; end if;
  original_id:=coalesce(item->>'exercicio_original_id',item->>'exercise_id');
  for e in select * from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and acao in ('suspender_exercicio','substituir_exercicio') loop
   if e.acao='suspender_exercicio' and (item->>'exercise_id'=e.exercicio_alvo_id::text or original_id=e.exercicio_alvo_id::text) then raise exception 'Exercício suspenso hoje'; end if;
   if e.acao='substituir_exercicio' and item->>'exercise_id'=e.exercicio_alvo_id::text then raise exception 'Exercício original substituído hoje'; end if;
  end loop;
  if item->>'exercicio_original_id' is not null or item->>'evento_regra_id' is not null then
   select * into e from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and acao='substituir_exercicio' and id::text=item->>'evento_regra_id' and exercicio_alvo_id::text=original_id and exercicio_alternativo_id::text=item->>'exercise_id';
   if not found then raise exception 'Substituição incompatível'; end if;
   if item->>'exercise_name' is distinct from e.exercicio_alternativo->>'exercise_name' then raise exception 'Identidade alternativa incompatível'; end if;
   prescricao:=e.prescricao_alternativa;
   foreach chave in array array['series','repetitions','duration','frequency','instructions'] loop
    if nullif(item->>chave,'') is distinct from nullif(prescricao->>chave,'') then raise exception 'Prescrição alternativa incompatível'; end if;
   end loop;
  else
   if not exists(select 1 from public.plan_exercises x join public.care_plans p on p.id=x.plan_id where p.patient_id=new.patient_id and x.id::text=item->>'exercise_id' and x.exercise_name=item->>'exercise_name') then raise exception 'Exercício fora do plano'; end if;
  end if;
 end loop;
 return new;
end $$;

-- AUD-02: projeção de adaptações vigentes, preservando todos os eventos de origem.
create or replace view public.adaptacoes_treino_vigentes with (security_invoker=true) as
select distinct on (patient_id,regra_id,versao,data_referencia,acao,exercicio_alvo_id,exercicio_alternativo_id,exercicio_alternativo,prescricao_alternativa) *
from public.personalized_rule_events
where invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date
and acao in ('substituir_exercicio','suspender_exercicio','suspender_treino')
order by patient_id,regra_id,versao,data_referencia,acao,exercicio_alvo_id,exercicio_alternativo_id,exercicio_alternativo,prescricao_alternativa,id;
revoke all on public.adaptacoes_treino_vigentes from public,anon,authenticated;
grant select on public.adaptacoes_treino_vigentes to authenticated;

-- AUD-03: histórico de transições mantido separadamente do estado vigente.
alter table public.personalized_rule_events add column historico_transicoes jsonb not null default '[]'::jsonb;
update public.personalized_rule_events
set historico_transicoes=jsonb_build_array(jsonb_build_object('tipo','invalidacao','data',invalidated_at,'origem','estado_anterior_migracao'))
where invalidated_at is not null;
create function private.registrar_transicao_regra() returns trigger language plpgsql security invoker set search_path='' as $audit$
begin
 new.historico_transicoes:=old.historico_transicoes;
 if old.invalidated_at is distinct from new.invalidated_at then
  new.historico_transicoes:=old.historico_transicoes || jsonb_build_array(jsonb_build_object(
   'tipo',case when new.invalidated_at is null then 'reativacao' else 'invalidacao' end,
   'data',clock_timestamp(),'invalidacao_anterior',old.invalidated_at,'invalidacao_atual',new.invalidated_at,
   'registro_id',new.registro_id,'versao',new.versao));
 end if;
 return new;
end $audit$;
create trigger registrar_transicao_regra before update on public.personalized_rule_events
for each row execute function private.registrar_transicao_regra();
revoke execute on function private.registrar_transicao_regra() from public,anon,authenticated;

-- AUD-04: tempos opcionais explicitamente prescritos.
create or replace function private.segundos_validos(valor jsonb) returns boolean
language sql immutable set search_path='' as $aud04$
select case when valor is null or valor='null'::jsonb then true
when jsonb_typeof(valor)<>'number' then false
else (valor::text)::numeric between 0 and 2147483647
and trunc((valor::text)::numeric)=(valor::text)::numeric end;
$aud04$;
alter table public.personalized_rules add constraint regras_tempos_alternativos_validos
check (acao<>'substituir_exercicio' or (private.segundos_validos(prescricao_alternativa->'rest_seconds') and private.segundos_validos(prescricao_alternativa->'inspiratory_hold_seconds')));
create or replace function private.proteger_conclusao_adaptada() returns trigger language plpgsql security invoker set search_path='' as $$
declare e record; item jsonb; original_id text; prescricao jsonb; chave text; tem_adaptacao boolean;
begin
 select exists(select 1 from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and acao in ('suspender_treino','suspender_exercicio','substituir_exercicio')) into tem_adaptacao;
 if not tem_adaptacao then return new; end if;
 if exists(select 1 from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and acao='suspender_treino') then raise exception 'Treino suspenso hoje'; end if;
 for item in select value from jsonb_array_elements(new.exercises) loop
  if item->>'exercise_id' is null then raise exception 'Identificação do exercício obrigatória para treino adaptado'; end if;
  original_id:=coalesce(item->>'exercicio_original_id',item->>'exercise_id');
  for e in select * from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and acao in ('suspender_exercicio','substituir_exercicio') loop
   if e.acao='suspender_exercicio' and (item->>'exercise_id'=e.exercicio_alvo_id::text or original_id=e.exercicio_alvo_id::text) then raise exception 'Exercício suspenso hoje'; end if;
   if e.acao='substituir_exercicio' and item->>'exercise_id'=e.exercicio_alvo_id::text then raise exception 'Exercício original substituído hoje'; end if;
  end loop;
  if item->>'exercicio_original_id' is not null or item->>'evento_regra_id' is not null then
   select * into e from public.personalized_rule_events where patient_id=new.patient_id and invalidated_at is null and data_referencia=(now() at time zone 'America/Sao_Paulo')::date and acao='substituir_exercicio' and id::text=item->>'evento_regra_id' and exercicio_alvo_id::text=original_id and exercicio_alternativo_id::text=item->>'exercise_id';
   if not found then raise exception 'Substituição incompatível'; end if;
   if item->>'exercise_name' is distinct from e.exercicio_alternativo->>'exercise_name' then raise exception 'Identidade alternativa incompatível'; end if;
   prescricao:=e.prescricao_alternativa;
   foreach chave in array array['rest_seconds','inspiratory_hold_seconds'] loop
    if not private.segundos_validos(item->chave) or nullif(item->chave,'null'::jsonb) is distinct from nullif(prescricao->chave,'null'::jsonb) then raise exception 'Prescrição alternativa incompatível'; end if;
   end loop;
   foreach chave in array array['series','repetitions','duration','frequency','instructions'] loop
    if nullif(item->>chave,'') is distinct from nullif(prescricao->>chave,'') then raise exception 'Prescrição alternativa incompatível'; end if;
   end loop;
  else
   if not exists(select 1 from public.plan_exercises x join public.care_plans p on p.id=x.plan_id where p.patient_id=new.patient_id and x.id::text=item->>'exercise_id' and x.exercise_name=item->>'exercise_name') then raise exception 'Exercício fora do plano'; end if;
  end if;
 end loop;
 return new;
end $$;

-- AUD-06: integridade estrutural da prescrição alternativa.
create or replace function private.prescricao_alternativa_valida(p jsonb) returns boolean
language sql immutable set search_path='' as $aud06$
select case when jsonb_typeof(p) is distinct from 'object' then false
when jsonb_typeof(p->'series') is distinct from 'number' then false
else coalesce((p->>'series')::numeric between 1 and 32767
and trunc((p->>'series')::numeric)=(p->>'series')::numeric
and coalesce(jsonb_typeof(p->'repetitions'),'null') in ('null','string')
and coalesce(jsonb_typeof(p->'duration'),'null') in ('null','string')
and jsonb_typeof(p->'frequency')='string'
and jsonb_typeof(p->'instructions')='string'
and coalesce(p->>'frequency','') ~ '[^[:space:]]'
and coalesce(p->>'instructions','') ~ '[^[:space:]]'
and (coalesce(p->>'repetitions','') ~ '[^[:space:]]' or coalesce(p->>'duration','') ~ '[^[:space:]]'),false) end;
$aud06$;
alter table public.personalized_rules add constraint regras_prescricao_alternativa_valida
check (acao<>'substituir_exercicio' or private.prescricao_alternativa_valida(prescricao_alternativa));
