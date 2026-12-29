import { useMemo, useRef, useState } from 'react';
import { RefreshCw, Search, Sparkles, Upload, X } from 'lucide-react';
import type { CharacterSheet, Chronicle, PortraitAsset, PortraitVisualSpec } from '../simulation/types';
import { formatBounty, formatStoryDate } from '../simulation/engine';
import { formatBountyShort } from '../simulation/bountySystem';
import { compressUploadedPortrait, resolvePortraitAsset } from '../utils/portraitCatalog';
import { WantedPosterCard } from './WantedPosterCard';

interface PostersViewProps {
  chronicle: Chronicle;
  initialSelectedId?: string | null;
  onUpdatePortrait: (characterId: string, asset: PortraitAsset | null) => void;
  onOpenCharacter: (characterId: string) => void;
}

type PosterFilter = 'todos' | 'crew' | 'yonko' | 'rivales' | 'originales' | 'historicos';
type PosterSort = 'bounty_desc' | 'recent' | 'name';

const FILTER_TABS: Array<{ id: PosterFilter; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'crew', label: 'Protagonista y tripulación' },
  { id: 'yonko', label: 'Yonko y leyendas' },
  { id: 'rivales', label: 'Rivales y canon' },
  { id: 'originales', label: 'Originales' },
  { id: 'historicos', label: 'Fallecidos / Capturados' },
];

export function PostersView({
  chronicle,
  initialSelectedId = null,
  onUpdatePortrait,
  onOpenCharacter,
}: PostersViewProps) {
  const [filter, setFilter] = useState<PosterFilter>('todos');
  const [sort, setSort] = useState<PosterSort>('bounty_desc');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [portraitBusy, setPortraitBusy] = useState(false);
  const [portraitMessage, setPortraitMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const yonkoChars = useMemo(
    () =>
      (chronicle.yonkoSeats ?? [])
        .map((id) => chronicle.characters.find((c) => c.id === id))
        .filter((c): c is CharacterSheet => Boolean(c)),
    [chronicle.characters, chronicle.yonkoSeats],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chronicle.characters
      .filter((char) => {
        if (q && !`${char.name} ${char.alias ?? ''} ${char.occupation ?? ''}`.toLowerCase().includes(q)) {
          return false;
        }
        const rec = chronicle.bountyRecords?.[char.id];
        if (filter === 'crew') return char.isProtagonist || char.isCrewMember;
        if (filter === 'yonko') return Boolean(char.isYonko || (rec?.currentBounty ?? char.bounty) >= 800_000_000);
        if (filter === 'rivales') return Boolean(char.isCanon && !char.isProtagonist && !char.isYonko);
        if (filter === 'originales') return !char.isCanon && !char.isProtagonist;
        if (filter === 'historicos') return char.status === 'Fallecido' || char.status === 'Capturado';
        return true;
      })
      .sort((a, b) => {
        const ba = chronicle.bountyRecords?.[a.id]?.currentBounty ?? a.bounty ?? 0;
        const bb = chronicle.bountyRecords?.[b.id]?.currentBounty ?? b.bounty ?? 0;
        if (sort === 'bounty_desc') {
          if (bb !== ba) return bb - ba;
          if (a.isProtagonist) return -1;
          if (b.isProtagonist) return 1;
          return a.name.localeCompare(b.name, 'es');
        }
        if (sort === 'recent') {
          const da = chronicle.bountyRecords?.[a.id]?.lastUpdatedDate;
          const db = chronicle.bountyRecords?.[b.id]?.lastUpdatedDate;
          const sa = da ? da.year * 12 + da.month : 0;
          const sb = db ? db.year * 12 + db.month : 0;
          if (sb !== sa) return sb - sa;
          return bb - ba;
        }
        return a.name.localeCompare(b.name, 'es');
      });
  }, [chronicle.bountyRecords, chronicle.characters, filter, query, sort]);

  const activeChar = selectedId ? chronicle.characters.find((c) => c.id === selectedId) ?? null : null;
  const activeRecord = activeChar ? chronicle.bountyRecords?.[activeChar.id] : undefined;
  const activeAsset = activeChar ? resolvePortraitAsset(activeChar, chronicle.portraits) : null;
  const hasCustomOverride = activeChar ? Boolean(chronicle.portraits?.[activeChar.id]) : false;

  const handleGenerateAiPortrait = async (char: CharacterSheet) => {
    setPortraitBusy(true);
    setPortraitMessage(null);
    try {
      const resp = await fetch('/api/portrait-spec', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: char.name,
          alias: char.alias,
          role: char.role,
          occupation: char.occupation,
          race: char.race,
          discipline: char.discipline,
          devilFruitName: char.devilFruitName,
          devilFruitType: char.devilFruitType,
          status: char.status,
        }),
      });
      const data = (await resp.json()) as { spec?: PortraitVisualSpec; error?: string };
      if (!resp.ok || !data.spec) {
        setPortraitMessage(data.error || 'No se pudo diseñar un retrato personalizado ahora.');
        return;
      }
      onUpdatePortrait(char.id, {
        characterId: char.id,
        kind: 'svg_spec',
        spec: data.spec,
        sourceLabel: 'Retrato personalizado guardado',
        alt: `Retrato de ${char.name}`,
        generatedAt: new Date().toISOString(),
        revision: (chronicle.portraits?.[char.id]?.revision ?? 0) + 1,
      });
      setPortraitMessage('Retrato único guardado en tu partida.');
    } catch {
      setPortraitMessage('Error de conexión al generar el retrato.');
    } finally {
      setPortraitBusy(false);
    }
  };

  const handleUploadFile = async (char: CharacterSheet, file: File) => {
    setPortraitBusy(true);
    setPortraitMessage(null);
    try {
      const dataUrl = await compressUploadedPortrait(file);
      onUpdatePortrait(char.id, {
        characterId: char.id,
        kind: 'uploaded',
        imageUrl: dataUrl,
        sourceLabel: 'Imagen subida por el jugador',
        alt: `Retrato personalizado de ${char.name}`,
        generatedAt: new Date().toISOString(),
        revision: (chronicle.portraits?.[char.id]?.revision ?? 0) + 1,
      });
      setPortraitMessage('Imagen personalizada vinculada al cartel.');
    } catch (err) {
      setPortraitMessage(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    } finally {
      setPortraitBusy(false);
    }
  };

  return (
    <div className="space-y-7 animate-scene-in">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#D5CBB7]">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1A1C20]">
            Carteles de recompensa
          </h1>
          <p className="text-sm text-[#565B63] mt-1">
            Registro oficial de Se Busca conectado al historial de hechos, estados y retratos de cada personaje.
          </p>
        </div>
        <p className="font-mono text-xs tabular-nums text-[#565B63]">
          {chronicle.characters.length} expedientes · {Object.keys(chronicle.portraits ?? {}).length} retratos guardados
        </p>
      </div>

      {/* Active Yonko Seats Bar */}
      {yonkoChars.length > 0 && (
        <section className="p-4 border border-[#D5CBB7] bg-[#FBF8F1] space-y-2.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#9B2226]">
            Cuatro Emperadores del Mar (asientos Yonko vigentes)
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {yonkoChars.map((y) => (
              <button
                key={y.id}
                type="button"
                onClick={() => setSelectedId(y.id)}
                className="text-left p-2.5 bg-[#F6F1E6] border border-[#D5CBB7] hover:border-[#9B2226] transition-colors cursor-pointer"
              >
                <p className="font-serif font-semibold text-sm text-[#1A1C20] truncate">{y.name}</p>
                <p className="font-mono text-xs tabular-nums text-[#9B2226]">
                  {formatBountyShort(chronicle.bountyRecords?.[y.id]?.currentBounty ?? y.bounty)}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search, Filter & Sort */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                filter === t.id
                  ? 'bg-[#1A1C20] text-[#FBF8F1]'
                  : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#7A7265] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar personaje..."
              className="pl-8 pr-3 py-1.5 rounded-md border border-[#C4B79E] bg-[#FBF8F1] text-xs w-44"
            />
          </label>
          <select
            aria-label="Ordenar carteles"
            value={sort}
            onChange={(e) => setSort(e.target.value as PosterSort)}
            className="px-2.5 py-1.5 rounded-md border border-[#C4B79E] bg-[#FBF8F1] text-xs"
          >
            <option value="bounty_desc">Mayor recompensa</option>
            <option value="recent">Más reciente</option>
            <option value="name">Nombre (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Poster Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
        {filtered.map((char) => (
          <WantedPosterCard
            key={char.id}
            character={char}
            bountyRecord={chronicle.bountyRecords?.[char.id]}
            portraits={chronicle.portraits}
            onClick={() => {
              setPortraitMessage(null);
              setSelectedId(char.id);
            }}
          />
        ))}
      </div>

      {/* Poster Inspector Modal */}
      {activeChar && activeAsset && (
        <div
          className="fixed inset-0 z-50 bg-[#1A1C20]/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Cartel de ${activeChar.name}`}
        >
          <div className="max-w-4xl w-full max-h-[90vh] overflow-y-auto bg-[#FBF8F1] border-2 border-[#6F532A] p-5 sm:p-8">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D5CBB7]">
              <div>
                <p className="font-mono text-xs text-[#7A7265]">
                  {activeChar.role} · {activeChar.status} · {activeChar.location}
                </p>
                <h2 className="font-serif text-2xl font-bold text-[#1A1C20]">
                  Expediente de {activeChar.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Cerrar cartel"
                onClick={() => setSelectedId(null)}
                className="p-1 text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid md:grid-cols-12 gap-7 mt-6 items-start">
              {/* Left: Poster + Portrait Actions */}
              <div className="md:col-span-5 space-y-4">
                <WantedPosterCard
                  character={activeChar}
                  bountyRecord={activeRecord}
                  portraits={chronicle.portraits}
                />

                <div className="space-y-2">
                  <p className="font-mono text-[11px] text-[#565B63]">
                    Fuente del retrato: {activeAsset.sourceLabel}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={portraitBusy}
                      onClick={() => handleGenerateAiPortrait(activeChar)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{portraitBusy ? 'Diseñando...' : 'Diseñar retrato único'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={portraitBusy}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#C4B79E] bg-[#F6F1E6] text-[#1A1C20] text-xs font-medium hover:border-[#143652] disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Subir imagen</span>
                    </button>
                    {hasCustomOverride && (
                      <button
                        type="button"
                        disabled={portraitBusy}
                        onClick={() => {
                          onUpdatePortrait(activeChar.id, null);
                          setPortraitMessage('Retrato restaurado al predeterminado.');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[#9B2226] text-xs hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Restaurar</span>
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadFile(activeChar, file);
                        e.target.value = '';
                      }}
                    />
                  </div>
                  {portraitMessage && (
                    <p className="text-xs text-[#143652]">{portraitMessage}</p>
                  )}
                </div>
              </div>

              {/* Right: Threat Evaluation & Bounty History */}
              <div className="md:col-span-7 space-y-6">
                <section className="space-y-3">
                  <h3 className="font-serif text-lg font-semibold text-[#1A1C20]">
                    Evaluación del Gobierno Mundial
                  </h3>
                  <div className="grid sm:grid-cols-3 gap-3 text-xs font-mono">
                    <div className="p-3 bg-[#F6F1E6] border border-[#D5CBB7]">
                      <p className="text-[#7A7265]">Nivel de amenaza</p>
                      <p className="text-sm font-semibold text-[#1A1C20] mt-0.5">
                        {activeRecord?.threatTier ?? 'Desconocido'}
                      </p>
                    </div>
                    <div className="p-3 bg-[#F6F1E6] border border-[#D5CBB7]">
                      <p className="text-[#7A7265]">Poder estimado</p>
                      <p className="text-sm font-semibold text-[#143652] tabular-nums mt-0.5">
                        {activeRecord?.powerRating ?? activeChar.powerRating ?? 20} / 100
                      </p>
                    </div>
                    <div className="p-3 bg-[#F6F1E6] border border-[#D5CBB7]">
                      <p className="text-[#7A7265]">Reputación pública</p>
                      <p className="text-sm font-semibold text-[#A67628] tabular-nums mt-0.5">
                        {activeRecord?.reputationScore ?? activeChar.reputationScore ?? 10} / 100
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-[#565B63] leading-relaxed">
                    Último motivo registrado: <span className="text-[#1A1C20]">{activeRecord?.lastReason ?? 'Sin expediente previo.'}</span>
                  </p>
                </section>

                <section className="space-y-3 pt-4 border-t border-[#D5CBB7]">
                  <h3 className="font-serif text-lg font-semibold text-[#1A1C20]">
                    Historial inmutable de recompensas
                  </h3>
                  {!activeRecord || activeRecord.history.length === 0 ? (
                    <p className="text-sm text-[#565B63]">
                      Este personaje aún no tiene modificaciones oficiales en su recompensa.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#D5CBB7] border-t border-b border-[#D5CBB7]">
                      {[...activeRecord.history].reverse().map((h) => (
                        <div key={h.id} className="py-3 space-y-1 text-sm">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-mono text-xs font-semibold tabular-nums text-[#9B2226]">
                              {formatBounty(h.previousBounty)} → {formatBounty(h.newBounty)}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-[#7A7265]">
                              {formatStoryDate(h.date)} · {h.posterStatus}
                            </span>
                          </div>
                          <p className="text-[#1A1C20] text-xs">{h.reason}</p>
                          {h.eventId && (
                            <p className="font-mono text-[10px] text-[#7A7265]">
                              Evento vinculado: {h.eventId}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(null);
                      onOpenCharacter(activeChar.id);
                    }}
                    className="text-xs font-medium text-[#143652] hover:underline cursor-pointer"
                  >
                    Abrir ficha completa en Tripulación →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
