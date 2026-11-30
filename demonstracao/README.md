# Gravação demonstrativa do TCC II

O formato padrão dos clipes é vertical, com interface de celular. O fluxo consiste em gravar a aplicação publicada, testar a integridade de cada MP4, disponibilizar os arquivos e enviar cada clipe verificado ao Canva quando a conta estiver autorizada. A composição usa uma base PPTX editável, o manifesto e os clipes individuais. Consulte o [roteiro](roteiro.md), o [storyboard](storyboard.md) e a [auditoria](auditoria.md).

## Gravar ou regravar

Em **Actions → Gravação demonstrativa do TCC II → Run workflow**, preencha `cenas` com `todas` ou com os IDs separados por vírgulas, por exemplo `biblioteca,diario`. O resumo informa a conclusão de cada clipe. Em **Artifacts**, baixe o pacote da execução. As páginas de texto são geradas em toda execução, sem gravação.

Use o campo `formato` para escolher entre celular (1080 × 1920) e horizontal (1920 × 1080). Para gravar somente os MP4, deixe a opção Canva desativada. A base PPTX permanece horizontal e serve à montagem original.

O workflow usa os secrets existentes `TEST_FISIO_EMAIL`, `TEST_FISIO_PASSWORD`, `TEST_PACIENTE_EMAIL` e `TEST_PACIENTE_PASSWORD`. Devem apontar exclusivamente para contas fictícias e vinculadas entre si, com dados fictícios e diário musculoesquelético. O profissional pode selecionar apenas o vínculo identificado pelo nome exato da conta de paciente. A leitura e gravação ocorrem pela interface da aplicação publicada. As credenciais são preenchidas antes de iniciar a gravação. A captura começa com a sessão autenticada na própria página. WebMs intermediários são descartados. O repositório é público e o artefato deve conter exclusivamente dados fictícios.

Planos temporários têm o prefixo `Mobilidade domiciliar · Demonstração` e são excluídos pela interface ao fim. Um cancelamento abrupto pode deixar um plano temporário. Sessões concluídas e registros do diário permanecem na conta fictícia, conforme o fluxo implementado pela aplicação. Evite executar outras verificações que escrevam nos mesmos perfis enquanto a gravação estiver ativa.

Em ambiente remoto com Node 24, FFmpeg e FFprobe no PATH:

```sh
cd demonstracao
npm ci
npx playwright install --with-deps chromium
npm run base
npm run gravar -- acesso
npm run gravar -- biblioteca,diario
```

O Playwright gera WebM e o FFmpeg padroniza a entrega em H.264, 30 FPS e sem trilhas de áudio. O FFprobe inspeciona as propriedades e o FFmpeg decodifica integralmente o MP4 para verificar integridade. A verificação visual deve considerar que a captura original do Playwright pode ter cadência inferior aos 30 FPS do arquivo normalizado.

## Montagem no Canva

Com a opção `canva` ativada e o secret `CANVA_ACCESS_TOKEN` válido, cada clipe é enviado imediatamente após passar na verificação. O token OAuth da conta deve ter `asset:write` para clipes e `design:content:write` para importar a base. Use a autorização oficial e guarde o token somente em GitHub Actions Secrets. Ele expira e precisa estar válido na execução. O manifesto registra os resultados e IDs. Dada a visibilidade do repositório, o link temporário devolvido pela API fica fora dos artefatos. A base importada aparece na área **Projetos** da própria conta. Em uma regravação parcial, reutilize o projeto existente e substitua o clipe correspondente.

Sem autorização, importe `base-editavel-canva.pptx` pelo importador do Canva e envie todos os MP4 de uma só vez pela área **Uploads**. Aplique os clipes às páginas indicadas pelo manifesto, removendo apenas as caixas com nome de arquivo. Use a duração real do clipe para sua página e a duração planejada para páginas de texto. Confirme a opção de exportar em **MP4 1080p**. O editor pode apresentar o PPTX como apresentação. Se necessário, copie as páginas editáveis para um projeto de vídeo horizontal pelo próprio Canva. Após montar, confira a edição no celular e compartilhe o link de edição pelas opções de acesso do projeto.

A API Connect confirma upload binário para a biblioteca e importação de PPTX. A documentação pública consultada não confirma montagem de clipes em uma linha do tempo de vídeo via Connect, nem importação confiável dos vídeos incorporados em um PPTX. O Apps SDK permite inserir vídeos no editor em um app instalado, mas requer autorização, publicação ou acesso de desenvolvimento e um contexto de edição. Também não foi verificada uma operação para programar todas as durações e transições. A exportação oficial para MP4 depende de existir um projeto montado com formato de exportação compatível. Um arquivo MP4 é uma saída de apresentação, e o projeto editável continua no Canva.

[Upload oficial](https://www.canva.dev/docs/apps/rest-apis/reference/assets/create-asset-upload-job/) · [Importação de projetos](https://www.canva.dev/docs/apps/rest-apis/reference/design-imports/) · [Vídeo no Apps SDK](https://www.canva.dev/docs/apps/creating-videos/) · [Exportação](https://www.canva.dev/docs/apps/rest-apis/reference/exports/)
