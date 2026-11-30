'use strict';

const { setTimeout: pausa } = require('node:timers/promises');
const config = require('../playwright.config.js');
const exercicio = 'Mobilidade de tornozelo';
const orientacao = 'Exemplo fictício para demonstrar o preenchimento do plano.';

async function abrir(pagina) {
  const resposta = await pagina.goto(config.url, { waitUntil: 'load' });
  if (!resposta?.ok()) throw Error('A página publicada não respondeu com sucesso.');
  await pagina.locator('#page-login.active #loginSubmit:enabled').waitFor();
  await pagina.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function entrar(pagina, perfil) {
  const email = process.env['TEST_' + perfil + '_EMAIL'];
  const senha = process.env['TEST_' + perfil + '_PASSWORD'];
  if (!email || !senha) throw Error('Credenciais fictícias ausentes para ' + perfil);
  await abrir(pagina);
  await pagina.locator('#loginEmail').fill(email);
  await pagina.locator('#loginSenha').fill(senha);
  await pagina.locator('#loginSubmit').click();
  await pagina.locator('#page-' + (perfil === 'FISIO' ? 'profissional' : 'inicio') + '.active').waitFor();
}

const botao = (pagina, nome) => pagina.getByRole('button', { name: nome, exact: true });
async function clicar(alvo, intervalo = 2000) {
  await alvo.evaluate(el => el.scrollIntoView({behavior: 'smooth', block: 'center', inline: 'nearest'}));
  await pausa(900);
  await alvo.scrollIntoViewIfNeeded();
  if (config.celular) {
    await alvo.tap();
  } else {
    const caixa = await alvo.boundingBox();
    if (caixa) await alvo.page().mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2, { steps: 35 });
    await alvo.hover();
    await pausa(1000);
    await alvo.click();
  }
  await pausa(Math.max(intervalo, 2000));
}

async function digitar(campo, valor) {
  await clicar(campo, 180);
  await campo.fill('');
  await campo.pressSequentially(valor, { delay: 90 });
  await pausa(1500);
}

async function menu(pagina, nome, id) {
  await clicar(pagina.locator('#menuBtn'));
  await clicar(pagina.locator('#menuDrawer').getByRole('button', { name: nome, exact: true }));
  await pagina.locator('#page-' + id + '.active').waitFor();
}

async function selecionar(pagina, seletor, nome) {
  const campo = pagina.locator(seletor);
  await campo.getByRole('option', { name: nome, exact: true, includeHidden: true }).waitFor({ state: 'attached' });
  if (await campo.locator('option').filter({ hasText: nome }).count() !== 1) {
    throw Error('O vínculo da conta fictícia não é unívoco.');
  }
  await campo.selectOption({ label: nome });
}

async function editor(pagina, nome, titulo, gravando) {
  await menu(pagina, 'Gerenciar planos', 'planos-prof');
  await selecionar(pagina, '#pacientePlanoProf', nome);
  await clicar(pagina.locator('#createPlanEntry'));
  if (gravando) {
    await digitar(pagina.locator('#nomePlanoProf'), titulo);
    await digitar(pagina.locator('#orientacoesPlanoProf'), orientacao);
  } else {
    await pagina.locator('#nomePlanoProf').fill(titulo);
    await pagina.locator('#orientacoesPlanoProf').fill(orientacao);
  }
  await clicar(pagina.locator('#avancarPlanoProf'));
  const categoria = pagina.locator('#etapaCategoriaPlano');
  if (await categoria.isVisible()) await clicar(botao(categoria, 'Ortopédico'));
  await botao(pagina, 'Adicionar manualmente').waitFor();
}

async function manual(pagina, gravando) {
  await clicar(botao(pagina, 'Adicionar manualmente'));
  const dialogo = pagina.locator('#exerciseConfigDialog');
  const campos = { customName: exercicio, series: '2', duration: '5 minutos', repetitions: '8', frequency: '2 vezes por semana' };
  for (const [nome, valor] of Object.entries(campos)) {
    const campo = dialogo.locator('[name="' + nome + '"]');
    if (gravando) await digitar(campo, valor);
    else await campo.fill(valor);
  }
  await clicar(botao(dialogo, 'Concluir inserção'));
  await clicar(botao(pagina.locator('#page-exercise-source-prof.active'), 'Voltar ao plano'));
  await pagina.locator('#resumoExerciciosPlano').getByText(exercicio, { exact: false }).waitFor();
}

function cartaoPlano(pagina, titulo) {
  return pagina.locator('#listaPlanosProf > .card').filter({ has: pagina.getByText(titulo, { exact: true }) });
}

async function salvarPlano(pagina, titulo) {
  const cartao = cartaoPlano(pagina, titulo);
  const falha = pagina.locator('#authFlash').filter({ hasText: 'Não foi possível salvar o plano' });
  const respostas = [];
  const observar = resposta => {
    const tabela = new URL(resposta.url()).pathname.match(/\/rest\/v1\/(care_plans|plan_exercises)$/);
    if (tabela && resposta.request().method() === 'POST') respostas.push(tabela[1] + ' HTTP ' + resposta.status());
  };
  pagina.on('response', observar);
  try {
    await clicar(pagina.locator('#salvarPlanoBtn'));
    await cartao.or(falha).first().waitFor();
    await cartao.scrollIntoViewIfNeeded({ timeout: 5000 });
  } catch {
    throw Error('DEMO: Plano sem confirmação na interface (' + (respostas.join(', ') || 'nenhum POST observado') + ').');
  } finally {
    pagina.off('response', observar);
  }

}

async function excluirPlano(pagina, titulo, nome) {
  await pagina.reload();
  await pagina.locator('#page-profissional.active').waitFor();
  await menu(pagina, 'Gerenciar planos', 'planos-prof');
  await selecionar(pagina, '#pacientePlanoProf', nome);
  await pagina.locator('#createPlanEntry').waitFor();
  const cartao = cartaoPlano(pagina, titulo);
  if (!await cartao.count()) return;
  const aceitar = dialogo => dialogo.accept();
  pagina.on('dialog', aceitar);
  try {
    await botao(cartao, 'Excluir').click();
    await cartao.waitFor({ state: 'detached' });
  } finally {
    pagina.off('dialog', aceitar);
  }
}

async function biblioteca(pagina) {
  await clicar(botao(pagina, 'Escolher na ExerciseBank'));
  await pagina.locator('#dominioBiblioteca').selectOption('musculoesqueletico');
  const resposta = pagina.waitForResponse(r => new URL(r.url()).pathname === '/api/exercisebank' &&
    r.request().method() === 'GET' && r.ok());
  await Promise.all([resposta, clicar(pagina.locator('#exercisebankRefresh'))]);
  const item = pagina.locator('#exercisebankResults .bank-result').filter({
    has: botao(pagina, 'Ver vídeo'),
  }).first();
  await item.waitFor();
  const nome = await item.getByRole('heading').innerText();
  await clicar(botao(item, 'Ver vídeo'));
  const video = item.locator('video');
  await video.waitFor();
  await video.scrollIntoViewIfNeeded();
  await pagina.waitForFunction(() => Array.from(document.querySelectorAll('#exercisebankResults video'))
    .some(mid => mid.currentTime > 0.2 && !mid.paused));
  await pausa(5200);
  await clicar(botao(item, 'Selecionar exercício'));
  await clicar(botao(pagina.locator('#exerciseConfigDialog'), 'Concluir inserção'));
  await clicar(botao(pagina.locator('#page-exercise-bank-prof.active'), 'Voltar ao plano'));
  await pagina.locator('#resumoExerciciosPlano').getByText(nome, { exact: false }).waitFor();
}

async function diario(pagina) {
  await menu(pagina, 'Registro de sintomas', 'sintomas');
  const painel = pagina.locator('#page-sintomas');
  const proximo = painel.locator('#diarioProximo');
  const salvar = painel.locator('#diarioSalvar');
  const escolhas = [
    ['#dorParadoComparacao', '4'], ['#dorMovimentoComparacao', '6'],
    ['#rigidezOptions', 'Moderada'], ['#fadigaOptions', 'Leve'],
    ['#humorOptions', 'Desanimado'], ['#atividadeOptions', 'Moderada'], ['#atipicoOptions', 'Não'],
  ];
  const medidas = { dyspnea_rest: 2, dyspnea_exertion: 3, cough_level: 1,
    secretion_level: 1, airway_dryness: 1 };
  for (let etapa = 0; etapa < 12; etapa++) {
    for (const [seletor, valor] of escolhas) {
      const opcao = botao(painel.locator(seletor), valor);
      if (await opcao.isVisible()) await clicar(opcao);
    }
    for (const [id, valor] of Object.entries(medidas)) {
      const opcao = painel.locator('#' + id + ' button[value="' + valor + '"]');
      if (await opcao.isVisible()) await clicar(opcao);
    }
    if (await salvar.isVisible()) break;
    await clicar(proximo);
    if (await painel.locator('#diarioErro').isVisible()) {
      throw Error('DEMO: O diário não avançou após preencher a etapa.');
    }
  }
  await Promise.all([
    pagina.waitForResponse(r => new URL(r.url()).pathname.endsWith('/rest/v1/symptom_records') &&
      r.request().method() === 'POST' && r.ok(), { timeout: 45000 }),
    clicar(salvar),
  ]);
  await pagina.locator('#page-inicio.active').waitFor();
}

async function treino(pagina) {
  await clicar(pagina.locator('#homeBtnExercicios'));
  const progresso = pagina.locator('.patient-exercise-progress');
  await progresso.waitFor();
  const contagem = (await progresso.innerText()).match(/\d+/g)?.map(Number);
  if (!contagem || contagem.length < 2 || contagem[1] > 20) throw Error('Quantidade de exercícios inesperada.');
  let encontrado = false;
  const concluir = pagina.locator('#finishPatientWorkout');
  for (let indice = 0; indice < contagem[1]; indice++) {
    if ((await pagina.locator('.patient-exercise-title').innerText()) === exercicio) {
      encontrado = true;
      await pausa(2300);
    }
    if (await concluir.isVisible()) break;
    await clicar(botao(pagina.locator('#page-exercicios.active'), 'Próximo'), 550);
  }
  if (!encontrado) throw Error('A prescrição fictícia não apareceu no treino.');
  await clicar(concluir);
  await concluir.filter({ hasText: '✓' }).waitFor();
}

async function historico(pagina, sintomas, titulo) {
  await menu(pagina, 'Meu histórico', 'historico');
  if (sintomas) await clicar(pagina.locator('#historicoSintomasBtn'));
  const dia = await pagina.evaluate(() => new Date().getDate());
  const nome = (sintomas ? 'Ver sintomas do dia ' : 'Ver atividades do dia ') + dia;
  const calendario = pagina.locator(sintomas ? '#heatmapGrid' : '#calendarioAtividades');
  await clicar(botao(calendario, nome));
  await pagina.locator('#climaSheet.open').waitFor();
  if (sintomas) {
    const secao = pagina.locator('#sheetAmbiente');
    const visivel = secao.filter({ visible: true }).first();
    if (await visivel.count()) await visivel.scrollIntoViewIfNeeded();
  } else {
    const sessao = pagina.locator('#sheetWorkoutHistory .workout-history-exercise').filter({ hasText: titulo });
    await sessao.first().scrollIntoViewIfNeeded();
  }
}

module.exports = { abrir, entrar, clicar, botao, menu, selecionar, editor, manual, salvarPlano,
  excluirPlano, biblioteca, diario, treino, historico };
