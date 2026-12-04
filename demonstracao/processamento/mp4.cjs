'use strict';

const { execFileSync } = require('node:child_process');
const { renameSync, rmSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const executar = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function validar(arquivo, resolucao, minimo, verificarFrames = true) {
  const { streams, format } = JSON.parse(executar('ffprobe', [
    '-v', 'error', '-show_streams', '-show_format', '-of', 'json', arquivo,
  ]));
  const [video] = streams;
  const segundos = Number(format.duration);
  if (streams.length !== 1 || video.codec_type !== 'video' || video.codec_name !== 'h264' ||
      video.width !== resolucao.width || video.height !== resolucao.height ||
      video.avg_frame_rate !== '30/1' || video.r_frame_rate !== '30/1' ||
      !Number.isFinite(segundos) || segundos < minimo) {
    throw Error('O MP4 não atende aos requisitos de integridade.');
  }
  if (verificarFrames) executar('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-threads', '4',
    '-i', arquivo, '-map', '0:v:0', '-f', 'null', '-']);
  return { segundos, largura: video.width, altura: video.height, fps: 30, codec: 'h264', audio: false };
}

function converter(origem, destino, resolucao, minimo, {
  verificarFrames = true, legenda, inicio, duracao, recorte,
} = {}) {
  const temporario = destino + '.parcial.mp4';
  const filtros = [];
  if (recorte) filtros.push('crop=' + recorte);
  if (legenda) {
    const { width, height } = resolucao;
    const vertical = height > width;
    const rodape = vertical ? 124 : 84;
    const area = height - rodape;
    filtros.push(
      `scale=${width}:${area}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos`,
      `pad=${width}:${height}:(ow-iw)/2:(${area}-ih)/2:color=0x292520`,
      `drawtext=font=DejaVu Sans:textfile=${legenda}:expansion=none:fontsize=${vertical ? 34 : 30}` +
        ':fontcolor=0x302820:line_spacing=7:box=1:boxcolor=0xEFE2CE:boxborderw=13|24' +
        `:x=(w-tw)/2:y=h-${rodape / 2}-th/2`,
    );
  } else {
    filtros.push('scale=' + resolucao.width + ':' + resolucao.height + ':flags=lanczos');
  }
  filtros.push('fps=30', 'setsar=1');
  try {
    executar('ffmpeg', ['-nostdin', '-v', 'error', '-y',
      ...(inicio === undefined ? [] : ['-ss', String(inicio)]), '-i', origem,
      ...(duracao === undefined ? [] : ['-t', String(duracao)]),
      '-map', '0:v:0', '-an', '-sn', '-dn', '-vf', filtros.join(','),
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-threads', '4', '-movie_timescale', '30000', '-video_track_timescale', '30000', '-movflags', '+faststart', temporario]);
    const resultado = validar(temporario, resolucao, minimo, verificarFrames);
    renameSync(temporario, destino);
    return resultado;
  } finally {
    rmSync(temporario, { force: true });
  }
}

function montar(clipes, destino, resolucao, pasta) {
  if (!clipes.length || clipes.some(clipe => path.dirname(clipe) !== pasta ||
      !/^\d{2}\.mp4$/.test(path.basename(clipe)))) {
    throw Error('Lista de cenas inválida para a edição final.');
  }
  const lista = path.join(pasta, 'cenas.ffconcat');
  writeFileSync(lista, 'ffconcat version 1.0\n' + clipes.map(clipe => 'file ' + path.basename(clipe)).join('\n') + '\n');
  const temporario = destino + '.parcial.mp4';
  try {
    executar('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'concat', '-safe', '1',
      '-i', lista, '-map', '0:v:0', '-c', 'copy', '-movie_timescale', '30000', '-video_track_timescale', '30000', '-movflags', '+faststart', temporario]);
    const resultado = validar(temporario, resolucao, clipes.length * 2);
    renameSync(temporario, destino);
    return resultado;
  } finally {
    rmSync(temporario, { force: true });
  }
}

module.exports = { converter, montar };
