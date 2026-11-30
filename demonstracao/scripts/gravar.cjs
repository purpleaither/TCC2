'use strict';

const { chromium } = require('playwright');
const { mkdtemp, writeFile, mkdir, rm, appendFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { setTimeout: pausa } = require('node:timers/promises');
const config = require('../playwright.config.js');
const roteiro = require('../cenas.json');
const f = require('./fluxos.cjs');
const { converter } = require('../processamento/mp4.cjs');
const { gerar } = require('../integracao-canva/base.cjs');
const canva = require('../integracao-canva/connect.cjs');

const saida = path.resolve(process.env.DEMO_SAIDA || path.join(__dirname, '../saida'));
const modoCanva = process.env.DEMO_CANVA === 'true';
const cenas = roteiro.map((cena, indice) => ({
  ...cena, ordem: indice + 1,
  clipe: cena.perfil ? String(indice + 1).padStart(2, '0') + '-' + cena.id + '.mp4' : null,
  elementosEditaveis: ['fundo', 'faixa verde', 'título', 'texto', 'numeração',
    ...(cena.perfil ? ['moldura', 'clipe'] : [])],
  transicaoSugerida: 'Corte simples',
  estado: cena.perfil ? 'não solicitada' : 'página de texto',
}));

function selecao() {
  const ids = process.argv.slice(2).join(',').split(',').map(id => id.trim()).filter(Boolean);
  const gravaveis = cenas.filter(cena => cena.clipe);
  if (!ids.length || (ids.length === 1 && ids[0] === 'todas')) return gravaveis;
  if (ids.some(id => !gravaveis.some(cena => cena.id === id))) {
    throw Error('Seleção inválida. IDs disponíveis: ' + gravaveis.map(cena => cena.id).join(', '));
  }
  return gravaveis.filter(cena => ids.includes(cena.id));
}

async function abrirContexto(browser, opcoes = {}) {
  const contexto = await browser.newContext({ ...config.context, ...opcoes });
  contexto.setDefaultTimeout(30000);
  return contexto;
}

async function preparar(browser, cena) {
  const contextos = [];
  const estado = { async fechar() { await Promise.all(contextos.map(c => c.close())); } };
  async function conta(perfil) {
    const contexto = await abrirContexto(browser, cena.id === 'mapa' && perfil === 'PACIENTE' ? { permissions: ['geolocation'], geolocation: { latitude: -15.7942, longitude: -47.8822, accuracy: 20 } } : {});
    contextos.push(contexto);
    const pagina = await contexto.newPage();
    await f.entrar(pagina, perfil);
    return { contexto, pagina };
  }
  if (cena.perfil === 'publico' || cena.perfil === 'texto') return estado;
  try {
    const principal = await conta(cena.perfil);
    const precisaVinculo = ['profissional', 'plano', 'manual', 'biblioteca', 'treino',
      'historico', 'acompanhamento', 'mapa', 'regras'].includes(cena.id);
    const paciente = cena.perfil === 'PACIENTE' ? principal : precisaVinculo ? await conta('PACIENTE') : null;
    if (paciente) {
      estado.nome = (await paciente.pagina.locator('#userNameDisplay').innerText()).trim();
      if (!estado.nome) throw Error('A conta fictícia do paciente está sem nome.');
    }
    if (['treino', 'historico', 'mapa'].includes(cena.id)) {
      const prof = await conta('FISIO');
      estado.titulo = 'Mobilidade domiciliar · Demonstração ' + Date.now().toString(36);
      await f.editor(prof.pagina, estado.nome, estado.titulo, false);
      await f.manual(prof.pagina, false, cena.id === 'mapa');
      estado.limpar = () => f.excluirPlano(prof.pagina, estado.titulo, estado.nome);
      await f.salvarPlano(prof.pagina, estado.titulo);
      await paciente.pagina.reload();
      await paciente.pagina.locator('#page-inicio.active').waitFor();
      if (cena.id === 'historico') await f.treino(paciente.pagina);
    }
    if (cena.id === 'clima' || cena.id === 'acompanhamento') await f.diario(paciente.pagina);
    estado.pagina = principal.pagina;
    if (cena.perfil === 'FISIO') estado.limparPlano = titulo =>
      f.excluirPlano(principal.pagina, titulo, estado.nome);
    return estado;
  } catch (erro) {
    try { await estado.limpar?.(); } finally { await estado.fechar(); }
    throw erro;
  }
}

async function demonstrar(p, cena, estado, diretorio) {
  const { clicar, botao, menu, selecionar } = f;
  switch (cena.id) {
    case 'finalidade':
      await pausa(9000);
      break;
    case 'acesso': {
      const email = process.env.TEST_PACIENTE_EMAIL;
      const senha = process.env.TEST_PACIENTE_PASSWORD;
      if (!email || !senha) throw Error('Credenciais fictícias ausentes');
      await p.locator('#loginEmail').hover();
      await pausa(1200);
      await p.locator('#loginSenha').hover();
      await pausa(1000);
      await p.evaluate(() => {
        for (const id of ['loginEmail', 'loginSenha']) {
          const input = document.getElementById(id);
          input.style.setProperty('color', 'transparent', 'important');
          input.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
          input.style.setProperty('caret-color', 'transparent', 'important');
          input.placeholder = '';
        }
      });
      await p.locator('#loginEmail').fill(email);
      await p.locator('#loginSenha').fill(senha);
      await p.locator('#loginSubmit').hover();
      await pausa(650);
      await p.route(url => url.pathname.endsWith('/auth/v1/token') && url.searchParams.get('grant_type') === 'password', async route => {
        await pausa(2200);
        await route.continue();
      });
      await p.locator('#loginSubmit').click();
      await p.locator('#page-inicio.active').waitFor();
      await pausa(2800);
      break;
    }
    case 'profissional':
      await selecionar(p, '#pacienteProf', estado.nome);
      await p.locator('#acoesPacienteProf').waitFor();
      await p.locator('#acoesPacienteProf').scrollIntoViewIfNeeded();
      break;
    case 'plano':
    case 'manual':
    case 'biblioteca': {
      const titulo = 'Mobilidade domiciliar · Demonstração ' + Date.now().toString(36);
      await f.editor(p, estado.nome, titulo, cena.id === 'plano');
      if (cena.id === 'biblioteca') {
        await f.biblioteca(p);
        break;
      }
      await f.manual(p, cena.id === 'manual', cena.id === 'plano');
      if (cena.id === 'plano') {
        estado.limpar = () => estado.limparPlano(titulo);
        await f.salvarPlano(p, titulo);
      }
      break;
    }
    case 'paciente':
      await clicar(p.locator('#menuBtn'));
      await pausa(2400);
      await clicar(botao(p.locator('#menuDrawer'), 'Início'));
      await clicar(p.locator('#abrirAcessibilidade'));
      await pausa(2600);
      break;
    case 'mapa': {
      await clicar(p.locator('#homeBtnExercicios'));
      const parques = p.locator('#verParquesProximos');
      const proximo = botao(p.locator('#page-exercicios.active'), 'Próximo');
      for (let i = 0; i < 30 && !(await parques.isVisible()) && (await proximo.isEnabled()); i++) {
        await proximo.click();
      }
      await clicar(parques, 1500);
      const regiao = p.locator('#regiaoGuiaArLivre');
      await regiao.locator('option').nth(1).waitFor({ state: 'attached' });
      const opcoes = await regiao.locator('option').evaluateAll(items => items.filter(o => o.value).map(o => ({ value: o.value, label: o.textContent })));
      const escolha = opcoes.find(o => /Plano Piloto|Brasília/i.test(o.label)) || opcoes[0];
      await regiao.selectOption(escolha.value);
      const mapa = p.locator('#parquesDialog .guia-mapa-superficie');
      await mapa.waitFor({ timeout: 30000 });
      await mapa.scrollIntoViewIfNeeded();
      await pausa(2500);
      await clicar(p.getByRole('button', { name: 'Aumentar zoom' }), 1600);
      const seletor = p.locator('#parqueSelecionado');
      if (await seletor.locator('option').count() > 1) await seletor.selectOption({ index: 1 });
      await mapa.scrollIntoViewIfNeeded();
      await pausa(2600);
      const dialogo = p.locator('#parquesDialog');
      const atalhos = dialogo.locator('.mapa-aplicativos');
      const google = atalhos.getByRole('link', { name: 'Google Maps' });
      const waze = atalhos.getByRole('link', { name: 'Waze' });
      await atalhos.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      await google.waitFor({ state: 'visible' });
      await waze.waitFor({ state: 'visible' });
      for (const link of [google, waze]) {
        if (!(await link.getAttribute('href'))) throw Error('Atalho de mapa sem destino');
        await link.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
        await pausa(2700);
        const visible = await link.evaluate(el => {
          const r = el.getBoundingClientRect(), d = el.closest('dialog').getBoundingClientRect();
          return r.bottom <= Math.min(d.bottom, innerHeight) && r.top >= Math.max(d.top, 0) &&
            r.right <= innerWidth && r.left >= 0;
        });
        if (!visible) throw Error('Atalho de mapa fora da tela');
      }
      const iniciar = dialogo.locator('[data-trajeto-acao]');
      await clicar(iniciar, 1800);
      await dialogo.locator('[data-trajeto-instrucao]').scrollIntoViewIfNeeded();
      await pausa(5200);
      if ((await iniciar.innerText()).includes('Encerrar')) await clicar(iniciar, 1200);
      const evidencia = [];
      await atalhos.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      await pausa(1400);
      const parque = await seletor.locator('option:checked').innerText();
      const destino = new URL(await google.getAttribute('href')).searchParams.get('destination');
      if (!destino || destino !== new URL(await waze.getAttribute('href')).searchParams.get('ll')) {
        throw Error('Google Maps e Waze divergem sobre o destino');
      }
      for (const [link, id, parametro] of [[google, 'google-maps', 'destination'], [waze, 'waze', 'll']]) {
        const esperado = new URL(await link.getAttribute('href'));
        const pedido = p.context().waitForEvent('request', {
          predicate: request => {
            const url = new URL(request.url());
            return request.isNavigationRequest() && url.hostname === esperado.hostname &&
              url.searchParams.get(parametro) === destino;
          }, timeout: 18000
        }).catch(() => null);
        const janela = p.context().waitForEvent('page', { timeout: 18000 }).catch(() => null);
        await clicar(link, 350);
        const [paginaExterna, requisicao] = await Promise.all([janela, pedido]);
        if (!paginaExterna || !requisicao) throw Error('A abertura do destino não foi observada: ' + id);
        try {
          await paginaExterna.waitForLoadState('domcontentloaded', { timeout: 12000 }).catch(() => {});
          const webm = path.join(diretorio, id + '.webm');
          await paginaExterna.screencast.start({ path: webm, size: config.viewport, fps: 30 });
          try {
            await pausa(7500);
            evidencia.push({ parque, destino, servico: id, urlSolicitada: requisicao.url(),
              urlAoGravar: paginaExterna.url(), titulo: await paginaExterna.title().catch(() => '') });
          } finally { await paginaExterna.screencast.stop(); }
          converter(webm, path.join(saida, 'clipes', id + '.mp4'), config.resolucao, 4);
        } finally { await paginaExterna.close(); }
      }
      await writeFile(path.join(saida, 'destinos-parque.json'), JSON.stringify(evidencia, null, 2));
      await clicar(dialogo.getByRole('button', { name: 'Alterar localização', exact: true }), 1200);
      await clicar(dialogo.getByRole('button', { name: 'Fechar', exact: true }), 1600);
      break;
    }
    case 'orientacoes':
      await menu(p, 'Orientações', 'orientacoes');
      await pausa(3300);
      await p.locator('#page-orientacoes .card').last().scrollIntoViewIfNeeded();
      await pausa(2900);
      break;
    case 'conta':
      await menu(p, 'Minha conta', 'contatos');
      await pausa(3600);
      break;
    case 'regras':
      await selecionar(p, '#pacienteProf', estado.nome);
      await clicar(botao(p, 'Gerenciar regras'));
      await p.locator('#page-regras-prof.active').waitFor();
      await pausa(3700);
      break;
    case 'treino':
      await f.treino(p);
      break;
    case 'diario':
      await f.diario(p);
      break;
    case 'clima':
    case 'historico':
      await f.historico(p, cena.id === 'clima', estado.titulo);
      break;
    case 'acompanhamento':
      await menu(p, 'Registros dos pacientes', 'registros-prof');
      await selecionar(p, '#pacienteRegistrosProf', estado.nome);
      const periodo = p.locator('#periodoAcompanhamento:enabled');
      await clicar(periodo.getByText('7 dias', { exact: true }));
      await p.locator('#graficosRegistrosProf h2').first().scrollIntoViewIfNeeded();
      break;
    default:
      throw Error('Cena não implementada: ' + cena.id);
  }
}

async function gravar(browser, cena, diretorio) {
  const estado = await preparar(browser, cena);
  let contexto;
  const destino = path.join(saida, 'clipes', cena.clipe);
  const origem = path.join(diretorio, cena.id + '.webm');
  try {
    let pagina = estado.pagina;
    if (!pagina) {
      contexto = await abrirContexto(browser);
      pagina = await contexto.newPage();
      if (cena.perfil === 'texto') {
        await pagina.setContent(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
          *{box-sizing:border-box}body{margin:0;background:#f3f8f4;color:#003366;font-family:Arial,sans-serif;height:100vh;display:flex;align-items:center;justify-content:center}
          main{width:88%;padding:7vw 6vw;border-top:12px solid #006633;background:#fff;box-shadow:0 8px 30px #00336620}h1{font-size:clamp(30px,6vw,58px);line-height:1.08;margin:0 0 8vw;font-weight:700}p{font-size:clamp(22px,4.5vw,42px);line-height:1.35;margin:0;color:#173d38}
        </style></head><body><main><h1>${cena.titulo}</h1><p>${cena.texto}</p></main></body></html>`, { waitUntil: 'load' });
      } else {
        await f.abrir(pagina);
      }
    }
    await pagina.evaluate(() => document.fonts.ready.then(() => undefined));
    await pagina.screencast.start({ path: origem, size: config.viewport, fps: 30 });
    const comeco = performance.now();
    try {
      await pausa(1600);
      await demonstrar(pagina, cena, estado, diretorio);
      await pausa(Math.max(3000, cena.segundos * 1000 - (performance.now() - comeco)));
    } finally {
      await pagina.screencast.stop();
    }
    const dados = converter(origem, destino, config.resolucao, cena.segundos - 2);
    return { dados, destino };
  } finally {
    try {
      await contexto?.close();
      await estado.limpar?.();
    } finally {
      await estado.fechar();
    }
  }
}

async function relatar(texto) {
  console.log(texto);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, '- ' + texto + '\n');
}

async function capturarCSV() {
  const browser = await chromium.launch(config.launch);
  try {
    const contexto = await abrirContexto(browser, { viewport: { width: 3800, height: 1200 } });
    const paciente = await contexto.newPage();
    await f.entrar(paciente, 'PACIENTE');
    const nome = (await paciente.locator('#userNameDisplay').innerText()).trim();
    if (!/^paciente\s+teste$/i.test(nome)) throw Error('Conta fictícia não reconhecida');
    await paciente.close();
    await contexto.close();
    const contextoProf = await abrirContexto(browser, { viewport: { width: 3800, height: 1200 } });
    const prof = await contextoProf.newPage();
    await f.entrar(prof, 'FISIO');
    await f.menu(prof, 'Registros dos pacientes', 'registros-prof');
    await f.selecionar(prof, '#pacienteRegistrosProf', nome);
    console.log('Vínculo fictício selecionado');
    await pCaptura(prof);
  } finally { await browser.close(); }
}

async function pCaptura(prof) {
  await prof.locator('#periodoAcompanhamento:enabled').waitFor();
  const resumo = prof.locator('#graficosRegistrosProf summary').filter({ hasText: /^Registros por dia$/ });
  await resumo.click();
  const secao = resumo.locator('..');
  const tabela = secao.locator('.tabela-longitudinal table');
  await tabela.locator('tbody tr').first().waitFor();
  await secao.getByRole('button', { name: 'Baixar tabela (CSV)' }).waitFor();
  console.log('Tabela CSV localizada');
  const largura = await tabela.evaluate(el => el.scrollWidth);
  await prof.setViewportSize({ width: Math.max(3800, largura + 150), height: 1400 });
  await secao.evaluate(el => {
    Object.assign(el.style, { position:'relative', left:'0', width:(el.querySelector('table').scrollWidth+64)+'px',
      maxWidth:'none', margin:'0', background:'white' });
    el.querySelector('.tabela-longitudinal').style.overflow='visible';
  });
  const captura = await secao.screenshot({ animations: 'disabled' });
  console.log('PNG capturado');
  await mkdir(saida, { recursive: true });
  require('node:child_process').execFileSync('openssl', ['cms','-encrypt','-binary','-aes256','-outform','DER',
    '-out',path.join(saida,'captura-csv.enc'),path.join(__dirname,'../csv-captura-publica.pem')], { input: captura });
}

async function executar() {
  if (process.argv.slice(2).join(',') === 'csv') return capturarCSV();
  const somenteBase = process.argv.length === 3 && process.argv[2] === '--base';
  const selecionadas = somenteBase ? [] : selecao();
  await mkdir(path.join(saida, 'clipes'), { recursive: true });
  const arquivoBase = path.join(saida, 'base-editavel-canva.pptx');
  await gerar(cenas, arquivoBase);
  const manifesto = { plataforma: config.url, formato: config.celular ? 'celular' : 'horizontal',
    resolucao: config.resolucao, duracaoPrevistaSegundos: cenas.reduce((soma, cena) => soma + cena.segundos, 0),
    cenas, canva: { status: 'aguardando autorização' } };
  const salvarManifesto = () => writeFile(path.join(saida, 'manifesto.json'), JSON.stringify(manifesto, null, 2) + '\n');
  await salvarManifesto();
  if (somenteBase) return;

  const brutos = await mkdtemp(path.join(tmpdir(), 'tcc-demonstracao-'));
  let browser;
  let falhou = false;
  try {
    browser = await chromium.launch(config.launch);
    for (const cena of selecionadas) {
      try {
        await rm(path.join(saida, 'clipes', cena.clipe), { force: true });
        const { dados, destino } = await gravar(browser, cena, brutos);
        cena.estado = 'verificada';
        cena.arquivo = dados;
        await relatar(cena.clipe + ' concluído · ' + dados.segundos + ' s · ' + dados.largura + ' × ' +
          dados.altura + ', H.264, 30 FPS, sem áudio.');
        if (modoCanva && process.env.CANVA_ACCESS_TOKEN) {
          try {
            cena.canva = await canva.clipe(destino);
            await relatar(cena.clipe + ' enviado para a biblioteca do Canva.');
          } catch {
            cena.canva = { status: 'falhou' };
            falhou = true;
            await relatar(cena.clipe + ' teve falha no envio ao Canva. O MP4 está disponível no artefato.');
          }
        } else {
          cena.canva = { status: modoCanva ? 'aguardando autorização' : 'desativado' };
        }
      } catch (erro) {
        cena.estado = 'falhou';
        falhou = true;
        // A primeira linha do Playwright indica a operação, sem incluir parâmetros de login.
        if (cena.perfil === 'publico') console.error(erro.message.split('\n')[0]);
        const motivo = erro.name === 'TimeoutError' ? 'tempo limite em ' + erro.message.split(':')[0] :
          (erro.message.startsWith('DEMO: ') ? erro.message.slice(6) :
            (erro.message.startsWith('Credenciais fictícias ausentes') ? erro.message : 'fluxo ou validação técnica'));
        await relatar(cena.id + ' falhou · ' + motivo + '.');
      }
      await salvarManifesto();
    }
    if (modoCanva && process.env.CANVA_ACCESS_TOKEN && !falhou &&
        selecionadas.length === cenas.filter(c => c.clipe).length) {
      try {
        const { designId } = await canva.projeto(arquivoBase);
        manifesto.canva = { status: 'base importada', designId };
        await relatar('Base editável importada. Abra o projeto em Projetos no Canva. ID: ' + designId);
      } catch {
        manifesto.canva = { status: 'falha na importação da base' };
        falhou = true;
        await relatar('Canva não confirmou a importação. O PPTX editável está disponível no artefato.');
      }
    }
  } finally {
    try { await browser?.close(); } finally { await rm(brutos, { recursive: true, force: true }); }
    await salvarManifesto();
  }
  if (falhou) process.exitCode = 1;
}

executar().catch(erro => {
  console.error(process.argv.includes('--base') ? 'Falha ao gerar a base editável.' : 'Falha na inicialização da gravação.');
  if (erro.message.startsWith('Seleção inválida')) console.error(erro.message);
  if (process.argv.includes('csv')) {
    console.error(erro.name, erro.code || '', erro.message === 'Conta fictícia não reconhecida' ? erro.message : '',
      erro.stack?.split('\n').filter(l => l.includes('gravar.cjs') || l.includes('fluxos.cjs')).slice(0, 4).join('\n'));
  }
  process.exitCode = 1;
});


