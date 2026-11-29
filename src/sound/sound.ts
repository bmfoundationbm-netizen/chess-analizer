/**
 * Sonidos sintetizados con WebAudio: no hay archivos de audio, así que no
 * dependen de ninguna licencia. Cada sonido es un golpe corto con ruido
 * filtrado (la pieza apoyándose) más un tono.
 */
import type { MoveRecord } from '../chess/types';

export type SoundKind = 'move' | 'capture' | 'check' | 'castle' | 'promote' | 'end';

/** Qué sonido corresponde a una jugada. */
export function soundFor(move: Pick<MoveRecord, 'san' | 'captured' | 'promotion'>): SoundKind {
  if (move.san.includes('#')) return 'end';
  if (move.san.includes('+')) return 'check';
  if (move.promotion) return 'promote';
  if (move.san.startsWith('O-O')) return 'castle';
  if (move.captured) return 'capture';
  return 'move';
}

let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function knock(ac: AudioContext, at: number, gain: number, freq: number, length = 0.07): void {
  // Golpe: ruido blanco corto pasado por un filtro de banda.
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * length), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 1.2;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(at);
}

function tone(ac: AudioContext, at: number, freq: number, duration: number, gain: number): void {
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(g).connect(ac.destination);
  osc.start(at);
  osc.stop(at + duration + 0.02);
}

export function playSound(kind: SoundKind): void {
  const ac = context();
  if (!ac) return;
  const now = ac.currentTime + 0.005;
  switch (kind) {
    case 'move':
      knock(ac, now, 0.9, 900);
      break;
    case 'capture':
      knock(ac, now, 1.1, 1300, 0.09);
      knock(ac, now + 0.045, 0.6, 700);
      break;
    case 'castle':
      knock(ac, now, 0.8, 900);
      knock(ac, now + 0.09, 0.8, 950);
      break;
    case 'check':
      knock(ac, now, 0.9, 1000);
      tone(ac, now, 880, 0.18, 0.08);
      break;
    case 'promote':
      knock(ac, now, 0.9, 900);
      tone(ac, now + 0.02, 660, 0.12, 0.06);
      tone(ac, now + 0.1, 990, 0.18, 0.06);
      break;
    case 'end':
      knock(ac, now, 1, 1000);
      tone(ac, now + 0.02, 523, 0.5, 0.06);
      tone(ac, now + 0.02, 659, 0.5, 0.05);
      tone(ac, now + 0.02, 784, 0.5, 0.05);
      break;
  }
}
