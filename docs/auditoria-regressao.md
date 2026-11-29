# Auditoria de segurança e regressão geral

## AUD-08 - Proteção contra senhas vazadas

O Security Advisor do projeto TCC2 identificou a proteção contra senhas comprometidas desativada. O projeto utiliza o plano Free do Supabase, que não disponibiliza a proteção nativa integrada ao Have I Been Pwned. A ausência desse recurso representa risco residual: credenciais previamente comprometidas podem ser aceitas. A manutenção do plano gratuito delimita o escopo acadêmico do MVP, sem eliminar a necessidade de proteção adicional antes de uso assistencial real ou disponibilização em larga escala. Recomenda-se habilitar a proteção em futura evolução da infraestrutura.

Classificação: limitação da infraestrutura, não aprovado. Não houve alteração de credenciais, secrets ou plano contratado.

Referência: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

## Regressão

Executar os workflows de verificação técnica e funcional do MVP e de regras personalizadas sobre a branch candidata regras-treino-diario. Registrar os resultados antes de incorporar à main. A validação ponta a ponta da apresentação após envio e correção do diário permanece necessária; os testes AUD-07A a AUD-07D verificam o componente isoladamente.
