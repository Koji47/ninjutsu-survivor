/** All sound is synthesised, so there are no files to load. */
const SCALE = [0, 1, 5, 7, 8]; // the In scale
/** The frequency of a step of the scale above `root`. */
const note = (step, root = 220) => root * 2 ** ((SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);

/** Shortest gap between repeats of one sound, in seconds. */
const GAP = { gem: 0.05, blast: 0.07, fire: 0.1, wind: 0.1, water: 0.2, lightning: 0.12, ice: 0.05, slash: 0.03, default: 0.15 };

/** Every sound is built from two things: `tone`, a gliding note, and `hiss`, filtered noise. */
export class Sound {
  constructor() {
    this.muted = false;
    this.levels = { volume: 1, music: 1, effects: 1 };
    this.last = {};
    this.gemStep = 0;
    this.beat = 0;
  }

  /** Browsers only allow audio after a click or key press. */
  unlock() {
    if (this.ctx) return void this.ctx.resume();
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    this.ctx = new Context();
    const limiter = this.ctx.createDynamicsCompressor();
    this.master = this.ctx.createGain();
    this.master.connect(limiter).connect(this.ctx.destination);
    this.buses = { music: this.ctx.createGain(), effects: this.ctx.createGain() };
    for (const bus of Object.values(this.buses)) bus.connect(this.master);
    this.bus = this.buses.effects;
    this.mix(0);
    const samples = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, samples, samples);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < samples; i++) data[i] = Math.random() * 2 - 1;
  }

  /** Silences everything without losing the levels. */
  setMuted(muted) {
    this.muted = muted;
    this.mix();
  }

  /** `name` is 'volume' for everything, 'music' or 'effects'; `percent` goes from 0 to 100. */
  setLevel(name, percent) {
    this.levels[name] = (percent / 100) ** 1.6; // closer to how loudness is heard
    this.mix();
  }

  /** Brings the volumes in line with the settings, over `glide` seconds. */
  mix(glide = 0.02) {
    if (!this.ctx) return;
    const { volume, music, effects } = this.levels;
    for (const [{ gain }, to] of [[this.master, this.muted ? 0 : 0.5 * volume], [this.buses.music, music], [this.buses.effects, effects]]) {
      if (glide) gain.setTargetAtTime(to, this.ctx.currentTime, glide);
      else gain.value = to;
    }
  }

  /** A volume that strikes at once and dies away over `length` seconds. */
  envelope(volume, length, at) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(this.bus);
    return gain;
  }

  /** A note that glides from one frequency to another. */
  tone(from, to, length, volume, type = 'triangle', delay = 0) {
    const at = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    osc.connect(this.envelope(volume, length, at));
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  /** Noise through a filter that glides: wind, fire, water and blades. A higher `q` sounds more like a note. */
  hiss(from, to, length, volume, q = 1, delay = 0) {
    const at = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    source.connect(filter).connect(this.envelope(volume, length, at));
    source.start(at, Math.random() * 0.5);
    source.stop(at + length + 0.02);
  }

  /** A deep drum hit with weight behind it. */
  boom(volume) {
    this.tone(150, 34, 0.5, volume, 'sine');
    this.hiss(320, 60, 0.4, volume * 0.6, 0.6);
  }

  /** Plays a sound by name. Gems picked up quickly climb the scale. */
  play(name) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < (GAP[name] ?? GAP.default)) return;
    if (name === 'gem') this.gemStep = now - (this.last.gem ?? 0) < 0.5 ? Math.min(14, this.gemStep + 1) : 0;
    this.last[name] = now;
    switch (name) {
      case 'gem': return this.tone(note(this.gemStep, 660), note(this.gemStep, 660), 0.09, 0.07, 'sine');
      case 'fire': return this.hiss(500, 1400, 0.2, 0.12);
      case 'spit': return this.hiss(900, 2600, 0.14, 0.12, 1.4);
      case 'kindle': return this.hiss(300, 1900, 0.9, 0.1, 1.2);
      case 'splash': return this.hiss(1500, 260, 0.3, 0.24, 0.8);
      case 'lash': this.hiss(900, 4200, 0.14, 0.22, 1.2); return this.tone(420, 140, 0.16, 0.1, 'triangle');
      case 'blast': this.hiss(700, 90, 0.28, 0.3, 0.7); return this.tone(130, 45, 0.22, 0.25, 'sine');
      case 'wind': return this.hiss(1800, 5200, 0.16, 0.09, 2);
      case 'water': return this.hiss(300, 1100, 0.5, 0.22, 0.8);
      case 'lightning': this.hiss(6000, 700, 0.18, 0.22, 0.6); return this.tone(900, 90, 0.14, 0.07, 'sawtooth');
      case 'bell': this.tone(330, 326, 1.1, 0.11, 'sine'); return this.tone(887, 880, 0.7, 0.05, 'sine');
      case 'ice': return [0, 2, 4].forEach((s, k) => this.tone(note(s, 1320), note(s, 1320), 0.16, 0.04, 'sine', k * 0.03));
      case 'steam': return this.hiss(3500, 900, 0.55, 0.2, 0.7);
      case 'quake': this.hiss(180, 60, 0.6, 0.45, 0.8); return this.tone(70, 38, 0.5, 0.35, 'sine');
      case 'hurt': this.tone(220, 80, 0.2, 0.25, 'square'); return this.hiss(900, 200, 0.12, 0.25);
      case 'pickup': return [0, 2, 5].forEach((s, k) => this.tone(note(s, 520), note(s, 520), 0.18, 0.1, 'triangle', k * 0.07));
      case 'level': return [0, 2, 3, 5, 7].forEach((s, k) => this.tone(note(s, 392), note(s, 392), 0.35, 0.1, 'triangle', k * 0.06));
      case 'fuse': this.tone(60, 40, 1.4, 0.4, 'sine'); return [0, 3, 5, 8, 10].forEach((s, k) => this.tone(note(s, 294), note(s, 294), 1.1, 0.1, 'triangle', k * 0.05));
      case 'merge': // two halves rush together, then the new jutsu rings out
        this.tone(90, 520, 0.5, 0.16, 'sawtooth');
        this.hiss(300, 5200, 0.5, 0.2, 1.6);
        this.tone(130, 32, 0.9, 0.6, 'sine', 0.5);
        this.hiss(5200, 300, 0.6, 0.4, 0.6, 0.5);
        return [0, 3, 5, 8, 10, 12].forEach((s, k) => this.tone(note(s, 294), note(s, 294), 1.4, 0.1, 'triangle', 0.52 + k * 0.05));
      case 'horn': // a captain arrives: a war horn that climbs and falls
        this.tone(116, 175, 0.5, 0.2, 'sawtooth'); this.tone(175, 164, 1.2, 0.2, 'sawtooth', 0.45);
        this.tone(87, 82, 1.7, 0.26, 'triangle'); return this.hiss(500, 220, 1.4, 0.14, 0.8);
      case 'drum': this.tone(120, 52, 0.4, 0.4, 'sine'); return this.tone(110, 48, 0.4, 0.34, 'sine', 0.16);
      case 'fell': // a captain falls
        this.boom(0.85); this.hiss(6000, 240, 0.9, 0.45, 0.5);
        return [0, 2, 4, 5, 7, 9].forEach((s, k) => this.tone(note(s, 392), note(s, 392), 0.5, 0.08, 'triangle', 0.18 + k * 0.05));
      case 'magnet': this.tone(180, 1400, 0.45, 0.12, 'triangle'); return this.hiss(400, 5200, 0.5, 0.18, 1.8);
      case 'trophy': // a deep strike, then a rising run that rings on
        this.boom(0.7); this.tone(65, 60, 1.6, 0.34, 'sine');
        return [0, 3, 5, 7, 8, 10, 13].forEach((s, k) => this.tone(note(s, 330), note(s, 330), k === 6 ? 1.6 : 0.6, 0.11, 'triangle', 0.08 + k * 0.06));
      case 'boss': this.tone(98, 90, 2, 0.4, 'sine'); this.tone(147, 143, 1.6, 0.18, 'triangle'); return this.hiss(500, 120, 1, 0.3, 0.5);
      case 'gate': this.tone(110, 104, 1.5, 0.22, 'sine'); this.tone(233, 220, 1.1, 0.09, 'triangle', 0.1); return this.hiss(300, 90, 0.9, 0.22, 0.6);
      case 'early': return this.tone(150, 130, 0.08, 0.1, 'square');
      // Secret arts
      case 'cutin': this.tone(82, 78, 1.1, 0.4, 'sine'); this.tone(1480, 1470, 0.9, 0.06, 'sine', 0.05); return this.hiss(400, 5200, 0.7, 0.16, 1.4);
      case 'gather': this.tone(110, 210, 0.36, 0.14, 'triangle'); return this.hiss(500, 4200, 0.36, 0.13, 1.6);
      case 'slash': this.hiss(7200, 1900, 0.1, 0.3, 1.1); return this.tone(2100, 620, 0.07, 0.05, 'sawtooth');
      case 'draw': this.hiss(2400, 9000, 0.22, 0.28, 3); return this.tone(2640, 2600, 0.5, 0.06, 'sine');
      case 'sheath': this.tone(1760, 1740, 0.35, 0.08, 'sine'); return this.hiss(3200, 1500, 0.04, 0.35, 2);
      case 'snap': this.hiss(3800, 1800, 0.05, 0.6, 2); return this.tone(1320, 1310, 0.5, 0.05, 'sine');
      case 'leap': return this.hiss(260, 2600, 0.32, 0.26, 0.9);
      case 'fall': this.tone(620, 90, 0.2, 0.14, 'sawtooth'); return this.hiss(3000, 300, 0.2, 0.28, 0.8);
      case 'impact': this.boom(0.55); return this.hiss(5200, 500, 0.24, 0.32, 0.7);
      case 'clap': this.boom(0.7); return this.hiss(2600, 200, 0.45, 0.5, 0.5);
      case 'bite': this.boom(0.65); this.hiss(1200, 160, 0.3, 0.45, 0.8); return this.tone(240, 60, 0.16, 0.2, 'square');
      case 'thunder': this.boom(0.7); this.hiss(8000, 900, 0.12, 0.5, 0.5); return this.hiss(420, 70, 1.3, 0.4, 0.5, 0.06);
      case 'crash': this.boom(0.5); return this.hiss(1800, 260, 1.1, 0.42, 0.5);
      case 'wave': this.tone(70, 110, 1, 0.22, 'sine'); return this.hiss(160, 1500, 1.2, 0.34, 0.6);
      case 'roar': this.tone(150, 58, 0.9, 0.22, 'sawtooth'); this.tone(97, 44, 1, 0.2, 'sawtooth', 0.04); return this.hiss(700, 180, 0.9, 0.36, 0.9);
      case 'growl': this.tone(64, 40, 0.9, 0.26, 'sawtooth'); return this.hiss(240, 90, 0.9, 0.3, 0.9);
      case 'phoenix': this.tone(880, 1980, 0.5, 0.09, 'sawtooth'); this.tone(1320, 2640, 0.45, 0.06, 'triangle', 0.06); return this.hiss(500, 3400, 0.8, 0.26, 0.8);
      case 'charge': this.tone(90, 720, 0.62, 0.16, 'sawtooth'); return this.hiss(300, 6000, 0.62, 0.2, 2);
      case 'beam': this.tone(180, 120, 1.2, 0.2, 'sawtooth'); this.tone(61, 52, 1.2, 0.4, 'sine'); return this.hiss(2400, 700, 1.2, 0.4, 0.5);
      case 'rain': return this.hiss(5200, 4200, 0.9, 0.12, 0.5);
      case 'shatter': this.boom(0.4); [0, 2, 4, 6, 7].forEach((s, k) => this.tone(note(s, 1760), note(s, 1700), 0.3, 0.05, 'sine', k * 0.025)); return this.hiss(9000, 2600, 0.5, 0.42, 1.2);
      case 'over': return [5, 3, 1, 0].forEach((s, k) => this.tone(note(s, 196), note(s, 196), 0.8, 0.14, 'triangle', k * 0.22));
      default:
    }
  }

  /** Taiko and sparse koto that fill in as the run goes on. Call every frame while playing. */
  music(seconds) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now < this.beat) return;
    this.step = ((this.step ?? -1) + 1) % 32;
    this.beat = Math.max(now, this.beat) + 0.17;
    this.bus = this.buses.music;
    const heat = Math.min(1, seconds / 400), s = this.step % 16;
    if (s === 0 || s === 6 || s === 10 || (heat > 0.4 && s === 14)) this.tone(92, 46, 0.26, 0.24, 'sine');
    if (s % 4 === 2 || (heat > 0.25 && s % 2 === 1)) this.hiss(2600, 1500, 0.04, 0.04 + heat * 0.04, 3);
    if (Math.random() < 0.2 + heat * 0.2 && s % 2 === 0) {
      const pitch = note(Math.floor(Math.random() * 9), 220);
      this.tone(pitch, pitch * 0.997, 0.7, 0.05, 'triangle');
    }
    this.bus = this.buses.effects;
  }
}
