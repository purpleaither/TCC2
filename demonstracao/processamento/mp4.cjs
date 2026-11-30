'use strict';

const { execFileSync } = require('node:child_process');
const { renameSync, rmSync } = require('node:fs');
const executar = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function converter(origem, destino, resolucao, minimo) {
  const temporario = destino + '.parcial.mp4';
  try {
    executar('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', origem,
      '-map', '0:v:0', '-an', '-sn', '-dn', '-vf',
      'scale=' + resolucao.width + ':' + resolucao.height + ':flags=lanczos,fps=30,setsar=1',
      '-c:v', 'libx264',
      '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '4',
      '-movflags', '+faststart', temporario]);
    const { streams, format } = JSON.parse(executar('ffprobe', [
      '-v', 'error', '-show_streams', '-show_format', '-of', 'json', temporario,
    ]));
    const [video] = streams;
    const segundos = Number(format.duration);
    if (streams.length !== 1 || video.codec_type !== 'video' || video.codec_name !== 'h264' ||
        video.width !== resolucao.width || video.height !== resolucao.height || video.avg_frame_rate !== '30/1' ||
        !Number.isFinite(segundos) || segundos < minimo) {
      throw Error('O MP4 não atende aos requisitos de integridade.');
    }
    executar('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-threads', '4',
      '-i', temporario, '-map', '0:v:0', '-f', 'null', '-']);
    renameSync(temporario, destino);
    return { segundos, largura: video.width, altura: video.height, fps: 30, codec: 'h264', audio: false };
  } finally {
    rmSync(temporario, { force: true });
  }
}

module.exports = { converter };
