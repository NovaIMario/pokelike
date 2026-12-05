// Chiptune music and sound effects, synthesised with the Web Audio API. There are no audio files.
// A song is a chord per bar plus a melody written as eighth notes: 'E5 - G5 .' (- holds, . rests).
// The bass line, arpeggios and drums are generated from the chords and a style name.
import { SPECIES } from './data/species.js';

let ac = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
const waves = {};
const level = { music: 0.5, sfx: 0.7 };
let pending = null;

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
  musicBus = ac.createGain(); musicBus.gain.value = level.music; musicBus.connect(master);
  sfxBus = ac.createGain(); sfxBus.gain.value = level.sfx; sfxBus.connect(master);
  for (const [name, duty] of [['p12', 0.125], ['p25', 0.25], ['p50', 0.5]]) {
    const n = 40, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    waves[name] = ac.createPeriodicWave(re, im);
  }
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  document.addEventListener('visibilitychange', () => { if (document.hidden) ac.suspend(); else ac.resume(); });
  if (pending) { const p = pending; pending = null; playMusic(p); }
}

export function setVolume(kind, v) {
  level[kind] = v;
  const bus = kind === 'music' ? musicBus : sfxBus;
  if (bus) bus.gain.setTargetAtTime(v, ac.currentTime, 0.05);
}

// ---------------- notes ----------------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error('bad note ' + name);
  return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const freq = n => 440 * 2 ** ((n - 69) / 12);
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], sus: [0, 5, 7], aug: [0, 4, 8] };
function chord(sym) {
  const m = /^([A-G][#b]?)(.*)$/.exec(sym);
  const root = PC[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0);
  return { root, iv: QUAL[m[2]] || QUAL[''] };
}

function tone(t, f, dur, o = {}) {
  const { wave = 'p25', gain = 0.12, bus = musicBus, attack = 0.006, release = 0.05, slide = 0, vib = 0 } = o;
  const osc = ac.createOscillator();
  if (waves[wave]) osc.setPeriodicWave(waves[wave]); else osc.type = wave;
  osc.frequency.setValueAtTime(f, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain * 0.8, t + Math.max(attack, dur - release));
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g); g.connect(bus);
  osc.start(t); osc.stop(t + dur + 0.03);
  if (vib) {
    const l = ac.createOscillator(), lg = ac.createGain();
    l.frequency.value = 6; lg.gain.value = f * vib;
    l.connect(lg); lg.connect(osc.frequency);
    l.start(t + Math.min(0.12, dur / 2)); l.stop(t + dur);
  }
}
function noise(t, dur, o = {}) {
  const { gain = 0.1, bus = musicBus, type = 'highpass', f = 6000, f2 = 0, q = 0.8 } = o;
  const src = ac.createBufferSource(); src.buffer = noiseBuf;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(fl); fl.connect(g); g.connect(bus);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}
function kick(t, bus = musicBus, gain = 0.5) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.18);
}

// ---------------- songs ----------------
const SONGS = {
  title: { bpm: 104, chords: 'C G Am F C G F G', bass: 'drive', arp: 'up', drums: 'k.h.s.h.k.k.s.h.',
    lead: 'G4 - C5 - E5 - G5 - | G5 - - F5 E5 - D5 - | E5 - - C5 A4 - C5 E5 | F5 - - - A5 - G5 F5 | E5 - G5 - C6 - B5 C6 | D6 - - B5 G5 - - D5 | C6 - A5 - F5 - A5 C6 | B5 - - - D6 - - -' },
  home: { bpm: 84, chords: 'F Dm Bb C F Dm Bb C', bass: 'long', arp: 'updown', drums: '',
    lead: 'A4 - C5 - F5 - E5 - | D5 - - - A4 - - - | Bb4 - D5 - F5 - D5 - | C5 - - - - - . . | A4 - C5 - F5 - A5 - | G5 - F5 - D5 - - - | D5 - F5 - Bb5 - A5 G5 | E5 - - - G5 - - -' },
  town: { bpm: 110, chords: 'G Em C D G Em C D', bass: 'walk', arp: 'up', drums: 'k...s...k.k.s...',
    lead: 'D5 - B4 - G4 - B4 D5 | E5 - - D5 B4 - G4 - | C5 - E5 - G5 - E5 C5 | D5 - - - F#5 - A5 - | G5 - F#5 E5 D5 - B4 - | E5 - G5 - B5 - G5 - | A5 - G5 E5 C5 - E5 D5 | D5 - - - . . . .' },
  route: { bpm: 128, chords: 'D G A D Bm G A A', bass: 'drive', arp: 'broken', drums: 'k.h.s.h.k.hks.h.',
    lead: 'A4 - D5 - F#5 - A5 - | B5 - A5 - G5 - F#5 G5 | A5 - - E5 C#5 - E5 - | F#5 - - - D5 - - - | F#5 - D5 - B4 - D5 F#5 | G5 - - B5 - - G5 - | A5 - G5 - F#5 - E5 - | E5 - - - C#5 - E5 -' },
  forest: { bpm: 96, chords: 'Am F C G Am F E E', bass: 'long', arp: 'updown', drums: 'k...h...k...h...',
    lead: 'E5 - - - A5 - - - | C6 - B5 - A5 - - - | G5 - E5 - C5 - - - | D5 - - - B4 - - - | E5 - A5 - C6 - B5 A5 | A5 - F5 - C5 - - - | B4 - G#4 - E5 - - - | G#5 - - - - - . .' },
  port: { bpm: 116, chords: 'Bb F Gm Eb Bb F Eb F', bass: 'walk', arp: 'up', drums: 'k..hs.h.k..hs.h.',
    lead: 'F5 - D5 - Bb4 - D5 F5 | A5 - - G5 F5 - C5 - | D5 - G5 - Bb5 - A5 G5 | G5 - - - Eb5 - - - | F5 - Bb5 - D6 - C6 Bb5 | A5 - C6 - F5 - - - | G5 - F5 - Eb5 - G5 - | F5 - - - . . . .' },
  hall: { bpm: 132, chords: 'Em C D B7 Em C D B7', bass: 'drive', arp: 'up', drums: 'k.hhs.h.k.hks.hh',
    lead: 'E5 - - B4 E5 - G5 - | G5 - - E5 C5 - - - | D5 - F#5 - A5 - F#5 - | D#5 - - - B4 - - - | E5 - G5 - B5 - G5 - | C6 - - B5 G5 - E5 - | F#5 - A5 - D6 - C6 - | B5 - - - D#5 - - -' },
  cave: { bpm: 80, chords: 'Dm Bb Gm A Dm Bb Gm A', bass: 'long', arp: 'broken', drums: 'k.......k.......',
    lead: 'D5 - - - . . F5 - | D5 - - - . . . . | Bb4 - - - D5 - G5 - | E5 - - - C#5 - - - | A5 - - - G5 - F5 - | F5 - - - D5 - - - | G5 - F5 - E5 - D5 - | C#5 - - - - - . .' },
  peak: { bpm: 112, chords: 'E C#m A B E C#m A B', bass: 'walk', arp: 'updown', drums: 'k...h...s...h...',
    lead: 'B4 - E5 - G#5 - B5 - | C#6 - - B5 G#5 - - - | A5 - E5 - C#5 - E5 - | F#5 - - - D#5 - - - | E5 - G#5 - B5 - E6 - | C#6 - B5 - G#5 - E5 - | A5 - G#5 - F#5 - E5 - | F#5 - - - B5 - - -' },
  victory: { bpm: 138, chords: 'Cm Ab Bb G Cm Ab Bb G', bass: 'drive', arp: 'up', drums: 'k.hkshh.k.hks.hs',
    lead: 'C5 - G5 - - - Eb5 - | Ab5 - - G5 Eb5 - C5 - | D5 - F5 - Bb5 - - - | B5 - - - G5 - - - | C6 - - Bb5 G5 - Eb5 - | Ab5 - C6 - Eb6 - C6 - | D6 - - C6 Bb5 - F5 - | G5 - - - B4 - D5 -' },
  league: { bpm: 118, chords: 'Fm Db Eb C Fm Db Eb C', bass: 'walk', arp: 'up', drums: 'k...s...k.k.s...',
    lead: 'F5 - - - C5 - F5 - | Ab5 - - - F5 - Db5 - | Eb5 - G5 - Bb5 - - - | C6 - - - G5 - - - | F5 - Ab5 - C6 - F6 - | Eb6 - Db6 - Ab5 - F5 - | G5 - Bb5 - Eb6 - D6 - | C6 - - - E5 - - -' },
  isle: { bpm: 90, chords: 'Ebmaj7 Cm7 Abmaj7 Bb Ebmaj7 Cm7 Abmaj7 Bb', bass: 'long', arp: 'updown', drums: 'h.......h.......',
    lead: 'G5 - - - Bb5 - - - | Eb6 - - D6 C6 - - - | C6 - - - G5 - Ab5 - | F5 - - - - - . . | Eb5 - G5 - Bb5 - D6 - | Eb6 - - - G5 - - - | Ab5 - G5 - Eb5 - C5 - | D5 - - - F5 - - -' },
  heal: { bpm: 96, chords: 'C Am Dm G C Am Dm G', bass: 'walk', arp: 'up', drums: '',
    lead: 'E5 - G5 - C6 - G5 - | A5 - - - E5 - - - | F5 - A5 - D6 - A5 - | B5 - - - G5 - - - | C6 - B5 - G5 - E5 - | E5 - A5 - C6 - - - | D6 - C6 - A5 - F5 - | G5 - - - - - . .' },
  wild: { bpm: 164, chords: 'Am F G E Am F G E', bass: 'drive', arp: 'up', drums: 'k.hsk.hsk.hsk.ss',
    lead: 'A4 - C5 - E5 - A5 - | A5 - G5 - F5 - C5 - | D5 - G5 - B5 - G5 - | G#5 - - - E5 - - - | A5 - - E5 A5 - C6 - | C6 - B5 - A5 - F5 - | G5 - B5 - D6 - B5 - | E6 - - - G#5 - B5 -' },
  trainer: { bpm: 170, chords: 'Em C D B Em C D B', bass: 'drive', arp: 'up', drums: 'k.hsk.hsk.hsks.s',
    lead: 'E5 - B5 - E5 - G5 F#5 | E5 - - - G5 - C6 - | D6 - C6 - A5 - F#5 - | D#6 - - - B5 - - - | E6 - D6 - B5 - G5 - | C6 - E6 - G5 - C6 - | A5 - D6 - F#5 - A5 - | B5 - - - D#5 - F#5 -' },
  leader: { bpm: 176, chords: 'Gm Eb F D Gm Eb F D', bass: 'drive', arp: 'up', drums: 'kkhsk.hskkhsk.ss',
    lead: 'G5 - D5 - G5 - Bb5 - | Eb6 - - D6 Bb5 - G5 - | F5 - A5 - C6 - A5 - | F#5 - - - D5 - A5 - | Bb5 - A5 - G5 - D6 - | Eb6 - D6 - C6 - Bb5 - | C6 - D6 - F6 - Eb6 - | D6 - - - F#5 - A5 -' },
  champion: { bpm: 180, chords: 'Bm G A F# Bm G A F#', bass: 'drive', arp: 'up', drums: 'kkhskkhskkhsksss',
    lead: 'B5 - F#5 - D5 - B4 - | G5 - - - B5 - D6 - | C#6 - - A5 E5 - A5 - | A#5 - - - F#5 - C#6 - | D6 - C#6 - B5 - F#5 - | G5 - B5 - D6 - G6 - | E6 - - C#6 A5 - E6 - | F#6 - - - A#5 - C#6 -' },
  legend: { bpm: 150, chords: 'Dm Bb C A Dm Bb C A', bass: 'drive', arp: 'updown', drums: 'k..sk..sk.ks..ss',
    lead: 'D5 - - - A5 - - - | Bb5 - A5 - F5 - D5 - | E5 - G5 - C6 - - - | C#6 - - - A5 - - - | D6 - - C6 A5 - F5 - | F5 - Bb5 - D6 - F6 - | E6 - D6 - C6 - G5 - | A5 - - - C#6 - E6 -' },
  rival: { bpm: 168, chords: 'Cm Bb Ab G Cm Bb Ab G', bass: 'drive', arp: 'up', drums: 'k.hsk.hsk.hskhss',
    lead: 'G5 - - Eb5 C5 - G5 - | F5 - - D5 Bb4 - F5 - | Eb5 - Ab5 - C6 - Ab5 - | B5 - - - D6 - - - | C6 - Bb5 - G5 - Eb5 - | D5 - F5 - Bb5 - D6 - | C6 - Eb6 - Ab5 - C6 - | B5 - - - G5 - B5 -' },
  win: { bpm: 120, chords: 'C F G C C F G C', bass: 'walk', arp: 'up', drums: 'k...s...k...s...',
    lead: 'G5 - E5 - G5 - C6 - | A5 - - - F5 - A5 - | G5 - - - D5 - G5 - | E5 - - - C5 - - - | G5 - E5 - G5 - C6 - | C6 - B5 - A5 - F5 - | D6 - C6 - B5 - G5 - | C6 - - - . . . .' },
  encounter: { bpm: 140, chords: 'Em D Em D', bass: 'drive', arp: '', drums: 'k.h.s.h.k.h.s.h.',
    lead: 'E5 - G5 E5 B5 - G5 E5 | D5 - F#5 D5 A5 - F#5 D5 | E5 - G5 E5 B5 - E6 - | D6 - - - F#5 - A5 -' },
  hof: { bpm: 96, chords: 'C Am F G C Em F G', bass: 'long', arp: 'updown', drums: 'k...s...k...s...',
    lead: 'C5 - E5 - G5 - C6 - | A5 - - - E5 - - - | F5 - A5 - C6 - F6 - | D6 - - - B5 - - - | E6 - D6 - C6 - G5 - | B5 - - - G5 - - - | A5 - C6 - F6 - E6 - | D6 - - - G5 - - -' },
};

const JINGLES = {
  heal: { bpm: 150, lead: 'C5 E5 G5 C6 - G5 C6 - - - - .' },
  item: { bpm: 160, lead: 'E5 G5 C6 - E6 - - - - .' },
  badge: { bpm: 140, lead: 'C5 - E5 - G5 - C6 - - - G5 C6 - - - - .' },
  caught: { bpm: 150, lead: 'C6 G5 E5 G5 C6 - E6 - G6 - - - - .' },
  levelup: { bpm: 220, lead: 'C5 E5 G5 C6 - - - .' },
  evolve: { bpm: 150, lead: 'C5 D5 E5 F5 G5 A5 B5 C6 - - E6 - G6 - - - - .' },
  save: { bpm: 170, lead: 'E5 C5 G5 - - .' },
  fanfare: { bpm: 130, lead: 'G5 - G5 G5 C6 - - - E6 - D6 - C6 - - - - .' },
};

function compile(def) {
  const bars = def.chords ? def.chords.split(/\s+/).map(chord) : [];
  const toks = def.lead.replace(/\|/g, ' ').trim().split(/\s+/);
  const nBars = Math.max(bars.length, Math.ceil(toks.length / 8));
  const len = nBars * 16;
  const steps = Array.from({ length: len }, () => []);
  // melody (eighth notes -> two sixteenths each)
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk === '-' || tk === '.') continue;
    let d = 1;
    while (toks[i + d] === '-') d++;
    steps[(i * 2) % len].push({ k: 'lead', n: midi(tk), d: d * 2 });
  }
  bars.forEach((c, b) => {
    const base = b * 16, root = 36 + c.root, fifth = root + 7;
    const pat = {
      drive: [[0, root, 2], [2, root + 12, 2], [4, root, 2], [6, root + 12, 2], [8, root, 2], [10, root + 12, 2], [12, fifth, 2], [14, root + 12, 2]],
      walk: [[0, root, 4], [4, fifth, 4], [8, root + 12, 4], [12, fifth, 4]],
      long: [[0, root, 8], [8, fifth, 8]],
    }[def.bass] || [];
    for (const [s, n, d] of pat) steps[base + s].push({ k: 'bass', n, d });
    if (def.arp) {
      const tones = c.iv.map(x => 60 + c.root + x).map(n => (n > 72 ? n - 12 : n));
      const seq = def.arp === 'updown' ? [...tones, ...tones.slice(1, -1).reverse()] : tones;
      const every = def.arp === 'broken' ? 2 : 1;
      for (let s = 0; s < 16; s += every) steps[base + s].push({ k: 'arp', n: seq[(s / every) % seq.length] + 12, d: every });
    }
    if (def.drums) for (let s = 0; s < 16; s++) {
      const ch = def.drums[(s + b * 16) % def.drums.length];
      if (ch !== '.') steps[base + s].push({ k: ch });
    }
  });
  return { steps, len, end: toks.length * 2, sd: 60 / def.bpm / 4, def };
}
const compiled = {};
const song = name => (compiled[name] ||= compile(SONGS[name]));

function playStep(ev, t, sd, bus) {
  for (const e of ev) {
    if (e.k === 'lead') tone(t, freq(e.n), e.d * sd * 0.95, { wave: 'p25', gain: 0.085, bus, vib: e.d >= 6 ? 0.008 : 0 });
    else if (e.k === 'bass') tone(t, freq(e.n), e.d * sd * 0.9, { wave: 'triangle', gain: 0.2, bus });
    else if (e.k === 'arp') tone(t, freq(e.n), e.d * sd * 0.8, { wave: 'p12', gain: 0.028, bus });
    else if (e.k === 'k') kick(t, bus, 0.32);
    else if (e.k === 's') noise(t, 0.12, { gain: 0.08, bus, type: 'bandpass', f: 1800, q: 0.6 });
    else if (e.k === 'h') noise(t, 0.04, { gain: 0.035, bus, f: 7000 });
    else if (e.k === 'o') noise(t, 0.15, { gain: 0.03, bus, f: 6000 });
  }
}

// ---------------- the music player ----------------
let cur = null, timer = null, paused = false;
export let currentMusic = null;

export function playMusic(name) {
  if (!SONGS[name]) return;
  currentMusic = name;
  if (!ac) { pending = name; return; }
  if (cur && cur.name === name) return;
  stopMusic(true);
  musicBus.gain.cancelScheduledValues(ac.currentTime);
  musicBus.gain.setValueAtTime(level.music, ac.currentTime);
  cur = { name, s: song(name), step: 0, next: ac.currentTime + 0.06 };
  timer = setInterval(schedule, 25);
  schedule();
}
function schedule() {
  if (!cur || paused) return;
  while (cur.next < ac.currentTime + 0.12) {
    playStep(cur.s.steps[cur.step], cur.next, cur.s.sd, musicBus);
    cur.step = (cur.step + 1) % cur.s.len;
    cur.next += cur.s.sd;
  }
}
export function stopMusic(keepName = false) {
  if (timer) clearInterval(timer);
  timer = null;
  if (cur && ac) {
    // silence what has already been scheduled
    const g = musicBus.gain;
    g.cancelScheduledValues(ac.currentTime);
    g.setValueAtTime(g.value, ac.currentTime);
    g.linearRampToValueAtTime(0, ac.currentTime + 0.05);
    const old = musicBus;
    musicBus = ac.createGain(); musicBus.gain.value = level.music; musicBus.connect(master);
    setTimeout(() => old.disconnect(), 300);
  }
  cur = null;
  if (!keepName) currentMusic = null;
}

/** Play a short tune over a paused song, then resume the song. */
export function jingle(name) {
  const j = JINGLES[name];
  if (!ac || !j) return new Promise(r => setTimeout(r, 300));
  const s = compiled['j_' + name] ||= compile(j);
  const resume = cur ? cur.name : null;
  stopMusic(true);
  const t0 = ac.currentTime + 0.05;
  s.steps.forEach((ev, i) => {
    playStep(ev.map(e => ({ ...e })), t0 + i * s.sd, s.sd, sfxBus);
    for (const e of ev) if (e.k === 'lead') tone(t0 + i * s.sd, freq(e.n - 12), e.d * s.sd * 0.9, { wave: 'triangle', gain: 0.12, bus: sfxBus });
  });
  const ms = s.end * s.sd * 1000;
  return new Promise(r => setTimeout(() => { if (resume && !cur) playMusic(resume); r(); }, ms));
}

// ---------------- sound effects ----------------
export function sfx(name, arg) {
  if (!ac) return;
  const t = ac.currentTime + 0.01, b = sfxBus;
  switch (name) {
    case 'move': tone(t, 1250, 0.03, { wave: 'p50', gain: 0.05, bus: b }); break;
    case 'ok': tone(t, 880, 0.05, { wave: 'p25', gain: 0.07, bus: b }); tone(t + 0.05, 1320, 0.06, { wave: 'p25', gain: 0.07, bus: b }); break;
    case 'back': tone(t, 660, 0.05, { wave: 'p25', gain: 0.06, bus: b }); tone(t + 0.05, 440, 0.06, { wave: 'p25', gain: 0.06, bus: b }); break;
    case 'bump': tone(t, 95, 0.09, { wave: 'triangle', gain: 0.3, bus: b, slide: 0.7 }); break;
    case 'door': noise(t, 0.3, { gain: 0.12, bus: b, type: 'bandpass', f: 400, f2: 2500, q: 1.5 }); break;
    case 'ledge': tone(t, 300, 0.18, { wave: 'p25', gain: 0.08, bus: b, slide: 2.6 }); break;
    case 'hit': noise(t, 0.12, { gain: 0.25, bus: b, type: 'lowpass', f: 2400 }); tone(t, 200, 0.1, { wave: 'p50', gain: 0.1, bus: b, slide: 0.3 }); break;
    case 'superhit': noise(t, 0.25, { gain: 0.32, bus: b, type: 'lowpass', f: 3500 }); tone(t, 260, 0.2, { wave: 'p50', gain: 0.14, bus: b, slide: 0.2 }); kick(t, b, 0.5); break;
    case 'weakhit': noise(t, 0.07, { gain: 0.14, bus: b, type: 'lowpass', f: 1200 }); break;
    case 'crit': noise(t, 0.2, { gain: 0.2, bus: b, f: 5000 }); break;
    case 'faint': tone(t, 700, 0.6, { wave: 'p25', gain: 0.1, bus: b, slide: 0.12 }); break;
    case 'throw': tone(t, 400, 0.32, { wave: 'sine', gain: 0.12, bus: b, slide: 3.5 }); break;
    case 'shake': noise(t, 0.05, { gain: 0.2, bus: b, type: 'bandpass', f: 1500 }); tone(t, 320, 0.05, { wave: 'p12', gain: 0.08, bus: b }); break;
    case 'poof': noise(t, 0.3, { gain: 0.2, bus: b, type: 'bandpass', f: 3000, f2: 600 }); break;
    case 'run': [0, 1, 2].forEach(i => tone(t + i * 0.07, 700 - i * 150, 0.07, { wave: 'p25', gain: 0.07, bus: b })); break;
    case 'statup': [0, 1, 2, 3].forEach(i => tone(t + i * 0.05, 520 * 1.26 ** i, 0.06, { wave: 'p25', gain: 0.07, bus: b })); break;
    case 'statdown': [0, 1, 2, 3].forEach(i => tone(t + i * 0.05, 900 / 1.26 ** i, 0.06, { wave: 'p25', gain: 0.07, bus: b })); break;
    case 'status': tone(t, 220, 0.35, { wave: 'sawtooth', gain: 0.06, bus: b, vib: 0.08 }); break;
    case 'heal': [0, 1, 2, 3, 4].forEach(i => tone(t + i * 0.06, 600 + i * 160, 0.12, { wave: 'triangle', gain: 0.09, bus: b })); break;
    case 'encounter': for (let i = 0; i < 6; i++) tone(t + i * 0.07, i % 2 ? 440 : 880, 0.07, { wave: 'p50', gain: 0.07, bus: b }); break;
    case 'xp': tone(t, 1400 + (arg || 0) * 400, 0.02, { wave: 'p12', gain: 0.03, bus: b }); break;
    case 'error': tone(t, 120, 0.15, { wave: 'square', gain: 0.07, bus: b }); break;
    case 'spot': tone(t, 1000, 0.08, { wave: 'p25', gain: 0.08, bus: b }); tone(t + 0.09, 1500, 0.12, { wave: 'p25', gain: 0.08, bus: b }); break;
    case 'rustle': noise(t, 0.08, { gain: 0.05, bus: b, type: 'bandpass', f: 3500 }); break;
    case 'splash': noise(t, 0.3, { gain: 0.1, bus: b, type: 'bandpass', f: 900, f2: 300 }); break;
    case 'flee': tone(t, 300, 0.4, { wave: 'sine', gain: 0.08, bus: b, slide: 4 }); break;
    case 'coin': tone(t, 990, 0.06, { wave: 'p25', gain: 0.07, bus: b }); tone(t + 0.06, 1320, 0.15, { wave: 'p25', gain: 0.07, bus: b }); break;
    default: break;
  }
}

/** The sound of a move, by type. */
export function moveSound(type) {
  if (!ac) return;
  const t = ac.currentTime + 0.01, b = sfxBus;
  switch (type) {
    case 'Fire': noise(t, 0.4, { gain: 0.18, bus: b, type: 'lowpass', f: 1400, f2: 300 }); tone(t, 110, 0.35, { wave: 'sawtooth', gain: 0.05, bus: b, slide: 0.6 }); break;
    case 'Water': for (let i = 0; i < 4; i++) tone(t + i * 0.06, 300 + i * 90, 0.08, { wave: 'sine', gain: 0.12, bus: b, slide: 2.5 }); break;
    case 'Grass': noise(t, 0.18, { gain: 0.12, bus: b, type: 'bandpass', f: 3000, f2: 6000 }); noise(t + 0.15, 0.18, { gain: 0.1, bus: b, type: 'bandpass', f: 4000, f2: 2000 }); break;
    case 'Electric': for (let i = 0; i < 6; i++) tone(t + i * 0.04, 60 + Math.random() * 900, 0.05, { wave: 'square', gain: 0.06, bus: b }); break;
    case 'Rock': noise(t, 0.15, { gain: 0.25, bus: b, type: 'lowpass', f: 500 }); noise(t + 0.13, 0.18, { gain: 0.2, bus: b, type: 'lowpass', f: 400 }); break;
    case 'Air': noise(t, 0.35, { gain: 0.14, bus: b, type: 'bandpass', f: 500, f2: 4500, q: 2 }); break;
    case 'Shadow': tone(t, 220, 0.45, { wave: 'sawtooth', gain: 0.06, bus: b, slide: 0.35, vib: 0.05 }); break;
    case 'Frost': for (let i = 0; i < 5; i++) tone(t + i * 0.05, 2000 + (i % 2) * 500, 0.06, { wave: 'p12', gain: 0.05, bus: b }); break;
    case 'Toxic': for (let i = 0; i < 4; i++) tone(t + i * 0.08, 180 + Math.random() * 200, 0.1, { wave: 'sine', gain: 0.12, bus: b, slide: 1.8 }); break;
    case 'Brawl': kick(t, b, 0.6); noise(t, 0.1, { gain: 0.2, bus: b, type: 'lowpass', f: 1800 }); break;
    case 'Mystic': for (let i = 0; i < 5; i++) tone(t + i * 0.05, 880 * 1.19 ** i, 0.12, { wave: 'triangle', gain: 0.07, bus: b }); break;
    default: tone(t, 300, 0.08, { wave: 'p50', gain: 0.08, bus: b, slide: 0.5 }); break;
  }
}

/** Every species has its own cry, derived from its id. Bigger evolutions sound deeper. */
export function cry(id, faint = false) {
  if (!ac || !SPECIES[id]) return;
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const sp = SPECIES[id];
  const size = sp.look.w * sp.look.h;
  const base = 300 + (h % 500) - size * 140;
  const t = ac.currentTime + 0.01, b = sfxBus;
  const parts = 2 + (h % 3);
  let tt = t;
  for (let i = 0; i < parts; i++) {
    const d = 0.07 + ((h >> (i * 3)) % 5) * 0.025;
    const up = ((h >> (i + 7)) & 1) ? 1.5 : 0.7;
    tone(tt, Math.max(80, base * (1 + ((h >> (i * 2)) % 7) / 10)) * (faint ? 0.7 : 1), d * (faint ? 1.6 : 1),
      { wave: ['p12', 'p25', 'p50'][(h >> i) % 3], gain: 0.08, bus: b, slide: faint ? 0.5 : up, vib: 0.03 });
    tt += d * (faint ? 1.4 : 0.9);
  }
}

/** For tests: compile every song and jingle without an AudioContext. */
export function compileAll() {
  const out = {};
  for (const [k, d] of Object.entries(SONGS)) out[k] = compile(d);
  for (const [k, d] of Object.entries(JINGLES)) out['j_' + k] = compile(d);
  return out;
}
export const SONG_DEFS = SONGS;
