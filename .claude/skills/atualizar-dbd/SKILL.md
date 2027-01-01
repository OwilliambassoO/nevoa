---
name: atualizar-dbd
description: Atualiza os dados de perks do site de builds de Dead by Daylight (nomes/descrições PT-BR direto do jogo via dbd.tricky.lol), compara com a versão anterior, pesquisa notas de patch e meta atual, e propõe ajustes nas builds de data/builds.js. Use quando o usuário pedir para atualizar, revisar o meta, conferir um patch novo ou checar se as builds ainda fazem sentido.
---

# Atualizar dados e builds do DBD

App Electron "Névoa"; a interface fica em `renderer/`. Rode os comandos na raiz do projeto. O app já atualiza os perks sozinho ao abrir (cache de 12h). Esta skill cuida dos dados **embutidos** e da revisão das builds.

## Fontes (em ordem de confiança)
1. **dbd.tricky.lol/api** — dados extraídos dos arquivos do jogo. `perks?locale=pt-BR`, `perks`, `characters?locale=pt-BR`, `versions`. Fonte da verdade para nome, descrição e valores.
2. **Notas de patch oficiais** — fórum da Behaviour (forums.bhvr.com, categoria "Patch Notes") e deadbydaylight.com/news. Explicam *por que* um perk mudou.
3. **nightlight.gg/perks** — taxa de uso e taxa de fuga/abate por perk e por patch. Bloqueia scripts (403): consulte via WebSearch ou o agente `web-fetch`, nunca disfarçando o User-Agent.
4. Wiki (deadbydaylight.wiki.gg) — só como apoio; está em inglês e também bloqueia scripts.

## Passo a passo

1. **Rodar o script**:
   ```bash
   node main/perks.js
   ```
   Ele compara com a última versão completa (`tools/cache/perks-completos.json`, só local; na primeira vez, com `renderer/data/perks.js`, que não tem descrições), regenera esse arquivo e escreve `tools/cache/relatorio.md` com:
   - perks novos / removidos / alterados desde a última execução;
   - perks usados nas builds que **não existem** mais;
   - perks usados nas builds que **mudaram** (com texto antes × depois);
   - perks sem ícone.

2. **Ler o relatório.** Se a versão não mudou e não há perks alterados nas builds, diga isso ao usuário e pare (a menos que ele tenha pedido revisão do meta).

3. **Para cada perk alterado usado em build:** leia o "antes × depois" do relatório e as notas de patch da versão. Decida se a sinergia descrita na build continua verdadeira.

4. **Pesquisar o meta** (WebSearch, modo standard; extended se vier fraco):
   - "Dead by Daylight patch notes <versão>"
   - "nightlight.gg most used killer perks" / "survivor perks" + mês/ano atual
   - Para perks novos com alta adoção, avaliar se cabem em alguma build ou justificam uma build nova.

5. **Propor mudanças ao usuário antes de aplicar**, em lista curta: build → o que muda → por quê (com fonte). Só edite `renderer/data/builds.js` depois do OK.

6. **Ao aplicar:**
   - Use sempre os **IDs internos** do perk (chave em `renderer/data/perks.js`, ex.: `K26P02`, `S33P03`), nunca o nome.
   - Atualize `revisadoEm` da build para a versão atual (assim o aviso ⚠ some do card).
   - Rode `node main/perks.js` de novo para validar (seção "perks inexistentes" deve ser 0).
   - Registre no `CHANGELOG.md` (data, versão do jogo, o que mudou e a fonte).
   - Gere os pacotes novos: `npm run dist:linux` (AppImage → copiar para `~/Applications/Nevoa.AppImage`) e `npm run dist:win` (zip para Windows).

## Achar o ID de um perk pelo nome
```bash
python3 -c "import json,re;p=json.loads(re.search(r'window.DBD.perks = (\{.*\});',open('renderer/data/perks.js').read(),re.S).group(1));q='TERMO'.lower();[print(k,'|',v['nome'],'|',v['nomeEn'],'|',v['personagem']) for k,v in p.items() if q in (v['nome']+v['nomeEn']).lower()]"
```

## Regras para builds
- Builds **equilibradas**: cobrem várias necessidades; nenhum perk depende de outro.
- Builds **focadas**: os 4 perks reforçam o mesmo objetivo; explicite a sinergia e os buracos.
- Sobrevivente: no máximo **um** perk que causa Exausto por build.
- Confira anti-sinergias lendo as descrições atuais (ex.: Tocaia troca testes básicos por especiais e anula Hiperfoco).
- Texto em PT-BR, nomes de perks como estão no jogo em PT-BR (vêm de `data/perks.js`).

## Ícones
Ficam na pasta de dados do usuário, em `imagens/perks/<icone>.webp` (fora do projeto; ver `docs/GUIA-DE-IMAGENS.md`). Se o relatório mostrar **perks novos**, avise o usuário para salvar de novo https://deadbydaylight.wiki.gg/wiki/Perks pelo Firefox (Ctrl+S → "Página web completa", em ~/Downloads) e depois rode:
```bash
python3 tools/importar_icones.py "$HOME/Downloads/Perks - Official Dead by Daylight Wiki_files"
```
O script lista os perks que ficaram sem ícone. Não baixe da wiki por script (403) nem disfarce o User-Agent. Não leia a memória do jogo (EasyAntiCheat).
