# Consolidação da verificação — 28/11/2026

Versão auditada: `1481fddbc58ebe7ff28c269004865b31e9b4968d`. [Funcional #73](https://github.com/purpleaither/TCC2/actions/runs/46165301167) e [auditoria complementar](https://github.com/purpleaither/TCC2/actions/runs/46165301177), ambas concluídas com sucesso.

| Bateria | Requisito / cobertura | Evidência | Resultado |
| --- | --- | --- | --- |
| CI-01 | Disponibilidade e responsividade | playwright-report.json | Aprovado |
| CI-02 | Autenticação e controle de acesso nos dois papéis | playwright-auth-report.json | Aprovado |
| CI-03/04 | CT20–24, CT29, CT30, CT54–57: planos, biblioteca, edição, persistência e limpeza | playwright-persistence.json | Aprovado |
| CI-05 | CT25/26, CT56, CT58/59, CT60/61: sintomas, clima, correção versionada, conselho e domínios respiratório/misto | ci05-sintomas-clima.json; diario-perfis.json | Aprovado |
| CI-06 | CT27/28/56: conclusão e histórico em Chromium e Firefox | ci06-chromium.json; ci06-firefox.json | Aprovado |
| CI-07 | CT31/32: isolamento entre contas | ci07-seguranca.json | Aprovado |
| CI-08/09 | CT33/34/42: axe e Lighthouse, claro/escuro, mobile/desktop | Auditoria complementar | Aprovado |
| CI-10 | CT35/36: teclado e larguras | Auditoria complementar | Aprovado |
| CI-11 | CT37 e seis operações, três rodadas | Auditoria complementar | Aprovado |
| CI-12/13/15 | Rotas simuladas, privacidade estática | Auditoria complementar | Etapas aprovadas; não implica aprovação individual de CT40/46 ou de inspeções não executadas |
| CI-14 | ZAP passivo e coleta de cabeçalhos | Auditoria complementar | Coleta concluída; não certifica ausência de vulnerabilidades |

## Casos adicionais

CT56: persistência após nova autenticação (plano, sintomas e treino); CT57: orientação revisada visível; CT58: correção pelo paciente, versão anterior legível e alteração profissional bloqueada; CT59: conselho educativo sem alteração da prescrição; CT60/61: diário respiratório/misto e limpeza dos planos temporários. Todos aprovados no resumo funcional.

## Limpeza posterior

Removidos 116 planos com marcador exato TESTE FICTICIO PW seguido de timestamp e 31 sessões com marcador Mobilidade simulada PW seguido de timestamp, exclusivamente nas contas fictícias. Um plano base e 95 sessões sem marcador preservados; 196 registros de sintomas preservados por ausência de identificação inequívoca. Nenhuma alteração de RLS ou contas. Não foi executada nova regressão após a limpeza.

## Limitações

IM01–IM06 estão fora do escopo por decisão posterior; conformidade integral WCAG/LGPD não demonstrada. A coleta de cabeçalhos não é uma asserção de segurança. Relatórios completos permanecem no artefato do Actions, sujeito a expiração; resumo permanente em [evidência complementar](../evidencias/auditoria-46165301177.json) e [evidência funcional](../evidencias/execucao-46165301167-1.json).

## Limitação geográfica
A coleta ambiental de novos registros é automática e restrita às coordenadas de referência de Brasília–DF (-15.7939, -47.8828), sem localização individual. Dados históricos não são alterados. A estimativa ambiental não equivale à exposição pessoal; não há bloqueio de acesso físico fora da cidade.
