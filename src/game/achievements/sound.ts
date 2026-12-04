import type { EraId } from './eras';

/**
 * Tiny synthesized unlock sounds (no audio files): one voice per era.
 * Muting is remembered per browser.
 */
const KEY = 'chronicle-sound';
let ctx: AudioContext | null = null;
let footstepNoise: AudioBuffer | null = null;

export const isSoundOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundOn = (on: boolean) => {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
    if (!on) setMusic('off');
};

function audio() {
    if (!ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
}

function tone(ac: AudioContext, out: AudioNode, type: OscillatorType, freq: number, start: number, dur: number, peak: number, endFreq?: number) {
    const osc = ac.createOscillator(); const gain = ac.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(out); osc.start(start); osc.stop(start + dur + 0.05);
}

const VOICES: Record<EraId, (ac: AudioContext, out: AudioNode, t: number) => void> = {
    // A low bronze gong with slow-beating partials.
    ancient: (ac, out, t) => { [98, 196.6, 293, 412].forEach((f, i) => tone(ac, out, 'sine', f, t, 2.6 - i * 0.4, 0.5 / (i + 1))); },
    // A quick square-wave arpeggio, like an early console chime.
    digital: (ac, out, t) => { [523, 659, 784, 1046].forEach((f, i) => tone(ac, out, 'square', f, t + i * 0.07, 0.16, 0.12)); },
    // Two soft glass bells a fifth apart.
    modern: (ac, out, t) => { tone(ac, out, 'sine', 880, t, 1.2, 0.35); tone(ac, out, 'sine', 1318, t + 0.09, 1.0, 0.22); tone(ac, out, 'triangle', 1760, t + 0.09, 0.4, 0.06); },
    // A rising shimmer with a high crystalline tail.
    future: (ac, out, t) => { tone(ac, out, 'sawtooth', 220, t, 0.7, 0.06, 880); tone(ac, out, 'sine', 1568, t + 0.35, 1.2, 0.22); tone(ac, out, 'sine', 2093, t + 0.5, 1.0, 0.14); },
};

export function playUnlock(era: EraId) {
    if (!isSoundOn()) return;
    const ac = audio(); if (!ac) return;
    const master = ac.createGain(); master.gain.value = 0.18;
    const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = era === 'digital' ? 3200 : 6000;
    master.connect(filter).connect(ac.destination);
    VOICES[era](ac, master, ac.currentTime + 0.02);
}

/* ------------------------------------------------------------------ */
/* Soundtrack: "Epic Majesty" (public/audio/epic-majesty.mp3), looped  */
/* through the whole game. Browsers only let it start after a click or */
/* key press, so resumeMusic() is called from input handlers.         */
/* ------------------------------------------------------------------ */

export type MusicLevel = 'off' | 'ducked' | 'full';
const MUSIC_URL = '/audio/epic-majesty.mp3';
const MUSIC_VOLUME: Record<MusicLevel, number> = { off: 0, ducked: 0.14, full: 0.42 };
let music: HTMLAudioElement | null = null;
let musicLevel: MusicLevel = 'full';
let fadeTimer = 0;

function fadeMusic(target: number, ms = 900) {
    if (!music) return;
    window.clearInterval(fadeTimer);
    const el = music; const from = el.volume; const start = performance.now();
    fadeTimer = window.setInterval(() => {
        const k = Math.min(1, (performance.now() - start) / ms);
        el.volume = from + (target - from) * k;
        if (k >= 1) { window.clearInterval(fadeTimer); if (target === 0) el.pause(); }
    }, 40);
}

function playMusic() {
    if (!music) { music = new Audio(MUSIC_URL); music.loop = true; music.preload = 'auto'; music.volume = 0; }
    if (music.paused) music.play().catch(() => { /* not allowed yet: retried on the next click or key */ });
    fadeMusic(MUSIC_VOLUME[musicLevel], 1400);
}

/** Full volume while exploring, ducked under pages and cards, off when sound is muted. */
export function setMusic(level: MusicLevel) {
    musicLevel = level;
    if (level === 'off' || !isSoundOn()) { fadeMusic(0, 500); return; }
    if (music && !music.paused) fadeMusic(MUSIC_VOLUME[level]);
}

/** Starts (or restarts) the soundtrack from a user gesture, at the current level. */
export function resumeMusic() {
    if (!isSoundOn()) return;
    // 'off' only means muted; if sound is on again (e.g. changed in another tab), play normally.
    if (musicLevel === 'off') musicLevel = 'full';
    if (music && !music.paused && music.volume > 0) return;
    playMusic();
}

/** Soft filtered noise and a low tap, spaced to follow the visitor's walking pace. */
export function playFootstep(running = false) {
    if (!isSoundOn()) return;
    const ac = audio(); if (!ac) return;
    if (!footstepNoise) {
        footstepNoise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.3), ac.sampleRate);
        const data = footstepNoise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length * 0.18);
    }
    const at = ac.currentTime;
    const source = ac.createBufferSource(); source.buffer = footstepNoise;
    const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = running ? 760 : 590;
    const gain = ac.createGain(); gain.gain.setValueAtTime(0.0001, at); gain.gain.linearRampToValueAtTime(running ? 0.045 : 0.032, at + 0.008); gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.105);
    source.connect(filter).connect(gain).connect(ac.destination); source.start(at); source.stop(at + 0.12);
    tone(ac, gain, 'sine', running ? 105 : 82, at, 0.07, running ? 0.025 : 0.018);
}

/** A quiet era-coloured locator ping when the visitor enters an exhibit's range. */
export function playApproach(era: EraId) {
    if (!isSoundOn()) return;
    const ac = audio(); if (!ac) return;
    const master = ac.createGain(); master.gain.value = 0.055; master.connect(ac.destination);
    const root = era === 'ancient' ? 220 : era === 'digital' ? 660 : era === 'modern' ? 880 : 1174;
    tone(ac, master, 'sine', root, ac.currentTime + 0.01, 0.19, 0.22);
    tone(ac, master, 'sine', root * 1.5, ac.currentTime + 0.12, 0.28, 0.16);
}

/* ------------------------------------------------------------------ */
/* Immersive sound: one-shot effects and a living museum ambience.     */
/* Everything is synthesized with Web Audio; no audio files.          */
/* ------------------------------------------------------------------ */

let noiseBuffer: AudioBuffer | null = null;
function noise(ac: AudioContext) {
    if (!noiseBuffer || noiseBuffer.sampleRate !== ac.sampleRate) {
        noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const d = noiseBuffer.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuffer;
}

/** A short filtered noise burst (footsteps, whooshes, clicks). */
function burst(ac: AudioContext, out: AudioNode, start: number, dur: number, peak: number, type: BiquadFilterType, freq: number, endFreq?: number, q = 1) {
    const src = ac.createBufferSource(); src.buffer = noise(ac); src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, start); f.Q.value = q;
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.01, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(out); src.start(start, Math.random() * 1.5); src.stop(start + dur + 0.05);
}

/** Effects bus with a little hall reverb so everything sounds like it is in the same room. */
let bus: { input: GainNode } | null = null;
function fx() {
    if (!isSoundOn()) return null;
    const ac = audio(); if (!ac) return null;
    if (!bus) {
        const input = ac.createGain(); input.gain.value = 0.9;
        const conv = ac.createConvolver();
        const len = ac.sampleRate * 2.2; const ir = ac.createBuffer(2, len, ac.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
        conv.buffer = ir;
        const wet = ac.createGain(); wet.gain.value = 0.22;
        input.connect(ac.destination); input.connect(conv).connect(wet).connect(ac.destination);
        bus = { input };
    }
    return { ac, out: bus.input, t: ac.currentTime + 0.01 };
}

export const sfx = {
    /** A shoe on polished marble: a soft heel thump plus a short click. */
    step(running = false) {
        const s = fx(); if (!s) return;
        const v = running ? 0.16 : 0.11;
        burst(s.ac, s.out, s.t, 0.09, v, 'lowpass', 420 + Math.random() * 120);
        burst(s.ac, s.out, s.t + 0.012, 0.035, v * 0.55, 'bandpass', 2400 + Math.random() * 900, undefined, 2.5);
    },
    /** A soft proximity chime when an exhibit comes into reach. */
    ping() {
        const s = fx(); if (!s) return;
        tone(s.ac, s.out, 'sine', 1318, s.t, 0.5, 0.035); tone(s.ac, s.out, 'sine', 1976, s.t + 0.06, 0.45, 0.02);
    },
    /** A visitor starts talking: a few murmured syllables. */
    talk() {
        const s = fx(); if (!s) return;
        for (let i = 0; i < 4; i++) {
            const st = s.t + i * 0.085 + Math.random() * 0.03;
            tone(s.ac, s.out, 'triangle', 180 + Math.random() * 90, st, 0.07, 0.03, 150 + Math.random() * 60);
            burst(s.ac, s.out, st, 0.06, 0.012, 'bandpass', 900 + Math.random() * 900, undefined, 4);
        }
    },
    /** A challenge appears: a rising swoosh and a two-note alert. */
    challenge() {
        const s = fx(); if (!s) return;
        burst(s.ac, s.out, s.t, 0.45, 0.08, 'bandpass', 300, 3200, 1.5);
        tone(s.ac, s.out, 'square', 659, s.t + 0.32, 0.12, 0.04); tone(s.ac, s.out, 'square', 988, s.t + 0.44, 0.2, 0.04);
    },
    right() {
        const s = fx(); if (!s) return;
        [523, 659, 784, 1046].forEach((f, i) => tone(s.ac, s.out, 'triangle', f, s.t + i * 0.08, 0.35, 0.09));
        tone(s.ac, s.out, 'sine', 2093, s.t + 0.32, 0.8, 0.04);
    },
    wrong() {
        const s = fx(); if (!s) return;
        tone(s.ac, s.out, 'sawtooth', 220, s.t, 0.35, 0.05, 110); tone(s.ac, s.out, 'sawtooth', 207, s.t + 0.18, 0.4, 0.05, 98);
    },
    /** Clock tick for the last seconds of a hunt. */
    tick(urgent = false) {
        const s = fx(); if (!s) return;
        burst(s.ac, s.out, s.t, 0.03, urgent ? 0.14 : 0.08, 'highpass', 3000);
        tone(s.ac, s.out, 'sine', urgent ? 1760 : 1200, s.t, 0.05, urgent ? 0.05 : 0.025);
    },
    /** A temporal rift opens. */
    rift() {
        const s = fx(); if (!s) return;
        tone(s.ac, s.out, 'sawtooth', 70, s.t, 1.2, 0.06, 280);
        burst(s.ac, s.out, s.t, 1.1, 0.09, 'bandpass', 200, 4000, 2);
    },
    /** The 2046 finale: a deep rumble swelling into a shimmering chord. */
    finale() {
        const s = fx(); if (!s) return;
        tone(s.ac, s.out, 'sine', 41, s.t, 4.5, 0.25, 55);
        burst(s.ac, s.out, s.t, 3.2, 0.06, 'lowpass', 120, 900);
        [220, 277, 330, 440, 554, 660].forEach((f, i) => tone(s.ac, s.out, 'sine', f, s.t + 1.2 + i * 0.12, 4.5, 0.05));
        [1760, 2217, 2637].forEach((f, i) => tone(s.ac, s.out, 'sine', f, s.t + 2.2 + i * 0.2, 2.5, 0.015));
    },
};

export type AmbienceMix = {
    /** 0 → 1: how close the nearest hologram is. */
    holo: number;
    /** 0 → 1: how close the 2046 portal is. */
    portal: number;
    portalOpen: boolean;
};

export type Ambience = { setMix: (mix: AmbienceMix) => void; setActive: (on: boolean) => void; dispose: () => void };

/**
 * The museum's background soundscape under the soundtrack: room tone (air handling),
 * a hologram hum that grows as you approach a projector, and the portal's sub-bass rumble.
 * Starts silent; call setActive(true) once the user has interacted with the page.
 */
export function createAmbience(): Ambience | null {
    const ac = audio(); if (!ac) return null;
    const master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    const nodes: AudioScheduledSourceNode[] = [];
    const osc = (type: OscillatorType, freq: number, out: AudioNode, detune = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune; o.connect(out); o.start(); nodes.push(o); return o; };
    const loopNoise = (out: AudioNode) => { const s = ac.createBufferSource(); s.buffer = noise(ac); s.loop = true; s.connect(out); s.start(); nodes.push(s); return s; };
    const lfo = (rate: number, depth: number, target: AudioParam) => { const g = ac.createGain(); g.gain.value = depth; osc('sine', rate, g); g.connect(target); };

    // Room tone: low air rumble with a slow "breathing".
    const roomF = ac.createBiquadFilter(); roomF.type = 'lowpass'; roomF.frequency.value = 260;
    const room = ac.createGain(); room.gain.value = 0.11; roomF.connect(room).connect(master);
    loopNoise(roomF); lfo(0.07, 0.035, room.gain);

    // Hologram hum: mains buzz plus a pure tone, gated by distance.
    const humF = ac.createBiquadFilter(); humF.type = 'bandpass'; humF.frequency.value = 240; humF.Q.value = 1.2;
    const hum = ac.createGain(); hum.gain.value = 0; humF.connect(hum).connect(master);
    osc('sawtooth', 60, humF); osc('sawtooth', 120, humF, 4); osc('sine', 440, hum);
    const crackleF = ac.createBiquadFilter(); crackleF.type = 'highpass'; crackleF.frequency.value = 5000;
    const crackle = ac.createGain(); crackle.gain.value = 0.25; crackleF.connect(crackle).connect(hum); loopNoise(crackleF);

    // Portal: sub-bass throb and a filtered wind.
    const portal = ac.createGain(); portal.gain.value = 0; portal.connect(master);
    const sub = ac.createGain(); sub.gain.value = 0.6; sub.connect(portal); lfo(0.6, 0.4, sub.gain);
    osc('sine', 38, sub); osc('sine', 57, sub, 5);
    const windF = ac.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 500; windF.Q.value = 3; lfo(0.13, 300, windF.frequency);
    const wind = ac.createGain(); wind.gain.value = 0.5; windF.connect(wind).connect(portal); loopNoise(windF);

    let active = false;
    const glide = (p: AudioParam, v: number, tc = 0.6) => p.setTargetAtTime(v, ac.currentTime, tc);

    return {
        setMix: mix => {
            glide(hum.gain, mix.holo * mix.holo * 0.05, 0.25);
            glide(portal.gain, mix.portal * (mix.portalOpen ? 0.35 : 0.1), 0.5);
        },
        setActive: on => {
            const want = on && isSoundOn();
            if (want === active) return;
            active = want;
            if (want && ac.state === 'suspended') void ac.resume();
            glide(master.gain, want ? 0.55 : 0, want ? 1.5 : 0.25);
        },
        dispose: () => {
            glide(master.gain, 0, 0.1);
            window.setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch { /* already stopped */ } }); master.disconnect(); }, 400);
        },
    };
}
