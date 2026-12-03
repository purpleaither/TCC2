'use strict';

const { strict: assert } = require('node:assert');
const { appendFile, mkdtemp, mkdir, readFile, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { setTimeout: pausa } = require('node:timers/promises');

process.env.DEMO_FORMATO = 'horizontal';
process.env.DEMO_URL = 'http://127.0.0.1:8766/';
const { chromium } = require('playwright');
const config = require('../playwright.config.js');
const f = require('./fluxos.cjs');
const { converter, montar } = require('../processamento/mp4.cjs');

const nome = 'Paciente fictício A';
const titulo = 'Mobilidade e autonomia';
const alternativo = 'Mobilidade de quadril';
const suspenso = 'Mobilidade de joelho';
const regra = 'Ajuste por dor em repouso';
const regraSuspensao = 'Pausa de exercício por dor';
const saida = path.resolve(__dirname, '../saida/autonomia-em-movimento.mp4');
const { clicar, botao, menu, selecionar, digitar } = f;

async function instalacaoVisual(p) {
  await p.evaluate(() => {
    const cursor = document.createElement('div');
    cursor.setAttribute('aria-hidden', 'true');
    Object.assign(cursor.style, {
      position: 'fixed', top: '0', left: '0', zIndex: '2147483647',
      pointerEvents: 'none', width: '18px', height: '18px', borderRadius: '50%',
      background: '#006633', border: '2px solid white', opacity: '0',
      boxShadow: '0 0 0 2px #003366', transition: 'transform 160ms ease-out',
    });
    document.body.append(cursor);
    function mover(event) {
      const host = event.target.closest?.('dialog[open]') || document.body;
      if (cursor.parentNode !== host) host.append(cursor);
      cursor.style.opacity = '1';
      cursor.style.transform = `translate(${event.clientX - 9}px,${event.clientY - 9}px)`;
    }
    document.addEventListener('pointermove', mover, true);
    document.addEventListener('pointerdown', event => {
      mover(event);
      cursor.animate([
        { boxShadow: '0 0 0 3px #006633' },
        { boxShadow: '0 0 0 17px #00663300' },
      ], { duration: 460, easing: 'ease-out' });
    }, true);
  });
}

const legendas = {
  'Painel e seleção do paciente': 'O fisioterapeuta seleciona um paciente vinculado.',
  'Criação de plano e prescrição': 'O fisioterapeuta cria o plano e prescreve os exercícios.',
  'Edição do plano e do exercício': 'As orientações do plano e as séries podem ser ajustadas.',
  'Biblioteca de exercícios': 'A busca encontra técnicas na biblioteca respiratória.',
  'Regra personalizada e substituição': 'Uma regra pode substituir um exercício com base no diário.',
  'Suspensão de um exercício': 'O fisioterapeuta define quando pausar um exercício.',
  'Acompanhamento e exportação CSV': 'Os registros do período podem ser exportados em CSV.',
  'Início e acessibilidade': 'O paciente pode ajustar o tamanho do texto e o contraste.',
  'Diário de sintomas': 'O paciente registra como está se sentindo.',
  'Adaptação do treino de hoje': 'As adaptações prescritas aparecem no treino do dia.',
  'Histórico e correção de sintomas': 'O diário pode ser corrigido pelo histórico.',
  'Exercício prescrito e busca de parques': 'A prescrição ao ar livre permite buscar parques próximos.',
  'Mapa e navegação a pé': 'O mapa mostra o trajeto e as instruções de caminhada.',
  'Vídeo de exercício da ExerciseBank': 'A demonstração do exercício é reproduzida na tela do treino.',
  'Treino diário e confirmação': 'O paciente percorre os exercícios e registra a conclusão.',
  'Calendário de atividades': 'O calendário dá acesso à ficha do treino concluído.',
  'Orientações de autocuidado': 'O paciente consulta as orientações de autocuidado.',
  'Área da conta': 'A área da conta reúne os dados do paciente e os contatos.',
};

async function criarLegenda(pasta, indice, texto) {
  const arquivo = path.join(pasta, indice + '.txt');
  await writeFile(arquivo, texto);
  return arquivo;
}

async function escolher(campo, valor) {
  await campo.scrollIntoViewIfNeeded();
  await campo.hover();
  await pausa(160);
  await campo.selectOption(valor);
  await pausa(440);
}

async function registrar(cena, p, acao, contexto) {
  const { pasta, clipes, perfil } = contexto;
  const indice = String(clipes.length + 1).padStart(2, '0');
  const origem = path.join(pasta, indice + '.webm');
  const destino = path.join(pasta, indice + '.mp4');
  console.log(`Cena ${indice} · ${cena}`);
  const legenda = perfil ? await criarLegenda(pasta, indice, legendas[cena] || cena) : undefined;
  await p.screencast.start({ path: origem, size: config.viewport, fps: 30 });
  try {
    await pausa(650);
    await acao();
    await pausa(1950);
  } catch (erro) {
    throw Error(cena + ': ' + erro.message, { cause: erro });
  } finally {
    await p.screencast.stop();
  }
  converter(origem, destino, config.resolucao, 2, { verificarFrames: false, legenda });
  clipes.push(destino);
}

async function conta(browser, perfil) {
  assert.match(process.env['TEST_' + perfil + '_EMAIL'] || '', /^(fisio|paciente|pacientedois)@example\.com$/);
  const contexto = await browser.newContext(config.context);
  contexto.setDefaultTimeout(17000);
  const p = await contexto.newPage();
  await f.entrar(p, perfil);
  await instalacaoVisual(p);
  return p;
}

async function profissional(p, gravar) {
  await gravar('Painel e seleção do paciente', async () => {
    const paciente = p.locator('#pacienteProf');
    await paciente.hover();
    await pausa(250);
    await selecionar(p, '#pacienteProf', nome);
    await p.locator('#acoesPacienteProf').waitFor();
  });

  await gravar('Criação de plano e prescrição', async () => {
    await f.editor(p, nome, titulo, true);
    await f.manual(p, true, true);
    await clicar(botao(p.locator('#page-editor-prof'), '+ Adicionar exercícios'));
    await f.manual(p, false, false, alternativo);
    await clicar(botao(p.locator('#page-editor-prof'), '+ Adicionar exercícios'));
    await f.manual(p, false, false, suspenso);
    await f.salvarPlano(p, titulo);
  });

  await gravar('Edição do plano e do exercício', async () => {
    await clicar(botao(f.cartaoPlano(p, titulo), 'Editar'));
    await p.locator('#orientacoesPlanoProf').waitFor();
    const orientacao = 'Plano fictício revisado para o acompanhamento.';
    await digitar(p.locator('#orientacoesPlanoProf'), orientacao);
    await clicar(botao(p.locator('#resumoExerciciosPlano'), 'Editar exercício').first());
    await digitar(p.locator('#exerciseConfigRow [name=series]'), '3');
    await clicar(botao(p.locator('#exerciseConfigDialog'), 'Concluir inserção'));
    await f.salvarPlano(p, titulo);
    await f.cartaoPlano(p, titulo).getByText(orientacao).waitFor();
  });

  await gravar('Biblioteca de exercícios', async () => {
    await clicar(p.locator('#createPlanEntry'));
    await p.locator('#nomePlanoProf').fill('Plano respiratório fictício');
    await clicar(p.locator('#avancarPlanoProf'));
    await clicar(botao(p.locator('#etapaCategoriaPlano'), 'Respiratório'));
    await clicar(p.locator('#abrirBibliotecaPlano'));
    await p.locator('#dominioBiblioteca').locator('option:checked').filter({ hasText: 'Respiratório' }).waitFor({ state: 'attached' });
    await digitar(p.locator('#exercisebankQuery'), 'diafragmática');
    await clicar(p.locator('#exercisebankRefresh'));
    assert.equal(await p.locator('#exercisebankResults .bank-result').count(), 1);
    const item = p.locator('#exercisebankResults .bank-result').filter({ hasText: 'Respiração Diafragmática' });
    await item.waitFor();
    await pausa(1300);
    await clicar(botao(item, 'Selecionar exercício'));
    const configuracao = p.locator('#exerciseConfigDialog');
    await configuracao.getByText('Ciclos respiratórios', { exact: true }).waitFor();
    await digitar(configuracao.locator('[name=frequency]'), '1 vez ao dia');
    await pausa(1300);
    await clicar(botao(p.locator('#exerciseConfigDialog'), 'Concluir inserção'));
    await clicar(botao(p.locator('#page-exercise-bank-prof'), 'Voltar ao plano'));
    await p.locator('#resumoExerciciosPlano').getByText('Respiração Diafragmática').waitFor();
  });

  await menu(p, 'Painel profissional', 'profissional');
  await selecionar(p, '#pacienteProf', nome);
  const regras = p.locator('#regrasPersonalizadas');
  await gravar('Regra personalizada e substituição', async () => {
    await clicar(botao(p.locator('#page-profissional'), 'Gerenciar regras'));
    const painel = regras;
    await clicar(botao(painel, 'Nova regra'));
    await digitar(painel.getByLabel('Nome', { exact: true }), regra);
    await escolher(painel.getByLabel('SE - variável'), 'pain_rest');
    await escolher(painel.getByLabel('Condição'), 'gte');
    await escolher(painel.getByLabel('Valor', { exact: true }), '4');
    await escolher(painel.getByLabel('ENTÃO - ação'), 'substituir_exercicio');
    const original = painel.getByLabel('Exercício original', { exact: true });
    await original.getByRole('option', { name: f.exercicio, exact: true, includeHidden: true }).waitFor({ state: 'attached' });
    await escolher(original, { label: f.exercicio });
    await escolher(painel.getByLabel('Exercício alternativo do plano', { exact: true }), { label: alternativo });
    await digitar(painel.getByLabel('Conteúdo', { exact: true }), 'Use a alternativa combinada na consulta.');
    for (const [campo, valor] of [
      ['Séries', '2'], ['Repetições', '8'], ['Frequência', '1 vez hoje'],
      ['Instruções', 'Execute no ritmo orientado pelo fisioterapeuta.'],
    ]) await painel.getByLabel(campo, { exact: true }).fill(valor);
    await clicar(botao(painel, 'Criar regra'));
    await painel.getByText(regra + ' - Desativada', { exact: true }).waitFor();
    await clicar(botao(painel, 'Ativar'));
    await painel.getByText(regra + ' - Ativa', { exact: true }).waitFor();
  });

  await botao(regras, 'Nova regra').click();
  await regras.getByLabel('Nome', { exact: true }).fill(regraSuspensao);
  await regras.getByLabel('SE - variável').selectOption('pain_rest');
  await regras.getByLabel('Valor', { exact: true }).selectOption('4');
  await gravar('Suspensão de um exercício', async () => {
    await escolher(regras.getByLabel('ENTÃO - ação'), 'suspender_exercicio');
    await escolher(regras.getByLabel('Exercício original', { exact: true }), { label: suspenso });
    await digitar(regras.getByLabel('Conteúdo', { exact: true }), 'Pause este exercício hoje.');
    await clicar(botao(regras, 'Criar regra'));
    await regras.getByText(regraSuspensao + ' - Desativada', { exact: true }).waitFor();
    await clicar(botao(regras, 'Ativar'));
    await regras.getByText(regraSuspensao + ' - Ativa', { exact: true }).waitFor();
  });

  await gravar('Acompanhamento e exportação CSV', async () => {
    await menu(p, 'Registros dos pacientes', 'registros-prof');
    await selecionar(p, '#pacienteRegistrosProf', nome);
    await clicar(p.locator('#periodoAcompanhamento:enabled').getByText('7 dias', { exact: true }));
    const grafico = p.getByRole('heading', { name: 'Treinos concluídos por semana' });
    await grafico.scrollIntoViewIfNeeded();
    await pausa(1250);
    const resumo = p.locator('#graficosRegistrosProf summary').filter({ hasText: /^Registros por dia$/ });
    await clicar(resumo);
    const secao = resumo.locator('..');
    const tabela = secao.getByRole('region');
    await tabela.locator('tbody tr').first().waitFor();
    await tabela.scrollIntoViewIfNeeded();
    await pausa(1500);
    await tabela.evaluate(el => el.scrollTo({ left: el.scrollWidth * 0.55, behavior: 'smooth' }));
    await pausa(1450);
    await tabela.evaluate(el => el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' }));
    await pausa(1650);
    const baixado = p.waitForEvent('download');
    await clicar(botao(secao, 'Baixar tabela (CSV)'));
    const csv = await baixado;
    assert.equal(csv.suggestedFilename(), 'registros-por-dia.csv');
    assert.match(await readFile(await csv.path(), 'utf8'), /Dor parado.*Treino concluído/);
    await csv.delete();
  });
}

async function acessibilidade(p) {
  await clicar(p.locator('#abrirAcessibilidade'));
  await escolher(p.locator('#preferenciaTexto'), '125');
  assert.equal(await p.locator('html').getAttribute('data-texto'), '125');
  await escolher(p.locator('#preferenciaTema'), 'escuro');
  await clicar(p.getByLabel('Alto contraste', { exact: true }));
  await clicar(p.getByLabel('Reduzir animações', { exact: true }));
  await pausa(1700);
  await clicar(botao(p.locator('#painelAcessibilidade'), 'Restaurar configurações padrão'));
  await clicar(p.locator('#abrirAcessibilidade'));
}

async function abrirMapa(p) {
  await clicar(p.locator('#verParquesProximos'));
  const d = p.locator('#parquesDialog');
  const regiao = d.locator('#regiaoGuiaArLivre');
  const local = 'Plano Piloto / Asa Norte';
  await regiao.getByRole('option', { name: local, exact: true, includeHidden: true }).waitFor({ state: 'attached' });
  await escolher(regiao, { label: local });
}

async function navegarMapa(p) {
  const d = p.locator('#parquesDialog');
  const mapa = d.locator('.guia-mapa-superficie');
  await clicar(d.getByRole('button', { name: 'Aumentar zoom', exact: true }));
  await mapa.press('ArrowRight');
  await pausa(1100);
  const seletor = d.locator('#parqueSelecionado');
  const parque = seletor.getByRole('option', { name: /ol+hos d['’]água/i, includeHidden: true }).first();
  await parque.waitFor({ state: 'attached' });
  await escolher(seletor, { label: await parque.innerText() });
  const google = d.getByRole('link', { name: 'Google Maps' });
  const waze = d.getByRole('link', { name: 'Waze' });
  const destino = new URL(await google.getAttribute('href')).searchParams.get('destination');
  assert.ok(destino);
  assert.equal(new URL(await waze.getAttribute('href')).searchParams.get('ll'), destino);

  await p.context().grantPermissions(['geolocation'], { origin: new URL(config.url).origin });
  await p.context().setGeolocation({ latitude: -15.741, longitude: -47.885, accuracy: 18 });
  const iniciar = d.locator('[data-trajeto-acao]');
  await clicar(iniciar);
  const instrucao = d.locator('[data-trajeto-instrucao][data-icon]:not([data-icon=""])');
  await instrucao.waitFor({ timeout: 12000 });
  await instrucao.scrollIntoViewIfNeeded();
  await pausa(2300);
  await clicar(iniciar);
  await d.getByText('Trajeto encerrado.', { exact: true }).waitFor();
  await clicar(botao(d, 'Fechar'));
}

async function prescreverVideo(p) {
  const plano = 'Demonstração de exercício com vídeo';
  await f.editor(p, 'Paciente fictício B', plano, false);
  await p.locator('#abrirBibliotecaPlano').click();
  const [catalogo] = await Promise.all([
    p.waitForResponse(resposta => new URL(resposta.url()).pathname === '/api/exercisebank' &&
      resposta.request().method() === 'GET', { timeout: 40000 }),
    p.locator('#dominioBiblioteca').selectOption('musculoesqueletico'),
  ]);
  assert.equal(catalogo.status(), 200, 'Catálogo ExerciseBank');
  const item = p.locator('#exercisebankResults .bank-result').filter({
    has: botao(p, 'Ver vídeo'),
  }).first();
  await botao(item, 'Selecionar exercício').click();
  await botao(p.locator('#exerciseConfigDialog'), 'Concluir inserção').click();
  await botao(p.locator('#page-exercise-bank-prof.active'), 'Voltar ao plano').click();
  await f.salvarPlano(p, plano);
}

async function inserirVideoExerciseBank(browser, prescrito, pasta, clipes) {
  if (prescrito) {
    let p;
    try {
      p = await conta(browser, 'PACIENTEDOIS');
      await p.locator('#homeBtnExercicios').click();
      const video = p.locator('.patient-exercise-video video');
      await video.waitFor({ timeout: 22000 });
      await video.scrollIntoViewIfNeeded();
      await p.waitForFunction(() => {
        const midia = document.querySelector('.patient-exercise-video video');
        return midia?.currentTime > 0.2 && !midia.paused;
      });
      await registrar('Vídeo de exercício da ExerciseBank', p, () => pausa(6000),
        { pasta, clipes, perfil: 'Paciente' });
      return 'captura ao vivo no treino do paciente fictício';
    } catch {
      console.log('Reprodução ao vivo da ExerciseBank indisponível. Verificando a gravação anterior.');
    } finally {
      await p?.context().close();
    }
  }

  const arquivo = process.env.DEMO_EXERCISEBANK_ARQUIVO;
  assert.ok(arquivo, 'A captura ao vivo falhou e a gravação anterior da ExerciseBank está indisponível.');
  const indice = String(clipes.length + 1).padStart(2, '0');
  const destino = path.join(pasta, indice + '.mp4');
  const legenda = await criarLegenda(pasta, indice,
    'ExerciseBank · Prancha sobre antebraços com uma perna elevada');
  converter(arquivo, destino, config.resolucao, 4, {
    inicio: 12.9, duracao: 4.9, recorte: '296:166:472:739', legenda,
  });
  clipes.push(destino);
  console.log(`Cena ${indice} · Vídeo real da ExerciseBank, captura de catálogo de 30/11/2026.`);
  return 'trecho de reprodução real na biblioteca, gravado em 30/11/2026';
}

async function paciente(p, gravar, inserirVideo) {
  await gravar('Início e acessibilidade', () => acessibilidade(p));
  await gravar('Diário de sintomas', () => f.diario(p));
  await gravar('Adaptação do treino de hoje', async () => {
    const indicacao = p.locator('#orientacoesPersonalizadas');
    const troca = indicacao.getByText(f.exercicio + ' - Substituído por ' + alternativo, { exact: true });
    await troca.scrollIntoViewIfNeeded();
    await pausa(1600);
    await indicacao.getByText(suspenso + ' - Suspenso hoje', { exact: true }).scrollIntoViewIfNeeded();
    await pausa(1600);
    await clicar(p.locator('#homeBtnExercicios'));
    await p.locator('.patient-exercise-title').filter({ hasText: alternativo }).waitFor();
  });

  await gravar('Histórico e correção de sintomas', async () => {
    await f.historico(p, true);
    await pausa(1100);
    await clicar(p.locator('#sheetCorrigirRegistro'));
    await escolher(p.locator('#corrigir-pain_rest'), '3');
    await clicar(p.locator('#corrigirRegistroSalvar'));
    await p.locator('#corrigirRegistroDialog').waitFor({ state: 'hidden' });
    await p.locator('#authFlash').filter({ hasText: 'Registro corrigido' }).waitFor();
    await p.locator('#orientacoesPersonalizadas [data-adaptacoes-diario]').waitFor({ state: 'detached' });
  });

  await clicar(p.locator('#homeBtnExercicios'));
  await p.locator('.patient-exercise-title').filter({ hasText: f.exercicio }).waitFor();
  await gravar('Exercício prescrito e busca de parques', () => abrirMapa(p));
  await p.locator('#parquesDialog .guia-mapa-superficie').waitFor({ timeout: 24000 });
  await gravar('Mapa e navegação a pé', () => navegarMapa(p));

  await menu(p, 'Início', 'inicio');
  await inserirVideo();
  await gravar('Treino diário e confirmação', () => f.treino(p));
  await gravar('Calendário de atividades', () => f.historico(p, false, titulo));
  await clicar(p.locator('#climaSheet.open .bottom-sheet-close'));
  await gravar('Orientações de autocuidado', async () => {
    await menu(p, 'Orientações', 'orientacoes');
    await p.locator('#page-orientacoes .card').last().scrollIntoViewIfNeeded();
  });
  await gravar('Área da conta', () => menu(p, 'Minha conta', 'contatos'));
}

async function executar() {
  const resposta = await fetch(new URL('/api/database-config', config.url));
  assert.equal((await resposta.json()).url, 'http://127.0.0.1:54321', 'Banco descartável obrigatório');
  await mkdir(path.dirname(saida), { recursive: true });
  await rm(saida, { force: true });
  const pasta = await mkdtemp(path.join(tmpdir(), 'autonomia-video-'));
  const clipes = [];
  let browser;
  try {
    browser = await chromium.launch(config.launch);
    const capa = await browser.newPage({ viewport: config.viewport, deviceScaleFactor: 1 });
    await capa.setContent(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>
      *{box-sizing:border-box}body{margin:0;background:#f3f8f4;color:#003366;font:28px system-ui}
      main{width:1160px;margin:230px auto;padding:64px 72px;background:white;border-top:12px solid #006633}
      h1{font-size:76px;line-height:1.04;margin:20px 0 32px}p{margin:12px 0}.linha{color:#006633;font-weight:650}
      </style><main><p class="linha">Demonstração da plataforma</p><h1>Autonomia em Movimento</h1>
      <p>Fisioterapeuta e paciente</p><p>Contas e dados fictícios</p></main></html>`);
    await registrar('Abertura', capa, () => pausa(2100), { pasta, clipes });
    await capa.close();
    let prescrito = false;
    let origemExerciseBank;
    for (const [perfil, nomePerfil, fluxo] of [
      ['FISIO', 'Fisioterapeuta', profissional],
      ['PACIENTE', 'Paciente', paciente],
    ]) {
      const p = await conta(browser, perfil);
      try {
        const gravar = (cena, acao) => registrar(cena, p, acao, { pasta, clipes, perfil: nomePerfil });
        await fluxo(p, gravar, async () => {
          origemExerciseBank = await inserirVideoExerciseBank(browser, prescrito, pasta, clipes);
        });
        if (perfil === 'FISIO' && process.env.DEMO_EXERCISEBANK_ATIVA === '1') {
          try {
            await prescreverVideo(p);
            prescrito = true;
          } catch {
            console.log('Prescrição de vídeo ao vivo indisponível. Verificando a gravação anterior.');
          }
        }
      } finally {
        await p.context().close();
      }
    }

    const video = montar(clipes, saida, config.resolucao, pasta);
    const resumo = `MP4 conferido · ${video.largura} × ${video.altura} · ${video.fps} FPS · ${video.segundos.toFixed(1)} s · ${clipes.length} cenas`;
    console.log(resumo);
    const notaExerciseBank = 'ExerciseBank · ' + origemExerciseBank;
    console.log(notaExerciseBank);
    if (process.env.GITHUB_STEP_SUMMARY) {
      await appendFile(process.env.GITHUB_STEP_SUMMARY, resumo + '\n\n' + notaExerciseBank + '\n');
    }
  } finally {
    await browser?.close();
    await rm(pasta, { recursive: true, force: true });
  }
}

executar().catch(erro => {
  let erroSeguro = erro.message.split('\n').slice(0, 12).join('\n');
  for (const [chave, valor] of Object.entries(process.env)) {
    if (/^TEST_.*_(?:EMAIL|PASSWORD)$/.test(chave) && valor) erroSeguro = erroSeguro.replaceAll(valor, '[oculto]');
  }
  console.error(erroSeguro);
  process.exitCode = 1;
});
