const browserType = require('./navegador.cjs');
const fs=require('node:fs');
const base=process.env.TCC_BASE_URL || 'https://tcc2-lime.vercel.app/';
const title='TESTE FICTICIO PW '+Date.now();
const exercise='Mobilidade simulada PW '+Date.now();
const report=[];
const network=[]; let phase='preparacao';
let browser,prof,patient,patientId;
async function step(id,fn){const inicio=performance.now();try{await fn();report.push({id,status:'passed',duracaoMs:Math.round(performance.now()-inicio)});return true}catch(e){report.push({id,status:'failed',error:String(e.message).slice(0,1200)});return false}}
async function login(role,home){const p=await browser.newPage();await p.goto(base);await p.locator('#loginEmail').fill(process.env['TEST_'+role+'_EMAIL']);await p.locator('#loginSenha').fill(process.env['TEST_'+role+'_PASSWORD']);await p.locator('#loginSubmit').click({timeout:30000});await p.locator('#page-'+home+'.active').waitFor({timeout:30000});return p}
async function nav(p,n){await p.evaluate(n=>window.navegarPara(n),n);await p.locator('#page-'+n+'.active').waitFor()}
async function showExercise(name){
  await nav(patient,'exercicios');
  const next=patient.locator('#page-exercicios.active').getByRole('button',{name:'Próximo',exact:true});
  const progress=patient.locator('.patient-exercise-progress');
  await progress.waitFor();
  const total=Number((await progress.innerText()).match(/ de (\d+)/)?.[1]);
  if(!Number.isSafeInteger(total)||total<1)throw Error('Total da ficha de exercícios indisponível');
  for(let index=0;index<total;index++){
    if(await patient.getByRole('heading',{name,exact:true}).isVisible())return;
    if(!await next.count()||!await next.isEnabled())break;
    await next.click();
  }
  throw Error('Exercício fictício não encontrado');
}
function card(){return prof.locator('#listaPlanosProf .card').filter({has:prof.getByText(title,{exact:true})})}
async function selectPatient(){await nav(prof,'planos-prof');await prof.locator('#pacientePlanoProf').evaluate(async (select,id)=>{if(!Array.from(select.options).some(o=>o.value===id))throw Error('Paciente não disponível');select.value=id;await window.trocarPacientePlanoProf()},patientId)}
(async()=>{browser=await browserType.launch();try{
patient=await login('PACIENTE','inicio');prof=await login('FISIO','profissional');
prof.on('request',r=>{const u=new URL(r.url());if(u.pathname==='/api/exercisebank')network.push({phase,endpoint:u.pathname,method:r.method(),event:'request'})});prof.on('requestfailed',r=>{const u=new URL(r.url());if(u.pathname==='/api/exercisebank')network.push({phase,endpoint:u.pathname,event:'requestfailed',error:r.failure()?.errorText})});prof.on('response',r=>{const u=new URL(r.url());if(u.pathname==='/api/exercisebank'||/\/rest\/v1\/(care_plans|plan_exercises|rpc\/salvar_plano)$/.test(u.pathname))network.push({phase,endpoint:u.pathname,method:r.request().method(),status:r.status(),retryAfter:r.headers()['retry-after']||null})});
const name=(await patient.locator('#userNameDisplay').innerText()).trim();
await nav(prof,'planos-prof');
const matches=await prof.locator('#pacientePlanoProf option').evaluateAll((opts,name)=>opts.filter(o=>o.textContent.trim()===name&&o.value).map(o=>o.value),name);
if(matches.length!==1)throw Error('Conta ficticia nao identificada univocamente no seletor; nenhuma escrita realizada');
patientId=matches[0];await selectPatient();
if(await step('CT20-21',async()=>{await prof.locator('#page-planos-prof.active').locator('#createPlanEntry').click();await prof.locator('#nomePlanoProf').fill(title);await prof.getByRole('button',{name:'Próximo',exact:true}).click();if(await prof.locator('#etapaCategoriaPlano').isVisible())await prof.getByRole('button',{name:'Ortopédico',exact:true}).click();await prof.getByRole('button',{name:'Adicionar manualmente',exact:true}).click();const row=prof.locator('#exerciseConfigRow');await row.locator('[name=customName]').fill(exercise);await prof.getByRole('button',{name:'Concluir inserção',exact:true}).click();await prof.locator('#page-exercise-source-prof.active').getByRole('button',{name:'Voltar',exact:true}).click();await prof.locator('#formPlanoProf button[type=submit]').click();await card().getByText(exercise,{exact:true}).waitFor({timeout:20000})})){
if(!process.env.CT22_ONLY)await step('CT23',async()=>{await prof.reload();await prof.locator('#page-profissional.active').waitFor({timeout:30000});await selectPatient();await card().getByText(exercise,{exact:true}).waitFor()});
if(!process.env.CT22_ONLY)await step('CT29',async()=>{
  phase='edicao-plano';
  const tempos={}; let marco=performance.now();
  const marcar=nome=>{tempos[nome]=Math.round(performance.now()-marco);marco=performance.now()};
  const series=patient.locator('.patient-exercise-card .patient-exercise-metric').filter({has:patient.getByText('Séries',{exact:true})}).locator('.patient-exercise-metric-value');
  await patient.reload();
  await patient.locator('#page-inicio.active').waitFor({timeout:30000});
  await showExercise(exercise);
  await series.waitFor();
  if((await series.innerText()).trim()!=='2')throw Error('Paciente não visualizou as 2 séries originais');
  marcar('paciente-antes');
  await selectPatient();
  marcar('selecionar-paciente');
  await card().getByRole('button',{name:'Editar',exact:true}).click();
  await prof.locator('#orientacoesPlanoProf').fill('Orientacao ficticia revisada PW');
  await prof.locator('#resumoExerciciosPlano').getByRole('button',{name:'Editar exercício',exact:true}).first().click();
  await prof.locator('#exerciseConfigRow [name=series]').fill('3');
  await prof.getByRole('button',{name:'Concluir inserção',exact:true}).click();
  await prof.locator('#formPlanoProf button[type=submit]').click();
  await card().getByText('Orientacao ficticia revisada PW',{exact:true}).waitFor();
  marcar('editar-salvar');
  await prof.reload();
  await prof.locator('#page-profissional.active').waitFor({timeout:30000});
  await selectPatient();
  await card().getByText('Orientacao ficticia revisada PW',{exact:true}).waitFor();
  marcar('recarregar-profissional');
  phase='edicao-paciente';
  await patient.reload();
  await patient.locator('#page-inicio.active').waitFor({timeout:30000});
  await showExercise(exercise);
  await series.waitFor();
  if((await series.innerText()).trim()!=='3')throw Error('RF03: paciente não visualizou as 3 séries após a edição do plano');
  marcar('recarregar-paciente');
  console.log(JSON.stringify({caso:'CT29',tempos}));
});
if(!process.env.CT22_ONLY)await step('CT57',async()=>{
  await patient.addInitScript(()=>{
    window.loginExibidoNaRestauracao=false;
    const observar=()=>{
      if(document.querySelector('#page-login.active #loginContent:not([hidden])')){
        window.loginExibidoNaRestauracao=true;
      }
      if(!document.querySelector('#page-inicio.active'))requestAnimationFrame(observar);
    };
    requestAnimationFrame(observar);
  });
  await patient.reload();
  await patient.locator('#page-inicio.active').waitFor({timeout:30000});
  if(await patient.evaluate(()=>window.loginExibidoNaRestauracao))throw Error('O formulário de login apareceu durante a restauração');
  await showExercise(exercise);
  await patient.locator('.patient-plan-notes').getByText('Orientacao ficticia revisada PW',{exact:true}).waitFor();
});
if(!process.env.CT22_ONLY)await step('CT56-plano',async()=>{
  await patient.evaluate(()=>window.realizarLogout());
  await patient.locator('#page-login.active').waitFor();
  await patient.close();
  patient=await login('PACIENTE','inicio');
  await showExercise(exercise);
  await prof.evaluate(()=>window.realizarLogout());
  await prof.locator('#page-login.active').waitFor();
  await prof.locator('#loginEmail').fill(process.env.TEST_FISIO_EMAIL);
  await prof.locator('#loginSenha').fill(process.env.TEST_FISIO_PASSWORD);
  await prof.locator('#loginSubmit').click();
  await prof.locator('#page-profissional.active').waitFor({timeout:30000});
  await selectPatient();
  await card().getByText(exercise,{exact:true}).waitFor();
});
if(!process.env.CT22_ONLY && !process.env.TCC_SERIE_DESEMPENHO)await step('CT54',async()=>{
  await patient.reload();
  await patient.locator('#page-inicio.active').waitFor({timeout:30000});
  await showExercise(exercise);
  const guide=patient.locator('#parquesDialog #guiaArLivre > section');
  const parksButton=patient.getByRole('button',{name:'Ver parques próximos',exact:true});
  const routes=[];
  patient.on('request',request=>{
    if(['api.open-meteo.com','air-quality-api.open-meteo.com','overpass-api.de','routing.openstreetmap.de','tile.openstreetmap.org'].includes(new URL(request.url()).hostname))
      routes.push(request.method());
  });
  if(await parksButton.isVisible())throw Error('Exercício sem indicação exibiu o botão de parques');
  async function setOutdoor(enabled){
    await card().getByRole('button',{name:'Editar',exact:true}).click();
    await prof.locator('#resumoExerciciosPlano').getByRole('button',{name:'Editar exercício',exact:true}).first().click();
    await prof.getByRole('checkbox',{name:'Recomendar realização em parques ou áreas verdes ao ar livre'}).setChecked(enabled);
    await prof.getByRole('button',{name:'Concluir inserção',exact:true}).click();
    await prof.locator('#formPlanoProf button[type=submit]').click();
    await card().getByText(exercise,{exact:true}).waitFor();
  }
  await setOutdoor(true);
  await card().getByText('Indicação ao ar livre',{exact:true}).waitFor();
  await parksButton.click({timeout:20000});
  await guide.waitFor({timeout:20000});
  await patient.getByRole('heading',{name:'Parques próximos '+exercise,exact:true}).waitFor();
  if(routes.length)throw Error('Consulta externa iniciada antes de escolher uma localização');
  await setOutdoor(false);
  await guide.waitFor({state:'detached',timeout:20000});
});
if(!process.env.TCC_SERIE_DESEMPENHO && process.env.TCC_EXERCISEBANK_ADIADA==='1'){
  if(process.env.CT22_ONLY)throw Error('CT22 exige o reteste real da ExerciseBank');
  report.push({id:'CT22',status:'not_run',reason:'Reteste real da ExerciseBank adiado'});
}else if(!process.env.TCC_SERIE_DESEMPENHO)await step('CT22',async()=>{phase='biblioteca';await card().getByRole('button',{name:'Editar',exact:true}).click();await prof.getByRole('button',{name:'+ Adicionar exercícios',exact:true}).click();await prof.getByRole('button',{name:'Escolher na ExerciseBank',exact:true}).click();await prof.locator('#exercisebankRefresh').waitFor();const catalogo=prof.waitForResponse(r=>new URL(r.url()).pathname==='/api/exercisebank'&&r.request().method()==='GET');await prof.locator('#exercisebankRefresh').click({timeout:30000});const resposta=await catalogo;if(!resposta.ok()){const detalhe=await resposta.json().catch(()=>({}));throw Error('Catálogo respondeu HTTP '+resposta.status()+': '+String(detalhe.error||'sem detalhe').slice(0,120));}const item=prof.locator('#exercisebankResults .bank-result').first();try{await item.waitFor({timeout:30000})}catch(e){throw Error('Biblioteca sem resultados: '+(await prof.locator('#exercisebankStatus').innerText()).slice(0,120))};const name=await item.getByRole('heading').innerText();phase='configuracao';await item.getByRole('button',{name:'Selecionar exercício'}).click();await prof.getByRole('button',{name:'Concluir inserção',exact:true}).click();await item.waitFor({state:'visible'});await prof.locator('#page-exercise-bank-prof.active').getByRole('button',{name:'Voltar',exact:true}).click();await prof.locator('#page-exercise-source-prof.active').getByRole('button',{name:'Voltar',exact:true}).click();phase='salvamento';await prof.locator('#page-editor-prof.active').waitFor();await prof.locator('#formPlanoProf button[type=submit]').click();phase='verificacao';await card().getByText(name,{exact:true}).waitFor({timeout:20000});phase='persistencia';await prof.reload();await prof.locator('#page-profissional.active').waitFor({timeout:30000});await selectPatient();await card().getByText(name,{exact:true}).waitFor({timeout:20000});if(!network.some(x=>x.phase==='salvamento'||x.phase==='verificacao' ? x.endpoint.endsWith('/rpc/salvar_plano')&&x.method==='POST'&&x.status>=200&&x.status<300 : false))throw Error('Resposta da gravação transacional não observada')});
if(!process.env.CT22_ONLY)await step('CT24',async()=>{
  await patient.reload();
  await patient.locator('#page-inicio.active').waitFor({timeout:30000});
  await showExercise(exercise);
});

if(!process.env.CT22_ONLY && !process.env.TCC_SERIE_DESEMPENHO)await step('CT55',async()=>{
  await selectPatient();
  await card().getByRole('button',{name:'Editar',exact:true}).click();
  await prof.getByRole('button',{name:'+ Adicionar exercícios',exact:true}).click();
  await prof.getByRole('button',{name:'Adicionar manualmente',exact:true}).click();
  const dialog=prof.locator('#exerciseConfigDialog');
  const name=dialog.getByLabel('Nome do exercício');
  const indicacao=dialog.getByRole('checkbox',{name:/Recomendar realização/});
  if(await indicacao.isChecked())throw Error('Indicação ao ar livre veio marcada por padrão');
  const walk='Exercício ao ar livre fictício PW '+Date.now();
  await name.fill(walk);
  await indicacao.check();
  await dialog.getByLabel('Duração',{exact:true}).fill('10 minutos');
  await dialog.getByLabel('Frequência',{exact:true}).fill('2 vezes por semana');
  await dialog.getByRole('button',{name:'Concluir inserção',exact:true}).click();
  await prof.locator('#page-exercise-source-prof.active').getByRole('button',{name:'Voltar',exact:true}).click();
  await prof.locator('#formPlanoProf button[type=submit]').click();
  await card().getByText(walk,{exact:true}).waitFor();
  await patient.reload();
  await patient.locator('#page-inicio.active').waitFor({timeout:30000});
  await showExercise(walk);
  await patient.getByRole('button',{name:'Ver parques próximos',exact:true}).click();
  await patient.locator('#guiaArLivre > section').waitFor({timeout:20000});
  await patient.getByRole('dialog',{name:'Parques próximos '+walk,exact:true}).getByRole('button',{name:'Fechar',exact:true}).click();
  await patient.getByRole('heading',{name:walk,exact:true}).waitFor();
});
}
  if(!process.env.CT22_ONLY && !process.env.TCC_SERIE_DESEMPENHO && process.env.TCC_SUPABASE_URL){
    await step('CT30-falha',async()=>{
      await selectPatient();
      const provocarErro=async rota=>{
        if(rota.request().method()!=='DELETE')return rota.fallback();
        await rota.fulfill({status:503,json:{message:'Falha de exclusão simulada'}});
      };
      await prof.route('**/rest/v1/care_plans?*',provocarErro);
      try{
        prof.once('dialog',d=>d.accept());
        await card().getByRole('button',{name:'Excluir',exact:true}).click();
        await prof.locator('#authFlash').filter({hasText:'Não foi possível excluir o plano.'}).waitFor();
        await card().waitFor();
      }finally{await prof.unroute('**/rest/v1/care_plans?*',provocarErro)}
    });
  }
}catch(e){report.push({id:'setup',status:'blocked',error:String(e.message).split('\n')[0].slice(0,200)})}
finally{
  if(prof&&patientId){
    await step('CT30-cleanup',async()=>{
      await selectPatient();
      if(!await card().count()){report.push({id:'CT30',status:'not_executed'});return}
      const excluiu=prof.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/rest/v1/care_plans')&&r.request().method()==='DELETE');
      prof.once('dialog',d=>d.accept());
      await card().getByRole('button',{name:'Excluir',exact:true}).click();
      const resposta=await excluiu;
      if(!resposta.ok()||(await resposta.json()).length!==1)throw Error('Exclusão não confirmada pelo banco');
      await card().waitFor({state:'detached',timeout:20000});
      if(!process.env.CT22_ONLY && !process.env.TCC_SERIE_DESEMPENHO){
        await prof.reload();
        await prof.locator('#page-profissional.active').waitFor();
        await selectPatient();
        if(await card().count())throw Error('Plano excluído reapareceu após recarregar');
        await prof.evaluate(()=>window.realizarLogout());
        await prof.locator('#loginEmail').fill(process.env.TEST_FISIO_EMAIL);
        await prof.locator('#loginSenha').fill(process.env.TEST_FISIO_PASSWORD);
        await prof.locator('#loginSubmit').click();
        await prof.locator('#page-profissional.active').waitFor();
        await selectPatient();
        if(await card().count())throw Error('Plano excluído reapareceu após novo login');
      }
    });
  }
  await browser.close();
  fs.mkdirSync('test-results',{recursive:true});
  fs.writeFileSync('test-results/playwright-persistence.json',JSON.stringify(report,null,2));
  fs.writeFileSync('test-results/diagnostico-ct22.json',JSON.stringify(network,null,2));
  console.log(JSON.stringify({report,network}));
  if(report.some(x=>x.status!=='passed' && !(x.id==='CT22' && x.status==='not_run' && process.env.TCC_EXERCISEBANK_ADIADA==='1')))process.exitCode=1;
}})().catch(()=>{process.exitCode=1});
