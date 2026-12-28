import { useState } from 'react';
import type { Chronicle } from '../simulation/types';
import { ENEMIES, TERRAINS, applyFight, playTurn, playerPower, startFight, retreat, type Fight, type Move, type PendingCombat } from '../simulation/combat';

const MOVES: Array<[Move, string]> = [
  ['atacar', 'Atacar'], ['haki', 'Haki armadura'], ['fruta', 'Fruta'], ['esquivar', 'Esquivar'],
  ['estrategia', 'Estrategia'], ['rey', 'Haki del Rey'],
];
const btn = 'px-3 py-2 rounded-md bg-[#143652] text-[#FBF8F1] text-xs disabled:opacity-40 cursor-pointer';

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="text-xs">
      {label}: {value}/{max}
      <div className="h-2 rounded bg-[#E5DCCB]">
        <div className="h-2 rounded bg-[#9B2226]" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      </div>
    </div>
  );
}

export function CombatPanel({ chronicle, onUpdate, pending }: { chronicle: Chronicle; onUpdate: (c: Chronicle) => void; pending?: PendingCombat }) {
  const [enemy, setEnemy] = useState(0);
  const [terrain, setTerrain] = useState(0);
  const [war, setWar] = useState(false);
  const [fight, setFight] = useState<Fight | null>(() => (pending ? startFight(chronicle, pending.enemy, pending.terrain, pending.war) : null));
  const p = chronicle.protagonist;

  const act = (move: Move) => {
    if (!fight) return;
    const next = playTurn(chronicle, fight, move);
    setFight(next);
    // En un combate de la historia se guarda al volver, para poder leer el desenlace.
    if (next.result && !pending) onUpdate(applyFight(chronicle, next));
  };

  return (
    <section className="md:col-span-2 rounded-lg border border-[#E5DCCB] bg-[#FBF8F1] p-5 space-y-3">
      <h2 className="font-serif text-xl font-semibold">Combate · tu poder: {playerPower(chronicle)}</h2>
      {pending && fight?.result ? (
        <button type="button" className={btn} onClick={() => onUpdate({ ...applyFight(chronicle, fight), pendingCombat: undefined })}>
          Volver a la historia
        </button>
      ) : !fight || fight.result ? (
        <div className="flex flex-wrap gap-2 items-center text-sm">
          <select value={enemy} onChange={(e) => setEnemy(Number(e.target.value))}>
            {ENEMIES.map((x, i) => <option key={x.name} value={i}>{x.count > 1 ? `${x.count} ` : ''}{x.name} ({x.power})</option>)}
          </select>
          <select value={terrain} onChange={(e) => setTerrain(Number(e.target.value))}>
            {TERRAINS.map((t, i) => <option key={t} value={i}>{t}</option>)}
          </select>
          <label><input type="checkbox" checked={war} onChange={(e) => setWar(e.target.checked)} /> Guerra (pueden morir nakamas)</label>
          <button type="button" className={btn} onClick={() => setFight(startFight(chronicle, ENEMIES[enemy], TERRAINS[terrain], war))}>
            Pelear
          </button>
        </div>
      ) : (
        <>
          <Bar label="Tu salud" value={fight.hp} max={p.maxHp} />
          <Bar label="Aguante" value={fight.stamina} max={p.maxStamina} />
          <Bar label={fight.enemy.name} value={fight.foeHp} max={100} />
          <div className="flex flex-wrap gap-2">
            {MOVES.filter(([m]) => (m !== 'fruta' || p.devilFruit.hasFruit) && (m !== 'haki' || p.haki.busoshoku > 0) && (m !== 'rey' || p.haki.haoshoku))
              .map(([m, label]) => <button key={m} type="button" className={btn} onClick={() => act(m)}>{label}</button>)}
            <button type="button" className={btn} onClick={() => setFight(retreat(chronicle, fight))}>Retirarse</button>
          </div>
        </>
      )}
      {fight && <ul className="text-sm space-y-1">{fight.log.slice(-6).map((t, i) => <li key={i}>{t}</li>)}</ul>}
    </section>
  );
}
