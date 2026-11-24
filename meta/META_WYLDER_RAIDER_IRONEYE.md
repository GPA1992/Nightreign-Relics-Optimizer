# Meta de relíquias: Wylder (Selvagem), Raider (Corsário) e Ironeye (Olho de Ferro)

Pesquisa de 24/11/2026 · App 1.03.2 · Regulation 1.03.4 · DLC The Forsaken Hollows

Arquivo de dados: `meta_wylder_raider_ironeye.json`. Os números de cada efeito saíram do `regulation.bin` local, não de wiki.

---

## 1. Como integrar

| Bloco do JSON | O que é | Como usar |
|---|---|---|
| `personagens.<nome>.builds[]` | Builds de meta e variações | Mesmo formato de `meta.json` (`id, name, description, nightfarers, cursePenalty, goals`). `modos` = `normal`, `deep` ou ambos. `max: 0` = proibido. |
| `personagens.<nome>.pesosStatus` | Peso 0–10 de cada efeito para o personagem | Para pontuar **qualquer** combinação, não só os builds: `score = Σ peso × fatorMagnitude − custoMaldições`. |
| `efeitos.<slug>.variantes[]` | Valores reais por `effectId` | `danoPct`, `hpMaxPct`, `danoRecebidoPct_*`, `vigor` para escalar pelo tamanho do bônus. Use o `effectId` exato da relíquia. |
| `maldicoes` | `ok_varias` / `ok_uma` / `evitar` + `excecoesPorBuild` | Custo das maldições; o build Dregs libera as de acúmulo de podridão/veneno. |
| `relicsUnicas` | Nome → `itemId` | Para destacar relíquias-chave (`relicsChave` de cada build). |
| `fontes`, `lacunas` | Rastreabilidade | Cada build lista `fontes` por id. |

O script que gera o JSON (`build_meta_research.py`) valida todos os 93 slugs contra `game-data.json` e falha se algum não existir.

---

## 2. Números que importam (lidos do jogo)

| Efeito | Valor no jogo |
|---|---|
| Attack power up after defeating a Night Invader | +7% em todo tipo de dano, por invasor (multiplicativo) |
| Attack power… each Evergaol prisoner | +5% em todo tipo de dano, por prisioneiro |
| Improved Melee Attack Power | +6% (wikis dizem 5%) |
| Improved Skill Attack Power | +15% |
| Improved Charge Attacks / Jump Attacks | +12/16/19% · +12/14/17% (por versão) |
| Improved Ranged Weapon Attacks / Bow Attack Power | +7/10/14% · +6% |
| Physical Attack Up · +1 · +2 · +3 · +4 | +4% · 5% · 6% · 10,5% · 12% físico |
| Attack Up vs envenenado/podre · +1 · +2 | +10% · +16% · +20% |
| Taking attacks improves attack power | +15% por 10s |
| Successive Attacks Negate Damage | −38% de dano recebido por 30s |
| Improved Damage Negation at Full HP | −30% / −32% de dano recebido |
| Taking Damage Boosts Damage Negation | −21% de dano recebido por 10s |
| Increased Maximum HP | +7% / +10% / +12% (por versão) |
| Partial HP Restoration +1 / +2 | +25% / +35% de HP recuperado ao revidar |
| Rot in Vicinity Causes Continuous HP Recovery (Dregs) | 15 HP a cada 1,3s por 15s |
| Attacks Inflict Rot when Damage is Taken (Dregs) | +25 de acúmulo de podridão por 12s |

---

## 3. Raider (Corsário)

**Alvo:** 1600–1700 de HP na Profundeza 5 (~1200 base no nível 15). Cerca de +40% de dano vindo de relíquias já basta em D4–5.

| Build | Modo | Ideia | Relíquias-chave |
|---|---|---|---|
| **Vigor Tank** (meta) | normal + deep | HP máximo, debuff de ataque na skill (−13%), cura ao revidar | Dark Night of the Fathom |
| **Balancers / Jump L2** (DLC) | normal + deep | As duas relíquias dos Balancers: ataque melee + skill, spam de Jumping L2 | Will of Balance, Will of the Balancers |
| **Night of Dregs / Podridão** (DLC) | normal + deep | Toma hit de propósito: podridão na arma, cura na podridão, ataque sobe com as barras de status | The Night of Dregs, Torn Braided Cord |
| **Fist / Stance** | normal + deep | Punhos pela mobilidade; quebrar postura vale mais que dano | — |

- **Negação física** é contestada no Raider: em D4+ os golpes tiram o HP máximo de uma vez, então ela tem peso baixo (3).
- **Build Dregs**: as maldições de acúmulo de podridão/veneno viram sinergia (exceção em `maldicoes`). É a variação com menos guias escritos.

## 4. Wylder (Selvagem)

**Alvo:** ~1120 de HP no nível 15. O Cider fez uma sequência de 70 vitórias com 1355.

| Build | Modo | Ideia | Relíquias-chave |
|---|---|---|---|
| **Claw Bleed** (meta) | deep | Gancho que sangra, Arte Suprema sempre cheia, cura ao revidar | Wylder's Earring, Will of Balance |
| **Will of Balance** (meta) | normal | +1 uso de skill, Balancer vermelha, fogo ao ativar a Arte | Will of Balance |
| **Hoarfrost + Greatsword** | normal + deep | Ciclo congelar → fogo → congelar | Slate Whetstone |

- **Will of Balance (vermelha) vs. Will of the Balancers (azul):** na Steam, a vermelha (anula golpes com negação reduzida) é considerada bem mais forte que a azul (FP contínuo).
- **Negação:** "Successive Attacks Negate Damage" ativa fácil com 2 ganchos.

## 5. Ironeye (Olho de Ferro)

| Build | Modo | Ideia | Relíquias-chave |
|---|---|---|---|
| **Poison Mark** (meta) | deep | Marca aplica e explode veneno; a Arte também envenena (300) | Cracked Sealing Wax, Night of the Wise |
| **Mark uptime** (meta) | normal | +1 skill, recarga, Evergaol, arco inicial com veneno | Cracked Sealing Wax, Edge of Order |
| **Edge of Order / sagrado** | normal | Arco inicial sagrado + contra-ataque perfurante | Edge of Order |
| **Melee Katana + Balancers** (DLC) | normal + deep | Katana corpo a corpo, duas Balancers, Physical +4 | Balancers |

- **"Heavy Poison on Poisoned Enemies"** é chamado de obrigatório por jogadores de D4–5.
- **Attack Up vs envenenado:** tiers diferentes (+0/+1/+2) somam entre si.

---

## 6. Maldições (resumo)

- **Pode repetir:** menos negação ao beber frasco; atributos −3/−3; acúmulo de veneno/podridão ao tomar dano.
- **No máximo uma:** frasco cura menos; −8,5% de ataque abaixo de 85% HP; All Resistances Down (−80). O HogChamp considera essa última "run-killing".
- **Evitar:** Reduced Vigor and Arcane (−60 HP); Ultimate Art Charging Impaired; acúmulo de status abaixo de HP máximo; −10% runas; Continuous HP Loss; Near Death Reduces Max HP; as duas maldições de esquiva.

## 7. Lacunas honestas

- **Reddit** não foi alcançável pelas ferramentas de busca. A voz da comunidade aqui vem da Steam, de guias e de wikis.
- **Raider + Dregs** foi montado a partir dos efeitos da relíquia e da nota de sinergia do HogChamp, não de um guia dedicado.
- **"Taking Damage Boosts Damage Negation"**: o Cider põe como prioridade extrema, mas o HogChamp nunca viu esse efeito numa relíquia real.
- **Night Invader**: o Cider fala em 'linhas empilháveis de +7%' (4 ≈ +31%), mas o `game-data.json` marca o efeito como não empilhável consigo. Pode ser +7% por invasor derrotado e não por linha repetida; vale testar antes de pontuar cópias.
- **Pesos 0–10** são síntese minha das fontes, não um número oficial. Ajuste conforme o seu estilo.

## 8. Fontes

- Cider — *Nightreign Guide (+DLC)*: https://sites.google.com/view/nightreign-guide-9999/
- Steam — Raider DoN relics: https://steamcommunity.com/app/2622380/discussions/0/603042108906064761/
- Steam — Best relics for DoN (Wylder/Ironeye): https://steamcommunity.com/app/2622380/discussions/0/690868226470554105/
- Steam — Wylder in DoN: https://steamcommunity.com/app/2622380/discussions/0/603043375716846240/
- Steam — Optimized Ironeye: https://steamcommunity.com/app/2622380/discussions/0/766311475521270774/
- Steam — Advice on Wylder and Ironeye: https://steamcommunity.com/app/2622380/discussions/0/686367227806624027/
- Steam — Rate my Relic Loadouts: https://steamcommunity.com/app/2622380/discussions/0/586183940257350606/
- Steam — Tips on Guardian Depth 5: https://steamcommunity.com/app/2622380/discussions/0/659341490665846360/
- Steam — Which Depth Relics to Keep and Sell: https://steamcommunity.com/app/2622380/discussions/0/572641938359119908/
- Steam — Overpowered Ironeye guide: https://steamcommunity.com/app/2622380/discussions/0/594028416743844996/
- togame.io — Ironeye best relic and weapon: https://togame.io/a/elden-ring-nightreign-ironeye-best-relic-weapon/
- Deltia's Gaming — Raider for Everdark Balancers / Balancers relic: https://deltiasgaming.com/elden-ring-nightreign-best-raider-build-for-everdark-balancers/
- Fextralife — The Night of Dregs / The Will of Balance: https://eldenringnightreign.wiki.fextralife.com/The_Night_of_Dregs
- Game8 — Ironeye build / Best builds: https://game8.co/games/Elden-Ring-Nightreign/archives/522668
- HogChampTV/nightreign-relic-optimizer: https://github.com/HogChampTV/nightreign-relic-optimizer
