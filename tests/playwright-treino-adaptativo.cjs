const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const source=fs.readFileSync('acesso.js','utf8');
function trecho(inicio,fim){const a=source.indexOf(inicio),b=source.indexOf(fim,a+inicio.length);assert.ok(a>=0&&b>a,'Funções da tela de treino não encontradas');return source.slice(a,b);}
const harness=`
import {dataBrasilia,aplicarSubstituicoes,registrarExercicioRealizado} from '/services/substituicao-exercicio.mjs';
import {aplicarSuspensoes} from '/services/suspensao-exercicio.mjs';
import {aplicarSuspensaoTreino} from '/services/suspensao-treino.mjs';
const $=id=>document.getElementById(id);
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
const isAuthenticated=()=>true,isProfessional=()=>false;
const user={id:'p1'},exerciseMetricHelp={},outdoorExerciseIds=new Set(),WALK_SOURCE='walk';
let busy=false,eventosTreino=[],plans=[],treinosConcluidos=[],latest=[],saved=[],messages=[];
const supabase={from(table){if(table!=='workout_sessions')throw Error(table);return {insert:async row=>{saved.push(row);treinosConcluidos.push({...row,completed_at:new Date().toISOString()});return {error:null};}};}};
const consultarAdaptacoes=async()=>latest;
const result=r=>{if(r.error)throw r.error;return r.data;};
const loadPatientData=async()=>renderPatientPlans();
const message=t=>messages.push(t);
`+trecho('let diaAdaptacoes=', 'async function consultarAdaptacoes(')+trecho('function treinoAdaptado(', 'function renderWorkoutProgress(')+trecho('async function completePatientWorkout(', 'function renderProfessionalPlans(')+`
window.fixture={
 mount(events,exercises){pararAtualizacaoAdaptacoes();plans=[{id:'p',title:'Plano fictício',plan_exercises:exercises}];eventosTreino=events;latest=events;currentPatientExercise=0;workoutCompletedInView=false;busy=false;saved=[];messages=[];treinosConcluidos=[];iniciarAtualizacaoAdaptacoes();renderPatientPlans();},
 change(events){latest=events;},
 refresh:()=>atualizarAdaptacoesHoje(true),
 saved:()=>saved, messages:()=>messages, original:()=>plans[0].plan_exercises,
 history(){const d=new Date();renderWorkoutDay(d.getFullYear(),d.getMonth(),d.getDate());},
 complete:completePatientWorkout
};
`;
const server=http.createServer((req,res)=>{
 if(req.url==='/harness.mjs'){res.setHeader('Content-Type','text/javascript');return res.end(harness);}
 if(/^\/services\/(substituicao-exercicio|suspensao-exercicio|suspensao-treino)\.mjs$/.test(req.url)){res.setHeader('Content-Type','text/javascript');return res.end(fs.readFileSync('.'+req.url));}
 res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<main id="exNormalContainer"></main><section id="sheetWorkoutHistory"></section><script type="module" src="/harness.mjs"></script>');
});
(async()=>{
 const report=[];
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{for(const [name,type] of [['chromium',chromium],['firefox',firefox]]){
 let browser;
 try{
 browser=await type.launch();const page=await browser.newPage();
 await page.clock.install({time:new Date('2026-11-30T02:50:00Z')});
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>!!window.fixture);
 const root=page.locator('#exNormalContainer');
 const plan=[{id:'a',exercise_name:'Original',series:5,position:1},{id:'b',exercise_name:'Outro',series:3,position:2}];
 const sub={id:'ev1',acao:'substituir_exercicio',data_referencia:'2026-11-29',exercicio_alvo_id:'a',exercicio_alternativo:{id:'c',exercise_name:'Alternativo'},prescricao_alternativa:{series:2,repetitions:'8',frequency:'1 vez',instructions:'Prescrição fictícia'}};
 const susp={id:'ev2',acao:'suspender_exercicio',data_referencia:sub.data_referencia,exercicio_alvo_id:'a'};
 const total={id:'ev3',acao:'suspender_treino',data_referencia:sub.data_referencia};
 const mount=(events,exercises=plan)=>page.evaluate(({events,exercises})=>fixture.mount(events,exercises),{events,exercises});
 const next=()=>root.getByRole('button',{name:'Próximo'}).click();
 const finish=()=>root.getByRole('button',{name:'Treino concluído',exact:true}).click();
 await mount([sub]);await root.getByRole('heading',{name:'Alternativo'}).waitFor();
 assert.match(await root.innerText(),/Prescrição fictícia/);
 assert.equal(await root.locator('.patient-exercise-metric').filter({hasText:'Séries'}).locator('strong').innerText(),'2');
 await next();await finish();await page.waitForFunction(()=>fixture.saved().length===1);
 let saved=await page.evaluate(()=>fixture.saved()[0].exercises);
 assert.equal(saved[0].exercise_id,'c');assert.equal(saved[0].exercicio_original_id,'a');assert.equal(saved[0].evento_regra_id,'ev1');assert.equal(saved[0].series,2);
 assert.equal(await page.evaluate(()=>fixture.original()[0].series),5);
 await page.evaluate(()=>fixture.history());assert.match(await page.locator('#sheetWorkoutHistory').innerText(),/substituiu Original/);
 await mount([susp]);await root.getByText('Suspenso hoje',{exact:true}).waitFor();assert.equal(await root.locator('.patient-exercise-metrics').count(),0);
 await next();await root.getByRole('heading',{name:'Outro'}).waitFor();await finish();await page.waitForFunction(()=>fixture.saved().length===1);
 assert.deepEqual(await page.evaluate(()=>fixture.saved()[0].exercises.map(x=>x.exercise_id)),['b']);
 await mount([susp],[plan[0]]);assert.equal(await root.getByRole('button',{name:'Treino concluído',exact:true}).isDisabled(),true);
 await mount([total]);await root.getByRole('heading',{name:'Treino suspenso hoje'}).waitFor();assert.equal(await root.locator('#finishPatientWorkout').count(),0);
 await page.evaluate(()=>fixture.complete());assert.equal(await page.evaluate(()=>fixture.saved().length),0);
 await mount([]);await next();await page.evaluate(e=>fixture.change([e]),total);await finish();await root.getByRole('heading',{name:'Treino suspenso hoje'}).waitFor();assert.equal(await page.evaluate(()=>fixture.saved().length),0);
 await mount([{...sub,invalidated_at:'2026-11-29T20:00:00Z'}]);await root.getByRole('heading',{name:'Original'}).waitFor();
 await page.clock.setFixedTime(new Date('2026-11-30T02:59:59Z'));
 await mount([total]);await root.getByRole('heading',{name:'Treino suspenso hoje'}).waitFor();
 await page.evaluate(()=>fixture.change([]));
 await page.clock.setFixedTime(new Date('2026-11-30T03:00:00Z'));
 await page.clock.runFor(1100);
 await root.getByRole('heading',{name:'Original'}).waitFor();
 console.log('AUD-05A: aprovado - '+name);
 await mount([sub,susp,total]);await root.getByRole('heading',{name:'Original'}).waitFor();
 console.log('AUD-05B: aprovado - '+name);
 await page.clock.setFixedTime(new Date('2026-11-30T02:50:00Z'));
 await mount([sub]);await root.getByRole('heading',{name:'Alternativo'}).waitFor();
 await page.evaluate(async()=>{fixture.change([]);await fixture.refresh();});
 await root.getByRole('heading',{name:'Original'}).waitFor();
 console.log('AUD-05C: aprovado - '+name);
 await mount([total]);await page.evaluate(async()=>{fixture.change(null);await fixture.refresh();});
 await root.getByText('Não foi possível verificar o treino de hoje. Atualize a página.').waitFor();
 await page.evaluate(()=>fixture.complete());assert.equal(await page.evaluate(()=>fixture.saved().length),0);
 console.log('AUD-05D: aprovado - '+name);
 report.push({browser:name,status:'passed'});
 }catch(e){report.push({browser:name,status:'failed',error:String(e)});process.exitCode=1;}finally{if(browser)await browser.close();}
 }}finally{server.close();fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/regras-treino-playwright.json',JSON.stringify(report,null,2));console.log(report);}
})().catch(e=>{console.error(e);process.exitCode=1});
