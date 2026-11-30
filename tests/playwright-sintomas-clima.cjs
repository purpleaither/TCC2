const browserType = require('./navegador.cjs');
const fs=require('node:fs');
const {isolarDiarioMusculoesqueletico}=require('./planos-diario-ficticio.cjs');
let dominios;
(async()=>{const report=[],network=[];let browser,p;const simular=process.env.TCC_CLIMA_FALHA==='1';try{
browser=await browserType.launch();p=await browser.newPage();
let simulacoes=0;
if(simular)await p.route(url=>url.pathname==='/api/weather',rota=>{
 simulacoes++;
 return rota.fulfill({status:502,json:{error:'Falha meteorológica simulada'}});
});
const isSymptoms=r=>new URL(r.url()).pathname.endsWith('/rest/v1/symptom_records');
p.on('response',r=>{if(isSymptoms(r)||(['/api/weather','/api/air-quality'].includes(new URL(r.url()).pathname)||new URL(r.url()).hostname==='api.open-meteo.com'))network.push({endpoint:new URL(r.url()).pathname,method:r.request().method(),status:r.status(),
 tempoAteCabecalhoMs:(()=>{const t=r.request().timing();return t.responseStart>=0?Math.round(t.responseStart):null})()})});
p.on('requestfailed',r=>{if((['/api/weather','/api/air-quality'].includes(new URL(r.url()).pathname)||new URL(r.url()).hostname==='api.open-meteo.com'))network.push({endpoint:new URL(r.url()).pathname,method:r.method(),error:r.failure()?.errorText})});
p.on('request',r=>{if((['/api/weather','/api/air-quality'].includes(new URL(r.url()).pathname)||new URL(r.url()).hostname==='api.open-meteo.com'))network.push({endpoint:new URL(r.url()).pathname,method:r.method(),event:'request'})});
await p.goto(process.env.TCC_BASE_URL || 'https://tcc2-lime.vercel.app/');
await p.locator('#loginEmail').fill(process.env.TEST_PACIENTE_EMAIL);await p.locator('#loginSenha').fill(process.env.TEST_PACIENTE_PASSWORD);
const base=process.env.TCC_BASE_URL || 'https://tcc2-lime.vercel.app/';
const config=await (await p.request.get(new URL('api/database-config',base).href)).json();
dominios=await isolarDiarioMusculoesqueletico(p);
const tokenWait=p.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/auth/v1/token')&&r.ok());
await p.locator('#loginSubmit').click();await p.locator('#page-inicio.active').waitFor({timeout:30000});
const session=await (await tokenWait).json();
const headers={apikey:config.publishableKey,Authorization:'Bearer '+session.access_token};
const endpoint=table=>config.url+'/rest/v1/'+table;
async function readRows(page,table,params,h=headers){
 const response=await page.request.get(endpoint(table),{headers:h,params});
 if(!response.ok())throw Error('Consulta recusada: '+table+' HTTP '+response.status());
 const data=await response.json();if(!Array.isArray(data))throw Error('Resposta inválida: '+table);return data;
}
const snapshot=async()=>JSON.stringify((await readRows(p,'care_plans',{select:'*,plan_exercises(*)',patient_id:'eq.'+session.user.id,order:'id'})).map(plan=>({...plan,plan_exercises:[...(plan.plan_exercises||[])].sort((a,b)=>a.id.localeCompare(b.id))})));
const prescriptionBefore=simular?null:await snapshot();
await p.evaluate(()=>window.navegarPara('sintomas'));await p.locator('#page-sintomas.active').waitFor();
if(await p.locator('#page-sintomas .selected').count() || await p.locator('#restPainValue,#movPainValue').count())
  throw Error('O formulário abriu com respostas preenchidas');
if(await p.locator('#page-sintomas').getAttribute('data-dominio')!=='musculoesqueletico') throw Error('CI-05 não abriu o diário musculoesquelético do cenário isolado');
await p.locator('#diarioProximo').click();
if(!(await p.locator('#diarioErro').isVisible())) throw Error('O diário avançou sem notas de dor');
await p.locator('#dorParadoComparacao').getByRole('button',{name:'4',exact:true}).click();
await p.locator('#dorMovimentoComparacao').getByRole('button',{name:'6',exact:true}).click();
await p.locator('#diarioProximo').click();
await p.locator('#diarioProximo').click();
if(!(await p.locator('#diarioErro').isVisible())) throw Error('O diário avançou sem humor e atividade física');
await p.locator('#rigidezOptions').getByRole('button',{name:'Moderada',exact:true}).click();
await p.locator('#fadigaOptions').getByRole('button',{name:'Leve',exact:true}).click();
await p.locator('#humorOptions').getByRole('button',{name:'Desanimado',exact:true}).click();
await p.locator('#atividadeOptions').getByRole('button',{name:'Moderada',exact:true}).click();
const expected={pain_rest:4,pain_movement:6,stiffness:'Moderada',fatigue:'Leve',mood:'Desanimado',activity_level:'Moderada'};
await p.locator('#diarioVoltar').click();
await p.locator('#diarioProximo').click();
if(!(await p.locator('#humorOptions').getByRole('button',{name:'Desanimado',exact:true}).and(p.locator('.selected')).isVisible()) ||
   !(await p.locator('#atividadeOptions .selected').getByText('Moderada').isVisible()))
  throw Error('O diário perdeu as respostas ao voltar de etapa');
await p.locator('#diarioProximo').click();
await p.locator('#diarioSalvar').click();
if(!(await p.locator('#diarioErro').isVisible())) throw Error('O diário aceitou o envio sem resposta sobre sinais');
await p.locator('#atipicoOptions').getByRole('button',{name:'Não',exact:true}).click();
if(await p.locator('#diarioMunicipio,#diarioUF').count())throw Error('Localidade ainda solicitada ao paciente');
const saved=p.waitForResponse(r=>isSymptoms(r)&&r.request().method()==='POST'&&r.ok(),{timeout:45000});
const inicioRegistro=performance.now();
await p.getByRole('button',{name:'Concluir registro de sintomas',exact:true}).click();
const {id:registroId}=await (await saved).json();const tempoRegistroMs=Math.round(performance.now()-inicioRegistro);await p.locator('#page-inicio.active').waitFor({timeout:30000});
const flash=p.locator('#authFlash').filter({hasText:'Dados ambientais indisponíveis'});
if(simular)await flash.waitFor();
const aviso=simular&&await flash.textContent();
const read=p.waitForResponse(r=>isSymptoms(r)&&r.request().method()==='GET'&&r.ok(),{timeout:30000});await p.reload();const rows=await (await read).json();
const added=rows.filter(x=>x.id===registroId&&Object.entries(expected).every(([k,v])=>x[k]===v));
if(added.length!==1)throw Error('Novo registro não identificado univocamente após recarregar');
await p.locator('#page-inicio.active').waitFor({timeout:30000});
await p.evaluate(()=>window.navegarPara('historico'));
await p.locator('#page-historico.active').waitFor();
await p.locator('#historicoSintomasBtn').click();
const dia=await p.evaluate(iso=>new Date(iso).getDate(),added[0].recorded_at);
await p.locator('#heatmapGrid').getByRole('button',{name:'Ver sintomas do dia '+dia,exact:true}).click();
await p.locator('#climaSheet.open').waitFor();
const indice=await p.evaluate(({id,iso})=>{
 const d=new Date(iso);
 return registrosUsuario.filter(r=>{const t=new Date(r.data);return t.getFullYear()===d.getFullYear()&&t.getMonth()===d.getMonth()&&t.getDate()===d.getDate();}).findIndex(r=>r.id===id);
},{id:added[0].id,iso:added[0].recorded_at});
if(indice<0)throw Error('Registro salvo ausente no histórico da interface');
await p.locator('#sheetRegistroHorario').selectOption(String(indice));
const resumoDor=await p.locator('#sheetDorNivel').innerText();
if(!resumoDor.includes('4/10') || !resumoDor.includes('6/10'))
  throw Error('Intensidade de dor incorreta no histórico');
if(await p.locator('#sheetHumor').innerText()!==expected.mood ||
   await p.locator('#sheetAtividade').innerText()!==expected.activity_level)
  throw Error('Humor ou atividade física ausente no calendário após recarregar');
report.push({id:simular?'CT44-persistencia':'CT25',status:'passed',expected,tempoRegistroMs});
const x=added[0];const weather=['weather_temperature','weather_humidity','weather_pressure'].every(k=>typeof x[k]==='number'&&Number.isFinite(x[k]))&&x.weather_city==='Brasília - DF'&&Number.isFinite(Date.parse(x.weather_observed_at));
if(simular){
 const semMedicao=['weather_temperature','weather_humidity','weather_pressure','weather_city','weather_observed_at'].every(campo=>x[campo]==null);
 const avisoExibido=/Sintomas registrados/i.test(aviso)&&/Dados ambientais indisponíveis/i.test(aviso);
 report.push({id:'CT44-falha-clima',status:simulacoes===2&&semMedicao&&avisoExibido?'passed':'failed',simulacoes,semMedicao,avisoExibido});
}else report.push({id:'CT26',status:weather?'passed':'failed',weather:weather?{city:x.weather_city,temperature:x.weather_temperature,humidity:x.weather_humidity,pressure:x.weather_pressure,observedAt:x.weather_observed_at}:null});
if(!simular){
 const step=async(id,fn)=>{try{await fn();report.push({id,status:'passed'})}catch(e){report.push({id,status:'failed',error:String(e.message)})}};
 await step('CT56-sintomas',async()=>{
  await p.evaluate(()=>window.realizarLogout());
  await p.locator('#page-login.active').waitFor();
  await p.locator('#loginEmail').fill(process.env.TEST_PACIENTE_EMAIL);
  await p.locator('#loginSenha').fill(process.env.TEST_PACIENTE_PASSWORD);
  await p.locator('#loginSubmit').click();
  await p.locator('#page-inicio.active').waitFor({timeout:30000});
  await p.evaluate(()=>window.navegarPara('historico'));
  await p.locator('#historicoSintomasBtn').click();
  await p.locator('#heatmapGrid').getByRole('button',{name:'Ver sintomas do dia '+dia,exact:true}).click();
  await p.locator('#sheetRegistroHorario').selectOption(String(indice));
  if(!(await p.locator('#sheetDorNivel').innerText()).includes('4/10'))throw Error('Sintoma ausente após nova autenticação');
 });
 await step('CT58-paciente',async()=>{
  await p.locator('#sheetCorrigirRegistro').click();
  await p.locator('#corrigirRegistroDialog').waitFor();
  await p.locator('#corrigir-pain_rest').selectOption('5');
  await p.locator('#corrigirRegistroSalvar').click();
  await p.locator('#corrigirRegistroDialog').waitFor({state:'hidden'});
  await p.reload();
  await p.locator('#page-inicio.active').waitFor({timeout:30000});
  await p.evaluate(()=>window.navegarPara('historico'));
  await p.locator('#historicoSintomasBtn').click();
  await p.locator('#heatmapGrid').getByRole('button',{name:'Ver sintomas do dia '+dia,exact:true}).click();
  await p.locator('#sheetRegistroHorario').selectOption(String(indice));
  if(!(await p.locator('#sheetDorNivel').innerText()).includes('5/10'))throw Error('Correção não persistiu');
 });
 await step('CT58-versoes-permissoes',async()=>{
  const versions=await readRows(p,'symptom_record_versions',{select:'previous_values',record_id:'eq.'+x.id});
  if(!versions.some(v=>v.previous_values.pain_rest===4&&v.previous_values.pain_movement===6))throw Error('Versão anterior não legível pelo paciente');
  const prof=await browser.newPage();
  try{
   await prof.goto(base);
   await prof.locator('#loginEmail').fill(process.env.TEST_FISIO_EMAIL);
   await prof.locator('#loginSenha').fill(process.env.TEST_FISIO_PASSWORD);
   const token=prof.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/auth/v1/token')&&r.ok());
   await prof.locator('#loginSubmit').click();
   await prof.locator('#page-profissional.active').waitFor();
   const auth=await (await token).json();
   const h={apikey:config.publishableKey,Authorization:'Bearer '+auth.access_token};
   const params={id:'eq.'+x.id,select:'id,pain_rest'};
   const visible=await readRows(prof,'symptom_records',params,h);
   if(visible.length!==1||visible[0].pain_rest!==5)throw Error('Registro corrigido não legível pelo profissional vinculado');
   const patch=await prof.request.patch(endpoint('symptom_records'),{headers:{...h,Prefer:'return=representation'},params,data:{pain_rest:7}});
   const body=await patch.json().catch(()=>null);
   if(!(patch.ok()&&Array.isArray(body)&&body.length===0)&&body?.code!=='42501')throw Error('Correção profissional não foi bloqueada');
   const after=await readRows(p,'symptom_records',params);
   if(after.length!==1||after[0].pain_rest!==5)throw Error('Registro alterado pelo profissional');
  }finally{await prof.close()}
 });
 await step('CT59-conselho',async()=>{
  await p.evaluate(()=>window.navegarPara('inicio'));
  await p.locator('#conselhoDiaTitulo').waitFor();
  const conselho=await p.locator('#conselhoDiaTexto').innerText();
  if(!conselho.includes('não indica, sozinha, dano aos tecidos')||!conselho.includes('fisioterapeuta'))throw Error('Conselho educativo esperado ausente');
  if(await snapshot()!==prescriptionBefore)throw Error('Prescrição alterada após registro ou conselho');
 });
}
}catch(e){report.push({id:'CI05',status:'failed',error:String(e.message),stack:String(e.stack||'')});if(p){fs.mkdirSync('test-results',{recursive:true});await p.screenshot({path:simular?'test-results/ci05-falha-clima.png':'test-results/ci05-falha.png',fullPage:true}).catch(()=>{});}}finally{if(browser)await browser.close();fs.mkdirSync('test-results',{recursive:true});const evidence={report,network,dominiosOriginaisDosPlanos:[...(dominios??[])],retention:'Registro fictício mantido por autorização'};fs.writeFileSync(simular?'test-results/clima-falha-interface.json':'test-results/ci05-sintomas-clima.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));if(report.length!==(simular?2:6)||report.some(x=>x.status!=='passed'))process.exitCode=1}})();
