\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated;
create publication supabase_realtime;
\ir ../database/schema.sql
\ir ../database/2026-11-12_weather.sql
\ir ../database/2026-11-13_workout_sessions.sql
\ir ../database/2026-11-26_symptom_optional_pain_scores.sql
\ir ../database/2026-11-26_symptom_pain_comparison.sql
\ir ../database/2026-11-26_symptom_wellbeing.sql
\ir ../database/2026-11-27_medidas_uv_co2.sql
\ir ../database/2026-11-27_respiratorio.sql
\ir ../database/2026-11-27_workout_snapshot_size.sql
\ir ../database/20261127015751_indicacao_ar_livre.sql
\ir ../database/symptom_record_corrections.sql
\ir ../database/2026-11-28_regras_personalizadas.sql
\ir ../database/20261129185800_adaptacoes_treino_consolidadas.sql
\ir ../database/20261129235000_salvamento_atomico_planos.sql
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1,4) i;
insert into profiles(id,role,display_name) values ('00000000-0000-0000-0000-000000000001','fisioterapeuta','Pessoa fictícia'),('00000000-0000-0000-0000-000000000002','paciente','Pessoa fictícia'),('00000000-0000-0000-0000-000000000003','paciente','Pessoa fictícia'),('00000000-0000-0000-0000-000000000004','fisioterapeuta','Pessoa fictícia');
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
do $$begin
 if not exists(select 1 from personalized_rules where nome='Teste' and not ativa and versao=3 and conteudo='Orientação revisada') then raise exception 'Edição não desativou ou versionou regra'; end if;
 if not exists(select 1 from personalized_rule_events where conteudo='Mensagem fictícia' and versao=2) then raise exception 'Histórico alterado'; end if;
end$$;
reset role;
do $$begin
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

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
-- Correções: invalidar sem apagar, executar condição nova uma única vez.
update symptom_records set dyspnea_rest=0 where dyspnea_rest=2;
do $$begin if (select count(*) from personalized_rule_events where condicao->>'campo'='dyspnea_rest' and invalidated_at is not null)<>1 then raise exception 'Correção não invalidou evento'; end if; end$$;
update symptom_records set dyspnea_rest=2 where dyspnea_rest=0;
do $$begin if (select count(*) from personalized_rule_events where condicao->>'campo'='dyspnea_rest')<>1 then raise exception 'Correção duplicou evento'; end if; end$$;
update symptom_records set cough_level=2 where cough_level is null and pain_rest=6;
do $$begin if (select count(*) from personalized_rule_events where condicao->>'campo'='cough_level')<>2 then raise exception 'Correção não acionou nova condição'; end if; end$$;

do $$begin if (select count(*) from symptom_record_versions)<>3 then raise exception 'Histórico de correções incorreto'; end if; end$$;
reset role;

-- Adaptações diárias: fixtures exclusivas do banco de testes.
begin;
insert into care_plans(id,physiotherapist_id,patient_id,title) values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Plano fictício');
insert into plan_exercises(id,plan_id,exercise_name,series,frequency) values
('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Original',5,'1 vez'),
('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Alternativo',3,'1 vez'),
('20000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001','Outro',3,'1 vez');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
insert into personalized_rules(patient_id,nome,campo,operador,valor,acao,conteudo,exercicio_alvo_id,exercicio_alternativo_id,prescricao_alternativa) values
('00000000-0000-0000-0000-000000000002','Substituição SQL','pain_rest','gte','8','substituir_exercicio','Teste fictício','20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','{"series":2,"repetitions":"8","frequency":"1 vez","instructions":"Teste"}');
insert into personalized_rules(patient_id,nome,campo,operador,valor,acao,conteudo,exercicio_alvo_id) values
('00000000-0000-0000-0000-000000000002','Suspensão SQL','pain_rest','gte','8','suspender_exercicio','Teste fictício','20000000-0000-0000-0000-000000000001');
insert into personalized_rules(patient_id,nome,campo,operador,valor,acao,conteudo) values
('00000000-0000-0000-0000-000000000002','Integral SQL','pain_rest','gte','8','suspender_treino','Teste fictício');
-- AUD-06: requisições diretas como fisioterapeuta autenticado.
do $aud06$
declare base jsonb; invalida jsonb;
begin
 select prescricao_alternativa into strict base from personalized_rules where nome='Substituição SQL';
 for invalida in select v from (values
 (base || '{"series":32768}'::jsonb),
 (base || '{"series":0}'::jsonb),
 (base || '{"series":1.5}'::jsonb),
 (base || '{"series":"2"}'::jsonb),
 (base || '{"repetitions":8}'::jsonb),
 (base || '{"duration":{}}'::jsonb),
 (base || '{"frequency":false}'::jsonb),
 (base || '{"instructions":" "}'::jsonb),
 (base - 'frequency'),
 (base - 'repetitions' - 'duration'),
 (base || '{"repetitions":" ","duration":" "}'::jsonb)
 ) as casos(v) loop
 begin
 update personalized_rules set prescricao_alternativa=invalida where nome='Substituição SQL';
 raise exception 'AUD-06: prescrição inválida aceita: %',invalida using errcode='XX000';
 exception when check_violation or raise_exception then null;
 end;
 end loop;
 if (select prescricao_alternativa from personalized_rules where nome='Substituição SQL') is distinct from base then raise exception 'AUD-06: prescrição alterada';end if;
 if not private.prescricao_alternativa_valida(base || '{"series":32767}'::jsonb) or not private.prescricao_alternativa_valida((base-'repetitions') || '{"duration":"10 s"}'::jsonb) then raise exception 'AUD-06: prescrição válida rejeitada';end if;
 raise notice 'AUD-06: aprovado';
end
$aud06$;
update personalized_rules set ativa=true where nome='Substituição SQL';
do $$begin
 if not exists(select 1 from personalized_rules where nome='Substituição SQL' and ativa and exercicio_alternativo->>'exercise_name'='Alternativo') then raise exception 'Substituição não ativada'; end if;
 for i in 1..2 loop
 begin
 update personalized_rules set ativa=true where nome=case i when 1 then 'Suspensão SQL' else 'Integral SQL' end;
 raise exception 'Conflito permitido';
 exception when check_violation then null; end;
 end loop;
 begin
 insert into personalized_rules(patient_id,nome,campo,operador,valor,acao,conteudo) values ('00000000-0000-0000-0000-000000000002','Restrita','mood','eq','"Bem"','suspender_treino','Teste');
 raise exception 'Variável restrita permitida';
 exception when check_violation then null; end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
insert into symptom_records(patient_id,pain_rest) values(auth.uid(),9);
do $$declare e record;begin
 select * into strict e from personalized_rule_events where acao='substituir_exercicio' and invalidated_at is null;
 if e.data_referencia<>(now() at time zone 'America/Sao_Paulo')::date or e.prescricao_alternativa->>'series'<>'2' then raise exception 'Snapshot incorreto';end if;
 begin
 insert into workout_sessions(patient_id,exercises) values(auth.uid(),'[{"exercise_id":"20000000-0000-0000-0000-000000000001","exercise_name":"Original"}]');
 raise exception 'Original indevidamente permitido';
 exception when raise_exception then if sqlerrm<>'Exercício original substituído hoje' then raise;end if;end;
 begin
 insert into workout_sessions(patient_id,exercises) values(auth.uid(),jsonb_build_array(jsonb_build_object('exercise_id',e.exercicio_alternativo_id,'exercise_name','Alternativo','exercicio_original_id',e.exercicio_alvo_id,'evento_regra_id',e.id,'series',2,'repetitions','8','frequency','1 vez','instructions','Teste') || '{"series":99}'::jsonb));
 raise exception 'Prescrição manipulada permitida';
 exception when raise_exception then if sqlerrm<>'Prescrição alternativa incompatível' then raise;end if;end;
 begin
 insert into workout_sessions(patient_id,exercises) values(auth.uid(),'[{"exercise_id":"ffffffff-ffff-ffff-ffff-ffffffffffff","exercise_name":"Original"}]');
 raise exception 'Identificador fictício permitido';
 exception when raise_exception then if sqlerrm<>'Exercício fora do plano' then raise;end if;end;
 begin
 insert into workout_sessions(patient_id,exercises) values(auth.uid(),jsonb_build_array(jsonb_build_object('exercise_id',e.exercicio_alternativo_id,'exercise_name','Alternativo','exercicio_original_id',e.exercicio_alvo_id,'evento_regra_id',e.id,'series',2,'repetitions','8','frequency','1 vez','instructions','Teste') || '{"evento_regra_id":"ffffffff-ffff-ffff-ffff-ffffffffffff"}'::jsonb));
 raise exception 'Evento fictício permitido';
 exception when raise_exception then if sqlerrm<>'Substituição incompatível' then raise;end if;end;
 insert into workout_sessions(patient_id,exercises) values(auth.uid(),jsonb_build_array(jsonb_build_object('exercise_id',e.exercicio_alternativo_id,'exercise_name','Alternativo','exercicio_original_id',e.exercicio_alvo_id,'evento_regra_id',e.id,'series',2,'repetitions','8','frequency','1 vez','instructions','Teste')));
end$$;
-- AUD-04G: rejeitar tempos não prescritos na conclusão.
do $aud04$
declare e record; item jsonb; k text; v jsonb;
begin
 select * into strict e from personalized_rule_events where acao='substituir_exercicio' and invalidated_at is null;
 item:=jsonb_build_object('exercise_id',e.exercicio_alternativo_id,'exercise_name','Alternativo','exercicio_original_id',e.exercicio_alvo_id,'evento_regra_id',e.id,'series',2,'repetitions','8','frequency','1 vez','instructions','Teste');
 foreach k in array array['rest_seconds','inspiratory_hold_seconds'] loop
  foreach v in array array['30'::jsonb,'-1'::jsonb,'1.5'::jsonb,'"30"'::jsonb] loop
   begin
    insert into workout_sessions(patient_id,exercises) values(auth.uid(),jsonb_build_array(item||jsonb_build_object(k,v)));
    raise exception 'AUD-04G: manipulação permitida';
   exception when raise_exception then
    if sqlerrm<>'Prescrição alternativa incompatível' then raise; end if;
   end;
  end loop;
 end loop;
 insert into workout_sessions(patient_id,exercises) values(auth.uid(),jsonb_build_array(item||'{"rest_seconds":null,"inspiratory_hold_seconds":null}'::jsonb));
 raise notice 'AUD-04G: aprovado';
end;
$aud04$;
-- AUD-02: dois registros válidos, uma adaptação efetiva.
insert into symptom_records(patient_id,pain_rest) values(auth.uid(),10);
do $$begin
 if (select count(*) from personalized_rule_events where acao='substituir_exercicio' and invalidated_at is null)<>2 then raise exception 'Eventos de origem não preservados';end if;
 if (select count(*) from adaptacoes_treino_vigentes where acao='substituir_exercicio')<>1 then raise exception 'Adaptação duplicada';end if;
end$$;
update symptom_records set pain_rest=0 where pain_rest=10;
do $$begin if (select count(*) from adaptacoes_treino_vigentes where acao='substituir_exercicio')<>1 then raise exception 'Adaptação válida perdida';end if;end$$;
update symptom_records set pain_rest=0 where pain_rest=9;
do $$begin if exists(select 1 from personalized_rule_events where acao='substituir_exercicio' and invalidated_at is null) then raise exception 'Correção não invalidou substituição';end if;end$$;
update symptom_records set pain_rest=9 where id=(select registro_id from personalized_rule_events where acao='substituir_exercicio' and condicao->>'observado'='9' limit 1);
do $$begin if (select count(*) from personalized_rule_events where acao='substituir_exercicio' and invalidated_at is null)<>1 then raise exception 'Correção não reativou substituição';end if;end$$;

-- AUD-03: histórico de transições.
do $aud03$
declare eid uuid; did uuid; h jsonb; prev jsonb; v integer; i integer;
begin
 insert into symptom_records(patient_id,pain_rest) values(auth.uid(),9) returning id into did;
 select id,historico_transicoes,versao into strict eid,h,v from personalized_rule_events where registro_id=did and acao='substituir_exercicio';
 if h is distinct from '[]'::jsonb then raise exception 'AUD-03A: histórico inicial incorreto';end if;
 raise notice 'AUD-03A: aprovado';
 update symptom_records set pain_rest=0 where id=did;
 select historico_transicoes into strict h from personalized_rule_events where id=eid;
 if jsonb_array_length(h)<>1 or h->0->>'tipo' is distinct from 'invalidacao' or h->0->>'invalidacao_atual' is null then raise exception 'AUD-03B: invalidação não registrada';end if;
 prev:=h;
 raise notice 'AUD-03B: aprovado';
 update symptom_records set pain_rest=9 where id=did;
 select historico_transicoes into strict h from personalized_rule_events where id=eid and invalidated_at is null;
 if jsonb_array_length(h)<>2 or h->0 is distinct from prev->0 or h->1->>'tipo' is distinct from 'reativacao' or h->1->>'invalidacao_anterior' is distinct from prev->0->>'invalidacao_atual' then raise exception 'AUD-03C: histórico perdido';end if;
 raise notice 'AUD-03C: aprovado';
 prev:=h;
 for i in 1..2 loop
 update symptom_records set pain_rest=0 where id=did;
 update symptom_records set pain_rest=9 where id=did;
 end loop;
 select historico_transicoes into strict h from personalized_rule_events where id=eid;
 if jsonb_array_length(h)<>6 or h->0 is distinct from prev->0 or h->1 is distinct from prev->1 then raise exception 'AUD-03D: transições perdidas';end if;
 for i in 0..5 loop
 if h->i->>'tipo' is distinct from (case when i%2=0 then 'invalidacao' else 'reativacao' end) then raise exception 'AUD-03D: sequência incorreta';end if;
 if i>0 then
 if (h->i->>'data')::timestamptz < (h->(i-1)->>'data')::timestamptz then raise exception 'AUD-03D: ordem temporal incorreta';end if;
 end if;
 end loop;
 raise notice 'AUD-03D: aprovado';
 prev:=h;
 update symptom_records set pain_rest=10 where id=did;
 select historico_transicoes into strict h from personalized_rule_events where id=eid and invalidated_at is null;
 if h is distinct from prev then raise exception 'AUD-03E: transição indevida';end if;
 raise notice 'AUD-03E: aprovado';
 if has_column_privilege(current_user,'public.personalized_rule_events','historico_transicoes','UPDATE') then raise exception 'AUD-03F: paciente possui permissão de alteração';end if;
 raise notice 'AUD-03F: aprovado';
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 if has_column_privilege(current_user,'public.personalized_rule_events','historico_transicoes','UPDATE') then raise exception 'AUD-03G: profissional possui permissão de alteração';end if;
 raise notice 'AUD-03G: aprovado';
 begin
 update personalized_rules set conteudo='Orientação revisada AUD-03' where id=(select regra_id from personalized_rule_events where id=eid);
 if not found then raise exception 'AUD-03H: regra não editada';end if;
 if not exists(select 1 from personalized_rule_events where id=eid and versao=v and historico_transicoes=prev) then raise exception 'AUD-03H: histórico alterado';end if;
 raise exception using errcode='P0308',message='Reverter edição de teste';
 exception when sqlstate 'P0308' then null;
 end;
 raise notice 'AUD-03H: aprovado';
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
 update symptom_records set pain_rest=0 where id=did;
end;
$aud03$;

update symptom_records set pain_rest=0 where pain_rest=9;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
update personalized_rules set ativa=false where nome='Substituição SQL';
update personalized_rules set ativa=true where nome='Suspensão SQL';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
insert into symptom_records(patient_id,pain_rest) values(auth.uid(),9);
do $$begin
 if not exists(select 1 from personalized_rule_events where acao='suspender_exercicio' and invalidated_at is null) then raise exception 'Suspensão não executada';end if;
 begin
 insert into workout_sessions(patient_id,exercises) values(auth.uid(),'[{"exercise_id":"20000000-0000-0000-0000-000000000001","exercise_name":"Original"}]');
 raise exception 'Suspenso indevidamente permitido';
 exception when raise_exception then if sqlerrm<>'Exercício suspenso hoje' then raise;end if;end;
 insert into workout_sessions(patient_id,exercises) values(auth.uid(),'[{"exercise_id":"20000000-0000-0000-0000-000000000003","exercise_name":"Outro"}]');
end$$;
update symptom_records set pain_rest=0 where pain_rest=9;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
update personalized_rules set ativa=false where nome='Suspensão SQL';
update personalized_rules set ativa=true where nome='Integral SQL';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
insert into symptom_records(patient_id,pain_rest) values(auth.uid(),9);
do $$begin
 if not exists(select 1 from personalized_rule_events where acao='suspender_treino' and invalidated_at is null) then raise exception 'Suspensão integral não executada';end if;
 begin
 insert into workout_sessions(patient_id,exercises) values(auth.uid(),'[{"exercise_id":"20000000-0000-0000-0000-000000000003","exercise_name":"Outro"}]');
 raise exception 'Treino suspenso indevidamente permitido';
 exception when raise_exception then if sqlerrm<>'Treino suspenso hoje' then raise;end if;end;
end$$;
reset role;
update personalized_rule_events set data_referencia=(now() at time zone 'America/Sao_Paulo')::date-1 where acao='suspender_treino';
set local role authenticated;
insert into workout_sessions(patient_id,exercises) values(auth.uid(),'[{"exercise_id":"20000000-0000-0000-0000-000000000003","exercise_name":"Outro"}]');
reset role;
do $$begin if (select series from plan_exercises where id='20000000-0000-0000-0000-000000000001')<>5 then raise exception 'Plano original alterado';end if;end$$;
rollback;
select 'Testes de adaptação SQL aprovados' as resultado;

\ir plano-integracao.sql
