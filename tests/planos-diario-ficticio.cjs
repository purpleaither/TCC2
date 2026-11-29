async function isolarDiarioMusculoesqueletico(pagina) {
  const dominios = new Set();
  await pagina.route(url => url.pathname.endsWith('/rest/v1/care_plans') &&
    url.searchParams.get('patient_id')?.startsWith('eq.') &&
    url.searchParams.get('select')?.includes('plan_exercises('), async rota => {
    if (rota.request().method() !== 'GET') return rota.fallback();
    const resposta = await rota.fetch();
    if (!resposta.ok()) return rota.fulfill({ response: resposta });
    const planos = await resposta.json();
    for (const plano of planos) dominios.add(plano.clinical_domain ?? 'musculoesqueletico');
    await rota.fulfill({
      response: resposta,
      json: planos.filter(plano => (plano.clinical_domain ?? 'musculoesqueletico') === 'musculoesqueletico'),
    });
  });
  return dominios;
}

module.exports = { isolarDiarioMusculoesqueletico };
