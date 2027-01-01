# Guia: como colocar os ícones e retratos

O Névoa **não vem com imagens do jogo**. Os ícones dos perks e os retratos dos assassinos pertencem
à Behaviour Interactive e, no caso de personagens licenciados, aos donos de cada marca. Por isso eles
não estão neste repositório nem nos pacotes das Releases.

O app funciona normalmente sem eles: no lugar de cada imagem aparecem as iniciais do nome. Se quiser
as imagens, você pode colocá-las no seu computador seguindo este guia.

> Use as imagens só para uso pessoal. Não as envie para este repositório (issues, pull requests ou
> forks) nem distribua cópias do Névoa com elas dentro.

## 1. Abra a pasta de imagens

O Névoa cria estas pastas na primeira vez que é aberto:

| Sistema | Pasta |
|---|---|
| Windows | `%APPDATA%\Névoa\imagens\` |
| Linux | `~/.config/Névoa/imagens/` |

No Windows, aperte `Win + R`, cole `%APPDATA%\Névoa\imagens` e dê Enter.

Dentro dela há duas pastas:

```text
imagens/
├── perks/         ícones dos perks
└── assassinos/    retratos dos assassinos
```

Depois escolha um dos dois caminhos: **à mão** (bom para poucas imagens) ou **com os scripts** (bom
para todas de uma vez).

## 2A. À mão

Coloque cada imagem na pasta certa, com o nome certo. Valem `.webp`, `.png` e `.jpg`, e tanto faz
usar maiúsculas ou minúsculas. Imagens quadradas ficam melhores; 128 × 128 já basta.

**Perks:** o nome do arquivo é o campo `icone` do perk em
[`renderer/data/perks.js`](../renderer/data/perks.js). Abra o arquivo, procure o nome do perk com
`Ctrl + F` e copie o valor de `"icone"`, que fica no fim do mesmo trecho. Exemplos:

| Perk | Em inglês | Nome do arquivo |
|---|---|---|
| Adrenalina | Adrenaline | `iconPerks_adrenaline.png` |
| Duro na Queda | Dead Hard | `iconPerks_DeadHard.png` |
| Churrasco com Chili | Barbecue & Chili | `iconPerks_BBQAndChili.png` |

O nome nem sempre é igual ao do perk em inglês, então confira antes de renomear.

**Assassinos:** use o nome da [tabela no fim deste guia](#nomes-dos-retratos). Exemplo: `wraith.png`.

## 2B. Com os scripts (todas de uma vez)

Você vai precisar do [Python 3](https://www.python.org/downloads/) e do código deste repositório
(botão **Code → Download ZIP** no GitHub; extraia em qualquer lugar). Os scripts não baixam nada:
só copiam, com o nome certo, as imagens de uma página que **você** salvou pelo navegador.

### Ícones dos perks

1. Abra <https://deadbydaylight.wiki.gg/wiki/Perks> no Firefox.
2. Role até o fim da página, para todas as imagens carregarem.
3. Aperte `Ctrl + S`, escolha o tipo **Página web completa** e salve. Ao lado do `.html` aparece uma
   pasta com o mesmo nome e final `_files`.
4. Abra um terminal na pasta do código e rode, trocando o caminho pelo da sua pasta `_files`:

   ```bash
   python3 tools/importar_icones.py "/caminho/da/pasta_files"
   ```

   No Windows, use `py` no lugar de `python3`.

O script mostra quantos ícones importou e quais ficaram faltando. Os que faltarem podem ser colocados
à mão.

### Retratos dos assassinos

1. Abra <https://deadbydaylight.com/game/characters/> no Firefox e deixe os personagens carregarem.
2. Salve como **Página web completa**, do mesmo jeito.
3. Rode:

   ```bash
   python3 tools/importar_retratos.py "/caminho/da/pasta_files"
   ```

Com o [ImageMagick](https://imagemagick.org/) instalado, os retratos são reduzidos para 128 px. Sem
ele, o script copia o arquivo original, que também funciona.

Esses sites podem mudar. Se um script não encontrar as imagens, use o caminho à mão.

## 3. Veja o resultado

Troque de página dentro do Névoa ou feche e abra o app. Não é preciso reinstalar, e as imagens
continuam lá quando você atualizar o Névoa.

## Problemas comuns

| O que acontece | O que conferir |
|---|---|
| Continuam aparecendo as iniciais | Nome do arquivo e pasta (`perks` ou `assassinos`) |
| O nome parece certo, mas não aparece | No Windows, ligue **Exibir → Extensões de nomes de arquivos**: pode estar como `nome.png.png` |
| O script diz que importou 0 | O caminho precisa ser o da pasta `_files`, não o do arquivo `.html` |
| Um perk novo está sem ícone | Salve a página da wiki de novo e rode o script outra vez |
| Quero voltar às iniciais | Apague os arquivos de `perks` e `assassinos` |

## Nomes dos retratos

| Assassino | Em inglês | Nome do arquivo (sem extensão) |
|---|---|---|
| O Animatrônico | The Animatronic | `animatronic` |
| A Artista | The Artist | `artist` |
| O Flagelo | The Blight | `blight` |
| O Canibal | The Cannibal | `cannibal` |
| O Cenobita | The Cenobite | `cenobite` |
| O Palhaço | The Clown | `clown` |
| O Senhor das Trevas | The Dark Lord | `darklord` |
| O Mercenário | The Deathslinger | `deathslinger` |
| O Demogorgon | The Demogorgon | `demogorgon` |
| O Médico | The Doctor | `doctor` |
| A Draga | The Dredge | `dredge` |
| O Carrasco | The Executioner | `executioner` |
| Número Um | The First | `first` |
| O Ghost Face | The Ghost Face | `ghostface` |
| Ghoul | The Ghoul | `ghoul` |
| O Cara Legal | The Good Guy | `goodguy` |
| A Bruxa | The Hag | `hag` |
| O Caipira | The Hillbilly | `hillbilly` |
| A Mestra da Matilha | The Houndmaster | `houndmaster` |
| A Caçadora | The Huntress | `huntress` |
| O Julgamento | The Judgment | `judgment` |
| O Cavaleiro | The Knight | `knight` |
| A Krasue | The Krasue | `krasue` |
| A Legião | The Legion | `legion` |
| O Lich | The Lich | `lich` |
| O Vilão | The Mastermind | `mastermind` |
| O Nemesis | The Nemesis | `nemesis` |
| O Pesadelo | The Nightmare | `nightmare` |
| A Enfermeira | The Nurse | `nurse` |
| O Oni | The Oni | `oni` |
| A Onryō | The Onryō | `onryo` |
| A Porca | The Pig | `pig` |
| A Praga | The Plague | `plague` |
| O Vulto | The Shape | `shape` |
| A Singularidade | The Singularity | `singularity` |
| Negociante de Crânios | The Skull Merchant | `skullmerchant` |
| O Matador | The Slasher | `slasher` |
| O Espírito | The Spirit | `spirit` |
| O Terrifier | The Terrifier | `terrifier` |
| O Caçador | The Trapper | `trapper` |
| O Trapaça | The Trickster | `trickster` |
| Os Gêmeos | The Twins | `twins` |
| Desconhecido | The Unknown | `unknown` |
| O Espectro | The Wraith | `wraith` |
| O Xenomorfo | The Xenomorph | `xenomorph` |
