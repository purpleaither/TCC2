# Pipeline de correções e regressão

Base: 63de83bdbe6c78e462f56153a2aba74f99fb28f3. Branch: correcoes-regressao. Não incorporar à main sem autorização.

| Etapa | Trabalho | Aceite | Estado |
|---|---|---|---|
| COR-01 | Adequar testes de regras à lista e formulário separados; validar seletores, criação, edição, ativação e seis ações | Chromium e Firefox, sem enfraquecer asserções funcionais | Pendente |
| COR-02 | Investigar ausência do botão de parques no cenário respiratório | Indicação ao ar livre habilita botão; ausência de indicação não habilita | Pendente |
| COR-03 | Isolar preparação do paciente fictício musculoesquelético no CI-05; impedir interferência entre execuções | CI-05 aprovado nos dois navegadores, sem alterar secrets | Pendente |
| COR-04 | Validar restauração da sessão | F5, retorno antes do limite de inatividade, logout explícito e expiração; sem flash de login | Pendente |
| COR-05 | Validar exclusão de plano | Ausência confirmada no banco, lista atualizada, ausência após recarga e erro sem falso sucesso | Pendente |
| COR-06 | Validar salvamento | Sem retorno transitório à etapa inicial; persistência e tratamento de falhas | Pendente |
| COR-07 | Regressão geral | Unitários, SQL, Chromium, Firefox, acessibilidade e auditoria respiratória aprovados | Pendente |
| COR-08 | Homologação | Evidências vinculadas ao SHA, limitações explícitas, autorização antes de merge | Pendente |

## Evidências iniciais
- Regras: https://github.com/purpleaither/TCC2/actions/runs/46321420956 (falha de asserção em ambos os navegadores).
- Respiratório: https://github.com/purpleaither/TCC2/actions/runs/46321421016 (timeout no botão de parques).
- Firefox: https://github.com/purpleaither/TCC2/actions/runs/46321420986 (CI-05 exige perfil musculoesquelético).
- Acessibilidade: https://github.com/purpleaither/TCC2/actions/runs/46321420948 (aprovada).

Não considerar reexecução isolada como correção. Preservar dados e permissões, usar contas fictícias, não alterar secrets, não remover testes para obter aprovação. Registrar resultado e link de cada etapa. IM permanece fora do escopo.
