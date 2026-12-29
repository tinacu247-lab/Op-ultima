import YONKO_STORM from '../assets/images/yonko_storm_horizon_1798486466521.jpg';
import { useMemo, useState } from 'react';
import { BookOpen, FastForward, Flame, ShieldAlert, X } from 'lucide-react';
import type { Chronicle, NewspaperArticle, WorldEvent } from '../simulation/types';
import {
  NEWS_CATEGORY_LABELS,
  PAPER_NAME,
  RELIABILITY_LABELS,
} from '../simulation/newspaper';
import { formatBountyShort } from '../simulation/bountySystem';
import {
  deriveProtagonistPower,
  isEligibleForYonko,
  YONKO_ELIGIBILITY_BOUNTY,
  YONKO_ELIGIBILITY_POWER,
} from '../simulation/livingWorld';
import { formatStoryDate } from '../simulation/engine';
import { NEWS_COO_BANNER, resolvePortraitAsset } from '../utils/portraitCatalog';
import { WantedPortrait } from './WantedPortrait';
import { WantedPosterCard } from './WantedPosterCard';

interface NewspaperViewProps {
  chronicle: Chronicle;
  onSimulateMonth: () => void;
  onTriggerMajorEvent: () => void;
  onOpenPosterFor: (characterId: string) => void;
  onOpenCharacter: (characterId: string) => void;
  onPromoteProtagonistYonko?: () => void;
}

type NewsFilter =
  | 'todas'
  | 'confirmado'
  | 'rumor'
  | 'manipulado'
  | 'yonko'
  | 'marina'
  | 'recompensas'
  | 'sin_pc';

const FILTER_OPTIONS: Array<{ id: NewsFilter; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'confirmado', label: 'Confirmadas' },
  { id: 'rumor', label: 'Rumores' },
  { id: 'manipulado', label: 'Manipuladas' },
  { id: 'yonko', label: 'Yonko y guerras' },
  { id: 'marina', label: 'Marina y Gobierno' },
  { id: 'recompensas', label: 'Recompensas' },
  { id: 'sin_pc', label: 'Sin protagonista' },
];

function reliabilityTone(rel: NewspaperArticle['reliability']): string {
  if (rel === 'confirmado') return 'text-[#143652]';
  if (rel === 'rumor' || rel === 'incompleto') return 'text-[#A67628]';
  if (rel === 'manipulado' || rel === 'falso') return 'text-[#9B2226]';
  return 'text-[#565B63]';
}

export function NewspaperView({
  chronicle,
  onSimulateMonth,
  onTriggerMajorEvent,
  onOpenPosterFor,
  onOpenCharacter,
  onPromoteProtagonistYonko,
}: NewspaperViewProps) {
  const [filter, setFilter] = useState<NewsFilter>('todas');
  const [selectedArticle, setSelectedArticle] = useState<NewspaperArticle | null>(null);
  const [showUnpublished, setShowUnpublished] = useState(false);

  const articles = useMemo(
    () =>
      [...(chronicle.newspaperArticles ?? [])]
        .filter((a) => a.publicationStatus === 'publicado')
        .reverse(),
    [chronicle.newspaperArticles],
  );

  const eventsById = useMemo(() => {
    const map = new Map<string, WorldEvent>();
    for (const ev of chronicle.worldEvents ?? []) {
      map.set(ev.id, ev);
    }
    return map;
  }, [chronicle.worldEvents]);

  const unpublishedEvents = useMemo(
    () => (chronicle.worldEvents ?? []).filter((ev) => ev.publicationState !== 'publicado'),
    [chronicle.worldEvents],
  );

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      if (filter === 'todas') return true;
      if (filter === 'confirmado') return a.reliability === 'confirmado';
      if (filter === 'rumor') return a.reliability === 'rumor' || a.reliability === 'incompleto';
      if (filter === 'manipulado') return a.reliability === 'manipulado' || a.reliability === 'falso';
      if (filter === 'yonko') return a.category === 'yonko' || a.category === 'guerra';
      if (filter === 'marina') return a.category === 'marina' || a.category === 'gobierno';
      if (filter === 'recompensas') return a.category === 'recompensas' || a.featuredBountyIds.length > 0;
      if (filter === 'sin_pc') return !a.involvesProtagonist;
      return true;
    });
  }, [articles, filter]);

  const leadArticle = filtered[0] ?? null;
  const secondaryArticles = filtered.slice(1, 3);
  const wireArticles = filtered.slice(3);

  const yonkoCharacters = useMemo(() => {
    const seats = chronicle.yonkoSeats ?? [];
    const list = seats
      .map((id) => chronicle.characters.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c && c.status === 'Vivo'));
    // Fallback if a protagonist was flagged isYonko directly
    const hero = chronicle.characters.find((c) => c.isProtagonist && c.isYonko && c.status === 'Vivo');
    if (hero && !list.some((c) => c.id === hero.id)) list.push(hero);
    return list;
  }, [chronicle.characters, chronicle.yonkoSeats]);

  const protagonist = useMemo(
    () => chronicle.characters.find((c) => c.isProtagonist),
    [chronicle.characters],
  );
  const heroIsYonko = Boolean(protagonist?.isYonko || (protagonist && yonkoCharacters.some((c) => c.id === protagonist.id)));
  const heroEligibleYonko = protagonist ? isEligibleForYonko(chronicle, protagonist.id) : false;
  const heroPower = useMemo(() => deriveProtagonistPower(chronicle), [chronicle]);

  const featuredPosterChars = useMemo(() => {
    const ids = new Set<string>();
    if (heroIsYonko && protagonist) ids.add(protagonist.id);
    for (const a of articles.slice(0, 6)) {
      for (const bid of a.featuredBountyIds) ids.add(bid);
    }
    for (const yid of chronicle.yonkoSeats ?? []) ids.add(yid);
    const list = [...ids]
      .map((id) => chronicle.characters.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    return list
      .sort((a, b) => (b.bounty ?? 0) - (a.bounty ?? 0))
      .slice(0, 5);
  }, [articles, chronicle.characters, chronicle.yonkoSeats, heroIsYonko, protagonist]);

  const activeLeadChar = leadArticle?.portraitCharacterId
    ? chronicle.characters.find((c) => c.id === leadArticle.portraitCharacterId)
    : undefined;
  const activeEvent = selectedArticle ? eventsById.get(selectedArticle.eventId) : undefined;

  return (
    <div className="space-y-8 animate-scene-in">
      {/* Editorial Broadsheet Masthead */}
      <header className="border-t-2 border-b-2 border-[#1A1C20] bg-[#FBF8F1]">
        <div className="relative h-36 sm:h-44 w-full overflow-hidden border-b border-[#D5CBB7]">
          <img
            src={NEWS_COO_BANNER}
            alt="Gaviotas mensajeras entregando el Diario Económico Mundial"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#FBF8F1] via-[#FBF8F1]/45 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#565B63] tabular-nums">
                Edición N.º {chronicle.newspaperEdition ?? 1} · {formatStoryDate(chronicle.currentDate)} · Red de Gaviotas Mensajeras
              </p>
              <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-[#1A1C20] leading-none mt-1">
                {PAPER_NAME}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onSimulateMonth}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Avanzar 1 mes del mundo</span>
              </button>
              <button
                type="button"
                onClick={onTriggerMajorEvent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#9B2226] bg-[#FBF8F1] hover:bg-[#9B2226] text-[#9B2226] hover:text-[#FBF8F1] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Edición Extra</span>
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#565B63]">
          <span>“Cada titular responde a un hecho registrado en los mares; los rumores pueden errar.”</span>
          <span className="tabular-nums">
            {articles.length} noticias publicadas · {unpublishedEvents.length} hechos menores/privados
          </span>
        </div>
      </header>

      {/* Emperadores del Mar (Yonko) Broadsheet Feature */}
      <section className="relative rounded-md overflow-hidden border border-[#6F532A] bg-[#0D2539] text-[#FBF8F1]">
        <img
          src={YONKO_STORM}
          alt="Horizonte tormentoso de los Emperadores del Mar"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-35"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(13,37,57,0.92) 0%, rgba(13,37,57,0.78) 65%, rgba(13,37,57,0.88) 100%)',
          }}
        />
        <div className="relative z-10 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#FBF8F1]/18 pb-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#EEDBB8]">
                Equilibrio del Nuevo Mundo · {yonkoCharacters.length === 5 ? 'Cinco Emperadores' : 'Cuatro Emperadores'}
              </p>
              <h2 className="font-serif text-2xl font-semibold text-[#FBF8F1] mt-0.5">
                Emperadores del Mar (Yonko)
              </h2>
            </div>

            {protagonist && !heroIsYonko && onPromoteProtagonistYonko && (
              heroEligibleYonko ? (
                <button
                  type="button"
                  onClick={onPromoteProtagonistYonko}
                  className="px-4 py-2 rounded-md bg-[#9B2226] hover:bg-[#7F1B1E] text-[#FBF8F1] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Proclamarse Emperador del Mar
                </button>
              ) : (
                <p className="font-mono text-[11px] text-[#EEDBB8] tabular-nums">
                  Para figurar como Yonko: {formatBountyShort(YONKO_ELIGIBILITY_BOUNTY)} o rango {YONKO_ELIGIBILITY_POWER}+ (actual: {formatBountyShort(chronicle.protagonist.bounty)} · rango {heroPower})
                </p>
              )
            )}
            {protagonist && heroIsYonko && (
              <p className="font-mono text-xs text-[#EEDBB8] font-semibold">
                {protagonist.name} ocupa un asiento imperial
              </p>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {yonkoCharacters.map((y) => {
              const bountyVal = y.isProtagonist
                ? Math.max(chronicle.protagonist.bounty, y.bounty, chronicle.bountyRecords?.[y.id]?.currentBounty ?? 0)
                : chronicle.bountyRecords?.[y.id]?.currentBounty ?? y.bounty;
              return (
                <button
                  key={y.id}
                  type="button"
                  onClick={() => onOpenPosterFor(y.id)}
                  className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                    y.isProtagonist
                      ? 'border-[#EEDBB8] bg-[#9B2226]/35 hover:bg-[#9B2226]/50'
                      : 'border-[#FBF8F1]/22 bg-[#0D2539]/65 hover:border-[#EEDBB8]/70'
                  }`}
                >
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#EEDBB8]">
                    {y.isProtagonist ? 'Tú · Emperador' : 'Emperador'}
                  </p>
                  <p className="font-serif text-base font-semibold text-[#FBF8F1] truncate mt-0.5">
                    {y.name}
                  </p>
                  <p className="font-mono text-xs tabular-nums text-[#D6CBB7] mt-1">
                    {formatBountyShort(bountyVal)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                filter === opt.id
                  ? 'bg-[#1A1C20] text-[#FBF8F1]'
                  : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowUnpublished((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs text-[#565B63] hover:text-[#143652] whitespace-nowrap cursor-pointer"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>{showUnpublished ? 'Ocultar hechos no publicados' : 'Ver registro privado (director)'}</span>
        </button>
      </div>

      {/* Broadsheet Content */}
      {!leadArticle ? (
        <div className="py-16 text-center border border-[#D5CBB7] bg-[#FBF8F1]">
          <p className="font-serif text-xl text-[#1A1C20]">No hay noticias en esta sección todavía.</p>
          <p className="text-sm text-[#565B63] mt-1">
            Avanzá un mes del mundo o elegí otra categoría para leer los despachos recientes.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Main Column */}
          <div className="lg:col-span-8 space-y-8">
            {/* Lead Story */}
            <article className="pb-8 border-b border-[#D5CBB7]">
              <button
                type="button"
                onClick={() => setSelectedArticle(leadArticle)}
                className="w-full text-left group cursor-pointer"
              >
                <div className="grid md:grid-cols-12 gap-6 items-start">
                  <div className={activeLeadChar ? 'md:col-span-8 space-y-3' : 'md:col-span-12 space-y-3'}>
                    <p className="font-mono text-xs tabular-nums text-[#565B63]">
                      <span className={reliabilityTone(leadArticle.reliability)}>
                        {RELIABILITY_LABELS[leadArticle.reliability].toUpperCase()}
                      </span>
                      {' · '}
                      {NEWS_CATEGORY_LABELS[leadArticle.category]}
                      {' · '}
                      {leadArticle.region}
                      {' · '}
                      {formatStoryDate(leadArticle.publishedDate)}
                    </p>
                    <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#1A1C20] leading-tight group-hover:text-[#143652] transition-colors">
                      {leadArticle.headline}
                    </h2>
                    <p className="font-serif text-lg text-[#3D4148] leading-snug italic">
                      {leadArticle.subtitle}
                    </p>
                    <p className="text-sm text-[#565B63] leading-relaxed max-w-[66ch]">
                      {leadArticle.body}
                    </p>
                    <p className="font-mono text-[11px] text-[#7A7265] pt-1">
                      Fuente: {leadArticle.source} · Actores: {leadArticle.involvedCharacterNames.join(', ') || 'Sin confirmar'}
                    </p>
                  </div>

                  {activeLeadChar && (
                    <div className="md:col-span-4">
                      <div className="border-2 border-[#6F532A] bg-[#E9D7B0] p-2">
                        <WantedPortrait
                          asset={resolvePortraitAsset(activeLeadChar, chronicle.portraits)}
                          characterName={activeLeadChar.name}
                          deceased={activeLeadChar.status === 'Fallecido'}
                          className="aspect-[4/5] w-full"
                        />
                        <p className="mt-1.5 text-center font-serif text-xs font-semibold text-[#2B1B0B] truncate">
                          {activeLeadChar.name}
                        </p>
                        <p className="text-center font-mono text-[10px] tabular-nums text-[#5D4322]">
                          {activeLeadChar.status === 'Fallecido'
                            ? 'FALLECIDO'
                            : formatBountyShort(activeLeadChar.bounty)}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </button>
            </article>

            {/* Secondary Stories (2-col) */}
            {secondaryArticles.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-6 pb-8 border-b border-[#D5CBB7]">
                {secondaryArticles.map((art) => (
                  <article key={art.id} className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setSelectedArticle(art)}
                      className="w-full text-left group cursor-pointer space-y-1.5"
                    >
                      <p className="font-mono text-[11px] tabular-nums text-[#565B63]">
                        <span className={reliabilityTone(art.reliability)}>
                          {RELIABILITY_LABELS[art.reliability]}
                        </span>
                        {' · '}
                        {NEWS_CATEGORY_LABELS[art.category]}
                        {' · '}
                        Ed. #{art.editionNumber}
                      </p>
                      <h3 className="font-serif text-xl font-bold text-[#1A1C20] leading-snug group-hover:text-[#143652]">
                        {art.headline}
                      </h3>
                      <p className="text-sm text-[#565B63] leading-relaxed line-clamp-3">
                        {art.body}
                      </p>
                      <p className="font-mono text-[11px] text-[#7A7265]">
                        {art.region} · {formatStoryDate(art.publishedDate)}
                      </p>
                    </button>
                  </article>
                ))}
              </div>
            )}

            {/* Wire / Historical Dispatches */}
            {wireArticles.length > 0 && (
              <section className="space-y-3">
                <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-[#565B63]">
                  Boletines y cables anteriores
                </h3>
                <div className="divide-y divide-[#D5CBB7] border-t border-b border-[#D5CBB7]">
                  {wireArticles.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => setSelectedArticle(art)}
                      className="w-full py-3.5 text-left flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 hover:bg-[#FBF8F1] px-2 -mx-2 transition-colors cursor-pointer"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-serif text-base font-semibold text-[#1A1C20]">
                          {art.headline}
                        </p>
                        <p className="font-mono text-[11px] text-[#7A7265] truncate">
                          <span className={reliabilityTone(art.reliability)}>
                            {RELIABILITY_LABELS[art.reliability]}
                          </span>
                          {' · '}
                          {NEWS_CATEGORY_LABELS[art.category]} · {art.region}
                        </p>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-[#565B63] shrink-0">
                        {formatStoryDate(art.publishedDate)}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Featured Wanted Posters */}
          <aside className="lg:col-span-4 lg:border-l border-[#D5CBB7] lg:pl-7 space-y-5">
            <div>
              <h3 className="font-serif text-lg font-bold text-[#1A1C20]">
                Recompensas destacadas
              </h3>
              <p className="text-xs text-[#565B63] mt-0.5">
                Carteles más relevantes de la última tirada del diario.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3.5">
              {featuredPosterChars.map((char) => (
                <WantedPosterCard
                  key={char.id}
                  character={char}
                  bountyRecord={chronicle.bountyRecords?.[char.id]}
                  portraits={chronicle.portraits}
                  compact
                  onClick={() => onOpenPosterFor(char.id)}
                />
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Director private log of unpublished minor/suppressed events */}
      {showUnpublished && (
        <section className="p-5 border border-[#D5CBB7] bg-[#EDE5D5]/65 space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-[#565B63]">
            Registro privado de acontecimientos no publicados ({unpublishedEvents.length})
          </h3>
          {unpublishedEvents.length === 0 ? (
            <p className="text-sm text-[#565B63]">
              Todos los acontecimientos registrados hasta ahora tuvieron suficiente impacto para salir en prensa.
            </p>
          ) : (
            <div className="divide-y divide-[#D5CBB7]">
              {unpublishedEvents.slice(-8).reverse().map((ev) => (
                <div key={ev.id} className="py-2.5 text-sm">
                  <p className="font-mono text-[11px] text-[#7A7265]">
                    {ev.id} · {formatStoryDate(ev.date)} · {ev.importance} · {ev.publicationState}
                  </p>
                  <p className="font-serif font-semibold text-[#1A1C20]">{ev.title}</p>
                  <p className="text-[#565B63]">{ev.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Article Detail Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 bg-[#1A1C20]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedArticle.headline}
        >
          <div className="max-w-2xl w-full max-h-[88vh] overflow-y-auto bg-[#FBF8F1] border-2 border-[#1A1C20] p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#D5CBB7] pb-4">
              <div className="space-y-1">
                <p className="font-mono text-xs tabular-nums text-[#565B63]">
                  Edición #{selectedArticle.editionNumber} ·{' '}
                  <span className={reliabilityTone(selectedArticle.reliability)}>
                    {RELIABILITY_LABELS[selectedArticle.reliability].toUpperCase()}
                  </span>{' '}
                  · {NEWS_CATEGORY_LABELS[selectedArticle.category]}
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A1C20] leading-tight">
                  {selectedArticle.headline}
                </h2>
                <p className="font-serif italic text-[#3D4148]">{selectedArticle.subtitle}</p>
              </div>
              <button
                type="button"
                aria-label="Cerrar noticia"
                onClick={() => setSelectedArticle(null)}
                className="p-1 text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-base text-[#1A1C20] leading-relaxed">{selectedArticle.body}</p>

            {/* Provenance connected to WorldEvent */}
            <div className="p-4 bg-[#EDE5D5]/70 border border-[#D5CBB7] space-y-2 text-xs font-mono text-[#565B63]">
              <div className="flex items-center gap-2 text-[#1A1C20] font-semibold">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Trazabilidad del acontecimiento</span>
              </div>
              <p>Acontecimiento vinculado: {selectedArticle.eventId}</p>
              <p>Fecha del hecho: {formatStoryDate(selectedArticle.eventDate)} · Fecha de publicación: {formatStoryDate(selectedArticle.publishedDate)}</p>
              <p>Región / lugar: {selectedArticle.region}{activeEvent?.location ? ` (${activeEvent.location})` : ''}</p>
              <p>Fuente: {selectedArticle.source}</p>
              <p>Involucra al protagonista: {selectedArticle.involvesProtagonist ? 'Sí' : 'No (suceso autónomo del mundo)'}</p>
            </div>

            {selectedArticle.involvedCharacterIds.length > 0 && (
              <div className="space-y-2">
                <p className="font-mono text-xs uppercase tracking-wider text-[#565B63]">
                  Personajes mencionados
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedArticle.involvedCharacterIds.map((id) => {
                    const ch = chronicle.characters.find((c) => c.id === id);
                    if (!ch) return null;
                    return (
                      <div key={id} className="inline-flex items-center gap-1.5 border border-[#D5CBB7] bg-[#F6F1E6] px-2.5 py-1.5 text-xs">
                        <span className="font-medium text-[#1A1C20]">{ch.name}</span>
                        <span className="text-[#7A7265]">·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedArticle(null);
                            onOpenPosterFor(ch.id);
                          }}
                          className="text-[#9B2226] hover:underline cursor-pointer"
                        >
                          Cartel
                        </button>
                        <span className="text-[#7A7265]">·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedArticle(null);
                            onOpenCharacter(ch.id);
                          }}
                          className="text-[#143652] hover:underline cursor-pointer"
                        >
                          Ficha
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
