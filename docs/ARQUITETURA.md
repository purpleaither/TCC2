# Arquitetura e modelo de dados

Referência: candidata regras-treino-diario, 29/11/2026. Não equivale à publicação na main.

## Componentes

Interface web em HTML, CSS e JavaScript (index.html, acesso.js, app.js, mvp.css e services/). Hospedagem Vercel com rotas api/database-config.js, weather.js, air-quality.js, exercisebank.js e wger.js. Supabase Auth identifica usuários; PostgreSQL persiste dados e aplica RLS. GitHub Actions executa testes Node.js, Playwright e integração SQL.

O navegador autenticado consulta o banco conforme permissões. Rotas intermediárias acessam fornecedores externos. O envio do diário aciona a avaliação das regras no banco; a interface consulta eventos vigentes. A conclusão adaptada também é verificada por gatilho SQL.

## Modelo lógico

| Objeto | Responsabilidade |
| --- | --- |
| profiles | Identidade vinculada a auth.users e papel |
| care_links | Vínculo profissional-paciente |
| care_plans | Plano e domínio clínico |
| plan_exercises | Exercícios e parâmetros prescritos |
| symptom_records | Diário e dados ambientais disponíveis |
| symptom_record_versions | Versões anteriores de registros corrigidos |
| workout_sessions | Sessões concluídas e snapshot dos exercícios |
| personalized_rules | Condição, ação, versão e ativação |
| personalized_rule_events | Eventos, snapshots, vigência e transições |
| adaptacoes_treino_vigentes | Projeção deduplicada dos eventos adaptativos vigentes |

Um plano pertence a um vínculo profissional-paciente e contém exercícios. Registros e sessões pertencem ao paciente; eventos vinculam regra, registro e paciente. RLS restringe operações conforme titularidade e vínculo. Pacientes não escrevem eventos diretamente. A visão vigente utiliza security_invoker. O schema base deve ser interpretado junto às migrações, especialmente database/2026-11-28_regras_personalizadas.sql e database/20261129185800_adaptacoes_treino_consolidadas.sql. Não representa certificação de segurança ou LGPD.

Fontes: [schema](../database/schema.sql), [migrações](../database/), [auditoria](auditoria-regressao.md).
