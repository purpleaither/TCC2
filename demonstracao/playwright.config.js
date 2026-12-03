'use strict';

const celular = process.env.DEMO_FORMATO !== 'horizontal';
const viewport = celular ? { width: 432, height: 768 } : { width: 1920, height: 1080 };
const resolucao = celular ? { width: 1080, height: 1920 } : viewport;

module.exports = {
  url: process.env.DEMO_URL || 'https://tcc2-lime.vercel.app/',
  celular,
  resolucao,
  viewport,
  launch: {
    headless: true,
    executablePath: process.env.DEMO_CHROMIUM || undefined,
    args: ['--mute-audio'],
  },
  context: {
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    viewport,
    deviceScaleFactor: celular ? 2.5 : 1,
    isMobile: celular,
    hasTouch: celular,
  },
};
