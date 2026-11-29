# Regras personalizadas

A plataforma executa condutas condicionais previamente definidas pelo fisioterapeuta para um paciente. Não escolhe condutas nem altera permanentemente a prescrição. As regras não constituem protocolos clinicamente validados.

## Configuração
Uma condição por regra avalia um campo do diário, com operador e valor compatíveis com a escala. Não há tendências ou condições compostas. A prévia não persiste dados. A regra nasce desativada; mudanças de configuração geram nova versão e exigem reativação.

| Ação | Efeito |
| --- | --- |
| mensagem | Texto ao paciente |
| orientacao | Orientação ao paciente |
| alerta | Evento para o profissional |
| substituir_exercicio | Alternativa e prescrição definidas pelo profissional |
| suspender_exercicio | Suspensão individual no dia |
| suspender_treino | Suspensão integral no dia |

Humor, atividade física e ressecamento das vias aéreas admitem somente as três primeiras ações. A alternativa pertence ao plano do paciente e é distinta do original. Séries, frequência, instruções e repetições ou duração são explícitas; descanso e sustento inspiratório opcionais não são herdados automaticamente. Limites técnicos não são recomendações clínicas.

## Vigência e integridade
Eventos são associados ao registro e à versão da regra. Adaptações valem na data de Brasília até 23h59; correções podem invalidar ou reativar eventos conforme condição e versão. O histórico de transições é preservado. A projeção vigente deduplica eventos equivalentes. Conflitos são bloqueados conservadoramente, sem escolha clínica automática de prioridade. A interface apresenta adaptações após o diário e no treino; falha na consulta impede conclusão sem verificação. O registro de treino preserva a ficha realizada, sem alterar o plano original. O banco rejeita conclusões incompatíveis com adaptações vigentes.

## Verificação
Módulos em services/regras-personalizadas.mjs, substituicao-exercicio.mjs, suspensao-exercicio.mjs, suspensao-treino.mjs e acesso.js. Migrações em database/. Testes unitários, SQL e Playwright. Consultar [auditoria](auditoria-regressao.md) para resultados e pendências; AUD-07E utiliza persistência simulada e não substitui integração real.
