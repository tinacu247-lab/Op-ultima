import type { Chronicle, NewspaperArticle, WorldEvent } from './types';
import { syncBountyConsistency } from './bountySystem';
import { compareStoryDates } from './newspaper';

export interface ValidationReport {
  chronicle: Chronicle;
  warnings: string[];
  repairedCount: number;
}

/**
 * Validates and deterministically repairs chronicle invariants before saving:
 * - Bounties share a single source of truth across bountyRecords, characters, protagonist, npcs.
 * - No duplicate newspaper articles for the same eventId.
 * - No articles referencing non-existent WorldEvents.
 * - No incoherent publication dates (publishedDate >= eventDate).
 * - No contradictory character statuses (deceased characters cannot have active bounties).
 * - Portrait references stay decoupled and never break posters.
 */
export function validateAndRepairChronicle(input: Chronicle): ValidationReport {
  const warnings: string[] = [];
  let repairedCount = 0;

  let next: Chronicle = syncBountyConsistency(input);

  // Deduplicate WorldEvents by id
  const seenEventIds = new Set<string>();
  const cleanEvents: WorldEvent[] = [];
  for (const ev of next.worldEvents ?? []) {
    if (!ev || !ev.id || seenEventIds.has(ev.id)) {
      warnings.push(`Acontecimiento duplicado o inválido descartado: ${ev?.id ?? 'sin id'}`);
      repairedCount += 1;
      continue;
    }
    seenEventIds.add(ev.id);
    cleanEvents.push(ev);
  }

  // Deduplicate & verify NewspaperArticles reference real WorldEvents
  const seenArticleEventIds = new Set<string>();
  const cleanArticles: NewspaperArticle[] = [];
  const validEventMap = new Map(cleanEvents.map((e) => [e.id, e]));

  for (const art of next.newspaperArticles ?? []) {
    if (!art || !art.id || !art.eventId) {
      warnings.push('Noticia sin identificador de acontecimiento descartada.');
      repairedCount += 1;
      continue;
    }
    const sourceEvent = validEventMap.get(art.eventId);
    if (!sourceEvent) {
      warnings.push(`Noticia huérfana descartada (sin evento ${art.eventId}).`);
      repairedCount += 1;
      continue;
    }
    if (seenArticleEventIds.has(art.eventId)) {
      warnings.push(`Noticia duplicada para acontecimiento ${art.eventId} descartada.`);
      repairedCount += 1;
      continue;
    }
    seenArticleEventIds.add(art.eventId);

    // Ensure publishedDate >= eventDate
    let publishedDate = art.publishedDate;
    if (!publishedDate || compareStoryDates(publishedDate, sourceEvent.date) < 0) {
      publishedDate = { ...sourceEvent.date };
      warnings.push(`Fecha de publicación ajustada en noticia «${art.headline}».`);
      repairedCount += 1;
    }

    // Ensure portraitCharacterId points to an existing character if present
    const charExists =
      !art.portraitCharacterId || next.characters.some((c) => c.id === art.portraitCharacterId);
    const portraitCharacterId = charExists ? art.portraitCharacterId : undefined;
    if (!charExists) {
      warnings.push(`Referencia de retrato inválida limpiada en «${art.headline}».`);
      repairedCount += 1;
    }

    cleanArticles.push({
      ...art,
      publishedDate,
      portraitCharacterId,
    });
  }

  // Sync deceased/captured character poster statuses cleanly
  const nextRecords = { ...(next.bountyRecords ?? {}) };
  for (const char of next.characters) {
    const rec = nextRecords[char.id];
    if (!rec) continue;
    if (char.status === 'Fallecido' && rec.posterStatus !== 'Fallecido') {
      nextRecords[char.id] = { ...rec, posterStatus: 'Fallecido' };
      warnings.push(`Estado de cartel de ${char.name} sincronizado a Fallecido.`);
      repairedCount += 1;
    } else if (char.status === 'Capturado' && rec.posterStatus !== 'Capturado') {
      nextRecords[char.id] = { ...rec, posterStatus: 'Capturado' };
      warnings.push(`Estado de cartel de ${char.name} sincronizado a Capturado.`);
      repairedCount += 1;
    }
  }

  // Remove orphaned portrait characterIds? Keep uploaded portraits safely even if character temp-filtered
  // Ensure yonkoSeats only contains existing living characterIds (max 4)
  const validYonko = (next.yonkoSeats ?? [])
    .filter((id, idx, arr) => arr.indexOf(id) === idx)
    .filter((id) => {
      const c = next.characters.find((x) => x.id === id);
      return Boolean(c && c.status !== 'Fallecido' && c.status !== 'Capturado');
    })
    .slice(0, 4);

  if (next.yonkoSeats && validYonko.length !== next.yonkoSeats.length) {
    warnings.push('Asientos Yonko saneados para excluir personajes caídos o duplicados.');
    repairedCount += 1;
  }

  // Ensure isYonko flag matches yonkoSeats strictly
  const yonkoSet = new Set(validYonko);
  const nextCharacters = next.characters.map((c) => {
    const shouldBeYonko = yonkoSet.has(c.id);
    if (Boolean(c.isYonko) !== shouldBeYonko && validYonko.length > 0) {
      repairedCount += 1;
      return { ...c, isYonko: shouldBeYonko };
    }
    return c;
  });

  // Sanitize worldDirector if present (deduplicate ids, cap lengths, clamp heat)
  let nextDirector = next.worldDirector;
  if (nextDirector) {
    const seenActive = new Set<string>();
    const cleanActive = (nextDirector.activeEvents ?? [])
      .filter((e) => {
        if (!e || !e.id || seenActive.has(e.id)) {
          repairedCount += 1;
          return false;
        }
        seenActive.add(e.id);
        return true;
      })
      .slice(0, 6);
    const seenResolved = new Set<string>();
    const cleanResolved = (nextDirector.resolvedEvents ?? [])
      .filter((e) => {
        if (!e || !e.id || seenResolved.has(e.id)) {
          repairedCount += 1;
          return false;
        }
        seenResolved.add(e.id);
        return true;
      })
      .slice(-40);
    nextDirector = {
      ...nextDirector,
      worldDay: Math.max(1, Math.round(Number(nextDirector.worldDay) || 1)),
      islandHeat: Math.max(0, Math.min(100, Math.round(Number(nextDirector.islandHeat) || 0))),
      turnsOnCurrentIsland: Math.max(0, Math.round(Number(nextDirector.turnsOnCurrentIsland) || 0)),
      activeEvents: cleanActive,
      resolvedEvents: cleanResolved,
      recentSignatures: (nextDirector.recentSignatures ?? []).slice(-40),
      notorietyStreak: Math.max(0, Math.round(Number(nextDirector.notorietyStreak) || 0)),
      bestNotorietyStreak: Math.max(0, Math.round(Number(nextDirector.bestNotorietyStreak) || 0)),
      recentEncounterSignatures: (nextDirector.recentEncounterSignatures ?? []).slice(-30),
      resolvedEncounters: (nextDirector.resolvedEncounters ?? []).slice(-25),
      crewEvents: (nextDirector.crewEvents ?? []).slice(-30),
      islandMap: nextDirector.islandMap,
      mapRotationDay: nextDirector.mapRotationDay,
      surpriseEvents: (nextDirector.surpriseEvents ?? []).slice(-18),
      recentSurpriseSignatures: (nextDirector.recentSurpriseSignatures ?? []).slice(-35),
      lastSurpriseDay: nextDirector.lastSurpriseDay,
      pacingState: nextDirector.pacingState,
      executions: (nextDirector.executions ?? []).slice(-12),
    };
  }

  next = {
    ...next,
    worldEvents: cleanEvents,
    newspaperArticles: cleanArticles,
    bountyRecords: nextRecords,
    yonkoSeats: validYonko.length > 0 ? validYonko : next.yonkoSeats,
    characters: nextCharacters,
    worldDirector: nextDirector,
  };

  return { chronicle: next, warnings, repairedCount };
}
