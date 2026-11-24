# Ícones de status (buff/debuff) das relíquias – Nightreign

Origem do mapeamento: `AttachEffectParam.statusIconId` do seu `regulation.bin` (App 1.03.2 / Regulation 1.03.4).
Origem das imagens: banco de ícones do er-save-manager (MIT), extraído do jogo. 128×128 PNG.

## Arquivos
- `effect_to_status_icon.json`: **effectId** (o ID que o save guarda em cada linha da relíquia, inclusive maldições) →
  `{iconId, slug, name, debuff, hasImage, file}`
- `status_icons_index.json`: **iconId** → `{file, effectCount, examples}` (quais efeitos usam aquele ícone)
- `icons/<iconId>.png`: as imagens
- `preview.png`: folha com todos os ícones e um efeito de exemplo

## Como associar
```python
icone = mapa[str(effect_id)]["file"]   # ex.: "icons/20206.png"
```
O `effect_id` vem do registro de 80 bytes da relíquia: efeitos em +0x10/+0x14/+0x18, maldições em +0x38/+0x3C/+0x40 (-1 = vazio).

## Observações
- São ícones de **categoria**, não um por efeito: 922 efeitos usam 64 ícones. Ex.: 20206 (espada ↑) cobre 206 efeitos de ataque.
- Seta ↑ = buff, seta ↓ = debuff; `debuff` no JSON vem do próprio jogo (`isDebuff`).
- 29 dos 64 ícones não têm imagem (`hasImage: false`). São passivas de arma e variantes
  (resistências, "Add Fire to Weapon", versões 22xxx). Nenhum aparece nas 404 relíquias do save testado.
  Extrair esses direto do jogo exige descompressão Oodle dos `data*.bdt`.
