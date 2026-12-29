import type {
  Chronicle,
  NewspaperArticle,
  StoryDate,
  WorldEvent,
} from './types';
import { ensureBountyRecords, syncBountyConsistency } from './bountySystem';
import { publishEventToNewspaper } from './newspaper';
import { ensureLivingWorldRoster } from './livingWorld';
import { STARTING_NPCS } from './world';
import { validateAndRepairChronicle } from './validators';
import { ensureDirectorState } from './worldDirector';

export const CURRENT_SCHEMA_VERSION = 3;

function inferLegacyCategory(headline: string, detail: string): WorldEvent['category'] {
  const txt = `${headline} ${detail}`.toLowerCase();
  if (/yonko|emperador|pelirrojo|shanks|kaido|big mom|barbablanca/.test(txt)) return 'yonko';
  if (/marina|base 153|morgan|garp|almirante/.test(txt)) return 'marina';
  if (/gobierno|mary geoise|tenryuubito|cipher/.test(txt)) return 'gobierno';
  if (/revolucion|dragon|sabo/.test(txt)) return 'revolucionarios';
  if (/recompensa|se busca|berries/.test(txt)) return 'recompensas';
  if (/guerra|batalla/.test(txt)) return 'guerra';
  if (/alianza|pacto/.test(txt)) return 'alianza';
  if (/desapar/.test(txt)) return 'desaparicion';
  if (/reino|alabasta|dressrosa|wano|drum/.test(txt)) return 'reinos';
  return 'piratas';
}

function safeDate(date: Partial<StoryDate> | undefined, fallback: StoryDate): StoryDate {
  const year = Number.isFinite(Number(date?.year)) ? Math.max(1, Math.round(Number(date!.year))) : fallback.year;
  const month = Number.isFinite(Number(date?.month))
    ? Math.min(12, Math.max(1, Math.round(Number(date!.month))))
    : fallback.month;
  return { year, month };
}

/**
 * Idempotent, non-destructive migration for pre-Op-3.0 saved chronicles.
 * Safe to invoke repeatedly:
 * - Preserves all existing characters, relationships, memories, bounties, events, portraits.
 * - Converts legacy worldPulses into real WorldEvents + NewspaperArticles only if not already migrated.
 * - Establishes bountyRecords as single source of truth.
 * - Hydrates Yonko seats and living Grand Line actors if missing.
 */
export function migrateChronicle(raw: Chronicle): Chronicle {
  const currentDate = safeDate(raw.currentDate, { year: 1522, month: 1 });
  let next: Chronicle = {
    ...raw,
    currentDate,
    worldEvents: Array.isArray(raw.worldEvents) ? raw.worldEvents.map((e) => ({ ...e })) : [],
    newspaperArticles: Array.isArray(raw.newspaperArticles)
      ? raw.newspaperArticles.map((a) => ({ ...a }))
      : [],
    newspaperEdition: typeof raw.newspaperEdition === 'number' && raw.newspaperEdition >= 1 ? raw.newspaperEdition : 1,
    portraits: raw.portraits && typeof raw.portraits === 'object' ? { ...raw.portraits } : {},
    bountyRecords: raw.bountyRecords && typeof raw.bountyRecords === 'object' ? { ...raw.bountyRecords } : undefined,
    yonkoSeats: Array.isArray(raw.yonkoSeats) ? [...raw.yonkoSeats] : undefined,
  };

  // Step 1: Hydrate canon + original living roster (non-destructive, preserves existing entries!)
  next = ensureLivingWorldRoster(next, STARTING_NPCS);

  // Step 2: Build authoritative bountyRecords preserving every existing bounty
  next = {
    ...next,
    bountyRecords: ensureBountyRecords(next.characters, next.bountyRecords, currentDate),
  };

  // Step 3: Migrate legacy worldPulses into linked WorldEvents + NewspaperArticles (idempotent)
  const existingEventIds = new Set((next.worldEvents ?? []).map((e) => e.id));
  const existingArticleEventIds = new Set((next.newspaperArticles ?? []).map((a) => a.eventId));
  const legacyPulses = Array.isArray(next.worldPulses) ? next.worldPulses : [];

  for (const wp of legacyPulses) {
    if (!wp || !wp.headline || !wp.detail) continue;
    if (wp.visibility === 'oculto') continue;

    // Skip if already linked to a modern event or article
    if (wp.eventId && existingEventIds.has(wp.eventId)) continue;
    const legacyEventId = wp.eventId || `migr-${wp.id}`;
    if (existingEventIds.has(legacyEventId) || existingArticleEventIds.has(legacyEventId)) continue;

    // Also skip if identical headline already exists in newspaperArticles
    if ((next.newspaperArticles ?? []).some((a) => a.headline.toLowerCase() === wp.headline.trim().toLowerCase())) {
      continue;
    }

    const evDate = safeDate(wp.date, currentDate);
    const actorNames = Array.isArray(wp.actorNames) ? wp.actorNames : [];
    const actorIds = actorNames
      .map((name) => next.characters.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id)
      .filter((id): id is string => Boolean(id));
    const category = inferLegacyCategory(wp.headline, wp.detail);
    const involvesProtagonist = actorIds.some((id) =>
      next.characters.some((c) => c.id === id && c.isProtagonist),
    );

    const migratedEvent: WorldEvent = {
      id: legacyEventId,
      date: evDate,
      region: wp.region || 'Grand Line',
      location: wp.region || 'Grand Line',
      category,
      importance: category === 'yonko' ? 'mundial' : 'regional',
      title: wp.headline.trim(),
      summary: wp.detail.trim(),
      actorIds,
      actorNames,
      involvesProtagonist,
      isPublicWorthy: true,
      sourceType: 'migracion',
      publicationState: 'pendiente',
      reliabilityOverride: wp.visibility === 'rumor' ? 'rumor' : 'confirmado',
    };

    next = {
      ...next,
      worldEvents: [...(next.worldEvents ?? []), migratedEvent],
    };
    existingEventIds.add(legacyEventId);

    const pub = publishEventToNewspaper(next, legacyEventId, {
      publishedDate: evDate,
      reliability: wp.visibility === 'rumor' ? 'rumor' : 'confirmado',
    });
    next = pub.chronicle;
    if (pub.article) existingArticleEventIds.add(legacyEventId);
  }

  // Step 4: If a fresh save still has zero newspaper articles, create an initial world briefing from canon state
  if ((next.newspaperArticles ?? []).length === 0) {
    const shanks = next.characters.find((c) => c.id === 'canon-shanks' || /shanks/i.test(c.name));
    const ace = next.characters.find((c) => c.id === 'canon-ace' || /portgas d\. ace/i.test(c.name));
    if (shanks) {
      const evId = `init-yonko-balance-${currentDate.year}-${currentDate.month}`;
      if (!existingEventIds.has(evId)) {
        const initEvent: WorldEvent = {
          id: evId,
          date: currentDate,
          region: 'Nuevo Mundo',
          location: 'Nuevo Mundo',
          category: 'yonko',
          importance: 'mundial',
          title: 'El equilibrio de los Cuatro Emperadores se mantiene tenso',
          summary: `Según reportes de la red de gaviotas, ${shanks.name} y las flotas imperiales patrullan sus dominios en el Nuevo Mundo mientras una nueva oleada de piratas apunta hacia Grand Line.`,
          actorIds: [shanks.id],
          actorNames: [shanks.name],
          involvesProtagonist: false,
          isPublicWorthy: true,
          sourceType: 'canon',
          publicationState: 'pendiente',
          reliabilityOverride: 'confirmado',
        };
        next = { ...next, worldEvents: [...(next.worldEvents ?? []), initEvent] };
        const pub = publishEventToNewspaper(next, evId, { publishedDate: currentDate, featuredBountyIds: [shanks.id] });
        next = pub.chronicle;
      }
    }
    if (ace && ace.status === 'Vivo') {
      const evId = `init-ace-rumor-${currentDate.year}-${currentDate.month}`;
      if (!existingEventIds.has(evId)) {
        const aceEvent: WorldEvent = {
          id: evId,
          date: currentDate,
          region: 'Grand Line (Paraíso)',
          location: ace.location,
          category: 'piratas',
          importance: 'regional',
          title: `Avistamiento de ${ace.name} «Puño de Fuego»`,
          summary: `Comerciantes del Paraíso afirman haber divisado las velas de ${ace.name} rastreando a un antiguo subordinado traidor.`,
          actorIds: [ace.id],
          actorNames: [ace.name],
          involvesProtagonist: false,
          isPublicWorthy: true,
          sourceType: 'canon',
          publicationState: 'pendiente',
          reliabilityOverride: 'rumor',
        };
        next = { ...next, worldEvents: [...(next.worldEvents ?? []), aceEvent] };
        const pub = publishEventToNewspaper(next, evId, { publishedDate: currentDate, featuredBountyIds: ace.bounty > 0 ? [ace.id] : [] });
        next = pub.chronicle;
      }
    }
  }

  // Step 5: Ensure World Director state, validate, repair, and stamp schema version
  next = syncBountyConsistency({
    ...next,
    worldDirector: ensureDirectorState(next),
    schemaVersion: CURRENT_SCHEMA_VERSION,
  });

  const report = validateAndRepairChronicle(next);
  return {
    ...report.chronicle,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
}
