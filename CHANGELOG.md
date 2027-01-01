# Changelog

## 2027-01-01 — v0.3.1-beta
- Dados do jogo na **v10.3.2**: nenhum dos 327 perks mudou de nome ou descrição desde a v10.3.0 (fonte: dbd.tricky.lol), então as 55 builds foram marcadas como revisadas nela.
- Correção: a API passou a devolver 9 assassinos sem nome, e as builds mostravam "Perks de null". O app agora mantém o nome já conhecido do personagem, inclusive em caches já gravados.
- Correção: se o Névoa lesse o arquivo no meio da gravação da Steam, a leitura seguinte registrava o total da conta como uma única partida. Leituras vazias, cortadas ou com contadores faltando agora são repetidas. Partidas já gravadas com esse erro aparecem como "leitura incorreta" e ficam fora do estilo e das médias.

## 2027-01-01 — v0.3.0-beta (primeira versão pública)
- **As imagens do jogo saíram do projeto e dos pacotes.** O Névoa lê ícones e retratos da pasta de dados do usuário (`imagens/perks` e `imagens/assassinos`, em .webp, .png ou .jpg); sem imagem, mostra as iniciais. Passo a passo em `docs/GUIA-DE-IMAGENS.md`.
- `tools/importar_icones.py` e `tools/importar_retratos.py` gravam nessa pasta e funcionam no Windows; o ImageMagick virou opcional.
- **As descrições dos perks também saíram do projeto**: cada instalação baixa as suas de dbd.tricky.lol na primeira abertura. Sem internet, o app abre com os nomes.
- Sem retrato, o filtro de assassinos mostra o nome em vez das iniciais, que se repetiam.
- Segurança: as descrições da API passam por um filtro de HTML, a janela só navega nas páginas do app, links externos só abrem em https e o corretor ortográfico (que baixava dicionários) foi desligado.
- Testes automáticos (`npm test`), licença MIT, NOTICE e README para usuários.

## 2026-11-29 — v0.2.4
- Partida fecha na hora quando chega uma gravação fora do ritmo (< 4 min depois da anterior): é a gravação de fim de partida (ex.: 16:33:13 → 16:34:46). Janela de segurança caiu de 7 para 6 min (o ritmo observado é 5:01–5:17).
- Botão **Encerrar partida** no detalhe de uma partida em andamento.

## 2026-11-29 — v0.2.3 (cores e retratos)
- Cada foco tem uma cor (`DBD.corFoco` em `renderer/data/assassinos.js`): etiquetas dos cards, filtros com bolinha colorida e sugestões do perfil.
- Retratos dos assassinos (42 de 45; O Vulto, O Cenobita e O Cara Legal usam iniciais) em `renderer/assets/killers/`, importados por `tools/importar_retratos.py` da página salva do site oficial.
- Builds de assassino ganharam o campo `assassinos` e a seção **Combina com** (clicar filtra). Faixa de retratos no filtro da aba Assassinos (`builds.html?papel=assassino&assassino=wraith`). Rodapé mostra o retrato do dono de cada perk.
- Perfil: partida de assassino mostra o retrato do personagem jogado; sugestões priorizam builds que combinam com o assassino mais jogado. Estatísticas: retrato nos contadores de poder.

## 2026-11-29 — v0.2.2
- Correção: a Steam grava o arquivo a cada ~5 min **durante** a partida, então uma partida virava vários registros. Agora cada gravação é um "trecho" somado à partida aberta ("em andamento"), que fecha quando: passam 7 min sem gravação, chega uma gravação sem mudança de jogo (lobby), aparece uma fuga, ou o jogo fecha. Reiniciar o Névoa no meio da partida continua a mesma partida.
- Detalhe da partida: botões **Juntar com a anterior** e **Separar última gravação** para corrigir à mão. Partidas abertas ficam fora do estilo e das médias.
- `NEVOA_OCULTO=1`: roda sem janela, bandeja nem notificações (testes).

## 2026-11-29 — v0.2.1 (builds exóticas)
- Novo tipo **Exótica** (filtro e etiqueta roxa): 21 builds de sobrevivente e 18 de assassino fora do meta, cada uma girando em torno de uma mecânica (armários, bênçãos, baús, lanterna, armadilhas, porão, Ganchos do Tormento, Obsessão, anti-Exausto, explosão de geradores…). Arquivo `renderer/data/builds-exoticas.js`, com focos novos.
- Cobertura: 104/179 perks de sobrevivente (58%) e 97/148 de assassino (66%) aparecem em alguma build. Todas conferidas contra as descrições da v10.3.0.

## 2026-11-29 — v0.2.0 (estatísticas da Steam)
- **Captura de tela removida.** As partidas agora vêm das estatísticas que a própria Steam guarda no computador (`<Steam>/appcache/stats/UserGameStats_<conta>_381210.bin`), regravadas no fim de cada partida pública. Sem portal do Wayland, sem esperar na tela de resultado, sem amostras.
- `main/steam.js`: acha a Steam (Linux, Flatpak, Windows pelo registro), decodifica o KeyValues binário e o esquema (nomes em PT-BR pelas conquistas) e observa o arquivo a cada 5 s.
- `main/analise.js`: diferença entre leituras → partida (papel deduzido, fugiu/abates, assassino jogado pelos contadores de poder), estilo de jogo por dimensões com valores de referência estimados, tabela de estatísticas.
- Meu perfil: card "Dados da Steam" (automático + botão **Atualizar agora**), caixa **Partidas** (destaques, detalhes, excluir) e **Seu estilo de jogo** (rótulo, frases, barras por dimensão, builds sugeridas). Perfil ligado à conta Steam automaticamente.
- Nova aba **Estatísticas**: todos os contadores por grupo, total da conta, média por partida e progresso da conquista; busca.
- Mudanças gravadas com o Névoa fechado viram um registro "várias partidas" (não entram no estilo). Gravações a menos de 3 min uma da outra são juntadas.

## 2026-11-29 — v0.1.3
- O placar ("Pontos de sangue obtidos") tem fundo animado (grama, personagens correndo) e era descartado como "em movimento". Agora a estabilidade é medida só no terço esquerdo da área do jogo (painéis do placar/menus), ignorando as faixas pretas.
- `diagnostico.json` na pasta de dados: último tique da captura e contagem de motivos (salva, em movimento, tela preta…).

## 2026-11-28 — v0.1.2
- A regra de "tela parada" da 0.1.1 era rígida demais (comparava tiques a 3 s) e não salvava o placar nem o lobby, que têm fundo animado. Agora compara duas olhadas a 0,5 s, com tolerância 4.

## 2026-11-28 — v0.1.1
- Captura só a janela do jogo, não o monitor inteiro (as amostras pegavam o próprio Névoa e outras janelas). Windows: acha a janela "DeadByDaylight" sozinho e, se o jogo ainda não estava aberto, troca da tela para a janela quando ele abrir. Linux/Wayland: escolher a aba "Janela" → gamescope no portal.
- Só salva amostra quando a imagem fica parada por um intervalo (ignora transições, animações e o mouse mexendo).

## 2026-11-28 — v0.1.0 (Electron)
- Migração do site estático (dbd-builds) para o app Electron "Névoa" (Linux AppImage + zip Windows).
- Perks atualizados automaticamente pela API ao abrir; fontes e ícones embutidos (offline).
- Aba "Meu perfil": perfis locais, botão de monitoramento, bandeja do sistema, detecção do jogo e captura em modo aprendizado.

## 2026-11-28 — ícones
- 327/327 ícones oficiais importados da wiki (página salva) com `tools/importar_icones.py`.

## 2026-11-28 — v10.3.0
- Projeto criado: página inicial e página de builds com abas, filtros por tipo/foco e busca.
- Dados de 327 perks em PT-BR via dbd.tricky.lol.
- 8 builds de sobrevivente (3 equilibradas, 5 focadas) e 8 de assassino (2 equilibradas, 6 focadas), conferidas contra as descrições da v10.3.0.
- Hiperfoco + Tocaia descartado por anti-sinergia (Tocaia troca os testes básicos por especiais) → Sabedoria da Névoa no lugar.
