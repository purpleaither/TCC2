# Auditoria de escopo

O ponto de partida foi a `main` em `63de83b`. O endereço publicado respondeu HTTP 200 e o HTML servido tinha o mesmo hash Git do `index.html` auditado. O código utilizado é `index.html`, `app.js` e `acesso.js`, com módulos em `services/`. A igualdade do HTML não prova a existência das migrações em produção.

| Área | Disponibilidade no código e evidência |
| --- | --- |
| Autenticação e conta | Login Supabase, redirecionamento por perfil, renovação e saída, página de conta e preferências de acessibilidade. Evidências em `playwright-auth.cjs` e testes de preferências. |
| Profissional | Painel, seleção de vinculados, criação, consulta, edição e exclusão de planos. Inserção manual ou via biblioteca. Evidências em `playwright-persistence.cjs`. |
| Paciente | Área inicial, plano atribuído, navegação pelos exercícios, conclusão e calendário de sessões com snapshot da prescrição. Evidências em `playwright-treino-historico.cjs`. |
| Diário e ambiente | Diário musculoesquelético, respiratório ou misto conforme prescrição e suporte do banco, correções versionadas, informações ambientais quando disponíveis. Evidências em `playwright-sintomas-clima.cjs` e `playwright-diario-perfis.cjs`. |
| Acompanhamento | Consulta profissional dos registros vinculados, intervalos de tempo e visualizações de acompanhamento. |
| Recursos condicionais | Regras profissionais e adaptações dependem da configuração e das migrações. Guia de áreas verdes depende de indicação e dados externos. Os casos especializados ficam fora do roteiro principal. |
| Conteúdo parcial | Links de leitura marcados como “Em breve” e referências ao HUB não são evidência de funcionalidade pronta ou implantação. |

Reutilizamos o contrato de seletores, credenciais e verificações de visibilidade dos testes, sem importar suítes ou executar as rotinas de diagnóstico dentro da captura. O catálogo exige resposta bem-sucedida do endpoint e reprodução real do vídeo para validar a cena. Uma indisponibilidade impede a publicação daquele clipe como válido.

Dependências de execução incluem Vercel, Supabase Auth e PostgreSQL, ExerciseBank (catálogo e mídia com URL temporária), Open-Meteo (clima e qualidade do ar) e serviços de cartografia e rotas no guia de parques (OpenStreetMap, Overpass e roteamento pedestre). Há uma rota wger no repositório e opções externas de navegação. A produção usa Chromium, Playwright, FFmpeg, FFprobe e GitHub Actions. Canva Connect é opcional até existir autorização da conta.

A configuração de transições e durações permanece no editor. Os resultados sobre editabilidade após importação, reprodução no editor móvel e exportação consolidada dependem de verificar o projeto na conta autorizada. Cada clipe usado na composição permanece como elemento próprio.
