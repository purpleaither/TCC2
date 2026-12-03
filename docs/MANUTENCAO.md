# Manutenção e implantação

## Ambiente
Repositório purpleaither/TCC2, hospedagem Vercel, Supabase Auth/PostgreSQL. Node.js 22 e Playwright 1.58.2 nos workflows funcionais. A configuração pública é fornecida pela rota api/database-config.js. Chaves privadas ficam no servidor ou secrets, nunca no código ou documentação.

## Procedimento
1. Criar branch candidata e revisar alterações em relação à main.
2. Preferir banco de homologação separado; não copiar dados reais para testes. Revisar migrações e backups antes de alterações SQL; não reaplicar indiscriminadamente migrações não idempotentes.
3. Executar testes unitários, SQL e Playwright pelo workflow regras-personalizadas.yml. Executar Verificação Técnica e Funcional do MVP - CI na candidata. O servidor candidato serve o checkout em loopback e usa contas fictícias em um Supabase descartável por job. Não alterar secrets de teste.
4. Conferir SHA, logs, resultados e artefatos. Falhas impedem homologação. Preservar evidências sem credenciais ou dados pessoais.
5. Integrar à main somente após autorização e regressão aprovada. Conferir publicação Vercel e repetir verificação da versão publicada.
6. Atualizar documentação e registrar limitações. Em falha, interromper publicação e avaliar reversão de código e compatibilidade do banco separadamente.

## Comandos de referência
`node --test tests/regras-personalizadas.test.mjs` e `node --test tests/respiratorio.test.cjs tests/auditoria/qualidade-ar.test.mjs`. Integração SQL: seguir workflow em PostgreSQL temporário, nunca executar fixtures em produção. Playwright: seguir [instruções de testes](../tests/README.md) e workflows em .github/workflows/.

Consultar [arquitetura](ARQUITETURA.md), [plano de verificação](PLANO_VERIFICACAO_TCC.md) e [auditoria](auditoria-regressao.md).

## Preparação da publicação da candidata

1. Aprovar no mesmo SHA ID-FIC-01, auditorias e regressões. Concluir a documentação e, como última verificação técnica antes da publicação, retestar a ExerciseBank real após a renovação confirmada da franquia. Para o reteste, selecionar a branch `correcoes-regressao` no workflow Verificação da versão candidata do TCC e marcar `exercisebank_real`. As execuções automáticas da candidata e da `main` registram os casos reais adiados. Somente o reteste manual na candidata recebe as credenciais do provedor.
2. Confirmar o histórico de migrações, a assinatura existente, o esquema e as permissões de produção em consulta somente leitura. Fazer backup segundo o procedimento do projeto e obter autorização específica para aplicar a migração.
3. Aplicar `database/20261129235000_salvamento_atomico_planos.sql` após os pré-requisitos de `care_plans` e `plan_exercises`. Confirmar no catálogo a assinatura `public.salvar_plano(uuid,uuid,timestamptz,text,text,text,jsonb)`, o modo SECURITY INVOKER, a permissão de execução para authenticated e a ausência de permissão para anon. Conferir a exposição pela API com contas fictícias autorizadas. A migração adiciona a RPC e seus privilégios e preserva as operações diretas do frontend ainda publicado.
4. Após autorização para incorporar, atualizar a referência da `main` e conferir a resolução de diferenças. Preservar `.github/workflows/gravacao-demonstracao.yml` e `demonstracao/`. Conferir o SHA integrado.
5. Publicar esse SHA na Vercel somente após validar a migração.
6. Conferir correspondência dos arquivos públicos ao SHA integrado e executar a verificação pós-publicação com contas fictícias autorizadas. Registrar os resultados em [Pipeline de correções](PIPELINE_CORRECOES.md).

No Supabase de produção, o SQL de `20261129235000_salvamento_atomico_planos.sql` já consta no histórico como `20261130013942`, sob o nome `salvamento_atomico_planos`. Use esse registro e a assinatura da RPC para confirmar a aplicação antes da publicação.
