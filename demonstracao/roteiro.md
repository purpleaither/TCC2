# Roteiro de gravação · Autonomia em Movimento

A montagem começa com uma abertura curta, segue pelas cenas do fisioterapeuta e termina com as cenas do paciente. As legendas em português aparecem no rodapé sobre fundo bege. As interações são gravadas na versão do código incorporada à branch de gravação. O banco descartável oferece contas vinculadas e históricos fictícios.

| Perfil e sequência | Cobertura do roteiro anterior | Comportamento registrado na montagem |
| --- | --- | --- |
| Fisioterapeuta · painel e cadastro manual | Seleção do paciente, cadastro manual e criação | Selecionar paciente vinculado, cadastrar um exercício manualmente e recomendar prática ao ar livre. |
| Fisioterapeuta · vídeo da ExerciseBank | Reprodução mostrada anteriormente na biblioteca profissional | Mostrar o vídeo imediatamente após o cadastro manual. Se o serviço indisponibilizar a captura ao vivo, a montagem usa uma reprodução arquivada e registra sua origem no resumo do GitHub Actions. |
| Fisioterapeuta · edição do plano | Criação e revisão do plano | Abrir o plano salvo, alterar orientação e número de séries e confirmar o salvamento. |
| Fisioterapeuta · biblioteca | Busca na ExerciseBank e vídeo quando disponível | Usar a biblioteca respiratória implementada em `data/respiratorio.js`, filtrar por nome, selecionar a técnica e parametrizar ciclos e frequência. O fornecedor externo tem reteste adiado por decisão do projeto, conforme [limitações](../docs/LIMITACOES.md). |
| Fisioterapeuta · regras | Na branch anterior, apenas abertura do painel | Criar condição sobre o diário, escolher a ação de substituição, preencher a prescrição alternativa e ativar as regras de troca e suspensão. |
| Fisioterapeuta · acompanhamento | Filtro de período, gráficos e captura separada da tabela | Filtrar por período, consultar gráficos, abrir os registros diários, percorrer a tabela na horizontal e conferir o download CSV. |
| Paciente · início e acessibilidade | Abertura do painel de acessibilidade | Alterar tamanho de texto, tema, contraste e animações. Restaurar as preferências. |
| Paciente · diário e adaptação | Preenchimento do diário e consulta de sintomas | Enviar o diário, observar a troca e a suspensão de exercícios na tela inicial e abrir o exercício alternativo no treino do dia. |
| Paciente · correção | Consulta do histórico | Abrir o registro no calendário, consultar o contexto ambiental disponível, corrigir a dor e confirmar que o exercício original voltou ao treino. |
| Paciente · parques e navegação | Mapa de parques, zoom, atalhos e abertura de trajeto | Consultar parques a partir da indicação do profissional, escolher região e parque, navegar no mapa com teclado e zoom e exibir instruções a pé com uma posição de demonstração. |
| Paciente · treino, histórico e conta | Conclusão, calendário, orientações e conta | Registrar a conclusão, abrir a ficha do dia pelo calendário e consultar orientações e conta. |

## Roteiro acadêmico original

O vídeo tem duração prevista de **5 min 21 s**, com 15 páginas em 16:9. A duração efetiva dos clipes aparece no manifesto de cada execução. A composição é silenciosa e todo o conteúdo explicativo é para leitura. Os textos de tela constam em [cenas.json](cenas.json).

| Ordem | Cena | Tempo | O que é mostrado |
| --- | --- | ---: | --- |
| 1 | Capa | 12 s | Nome do MVP, TCC II, curso e universidade. |
| 2 | Finalidade | 16 s | Continuidade entre atendimentos, com contas e dados fictícios. |
| 3 | Acesso | 12 s | Tela de entrada sem preenchimento. Os dois perfis aparecem nas cenas seguintes. |
| 4 | Painel profissional | 18 s | Seleção de paciente já vinculado e acesso às áreas profissionais. |
| 5 | Plano | 32 s | Nome e orientações fictícias, categoria ortopédica, revisão e salvamento. |
| 6 | Cadastro manual | 23 s | Nome, séries, repetições e frequência. Inclusão no rascunho do plano. |
| 7 | Biblioteca | 32 s | Consulta à ExerciseBank, reprodução de exemplo disponível e seleção para o rascunho. |
| 8 | Área do paciente | 15 s | Página inicial e navegação da conta fictícia. |
| 9 | Treino | 26 s | Prescrição e registro de conclusão da sessão fictícia. |
| 10 | Diário | 34 s | Perguntas exibidas no perfil do paciente, bem-estar e sinais atípicos. |
| 11 | Clima | 18 s | Dados disponíveis no detalhe do registro. Quando o fornecedor falha, vale o estado de indisponibilidade da própria interface. |
| 12 | Histórico | 20 s | Calendário e ficha da sessão concluída. |
| 13 | Acompanhamento | 22 s | Registros do paciente vinculado e filtro de período. |
| 14 | Verificação | 22 s | Evidências técnicas e limites acadêmicos da verificação. |
| 15 | Créditos | 19 s | Universidade, curso e uso futuro pretendido no HUB/UnB. |

A prescrição e as adaptações são de responsabilidade exclusiva do fisioterapeuta. A aplicação é um MVP, sem avaliação de usabilidade com participantes humanos ou resultados demonstrados de eficácia clínica. O HUB/UnB é cenário pretendido de aplicação futura. A capa usa o nome institucional por extenso. Os nomes de autoria e orientação podem ser acrescentados como caixas editáveis quando confirmados.

[Resultados documentados da verificação](../docs/RESULTADOS_VERIFICACAO_TCC.md)
