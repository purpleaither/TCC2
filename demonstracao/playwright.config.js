'use strict';

module.exports = {
  url: 'https://tcc2-lime.vercel.app/',
  viewport: { width: 1920, height: 1080 },
  launch: {
    headless: true,
    executablePath: process.env.DEMO_CHROMIUM || undefined,
    args: ['--mute-audio'],
  },
  context: {
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  },
};
