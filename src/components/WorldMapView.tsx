import { useMemo, useState } from 'react';
import { Compass, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import type { Chronicle, IslandDangerLevel, IslandOpportunityKind } from '../simulation/types';
import { ISLANDS, findIsland } from '../simulation/islands';
import { OPPORTUNITY_LABELS } from '../simulation/islandMap';

interface WorldMapViewProps {
  chronicle: Chronicle;
  busy: boolean;
  onTravel: (islandName: string) => void;
  onClaimOpportunity: (islandName: string) => void;
  onRotateMap: () => void;
}

const DANGER_FILTERS: Array<'Todas' | IslandDangerLevel> = [
  'Todas',
  'Tranquila',
  'Tensa',
  'Peligrosa',
  'Zona Roja',
];

const DANGER_COLOR: Record<IslandDangerLevel, string> = {
  Tranquila: 'text-[#2D6A4F]',
  Tensa: 'text-[#A67628]',
  Peligrosa: 'text-[#B45309]',
  'Zona Roja': 'text-[#9B2226]',
};

const BAR_COLOR: Record<IslandDangerLevel, string> = {
  Tranquila: 'bg-[#2D6A4F]',
  Tensa: 'bg-[#A67628]',
  Peligrosa: 'bg-[#B45309]',
  'Zona Roja': 'bg-[#9B2226]',
};

const MARINE_LABELS: Record<'ninguna' | 'baja' | 'alta', string> = {
  ninguna: 'Sin base',
  baja: 'Patrulla baja',
  alta: 'Presencia alta',
};

export function WorldMapView({
  chronicle,
  busy,
  onTravel,
  onClaimOpportunity,
  onRotateMap,
}: WorldMapViewProps) {
  const [dangerFilter, setDangerFilter] = useState<'Todas' | IslandDangerLevel>('Todas');
  const [oppFilter, setOppFilter] = useState<'Todas' | IslandOpportunityKind>('Todas');

  const currentIslandName = findIsland(chronicle.protagonist.location)?.name ?? chronicle.protagonist.location;
  const islandMap = chronicle.worldDirector?.islandMap ?? {};
  const worldDay = chronicle.worldDirector?.worldDay ?? 1;

  const entries = useMemo(() => {
    return ISLANDS.map((island) => {
      const dyn = islandMap[island.name];
      const heat = dyn?.heat ?? (island.marine === 'alta' ? 44 : island.marine === 'baja' ? 24 : 12);
      const dangerLevel: IslandDangerLevel =
        dyn?.dangerLevel ??
        (heat >= 70 ? 'Zona Roja' : heat >= 48 ? 'Peligrosa' : heat >= 26 ? 'Tensa' : 'Tranquila');
      const reason = dyn?.reason ?? 'Condiciones portuarias habituales.';
      const opportunity = dyn?.opportunity;
      const isCurrent = island.name.toLowerCase() === currentIslandName.toLowerCase();
      const crewProposal = (chronicle.worldDirector?.crewEvents ?? []).find(
        (ev) => !ev.resolved && ev.kind === 'propuesta_viaje' && ev.suggestedIsland === island.name,
      );
      return { island, heat, dangerLevel, reason, opportunity, isCurrent, crewProposal };
    });
  }, [islandMap, currentIslandName, chronicle.worldDirector?.crewEvents]);

  const filtered = entries.filter((e) => {
    if (dangerFilter !== 'Todas' && e.dangerLevel !== dangerFilter) return false;
    if (oppFilter !== 'Todas' && e.opportunity?.kind !== oppFilter) return false;
    return true;
  });

  const redZoneCount = entries.filter((e) => e.dangerLevel === 'Zona Roja').length;
  const openOppCount = entries.filter((e) => e.opportunity && !e.opportunity.completed).length;

  return (
    <div className="space-y-6 animate-scene-in">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#D5CBB7]">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1A1C20]">
            Mapa vivo del Gran Azul
          </h1>
          <p className="text-sm text-[#565B63] mt-1">
            Día {worldDay} · Ubicación actual: <strong className="text-[#1A1C20]">{currentIslandName}</strong> ·{' '}
            <span className="font-mono tabular-nums">{openOppCount}</span> oportunidades activas ·{' '}
            <span className="font-mono tabular-nums text-[#9B2226]">{redZoneCount}</span> en Zona Roja.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onRotateMap}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] disabled:opacity-50 text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Rotar panorama del mar (+3 días)</span>
        </button>
      </header>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {DANGER_FILTERS.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setDangerFilter(level)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                dangerFilter === level
                  ? 'bg-[#1A1C20] text-[#FBF8F1]'
                  : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              {level}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#565B63]">
          <span>Oportunidad:</span>
          <select
            value={oppFilter}
            onChange={(e) => setOppFilter(e.target.value as 'Todas' | IslandOpportunityKind)}
            className="px-2.5 py-1.5 rounded-md border border-[#C4B79E] bg-[#FBF8F1] text-xs text-[#1A1C20]"
          >
            <option value="Todas">Todas</option>
            {(Object.keys(OPPORTUNITY_LABELS) as IslandOpportunityKind[]).map((kind) => (
              <option key={kind} value={kind}>
                {OPPORTUNITY_LABELS[kind]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Island grid */}
      <div className="grid md:grid-cols-2 gap-5">
        {filtered.map(({ island, heat, dangerLevel, reason, opportunity, isCurrent, crewProposal }) => (
          <article
            key={island.name}
            className={`p-5 rounded-md border flex flex-col justify-between gap-4 ${
              isCurrent
                ? 'bg-[#FBF8F1] border-[#143652]'
                : 'bg-[#FBF8F1] border-[#D5CBB7]'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-xl font-semibold text-[#1A1C20]">
                      {island.name}
                    </h2>
                    {isCurrent && (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#143652]">
                        · Posición actual
                      </span>
                    )}
                    {crewProposal && (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#A67628]">
                        · Sugerida por {crewProposal.actorNames[0]}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#565B63] mt-0.5">{island.identity}</p>
                </div>

                <div className="text-right shrink-0">
                  <p className={`text-xs font-mono font-semibold uppercase tracking-wider ${DANGER_COLOR[dangerLevel]}`}>
                    {dangerLevel}
                  </p>
                  <p className="text-[11px] font-mono text-[#7A7265] tabular-nums">
                    Marina: {MARINE_LABELS[island.marine]}
                  </p>
                </div>
              </div>

              {/* Heat bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#565B63]">
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" />
                    Nivel de peligro y calor
                  </span>
                  <span className="tabular-nums font-semibold text-[#1A1C20]">{heat}/100</span>
                </div>
                <div className="h-1.5 w-full bg-[#E5DAC6] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${BAR_COLOR[dangerLevel]}`}
                    style={{ width: `${heat}%` }}
                  />
                </div>
                <p className="text-xs text-[#565B63]">{reason}</p>
              </div>

              {/* Active rotating opportunity */}
              {opportunity && (
                <div className="pt-3 border-t border-[#E2D9C7] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="inline-flex items-center gap-1 text-[#143652] uppercase tracking-wider font-semibold">
                      <Sparkles className="w-3 h-3" />
                      {OPPORTUNITY_LABELS[opportunity.kind]}
                    </span>
                    <span className="text-[#7A7265] tabular-nums">
                      {opportunity.completed
                        ? 'Reclamada'
                        : `Riesgo ${opportunity.risk} · ${opportunity.daysLeft}d`}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#1A1C20]">{opportunity.title}</p>
                  <p className="text-xs text-[#565B63] leading-relaxed">{opportunity.description}</p>
                  <p className="text-xs font-mono text-[#A67628]">
                    Recompensa: {opportunity.rewardSummary}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E2D9C7]">
              {isCurrent ? (
                opportunity && !opportunity.completed ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onClaimOpportunity(island.name)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#9B2226] hover:bg-[#7A1A1D] disabled:opacity-50 text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Aprovechar oportunidad</span>
                  </button>
                ) : (
                  <span className="text-xs font-mono text-[#7A7265]">
                    Oportunidad ya completada en esta rotación
                  </span>
                )
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onTravel(island.name)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#143652] text-[#143652] hover:bg-[#143652] hover:text-[#FBF8F1] disabled:opacity-50 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Zarpar a {island.name}</span>
                </button>
              )}
              <span className="text-[11px] text-[#7A7265]">
                {island.places.slice(0, 2).join(' · ')}
              </span>
            </div>
          </article>
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="text-sm text-[#565B63] py-6 text-center">
          Ninguna isla coincide con estos filtros ahora mismo.
        </p>
      )}
    </div>
  );
}
