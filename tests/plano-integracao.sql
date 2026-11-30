begin;
do $$
declare
  rpc constant regprocedure := 'public.salvar_plano(uuid,uuid,timestamptz,text,text,text,jsonb)'::regprocedure;
begin
  if has_function_privilege('anon', rpc, 'EXECUTE')
     or not has_function_privilege('authenticated', rpc, 'EXECUTE')
     or (select prosecdef from pg_proc where oid = rpc) then
    raise exception 'Permissões ou modo de execução inesperados em salvar_plano';
  end if;
end;
$$;
set local role authenticated;

do $$
declare
  fisio constant uuid := '00000000-0000-0000-0000-000000000001';
  paciente constant uuid := '00000000-0000-0000-0000-000000000002';
  outro_paciente constant uuid := '00000000-0000-0000-0000-000000000003';
  outro_fisio constant uuid := '00000000-0000-0000-0000-000000000004';
  plano constant uuid := gen_random_uuid();
  exercicio uuid;
  versao timestamptz;
  original constant jsonb := '[{"exercise_name":"Mobilidade fictícia","exercise_source":"manual","series":2,"frequency":"Semanal","instructions":"","position":0,"indicacao_ar_livre":false,"domain":"musculoesqueletico"}]';
  revisao jsonb;
  usuario uuid;
  regra uuid;
  novo_plano constant uuid := gen_random_uuid();
begin
  perform set_config('request.jwt.claim.sub', fisio::text, true);
  if public.salvar_plano(plano,paciente,null,'Plano fictício','','musculoesqueletico',original) <> plano then
    raise exception 'Criação não confirmada';
  end if;
  select updated_at into strict versao from public.care_plans where id=plano;
  select id into strict exercicio from public.plan_exercises where plan_id=plano;
  revisao := jsonb_build_array((original->0) || jsonb_build_object('id',exercicio,'series',3));

  begin
    perform public.salvar_plano(novo_plano,paciente,null,'Criação inválida','','musculoesqueletico',
      jsonb_set(original,'{0,series}','21'));
    raise exception 'Criação inválida foi aceita';
  exception when check_violation then null;
  end;
  if exists (select 1 from public.care_plans where id=novo_plano)
     or exists (select 1 from public.plan_exercises where plan_id=novo_plano) then
    raise exception 'Criação inválida deixou dados parciais';
  end if;

  begin
    perform public.salvar_plano(plano,paciente,versao,'Falha intencional','','musculoesqueletico',
      jsonb_set(revisao,'{0,series}','21'));
    raise exception 'A gravação inválida foi aceita';
  exception when check_violation then null;
  end;
  if not exists (select 1 from public.care_plans where id=plano and title='Plano fictício' and updated_at=versao)
     or not exists (select 1 from public.plan_exercises where id=exercicio and series=2) then
    raise exception 'Falha parcial alterou o plano ou seus exercícios';
  end if;

  begin
    perform public.salvar_plano(plano,paciente,versao,'Falha após remoção','','musculoesqueletico',
      jsonb_set(original,'{0,series}','21'));
    raise exception 'A gravação inválida após remoção foi aceita';
  exception when check_violation then null;
  end;
  if not exists (select 1 from public.care_plans where id=plano and title='Plano fictício' and updated_at=versao)
     or not exists (select 1 from public.plan_exercises where id=exercicio and series=2) then
    raise exception 'Reversão não restaurou o exercício removido';
  end if;
  insert into public.personalized_rules(patient_id,nome,campo,operador,valor,acao,conteudo,exercicio_alvo_id)
    values(paciente,'Plano fictício - alvo preservado','pain_rest','gte','7','suspender_exercicio','Teste',exercicio)
    returning id into regra;

  perform public.salvar_plano(plano,paciente,versao,'Plano revisado','','musculoesqueletico',revisao);
  if not exists (select 1 from public.plan_exercises where id=exercicio and series=3) then
    raise exception 'Edição perdeu o identificador ou o conteúdo do exercício';
  end if;
  if not exists (select 1 from public.personalized_rules where id=regra and exercicio_alvo_id=exercicio) then
    raise exception 'Edição perdeu o alvo da regra personalizada';
  end if;
  begin
    perform public.salvar_plano(plano,paciente,versao,'Edição concorrente','','musculoesqueletico',original);
    raise exception 'Edição obsoleta foi aceita';
  exception when sqlstate 'PT409' then null;
  end;

  select updated_at into strict versao from public.care_plans where id=plano;
  for usuario in select unnest(array[paciente,outro_paciente,outro_fisio]) loop
    perform set_config('request.jwt.claim.sub', usuario::text, true);
    begin
      perform public.salvar_plano(plano,paciente,versao,'Alteração indevida','','musculoesqueletico',original);
      raise exception 'Alteração por outro usuário foi aceita';
    exception when sqlstate 'PT409' then null;
    end;
    delete from public.care_plans where id=plano;
    if found then raise exception 'Exclusão por outro usuário foi aceita'; end if;
  end loop;

  perform set_config('request.jwt.claim.sub', fisio::text, true);
  delete from public.personalized_rules where id=regra;
  delete from public.care_plans where id=plano and patient_id=paciente;
  if not found or exists (select 1 from public.care_plans where id=plano) then
    raise exception 'Plano não excluído';
  end if;
  reset role;
  if exists (select 1 from public.plan_exercises where plan_id=plano) then
    raise exception 'Exercícios sobreviveram à exclusão do plano';
  end if;
end;
$$;

rollback;
select 'Testes SQL de criação, edição atômica e exclusão de planos aprovados' as resultado;
