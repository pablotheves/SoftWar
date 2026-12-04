// --- ÁUDIO PROCEDURAL COM WEB AUDIO API (Pessoa 2) ---
// Sem arquivos de áudio: tudo é gerado por osciladores.
// Qualquer falha de áudio é engolida; o jogo nunca pode cair por causa do som.

const SOUND_PREF_KEY = "softwar_sound_enabled";
const VOLUME_PREF_KEY = "softwar_volume";
const SFX_LEVEL = 0.2;    // nível do barramento de efeitos
const MUSIC_LEVEL = 0.08; // trilha bem mais baixa que os efeitos

let soundEnabled = true;
let volumeLevel = 80;     // volume do jogo: 0 a 100, em passos de 10
try {
  soundEnabled = localStorage.getItem(SOUND_PREF_KEY) !== "0";
  const v = parseInt(localStorage.getItem(VOLUME_PREF_KEY), 10);
  if (!isNaN(v)) volumeLevel = Math.max(0, Math.min(100, Math.round(v / 10) * 10));
} catch (e) { /* localStorage indisponível: mantém padrões */ }

// Grafo: [efeitos] -> sfxBus  \
//                               masterGain (volume + mudo) -> saída
//        [música]  -> musicBus /
let audioCtx = null;
let masterGain = null;
let sfxBus = null;
let musicBus = null;
let activeAudioNodes = 0; // fontes tocando agora (para verificar que não acumulam)

function masterTarget() {
  return soundEnabled ? volumeLevel / 100 : 0;
}

// AudioContext único, criado de forma preguiçosa
function getAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = masterTarget();
    masterGain.connect(audioCtx.destination);
    sfxBus = audioCtx.createGain();
    sfxBus.gain.value = SFX_LEVEL;
    sfxBus.connect(masterGain);
    musicBus = audioCtx.createGain();
    musicBus.gain.value = MUSIC_LEVEL;
    musicBus.connect(masterGain);
  }
  return audioCtx;
}

function applyMasterGain() {
  try {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(t);
    masterGain.gain.setTargetAtTime(masterTarget(), t, 0.02);
  } catch (e) { /* ignora */ }
}

// Política de autoplay: só libera o áudio após interação do usuário
function unlockAudio() {
  try {
    const ac = getAudioCtx();
    if (ac && ac.state === "suspended") ac.resume();
  } catch (e) { /* ignora */ }
}
["pointerdown", "keydown", "touchstart"].forEach((ev) =>
  window.addEventListener(ev, unlockAudio, { passive: true })
);

// Só devolve o contexto se o som estiver ligado e o contexto rodando
// (evita enfileirar sons enquanto ele ainda está suspenso)
function readyCtx() {
  if (!soundEnabled) return null;
  const ac = getAudioCtx();
  if (!ac || ac.state !== "running") return null;
  return ac;
}

// Uma voz = 1 oscilador + 1 ganho com envelope (ataque e queda), em tempo absoluto `t0`,
// ligada a um barramento. Os dois nós são desconectados quando o oscilador termina.
function voice(ac, bus, { type = "square", freq, freqEnd = 0, t0, dur = 0.1, vol = 0.5, attack = 0.005 }) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd > 0) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(gain);
  gain.connect(bus);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
  trackSource(osc, bus, [osc, gain]);
}

// Notas da trilha ainda vivas (para cortar tudo na pausa/parada)
const musicSources = new Set();

function trackSource(src, bus, nodes) {
  activeAudioNodes++;
  if (bus === musicBus) musicSources.add(src);
  src.onended = () => {
    activeAudioNodes--;
    musicSources.delete(src);
    for (const n of nodes) n.disconnect();
  };
}

// Efeito sonoro: toca agora (+ `start` segundos) no barramento de efeitos
function playTone({ start = 0, ...opts }) {
  const ac = readyCtx();
  if (!ac) return;
  voice(ac, sfxBus, { ...opts, t0: ac.currentTime + start });
}

// Ruído branco filtrado (percussão da trilha). Um único buffer reaproveitado.
let noiseBuffer = null;
function noiseHit(ac, bus, { t0, dur = 0.05, vol = 0.3, filter = "highpass", freq = 6000 }) {
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.25), ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ac.createBufferSource();
  const biquad = ac.createBiquadFilter();
  const gain = ac.createGain();
  src.buffer = noiseBuffer;
  biquad.type = filter;
  biquad.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(biquad);
  biquad.connect(gain);
  gain.connect(bus);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
  trackSource(src, bus, [src, biquad, gain]);
}

const SFX = {
  // Tiro: quadrada com pitch descendente, curtíssimo (1 oscilador por tiro)
  shoot() {
    try {
      playTone({ type: "square", freq: 880, freqEnd: 220, dur: 0.06, vol: 0.18 });
    } catch (e) { /* ignora */ }
  },

  // Abate: bip agudo que sobe com o combo (com teto)
  bugHit(combo) {
    try {
      const f = Math.min(600 + (combo || 0) * 60, 1800);
      playTone({ type: "square", freq: f, freqEnd: f * 1.5, dur: 0.08, vol: 0.3 });
    } catch (e) { /* ignora */ }
  },

  // Coleta: também sobe com o combo, mas em triângulo e com duas notas (timbre diferente)
  itemCollect(type, combo) {
    try {
      const base = Math.min(700 + (combo || 0) * 60, 2000);
      const second = type === "SHIELD" ? base * 1.25 : base * 1.5;
      playTone({ type: "triangle", freq: base, dur: 0.07, vol: 0.5 });
      playTone({ type: "triangle", freq: second, start: 0.06, dur: 0.1, vol: 0.5 });
    } catch (e) { /* ignora */ }
  },

  // Dano: grave, serra + quadrada caindo
  playerDamage() {
    try {
      playTone({ type: "sawtooth", freq: 180, freqEnd: 60, dur: 0.28, vol: 0.45 });
      playTone({ type: "square", freq: 110, freqEnd: 50, dur: 0.22, vol: 0.25 });
    } catch (e) { /* ignora */ }
  },

  // Fim de fase: 3 notas ascendentes (C5 E5 G5)
  phaseWin() {
    try {
      [523.25, 659.25, 783.99].forEach((f, i) =>
        playTone({ type: "square", freq: f, start: i * 0.12, dur: i === 2 ? 0.3 : 0.12, vol: 0.3 })
      );
    } catch (e) { /* ignora */ }
  },

  // Game over: notas descendentes (G4 E4 C4 A3)
  gameOver() {
    try {
      [392.0, 329.63, 261.63, 196.0].forEach((f, i) =>
        playTone({ type: "triangle", freq: f, start: i * 0.2, dur: i === 3 ? 0.6 : 0.2, vol: 0.55 })
      );
    } catch (e) { /* ignora */ }
  },

  // Vitória: fanfarra ascendente, mais longa que a de fase
  victory() {
    try {
      const notes = [
        [523.25, 0.0, 0.12], [659.25, 0.12, 0.12], [783.99, 0.24, 0.12],
        [1046.5, 0.36, 0.24], [783.99, 0.62, 0.12], [1046.5, 0.76, 0.6]
      ];
      notes.forEach(([f, start, dur]) => {
        playTone({ type: "square", freq: f, start, dur, vol: 0.3 });
        playTone({ type: "triangle", freq: f / 2, start, dur, vol: 0.3 });
      });
    } catch (e) { /* ignora */ }
  },

  // Latido sintetizado: dois "au" curtos e graves
  bark() {
    try {
      playTone({ type: "sawtooth", freq: 320, freqEnd: 170, dur: 0.09, vol: 0.4 });
      playTone({ type: "square", freq: 300, freqEnd: 160, start: 0.13, dur: 0.1, vol: 0.3 });
    } catch (e) { /* ignora */ }
  },

  // Miado sintetizado: sobe e depois desce
  meow() {
    try {
      playTone({ type: "triangle", freq: 520, freqEnd: 880, dur: 0.12, vol: 0.5, attack: 0.02 });
      playTone({ type: "triangle", freq: 880, freqEnd: 480, start: 0.11, dur: 0.22, vol: 0.5 });
    } catch (e) { /* ignora */ }
  },

  // Clique de botão (chamado só pela UI)
  click() {
    try {
      playTone({ type: "square", freq: 1200, freqEnd: 900, dur: 0.035, vol: 0.2 });
    } catch (e) { /* ignora */ }
  }
};

function playClick() {
  SFX.click();
}

// Botão Som: muta tudo (efeitos e trilha) pelo ganho mestre
function setSoundEnabled(value) {
  soundEnabled = !!value;
  applyMasterGain();
  try {
    localStorage.setItem(SOUND_PREF_KEY, soundEnabled ? "1" : "0");
  } catch (e) { /* ignora */ }
}

// Volume do jogo: 0 a 100 em passos de 10, salvo no localStorage
function setVolume(level) {
  if (typeof level !== "number" || !Number.isFinite(level)) return; // mantém o volume atual
  volumeLevel = Math.max(0, Math.min(100, Math.round(level / 10) * 10));
  applyMasterGain();
  try {
    localStorage.setItem(VOLUME_PREF_KEY, String(volumeLevel));
  } catch (e) { /* ignora */ }
}

function changeVolume(delta) {
  setVolume(volumeLevel + delta);
}

// ============================================================
// TRILHA SONORA POR FASE (sintetizada, original, em loop)
// ============================================================
const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Cada trilha: bpm, passos por batida, tamanho do loop e o que tocar em cada passo.
// play(step, t, stepDur, ac, bus) agenda as notas daquele passo no tempo absoluto t.
const MUSIC_TRACKS = {
  // Fase 1 "Hello World": calma, arpejo lento em Dó pentatônico (C D E G A), ~90 bpm
  1: {
    bpm: 90, stepsPerBeat: 2, length: 32,
    arp: [
      60, 64, 67, 69, 67, 64, 62, 64,
      57, 60, 64, 67, 64, 60, 62, 60,
      55, 60, 62, 67, 62, 60, 57, 60,
      60, 62, 64, 67, 69, 67, 64, 62
    ],
    pads: [48, 45, 43, 48],
    play(s, t, d, ac, bus) {
      voice(ac, bus, { type: "triangle", freq: midiToFreq(this.arp[s]), t0: t, dur: d * 0.95, vol: 0.45, attack: 0.02 });
      if (s % 8 === 0) {
        voice(ac, bus, { type: "sine", freq: midiToFreq(this.pads[s / 8]), t0: t, dur: d * 8, vol: 0.4, attack: 0.25 });
      }
    }
  },

  // Fase 2 "Loop Infinito": mais rápida, ~120 bpm, Lá menor pentatônico com linha de baixo
  2: {
    bpm: 120, stepsPerBeat: 4, length: 32,
    lead: [
      69, 72, 76, 72, 74, 72, 69, 67, 69, 72, 76, 79, 76, 74, 72, 74,
      67, 69, 72, 69, 74, 72, 67, 64, 67, 69, 72, 76, 74, 72, 69, 67
    ],
    bass: [45, 45, 57, 45, 45, 45, 55, 57, 41, 41, 53, 41, 43, 43, 55, 43],
    play(s, t, d, ac, bus) {
      voice(ac, bus, { type: "square", freq: midiToFreq(this.lead[s]), t0: t, dur: d * 0.7, vol: 0.14 });
      if (s % 2 === 0) {
        voice(ac, bus, { type: "triangle", freq: midiToFreq(this.bass[s / 2]), t0: t, dur: d * 1.8, vol: 0.7 });
      }
    }
  },

  // Fase 3 "Deploy em Produção": tensa, ~150 bpm, Mi frígio + arpejo diminuto + percussão
  3: {
    bpm: 150, stepsPerBeat: 4, length: 16,
    bass: [40, 40, 40, 41, 40, 40, 43, 41],
    lead: { 0: 64, 3: 67, 6: 70, 10: 73, 12: 70, 14: 67 },
    play(s, t, d, ac, bus) {
      if (s % 2 === 0) {
        voice(ac, bus, { type: "sawtooth", freq: midiToFreq(this.bass[s / 2]), t0: t, dur: d * 1.6, vol: 0.22 });
      }
      if (this.lead[s]) {
        voice(ac, bus, { type: "square", freq: midiToFreq(this.lead[s]), t0: t, dur: d * 1.2, vol: 0.1 });
      }
      if (s % 4 === 0) { // bumbo: seno com queda de pitch
        voice(ac, bus, { type: "sine", freq: 150, freqEnd: 45, t0: t, dur: 0.12, vol: 0.9 });
      }
      if (s % 4 === 2) { // chimbal: ruído agudo curto
        noiseHit(ac, bus, { t0: t, dur: 0.04, vol: 0.35, filter: "highpass", freq: 7000 });
      }
      if (s % 8 === 4) { // caixa: ruído médio
        noiseHit(ac, bus, { t0: t, dur: 0.1, vol: 0.4, filter: "bandpass", freq: 1800 });
      }
    }
  }
};

// Sequenciador com lookahead: um setInterval curto agenda as notas dos próximos ~120ms
// usando audioCtx.currentTime, então o tempo não depende do setInterval.
const Music = {
  phase: 0,       // trilha atual (0 = nenhuma)
  playing: false, // tem trilha ativa (pode estar pausada)
  paused: false,
  step: 0,
  nextTime: 0,
  timer: null,
  LOOKAHEAD: 0.12,
  TICK_MS: 25,

  start(phase) {
    try {
      const track = MUSIC_TRACKS[phase];
      this.stop();
      if (!track) return;
      const ac = getAudioCtx();
      if (!ac) return;
      this.phase = phase;
      this.playing = true;
      this.paused = false;
      this.step = 0;
      this.nextTime = ac.currentTime + 0.08;
      this.fadeTo(MUSIC_LEVEL, 0.01);
      this.timer = setInterval(() => this.tick(), this.TICK_MS);
    } catch (e) { /* ignora */ }
  },

  stop() {
    try {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      if (this.playing) this.fadeTo(0, 0.03); // corta o que já estava agendado
      this.playing = false;
      this.paused = false;
      this.phase = 0;
    } catch (e) { /* ignora */ }
  },

  pause() {
    try {
      if (!this.playing || this.paused) return;
      this.paused = true;
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.fadeTo(0, 0.03);
    } catch (e) { /* ignora */ }
  },

  resume() {
    try {
      if (!this.playing || !this.paused) return;
      const ac = getAudioCtx();
      if (!ac) return;
      this.paused = false;
      this.nextTime = ac.currentTime + 0.08;
      this.fadeTo(MUSIC_LEVEL, 0.03);
      this.timer = setInterval(() => this.tick(), this.TICK_MS);
    } catch (e) { /* ignora */ }
  },

  fadeTo(level, timeConstant) {
    if (!audioCtx || !musicBus) return;
    const t = audioCtx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setTargetAtTime(level, t, timeConstant);
    // Ao silenciar, encerra as notas já agendadas logo depois do fade (não ficam vivas)
    if (level === 0) {
      for (const src of musicSources) {
        try { src.stop(t + 0.12); } catch (e) { /* já parado */ }
      }
    }
  },

  tick() {
    try {
      const ac = audioCtx;
      const track = MUSIC_TRACKS[this.phase];
      if (!ac || !track || ac.state !== "running") return;
      const stepDur = 60 / track.bpm / track.stepsPerBeat;

      // Se o contexto ficou parado (aba em segundo plano), ressincroniza sem rajada de notas
      if (this.nextTime < ac.currentTime - 0.05) this.nextTime = ac.currentTime + 0.05;

      while (this.nextTime < ac.currentTime + this.LOOKAHEAD) {
        // Mudo: o relógio da trilha anda, mas nenhum nó é criado
        if (soundEnabled) track.play(this.step, this.nextTime, stepDur, ac, musicBus);
        this.nextTime += stepDur;
        this.step = (this.step + 1) % track.length;
      }
    } catch (e) { /* ignora */ }
  }
};
