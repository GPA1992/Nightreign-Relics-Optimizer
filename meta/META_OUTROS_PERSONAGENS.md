# Meta de relíquias: Guardian, Duchess, Revenant, Recluse, Executor, Scholar e Undertaker

Pesquisa de 24/11/2026 · App 1.03.2 · Regulation 1.03.4 · DLC The Forsaken Hollows
Arquivo de dados: `meta_outros_personagens.json`, no mesmo formato de `meta_wylder_raider_ironeye.json`. Juntos, os dois cobrem os 10 Nightfarers.

---

## 1. Como integrar

É igual ao arquivo anterior:
- `personagens.<nome>.builds[]` usa o formato de preset do `meta.json`. Em `modos`, `normal` e `deep` dizem em qual modo o build vale.
- `pesosStatus` dá um peso de 0 a 10 por efeito, para pontuar qualquer combinação.
- `efeitos.<slug>.variantes[]` traz os números reais de cada efeito, por `effectId`.

**Novidade: `maldicoesAceitasPersonagem`.** São as maldições que um personagem tolera. Por exemplo, as relíquias próprias do Guardian que reduzem Vigor: o HP dele é alto o bastante para aceitá-las.

**Maldições globais** (`ok_varias`, `ok_uma`, `evitar`) são as mesmas do primeiro arquivo e vêm repetidas aqui.

---

## 2. Regra que vale para quase todos

**"Defeating Enemies Fills More of the Art Gauge"** (versão normal ou +1) aparece no núcleo de Profundeza de quase todo personagem no guia do Cider. O guia trata esse efeito como "obrigatório" na Profundeza. As únicas exceções são o Guardian, que usa a versão por bloqueio, e a Recluse, que pode abrir mão dele.

---

## 3. Por personagem

### Guardian (Guardião)
| Build | Modo | Núcleo |
|---|---|---|
| **Aegis** (meta) | normal + deep | Normais: ondas de choque no bloqueio, cura aliados com a Arte ativa, duração da skill. Profundos: Art gauge por bloqueio (obrigatório se você tanka), Partial HP +1/+2, Stamina Recovery |
| **Guard Counter** (Steam D5) | normal + deep | Guard Counter +2 (+29% no jogo) e por HP atual, Affinity Negation +2 (só profunda), Night Invader e Evergaol (só normais) |
| **Whirlwind de suporte** | deep | Duração da skill, aggro no bloqueio, negação para aliados, Força/Destreza com Vigor reduzido |

### Duchess (Duquesa)
| Build | Modo | Núcleo |
|---|---|---|
| **Restage** (meta) | normal + deep | Invulnerabilidade breve na skill, Art gauge, skill da arma trocada por Hoarfrost Stomp/Blood Blade, FP por Sorcerer's Rise |
| **Miasma + Balancers** | normal + deep | Night of the Miasma (frost no punhal e ocultação), duas Balancers + Character Skill Attack, Affinity +2 nas profundas |
| **Dagger CDR** | normal + deep | Night Invader, Cooldown +3, reprise da corrente de adagas, 3+ adagas equipadas (+20% no jogo) |

### Revenant (Revenã)
**Alvo:** ~760 de HP no nível 15. Para aguentar um golpe de 2000 com uma "Damage Negation at Full HP", são necessários cerca de +9 a 11 de Vigor.

| Build | Modo | Núcleo |
|---|---|---|
| **Ghostflame** (meta) | normal + deep | Explosão de ghostflame na ult (o Cider usa em ~95% das partidas), encantamento inicial (Beast Claw/Lightning Spear/O Flame), Art gauge, Dark Night of the Fathom para HP |
| **Família + encantamento** | normal + deep | "Strengthens family and allies" é o efeito mais essencial; empilhe um único tipo de encantamento (ex.: Beast Claw + Improved Bestial) |

### Recluse (Reclusa)
| Build | Modo | Núcleo |
|---|---|---|
| **Ult com HP** (meta) | normal + deep | Ult dá +50% de HP máximo, por 30s e até levar um golpe ("obrigatório na Profundeza"); Art gauge 0/+1 |
| **Night Comet / Crystalian / Carian** | normal + deep | Um tipo de feitiço "Improved X" (+12%) + Sorceries +2 + Affinity +2 + Magic Attack +4 |
| **Tanque** (pouca evidência) | deep | HP máximo, regeneração e negação |

Na Profundeza, prefira Night Invader a Evergaol: o loot é melhor, você não pega a dupla Godskin e a rota sai mais barata.

### Executor
O Cider chama a ult dele de a melhor do jogo.

| Build | Modo | Núcleo |
|---|---|---|
| **Prioridades de Profundeza** (guia Steam) | normal + deep | Evergaol e Night Invader > Roaring cura com a Arte ativa > Partial HP > Physical Attack +3/+4 > ataque contra alvo congelado > stamina > FP > Stonesword Key |
| **Will of Balance** (Cider) | normal + deep | Balancer vermelha nos normais; Art gauge e Partial HP nos profundos; Rivers of Blood + Successive Attacks Negate Damage |
| **Arcano com 3 status / Blood Blade** | normal + deep | Night of the Wise (veneno) + Night of the Miasma (frost) sobre um katana que já sangra |

### Scholar (Erudito, da expansão)
| Build | Modo | Núcleo |
|---|---|---|
| **Communion** (meta) | normal + deep | "Items confer effect to all nearby allies" (obrigatório), dano contínuo nos alvos ligados pela ult, Art gauge, Will of Balance, relíquia profunda de Fortitude/Destreza (+6 Fortitude e +40 Destreza, −4 Int e −20 Arcano) |
| **Potes** | normal + deep | Potes desde o início, Improved Throwing Pots (+20% no jogo), Items confer |

### Undertaker (Coveira, da expansão)
| Build | Modo | Núcleo |
|---|---|---|
| **Hex / Trance** (meta) | normal + deep | A ult aumenta o ataque; "Executing Art readies Character Skill" (relíquia profunda, uma das melhores); Art gauge; Partial HP; bônus no golpe final de corrente (+16% por 20s no jogo) |
| **Loop de ult** | normal | Recarga da skill, Ultimate Art Auto Charge e bônus de ataque próprios |
| **Fé ou Destreza** | deep | Relíquias profundas que trocam atributos (Mente/Fé, ou Destreza com Vigor/Fé reduzidos) |

No modo normal, Partial HP é o efeito mais recomendado para ela. Na Profundeza vale menos, porque alguns inimigos matam de um golpe mesmo com negação.

---

## 4. No seu inventário (teste com o otimizador)

Todos os 19 builds rodaram no seu save. Os que você já consegue montar por completo na Profundeza:

| Personagem | Build | Cálice |
|---|---|---|
| Duchess | Restage | Duchess' Goblet |
| Duchess | Miasma + Balancers | Duchess' Urn |
| Duchess | Dagger CDR | Duchess' Goblet |
| Recluse | Ult com HP | Recluse's Urn |
| Recluse | Night Comet | Recluse's Urn |
| Executor | Prioridades de Profundeza | Executor's Urn |
| Executor | Arcano com 3 status | Executor's Goblet |
| Guardian | Aegis | Soot-Covered Guardian's Urn |
| Guardian | Guard Counter | Guardian's Urn |

Os mais incompletos são o Undertaker com Fé/Destreza e a Recluse tanque.

---

## 5. Lacunas

- **Reddit:** não estava acessível. As fontes da comunidade são Steam, guias, wikis e artigos.
- **Scholar e Undertaker:** têm menos material sobre a Profundeza.
- **Guia do Executor:** foi removido da Steam e pode estar desatualizado.
- **Recluse tanque:** vem de uma fonte fraca.
- **Efeitos de personagem:** muitos não têm número simples nos dados do jogo e aparecem como "efeito especial".
- **Pesos 0–10:** são uma síntese das fontes, não valores oficiais.

## 6. Fontes
- Cider — Nightreign Guide (+DLC): https://sites.google.com/view/nightreign-guide-9999/
- Steam — Tips on Guardian Depth 5: https://steamcommunity.com/app/2622380/discussions/0/659341490665846360/
- Fextralife — Builds: https://eldenringnightreign.wiki.fextralife.com/Builds
- Steam — Duchess para Deep of Night: https://steamcommunity.com/app/2622380/discussions/0/685243980153147988/
- Steam — Relic God Roll Best builds: https://steamcommunity.com/app/2622380/discussions/0/603041689184276820/
- Steam Guide — Executor's Best Relic Effects for DoN (removido): https://steamcommunity.com/sharedfiles/filedetails/?id=3616955828
- Steam — Executor in deep of night: https://steamcommunity.com/app/2622380/discussions/0/804592995637891662/
- Steam — Executors in Deep of night: https://steamcommunity.com/app/2622380/discussions/0/603042706209702714/
- PC Gamer — Executor com todos os status: https://tech.yahoo.com/gaming/articles/tried-oops-status-effects-executor-112834055.html
- Fextralife — Executor: https://eldenringnightreign.wiki.fextralife.com/Executor
- Steam Guide — The Huge Recluse Guide: https://steamcommunity.com/sharedfiles/filedetails/?id=3530117501
- MTMMO — Recluse para Deep of Night: https://www.mtmmo.com/news/2154--best-deep-of-night-build-in-elden-ring-nightreign
- Steam — Relíquias meta para Revenant: https://steamcommunity.com/app/2622380/discussions/0/686367559407350638/
- Fextralife — Undertaker Guide: https://fextralife.com/elden-ring-nightreign-undertaker-guide/
- AOEAH — Undertaker: https://www.aoeah.com/news/4233--elden-ring-nightreign-undertaker-abilities-skills-stats-weapon--builds-forsaken-hollows
- Deltia's Gaming — Undertaker para Deep of Night: https://deltiasgaming.com/elden-ring-nightreign-best-undertaker-build-for-deep-of-night/
- VULKK — Scholar Build Guide: https://vulkk.com/2026/02/02/elden-ring-nightreign-scholar-build-guide-and-tips/
- Game8 — Scholar: https://game8.co/games/Elden-Ring-Nightreign/archives/569158
- AOEAH — Scholar: https://www.aoeah.com/news/4239--elden-ring-nightreign-scholar-stats-abilities-relic-weapon--build-guide
- HogChampTV/nightreign-relic-optimizer: https://github.com/HogChampTV/nightreign-relic-optimizer
