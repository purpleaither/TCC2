const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const report=[];
const source=fs.readFileSync('services/regras-personalizadas.mjs','utf8');
const acesso=fs.readFileSync('acesso.js','utf8');
const fluxo=acesso.slice(acesso.indexOf('async function saveSymptoms(){'),acesso.indexOf('let sampleList=null'))+'\n'+acesso.slice(acesso.indexOf('function abrirCorrecaoRegistro(id){'),acesso.indexOf('window.AppAuth='));

const server=http.createServer((req,res)=>{
 if(req.url==='/module.mjs'){res.setHeader('Content-Type','text/javascript');return res.end(source);}
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.end('<main id="prof"></main><section id="patient"></section>');
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
 for(const [name,type] of [['chromium',chromium],['firefox',firefox]]){
 let browser;
 try{
 browser=await type.launch();
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.evaluate(async()=>{
 const m=await import('/module.mjs');
 const rules=[],events=[],plans=[{id:'plan1',patient_id:'p1'}],exercises=[{id:'a',plan_id:'plan1',exercise_name:'Original'},{id:'b',plan_id:'plan1',exercise_name:'Alternativo'}];window.fixture={rules,events};
 const db={from(table){
 let filters=[],operation='select',payload,single=false;
 const q={select(){return q},eq(k,v){filters.push(r=>r[k]===v);return q},in(k,v){filters.push(r=>v.includes(r[k]));return q},is(k,v){filters.push(r=>r[k]===v);return q},order(){return q},limit(){return q},single(){single=true;return q},insert(v){operation='insert';payload=v;return q},update(v){operation='update';payload=v;return q},then(resolve,reject){
 const rows=({personalized_rules:rules,personalized_rule_events:events,care_plans:plans,plan_exercises:exercises})[table];if(!rows)throw Error('Tabela inesperada: '+table);
 let data=rows.filter(r=>filters.every(f=>f(r)));
 if(operation==='insert'){const row={...payload,id:String(rules.length+1),ativa:false,versao:1};rows.push(row);data=[row];}
 if(operation==='update')data.forEach(r=>Object.assign(r,payload,{versao:r.versao+1}));
 return Promise.resolve({data:single?data[0]:data,error:single&&data.length!==1?{message:'Conflito'}:null}).then(resolve,reject);
 }};return q;}};
 window.mount=()=>m.montarRegras(db,'p1',document.querySelector('#prof'));
 window.orient=()=>m.mostrarOrientacoes(db,'p1',document.querySelector('#patient'));
 window.adapt=(eventos)=>m.mostrarAdaptacoesDiario(document.querySelector('#patient'),eventos,exercises,'2026-11-29');
 window.mount();
 });
 const p=page.locator('#prof');
 assert.equal(await p.getByLabel('Nome',{exact:true}).isVisible(),false);
 await p.getByRole('button',{name:'Nova regra'}).click();
 assert.equal(await p.getByLabel('Nome',{exact:true}).isVisible(),false);
 await p.getByLabel('Valor',{exact:true}).selectOption('7');
 assert.match(await p.locator('[aria-live=polite]').innerText(),/Com 7, a mensagem seria aplicada.*Com 6, a mensagem não seria aplicada.*Com 8, a mensagem seria aplicada/);
 assert.equal(await page.evaluate(()=>fixture.rules.length),0);
 await p.getByText('Mais opções',{exact:true}).click();
 await p.getByLabel('Nome',{exact:true}).fill('Regra fictícia');
 await p.getByLabel('SE - variável').selectOption('cough_level');
 assert.equal(await p.getByLabel('Valor',{exact:true}).locator('option').count(),4);
 await p.getByLabel('Condição').selectOption('gte');
 await p.getByLabel('Valor',{exact:true}).selectOption('2');
 await p.getByLabel('ENTÃO - ação').selectOption('orientacao');
 await p.getByLabel('Conteúdo').fill('Orientação fictícia');
 assert.match(await p.locator('[aria-live=polite]').innerText(),/Várias vezes, a orientação seria aplicada/);
 assert.equal(await page.evaluate(()=>fixture.rules.length),0);
 await p.getByRole('button',{name:'Criar regra',exact:true}).click();
 await p.getByText('Regra fictícia - Desativada').waitFor();
 await p.getByRole('button',{name:'Ativar',exact:true}).click();
 await p.getByText('Regra fictícia - Ativa',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Editar'}).click();
 assert.equal(await p.getByLabel('Valor',{exact:true}).inputValue(),'2');
 await p.getByLabel('Conteúdo').fill('Não salvar');
 await p.getByRole('button',{name:'Cancelar edição'}).click();
 assert.equal(await page.evaluate(()=>fixture.rules[0].conteudo),'Orientação fictícia');
 await p.getByRole('button',{name:'Editar'}).click();
 await p.getByLabel('Conteúdo').fill('Revisada');
 await p.getByRole('button',{name:'Salvar edição'}).click();
 await p.getByText('Regra fictícia - Desativada').waitFor();
 assert.equal(await page.evaluate(()=>fixture.rules[0].conteudo),'Revisada');
 for(const action of ['mensagem','alerta','substituir_exercicio','suspender_exercicio','suspender_treino']){
 await p.getByRole('button',{name:'Nova regra'}).click();
 const field=p.getByLabel('SE - variável'), choice=p.getByLabel('ENTÃO - ação');
 for(const restricted of ['mood','activity_level','airway_dryness']){
 await field.selectOption(restricted);
 assert.deepEqual(await choice.locator('option').evaluateAll(os=>os.map(o=>o.value)),['mensagem','orientacao','alerta']);
 }
 await field.selectOption('pain_rest');
 assert.equal(await choice.locator('option').count(),6);
 await choice.selectOption(action);
 if(action==='substituir_exercicio'){await p.getByText('Mais opções',{exact:true}).evaluate(n=>{n.parentElement.open=true;});await p.getByLabel('Nome',{exact:true}).fill('AUD-04J - Substituição fictícia');}
 await p.getByLabel(action==='alerta'?'Texto do alerta para você':'Conteúdo',{exact:true}).fill('Teste '+action);
 const individual=['substituir_exercicio','suspender_exercicio'].includes(action);
 assert.equal(await p.getByLabel('Exercício original',{exact:true}).isVisible(),individual);
 if(individual){await p.getByLabel('Exercício original',{exact:true}).locator('option[value="a"]').waitFor({state:'attached'});await p.getByLabel('Exercício original',{exact:true}).selectOption('a');}
 if(action==='substituir_exercicio'){
 const alt=p.getByLabel('Exercício alternativo do plano',{exact:true});
 assert.equal(await alt.locator('option[value="a"]').count(),0);
 await alt.selectOption('b');
 await p.getByLabel('Séries',{exact:true}).fill('2');
 await p.getByLabel('Frequência',{exact:true}).fill('1 vez');
 await p.getByLabel('Instruções',{exact:true}).fill('Prescrição fictícia');
 const count=await page.evaluate(()=>fixture.rules.length);
 await p.getByRole('button',{name:'Criar regra',exact:true}).click();
 await p.getByText('Confira o exercício alternativo e preencha a prescrição completa.',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>fixture.rules.length),count);
 await p.getByLabel('Repetições',{exact:true}).fill('8');
 }
 const count=await page.evaluate(()=>fixture.rules.length);
 await p.getByRole('button',{name:'Criar regra',exact:true}).click();
 await page.waitForFunction(n=>fixture.rules.length===n+1,count);
 await p.getByRole('button',{name:'Criar regra',exact:true}).waitFor({state:'hidden'});
 const saved=await page.evaluate(()=>fixture.rules.at(-1));
 assert.equal(saved.acao,action);assert.equal(saved.ativa,false);
 assert.equal(saved.exercicio_alvo_id,individual?'a':null);
 assert.equal(saved.exercicio_alternativo_id,action==='substituir_exercicio'?'b':null);
 if(action==='substituir_exercicio'){
 assert.deepEqual(saved.prescricao_alternativa,{series:2,repetitions:'8',duration:'',frequency:'1 vez',instructions:'Prescrição fictícia',rest_seconds:null,inspiratory_hold_seconds:null});
 const linha=p.getByText(saved.nome+' - Desativada',{exact:true});
 await linha.waitFor();
 const editar=linha.locator('..').getByRole('button',{name:'Editar',exact:true});
 await editar.click();
 const descanso=p.getByLabel('Descanso entre séries (segundos)',{exact:true});
 const sustento=p.getByLabel('Sustento inspiratório (segundos)',{exact:true});
 assert.equal(await descanso.inputValue(),'');assert.equal(await sustento.inputValue(),'');
 await descanso.fill('30');await sustento.fill('4');
 await p.getByRole('button',{name:'Salvar edição'}).click();
 await page.waitForFunction(id=>fixture.rules.find(r=>r.id===id).prescricao_alternativa.rest_seconds===30,saved.id);
 await p.getByRole('button',{name:'Criar regra',exact:true}).waitFor({state:'hidden'});
 await editar.click();
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('label')).some(n=>n.textContent.includes('Descanso entre séries (segundos)')&&n.querySelector('input')?.value==='30'));
 assert.equal(await sustento.inputValue(),'4');
 await p.getByRole('button',{name:'Cancelar edição'}).click();
 console.log('AUD-04J: aprovado - '+name);
 }
 else assert.equal(saved.prescricao_alternativa,null);
 }
 await page.evaluate(async()=>{fixture.events.push({patient_id:'p1',acao:'orientacao',conteudo:'Visível',invalidated_at:null,executed_at:new Date().toISOString()},{patient_id:'p1',acao:'orientacao',conteudo:'Invalidada',invalidated_at:'2026-11-28',executed_at:new Date().toISOString()},{patient_id:'p1',acao:'alerta',conteudo:'Privado',invalidated_at:null,executed_at:new Date().toISOString()},{patient_id:'p2',acao:'mensagem',conteudo:'Outro paciente',invalidated_at:null,executed_at:new Date().toISOString()});await orient();});
 const patient=page.locator('#patient');assert.match(await patient.innerText(),/Visível/);assert.doesNotMatch(await patient.innerText(),/Invalidada|Privado|Outro paciente/);
 const base={data_referencia:'2026-11-29',exercicio_alvo_id:'a',conteudo:'Conduta fictícia'};
 const sub={...base,acao:'substituir_exercicio',exercicio_alternativo:{exercise_name:'Alternativo'},prescricao_alternativa:{series:2,repetitions:'8',instructions:'Prescrição fictícia',rest_seconds:0}};
 await page.evaluate(e=>adapt([e]),sub);
 assert.match(await patient.innerText(),/Original - Substituído por Alternativo/);
 assert.match(await patient.innerText(),/Séries: 2/);
 assert.match(await patient.innerText(),/Descanso \(segundos\): 0/);
 assert.match(await patient.innerText(),/previamente definidas pelo seu fisioterapeuta/);
 console.log('AUD-07A: aprovado - '+name);
 await page.evaluate(e=>adapt([{...e,acao:'suspender_exercicio'}]),base);
 assert.match(await patient.innerText(),/Original - Suspenso hoje/);
 await page.evaluate(e=>adapt([{...e,acao:'suspender_treino'}]),base);
 assert.match(await patient.innerText(),/Treino suspenso hoje/);
 console.log('AUD-07B: aprovado - '+name);
 await page.evaluate(e=>adapt([{...e,invalidated_at:'2026-11-29'},{...e,data_referencia:'2026-11-28'}]),sub);
 assert.equal(await patient.locator('[data-adaptacoes-diario]').count(),0);
 assert.match(await patient.innerText(),/Visível/);
 console.log('AUD-07C: aprovado - '+name);
 await page.evaluate(()=>adapt(null));
 assert.match(await patient.innerText(),/Não foi possível verificar as adaptações/);
 await page.evaluate(()=>adapt([]));
 assert.equal(await patient.locator('[data-adaptacoes-diario]').count(),0);
 console.log('AUD-07D: aprovado - '+name);
 await page.evaluate(async fluxo=>{
 const m=await import('/module.mjs');
 const host=document.createElement('div');host.innerHTML='<section id="page-sintomas" data-dominio="musculoesqueletico"><div id="dorParadoComparacao"><button class="selected" value="4">4</button></div><div id="dorMovimentoComparacao"><button class="selected" value="6">6</button></div></section><section id="orientacoesPersonalizadas"></section><dialog id="corrigirRegistroDialog"><form id="corrigirRegistroForm"><div id="corrigirRegistroCampos"></div><p id="corrigirRegistroErro"></p><p id="corrigirRegistroData"></p><button id="corrigirRegistroSalvar">Salvar</button><button type="button" id="corrigirRegistroCancelar">Cancelar</button></form></dialog>';document.body.append(host);
 const $=id=>document.getElementById(id);
 let busy=false,user={id:'p1'},records=[],eventos=[],pagina='sintomas',mensagens=[];
 const isAuthenticated=()=>true,isProfessional=()=>false,levels=['Nenhuma','Leve'],moods=['Bem'],rigidezAtual=0,fadigaAtual=0,humorAtual=0,atividadeAtual=0,atipico=0,weatherColumnsAvailable=false,environmentalColumnsAvailable=false,extrasAmbienteDisponiveis=false,camposQualidadeAr=[],medidasRespiratorias=[];
 const dataBrasilia=()=> '2026-11-29',patientExerciseAssignments=()=>[{exercise:{id:'a',exercise_name:'Original'}}];
 const avaliar=()=>{eventos=records[0].pain_rest>=4?[{acao:'suspender_exercicio',exercicio_alvo_id:'a',data_referencia:dataBrasilia(),conteudo:'Conduta fictícia'}]:[];};
 const supabase={from(t){if(t==='personalized_rule_events'){const q={select:()=>q,eq:()=>q,in:()=>q,is:()=>q,order:()=>q,limit:async()=>({data:[],error:null})};return q;}if(t!=='symptom_records')throw Error(t);const q={insert(v){records=[{...v,id:'r1',recorded_at:'2026-11-29T12:00:00Z'}];avaliar();return q;},update(v){records[0]={...records[0],...v};avaliar();return q;},eq:()=>q,is:()=>q,select:()=>q,single:async()=>({data:{id:'r1'},error:null})};return q;}};
 const result=r=>r.data,loadPatientData=async()=>{},navigate=p=>{pagina=p;},message=(t,e)=>mensagens.push({t,e}),mostrarErroDiario=t=>{throw Error(t);},fecharClimaSheet=()=>{},consultarAdaptacoes=async()=>eventos,mostrarOrientacoes=m.mostrarOrientacoes,mostrarAdaptacoesDiario=m.mostrarAdaptacoesDiario;
 const executar=new Function('
 }catch(e){report.push({browser:name,status:'failed',error:String(e)});process.exitCode=1;}finally{if(browser)await browser.close();}
 }
 }finally{server.close();fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/regras-playwright.json',JSON.stringify(report,null,2));console.log(report);}
})().catch(e=>{console.error(e);process.exitCode=1});
,'ctx','fluxo','return (async()=>{'+Object.keys({}).join('')+'})()');
 // Execute the actual application handlers with a local, deterministic persistence fixture.
 const handlers=eval('(function(){'+fluxo+';return {saveSymptoms,abrirCorrecaoRegistro};})()');
 window.diarioFixture={handlers,get pagina(){return pagina;},mensagens};
 await handlers.saveSymptoms();
 },fluxo);
 const painel=page.locator('#orientacoesPersonalizadas');
 await painel.getByText('Original - Suspenso hoje',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>diarioFixture.pagina),'inicio');
 assert.equal(await page.evaluate(()=>diarioFixture.mensagens.some(x=>x.e)),false);
 await page.evaluate(()=>diarioFixture.handlers.abrirCorrecaoRegistro('r1'));
 await page.locator('#corrigir-pain_rest').selectOption('3');
 await page.locator('#corrigirRegistroSalvar').click();
 await page.locator('#corrigirRegistroDialog').waitFor({state:'hidden'});
 await page.waitForFunction(()=>diarioFixture.mensagens.some(x=>x.t.startsWith('Registro corrigido')));
 assert.equal(await painel.locator('[data-adaptacoes-diario]').count(),0);
 assert.equal(await page.evaluate(()=>diarioFixture.pagina),'inicio');
 console.log('AUD-07E: envio e correção com handlers reais e persistência simulada - '+name);
 report.push({browser:name,status:'passed'});
 }catch(e){report.push({browser:name,status:'failed',error:String(e)});process.exitCode=1;}finally{if(browser)await browser.close();}
 }
 }finally{server.close();fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/regras-playwright.json',JSON.stringify(report,null,2));console.log(report);}
})().catch(e=>{console.error(e);process.exitCode=1});
