begin;

create function public.salvar_plano(
  p_plano uuid, p_paciente uuid, p_versao timestamptz, p_titulo text,
  p_orientacoes text, p_dominio text, p_exercicios jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  salvo uuid;
begin
  if p_dominio is null or p_dominio not in ('musculoesqueletico', 'respiratorio', 'misto')
     or jsonb_typeof(p_exercicios) is distinct from 'array' then
    raise exception 'Dados do plano inválidos' using errcode = '22023';
  end if;
  if jsonb_array_length(p_exercicios) = 0 or exists (
    select 1 from jsonb_to_recordset(p_exercicios) as e(domain text)
    where e.domain is null or (p_dominio <> 'misto' and e.domain <> p_dominio)
  ) then
    raise exception 'Exercícios incompatíveis com o plano' using errcode = '22023';
  end if;

  if p_versao is null then
    insert into public.care_plans (id, patient_id, physiotherapist_id, title, notes, clinical_domain)
    values (p_plano, p_paciente, auth.uid(), p_titulo, p_orientacoes, p_dominio)
    returning id into salvo;
  else
    update public.care_plans
    set title = p_titulo, notes = p_orientacoes, clinical_domain = p_dominio,
        updated_at = clock_timestamp()
    where id = p_plano and patient_id = p_paciente and physiotherapist_id = auth.uid()
      and updated_at = p_versao
    returning id into salvo;
  end if;
  if salvo is null then
    raise exception 'Plano indisponível ou alterado desde a abertura' using errcode = 'PT409';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_exercicios) as e(id uuid)
    where e.id is not null and not exists (
      select 1 from public.plan_exercises x where x.id = e.id and x.plan_id = salvo
    )
  ) then
    raise exception 'Exercício não pertence ao plano' using errcode = '22023';
  end if;

  delete from public.plan_exercises x
    where x.plan_id = salvo and not exists (
      select 1 from jsonb_to_recordset(p_exercicios) as e(id uuid) where e.id = x.id
    );

  insert into public.plan_exercises (
    id, plan_id, exercise_name, exercise_source, external_id, series, repetitions,
    duration, frequency, instructions, position, indicacao_ar_livre, domain,
    rest_seconds, inspiratory_hold_seconds
  )
  select coalesce(e.id, gen_random_uuid()), salvo, e.exercise_name, e.exercise_source,
    e.external_id, e.series, e.repetitions, e.duration, e.frequency, e.instructions,
    e.position, e.indicacao_ar_livre, e.domain, e.rest_seconds, e.inspiratory_hold_seconds
  from jsonb_populate_recordset(null::public.plan_exercises, p_exercicios) e
  on conflict (id) do update set
    exercise_name = excluded.exercise_name, exercise_source = excluded.exercise_source,
    external_id = excluded.external_id, series = excluded.series, repetitions = excluded.repetitions,
    duration = excluded.duration, frequency = excluded.frequency, instructions = excluded.instructions,
    position = excluded.position, indicacao_ar_livre = excluded.indicacao_ar_livre, domain = excluded.domain,
    rest_seconds = excluded.rest_seconds, inspiratory_hold_seconds = excluded.inspiratory_hold_seconds
  where plan_exercises.plan_id = salvo;

  return salvo;
end;
$$;

revoke execute on function public.salvar_plano(uuid, uuid, timestamptz, text, text, text, jsonb) from public, anon;
grant execute on function public.salvar_plano(uuid, uuid, timestamptz, text, text, text, jsonb) to authenticated;

commit;
