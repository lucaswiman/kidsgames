// All sounds and music are made in code with the Web Audio API, so there are
// no audio files to download.

let ctx = null;
let master = null;
let musicGain = null;
let muted = false;
let music = null;

function audio() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) {
      return null;
    }
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.22;
    musicGain.connect(master);
  }
  return ctx;
}

/** iPads only allow sound after a touch, so call this from a touch handler. */
export function unlockAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') {
    ac.resume();
  }
}

export function setMuted(value) {
  muted = value;
  if (master) {
    master.gain.value = muted ? 0 : 0.6;
  }
}

export function isMuted() {
  return muted;
}

function tone({ freq, to, type = 'sine', dur = 0.15, vol = 0.3, delay = 0, dest }) {
  const ac = audio();
  if (!ac) {
    return;
  }
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) {
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  }
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(dest || master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise({ dur = 0.2, vol = 0.3, filter = 1200, to = 200, delay = 0 }) {
  const ac = audio();
  if (!ac) {
    return;
  }
  const t = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(filter, t);
  lp.frequency.exponentialRampToValueAtTime(to, t + dur);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(lp);
  lp.connect(gain);
  gain.connect(master);
  src.start(t);
}

export const sfx = {
  grab: () => tone({ freq: 220, to: 330, dur: 0.08, vol: 0.15 }),
  splorch: () => {
    noise({ dur: 0.18, vol: 0.35, filter: 900, to: 120 });
    tone({ freq: 160, to: 70, dur: 0.15, vol: 0.3 });
  },
  boing: () => {
    tone({ freq: 260, to: 620, dur: 0.12, vol: 0.25, type: 'triangle' });
    tone({ freq: 620, to: 300, dur: 0.18, vol: 0.2, type: 'triangle', delay: 0.1 });
  },
  land: () => tone({ freq: 140, to: 60, dur: 0.12, vol: 0.25 }),
  token: () => {
    tone({ freq: 988, dur: 0.08, vol: 0.18, type: 'square' });
    tone({ freq: 1319, dur: 0.18, vol: 0.18, type: 'square', delay: 0.07 });
  },
  core: () => {
    [523, 659, 784, 1047].forEach((f, i) =>
      tone({ freq: f, dur: 0.15, vol: 0.18, type: 'triangle', delay: i * 0.06 })
    );
  },
  checkpoint: () => {
    [392, 523, 659].forEach((f, i) =>
      tone({ freq: f, dur: 0.15, vol: 0.18, type: 'square', delay: i * 0.08 })
    );
  },
  locked: () => tone({ freq: 160, dur: 0.2, vol: 0.2, type: 'square' }),
  death: () => {
    tone({ freq: 500, to: 80, dur: 0.6, vol: 0.3, type: 'sawtooth' });
    noise({ dur: 0.3, vol: 0.2, filter: 2000, to: 200 });
  },
  win: () => {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      tone({ freq: f, dur: 0.2, vol: 0.2, type: 'square', delay: i * 0.11 })
    );
  },
  explode: () => {
    noise({ dur: 0.6, vol: 0.5, filter: 1500, to: 60 });
    tone({ freq: 90, to: 30, dur: 0.5, vol: 0.4 });
  },
  throwBomb: () => noise({ dur: 0.2, vol: 0.2, filter: 4000, to: 800 }),
  robotThrow: () => tone({ freq: 300, to: 200, dur: 0.1, vol: 0.15, type: 'square' }),
  clang: () => {
    tone({ freq: 880, dur: 0.4, vol: 0.2, type: 'square' });
    tone({ freq: 1245, dur: 0.3, vol: 0.15, type: 'square' });
  },
  robotHurt: () => tone({ freq: 400, to: 100, dur: 0.5, vol: 0.3, type: 'sawtooth' }),
  stomp: () => {
    noise({ dur: 0.4, vol: 0.5, filter: 600, to: 40 });
    tone({ freq: 70, to: 30, dur: 0.4, vol: 0.5 });
  },
  jump: () => tone({ freq: 150, to: 500, dur: 0.3, vol: 0.2, type: 'square' }),
  shield: () => tone({ freq: 600, to: 1200, dur: 0.3, vol: 0.12, type: 'sine' }),
  rumble: () => noise({ dur: 0.5, vol: 0.18, filter: 300, to: 80 }),
  crumble: () => {
    noise({ dur: 0.5, vol: 0.4, filter: 900, to: 60 });
    tone({ freq: 110, to: 50, dur: 0.3, vol: 0.25 });
  },
  key: () => {
    [784, 988, 1175].forEach((f, i) =>
      tone({ freq: f, dur: 0.12, vol: 0.18, type: 'triangle', delay: i * 0.05 })
    );
  },
  gateOpen: () => {
    tone({ freq: 900, to: 200, dur: 0.4, vol: 0.2, type: 'sawtooth' });
    [523, 784].forEach((f, i) =>
      tone({ freq: f, dur: 0.15, vol: 0.15, type: 'square', delay: 0.3 + i * 0.08 })
    );
  },
  tongue: () => tone({ freq: 300, to: 700, dur: 0.12, vol: 0.18, type: 'triangle' }),
  chomp: () => {
    noise({ dur: 0.12, vol: 0.35, filter: 1800, to: 300 });
    tone({ freq: 200, to: 90, dur: 0.15, vol: 0.3, type: 'square', delay: 0.05 });
    tone({ freq: 180, to: 80, dur: 0.15, vol: 0.25, type: 'square', delay: 0.2 });
  },
  boulderCrack: () => noise({ dur: 0.25, vol: 0.25, filter: 2500, to: 400 }),
  thud: () => {
    noise({ dur: 0.35, vol: 0.4, filter: 500, to: 40 });
    tone({ freq: 80, to: 35, dur: 0.3, vol: 0.4 });
  },
  wind: () => noise({ dur: 1.6, vol: 0.12, filter: 1400, to: 500 }),
  cannonIn: () => tone({ freq: 180, to: 90, dur: 0.15, vol: 0.3, type: 'square' }),
  cannonFire: () => {
    noise({ dur: 0.45, vol: 0.5, filter: 2500, to: 100 });
    tone({ freq: 120, to: 40, dur: 0.35, vol: 0.45 });
  },
  clawGrab: () => {
    tone({ freq: 700, dur: 0.08, vol: 0.2, type: 'square' });
    tone({ freq: 500, dur: 0.12, vol: 0.2, type: 'square', delay: 0.07 });
  },
  clawDrop: () => tone({ freq: 400, to: 900, dur: 0.25, vol: 0.15, type: 'triangle' }),
  sore: () => tone({ freq: 500, to: 150, dur: 0.6, vol: 0.25, type: 'sawtooth' }),
  wave: () => noise({ dur: 1.4, vol: 0.18, filter: 900, to: 250 }),
  squawk: () => {
    tone({ freq: 1100, to: 700, dur: 0.12, vol: 0.14, type: 'sawtooth' });
    tone({ freq: 1000, to: 600, dur: 0.14, vol: 0.14, type: 'sawtooth', delay: 0.16 });
  },
  rustle: () => noise({ dur: 0.35, vol: 0.12, filter: 3000, to: 1500 }),
  coconut: () => {
    tone({ freq: 300, to: 120, dur: 0.12, vol: 0.3, type: 'triangle' });
    noise({ dur: 0.1, vol: 0.15, filter: 2000, to: 600 });
  },
  bonk: () => tone({ freq: 700, to: 250, dur: 0.18, vol: 0.3, type: 'triangle' }),
  bounce: () => tone({ freq: 200, to: 800, dur: 0.3, vol: 0.25, type: 'sine' }),
  barf: () => {
    tone({ freq: 220, to: 70, dur: 0.4, vol: 0.3, type: 'sawtooth' });
    noise({ dur: 0.35, vol: 0.2, filter: 800, to: 200, delay: 0.05 });
  },
  gloop: () => {
    tone({ freq: 120, to: 60, dur: 0.35, vol: 0.3, type: 'sine' });
    tone({ freq: 220, to: 140, dur: 0.12, vol: 0.15, type: 'sine', delay: 0.15 });
  },
  chatter: () => {
    for (let i = 0; i < 4; i++) {
      tone({ freq: 900 + (i % 2) * 300, dur: 0.06, vol: 0.12, type: 'square', delay: i * 0.07 });
    }
  },
  whoosh: () => noise({ dur: 0.25, vol: 0.15, filter: 3000, to: 900 }),
  squish: () => {
    noise({ dur: 0.15, vol: 0.25, filter: 1200, to: 200 });
    tone({ freq: 300, to: 120, dur: 0.12, vol: 0.15, type: 'triangle' });
  },
  eek: () => tone({ freq: 1200, to: 1800, dur: 0.2, vol: 0.15, type: 'square' }),
  hiss: () => noise({ dur: 0.6, vol: 0.14, filter: 6000, to: 3000 }),
  snakeSnap: () => {
    noise({ dur: 0.1, vol: 0.25, filter: 4000, to: 1000 });
    tone({ freq: 500, to: 200, dur: 0.1, vol: 0.2, type: 'square' });
  },
  leafBreak: () => {
    noise({ dur: 0.4, vol: 0.3, filter: 3500, to: 400 });
    tone({ freq: 400, to: 90, dur: 0.5, vol: 0.2, type: 'triangle' });
  },
  vine: () => tone({ freq: 260, to: 180, dur: 0.15, vol: 0.2, type: 'triangle' }),
  wheee: () => tone({ freq: 400, to: 1200, dur: 0.35, vol: 0.18, type: 'triangle' }),
  zip: () => tone({ freq: 700, to: 1500, dur: 0.9, vol: 0.1, type: 'sawtooth' }),
  creak: () => tone({ freq: 180, to: 140, dur: 0.4, vol: 0.18, type: 'sawtooth' }),
  yum: () => {
    tone({ freq: 523, dur: 0.1, vol: 0.18, type: 'triangle' });
    tone({ freq: 784, dur: 0.18, vol: 0.18, type: 'triangle', delay: 0.1 });
  },
  chest: () => {
    for (const [i, f] of [523, 659, 784, 1047, 1319].entries()) {
      tone({ freq: f, dur: 0.14, vol: 0.18, type: 'triangle', delay: i * 0.07 });
    }
  },
  steam: () => noise({ dur: 0.7, vol: 0.2, filter: 5000, to: 1500 }),
  power: () => {
    tone({ freq: 200, to: 900, dur: 0.4, vol: 0.2, type: 'square' });
    tone({ freq: 900, dur: 0.15, vol: 0.15, type: 'triangle', delay: 0.4 });
  },
  liftMove: () => tone({ freq: 120, to: 160, dur: 0.6, vol: 0.18, type: 'sawtooth' }),
  roar: () => {
    tone({ freq: 90, to: 50, dur: 0.9, vol: 0.35, type: 'sawtooth' });
    noise({ dur: 0.9, vol: 0.25, filter: 600, to: 100 });
  },
  fireball: () => noise({ dur: 0.3, vol: 0.2, filter: 2500, to: 600 }),
  gulp: () => tone({ freq: 300, to: 80, dur: 0.35, vol: 0.3, type: 'triangle' }),
  button: () => {
    tone({ freq: 880, dur: 0.1, vol: 0.25, type: 'square' });
    tone({ freq: 660, dur: 0.15, vol: 0.25, type: 'square', delay: 0.1 });
  },
  split: () => {
    tone({ freq: 500, to: 250, dur: 0.25, vol: 0.25, type: 'triangle' });
    tone({ freq: 500, to: 750, dur: 0.25, vol: 0.2, type: 'triangle', delay: 0.05 });
  },
  merge: () => {
    tone({ freq: 300, to: 600, dur: 0.2, vol: 0.25, type: 'sine' });
    tone({ freq: 600, dur: 0.15, vol: 0.2, type: 'sine', delay: 0.2 });
  },
  zap: () => {
    noise({ dur: 0.5, vol: 0.3, filter: 8000, to: 400 });
    tone({ freq: 1600, to: 120, dur: 0.25, vol: 0.18, type: 'sawtooth' });
  },
  yawn: () => {
    tone({ freq: 300, to: 500, dur: 0.35, vol: 0.2, type: 'triangle' });
    tone({ freq: 500, to: 220, dur: 0.6, vol: 0.2, type: 'triangle', delay: 0.35 });
  },
  fluff: () => noise({ dur: 0.3, vol: 0.12, filter: 1500, to: 300 }),
  balloon: () => {
    noise({ dur: 0.5, vol: 0.12, filter: 600, to: 200 });
    tone({ freq: 330, to: 440, dur: 0.4, vol: 0.15, type: 'sine' });
  },
  rainbow: () => {
    [0, 4, 7, 12, 16].forEach((n, i) =>
      tone({ freq: 523 * 2 ** (n / 12), dur: 0.12, vol: 0.15, type: 'triangle', delay: i * 0.06 })
    );
  },
  alarm: () => {
    tone({ freq: 880, dur: 0.12, vol: 0.14, type: 'square' });
    tone({ freq: 660, dur: 0.12, vol: 0.14, type: 'square', delay: 0.16 });
  },
  asteroid: () => noise({ dur: 0.8, vol: 0.15, filter: 1800, to: 300 }),
  ufoWarn: () => {
    for (let i = 0; i < 3; i++) {
      tone({ freq: 500, to: 900, dur: 0.15, vol: 0.12, type: 'sine', delay: i * 0.18 });
    }
  },
  beam: () => tone({ freq: 300, to: 1200, dur: 0.6, vol: 0.14, type: 'triangle' }),
  teleport: () => {
    tone({ freq: 1200, to: 300, dur: 0.2, vol: 0.18, type: 'sine' });
    tone({ freq: 300, to: 1400, dur: 0.25, vol: 0.18, type: 'sine', delay: 0.18 });
  },
  rocket: () => {
    noise({ dur: 0.6, vol: 0.4, filter: 3000, to: 200 });
    tone({ freq: 100, to: 400, dur: 0.4, vol: 0.25, type: 'sawtooth' });
  },
  gravity: () => {
    tone({ freq: 700, to: 200, dur: 0.35, vol: 0.2, type: 'triangle' });
    tone({ freq: 200, to: 700, dur: 0.35, vol: 0.2, type: 'triangle', delay: 0.3 });
  },
  wither: () => tone({ freq: 500, to: 120, dur: 0.7, vol: 0.2, type: 'triangle' }),
  poof: () => noise({ dur: 0.25, vol: 0.18, filter: 2500, to: 600 }),
  float: () => tone({ freq: 400, to: 520, dur: 0.5, vol: 0.12, type: 'sine' }),
  caramel: () => {
    noise({ dur: 0.3, vol: 0.2, filter: 600, to: 150 });
    tone({ freq: 220, to: 160, dur: 0.35, vol: 0.18, type: 'triangle' });
  },
  unstick: () => tone({ freq: 300, to: 700, dur: 0.15, vol: 0.15, type: 'triangle' }),
  marshmallow: () => tone({ freq: 180, to: 120, dur: 0.25, vol: 0.15, type: 'sine' }),
  spring: () => tone({ freq: 300, to: 900, dur: 0.2, vol: 0.2, type: 'triangle' }),
  rope: () => tone({ freq: 600, to: 250, dur: 0.6, vol: 0.12, type: 'sine' }),
  lick: () => {
    [784, 988, 1175, 1568].forEach((f, i) =>
      tone({ freq: f, dur: 0.1, vol: 0.15, type: 'triangle', delay: i * 0.05 })
    );
  },
  drip: () => tone({ freq: 1200, to: 500, dur: 0.12, vol: 0.12, type: 'sine' }),
  melt: () => noise({ dur: 0.4, vol: 0.15, filter: 1500, to: 300 }),
  rattle: () => {
    for (let i = 0; i < 4; i++) {
      noise({ dur: 0.05, vol: 0.15, filter: 3000, to: 1500, delay: i * 0.08 });
    }
  },
  gumball: () => tone({ freq: 500, to: 250, dur: 0.12, vol: 0.18, type: 'square' }),
  pop: () => tone({ freq: 900, to: 1500, dur: 0.06, vol: 0.15, type: 'square' }),
  rain: () => noise({ dur: 1.2, vol: 0.12, filter: 4000, to: 2000 }),
  superStretch: () => {
    tone({ freq: 200, to: 1200, dur: 0.3, vol: 0.2, type: 'sawtooth' });
    noise({ dur: 0.3, vol: 0.15, filter: 3000, to: 800 });
  },
  clawWarn: () => {
    for (let i = 0; i < 3; i++) {
      tone({ freq: 700, dur: 0.08, vol: 0.12, type: 'square', delay: i * 0.12 });
    }
  },
  ice: () => {
    [1568, 1319, 1047, 784].forEach((f, i) =>
      tone({ freq: f, dur: 0.18, vol: 0.14, type: 'sine', delay: i * 0.07 })
    );
  },
  // A creeeeaky old floorboard.
  floorCreak: () => {
    tone({ freq: 210, to: 150, dur: 0.35, vol: 0.14, type: 'sawtooth' });
    tone({ freq: 170, to: 240, dur: 0.4, vol: 0.12, type: 'sawtooth', delay: 0.3 });
  },
  boardBreak: () => {
    noise({ dur: 0.3, vol: 0.3, filter: 3000, to: 300 });
    tone({ freq: 160, to: 60, dur: 0.25, vol: 0.2, type: 'triangle' });
  },
  // Ooooooo! (a silly, not-too-scary ghost)
  ghost: () => {
    tone({ freq: 330, to: 440, dur: 0.5, vol: 0.12, type: 'sine' });
    tone({ freq: 440, to: 300, dur: 0.8, vol: 0.12, type: 'sine', delay: 0.45 });
    tone({ freq: 660, to: 600, dur: 1.1, vol: 0.04, type: 'triangle', delay: 0.1 });
  },
  shove: () => {
    noise({ dur: 0.15, vol: 0.3, filter: 800, to: 150 });
    tone({ freq: 240, to: 120, dur: 0.2, vol: 0.2, type: 'triangle' });
  },
  // Sticky web strands stretching.
  web: () => {
    tone({ freq: 500, to: 950, dur: 0.22, vol: 0.08, type: 'sawtooth' });
    tone({ freq: 900, to: 600, dur: 0.3, vol: 0.06, type: 'sawtooth', delay: 0.18 });
  },
  // Click... whoosh! A secret bookcase spins around.
  bookcase: () => {
    tone({ freq: 900, dur: 0.05, vol: 0.15, type: 'square' });
    noise({ dur: 0.5, vol: 0.18, filter: 2500, to: 500, delay: 0.05 });
    tone({ freq: 200, to: 500, dur: 0.45, vol: 0.12, type: 'triangle', delay: 0.05 });
  },
  // The chandelier's crystals tinkling.
  chandelier: () => {
    [1568, 2093, 1760].forEach((f, i) =>
      tone({ freq: f, dur: 0.15, vol: 0.08, type: 'sine', delay: i * 0.05 })
    );
  },
  // Bleep bloop! A computer virus has spotted you.
  virus: () => {
    [880, 660, 880, 520].forEach((f, i) =>
      tone({ freq: f, dur: 0.06, vol: 0.1, type: 'square', delay: i * 0.07 })
    );
  },
  // A virus getting deleted: a falling chiptune "bwoop" and a crunch.
  deleted: () => {
    tone({ freq: 1200, to: 150, dur: 0.35, vol: 0.14, type: 'square' });
    noise({ dur: 0.15, vol: 0.15, filter: 5000, to: 1500, delay: 0.25 });
  },
  // Crackly static: a glitchy block blinking out.
  glitch: () => {
    noise({ dur: 0.12, vol: 0.12, filter: 6000, to: 2000 });
    tone({ freq: 300, to: 1800, dur: 0.08, vol: 0.06, type: 'square', delay: 0.05 });
  },
  // Ding! A pop-up window pops open...
  popup: () => {
    tone({ freq: 1320, dur: 0.08, vol: 0.12, type: 'triangle' });
    tone({ freq: 1760, dur: 0.14, vol: 0.12, type: 'triangle', delay: 0.07 });
  },
  // ...and closes again.
  popClose: () => tone({ freq: 700, to: 300, dur: 0.12, vol: 0.12, type: 'triangle' }),
  // Power humming along a circuit, about to zap.
  powerHum: () => tone({ freq: 110, to: 440, dur: 0.9, vol: 0.08, type: 'sawtooth' }),
  // Zooooom through a cable.
  cable: () => {
    tone({ freq: 400, to: 2000, dur: 0.5, vol: 0.1, type: 'square' });
    noise({ dur: 0.4, vol: 0.08, filter: 4000, to: 1200 });
  },
  // The mouse cursor clicking.
  click: () => {
    tone({ freq: 2400, dur: 0.03, vol: 0.18, type: 'square' });
    tone({ freq: 1800, dur: 0.03, vol: 0.14, type: 'square', delay: 0.06 });
  },
  // Copy... paste!
  copyPaste: () => {
    [523, 784, 659, 1047].forEach((f, i) =>
      tone({ freq: f, dur: 0.09, vol: 0.12, type: 'square', delay: i * 0.08 })
    );
  },
  // A chiptune power-up: you grew to double size!
  powerUp: () => {
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) =>
      tone({ freq: f, dur: 0.08, vol: 0.12, type: 'square', delay: 0.15 + i * 0.06 })
    );
  },
  // Whirr! A robot arm's motors winding up.
  servo: () => {
    tone({ freq: 180, to: 420, dur: 0.45, vol: 0.1, type: 'sawtooth' });
    tone({ freq: 360, to: 840, dur: 0.45, vol: 0.05, type: 'square' });
  },
  // Crackle! A shower of welding sparks.
  sparks: () => {
    noise({ dur: 0.5, vol: 0.14, filter: 7000, to: 3000 });
    noise({ dur: 0.4, vol: 0.1, filter: 5000, to: 2500, delay: 0.5 });
  },
  // A welding torch heating up.
  sparkWarn: () => tone({ freq: 600, to: 1400, dur: 0.6, vol: 0.06, type: 'sawtooth' }),
  // WEE-OO WEE-OO! The alarm.
  siren: () => {
    for (let i = 0; i < 3; i++) {
      tone({ freq: 700, to: 1100, dur: 0.3, vol: 0.12, type: 'square', delay: i * 0.6 });
      tone({ freq: 1100, to: 700, dur: 0.3, vol: 0.12, type: 'square', delay: i * 0.6 + 0.3 });
    }
  },
  // A heavy steel door slamming shut...
  slam: () => {
    tone({ freq: 90, to: 40, dur: 0.3, vol: 0.35, type: 'square' });
    noise({ dur: 0.2, vol: 0.2, filter: 1500, to: 300 });
  },
  // ...and sliding open again.
  doorOpen: () => tone({ freq: 200, to: 500, dur: 0.5, vol: 0.12, type: 'triangle' }),
  // A sniper robot charging up its laser...
  sniperCharge: () => tone({ freq: 300, to: 2400, dur: 1.2, vol: 0.06, type: 'sine' }),
  // ...and ZAP!
  sniperZap: () => {
    tone({ freq: 2200, to: 300, dur: 0.18, vol: 0.16, type: 'square' });
    noise({ dur: 0.12, vol: 0.1, filter: 6000, to: 2000 });
  },
  // BOING! A spring pad.
  springBoing: () => {
    tone({ freq: 150, to: 900, dur: 0.25, vol: 0.22, type: 'triangle' });
    tone({ freq: 900, to: 600, dur: 0.2, vol: 0.1, type: 'sine', delay: 0.22 });
  },
  // Fwoosh through a pneumatic tube.
  tube: () => {
    noise({ dur: 0.6, vol: 0.18, filter: 2500, to: 600 });
    tone({ freq: 300, to: 900, dur: 0.5, vol: 0.06, type: 'sine' });
  },
  // Foomp! Out of the other end.
  tubeOut: () => tone({ freq: 500, to: 150, dur: 0.15, vol: 0.2, type: 'triangle' }),
  // POW! A boxing glove.
  punch: () => {
    noise({ dur: 0.12, vol: 0.3, filter: 2000, to: 400 });
    tone({ freq: 160, to: 60, dur: 0.18, vol: 0.3, type: 'square' });
  },
  // Clank-clank! Legs and arms popping out of a box.
  boxerWake: () => {
    [200, 300, 250, 400].forEach((f, i) =>
      tone({ freq: f, dur: 0.08, vol: 0.16, type: 'square', delay: i * 0.12 })
    );
  },
  // Dizzy birdies tweeting.
  dizzy: () => {
    [1600, 2000, 1600, 2000].forEach((f, i) =>
      tone({ freq: f, to: f * 1.1, dur: 0.08, vol: 0.06, type: 'sine', delay: i * 0.15 })
    );
  },
  // MEGA SLIME! A big rising power chord.
  mega: () => {
    [131, 165, 196, 262, 330, 392, 523].forEach((f, i) =>
      tone({ freq: f, dur: 0.3, vol: 0.14, type: 'sawtooth', delay: i * 0.07 })
    );
    noise({ dur: 0.6, vol: 0.12, filter: 1200, to: 4000 });
  },
  // A giant jump.
  megaJump: () => tone({ freq: 120, to: 700, dur: 0.4, vol: 0.2, type: 'square' }),
  // Crunch! Something smashed.
  smash: () => {
    noise({ dur: 0.25, vol: 0.28, filter: 3000, to: 300 });
    tone({ freq: 120, to: 50, dur: 0.2, vol: 0.2, type: 'square' });
  },
  // Shrinking back down.
  shrink: () => tone({ freq: 800, to: 200, dur: 0.5, vol: 0.14, type: 'triangle' }),
  // Click-click-click: a wind-up toy's key winding it back up.
  windup: () => {
    for (let i = 0; i < 5; i++) {
      noise({ dur: 0.03, vol: 0.12, filter: 4000, to: 2500, delay: i * 0.12 });
    }
  },
  // A wind-up toy running down: its whirr slowing to a stop.
  windDown: () => tone({ freq: 420, to: 90, dur: 0.6, vol: 0.06, type: 'sawtooth' }),
  // POP goes the jack-in-the-box! (With a little "pop goes the weasel" tune.)
  jackPop: () => {
    tone({ freq: 180, to: 1100, dur: 0.18, vol: 0.25, type: 'triangle' });
    noise({ dur: 0.08, vol: 0.2, filter: 3000, to: 800 });
    [784, 659, 784, 1047].forEach((f, i) =>
      tone({ freq: f, dur: 0.1, vol: 0.08, type: 'sine', delay: 0.2 + i * 0.1 })
    );
  },
  // Whirr-WHACK! A spinning top flings you off.
  topBump: () => {
    tone({ freq: 900, to: 1400, dur: 0.15, vol: 0.1, type: 'sawtooth' });
    noise({ dur: 0.1, vol: 0.2, filter: 2500, to: 600, delay: 0.05 });
  },
  // BONK! A bouncy ball.
  ballBump: () => {
    tone({ freq: 220, to: 520, dur: 0.18, vol: 0.25, type: 'sine' });
    tone({ freq: 520, to: 300, dur: 0.15, vol: 0.12, type: 'triangle', delay: 0.15 });
  },
  // A bouncy ball bouncing off the floor.
  ballBounce: () => tone({ freq: 160, to: 320, dur: 0.12, vol: 0.08, type: 'sine' }),
  // A tower of blocks wobbling...
  wobble: () => {
    [300, 260, 320, 240].forEach((f, i) =>
      tone({ freq: f, dur: 0.08, vol: 0.1, type: 'square', delay: i * 0.08 })
    );
  },
  // ...and CRASH! (Clatter-clatter-clonk.)
  blockCrash: () => {
    for (let i = 0; i < 5; i++) {
      tone({ freq: 500 - i * 60, to: 200, dur: 0.08, vol: 0.18, type: 'square', delay: i * 0.05 });
    }
    noise({ dur: 0.3, vol: 0.2, filter: 1500, to: 300 });
  },
  // Toot toot! The toy train's whistle.
  trainWhistle: () => {
    tone({ freq: 880, dur: 0.22, vol: 0.12, type: 'triangle' });
    tone({ freq: 1108, dur: 0.22, vol: 0.08, type: 'triangle' });
    tone({ freq: 880, dur: 0.3, vol: 0.12, type: 'triangle', delay: 0.28 });
    tone({ freq: 1108, dur: 0.3, vol: 0.08, type: 'triangle', delay: 0.28 });
  },
  // A big soft THUMP: the giant teddy bear taking a step.
  bearStep: () => {
    tone({ freq: 70, to: 40, dur: 0.25, vol: 0.3, type: 'sine' });
    noise({ dur: 0.15, vol: 0.08, filter: 400, to: 100 });
  },
  // Rat-a-tat-tat! A woodpecker drumming on a tree.
  peck: () => {
    for (let i = 0; i < 8; i++) {
      noise({ dur: 0.025, vol: 0.18, filter: 2600, to: 1400, delay: i * 0.055 });
      tone({ freq: 520, to: 380, dur: 0.03, vol: 0.06, type: 'square', delay: i * 0.055 });
    }
  },
  // A fresh woodpecker hole: pop!
  holePop: () => tone({ freq: 300, to: 760, dur: 0.12, vol: 0.14, type: 'triangle' }),
  // Bzzzz... the bees are getting angry.
  buzz: () => {
    tone({ freq: 210, to: 240, dur: 0.8, vol: 0.06, type: 'sawtooth' });
    tone({ freq: 214, to: 250, dur: 0.8, vol: 0.05, type: 'sawtooth' });
  },
  // BZZZZZ! Here they come.
  swarm: () => tone({ freq: 240, to: 300, dur: 0.5, vol: 0.1, type: 'sawtooth' }),
  // The bees fly home (a buzz going away).
  beesHome: () => tone({ freq: 260, to: 170, dur: 0.6, vol: 0.05, type: 'sawtooth' }),
  // A squirrel chittering as it holds up an acorn.
  chitter: () => {
    for (let i = 0; i < 4; i++) {
      tone({
        freq: 1500 + i * 120,
        to: 1100,
        dur: 0.05,
        vol: 0.07,
        type: 'square',
        delay: i * 0.07,
      });
    }
  },
  // An acorn whistling down...
  acornDrop: () => tone({ freq: 1400, to: 600, dur: 0.4, vol: 0.05, type: 'sine' }),
  // ...and landing with a little tok.
  acornThud: () => tone({ freq: 420, to: 260, dur: 0.06, vol: 0.12, type: 'triangle' }),
  // Leaves rustling as you sink into a leaf pile.
  leaves: () => noise({ dur: 0.35, vol: 0.12, filter: 5000, to: 2500 }),
  // SPLOOSH! There was water under that leaf pile.
  splash: () => {
    noise({ dur: 0.4, vol: 0.25, filter: 1800, to: 300 });
    tone({ freq: 600, to: 200, dur: 0.25, vol: 0.12, type: 'sine' });
  },
  // A rolling log starting to roll (a low rumble)...
  logRoll: () => noise({ dur: 0.6, vol: 0.12, filter: 300, to: 150 }),
  // ...and bumping to a stop.
  logThunk: () => tone({ freq: 120, to: 70, dur: 0.18, vol: 0.2, type: 'triangle' }),
  // Tick-tick-tick: a stove burner about to light...
  burnerClick: () => {
    for (let i = 0; i < 3; i++) {
      tone({ freq: 2400, to: 1800, dur: 0.02, vol: 0.08, type: 'square', delay: i * 0.12 });
    }
  },
  // ...and WHOOMPH, it's on.
  burnerWhoosh: () => noise({ dur: 0.5, vol: 0.18, filter: 900, to: 300 }),
  // A blender rattling on the counter, about to go...
  rattle2: () => {
    for (let i = 0; i < 6; i++) {
      noise({ dur: 0.03, vol: 0.1, filter: 1800, to: 1200, delay: i * 0.08 });
    }
  },
  // ...WHIRRRRR!
  whirl: () => {
    tone({ freq: 160, to: 420, dur: 0.5, vol: 0.08, type: 'sawtooth' });
    tone({ freq: 420, to: 400, dur: 2.4, vol: 0.05, type: 'sawtooth', delay: 0.5 });
  },
  // A rolling pin rumbling along the counter...
  pinRoll: () => noise({ dur: 0.5, vol: 0.1, filter: 500, to: 200 }),
  // ...and bonking to a stop.
  pinBonk: () => tone({ freq: 260, to: 140, dur: 0.12, vol: 0.2, type: 'triangle' }),
  // Drip... drip... (the faucet is about to turn on)
  drip2: () => tone({ freq: 1200, to: 500, dur: 0.08, vol: 0.12, type: 'sine' }),
  // The faucet pouring.
  pour: () => noise({ dur: 1.5, vol: 0.12, filter: 2500, to: 1500 }),
  // DING! POP! goes the toaster.
  toasterPop: () => {
    tone({ freq: 1760, dur: 0.4, vol: 0.12, type: 'sine' });
    tone({ freq: 200, to: 600, dur: 0.12, vol: 0.2, type: 'square', delay: 0.02 });
  },
  // The toast landing.
  toastLand: () => tone({ freq: 180, to: 120, dur: 0.1, vol: 0.18, type: 'triangle' }),
  // The fridge humming and rattling before its door swings shut...
  fridgeHum: () => tone({ freq: 60, to: 62, dur: 0.7, vol: 0.12, type: 'sawtooth' }),
  // ...THUMP...
  fridgeShut: () => {
    tone({ freq: 90, to: 50, dur: 0.2, vol: 0.3, type: 'triangle' });
    noise({ dur: 0.1, vol: 0.15, filter: 600, to: 200 });
  },
  // ...and the door swinging open again (a little suction pop).
  fridgeOpen: () => tone({ freq: 300, to: 900, dur: 0.1, vol: 0.12, type: 'sine' }),
  // SQUAWK! The Fried Bombird.
  bombirdSquawk: () => {
    tone({ freq: 900, to: 500, dur: 0.18, vol: 0.14, type: 'sawtooth' });
    tone({ freq: 1000, to: 600, dur: 0.16, vol: 0.12, type: 'sawtooth', delay: 0.2 });
  },
  // An egg whistling down.
  eggFall: () => tone({ freq: 1600, to: 500, dur: 0.7, vol: 0.06, type: 'sine' }),
  // Sizzle! (a hot frying pan, or a fried egg landing)
  sizzle: () => noise({ dur: 0.6, vol: 0.14, filter: 6000, to: 4000 }),
  // The frying pan coming down on the bird's head: BONNNG!
  panBong: () => {
    tone({ freq: 220, dur: 0.9, vol: 0.25, type: 'triangle' });
    tone({ freq: 330, dur: 0.7, vol: 0.12, type: 'sine' });
  },
  // A mummy's spooky moan as it grabs you...
  mummyMoan: () => {
    tone({ freq: 150, to: 110, dur: 0.7, vol: 0.14, type: 'sawtooth' });
    tone({ freq: 157, to: 115, dur: 0.7, vol: 0.08, type: 'sawtooth' });
  },
  // ...and WHOOSH, away you go.
  mummyThrow: () => {
    noise({ dur: 0.35, vol: 0.15, filter: 1500, to: 400 });
    tone({ freq: 300, to: 700, dur: 0.25, vol: 0.1, type: 'triangle' });
  },
  // Tiny scuttling scarab feet.
  scarabSkitter: () => {
    for (let i = 0; i < 5; i++) {
      noise({ dur: 0.02, vol: 0.06, filter: 4000, to: 3000, delay: i * 0.05 });
    }
  },
  // Rumble rumble (a boulder about to roll, or the pyramid falling down).
  boulderRumble: () => noise({ dur: 0.9, vol: 0.2, filter: 180, to: 80 }),
  // A boulder rolling along...
  boulderRoll: () => noise({ dur: 1.2, vol: 0.12, filter: 260, to: 140 }),
  // ...and CRUNCH, smashing to bits.
  boulderSmash: () => {
    noise({ dur: 0.4, vol: 0.25, filter: 900, to: 150 });
    tone({ freq: 90, to: 40, dur: 0.25, vol: 0.2, type: 'triangle' });
  },
  // Click! A dart trap about to shoot...
  dartClick: () => tone({ freq: 1400, to: 1100, dur: 0.04, vol: 0.14, type: 'square' }),
  // ...fwip!
  dartWhoosh: () => noise({ dur: 0.15, vol: 0.12, filter: 3000, to: 1200 }),
  // Sand trickling down from the ceiling...
  sandTrickle: () => noise({ dur: 0.8, vol: 0.05, filter: 5000, to: 4000 }),
  // ...and pouring.
  sandPour: () => noise({ dur: 1.6, vol: 0.12, filter: 2200, to: 1200 }),
  // A stone button pressed (or a lever pulled).
  stoneClick: () => {
    tone({ freq: 500, to: 300, dur: 0.08, vol: 0.18, type: 'square' });
    tone({ freq: 220, dur: 0.12, vol: 0.12, type: 'triangle', delay: 0.08 });
  },
  // A secret door grinding open...
  doorGrind: () => noise({ dur: 1.2, vol: 0.18, filter: 400, to: 250 }),
  // ...THUD.
  stoneThud: () => tone({ freq: 80, to: 45, dur: 0.3, vol: 0.3, type: 'triangle' }),
  // Gloop! Stuck in sticky tar...
  tarGloop: () => {
    tone({ freq: 140, to: 70, dur: 0.35, vol: 0.25, type: 'sine' });
    tone({ freq: 220, to: 120, dur: 0.2, vol: 0.12, type: 'triangle', delay: 0.12 });
  },
  // ...and a sticky shlurp as it lets go.
  tarFree: () => tone({ freq: 120, to: 360, dur: 0.2, vol: 0.18, type: 'sine' }),
  // A geyser bubbling, about to blow...
  geyserBubble: () => {
    for (let i = 0; i < 4; i++) {
      tone({ freq: 180 + i * 40, to: 300, dur: 0.06, vol: 0.08, type: 'sine', delay: i * 0.18 });
    }
    noise({ dur: 0.8, vol: 0.06, filter: 600, to: 900 });
  },
  // ...WHOOSH!
  geyserWhoosh: () => noise({ dur: 1.2, vol: 0.18, filter: 1200, to: 3500 }),
  // A big fern leaf creaking as it bends...
  fernCreak: () => tone({ freq: 300, to: 200, dur: 0.4, vol: 0.12, type: 'triangle' }),
  // ...BOING!
  fernBoing: () => {
    tone({ freq: 200, to: 700, dur: 0.25, vol: 0.22, type: 'triangle' });
    noise({ dur: 0.2, vol: 0.08, filter: 2500, to: 800 });
  },
  // THOOM! A big dinosaur footstep (`vol` gets quieter farther away).
  dinoStep: (vol = 1) => {
    tone({ freq: 70, to: 35, dur: 0.3, vol: 0.32 * vol, type: 'triangle' });
    noise({ dur: 0.2, vol: 0.14 * vol, filter: 300, to: 80 });
  },
  // A catapult creaking as it loads you up...
  catapultCreak: () => {
    tone({ freq: 160, to: 120, dur: 0.3, vol: 0.14, type: 'sawtooth' });
    tone({ freq: 220, to: 180, dur: 0.2, vol: 0.08, type: 'square', delay: 0.15 });
  },
  // ...THWACK! and away you go (or a boulder does).
  catapultThwack: () => {
    tone({ freq: 140, to: 60, dur: 0.15, vol: 0.3, type: 'triangle' });
    noise({ dur: 0.5, vol: 0.14, filter: 2400, to: 700, delay: 0.03 });
  },
  // Chains rattling: a drawbridge is about to go up (or a portcullis to slam down).
  chainRattle: () => {
    for (let i = 0; i < 6; i++) {
      tone({ freq: 900 + (i % 2) * 300, dur: 0.05, vol: 0.06, type: 'square', delay: i * 0.12 });
    }
  },
  // A drawbridge swinging shut: CREAK... BOOM.
  bridgeBoom: () => {
    tone({ freq: 120, to: 90, dur: 0.4, vol: 0.12, type: 'sawtooth' });
    tone({ freq: 70, to: 35, dur: 0.4, vol: 0.32, type: 'triangle', delay: 0.35 });
  },
  // A heavy iron gate: CLANG!
  gateClang: () => {
    tone({ freq: 520, to: 300, dur: 0.4, vol: 0.2, type: 'square' });
    tone({ freq: 90, to: 50, dur: 0.3, vol: 0.3, type: 'triangle' });
    noise({ dur: 0.15, vol: 0.12, filter: 3000, to: 1500 });
  },
  // A swinging axe going whoosh (`vol` gets quieter farther away).
  axeWhoosh: (vol = 1) => noise({ dur: 0.3, vol: 0.12 * vol, filter: 1800, to: 600 }),
  // Pulling a big iron lever.
  leverClunk: () => {
    tone({ freq: 200, to: 120, dur: 0.12, vol: 0.25, type: 'square' });
    tone({ freq: 90, dur: 0.15, vol: 0.2, type: 'triangle', delay: 0.1 });
  },
  // The Dragon: a big ROAR...
  dragonRoar: () => {
    tone({ freq: 110, to: 60, dur: 0.9, vol: 0.3, type: 'sawtooth' });
    tone({ freq: 165, to: 80, dur: 0.8, vol: 0.15, type: 'square', delay: 0.05 });
    noise({ dur: 0.9, vol: 0.14, filter: 700, to: 200 });
  },
  // ...a deep breath in...
  dragonInhale: () => noise({ dur: 0.9, vol: 0.12, filter: 400, to: 2000 }),
  // ...and FWOOOSH!
  dragonFire: () => {
    noise({ dur: 1.2, vol: 0.22, filter: 1500, to: 500 });
    tone({ freq: 80, to: 60, dur: 1, vol: 0.12, type: 'sawtooth' });
  },
  // CHOMP!
  dragonChomp: () => {
    tone({ freq: 160, to: 70, dur: 0.12, vol: 0.32, type: 'square' });
    tone({ freq: 120, to: 60, dur: 0.12, vol: 0.28, type: 'square', delay: 0.14 });
  },
  // Slime Armor breaking off (it saved you!)...
  armorBreak: () => {
    tone({ freq: 1400, to: 600, dur: 0.25, vol: 0.18, type: 'triangle' });
    tone({ freq: 1900, to: 900, dur: 0.2, vol: 0.12, type: 'sine', delay: 0.05 });
    noise({ dur: 0.2, vol: 0.1, filter: 5000, to: 2500 });
  },
  // ...and coming back.
  armorOn: () => {
    tone({ freq: 600, to: 1200, dur: 0.25, vol: 0.14, type: 'sine' });
    tone({ freq: 900, to: 1800, dur: 0.25, vol: 0.1, type: 'sine', delay: 0.12 });
  },
  // Slime Jet: blast off!
  jetOn: () => {
    noise({ dur: 0.4, vol: 0.2, filter: 1200, to: 3000 });
    tone({ freq: 200, to: 700, dur: 0.4, vol: 0.12, type: 'square' });
  },
  // Spraying slime (while you hold ⬆).
  jetSpray: () => noise({ dur: 0.12, vol: 0.06, filter: 1400, to: 900 }),
  // A GIANT slime shot.
  giantShot: () => {
    tone({ freq: 140, to: 60, dur: 0.25, vol: 0.25, type: 'square' });
    noise({ dur: 0.2, vol: 0.12, filter: 800, to: 300 });
  },
};

// Each world has its own little looping tune. Notes are semitones above the
// root (null = rest); there are 16 steps per loop.
const SONGS = {
  menu: {
    bpm: 110,
    root: 60,
    lead: [0, null, 4, null, 7, null, 4, null, 9, null, 7, null, 4, null, 2, null],
    bass: [0, null, null, null, -3, null, null, null, -7, null, null, null, -5, null, null, null],
  },
  lab: {
    bpm: 126,
    root: 62,
    lead: [0, 3, 7, 3, 10, 7, 3, 7, 0, 3, 7, 12, 10, 7, 5, 3],
    bass: [-12, null, -12, null, -9, null, -9, null, -14, null, -14, null, -10, null, -10, null],
  },
  tundra: {
    bpm: 96,
    root: 64,
    lead: [7, null, 4, null, 0, null, 4, 7, 9, null, 7, null, 4, null, 2, null],
    bass: [
      -12,
      null,
      null,
      null,
      -15,
      null,
      null,
      null,
      -19,
      null,
      null,
      null,
      -17,
      null,
      null,
      null,
    ],
  },
  volcano: {
    bpm: 140,
    root: 57,
    lead: [0, 0, 3, 0, 6, 0, 5, 3, 0, 0, 3, 0, 7, 6, 5, 3],
    bass: [-12, -12, null, -12, -9, null, -10, null, -12, -12, null, -12, -6, null, -7, null],
  },
  warehouse: {
    bpm: 118,
    root: 52,
    // A clanky, busy factory beat.
    lead: [0, 7, null, 7, 12, null, 10, 7, 0, 7, null, 7, 15, 14, 12, 10],
    bass: [-12, -12, null, -12, -12, null, -9, null, -12, -12, null, -12, -14, null, -10, null],
  },
  cave: {
    bpm: 88,
    root: 50,
    // Slow and echoey, like dripping water in a cave.
    lead: [12, null, null, 15, null, null, 19, null, 17, null, null, 15, null, 12, null, null],
    bass: [
      -12,
      null,
      null,
      null,
      null,
      null,
      -9,
      null,
      -14,
      null,
      null,
      null,
      null,
      null,
      -10,
      null,
    ],
  },
  canyon: {
    bpm: 108,
    root: 55,
    // A bouncy cowboy tune on the minor pentatonic scale.
    lead: [0, null, 3, 5, 7, null, 5, 3, 0, null, 10, null, 7, 5, 3, null],
    bass: [-12, null, -5, null, -12, null, -5, null, -14, null, -7, null, -12, null, -5, null],
  },
  island: {
    bpm: 116,
    root: 60,
    // A sunny, bouncy beach tune.
    lead: [7, null, 4, 7, null, 9, 7, null, 4, null, 2, 4, null, 0, 2, null],
    bass: [-12, null, -12, -5, null, -5, -7, null, -12, null, -12, -5, null, -10, -7, null],
  },
  jungle: {
    bpm: 112,
    root: 57,
    // Bongo-ish bass with a marimba melody, deep in the jungle.
    lead: [12, null, 7, 9, null, 12, 14, null, 12, 9, null, 7, 9, null, 4, null],
    bass: [-12, -12, null, -5, -12, null, -5, null, -10, -10, null, -3, -10, null, -5, -7],
  },
  factory: {
    bpm: 132,
    root: 50,
    // A clunky, chugging machine beat.
    lead: [0, null, 0, 7, null, 6, 7, null, 0, null, 0, 10, null, 9, 7, 5],
    bass: [-12, -12, -12, null, -12, -12, -12, null, -14, -14, -14, null, -10, -10, -9, null],
  },
  sky: {
    bpm: 100,
    root: 65,
    // Light and floaty, like drifting along on a cloud.
    lead: [12, null, 16, null, 19, null, 16, 14, 12, null, 9, null, 7, null, 9, null],
    bass: [-12, null, null, -5, null, null, -7, null, -10, null, null, -3, null, null, -5, null],
  },
  space: {
    bpm: 96,
    root: 57,
    // Twinkly arpeggios over a slow, deep bass, floating among the stars.
    lead: [0, 7, 12, 16, 19, 16, 12, 7, 2, 9, 14, 17, 21, 17, 14, 9],
    bass: [-12, null, null, null, -12, null, -5, null, -10, null, null, null, -10, null, -3, null],
  },
  candy: {
    bpm: 120,
    root: 64,
    // A sweet, bouncy music-box tune, like a candy shop.
    lead: [12, 16, 19, 16, 12, null, 14, 16, 17, 21, 19, 17, 16, null, 14, 12],
    bass: [-12, null, -5, null, -7, null, -5, null, -15, null, -8, null, -10, null, -5, null],
  },
  haunted: {
    bpm: 104,
    root: 57,
    // A sneaky, tiptoeing tune with a silly spooky wobble: more fun than scary.
    lead: [12, null, 15, 19, 18, null, 15, null, 12, 13, 12, null, 10, null, 7, null],
    bass: [-12, null, -5, null, -12, null, -6, null, -14, null, -7, null, -13, null, -6, null],
  },
  computer: {
    bpm: 138,
    root: 60,
    // A bleepy chiptune, like a video game running inside the computer.
    lead: [12, 19, 24, 19, 15, 19, 22, null, 12, 19, 24, 27, 26, 24, 22, 19],
    bass: [-12, -12, 0, -12, -16, -16, -4, -16, -14, -14, -2, -14, -9, -9, -7, -5],
  },
  dino: {
    bpm: 112,
    root: 60,
    // A bouncy, stompy tune for a big valley full of dinosaurs.
    lead: [0, null, 7, 9, 7, null, 4, 2, 0, null, 7, 9, 12, 9, 7, null],
    bass: [-12, -12, null, -5, -10, -10, null, -3, -12, -12, null, -5, -7, null, -5, null],
  },
  castle: {
    bpm: 104,
    root: 62,
    // A brave, marching tune for a big stone castle, with fanfare at the end.
    lead: [0, null, 4, 7, 12, null, 11, 7, 9, null, 7, 4, 5, 7, 12, null],
    bass: [-12, -12, -5, -5, -12, -12, -5, -5, -15, -15, -8, -8, -10, -10, -5, -5],
  },
  pyramid: {
    bpm: 108,
    root: 62,
    // A mysterious desert tune, with the spicy notes of an old Egyptian scale.
    lead: [0, 1, 4, 5, 7, 5, 4, null, 7, 8, 7, 5, 4, 1, 0, null],
    bass: [-12, null, -12, -5, -11, null, -11, -5, -12, null, -12, -5, -8, null, -11, null],
  },
  kitchen: {
    bpm: 120,
    root: 65,
    // A bouncy cooking-show tune, with a little pots-and-pans bass.
    lead: [0, 4, 7, 9, 7, 4, 12, null, 11, 7, 9, 5, 4, 2, 0, null],
    bass: [-12, -5, -12, -5, -7, -3, -7, -3, -10, -5, -10, -5, -12, null, -5, null],
  },
  forest: {
    bpm: 104,
    root: 62,
    // A happy walking-in-the-woods tune, like a whistled folk song.
    lead: [0, 4, 7, 4, 9, 7, 4, null, 2, 5, 9, 12, 11, 7, 2, null],
    bass: [-12, null, -5, null, -10, null, -3, null, -7, null, -5, null, -12, -10, -8, null],
  },
  toys: {
    bpm: 116,
    root: 67,
    // A tinkly music box tune, like the one inside a jack-in-the-box.
    lead: [0, 4, 7, 12, 7, 4, 5, null, 2, 5, 9, 14, 11, 7, 4, null],
    bass: [-12, null, -5, null, -12, null, -7, null, -10, null, -3, null, -5, null, -12, null],
  },
  robots: {
    bpm: 128,
    root: 55,
    // A clanky robot march, with a bleepy beep-boop melody on top.
    lead: [0, 12, 7, 12, 3, 12, 7, null, 0, 12, 10, 12, 7, 5, 3, null],
    bass: [-12, null, -12, -12, -9, null, -9, -9, -14, null, -14, -14, -7, null, -10, -11],
  },
  boss: {
    bpm: 156,
    root: 57,
    lead: [12, 11, 12, 7, 8, 7, 3, 7, 12, 11, 12, 15, 14, 12, 11, 7],
    bass: [-12, -12, -12, -12, -16, -16, -16, -16, -14, -14, -14, -14, -13, -13, -13, -13],
  },
};

const midiToFreq = m => 440 * 2 ** ((m - 69) / 12);

export function playMusic(name) {
  if (music && music.name === name) {
    return;
  }
  stopMusic();
  const ac = audio();
  const song = SONGS[name];
  if (!ac || !song) {
    return;
  }
  const stepDur = 60 / song.bpm / 2; // eighth notes
  let step = 0;
  let nextTime = ac.currentTime + 0.1;
  // Schedule a little ahead of time so the beat stays steady.
  const timer = setInterval(() => {
    while (nextTime < ac.currentTime + 0.25) {
      const lead = song.lead[step % 16];
      const bass = song.bass[step % 16];
      const delay = Math.max(0, nextTime - ac.currentTime);
      if (lead !== null) {
        tone({
          freq: midiToFreq(song.root + lead),
          dur: stepDur * 0.9,
          vol: 0.25,
          type: 'square',
          delay,
          dest: musicGain,
        });
      }
      if (bass !== null) {
        tone({
          freq: midiToFreq(song.root + bass),
          dur: stepDur * 1.8,
          vol: 0.4,
          type: 'triangle',
          delay,
          dest: musicGain,
        });
      }
      nextTime += stepDur;
      step++;
    }
  }, 50);
  music = { name, timer };
}

export function stopMusic() {
  if (music) {
    clearInterval(music.timer);
    music = null;
  }
}
