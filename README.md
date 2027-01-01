# Névoa

App desktop (Linux e Windows) para **Dead by Daylight**, em português: builds explicadas de
sobrevivente e assassino e um perfil que registra suas partidas sozinho, a partir das estatísticas
que a própria Steam guarda no seu computador.

> **Projeto de fã, não oficial.** Não é afiliado nem aprovado pela Behaviour Interactive ou pela
> Valve. Dead by Daylight e seus personagens pertencem aos respectivos donos (ver [NOTICE](NOTICE)).

> **Versão beta.** O registro de partidas de sobrevivente foi usado em jogo real no Linux. Partidas de
> assassino e o uso no Windows ainda precisam de mais testes.

![Página de builds](docs/capturas/builds.png)

## O que ele faz

- **Builds:** equilibradas, focadas e exóticas, com a sinergia explicada, pontos fortes e fracos,
  trocas possíveis e filtros por foco e por assassino.
- **Perks em português:** nomes e descrições atualizados pela internet.
- **Meu perfil:** detecta as partidas públicas, mostra destaques e seu estilo de jogo e sugere builds.
- **Estatísticas:** os contadores da sua conta, com média por partida e progresso das conquistas.
- **Perfis locais:** mais de uma pessoa pode usar o mesmo computador.

## Instalar

Baixe a versão do seu sistema em **[Releases](../../releases)**.

- **Linux:** baixe o `.AppImage`, marque como executável (`chmod +x Nevoa-*.AppImage`) e abra.
- **Windows:** baixe o `.zip`, extraia numa pasta e abra `Névoa.exe`. O SmartScreen pode avisar sobre
  "editor desconhecido", porque o app não tem assinatura digital: *Mais informações → Executar assim mesmo*.

Na primeira abertura, fique conectado à internet para o app baixar as descrições dos perks.

### Ícones e retratos

O Névoa **não vem com imagens do jogo**: no lugar delas aparecem iniciais e nomes. Para colocar as suas,
siga o **[Guia de imagens](docs/GUIA-DE-IMAGENS.md)**.

## Como as partidas são registradas

A Steam guarda contadores acumulados do jogo no seu computador e regrava o arquivo a cada ~5 minutos
durante as partidas. O Névoa compara uma gravação com a outra e monta a partida com a diferença.
Basta criar um perfil e deixar o app aberto, mesmo na bandeja.

Limites desse método:

- só entram partidas públicas;
- o papel, o resultado e o assassino jogado são **deduzidos**, e dá para corrigir juntando ou separando partidas;
- não há pontos por categoria, seus perks nem o assassino que você enfrentou;
- os valores de referência do estilo de jogo ainda são estimativas.

## Segurança e privacidade

- **Jogo:** o Névoa só olha a lista de processos e os arquivos de estatísticas do **cliente Steam**. Ele não
  lê a memória do jogo, não injeta nada e não altera arquivos do jogo. Ainda assim, é uma ferramenta de
  terceiros: o uso é por sua conta.
- **Seus dados:** ficam só no seu computador. O app não tem conta, telemetria nem servidor próprio.
- **Internet:** a única conexão é com `dbd.tricky.lol`, para baixar os dados dos perks no máximo a cada 12 horas.

| Sistema | Pasta de dados |
|---|---|
| Linux | `~/.config/Névoa/` |
| Windows | `%APPDATA%\Névoa\` |

Nela ficam `config.json` (perfis e preferências), `partidas-<perfil>.json`, `steam-<perfil>.json` (última
leitura dos contadores), `perks.json` (cache) e `imagens/`. Para apagar tudo, feche o app e exclua a pasta.

## Desenvolvimento

Requisitos: Node.js 22 ou mais novo. O Python 3 só é usado pelos importadores de imagens.

```bash
npm install
npm start              # abre o app
npm test               # testes automáticos
npm run perks          # atualiza renderer/data/perks.js e gera tools/cache/relatorio.md
npm run dist:linux     # AppImage em dist/
npm run dist:win       # zip para Windows em dist/ (funciona também no Linux, sem Wine)
```

Para conferir a interface sem abrir janela, com dados separados dos seus:

```bash
NEVOA_SNAPSHOT=/tmp/prints NEVOA_DATA=/tmp/dados NEVOA_PERFIL=Teste npx electron . --user-data-dir=/tmp/ud
```

```text
main/main.js        janela, bandeja, IPC, registro das partidas
main/game.js        detecta o jogo pela lista de processos
main/steam.js       lê as estatísticas que a Steam guarda e observa mudanças
main/analise.js     diferença entre leituras → partida, estilo de jogo, estatísticas
main/perks.js       perks em PT-BR da dbd.tricky.lol (cache de 12 h)
main/imagens.js     imagens opcionais da pasta do usuário
main/store.js       perfis, configurações e partidas em JSON
renderer/           interface; as builds ficam em renderer/data/builds*.js
tools/              importadores de imagens
tests/              testes (node --test)
```

Sugestões de builds e correções são bem-vindas em issues e pull requests. Por favor, **não envie imagens
nem textos extraídos do jogo**.

## Licença

O código e os textos das builds estão sob licença [MIT](LICENSE). Ela não cobre marcas, nomes e demais elementos de
Dead by Daylight. Veja o [NOTICE](NOTICE).
