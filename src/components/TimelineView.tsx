import { useState } from 'react';
import { Eye, EyeOff, FastForward } from 'lucide-react';
import type { Chronicle, SceneType } from '../simulation/types';
import { calculateAge, formatStoryDate } from '../simulation/engine';

interface TimelineViewProps {
  chronicle: Chronicle;
  onOpenTimeSkip: () => void;
}

const SCENE_FILTERS: Array<'Todas' | SceneType> = [
  'Todas',
  'Cotidiana',
  'Entrenamiento',
  'Social',
  'Exploración',
  'Combate',
  'Clímax',
  'Elipsis',
];

export function TimelineView({ chronicle, onOpenTimeSkip }: TimelineViewProps) {
  const [filter, setFilter] = useState<'Todas' | SceneType>('Todas');
  const [showOffscreen, setShowOffscreen] = useState(
    chronicle.rules.hiddenAgendaVisibility === 'director',
  );

  const filteredEvents = chronicle.timeline
    .filter((evt) => (filter === 'Todas' ? true : evt.sceneType === filter))
    .slice()
    .reverse();

  return (
    <div className="space-y-8 animate-scene-in">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#D5CBB7]">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1A1C20]">
            Cronología de los mares
          </h1>
          <p className="text-sm text-[#565B63] mt-1 font-mono tabular-nums">
            Fecha actual: {formatStoryDate(chronicle.currentDate)} · {chronicle.timeline.length}{' '}
            hitos registrados
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowOffscreen((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#C4B79E] bg-[#FBF8F1] text-xs font-medium text-[#1A1C20] hover:border-[#143652] cursor-pointer whitespace-nowrap"
          >
            {showOffscreen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showOffscreen ? 'Ocultar sucesos off-screen' : 'Ver sucesos off-screen'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenTimeSkip}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Avanzar meses (elipsis)</span>
          </button>
        </div>
      </div>

      {/* Synchronized character ages */}
      <section className="space-y-3">
        <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
          Edades sincronizadas
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 border-t border-b border-[#D5CBB7] py-4">
          {chronicle.characters.map((char) => {
            const age = calculateAge(
              char.birthYear,
              char.birthMonth,
              chronicle.currentDate.year,
              chronicle.currentDate.month,
            );
            return (
              <div key={char.id} className="space-y-0.5">
                <p className="text-sm font-medium text-[#1A1C20] truncate">{char.name}</p>
                <p
                  className={`font-mono text-xs tabular-nums ${
                    char.status === 'Fallecido' || char.status === 'Capturado'
                      ? 'text-[#9B2226]'
                      : 'text-[#143652]'
                  }`}
                >
                  {age} años · {char.status}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Current arc overview */}
      {chronicle.currentArc && (
        <section className="space-y-2 pb-6 border-b border-[#D5CBB7]">
          <p className="text-xs font-mono text-[#A67628]">
            Arco en curso · {chronicle.currentArc.arcType} · {chronicle.currentArc.phase}
          </p>
          <h2 className="font-serif text-2xl font-semibold text-[#1A1C20]">
            {chronicle.currentArc.title}
          </h2>
          <p className="text-sm text-[#565B63] leading-relaxed max-w-[70ch]">
            {chronicle.currentArc.centralConflict}
          </p>
          <p className="text-xs text-[#1A1C20]">
            <span className="font-medium">En juego: </span>
            {chronicle.currentArc.stakes}
            {chronicle.currentArc.opposingForce
              ? ` · Fuerza opositora: ${chronicle.currentArc.opposingForce}`
              : ''}
          </p>
        </section>
      )}

      {/* Autonomous world pulses (Periódico Mundial / Gaviota) */}
      {(chronicle.worldPulses ?? []).length > 0 && (
        <section className="space-y-3 pb-6 border-b border-[#D5CBB7]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
              Periódico Mundial y rumores del mar
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#7A7265]">
              {(chronicle.worldEvents ?? []).length} acontecimientos registrados · {(chronicle.newspaperArticles ?? []).length} publicados
            </span>
          </div>
          <div className="divide-y divide-[#E2D9C7]">
            {(chronicle.worldPulses ?? [])
              .filter((wp) => wp.visibility !== 'oculto' || showOffscreen)
              .slice()
              .reverse()
              .map((wp) => (
                <article key={wp.id} className="py-3 space-y-1">
                  <p className="text-xs font-mono tabular-nums text-[#7A7265]">
                    Año {wp.date.year}, Mes {wp.date.month} · {wp.region}
                    {wp.eventId ? ` · Evento ${wp.eventId}` : ''}
                    {wp.visibility === 'oculto'
                      ? ' · Oculto'
                      : wp.visibility === 'rumor'
                        ? ' · Rumor'
                        : ''}
                  </p>
                  <p
                    className={`font-serif text-base font-semibold ${
                      wp.visibility === 'oculto' ? 'text-[#A67628]' : 'text-[#1A1C20]'
                    }`}
                  >
                    {wp.headline}
                  </p>
                  <p className="text-sm text-[#565B63] leading-relaxed max-w-[70ch]">{wp.detail}</p>
                </article>
              ))}
          </div>
        </section>
      )}

      {/* Director-gated: hidden world events & delayed consequences */}
      {showOffscreen && (
        <section className="space-y-6 pb-6 border-b border-[#D5CBB7]">
          <p className="text-xs font-mono tabular-nums text-[#565B63]">
            Reloj de progreso real: {chronicle.turnsSinceProgress ?? 0}{' '}
            {(chronicle.turnsSinceProgress ?? 0) === 1 ? 'turno' : 'turnos'} desde el último hito
            estructural.
            {(chronicle.turnsSinceProgress ?? 0) >= 5
              ? ' El narrador acelerará los acontecimientos en el próximo turno.'
              : ''}
          </p>

          {(chronicle.hiddenEvents ?? []).length > 0 && (
            <div className="space-y-2.5">
              <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
                Motor de acontecimientos ocultos
              </h2>
              <div className="divide-y divide-[#E2D9C7]">
                {(chronicle.hiddenEvents ?? []).map((ev) => (
                  <article key={ev.id} className="py-2.5 space-y-1">
                    <p className="text-xs font-mono text-[#A67628]">
                      {ev.region} · {ev.status}
                      {ev.intersectedPlayer ? ' · Ya se cruzó con tu travesía' : ''}
                    </p>
                    <p className="font-serif text-base font-semibold text-[#1A1C20]">{ev.title}</p>
                    <p className="text-sm text-[#565B63] max-w-[70ch]">{ev.summary}</p>
                  </article>
                ))}
              </div>
            </div>
          )}

          {(chronicle.delayedConsequences ?? []).length > 0 && (
            <div className="space-y-2.5">
              <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
                Consecuencias a largo plazo
              </h2>
              <div className="divide-y divide-[#E2D9C7]">
                {(chronicle.delayedConsequences ?? []).map((dc) => (
                  <article key={dc.id} className="py-2.5 space-y-1">
                    <p className="text-xs font-mono tabular-nums text-[#9B2226]">
                      {dc.status}
                      {dc.dueDate
                        ? ` · Plazo estimado: Año ${dc.dueDate.year}, Mes ${dc.dueDate.month}`
                        : ''}
                      {dc.sourceArc ? ` · Origen: ${dc.sourceArc}` : ''}
                    </p>
                    <p className="font-serif text-base font-semibold text-[#1A1C20]">{dc.title}</p>
                    <p className="text-sm text-[#565B63] max-w-[70ch]">{dc.seedEvent}</p>
                    <p className="text-xs text-[#7A7265]">
                      <span className="font-medium text-[#1A1C20]">Detonante: </span>
                      {dc.expectedTrigger}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Filter buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        {SCENE_FILTERS.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setFilter(type)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
              filter === type
                ? 'bg-[#1A1C20] text-[#FBF8F1]'
                : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
            }`}
          >
            {type}
          </button>
        ))}
      </div>

      {/* Event log */}
      <div className="divide-y divide-[#D5CBB7] border-t border-b border-[#D5CBB7]">
        {filteredEvents.length === 0 ? (
          <p className="py-10 text-sm text-[#565B63] text-center">
            No hay eventos de este tipo todavía.
          </p>
        ) : (
          filteredEvents.map((evt) => (
            <article key={evt.id} className="py-5 grid md:grid-cols-12 gap-4">
              <div className="md:col-span-3 space-y-0.5 font-mono text-xs tabular-nums text-[#565B63]">
                <p className="text-[#1A1C20] font-medium">
                  Año {evt.date.year}, Mes {evt.date.month}
                </p>
                <p>{evt.sceneType}</p>
                <p>{evt.location}</p>
              </div>
              <div className="md:col-span-9 space-y-2">
                <h3 className="font-serif text-xl font-semibold text-[#1A1C20]">{evt.title}</h3>
                <p className="text-sm text-[#565B63] leading-relaxed max-w-[66ch]">
                  {evt.summary}
                </p>
                {evt.consequences.length > 0 && (
                  <p className="text-xs text-[#1A1C20]">
                    <span className="font-medium">Consecuencias: </span>
                    {evt.consequences.join(' · ')}
                  </p>
                )}
                {evt.offscreenNote && showOffscreen && (
                  <p className="text-xs text-[#A67628] pt-1">
                    Fuera de escena: {evt.offscreenNote}
                  </p>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
