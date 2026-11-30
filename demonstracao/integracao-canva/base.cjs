'use strict';

const pptxgen = require('pptxgenjs');

async function gerar(cenas, arquivo) {
  const documento = new pptxgen();
  documento.layout = 'LAYOUT_WIDE';
  documento.title = 'Autonomia em Movimento — Demonstração do TCC II';
  documento.subject = 'Base editável para montagem no Canva';

  for (const [indice, cena] of cenas.entries()) {
    const pagina = documento.addSlide();
    const captura = Boolean(cena.perfil);
    pagina.background = { color: 'F3F8F4' };
    pagina.addShape(documento.ShapeType.rect, {
      x: 0, y: 0, w: 13.333, h: 0.13, line: { transparency: 100 }, fill: { color: '006633' },
    });
    const fonte = { fontFace: 'Arial', margin: 0, valign: 'mid', color: '003366' };
    pagina.addText(cena.titulo, {
      ...fonte, x: 0.64, y: captura ? 0.31 : 1.87, w: 12.05, h: captura ? 0.56 : 1.12,
      fontSize: captura ? 28 : 41, bold: true,
    });
    pagina.addText(cena.texto, {
      ...fonte, x: 0.65, y: captura ? 0.9 : 3.23, w: 11.68,
      h: captura ? 0.55 : 2.35, fontSize: captura ? 16 : 25,
    });
    if (captura) {
      pagina.addShape(documento.ShapeType.rect, {
        x: 1.57, y: 1.53, w: 10.20, h: 5.74,
        line: { color: '006633', width: 1.1 }, fill: { color: 'FFFFFF' },
      });
      pagina.addText(cena.clipe, {
        ...fonte, x: 1.7, y: 4.08, w: 9.94, h: 0.38, align: 'center', fontSize: 16,
      });
    }
    pagina.addText(String(indice + 1).padStart(2, '0'), {
      ...fonte, x: 12.34, y: 6.90, w: 0.45, h: 0.28, fontSize: 13, align: 'right',
    });
  }
  await documento.writeFile({ fileName: arquivo });
}

module.exports = { gerar };
