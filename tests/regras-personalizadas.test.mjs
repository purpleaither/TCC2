import test from 'node:test';
import assert from 'node:assert/strict';
import {avaliar} from '../services/regras-personalizadas.mjs';
const r={campo:'pain_rest',operador:'gte',valor:7};
test('limite',()=>assert.equal(avaliar(r,7),true));
test('abaixo',()=>assert.equal(avaliar(r,6),false));
test('ausente',()=>assert.equal(avaliar(r,null),false));
test('inválido',()=>assert.equal(avaliar(r,11),false));
test('categoria',()=>assert.equal(avaliar({campo:'fatigue',operador:'eq',valor:'Intensa'},'Intensa'),true));
test('categoria sem ordenação',()=>assert.equal(avaliar({campo:'fatigue',operador:'gt',valor:'Leve'},'Intensa'),false));

import {test as testeResp} from 'node:test';
import assertResp from 'node:assert/strict';
testeResp('variáveis respiratórias respeitam escalas e ausência',()=>{for(const campo of ['dyspnea_rest','dyspnea_exertion','cough_level','secretion_level','airway_dryness']){const r={campo,operador:'gte',valor:2};assertResp.equal(avaliar(r,2),true);assertResp.equal(avaliar(r,1),false);assertResp.equal(avaliar(r,null),false);assertResp.equal(avaliar(r,11),false);if(!campo.startsWith('dyspnea'))assertResp.equal(avaliar(r,4),false);}});
