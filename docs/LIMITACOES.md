# Limitações da plataforma

- MVP acadêmico: verificação técnica não comprova eficácia clínica, segurança assistencial ou usabilidade com participantes. IM01-IM06 fora do escopo por decisão posterior.
- Dados ambientais fixos de Brasília; estimativas regionais não representam exposição individual. Não há bloqueio físico de acesso fora da cidade conforme documentação de 28/11. Guia de parques não certifica acessibilidade nem segurança.
- Dependência de internet e serviços externos. Dados ausentes não equivalem a condições seguras.
- Regras com condição única, sem tendências ou composição. Conflitos bloqueados conservadoramente. A plataforma não escolhe condutas nem substitui avaliação profissional.
- Plano gratuito Supabase sem proteção nativa contra senhas vazadas (AUD-08); risco residual e recomendação de habilitação antes de uso assistencial real. Ver [auditoria](auditoria-regressao.md).
- Auditoria não demonstra ausência de vulnerabilidades nem conformidade integral com LGPD ou WCAG.
- A homologação da candidata depende das regressões recentes; AUD-07E usa persistência simulada e não substitui validação ponta a ponta com banco real.

Referências: [resultados](RESULTADOS_VERIFICACAO_TCC.md), [consolidação histórica](CONSOLIDACAO_VERIFICACAO_2026-11-28.md), [guia](GUIA_AREAS_VERDES.md).

## Dependências na homologação

- A ExerciseBank Sandbox contabilizou 20 dos 25 usuários mensais segundo o provedor em novembro de 2026. A liberação de mídia em CT46 retornou HTTP 429. Esgotamento da franquia segue como hipótese. Em 30/11/2026, o reteste real foi adiado por decisão do projeto. A confirmação da renovação precede a próxima tentativa.
- ID-FIC-01 verifica a identidade fictícia e a autorização da aplicação com a ExerciseBank simulada. Catálogo, liberação e reprodução reais dependem do provedor. Cada usuário real conserva sua própria identidade.
- CT26 e as medições de gravação com clima dependem da disponibilidade do provedor meteorológico. CT44 cobre persistência na falha meteorológica simulada. As duas evidências têm escopos próprios.
- O ZAP passivo cobre respostas públicas do servidor candidato. O isolamento autenticado é verificado por RLS e pelos fluxos autenticados da regressão.
