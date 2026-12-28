import { useState } from 'react';
import { CheckCircle2, Compass, GitBranch, Plus, Sparkles, X } from 'lucide-react';
import type { ArcOrigin, ArcStatus, Chronicle, StoryArc } from '../simulation/types';
import { CANON_ARC_TEMPLATES, instantiateCanonArc } from '../simulation/canonArcs';
import { buildId, formatShortDate } from '../simulation/engine';

interface ArcsViewProps {
  chronicle: Chronicle;
  onSetActiveArc: (arcId: string) => void;
  onAddArc: (arc: StoryArc, makeFocus?: boolean) => void;
  onUpdateArc: (arc: StoryArc) => void;
  onDeleteArc: (arcId: string) => void;
}

const ARC_TYPES: StoryArc['arcType'][] = [
  'Investigación',
  'Exploración',
  'Política',
  'Supervivencia',
  'Navegación',
  'Conspiración',
  'Entrenamiento',
  'Conflicto personal',
  'Guerra / Clímax',
];

export function ArcsView({
  chronicle,
  onSetActiveArc,
  onAddArc,
  onUpdateArc,
  onDeleteArc,
}: ArcsViewProps) {
  const [filter, setFilter] = useState<'todos' | 'activo' | 'latente' | 'concluido'>('todos');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [showCanonCatalog, setShowCanonCatalog] = useState(false);

  const [title, setTitle] = useState('');
  const [origin, setOrigin] = useState<ArcOrigin>('alternativo');
  const [arcType, setArcType] = useState<StoryArc['arcType']>('Navegación');
  const [conflict, setConflict] = useState('');
  const [stakes, setStakes] = useState('');
  const [opposition, setOpposition] = useState('');
  const [formError, setFormError] = useState('');
  const [divergenceInputById, setDivergenceInputById] = useState<Record<string, string>>({});

  const allArcs: StoryArc[] =
    chronicle.arcs && chronicle.arcs.length > 0
      ? chronicle.arcs
      : chronicle.currentArc
        ? [chronicle.currentArc]
        : [];

  const focusId =
    chronicle.activeArcId ?? allArcs.find((a) => a.status === 'activo')?.id ?? allArcs[0]?.id;

  const filtered = allArcs.filter((a) => (filter === 'todos' ? true : a.status === filter));
  const addedCanonRefs = new Set(allArcs.map((a) => a.canonRef).filter(Boolean));
  const isCanonStrict = chronicle.rules.canonMode === 'canon_estricto';

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !conflict.trim()) {
      setFormError('Indica al menos el título y el conflicto central del arco.');
      return;
    }
    const created: StoryArc = {
      id: buildId('arc'),
      title: title.trim(),
      origin,
      status: 'activo',
      canonStatus: 'Original',
      arcType,
      phase: 'Planteamiento',
      centralConflict: conflict.trim(),
      stakes: stakes.trim() || 'Por definirse en escena.',
      opposingForce: opposition.trim() || 'Por descubrir.',
      keyCharacters: [],
      unresolvedThreads: [],
      divergenceLog: [],
      startedAt: chronicle.currentDate,
    };
    onAddArc(created, true);
    setTitle('');
    setConflict('');
    setStakes('');
    setOpposition('');
    setFormError('');
    setShowCustomForm(false);
  };

  const handleAddDivergence = (arc: StoryArc) => {
    const raw = (divergenceInputById[arc.id] ?? '').trim();
    if (!raw) return;
    const entry = `${formatShortDate(chronicle.currentDate)}: ${raw}`;
    onUpdateArc({
      ...arc,
      canonStatus:
        arc.origin === 'canon'
          ? arc.canonStatus === 'Roto / Alternativo'
            ? 'Roto / Alternativo'
            : 'Desviado'
          : arc.canonStatus,
      divergenceLog: [...(arc.divergenceLog ?? []), entry],
    });
    setDivergenceInputById((prev) => ({ ...prev, [arc.id]: '' }));
  };

  const handleStatusChange = (arc: StoryArc, nextStatus: ArcStatus) => {
    onUpdateArc({
      ...arc,
      status: nextStatus,
      endedAt: nextStatus === 'concluido' ? chronicle.currentDate : undefined,
    });
  };

  return (
    <div className="space-y-8 animate-scene-in">
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#A67628] mb-1">
              Modo actual: {isCanonStrict ? 'Canon estricto' : 'Universo alternativo'}
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#1A1C20]">
              Sagas, arcos y desvíos del canon
            </h1>
            <p className="text-sm text-[#565B63] mt-1 max-w-[68ch]">
              Navegá sagas canónicas de One Piece respetando la cronología oficial o desviá su
              desenlace con tus actos, abriendo tramas alternativas y personales en paralelo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowCanonCatalog((p) => !p);
                setShowCustomForm(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#C4B79E] bg-[#FBF8F1] hover:border-[#143652] text-xs font-medium text-[#1A1C20] cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 text-[#143652]" />
              <span>{showCanonCatalog ? 'Ocultar catálogo canon' : 'Sumar saga canónica'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCustomForm((p) => !p);
                setShowCanonCatalog(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear arco alternativo</span>
            </button>
          </div>
        </div>
        <div className="nautical-rule" aria-hidden="true" />
      </div>

      {showCustomForm && (
        <form
          onSubmit={handleCreateCustom}
          className="p-5 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
              Nuevo arco alternativo o personal
            </h2>
            <button
              type="button"
              aria-label="Cerrar formulario"
              onClick={() => setShowCustomForm(false)}
              className="text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {formError && <p className="text-xs text-[#9B2226]">{formError}</p>}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <label className="space-y-1 sm:col-span-2 lg:col-span-1">
              <span className="text-xs font-medium text-[#565B63]">Título del arco</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. El mapa perdido de la isla sin brújula"
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Origen</span>
              <select
                value={origin}
                onChange={(e) => setOrigin(e.target.value as ArcOrigin)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              >
                <option value="alternativo">Alternativo (cambia el rumbo del mar)</option>
                <option value="personal">Personal (trama de tu tripulación)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Naturaleza</span>
              <select
                value={arcType}
                onChange={(e) => setArcType(e.target.value as StoryArc['arcType'])}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              >
                {ARC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 sm:col-span-2 lg:col-span-3">
              <span className="text-xs font-medium text-[#565B63]">Conflicto central</span>
              <textarea
                rows={2}
                value={conflict}
                onChange={(e) => setConflict(e.target.value)}
                placeholder="Qué intriga, flota o promesa empuja este arco..."
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-[#565B63]">Qué está en juego</span>
              <input
                type="text"
                value={stakes}
                onChange={(e) => setStakes(e.target.value)}
                placeholder="Vidas, islas, recompensas, alianzas..."
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Fuerza opositora</span>
              <input
                type="text"
                value={opposition}
                onChange={(e) => setOpposition(e.target.value)}
                placeholder="Pirata, Marina, facción..."
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="px-4 py-2 text-xs text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer"
            >
              Abrir arco
            </button>
          </div>
        </form>
      )}

      {showCanonCatalog && (
        <section className="p-5 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
                Catálogo de sagas canónicas de One Piece
              </h2>
              <p className="text-xs text-[#565B63]">
                Sumalas en paralelo como activas o dejalas latentes hasta que tu Log Pose apunte a
                esa isla.
              </p>
            </div>
            <button
              type="button"
              aria-label="Cerrar catálogo"
              onClick={() => setShowCanonCatalog(false)}
              className="text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {CANON_ARC_TEMPLATES.map((tpl) => {
              const alreadyAdded = addedCanonRefs.has(tpl.canonRef);
              return (
                <article
                  key={tpl.canonRef}
                  className="p-4 bg-[#F6F1E6] border border-[#D5CBB7] rounded-md flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-mono text-[#A67628]">
                      {tpl.eraLabel} · {tpl.arcType}
                    </p>
                    <h3 className="font-serif text-lg font-semibold text-[#1A1C20]">{tpl.title}</h3>
                    <p className="text-xs text-[#565B63] leading-relaxed">{tpl.canonPremise}</p>
                    <p className="text-[11px] text-[#7A7265]">
                      <span className="font-medium text-[#1A1C20]">Posibles desvíos: </span>
                      {tpl.divergenceHooks[0]}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2D9C7]">
                    {alreadyAdded ? (
                      <span className="inline-flex items-center gap-1 text-xs text-[#143652]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Ya forma parte de tu bitácora
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const arc = instantiateCanonArc(tpl, chronicle.currentDate);
                            onAddArc(arc, true);
                          }}
                          className="px-3 py-1.5 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer"
                        >
                          Activar ahora
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const arc = {
                              ...instantiateCanonArc(tpl, chronicle.currentDate),
                              status: 'latente' as const,
                            };
                            onAddArc(arc, false);
                          }}
                          className="px-3 py-1.5 rounded-md border border-[#C4B79E] bg-[#FBF8F1] text-[#1A1C20] text-xs font-medium cursor-pointer"
                        >
                          Dejar latente
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(['todos', 'activo', 'latente', 'concluido'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
              filter === key
                ? 'bg-[#1A1C20] text-[#FBF8F1]'
                : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
            }`}
          >
            {key}
          </button>
        ))}
      </div>

      {/* Arcs list */}
      <div className="space-y-6">
        {filtered.length === 0 ? (
          <p className="py-10 text-sm text-[#565B63] text-center border-t border-b border-[#D5CBB7]">
            No hay arcos en esta categoría todavía.
          </p>
        ) : (
          filtered.map((arc) => {
            const isFocus = arc.id === focusId;
            return (
              <article
                key={arc.id}
                className={`p-5 md:p-6 rounded-md border space-y-4 ${
                  isFocus
                    ? 'nautical-frame bg-[#FBF8F1] border-[#143652]'
                    : 'bg-[#FBF8F1]/65 border-[#D5CBB7]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono text-[#A67628]">
                      {arc.origin === 'canon'
                        ? 'Saga canónica'
                        : arc.origin === 'alternativo'
                          ? 'Arco alternativo'
                          : 'Arco personal'}{' '}
                      · {arc.arcType} · {arc.phase} · {arc.canonStatus}
                      {isFocus ? ' · Foco actual' : ''}
                    </p>
                    <h2 className="font-serif text-2xl font-semibold text-[#1A1C20]">
                      {arc.title}
                    </h2>
                    <p className="text-xs font-mono text-[#7A7265]">
                      Inicio: {formatShortDate(arc.startedAt)}
                      {arc.endedAt ? ` · Cierre: ${formatShortDate(arc.endedAt)}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {!isFocus && arc.status !== 'concluido' && (
                      <button
                        type="button"
                        onClick={() => onSetActiveArc(arc.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] font-medium cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Poner en foco</span>
                      </button>
                    )}
                    <select
                      aria-label={`Estado de ${arc.title}`}
                      value={arc.status}
                      onChange={(e) => handleStatusChange(arc, e.target.value as ArcStatus)}
                      className="px-2.5 py-1.5 rounded-md border border-[#C4B79E] bg-[#F6F1E6] text-[#1A1C20]"
                    >
                      <option value="activo">Activo</option>
                      <option value="latente">Latente</option>
                      <option value="concluido">Concluido</option>
                    </select>
                    {allArcs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteArc(arc.id)}
                        className="text-[#7A7265] hover:text-[#9B2226] px-1.5 py-1 cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4 text-sm pt-2 border-t border-[#E2D9C7]">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#1A1C20]">Conflicto central</p>
                    <p className="text-[#565B63] leading-relaxed">{arc.centralConflict}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#1A1C20]">En juego y oposición</p>
                    <p className="text-[#565B63] leading-relaxed">
                      {arc.stakes}
                      {arc.opposingForce ? ` — Frente a: ${arc.opposingForce}` : ''}
                    </p>
                  </div>
                </div>

                {arc.canonPremise && (
                  <p className="text-xs text-[#7A7265] leading-relaxed italic">
                    Línea original de referencia: {arc.canonPremise}
                  </p>
                )}

                {arc.unresolvedThreads.length > 0 && (
                  <div className="space-y-1 text-xs">
                    <p className="font-mono text-[#565B63]">Hilos abiertos</p>
                    <ul className="space-y-1 text-[#1A1C20]">
                      {arc.unresolvedThreads.map((thread, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="text-[#A67628] select-none">—</span>
                          <span>{thread}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {arc.outcome && (
                  <p className="text-sm text-[#1A1C20] pt-2 border-t border-[#E2D9C7]">
                    <span className="font-medium">Desenlace registrado: </span>
                    {arc.outcome}
                  </p>
                )}

                <div className="pt-3 border-t border-[#E2D9C7] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-1.5 text-xs font-mono text-[#565B63]">
                      <GitBranch className="w-3.5 h-3.5 text-[#A67628]" />
                      <span>Registro de desvíos y cambios ({arc.divergenceLog.length})</span>
                    </p>
                    {arc.origin === 'canon' && (
                      <select
                        aria-label={`Relación con el canon de ${arc.title}`}
                        value={arc.canonStatus}
                        onChange={(e) =>
                          onUpdateArc({
                            ...arc,
                            canonStatus: e.target.value as StoryArc['canonStatus'],
                          })
                        }
                        className="px-2 py-1 rounded border border-[#C4B79E] bg-[#F6F1E6] text-[11px] text-[#1A1C20]"
                      >
                        <option value="En curso">En curso</option>
                        <option value="Fiel al canon">Fiel al canon</option>
                        <option value="Desviado">Desviado</option>
                        <option value="Roto / Alternativo">Roto / Alternativo</option>
                      </select>
                    )}
                  </div>

                  {arc.divergenceLog.length > 0 && (
                    <ul className="space-y-1 text-xs text-[#1A1C20]">
                      {arc.divergenceLog.map((line, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-[#9B2226] select-none">•</span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={divergenceInputById[arc.id] ?? ''}
                      onChange={(e) =>
                        setDivergenceInputById((prev) => ({ ...prev, [arc.id]: e.target.value }))
                      }
                      placeholder="Anotar un desvío confirmado (ej. Interceptaste la nave antes del puerto)..."
                      className="flex-1 min-w-[220px] px-3 py-1.5 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-xs text-[#1A1C20]"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddDivergence(arc)}
                      className="px-3 py-1.5 rounded-md border border-[#C4B79E] bg-[#FBF8F1] hover:border-[#143652] text-xs font-medium text-[#1A1C20] cursor-pointer whitespace-nowrap"
                    >
                      Registrar cambio
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
