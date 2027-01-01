# Névoa — instruções para o Claude

App desktop (Electron) para Dead by Daylight, em **PT-BR**, para Linux e Windows: builds de sobrevivente e assassino e uma aba "Meu perfil" que monitora as partidas sozinha. Projeto de fã, não oficial, com código aberto (MIT). Cada pessoa tem o próprio perfil local.

## Como trabalhar aqui
- Funcionalidades grandes: apresente um plano e execute só depois da aprovação.
- Tudo em PT-BR (interface, comentários, documentação).
- Deve funcionar no Linux **e** no Windows, em qualquer resolução e placa de vídeo.
- Visão da aba Meu perfil: o usuário não precisa fazer nada. O app lê as estatísticas que a Steam grava no fim de cada partida pública, registra a partida, deduz o estilo de jogo e sugere melhorias e builds. A visualização fica sempre no app.

## Proibido / não funciona
- Ler a memória do jogo, injetar nada ou alterar arquivos do jogo (EasyAntiCheat, risco de ban). Só são permitidos a lista de processos e os arquivos do **cliente Steam** (`appcache/stats`).
- Os pacotes (.utoc/.ucas) e os logs do jogo são criptografados, e a chave AES está ofuscada no exe. Não tente de novo.
- nightlight.gg e deadbydaylight.wiki.gg dão 403 para scripts. Não disfarce o User-Agent; use WebSearch ou o agente web-fetch.
- Não use `pkill`/`killall` com o nome do exe do jogo.

## Estrutura
- `main/main.js`: janela, bandeja, IPC, registro de partidas. `main/game.js`: detecção do jogo. `main/steam.js`: lê `UserGameStats_<conta>_381210.bin` + esquema da Steam e observa mudanças. `main/analise.js`: diferença → partida, estilo de jogo (dimensões e referências estimadas em `DIMENSOES`), estatísticas e rótulos PT-BR (`ROTULOS`). `main/perks.js`: perks da API dbd.tricky.lol (PT-BR); com `node main/perks.js` funciona como CLI e gera `tools/cache/relatorio.md`. `main/store.js`: perfis e dados em JSON. `tests/`: `npm test`.
- `renderer/`: interface. `renderer/data/builds.js`: builds equilibradas e focadas; `renderer/data/builds-exoticas.js`: builds exóticas (tipo `exotica`, focos extras). Editáveis à mão, sempre com **IDs internos** de perk. `renderer/data/assassinos.js`: slugs dos assassinos (nome PT-BR igual ao `personagem` dos perks) e cores dos focos. Builds de assassino têm `assassinos: [slugs]` ("Combina com"). `renderer/data/perks.js`: gerado, não editar; **sem as descrições** (texto do jogo), que cada instalação baixa da API e passam por `limparHtml` antes de ir para a interface. Ícones e retratos **não ficam no projeto** (direitos autorais): `main/imagens.js` lê `<dados>/imagens/{perks,assassinos}/` e sem arquivo a interface mostra iniciais (ver `docs/GUIA-DE-IMAGENS.md`). Nunca coloque arte do jogo no repositório nem nos pacotes.
- Nunca versione dados pessoais: nomes de conta, ids da Steam, caminhos da máquina ou partidas reais.
- Dados do usuário: `~/.config/Névoa/` (Windows: `%APPDATA%\Névoa\`), com `config.json`, `partidas-<perfil>.json` e `steam-<perfil>.json` (última leitura dos contadores).
- Skill `/atualizar-dbd` (em `.claude/skills/`): atualizar perks e revisar builds contra o patch e o meta.

## Comandos
- `npm start`: abre o app. `npm test`: testes automáticos; rode antes de cada commit.
- Teste sem janela: `NEVOA_SNAPSHOT=<pasta> NEVOA_DATA=<pasta-temporária> [NEVOA_PERFIL=Nome] npx electron .` salva prints de todas as páginas e fecha. Use sempre uma pasta de dados temporária. `NEVOA_STEAM=<pasta>` usa só essa pasta como Steam (copie `appcache/stats/*_381210.bin` e um `config/loginusers.vdf`).
- `npm run dist:linux` → copiar `dist/*.AppImage` para `~/Applications/Nevoa.AppImage` (o atalho `nevoa.desktop` já existe).
- `npm run dist:win` → zip para Windows, gerado também no Linux. O instalador NSIS precisaria de Wine.
- Retratos de assassinos: salvar a página "All Characters Portraits" do site oficial pelo Firefox e rodar `python3 tools/importar_retratos.py "<pasta>_files"` (atualize `SLUGS` no script e `DBD.assassinos` quando sair assassino novo).
- Ícones novos: salvar wiki.gg/wiki/Perks pelo Firefox ("Página web completa") e rodar `python3 tools/importar_icones.py "<pasta>_files"`.

## Estado e próximos passos
1. [x] v0.1.x: Electron, perfis, bandeja, detecção do jogo. Captura de tela testada e **abandonada** (v0.2.0) em favor das estatísticas da Steam.
2. [x] v0.2.0: partidas pelas estatísticas da Steam, estilo de jogo, aba Estatísticas.
3. [ ] Validar com partidas reais (sobrevivente e assassino, Linux e Windows) e calibrar as referências de `DIMENSOES` com o histórico real.
4. [ ] "Histórico que valida": comparar as partidas ao longo do tempo e dizer o que melhorar ("muito focado em geradores", tendências); skill `/analisar-perfil`.
5. [ ] Opcionais: iniciar com o sistema, exportar/comparar perfis, catálogo de perks, montador de builds.

A Steam grava o arquivo a cada ~5 min durante a partida (não só no fim): partidas são montadas por trechos (`analise.novaPartida/adicionarTrecho`) e fechadas por gravação fora do ritmo (< 4 min, = fim de partida), janela de 6 min sem gravação, gravação sem jogo, fuga, jogo fechado ou botão Encerrar (`main.js`).

Limites dos dados da Steam: só partidas públicas; sem pontos por categoria, perks ou assassino enfrentado; papel e resultado são deduzidos.

Registre as mudanças em `CHANGELOG.md` e dê bump de `version` no `package.json` a cada pacote gerado.
