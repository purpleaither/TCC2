'use strict';

const { readFile } = require('node:fs/promises');
const { basename } = require('node:path');
const { setTimeout: esperar } = require('node:timers/promises');

async function api(caminho, opcoes = {}) {
  const token = process.env.CANVA_ACCESS_TOKEN;
  if (!token) throw Error('É necessária autorização da conta Canva em CANVA_ACCESS_TOKEN.');
  const resposta = await fetch('https://api.canva.com/rest/v1/' + caminho, {
    ...opcoes, redirect: 'error', signal: AbortSignal.timeout(90000),
    headers: { Authorization: 'Bearer ' + token, ...opcoes.headers },
  });
  if (!resposta.ok) throw Error('Canva retornou HTTP ' + resposta.status + '.');
  return resposta.json();
}

async function envio(caminho, arquivo, cabecalho, metadados) {
  let { job } = await api(caminho, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', [cabecalho]: JSON.stringify(metadados) },
    body: await readFile(arquivo),
  });
  if (!job?.id) throw Error('Canva não devolveu identificador da operação.');
  const id = encodeURIComponent(job.id);
  for (let tentativa = 0; tentativa < 45 && job.status === 'in_progress'; tentativa++) {
    await esperar(2000);
    ({ job } = await api(caminho + '/' + id));
  }
  if (job.status !== 'success') throw Error('Canva não concluiu a operação. Estado: ' + job.status);
  return job;
}

async function clipe(arquivo) {
  const { asset } = await envio('asset-uploads', arquivo, 'Asset-Upload-Metadata', {
    name_base64: Buffer.from(basename(arquivo)).toString('base64'),
  });
  if (!asset?.id) throw Error('Canva não confirmou o identificador do clipe.');
  return { status: 'enviado', assetId: asset.id };
}

async function projeto(arquivo) {
  const { result } = await envio('imports', arquivo, 'Import-Metadata', {
    title_base64: Buffer.from('Autonomia em Movimento — Demonstração do TCC II').toString('base64'),
    mime_type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
  const design = result?.designs?.[0];
  const url = design?.urls?.edit_url;
  if (!url || new URL(url).origin !== 'https://www.canva.com') {
    throw Error('Canva não confirmou o link de edição do projeto importado.');
  }
  return { status: 'importado', designId: design.id, editUrl: url };
}

module.exports = { clipe, projeto };
