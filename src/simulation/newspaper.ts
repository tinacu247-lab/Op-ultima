import type {
  Chronicle,
  EventImportance,
  InfoReliability,
  NewsCategory,
  NewspaperArticle,
  StoryDate,
  WorldEvent,
  WorldPulse,
} from './types';

export const PAPER_NAME = 'Diario Económico Mundial';

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  piratas: 'Piratas',
  recompensas: 'Recompensas',
  yonko: 'Emperadores (Yonko)',
  marina: 'Marina',
  gobierno: 'Gobierno Mundial',
  revolucionarios: 'Revolucionarios',
  reinos: 'Reinos y política',
  guerra: 'Guerra',
  desaparicion: 'Desapariciones',
  alianza: 'Alianzas',
  canon: 'Acontecimiento canon',
  original: 'Crónica original',
  rivales: 'Rivales y aliados',
};

export const RELIABILITY_LABELS: Record<InfoReliability, string> = {
  confirmado: 'Confirmado',
  rumor: 'Rumor sin confirmar',
  incompleto: 'Informe incompleto',
  manipulado: 'Versión manipulada',
  falso: 'Noticia falsa',
  antiguo: 'Dato antiguo',
};

function makeArticleId(eventId: string): string {
  return `art-${eventId}`;
}

export function isDuplicateArticle(articles: NewspaperArticle[], eventId: string): boolean {
  return articles.some((a) => a.eventId === eventId);
}

function chooseSourceForEvent(event: WorldEvent, reliability: InfoReliability): string {
  if (reliability === 'manipulado') return 'Comunicado oficial de Mary Geoise';
  if (reliability === 'falso') return 'Boletín alterado por intermediarios';
  if (reliability === 'rumor') return `Rumores portuarios de ${event.region}`;
  if (event.importance === 'historico' || event.importance === 'mundial') {
    return 'Red central de Gaviotas Mensajeras · Edición Extra';
  }
  if (event.category === 'marina' || event.category === 'gobierno') {
    return 'Parte filtrado de la Marina';
  }
  if (event.category === 'revolucionarios') {
    return 'Despacho clandestino en tránsito';
  }
  return `Corresponsalía de ${event.region}`;
}

function buildSubtitle(event: WorldEvent, reliability: InfoReliability): string {
  if (reliability === 'rumor') {
    return `Testigos en ${event.region} difunden versiones encontradas sobre lo ocurrido; la redacción aún no puede confirmarlo.`;
  }
  if (reliability === 'manipulado') {
    return `Versión distribuida por fuentes oficiales en ${event.region}; persisten contradicciones en los relatos del puerto.`;
  }
  if (event.importance === 'historico') {
    return `Un vuelco histórico sacude el equilibrio de los mares desde ${event.location}.`;
  }
  if (event.importance === 'mundial') {
    return `Las cancillerías, bases de la Marina y capitanes de todo el mar ya reaccionan a la noticia.`;
  }
  return `Suceso registrado en ${event.location} (${event.region}).`;
}

function buildBody(event: WorldEvent, reliability: InfoReliability, extraNote?: string): string {
  const base = event.summary.trim();
  const suffix = extraNote?.trim() ? ` ${extraNote.trim()}` : '';
  if (reliability === 'rumor') {
    return `Según relatos recogidos entre marineros recién arribados a ${event.region}, ${base.charAt(0).toLowerCase()}${base.slice(1)}${suffix} Hasta el momento no hay confirmación oficial.`;
  }
  if (reliability === 'incompleto') {
    return `${base}${suffix} Varios detalles clave permanecen bajo reserva o se perdieron con los reportes del mar.`;
  }
  return `${base}${suffix}`;
}

export interface PublishOptions {
  publishedDate: StoryDate;
  headline?: string;
  subtitle?: string;
  body?: string;
  extraNote?: string;
  source?: string;
  reliability?: InfoReliability;
  featuredBountyIds?: string[];
  portraitCharacterId?: string;
}

/**
 * Publishes a registered WorldEvent into the World Economic Journal.
 * Enforces strict invariants:
 * - Event must exist and be marked public-worthy (minor events stay unpublished).
 * - Never publishes the same eventId twice.
 * - Keeps worldPulses mirrored for backwards compatibility with SceneView/TimelineView/server.
 */
export function publishEventToNewspaper(
  chronicle: Chronicle,
  eventId: string,
  options: PublishOptions,
): { chronicle: Chronicle; article: NewspaperArticle | null } {
  const events = chronicle.worldEvents ?? [];
  const event = events.find((e) => e.id === eventId);
  if (!event) {
    return { chronicle, article: null };
  }

  const existingArticles = chronicle.newspaperArticles ?? [];
  if (isDuplicateArticle(existingArticles, event.id)) {
    return { chronicle, article: null };
  }

  // Minor or suppressed events remain unpublished to preserve realistic secrecy
  if (!event.isPublicWorthy || event.importance === 'menor' || event.publicationState === 'suprimido') {
    return { chronicle, article: null };
  }

  const reliability: InfoReliability =
    options.reliability ?? event.reliabilityOverride ?? 'confirmado';
  const nextEdition = Math.max(
    chronicle.newspaperEdition ?? 1,
    existingArticles.reduce((max, a) => Math.max(max, a.editionNumber), 0) + 1,
  );

  const portraitCharacterId =
    options.portraitCharacterId ??
    event.outcome?.winnerId ??
    event.actorIds.find((id) => chronicle.characters.some((c) => c.id === id));

  const article: NewspaperArticle = {
    id: makeArticleId(event.id),
    eventId: event.id,
    editionNumber: nextEdition,
    paperName: PAPER_NAME,
    headline: (options.headline ?? event.title).trim(),
    subtitle: (options.subtitle ?? buildSubtitle(event, reliability)).trim(),
    body: (options.body ?? buildBody(event, reliability, options.extraNote)).trim(),
    category: event.category,
    importance: event.importance,
    reliability,
    source: (options.source ?? chooseSourceForEvent(event, reliability)).trim(),
    eventDate: { ...event.date },
    publishedDate: { ...options.publishedDate },
    region: event.region,
    involvedCharacterIds: [...event.actorIds],
    involvedCharacterNames: [...event.actorNames],
    featuredBountyIds: [...(options.featuredBountyIds ?? [])],
    involvesProtagonist: event.involvesProtagonist,
    publicationStatus: 'publicado',
    portraitCharacterId,
  };

  const nextEvents: WorldEvent[] = events.map((e) =>
    e.id === event.id ? { ...e, publicationState: 'publicado' } : e,
  );

  const mirroredPulse: WorldPulse = {
    id: `wp-${article.id}`,
    eventId: event.id,
    articleId: article.id,
    date: { ...article.publishedDate },
    region: article.region,
    headline: article.headline,
    detail: article.body,
    actorNames: [...article.involvedCharacterNames],
    visibility:
      reliability === 'rumor' || reliability === 'incompleto' || reliability === 'falso'
        ? 'rumor'
        : 'publico',
  };

  const existingPulses = chronicle.worldPulses ?? [];
  const nextPulses = existingPulses.some((wp) => wp.eventId === event.id)
    ? existingPulses
    : [...existingPulses, mirroredPulse].slice(-80);

  return {
    article,
    chronicle: {
      ...chronicle,
      worldEvents: nextEvents,
      newspaperArticles: [...existingArticles, article].slice(-120),
      newspaperEdition: nextEdition,
      worldPulses: nextPulses,
    },
  };
}

export function buildWorldNewsContext(chronicle: Chronicle, limit = 6): string {
  const articles = (chronicle.newspaperArticles ?? [])
    .filter((a) => a.publicationStatus === 'publicado')
    .slice(-limit)
    .reverse();
  if (articles.length === 0) return 'Sin ediciones recientes publicadas.';
  return articles
    .map(
      (a) =>
        `[Ed.#${a.editionNumber} | ${RELIABILITY_LABELS[a.reliability]} | ${a.category} | A${a.publishedDate.year}M${a.publishedDate.month}] ${a.headline}: ${a.body.slice(0, 180)}`,
    )
    .join('\n');
}

export function compareStoryDates(a: StoryDate, b: StoryDate): number {
  if (a.year !== b.year) return a.year - b.year;
  return a.month - b.month;
}
