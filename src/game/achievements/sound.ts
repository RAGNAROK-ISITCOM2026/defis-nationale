import type { EraId } from './eras';

/**
 * Tiny synthesized unlock sounds (no audio files): one voice per era.
 * Muting is remembered per browser.
 */
const KEY = 'chronicle-sound';
let ctx: AudioContext | null = null;
let ambienceOscillators: OscillatorNode[] = [];
let ambienceGain: GainNode | null = null;
let footstepNoise: AudioBuffer | null = null;

export const isSoundOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundOn = (on: boolean) => {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
    if (!on) stopMuseumAmbience();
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

/** A barely-there tonal room bed, started after the visitor first interacts. */
export function startMuseumAmbience() {
    if (!isSoundOn()) return;
    const ac = audio(); if (!ac || ambienceOscillators.length) return;
    const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 180;
    ambienceGain = ac.createGain(); ambienceGain.gain.setValueAtTime(0.0001, ac.currentTime); ambienceGain.gain.linearRampToValueAtTime(0.018, ac.currentTime + 1.8);
    filter.connect(ambienceGain).connect(ac.destination);
    ambienceOscillators = [55, 82.41, 110.02].map((frequency, i) => {
        const oscillator = ac.createOscillator(); oscillator.type = i === 2 ? 'sine' : 'triangle'; oscillator.frequency.value = frequency;
        const voice = ac.createGain(); voice.gain.value = i === 0 ? 0.5 : 0.19;
        oscillator.connect(voice).connect(filter); oscillator.start(); return oscillator;
    });
}

export function stopMuseumAmbience() {
    if (!ambienceGain || !ctx) return;
    const at = ctx.currentTime; ambienceGain.gain.cancelScheduledValues(at); ambienceGain.gain.setTargetAtTime(0.0001, at, 0.07);
    const oscillators = ambienceOscillators; ambienceOscillators = [];
    window.setTimeout(() => oscillators.forEach(oscillator => { try { oscillator.stop(); oscillator.disconnect(); } catch { /* already stopped */ } }), 280);
    ambienceGain = null;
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
