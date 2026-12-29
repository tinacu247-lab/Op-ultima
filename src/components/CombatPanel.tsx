import { play } from '../utils/sound';
import { useMemo, useState } from 'react';
import {
  Flame,
  Shield,
  ShieldAlert,
  Skull,
  Sparkles,
  Swords,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import type { Chronicle } from '../simulation/types';
import {
  ENEMIES,
  OBJECTIVE_LABELS,
  TERRAINS,
  TERRAIN_ACTIONS,
  applyFight,
  getNotorietyTitle,
  playTurn,
  playerPower,
  retreat,
  selectTarget,
  startFight,
  type Combatant,
  type Fight,
  type Move,
  type PendingCombat,
} from '../simulation/combat';
import { formatBountyShort } from '../simulation/bountySystem';

const btnPrimary =
  'px-3.5 py-2 rounded-md bg-[#143652] hover:bg-[#1D4B70] text-[#FBF8F1] text-xs font-medium disabled:opacity-40 whitespace-nowrap cursor-pointer transition-colors';
const btnAccent =
  'px-3.5 py-2 rounded-md bg-[#9B2226] hover:bg-[#7F1B1E] text-[#FBF8F1] text-xs font-semibold disabled:opacity-40 whitespace-nowrap cursor-pointer transition-colors';
const btnBrass =
  'px-3.5 py-2 rounded-md bg-[#A67628] hover:bg-[#8A611E] text-[#FBF8F1] text-xs font-semibold disabled:opacity-40 whitespace-nowrap cursor-pointer transition-colors';
const btnGhost =
  'px-3 py-2 rounded-md border border-[#D5CBB7] bg-[#F6F1E6] hover:bg-[#EDE5D4] text-[#1A1C20] text-xs font-medium disabled:opacity-40 whitespace-nowrap cursor-pointer transition-colors';

function Bar({
  label,
  value,
  max,
  tone = 'crimson',
}: {
  label: string;
  value: number;
  max: number;
  tone?: 'crimson' | 'navy' | 'brass';
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const fill = tone === 'navy' ? 'bg-[#143652]' : tone === 'brass' ? 'bg-[#A67628]' : 'bg-[#9B2226]';
  return (
    <div className="space-y-1 text-xs">
      <div className="flex justify-between font-mono tabular-nums text-[#3C3831]">
        <span>{label}</span>
        <span>
          {value}/{max}
        </span>
      </div>
      <div className="h-2 rounded-sm bg-[#E5DCCB] overflow-hidden">
        <div className={`h-full transition-all duration-200 ${fill}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const WEAKNESS_LABELS: Record<string, string> = {
  fisico: 'Físico',
  haki: 'Haki',
  fruta: 'Fruta',
  entorno: 'Entorno',
  tactico: 'Táctico',
};

function EnemyCard({
  unit,
  selected,
  onSelect,
}: {
  unit: Combatant;
  selected: boolean;
  onSelect: () => void;
}) {
  const disabled = Boolean(unit.defeated || unit.fled);
  const hpPct = Math.max(0, Math.min(100, (unit.hp / Math.max(1, unit.maxHp)) * 100));
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={`text-left rounded-md border p-3 space-y-2 transition-colors w-full cursor-pointer disabled:opacity-50 disabled:cursor-default ${
        selected && !disabled
          ? 'border-[#9B2226] bg-[#9B2226]/6'
          : 'border-[#D5CBB7] bg-[#F6F1E6] hover:bg-[#EDE5D4]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-serif font-semibold text-sm text-[#1A1C20]">
            {selected && !disabled && <Target className="w-3.5 h-3.5 text-[#9B2226] shrink-0" />}
            <span className="truncate">{unit.name}</span>
          </div>
          <p className="text-[11px] font-mono tabular-nums text-[#6E747E]">
            {unit.fled
              ? 'Abandonó la pelea'
              : unit.defeated
                ? 'Fuera de combate'
                : `Poder ${unit.power} · IA ${unit.ai}${unit.isThirdParty ? ' · Tercero' : ''}`}
          </p>
        </div>
        {!disabled && (
          <div className="flex items-center gap-1 font-mono text-[11px] tabular-nums shrink-0 text-[#143652]">
            <Shield className="w-3.5 h-3.5" />
            <span>
              {unit.brokenTurns > 0 ? 'ROTA' : `${unit.guard}/${unit.maxGuard}`}
            </span>
          </div>
        )}
      </div>

      {!disabled && (
        <>
          <div className="h-2 rounded-sm bg-[#E5DCCB] overflow-hidden">
            <div className="h-full bg-[#9B2226] transition-all duration-200" style={{ width: `${hpPct}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px]">
            <span className="text-[#505660]">
              Débil: <strong className="text-[#1A1C20]">{unit.weaknesses.map((w) => WEAKNESS_LABELS[w] ?? w).join(' / ')}</strong>
            </span>
            <span
              className={`font-mono tabular-nums ${
                unit.brokenTurns > 0
                  ? 'text-[#A67628] font-semibold'
                  : unit.intent.kind === 'ataque_fuerte' || unit.intent.kind === 'debuff'
                    ? 'text-[#9B2226] font-semibold'
                    : unit.intent.kind === 'huir'
                      ? 'text-[#6E747E] italic'
                      : 'text-[#143652]'
              }`}
            >
              Próximo: {unit.intent.label}
            </span>
          </div>
          {unit.statuses.length > 0 && (
            <p className="text-[11px] text-[#A67628] font-medium">
              Estados: {unit.statuses.map((s) => `${s.label} (${s.turns}t)`).join(' · ')}
            </p>
          )}
        </>
      )}
    </button>
  );
}

interface CombatPanelProps {
  chronicle: Chronicle;
  onUpdate: (c: Chronicle) => void;
  pending?: PendingCombat;
  onContinueStory?: (nextChronicle: Chronicle, outcomeSummary: string) => void;
}

export function CombatPanel({ chronicle, onUpdate, pending, onContinueStory }: CombatPanelProps) {
  const [enemyIdx, setEnemyIdx] = useState(0);
  const [terrainIdx, setTerrainIdx] = useState(0);
  const [war, setWar] = useState(false);
  const [fight, setFight] = useState<Fight | null>(() =>
    pending
      ? startFight(chronicle, pending.enemy, pending.terrain, pending.war, {
          ambush: pending.ambush,
          objective: pending.objective,
          objectiveTarget: pending.objectiveTarget,
          participants: pending.participants,
          combatKey: pending.combatKey,
          intro: pending.intro,
        })
      : null,
  );
  const [savedFreeFight, setSavedFreeFight] = useState(false);
  const [lastAppliedPreview, setLastAppliedPreview] = useState<ReturnType<typeof applyFight> | null>(null);
  const p = chronicle.protagonist;

  const pendingPreview = useMemo(() => {
    if (!fight?.result) return null;
    if (lastAppliedPreview) return lastAppliedPreview;
    return applyFight(chronicle, fight);
  }, [fight, chronicle, lastAppliedPreview]);

  const act = (move: Move) => {
    if (!fight) return;
    play('golpe');
    const next = playTurn(chronicle, fight, move);
    setFight(next);
    if (next.result && !pending && !savedFreeFight) {
      const applied = applyFight(chronicle, next);
      setLastAppliedPreview(applied);
      setSavedFreeFight(true);
      onUpdate(applied);
    }
  };

  const handleRetreat = () => {
    if (!fight) return;
    const next = retreat(chronicle, fight);
    setFight(next);
    if (next.result && !pending && !savedFreeFight) {
      const applied = applyFight(chronicle, next);
      setLastAppliedPreview(applied);
      setSavedFreeFight(true);
      onUpdate(applied);
    }
  };

  const handleFinishPending = (continueWithNarrator: boolean) => {
    if (!fight?.result) return;
    const applied = applyFight(chronicle, fight);
    const cleaned: Chronicle = { ...applied, pendingCombat: undefined };
    const summaryText = cleaned.worldDirector?.lastCombatSummary?.summary ?? `Combate resuelto: ${fight.result}.`;

    if (continueWithNarrator && onContinueStory) {
      onContinueStory(cleaned, summaryText);
    } else {
      onUpdate(cleaned);
    }
  };

  const handleNewFreeFight = () => {
    setSavedFreeFight(false);
    setLastAppliedPreview(null);
    setFight(startFight(chronicle, ENEMIES[enemyIdx], TERRAINS[terrainIdx], war));
  };

  const outcomeRecord = pendingPreview?.worldDirector?.lastCombatSummary;
  const activeStreak = chronicle.worldDirector?.notorietyStreak ?? 0;

  return (
    <section className="md:col-span-2 rounded-lg border border-[#D5CBB7] bg-[#FBF8F1] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DCCB] pb-3">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#1A1C20] flex items-center gap-2">
            <Swords className="w-5 h-5 text-[#9B2226]" />
            {pending ? 'Combate en curso' : 'Arena táctica'} · poder{' '}
            <span className="font-mono tabular-nums text-[#143652]">{playerPower(chronicle)}</span>
          </h2>
          {fight && (
            <p className="text-xs font-mono tabular-nums text-[#6E747E] mt-0.5">
              Turno {fight.round} · {fight.terrain} · {OBJECTIVE_LABELS[fight.objective]}
              {fight.ambush ? ' · Emboscada' : ''}
              {fight.war ? ' · Guerra' : ''}
            </p>
          )}
        </div>
        {activeStreak > 0 && (
          <div className="text-xs font-mono tabular-nums text-[#A67628] font-semibold">
            Racha x{activeStreak} · {getNotorietyTitle(activeStreak)}
          </div>
        )}
      </div>

      {/* Callout instantáneo (Ruptura / Técnica Definitiva) */}
      {fight?.lastCallout && !fight.result && (
        <div className="rounded border border-[#A67628]/45 bg-[#A67628]/10 px-3 py-2 text-xs font-semibold text-[#8A611E] flex items-center gap-2">
          <Zap className="w-4 h-4 shrink-0" />
          <span>{fight.lastCallout}</span>
        </div>
      )}

      {/* Resultado del combate */}
      {fight?.result && outcomeRecord && (
        <div className="rounded-md border border-[#D5CBB7] bg-[#F6F1E6] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {fight.result === 'victoria' || fight.result === 'objetivo' ? (
                <Sparkles className="w-4 h-4 text-[#A67628]" />
              ) : fight.result === 'derrota' ? (
                <Skull className="w-4 h-4 text-[#9B2226]" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-[#143652]" />
              )}
              <span className="font-serif text-lg font-semibold text-[#1A1C20]">
                {fight.result === 'objetivo'
                  ? '¡Objetivo cumplido!'
                  : fight.result === 'victoria'
                    ? '¡Victoria confirmada en la bitácora!'
                    : fight.result === 'derrota'
                      ? 'Derrota registrada'
                      : 'Retirada táctica'}
              </span>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#9B2226] flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              Calor +{outcomeRecord.heatDelta}
              {outcomeRecord.streakAtWin ? ` · Racha x${outcomeRecord.streakAtWin}` : ''}
            </span>
          </div>

          <p className="text-sm text-[#3C3831]">{outcomeRecord.summary}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
            <div className="rounded border border-[#E5DCCB] bg-[#FBF8F1] px-2.5 py-2">
              <div className="text-[#6B6254]">Botín</div>
              <div className="font-semibold text-[#1A1C20]">
                {outcomeRecord.berriesEarned > 0
                  ? `+${outcomeRecord.berriesEarned.toLocaleString('es-ES')} ₿`
                  : '0 ₿'}
              </div>
              {(outcomeRecord.streakBonusBerries ?? 0) > 0 && (
                <div className="text-[10px] text-[#A67628]">
                  Incluye +{outcomeRecord.streakBonusBerries?.toLocaleString('es-ES')} ₿ por racha
                </div>
              )}
            </div>
            <div className="rounded border border-[#E5DCCB] bg-[#FBF8F1] px-2.5 py-2">
              <div className="text-[#6B6254]">Recompensa</div>
              <div className="font-semibold text-[#9B2226]">
                {outcomeRecord.bountyDelta > 0 ? `+${formatBountyShort(outcomeRecord.bountyDelta)}` : 'Sin cambios'}
              </div>
            </div>
            <div className="rounded border border-[#E5DCCB] bg-[#FBF8F1] px-2.5 py-2">
              <div className="text-[#6B6254]">Salud final</div>
              <div className="font-semibold text-[#1A1C20]">
                {Math.max(1, fight.hp)}/{p.maxHp}
              </div>
            </div>
            <div className="rounded border border-[#E5DCCB] bg-[#FBF8F1] px-2.5 py-2">
              <div className="text-[#6B6254]">Bajas / Fugados</div>
              <div className="font-semibold text-[#1A1C20]">
                {outcomeRecord.fallenCrew.length > 0
                  ? `Caídos: ${outcomeRecord.fallenCrew.join(', ')}`
                  : (outcomeRecord.fledParticipants?.length ?? 0) > 0
                    ? `Huyeron: ${outcomeRecord.fledParticipants?.join(', ')}`
                    : 'Ninguna'}
              </div>
            </div>
          </div>

          {outcomeRecord.publishedHeadline && (
            <div className="text-xs text-[#143652] bg-[#EDE5D4] rounded px-3 py-2">
              <span className="font-semibold">Diario Económico Mundial:</span> «{outcomeRecord.publishedHeadline}»
            </div>
          )}

          {pending ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {onContinueStory && (
                <button type="button" className={btnAccent} onClick={() => handleFinishPending(true)}>
                  Continuar la historia con este resultado
                </button>
              )}
              <button type="button" className={btnGhost} onClick={() => handleFinishPending(false)}>
                Solo volver a la escena
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#6B6254]">
              Resultado guardado en tu bitácora, recompensas, racha de notoriedad, memorias y periódico.
            </p>
          )}
        </div>
      )}

      {/* Selector de combate libre o turnos activos */}
      {pending && fight?.result ? null : !fight || fight.result ? (
        <div className="flex flex-wrap gap-2 items-center text-sm pt-1">
          <select
            className="rounded-md border border-[#D5CBB7] bg-[#F6F1E6] px-2.5 py-1.5 text-xs"
            value={enemyIdx}
            onChange={(e) => setEnemyIdx(Number(e.target.value))}
          >
            {ENEMIES.map((x, i) => (
              <option key={x.name} value={i}>
                {x.count > 1 ? `${x.count} ` : ''}
                {x.name} ({x.power})
              </option>
            ))}
          </select>
          <select
            className="rounded-md border border-[#D5CBB7] bg-[#F6F1E6] px-2.5 py-1.5 text-xs"
            value={terrainIdx}
            onChange={(e) => setTerrainIdx(Number(e.target.value))}
          >
            {TERRAINS.map((t, i) => (
              <option key={t} value={i}>
                {t}
              </option>
            ))}
          </select>
          <label className="text-xs flex items-center gap-1.5 text-[#3C3831]">
            <input type="checkbox" checked={war} onChange={(e) => setWar(e.target.checked)} />
            Guerra (riesgo mortal para nakamas)
          </label>
          <button type="button" className={btnPrimary} onClick={handleNewFreeFight}>
            Pelear
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Enemigos (clickeables para elegir objetivo) */}
          <div className="grid sm:grid-cols-2 gap-3">
            {fight.enemies.map((unit, idx) => (
              <EnemyCard
                key={unit.id}
                unit={unit}
                selected={idx === fight.activeTargetIndex}
                onSelect={() => setFight(selectTarget(fight, idx))}
              />
            ))}
          </div>

          {/* Terceros / aliados activos */}
          {(fight.allies.length > 0 || fight.interventions.length > 0 || fight.fledParticipants.length > 0) && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-[#505660]">
              {fight.allies.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#143652]" />
                  Apoyo: {fight.allies.join(', ')}
                </span>
              )}
              {fight.interventions.length > 0 && (
                <span className="text-[#9B2226]">Terceros: {fight.interventions.join(' · ')}</span>
              )}
              {fight.fledParticipants.length > 0 && (
                <span>Huyeron: {fight.fledParticipants.join(', ')}</span>
              )}
            </div>
          )}

          {/* Barras del protagonista + Impulso de Voluntad */}
          <div className="grid sm:grid-cols-3 gap-3">
            <Bar label="Tu salud" value={fight.hp} max={p.maxHp} tone="crimson" />
            <Bar label="Aguante" value={fight.stamina} max={p.maxStamina} tone="navy" />
            <Bar label="Impulso de Voluntad" value={fight.momentum} max={100} tone="brass" />
          </div>

          {fight.playerStatuses.length > 0 && (
            <p className="text-xs text-[#9B2226] font-medium">
              Tus estados: {fight.playerStatuses.map((s) => `${s.label} (${s.turns}t)`).join(' · ')}
            </p>
          )}

          {/* Acciones tácticas */}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} onClick={() => act('atacar')}>
              Atacar
            </button>
            {p.haki.busoshoku > 0 && (
              <button type="button" className={btnPrimary} onClick={() => act('haki')}>
                Haki armadura
              </button>
            )}
            {p.devilFruit.hasFruit && (
              <button type="button" className={btnPrimary} onClick={() => act('fruta')}>
                Fruta
              </button>
            )}
            <button
              type="button"
              className={btnPrimary}
              title={TERRAIN_ACTIONS[fight.terrain].desc}
              onClick={() => act('entorno')}
            >
              Entorno: {TERRAIN_ACTIONS[fight.terrain].label}
            </button>
            <button type="button" className={btnPrimary} onClick={() => act('estrategia')}>
              Estrategia
            </button>
            <button type="button" className={btnPrimary} onClick={() => act('esquivar')}>
              Esquivar
            </button>
            {fight.allies.length > 0 && (
              <button type="button" className={btnBrass} onClick={() => act('relevo')}>
                Relevo nakama
              </button>
            )}
            {fight.momentum >= 100 && (
              <button type="button" className={btnAccent} onClick={() => act('especial')}>
                Técnica definitiva (100%)
              </button>
            )}
            {p.haki.haoshoku && (
              <button type="button" className={btnAccent} onClick={() => act('rey')}>
                Haki del Rey
              </button>
            )}
            {fight.objective === 'capturar' && (
              <button type="button" className={btnBrass} onClick={() => act('capturar')}>
                Intentar capturar
              </button>
            )}
            <button type="button" className={btnGhost} onClick={handleRetreat}>
              {fight.objective === 'escapar' ? 'Romper cerco / Escapar' : 'Retirarse'}
            </button>
          </div>
        </div>
      )}

      {fight && (
        <ul className="text-xs text-[#3C3831] space-y-1 border-t border-[#E5DCCB] pt-3">
          {fight.log.slice(-7).map((t, i) => (
            <li key={i} className="leading-relaxed">
              {t}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
