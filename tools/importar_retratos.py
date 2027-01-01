#!/usr/bin/env python3
"""Importa os retratos dos assassinos de uma página salva pelo Firefox
(deadbydaylight.com → "All Characters Portraits", "Página web completa").

Uso: python3 tools/importar_retratos.py "<pasta>_files"
Procura arquivos K<nn>_The_<Nome>_*.png e grava
<dados do Névoa>/imagens/assassinos/<slug>.webp (128 px). Sem o ImageMagick (magick),
copia o PNG original. O slug é o usado em renderer/data/assassinos.js.
Passo a passo: docs/GUIA-DE-IMAGENS.md
"""
import re, shutil, subprocess, sys
from pathlib import Path

from pastas import pasta_imagens

# número do capítulo do assassino → slug (ver renderer/data/assassinos.js)
SLUGS = {
    1: 'trapper', 2: 'wraith', 3: 'hillbilly', 4: 'nurse', 5: 'hag', 6: 'shape', 7: 'doctor', 8: 'huntress',
    9: 'cannibal', 10: 'nightmare', 11: 'pig', 12: 'clown', 13: 'spirit', 14: 'legion', 15: 'plague',
    16: 'ghostface', 17: 'demogorgon', 18: 'oni', 19: 'deathslinger', 20: 'executioner', 21: 'blight',
    22: 'twins', 23: 'trickster', 24: 'nemesis', 25: 'cenobite', 26: 'artist', 27: 'onryo', 28: 'dredge',
    29: 'mastermind', 30: 'knight', 31: 'skullmerchant', 32: 'singularity', 33: 'xenomorph', 34: 'goodguy',
    35: 'unknown', 36: 'lich', 37: 'darklord', 38: 'houndmaster', 39: 'ghoul', 40: 'animatronic',
    41: 'krasue', 42: 'first', 43: 'slasher', 44: 'judgment', 45: 'terrifier',
}

def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    dst = pasta_imagens('assassinos')
    magick = shutil.which('magick')
    dst.mkdir(parents=True, exist_ok=True)
    feitos = set()
    for f in sorted(src.iterdir()):
        m = re.match(r'K(\d+)_.*\.png$', f.name)
        if not m or int(m.group(1)) not in SLUGS:
            continue
        slug = SLUGS[int(m.group(1))]
        if slug in feitos:
            continue
        for ext in ('.webp', '.png', '.jpg', '.jpeg'):   # não deixa duas versões do mesmo retrato
            (dst / f'{slug}{ext}').unlink(missing_ok=True)
        if magick:
            subprocess.run([magick, str(f), '-resize', '128x128', '-quality', '86', str(dst / f'{slug}.webp')], check=True)
        else:
            shutil.copyfile(f, dst / f'{slug}.png')
        feitos.add(slug)
    faltam = sorted(set(SLUGS.values()) - feitos)
    print(f'{len(feitos)} retratos importados em {dst}')
    if faltam:
        print('Sem retrato (a interface mostra as iniciais):', ', '.join(faltam))

if __name__ == '__main__':
    main()
