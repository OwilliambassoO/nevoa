"""Onde o Névoa guarda os dados do usuário (a mesma pasta de main/imagens.js)."""
import os, sys
from pathlib import Path

# o console do Windows pode não ser UTF-8
for saida in (sys.stdout, sys.stderr):
    if hasattr(saida, 'reconfigure'):
        saida.reconfigure(encoding='utf-8', errors='replace')


def pasta_imagens(tipo):
    """tipo: 'perks' ou 'assassinos'."""
    if os.environ.get('NEVOA_DATA'):
        dados = Path(os.environ['NEVOA_DATA'])
    elif sys.platform == 'win32':
        dados = Path(os.environ.get('APPDATA') or Path.home() / 'AppData' / 'Roaming') / 'Névoa'
    else:
        dados = Path(os.environ.get('XDG_CONFIG_HOME') or Path.home() / '.config') / 'Névoa'
    return dados / 'imagens' / tipo
