import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import {verificarTeclado} from './teclado.mjs';
const pasta=process.env.TCC_EVIDENCIAS ?? 'test-results/auditoria';
const base='http://127.0.0.1:8765/';
const resultados=[];
await mkdir(pasta,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
async function caso(id,perfil,fn){
 try{resultados.push({id,perfil,estado:'aprovado',...await fn()})}
 catch(e){resultados.push({id,perfil,estado:'reprovado',motivo:String(e.message).split('\n')[0].slice(0,200)})}
}
async function navegar(p,tela){
 await p.locator('#menuBtn').click();
 await p.locator('#menuDrawer.open').locator(`[onclick="navegarPara('${tela}')"]`).click();
 await p.locator('#page-'+tela+'.active').waitFor();
}
try{
 for(const [perfil,credencial,inicio,telas] of [
 ['paciente','PACIENTE','inicio',['sintomas','historico','exercicios','orientacoes']],
 ['fisioterapeuta','FISIO','profissional',['planos-prof','registros-prof']]
 ]){
 const ctx=await browser.newContext({viewport:{width:1280,height:900}});
 const p=await ctx.newPage();
 try{
 await ctx.route(base+'api/database-config',async r=>r.fulfill({response:await ctx.request.get('https://tcc2-lime.vercel.app/api/database-config')}));
 await p.goto(base);
 await p.locator('#loginEmail').fill(process.env['TEST_'+credencial+'_EMAIL']);
 await p.locator('#loginSenha').fill(process.env['TEST_'+credencial+'_PASSWORD']);
 await p.locator('#loginSubmit').click();
 await p.locator('#page-'+inicio+'.active').waitFor({timeout:30000});
 await caso('IM01-menu',perfil,async()=>{
 const menu=p.locator('#menuBtn');await menu.focus();await p.keyboard.press('Enter');
 await p.locator('#menuDrawer.open').waitFor();
 assert.equal(await menu.getAttribute('aria-expanded'),'true');
 const item=p.locator('#menuDrawer.open').locator(`[onclick="navegarPara('${telas[0]}')"]`);
 await item.focus();await p.keyboard.press('Space');await p.locator('#page-'+telas[0]+'.active').waitFor();
 assert.equal(await menu.getAttribute('aria-expanded'),'false');
 return {escopo:'Ativação por teclado; ordem completa e retorno de foco exigem inspeção'};
 });
 if(perfil==='paciente')await caso('IM01-escala',perfil,()=>verificarTeclado(p,pasta));
 for(const tela of telas){
 await navegar(p,tela);
 await caso('IM03-'+tela,perfil,async()=>{
 const alvos=await p.locator('#page-'+tela+'.active').locator('button,a[href],input:not([type=hidden]),select,textarea,summary').evaluateAll(es=>es.filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible').map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,largura:Math.round(r.width*10)/10,altura:Math.round(r.height*10)/10}}));
 return {estado:'inspecao',total:alvos.length,abaixo24:alvos.filter(a=>a.largura<24||a.altura<24),escopo:'Dimensões CSS; espaçamento e exceções exigem triagem'};
 });
 await caso('IM04-05-'+tela,perfil,async()=>{
 const a=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22a','wcag22aa']).analyze();
 return {estado:a.violations.length?'reprovado':'aprovado',violacoes:a.violations.map(v=>v.id),inspecao:a.incomplete.map(v=>v.id)};
 });
 }
 await p.setViewportSize({width:320,height:760});
 await p.locator('#abrirAcessibilidade').click();
 await p.locator('#preferenciaTexto').selectOption('200');
 await p.locator('#abrirAcessibilidade').click();
 for(const tela of telas){
 await navegar(p,tela);
 await caso('IM02-'+tela,perfil,async()=>{
 const medidas=await p.evaluate(()=>({viewport:innerWidth,documento:document.documentElement.scrollWidth,app:document.querySelector('.app')?.scrollWidth??null}));
 return {estado:medidas.documento<=medidas.viewport+1&&(medidas.app===null||medidas.app<=medidas.viewport+1)?'aprovado':'reprovado',medidas,escopo:'Texto 200% e viewport 320 CSS px; não equivale a zoom real 400%'};
 });
 }
 if(perfil==='paciente'){
 await navegar(p,'sintomas');
 await caso('IM04-erro-diario',perfil,async()=>{
 await p.locator('#diarioProximo').click();const erro=p.locator('#diarioErro');await erro.waitFor();
 assert.ok((await erro.innerText()).trim());return {foco:await erro.evaluate(e=>document.activeElement===e)};
 });
 }
 }catch(e){resultados.push({id:'sessao',perfil,estado:'bloqueado',motivo:String(e.message).split('\n')[0].slice(0,200)})}
 finally{await ctx.close()}
 }
 resultados.push({id:'IM05-leitor-real',estado:'inspecao',motivo:'Exige tecnologia assistiva real e avaliação humana'},{id:'IM06-midia',estado:'inspecao',motivo:'Exige conferência de áudio, alternativas e conteúdo demonstrativo'});
}finally{await browser.close();await writeFile(pasta+'/inspecao-objetiva.json',JSON.stringify(resultados,null,2));console.log(JSON.stringify(resultados,null,2))}
if(resultados.some(r=>['reprovado','bloqueado'].includes(r.estado)))process.exitCode=1;
