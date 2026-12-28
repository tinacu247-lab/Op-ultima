import type { Chronicle } from './types';

export type Move = 'atacar' | 'haki' | 'fruta' | 'esquivar' | 'estrategia' | 'rey';

export interface Enemy {
  name: string; power: number; count: number; haki: boolean;
  fruit?: 'logia' | 'goma' | 'paramecia';
}
export const ENEMIES: Enemy[] = [
  { name: 'Marines rasos', power: 8, count: 10, haki: false },
  { name: 'Capitán pirata', power: 30, count: 1, haki: false },
  { name: 'Vicealmirante', power: 65, count: 1, haki: true },
  { name: 'Usuario Logia', power: 50, count: 1, haki: false, fruit: 'logia' },
  { name: 'Hombre de goma', power: 55, count: 1, haki: true, fruit: 'goma' },
  { name: 'Comandante Yonko', power: 85, count: 1, haki: true, fruit: 'paramecia' },
];
export const TERRAINS = ['Cubierta', 'Orilla del mar', 'Lluvia', 'Ciudad', 'Zona con kairoseki'] as const;
export type Terrain = (typeof TERRAINS)[number];

export interface Fight {
  enemy: Enemy; terrain: Terrain; war: boolean;
  hp: number; stamina: number; foeHp: number; prep: number; dodging: boolean;
  allies: string[]; fallen: string[]; log: string[]; result?: 'victoria' | 'derrota' | 'huida';
}

export function playerPower(c: Chronicle): number {
  const p = c.protagonist;
  const a = p.attributes;
  const body = (a.fuerza + a.velocidad + a.resistencia + a.percepcion + a.voluntad) / 5;
  const haki = (p.haki.busoshoku + p.haki.kenbunshoku) / 10 + (p.haki.haoshoku ? 8 + p.haki.haoshokuLevel / 10 : 0);
  const fruit = p.devilFruit.hasFruit ? 5 + p.devilFruit.mastery / 8 : 0;
  return Math.round(body * 3 + haki + fruit);
}

export function startFight(c: Chronicle, enemy: Enemy, terrain: Terrain, war: boolean): Fight {
  return {
    enemy, terrain, war, hp: c.protagonist.hp, stamina: c.protagonist.stamina, foeHp: 100, prep: 0, dodging: false,
    allies: c.characters.filter((x) => x.isCrewMember && !x.isProtagonist && x.status === 'Vivo').map((x) => x.name),
    fallen: [], log: [`${enemy.count > 1 ? `${enemy.count} ${enemy.name}` : enemy.name} te cierran el paso. Terreno: ${terrain}.`],
  };
}

export function playTurn(c: Chronicle, f: Fight, move: Move, random: () => number = Math.random): Fight {
  if (f.result) return f;
  const p = c.protagonist;
  const e = f.enemy;
  const next: Fight = { ...f, allies: [...f.allies], fallen: [...f.fallen], log: [...f.log] };
  const say = (t: string) => next.log.push(t);
  const cost = { atacar: 8, haki: 18, fruta: 18, esquivar: 4, estrategia: 6, rey: 30 }[move];
  if (f.stamina < cost) {
    say('No te queda aguante: recuperás el aliento.');
    next.stamina = f.stamina + 20;
  } else next.stamina = f.stamina - cost;
  const acted = f.stamina >= cost;
  const mine = playerPower(c);
  // La diferencia de nivel pesa de forma exponencial; la estrategia puede compensarla.
  const ratio = Math.pow(2, (mine - e.power) / 20);
  const seaWeak = p.devilFruit.hasFruit && (f.terrain === 'Orilla del mar' || f.terrain === 'Zona con kairoseki');
  next.dodging = false;

  if (acted && move === 'rey' && p.haki.haoshoku) {
    if (mine - e.power >= 25) { next.foeHp = 0; say('Una onda de Haki del Rey: caen todos inconscientes.'); }
    else { next.foeHp -= 8; say('Tu Haki del Rey choca, pero el rival resiste.'); }
  } else if (acted && move === 'esquivar') {
    next.dodging = true; next.prep = Math.min(3, f.prep + 1); say('Esquivás y leés sus movimientos (+ventaja).');
  } else if (acted && move === 'estrategia') {
    next.prep = Math.min(3, f.prep + 2); say(`Usás el terreno (${f.terrain}) para preparar una trampa.`);
  } else if (acted) {
    let mult = 1 + f.prep * 1.2;
    if (move === 'haki') mult *= 1.2 + p.haki.busoshoku / 200;
    if (move === 'fruta') mult *= 1.3 + p.devilFruit.mastery / 200;
    if (seaWeak && move === 'fruta') { mult *= 0.4; say('El mar o el kairoseki debilitan tu fruta.'); }
    // Counters
    if (e.fruit === 'logia' && move !== 'haki' && f.terrain !== 'Lluvia' && f.terrain !== 'Orilla del mar') {
      mult *= 0.1; say('Los golpes atraviesan al Logia. Probá Haki o mojarlo.');
    }
    if (e.fruit && (f.terrain === 'Zona con kairoseki' || f.terrain === 'Orilla del mar')) mult *= 1.5;
    if (e.fruit === 'goma' && move === 'atacar') { mult *= 0.4; say('Los golpes comunes rebotan en la goma.'); }
    const dmg = Math.round(18 * ratio * mult * (0.85 + random() * 0.3) / Math.sqrt(e.count));
    next.foeHp = f.foeHp - dmg; next.prep = 0; say(`Golpeás: −${dmg} al rival.`);
  }

  // Cada turno ayuda un nakama, según su rol.
  if (next.allies.length && next.foeHp > 0) {
    const name = next.allies[Math.floor(random() * next.allies.length)];
    const role = c.characters.find((x) => x.name === name)?.crewRole ?? '';
    if (/m[eé]dic/i.test(role)) {
      next.hp = Math.min(p.maxHp, f.hp + 8); say(`${name} te cura (+8 salud).`);
    } else if (/cociner/i.test(role)) {
      next.stamina = Math.min(p.maxStamina, next.stamina + 10); say(`${name} te repone (+10 aguante).`);
    } else {
      const wet = f.terrain === 'Lluvia' || f.terrain === 'Orilla del mar';
      const bonus = /espadach|francotirador/i.test(role) ? 1.5 : 1;
      const counter = e.fruit === 'logia' && !wet ? 0.1 : 1;
      const dmg = Math.round((6 * ratio * bonus * counter) / Math.sqrt(e.count));
      next.foeHp -= dmg; say(`${name} ataca: −${dmg}.`);
    }
  }

  next.foeHp = Math.max(0, next.foeHp);
  if (next.foeHp === 0) { next.result = 'victoria'; say('¡Victoria!'); }
  else {
    const evade = next.dodging ? 0.7 + p.haki.kenbunshoku / 500 : 0;
    if (random() < evade) say('El contraataque pasa de largo.');
    else {
      const taken = Math.round((14 / ratio) * (e.haki ? 1.2 : 1) * (0.85 + random() * 0.3) * (next.dodging ? 0.5 : 1) / (1 + next.prep * 0.5));
      next.hp = Math.max(0, next.hp - taken); say(`Recibís −${taken}.`);
      if (next.hp === 0) { next.result = 'derrota'; say('Caés derrotado.'); }
    }
  }
  // En guerra, los nakamas pueden morir; más riesgo cuanto más fuerte el rival.
  if (f.war && next.allies.length && f.result === undefined && random() < Math.min(0.25, 0.06 / ratio)) {
    const [dead] = next.allies.splice(Math.floor(random() * next.allies.length), 1);
    next.fallen.push(dead); say(`${dead} cae en la guerra.`);
  }
  return next;
}

/** Guarda las consecuencias en la partida para que el narrador las tenga en cuenta. */
export function applyFight(c: Chronicle, f: Fight): Chronicle {
  const won = f.result === 'victoria';
  const summary = `${won ? 'Venció a' : f.result === 'huida' ? 'Se retiró ante' : 'Fue derrotado por'} ${f.enemy.name} en ${f.terrain}.${f.fallen.length ? ` Murieron: ${f.fallen.join(', ')}.` : ''}`;
  return {
    ...c,
    protagonist: { ...c.protagonist, hp: Math.max(1, f.hp), stamina: f.stamina },
    characters: c.characters.map((x) => (f.fallen.includes(x.name) ? { ...x, status: 'Fallecido' as const, isCrewMember: false } : x)),
    timeline: [...c.timeline, {
      id: `combate-${Date.now()}`, date: c.currentDate, sceneType: c.timeline.at(-1)?.sceneType ?? ('Combate' as never),
      location: c.protagonist.location, title: `Combate contra ${f.enemy.name}`, summary,
      consequences: f.fallen.map((n) => `Muerte de ${n}`), involvedCharacterIds: [],
    }],
  };
}

export interface PendingCombat { enemy: Enemy; terrain: Terrain; war: boolean }

/** Valida el combate que propone el narrador antes de tocar la partida. */
export function toPendingCombat(raw: unknown): PendingCombat | undefined {
  const r = raw as Record<string, unknown> | undefined;
  if (!r || typeof r.name !== 'string' || !r.name.trim() || !Number.isFinite(Number(r.power))) return undefined;
  const clamp = (v: unknown, min: number, max: number) => Math.round(Math.min(max, Math.max(min, Number(v) || min)));
  const fruit = ['logia', 'goma', 'paramecia'].includes(r.fruit as string) ? (r.fruit as Enemy['fruit']) : undefined;
  return {
    enemy: { name: r.name.trim().slice(0, 60), power: clamp(r.power, 1, 100), count: clamp(r.count, 1, 100), haki: r.haki === true, fruit },
    terrain: TERRAINS.find((t) => t === r.terrain) ?? 'Ciudad',
    war: r.war === true,
  };
}

/** Retirarse es más difícil cuanto más fuerte es el rival; si falla, pega. */
export function retreat(c: Chronicle, f: Fight, random: () => number = Math.random): Fight {
  const chance = Math.min(0.9, Math.max(0.2, 0.6 + (playerPower(c) - f.enemy.power) / 100));
  if (random() < chance) return { ...f, result: 'huida', log: [...f.log, 'Lográs retirarte.'] };
  const hp = Math.max(0, f.hp - 12);
  return { ...f, hp, result: hp === 0 ? 'derrota' : undefined, log: [...f.log, 'No podés escapar: recibís −12.'] };
}
