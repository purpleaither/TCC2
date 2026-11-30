import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { exercisebankComBanco } from '../api/exercisebank.js';

const { TCC_SUPABASE_URL: url, TCC_SUPABASE_PUBLIC_KEY: publishableKey } = process.env;
assert.equal(url, 'http://127.0.0.1:54321');
assert.ok(publishableKey);
const fetchLocal = globalThis.fetch;
const digest = value => createHash('sha256').update(value).digest('hex');
const perfis = [['FISIO', 'fisioterapeuta'], ['PACIENTE', 'paciente'], ['PACIENTEDOIS', 'paciente']];
const sessoes = [];
for (const [nome, papel] of perfis) {
  const email = process.env['TEST_' + nome + '_EMAIL'];
  const password = process.env['TEST_' + nome + '_PASSWORD'];
  assert.equal(email, nome.toLowerCase() + '@example.com');
  assert.ok(/^[A-Za-z0-9_-]{32}$/.test(password ?? ''), 'Formato da senha de ' + nome);
  const login = await fetchLocal(url + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(login.status, 200, 'Login de ' + nome);
  const { user, access_token } = await login.json();
  assert.equal(user.email, email);
  assert.match(user.id, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/);
  sessoes.push({ nome, papel, id: user.id, senha: digest(password), token: access_token });
}

const [fisio, paciente, outro] = sessoes;
assert.equal(new Set(sessoes.map(s => s.id)).size, 3);
assert.equal(new Set(sessoes.map(s => s.senha)).size, 3);
const ordenar = rows => rows.sort((a, b) => a.id.localeCompare(b.id));
const perfisEsperados = ordenar(sessoes.map(({ id, papel }) => ({ id, role: papel })));
const bearer = sessao => sessao ? 'Bearer ' + sessao.token : undefined;
const rest = (sessao, path, method = 'GET', payload) => fetchLocal(url + '/rest/v1/' + path, {
  method, headers: {
    apikey: publishableKey, 'Content-Type': 'application/json',
    ...(sessao ? { authorization: bearer(sessao) } : {}),
  },
  body: JSON.stringify(payload),
});
const ler = async (sessao, path) => {
  const resposta = await rest(sessao, path);
  assert.equal(resposta.status, 200, path);
  return resposta.json();
};

for (const sessao of sessoes) {
  const perfisVisiveis = await ler(sessao, 'profiles?select=id,role');
  assert.deepEqual(ordenar(perfisVisiveis), perfisEsperados.filter(p =>
    sessao === fisio || p.id === fisio.id || p.id === sessao.id));
  const vinculos = await ler(sessao, 'care_links?select=physiotherapist_id,patient_id&order=patient_id');
  assert.deepEqual(vinculos, [paciente, outro].filter(p => sessao === fisio || p === sessao)
    .sort((a, b) => a.id.localeCompare(b.id)).map(p => ({ physiotherapist_id: fisio.id, patient_id: p.id })));
}
assert.equal((await rest(null, 'profiles?select=id')).status, 401);

const ids = ['ficticio-midia-a', 'ficticio-midia-b'];
const plano = (p, id, external_id) => ({
  p_plano: id, p_paciente: p.id, p_versao: null, p_titulo: 'Prescrição fictícia',
  p_orientacoes: 'Orientação fictícia', p_dominio: 'musculoesqueletico',
  p_exercicios: [{
    exercise_name: 'Exercício fictício', exercise_source: 'ExerciseBank', external_id,
    series: 2, repetitions: '8', duration: '30 segundos', frequency: 'Semanal',
    instructions: 'Parâmetros fictícios', position: 0, indicacao_ar_livre: false,
    domain: 'musculoesqueletico', rest_seconds: 30,
  }],
});
const rpc = (sessao, dados) => rest(sessao, 'rpc/salvar_plano', 'POST', dados);
const planoA = plano(paciente, randomUUID(), ids[0]);
const planoB = plano(outro, randomUUID(), ids[1]);
assert.ok([401, 403, 404].includes((await rpc(null, planoA)).status), 'Anon sem acesso à RPC');
assert.equal((await rpc(paciente, planoA)).status, 403, 'Paciente sem permissão de prescrição');
for (const dados of [planoA, planoB]) {
  const resposta = await rpc(fisio, dados);
  assert.equal(resposta.status, 200);
  assert.equal(await resposta.json(), dados.p_plano);
}

const consulta = id => 'care_plans?id=eq.' + id + '&select=title,updated_at,plan_exercises(*)';
assert.deepEqual(await ler(paciente, consulta(planoB.p_plano)), []);
assert.deepEqual(await ler(outro, consulta(planoA.p_plano)), []);
const [anterior] = await ler(paciente, consulta(planoA.p_plano));
const [exercicio] = anterior.plan_exercises;
const campos = planoA.p_exercicios[0];
for (const campo of Object.keys(campos)) assert.deepEqual(exercicio[campo], campos[campo], campo);

const revisar = (titulo, series) => ({
  ...planoA, p_titulo: titulo, p_versao: anterior.updated_at,
  p_exercicios: [{ ...campos, id: exercicio.id, series }],
});
const edicoes = [revisar('Revisão concorrente A', 3), revisar('Revisão concorrente B', 4)];
const respostas = await Promise.all(edicoes.map(dados => rpc(fisio, dados)));
assert.deepEqual(respostas.map(r => r.status).sort(), [200, 409]);
const vencedora = edicoes[respostas.findIndex(r => r.ok)];
const [gravado] = await ler(fisio, consulta(planoA.p_plano));
assert.equal(gravado.title, vencedora.p_titulo);
assert.notEqual(gravado.updated_at, anterior.updated_at);
assert.equal(gravado.plan_exercises.length, 1);
assert.equal(gravado.plan_exercises[0].id, exercicio.id);
assert.equal(gravado.plan_exercises[0].series, vencedora.p_exercicios[0].series);

const ambiente = new URL(url).origin;
const chamadas = [];
const json = dados => Response.json(dados);
globalThis.fetch = async (input, options) => {
  const destino = new URL(input);
  if (destino.origin === ambiente) return fetchLocal(input, options);
  assert.equal(destino.origin, 'https://exercisebank.net');
  if (destino.pathname === '/v1/meta') return json({ sample: ids });
  assert.equal(destino.pathname, '/v1/media/urls');
  assert.equal(options.method, 'POST');
  chamadas.push(options.headers);
  return json({ data: {} });
};
process.env.EXERCISEBANK_API_KEY = 'somente-simulacao-local';
const rota = exercisebankComBanco({ url, publishableKey });
async function solicitar(sessao, ids) {
  const resposta = {
    setHeader() {},
    status(codigo) { this.codigo = codigo; return this; },
    json() { return this.codigo; },
  };
  return rota({ method: 'POST', headers: { authorization: bearer(sessao) }, body: { ids } }, resposta);
}

try {
  assert.equal(await solicitar(null, [ids[0]]), 401);
  assert.equal(await solicitar(paciente, [ids[1]]), 403);
  assert.equal(await solicitar(outro, [ids[0]]), 403);
  assert.equal(chamadas.length, 0, 'Nenhuma liberação de mídia para identidades sem permissão');
  for (const [indice, sessao] of sessoes.entries()) {
    assert.equal(await solicitar(sessao, [ids[indice === 2 ? 1 : 0]]), 200);
    const headers = chamadas.at(-1);
    assert.equal(headers['X-End-User'], 'tcc_' + digest(sessao.id).slice(0, 32));
    assert.equal(headers['X-End-User-Role'], sessao === fisio ? 'coach' : undefined);
  }
} finally {
  globalThis.fetch = fetchLocal;
}
assert.equal(chamadas.length, 3);
const resultado = sessoes.map(({ nome, id, senha }, indice) => ({
  nome, id, senha, provedor: chamadas[indice]['X-End-User'],
}));
assert.equal(new Set(resultado.map(s => s.provedor)).size, 3);

const [primeiroBanco, segundoBanco] = process.argv.slice(2);
assert.ok(primeiroBanco && ['primeiro', 'segundo'].includes(segundoBanco));
if (segundoBanco === 'primeiro') {
  await writeFile(primeiroBanco, JSON.stringify(resultado), { mode: 0o600, flag: 'wx' });
} else {
  const anterior = JSON.parse(await readFile(primeiroBanco, 'utf8'));
  assert.equal(anterior.length, resultado.length);
  const anteriores = new Set(anterior.map(s => s.senha));
  for (const [indice, { nome, id, senha, provedor }] of resultado.entries()) {
    assert.deepEqual({ nome, id, provedor }, {
      nome: anterior[indice].nome, id: anterior[indice].id, provedor: anterior[indice].provedor,
    });
    assert.ok(!anteriores.has(senha), 'Senha repetida entre os bancos: ' + nome);
  }
  console.log('ID-FIC-01 aprovado: três UUIDs e identidades de mídia distintas e estáveis, com seis senhas diferentes.');
}
console.log('Auth, perfis, vínculos, RLS, salvamento concorrente e autorização de mídia simulada aprovados em cada execução.');
