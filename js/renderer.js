// --- RENDERER (Pessoa 2: Visual & UI) ---
// O renderer só LÊ o estado do jogo. Estado próprio de UI/efeitos fica aqui.

const W = CONFIG.CANVAS_WIDTH;
const H = CONFIG.CANVAS_HEIGHT;

// ============================================================
// 1. ESTADO DE UI E EFEITOS (local ao renderer)
// ============================================================
let uiScreen = "MAIN";     // sub-telas do menu: MAIN, HELP, RANKING, VOLUME, NICKNAME
let uiButtons = [];        // botões registrados no frame atual
let floatingTexts = [];    // textos flutuantes "+10", "+50"...
let shakeUntil = 0;        // fim do screen shake (performance.now)
let flashUntil = 0;        // fim do flash de dano
let flashColor = CONFIG.COLORS.BUG_RED;

// Personagem escolhido (só visual; a lógica continua usando `bit`)
const CHARACTER_KEY = "softwar_character";
const CHARACTERS = ["PUG", "GATO"];
let selectedCharacter = "PUG";
try {
  const saved = localStorage.getItem(CHARACTER_KEY);
  if (CHARACTERS.includes(saved)) selectedCharacter = saved;
} catch (e) { /* localStorage indisponível: mantém PUG */ }

function selectCharacter(name) {
  if (!CHARACTERS.includes(name)) return;
  selectedCharacter = name;
  try { localStorage.setItem(CHARACTER_KEY, name); } catch (e) { /* ignora */ }
  try { name === "PUG" ? SFX.bark() : SFX.meow(); } catch (e) { /* ignora */ }
}

function characterSprites() {
  return SPRITES.characters[selectedCharacter] || SPRITES.characters.PUG;
}

const SHAKE_DURATION = 200;  // ms
const SHAKE_AMPLITUDE = 4;   // px
const FLOAT_LIFE = 800;      // ms

// ============================================================
// 2. FUNDO: LINHAS DE CÓDIGO FAKE ROLANDO
// ============================================================
const CODE_SNIPPETS = [
  "if (bug) fix();",
  "while (true) {}",
  "const coffee = brew(2);",
  "try { deploy(); } catch (e) { panic(); }",
  "for (let i = 0; i < bugs.length; i++) {",
  "squash(bugs[i]);",
  "}",
  "// TODO: remover antes do deploy",
  "return 42;",
  "let sleep = null;",
  "function ship() {",
  "git.push(\"--force\"); // :(",
  "await coffee.refill();",
  "if (!tests) yolo();",
  "console.log(\"aqui\");",
  "const fix = () => bug ^ 1;",
  "while (lag) wait();",
  "throw new Error(\"works on my machine\");",
  "/* não mexa: funciona */",
  "} else { reboot(); }",
  "bit.debug({ verbose: true });",
  "segfault(0xDEADBEEF);",
  "deploy && pray();",
  "if (friday) return;",
  "let cafe = cafe * 2;"
];

const BG_LINE_H = 18;
const BG_LINES = 50;
const bgCodeCanvas = (() => {
  const off = document.createElement("canvas");
  off.width = W;
  off.height = BG_LINES * BG_LINE_H;
  const o = off.getContext("2d");
  o.font = "12px monospace";
  o.textBaseline = "top";
  let indent = 0;
  for (let i = 0; i < BG_LINES; i++) {
    const line = CODE_SNIPPETS[Math.floor(Math.random() * CODE_SNIPPETS.length)];
    if (line.startsWith("}")) indent = Math.max(0, indent - 1);
    const y = i * BG_LINE_H + 3;
    o.fillStyle = "rgba(230, 237, 243, 0.05)";
    o.fillText(String(i + 1).padStart(3, " "), 8, y);
    o.fillStyle = "rgba(230, 237, 243, 0.08)";
    o.fillText("  ".repeat(indent) + line, 48, y);
    if (line.endsWith("{")) indent = Math.min(4, indent + 1);
  }
  return off;
})();

// Scanlines de CRT, pré-renderizadas
const scanlineCanvas = (() => {
  const off = document.createElement("canvas");
  off.width = W;
  off.height = H;
  const o = off.getContext("2d");
  o.fillStyle = "rgba(0, 0, 0, 0.12)";
  for (let y = 0; y < H; y += 3) o.fillRect(0, y, W, 1);
  return off;
})();

function drawBackground(context, now) {
  context.fillStyle = CONFIG.COLORS.BG;
  context.fillRect(0, 0, W, H);
  const h = bgCodeCanvas.height;
  const offset = Math.floor((now * 0.015) % h); // rolagem lenta para baixo
  context.drawImage(bgCodeCanvas, 0, offset - h);
  context.drawImage(bgCodeCanvas, 0, offset);
}

// ============================================================
// 3. EFEITOS (chamados via GAME_EVENTS)
// ============================================================
function spawnFloatingText(x, y, text, color = CONFIG.COLORS.AMBER, size = 16) {
  try {
    floatingTexts.push({ x, y, text, color, size, born: performance.now() });
    if (floatingTexts.length > 40) floatingTexts.shift();
  } catch (e) { /* ignora */ }
}

function triggerScreenShake(color = CONFIG.COLORS.BUG_RED) {
  try {
    const now = performance.now();
    shakeUntil = now + SHAKE_DURATION;
    flashUntil = now + SHAKE_DURATION;
    flashColor = color;
  } catch (e) { /* ignora */ }
}

function getShakeOffset(now) {
  if (now >= shakeUntil) return { x: 0, y: 0 };
  const k = (shakeUntil - now) / SHAKE_DURATION; // decai até 0
  return {
    x: Math.round((Math.random() * 2 - 1) * SHAKE_AMPLITUDE * k),
    y: Math.round((Math.random() * 2 - 1) * SHAKE_AMPLITUDE * k)
  };
}

function drawFloatingTexts(context, now) {
  floatingTexts = floatingTexts.filter((f) => now - f.born < FLOAT_LIFE);
  context.textAlign = "center";
  for (const f of floatingTexts) {
    const t = (now - f.born) / FLOAT_LIFE;
    context.globalAlpha = 1 - t * t;
    context.font = `bold ${f.size}px monospace`;
    context.fillStyle = "rgba(13, 17, 23, 0.8)";
    context.fillText(f.text, f.x + 1, f.y - t * 40 + 1);
    context.fillStyle = f.color;
    context.fillText(f.text, f.x, f.y - t * 40);
  }
  context.globalAlpha = 1;
}

function drawDamageFlash(context, now) {
  if (now >= flashUntil) return;
  const k = (flashUntil - now) / SHAKE_DURATION;
  context.save();
  context.globalAlpha = 0.5 * k;
  context.strokeStyle = flashColor;
  context.lineWidth = 12;
  context.strokeRect(6, 6, W - 12, H - 12);
  context.globalAlpha = 0.08 * k;
  context.fillStyle = flashColor;
  context.fillRect(0, 0, W, H);
  context.restore();
}

// ============================================================
// 4. DESENHO PRINCIPAL
// ============================================================
function draw() {
  const c = document.getElementById("gameCanvas");
  const context = c.getContext("2d");
  const now = performance.now();

  context.imageSmoothingEnabled = false;
  installRendererHooks();
  const frameDt = Math.min(100, Math.max(0, now - (lastFrameAt || now)));
  lastFrameAt = now;
  uiButtons = [];
  if (gameState !== "MENU") uiScreen = "MAIN";
  syncMusicWithState();

  drawBackground(context, now);

  if (gameState === "MENU") {
    drawMenu(context);
    finishFrame(context, c, now);
    return;
  }

  // --- MUNDO + HUD (com screen shake) ---
  const shake = getShakeOffset(now);
  context.save();
  context.translate(shake.x, shake.y);

  for (let i = 0; i < lagZones.length; i++) {
    drawLagZone(context, lagZones[i], i, now);
  }

  for (const item of items) {
    const spr = item.type === "COFFEE" ? SPRITES.coffee : SPRITES.shieldItem;
    const bob = Math.round(Math.sin(now / 200 + item.x) * 1);
    context.drawImage(spr, Math.round(item.x), Math.round(item.y) + bob);
  }

  for (let i = 0; i < bugs.length; i++) {
    const bug = bugs[i];
    const frameSpeed = currentPhase === 3 ? 90 : 140;
    const frame = (Math.floor(now / frameSpeed) + i) % 2;
    context.drawImage(SPRITES.bug[frame], Math.round(bug.x), Math.round(bug.y), bug.size, bug.size);
  }

  drawBit(context, now);
  drawPhaseHints(context, frameDt);

  for (const bullet of bullets) {
    context.save();
    context.translate(bullet.x, bullet.y);
    context.rotate(bullet.angle);
    context.drawImage(SPRITES.bullet, -10, -3);
    context.restore();
  }

  drawFloatingTexts(context, now);

  // --- HUD (Conforme GDD) ---
  drawHUD(context);
  context.restore();

  drawDamageFlash(context, now);

  // --- TELAS SOBREPOSTAS ---
  if (gameState === "PAUSADO") {
    drawOverlay(context, "PAUSADO", CONFIG.COLORS.AMBER, "Pressione ESC para continuar", [
      { label: "CONTINUAR", action: () => { gameState = "JOGANDO"; } },
      { label: "REINICIAR FASE", action: restartPhase },
      { type: "volume" },
      { label: "SAIR PARA O MENU", color: CONFIG.COLORS.BUG_RED, action: exitToMenu }
    ]);
  } else if (gameState === "FIM_FASE") {
    drawOverlay(
      context,
      "BUILD OK!",
      CONFIG.COLORS.TERMINAL_GREEN,
      `Bônus de vidas: +${lastLifeBonus} pts | Pressione ENTER para próxima fase`,
      [{
        label: "PRÓXIMA FASE",
        action: () => {
          setupPhase(currentPhase + 1);
          gameState = "JOGANDO";
        }
      }]
    );
    drawPhaseBadges(context, 400);
  } else if (gameState === "GAME_OVER") {
    drawEndScreen(context, "BUILD FALHOU", CONFIG.COLORS.BUG_RED);
  } else if (gameState === "VITORIA") {
    drawEndScreen(context, "DEPLOY CONCLUÍDO!", CONFIG.COLORS.TERMINAL_GREEN);
  }

  finishFrame(context, c, now);
}

// ============================================================
// 4b. GANCHOS DO RENDERER: badges, dicas e snapshot da fase
// ============================================================
// O renderer se inscreve nos ganchos de GAME_EVENTS sem alterar core.js: no 1º quadro,
// cada gancho é envolvido para chamar o original e depois a função do renderer.
let rendererHooksInstalled = false;
let lastFrameAt = 0;

function installRendererHooks() {
  if (rendererHooksInstalled || typeof GAME_EVENTS === "undefined") return;
  rendererHooksInstalled = true;
  const listen = (name, fn) => {
    const original = GAME_EVENTS[name];
    GAME_EVENTS[name] = (...args) => {
      if (original) original(...args);
      try { fn(...args); } catch (e) { console.error(e); }
    };
  };
  listen("onPhaseStart", onRendererPhaseStart);
  listen("onBugHit", (x, y, c) => { phaseStats.maxCombo = Math.max(phaseStats.maxCombo, c); });
  listen("onPhaseWin", evaluatePhaseBadges);
  listen("onVictory", evaluatePhaseBadges);
  listen("onShoot", () => { hints.shot = true; });
}

// --- Badges (por partida) ---
const BADGE_DEFS = [
  { id: "ZERO_WARNINGS", name: "0 WARNINGS", desc: "sem perder vida", color: CONFIG.COLORS.TERMINAL_GREEN },
  { id: "COMBO_X5", name: "COMBO x5", desc: "combo 5 ou mais", color: CONFIG.COLORS.AMBER },
  { id: "REFACTOR", name: "REFACTOR RÁPIDO", desc: "+20s sobrando", color: CONFIG.COLORS.ICE_WHITE }
];
let phaseStats = { phase: 0, livesAtStart: 0, maxCombo: 0 };
let lastPhaseBadges = [];  // badges da fase que acabou de terminar
let runBadges = {};        // fase -> [ids] da partida atual
let phaseSnapshot = null;  // para "Reiniciar fase"

function onRendererPhaseStart(phase) {
  if (phase === 1) runBadges = {};
  delete runBadges[phase];
  phaseStats = { phase, livesAtStart: bit.lives, maxCombo: 0 };
  lastPhaseBadges = [];
  phaseSnapshot = { score, lives: bit.lives, hasShield: bit.hasShield };
  hints = phase === 1
    ? { active: true, elapsed: 0, startX: bit.x, startY: bit.y, moved: false, shot: false, fade: 1 }
    : { active: false };
  lastSavedEntry = null;
  onlineSubmit = "IDLE";
}

function evaluatePhaseBadges() {
  const earned = [];
  if (bit.lives >= phaseStats.livesAtStart) earned.push("ZERO_WARNINGS");
  if (phaseStats.maxCombo >= 5) earned.push("COMBO_X5");
  if (phaseTimer > 20) earned.push("REFACTOR");
  lastPhaseBadges = earned;
  runBadges[currentPhase] = earned;
}

function drawBadgeCard(context, def, x, y, earned, subtitle) {
  const w = 170, h = 46;
  context.globalAlpha = earned ? 1 : 0.3;
  context.fillStyle = "rgba(13, 17, 23, 0.9)";
  context.fillRect(x, y, w, h);
  context.strokeStyle = def.color;
  context.lineWidth = 2;
  context.strokeRect(x + 1, y + 1, w - 2, h - 2);
  context.drawImage(SPRITES.badges[def.id], x + 9, y + 11);
  context.textAlign = "left";
  context.fillStyle = def.color;
  context.font = "bold 12px monospace";
  context.fillText(def.name, x + 42, y + 20);
  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "11px monospace";
  context.fillText(subtitle, x + 42, y + 36);
  context.globalAlpha = 1;
}

// BUILD OK: badges da fase (conquistadas acesas, as outras apagadas)
function drawPhaseBadges(context, y) {
  context.textAlign = "center";
  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "bold 13px monospace";
  const n = lastPhaseBadges.length;
  context.fillText(n ? `BADGES DA FASE (${n}/3)` : "NENHUMA BADGE NESTA FASE", W / 2, y + 12);
  const x0 = W / 2 - (3 * 170 + 2 * 12) / 2;
  BADGE_DEFS.forEach((def, i) => {
    const got = lastPhaseBadges.includes(def.id);
    drawBadgeCard(context, def, x0 + i * 182, y + 24, got, got ? "CONQUISTADA!" : def.desc);
  });
}

// Vitória: resumo da partida (em quantas fases cada badge saiu)
function drawRunBadgeSummary(context, y) {
  const x0 = W / 2 - (3 * 170 + 2 * 12) / 2;
  BADGE_DEFS.forEach((def, i) => {
    const count = Object.values(runBadges).filter((ids) => ids.includes(def.id)).length;
    drawBadgeCard(context, def, x0 + i * 182, y, count > 0, `${count}/3 fases`);
  });
}

// --- Pausa: reiniciar fase e sair ---
function restartPhase() {
  if (!phaseSnapshot) return;
  score = phaseSnapshot.score;
  bit.lives = phaseSnapshot.lives;
  bit.hasShield = phaseSnapshot.hasShield;
  input.mouse.isDown = false;
  setupPhase(currentPhase);
  gameState = "JOGANDO";
}

// Abandona a partida (sem salvar no ranking) e volta ao menu.
// O próximo JOGAR/ENTER chama startNewGame(), que zera tudo.
function exitToMenu() {
  input.mouse.isDown = false;
  uiScreen = "MAIN";
  gameState = "MENU";
}

// --- Dicas da fase 1 ---
let hints = { active: false };
const HINT_LINES = [
  "WASD / SETAS: MOVER",
  "MOUSE: MIRAR E CLICAR: ATIRAR",
  "ABATA OS BUGS ANTES DE CHEGAREM À BASE"
];

function drawPhaseHints(context, dtMs) {
  if (!hints.active || currentPhase !== 1 || gameState !== "JOGANDO") return;
  hints.elapsed += dtMs;
  if (Math.abs(bit.x - hints.startX) > 4 || Math.abs(bit.y - hints.startY) > 4) hints.moved = true;
  if (hints.elapsed > 12000 || (hints.moved && hints.shot)) {
    hints.fade -= dtMs / 500;
    if (hints.fade <= 0) { hints.active = false; return; }
  }

  const cx = Math.max(150, Math.min(W - 150, bit.x + bit.size / 2));
  const above = bit.y > 150;
  const y0 = above ? bit.y - 66 : bit.y + bit.size + 22;
  context.save();
  context.globalAlpha = Math.max(0, hints.fade);
  context.textAlign = "center";
  context.font = "bold 12px monospace";
  HINT_LINES.forEach((line, i) => {
    const y = y0 + i * 18;
    const w = context.measureText(line).width + 12;
    context.fillStyle = "rgba(13, 17, 23, 0.55)";
    context.fillRect(Math.round(cx - w / 2), y - 12, Math.round(w), 16);
    context.fillStyle = "rgba(230, 237, 243, 0.75)";
    context.fillText(line, cx, y);
  });
  context.restore();
}

// --- Nickname: escolhido no menu, antes de jogar ---
const NICKNAME_KEY = "softwar_nickname";
const NAME_MAX = 12;
let playerNickname = "BIT";
let nicknameSaved = false;   // false até o jogador confirmar um nick pela 1ª vez
try {
  const saved = localStorage.getItem(NICKNAME_KEY);
  // Só aceita o que a própria tela NICKNAME grava; qualquer outra coisa vira "BIT"
  if (saved && /^[A-Z0-9 _-]{1,12}$/.test(saved) && saved.trim()) {
    playerNickname = saved;
    nicknameSaved = true;
  }
} catch (e) { /* localStorage indisponível: segue com "BIT" */ }

// Estado da tela NICKNAME: texto em edição e se o jogo começa ao confirmar
let nickEntry = { text: "", startAfter: false };

function openNicknameScreen(startAfter = false) {
  nickEntry = { text: nicknameSaved ? playerNickname : "", startAfter };
  uiScreen = "NICKNAME";
}

function confirmNickname() {
  playerNickname = cleanPlayerName(nickEntry.text); // mesma limpeza do ranking (core.js)
  nicknameSaved = true;
  try { localStorage.setItem(NICKNAME_KEY, playerNickname); } catch (e) { /* ignora */ }
  uiScreen = "MAIN";
  if (nickEntry.startAfter) startNewGame();
}

function cancelNickname() {
  uiScreen = "MAIN";
}

function startFromMenu() {
  if (nicknameSaved) startNewGame();
  else openNicknameScreen(true);
}

// --- Salvamento automático no fim da partida (GAME_EVENTS.onScoreEntry) ---
let lastSavedEntry = null; // { name, score, onlineId } para destacar no ranking

function saveRunScore(finalScore) {
  if (scoreSaved) return; // promptSaveScore já checa; aqui é só reforço
  if (!(finalScore > 0)) return; // score 0: não salva local nem envia online
  const name = playerNickname;
  saveScoreToRanking(name, finalScore);
  const entry = { name, score: finalScore, onlineId: null };
  lastSavedEntry = entry;
  submitOnline(entry);
}

// --- Ranking online (js/online.js) ---
// Nada aqui bloqueia o jogo: as promessas só atualizam o estado quando chegam.
let onlineSubmit = "IDLE";     // IDLE, SENDING, SENT, FAILED (status do último envio)
let myOnlineIds = [];          // ids enviados nesta sessão, para destacar a linha certa
let onlineRanking = { status: "IDLE", rows: [] }; // IDLE, LOADING, OK, UNAVAILABLE
let onlineFetchSeq = 0;

function onlineReady() {
  return typeof Online !== "undefined" && Online.isAvailable();
}

function submitOnline(entry) {
  if (!onlineReady()) { onlineSubmit = "FAILED"; return; }
  onlineSubmit = "SENDING";
  Online.submitScore(entry.name, entry.score).then((res) => {
    if (res && res.ok) {
      onlineSubmit = "SENT";
      entry.onlineId = res.id;
      if (res.id != null) myOnlineIds.push(res.id);
      if (uiScreen === "RANKING") refreshOnlineRanking();
    } else {
      onlineSubmit = "FAILED";
    }
  }).catch(() => { onlineSubmit = "FAILED"; });
}

function refreshOnlineRanking() {
  if (!onlineReady()) { onlineRanking = { status: "UNAVAILABLE", rows: [] }; return; }
  const seq = ++onlineFetchSeq;
  onlineRanking = { status: "LOADING", rows: onlineRanking.rows };
  Online.fetchTop10().then((res) => {
    if (seq !== onlineFetchSeq) return; // resposta antiga: ignora
    onlineRanking = res && res.ok
      ? { status: "OK", rows: res.rows }
      : { status: "UNAVAILABLE", rows: [] };
  }).catch(() => {
    if (seq === onlineFetchSeq) onlineRanking = { status: "UNAVAILABLE", rows: [] };
  });
}

function openRankingScreen() {
  uiScreen = "RANKING";
  refreshOnlineRanking();
}

// Teclado do menu em fase de captura na window: roda antes do ENTER do core.js
// (que iniciaria o jogo) e do ESC/Backspace das sub-telas, e os bloqueia.
window.addEventListener("keydown", (e) => {
  if (gameState !== "MENU") return;

  // ENTER no menu sem nick salvo: pede o nick antes de jogar
  if (uiScreen === "MAIN" && e.code === "Enter" && !nicknameSaved) {
    e.stopImmediatePropagation();
    e.preventDefault();
    openNicknameScreen(true);
    return;
  }
  if (uiScreen !== "NICKNAME") return;

  e.stopImmediatePropagation();
  if (e.key === "Enter") { e.preventDefault(); try { playClick(); } catch (err) { /* ignora */ } confirmNickname(); return; }
  if (e.key === "Escape") { e.preventDefault(); cancelNickname(); return; }
  if (e.key === "Backspace") { e.preventDefault(); nickEntry.text = nickEntry.text.slice(0, -1); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.length === 1 && /^[A-Za-z0-9 _-]$/.test(e.key)) {
    e.preventDefault();
    if (nickEntry.text.length < NAME_MAX) nickEntry.text += e.key.toUpperCase();
  }
}, true);

// Campo de texto desenhado no canvas (cursor piscando e contador)
function drawNicknameField(context, y) {
  const fw = 320, fh = 44, fx = W / 2 - fw / 2, fy = y;
  context.fillStyle = "rgba(13, 17, 23, 0.95)";
  context.fillRect(fx, fy, fw, fh);
  context.strokeStyle = CONFIG.COLORS.TERMINAL_GREEN;
  context.lineWidth = 2;
  context.strokeRect(fx + 1, fy + 1, fw - 2, fh - 2);

  context.textAlign = "left";
  context.font = "bold 20px monospace";
  context.fillStyle = CONFIG.COLORS.TERMINAL_GREEN;
  const prefix = "> " + nickEntry.text;
  context.fillText(prefix, fx + 14, fy + 29);
  if (Math.floor(performance.now() / 450) % 2 === 0 && nickEntry.text.length < NAME_MAX) {
    const cw = context.measureText(prefix).width;
    context.fillRect(fx + 14 + cw + 2, fy + 31, 11, 3);
  }
  context.textAlign = "right";
  context.font = "12px monospace";
  context.fillStyle = "rgba(230, 237, 243, 0.5)";
  context.fillText(`${nickEntry.text.length}/${NAME_MAX}`, fx + fw - 10, fy + 28);
}

// Sub-tela NICKNAME (mesma estrutura da tela VOLUME)
function drawNicknameScreen(context) {
  drawGlowTitle(context, "NICKNAME", W / 2, 80, CONFIG.COLORS.AMBER, 36);

  context.textAlign = "center";
  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "14px monospace";
  context.fillText("Como você quer aparecer no ranking?", W / 2, 150);

  drawNicknameField(context, 180);

  context.textAlign = "center";
  context.fillStyle = "rgba(230, 237, 243, 0.7)";
  context.font = "12px monospace";
  context.fillText("ENTER confirma (vazio = BIT)  ·  ESC volta", W / 2, 248);

  registerButton(context, W / 2 - 130, 280, 260, 42, "CONFIRMAR", confirmNickname);
  registerButton(context, W / 2 - 110, 500, 220, 42, "VOLTAR", cancelNickname);
}

// Trilha pausa no PAUSADO/MENU e volta ao JOGANDO (início/fim ficam nos ganchos GAME_EVENTS)
function syncMusicWithState() {
  try {
    if (gameState === "JOGANDO") Music.resume();
    else if (gameState === "PAUSADO" || gameState === "MENU") Music.pause();
  } catch (e) { /* ignora */ }
}

function finishFrame(context, c, now) {
  context.drawImage(scanlineCanvas, 0, 0);
  const hovering = uiButtons.some((b) => isPointInButton(input.mouse.x, input.mouse.y, b));
  const cursor = hovering ? "pointer" : "crosshair";
  if (c.style.cursor !== cursor) c.style.cursor = cursor;
}

function drawBit(context, now) {
  const cx = bit.x + bit.size / 2;
  const cy = bit.y + bit.size / 2;
  const aim = Math.atan2(input.mouse.y - cy, input.mouse.x - cx);
  const faceLeft = input.mouse.x < cx;

  // Linha de mira (mantida do protótipo)
  context.strokeStyle = "rgba(57, 255, 136, 0.2)";
  context.lineWidth = 1;
  context.setLineDash([4, 6]);
  context.beginPath();
  context.moveTo(cx, cy);
  context.lineTo(input.mouse.x, input.mouse.y);
  context.stroke();
  context.setLineDash([]);

  const isBlinking = bit.invulnTimer > 0 && Math.floor(bit.invulnTimer * 12) % 2 === 0;
  if (!isBlinking) {
    const x = Math.round(bit.x);
    const y = Math.round(bit.y);
    const spr = characterSprites();

    // Glitch cromático dentro da Zona de Lag
    if (bit.inLagZone) {
      context.globalAlpha = 0.5;
      const jitter = Math.floor(now / 60) % 2 === 0 ? 2 : -2;
      context.drawImage(faceLeft ? spr.glitchLeft : spr.glitchRight, x + jitter, y);
      context.globalAlpha = 1;
    }

    context.drawImage(faceLeft ? spr.left : spr.right, x, y);

    // Ponteiro de mira girando 360° em volta do Bit
    context.save();
    context.translate(cx, cy);
    context.rotate(aim);
    context.drawImage(SPRITES.aim, 20, -5);
    context.restore();
  }

  if (bit.hasShield) {
    const pulse = 0.55 + 0.35 * Math.sin(now / 150);
    const r = SPRITES.shieldRing.width / 2;
    context.globalAlpha = pulse;
    context.drawImage(SPRITES.shieldRing, Math.round(cx - r), Math.round(cy - r));
    context.globalAlpha = 1;
  }
}

function drawLagZone(context, zone, idx, now) {
  context.save();
  context.beginPath();
  context.rect(zone.x, zone.y, zone.w, zone.h);
  context.clip();

  context.fillStyle = CONFIG.COLORS.LAG_ZONE;
  context.fillRect(zone.x, zone.y, zone.w, zone.h);

  // Listras diagonais em movimento
  context.strokeStyle = "rgba(255, 77, 109, 0.16)";
  context.lineWidth = 6;
  const offset = (now * 0.03) % 24;
  context.beginPath();
  for (let i = -zone.h; i < zone.w + zone.h; i += 24) {
    context.moveTo(zone.x + i + offset, zone.y);
    context.lineTo(zone.x + i + offset - zone.h, zone.y + zone.h);
  }
  context.stroke();

  // Barras de "glitch" que mudam a cada ~120ms
  const slice = Math.floor(now / 120);
  for (let k = 0; k < 4; k++) {
    const r1 = pseudoRandom(slice * 7 + idx * 13 + k);
    const r2 = pseudoRandom(slice * 11 + idx * 17 + k * 3);
    const by = zone.y + Math.floor(r1 * zone.h);
    const bh = 2 + Math.floor(r2 * 5);
    const bx = zone.x + Math.floor((r2 - 0.5) * 30);
    context.fillStyle = k % 2 === 0 ? "rgba(255, 77, 109, 0.35)" : "rgba(230, 237, 243, 0.08)";
    context.fillRect(bx, by, zone.w * (0.4 + r1 * 0.6), bh);
  }
  context.restore();

  context.strokeStyle = "rgba(255, 77, 109, 0.6)";
  context.lineWidth = 1;
  context.setLineDash([6, 4]);
  context.strokeRect(zone.x + 0.5, zone.y + 0.5, zone.w - 1, zone.h - 1);
  context.setLineDash([]);

  context.textAlign = "left";
  context.font = "bold 11px monospace";
  context.fillStyle = "rgba(255, 77, 109, 0.8)";
  context.fillText("LAG_ZONE", zone.x + 4, zone.y + 13);
}

function pseudoRandom(n) {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

// ============================================================
// 5. HUD
// ============================================================
function drawHUD(context) {
  const phaseCfg = CONFIG.PHASES[currentPhase];

  // Barra de fundo
  context.fillStyle = "rgba(13, 17, 23, 0.92)";
  context.fillRect(0, 0, W, 60);
  context.fillStyle = "rgba(57, 255, 136, 0.3)";
  context.fillRect(0, 60, W, 1);

  // Esquerda: Pontos, Combo e Meta
  context.textAlign = "left";
  context.font = "bold 16px monospace";
  context.fillStyle = CONFIG.COLORS.AMBER;
  context.fillText(`PTS: ${score}`, 16, 28);
  const ptsWidth = context.measureText(`PTS: ${score}  `).width;
  context.fillStyle = combo >= 5 ? CONFIG.COLORS.TERMINAL_GREEN : CONFIG.COLORS.ICE_WHITE;
  context.fillText(`(x${combo})`, 16 + ptsWidth, 28);

  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "13px monospace";
  context.fillText(`BUGS: ${bugsKilledInPhase}/${phaseCfg.goal}`, 16, 48);

  // Barra de progresso da meta
  const barX = 130, barY = 40, barW = 100, barH = 8;
  const progress = Math.min(1, bugsKilledInPhase / phaseCfg.goal);
  context.fillStyle = "rgba(230, 237, 243, 0.12)";
  context.fillRect(barX, barY, barW, barH);
  context.fillStyle = CONFIG.COLORS.TERMINAL_GREEN;
  context.fillRect(barX, barY, Math.round(barW * progress), barH);

  // Centro: Fase + Cronômetro (vermelho nos últimos 10s)
  context.textAlign = "center";
  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "14px monospace";
  context.fillText(phaseCfg.name, W / 2, 24);

  const timeLeft = Math.ceil(phaseTimer);
  context.fillStyle = timeLeft <= 10 ? CONFIG.COLORS.BUG_RED : CONFIG.COLORS.ICE_WHITE;
  context.font = "bold 20px monospace";
  context.fillText(`${timeLeft}s`, W / 2, 48);

  // Direita: Vidas (corações em pixel art)
  const lives = Math.max(0, bit.lives);
  if (lives === 0) {
    context.textAlign = "right";
    context.fillStyle = CONFIG.COLORS.BUG_RED;
    context.font = "bold 18px monospace";
    context.fillText("0 VIDAS", W - 16, 28);
  } else {
    const hw = SPRITES.heart.width;
    for (let i = 0; i < lives; i++) {
      context.drawImage(SPRITES.heart, W - 16 - (i + 1) * (hw + 6) + 6, 14);
    }
  }
  if (bit.hasShield) {
    context.textAlign = "right";
    context.fillStyle = CONFIG.COLORS.TERMINAL_GREEN;
    context.font = "bold 12px monospace";
    context.fillText("FIREWALL ON", W - 16, 48);
  }
}

// ============================================================
// 6. BOTÕES
// ============================================================
function registerButton(context, x, y, w, h, label, action, color = CONFIG.COLORS.TERMINAL_GREEN, opts = {}) {
  const btn = { x, y, w, h, label, action, state: gameState, screen: uiScreen, ...opts };
  uiButtons.push(btn);
  drawButton(context, btn, color);
  return btn;
}

// Card de personagem: área clicável registrada como botão, mas com desenho próprio
function registerCharacterCard(context, x, y, w, h, name) {
  const btn = {
    x, y, w, h, label: name, state: gameState, screen: uiScreen,
    silent: true, // o próprio selectCharacter toca latido/miado
    action: () => selectCharacter(name)
  };
  uiButtons.push(btn);

  const hover = isPointInButton(input.mouse.x, input.mouse.y, btn);
  const selected = selectedCharacter === name;
  const color = selected ? CONFIG.COLORS.AMBER : CONFIG.COLORS.TERMINAL_GREEN;

  context.fillStyle = selected ? "rgba(255, 176, 0, 0.12)" : hover ? "rgba(57, 255, 136, 0.1)" : "rgba(13, 17, 23, 0.85)";
  context.fillRect(x, y, w, h);
  context.strokeStyle = color;
  context.globalAlpha = selected || hover ? 1 : 0.5;
  context.lineWidth = selected ? 3 : 2;
  context.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  context.globalAlpha = 1;

  const bob = selected ? Math.round(Math.sin(performance.now() / 250) * 2) : 0;
  const big = SPRITES.characters[name].big;
  context.drawImage(big, Math.round(x + w / 2 - big.width / 2), y + 10 + bob);

  context.textAlign = "center";
  context.font = "bold 15px monospace";
  context.fillStyle = selected ? CONFIG.COLORS.AMBER : hover ? CONFIG.COLORS.TERMINAL_GREEN : CONFIG.COLORS.ICE_WHITE;
  context.fillText(selected ? `> ${name} <` : name, x + w / 2, y + h - 12);
}

function isPointInButton(px, py, b) {
  return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
}

function drawButton(context, btn, color) {
  const hover = isPointInButton(input.mouse.x, input.mouse.y, btn);

  context.fillStyle = hover ? color : "rgba(13, 17, 23, 0.85)";
  context.fillRect(btn.x, btn.y, btn.w, btn.h);
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.strokeRect(btn.x + 1, btn.y + 1, btn.w - 2, btn.h - 2);

  // "Cantos" em pixel art
  context.fillStyle = CONFIG.COLORS.BG;
  context.fillRect(btn.x, btn.y, 2, 2);
  context.fillRect(btn.x + btn.w - 2, btn.y, 2, 2);
  context.fillRect(btn.x, btn.y + btn.h - 2, 2, 2);
  context.fillRect(btn.x + btn.w - 2, btn.y + btn.h - 2, 2, 2);

  context.textAlign = "center";
  context.font = "bold 16px monospace";
  context.fillStyle = hover ? CONFIG.COLORS.BG : color;
  const text = hover && !btn.compact ? `> ${btn.label} <` : btn.label;
  context.fillText(text, btn.x + btn.w / 2, btn.y + btn.h / 2 + 6);
}

// Cliques: converte para coordenadas do canvas como o input.js faz
canvas.addEventListener("click", (e) => {
  try {
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);

    for (const b of uiButtons) {
      // O botão só vale se a tela ainda for a mesma em que ele foi desenhado
      if (b.state !== gameState || b.screen !== uiScreen) continue;
      if (isPointInButton(px, py, b)) {
        b.action();
        if (!b.silent) playClick();
        break;
      }
    }
  } catch (err) {
    console.error(err);
  }
});

// ESC / Backspace voltam das sub-telas do menu (o core ignora ESC no MENU).
// Setas ESQUERDA/DIREITA trocam o personagem no menu principal (ENTER continua no core).
window.addEventListener("keydown", (e) => {
  if (gameState !== "MENU") return;
  if (uiScreen !== "MAIN" && (e.code === "Escape" || e.code === "Backspace")) {
    uiScreen = "MAIN";
  } else if (uiScreen === "MAIN" && (e.code === "ArrowLeft" || e.code === "ArrowRight")) {
    const dir = e.code === "ArrowLeft" ? -1 : 1;
    const idx = CHARACTERS.indexOf(selectedCharacter);
    selectCharacter(CHARACTERS[(idx + dir + CHARACTERS.length) % CHARACTERS.length]);
  }
});

// ============================================================
// 7. TELAS
// ============================================================
function drawGlowTitle(context, text, x, y, color, size) {
  context.textAlign = "center";
  context.font = `bold ${size}px monospace`;
  context.save();
  context.shadowColor = color;
  context.shadowBlur = 16;
  context.fillStyle = color;
  context.fillText(text, x, y);
  context.restore();
}

function drawGlitchTitle(context, text, x, y, color, size, now) {
  context.textAlign = "center";
  context.font = `bold ${size}px monospace`;
  const glitch = Math.floor(now / 90) % 9 === 0 ? 4 : 1;
  context.fillStyle = "rgba(255, 77, 109, 0.6)";
  context.fillText(text, x - glitch, y);
  context.fillStyle = "rgba(230, 237, 243, 0.35)";
  context.fillText(text, x + glitch, y);
  drawGlowTitle(context, text, x, y, color, size);
}

function drawMenu(context) {
  const now = performance.now();

  if (uiScreen === "HELP") {
    drawHelpScreen(context, now);
    return;
  }
  if (uiScreen === "RANKING") {
    drawRankingScreen(context);
    return;
  }
  if (uiScreen === "VOLUME") {
    drawVolumeScreen(context);
    return;
  }
  if (uiScreen === "NICKNAME") {
    drawNicknameScreen(context);
    return;
  }

  drawGlowTitle(context, "SoftWAR!", W / 2, 76, CONFIG.COLORS.TERMINAL_GREEN, 52);

  const cursor = Math.floor(now / 500) % 2 === 0 ? "_" : " ";
  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "14px monospace";
  context.fillText(`> escolha seu dev${cursor}`, W / 2, 106);

  // Cards de personagem lado a lado + bugs decorativos
  const cw = 150, ch = 120, cy = 124;
  registerCharacterCard(context, W / 2 - cw - 10, cy, cw, ch, "PUG");
  registerCharacterCard(context, W / 2 + 10, cy, cw, ch, "GATO");
  const bob = Math.round(Math.sin(now / 300) * 3);
  context.drawImage(SPRITES.bugBig, W / 2 - 250, 160 + bob);
  context.drawImage(SPRITES.bugBig, W / 2 + 208, 166 - bob);

  // 5 botões de 36px com passo de 44px: de 258 a 470, deixando espaço para as dicas
  const bw = 260, bh = 36, bx = W / 2 - bw / 2, by = 258, step = 44;
  registerButton(context, bx, by, bw, bh, "JOGAR", startFromMenu);
  registerButton(context, bx, by + step, bw, bh, "COMO JOGAR", () => { uiScreen = "HELP"; });
  registerButton(context, bx, by + step * 2, bw, bh, "RANKING", openRankingScreen);
  // VOLUME abre a sub-tela com o controle de nível e o liga/desliga do som
  registerButton(
    context, bx, by + step * 3, bw, bh,
    `VOLUME: ${soundEnabled ? `${volumeLevel}%` : "MUDO"}`,
    () => { uiScreen = "VOLUME"; },
    soundEnabled ? CONFIG.COLORS.AMBER : "#8B949E"
  );
  // NICK abre a sub-tela NICKNAME para editar o nome usado no ranking
  registerButton(
    context, bx, by + step * 4, bw, bh,
    `NICK: ${playerNickname}`,
    () => openNicknameScreen(false),
    CONFIG.COLORS.AMBER
  );

  context.textAlign = "center";
  context.fillStyle = "rgba(230, 237, 243, 0.6)";
  context.font = "13px monospace";
  context.fillText("No menu: ◄ / ► escolhem o personagem", W / 2, 500);
  context.fillText("WASD / Setas: Mover  |  Mouse: Mirar e Atirar  |  ESC: Pausar", W / 2, 520);
  context.fillStyle = CONFIG.COLORS.AMBER;
  context.font = "bold 14px monospace";
  context.fillText("Pressione ENTER para Jogar", W / 2, 554);
}

// Controle de volume reutilizável (menu; também pensado para a pausa): [−] nível [+]
const VOLUME_CONTROL_W = 40 + 4 + 68 + 4 + 40;
function drawVolumeControl(context, x, y, h) {
  const muted = !soundEnabled;
  const color = muted ? "#8B949E" : CONFIG.COLORS.AMBER;
  registerButton(context, x, y, 40, h, "−", () => changeVolume(-10), color, { compact: true });
  registerButton(context, x + 40 + 4 + 68 + 4, y, 40, h, "+", () => changeVolume(10), color, { compact: true });

  // Nível: texto + 10 segmentos
  const bx = x + 44, bw = 68;
  context.fillStyle = "rgba(13, 17, 23, 0.85)";
  context.fillRect(bx, y, bw, h);
  context.textAlign = "center";
  context.font = "bold 14px monospace";
  context.fillStyle = color;
  context.fillText(muted ? "MUDO" : `${volumeLevel}%`, bx + bw / 2, y + 18);
  const segs = volumeLevel / 10;
  for (let i = 0; i < 10; i++) {
    context.fillStyle = i < segs ? color : "rgba(230, 237, 243, 0.15)";
    context.fillRect(bx + 4 + i * 6, y + h - 12, 4, 6);
  }
}

// Personagem escolhido em destaque nas telas de fim (BUILD OK / FALHOU / DEPLOY)
function drawChosenCharacter(context, cx, y) {
  const big = characterSprites().big;
  const bob = Math.round(Math.sin(performance.now() / 250) * 3);
  context.drawImage(big, Math.round(cx - big.width / 2), y + bob);
}

function drawHelpScreen(context, now) {
  drawGlowTitle(context, "COMO JOGAR", W / 2, 80, CONFIG.COLORS.TERMINAL_GREEN, 36);

  const rows = [
    { spr: characterSprites().right, text: `Você é o ${selectedCharacter === "PUG" ? "Pug" : "Gato"}. WASD / Setas para mover.` },
    { spr: SPRITES.aim, text: "Mire com o mouse e segure o botão para atirar." },
    { spr: SPRITES.bug[Math.floor(now / 140) % 2], text: "Abata bugs (+10). Se um passar, você perde vida." },
    { spr: SPRITES.coffee, text: "Café: +50 pontos (a partir da fase 2)." },
    { spr: SPRITES.shieldItem, text: "Firewall: bloqueia o próximo dano." },
    { spr: null, text: "Zona de Lag (fase 3): deixa o Bit lento." },
    { spr: null, text: "Bata a meta de bugs antes dos 60s. ESC pausa." }
  ];

  context.textAlign = "left";
  context.font = "15px monospace";
  rows.forEach((row, i) => {
    const y = 130 + i * 50;
    if (row.spr) {
      context.drawImage(row.spr, 130 + (32 - row.spr.width) / 2, y + (32 - row.spr.height) / 2);
    } else if (i === 5) {
      context.fillStyle = CONFIG.COLORS.LAG_ZONE;
      context.fillRect(130, y + 2, 32, 28);
      context.strokeStyle = "rgba(255, 77, 109, 0.6)";
      context.strokeRect(130.5, y + 2.5, 31, 27);
    } else {
      context.fillStyle = CONFIG.COLORS.AMBER;
      context.font = "bold 15px monospace";
      context.fillText("60s", 132, y + 21);
      context.font = "15px monospace";
    }
    context.fillStyle = CONFIG.COLORS.ICE_WHITE;
    context.fillText(row.text, 180, y + 21);
  });

  registerButton(context, W / 2 - 110, 500, 220, 42, "VOLTAR", () => { uiScreen = "MAIN"; });
}

// Sub-tela VOLUME: [−] nível [+] e o botão para desativar/ativar o som
function drawVolumeScreen(context) {
  drawGlowTitle(context, "VOLUME", W / 2, 80, CONFIG.COLORS.AMBER, 36);

  context.textAlign = "center";
  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "14px monospace";
  context.fillText("Ajuste o volume da música e dos efeitos", W / 2, 150);

  drawVolumeControl(context, W / 2 - VOLUME_CONTROL_W / 2, 190, 42);
  registerButton(
    context, W / 2 - 130, 260, 260, 42,
    soundEnabled ? "DESATIVAR SOM" : "ATIVAR SOM",
    () => setSoundEnabled(!soundEnabled),
    soundEnabled ? CONFIG.COLORS.BUG_RED : CONFIG.COLORS.TERMINAL_GREEN
  );

  context.textAlign = "center";
  context.fillStyle = "rgba(230, 237, 243, 0.6)";
  context.font = "12px monospace";
  context.fillText("O volume também pode ser ajustado na pausa (ESC).", W / 2, 340);

  registerButton(context, W / 2 - 110, 500, 220, 42, "VOLTAR", () => { uiScreen = "MAIN"; });
}

// Tela RANKING: top 10 online; sem chaves ou sem rede, cai para o ranking local
function drawRankingScreen(context) {
  drawGlowTitle(context, "RANKING", W / 2, 70, CONFIG.COLORS.AMBER, 36);
  const status = onlineRanking.status;

  if (status === "OK") {
    const rows = onlineRanking.rows;
    const mine = rows.findIndex((r) => r.id != null && myOnlineIds.includes(r.id));
    drawRankingTable(context, 110, "--- TOP 10 ONLINE ---", rows, 10, mine, "Nenhum placar online ainda.");
    if (lastSavedEntry && onlineSubmit === "SENT" && mine === -1) {
      context.textAlign = "center";
      context.fillStyle = "rgba(230, 237, 243, 0.6)";
      context.font = "12px monospace";
      context.fillText("Seu placar ficou fora do TOP 10 online.", W / 2, 110 + 30 + Math.max(1, rows.length) * 24);
    }
  } else if (status === "LOADING" || status === "IDLE") {
    context.textAlign = "center";
    context.fillStyle = CONFIG.COLORS.TERMINAL_GREEN;
    context.font = "bold 16px monospace";
    const dots = ".".repeat(1 + (Math.floor(performance.now() / 300) % 3));
    context.fillText(`> conectando ao ranking online${dots}`, W / 2, 200);
  } else {
    context.textAlign = "center";
    context.fillStyle = CONFIG.COLORS.BUG_RED;
    context.font = "bold 14px monospace";
    context.fillText("RANKING ONLINE INDISPONÍVEL", W / 2, 100);
    drawRankingList(context, 128, 10, true);
  }

  // Aviso honesto sobre trapaça
  context.textAlign = "center";
  context.fillStyle = "rgba(230, 237, 243, 0.5)";
  context.font = "11px monospace";
  context.fillText("// as regras do banco barram valores absurdos,", W / 2, 448);
  context.fillText("// mas não impedem trapaça total.", W / 2, 464);

  registerButton(context, W / 2 - 110, 500, 220, 42, "VOLTAR", () => { uiScreen = "MAIN"; });
}

// Status do envio online, mostrado nas telas de fim após confirmar o apelido
function drawOnlineSubmitStatus(context, y) {
  if (!lastSavedEntry || onlineSubmit === "IDLE") return;
  const msg = {
    SENDING: ["> enviando para o ranking online...", CONFIG.COLORS.ICE_WHITE],
    SENT: ["> placar enviado ao ranking online", CONFIG.COLORS.TERMINAL_GREEN],
    FAILED: ["RANKING ONLINE INDISPONÍVEL: salvo só neste computador", CONFIG.COLORS.BUG_RED]
  }[onlineSubmit];
  if (!msg) return;
  context.textAlign = "center";
  context.fillStyle = msg[1];
  context.font = "12px monospace";
  context.fillText(msg[0], W / 2, y);
}

function drawOverlay(context, title, color, subtitle, buttons = []) {
  context.fillStyle = "rgba(13, 17, 23, 0.85)";
  context.fillRect(0, 0, W, H);

  if (gameState === "FIM_FASE") drawChosenCharacter(context, W / 2, 150);
  drawGlowTitle(context, title, W / 2, H / 2 - 40, color, 40);

  context.textAlign = "center";
  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "16px monospace";
  context.fillText(subtitle, W / 2, H / 2);

  // Botões empilhados; { type: "volume" } desenha a linha [−] nível [+]
  const bw = 240, bh = 42;
  buttons.forEach((b, i) => {
    const y = H / 2 + 36 + i * 54;
    if (b.type === "volume") {
      drawVolumeControl(context, W / 2 - VOLUME_CONTROL_W / 2, y, bh);
      return;
    }
    registerButton(context, W / 2 - bw / 2, y, bw, bh, b.label, b.action, b.color || color);
  });
}

function drawEndScreen(context, title, color) {
  const now = performance.now();
  const victory = gameState === "VITORIA";
  context.fillStyle = "rgba(13, 17, 23, 0.9)";
  context.fillRect(0, 0, W, H);

  if (victory) {
    drawGlowTitle(context, title, W / 2, 76, color, 40);
  } else {
    drawGlitchTitle(context, title, W / 2, 76, color, 40, now);
  }

  context.textAlign = "center";
  context.fillStyle = CONFIG.COLORS.AMBER;
  context.font = "bold 20px monospace";
  context.fillText(`PONTUAÇÃO FINAL: ${score}`, W / 2, 112);
  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "14px monospace";
  context.fillText(`JOGADOR: ${playerNickname}`, W / 2, 134);

  let y = 150;
  if (victory) {
    drawRunBadgeSummary(context, y);
    y += 62;
  }

  drawRankingList(context, y + 30, 5, true);
  drawOnlineSubmitStatus(context, 455);
  drawChosenCharacter(context, 132, y + 70);

  // Mesmos dois botões no game over e na vitória; só o rótulo do primeiro muda
  registerButton(context, W / 2 - 230, 470, 220, 42, victory ? "JOGAR NOVAMENTE" : "TENTAR DE NOVO", () => startNewGame(), color);
  registerButton(context, W / 2 + 10, 470, 220, 42, "MENU", exitToMenu, CONFIG.COLORS.AMBER);

  context.textAlign = "center";
  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "16px monospace";
  context.fillText(victory ? "Pressione ENTER para Jogar Novamente" : "Pressione ENTER para Tentar de Novo", W / 2, 545);
}

// Ranking local (localStorage), com a linha do jogador que acabou de salvar destacada
function drawRankingList(context, startY, limit = 5, highlightPlayer = false) {
  const ranking = getRanking();
  // Linha do jogador que acabou de salvar (primeira com mesmo nome e placar)
  const mine = highlightPlayer && lastSavedEntry
    ? ranking.findIndex((r) => r.name === lastSavedEntry.name && r.score === lastSavedEntry.score)
    : -1;

  drawRankingTable(context, startY, "--- TOP 10 LOCAL ---", ranking, limit, mine, "Nenhum recorde registrado ainda.");

  if (highlightPlayer && lastSavedEntry && mine === -1 && ranking.length > 0) {
    context.textAlign = "center";
    context.fillStyle = "rgba(230, 237, 243, 0.6)";
    context.font = "12px monospace";
    context.fillText("Seu placar ficou fora do TOP 10.", W / 2, startY + 30 + Math.min(limit, ranking.length) * 24);
  }
}

// Tabela estilo terminal. Os nomes vêm do jogador ou do banco: são sempre desenhados
// como texto puro com fillText (nunca viram HTML).
function drawRankingTable(context, startY, title, ranking, limit, mine, emptyText) {
  context.textAlign = "center";
  context.fillStyle = CONFIG.COLORS.TERMINAL_GREEN;
  context.font = "bold 16px monospace";
  context.fillText(title, W / 2, startY);

  context.fillStyle = CONFIG.COLORS.ICE_WHITE;
  context.font = "14px monospace";

  if (ranking.length === 0) {
    context.fillText(emptyText, W / 2, startY + 30);
    return;
  }

  const row = (entry, idx, y) => {
    const name = String(entry.name).slice(0, 12);
    const text = `#${String(idx + 1).padStart(2, " ")}  ${name.padEnd(12, " ")}  ${String(entry.score).padStart(6, " ")} pts`;
    if (idx === mine) {
      context.fillStyle = "rgba(57, 255, 136, 0.18)";
      context.fillRect(W / 2 - 170, y - 16, 340, 22);
      context.fillStyle = CONFIG.COLORS.TERMINAL_GREEN;
      context.font = "bold 14px monospace";
      context.fillText(text, W / 2, y);
      context.textAlign = "left";
      context.fillText("◄ VOCÊ", W / 2 + 176, y);
      context.textAlign = "center";
      context.font = "14px monospace";
      return;
    }
    context.fillStyle = idx === 0 ? CONFIG.COLORS.AMBER : idx < 3 ? "#FFD666" : CONFIG.COLORS.ICE_WHITE;
    context.fillText(text, W / 2, y);
  };

  ranking.slice(0, limit).forEach((entry, idx) => row(entry, idx, startY + 30 + idx * 24));
  const shown = Math.min(limit, ranking.length);

  if (mine >= limit) {
    // Jogador fora das linhas visíveis: mostra a posição dele logo abaixo
    row(ranking[mine], mine, startY + 30 + shown * 24);
  }
}
