\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create schema auth;
create schema private;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.profiles(id uuid primary key, role text not null);
create table public.care_links(physiotherapist_id uuid references profiles,patient_id uuid references profiles,primary key(physiotherapist_id,patient_id));
create table public.symptom_records(id uuid primary key default gen_random_uuid(),patient_id uuid references profiles,pain_rest smallint,pain_movement smallint,stiffness text,fatigue text,mood text,activity_level text,dyspnea_rest smallint,dyspnea_exertion smallint,cough_level smallint,secretion_level smallint,airway_dryness smallint);
create function private.is_professional(p uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.profiles where id=p and role='fisioterapeuta')$$;
create function private.has_care_link(p uuid,q uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.care_links where physiotherapist_id=p and patient_id=q)$$;
grant usage on schema auth,private to authenticated;
grant insert on symptom_records to authenticated;
alter table symptom_records enable row level security;
create policy own_insert on symptom_records for insert to authenticated with check(patient_id=auth.uid() and not private.is_professional(auth.uid()));
\ir ../database/2026-11-28_regras_personalizadas.sql
insert into profiles values ('00000000-0000-0000-0000-000000000001','fisioterapeuta'),('00000000-0000-0000-0000-000000000002','paciente'),('00000000-0000-0000-0000-000000000003','paciente'),('00000000-0000-0000-0000-000000000004','fisioterapeuta');
insert into care_links values ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
insert into personalized_rules(patient_id,nome,campo,operador,valor,acao,conteudo) values
('00000000-0000-0000-0000-000000000002','Teste','pain_rest','gte','7','orientacao','Mensagem fictícia'),
('00000000-0000-0000-0000-000000000002','Alerta','pain_rest','gte','7','alerta','Alerta fictício'),
('00000000-0000-0000-0000-000000000002','Inativa','pain_rest','gte','7','mensagem','Não executar');
update personalized_rules set ativa=true where nome in ('Teste','Alerta');
do $$begin
 begin
 insert into personalized_rules(patient_id,nome,campo,operador,valor,acao,conteudo) values ('00000000-0000-0000-0000-000000000003','Inválida','pain_rest','eq','7','mensagem','Teste');
 raise exception 'Vínculo indevido permitido';
 exception when insufficient_privilege then null; end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
insert into symptom_records(patient_id,pain_rest) values ('00000000-0000-0000-0000-000000000002',7),('00000000-0000-0000-0000-000000000002',6),('00000000-0000-0000-0000-000000000002',null);
do $$begin
 if (select count(*) from personalized_rule_events)<>1 then raise exception 'Paciente deve ver somente uma orientação'; end if;
 if (select count(*) from personalized_rules)<>0 then raise exception 'Paciente acessou regras'; end if;
 begin
 insert into personalized_rule_events(regra_id,registro_id,patient_id,physiotherapist_id,versao,acao,conteudo,condicao) values(gen_random_uuid(),gen_random_uuid(),auth.uid(),auth.uid(),1,'mensagem','Teste','{}');
 raise exception 'Evento forjado permitido';
 exception when insufficient_privilege then null; end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
insert into symptom_records(patient_id,pain_rest) values ('00000000-0000-0000-0000-000000000003',10);
do $$begin if exists(select 1 from personalized_rule_events) then raise exception 'Vazamento entre pacientes'; end if; end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $$begin if exists(select 1 from personalized_rules) or exists(select 1 from personalized_rule_events) then raise exception 'Vazamento entre profissionais'; end if; end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$begin if (select count(*) from personalized_rule_events)<>2 then raise exception 'Total incorreto de eventos'; end if; end$$;
update personalized_rules set conteudo='Orientação revisada',ativa=true where nome='Teste';
do $begin
 if not exists(select 1 from personalized_rules where nome='Teste' and not ativa and versao=3 and conteudo='Orientação revisada') then raise exception 'Edição não desativou ou versionou regra'; end if;
 if not exists(select 1 from personalized_rule_events where conteudo='Mensagem fictícia' and versao=2) then raise exception 'Histórico alterado'; end if;
end$;
reset role;
do $begin
 if (select count(*) from symptom_records)<>4 then raise exception 'Diário não preservado'; end if;
 if (select count(*) from personalized_rule_events)<>2 then raise exception 'Execução indevida'; end if;
 begin
 insert into personalized_rule_events(regra_id,registro_id,patient_id,physiotherapist_id,versao,acao,conteudo,condicao)
 select regra_id,registro_id,patient_id,physiotherapist_id,versao,acao,conteudo,condicao from personalized_rule_events limit 1;
 raise exception 'Duplicidade permitida';
 exception when unique_violation then null; end;
end$$;
select 'Testes SQL aprovados' as resultado;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
insert into personalized_rules(patient_id,nome,campo,operador,valor,acao,conteudo)
select '00000000-0000-0000-0000-000000000002',c,c,'gte','2','mensagem','Teste respiratório' from unnest(array['dyspnea_rest','dyspnea_exertion','cough_level','secretion_level','airway_dryness']) c;
update personalized_rules set ativa=true where conteudo='Teste respiratório';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
insert into symptom_records(patient_id,dyspnea_rest,dyspnea_exertion,cough_level,secretion_level,airway_dryness) values ('00000000-0000-0000-0000-000000000002',2,2,2,2,2),('00000000-0000-0000-0000-000000000002',null,null,null,null,null);
do $$begin if (select count(*) from personalized_rule_events where conteudo='Teste respiratório')<>5 then raise exception 'Falha nas regras respiratórias'; end if; end$$;
reset role;

-- Correções: invalidar sem apagar, executar condição nova uma única vez.
update symptom_records set dyspnea_rest=0 where dyspnea_rest=2;
do $$begin if (select count(*) from personalized_rule_events where condicao->>'campo'='dyspnea_rest' and invalidated_at is not null)<>1 then raise exception 'Correção não invalidou evento'; end if; end$$;
update symptom_records set dyspnea_rest=2 where dyspnea_rest=0;
do $$begin if (select count(*) from personalized_rule_events where condicao->>'campo'='dyspnea_rest')<>1 then raise exception 'Correção duplicou evento'; end if; end$$;
update symptom_records set cough_level=2 where cough_level is null and pain_rest=6;
do $$begin if (select count(*) from personalized_rule_events where condicao->>'campo'='cough_level')<>2 then raise exception 'Correção não acionou nova condição'; end if; end$$;
