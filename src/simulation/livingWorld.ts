import { tickCanon } from './canonRoute';
import type {
  CharacterSheet,
  Chronicle,
  EventImportance,
  InfoReliability,
  NewsCategory,
  OrganizationState,
  StoryDate,
  WorldEvent,
  WorldEventOutcome,
} from './types';
import { CANON_CHARACTER_CATALOG, getCanonCharacterLocationForPhase } from './characterCreation';
import { ISLANDS, findIsland } from './islands';
import {
  applyBountyUpdate,
  derivePosterStatus,
  ensureBountyRecords,
  evaluateBountyChange,
  formatBountyShort,
  syncBountyConsistency,
} from './bountySystem';
import { publishEventToNewspaper } from './newspaper';
import { canFightLethally, describeRelationRealism } from './worldRelations';
import type { Npc } from './world';

const SEA_BY_ISLAND: Record<string, string> = {
  'Villa Foosha': 'East Blue',
  'Shells Town': 'East Blue',
  'Orange Town': 'East Blue',
  Baratie: 'East Blue',
  'Arlong Park': 'East Blue',
  Loguetown: 'East Blue',
  'Whiskey Peak': 'Grand Line (Paraíso)',
  'Little Garden': 'Grand Line (Paraíso)',
  Drum: 'Grand Line (Paraíso)',
  Alabasta: 'Grand Line (Paraíso)',
  Jaya: 'Grand Line (Paraíso)',
  'Water 7': 'Grand Line (Paraíso)',
  Sabaody: 'Grand Line (Paraíso)',
  'Isla Gyojin': 'Nuevo Mundo',
  Dressrosa: 'Nuevo Mundo',
  Zou: 'Nuevo Mundo',
  Wano: 'Nuevo Mundo',
  Elbaf: 'Nuevo Mundo',
};

const CANON_ALIASES: Record<string, string> = {
  'canon-luffy': 'Sombrero de Paja',
  'canon-zoro': 'Cazador de Piratas',
  'canon-nami': 'Gata Ladrona',
  'canon-sanji': 'Pierna Negra',
  'canon-shanks': 'El Pelirrojo',
  'canon-ace': 'Puño de Fuego',
  'canon-sabo': 'Jefe de Estado Mayor',
  'canon-law': 'Cirujano de la Muerte',
  'canon-hancock': 'Emperatriz Pirata',
  'canon-garp': 'El Héroe de la Marina',
  'canon-dragon': 'El Criminal Más Buscado',
  'canon-mihawk': 'Ojos de Halcón',
  'canon-blackbeard': 'Barbanegra',
  'canon-kaido': 'La Criatura Más Fuerte',
  'canon-bigmom': 'Big Mom',
  'canon-whitebeard': 'El Hombre Más Fuerte del Mundo',
};

const CANON_BOUNTY_PRE_OVERRIDES: Record<string, number> = {
  'canon-shanks': 4_048_900_000,
  'canon-whitebeard': 5_046_000_000,
  'canon-kaido': 4_611_100_000,
  'canon-bigmom': 4_388_000_000,
  'canon-ace': 550_000_000,
  'canon-dragon': 0, // Clasificado / desconocido
  'canon-mihawk': 0, // Shichibukai congelado en pre-TS
  'canon-hancock': 80_000_000, // Congelado
  'canon-blackbeard': 0, // Oculto bajo perfil en pre-TS
  'canon-sabo': 602_000_000,
  'canon-law': 200_000_000,
};

const CANON_POWER: Record<string, number> = {
  'canon-whitebeard': 97,
  'canon-kaido': 96,
  'canon-shanks': 96,
  'canon-bigmom': 95,
  'canon-garp': 92,
  'canon-mihawk': 94,
  'canon-dragon': 93,
  'canon-blackbeard': 84,
  'canon-ace': 78,
  'canon-sabo': 82,
  'canon-law': 74,
  'canon-hancock': 77,
  'canon-luffy': 44,
  'canon-zoro': 41,
  'canon-sanji': 40,
  'canon-nami': 20,
};

const DEFAULT_YONKO_IDS_PRE = ['canon-whitebeard', 'canon-kaido', 'canon-bigmom', 'canon-shanks'];
const DEFAULT_YONKO_IDS_POST = ['canon-shanks', 'canon-kaido', 'canon-bigmom', 'canon-blackbeard'];

function makeEventId(prefix = 'wev'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function phaseFromDate(date: StoryDate): 'pre_zarpe' | 'east_blue' | 'paraiso' | 'marineford' | 'timeskip' | 'post_timeskip' | 'actual' {
  if (date.year < 1522 || (date.year === 1522 && date.month <= 1)) return 'pre_zarpe';
  if (date.year === 1522 && date.month <= 3) return 'east_blue';
  if (date.year === 1522 && date.month <= 7) return 'paraiso';
  if (date.year === 1522) return 'marineford';
  if (date.year === 1523) return 'timeskip';
  if (date.year === 1524) return 'post_timeskip';
  return 'actual';
}

function regionFromLocation(location: string): string {
  for (const [island, sea] of Object.entries(SEA_BY_ISLAND)) {
    if (location.toLowerCase().includes(island.toLowerCase())) return `${sea} · ${island}`;
  }
  if (/nuevo mundo|wano|elbaf|whole cake|hachinosu|zou|dressrosa/i.test(location)) return 'Nuevo Mundo';
  if (/east blue|foosha|shells|orange|baratie|arlong|loguetown/i.test(location)) return 'East Blue';
  if (/marineford|mariejois|mary geoise/i.test(location)) return 'Red Line / Sede Central';
  return 'Grand Line (Paraíso)';
}

function formatDateTag(date: StoryDate): string {
  return `Año ${date.year} · Mes ${date.month}`;
}

function buildCanonSheet(
  item: (typeof CANON_CHARACTER_CATALOG)[number],
  date: StoryDate,
): CharacterSheet {
  const isPost = date.year >= 1524 || (date.year === 1523 && date.month >= 10);
  const isPostMarineford = date.year >= 1523 || (date.year === 1522 && date.month >= 10);
  const phase = phaseFromDate(date);
  const rawBounty = isPost
    ? item.bountyPost || CANON_BOUNTY_PRE_OVERRIDES[item.id] || item.bountyPre
    : CANON_BOUNTY_PRE_OVERRIDES[item.id] ?? item.bountyPre;
  const status: CharacterSheet['status'] =
    item.noteIfDeceasedPostMarineford && isPostMarineford ? 'Fallecido' : 'Vivo';
  const yonkoList = isPostMarineford ? DEFAULT_YONKO_IDS_POST : DEFAULT_YONKO_IDS_PRE;
  const isYonko = status === 'Vivo' && yonkoList.includes(item.id);
  const isMarine = item.id === 'canon-garp';

  return {
    id: item.id,
    name: item.name,
    alias: CANON_ALIASES[item.id],
    role: isYonko
      ? 'Antagonista'
      : isMarine
        ? 'Marina / Gobierno'
        : item.defaultRole,
    isProtagonist: false,
    isCrewMember: false,
    race: item.race,
    status,
    birthYear: item.birthYear,
    birthMonth: item.birthMonth,
    origin: item.origin,
    location: getCanonCharacterLocationForPhase(item, phase),
    occupation: isYonko
      ? 'Emperador del Mar (Yonko)'
      : item.id === 'canon-ace'
        ? 'Comandante de la 2.ª División de Barbablanca'
        : item.id === 'canon-sabo'
          ? 'Jefe de Estado Mayor Revolucionario'
          : item.id === 'canon-dragon'
            ? 'Líder del Ejército Revolucionario'
            : item.id === 'canon-garp'
              ? 'Vicealmirante de la Marina'
              : item.id === 'canon-mihawk'
                ? 'Shichibukai · Espadachín más fuerte'
                : item.id === 'canon-hancock'
                  ? 'Shichibukai · Emperatriz de Amazon Lily'
                  : item.group === 'Sombrero de Paja'
                    ? 'Pirata de la nueva generación'
                    : 'Capitán pirata',
    bounty: rawBounty,
    wantedStatus: rawBounty > 0 ? 'Vivo o Muerto' : 'Sin recompensa',
    devilFruitName: item.devilFruitName,
    devilFruitType: item.devilFruitType,
    hakiSummary: isPost ? item.hakiPost : item.hakiPre,
    discipline: item.discipline,
    biography: `${item.name}${CANON_ALIASES[item.id] ? ` «${CANON_ALIASES[item.id]}»` : ''}. ${item.wants}`,
    wantsConscious: item.wants,
    trueNeed: item.need,
    realObstacle: isYonko ? 'La rivalidad entre los Cuatro Emperadores y el Gobierno Mundial.' : 'Los peligros de Grand Line y sus propios límites.',
    imaginedObstacle: 'Subestimar el impacto de la nueva era.',
    strengths: [item.signatureTechnique],
    weaknesses: item.devilFruitName ? ['Agua del mar', 'Kairoseki'] : [],
    limits: isYonko ? 'Exigencia de sostener vastos territorios y tripulaciones.' : 'En constante evolución.',
    signatureTechnique: item.signatureTechnique,
    relationships: [],
    arcNotes: [],
    hiddenAgenda: item.wants,
    powerRating: CANON_POWER[item.id] ?? 55,
    isYonko,
    isCanon: true,
    portraitId: item.id,
  };
}

function buildOriginalSheet(npc: Npc, date: StoryDate): CharacterSheet {
  const id = `npc-${npc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  const isMarine = /marine/i.test(npc.kind);
  const isRev = /revolucionari/i.test(npc.kind);
  return {
    id,
    name: npc.name,
    role: isMarine
      ? 'Marina / Gobierno'
      : isRev
        ? 'Aliado'
        : /rival|pirata/i.test(npc.kind)
          ? 'Rival'
          : 'Neutral',
    isProtagonist: false,
    isCrewMember: false,
    race: 'Humano',
    status: 'Vivo',
    birthYear: date.year - 24,
    birthMonth: ((npc.name.length * 3) % 12) + 1,
    origin: npc.island,
    location: npc.island,
    occupation: npc.kind.charAt(0).toUpperCase() + npc.kind.slice(1),
    bounty: Math.max(0, Math.round(npc.bounty || 0)),
    wantedStatus: npc.bounty > 0 ? 'Vivo o Muerto' : 'Sin recompensa',
    devilFruitName: '',
    devilFruitType: 'Ninguna',
    hakiSummary: npc.power >= 45 ? 'Básico en desarrollo' : 'Sin despertar',
    discipline: /espadach/i.test(npc.kind)
      ? 'Espadachín'
      : /navegante/i.test(npc.kind)
        ? 'Navegante / Clima'
        : isMarine
          ? 'Marine'
          : 'Luchador libre',
    biography: `Figura original de los mares: ${npc.kind}, ${npc.trait}. Busca ${npc.goal}.`,
    wantsConscious: npc.goal,
    trueNeed: 'Sobrevivir y dejar huella en la Gran Era.',
    realObstacle: 'La competencia en Grand Line.',
    imaginedObstacle: 'Dudar de si podrá superar a las leyendas.',
    strengths: [npc.trait],
    weaknesses: [],
    limits: 'En crecimiento fuera de escena.',
    signatureTechnique: /espadach/i.test(npc.kind) ? 'Corte del relámpago' : 'Golpe resuelto',
    relationships: [],
    arcNotes: [],
    hiddenAgenda: `Perseguir en secreto: ${npc.goal}.`,
    powerRating: npc.power,
    isCanon: false,
    portraitId: id,
  };
}

/**
 * Ensures the living Grand Line roster (Yonko, Ace, Sabo, Supernovas, Marines,
 * Revolutionaries, and original travelers) exists in chronicle.characters without
 * duplicating or overwriting existing characters.
 */
export function ensureLivingWorldRoster(chronicle: Chronicle, defaultNpcs: Npc[]): Chronicle {
  const existing = chronicle.characters.map((c) => ({ ...c }));
  const byName = new Set(existing.map((c) => c.name.toLowerCase()));
  const byId = new Set(existing.map((c) => c.id));
  const additions: CharacterSheet[] = [];

  for (const item of CANON_CHARACTER_CATALOG) {
    // Avoid duplicating e.g. char-luffy vs canon-luffy
    if (byId.has(item.id) || byName.has(item.name.toLowerCase())) continue;
    additions.push(buildCanonSheet(item, chronicle.currentDate));
    byName.add(item.name.toLowerCase());
    byId.add(item.id);
  }

  for (const npc of defaultNpcs) {
    const id = `npc-${npc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    if (byId.has(id) || byName.has(npc.name.toLowerCase())) continue;
    additions.push(buildOriginalSheet(npc, chronicle.currentDate));
    byName.add(npc.name.toLowerCase());
    byId.add(id);
  }

  // Ensure existing canon/original sheets carry powerRating, portraitId, alias if missing
  const catalogByName = new Map(CANON_CHARACTER_CATALOG.map((i) => [i.name.toLowerCase(), i]));
  const normalizedExisting = existing.map((c) => {
    const match = catalogByName.get(c.name.toLowerCase());
    return {
      ...c,
      alias: c.alias || (match ? CANON_ALIASES[match.id] : undefined),
      isCanon: c.isCanon ?? Boolean(match),
      powerRating: c.powerRating ?? (match ? CANON_POWER[match.id] : undefined),
      portraitId: c.portraitId ?? c.id,
    };
  });

  const combined = [...normalizedExisting, ...additions];

  // Hydrate Yonko seats if absent
  let yonkoSeats = Array.isArray(chronicle.yonkoSeats) ? [...chronicle.yonkoSeats] : [];
  if (yonkoSeats.length === 0) {
    const isPostMF = chronicle.currentDate.year >= 1523 || (chronicle.currentDate.year === 1522 && chronicle.currentDate.month >= 10);
    const preferred = isPostMF ? DEFAULT_YONKO_IDS_POST : DEFAULT_YONKO_IDS_PRE;
    const foundSeats: string[] = [];
    for (const id of preferred) {
      const cat = CANON_CHARACTER_CATALOG.find((x) => x.id === id);
      const sheet = combined.find((c) => c.id === id || (cat && c.name.toLowerCase() === cat.name.toLowerCase()));
      if (sheet && sheet.status === 'Vivo' && !foundSeats.includes(sheet.id)) {
        foundSeats.push(sheet.id);
      }
    }
    yonkoSeats = foundSeats.slice(0, 4);
  }

  // Conservar asiento del protagonista si ya es Emperador del Mar (permitiendo 5.º Emperador)
  const heroChar = combined.find((c) => c.isProtagonist && c.status === 'Vivo');
  if (heroChar?.isYonko && !yonkoSeats.includes(heroChar.id)) {
    yonkoSeats.push(heroChar.id);
  }

  const yonkoSet = new Set(yonkoSeats);
  const withFlags = combined.map((c) => ({
    ...c,
    isYonko: yonkoSet.has(c.id),
  }));

  // Ensure bountyRecords exist and match
  const bountyRecords = ensureBountyRecords(withFlags, chronicle.bountyRecords, chronicle.currentDate);

  // Sync legacy npcs list with live character sheets (same bounty & location)
  const syncedNpcs: Npc[] = defaultNpcs.map((base) => {
    const sheet = withFlags.find((c) => c.name.toLowerCase() === base.name.toLowerCase());
    if (!sheet) return { ...base };
    return {
      ...base,
      island: findIsland(sheet.location)?.name ?? base.island,
      power: sheet.powerRating ?? base.power,
      bounty: bountyRecords[sheet.id]?.currentBounty ?? sheet.bounty,
    };
  });

  // Preserve custom NPCs if present
  const existingNpcs = chronicle.npcs ?? [];
  for (const en of existingNpcs) {
    if (!syncedNpcs.some((s) => s.name.toLowerCase() === en.name.toLowerCase())) {
      const sheet = withFlags.find((c) => c.name.toLowerCase() === en.name.toLowerCase());
      syncedNpcs.push(
        sheet
          ? {
              ...en,
              island: findIsland(sheet.location)?.name ?? en.island,
              power: sheet.powerRating ?? en.power,
              bounty: bountyRecords[sheet.id]?.currentBounty ?? sheet.bounty,
            }
          : { ...en },
      );
    }
  }

  return syncBountyConsistency({
    ...chronicle,
    characters: withFlags,
    bountyRecords,
    yonkoSeats,
    npcs: syncedNpcs,
  });
}

function addCharacterMemory(
  char: CharacterSheet,
  date: StoryDate,
  kind: NonNullable<CharacterSheet['memories']>[number]['kind'],
  note: string,
  eventId: string,
): CharacterSheet {
  const existing = char.memories ?? [];
  if (existing.some((m) => m.note === note)) return char;
  return {
    ...char,
    lastSeenEventId: eventId,
    arcNotes: [...char.arcNotes, `${formatDateTag(date)}: ${note}`].slice(-25),
    memories: [
      ...existing,
      { id: `mem-${eventId}-${Math.random().toString(36).slice(2, 5)}`, dateLabel: formatDateTag(date), kind, note },
    ].slice(-20),
  };
}

function adjustOrganization(
  orgs: OrganizationState[] | undefined,
  nameMatch: string,
  delta: number,
  note: string,
  date: StoryDate,
): OrganizationState[] {
  if (!orgs) return [];
  return orgs.map((org) => {
    if (!org.name.toLowerCase().includes(nameMatch.toLowerCase())) return org;
    return {
      ...org,
      reputationScore: Math.max(-100, Math.min(100, org.reputationScore + delta)),
      lastNote: `${formatDateTag(date)}: ${note}`,
    };
  });
}

/**
 * Core unified pipeline:
 * 1. Register a real WorldEvent.
 * 2. Apply deterministic world outcome (winner/loser status, Yonko seat transfer, memories, locations, organizations).
 * 3. Evaluate & apply coherent bounty updates with immutable history.
 * 4. Publish to Diario Económico Mundial if public-worthy (no duplicates ever).
 */
export function recordAndProcessWorldEvent(
  chronicle: Chronicle,
  draft: Omit<WorldEvent, 'id' | 'publicationState'>,
  publishOptions?: {
    reliability?: InfoReliability;
    headline?: string;
    subtitle?: string;
    extraNote?: string;
    source?: string;
    delayMonths?: number;
    skipTimelineMirror?: boolean;
  },
): { chronicle: Chronicle; event: WorldEvent } {
  const eventId = makeEventId('wev');
  const event: WorldEvent = {
    ...draft,
    id: eventId,
    publicationState: draft.isPublicWorthy && draft.importance !== 'menor' ? 'pendiente' : 'sin_publicar',
  };

  let next: Chronicle = {
    ...chronicle,
    worldEvents: [...(chronicle.worldEvents ?? []), event].slice(-160),
  };

  const featuredBountyIds: string[] = [];
  const outcome = event.outcome;

  if (outcome) {
    // 1. Apply status / location / Yonko seat transfer / memories
    let nextSeats = [...(next.yonkoSeats ?? [])];
    let nextChars = next.characters.map((c) => ({ ...c }));

    if (outcome.loserId && outcome.loserStatus) {
      nextChars = nextChars.map((c) =>
        c.id === outcome.loserId
          ? addCharacterMemory(
              { ...c, status: outcome.loserStatus! },
              event.date,
              outcome.loserStatus === 'Fallecido' ? 'derrota' : 'humillacion',
              outcome.memoryNote || `Cayó ante un rival en ${event.location}.`,
              eventId,
            )
          : c,
      );
      if (outcome.loserStatus === 'Fallecido' || outcome.loserStatus === 'Capturado') {
        nextSeats = nextSeats.filter((id) => id !== outcome.loserId);
        nextChars = nextChars.map((c) => (c.id === outcome.loserId ? { ...c, isYonko: false } : c));
      }
    }

    if (outcome.winnerId) {
      nextChars = nextChars.map((c) =>
        c.id === outcome.winnerId
          ? addCharacterMemory(
              { ...c, powerRating: Math.max(1, (c.powerRating ?? 40) + (event.importance === 'historico' ? 8 : 3)) },
              event.date,
              'victoria',
              outcome.memoryNote || `Protagonizó ${event.title} en ${event.location}.`,
              eventId,
            )
          : c,
      );
    }

    if (outcome.titleGranted) {
      const { characterId, title, isYonkoSeat, replacedId } = outcome.titleGranted;
      if (isYonkoSeat) {
        if (replacedId) nextSeats = nextSeats.filter((id) => id !== replacedId);
        if (!nextSeats.includes(characterId)) nextSeats.push(characterId);
        const hasProtagonist = nextSeats.some((id) =>
          nextChars.some((c) => c.id === id && c.isProtagonist),
        );
        const maxSeats = hasProtagonist ? 5 : 4;
        if (nextSeats.length > maxSeats) {
          // Never evict the protagonist automatically
          const dropIdx = nextSeats.findIndex(
            (id) => !nextChars.some((c) => c.id === id && c.isProtagonist),
          );
          if (dropIdx >= 0) nextSeats.splice(dropIdx, 1);
          else nextSeats = nextSeats.slice(-maxSeats);
        }
      }
      nextChars = nextChars.map((c) => {
        if (c.id === characterId) {
          return {
            ...c,
            occupation: title,
            isYonko: isYonkoSeat ? true : c.isYonko,
            alias: isYonkoSeat ? c.alias || 'Emperador del Mar' : c.alias,
          };
        }
        if (replacedId && c.id === replacedId && isYonkoSeat) {
          return {
            ...c,
            isYonko: false,
            occupation: c.status === 'Fallecido' ? `Ex-Emperador (fallecido)` : `Ex-Emperador`,
          };
        }
        return c;
      });
    }

    if (outcome.locationChange?.length) {
      for (const lc of outcome.locationChange) {
        nextChars = nextChars.map((c) =>
          c.id === lc.characterId ? { ...c, location: lc.location } : c,
        );
      }
    }

    if (outcome.reputationChanges?.length) {
      let nextOrgs = next.organizations ?? [];
      for (const rc of outcome.reputationChanges) {
        nextOrgs = adjustOrganization(nextOrgs, rc.organizationName, rc.delta, rc.note, event.date);
      }
      next = { ...next, organizations: nextOrgs };
    }

    next = {
      ...next,
      characters: nextChars,
      yonkoSeats: nextSeats,
    };

    // 2. Apply explicit bounty multipliers first (e.g. Ace kills Yonko => ×3!)
    if (outcome.bountyMultipliers?.length) {
      for (const bm of outcome.bountyMultipliers) {
        const target = next.characters.find((c) => c.id === bm.characterId);
        if (!target) continue;
        const currentRec = ensureBountyRecords(next.characters, next.bountyRecords, event.date)[target.id];
        const base = Math.max(currentRec.currentBounty, target.bounty, 100_000_000);
        const targetBounty = Math.min(
          5_600_000_000,
          Math.max(bm.minFloor ?? 0, Math.round((base * bm.multiplier) / 1_000_000) * 1_000_000),
        );
        const prevBounty = currentRec.currentBounty;
        next = applyBountyUpdate(next, {
          characterId: target.id,
          newBounty: targetBounty,
          reason: bm.reason,
          date: event.date,
          eventId,
        });
        if (next.bountyRecords?.[target.id]?.currentBounty !== prevBounty) {
          featuredBountyIds.push(target.id);
        }
      }
    }

    // 3. Evaluate automatic bounty bump for winner if not already multiplied
    if (outcome.winnerId && !featuredBountyIds.includes(outcome.winnerId)) {
      const winner = next.characters.find((c) => c.id === outcome.winnerId);
      const loser = outcome.loserId ? next.characters.find((c) => c.id === outcome.loserId) : undefined;
      if (winner) {
        const curRec = ensureBountyRecords(next.characters, next.bountyRecords, event.date)[winner.id];
        const evalRes = evaluateBountyChange({
          character: winner,
          currentBounty: curRec.currentBounty,
          importance: event.importance,
          defeatedPower: loser?.powerRating,
          defeatedIsYonko: Boolean(loser && chronicle.yonkoSeats?.includes(loser.id)),
          isAgainstMarineOrGov: event.category === 'marina' || event.category === 'gobierno' || event.category === 'revolucionarios',
          isPublic: event.isPublicWorthy,
          reason: `${event.title} (${event.location}).`,
        });
        if (evalRes.shouldChange) {
          next = applyBountyUpdate(next, {
            characterId: winner.id,
            newBounty: evalRes.newBounty,
            reason: evalRes.reason,
            date: event.date,
            eventId,
          });
          featuredBountyIds.push(winner.id);
        }
      }
    }

    // If loser died or was captured, sync their poster status immediately
    if (outcome.loserId && (outcome.loserStatus === 'Fallecido' || outcome.loserStatus === 'Capturado')) {
      const loser = next.characters.find((c) => c.id === outcome.loserId);
      if (loser) {
        const curRec = ensureBountyRecords(next.characters, next.bountyRecords, event.date)[loser.id];
        const nextStatus = derivePosterStatus(loser, curRec.currentBounty);
        next = applyBountyUpdate(next, {
          characterId: loser.id,
          newBounty: curRec.currentBounty,
          reason:
            outcome.loserStatus === 'Fallecido'
              ? `Confirmado fallecido tras ${event.title}.`
              : `Capturado tras ${event.title}.`,
          date: event.date,
          eventId,
          posterStatus: nextStatus,
        });
        if (curRec.currentBounty > 0) featuredBountyIds.push(loser.id);
      }
    }
  }

  // Ensure consistency before publishing
  next = syncBountyConsistency(next);

  // Build bounty addendum for article text
  const bountyNotes = featuredBountyIds
    .map((id) => {
      const c = next.characters.find((x) => x.id === id);
      const r = next.bountyRecords?.[id];
      if (!c || !r) return null;
      if (r.posterStatus === 'Fallecido') return `Cartel de ${c.name}: marcado como FALLECIDO.`;
      if (r.posterStatus === 'Capturado') return `Cartel de ${c.name}: marcado como CAPTURADO.`;
      return `Nueva recompensa de ${c.name}: ${formatBountyShort(r.currentBounty)} (antes ${formatBountyShort(r.previousBounty)}).`;
    })
    .filter(Boolean)
    .join(' ');

  if (event.isPublicWorthy && event.importance !== 'menor') {
    const published = publishEventToNewspaper(next, eventId, {
      publishedDate: event.date,
      headline: publishOptions?.headline,
      subtitle: publishOptions?.subtitle,
      source: publishOptions?.source,
      reliability: publishOptions?.reliability,
      extraNote: [publishOptions?.extraNote, bountyNotes].filter(Boolean).join(' '),
      featuredBountyIds,
      portraitCharacterId:
        outcome?.winnerId ?? outcome?.loserId ?? event.actorIds[0],
    });
    next = published.chronicle;
  }

  // Mirror live event into timeline only if historic/mundial/involves crew/protagonist
  if (!publishOptions?.skipTimelineMirror && (event.importance === 'historico' || event.involvesProtagonist)) {
    const alreadyInTimeline = next.timeline.some((t) => t.id === `tl-${eventId}`);
    if (!alreadyInTimeline) {
      next = {
        ...next,
        timeline: [
          ...next.timeline,
          {
            id: `tl-${eventId}`,
            date: event.date,
            sceneType: event.importance === 'historico' ? 'Clímax' : 'Exploración',
            location: event.location,
            title: event.title,
            summary: event.summary,
            consequences: bountyNotes ? [bountyNotes] : [],
            involvedCharacterIds: event.actorIds,
            offscreenNote: event.involvesProtagonist ? undefined : 'Suceso mundial fuera de escena.',
          },
        ],
      };
    }
  }

  return { chronicle: next, event };
}

function nextIslandFor(location: string, rng: () => number): string {
  const idx = ISLANDS.findIndex((i) => location.toLowerCase().includes(i.name.toLowerCase()));
  if (idx < 0) return ISLANDS[Math.floor(rng() * ISLANDS.length)].name;
  const step = rng() < 0.7 ? 1 : -1;
  return ISLANDS[Math.min(ISLANDS.length - 1, Math.max(0, idx + step))].name;
}

interface DynamicEventBlueprint {
  category: NewsCategory;
  importance: EventImportance;
  pick: (c: Chronicle, rng: () => number) => {
    title: string;
    summary: string;
    location: string;
    region: string;
    actorIds: string[];
    actorNames: string[];
    reliability: InfoReliability;
    source?: string;
    outcome?: WorldEventOutcome;
    isPublicWorthy?: boolean;
    extraNote?: string;
  } | null;
}

const GRAND_LINE_EVENTS: DynamicEventBlueprint[] = [
  // 1. Yonko Fall & Succession (Ace, Blackbeard, Shanks, Law, Sabo, rising rival!)
  {
    category: 'yonko',
    importance: 'historico',
    pick: (c, rng) => {
      const yonkos = (c.yonkoSeats ?? [])
        .map((id) => c.characters.find((x) => x.id === id && x.status === 'Vivo'))
        .filter((x): x is CharacterSheet => Boolean(x));
      if (yonkos.length === 0) return null;

      // Challengers: high-power non-Yonko living pirates/commanders (Ace, Blackbeard, Law, Sabo, or strong OC)
      const challengers = c.characters.filter(
        (x) =>
          !x.isProtagonist &&
          !x.isYonko &&
          x.status === 'Vivo' &&
          x.role !== 'Marina / Gobierno' &&
          (x.powerRating ?? 0) >= 65,
      );
      if (challengers.length === 0) return null;

      const challenger = challengers[Math.floor(rng() * challengers.length)];
      const fallen = yonkos[Math.floor(rng() * yonkos.length)];
      const seaLoc = rng() < 0.5 ? 'Wano' : rng() < 0.5 ? 'Isla del Nuevo Mundo' : 'Elbaf';

      // Realism guard: bonded canon allies (e.g. Luffy/Shanks, Ace/Whitebeard) never kill each other
      if (!canFightLethally(c, challenger, fallen)) {
        const reunionNote = describeRelationRealism(challenger, fallen);
        return {
          title: `Encuentro entre aliados: ${challenger.name} y ${fallen.name}`,
          summary: `En aguas de ${seaLoc}, las flotas de ${challenger.name} y ${fallen.name} se cruzaron sin intención hostil: ${reunionNote}.`,
          location: seaLoc,
          region: 'Nuevo Mundo',
          actorIds: [challenger.id, fallen.id],
          actorNames: [challenger.name, fallen.name],
          reliability: 'confirmado',
          outcome: {
            memoryNote: `Reencuentro amistoso con ${fallen.name} en ${seaLoc}.`,
          },
          extraNote: `Los observadores de la Marina temen una cooperación más estrecha entre ambos.`,
        };
      }

      // Real power factor + genuinely rare heavyweight lethality (no constant Yonko deaths!)
      const cPower = (challenger.powerRating ?? 70) + rng() * 24;
      const yPower = (fallen.powerRating ?? 95) + rng() * 28;
      const killed = cPower >= yPower && rng() < 0.25;

      if (!killed) {
        return {
          title: `Choque titánico: ${challenger.name} se mide con ${fallen.name}`,
          summary: `En aguas de ${seaLoc}, ${challenger.name} se cruzó en batalla contra la flota de ${fallen.name}. Tras partir el cielo con su choque, ambos bandos se retiraron heridos pero vivos; el mundo entero contiene el aliento.`,
          location: seaLoc,
          region: 'Nuevo Mundo',
          actorIds: [challenger.id, fallen.id],
          actorNames: [challenger.name, fallen.name],
          reliability: 'confirmado',
          outcome: {
            winnerId: cPower >= yPower ? challenger.id : fallen.id,
            memoryNote: `Sobrevivió a un choque directo contra ${fallen.name} en ${seaLoc}.`,
            reputationChanges: [
              { organizationName: 'Marina', delta: -4, note: `Alerta máxima tras el choque entre ${challenger.name} y ${fallen.name}.` },
            ],
          },
          extraNote: `Ambos siguen en pie; los analistas de la Marina prevén repercusiones en los próximos meses.`,
        };
      }

      const prevBounty = c.bountyRecords?.[challenger.id]?.currentBounty ?? challenger.bounty;
      const targetMultiplier = prevBounty > 0 ? 3 : 1;
      const minFloor = 2_400_000_000;

      return {
        title: `¡CAE UN EMPERADOR! ${challenger.name} derrota y mata a ${fallen.name}`,
        summary: `En una batalla que partió el cielo sobre ${seaLoc}, ${challenger.name} acabó con el reinado de ${fallen.name}. Los mares contienen el aliento: un nuevo Emperador reclama sus territorios y el Gobierno Mundial emite una edición extraordinaria de urgencia.`,
        location: seaLoc,
        region: 'Nuevo Mundo',
        actorIds: [challenger.id, fallen.id],
        actorNames: [challenger.name, fallen.name],
        reliability: 'confirmado',
        source: 'Edición Extra · Red Central de Gaviotas Mensajeras',
        outcome: {
          winnerId: challenger.id,
          loserId: fallen.id,
          loserStatus: 'Fallecido',
          titleGranted: {
            characterId: challenger.id,
            title: 'Emperador del Mar (Yonko)',
            isYonkoSeat: true,
            replacedId: fallen.id,
          },
          bountyMultipliers: [
            {
              characterId: challenger.id,
              multiplier: targetMultiplier,
              minFloor,
              reason: `Asesinó al Emperador ${fallen.name} en ${seaLoc} y tomó su asiento como nuevo Yonko (recompensa multiplicada).`,
            },
          ],
          memoryNote: `Mató a ${fallen.name} en ${seaLoc} y se coronó como nuevo Emperador del Mar.`,
          reputationChanges: [
            { organizationName: 'Gobierno Mundial', delta: -18, note: `Pánico en Mary Geoise por el ascenso de ${challenger.name}.` },
            { organizationName: 'Marina', delta: -12, note: `El equilibrio de los Tres Grandes Poderes se ha roto.` },
          ],
        },
        extraNote: `${challenger.name} es declarado oficialmente uno de los Cuatro Emperadores.`,
      };
    },
  },

  // 2. Rival vs Rival or Original Pirate Duel
  {
    category: 'rivales',
    importance: 'regional',
    pick: (c, rng) => {
      const heroLoc = findIsland(c.protagonist.location)?.name;
      const fighters = c.characters.filter(
        (x) =>
          !x.isProtagonist &&
          !x.isCrewMember &&
          x.status === 'Vivo' &&
          x.role !== 'Marina / Gobierno' &&
          !/médico|comerciante|navegante|tabernera/i.test(x.occupation) &&
          (!heroLoc || !x.location.toLowerCase().includes(heroLoc.toLowerCase())),
      );
      if (fighters.length < 2) return null;
      const a = fighters[Math.floor(rng() * fighters.length)];
      const others = fighters.filter(
        (x) =>
          x.id !== a.id &&
          Math.abs((x.powerRating ?? 30) - (a.powerRating ?? 30)) <= 45 &&
          canFightLethally(c, a, x),
      );
      if (others.length === 0) return null;
      const b = others[Math.floor(rng() * others.length)];
      const island = findIsland(a.location)?.name ?? nextIslandFor(a.location, rng);
      const [win, lose] = (a.powerRating ?? 30) + rng() * 26 >= (b.powerRating ?? 30) + rng() * 26 ? [a, b] : [b, a];
      const nextLoc = nextIslandFor(island, rng);
      const isRumor = rng() < 0.35;

      return {
        title: `${win.name} vence a ${lose.name} en ${island}`,
        summary: `Un duelo sin tregua sacudió el puerto de ${island}: ${win.name} impuso su técnica sobre ${lose.name}, quien tuvo que zarpar herido rumbo a ${nextLoc}.`,
        location: island,
        region: regionFromLocation(island),
        actorIds: [win.id, lose.id],
        actorNames: [win.name, lose.name],
        reliability: isRumor ? 'rumor' : 'confirmado',
        outcome: {
          winnerId: win.id,
          loserId: lose.id,
          locationChange: [{ characterId: lose.id, location: nextLoc }],
          memoryNote: `Duelo en ${island}: ${win.name} superó a ${lose.name}.`,
        },
      };
    },
  },

  // 3. Marine Operation / Capture / Cover-up
  {
    category: 'marina',
    importance: 'mundial',
    pick: (c, rng) => {
      const marines = c.characters.filter(
        (x) => !x.isProtagonist && x.status === 'Vivo' && x.role === 'Marina / Gobierno',
      );
      const targets = c.characters.filter(
        (x) =>
          !x.isProtagonist &&
          !x.isCrewMember &&
          !x.isYonko &&
          x.status === 'Vivo' &&
          x.bounty > 0 &&
          x.bounty < 300_000_000,
      );
      if (marines.length === 0) return null;
      const marine = marines[Math.floor(rng() * marines.length)];
      const target = targets.length > 0 ? targets[Math.floor(rng() * targets.length)] : null;
      const island = target ? findIsland(target.location)?.name ?? 'Sabaody' : 'Sabaody';
      const captureSuccess = Boolean(target && (marine.powerRating ?? 60) > (target.powerRating ?? 40) + 18 && rng() < 0.35);

      if (captureSuccess && target) {
        return {
          title: `La Marina captura a ${target.name} en ${island}`,
          summary: `Una flota encabezada por ${marine.name} acorraló a ${target.name} tras una persecución de tres días cerca de ${island}. El detenido será escoltado hacia Impel Down.`,
          location: island,
          region: regionFromLocation(island),
          actorIds: [marine.id, target.id],
          actorNames: [marine.name, target.name],
          reliability: 'confirmado',
          source: 'Comunicado oficial de la Marina',
          outcome: {
            winnerId: marine.id,
            loserId: target.id,
            loserStatus: 'Capturado',
            memoryNote: `Capturado por ${marine.name} en ${island}.`,
            reputationChanges: [{ organizationName: 'Marina', delta: 4, note: `Operación exitosa contra ${target.name}.` }],
          },
        };
      }

      const isManipulated = rng() < 0.28;
      return {
        title: isManipulated
          ? `Mary Geoise asegura haber restablecido el orden en ${island}`
          : `Movilización naval de ${marine.name} cerca de ${island}`,
        summary: isManipulated
          ? `Un despacho del Gobierno Mundial atribuye a la Marina la paz en ${island}, omitiendo enfrentamientos con piratas locales y pérdidas en sus muelles.`
          : `Varios acorazados bajo el mando de ${marine.name} reforzaron la vigilancia en ${island}, elevando la tensión con contrabandistas y capitanes novatos.`,
        location: island,
        region: regionFromLocation(island),
        actorIds: [marine.id],
        actorNames: [marine.name],
        reliability: isManipulated ? 'manipulado' : 'incompleto',
        source: isManipulated ? 'Comunicado oficial de Mary Geoise' : 'Parte filtrado de la Marina',
      };
    },
  },

  // 4. Revolutionary Campaign / Kingdom Conflict
  {
    category: 'revolucionarios',
    importance: 'mundial',
    pick: (c, rng) => {
      const revs = c.characters.filter(
        (x) =>
          !x.isProtagonist &&
          x.status === 'Vivo' &&
          /revolucionari|dragon|sabo|iria/i.test(`${x.name} ${x.occupation}`),
      );
      if (revs.length === 0) return null;
      const actor = revs[Math.floor(rng() * revs.length)];
      const kingdoms = ['Alabasta', 'Dressrosa', 'Drum', 'Water 7'];
      const kingdom = kingdoms[Math.floor(rng() * kingdoms.length)];
      const revoltSuccess = rng() < 0.55;
      return {
        title: revoltSuccess
          ? `Alzamiento en ${kingdom}: señalan a ${actor.name}`
          : `Tensión en las fronteras de ${kingdom} por rumores revolucionarios`,
        summary: revoltSuccess
          ? `Los tributos destinados a los Nobles Mundiales fueron interceptados en ${kingdom}. Fuentes portuarias aseguran que ${actor.name} coordinó la operación antes de desaparecer en la niebla.`
          : `La guardia real de ${kingdom} redobló controles tras detectarse panfletos vinculados al Ejército Revolucionario y movimientos atribuibles a ${actor.name}.`,
        location: kingdom,
        region: regionFromLocation(kingdom),
        actorIds: [actor.id],
        actorNames: [actor.name],
        reliability: revoltSuccess ? 'confirmado' : 'rumor',
        outcome: revoltSuccess
          ? {
              winnerId: actor.id,
              memoryNote: `Golpe revolucionario atribuido en ${kingdom}.`,
              reputationChanges: [
                { organizationName: 'Revolucionario', delta: 6, note: `Aumento de influencia en ${kingdom}.` },
                { organizationName: 'Gobierno Mundial', delta: -5, note: `Pérdida de tributo celestial en ${kingdom}.` },
              ],
            }
          : undefined,
      };
    },
  },

  // 5. Separated Nakama Deed
  {
    category: 'rivales',
    importance: 'local',
    pick: (c, rng) => {
      const heroLoc = findIsland(c.protagonist.location)?.name;
      const awayCrew = c.characters.filter(
        (x) =>
          x.isCrewMember &&
          !x.isProtagonist &&
          x.status === 'Vivo' &&
          (!heroLoc || !x.location.toLowerCase().includes(heroLoc.toLowerCase())),
      );
      if (awayCrew.length === 0) return null;
      const nakama = awayCrew[Math.floor(rng() * awayCrew.length)];
      const island = findIsland(nakama.location)?.name ?? 'Sabaody';
      return {
        title: `${nakama.name} se deja notar en ${island}`,
        summary: `Mientras navega separado de su capitán, ${nakama.name} resolvió un altercado contra cobradores locales en ${island} y dejó el nombre de su tripulación en boca del puerto.`,
        location: island,
        region: regionFromLocation(island),
        actorIds: [nakama.id],
        actorNames: [nakama.name],
        reliability: rng() < 0.5 ? 'confirmado' : 'rumor',
        outcome: {
          winnerId: nakama.id,
          memoryNote: `Actuó por su cuenta en ${island} lejos del capitán.`,
        },
      };
    },
  },

  // 6. Kingdom Politics / Alliance / Disappearance
  {
    category: 'alianza',
    importance: 'regional',
    pick: (c, rng) => {
      const candidates = c.characters.filter(
        (x) => !x.isProtagonist && x.status === 'Vivo' && !x.isYonko && (x.bounty > 0 || x.isCanon),
      );
      if (candidates.length < 2) return null;
      const a = candidates[Math.floor(rng() * candidates.length)];
      const b = candidates.find((x) => x.id !== a.id && x.role === a.role) ?? candidates.find((x) => x.id !== a.id);
      if (!b) return null;
      const island = ['Sabaody', 'Jaya', 'Water 7', 'Dressrosa'][Math.floor(rng() * 4)];
      return {
        title: `Pacto secreto entre ${a.name} y ${b.name}`,
        summary: `En una taberna apartada de ${island}, informantes vieron a ${a.name} y ${b.name} brindar bajo la misma mesa. Si forman una alianza, la Marina tendrá que reevaluar el equilibrio regional.`,
        location: island,
        region: regionFromLocation(island),
        actorIds: [a.id, b.id],
        actorNames: [a.name, b.name],
        reliability: 'rumor',
        outcome: {
          memoryNote: `Acuerdo no confirmado con ${b.name} en ${island}.`,
        },
      };
    },
  },

  // 7. Minor unpublished local event (demonstrates realism: not everything hits the news!)
  {
    category: 'original',
    importance: 'menor',
    pick: (c, rng) => {
      const traveler = c.characters.find((x) => !x.isProtagonist && x.id.startsWith('npc-') && x.status === 'Vivo');
      if (!traveler) return null;
      const dest = nextIslandFor(traveler.location, rng);
      return {
        title: `Travesía discreta de ${traveler.name}`,
        summary: `${traveler.name} reabasteció víveres sin llamar la atención y partió rumbo a ${dest}.`,
        location: dest,
        region: regionFromLocation(dest),
        actorIds: [traveler.id],
        actorNames: [traveler.name],
        reliability: 'confirmado',
        isPublicWorthy: false,
        outcome: {
          locationChange: [{ characterId: traveler.id, location: dest }],
        },
      };
    },
  },
];

/**
 * Simulates months of a genuinely alive One Piece world:
 * - Hydrates canon + original actors if absent.
 * - Moves independent actors between islands.
 * - Generates real WorldEvents (duels, Marine ops, Revolutionary actions,
 *   alliances, separated nakama deeds, AND rare historic Yonko falls/successions!).
 * - Evaluates bounties coherently, keeps immutable history, updates memories.
 * - Publishes major/public events to Diario Económico Mundial without duplicates.
 */
export function simulateWorldMonths(
  chronicle: Chronicle,
  months: number,
  defaultNpcs: Npc[],
  random: () => number = Math.random,
  options?: { forceMajorEvent?: boolean },
): { chronicle: Chronicle; generatedEvents: WorldEvent[] } {
  let next = ensureLivingWorldRoster(chronicle, defaultNpcs);
  const generatedEvents: WorldEvent[] = [];
  const safeMonths = Math.max(0, Math.min(120, Math.round(months)));
  if (safeMonths === 0 && !options?.forceMajorEvent) {
    return { chronicle: next, generatedEvents };
  }

  const ticks = Math.max(1, safeMonths);

  for (let t = 0; t < ticks; t++) {
    // Occasional gentle training progression for non-protagonist roaming characters
    next = {
      ...next,
      characters: next.characters.map((c) => {
        if (c.isProtagonist || c.status !== 'Vivo' || c.isCrewMember) return c;
        if (random() < 0.38) {
          return { ...c, powerRating: Math.max(1, (c.powerRating ?? 35) + (random() < 0.3 ? 2 : 1)) };
        }
        return c;
      }),
    };

    // Determine how many events happen this tick (1-2 per simulated month keeps news vibrant)
    const eventCount = options?.forceMajorEvent ? 1 : random() < 0.35 ? 2 : 1;

    for (let e = 0; e < eventCount; e++) {
      // Heavyweight Yonko clash is now genuinely rare (~3% per month, ~18% on forced major event)
      let blueprint: DynamicEventBlueprint;
      if (options?.forceMajorEvent && random() < 0.18) {
        blueprint = GRAND_LINE_EVENTS[0]; // Historic Yonko event
      } else {
        const roll = random();
        if (roll < 0.03) blueprint = GRAND_LINE_EVENTS[0]; // Rare Yonko clash / fall
        else if (roll < 0.30) blueprint = GRAND_LINE_EVENTS[1]; // Rival duel
        else if (roll < 0.54) blueprint = GRAND_LINE_EVENTS[2]; // Marine op / cover-up
        else if (roll < 0.72) blueprint = GRAND_LINE_EVENTS[3]; // Revolutionary / kingdom
        else if (roll < 0.80) blueprint = GRAND_LINE_EVENTS[4]; // Separated nakama
        else if (roll < 0.90) blueprint = GRAND_LINE_EVENTS[5]; // Alliance / rumor
        else blueprint = GRAND_LINE_EVENTS[6]; // Minor unpublished event
      }

      const payload = blueprint.pick(next, random);
      if (!payload) continue;

      const isPublicWorthy = payload.isPublicWorthy ?? blueprint.importance !== 'menor';
      const result = recordAndProcessWorldEvent(
        next,
        {
          date: { ...next.currentDate },
          region: payload.region,
          location: payload.location,
          category: blueprint.category,
          importance: blueprint.importance,
          title: payload.title,
          summary: payload.summary,
          actorIds: payload.actorIds,
          actorNames: payload.actorNames,
          involvesProtagonist: payload.actorIds.some((id) =>
            next.characters.some((c) => c.id === id && c.isProtagonist),
          ),
          isPublicWorthy,
          sourceType: 'simulacion_mundo',
          reliabilityOverride: payload.reliability,
          outcome: payload.outcome,
        },
        {
          reliability: payload.reliability,
          source: payload.source,
          extraNote: payload.extraNote,
        },
      );

      next = result.chronicle;
      generatedEvents.push(result.event);
    }

    // La ruta canon manda sobre lo que el azar haya movido este mes. El mes simulado
    // puede ser anterior a la fecha actual cuando se salta mucho tiempo de una vez.
    const today = next.currentDate;
    const back = safeMonths > 0 ? ticks - 1 - t : 0;
    const total = (today.year - 1) * 12 + today.month - 1 - back;
    next = { ...tickCanon({ ...next, currentDate: { year: Math.floor(total / 12) + 1, month: (total % 12) + 1 } }, random), currentDate: today };
  }

  // Re-sync legacy npcs snapshot with final locations/bounties/powers
  const syncedNpcs = (next.npcs ?? []).map((npc) => {
    const sheet = next.characters.find((c) => c.name.toLowerCase() === npc.name.toLowerCase());
    if (!sheet) return npc;
    return {
      ...npc,
      island: findIsland(sheet.location)?.name ?? npc.island,
      power: sheet.powerRating ?? npc.power,
      bounty: next.bountyRecords?.[sheet.id]?.currentBounty ?? sheet.bounty,
    };
  });

  return {
    chronicle: { ...next, npcs: syncedNpcs },
    generatedEvents,
  };
}

export const YONKO_ELIGIBILITY_BOUNTY = 1_500_000_000;
export const YONKO_ELIGIBILITY_POWER = 95;

export function deriveProtagonistPower(chronicle: Chronicle): number {
  const hero = chronicle.characters.find((c) => c.isProtagonist);
  if (typeof hero?.powerRating === 'number' && hero.powerRating > 0) return hero.powerRating;
  const p = chronicle.protagonist;
  const attrAvg =
    (p.attributes.fuerza +
      p.attributes.resistencia +
      p.attributes.velocidad +
      p.attributes.percepcion +
      p.attributes.voluntad) /
    5;
  const hakiScore =
    p.haki.kenbunshoku * 0.2 +
    p.haki.busoshoku * 0.22 +
    (p.haki.haoshoku ? p.haki.haoshokuLevel * 0.25 : 0);
  const fruitScore = p.devilFruit.hasFruit
    ? p.devilFruit.mastery * 0.2 + (p.devilFruit.awakened ? 15 : 0)
    : 0;
  return Math.round(attrAvg * 2.2 + hakiScore + fruitScore);
}

export function isEligibleForYonko(chronicle: Chronicle, characterId: string): boolean {
  const ch = chronicle.characters.find((c) => c.id === characterId);
  if (!ch || ch.status !== 'Vivo' || ch.isYonko || chronicle.yonkoSeats?.includes(ch.id)) {
    return false;
  }
  const bounty = ch.isProtagonist
    ? Math.max(chronicle.protagonist.bounty, ch.bounty, chronicle.bountyRecords?.[ch.id]?.currentBounty ?? 0)
    : Math.max(ch.bounty, chronicle.bountyRecords?.[ch.id]?.currentBounty ?? 0);
  const power = ch.isProtagonist ? deriveProtagonistPower(chronicle) : ch.powerRating ?? 0;
  return bounty >= YONKO_ELIGIBILITY_BOUNTY || power >= YONKO_ELIGIBILITY_POWER;
}

/**
 * Asciende oficialmente a un personaje (incluido el protagonista) al rango de
 * Emperador del Mar (Yonko), lo incluye en `yonkoSeats` y publica una Edición Extra
 * en el Diario Económico Mundial.
 */
export function promoteCharacterToYonko(
  chronicle: Chronicle,
  characterId: string,
  reason?: string,
  replacedId?: string,
): { chronicle: Chronicle; ok: boolean; message: string } {
  const target = chronicle.characters.find((c) => c.id === characterId);
  if (!target || target.status !== 'Vivo') {
    return { chronicle, ok: false, message: 'Personaje no disponible para ser proclamado Yonko.' };
  }
  if (target.isYonko && chronicle.yonkoSeats?.includes(target.id)) {
    return { chronicle, ok: false, message: `${target.name} ya figura como Emperador del Mar.` };
  }

  const isFifth = !replacedId && (chronicle.yonkoSeats?.length ?? 0) >= 4;
  const currentBounty = target.isProtagonist
    ? Math.max(chronicle.protagonist.bounty, target.bounty, chronicle.bountyRecords?.[target.id]?.currentBounty ?? 0)
    : Math.max(target.bounty, chronicle.bountyRecords?.[target.id]?.currentBounty ?? 0);
  const newBounty = Math.max(currentBounty, YONKO_ELIGIBILITY_BOUNTY);
  const titleText = isFifth ? 'Quinto Emperador del Mar (Yonko)' : 'Emperador del Mar (Yonko)';
  const detailReason =
    reason?.trim() ||
    `Tras dominar el Nuevo Mundo y sembrar el respeto de todas las flotas, ${target.name} es reconocido oficialmente por el Diario Económico Mundial como ${titleText}.`;

  const pub = recordAndProcessWorldEvent(chronicle, {
    date: { ...chronicle.currentDate },
    region: 'Nuevo Mundo',
    location: chronicle.protagonist.location || 'Nuevo Mundo',
    category: 'yonko',
    importance: 'historico',
    title: isFifth
      ? `¡El Quinto Emperador! ${target.name} sacude el equilibrio de los Yonko`
      : `¡Nuevo Emperador del Mar! ${target.name} ocupa un asiento Yonko`,
    summary: detailReason,
    actorIds: [target.id],
    actorNames: [target.name],
    involvesProtagonist: target.isProtagonist,
    isPublicWorthy: true,
    sourceType: 'simulacion_mundo',
    reliabilityOverride: 'confirmado',
    outcome: {
      winnerId: target.id,
      titleGranted: {
        characterId: target.id,
        title: titleText,
        isYonkoSeat: true,
        replacedId,
      },
      bountyMultipliers:
        newBounty > currentBounty
          ? [
              {
                characterId: target.id,
                multiplier: 1,
                minFloor: newBounty,
                reason: `Ascenso oficial a ${titleText}.`,
              },
            ]
          : undefined,
      memoryNote: `Proclamado ${titleText} por el Diario Económico Mundial.`,
      reputationChanges: [
        { organizationName: 'Gobierno Mundial', delta: -12, note: `Reconocimiento de ${target.name} como Emperador.` },
      ],
    },
  });

  let next = pub.chronicle;
  if (target.isProtagonist) {
    next = {
      ...next,
      protagonist: {
        ...next.protagonist,
        bounty: Math.max(next.protagonist.bounty, newBounty),
        wantedStatus: 'Vivo o Muerto',
        alias: next.protagonist.alias || 'Emperador del Mar',
      },
    };
  }
  const dir = next.worldDirector;
  if (dir) {
    next = {
      ...next,
      worldDirector: {
        ...dir,
        extraEditionAlert: {
          id: `extra-yonko-${target.id}-${Date.now().toString(36)}`,
          eventId: pub.event.id,
          headline: isFifth
            ? `¡EL QUINTO EMPERADOR! ${target.name}`
            : `¡NUEVO YONKO! ${target.name}`,
          subtitle: detailReason,
          createdAtDay: dir.worldDay,
          dismissed: false,
          bountyCharId: target.id,
        },
        lastTickNote: `${target.name} proclamado ${titleText}.`,
      },
    };
  }

  return {
    chronicle: next,
    ok: true,
    message: `¡${target.name} ya aparece en el Diario Económico Mundial como ${titleText}!`,
  };
}

