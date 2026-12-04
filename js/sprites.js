// --- SPRITES EM PIXEL ART (Pessoa 2) ---
// Cada sprite é uma matriz de caracteres; cada caractere aponta para uma cor da paleta.
// "." = transparente. Os sprites são pré-renderizados uma única vez em canvas offscreen
// (escala inteira) e depois desenhados com drawImage.

const SPRITE_PALETTE = {
  G: CONFIG.COLORS.TERMINAL_GREEN, // verde-terminal
  g: "#1F9E56",                    // verde sombra
  d: "#0F5C32",                    // verde escuro (rejunte do firewall)
  A: CONFIG.COLORS.AMBER,          // âmbar
  a: "#B37B00",                    // âmbar sombra
  Y: "#FFD666",                    // âmbar brilho
  c: "#5A3A12",                    // café
  R: CONFIG.COLORS.BUG_RED,        // vermelho-bug
  r: "#A8243F",                    // vermelho sombra
  P: "#FF8FA3",                    // brilho do casco
  W: CONFIG.COLORS.ICE_WHITE,      // branco-gelo
  w: "rgba(230, 237, 243, 0.55)",  // vapor
  K: CONFIG.COLORS.BG,             // pupila / boca
  k: "#3A4350",                    // fone de ouvido
  // PUG (luz de cima à esquerda)
  o: "#5A3B28",                    // contorno marrom-escuro (≠ fundo)
  b: "#EED3A6",                    // bege-creme do pug
  n: "#B5793F",                    // rugas (marrom médio)
  s: "#D2AE7C",                    // sombra do pelo
  m: "#4A4D57",                    // máscara / orelhas (cinza-escuro; nariz e olhos usam K)
  // GATO
  u: "#6B3414",                    // contorno marrom-avermelhado (≠ fundo)
  j: "#FFC27A",                    // laranja claro (luz)
  h: "#F2933A",                    // laranja base
  q: "#C2611C"                     // sombra / listras
};

const SPRITE_DATA = {
  // Personagens jogáveis: 16x16 -> 32x32 (escala 2), olhando para a direita.
  // PUG: focinho achatado com máscara escura, orelhas caídas, rugas, fone com conchas âmbar.
  PUG: [
    "................................",
    "..........AAAAAAAAAAAA..........",
    "........AAAAAA....AAAAAA........",
    ".......AAAo..........oAAA.......",
    ".....AAooooooooooooooooooaa.....",
    "....ooommmobbbbbbbbbbommmooo....",
    ".ooommmmmmobbbbbbbbbbommmmmmooo.",
    ".ommmmmmmobbbnbbbbnbbbommmmmmmo.",
    ".ommmmmmmobbbbnbbnbbbbommmmmmmo.",
    ".ommmmmmmobbbbbnnbbbbbommmmmmmo.",
    "..ommmmmmobbbbbnnbbbbbommmmmmo..",
    "..ommmmmnnnnbbbnnbbbnnnnmmmmmo..",
    ".AAmmmmnobbbnbbbbbbnbbbonmmmmAA.",
    "AAAAooooommmmbbbbbbmmmmoooooAAAA",
    "AAAAobbmommmmmbbbbmmmmmombboAAAA",
    "AAAAobmmmWKKmmmbbmmmWKKmmmboAAAA",
    "AAAAobmmmKKKmmmbbmmmKKKmmmboaaaa",
    "AAAAobmmmKKKmmmmmmmmKKKmmmboaaaa",
    "aaaaobbmmmmmmKWKKKKmmmmmmbboaaaa",
    "aaaa.obbmmmmmmKKKKmmmmmmbbo.aaaa",
    "aaaa.obbbmmmmmmKKmmmmmmbbbo.aaaa",
    ".aa...obmmmmmmmKKmmmmmmmbo...aa.",
    "......obmmKmKmmKKmmKmKmmbo......",
    ".......ommmmmKKmmKKmmmmmo.......",
    ".......ommmmmmPPPPmmmmmmo.......",
    "........ommKmmPPPPmmKmmo........",
    "........obmmmmmPPmmmmmso........",
    ".........obmmmmmmmmmmso.........",
    ".........obbbbmmmmbssso.........",
    ".........obbbbbbbbsssso.........",
    "..........oooooooooooo..........",
    "................................"
  ],
  // GATO: laranja-âmbar listrado, orelhas pontudas, olhos verdes grandes, bigodes, rabo.
  GATO: [
    "................................",
    "....u.....GGGGGGGGGGGG.....u....",
    "....uu..GGGGGG....GGGGGG..uu....",
    "....uhuGGG............GGGuqu....",
    "....uGGGu..............uGggu....",
    "....GGGhhu....uuuu....uqqggg....",
    "....GGPPhuuuuujjjhuuuuuqPPgg....",
    "...GGhPPujjjjjjhhhhhhhhuPPqgg...",
    "..GGGhuujjjjjjhqqhhhhhhhuuqggg..",
    "..GGuujjjjjjqhhqqhhqhhhhhhuugg..",
    "..GGuujjjjjjqhhqhhhqhhhhhhuugg..",
    "..GGujjjjjhhhhhhhhhhhhhhhhhugg..",
    ".GG.ujjjjhhhhhhhhhhhhhhhhhhu.GG.",
    "GGGGjjjjhhhhhhhhhhhhhhhhhhhhGGGG",
    "GGGGjjjhhGGhhhhhhhhhhGGhhhhhGGGG",
    "GGGGjhhhGWKGhhhhhhhhGWKGhhhhGGGG",
    "GGGGhhhhGGKGhhhhhhhhGGKGhhhhgggg",
    "GGGGhhhhhGGhhhhhhhhhhGGhhhhhgggg",
    "gggghhhhhhhhhhhhhhhhhhhhhhhhgggg",
    "gggghhhhhhhhhWWWWWWhhhhhhhhhgggg",
    "gggghhhhhhhWWWPPPPWWWhhhhhhqgggg",
    ".gguhwwwwwWWWWWPPWWWWWwwwwwqugg.",
    "...uhhhhhhWWWuWuuWuWWWhhqqqqu...",
    "....uhwwwhWWWWuWWuWWWWhwwwqu....",
    "....uwhhhhWWWWWWWWWWWWqqqqwu....",
    ".....uhhhhhWWWWWWWWWWqqqqqu.....",
    ".....uhhhhhhWWWWWWWWqqqqqqu.....",
    "......uuhhhhhhhWWhqqqqqquu......",
    "........uhhhhhhhhqqqqqqu........",
    ".........uuuuuhqqquuuuu.........",
    "..............uuuu..............",
    "................................"
  ],

  // 14x14 -> 28x28 (escala 2), igual ao tamanho real do bug no core (28px).
  BUG_A: [
    "..............",
    "....RRRRRR....",
    "r..RPRrrRRR..r",
    ".r.RRRrrRRR.r.",
    "..rRRRrrRRRr..",
    "...RRRrrRRR...",
    "r..RRRrrRRR..r",
    ".rrRRRrrRRRrr.",
    "...RRRrrRRR...",
    "..rRRRRRRRRr..",
    ".r..rrrrrr..r.",
    "....rWrrWr....",
    ".....rrrr.....",
    "....r....r...."
  ],
  BUG_B: [
    "..............",
    "....RRRRRR....",
    ".r.RPRrrRRR.r.",
    "r..RRRrrRRR..r",
    "...RRRrrRRR...",
    "..rRRRrrRRRr..",
    ".rrRRRrrRRRrr.",
    "r..RRRrrRRR..r",
    "...RRRrrRRR...",
    "..rRRRRRRRRr..",
    "..r.rrrrrr.r..",
    "....rWrrWr....",
    ".....rrrr.....",
    "...r......r..."
  ],

  // 12x12 -> 24x24 (escala 2)
  COFFEE: [
    "...w..w.....",
    "....w..w....",
    "...w..w.....",
    ".aAAAAAAa...",
    ".AccccccA...",
    ".AYAAAAAAAA.",
    ".AYAAAAAA.A.",
    ".AYAAAAAA.A.",
    ".AYAAAAAAAA.",
    ".aAAAAAAa...",
    "..aaaaaa....",
    "............"
  ],
  SHIELD: [
    ".GGGGGGGGGG.",
    ".GggggggggG.",
    ".GddddddddG.",
    ".GggdgggdgG.",
    ".GddddddddG.",
    ".GgdgggdggG.",
    ".GddddddddG.",
    "..GggdgggG..",
    "..GddddddG..",
    "...GgggdG...",
    "....GggG....",
    ".....GG....."
  ],

  // Ponteiro de mira que gira em volta do Bit (5x5 -> 10x10)
  AIM: [
    "Y....",
    "AA...",
    "AAA..",
    "AA...",
    "a...."
  ],

  // Projétil (8x3 -> 16x6), ponta para +x
  BULLET: [
    "aAAAAAYW",
    "AAAAAYWW",
    "aAAAAAYW"
  ],

  // Badges (12x12 -> 24x24)
  // 0 WARNINGS: check branco num círculo verde
  BADGE_ZERO_WARNINGS: [
    "....GGGG....",
    "..GGddddGG..",
    ".GddddddddG.",
    ".GddddddddG.",
    "GddddddddWdG",
    "GdddddddWddG",
    "GddWdddWdddG",
    "GdddWdWddddG",
    ".GdddWddddG.",
    ".GddddddddG.",
    "..GGddddGG..",
    "....GGGG...."
  ],
  // COMBO x5: raio âmbar
  BADGE_COMBO: [
    ".....AAAA...",
    "....AYAA....",
    "....AYA.....",
    "...AYAA.....",
    "...AYAAAAA..",
    "..AAAAAAAA..",
    "......AAA...",
    ".....AAa....",
    ".....AA.....",
    "....AAa.....",
    "....Aa......",
    "...Aa......."
  ],
  // REFACTOR RÁPIDO: cronômetro
  BADGE_REFACTOR: [
    ".....WW.....",
    "....kWWk....",
    "...WWWWWW...",
    "..WkkkkkkW..",
    ".WkkkkGkkkW.",
    ".WkkkkGkkkW.",
    ".WkkkkGGGkW.",
    ".WkkkkkkkkW.",
    ".WkkkkkkkkW.",
    "..WkkkkkkW..",
    "...WWWWWW...",
    "............"
  ],

  // Coração do HUD (7x6 -> 14x12)
  HEART: [
    ".RR.RR.",
    "RPRRRRR",
    "RRRRRRR",
    ".RRRRR.",
    "..RRR..",
    "...R..."
  ]
};

function buildSprite(rows, scale, palette = SPRITE_PALETTE, flipX = false) {
  const h = rows.length;
  const w = rows[0].length;
  const off = document.createElement("canvas");
  off.width = w * scale;
  off.height = h * scale;
  const octx = off.getContext("2d");

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][flipX ? w - 1 - x : x];
      const color = palette[ch];
      if (!color) continue;
      octx.fillStyle = color;
      octx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return off;
}

// Paleta "silhueta" para o efeito de glitch do Bit dentro da Zona de Lag
function solidPalette(color) {
  const pal = {};
  for (const key of Object.keys(SPRITE_PALETTE)) pal[key] = color;
  return pal;
}

// Anel do escudo ativo: círculo em pixel art gerado proceduralmente (24x24 -> 48x48)
function buildShieldRing(scale) {
  const n = 24;
  const rows = [];
  const c = (n - 1) / 2;
  for (let y = 0; y < n; y++) {
    let row = "";
    for (let x = 0; x < n; x++) {
      const dist = Math.hypot(x - c, y - c);
      if (dist >= 10.6 && dist < 11.6) row += "G";
      else if (dist >= 9.6 && dist < 10.6 && (x + y) % 2 === 0) row += "g";
      else row += ".";
    }
    rows.push(row);
  }
  return buildSprite(rows, scale);
}

// Conjunto de sprites de um personagem jogável. O resultado é sempre 32x32 no jogo
// (64x64 no card do menu), qualquer que seja a resolução da matriz (16 ou 32).
function buildCharacter(rows) {
  const glitch = solidPalette(CONFIG.COLORS.BUG_RED);
  const s = CONFIG.BIT.SIZE / rows.length;
  return {
    right: buildSprite(rows, s),
    left: buildSprite(rows, s, SPRITE_PALETTE, true),
    glitchRight: buildSprite(rows, s, glitch),
    glitchLeft: buildSprite(rows, s, glitch, true),
    big: buildSprite(rows, s * 2)
  };
}

const SPRITES = {
  characters: {
    PUG: buildCharacter(SPRITE_DATA.PUG),
    GATO: buildCharacter(SPRITE_DATA.GATO)
  },
  bug: [buildSprite(SPRITE_DATA.BUG_A, 2), buildSprite(SPRITE_DATA.BUG_B, 2)],
  bugBig: buildSprite(SPRITE_DATA.BUG_A, 3),
  coffee: buildSprite(SPRITE_DATA.COFFEE, 2),
  shieldItem: buildSprite(SPRITE_DATA.SHIELD, 2),
  aim: buildSprite(SPRITE_DATA.AIM, 2),
  bullet: buildSprite(SPRITE_DATA.BULLET, 2),
  heart: buildSprite(SPRITE_DATA.HEART, 2),
  badges: {
    ZERO_WARNINGS: buildSprite(SPRITE_DATA.BADGE_ZERO_WARNINGS, 2),
    COMBO_X5: buildSprite(SPRITE_DATA.BADGE_COMBO, 2),
    REFACTOR: buildSprite(SPRITE_DATA.BADGE_REFACTOR, 2)
  },
  shieldRing: buildShieldRing(2)
};
