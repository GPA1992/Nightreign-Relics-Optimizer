"""Gera data/relic_icons.json: id do item da relíquia -> id do ícone (EquipParamAntique.iconId).

Uso: python scripts/export_icons.py "<pasta do jogo>\\Game\\regulation.bin"
Só precisa rodar de novo se um patch adicionar relíquias novas.
Os PNGs ficam em nr-opt/public/relics/<iconId>.png.
"""
import json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import regulation

ROOT = Path(__file__).parent.parent
P = regulation.load(sys.argv[1], ROOT / "data" / "paramdefs", ["EquipParamAntique"], version=10340000)
icons = {str(i): row["iconId"] for i, row in sorted(P["EquipParamAntique"].items()) if row.get("iconId", 0) > 0}
json.dump(icons, open(ROOT / "data" / "relic_icons.json", "w"), separators=(",", ":"))
print(f"{len(icons)} relíquias -> data/relic_icons.json")
