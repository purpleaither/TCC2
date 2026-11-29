# Manutenção e implantação

## Ambiente
Repositório purpleaither/TCC2, hospedagem Vercel, Supabase Auth/PostgreSQL. Node.js 22 e Playwright 1.58.2 nos workflows funcionais. A configuração pública é fornecida pela rota api/database-config.js. Chaves privadas ficam no servidor ou secrets, nunca no código ou documentação.

## Procedimento
1. Criar branch candidata e revisar alterações em relação à main.
2. Preferir banco de homologação separado; não copiar dados reais para testes. Revisar migrações e backups antes de alterações SQL; não reaplicar indiscriminadamente migrações não idempotentes.
3. Executar testes unitários, SQL e Playwright pelo workflow regras-personalizadas.yml. Executar Verificação Técnica e Funcional do MVP - CI na candidata. O servidor candidato serve o checkout em loopback e utiliza contas fictícias existentes. Não alterar secrets de teste.
4. Conferir SHA, logs, resultados e artefatos. Falhas impedem homologação. Preservar evidências sem credenciais ou dados pessoais.
5. Integrar à main somente após autorização e regressão aprovada. Conferir publicação Vercel e repetir verificação da versão publicada.
6. Atualizar documentação e registrar limitações. Em falha, interromper publicação e avaliar reversão de código e compatibilidade do banco separadamente.

## Comandos de referência
`node --test tests/regras-personalizadas.test.mjs` e `node --test tests/respiratorio.test.cjs tests/auditoria/qualidade-ar.test.mjs`. Integração SQL: seguir workflow em PostgreSQL temporário, nunca executar fixtures em produção. Playwright: seguir [instruções de testes](../tests/README.md) e workflows em .github/workflows/.

Consultar [arquitetura](ARQUITETURA.md), [plano de verificação](PLANO_VERIFICACAO_TCC.md) e [auditoria](auditoria-regressao.md).