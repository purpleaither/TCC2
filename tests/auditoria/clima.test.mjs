import assert from 'node:assert/strict';
import { test } from 'node:test';
import handler from '../../api/weather.js';

async function consultar(t, fetchSimulado) {
  const headers = {};
  t.mock.method(globalThis, 'fetch', async url => {const q=new URL(url).searchParams;assert.equal(q.get("latitude"),"-15.7939");assert.equal(q.get("longitude"),"-47.8828");return fetchSimulado(url)});
  const resposta = {
    setHeader(nome, valor) { headers[nome] = valor; },
    status(codigo) { this.codigo = codigo; return this; },
    json(corpo) { return { codigo: this.codigo, corpo }; },
  };
  const resultado = await handler({ method: 'GET', query:{} }, resposta);
  assert.equal(headers['Cache-Control'], 'no-store');
  assert.equal(fetch.mock.callCount(), 1);
  return resultado;
}

const cenarios = [
  ['conexao', async () => { throw new TypeError('Falha de conexão simulada'); }, 502],
  ['timeout', async () => { throw new DOMException('Tempo limite simulado', 'TimeoutError'); }, 504],
  ...[429, 500, 502, 504].map(codigo => ['http-' + codigo, async () => new Response(null, { status: codigo }), 502]),
  ['json-invalido', async () => new Response('{'), 502],
  ['parametros-ausentes', async () => Response.json({ current: { time: 1700000000 } }), 502],
];

for (const [nome, fetchSimulado, esperado] of cenarios) {
  test('CT38-' + nome + ' (falha simulada)', async t => {
    const { codigo, corpo } = await consultar(t, fetchSimulado);
    assert.equal(codigo, esperado);
    assert.equal(typeof corpo.error, 'string');
    assert.ok(Object.keys(corpo).every(campo => !campo.startsWith('weather_')));
  });
}

test('preserva índice UV zero quando o provedor retorna clima válido', async t => {
  const {codigo, corpo} = await consultar(t, async url => {
    assert.ok(new URL(url).searchParams.get('current').split(',').includes('uv_index'));
    return Response.json({current:{time:1700000000,temperature_2m:25,relative_humidity_2m:48,surface_pressure:894,uv_index:0}});
  });
  assert.equal(codigo,200);
  assert.equal(corpo.weather_uv_index,0);
  assert.equal(corpo.weather_city,"Brasília - DF");
});

test("localidade externa não consulta provedor",async t=>{t.mock.method(globalThis,"fetch",()=>{throw Error("consulta indevida")});const r=await handler({method:"GET",query:{cidade:"São Paulo",uf:"SP"}},{setHeader(){},status(c){this.c=c;return this},json(){return this.c}});assert.equal(r,400);assert.equal(fetch.mock.callCount(),0)});
