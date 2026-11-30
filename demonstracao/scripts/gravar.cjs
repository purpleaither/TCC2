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
    const contexto = await abrirContexto(browser);
    contextos.push(contexto);
    const pagina = await contexto.newPage();
    await f.entrar(pagina, perfil);
    return { contexto, pagina };
  }
  if (cena.perfil === 'publico') return estado;
  try {
    const principal = await conta(cena.perfil);
    const precisaVinculo = ['profissional', 'plano', 'manual', 'biblioteca', 'treino',
      'historico', 'acompanhamento'].includes(cena.id);
    const paciente = cena.perfil === 'PACIENTE' ? principal : precisaVinculo ? await conta('PACIENTE') : null;
    if (paciente) {
      estado.nome = (await paciente.pagina.locator('#userNameDisplay').innerText()).trim();
      if (!estado.nome) throw Error('A conta fictícia do paciente está sem nome.');
    }
    if (['treino', 'historico'].includes(cena.id)) {
      const prof = await conta('FISIO');
      estado.titulo = 'Mobilidade domiciliar · Demonstração ' + Date.now().toString(36);
      await f.editor(prof.pagina, estado.nome, estado.titulo, false);
      await f.manual(prof.pagina, false);
      estado.limpar = () => f.excluirPlano(prof.pagina, estado.titulo, estado.nome);
      await f.salvarPlano(prof.pagina, estado.titulo);
      if (cena.id === 'historico') {
        await paciente.pagina.reload();
        await paciente.pagina.locator('#page-inicio.active').waitFor();
        await f.treino(paciente.pagina);
      }
    }
    if (cena.id === 'clima' || cena.id === 'acompanhamento') await f.diario(paciente.pagina);
    estado.storageState = await principal.contexto.storageState();
    return estado;
  } catch (erro) {
    try { await estado.limpar?.(); } finally { await estado.fechar(); }
    throw erro;
  }
}

async function demonstrar(p, cena, estado) {
  const { clicar, botao, menu, selecionar } = f;
  switch (cena.id) {
    case 'acesso':
      await p.locator('#loginEmail').hover();
      await pausa(1500);
      await p.locator('#loginSenha').hover();
      await pausa(1200);
      await p.locator('#loginSubmit').hover();
      break;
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
      await f.manual(p, cena.id === 'manual');
      if (cena.id === 'plano') {
        const limpeza = await p.context().browser().newContext({
          ...config.context, storageState: estado.storageState,
        });
        const paginaLimpeza = await limpeza.newPage();
        estado.limpar = async () => {
          try {
            await paginaLimpeza.goto(config.url);
            await f.excluirPlano(paginaLimpeza, titulo, estado.nome);
          } finally {
            await limpeza.close();
          }
        };
        await f.salvarPlano(p, titulo);
      }
      break;
    }
    case 'paciente':
      await clicar(p.locator('#menuBtn'));
      await pausa(2400);
      await clicar(botao(p.locator('#menuDrawer'), 'Início'));
      break;
    case 'treino':
      await f.treino(p);
      break;
    case 'diario':
      await f.diario(p);
      break;
    case 'clima':
    case 'historico':
      await f.historico(p, cena.id === 'clima');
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
  try {
    contexto = await abrirContexto(browser, {
      storageState: estado.storageState,
      recordVideo: { dir: diretorio, size: config.viewport },
    });
    const comeco = performance.now();
    const pagina = await contexto.newPage();
    const video = pagina.video();
    if (cena.perfil === 'publico') {
      await f.abrir(pagina);
    } else {
      await pagina.goto(config.url, { waitUntil: 'load' });
      const inicio = cena.perfil === 'FISIO' ? 'profissional' : 'inicio';
      await pagina.locator('#page-' + inicio + '.active').waitFor();
      await pagina.evaluate(() => document.fonts.ready.then(() => undefined));
    }
    const corte = (performance.now() - comeco) / 1000;
    await pausa(1600);
    await demonstrar(pagina, cena, estado);
    const restante = cena.segundos * 1000 - (performance.now() - comeco - corte * 1000);
    await pausa(Math.max(3000, restante));
    const origem = await video.path();
    await contexto.close();
    contexto = null;
    const dados = converter(origem, destino, corte, cena.segundos - 2);
    return { dados, destino };
  } finally {
    try {
      if (contexto) await contexto.close();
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

async function executar() {
  const somenteBase = process.argv.length === 3 && process.argv[2] === '--base';
  const selecionadas = somenteBase ? [] : selecao();
  await mkdir(path.join(saida, 'clipes'), { recursive: true });
  const arquivoBase = path.join(saida, 'base-editavel-canva.pptx');
  await gerar(cenas, arquivoBase);
  const manifesto = { plataforma: config.url, duracaoPrevistaSegundos: cenas.reduce((soma, cena) => soma + cena.segundos, 0),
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
        const { dados, destino } = await gravar(browser, cena, brutos);
        cena.estado = 'verificada';
        cena.arquivo = dados;
        await relatar(cena.clipe + ' concluído · ' + dados.segundos + ' s · 1080p, H.264, 30 FPS, sem áudio.');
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
          (erro.message.startsWith('Credenciais fictícias ausentes') ? erro.message : 'fluxo ou validação técnica');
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
  process.exitCode = 1;
});
