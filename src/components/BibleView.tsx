import { useState } from 'react';
import { Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import type { BibleCategory, BibleEntry, Chronicle, InfoReliability } from '../simulation/types';
import { buildId, formatShortDate } from '../simulation/engine';

interface BibleViewProps {
  chronicle: Chronicle;
  onAddEntry: (entry: BibleEntry) => void;
  onUpdateEntry: (entry: BibleEntry) => void;
  onDeleteEntry: (id: string) => void;
}

const CATEGORY_LABELS: Record<BibleCategory, string> = {
  ambientacion: 'Mares, islas y geografía',
  reglas: 'Reglas del mundo, Frutas y Haki',
  conocido: 'Hechos conocidos',
  secreto: 'Secretos sin resolver',
  nota_jugador: 'Notas del jugador',
};

const RELIABILITY_LABELS: Record<InfoReliability, string> = {
  confirmado: 'Confirmado',
  incompleto: 'Incompleto',
  antiguo: 'Antiguo',
  manipulado: 'Manipulado',
  falso: 'Falso',
  rumor: 'Rumor',
};

export function BibleView({
  chronicle,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
}: BibleViewProps) {
  const [filter, setFilter] = useState<'todo' | BibleCategory>('todo');
  const [showSecrets, setShowSecrets] = useState(
    chronicle.rules.hiddenAgendaVisibility === 'director',
  );
  const [showAdd, setShowAdd] = useState(false);
  const [category, setCategory] = useState<BibleCategory>('nota_jugador');
  const [reliability, setReliability] = useState<InfoReliability>('confirmado');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');

  const filtered = chronicle.bible.filter((entry) =>
    filter === 'todo' ? true : entry.category === filter,
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Escribe tanto el título como el contenido de la entrada.');
      return;
    }
    onAddEntry({
      id: buildId('bible'),
      category,
      title: title.trim(),
      content: content.trim(),
      establishedAt: chronicle.currentDate,
      source: 'jugador',
      discovered: category === 'secreto' ? false : undefined,
      reliability,
    });
    setTitle('');
    setContent('');
    setError('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6 animate-scene-in">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#D5CBB7]">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1A1C20]">
            Bitácora de continuidad
          </h1>
          <p className="text-sm text-[#565B63] mt-1 max-w-[62ch]">
            Todo lo registrado aquí actúa como memoria estricta del director en cada turno. Separa
            los informes que tu personaje conoce de los secretos ocultos del mundo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowSecrets((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#C4B79E] bg-[#FBF8F1] text-xs font-medium text-[#1A1C20] hover:border-[#143652] cursor-pointer whitespace-nowrap"
          >
            {showSecrets ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showSecrets ? 'Ocultar secretos' : 'Mostrar secretos'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva entrada</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilter('todo')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
            filter === 'todo'
              ? 'bg-[#1A1C20] text-[#FBF8F1]'
              : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
          }`}
        >
          Todo ({chronicle.bible.length})
        </button>
        {(Object.keys(CATEGORY_LABELS) as BibleCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
              filter === cat
                ? 'bg-[#1A1C20] text-[#FBF8F1]'
                : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="p-5 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-4"
        >
          <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
            Añadir dato canónico a la bitácora
          </h2>
          {error && <p className="text-xs text-[#9B2226]">{error}</p>}
          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Sección</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BibleCategory)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              >
                {(Object.keys(CATEGORY_LABELS) as BibleCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 sm:col-span-1">
              <span className="text-xs font-medium text-[#565B63]">Fiabilidad</span>
              <select
                value={reliability}
                onChange={(e) => setReliability(e.target.value as InfoReliability)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              >
                {(Object.keys(RELIABILITY_LABELS) as InfoReliability[]).map((rel) => (
                  <option key={rel} value={rel}>
                    {RELIABILITY_LABELS[rel]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-[#565B63]">Título</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Juramento del muelle de Villa Foosha"
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1 sm:col-span-3">
              <span className="text-xs font-medium text-[#565B63]">Detalle establecido</span>
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 text-xs text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer"
            >
              Guardar en la bitácora
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[#D5CBB7] border-t border-b border-[#D5CBB7]">
        {filtered.length === 0 ? (
          <p className="py-10 text-sm text-[#565B63] text-center">
            No hay entradas en esta sección todavía.
          </p>
        ) : (
          filtered.map((entry) => {
            const isHiddenSecret =
              entry.category === 'secreto' && !entry.discovered && !showSecrets;
            return (
              <article key={entry.id} className="py-5 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="space-y-0.5">
                    <p className="text-xs font-mono text-[#565B63] tabular-nums">
                      {CATEGORY_LABELS[entry.category]} · {formatShortDate(entry.establishedAt)} ·
                      Origen: {entry.source}
                      {entry.reliability ? ` · ${RELIABILITY_LABELS[entry.reliability]}` : ''}
                      {entry.category === 'secreto'
                        ? entry.discovered
                          ? ' · Descubierto'
                          : ' · Oculto'
                        : ''}
                    </p>
                    <h3 className="font-serif text-xl font-semibold text-[#1A1C20]">
                      {entry.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    {entry.category === 'secreto' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEntry({ ...entry, discovered: !entry.discovered })
                        }
                        className="text-[#143652] hover:underline cursor-pointer"
                      >
                        {entry.discovered ? 'Volver a ocultar' : 'Marcar descubierto'}
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Eliminar "${entry.title}"`}
                      onClick={() => onDeleteEntry(entry.id)}
                      className="text-[#7A7265] hover:text-[#9B2226] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isHiddenSecret ? (
                  <p className="text-sm text-[#565B63] italic">
                    Contenido reservado para preservar el misterio. Activa «Mostrar secretos» si
                    quieres consultarlo.
                  </p>
                ) : (
                  <p className="text-sm text-[#1A1C20]/85 leading-relaxed max-w-[70ch]">
                    {entry.content}
                  </p>
                )}
              </article>
            );
          })
        )}
      </div>

      {(chronicle.organizations ?? []).length > 0 && (
        <section className="pt-8 space-y-4">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-semibold text-[#1A1C20]">
              Facciones, potencias y reputación
            </h2>
            <p className="text-sm text-[#565B63]">
              La fama nunca es universal: la Marina, los Yonko, los Revolucionarios y los bajos
              fondos recuerdan tus tratos por separado.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {(chronicle.organizations ?? []).map((org) => (
              <article
                key={org.id}
                className="p-4 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-mono text-[11px] text-[#A67628]">
                    {org.kind} · {org.influence}
                  </p>
                  <p className="font-mono text-xs tabular-nums text-[#1A1C20]">
                    {org.reputationLabel} (
                    {org.reputationScore >= 0 ? `+${org.reputationScore}` : org.reputationScore})
                  </p>
                </div>
                <h3 className="font-serif text-xl font-semibold text-[#1A1C20]">{org.name}</h3>
                <p className="text-xs text-[#565B63] leading-relaxed">{org.ideology}</p>
                <p className="text-xs text-[#1A1C20]/85">
                  <span className="font-medium">Objetivo: </span>
                  {org.longTermGoal}
                </p>
                {org.weaknesses && showSecrets && (
                  <p className="text-xs text-[#9B2226]">
                    <span className="font-medium">Debilidad: </span>
                    {org.weaknesses}
                  </p>
                )}
                {org.lastNote && (
                  <p className="text-[11px] font-mono text-[#7A7265] pt-1 border-t border-[#E2D9C7]">
                    {org.lastNote}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
