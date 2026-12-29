import type {
  Chronicle,
  IslandDangerLevel,
  IslandDynamicState,
  IslandOpportunity,
  IslandOpportunityKind,
} from './types';
import { ISLANDS, findIsland, type Island } from './islands';
import { formatBountyShort } from './bountySystem';

export const OPPORTUNITY_LABELS: Record<IslandOpportunityKind, string> = {
  tesoro: 'Tesoro oculto',
  reputacion: 'Golpe de reputación',
  entrenamiento: 'Entrenamiento raro',
  reclutamiento: 'Reclutamiento',
  informacion: 'Información clave',
  comercio: 'Comercio lucrativo',
  objeto_raro: 'Objeto misterioso',
  alianza: 'Alianza política',
};

const ALL_OPPORTUNITY_KINDS: IslandOpportunityKind[] = [
  'tesoro',
  'reputacion',
  'entrenamiento',
  'reclutamiento',
  'informacion',
  'comercio',
  'objeto_raro',
  'alianza',
];

function makeOppId(islandName: string, day: number): string {
  return `opp-${islandName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-d${day}-${Math.random().toString(36).slice(2, 5)}`;
}

function deriveDangerLevel(heat: number): IslandDangerLevel {
  if (heat >= 70) return 'Zona Roja';
  if (heat >= 48) return 'Peligrosa';
  if (heat >= 26) return 'Tensa';
  return 'Tranquila';
}

function baseHeatForIsland(island: Island, chronicle: Chronicle, isHeroIsland: boolean): { heat: number; reason: string } {
  const marineBase = island.marine === 'alta' ? 44 : island.marine === 'baja' ? 24 : 12;
  const recentEvents = (chronicle.worldEvents ?? []).filter((e) =>
    e.location.toLowerCase().includes(island.name.toLowerCase()),
  );
  const eventBonus = Math.min(28, recentEvents.length * 10);
  const heroHeat = isHeroIsland ? chronicle.worldDirector?.islandHeat ?? 15 : 0;

  const raw = isHeroIsland
    ? Math.max(heroHeat, Math.round(marineBase * 0.65 + eventBonus))
    : Math.max(5, Math.min(100, marineBase + eventBonus));

  const reason = isHeroIsland && heroHeat >= 65
    ? 'Persecución y tensión máxima por tus últimos enfrentamientos.'
    : recentEvents.length > 0
      ? `Agitación tras «${recentEvents.at(-1)!.title.slice(0, 42)}».`
      : island.marine === 'alta'
        ? 'Fuerte presencia naval de la Marina.'
        : island.marine === 'baja'
          ? 'Patrullas intermitentes y vigilancia portuaria.'
          : 'Aguas libres con pocos controles oficiales.';

  return { heat: Math.max(5, Math.min(100, Math.round(raw))), reason };
}

function buildOpportunity(
  island: Island,
  kind: IslandOpportunityKind,
  day: number,
  rng: () => number,
): IslandOpportunity {
  const daysLeft = 3 + Math.floor(rng() * 5); // 3..7 días antes de rotar
  switch (kind) {
    case 'tesoro': {
      const reward = Math.round((35 + rng() * 65) * 1000);
      return {
        id: makeOppId(island.name, day),
        kind,
        title: `Cofre olvidado en ${island.places[Math.min(1, island.places.length - 1)]}`,
        description: `Un viejo mapa señala un alijo enterrado antes de que la marea borre las marcas en ${island.name}.`,
        rewardSummary: `+${reward.toLocaleString('es-ES')} Berries`,
        risk: island.marine === 'alta' ? 'Alto' : 'Moderado',
        berriesReward: reward,
        daysLeft,
      };
    }
    case 'entrenamiento': {
      const stats: IslandOpportunity['statBoost'][] = ['fuerza', 'resistencia', 'velocidad', 'percepcion', 'voluntad'];
      const chosen = stats[Math.floor(rng() * stats.length)] ?? 'voluntad';
      return {
        id: makeOppId(island.name, day),
        kind,
        title: `Instructor errante en ${island.name}`,
        description: `Un veterano acepta someterte a una prueba física intensiva centrada en ${chosen}.`,
        rewardSummary: `+1 ${chosen.charAt(0).toUpperCase() + chosen.slice(1)}`,
        risk: 'Moderado',
        statBoost: chosen,
        daysLeft,
      };
    }
    case 'comercio': {
      const reward = Math.round((25 + rng() * 45) * 1000);
      return {
        id: makeOppId(island.name, day),
        kind,
        title: `Subasta rápida de cargamento en ${island.name}`,
        description: `Mercaderes locales pagan sobreprecio por especias y repuestos antes del cambio de viento.`,
        rewardSummary: `+${reward.toLocaleString('es-ES')} Berries`,
        risk: 'Bajo',
        berriesReward: reward,
        daysLeft,
      };
    }
    case 'reputacion': {
      return {
        id: makeOppId(island.name, day),
        kind,
        title: `Injusticia portuaria en ${island.name}`,
        description: `Los habitantes piden ayuda contra abusadores locales; intervenir hará sonar tu nombre en las tabernas.`,
        rewardSummary: `Fama local y +25.000 Berries`,
        risk: 'Moderado',
        berriesReward: 25_000,
        statBoost: 'carisma',
        daysLeft,
      };
    }
    case 'reclutamiento': {
      return {
        id: makeOppId(island.name, day),
        kind,
        title: `Talento local busca tripulación`,
        description: `Un navegante o luchador ambicioso escucha ofertas en los muelles de ${island.name}.`,
        rewardSummary: `Pista de nakama e info local`,
        risk: 'Bajo',
        berriesReward: 10_000,
        daysLeft,
      };
    }
    case 'informacion': {
      return {
        id: makeOppId(island.name, day),
        kind,
        title: `Espía silencioso en el puerto`,
        description: `Alguien vende detalles verificados sobre flotas cercanas y rutas poco vigiladas.`,
        rewardSummary: `Descubrimiento de lugar y +1 Intelecto`,
        risk: 'Bajo',
        statBoost: 'intelecto',
        daysLeft,
      };
    }
    case 'objeto_raro': {
      return {
        id: makeOppId(island.name, day),
        kind,
        title: `Reliquia sospechosa en mercado negro`,
        description: `Corre el rumor de un artefacto raro —o incluso pistas sobre una Fruta del Diablo— en ${island.name}.`,
        rewardSummary: `Hallazgo raro y +40.000 Berries`,
        risk: 'Alto',
        berriesReward: 40_000,
        daysLeft,
      };
    }
    case 'alianza': {
      return {
        id: makeOppId(island.name, day),
        kind,
        title: `Contacto político en ${island.name}`,
        description: `Una casa comercial busca un trato discreto que podría beneficiar tus futuras rutas.`,
        rewardSummary: `Contacto aliado y +30.000 Berries`,
        risk: 'Moderado',
        berriesReward: 30_000,
        daysLeft,
      };
    }
  }
}

function pickFreshOpportunityKind(previousKind: IslandOpportunityKind | undefined, rng: () => number): IslandOpportunityKind {
  const options = previousKind ? ALL_OPPORTUNITY_KINDS.filter((k) => k !== previousKind) : ALL_OPPORTUNITY_KINDS;
  return options[Math.floor(rng() * options.length) % options.length] ?? 'tesoro';
}

/** Garantiza que todas las islas de `ISLANDS` tengan calor, nivel de peligro y oportunidad rotativa. */
export function ensureIslandMap(chronicle: Chronicle, rng: () => number = Math.random): Chronicle {
  const dir = chronicle.worldDirector;
  const day = dir?.worldDay ?? 1;
  const heroIsland = findIsland(chronicle.protagonist.location)?.name;
  const existing = dir?.islandMap ?? {};
  let changed = !dir?.islandMap;
  const nextMap: Record<string, IslandDynamicState> = { ...existing };

  for (const island of ISLANDS) {
    const isHeroIsland = island.name === heroIsland;
    const { heat, reason } = baseHeatForIsland(island, chronicle, isHeroIsland);
    const prev = nextMap[island.name];
    if (!prev) {
      changed = true;
      const kind = pickFreshOpportunityKind(undefined, rng);
      nextMap[island.name] = {
        islandName: island.name,
        heat,
        dangerLevel: deriveDangerLevel(heat),
        reason,
        opportunity: buildOpportunity(island, kind, day, rng),
        updatedAtDay: day,
      };
    } else if (isHeroIsland && prev.heat !== heat) {
      changed = true;
      nextMap[island.name] = {
        ...prev,
        heat,
        dangerLevel: deriveDangerLevel(heat),
        reason,
        updatedAtDay: day,
      };
    }
  }

  if (!changed) return chronicle;
  return {
    ...chronicle,
    worldDirector: dir
      ? { ...dir, islandMap: nextMap, mapRotationDay: dir.mapRotationDay ?? day }
      : {
          worldDay: day,
          islandHeat: 15,
          turnsOnCurrentIsland: 0,
          lastIsland: heroIsland ?? chronicle.protagonist.location,
          recentSignatures: [],
          activeEvents: [],
          resolvedEvents: [],
          islandMap: nextMap,
          mapRotationDay: day,
        },
  };
}

/** Avanza la rotación dinámica del mapa: decrementa `daysLeft` y rota oportunidades vencidas sin repetir tipo. */
export function rotateIslandMap(
  chronicle: Chronicle,
  daysElapsed: number,
  rng: () => number = Math.random,
  forceRotate = false,
): Chronicle {
  const hydrated = ensureIslandMap(chronicle, rng);
  const dir = hydrated.worldDirector!;
  const day = dir.worldDay;
  const heroIsland = findIsland(hydrated.protagonist.location)?.name;
  const nextMap: Record<string, IslandDynamicState> = {};

  for (const island of ISLANDS) {
    const prev = dir.islandMap![island.name];
    const isHeroIsland = island.name === heroIsland;
    const { heat: baseHeat, reason } = baseHeatForIsland(island, hydrated, isHeroIsland);
    // Subtle natural heat fluctuation on non-hero islands so the sea feels alive
    const drift = isHeroIsland ? 0 : Math.round((rng() - 0.5) * 14);
    const heat = Math.max(5, Math.min(100, baseHeat + drift));

    const left = forceRotate ? 0 : prev.opportunity.daysLeft - Math.max(1, Math.round(daysElapsed));
    const shouldRotate = forceRotate || prev.opportunity.completed || left <= 0;
    const opportunity = shouldRotate
      ? buildOpportunity(island, pickFreshOpportunityKind(prev.opportunity.kind, rng), day, rng)
      : { ...prev.opportunity, daysLeft: left };

    nextMap[island.name] = {
      islandName: island.name,
      heat,
      dangerLevel: deriveDangerLevel(heat),
      reason,
      opportunity,
      updatedAtDay: day,
    };
  }

  return {
    ...hydrated,
    worldDirector: {
      ...dir,
      islandMap: nextMap,
      mapRotationDay: day,
    },
  };
}

/** Aprovecha la oportunidad activa de la isla actual y otorga recompensas reales. */
export function claimIslandOpportunity(
  chronicle: Chronicle,
  islandName: string,
): { chronicle: Chronicle; message: string; ok: boolean } {
  const hydrated = ensureIslandMap(chronicle);
  const dir = hydrated.worldDirector!;
  const entry = dir.islandMap?.[islandName];
  if (!entry) return { chronicle: hydrated, ok: false, message: 'No se encontró la isla en el mapa.' };

  const heroIsland = findIsland(hydrated.protagonist.location)?.name;
  if (heroIsland?.toLowerCase() !== islandName.toLowerCase()) {
    return { chronicle: hydrated, ok: false, message: `Debés zarpar a ${islandName} primero.` };
  }
  if (entry.opportunity.completed) {
    return { chronicle: hydrated, ok: false, message: 'Ya aprovechaste la oportunidad actual de esta isla.' };
  }

  const opp = entry.opportunity;
  const berriesGain = opp.berriesReward ?? 0;
  const nextAttrs = { ...hydrated.protagonist.attributes };
  if (opp.statBoost) {
    nextAttrs[opp.statBoost] = nextAttrs[opp.statBoost] + 1;
  }

  // Unlock one undiscovered place on information opportunity
  const islandDef = findIsland(islandName);
  const nextDiscovered = [...(hydrated.discovered ?? [])];
  let unlockedSpot: string | undefined;
  if (opp.kind === 'informacion' && islandDef) {
    const hidden = islandDef.places.find((p, i) => i >= 2 && !nextDiscovered.includes(`${islandDef.name}:${p}`));
    if (hidden) {
      nextDiscovered.push(`${islandDef.name}:${hidden}`);
      unlockedSpot = hidden;
    }
  }

  const dateLabel = `Año ${hydrated.currentDate.year} · Mes ${hydrated.currentDate.month}`;
  const note = `Oportunidad en ${islandName}: «${opp.title}» (${opp.rewardSummary}${unlockedSpot ? ` · descubriste ${unlockedSpot}` : ''}).`;
  const nextChars = hydrated.characters.map((ch) =>
    ch.isProtagonist
      ? {
          ...ch,
          memories: [...(ch.memories ?? []), { id: `mem-${opp.id}`, dateLabel, kind: 'victoria' as const, note }].slice(-25),
        }
      : ch,
  );

  const nextHeat = Math.min(100, entry.heat + (opp.risk === 'Alto' ? 8 : opp.risk === 'Moderado' ? 4 : 1));
  const nextChronicle: Chronicle = {
    ...hydrated,
    discovered: nextDiscovered,
    protagonist: {
      ...hydrated.protagonist,
      berries: hydrated.protagonist.berries + berriesGain,
      attributes: nextAttrs,
    },
    characters: nextChars,
    worldDirector: {
      ...dir,
      islandHeat: nextHeat,
      lastTickNote: note,
      islandMap: {
        ...dir.islandMap,
        [islandName]: {
          ...entry,
          heat: nextHeat,
          dangerLevel: deriveDangerLevel(nextHeat),
          opportunity: { ...opp, completed: true },
          updatedAtDay: dir.worldDay,
        },
      },
    },
  };

  return {
    chronicle: nextChronicle,
    ok: true,
    message: `¡Completaste «${opp.title}»! ${opp.rewardSummary}${unlockedSpot ? ` · Nuevo lugar: ${unlockedSpot}.` : ''}`,
  };
}

/** Resumen compacto para el prompt de Gemini sobre el estado de la isla actual. */
export function buildIslandMapPromptContext(chronicle: Chronicle): string {
  const heroIsland = findIsland(chronicle.protagonist.location)?.name;
  if (!heroIsland) return '';
  const entry = chronicle.worldDirector?.islandMap?.[heroIsland];
  if (!entry) return '';
  const opp = entry.opportunity;
  const bountyInfo = chronicle.protagonist.bounty > 0 ? ` · Recompensa jugador: ${formatBountyShort(chronicle.protagonist.bounty)}` : '';
  return `Mapa vivo — ${entry.islandName}: Peligro ${entry.dangerLevel} (${entry.heat}/100, ${entry.reason})${bountyInfo}. Oportunidad activa (${opp.completed ? 'ya reclamada' : `${opp.daysLeft}d restantes`}): ${opp.title} — ${opp.rewardSummary}.`;
}
