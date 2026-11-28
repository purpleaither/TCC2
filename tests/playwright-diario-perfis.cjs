const browserType=require('./navegador.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.TCC_BASE_URL||'https://tcc2-lime.vercel.app/';
const report=[];
(async()=>{
 const browser=await browserType.launch();
 let patient,prof,config;
 async function login(role,home){
  const p=await browser.newPage();
  await p.goto(base);
  await p.locator('#loginEmail').fill(process.env['TEST_'+role+'_EMAIL']);
  await p.locator('#loginSenha').fill(process.env['TEST_'+role+'_PASSWORD']);
  const token=p.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/auth/v1/token')&&r.ok());
  await p.locator('#loginSubmit').click();
  await p.locator('#page-'+home+'.active').waitFor();
  const session=await (await token).json();
  p.api={id:session.user.id,headers:{apikey:config.publishableKey,Authorization:'Bearer '+session.access_token}};
  return p;
 }
 async function api(p,method,table,params,data){
  const r=await p.request.fetch(config.url+'/rest/v1/'+table,{method,params,data,headers:{...p.api.headers,Prefer:'return=representation'}});
  if(!r.ok())throw Error(table+' '+method+' HTTP '+r.status());
  return r.json();
 }
 try{
  const response=await browser.newPage();
  config=await (await response.request.get(new URL('api/database-config',base).href)).json();
  await response.close();
  prof=await login('FISIO','profissional');
  patient=await login('PACIENTEDOIS','inicio');
  const own=await api(patient,'GET','care_plans',{select:'id,clinical_domain',patient_id:'eq.'+patient.api.id});
  for(const [id,domain] of [['CT60','respiratorio'],['CT61','misto']]){
   let plan;
   try{
    if(domain==='respiratorio'&&own.some(p=>p.clinical_domain!=='respiratorio'))throw Error('Conta fictícia 2 possui plano não respiratório; nenhum plano anterior será modificado');
    const title='TESTE FICTICIO DIARIO '+domain+' '+Date.now();
    const created=await api(prof,'POST','care_plans',{select:'id'},{title,notes:'Teste automatizado',patient_id:patient.api.id,physiotherapist_id:prof.api.id,clinical_domain:domain});
    assert.equal(created.length,1);plan=created[0].id;
    await patient.reload();
    await patient.locator('#page-inicio.active').waitFor();
    await patient.evaluate(()=>window.navegarPara('sintomas'));
    assert.equal(await patient.locator('#page-sintomas').getAttribute('data-dominio'),domain);
    const before=await api(patient,'GET','symptom_records',{select:'id',patient_id:'eq.'+patient.api.id});
    const ids=new Set(before.map(r=>r.id));
    const expected={pain_rest:domain==='misto'?4:null,pain_movement:domain==='misto'?6:null,dyspnea_rest:2,dyspnea_exertion:3,cough_level:1,secretion_level:1};
    if(await patient.locator('#airway_dryness').count())expected.airway_dryness=1;
    for(let n=0;n<12;n++){
     if(await patient.locator('#diarioSalvar').isVisible())break;
     for(const [group,value] of Object.entries({dorParadoComparacao:4,dorMovimentoComparacao:6,dyspnea_rest:2,dyspnea_exertion:3,cough_level:1,secretion_level:1,airway_dryness:1})){
      const b=patient.locator('#'+group+' button[value="'+value+'"]');
      if(await b.isVisible())await b.click();
     }
     for(const group of ['rigidezOptions','fadigaOptions','humorOptions','atividadeOptions']){
      const b=patient.locator('#'+group+' button').first();if(await b.isVisible())await b.click();
     }
     const no=patient.locator('#atipicoOptions').getByRole('button',{name:'Não',exact:true});
     if(await no.isVisible())await no.click();
     await patient.locator('#diarioProximo').click();
    }
    const no=patient.locator('#atipicoOptions').getByRole('button',{name:'Não',exact:true});
    if(await no.isVisible())await no.click();
    const saved=patient.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/rest/v1/symptom_records')&&r.request().method()==='POST');
    await patient.locator('#diarioSalvar').click();
    assert.ok((await saved).ok(),'Gravação recusada');
    await patient.locator('#page-inicio.active').waitFor();
    await patient.reload();await patient.locator('#page-inicio.active').waitFor();
    const rows=await api(patient,'GET','symptom_records',{select:'*',patient_id:'eq.'+patient.api.id});
    assert.equal(rows.filter(r=>!ids.has(r.id)&&Object.entries(expected).every(([k,v])=>r[k]===v)).length,1);
    report.push({id,status:'passed',domain});
   }catch(e){report.push({id,status:'failed',error:String(e.message).split('\n')[0]})}
   finally{if(plan){try{const removed=await api(prof,'DELETE','care_plans',{id:'eq.'+plan,patient_id:'eq.'+patient.api.id});assert.equal(removed.length,1);report.push({id:id+'-cleanup',status:'passed'})}catch(e){report.push({id:id+'-cleanup',status:'failed',error:String(e.message)})}}}
  }
 }catch(e){report.push({id:'setup',status:'failed',error:String(e.message).split('\n')[0]})}
 finally{await browser.close();fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/diario-perfis.json',JSON.stringify({report,retention:'Registros clínicos fictícios preservados; planos temporários removidos quando autorizados'},null,2));console.log(JSON.stringify({report}));if(report.some(r=>r.status!=='passed')||!['CT60','CT61'].every(id=>report.some(r=>r.id===id)))process.exitCode=1}
})();
