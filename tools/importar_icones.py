#!/usr/bin/env python3
"""Importa ícones de perks de uma página da wiki salva no navegador ("Página web completa").

Uso: python3 tools/importar_icones.py "<pasta _files salva>"
Copia para <dados do Névoa>/imagens/perks/<icone>.webp ou .png (nome igual ao campo `icone`
de data/perks.js), escolhendo a maior resolução disponível e ignorando variantes antigas.
Passo a passo: docs/GUIA-DE-IMAGENS.md
"""
import json, re, sys, shutil, difflib
from pathlib import Path

from pastas import pasta_imagens

ROOT = Path(__file__).resolve().parent.parent
OUT = pasta_imagens('perks')
SKIP = ('_old', '_originalicon', '_nolicense')


def key(s):
    """Só letras/dígitos, minúsculo, sem prefixo de ícone."""
    s = re.sub(r'^(?:t_ui_|t_)?icons?perks_', '', s, flags=re.I)
    return re.sub(r'[^a-z0-9]', '', s.lower().replace('&', 'and'))


def main(src):
    src = Path(src)
    perks = json.loads(re.search(r'window\.DBD\.perks = (\{.*\});', (ROOT / 'renderer/data/perks.js').read_text(encoding='utf-8'), re.S).group(1))
    # nome normalizado -> lista de (prioridade, tamanho, arquivo)
    files = {}
    for f in src.iterdir():
        m = re.match(r'^(?:(\d+)px-)?(?:t_ui_|t_)?icons?perks_(.+?)(?:_mdi6)?\.(webp|png)$', f.name, re.I)
        if not m:
            continue
        size = int(m.group(1)) if m.group(1) else 10_000  # sem prefixo = original
        name = m.group(2).lower()
        variant = 1 if name.endswith(SKIP) else 0
        for suf in SKIP:
            if name.endswith(suf):
                name = name[: -len(suf)]
        files.setdefault(key(name), []).append((variant, -size, f))

    OUT.mkdir(parents=True, exist_ok=True)
    ok, missing = 0, []
    for pid, p in perks.items():
        # 1º nome em inglês (padrão da wiki), 2º nome do arquivo do jogo, 3º aproximado
        tries = [key(p['nomeEn']), key(p['icone'] or '')]
        tries += difflib.get_close_matches(tries[0], files.keys(), n=1, cutoff=0.88)
        cands = next((files[t] for t in tries if t in files), [])
        cands = sorted(cands, key=lambda t: (t[0], t[1]))
        if not cands:
            missing.append(f"{p['nome']} ({p['nomeEn']}) — {p['icone']}")
            continue
        origem = cands[0][2]
        for ext in ('.webp', '.png', '.jpg', '.jpeg'):   # não deixa duas versões do mesmo ícone
            (OUT / f"{p['icone']}{ext}").unlink(missing_ok=True)
        shutil.copyfile(origem, OUT / f"{p['icone']}{origem.suffix.lower()}")
        ok += 1
    print(f'{ok}/{len(perks)} ícones importados para {OUT}')
    if missing:
        print(f'Sem ícone ({len(missing)}):')
        print('\n'.join('  - ' + m for m in missing))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
