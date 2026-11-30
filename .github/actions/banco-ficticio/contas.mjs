import { randomBytes } from 'node:crypto';
import { appendFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY } = JSON.parse(process.env.TCC_BANCO_LOCAL);
if (API_URL !== 'http://127.0.0.1:54321' || !ANON_KEY || !SERVICE_ROLE_KEY) {
  throw Error('Configuração do Supabase descartável indisponível');
}
const env = { TCC_SUPABASE_URL: API_URL, TCC_SUPABASE_PUBLIC_KEY: ANON_KEY };
// Fixed test personas across disposable jobs; never used for hosted users.
const ids = {
  FISIO: 'e85a1ab0-5e1e-4c4d-9bf1-7b70b28266c1',
  PACIENTE: 'e85a1ab0-5e1e-4c4d-9bf1-7b70b28266c2',
  PACIENTEDOIS: 'e85a1ab0-5e1e-4c4d-9bf1-7b70b28266c3',
};
const contas = [
  ['FISIO', 'fisioterapeuta', 'Fisioterapeuta fictício'],
  ['PACIENTE', 'paciente', 'Paciente fictício A'],
  ['PACIENTEDOIS', 'paciente', 'Paciente fictício B'],
];
for (const conta of contas) {
  const [prefixo] = conta;
  const email = prefixo.toLowerCase() + '@example.com';
  const password = randomBytes(24).toString('base64url');
  console.log('::add-mask::' + password);
  const resposta = await fetch(API_URL + '/auth/v1/admin/users', {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY, Authorization: 'Bearer ' + SERVICE_ROLE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ id: ids[prefixo], email, password, email_confirm: true }),
  });
  if (!resposta.ok) throw Error('Falha ao criar conta fictícia: HTTP ' + resposta.status);
  const { id } = await resposta.json();
  if (id !== ids[prefixo]) throw Error('Identificador fictício diferente do esperado: ' + prefixo);
  const login = await fetch(API_URL + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!login.ok || (await login.json()).user?.id !== id) throw Error('Falha na validação da identidade fictícia: ' + prefixo);
  conta.push(id);
  env['TEST_' + prefixo + '_EMAIL'] = email;
  env['TEST_' + prefixo + '_PASSWORD'] = password;
}

const [[,,,fisio], [,,,paciente], [,,,pacienteDois]] = contas;
const perfis = contas.map(([,papel,nome,id]) => `('${id}','${papel}','${nome}')`).join(',');
const sql = `
  insert into public.profiles (id,role,display_name) values ${perfis};
  insert into public.care_links values ('${fisio}','${paciente}'), ('${fisio}','${pacienteDois}');
  insert into public.care_plans (patient_id,physiotherapist_id,title,clinical_domain)
    values ('${paciente}','${fisio}','Plano fictício de referência','musculoesqueletico');
  insert into public.symptom_records (patient_id,recorded_at,pain_rest,pain_movement)
    values ('${paciente}',now()-interval '1 day',1,1);
  insert into public.workout_sessions (patient_id,completed_at,exercises)
    values ('${paciente}',now()-interval '1 day','[{"exercise_name":"Exercício fictício de referência"}]');
`;
execFileSync('docker', ['exec', '-i', process.env.TCC_CONTAINER_BANCO, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'], { input: sql });
await appendFile(process.env.GITHUB_ENV, Object.entries(env).map(([k,v]) => k + '=' + v + '\n').join(''));
