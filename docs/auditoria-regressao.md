# Auditoria de segurança e regressão geral

## AUD-08 - Proteção contra senhas vazadas

O Security Advisor do projeto TCC2 identificou a proteção contra senhas comprometidas desativada. O projeto utiliza o plano Free do Supabase, que não disponibiliza a proteção nativa integrada ao Have I Been Pwned. A ausência desse recurso representa risco residual: credenciais previamente comprometidas podem ser aceitas. A manutenção do plano gratuito delimita o escopo acadêmico do MVP, sem eliminar a necessidade de proteção adicional antes de uso assistencial real ou disponibilização em larga escala. Recomenda-se habilitar a proteção em futura evolução da infraestrutura.

Classificação: limitação da infraestrutura, não aprovado. Não houve alteração de credenciais, secrets ou plano contratado.

Referência: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

## Regressão

Executar os workflows de verificação técnica e funcional do MVP e de regras personalizadas sobre a branch candidata regras-treino-diario. Registrar os resultados antes de incorporar à main. A validação ponta a ponta da apresentação após envio e correção do diário permanece necessária; os testes AUD-07A a AUD-07D verificam o componente isoladamente.

## Resultados de 29/11/2026

| Auditoria | Escopo | Resultado |
| --- | --- | --- |
| AUD-01 | Integridade da conclusão adaptada | Aprovado no escopo testado |
| AUD-02 | Deduplicação de eventos | Aprovado |
| AUD-03 | Histórico de transições | Aprovado |
| AUD-04 | Parâmetros alternativos explícitos | Aprovado |
| AUD-05 | Expiração diária | Aprovado |
| AUD-06 | Validação SQL da prescrição | Aprovado |
| AUD-07 | Apresentação após diário | A-D aprovados; E pendente |
| AUD-08 | Senhas vazadas | Limitação não aprovada |

Regressões aprovadas no commit 3d51396: [MVP](https://github.com/purpleaither/TCC2/actions/runs/46314580177) e [regras](https://github.com/purpleaither/TCC2/actions/runs/46314580150). No commit ca825d8, [MVP](https://github.com/purpleaither/TCC2/actions/runs/46315594698) e [regras](https://github.com/purpleaither/TCC2/actions/runs/46315594711) falharam; unitários e SQL das regras passaram. AUD-07E usa persistência simulada. Não considerar a candidata homologada. Os resultados não demonstram eficácia clínica ou conformidade integral com LGPD e WCAG.
