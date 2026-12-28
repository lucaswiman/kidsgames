/** Beepy retro sound effects, made on the fly so there are no sound files to load. */
let audio = null;
let muted = false;

/** Browsers (iPads especially) only allow sound after a tap or key press, so call this from one. */
export function unlockSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!audio && AudioContext) {
    audio = new AudioContext();
  }
  if (audio && audio.state !== 'running') {
    audio.resume().catch(() => {
      // The game plays fine without sound, and the next tap tries again.
    });
  }
}

export function toggleMute() {
  muted = !muted;
}

export function isMuted() {
  return muted;
}

/** notes: [frequency in Hz, start in seconds, length in seconds] */
function playNotes(notes, type, volume) {
  if (!audio || audio.state !== 'running' || muted) {
    return;
  }
  for (const [frequency, start, length] of notes) {
    const from = audio.currentTime + start;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, from);
    gain.gain.setValueAtTime(volume, from);
    gain.gain.linearRampToValueAtTime(0, from + length);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(from);
    oscillator.stop(from + length);
  }
}

const SOUNDS = {
  start: () =>
    playNotes(
      [
        [330, 0, 0.08],
        [440, 0.08, 0.12],
      ],
      'square',
      0.06
    ),
  salmonDied: () =>
    playNotes(
      [
        [220, 0, 0.05],
        [140, 0.05, 0.08],
      ],
      'triangle',
      0.15
    ),
  bossAiming: () =>
    playNotes(
      [
        [90, 0, 0.15],
        [110, 0.15, 0.15],
        [90, 0.3, 0.3],
      ],
      'sawtooth',
      0.1
    ),
  lidOpened: () =>
    playNotes(
      [
        [180, 0, 0.1],
        [240, 0.1, 0.25],
      ],
      'sawtooth',
      0.06
    ),
  lidReleased: () =>
    playNotes(
      [
        [500, 0, 0.05],
        [350, 0.05, 0.05],
        [500, 0.1, 0.05],
        [350, 0.15, 0.08],
      ],
      'square',
      0.05
    ),
  bagThrown: () =>
    playNotes(
      [
        [250, 0, 0.06],
        [400, 0.06, 0.08],
      ],
      'triangle',
      0.15
    ),
  bossBite: () => playNotes([[600, 0, 0.08]], 'sawtooth', 0.06),
  lost: () =>
    playNotes(
      [
        [392, 0, 0.15],
        [311, 0.15, 0.15],
        [233, 0.3, 0.15],
        [156, 0.45, 0.4],
      ],
      'square',
      0.08
    ),
  won: () =>
    playNotes(
      [
        [523, 0, 0.1],
        [659, 0.1, 0.1],
        [784, 0.2, 0.1],
        [1047, 0.3, 0.3],
      ],
      'square',
      0.07
    ),
};

export function playSound(name) {
  SOUNDS[name]();
}
