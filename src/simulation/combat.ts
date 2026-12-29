import type { Chronicle, CombatOutcomeRecord, ExtraEditionAlert, SceneRecord } from './types';
import { applyBountyUpdate, formatBountyShort, syncBountyConsistency } from './bountySystem';
import { recordAndProcessWorldEvent } from './livingWorld';

export type Move =
  | 'atacar'
  | 'haki'
  | 'fruta'
  | 'esquivar'
  | 'estrategia'
  | 'rey'
  | 'entorno'
  | 'relevo'
  | 'especial'
  | 'capturar';

export type EnemyAI = 'bruto' | 'tactico' | 'cobarde' | 'duelista' | 'comandante' | 'emboscador';
export type WeaknessTag = 'fisico' | 'haki' | 'fruta' | 'entorno' | 'tactico';
export type StatusEffectId =
  | 'sangrado'
  | 'aturdido'
  | 'quemado'
  | 'desorientado'
  | 'guardia_alta'
  | 'expuesto'
  | 'motivado'
  | 'debilitado_mar';

export type CombatObjective =
  | 'derrotar'
  | 'escapar'
  | 'resistir_turnos'
  | 'proteger_nakama'
  | 'capturar';

export type CombatSituationKind =
  | 'discusion'
  | 'amenaza'
  | 'negociacion'
  | 'persecucion'
  | 'emboscada'
  | 'enfrentamiento_fisico'
  | 'combate_real';

export interface StatusEffect {
  id: StatusEffectId;
  label: string;
  turns: number;
}

export interface EnemyIntent {
  kind: 'ataque' | 'ataque_fuerte' | 'area' | 'guardia' | 'curar' | 'refuerzos' | 'huir' | 'debuff';
  label: string;
  power: number;
}

export interface Enemy {
  name: string;
  power: number;
  count: number;
  haki: boolean;
  fruit?: 'logia' | 'goma' | 'paramecia';
  ai?: EnemyAI;
  personality?: string;
  weaknesses?: WeaknessTag[];
}

export interface Combatant {
  id: string;
  name: string;
  maxHp: number;
  hp: number;
  power: number;
  guard: number;
  maxGuard: number;
  brokenTurns: number;
  haki: boolean;
  fruit?: 'logia' | 'goma' | 'paramecia';
  ai: EnemyAI;
  personality: string;
  weaknesses: WeaknessTag[];
  statuses: StatusEffect[];
  intent: EnemyIntent;
  team: 'enemigo' | 'aliado' | 'neutral';
  isThirdParty?: boolean;
  canFlee?: boolean;
  fled?: boolean;
  defeated?: boolean;
}

export const ENEMIES: Enemy[] = [
  {
    name: 'Marines rasos',
    power: 8,
    count: 10,
    haki: false,
    ai: 'cobarde',
    personality: 'Siguen órdenes pero dudan al ver caer a su escuadra.',
    weaknesses: ['entorno', 'tactico'],
  },
  {
    name: 'Capitán pirata',
    power: 30,
    count: 1,
    haki: false,
    ai: 'bruto',
    personality: 'Arrogante y directo, confía en su fuerza bruta.',
    weaknesses: ['tactico', 'haki'],
  },
  {
    name: 'Vicealmirante',
    power: 65,
    count: 1,
    haki: true,
    ai: 'comandante',
    personality: 'Veterano implacable que coordina y presiona sin piedad.',
    weaknesses: ['tactico', 'fruta'],
  },
  {
    name: 'Usuario Logia',
    power: 50,
    count: 1,
    haki: false,
    fruit: 'logia',
    ai: 'tactico',
    personality: 'Desprecia golpes comunes hasta que le neutralizan el elemento.',
    weaknesses: ['haki', 'entorno'],
  },
  {
    name: 'Hombre de goma',
    power: 55,
    count: 1,
    haki: true,
    fruit: 'goma',
    ai: 'duelista',
    personality: 'Persistente y creativo, responde mejor cuanto más dura la pelea.',
    weaknesses: ['haki', 'entorno'],
  },
  {
    name: 'Comandante Yonko',
    power: 85,
    count: 1,
    haki: true,
    fruit: 'paramecia',
    ai: 'duelista',
    personality: 'Maestro de batalla con presión constante y lectura aguda.',
    weaknesses: ['haki', 'tactico'],
  },
];

export const TERRAINS = [
  'Cubierta',
  'Orilla del mar',
  'Lluvia',
  'Ciudad',
  'Zona con kairoseki',
] as const;
export type Terrain = (typeof TERRAINS)[number];

export interface TerrainAction {
  label: string;
  desc: string;
  weaknessTag: WeaknessTag;
  statusOnEnemy?: StatusEffectId;
  damageMult: number;
  seaEffect?: boolean;
}

export const TERRAIN_ACTIONS: Record<Terrain, TerrainAction> = {
  Cubierta: {
    label: 'Soltar vela / mástil',
    desc: 'Hace caer aparejos sobre el rival y rompe su postura.',
    weaknessTag: 'entorno',
    statusOnEnemy: 'desorientado',
    damageMult: 1.25,
  },
  'Orilla del mar': {
    label: 'Oleaje salado',
    desc: 'Empapa a usuarios de Fruta del Diablo y reduce su fuerza.',
    weaknessTag: 'entorno',
    statusOnEnemy: 'debilitado_mar',
    damageMult: 1.35,
    seaEffect: true,
  },
  Lluvia: {
    label: 'Aprovechar el aguacero',
    desc: 'Anula ventajas Logia y desorienta la guardia enemiga.',
    weaknessTag: 'entorno',
    statusOnEnemy: 'desorientado',
    damageMult: 1.3,
    seaEffect: true,
  },
  Ciudad: {
    label: 'Cobertura y escombros',
    desc: 'Emboscada entre callejones que deja expuesto al enemigo.',
    weaknessTag: 'entorno',
    statusOnEnemy: 'expuesto',
    damageMult: 1.2,
  },
  'Zona con kairoseki': {
    label: 'Acorralar con kairoseki',
    desc: 'Sella la energía de usuarios de Fruta con enorme ventaja.',
    weaknessTag: 'entorno',
    statusOnEnemy: 'debilitado_mar',
    damageMult: 1.55,
    seaEffect: true,
  },
};

export const OBJECTIVE_LABELS: Record<CombatObjective, string> = {
  derrotar: 'Derrotar a todos los rivales',
  escapar: 'Romper el cerco y escapar',
  resistir_turnos: 'Resistir los asaltos enemigos',
  proteger_nakama: 'Proteger a tu tripulación',
  capturar: 'Dejar vivo al rival y capturarlo',
};

export const STATUS_LABELS: Record<StatusEffectId, string> = {
  sangrado: 'Sangrado',
  aturdido: 'Aturdido',
  quemado: 'Quemado',
  desorientado: 'Desorientado',
  guardia_alta: 'Guardia alta',
  expuesto: 'Expuesto',
  motivado: 'Motivado',
  debilitado_mar: 'Debilitado por mar',
};

export interface PendingCombat {
  enemy: Enemy;
  terrain: Terrain;
  war: boolean;
  combatKey?: string;
  sourceEventId?: string;
  situation?: CombatSituationKind;
  ambush?: boolean;
  objective?: CombatObjective;
  objectiveTarget?: number;
  participants?: Enemy[];
  intro?: string;
}

export interface Fight {
  enemy: Enemy;
  terrain: Terrain;
  war: boolean;
  hp: number;
  stamina: number;
  foeHp: number;
  prep: number;
  dodging: boolean;
  allies: string[];
  fallen: string[];
  log: string[];
  result?: 'victoria' | 'derrota' | 'huida' | 'objetivo';
  // Sistema RPG táctico extendido (totalmente retrocompatible)
  combatKey?: string;
  round: number;
  momentum: number; // 0..100 — al llegar a 100 desbloquea Técnica Definitiva
  ambush: boolean;
  objective: CombatObjective;
  objectiveTarget: number;
  terrainUsed: boolean;
  playerStatuses: StatusEffect[];
  enemies: Combatant[];
  activeTargetIndex: number;
  thirdParties: Combatant[];
  fledParticipants: string[];
  interventions: string[];
  reinforcementChecked: boolean;
  capturedTargetName?: string;
  lastCallout?: string;
  streakPreview?: number;
}

export function getNotorietyTitle(streak: number): string {
  if (streak >= 5) return 'Pesadilla de los mares';
  if (streak >= 3) return 'Infame';
  if (streak >= 2) return 'En ascenso';
  return 'Normal';
}

export function playerPower(c: Chronicle): number {
  const p = c.protagonist;
  const a = p.attributes;
  const body = (a.fuerza + a.velocidad + a.resistencia + a.percepcion + a.voluntad) / 5;
  const haki = (p.haki.busoshoku + p.haki.kenbunshoku) / 10 + (p.haki.haoshoku ? 8 + p.haki.haoshokuLevel / 10 : 0);
  const fruit = p.devilFruit.hasFruit ? 5 + p.devilFruit.mastery / 8 : 0;
  return Math.round(body * 3 + haki + fruit);
}

function defaultAiForEnemy(e: Enemy): EnemyAI {
  if (e.ai) return e.ai;
  if (/marine raso|matón|recluta|bandido|cobarde|soldado/i.test(e.name) || e.count >= 5) return 'cobarde';
  if (/vicealmirante|almirante|comandante|general|capitán de la marina/i.test(e.name)) return 'comandante';
  if (/asesin|embosc|cipher|cp\d|sombra/i.test(e.name)) return 'emboscador';
  if (e.fruit === 'logia' || /estrateg|médico|cazarrecompensas/i.test(e.name)) return 'tactico';
  if (e.haki || /espadach|duelist|goma/i.test(e.name)) return 'duelista';
  return 'bruto';
}

function defaultWeaknessesForEnemy(e: Enemy): WeaknessTag[] {
  if (e.weaknesses?.length) return [...e.weaknesses];
  if (e.fruit === 'logia') return ['haki', 'entorno'];
  if (e.fruit === 'goma') return ['haki', 'entorno'];
  if (e.fruit) return ['entorno', 'tactico'];
  if (e.haki) return ['tactico', 'fruta'];
  if (e.count >= 4) return ['entorno', 'tactico'];
  return ['fisico', 'tactico'];
}

function defaultPersonalityForEnemy(ai: EnemyAI, name: string): string {
  switch (ai) {
    case 'cobarde':
      return `${name} duda cuando siente desventaja y puede intentar retirarse.`;
    case 'comandante':
      return `${name} dirige con disciplina y presiona tus puntos débiles.`;
    case 'emboscador':
      return `${name} busca golpes rápidos y estados alterados para desequilibrarte.`;
    case 'tactico':
      return `${name} analiza tus movimientos y alterna defensa con castigo.`;
    case 'duelista':
      return `${name} respeta el choque directo y responde mejor con Haki.`;
    default:
      return `${name} embiste sin contemplaciones confiando en su fuerza física.`;
  }
}

function addOrRefreshStatus(list: StatusEffect[], id: StatusEffectId, turns = 2): StatusEffect[] {
  const existing = list.find((s) => s.id === id);
  if (existing) {
    return list.map((s) => (s.id === id ? { ...s, turns: Math.max(s.turns, turns) } : s));
  }
  return [...list, { id, label: STATUS_LABELS[id], turns }];
}

function hasStatus(list: StatusEffect[], id: StatusEffectId): boolean {
  return list.some((s) => s.id === id && s.turns > 0);
}

export function chooseEnemyIntent(e: Combatant, round: number, rng: () => number = Math.random): EnemyIntent {
  if (e.brokenTurns > 0) {
    return { kind: 'guardia', label: 'Aturdido (guardia rota)', power: 0 };
  }
  const hpRatio = e.hp / Math.max(1, e.maxHp);
  if (e.canFlee && e.ai === 'cobarde' && hpRatio <= 0.35) {
    return { kind: 'huir', label: 'Prepara retirada', power: 0 };
  }
  if (e.ai === 'comandante' && round % 3 === 0 && rng() < 0.6) {
    return { kind: 'guardia', label: 'Orden defensiva (+guardia)', power: 0 };
  }
  if (e.ai === 'tactico' && hpRatio < 0.5 && rng() < 0.4) {
    return { kind: 'curar', label: 'Vendaje rápido (+12 HP)', power: 12 };
  }
  if (e.ai === 'emboscador' && round === 1) {
    return { kind: 'debuff', label: 'Golpe sucio (sangrado)', power: Math.round(e.power * 0.9) };
  }
  if (e.ai === 'bruto' && round % 2 === 0) {
    return { kind: 'ataque_fuerte', label: 'Embate brutal (alto daño)', power: Math.round(e.power * 1.35) };
  }
  if (e.ai === 'duelista' && rng() < 0.35) {
    return { kind: 'ataque_fuerte', label: 'Tajo concentrado', power: Math.round(e.power * 1.25) };
  }
  if (e.ai === 'comandante' && hpRatio < 0.65 && rng() < 0.28) {
    return { kind: 'refuerzos', label: 'Pide refuerzos', power: 0 };
  }
  return { kind: 'ataque', label: 'Ataque directo', power: e.power };
}

function buildCombatantFromEnemy(e: Enemy, id: string, idx = 0, rng: () => number = Math.random): Combatant {
  const ai = defaultAiForEnemy(e);
  const weaknesses = defaultWeaknessesForEnemy(e);
  const maxHp = Math.max(60, Math.round(80 + e.power * 0.8 + Math.sqrt(Math.max(1, e.count)) * 12));
  const maxGuard = Math.max(2, Math.min(5, e.haki ? 3 : e.power >= 65 ? 4 : 2));
  const unit: Combatant = {
    id,
    name: idx === 0 ? (e.count > 1 ? `${e.count} ${e.name}` : e.name) : `${e.name} ${idx + 1}`,
    maxHp,
    hp: maxHp,
    power: e.power,
    guard: maxGuard,
    maxGuard,
    brokenTurns: 0,
    haki: e.haki,
    fruit: e.fruit,
    ai,
    personality: e.personality || defaultPersonalityForEnemy(ai, e.name),
    weaknesses,
    statuses: [],
    intent: { kind: 'ataque', label: 'Ataque directo', power: e.power },
    team: 'enemigo',
    canFlee: ai === 'cobarde' || (!e.haki && e.power <= 45),
  };
  unit.intent = chooseEnemyIntent(unit, 1, rng);
  return unit;
}

function syncAggregateFoeHp(enemies: Combatant[]): number {
  const active = enemies.filter((e) => !e.defeated && !e.fled);
  if (active.length === 0) return 0;
  const totalCur = active.reduce((s, e) => s + Math.max(0, e.hp), 0);
  const totalMax = active.reduce((s, e) => s + Math.max(1, e.maxHp), 0);
  return Math.max(0, Math.round((totalCur / Math.max(1, totalMax)) * 100));
}

export interface StartFightOptions {
  ambush?: boolean;
  objective?: CombatObjective;
  objectiveTarget?: number;
  participants?: Enemy[];
  combatKey?: string;
  intro?: string;
  random?: () => number;
}

export function startFight(
  c: Chronicle,
  enemy: Enemy,
  terrain: Terrain,
  war: boolean,
  options?: StartFightOptions,
): Fight {
  const rng = options?.random ?? Math.random;
  const sourceList = options?.participants?.length ? options.participants : [enemy];
  const enemies = sourceList.map((e, i) => buildCombatantFromEnemy(e, `foe-${i}-${Date.now().toString(36)}`, i, rng));
  const ambush = Boolean(options?.ambush);
  const objective: CombatObjective = options?.objective ?? 'derrotar';
  const objectiveTarget = options?.objectiveTarget ?? (objective === 'resistir_turnos' ? 4 : 3);
  const allies = c.characters
    .filter((x) => x.isCrewMember && !x.isProtagonist && x.status === 'Vivo')
    .map((x) => x.name);

  let startHp = Math.max(1, c.protagonist.hp);
  const log: string[] = [
    options?.intro ||
      `${enemies.map((x) => x.name).join(' y ')} te cierran el paso. Terreno: ${terrain}.`,
  ];

  // Emboscada real: los enemigos pegan primero y te obligan a reaccionar
  if (ambush) {
    const surpriseDmg = Math.max(4, Math.round(10 * Math.pow(2, (enemy.power - playerPower(c)) / 35)));
    startHp = Math.max(1, startHp - surpriseDmg);
    log.push(`¡Emboscada! Te toman por sorpresa (−${surpriseDmg} salud).`);
  }

  if (objective !== 'derrotar') {
    log.push(`Objetivo alternativo: ${OBJECTIVE_LABELS[objective]}.`);
  }

  return {
    enemy,
    terrain,
    war,
    hp: startHp,
    stamina: c.protagonist.stamina,
    foeHp: syncAggregateFoeHp(enemies),
    prep: 0,
    dodging: false,
    allies,
    fallen: [],
    log,
    combatKey: options?.combatKey,
    round: 1,
    momentum: ambush ? 20 : 10,
    ambush,
    objective,
    objectiveTarget,
    terrainUsed: false,
    playerStatuses: ambush ? [{ id: 'expuesto', label: STATUS_LABELS.expuesto, turns: 1 }] : [],
    enemies,
    activeTargetIndex: 0,
    thirdParties: [],
    fledParticipants: [],
    interventions: [],
    reinforcementChecked: false,
    streakPreview: c.worldDirector?.notorietyStreak ?? 0,
  };
}

/** Permite cambiar manualmente el objetivo activo en combates con varios enemigos. */
export function selectTarget(f: Fight, index: number): Fight {
  if (index < 0 || index >= f.enemies.length) return f;
  if (f.enemies[index].defeated || f.enemies[index].fled) return f;
  return { ...f, activeTargetIndex: index };
}

/** Incorpora dinámicamente un tercero (refuerzo enemigo, aliado u oportunista) en medio del combate. */
export function injectThirdParty(f: Fight, entry: Enemy, team: 'enemigo' | 'aliado' | 'neutral', reason: string): Fight {
  const unit = buildCombatantFromEnemy(entry, `tp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`);
  unit.team = team;
  unit.isThirdParty = true;

  const next: Fight = {
    ...f,
    enemies: team === 'enemigo' ? [...f.enemies, unit] : [...f.enemies],
    allies: team === 'aliado' ? [...f.allies, unit.name] : [...f.allies],
    thirdParties: [...f.thirdParties, unit],
    interventions: [...f.interventions, `${unit.name} (${team}): ${reason}`],
    log: [...f.log, `¡Irrupción en combate! ${unit.name} entra en escena (${reason}).`],
  };
  next.foeHp = syncAggregateFoeHp(next.enemies);
  return next;
}

export function playTurn(c: Chronicle, f: Fight, move: Move, random: () => number = Math.random): Fight {
  if (f.result) return f;
  const p = c.protagonist;
  const nextEnemies: Combatant[] = f.enemies.map((e) => ({
    ...e,
    statuses: e.statuses.map((s) => ({ ...s })),
  }));
  const next: Fight = {
    ...f,
    allies: [...f.allies],
    fallen: [...f.fallen],
    log: [...f.log],
    enemies: nextEnemies,
    playerStatuses: f.playerStatuses.map((s) => ({ ...s })),
    thirdParties: [...f.thirdParties],
    fledParticipants: [...f.fledParticipants],
    interventions: [...f.interventions],
    round: f.round,
    lastCallout: undefined,
  };
  const say = (t: string) => next.log.push(t);

  // Asegurar que el blanco sigue vivo y en pie
  let targetIdx = next.activeTargetIndex;
  if (!nextEnemies[targetIdx] || nextEnemies[targetIdx].defeated || nextEnemies[targetIdx].fled) {
    targetIdx = nextEnemies.findIndex((e) => !e.defeated && !e.fled);
  }
  if (targetIdx < 0) {
    next.foeHp = 0;
    next.result = 'victoria';
    say('¡Victoria!');
    return next;
  }
  next.activeTargetIndex = targetIdx;
  const target = nextEnemies[targetIdx];

  const moveCosts: Record<Move, number> = {
    atacar: 8,
    haki: 18,
    fruta: 18,
    esquivar: 4,
    estrategia: 6,
    rey: 30,
    entorno: 10,
    relevo: 12,
    especial: 0, // gasta momentum 100
    capturar: 8,
  };
  const cost = moveCosts[move];
  let acted = true;
  if (move === 'especial' && f.momentum < 100) {
    say('Aún no tenés 100% de Impulso de Voluntad.');
    acted = false;
  } else if (f.stamina < cost) {
    say('No te queda aguante: recuperás el aliento (+22 aguante).');
    next.stamina = Math.min(p.maxStamina, f.stamina + 22);
    acted = false;
  } else {
    next.stamina = f.stamina - cost;
  }

  const mine = playerPower(c) + (hasStatus(next.playerStatuses, 'motivado') ? 6 : 0);
  const ratio = Math.pow(2, (mine - target.power) / 20);
  const seaWeak = p.devilFruit.hasFruit && (f.terrain === 'Orilla del mar' || f.terrain === 'Zona con kairoseki');
  next.dodging = false;

  const hitWeakness = (tag: WeaknessTag) => {
    if (target.brokenTurns > 0 || !target.weaknesses.includes(tag)) return false;
    target.guard = Math.max(0, target.guard - 1);
    next.momentum = Math.min(100, next.momentum + 14);
    if (target.guard === 0) {
      target.brokenTurns = 1;
      next.momentum = Math.min(100, next.momentum + 22);
      next.lastCallout = `¡ROTURA! ${target.name} pierde su guardia`;
      say(`¡ROTURA DE GUARDIA! ${target.name} queda vulnerable (×1.6 daño y pierde su turno).`);
    }
    return true;
  };

  if (acted && move === 'rey' && p.haki.haoshoku) {
    let knocked = 0;
    for (const foe of nextEnemies) {
      if (foe.defeated || foe.fled) continue;
      if (mine - foe.power >= 22) {
        foe.hp = 0;
        foe.defeated = true;
        knocked += 1;
      } else {
        foe.hp = Math.max(0, foe.hp - 12);
        foe.guard = Math.max(0, foe.guard - 1);
        foe.statuses = addOrRefreshStatus(foe.statuses, 'desorientado', 1);
      }
    }
    next.momentum = Math.min(100, next.momentum + 25);
    say(
      knocked > 0
        ? `¡Onda de Haki del Rey! ${knocked} rival(es) caen inconscientes.`
        : 'Tu Haki del Rey sacude el aire y debilita su guardia.',
    );
  } else if (acted && move === 'esquivar') {
    next.dodging = true;
    next.prep = Math.min(3, f.prep + 1);
    next.playerStatuses = addOrRefreshStatus(next.playerStatuses, 'guardia_alta', 1);
    next.momentum = Math.min(100, next.momentum + 10);
    say('Esquivás y leés sus movimientos (+ventaja, +guardia).');
  } else if (acted && move === 'estrategia') {
    next.prep = Math.min(3, f.prep + 2);
    hitWeakness('tactico');
    target.statuses = addOrRefreshStatus(target.statuses, 'expuesto', 2);
    say(`Estudiás la postura de ${target.name} en ${f.terrain} (+2 ventaja y queda expuesto).`);
  } else if (acted && move === 'entorno') {
    const tAction = TERRAIN_ACTIONS[f.terrain];
    next.terrainUsed = true;
    hitWeakness(tAction.weaknessTag);
    if (tAction.statusOnEnemy) {
      target.statuses = addOrRefreshStatus(target.statuses, tAction.statusOnEnemy, 2);
    }
    const seaBonus = tAction.seaEffect && target.fruit ? 1.45 : 1;
    const dmg = Math.round(16 * ratio * tAction.damageMult * seaBonus * (target.brokenTurns > 0 ? 1.6 : 1));
    target.hp = Math.max(0, target.hp - dmg);
    say(`Entorno — ${tAction.label}: −${dmg} a ${target.name}.`);
  } else if (acted && move === 'relevo') {
    if (next.allies.length === 0) {
      next.prep = Math.min(3, f.prep + 1);
      next.momentum = Math.min(100, next.momentum + 12);
      say('Concentrás tu ritmo al no haber nakamas cerca (+ventaja e impulso).');
    } else {
      const ally = next.allies[Math.floor(random() * next.allies.length)];
      next.playerStatuses = addOrRefreshStatus(next.playerStatuses, 'motivado', 2);
      next.momentum = Math.min(100, next.momentum + 22);
      next.prep = Math.min(3, f.prep + 1);
      const comboDmg = Math.round(14 * ratio);
      target.hp = Math.max(0, target.hp - comboDmg);
      say(`¡Relevo con ${ally}! Combo coordinado: −${comboDmg} a ${target.name} (+motivado).`);
    }
  } else if (acted && move === 'especial') {
    next.momentum = 0;
    const brokenMult = target.brokenTurns > 0 ? 1.7 : 1.25;
    const dmg = Math.round(38 * ratio * brokenMult);
    target.hp = Math.max(0, target.hp - dmg);
    target.guard = Math.max(0, target.guard - 2);
    target.statuses = addOrRefreshStatus(target.statuses, 'quemado', 2);
    next.lastCallout = '¡Técnica Definitiva de Voluntad!';
    say(`¡Choque de Voluntad total! −${dmg} devastadores a ${target.name}.`);
  } else if (acted && move === 'capturar') {
    const canCapture = target.hp <= target.maxHp * 0.35 || target.brokenTurns > 0;
    if (canCapture) {
      target.hp = 0;
      target.defeated = true;
      next.capturedTargetName = target.name;
      next.result = 'objetivo';
      say(`¡Inmovilizás y capturás con vida a ${target.name}!`);
    } else {
      target.statuses = addOrRefreshStatus(target.statuses, 'desorientado', 1);
      const chip = Math.round(10 * ratio);
      target.hp = Math.max(1, target.hp - chip);
      say(`${target.name} aún resiste demasiado para ser capturado (−${chip}, debilitálo primero).`);
    }
  } else if (acted) {
    let mult = 1 + f.prep * 0.9;
    const wk: WeaknessTag = move === 'haki' ? 'haki' : move === 'fruta' ? 'fruta' : 'fisico';
    if (move === 'haki') mult *= 1.2 + p.haki.busoshoku / 200;
    if (move === 'fruta') mult *= 1.3 + p.devilFruit.mastery / 200;
    if (seaWeak && move === 'fruta') {
      mult *= 0.4;
      say('El mar o el kairoseki debilitan tu fruta.');
    }
    if (target.fruit === 'logia' && move !== 'haki' && f.terrain !== 'Lluvia' && f.terrain !== 'Orilla del mar' && !hasStatus(target.statuses, 'debilitado_mar')) {
      mult *= 0.12;
      say('Los golpes atraviesan al Logia. Probá Haki o agua/entorno.');
    } else {
      hitWeakness(wk);
    }
    if (target.fruit && (f.terrain === 'Zona con kairoseki' || f.terrain === 'Orilla del mar' || hasStatus(target.statuses, 'debilitado_mar'))) {
      mult *= 1.45;
    }
    if (target.fruit === 'goma' && move === 'atacar') {
      mult *= 0.4;
      say('Los golpes comunes rebotan en la goma.');
    }
    if (hasStatus(target.statuses, 'expuesto')) mult *= 1.25;
    if (target.brokenTurns > 0) mult *= 1.6;
    const squadScale = f.enemy.count > 1 && target.name.startsWith(`${f.enemy.count} `) ? f.enemy.count : 1;
    const dmg = Math.round((18 * ratio * mult * (0.85 + random() * 0.3)) / Math.sqrt(squadScale));
    target.hp = Math.max(0, target.hp - dmg);
    next.prep = 0;
    next.momentum = Math.min(100, next.momentum + 10);
    say(`Golpeás a ${target.name}: −${dmg}.`);
  }

  // Marcar derrotados
  for (const foe of nextEnemies) {
    if (!foe.defeated && !foe.fled && foe.hp <= 0) {
      foe.hp = 0;
      foe.defeated = true;
      say(`${foe.name} cae fuera de combate.`);
    }
  }

  // Daño por estados alterados en enemigos (sangrado / quemado)
  for (const foe of nextEnemies) {
    if (foe.defeated || foe.fled) continue;
    if (hasStatus(foe.statuses, 'sangrado') || hasStatus(foe.statuses, 'quemado')) {
      const dot = Math.max(4, Math.round(foe.maxHp * 0.06));
      foe.hp = Math.max(0, foe.hp - dot);
      say(`${foe.name} sufre −${dot} por estado alterado.`);
      if (foe.hp === 0) foe.defeated = true;
    }
  }

  // Cada turno ayuda un nakama según su rol
  const livingFoe = nextEnemies.find((e) => !e.defeated && !e.fled);
  if (next.allies.length && livingFoe && !next.result) {
    const name = next.allies[Math.floor(random() * next.allies.length)];
    const role = c.characters.find((x) => x.name === name)?.crewRole ?? '';
    if (/m[eé]dic/i.test(role)) {
      next.hp = Math.min(p.maxHp, next.hp + 9);
      say(`${name} te cura (+9 salud).`);
    } else if (/cociner/i.test(role)) {
      next.stamina = Math.min(p.maxStamina, next.stamina + 12);
      say(`${name} te repone (+12 aguante).`);
    } else {
      const wet = f.terrain === 'Lluvia' || f.terrain === 'Orilla del mar';
      const bonus = /espadach|francotirador/i.test(role) ? 1.5 : 1;
      const counter = livingFoe.fruit === 'logia' && !wet ? 0.15 : 1;
      const dmg = Math.round(7 * ratio * bonus * counter);
      livingFoe.hp = Math.max(0, livingFoe.hp - dmg);
      say(`${name} ataca a ${livingFoe.name}: −${dmg}.`);
      if (livingFoe.hp === 0) livingFoe.defeated = true;
    }
  }

  // Revisar si se cumplió el objetivo o se derrotaron todos
  const stillStanding = nextEnemies.filter((e) => !e.defeated && !e.fled);
  if (!next.result && stillStanding.length === 0) {
    next.result = 'victoria';
    say('¡Victoria!');
  } else if (!next.result && f.objective === 'resistir_turnos' && f.round >= f.objectiveTarget) {
    next.result = 'objetivo';
    say(`¡Objetivo cumplido! Resististe ${f.objectiveTarget} turnos.`);
  }

  // Turno de cada enemigo activo según su IA e intención visible
  if (!next.result) {
    for (const foe of stillStanding) {
      if (foe.defeated || foe.fled) continue;
      if (foe.brokenTurns > 0) {
        foe.brokenTurns -= 1;
        if (foe.brokenTurns === 0) foe.guard = foe.maxGuard;
        say(`${foe.name} se recupera de la ruptura de guardia.`);
        foe.intent = chooseEnemyIntent(foe, next.round + 1, random);
        continue;
      }

      if (foe.intent.kind === 'huir') {
        foe.fled = true;
        next.fledParticipants.push(foe.name);
        say(`${foe.name} entra en pánico y abandona la pelea.`);
        continue;
      }
      if (foe.intent.kind === 'guardia') {
        foe.guard = Math.min(foe.maxGuard + 1, foe.guard + 1);
        foe.statuses = addOrRefreshStatus(foe.statuses, 'guardia_alta', 1);
        say(`${foe.name} refuerza su guardia.`);
      } else if (foe.intent.kind === 'curar') {
        foe.hp = Math.min(foe.maxHp, foe.hp + 12);
        say(`${foe.name} toma aire y recupera +12 HP.`);
      } else if (foe.intent.kind === 'refuerzos' && !next.reinforcementChecked) {
        next.reinforcementChecked = true;
        const rein: Enemy = {
          name: 'Refuerzo local',
          power: Math.max(12, Math.round(foe.power * 0.65)),
          count: 1,
          haki: false,
          ai: 'cobarde',
        };
        const built = buildCombatantFromEnemy(rein, `tp-rein-${Date.now().toString(36)}`);
        built.isThirdParty = true;
        next.enemies.push(built);
        next.thirdParties.push(built);
        next.interventions.push(`${built.name} (refuerzo de ${foe.name})`);
        say(`¡${foe.name} llama refuerzos! ${built.name} se suma al combate.`);
      } else {
        const evade = next.dodging ? 0.65 + p.haki.kenbunshoku / 500 : 0;
        if (random() < evade) {
          next.momentum = Math.min(100, next.momentum + 10);
          say(`Esquivás limpiamente el ataque de ${foe.name}.`);
        } else {
          const dmgMult =
            (foe.intent.kind === 'ataque_fuerte' ? 1.25 : 1) *
            (hasStatus(foe.statuses, 'debilitado_mar') ? 0.65 : 1) *
            (hasStatus(next.playerStatuses, 'guardia_alta') ? 0.6 : 1) *
            (hasStatus(next.playerStatuses, 'expuesto') ? 1.25 : 1);
          const fRatio = Math.pow(2, (mine - foe.power) / 22);
          const taken = Math.max(
            2,
            Math.round(
              ((13 / fRatio) * (foe.haki ? 1.15 : 1) * (0.85 + random() * 0.3) * dmgMult) /
                (1 + next.prep * 0.35),
            ),
          );
          next.hp = Math.max(0, next.hp - taken);
          next.momentum = Math.min(100, next.momentum + 8);
          say(`${foe.name} golpea (${foe.intent.label}): −${taken} salud.`);
          if (foe.intent.kind === 'debuff') {
            next.playerStatuses = addOrRefreshStatus(next.playerStatuses, 'sangrado', 2);
            say('Quedás sangrando (daño leve por turno).');
          }
          if (next.hp === 0) {
            next.result = 'derrota';
            say('Caés derrotado.');
            break;
          }
        }
      }

      // Reducir duración de estados enemigos y elegir nueva intención visible
      foe.statuses = foe.statuses
        .map((s) => ({ ...s, turns: s.turns - 1 }))
        .filter((s) => s.turns > 0);
      foe.intent = chooseEnemyIntent(foe, next.round + 1, random);
    }

    // Daño por estado alterado del protagonista
    if (!next.result && hasStatus(next.playerStatuses, 'sangrado')) {
      next.hp = Math.max(1, next.hp - 4);
      say('Tu herida sangra (−4 salud).');
    }
    next.playerStatuses = next.playerStatuses
      .map((s) => ({ ...s, turns: s.turns - 1 }))
      .filter((s) => s.turns > 0);

    // Intervención espontánea de un tercero si la guerra o el calor están altísimos (turno 2)
    if (!next.result && f.round === 2 && !next.reinforcementChecked && (c.worldDirector?.islandHeat ?? 0) >= 65 && random() < 0.38) {
      next.reinforcementChecked = true;
      const isAllyHelp = random() < 0.45 && c.characters.some((x) => !x.isProtagonist && !x.isCrewMember && x.role === 'Aliado' && x.status === 'Vivo');
      if (isAllyHelp) {
        const allyName = c.characters.find((x) => !x.isProtagonist && !x.isCrewMember && x.role === 'Aliado' && x.status === 'Vivo')!.name;
        next.allies.push(allyName);
        next.interventions.push(`${allyName} (aliado oportunista)`);
        say(`¡Intervención inesperada! ${allyName} aparece para cubrirte las espaldas.`);
      } else {
        const patrol: Enemy = { name: 'Patrulla vigilante', power: Math.max(15, Math.round(f.enemy.power * 0.6)), count: 1, haki: false, ai: 'tactico' };
        const built = buildCombatantFromEnemy(patrol, `tp-patrol-${Date.now().toString(36)}`);
        built.isThirdParty = true;
        next.enemies.push(built);
        next.thirdParties.push(built);
        next.interventions.push(`${built.name} (atraído por el escándalo)`);
        say(`¡El ruido atrae a un tercero! ${built.name} se mete en la pelea.`);
      }
    }
  }

  // En guerra, los nakamas pueden morir; más riesgo cuanto más fuerte el rival
  if (f.war && next.allies.length && !next.result && random() < Math.min(0.25, 0.06 / Math.max(0.2, ratio))) {
    const [dead] = next.allies.splice(Math.floor(random() * next.allies.length), 1);
    next.fallen.push(dead);
    say(`${dead} cae en la guerra.`);
  }

  // Revisión final si todos huyeron / cayeron por estado o tercero
  if (!next.result && next.enemies.every((e) => e.defeated || e.fled)) {
    next.result = next.capturedTargetName ? 'objetivo' : 'victoria';
    say(next.fledParticipants.length ? 'Los enemigos restantes abandonaron el campo.' : '¡Victoria!');
  }

  next.foeHp = syncAggregateFoeHp(next.enemies);
  if (
    !next.enemies[next.activeTargetIndex] ||
    next.enemies[next.activeTargetIndex].defeated ||
    next.enemies[next.activeTargetIndex].fled
  ) {
    const nextLiving = next.enemies.findIndex((e) => !e.defeated && !e.fled);
    if (nextLiving >= 0) next.activeTargetIndex = nextLiving;
  }
  next.round += 1;
  return next;
}

function estimateCombatRewards(c: Chronicle, f: Fight): {
  berries: number;
  streakBonusBerries: number;
  nextStreak: number;
  bountyDelta: number;
  heatDelta: number;
  statGain?: { key: 'fuerza' | 'resistencia' | 'velocidad' | 'voluntad'; amount: number };
  hakiGain?: { kenbunshoku: number; busoshoku: number };
} {
  const currentStreak = c.worldDirector?.notorietyStreak ?? 0;
  if (f.result === 'derrota') {
    return { berries: 0, streakBonusBerries: 0, nextStreak: 0, bountyDelta: 0, heatDelta: 4 };
  }
  if (f.result === 'huida') {
    return { berries: 0, streakBonusBerries: 0, nextStreak: Math.max(0, currentStreak - 1), bountyDelta: 0, heatDelta: 2 };
  }

  const nextStreak = currentStreak + 1;
  const effectiveThreat = f.enemy.power + Math.min(20, Math.round(Math.sqrt(f.enemy.count) * 4));
  const isMarine = /marine|vicealmirante|almirante|capitán de la marina|gobierno|cp\d|patrulla/i.test(f.enemy.name);
  const isMajor = f.enemy.power >= 45 || f.war || Boolean(f.enemy.fruit) || f.enemies.length >= 2;
  const baseBerries = Math.round(Math.max(15_000, effectiveThreat * 12_000 * (f.war ? 2 : 1)) / 1_000) * 1_000;
  // Punto 3: Bono real por racha de notoriedad (+15% por victoria consecutiva, tope +60%)
  const bonusPct = Math.min(0.6, Math.max(0, (nextStreak - 1) * 0.15));
  const streakBonusBerries = Math.round((baseBerries * bonusPct) / 1_000) * 1_000;

  let bountyDelta = 0;
  if (isMajor || isMarine || f.enemy.power >= 25) {
    const baseBounty = f.enemy.power >= 80 ? 120_000_000 : f.enemy.power >= 60 ? 50_000_000 : f.enemy.power >= 40 ? 20_000_000 : 8_000_000;
    const streakFactor = 1 + Math.min(0.3, Math.max(0, (nextStreak - 1) * 0.1));
    bountyDelta = Math.round((baseBounty * (isMarine ? 1.4 : 1.0) * (f.war ? 1.3 : 1.0) * streakFactor) / 1_000_000) * 1_000_000;
  } else if (c.protagonist.bounty === 0 && f.enemy.count >= 5) {
    bountyDelta = 5_000_000;
  }

  const heatDelta = Math.min(32, Math.max(6, Math.round(effectiveThreat / 3) + (isMarine ? 8 : 0)));
  const mine = playerPower(c);
  const toughFight = f.enemy.power >= mine - 15;
  const hakiGain =
    toughFight && (c.protagonist.haki.busoshoku > 0 || c.protagonist.haki.kenbunshoku > 0 || f.enemy.haki)
      ? { kenbunshoku: 2, busoshoku: 3 }
      : undefined;
  const statGain = toughFight
    ? ({ key: f.enemy.power >= 60 ? 'voluntad' : 'resistencia', amount: 1 } as const)
    : undefined;

  return { berries: baseBerries + streakBonusBerries, streakBonusBerries, nextStreak, bountyDelta, heatDelta, statGain, hakiGain };
}

/**
 * Persiste de forma atómica todas las consecuencias del combate:
 * - Salud, aguante, fatiga y heridas en derrota.
 * - Botín en Berries + bono por Racha de Notoriedad + Haki/atributos en peleas duras.
 * - Recompensa oficial (con historial, motivo y eventId en bountyRecords).
 * - Participantes que abandonaron / terceros que intervinieron.
 * - Memorias en protagonista, tripulación y personajes coincidentes.
 * - Acontecimiento real en worldEvents + noticia en Diario Económico Mundial + alerta de Edición Extra.
 * - Escena de resolución real en chronicle.scenes y cronología (sceneType: 'Combate').
 */
export function applyFight(c: Chronicle, f: Fight): Chronicle {
  const result: 'victoria' | 'derrota' | 'huida' | 'objetivo' = f.result ?? 'huida';
  const won = result === 'victoria' || result === 'objetivo';
  const lost = result === 'derrota';
  const rewards = estimateCombatRewards(c, f);
  const nowDate = { ...c.currentDate };
  const dateLabel = `Año ${nowDate.year} · Mes ${nowDate.month}`;
  const combatId = `combate-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const enemyLabel = f.enemy.count > 1 ? `${f.enemy.count} ${f.enemy.name}` : f.enemy.name;
  const baseSummary =
    result === 'objetivo'
      ? f.capturedTargetName
        ? `Capturó con vida a ${f.capturedTargetName} en ${f.terrain}.`
        : `Cumplió el objetivo táctico ante ${enemyLabel} en ${f.terrain}.`
      : won
        ? `Venció a ${enemyLabel} en ${f.terrain}.`
        : lost
          ? `Fue derrotado por ${enemyLabel} en ${f.terrain}.`
          : `Logró retirarse ante ${enemyLabel} en ${f.terrain}.`;
  const fledNote = f.fledParticipants.length ? ` Abandonaron la pelea: ${f.fledParticipants.join(', ')}.` : '';
  const intervNote = f.interventions.length ? ` Intervinieron terceros: ${f.interventions.join(', ')}.` : '';
  const fallenNote = f.fallen.length ? ` Cayeron en combate: ${f.fallen.join(', ')}.` : '';
  const summary = `${baseSummary}${fledNote}${intervNote}${fallenNote}`;

  const hero = c.characters.find((x) => x.isProtagonist);
  const participatingCrew = c.characters.filter(
    (x) => x.isCrewMember && !x.isProtagonist && x.status === 'Vivo' && !f.fallen.includes(x.name),
  );
  const namedEnemy = c.characters.find(
    (x) => !x.isProtagonist && f.enemy.name.toLowerCase().includes(x.name.toLowerCase()),
  );

  const nextAttrs = { ...c.protagonist.attributes };
  if (rewards.statGain && nextAttrs[rewards.statGain.key] < 20) {
    nextAttrs[rewards.statGain.key] += rewards.statGain.amount;
  }
  const nextHaki = { ...c.protagonist.haki };
  if (rewards.hakiGain) {
    nextHaki.kenbunshoku = Math.min(100, nextHaki.kenbunshoku + rewards.hakiGain.kenbunshoku);
    nextHaki.busoshoku = Math.min(100, nextHaki.busoshoku + rewards.hakiGain.busoshoku);
  }
  const nextInjuries = [...c.protagonist.injuries];
  if (lost && !nextInjuries.some((i) => i.name.includes(f.enemy.name))) {
    nextInjuries.push({
      id: `inj-${combatId}`,
      name: `Contusión grave ante ${f.enemy.name}`,
      severity: 'Moderada',
      effect: 'Requiere reposo tras la derrota.',
      monthsRemaining: 1,
    });
  }

  const nextCharacters = c.characters.map((ch) => {
    if (f.fallen.includes(ch.name)) {
      return {
        ...ch,
        status: 'Fallecido' as const,
        isCrewMember: false,
        arcNotes: [...ch.arcNotes, `${dateLabel}: Cayó en combate contra ${enemyLabel}.`].slice(-25),
      };
    }
    if (ch.isProtagonist) {
      return {
        ...ch,
        status: lost ? ('Herido grave' as const) : ch.status,
        arcNotes: [...ch.arcNotes, `${dateLabel}: ${summary}`].slice(-25),
        memories: [
          ...(ch.memories ?? []),
          {
            id: `mem-${combatId}-pc`,
            dateLabel,
            kind: won ? ('victoria' as const) : lost ? ('derrota' as const) : ('conversacion' as const),
            note: summary,
          },
        ].slice(-25),
      };
    }
    if (participatingCrew.some((m) => m.id === ch.id)) {
      return {
        ...ch,
        arcNotes: [...ch.arcNotes, `${dateLabel}: Combatió junto al capitán (${result} vs ${enemyLabel}).`].slice(-25),
        memories: [
          ...(ch.memories ?? []),
          {
            id: `mem-${combatId}-${ch.id}`,
            dateLabel,
            kind: won ? ('victoria' as const) : ('derrota' as const),
            note: `${won ? 'Luchó y venció junto al capitán' : 'Sobrevivió al choque'} contra ${enemyLabel} en ${f.terrain}.`,
          },
        ].slice(-25),
      };
    }
    if (namedEnemy && ch.id === namedEnemy.id) {
      return {
        ...ch,
        memories: [
          ...(ch.memories ?? []),
          {
            id: `mem-${combatId}-foe`,
            dateLabel,
            kind: won ? ('derrota' as const) : ('victoria' as const),
            note: won
              ? `Fue superado por ${hero?.name ?? 'el protagonista'} en ${f.terrain}.`
              : `Chocó contra ${hero?.name ?? 'el protagonista'} en ${f.terrain}.`,
          },
        ].slice(-25),
      };
    }
    return ch;
  });

  const consequences: string[] = [baseSummary];
  if (rewards.berries > 0) consequences.push(`Botín obtenido: +${rewards.berries.toLocaleString('es-ES')} ₿`);
  if (rewards.streakBonusBerries > 0) {
    consequences.push(`Bono por racha x${rewards.nextStreak}: +${rewards.streakBonusBerries.toLocaleString('es-ES')} ₿`);
  }
  if (rewards.bountyDelta > 0) consequences.push(`Recompensa estimada: +${formatBountyShort(rewards.bountyDelta)}`);
  if (f.fledParticipants.length) consequences.push(`Abandonaron la pelea: ${f.fledParticipants.join(', ')}`);
  if (f.interventions.length) consequences.push(`Terceros implicados: ${f.interventions.join(', ')}`);
  if (rewards.statGain) consequences.push(`Progreso en combate: +${rewards.statGain.amount} ${rewards.statGain.key}`);
  if (rewards.hakiGain) consequences.push(`Haki endurecido: Obs +${rewards.hakiGain.kenbunshoku}, Arm +${rewards.hakiGain.busoshoku}`);
  if (lost) consequences.push('Herida moderada sufrida durante la derrota.');
  for (const dead of f.fallen) consequences.push(`Muerte en guerra: ${dead}`);

  const nextSceneNumber = c.scenes.length + 1;
  const sceneTitle =
    result === 'objetivo'
      ? `Objetivo cumplido frente a ${f.enemy.name}`
      : won
        ? `Victoria contra ${f.enemy.name}`
        : lost
          ? `Derrota frente a ${f.enemy.name}`
          : `Retirada ante ${f.enemy.name}`;

  const combatScene: SceneRecord = {
    id: `scene-${combatId}`,
    number: nextSceneNumber,
    date: nowDate,
    location: c.protagonist.location,
    sceneType: 'Combate',
    sceneFormat: 'combate_tactico',
    title: sceneTitle,
    playerAction: `Combate resuelto en ${f.terrain} contra ${enemyLabel}`,
    narrative: [summary, ...f.log.slice(-5)],
    directorNote: {
      focus: 'Consecuencia real del combate recién resuelto.',
      tension: won ? 'Alta tras la victoria; el entorno reacciona.' : lost ? 'Crítica; toca sobrevivir y reponerse.' : 'Tensa tras la retirada.',
      stakes: f.war ? 'La guerra deja bajas y eco mundial.' : 'Reputación, botín y vigilancia en la zona.',
    },
    consequencesShown: consequences,
    presentCharacterIds: [
      ...(hero ? [hero.id] : []),
      ...participatingCrew.map((m) => m.id),
      ...(namedEnemy ? [namedEnemy.id] : []),
    ],
    choices: [
      {
        id: `${combatId}-c1`,
        label: won
          ? `Asegurar el terreno tras vencer a ${f.enemy.name} y reaccionar a las consecuencias.`
          : lost
            ? `Reponerte tras caer ante ${f.enemy.name} y buscar refugio.`
            : `Alejarte de la zona tras retirarte ante ${f.enemy.name}.`,
        intent: won ? 'Exploración' : 'Social',
        risk: won ? 'Bajo' : 'Moderado',
        attribute: 'voluntad',
        advanceMonths: 0,
        requiresRoll: false,
      },
      {
        id: `${combatId}-c2`,
        label: 'Revisar el puerto, escuchar murmullos y ver si el incidente ya llegó al periódico.',
        intent: 'Social',
        risk: 'Bajo',
        attribute: 'percepcion',
        advanceMonths: 0,
        requiresRoll: false,
      },
    ],
  };

  let nextChronicle: Chronicle = {
    ...c,
    protagonist: {
      ...c.protagonist,
      hp: Math.max(1, f.hp),
      stamina: Math.max(0, Math.min(c.protagonist.maxStamina, f.stamina)),
      fatigue: Math.min(100, c.protagonist.fatigue + (f.war ? 25 : 12)),
      berries: c.protagonist.berries + rewards.berries,
      attributes: nextAttrs,
      haki: nextHaki,
      injuries: nextInjuries,
    },
    characters: nextCharacters,
    turnsSinceProgress: 0,
    timeline: [
      ...c.timeline,
      {
        id: combatId,
        date: nowDate,
        sceneType: 'Combate',
        location: c.protagonist.location,
        title: `Combate contra ${f.enemy.name}`,
        summary,
        consequences,
        involvedCharacterIds: combatScene.presentCharacterIds,
        sceneId: combatScene.id,
      },
    ],
    scenes: [...c.scenes, combatScene],
  };

  let worldEventId: string | undefined;
  let publishedHeadline: string | undefined;
  const isPublicWorthy =
    won && (f.enemy.power >= 25 || f.war || Boolean(f.enemy.fruit) || f.fallen.length > 0 || f.enemy.count >= 5);
  const isMarineFoe = /marine|vicealmirante|almirante|gobierno|patrulla/i.test(f.enemy.name);

  if (isPublicWorthy || lost || f.fallen.length > 0) {
    const headline = won
      ? `${hero?.name ?? 'Un pirata'} vence a ${enemyLabel} en ${c.protagonist.location}`
      : lost
        ? `${hero?.name ?? 'Un capitán'} cae frente a ${enemyLabel} en ${c.protagonist.location}`
        : `Choque sangriento contra ${enemyLabel} en ${c.protagonist.location}`;
    const evImportance =
      f.enemy.power >= 75 || f.war ? 'mundial' : f.enemy.power >= 40 || isMarineFoe ? 'regional' : 'local';

    const evRes = recordAndProcessWorldEvent(
      nextChronicle,
      {
        date: nowDate,
        region: c.protagonist.seaRegion || 'Grand Line',
        location: c.protagonist.location,
        category: isMarineFoe ? 'marina' : rewards.bountyDelta > 0 ? 'recompensas' : 'piratas',
        importance: evImportance,
        title: headline,
        summary,
        actorIds: combatScene.presentCharacterIds,
        actorNames: [
          ...(hero ? [hero.name] : []),
          ...(namedEnemy ? [namedEnemy.name] : [f.enemy.name]),
        ],
        involvesProtagonist: true,
        isPublicWorthy,
        sourceType: 'turno_jugador',
        reliabilityOverride: 'confirmado',
        outcome: {
          winnerId: won && hero ? hero.id : namedEnemy?.id,
          loserId: won && namedEnemy ? namedEnemy.id : lost && hero ? hero.id : undefined,
          memoryNote: summary,
          reputationChanges:
            isMarineFoe && won
              ? [{ organizationName: 'Marina', delta: -8, note: `Derrota naval ante ${hero?.name ?? 'el protagonista'}.` }]
              : undefined,
        },
      },
      {
        extraNote: rewards.bountyDelta > 0 ? 'Las autoridades evalúan un alza inmediata en su cartel.' : undefined,
        skipTimelineMirror: true,
      },
    );
    nextChronicle = evRes.chronicle;
    worldEventId = evRes.event.id;
    if (isPublicWorthy) publishedHeadline = headline;
  }

  const prevBounty = nextChronicle.protagonist.bounty;
  if (hero && rewards.bountyDelta > 0) {
    nextChronicle = applyBountyUpdate(nextChronicle, {
      characterId: hero.id,
      newBounty: prevBounty + rewards.bountyDelta,
      reason: `Venció a ${enemyLabel} en ${c.protagonist.location} (${f.terrain}).`,
      date: nowDate,
      eventId: worldEventId,
      wantedCondition: 'Vivo o Muerto',
    });
  }

  nextChronicle = syncBountyConsistency(nextChronicle);

  const prevDir = nextChronicle.worldDirector;
  const prevHeat = prevDir?.islandHeat ?? 15;
  const worldDay = prevDir?.worldDay ?? 1;
  const bestStreak = Math.max(prevDir?.bestNotorietyStreak ?? 0, rewards.nextStreak);

  // Punto 3: Alerta de Edición Extra automática cuando sube la recompensa o gana una batalla fuerte
  let extraEditionAlert: ExtraEditionAlert | undefined = prevDir?.extraEditionAlert;
  if (publishedHeadline && (rewards.bountyDelta > 0 || f.enemy.power >= 45 || rewards.nextStreak >= 2)) {
    extraEditionAlert = {
      id: `extra-${combatId}`,
      eventId: worldEventId,
      headline: publishedHeadline,
      subtitle:
        rewards.bountyDelta > 0
          ? `¡Nueva recompensa emitida! +${formatBountyShort(nextChronicle.protagonist.bounty - prevBounty)} · Racha x${rewards.nextStreak} (${getNotorietyTitle(rewards.nextStreak)}).`
          : `Las gaviotas mensajeras difunden el combate en todos los mares.`,
      bountyCharId: hero?.id,
      createdAtDay: worldDay,
      dismissed: false,
    };
  }

  const outcomeRecord: CombatOutcomeRecord = {
    id: combatId,
    enemyName: enemyLabel,
    enemyPower: f.enemy.power,
    enemyCount: f.enemy.count,
    result,
    terrain: f.terrain,
    war: f.war,
    fallenCrew: [...f.fallen],
    fledParticipants: [...f.fledParticipants],
    interventions: [...f.interventions],
    objective: OBJECTIVE_LABELS[f.objective],
    streakAtWin: won ? rewards.nextStreak : undefined,
    streakBonusBerries: rewards.streakBonusBerries,
    berriesEarned: rewards.berries,
    bountyDelta: nextChronicle.protagonist.bounty - prevBounty,
    newBounty: nextChronicle.protagonist.bounty,
    heatDelta: rewards.heatDelta,
    worldEventId,
    publishedHeadline,
    summary,
    date: nowDate,
  };

  return {
    ...nextChronicle,
    worldDirector: {
      worldDay,
      islandHeat: Math.min(100, prevHeat + rewards.heatDelta),
      turnsOnCurrentIsland: prevDir?.turnsOnCurrentIsland ?? 0,
      lastIsland: prevDir?.lastIsland ?? c.protagonist.location,
      recentSignatures: prevDir?.recentSignatures ?? [],
      activeEvents: prevDir?.activeEvents ?? [],
      resolvedEvents: prevDir?.resolvedEvents ?? [],
      lastCombatSummary: outcomeRecord,
      lastTickNote: publishedHeadline
        ? `¡Tu combate salió en el Diario Económico Mundial: «${publishedHeadline}»!`
        : `${baseSummary} Calor en la zona +${rewards.heatDelta}.`,
      notorietyStreak: rewards.nextStreak,
      bestNotorietyStreak: bestStreak,
      streakLastDay: won ? worldDay : prevDir?.streakLastDay,
      extraEditionAlert,
      lastCombatKey: f.combatKey ?? prevDir?.lastCombatKey,
      activeEncounter: prevDir?.activeEncounter,
      recentEncounterSignatures: prevDir?.recentEncounterSignatures,
      resolvedEncounters: prevDir?.resolvedEncounters,
    },
  };
}

/** Valida el combate que propone el narrador antes de tocar la partida (evita duplicados). */
export function toPendingCombat(raw: unknown, sourceKey?: string): PendingCombat | undefined {
  const r = raw as Record<string, unknown> | undefined;
  if (!r || typeof r.name !== 'string' || !r.name.trim() || !Number.isFinite(Number(r.power))) return undefined;
  const clamp = (v: unknown, min: number, max: number) => Math.round(Math.min(max, Math.max(min, Number(v) || min)));
  const fruit = ['logia', 'goma', 'paramecia'].includes(r.fruit as string) ? (r.fruit as Enemy['fruit']) : undefined;
  const ai = ['bruto', 'tactico', 'cobarde', 'duelista', 'comandante', 'emboscador'].includes(r.ai as string)
    ? (r.ai as EnemyAI)
    : undefined;
  const objective = ['derrotar', 'escapar', 'resistir_turnos', 'proteger_nakama', 'capturar'].includes(r.objective as string)
    ? (r.objective as CombatObjective)
    : 'derrotar';
  return {
    enemy: {
      name: r.name.trim().slice(0, 60),
      power: clamp(r.power, 1, 100),
      count: clamp(r.count, 1, 100),
      haki: r.haki === true,
      fruit,
      ai,
    },
    terrain: TERRAINS.find((t) => t === r.terrain) ?? 'Ciudad',
    war: r.war === true,
    ambush: r.ambush === true,
    objective,
    combatKey: sourceKey ?? `narr-${r.name.trim().toLowerCase()}-${clamp(r.power, 1, 100)}`,
  };
}

/** Retirarse es más difícil cuanto más fuerte es el rival; si falla, pega. */
export function retreat(c: Chronicle, f: Fight, random: () => number = Math.random): Fight {
  const mainPower = Math.max(...f.enemies.filter((e) => !e.defeated && !e.fled).map((e) => e.power), f.enemy.power);
  const escapeBonus = f.objective === 'escapar' ? 0.15 : 0;
  const chance = Math.min(0.92, Math.max(0.22, 0.6 + escapeBonus + (playerPower(c) - mainPower) / 100));
  if (random() < chance) {
    return {
      ...f,
      result: f.objective === 'escapar' ? 'objetivo' : 'huida',
      log: [...f.log, f.objective === 'escapar' ? '¡Rompiste el cerco y escapaste!' : 'Lográs retirarte del combate.'],
    };
  }
  const hp = Math.max(0, f.hp - 12);
  return {
    ...f,
    hp,
    result: hp === 0 ? 'derrota' : undefined,
    log: [...f.log, 'No podés escapar: te alcanzan por la espalda (−12).'],
  };
}
