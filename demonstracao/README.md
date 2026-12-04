# Gravação demonstrativa do TCC II

O workflow **Gravação demonstrativa do TCC II** gera um único MP4 a 30 FPS. O formato horizontal usa 1920 × 1080. O formato celular usa 1080 × 1920 com a interface de toque em orientação vertical. A ordem das cenas e a comparação com os roteiros anteriores estão no [roteiro de gravação](roteiro.md).

Em **Actions → Gravação demonstrativa do TCC II → Run workflow**, selecione a branch de gravação e o formato. Ao final, baixe o artefato **autonomia-em-movimento-full-hd** ou **autonomia-em-movimento-celular**, conforme o formato. O ZIP contém apenas `autonomia-em-movimento.mp4`.

O runner serve o próprio commit em loopback e usa a ação de banco descartável do repositório. A ação cria contas vinculadas com dados fictícios e senhas efêmeras. O Playwright autentica cada perfil antes de começar a capturar sua tela. Os clipes intermediários ficam em uma pasta temporária. O FFmpeg os monta na ordem da gravação, e o FFprobe e o FFmpeg verificam o arquivo final antes do upload.

O roteiro acadêmico original continua disponível no [storyboard](storyboard.md), [cenas.json](cenas.json) e na [auditoria](auditoria.md). A base editável desse material pode ser regenerada com `npm --prefix demonstracao run base`.
