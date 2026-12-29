import type {
  CharacterSheet,
  Chronicle,
  RivalEvolutionEntry,
  RivalProfile,
  RivalTrajectory,
  RivalryKind,
} from './types';
import { ISLANDS, findIsland } from './islands';
import { canFightLethally } from './worldRelations';
import { applyBountyUpdate, ensureBountyRecords, formatBountyShort } from './bountySystem';

export const RIVALRY_KIND_LABELS: Record<RivalryKind, string> = {
  amistosa: 'Rivalidad amistosa',
  competitiva: 'Competitiva',
  ideologica: 'Ideológica',
  personal: 'Personal',
};

export const RIVAL_TRAJECTORY_LABELS: Record<RivalTrajectory, string> = {
  en_ascenso: 'En ascenso',
  estancado: 'Estancado',
  herido: 'Herido / Recuperándose',
  retirado: 'Retirado de su sueño',
  desaparecido: 'Desaparecido',
};

function makeEvoId(): string {
  return `revo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function dateLabel(chronicle: Chronicle): string {
  return `Año ${chronicle.currentDate.year} · Mes ${chronicle.currentDate.month}`;
}

function deriveExperienceTier(exp: number): RivalProfile['experienceTier'] {
  if (exp >= 850) return 'Leyenda';
  if (exp >= 550) return 'Temido';
  if (exp >= 300) return 'Veterano';
  if (exp >= 120) return 'Emergente';
  return 'Novato';
}

function hash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const RECRUIT_POOL = [
  'Bram el Timonel',
  'Lina Ojo-Claro',
  'Torek del Ancla',
  'Sera la Cartógrafa',
  'Goro Mano-Firme',
  'Nika Brisa-Salada',
  'Keld del Cañón',
  'Yuna la Vigía',
];

function isRivalEligible(char: CharacterSheet): boolean {
  if (char.isProtagonist || char.isCrewMember) return false;
  if (char.role === 'Rival') return true;
  return Boolean(char.rivalProfile);
}

function buildDefaultRivalProfile(char: CharacterSheet, chronicle: Chronicle): RivalProfile {
  const h = hash01(char.id);
  const heroName = chronicle.characters.find((c) => c.isProtagonist)?.name ?? 'el protagonista';
  const kind: RivalryKind = /law/i.test(char.name)
    ? 'competitiva'
    : /kidd|kid/i.test(char.name)
      ? 'personal'
      : h < 0.25
        ? 'amistosa'
        : h < 0.55
          ? 'competitiva'
          : h < 0.8
            ? 'ideologica'
            : 'personal';

  const baseExp = Math.max(40, Math.round((char.powerRating ?? 28) * 6));
  const crewName = /law/i.test(char.name)
    ? 'Piratas del Corazón'
    : /kid/i.test(char.name)
      ? 'Piratas de Kid'
      : `Banda de ${char.name.split(' ')[0]}`;

  return {
    appearance: char.alias
      ? `Porte reconocible en los puertos; muchos lo distinguen como «${char.alias}».`
      : `Rostro curtido por la sal, mirada resuelta y ropa práctica de ${char.origin}.`,
    personality: char.strengths[0]
      ? `${char.strengths[0]}, obstinado y fiel a sus propios códigos.`
      : 'Ambicioso, pragmático y difícil de intimidar.',
    backstory: char.biography,
    dream: char.wantsConscious || 'Conquistar respeto propio en el Grand Line.',
    organization: char.role === 'Marina / Gobierno' ? 'Marina' : 'Pirata independiente',
    crewName,
    crewMembers: h > 0.45 ? [RECRUIT_POOL[Math.floor(h * RECRUIT_POOL.length) % RECRUIT_POOL.length]] : [],
    skills: [char.discipline, char.signatureTechnique].filter(Boolean),
    experience: baseExp,
    experienceTier: deriveExperienceTier(baseExp),
    currentGoal: char.wantsConscious || 'Conseguir un barco más fuerte y ganar notoriedad.',
    rivalryKind: kind,
    motivation: char.wantsConscious || 'No quedarse atrás en la nueva era.',
    resources: Math.round(35 + h * 40), // 35..75
    talent: Number((0.75 + h * 0.65).toFixed(2)), // 0.75..1.40
    trajectory: char.status === 'Fallecido' ? 'desaparecido' : char.status === 'Herido grave' ? 'herido' : 'en_ascenso',
    rivalries: [heroName],
    statusNote: `Actuando en ${char.location}.`,
    wins: 0,
    losses: 0,
    lastUpdatedDay: chronicle.worldDirector?.worldDay ?? 1,
    evolutionHistory: [],
  };
}

/** Hidrata de forma perezosa y retrocompatible `rivalProfile` en los rivales de la crónica. */
export function ensureRivalProfiles(chronicle: Chronicle): Chronicle {
  let changed = false;
  const nextChars = chronicle.characters.map((ch) => {
    if (!isRivalEligible(ch)) return ch;
    if (ch.rivalProfile) return ch;
    changed = true;
    return {
      ...ch,
      rivalProfile: buildDefaultRivalProfile(ch, chronicle),
    };
  });
  return changed ? { ...chronicle, characters: nextChars } : chronicle;
}

function appendEvolution(
  profile: RivalProfile,
  entry: Omit<RivalEvolutionEntry, 'id'>,
): RivalEvolutionEntry[] {
  return [...profile.evolutionHistory, { ...entry, id: makeEvoId() }].slice(-18);
}

export interface RivalTickResult {
  chronicle: Chronicle;
  updates: Array<{ rivalId: string; rivalName: string; summary: string; kind: RivalEvolutionEntry['kind'] }>;
}

/**
 * Hace evolucionar autónomamente a los rivales persistentes mientras el jugador vive su historia.
 * - NO sube stats automáticamente solo por pasar el tiempo: depende de recursos, talento,
 *   experiencias reales, combates, derrotas y alianzas.
 * - Sin plot armor: un rival puede herirse, fracasar, abandonar su sueño, retirarse o desaparecer.
 */
export function evolvePersistentRivals(
  chronicle: Chronicle,
  options?: { daysElapsed?: number; random?: () => number; forceOneRivalId?: string; forceAction?: RivalEvolutionEntry['kind'] },
): RivalTickResult {
  const rng = options?.random ?? Math.random;
  let next = ensureRivalProfiles(chronicle);
  const day = next.worldDirector?.worldDay ?? 1;
  const dLabel = dateLabel(next);
  const heroLoc = findIsland(next.protagonist.location)?.name ?? next.protagonist.location;
  const updates: RivalTickResult['updates'] = [];

  const rivalIndices = next.characters
    .map((c, idx) => ({ c, idx }))
    .filter(({ c }) => c.rivalProfile && !c.isProtagonist && !c.isCrewMember && c.status !== 'Fallecido' && c.status !== 'Capturado');

  if (rivalIndices.length === 0) return { chronicle: next, updates };

  const days = Math.max(1, options?.daysElapsed ?? 3);
  const maxActive = options?.forceOneRivalId ? 1 : days >= 20 ? 3 : days >= 6 ? 2 : 1;
  let processed = 0;

  // Deterministic/shuffled order
  const candidates = options?.forceOneRivalId
    ? rivalIndices.filter(({ c }) => c.id === options.forceOneRivalId)
    : rivalIndices.filter(({ c }) => c.rivalProfile!.trajectory !== 'retirado' && c.rivalProfile!.trajectory !== 'desaparecido');

  if (candidates.length === 0) return { chronicle: next, updates };

  // Prefer off-island rivals so the world evolves outside the protagonist
  const offIsland = candidates.filter(({ c }) => !c.location.toLowerCase().includes(heroLoc.toLowerCase()));
  const pool = offIsland.length > 0 && !options?.forceOneRivalId ? offIsland : candidates;

  const pickedSet = new Set<string>();
  const chars = next.characters.map((c) => ({ ...c }));
  let pendingBountyUpdates: Array<{ id: string; amount: number; reason: string }> = [];

  while (processed < maxActive && pickedSet.size < pool.length) {
    const choice = pool[Math.floor(rng() * pool.length) % pool.length];
    if (pickedSet.has(choice.c.id)) continue;
    pickedSet.add(choice.c.id);
    processed += 1;

    const rival = chars[choice.idx];
    const prof = { ...rival.rivalProfile! };
    const currentIsland = findIsland(rival.location)?.name ?? rival.location;

    // Pick realistic action based on state (no blind stat bloat!)
    let action: RivalEvolutionEntry['kind'] = options?.forceAction ?? 'viaje';
    if (!options?.forceAction) {
      const r = rng();
      if (prof.trajectory === 'herido' || prof.resources < 25) {
        action = r < 0.55 ? 'viaje' : r < 0.8 ? 'derrota' : 'retiro';
      } else if (r < 0.24) {
        action = 'entrenamiento';
      } else if (r < 0.44) {
        action = 'viaje';
      } else if (r < 0.6) {
        action = 'reclutamiento';
      } else if (r < 0.82) {
        action = 'combate';
      } else if (r < 0.94) {
        action = 'alianza';
      } else {
        action = 'retiro';
      }
    }

    if (action === 'entrenamiento') {
      // Only grants meaningful growth when resources & health allow it!
      if (prof.resources >= 30 && prof.trajectory !== 'herido') {
        const expGain = Math.round((22 + rng() * 28) * prof.talent);
        const powerGain = prof.talent >= 1.05 || rng() < 0.55 ? 2 : 1;
        const nextExp = prof.experience + expGain;
        const nextPower = (rival.powerRating ?? 26) + powerGain;
        const skillNote =
          nextExp >= 300 && !prof.skills.some((s) => /haki/i.test(s))
            ? ' y empezó a manifestar Haki básico'
            : '';
        if (skillNote) prof.skills = [...prof.skills, 'Haki básico en desarrollo'];
        prof.experience = nextExp;
        prof.experienceTier = deriveExperienceTier(nextExp);
        prof.resources = Math.max(10, prof.resources - 12);
        prof.trajectory = 'en_ascenso';
        const summary = `${rival.name} invirtió sus recursos entrenando en ${currentIsland} (+${expGain} exp, poder ${nextPower}${skillNote}).`;
        prof.statusNote = summary;
        prof.evolutionHistory = appendEvolution(prof, {
          dateLabel: dLabel,
          dayStamp: day,
          location: currentIsland,
          kind: 'entrenamiento',
          summary,
        });
        chars[choice.idx] = { ...rival, powerRating: nextPower, rivalProfile: prof };
        updates.push({ rivalId: rival.id, rivalName: rival.name, summary, kind: 'entrenamiento' });
      } else {
        const summary = `${rival.name} intentó entrenar en ${currentIsland}, pero la falta de recursos frenó su progreso.`;
        prof.trajectory = 'estancado';
        prof.statusNote = summary;
        prof.evolutionHistory = appendEvolution(prof, {
          dateLabel: dLabel,
          dayStamp: day,
          location: currentIsland,
          kind: 'entrenamiento',
          summary,
        });
        chars[choice.idx] = { ...rival, rivalProfile: prof };
        updates.push({ rivalId: rival.id, rivalName: rival.name, summary, kind: 'entrenamiento' });
      }
    } else if (action === 'viaje') {
      const otherIslands = ISLANDS.filter((i) => i.name.toLowerCase() !== currentIsland.toLowerCase());
      const dest = otherIslands[Math.floor(rng() * otherIslands.length) % otherIslands.length]?.name ?? 'Sabaody';
      prof.resources = Math.min(100, prof.resources + 14);
      if (prof.trajectory === 'herido') prof.trajectory = 'estancado';
      const summary = `${rival.name} zarpó desde ${currentIsland} hacia ${dest} buscando suministros y una nueva pista para su sueño.`;
      prof.statusNote = summary;
      prof.evolutionHistory = appendEvolution(prof, {
        dateLabel: dLabel,
        dayStamp: day,
        location: dest,
        kind: 'viaje',
        summary,
      });
      chars[choice.idx] = {
        ...rival,
        location: dest,
        status: rival.status === 'Herido grave' ? 'Vivo' : rival.status,
        rivalProfile: prof,
      };
      updates.push({ rivalId: rival.id, rivalName: rival.name, summary, kind: 'viaje' });
    } else if (action === 'reclutamiento') {
      const available = RECRUIT_POOL.filter((m) => !prof.crewMembers.includes(m));
      if (available.length > 0) {
        const recruit = available[Math.floor(rng() * available.length) % available.length];
        prof.crewMembers = [...prof.crewMembers, recruit];
        prof.resources = Math.min(100, prof.resources + 10);
        prof.experience += 18;
        prof.experienceTier = deriveExperienceTier(prof.experience);
        prof.trajectory = 'en_ascenso';
        const summary = `${rival.name} sumó a ${recruit} a «${prof.crewName}» en ${currentIsland}. Su banda crece.`;
        prof.statusNote = summary;
        prof.evolutionHistory = appendEvolution(prof, {
          dateLabel: dLabel,
          dayStamp: day,
          location: currentIsland,
          kind: 'reclutamiento',
          summary,
        });
        chars[choice.idx] = { ...rival, rivalProfile: prof };
        updates.push({ rivalId: rival.id, rivalName: rival.name, summary, kind: 'reclutamiento' });
      }
    } else if (action === 'combate') {
      // Pick a valid hostile opponent (respects worldRelations!)
      const foes = chars.filter(
        (f) =>
          f.id !== rival.id &&
          !f.isProtagonist &&
          !f.isCrewMember &&
          f.status === 'Vivo' &&
          canFightLethally(next, rival, f),
      );
      const foe = foes.length > 0 ? foes[Math.floor(rng() * foes.length) % foes.length] : undefined;
      const foePower = foe ? (foe.powerRating ?? 30) : Math.max(20, (rival.powerRating ?? 26) - 4 + Math.round(rng() * 14));
      const foeLabel = foe ? foe.name : 'una patrulla rival';
      const rivalScore = (rival.powerRating ?? 26) + prof.crewMembers.length * 3 + rng() * 24;
      const foeScore = foePower + rng() * 24;
      const won = rivalScore >= foeScore;

      if (won) {
        const expGain = Math.round((35 + rng() * 30) * prof.talent);
        prof.experience += expGain;
        prof.experienceTier = deriveExperienceTier(prof.experience);
        prof.wins += 1;
        prof.resources = Math.min(100, prof.resources + 18);
        prof.trajectory = 'en_ascenso';
        const nextPower = (rival.powerRating ?? 26) + 2;
        const bountyBump = Math.round((15 + rng() * 25) * 1_000_000);
        const currentBounty = next.bountyRecords?.[rival.id]?.currentBounty ?? rival.bounty;
        const nextBounty = Math.min(3_500_000_000, currentBounty + bountyBump);
        if (!prof.rivalries.includes(foeLabel)) prof.rivalries = [...prof.rivalries, foeLabel].slice(-8);
        const summary = `${rival.name} derrotó a ${foeLabel} en ${currentIsland} (+${expGain} exp, poder ${nextPower}, nueva recompensa ${formatBountyShort(nextBounty)}).`;
        prof.statusNote = summary;
        prof.evolutionHistory = appendEvolution(prof, {
          dateLabel: dLabel,
          dayStamp: day,
          location: currentIsland,
          kind: 'combate',
          summary,
        });
        chars[choice.idx] = { ...rival, powerRating: nextPower, rivalProfile: prof };
        pendingBountyUpdates.push({
          id: rival.id,
          amount: nextBounty,
          reason: `Victoria contra ${foeLabel} en ${currentIsland}.`,
        });
        updates.push({ rivalId: rival.id, rivalName: rival.name, summary, kind: 'combate' });
      } else {
        // Real loss: injury, lost resources, possible retreat/disappearance! (NO plot armor)
        prof.losses += 1;
        prof.resources = Math.max(0, prof.resources - 26);
        const catastrophic = prof.losses >= 3 && rng() < 0.45;
        prof.trajectory = catastrophic ? 'desaparecido' : 'herido';
        const summary = catastrophic
          ? `${rival.name} sufrió una derrota devastadora ante ${foeLabel} en ${currentIsland} y se le perdió el rastro en los mares.`
          : `${rival.name} perdió un duelo duro contra ${foeLabel} en ${currentIsland}, quedando herido y con menos recursos.`;
        prof.statusNote = summary;
        prof.evolutionHistory = appendEvolution(prof, {
          dateLabel: dLabel,
          dayStamp: day,
          location: currentIsland,
          kind: 'derrota',
          summary,
        });
        chars[choice.idx] = {
          ...rival,
          status: catastrophic ? 'Desaparecido' : 'Herido grave',
          rivalProfile: prof,
        };
        updates.push({ rivalId: rival.id, rivalName: rival.name, summary, kind: 'derrota' });
      }
    } else if (action === 'alianza') {
      const allyCandidates = chars.filter(
        (x) => x.id !== rival.id && !x.isProtagonist && !x.isCrewMember && x.status === 'Vivo' && x.role !== 'Marina / Gobierno',
      );
      const ally = allyCandidates.length ? allyCandidates[Math.floor(rng() * allyCandidates.length)] : undefined;
      prof.resources = Math.min(100, prof.resources + 12);
      prof.currentGoal = ally ? `Coordinar un golpe conjunto con ${ally.name}` : 'Reorganizar sus contactos en el mercado negro';
      const summary = ally
        ? `${rival.name} forjó una alianza temporal con ${ally.name} en ${currentIsland} para ganar terreno.`
        : `${rival.name} cambió de estrategia y cerró un acuerdo discreto con comerciantes de ${currentIsland}.`;
      prof.statusNote = summary;
      prof.evolutionHistory = appendEvolution(prof, {
        dateLabel: dLabel,
        dayStamp: day,
        location: currentIsland,
        kind: 'alianza',
        summary,
      });
      chars[choice.idx] = { ...rival, rivalProfile: prof };
      updates.push({ rivalId: rival.id, rivalName: rival.name, summary, kind: 'alianza' });
    } else {
      // retiro / abandono del sueño (no plot armor!)
      if (prof.losses >= 2 || prof.resources < 20 || options?.forceAction === 'retiro') {
        prof.trajectory = 'retirado';
        prof.currentGoal = 'Alejarse del peligro y rehacer su vida lejos de la Marina.';
        const summary = `Desgastado por sus reveses, ${rival.name} abandonó temporalmente su sueño en ${currentIsland}.`;
        prof.statusNote = summary;
        prof.evolutionHistory = appendEvolution(prof, {
          dateLabel: dLabel,
          dayStamp: day,
          location: currentIsland,
          kind: 'retiro',
          summary,
        });
        chars[choice.idx] = { ...rival, rivalProfile: prof };
        updates.push({ rivalId: rival.id, rivalName: rival.name, summary, kind: 'retiro' });
      }
    }

    chars[choice.idx].rivalProfile!.lastUpdatedDay = day;
  }

  let out: Chronicle = { ...next, characters: chars };
  if (pendingBountyUpdates.length > 0) {
    out = { ...out, bountyRecords: ensureBountyRecords(out.characters, out.bountyRecords, out.currentDate) };
    for (const bu of pendingBountyUpdates) {
      out = applyBountyUpdate(out, {
        characterId: bu.id,
        newBounty: bu.amount,
        reason: bu.reason,
        date: out.currentDate,
      });
    }
  }

  return { chronicle: out, updates };
}

/**
 * Construye el contexto de reencuentro para un rival específico: resume todo lo que pasó
 * desde la última vez que se vieron (victorias, derrotas, promesas, humillaciones, tripulación).
 */
export function buildRivalReunionContext(rival: CharacterSheet): string {
  const prof = rival.rivalProfile;
  if (!prof) return '';
  const recentEvo = prof.evolutionHistory.slice(-3).map((e) => e.summary).join(' | ');
  const memories = (rival.memories ?? []).slice(-3).map((m) => m.note).join(' | ');
  return [
    `Rival ${rival.name} (${RIVALRY_KIND_LABELS[prof.rivalryKind]} · ${RIVAL_TRAJECTORY_LABELS[prof.trajectory]} · ${prof.experienceTier})`,
    `Banda: ${prof.crewName}${prof.crewMembers.length ? ` (${prof.crewMembers.join(', ')})` : ''} · Victorias/Derrotas: ${prof.wins}/${prof.losses}`,
    recentEvo ? `Evolución en separación: ${recentEvo}` : '',
    memories ? `Recuerdos compartidos: ${memories}` : '',
  ]
    .filter(Boolean)
    .join(' — ');
}

export function buildRivalsPromptContext(chronicle: Chronicle): string {
  const rivals = chronicle.characters.filter((c) => c.rivalProfile && !c.isProtagonist && !c.isCrewMember);
  if (rivals.length === 0) return '';
  const lines = ['RIVALES PERSISTENTES (evolucionan por su cuenta, sin protección de guion):'];
  for (const r of rivals.slice(0, 4)) {
    lines.push(`- ${buildRivalReunionContext(r)}`);
  }
  return lines.join('\n');
}
