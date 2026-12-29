import { useEffect, useRef, useState } from 'react';
import type { Chronicle } from '../simulation/types';
import { ACHIEVEMENTS } from '../utils/achievements';
import { isMuted, play, setMuted } from '../utils/sound';

const btn = 'px-3 py-2 rounded-full bg-[#143652] text-[#FBF8F1] text-xs shadow cursor-pointer';

/** Logros y avisos sonoros. Observa la partida sin intervenir en los turnos. */
export function Extras({ chronicle, onUpdate }: { chronicle: Chronicle; onUpdate: (c: Chronicle) => void }) {
  const [open, setOpen] = useState(false);
  const [muted, setMutedState] = useState(isMuted);
  const [toast, setToast] = useState('');
  const prev = useRef(chronicle);
  const unlocked = chronicle.achievements ?? [];

  useEffect(() => {
    const before = prev.current;
    prev.current = chronicle;
    if (before.id === chronicle.id) {
      if (chronicle.pendingCombat && !before.pendingCombat) play('combate');
      else if (chronicle.protagonist.bounty > before.protagonist.bounty) play('recompensa');
      else if ((chronicle.newspaperEdition ?? 0) > (before.newspaperEdition ?? 0)) play('periodico');
    }
    const fresh = ACHIEVEMENTS.filter((a) => !(chronicle.achievements ?? []).includes(a.id) && a.done(chronicle));
    if (fresh.length) {
      setToast(`Logro desbloqueado: ${fresh.map((a) => a.title).join(', ')}`);
      play('logro');
      onUpdate({ ...chronicle, achievements: [...(chronicle.achievements ?? []), ...fresh.map((a) => a.id)] });
    }
  }, [chronicle]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="fixed bottom-3 right-3 z-40 flex flex-col items-end gap-2">
      {toast && <div role="status" className="rounded-lg bg-[#EBD9AE] border-2 border-[#7A5C2E] text-[#3B2A12] px-4 py-2 text-sm font-semibold">{toast}</div>}
      {open && (
        <ul className="w-64 max-h-[60vh] overflow-auto rounded-lg border border-[#E5DCCB] bg-[#FBF8F1] text-[#1A1C20] p-3 text-sm space-y-2">
          {ACHIEVEMENTS.map((a) => (
            <li key={a.id} className={unlocked.includes(a.id) ? '' : 'opacity-50'}>
              <strong>{unlocked.includes(a.id) ? '★' : '☆'} {a.title}</strong>
              <div className="text-xs">{a.hint}</div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <button type="button" className={btn} aria-pressed={!!chronicle.rules.freeMode}
          onClick={() => onUpdate({ ...chronicle, rules: { ...chronicle.rules, freeMode: !chronicle.rules.freeMode } })}>
          Modo libre: {chronicle.rules.freeMode ? 'sí' : 'no'}
        </button>
        <button type="button" className={btn} onClick={() => setOpen(!open)}>Logros {unlocked.length}/{ACHIEVEMENTS.length}</button>
        <button type="button" className={btn} onClick={() => { setMuted(!muted); setMutedState(!muted); }}>
          {muted ? 'Sonido: no' : 'Sonido: sí'}
        </button>
      </div>
    </div>
  );
}
