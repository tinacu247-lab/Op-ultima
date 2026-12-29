import type {
  BountyChangeEntry,
  BountyRecord,
  CharacterSheet,
  Chronicle,
  EventImportance,
  PosterStatus,
  StoryDate,
  ThreatTier,
  WantedStatus,
} from './types';

function makeBountyEntryId(): string {
  return `bnt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function deriveThreatTier(bounty: number, role?: string): ThreatTier {
  if (bounty >= 1_500_000_000) return 'Emperador';
  if (bounty >= 800_000_000) return 'Leyenda';
  if (bounty >= 400_000_000) return 'Comandante';
  if (bounty >= 100_000_000) return 'Supernova';
  if (bounty >= 30_000_000) return 'Peligroso';
  if (bounty >= 10_000_000) return 'Novato';
  if (bounty > 0) return 'Menor';
  return role === 'Marina / Gobierno' ? 'Menor' : 'Civil';
}

export function derivePosterStatus(
  character: Pick<CharacterSheet, 'status' | 'role' | 'occupation'>,
  bounty: number,
  currentStatus?: PosterStatus,
): PosterStatus {
  if (character.status === 'Fallecido') return 'Fallecido';
  if (character.status === 'Capturado') return 'Capturado';
  if (currentStatus === 'Congelado' && bounty > 0) return 'Congelado';
  if (currentStatus === 'Cancelado') return 'Cancelado';
  if (bounty <= 0) return 'Sin recompensa';
  return 'Activo';
}

export function estimateCharacterPower(char: CharacterSheet): number {
  if (typeof char.powerRating === 'number' && Number.isFinite(char.powerRating)) {
    return Math.max(1, Math.min(100, Math.round(char.powerRating)));
  }
  const id = char.id.toLowerCase();
  const name = char.name.toLowerCase();
  if (char.isYonko || /kaido|big mom|linlin|barbablanca|newgate|shanks/.test(name)) return 95;
  if (/barbanegra|teach|mihawk|garp|dragon/.test(name)) return 91;
  if (/ace|sabo|law|hancock/.test(name)) return 72;
  if (id === 'char-luffy' || id === 'canon-luffy') return char.bounty >= 300_000_000 ? 78 : 42;
  if (/zoro|sanji/.test(name)) return char.bounty >= 100_000_000 ? 70 : 38;
  if (char.bounty >= 1_000_000_000) return 90;
  if (char.bounty >= 400_000_000) return 75;
  if (char.bounty >= 100_000_000) return 60;
  if (char.bounty >= 30_000_000) return 45;
  if (char.devilFruitName && char.devilFruitType !== 'Ninguna') return 35;
  return 18;
}

export function canCharacterHoldBounty(char: CharacterSheet): boolean {
  if (char.role === 'Marina / Gobierno' && !/fugitiv|traidor|desertor/i.test(char.occupation)) {
    return char.bounty > 0;
  }
  if (/civil|comerciante|tabernera|alcalde/i.test(char.occupation) && char.bounty <= 0) {
    return false;
  }
  return true;
}

/**
 * Ensures a single authoritative BountyRecord exists for every character in the roster.
 */
export function ensureBountyRecords(
  characters: CharacterSheet[],
  existing: Record<string, BountyRecord> | undefined,
  currentDate: StoryDate,
): Record<string, BountyRecord> {
  const records: Record<string, BountyRecord> = {};
  if (existing && typeof existing === 'object') {
    for (const [key, rec] of Object.entries(existing)) {
      if (rec && typeof rec === 'object' && typeof rec.characterId === 'string') {
        records[key] = {
          ...rec,
          currentBounty: Math.max(0, Math.round(Number(rec.currentBounty) || 0)),
          previousBounty: Math.max(0, Math.round(Number(rec.previousBounty) || 0)),
          history: Array.isArray(rec.history) ? rec.history.map((h) => ({ ...h })) : [],
        };
      }
    }
  }

  for (const char of characters) {
    const existingRec = records[char.id];
    const safeCharBounty = Math.max(0, Math.round(Number(char.bounty) || 0));
    if (!existingRec) {
      const wantedCondition: WantedStatus =
        char.wantedStatus ?? (safeCharBounty > 0 ? 'Vivo o Muerto' : 'Sin recompensa');
      const posterStatus = derivePosterStatus(char, safeCharBounty);
      const history: BountyChangeEntry[] =
        safeCharBounty > 0
          ? [
              {
                id: makeBountyEntryId(),
                date: currentDate,
                previousBounty: 0,
                newBounty: safeCharBounty,
                reason: 'Recompensa registrada oficialmente al inicio de la crónica.',
                posterStatus,
                wantedCondition,
              },
            ]
          : [];
      records[char.id] = {
        characterId: char.id,
        currentBounty: safeCharBounty,
        previousBounty: 0,
        wantedCondition,
        posterStatus,
        threatTier: deriveThreatTier(safeCharBounty, char.role),
        powerRating: estimateCharacterPower(char),
        reputationScore: Math.max(
          0,
          Math.min(100, char.reputationScore ?? (safeCharBounty > 0 ? Math.min(98, Math.round(Math.log10(safeCharBounty) * 10)) : 8)),
        ),
        lastUpdatedDate: currentDate,
        lastReason:
          safeCharBounty > 0
            ? 'Valoración inicial del Gobierno Mundial.'
            : 'Sin expediente de captura emitido.',
        history,
      };
    } else {
      // Keep status & power in sync without losing history
      existingRec.posterStatus = derivePosterStatus(
        char,
        existingRec.currentBounty,
        existingRec.posterStatus,
      );
      existingRec.powerRating = estimateCharacterPower(char);
      existingRec.threatTier = deriveThreatTier(existingRec.currentBounty, char.role);
    }
  }

  return records;
}

export interface BountyEvaluationInput {
  character: CharacterSheet;
  currentBounty: number;
  importance: EventImportance;
  defeatedPower?: number;
  defeatedIsYonko?: boolean;
  isAgainstMarineOrGov?: boolean;
  isPublic: boolean;
  reason: string;
}

/**
 * Evaluates whether an event justifies a coherent bounty change.
 * Distinguishes real power, public reputation, and perceived threat to the World Government.
 */
export function evaluateBountyChange(input: BountyEvaluationInput): {
  shouldChange: boolean;
  newBounty: number;
  reason: string;
} {
  const { character, currentBounty, importance, defeatedPower, defeatedIsYonko, isAgainstMarineOrGov, isPublic, reason } = input;

  // Marines/non-wanted civilians don't receive bounties just for being strong
  if (!canCharacterHoldBounty(character)) {
    return { shouldChange: false, newBounty: currentBounty, reason: 'Estado no elegible para recompensa.' };
  }

  // Fallen or captured characters have frozen bounties
  if (character.status === 'Fallecido' || character.status === 'Capturado') {
    return { shouldChange: false, newBounty: currentBounty, reason: 'Cartel cerrado o congelado.' };
  }

  // Unseen/secret actions don't raise official bounties arbitrarily
  if (!isPublic && importance !== 'historico') {
    return { shouldChange: false, newBounty: currentBounty, reason: 'Hecho no conocido por el Gobierno Mundial.' };
  }

  if (defeatedIsYonko) {
    const base = Math.max(currentBounty, 500_000_000);
    const next = Math.round((Math.max(base * 3, 2_200_000_000)) / 10_000_000) * 10_000_000;
    return {
      shouldChange: next !== currentBounty,
      newBounty: Math.min(5_600_000_000, next),
      reason: reason || 'Derrotó a un Emperador del Mar y alteró el equilibrio mundial.',
    };
  }

  if (importance === 'menor') {
    return { shouldChange: false, newBounty: currentBounty, reason: 'Impacto menor sin amenaza suficiente.' };
  }

  const baseGain =
    importance === 'historico'
      ? 250_000_000
      : importance === 'mundial'
        ? 90_000_000
        : importance === 'regional'
          ? 25_000_000
          : 5_000_000;

  const rivalBonus = defeatedPower ? Math.round(defeatedPower * 1_200_000) : 0;
  const govMultiplier = isAgainstMarineOrGov ? 1.45 : 1.0;
  const delta = Math.round(((baseGain + rivalBonus) * govMultiplier) / 1_000_000) * 1_000_000;
  const nextBounty =
    currentBounty <= 0
      ? Math.max(10_000_000, delta)
      : Math.min(5_600_000_000, currentBounty + delta);

  // Avoid trivial noise updates (< 5M when already huge)
  if (currentBounty >= 200_000_000 && nextBounty - currentBounty < 20_000_000) {
    return { shouldChange: false, newBounty: currentBounty, reason: 'Incremento insuficiente para reimprimir cartel.' };
  }

  return {
    shouldChange: nextBounty !== currentBounty,
    newBounty: nextBounty,
    reason,
  };
}

/**
 * Atomically updates the single source of truth (bountyRecords), character.bounty,
 * protagonist.bounty (if applicable), and any matching legacy npc entry.
 */
export function applyBountyUpdate(
  chronicle: Chronicle,
  params: {
    characterId: string;
    newBounty: number;
    reason: string;
    date: StoryDate;
    eventId?: string;
    wantedCondition?: WantedStatus;
    posterStatus?: PosterStatus;
    allowNoReason?: boolean;
  },
): Chronicle {
  const safeReason = params.reason.trim();
  if (!safeReason && !params.allowNoReason) return chronicle;

  const char = chronicle.characters.find((c) => c.id === params.characterId);
  if (!char) return chronicle;

  const safeNew = Math.max(0, Math.round(params.newBounty));
  const records = ensureBountyRecords(chronicle.characters, chronicle.bountyRecords, params.date);
  const current = records[char.id];
  const prev = current.currentBounty;
  const nextCondition: WantedStatus =
    params.wantedCondition ??
    (safeNew > 0
      ? current.wantedCondition === 'Sin recompensa'
        ? 'Vivo o Muerto'
        : current.wantedCondition
      : 'Sin recompensa');
  const nextPosterStatus: PosterStatus =
    params.posterStatus ?? derivePosterStatus(char, safeNew, current.posterStatus);

  // Skip recording duplicate entry if nothing actually changed
  if (prev === safeNew && current.posterStatus === nextPosterStatus && current.wantedCondition === nextCondition) {
    return chronicle;
  }

  const entry: BountyChangeEntry = {
    id: makeBountyEntryId(),
    date: { ...params.date },
    previousBounty: prev,
    newBounty: safeNew,
    reason: safeReason || 'Actualización oficial de cartel.',
    eventId: params.eventId,
    posterStatus: nextPosterStatus,
    wantedCondition: nextCondition,
  };

  const nextReputation =
    safeNew > 0
      ? Math.max(current.reputationScore, Math.min(100, Math.round(Math.log10(safeNew) * 10.5)))
      : current.reputationScore;

  const nextRecords: Record<string, BountyRecord> = {
    ...records,
    [char.id]: {
      ...current,
      currentBounty: safeNew,
      previousBounty: prev,
      wantedCondition: nextCondition,
      posterStatus: nextPosterStatus,
      threatTier: deriveThreatTier(safeNew, char.role),
      reputationScore: nextReputation,
      lastUpdatedDate: { ...params.date },
      lastReason: entry.reason,
      lastEventId: params.eventId ?? current.lastEventId,
      history: [...current.history, entry],
    },
  };

  const nextCharacters = chronicle.characters.map((c) =>
    c.id === char.id
      ? {
          ...c,
          bounty: safeNew,
          wantedStatus: nextCondition,
          reputationScore: nextReputation,
        }
      : c,
  );

  const nextProtagonist = char.isProtagonist
    ? {
        ...chronicle.protagonist,
        bounty: safeNew,
        wantedStatus: nextCondition,
      }
    : chronicle.protagonist;

  const nextNpcs = chronicle.npcs?.map((n) =>
    n.name.toLowerCase() === char.name.toLowerCase() ? { ...n, bounty: safeNew } : n,
  );

  return {
    ...chronicle,
    bountyRecords: nextRecords,
    characters: nextCharacters,
    protagonist: nextProtagonist,
    npcs: nextNpcs,
  };
}

/**
 * Guarantees zero divergence between bountyRecords, characters, protagonist, and npcs.
 */
export function syncBountyConsistency(chronicle: Chronicle): Chronicle {
  const records = ensureBountyRecords(
    chronicle.characters,
    chronicle.bountyRecords,
    chronicle.currentDate,
  );

  const nextCharacters = chronicle.characters.map((char) => {
    const rec = records[char.id];
    const nextPosterStatus = derivePosterStatus(char, rec.currentBounty, rec.posterStatus);
    rec.posterStatus = nextPosterStatus;
    return {
      ...char,
      bounty: rec.currentBounty,
      wantedStatus: rec.wantedCondition,
      reputationScore: rec.reputationScore,
    };
  });

  const pc = nextCharacters.find((c) => c.isProtagonist);
  const nextProtagonist = pc
    ? {
        ...chronicle.protagonist,
        bounty: pc.bounty,
        wantedStatus: pc.wantedStatus ?? chronicle.protagonist.wantedStatus,
      }
    : chronicle.protagonist;

  const byName = new Map(nextCharacters.map((c) => [c.name.toLowerCase(), c]));
  const nextNpcs = chronicle.npcs?.map((n) => {
    const match = byName.get(n.name.toLowerCase());
    return match ? { ...n, bounty: match.bounty } : n;
  });

  return {
    ...chronicle,
    bountyRecords: records,
    characters: nextCharacters,
    protagonist: nextProtagonist,
    npcs: nextNpcs,
  };
}

export function formatBountyShort(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Sin recompensa';
  if (amount >= 1_000_000_000) {
    const v = amount / 1_000_000_000;
    return `${Number.isInteger(v) ? v : v.toFixed(2).replace(/\.?0+$/, '')}B ₿`;
  }
  if (amount >= 1_000_000) {
    const v = amount / 1_000_000;
    return `${Number.isInteger(v) ? v : v.toFixed(1).replace(/\.0$/, '')}M ₿`;
  }
  return `${Math.round(amount).toLocaleString('es-ES')} ₿`;
}
