begin;
create table public.personalized_rules (
 id uuid primary key default gen_random_uuid(),
 physiotherapist_id uuid not null default auth.uid(),
 patient_id uuid not null,
 nome text not null check (length(trim(nome)) between 1 and 120),
 campo text not null check (campo in ('pain_rest','pain_movement','stiffness','fatigue','mood','activity_level','dyspnea_rest','dyspnea_exertion','cough_level','secretion_level','airway_dryness')),
 operador text not null check (operador in ('eq','ne','gt','gte','lt','lte')),
 valor jsonb not null,
 acao text not null check (acao in ('mensagem','orientacao','alerta')),
 conteudo text not null check (length(trim(conteudo)) between 1 and 2000),
 ativa boolean not null default false,
 versao integer not null default 1,
 foreign key (physiotherapist_id,patient_id) references public.care_links(physiotherapist_id,patient_id),
 check (case when campo in ('pain_rest','pain_movement','dyspnea_rest','dyspnea_exertion','cough_level','secretion_level','airway_dryness') then
 case when jsonb_typeof(valor)='number' then (valor #>> '{}')::numeric between 0 and (case when campo in ('cough_level','secretion_level','airway_dryness') then 3 else 10 end) and mod((valor #>> '{}')::numeric,1)=0 else false end
 when campo='mood' then operador in ('eq','ne') and valor in ('"Bem"','"Regular"','"Desanimado"')
 else operador in ('eq','ne') and valor in ('"Nenhuma"','"Leve"','"Moderada"','"Intensa"') end)
);
create table public.personalized_rule_events (
 id uuid primary key default gen_random_uuid(),
 regra_id uuid not null references public.personalized_rules(id),
 registro_id uuid not null references public.symptom_records(id),
 patient_id uuid not null,
 physiotherapist_id uuid not null,
 versao integer not null,
 acao text not null,
 conteudo text not null,
 condicao jsonb not null,
 invalidated_at timestamptz,
 executed_at timestamptz not null default now(),
 unique(regra_id,registro_id)
);
alter table public.personalized_rules enable row level security;
alter table public.personalized_rule_events enable row level security;
revoke all on public.personalized_rules,public.personalized_rule_events from anon,authenticated;
grant select on public.personalized_rules,public.personalized_rule_events to authenticated;
grant insert (patient_id,nome,campo,operador,valor,acao,conteudo) on public.personalized_rules to authenticated;
grant update (nome,campo,operador,valor,acao,conteudo,ativa) on public.personalized_rules to authenticated;
create policy rules_access on public.personalized_rules for all to authenticated
 using (physiotherapist_id=auth.uid() and private.is_professional(auth.uid()) and private.has_care_link(auth.uid(),patient_id))
 with check (physiotherapist_id=auth.uid() and private.is_professional(auth.uid()) and private.has_care_link(auth.uid(),patient_id));
create policy events_access on public.personalized_rule_events for select to authenticated using
 ((patient_id=auth.uid() and acao in ('mensagem','orientacao')) or
 (physiotherapist_id=auth.uid() and private.is_professional(auth.uid()) and private.has_care_link(auth.uid(),patient_id)));
create function private.versionar_regra() returns trigger language plpgsql set search_path='' as $$
begin
 new.versao:=old.versao+1;
 if (new.nome,new.campo,new.operador,new.valor,new.acao,new.conteudo) is distinct from
 (old.nome,old.campo,old.operador,old.valor,old.acao,old.conteudo) then new.ativa:=false; end if;
 return new;
end $$;
create trigger versionar_regra before update on public.personalized_rules for each row execute function private.versionar_regra();
create function private.executar_regras_diario() returns trigger language plpgsql security definer set search_path='' as $$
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
 insert into public.personalized_rule_events(regra_id,registro_id,patient_id,physiotherapist_id,versao,acao,conteudo,condicao)
 values(r.id,new.id,new.patient_id,r.physiotherapist_id,r.versao,r.acao,r.conteudo,
 jsonb_build_object('campo',r.campo,'operador',r.operador,'valor',r.valor,'observado',v))
 on conflict(regra_id,registro_id) do nothing;
 end if;
 end loop;
 return new;
exception when others then
 raise warning 'Falha na execução das regras personalizadas';
 return new;
end $$;
revoke all on function private.executar_regras_diario() from public,anon,authenticated;
create trigger executar_regras_diario after insert or update on public.symptom_records for each row execute function private.executar_regras_diario();
commit;
