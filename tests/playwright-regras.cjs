const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const report=[];
const source=fs.readFileSync('services/regras-personalizadas.mjs','utf8');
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
 const rules=[],events=[];window.fixture={rules,events};
 const db={from(table){
 let filters=[],operation='select',payload,single=false;
 const q={select(){return q},eq(k,v){filters.push(r=>r[k]===v);return q},in(k,v){filters.push(r=>v.includes(r[k]));return q},is(k,v){filters.push(r=>r[k]===v);return q},order(){return q},limit(){return q},single(){single=true;return q},insert(v){operation='insert';payload=v;return q},update(v){operation='update';payload=v;return q},then(resolve,reject){
 const rows=table==='personalized_rules'?rules:events;
 let data=rows.filter(r=>filters.every(f=>f(r)));
 if(operation==='insert'){const row={...payload,id:String(rules.length+1),ativa:false,versao:1};rows.push(row);data=[row];}
 if(operation==='update')data.forEach(r=>Object.assign(r,payload,{versao:r.versao+1}));
 return Promise.resolve({data:single?data[0]:data,error:single&&data.length!==1?{message:'Conflito'}:null}).then(resolve,reject);
 }};return q;}};
 window.mount=()=>m.montarRegras(db,'p1',document.querySelector('#prof'));
 window.orient=()=>m.mostrarOrientacoes(db,'p1',document.querySelector('#patient'));
 window.mount();
 });
 const p=page.locator('#prof');
 assert.equal(await p.getByLabel('Nome',{exact:true}).isVisible(),false);
 await p.getByRole('button',{name:'Nova regra'}).click();
 assert.equal(await p.getByLabel('Nome',{exact:true}).isVisible(),false);
 await p.getByLabel('Valor',{exact:true}).selectOption('7');
 assert.match(await p.locator('[aria-live=polite]').innerText(),/Com 7, a mensagem aparece.*Com 6, a mensagem não aparece.*Com 8, a mensagem aparece/);
 assert.equal(await page.evaluate(()=>fixture.rules.length),0);
 await p.getByText('Mais opções',{exact:true}).click();
 await p.getByLabel('Nome',{exact:true}).fill('Regra fictícia');
 await p.getByLabel('SE - variável').selectOption('cough_level');
 assert.equal(await p.getByLabel('Valor',{exact:true}).locator('option').count(),4);
 await p.getByLabel('Condição').selectOption('gte');
 await p.getByLabel('Valor',{exact:true}).selectOption('2');
 await p.getByLabel('ENTÃO - ação').selectOption('orientacao');
 await p.getByLabel('Conteúdo').fill('Orientação fictícia');
 assert.match(await p.locator('[aria-live=polite]').innerText(),/Várias vezes.*aparece/);
 assert.equal(await page.evaluate(()=>fixture.rules.length),0);
 await p.getByRole('button',{name:'Criar regra',exact:true}).click();
 await p.getByText('Regra fictícia - Desativada').waitFor();
 await p.getByRole('button',{name:'Ativar',exact:true}).click();
 await p.getByText('Regra fictícia - Ativa',{exact:false}).waitFor();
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
 await page.evaluate(async()=>{fixture.events.push({patient_id:'p1',acao:'orientacao',conteudo:'Visível',invalidated_at:null,executed_at:new Date().toISOString()},{patient_id:'p1',acao:'orientacao',conteudo:'Invalidada',invalidated_at:'2026-11-28',executed_at:new Date().toISOString()},{patient_id:'p1',acao:'alerta',conteudo:'Privado',invalidated_at:null,executed_at:new Date().toISOString()},{patient_id:'p2',acao:'mensagem',conteudo:'Outro paciente',invalidated_at:null,executed_at:new Date().toISOString()});await orient();});
 const patient=page.locator('#patient');assert.match(await patient.innerText(),/Visível/);assert.doesNotMatch(await patient.innerText(),/Invalidada|Privado|Outro paciente/);
 report.push({browser:name,status:'passed'});
 }catch(e){report.push({browser:name,status:'failed',error:String(e)});process.exitCode=1;}finally{if(browser)await browser.close();}
 }
 }finally{server.close();fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/regras-playwright.json',JSON.stringify(report,null,2));console.log(report);}
})().catch(e=>{console.error(e);process.exitCode=1});
