import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const { TCC_BASE_URL: base, TCC_SUPABASE_URL: banco, TCC_SUPABASE_PUBLIC_KEY: apikey } = process.env;
assert.equal(base, 'http://127.0.0.1:8766/');
assert.equal(banco, 'http://127.0.0.1:54321');
assert.equal(process.env.TCC_EXERCISEBANK_ADIADA, '0');
assert.ok(apikey);

const url = new URL('api/exercisebank', base);
async function login(nome) {
  const resposta = await fetch(banco + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey, 'Content-Type': 'application/json' }, body: JSON.stringify({
      email: process.env['TEST_' + nome + '_EMAIL'], password: process.env['TEST_' + nome + '_PASSWORD'],
    }),
  });
  assert.equal(resposta.status, 200, 'Login da conta fictícia ' + nome);
  const { user, access_token } = await resposta.json();
  return { id: user.id, headers: { apikey, authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json' } };
}
const [fisio, paciente, outro] = await Promise.all(['FISIO', 'PACIENTE', 'PACIENTEDOIS'].map(login));
const catalogo = await fetch(url, { headers: fisio.headers });
assert.equal(catalogo.status, 200, 'Catálogo real');
const { items } = await catalogo.json();
const exercicio = items.find(x => x.hasVideo);
assert.ok(exercicio, 'Catálogo sem exercício com vídeo');

const plano = randomUUID();
const dados = {
  p_plano: plano, p_paciente: paciente.id, p_versao: null,
  p_titulo: 'Autorização fictícia de vídeo', p_orientacoes: '', p_dominio: 'musculoesqueletico',
  p_exercicios: [{
    exercise_name: 'Vídeo de teste', exercise_source: 'ExerciseBank', external_id: exercicio.id,
    series: 1, frequency: 'Semanal', instructions: '', position: 0, indicacao_ar_livre: false, domain: 'musculoesqueletico',
  }],
};
const salvo = await fetch(banco + '/rest/v1/rpc/salvar_plano', {
  method: 'POST', headers: fisio.headers, body: JSON.stringify(dados),
});
assert.equal(salvo.status, 200, 'Prescrição fictícia');
assert.equal(await salvo.json(), plano);

const pedirMidia = headers => fetch(url, {
  method: 'POST', headers, body: JSON.stringify({ ids: [exercicio.id] }),
});
try {
  assert.equal((await pedirMidia({ 'Content-Type': 'application/json' })).status, 401, 'Sem sessão');
  assert.equal((await pedirMidia(outro.headers)).status, 403, 'Paciente sem prescrição');
  const midia = await pedirMidia(paciente.headers);
  assert.equal(midia.status, 200, 'Paciente com prescrição');
  const { data } = await midia.json();
  assert.ok(data?.[exercicio.id]?.signed && /^https:\/\//.test(data[exercicio.id].mp4 ?? ''),
    'Mídia real sem MP4 autorizado');
  console.log('Autorização real aprovada para o paciente com prescrição e recusada para os demais acessos.');
} finally {
  const removido = await fetch(banco + '/rest/v1/care_plans?id=eq.' + plano, {
    method: 'DELETE', headers: fisio.headers,
  });
  assert.equal(removido.status, 204, 'Limpeza da prescrição fictícia');
}
