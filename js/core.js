// --- 1. GANCHOS PARA A PESSOA 2 (ÁUDIO E EFEITOS VISUAIS) ---
const GAME_EVENTS = {
  onShoot: () => {
    SFX.shoot();
  },
  onBugHit: (x, y, combo) => {
    SFX.bugHit(combo);
    spawnFloatingText(x + 14, y + 10, `+${CONFIG.SCORE.BUG_KILL}`, CONFIG.COLORS.AMBER);
    if (combo >= 2) spawnFloatingText(x + 14, y + 28, `COMBO x${combo}`, CONFIG.COLORS.TERMINAL_GREEN, 11);
  },
  onItemCollect: (x, y, type, combo) => {
    SFX.itemCollect(type, combo);
    if (type === "COFFEE") {
      spawnFloatingText(x + 12, y + 6, `+${CONFIG.SCORE.COFFEE}`, CONFIG.COLORS.AMBER, 18);
    } else {
      spawnFloatingText(x + 12, y + 6, "FIREWALL!", CONFIG.COLORS.TERMINAL_GREEN, 14);
    }
  },
  onPlayerDamage: () => {
    SFX.playerDamage();
    // Chamado antes do escudo ser consumido: se havia escudo, o dano foi bloqueado
    const blocked = bit.hasShield;
    triggerScreenShake(blocked ? CONFIG.COLORS.TERMINAL_GREEN : CONFIG.COLORS.BUG_RED);
    spawnFloatingText(
      bit.x + bit.size / 2, bit.y - 4,
      blocked ? "BLOQUEADO!" : "-1 VIDA",
      blocked ? CONFIG.COLORS.TERMINAL_GREEN : CONFIG.COLORS.BUG_RED, 14
    );
  },
  onPhaseWin: () => {
    Music.stop();
    SFX.phaseWin();
  },
  onGameOver: () => {
    Music.stop();
    SFX.gameOver();
  },
  onVictory: () => {
    Music.stop();
    SFX.victory();
  },
  onPhaseStart: (phase) => {
    Music.start(phase);
  },
  onScoreEntry: (finalScore) => {
    saveRunScore(finalScore);
  }
};

// --- 2. ESTADO DO JOGO ---
let gameState = "MENU"; // MENU, JOGANDO, PAUSADO, FIM_FASE, GAME_OVER, VITORIA
let currentPhase = 1;
let score = 0;
let combo = 0;
let bugsKilledInPhase = 0;
let phaseTimer = 60;
let speedMultiplier = 1.0;
let lastLifeBonus = 0;
let scoreSaved = false;

let fireTimer = 0;
let bugSpawnTimer = 0;
let itemSpawnTimer = 6;

const bit = {
  x: CONFIG.CANVAS_WIDTH / 2 - CONFIG.BIT.SIZE / 2,
  y: CONFIG.CANVAS_HEIGHT - 80,
  size: CONFIG.BIT.SIZE,
  lives: CONFIG.BIT.MAX_LIVES,
  invulnTimer: 0,
  hasShield: false,
  inLagZone: false
};

let bullets = [];
let bugs = [];
let items = [];
let lagZones = [];

// --- 3. RANKING LOCAL (TOP 10) ---
const RANKING_KEY = "softwar_top10_ranking";

function getRanking() {
  try {
    return JSON.parse(localStorage.getItem(RANKING_KEY)) || [];
  } catch {
    return [];
  }
}

// Limpeza do nome usada pelo ranking e pela tela NICKNAME (vazio vira "BIT")
function cleanPlayerName(rawName) {
  return (rawName || "BIT").trim().slice(0, 12).toUpperCase() || "BIT";
}

function saveScoreToRanking(rawName, finalScore) {
  if (scoreSaved) return;
  if (!(finalScore > 0)) return; // partida zerada não entra no ranking
  const cleanName = cleanPlayerName(rawName);
  const ranking = getRanking();

  ranking.push({
    name: cleanName,
    score: finalScore,
    date: new Date().toLocaleDateString("pt-BR")
  });

  ranking.sort((a, b) => b.score - a.score);
  localStorage.setItem(RANKING_KEY, JSON.stringify(ranking.slice(0, 10)));
  scoreSaved = true;
}

// --- 4. AUXILIARES DE COLISÃO E FLUXO ---
function getHitbox(x, y, size, scale = 1.0) {
  const scaled = size * scale;
  const offset = (size - scaled) / 2;
  return { x: x + offset, y: y + offset, w: scaled, h: scaled };
}

function isColliding(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function startNewGame() {
  score = 0;
  combo = 0;
  scoreSaved = false;
  bit.lives = CONFIG.BIT.MAX_LIVES;
  bit.hasShield = false;
  setupPhase(1);
  gameState = "JOGANDO";
}

function setupPhase(phaseNumber) {
  currentPhase = phaseNumber;
  const phaseCfg = CONFIG.PHASES[currentPhase];

  combo = 0;
  bugsKilledInPhase = 0;
  phaseTimer = phaseCfg.time;
  speedMultiplier = 1.0;
  fireTimer = 0;
  bugSpawnTimer = 0.5;
  itemSpawnTimer = 6;

  bit.x = CONFIG.CANVAS_WIDTH / 2 - bit.size / 2;
  bit.y = CONFIG.CANVAS_HEIGHT - 80;
  bit.invulnTimer = 0;
  bit.inLagZone = false;

  bullets = [];
  bugs = [];
  items = [];
  lagZones = [];

  if (currentPhase === 3) {
    lagZones.push(
      { x: 140, y: 220, w: 180, h: 120 },
      { x: 480, y: 340, w: 180, h: 120 }
    );
  }

  GAME_EVENTS.onPhaseStart(currentPhase);
}

// Só um desfecho por frame: o primeiro que mudar o estado vale.
function damageBit() {
  if (gameState !== "JOGANDO") return;
  if (bit.invulnTimer > 0) return;

  combo = 0;
  GAME_EVENTS.onPlayerDamage();

  if (bit.hasShield) {
    bit.hasShield = false;
    bit.invulnTimer = CONFIG.BIT.INVULN_TIME;
    return;
  }

  bit.lives -= 1;
  bit.invulnTimer = CONFIG.BIT.INVULN_TIME;

  if (bit.lives <= 0) {
    gameState = "GAME_OVER";
    GAME_EVENTS.onGameOver();
    promptSaveScore();
  }
}

function completePhase() {
  if (gameState !== "JOGANDO") return;
  lastLifeBonus = bit.lives * CONFIG.SCORE.LIFE_BONUS;
  score += lastLifeBonus;

  if (currentPhase < 3) {
    gameState = "FIM_FASE";
    GAME_EVENTS.onPhaseWin();
  } else {
    gameState = "VITORIA";
    GAME_EVENTS.onVictory();
    promptSaveScore();
  }
}

function promptSaveScore() {
  if (scoreSaved) return;
  GAME_EVENTS.onScoreEntry(score);
}

// Teclas de jogo que, sem preventDefault, rolariam a página durante a partida
const GAME_KEYS = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space",
  "KeyW", "KeyA", "KeyS", "KeyD"
]);

// Controles de fluxo de tela (Esc para pausar, Enter para confirmar)
window.addEventListener("keydown", (e) => {
  if ((gameState === "JOGANDO" || gameState === "PAUSADO") && GAME_KEYS.has(e.code)) {
    e.preventDefault();
  }

  if (e.code === "Escape") {
    if (gameState === "JOGANDO") {
      gameState = "PAUSADO";
    } else if (gameState === "PAUSADO") {
      gameState = "JOGANDO";
    }
  }

  if (e.code === "Enter") {
    if (gameState === "MENU") {
      // Só o menu principal inicia a partida (pelo fluxo do nick, em renderer.js);
      // nas sub-telas (COMO JOGAR, RANKING, VOLUME) ENTER só volta ao menu principal.
      // A tela NICKNAME trata o próprio ENTER antes deste handler.
      if (uiScreen === "MAIN") startFromMenu();
      else uiScreen = "MAIN";
    } else if (gameState === "GAME_OVER" || gameState === "VITORIA") {
      startNewGame();
    } else if (gameState === "FIM_FASE") {
      setupPhase(currentPhase + 1);
      gameState = "JOGANDO";
    }
  }
});

// --- 5. ATUALIZAÇÃO DAS ENTIDADES ---
function updateBit(dt) {
  if (bit.invulnTimer > 0) {
    bit.invulnTimer = Math.max(0, bit.invulnTimer - dt);
  }

  const bitBox = getHitbox(bit.x, bit.y, bit.size, CONFIG.BIT.HITBOX_SCALE);
  bit.inLagZone = lagZones.some((zone) => isColliding(bitBox, zone));

  let vx = 0;
  let vy = 0;

  if (input.keys["KeyW"] || input.keys["ArrowUp"]) vy -= 1;
  if (input.keys["KeyS"] || input.keys["ArrowDown"]) vy += 1;
  if (input.keys["KeyA"] || input.keys["ArrowLeft"]) vx -= 1;
  if (input.keys["KeyD"] || input.keys["ArrowRight"]) vx += 1;

  if (vx !== 0 && vy !== 0) {
    vx *= 0.7071;
    vy *= 0.7071;
  }

  const speed = bit.inLagZone ? CONFIG.BIT.LAG_SPEED : CONFIG.BIT.SPEED;

  bit.x = Math.max(0, Math.min(CONFIG.CANVAS_WIDTH - bit.size, bit.x + vx * speed * dt));
  bit.y = Math.max(0, Math.min(CONFIG.CANVAS_HEIGHT - bit.size, bit.y + vy * speed * dt));
}

function updateShooting(dt) {
  if (fireTimer > 0) fireTimer -= dt;

  if (input.mouse.isDown && fireTimer <= 0) {
    const centerX = bit.x + bit.size / 2;
    const centerY = bit.y + bit.size / 2;
    const angle = Math.atan2(input.mouse.y - centerY, input.mouse.x - centerX);

    bullets.push({
      x: centerX,
      y: centerY,
      vx: Math.cos(angle) * CONFIG.BULLET.SPEED,
      vy: Math.sin(angle) * CONFIG.BULLET.SPEED,
      angle: angle,
      size: CONFIG.BULLET.SIZE
    });

    fireTimer = CONFIG.BULLET.COOLDOWN;
    GAME_EVENTS.onShoot();
  }
}

// Subpasso máximo da bala: bem menor que o bug (28 px), para ela não atravessá-lo
const BULLET_MAX_STEP = 8;

function updateBullets(dt) {
  // Divide o movimento em subpassos de até BULLET_MAX_STEP px e testa acertos em cada um
  let maxDist = 0;
  for (const bullet of bullets) {
    maxDist = Math.max(maxDist, Math.hypot(bullet.vx, bullet.vy) * dt);
  }
  const steps = Math.max(1, Math.ceil(maxDist / BULLET_MAX_STEP));
  const subDt = dt / steps;

  for (let s = 0; s < steps && bullets.length > 0; s++) {
    for (const bullet of bullets) {
      bullet.x += bullet.vx * subDt;
      bullet.y += bullet.vy * subDt;
    }

    bullets = bullets.filter(
      (b) => b.x >= 0 && b.x <= CONFIG.CANVAS_WIDTH && b.y >= 0 && b.y <= CONFIG.CANVAS_HEIGHT
    );

    checkBulletHits();
    if (gameState !== "JOGANDO") return;
  }
}

function updateBugs(dt) {
  const phaseCfg = CONFIG.PHASES[currentPhase];
  bugSpawnTimer -= dt;

  if (bugSpawnTimer <= 0 && bugs.length < phaseCfg.maxBugs) {
    const size = 28;
    bugs.push({
      x: Math.random() * (CONFIG.CANVAS_WIDTH - size),
      y: -size,
      size: size,
      speed: phaseCfg.bugSpeed,
      zigzagDir: Math.random() < 0.5 ? -1 : 1
    });
    bugSpawnTimer = 1.0;
  }

  for (let i = bugs.length - 1; i >= 0; i--) {
    const bug = bugs[i];
    bug.y += bug.speed * speedMultiplier * dt;

    if (currentPhase === 3) {
      bug.x += bug.zigzagDir * 140 * dt;
      if (bug.x <= 0 || bug.x + bug.size >= CONFIG.CANVAS_WIDTH) {
        bug.zigzagDir *= -1;
      }
    }

    if (bug.y > CONFIG.CANVAS_HEIGHT) {
      bugs.splice(i, 1);
      speedMultiplier += 0.05;
      damageBit();
      if (gameState !== "JOGANDO") return;
    }
  }
}

function updateItems(dt) {
  if (currentPhase < 2) return;

  itemSpawnTimer -= dt;
  if (itemSpawnTimer <= 0) {
    const size = CONFIG.ITEMS.SIZE;
    items.push({
      x: Math.random() * (CONFIG.CANVAS_WIDTH - size),
      y: -size,
      size: size,
      type: Math.random() < 0.6 ? "COFFEE" : "SHIELD"
    });
    itemSpawnTimer = 7;
  }

  for (let i = items.length - 1; i >= 0; i--) {
    items[i].y += CONFIG.ITEMS.SPEED * dt;
    if (items[i].y > CONFIG.CANVAS_HEIGHT) {
      items.splice(i, 1);
    }
  }
}

// Tiros vs. Bugs (100% da caixa visual do bug para acerto preciso).
// Chamado a cada subpasso das balas e de novo em checkCollisions (depois que os bugs andam).
function checkBulletHits() {
  for (let bIdx = bullets.length - 1; bIdx >= 0; bIdx--) {
    const bullet = bullets[bIdx];
    const bulletBox = {
      x: bullet.x - bullet.size / 2,
      y: bullet.y - bullet.size / 2,
      w: bullet.size,
      h: bullet.size
    };

    for (let eIdx = bugs.length - 1; eIdx >= 0; eIdx--) {
      const bug = bugs[eIdx];
      const bugBox = getHitbox(bug.x, bug.y, bug.size, 1.0);

      if (isColliding(bulletBox, bugBox)) {
        bullets.splice(bIdx, 1);
        bugs.splice(eIdx, 1);
        combo += 1;
        score += CONFIG.SCORE.BUG_KILL;
        bugsKilledInPhase += 1;
        GAME_EVENTS.onBugHit(bug.x, bug.y, combo);

        if (bugsKilledInPhase >= CONFIG.PHASES[currentPhase].goal) {
          completePhase();
          if (gameState !== "JOGANDO") return;
        }
        break;
      }
    }
  }
}

function checkCollisions() {
  const bitBox = getHitbox(bit.x, bit.y, bit.size, CONFIG.BIT.HITBOX_SCALE);

  // 1. Tiros vs. Bugs
  checkBulletHits();
  if (gameState !== "JOGANDO") return;

  // 2. Bit vs. Bugs (hitbox justa de 80%)
  for (let eIdx = bugs.length - 1; eIdx >= 0; eIdx--) {
    const bug = bugs[eIdx];
    const bugBox = getHitbox(bug.x, bug.y, bug.size, CONFIG.BIT.HITBOX_SCALE);

    if (isColliding(bitBox, bugBox)) {
      bugs.splice(eIdx, 1);
      damageBit();
      if (gameState !== "JOGANDO") return;
    }
  }

  // 3. Bit vs. Itens (margem ampliada de 120%)
  for (let iIdx = items.length - 1; iIdx >= 0; iIdx--) {
    const item = items[iIdx];
    const itemBox = getHitbox(item.x, item.y, item.size, CONFIG.ITEMS.COLLECT_SCALE);

    if (isColliding(bitBox, itemBox)) {
      combo += 1;
      if (item.type === "COFFEE") {
        score += CONFIG.SCORE.COFFEE;
      } else if (item.type === "SHIELD") {
        bit.hasShield = true;
      }
      GAME_EVENTS.onItemCollect(item.x, item.y, item.type, combo);
      items.splice(iIdx, 1);
    }
  }
}

function update(dt) {
  phaseTimer -= dt;
  if (phaseTimer <= 0) {
    phaseTimer = 0;
    gameState = "GAME_OVER";
    GAME_EVENTS.onGameOver();
    promptSaveScore();
    return;
  }

  // Cada etapa só roda se a anterior não encerrou a fase/partida
  const steps = [updateBit, updateShooting, updateBullets, updateBugs, updateItems, checkCollisions];
  for (const step of steps) {
    step(dt);
    if (gameState !== "JOGANDO") return;
  }
}

// --- 6. GAME LOOP ---
let lastTime = 0;
const MAX_DT = 0.05; // 50 ms: um travamento vira, no máximo, 1 quadro de 20 fps

function gameLoop(timestamp) {
  if (!lastTime) lastTime = timestamp;
  let dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;
  if (!Number.isFinite(dt)) dt = 0;
  dt = Math.min(Math.max(dt, 0), MAX_DT);

  if (gameState === "JOGANDO") {
    update(dt);
  }

  draw();
  requestAnimationFrame(gameLoop);
}

// Pausa automática ao trocar de aba ou perder o foco. Ao voltar, o jogo fica em
// PAUSADO (o jogador retoma com ESC/CONTINUAR) e lastTime é zerado para o
// primeiro quadro não receber o tempo todo em que a aba ficou fora.
function autoPause() {
  if (gameState === "JOGANDO") gameState = "PAUSADO";
  lastTime = 0;
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) autoPause();
  else lastTime = 0;
});

window.addEventListener("blur", () => {
  autoPause();
  // As teclas/botão soltos fora da janela não geram keyup/mouseup: limpa para o Bit não "andar sozinho"
  for (const code of Object.keys(input.keys)) input.keys[code] = false;
  input.mouse.isDown = false;
});

window.addEventListener("focus", () => {
  lastTime = 0;
});

requestAnimationFrame(gameLoop);