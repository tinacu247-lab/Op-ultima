const KEY = 'op-sonido-apagado';
export const isMuted = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setMuted = (m: boolean) => { try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* sin almacenamiento */ } };

// Sonidos generados en el navegador: no pesan ni usan audios ajenos.
const SOUNDS = {
  golpe: [[140, 0], [80, 0.05]],
  combate: [[220, 0], [220, 0.15], [330, 0.3]],
  recompensa: [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36]],
  periodico: [[880, 0], [660, 0.14]],
  logro: [[659, 0], [988, 0.14]],
} as const;

let ctx: AudioContext | undefined;
export function play(name: keyof typeof SOUNDS): void {
  if (isMuted()) return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    for (const [freq, at] of SOUNDS[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + at;
      osc.type = name === 'golpe' || name === 'combate' ? 'sawtooth' : 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    }
  } catch { /* navegador sin audio */ }
}
