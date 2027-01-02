/* Original Web Audio for Haven's Garden — pick, plant, water, bloom, buzz, day-cycle, UI */
'use strict';

const AudioFX = (() => {
  let ac = null;
  let master = null;
  let small = null; // the small sounds (spider, hop, present, door, crayon): they were about 15 times quieter than the rest
  let muted = false;
  let voices = 0;
  const MAX_VOICES = 8;

  function ensure() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        master.gain.value = muted ? 0 : 0.22;
        master.connect(ac.destination);
        small = ac.createGain();
        small.gain.value = muted ? 0 : 1.1;
        small.connect(ac.destination);
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) {}
    return ac;
  }

  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.value = muted ? 0 : 0.22;
    if (small) small.gain.value = muted ? 0 : 1.1;
  }

  function tone(freq, dur, type, vol, slide) {
    if (muted || !ensure() || voices >= MAX_VOICES) return;
    try {
      voices++;
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
      const v = (vol == null ? 0.1 : vol);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(small);
      o.start(t);
      o.stop(t + dur + 0.03);
      setTimeout(() => { voices = Math.max(0, voices - 1); }, dur * 1000 + 50);
    } catch (e) {
      voices = Math.max(0, voices - 1);
    }
  }

  function noiseBurst(dur, vol, hp) {
    if (muted || !ensure() || voices >= MAX_VOICES) return;
    try {
      voices++;
      const t = ac.currentTime;
      const n = ac.createBuffer(1, Math.max(1, (ac.sampleRate * dur) | 0), ac.sampleRate);
      const data = n.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ac.createBufferSource();
      src.buffer = n;
      const g = ac.createGain();
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = hp || 1200;
      g.gain.setValueAtTime(vol || 0.04, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(small);
      src.start(t);
      src.stop(t + dur + 0.02);
      setTimeout(() => { voices = Math.max(0, voices - 1); }, dur * 1000 + 40);
    } catch (e) {
      voices = Math.max(0, voices - 1);
    }
  }

  /* ---------- Flower Run music ----------
     A bouncy little loop, played a note ahead. It only sounds while the run
     keeps calling runMusic(), so pausing or leaving stops it by itself. */
  const MEL = [
    [523, 0, 659, 784, 0, 659, 523, 0], [587, 0, 698, 880, 0, 698, 587, 0],
    [523, 659, 784, 1047, 0, 784, 659, 0], [587, 698, 587, 494, 523, 0, 0, 0]
  ];
  const BASS = [131, 147, 131, 98];
  let nextNote = 0;
  let noteIx = 0;
  function musicNote(freq, at, dur, type, vol) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    g.connect(master);
    o.start(at);
    o.stop(at + dur + 0.02);
  }
  function runMusic(pace, close) {
    if (muted || !ensure() || ac.state !== 'running') return;
    const now = ac.currentTime;
    if (nextNote < now - 0.3) { nextNote = now + 0.05; noteIx = 0; }
    const step = 0.2 - 0.055 * (pace || 0); // eighth notes: speeds up with the run
    while (nextNote < now + 0.12) {
      const bar = (noteIx >> 3) % 4;
      const i = noteIx % 8;
      const f = MEL[bar][i];
      if (f) musicNote(f, nextNote, step * 1.5, 'triangle', 0.16);
      if (i % 4 === 0) musicNote(BASS[bar], nextNote, step * 1.8, 'sine', 0.3);
      if (i % 4 === 2) musicNote(BASS[bar] * 1.5, nextNote, step * 1.2, 'sine', 0.18);
      if (close && i % 2 === 1) musicNote(BASS[bar] * 4, nextNote, 0.05, 'square', 0.035);
      nextNote += step;
      noteIx++;
    }
  }

  return {
    runMusic,
    hop() { tone(420, 0.13, 'sine', 0.08, 760); },
    spiderHello() {
      tone(330, 0.1, 'triangle', 0.1, 440);
      setTimeout(() => tone(440, 0.1, 'triangle', 0.1, 587), 130);
      setTimeout(() => tone(587, 0.16, 'triangle', 0.1, 784), 260);
    },
    spiderClose() {
      [0, 90, 180, 270].forEach((ms, i) => setTimeout(() => tone(i % 2 ? 392 : 330, 0.07, 'triangle', 0.08), ms));
    },
    giggle() {
      [880, 1047, 932, 1109, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.08, 'sine', 0.1, f * 1.18), i * 105));
    },
    ensure,
    setMuted,
    isMuted: () => muted,
    ui() { tone(520, 0.05, 'triangle', 0.05); },
    rustle() { noiseBurst(0.08, 0.03, 800); tone(170, 0.05, 'triangle', 0.02); },
    /** Soft scraped-knee / bump — quiet enough for a preschooler. */
    ouch() {
      noiseBurst(0.07, 0.025, 600);
      tone(220, 0.09, 'triangle', 0.04);
      setTimeout(() => tone(180, 0.08, 'sine', 0.03), 40);
    },
    bloom() { tone(560, 0.08, 'sine', 0.07); setTimeout(() => tone(720, 0.09, 'sine', 0.06), 45); },
    pick(n) {
      const f = 440 + (n % 8) * 30;
      tone(f, 0.09, 'triangle', 0.12);
      tone(f * 1.5, 0.07, 'sine', 0.05);
      noiseBurst(0.05, 0.02, 1800);
    },
    bouquetFull() {
      tone(392, 0.1, 'sine', 0.11);
      setTimeout(() => tone(523, 0.12, 'sine', 0.1), 70);
      setTimeout(() => tone(659, 0.16, 'sine', 0.11), 150);
    },
    plant() {
      tone(330, 0.22, 'sine', 0.11, 720);
      setTimeout(() => tone(880, 0.16, 'sine', 0.08), 140);
      noiseBurst(0.1, 0.03, 400);
    },
    water() {
      noiseBurst(0.18, 0.05, 1400);
      tone(480, 0.08, 'sine', 0.07);
      setTimeout(() => tone(620, 0.1, 'triangle', 0.06), 50);
    },
    door() {
      tone(240, 0.12, 'triangle', 0.07);
      setTimeout(() => tone(360, 0.14, 'sine', 0.08), 90);
    },
    night() {
      tone(260, 0.4, 'sine', 0.07, 140);
      setTimeout(() => tone(196, 0.5, 'sine', 0.05), 200);
    },
    sunrise() {
      tone(523, 0.12, 'sine', 0.11);
      setTimeout(() => tone(659, 0.14, 'sine', 0.1), 90);
      setTimeout(() => tone(784, 0.18, 'sine', 0.09), 190);
    },
    grow() {
      tone(440, 0.1, 'sine', 0.08, 880);
      setTimeout(() => tone(990, 0.16, 'triangle', 0.07), 120);
    },
    upgrade() {
      tone(392, 0.12, 'sine', 0.12);
      setTimeout(() => tone(659, 0.14, 'sine', 0.11), 120);
      setTimeout(() => tone(988, 0.22, 'sine', 0.1), 260);
    },
    bee() {
      // gentle buzz looplet
      if (muted || !ensure()) return;
      try {
        const t = ac.currentTime;
        const o = ac.createOscillator();
        const o2 = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sawtooth';
        o2.type = 'sine';
        o.frequency.setValueAtTime(120, t);
        o.frequency.linearRampToValueAtTime(150, t + 0.35);
        o2.frequency.value = 40;
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(0.03, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        o.connect(g);
        o2.connect(g);
        g.connect(master);
        o.start(t);
        o2.start(t);
        o.stop(t + 0.42);
        o2.stop(t + 0.42);
      } catch (e) {}
    },
    flutter() {
      tone(880, 0.04, 'sine', 0.03);
      setTimeout(() => tone(990, 0.04, 'triangle', 0.025), 40);
    },
    /** Soft crayon scribble while Free Draw strokes (respects mute). */
    scribble(speed) {
      const s = Math.max(0, Math.min(1.5, (speed || 200) / 600));
      noiseBurst(0.045 + s * 0.02, 0.018 + s * 0.01, 900 + s * 500);
      tone(180 + s * 40, 0.03, 'triangle', 0.012);
    },
    /** Tiny sparkle when a sticker lands. */
    sparkle() {
      tone(988, 0.05, 'sine', 0.05);
      setTimeout(() => tone(1319, 0.06, 'triangle', 0.04), 35);
      setTimeout(() => tone(1568, 0.05, 'sine', 0.03), 70);
      noiseBurst(0.04, 0.015, 2400);
    },
    /** Soft gift / reveal chime — gentle ascending tones; respects mute. */
    chime() {
      if (muted) return;
      tone(659, 0.16, 'sine', 0.07);
      setTimeout(() => { if (!muted) tone(784, 0.18, 'sine', 0.065); }, 95);
      setTimeout(() => { if (!muted) tone(988, 0.22, 'sine', 0.06); }, 200);
      setTimeout(() => { if (!muted) tone(1319, 0.28, 'triangle', 0.04); }, 320);
    },
    /** Soft present-open chime (gift reveal). */
    chime() {
      tone(523, 0.12, 'sine', 0.07);
      setTimeout(() => tone(659, 0.14, 'triangle', 0.06), 90);
      setTimeout(() => tone(784, 0.18, 'sine', 0.055), 180);
      setTimeout(() => tone(1047, 0.16, 'sine', 0.04), 280);
    },
    suspend() { try { ac && ac.suspend(); } catch (e) {} },
    resume() { try { ac && ac.resume(); } catch (e) {} }
  };
})();

window.AudioFX = AudioFX;
