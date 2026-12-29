import type { Chronicle } from './types';
import {
  TERRAINS,
  type CombatObjective,
  type CombatSituationKind,
  type Enemy,
  type EnemyAI,
  type PendingCombat,
  type Terrain,
} from './combat';
import { findIsland } from './islands';

export interface CombatTriggerDetection {
  shouldStartCombat: boolean;
  situation: CombatSituationKind;
  ambush: boolean;
  reason: string;
  combatKey?: string;
  suggestedObjective: CombatObjective;
  suggestedTerrain: Terrain;
  proposedEnemies: Enemy[];
}

function inferTerrainFromLocation(location: string, text: string): Terrain {
  const combined = `${location} ${text}`.toLowerCase();
  if (/kairoseki|impel down|celda|esposas/.test(combined)) return 'Zona con kairoseki';
  if (/lluvia|tormenta|aguacero|chaparr/.test(combined)) return 'Lluvia';
  if (/barco|cubierta|goleta|bergant[ií]n|m[aá]stil/.test(combined)) return 'Cubierta';
  if (/orilla|playa|muelle|costa|mar\b/.test(combined)) return 'Orilla del mar';
  return TERRAINS[3]; // Ciudad
}

/**
 * Anti-duplicación: impide iniciar dos combates simultáneos por el mismo acontecimiento.
 */
export function hasDuplicateCombatKey(chronicle: Chronicle, combatKey?: string): boolean {
  if (!combatKey) return false;
  if (chronicle.pendingCombat?.combatKey === combatKey) return true;
  if (chronicle.worldDirector?.lastCombatKey === combatKey) return true;
  return false;
}

/**
 * Distingue con precisión entre discusión, amenaza verbal, negociación, persecución,
 * emboscada, enfrentamiento físico y combate real.
 * Regla clave: NO activa el modo combate por frases hostiles sin agresión física.
 */
export function detectCombatTrigger(
  chronicle: Chronicle,
  text: string,
  options?: { sourceKey?: string; explicitCombatFromNarrator?: PendingCombat },
): CombatTriggerDetection {
  const raw = (text || '').trim();
  const lower = raw.toLowerCase();
  const terrain = inferTerrainFromLocation(chronicle.protagonist.location, lower);

  if (options?.explicitCombatFromNarrator) {
    const key = options.explicitCombatFromNarrator.combatKey ?? options.sourceKey;
    if (hasDuplicateCombatKey(chronicle, key)) {
      return {
        shouldStartCombat: false,
        situation: 'discusion',
        ambush: false,
        reason: 'Combate ya registrado para este evento (duplicado bloqueado).',
        suggestedObjective: 'derrotar',
        suggestedTerrain: terrain,
        proposedEnemies: [],
      };
    }
    return {
      shouldStartCombat: true,
      situation: options.explicitCombatFromNarrator.ambush ? 'emboscada' : 'combate_real',
      ambush: Boolean(options.explicitCombatFromNarrator.ambush),
      reason: 'El narrador confirmó un enfrentamiento físico real.',
      combatKey: key,
      suggestedObjective: options.explicitCombatFromNarrator.objective ?? 'derrotar',
      suggestedTerrain: options.explicitCombatFromNarrator.terrain,
      proposedEnemies: options.explicitCombatFromNarrator.participants?.length
        ? options.explicitCombatFromNarrator.participants
        : [options.explicitCombatFromNarrator.enemy],
    };
  }

  // 1. Negociación explícita → NUNCA activa combate
  if (/negoci|pacto|trato|soborn|acuerdo|comerci|ofrec[eé]\s+\d/.test(lower) && !/traici[oó]n|embosc|ataca/.test(lower)) {
    return {
      shouldStartCombat: false,
      situation: 'negociacion',
      ambush: false,
      reason: 'Se detectó una negociación pacífica o interesada.',
      suggestedObjective: 'derrotar',
      suggestedTerrain: terrain,
      proposedEnemies: [],
    };
  }

  // 2. Emboscada real → ACTIVA combate automático con iniciativa enemiga
  if (/emboscad|por la espalda|rodean de repente|trampa armada|sorpresa.*ataca|caen del tejado|disparan desde las sombras/.test(lower)) {
    const key = options?.sourceKey ?? `ambush-${chronicle.currentDate.year}-${chronicle.currentDate.month}-${raw.slice(0, 28)}`;
    if (hasDuplicateCombatKey(chronicle, key)) {
      return {
        shouldStartCombat: false,
        situation: 'emboscada',
        ambush: true,
        reason: 'Emboscada duplicada ignorada.',
        suggestedObjective: 'escapar',
        suggestedTerrain: terrain,
        proposedEnemies: [],
      };
    }
    return {
      shouldStartCombat: true,
      situation: 'emboscada',
      ambush: true,
      reason: 'Emboscada armada detectada: el combate inicia de inmediato.',
      combatKey: key,
      suggestedObjective: 'derrotar',
      suggestedTerrain: terrain,
      proposedEnemies: [
        { name: 'Emboscador', power: Math.max(20, Math.round(chronicle.protagonist.bounty >= 30_000_000 ? 42 : 26)), count: 1, haki: false, ai: 'emboscador' },
        { name: 'Cómplice armado', power: 14, count: 2, haki: false, ai: 'cobarde' },
      ],
    };
  }

  // 3. Persecución (aún no hay choque físico cuerpo a cuerpo)
  if (/persiguen|huimos|corremos por los callejones|escape por los pelos|persecuci[oó]n/.test(lower) && !/golpea|espada|puñetazo|dispara contra/.test(lower)) {
    return {
      shouldStartCombat: false,
      situation: 'persecucion',
      ambush: false,
      reason: 'Persecución en curso sin choque físico directo todavía.',
      suggestedObjective: 'escapar',
      suggestedTerrain: terrain,
      proposedEnemies: [],
    };
  }

  // 4. Enfrentamiento físico / combate real
  const hasRealAttack =
    /\b(ataco|ataca|golpeo|golpea|desenvaino|desenvaina|cargo contra|saco el sable|disparo|puñetazo|espadazo|pelea real|combate|duelo a muerte|inicia la pelea|chocan espadas|estalla la pelea|le rompo la cara|lo pateo)\b/.test(
      lower,
    );
  const isOnlyThreat =
    /\b(amenaz|advierte|insult|intimida|grita|mira mal|si te acercas|jura vengarse|te voy a|me las vas a pagar|no me provoques)\b/.test(
      lower,
    ) && !hasRealAttack;

  if (hasRealAttack && !isOnlyThreat) {
    const key = options?.sourceKey ?? `clash-${chronicle.currentDate.year}-${chronicle.currentDate.month}-${raw.slice(0, 28)}`;
    if (hasDuplicateCombatKey(chronicle, key)) {
      return {
        shouldStartCombat: false,
        situation: 'combate_real',
        ambush: false,
        reason: 'El evento ya disparó un combate activo.',
        suggestedObjective: 'derrotar',
        suggestedTerrain: terrain,
        proposedEnemies: [],
      };
    }
    const isMarine = /marine|oficial|capit[aá]n de la marina|vicealmirante|base/.test(lower);
    const foePower = isMarine ? 34 : /yonko|comandante/.test(lower) ? 75 : 28;
    const foeAi: EnemyAI = isMarine ? 'comandante' : /espadach|duelo/.test(lower) ? 'duelista' : 'bruto';
    return {
      shouldStartCombat: true,
      situation: /duelo|pelea real|combate/.test(lower) ? 'combate_real' : 'enfrentamiento_fisico',
      ambush: false,
      reason: 'Agresión física o inicio de combate confirmado.',
      combatKey: key,
      suggestedObjective: /captur/.test(lower) ? 'capturar' : 'derrotar',
      suggestedTerrain: terrain,
      proposedEnemies: [{ name: isMarine ? 'Oficial de la Marina' : 'Rival hostil', power: foePower, count: 1, haki: foePower >= 55, ai: foeAi }],
    };
  }

  // 5. Amenaza verbal sin agresión física → NO activa combate
  if (isOnlyThreat) {
    return {
      shouldStartCombat: false,
      situation: 'amenaza',
      ambush: false,
      reason: 'Es una amenaza verbal; no hay enfrentamiento físico todavía.',
      suggestedObjective: 'derrotar',
      suggestedTerrain: terrain,
      proposedEnemies: [],
    };
  }

  // 6. Discusión / diálogo tenso → NO activa combate
  return {
    shouldStartCombat: false,
    situation: 'discusion',
    ambush: false,
    reason: 'Intercambio narrativo sin combate físico.',
    suggestedObjective: 'derrotar',
    suggestedTerrain: terrain,
    proposedEnemies: [],
  };
}

/**
 * Punto 3: Cuando el calor local >= 70 en territorio caliente, puede dispararse
 * una emboscada dinámica real de la Marina o de cazarrecompensas.
 */
export function createHeatAmbushCombat(
  chronicle: Chronicle,
  random: () => number = Math.random,
): PendingCombat | null {
  const heat = chronicle.worldDirector?.islandHeat ?? 0;
  if (heat < 70) return null;

  const island = findIsland(chronicle.protagonist.location);
  const islandName = island?.name ?? chronicle.protagonist.location;
  const day = chronicle.worldDirector?.worldDay ?? 1;
  const combatKey = `heat-ambush:${islandName}:d${day}`;
  if (hasDuplicateCombatKey(chronicle, combatKey)) return null;

  const marinePresence = island?.marine !== 'ninguna';
  const bountyHigh = chronicle.protagonist.bounty >= 30_000_000;
  const terrain = inferTerrainFromLocation(chronicle.protagonist.location, '');
  const isSquad = random() < 0.65;

  if (marinePresence) {
    const leader: Enemy = {
      name: bountyHigh ? 'Capitán de la Marina' : 'Oficial de patrulla',
      power: bountyHigh ? 48 : 30,
      count: 1,
      haki: bountyHigh,
      ai: 'comandante',
      personality: 'Llegó por el escándalo acumulado en la isla y exige arresto inmediato.',
      weaknesses: ['tactico', 'entorno'],
    };
    const participants: Enemy[] = isSquad
      ? [
          leader,
          { name: 'Marines de asalto', power: 12, count: 4, haki: false, ai: 'cobarde', weaknesses: ['entorno'] },
        ]
      : [leader];
    return {
      enemy: leader,
      participants,
      terrain,
      war: false,
      ambush: true,
      objective: bountyHigh ? 'escapar' : 'derrotar',
      combatKey,
      situation: 'emboscada',
      intro: `¡Emboscada por calor alto (${heat}/100)! ${leader.name} te cierra las salidas de ${islandName}.`,
    };
  }

  const hunter: Enemy = {
    name: 'Cazarrecompensas astuto',
    power: Math.max(24, Math.min(58, 22 + Math.round(chronicle.protagonist.bounty / 4_000_000))),
    count: 1,
    haki: bountyHigh,
    ai: 'emboscador',
    personality: 'Vio tu cartel en el periódico y atacó aprovechando el revuelo en el puerto.',
    weaknesses: ['haki', 'tactico'],
  };
  return {
    enemy: hunter,
    participants: [hunter],
    terrain,
    war: false,
    ambush: true,
    objective: 'derrotar',
    combatKey,
    situation: 'emboscada',
    intro: `¡Emboscada en ${islandName}! Un cazarrecompensas aprovecha el caos (${heat}/100) para atacarte por sorpresa.`,
  };
}
