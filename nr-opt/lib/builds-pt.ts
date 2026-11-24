/**
 * Textos das builds em PT-BR, por id de build.
 * O meta antigo (data/meta.json) veio em inglês; a pesquisa nova (meta/meta_*.json) veio em português
 * mas com termos do jogo em inglês. Aqui fica tudo em português.
 * Build nova sem entrada aqui mostra o texto original.
 */
export type BuildText = { name: string; tagline: string; description: string }

export const BUILD_PT: Record<string, BuildText> = {
  /* ---------- meta antigo: uma build assinatura por personagem ---------- */
  "guardian-aegis": {
    name: "Guardião · Égide",
    tagline: "Bloqueia tudo: Arte ao defender, contra-ataques de guarda, redução de dano de afinidade",
    description:
      "O consenso para o Guardião na Profundeza 5: medidor de Arte ao bloquear (obrigatório), contra-ataques de guarda empilhados e redução de dano de afinidade. O escudo dele já bloqueia 100% do dano físico, então a redução de dano elemental é o atributo defensivo que importa. Ondas de choque com a habilidade ativa é o melhor efeito próprio dele; cura de aliados e atrair inimigos seguram as partidas em grupo.",
  },
  "wylder-clawshot": {
    name: "Selvagem · Gancho",
    tagline: "Hemorragia no gancho, Gancho duplo, limpeza de área com a Arte",
    description:
      "O consenso para o Selvagem na Profundeza 5: Habilidade do Personagem causa Hemorragia (a escolha nº 1 dele em relíquia profunda; uma vitória solo em P5 usou isso com espada grande de sangramento), +1 uso da Habilidade do Personagem (obrigatório), medidor de Arte ao matar (o único efeito obrigatório na Profundeza), cura ao revidar e o subestimado fogo da Arte Suprema, que limpa acampamentos e enche as barras de reviver. Bloqueia a maldição que prejudica a carga da Arte e a de Vitalidade/Arcano, duplamente ruim para o Selvagem.",
  },
  "ironeye-venom-mark": {
    name: "Olho-de-Ferro · Marca Venenosa",
    tagline: "Marca com Veneno arrasadora e Arte Suprema sem parar",
    description:
      "O núcleo de consenso do Olho-de-Ferro na Profundeza: Habilidade do Personagem causa dano alto de Veneno em inimigos envenenados (nº 1 mesmo depois de dois nerfs), medidor de Arte ao matar ('se você não usa isso no Olho-de-Ferro, eu te odeio', guia da comunidade), a Arte carregada com 300 de Veneno, +1 uso da habilidade e efeitos que habilitam o veneno. A cura ao revidar não ativa com flechas, então a sustentação vem da cura ao atacar com arco.",
  },
  "duchess-restage": {
    name: "Duquesa · Reencenação",
    tagline: "Adaga sempre ativa, abertura com Congelamento, Reencenação com invulnerabilidade",
    description:
      "Montada em volta de manter a Reencenação ativa: recarga da habilidade reduzida (vale mais que +10% de poder da habilidade), invulnerabilidade breve com a habilidade (nível 1 em todas as fontes que avaliam), poder de ataque de adaga, stamina ao acertar para fechar sequências em postura de poder, abertura com Congelamento pelo Pisão de Geada e sustentação de FP. Maldições que punem a esquiva ficam de fora: são as piores escolhas num personagem de esquiva.",
  },
  "raider-bulwark-breaker": {
    name: "Corsário · Quebra-Baluarte",
    tagline: "Tanque de Vitalidade: ~1.700 de HP, debuff da Retaliação, dano de postura",
    description:
      "O plano para o Corsário na Profundeza 5: é o único personagem em que empilhar Vitalidade continua certo depois da Profundeza 4 (meta de ~1.700 de HP), com redução de dano ao atacar, o debuff de ataque inimigo da Retaliação, poder de ataque ao receber golpes, cura ao revidar e quebra de postura — um dos dois atributos que a Steam aponta como mais importantes nele. Ataque por Prisão Eterna fica de fora (ponto de interesse fraco na Profundeza).",
  },
  "revenant-immortal-march": {
    name: "Revenant · Marcha Imortal",
    tagline: "Artes Supremas de chama fantasma, FP máximo acumulando sem fim, poder de encantamento",
    description:
      "Medidor de Arte ao matar faz a Marcha Imortal girar (reviver + janelas de imortalidade), explosão de chama fantasma na Arte Suprema (usada em ~95% das partidas do guia da comunidade), o efeito profundo dela que acumula FP máximo para sempre (+51% no total), FP da Torre do Feiticeiro e a troca do encantamento inicial para tirar a sorte da equação. Buffs de aliados e o efeito de gastar HP para cura total seguram partidas em trio. Maldições de carga da Arte ficam de fora: elas atrapalham direto a Arte de reviver.",
  },
  "recluse-arcanum": {
    name: "Reclusa · Arcano",
    tagline: "Feitiçarias que se multiplicam e a Arte Suprema de HP máximo",
    description:
      "Empilha os bônus de escola de feitiçaria (12% cada, multiplicativos — as famosas builds de ~5,3×) com Ataque mágico aumentado e Poder de ataque de afinidade, ancorados em Ativar a Arte Suprema aumenta o HP máximo ('absolutamente obrigatório': +50% de HP até levar um golpe) e medidor de Arte ao matar. Terra Magica e o buff de ataque com autossangramento elevam o dano; ela é a conjuradora que menos precisa de relíquias de FP. Maldições de esquiva ficam de fora: a esquiva dela tem a pior invulnerabilidade.",
  },
  "scholar-communion": {
    name: "Scholar · Comunhão",
    tagline: "Arte Suprema sempre ativa, buffs de item compartilhados, fortalece o time",
    description:
      "Medidor de Arte ao matar é 'extremamente quebrado' no Scholar (a Comunhão limpa acampamentos e cura pelos fios), dano contínuo nos alvos ligados e Itens aplicam o efeito em todos os aliados próximos — o efeito de suporte que define ele (divide Caranguejo Cozido, Carne Exaltada e afins com o time). A relíquia profunda de Fortitude +6 / Destreza +40 entra como a famosa virada para corpo a corpo.",
  },
  "executor-cursed-sword": {
    name: "Executor · Espada Amaldiçoada",
    tagline: "Ataque escalando para sempre, sustento com Rugido, abertura com status de Arcano",
    description:
      "Direto do guia dedicado à Profundeza, reajustado para a rota que as pessoas fazem de verdade: ataque por Invasor da Noite vem primeiro (invasões são quase garantidas depois da Profundeza 2) e ataque por Prisão Eterna vira um bônus só se aparecer — o guia chama os dois de 'essenciais', mas a maioria pula as Prisões Eternas por serem um desvio que rende menos. Rugir restaura HP com a Arte ativa (o 'divisor de águas' em grupo), cura ao revidar, Ataque físico aumentado empilhado, um ataque aumentado condicional a status para builds de congelamento/arcano e stamina para atacar sem parar de perto. A Chave de Espada de Pedra decide sua rota de abertura.",
  },
  "undertaker-hex-engine": {
    name: "Sepultadora · Motor de Maldição",
    tagline: "Ciclo de Arte Suprema: janelas de Maldição, Transe instantâneo, acúmulo corpo a corpo",
    description:
      "A build de consenso para P5: medidor de Arte ao matar alimenta a Maldição Repulsiva (+14% de ataque em janelas e a Arte Suprema desequilibra), Usar a Arte recarrega o Transe na hora, com acúmulo de ataque corpo a corpo e de habilidade no estilo dos Equilibradores e cura ao revidar. Builds que prejudicam a carga da Arte ficam de fora: o ciclo dela inteiro depende do medidor.",
  },

  /* ---------- meta antigo: builds genéricas ---------- */
  "depths-core": {
    name: "Núcleo da Profundeza",
    tagline: "O pacote essencial de escala para a Profundeza da Noite",
    description:
      "Ataque por Invasor da Noite é o escalonamento confiável: +7% por invasor, multiplicativo (4 acúmulos ≈ +31%), e partidas na Profundeza 3–5 quase garantem 1–2 acampamentos invadidos (2–4 invasores) na rota. Mais cura ao revidar, Ataque físico aumentado empilhado e redução de dano. Ataque por Prisão Eterna fica só como bônus de baixa prioridade: rende menos por acúmulo (+5%) e as Prisões Eternas são o ponto de interesse de 'pior custo-benefício' para a comunidade.",
  },
  "negation-wall": {
    name: "Muralha de Redução",
    tagline: "Redução de dano de nível S e armadura contra derrubada",
    description:
      "Redução de dano físico e de afinidade empilhadas (as duas de nível S), o efeito de equilíbrio/redução ao ser derrubado (com peso alto), HP máximo por marcos e recuperação passiva, para que os picos de dano da Profundeza não te apaguem.",
  },
  "crit-stagger": {
    name: "Crítico e Desequilíbrio",
    tagline: "Críticos, dano de postura, explosão na abertura",
    description:
      "Críticos aprimorados +1 (~23% de dano crítico, a melhor escolha ofensiva universal), Ataque físico aumentado empilhado, explosão no Primeiro ataque normal aprimorado e quebra de postura para abrir os chefes.",
  },
  "status-storm": {
    name: "Tempestade de Status",
    tagline: "Abertura com Hemorragia/Congelamento e dano extra contra afetados",
    description:
      "Arma inicial com status, ataques que acumulam status e uma cópia de ataque aumentado contra afetados por status — o conselho do guia: uma basta, Ataque físico aumentado vem antes.",
  },
  spellblade: {
    name: "Lâmina Arcana",
    tagline: "Potência de feitiço, dano de afinidade, economia de FP",
    description:
      "Bônus de escola de feitiço (encantamentos ou uma escola de feitiçaria) com Poder de ataque de afinidade empilhado e Consumo de FP reduzido — a escolha do guia para ter, na prática, mais FP — em vez de FP máximo puro.",
  },
  "art-engine": {
    name: "Motor de Arte",
    tagline: "Arte Suprema sempre pronta com abates, críticos e defesas",
    description:
      "Os três carregadores de medidor de Arte de nível S — ao matar, no crítico e ao defender — mais a carga automática, para a Arte Suprema estar pronta para todo inimigo forte. Builds com maldições de carga da Arte ficam de fora.",
  },
  "guard-counter": {
    name: "Contra-Ataque de Guarda",
    tagline: "Jogo de escudo: contra-ataques de guarda, desvios, Arte ao bloquear",
    description:
      "Contra-ataques de guarda aprimorados (+1/+2 empilham e estão no topo da lista da Profundeza), carga da Arte ao bloquear e HP de volta ao defender com sucesso.",
  },
  "expedition-tycoon": {
    name: "Magnata da Expedição",
    tagline: "Runas e rota: passe a noite em nível mais alto",
    description:
      "Mais runas é uma escolha universal de nível S: duas cópias quase garantem o nível 15. Bônus de marcos e uma Chave de Espada de Pedra decidem sua rota desde o primeiro minuto.",
  },
  "trio-anchor": {
    name: "Âncora do Trio",
    tagline: "Suporte em grupo: frascos, itens e auras compartilhados",
    description:
      "Frasco também cura aliados e Itens aplicam o efeito em todos os aliados próximos são dois dos efeitos de time com mais peso. Junte mais runas para o grupo e auras de HP baixo para carregar partidas em trio.",
  },

  /* ---------- pesquisa nova (meta/meta_wylder_raider_ironeye.json) ---------- */
  "raider-vigor-tank": {
    name: "Tanque de Vitalidade (núcleo Cider)",
    tagline: "HP máximo acima de tudo, debuff de ataque na habilidade, cura ao revidar",
    description:
      "A build de referência para P5: o Corsário é o único em que empilhar Vitalidade continua certo em P4+. Normal: Vitalidade / Noite Sombria do Abismo. Profundo: debuff da habilidade, +10% de HP, Recupera parte do HP ao revidar +1/+2. O dano vem de poucos bônus de dano; o resto é sobreviver e quebrar postura.",
  },
  "raider-balancers-jump": {
    name: "Equilibradores / Ataque saltando (DLC)",
    tagline: "As duas relíquias dos Equilibradores + ataques saltando com a habilidade da arma",
    description:
      "Com A Vontade dos Equilibradores (azul) e A Vontade do Equilíbrio (vermelha, Escuridão Eterna), o Corsário ganha ~+10% de ataque base (equivale a ~3 Prisões Eternas) e arrasa com a habilidade de arma saltando. Combine com ataque saltando e ataque de habilidade. Cider: as relíquias dos Equilibradores dão até 48% de dano usando a habilidade de arma sem parar.",
  },
  "raider-dregs-rot": {
    name: "Noite dos Resíduos / Podridão (DLC)",
    tagline: "Toma dano de propósito: ataca com podridão, cura na podridão, ganha ataque com as barras de status",
    description:
      "A Noite dos Resíduos: ganha ataque conforme as barras de status enchem, a arma ganha podridão (+25 de acúmulo por 12s) ao tomar dano e podridão por perto cura 15 HP a cada 1,3s por 15s. Encaixa no Corsário, que já toma golpes na Retaliação (Cordão Trançado Rasgado / Receber ataques aumenta o poder de ataque). As maldições de acúmulo de podridão/veneno viram sinergia. Evidência: descrições da wiki + nota de sinergia no HogChamp; poucos guias escritos.",
  },
  "raider-fist-stance": {
    name: "Punhos / Quebra de postura",
    tagline: "Punhos pela mobilidade e quebra de postura com golpes pesados",
    description:
      "Recomendação da Steam: 'quebrar postura importa mais que dano'. Poder adormecido de punhos, cura ao revidar, recuperação de stamina e redução de dano com HP cheio ou ao carregar ataques.",
  },
  "wylder-claw-bleed": {
    name: "Gancho com Hemorragia (núcleo Cider, Profundeza)",
    tagline: "Gancho que sangra, Arte Suprema sempre carregada, cura ao revidar",
    description:
      "Núcleo de 6 do Cider para a Profundeza: Habilidade do Personagem causa Hemorragia, Derrotar inimigos enche mais o medidor de Arte (0/+1), Recupera parte do HP ao revidar +1/+2. Nos slots normais: +1 uso da habilidade, A Vontade do Equilíbrio e Ativar a Arte espalha fogo.",
  },
  "wylder-balance-normal": {
    name: "Vontade do Equilíbrio (expedição normal)",
    tagline: "+1 uso da habilidade, relíquia vermelha dos Equilibradores, fogo na Arte",
    description:
      "Os 3 slots normais do Cider para o Selvagem. Na Steam, a vermelha (anula golpes de vez em quando) é considerada bem mais forte que a azul (FP contínuo).",
  },
  "wylder-hoarfrost-greatsword": {
    name: "Pisão de Geada + Espada Grande",
    tagline: "Congela, derrete com fogo, congela de novo",
    description:
      "Da Steam: Pisão de Geada como habilidade inicial + os golpes extras de fogo da espada grande (Pedra de Amolar de Ardósia). Ciclo frio → fogo → frio. A Arte Suprema carregando com abates deixa os marcos fáceis.",
  },
  "ironeye-poison-mark": {
    name: "Marca Venenosa (Profundeza)",
    tagline: "A marca envenena e explode; a Arte também envenena",
    description:
      "Núcleo de 6 do Cider para a Profundeza: dano alto de Veneno em inimigos envenenados, Derrotar inimigos enche mais o medidor de Arte (e/ou +1), Ativar a Arte carregada adiciona Veneno (300 de veneno). Nos slots normais, +1 uso da habilidade. Complementos da Steam: ataque aumentado contra envenenados +1/+2, Invasor da Noite, Prisão Eterna.",
  },
  "ironeye-mark-normal": {
    name: "Marca sempre ativa (expedição normal)",
    tagline: "+1 uso da habilidade, recarga, Prisão Eterna e veneno no arco inicial",
    description:
      "Slots normais: +1 uso da habilidade (invulnerabilidade longa, aplicar a marca, reviver), recarga da habilidade, Prisão Eterna (+5% por prisioneiro; vale mais no modo normal) e arma inicial com veneno (Noite do Sábio).",
  },
  "ironeye-edge-of-order-holy": {
    name: "Gume da Ordem / Arco sagrado",
    tagline: "Arco inicial sagrado + contra-ataque de estocada depois da Arte",
    description:
      "A Game8 chama o Gume da Ordem de melhor relíquia do Olho-de-Ferro (arma inicial sagrada, ataque com arco, bônus no contra-ataque de estocada depois da Arte). Bom contra Senhores da Noite fracos a sagrado; é mais antiga, de antes da Profundeza.",
  },
  "ironeye-melee-balancers": {
    name: "Katana corpo a corpo + Equilibradores (DLC)",
    tagline: "Poder adormecido de katana, duas relíquias dos Equilibradores, Ataque físico +4",
    description:
      "Alternativa citada na Steam e no togame: Olho-de-Ferro corpo a corpo com katana (status), as duas relíquias dos Equilibradores e Ataque físico +3/+4. Mantém o +1 uso da habilidade para a marca.",
  },
}

/** Tipo da build (selo ao lado do nome). */
export const BUILD_KIND_PT: Record<string, string> = {
  meta: "meta",
  generic: "genérica",
  variação: "variação",
  "variação DLC": "variação DLC",
  "variação DLC (menos documentada)": "variação DLC (pouco documentada)",
  "variação comunidade": "variação da comunidade",
}

export const BUILD_KIND_EN: Record<string, string> = {
  meta: "meta",
  generic: "generic",
  variação: "variant",
  "variação DLC": "DLC variant",
  "variação DLC (menos documentada)": "DLC variant (less documented)",
  "variação comunidade": "community variant",
}
