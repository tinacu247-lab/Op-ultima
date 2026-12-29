import { useState } from 'react';
import { Eye, EyeOff, Plus, X } from 'lucide-react';
import type {
  CharacterRole,
  CharacterSheet,
  Chronicle,
  DevilFruitType,
} from '../simulation/types';
import { buildId, calculateAge, formatBounty, getPowerTierLabel } from '../simulation/engine';
import { resolvePortraitAsset } from '../utils/portraitCatalog';
import { WantedPortrait } from './WantedPortrait';
import { CREW_EVENT_LABELS } from '../simulation/crewSystem';
import { RIVAL_TRAJECTORY_LABELS, RIVALRY_KIND_LABELS } from '../simulation/rivals';
import {
  isAdultCharacter,
  ROMANCE_STAGE_LABELS,
  type RomanceActionKind,
} from '../simulation/romance';

interface CharactersViewProps {
  chronicle: Chronicle;
  selectedId: string | null;
  onSelectId: (id: string) => void;
  onAddCharacter: (character: CharacterSheet) => void;
  onUpdateCharacter: (character: CharacterSheet) => void;
  onOpenPoster?: (characterId: string) => void;
  onTriggerCrewMoment?: () => void;
  onAcceptCrewDestination?: (eventId: string, islandName: string) => void;
  onRomanceAction?: (targetId: string, action: RomanceActionKind) => void;
  romanceFeedback?: string | null;
}

const ROLE_FILTERS: Array<'Todos' | CharacterRole> = [
  'Todos',
  'Protagonista',
  'Tripulación',
  'Familia',
  'Aliado',
  'Rival',
  'Mentor',
  'Marina / Gobierno',
  'Neutral',
  'Antagonista',
];

const FRUIT_TYPES: Array<DevilFruitType | 'Desconocida'> = [
  'Ninguna',
  'Desconocida',
  'Paramecia',
  'Zoan',
  'Zoan Antigua',
  'Zoan Mitológica',
  'Logia',
];

const CHARACTER_STATUSES: CharacterSheet['status'][] = [
  'Vivo',
  'Desaparecido',
  'Herido grave',
  'Capturado',
  'Fallecido',
];

export function CharactersView({
  chronicle,
  selectedId,
  onSelectId,
  onAddCharacter,
  onUpdateCharacter,
  onOpenPoster,
  onTriggerCrewMoment,
  onAcceptCrewDestination,
  onRomanceAction,
  romanceFeedback,
}: CharactersViewProps) {
  const [roleFilter, setRoleFilter] = useState<'Todos' | CharacterRole>('Todos');
  const [showHidden, setShowHidden] = useState(
    chronicle.rules.hiddenAgendaVisibility === 'director',
  );
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newAlias, setNewAlias] = useState('');
  const [newRole, setNewRole] = useState<CharacterRole>('Aliado');
  const [newAge, setNewAge] = useState(20);
  const [newRace, setNewRace] = useState('Humano');
  const [newOrigin, setNewOrigin] = useState('');
  const [newDiscipline, setNewDiscipline] = useState('Pirata novato');
  const [newBounty, setNewBounty] = useState(0);
  const [newFruitName, setNewFruitName] = useState('');
  const [newFruitType, setNewFruitType] = useState<DevilFruitType | 'Desconocida'>('Ninguna');
  const [newHaki, setNewHaki] = useState('Sin despertar');
  const [newIsCrew, setNewIsCrew] = useState(false);
  const [newCrewRole, setNewCrewRole] = useState('');
  const [newWants, setNewWants] = useState('');
  const [newNeed, setNewNeed] = useState('');
  const [newLimits, setNewLimits] = useState('');
  const [newAgenda, setNewAgenda] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = chronicle.characters.filter((c) =>
    roleFilter === 'Todos' ? true : c.role === roleFilter,
  );
  const active =
    filtered.find((c) => c.id === selectedId) ?? filtered[0] ?? chronicle.characters[0];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newWants.trim()) {
      setFormError('Indica al menos el nombre y lo que cree querer este personaje.');
      return;
    }
    const created: CharacterSheet = {
      id: buildId('char'),
      name: newName.trim(),
      alias: newAlias.trim() || undefined,
      role: newRole,
      isProtagonist: false,
      isCrewMember: newIsCrew || newRole === 'Tripulación',
      crewRole: newCrewRole.trim() || undefined,
      race: newRace.trim() || 'Humano',
      status: 'Vivo',
      birthYear: chronicle.currentDate.year - Math.max(1, Math.round(newAge)),
      birthMonth: chronicle.currentDate.month,
      origin: newOrigin.trim() || chronicle.protagonist.location,
      location: chronicle.protagonist.location,
      occupation: newCrewRole.trim() || 'Por detallar',
      bounty: Math.max(0, Math.round(newBounty)),
      wantedStatus: newBounty > 0 ? 'Vivo o Muerto' : 'Sin recompensa',
      devilFruitName: newFruitType === 'Ninguna' ? '' : newFruitName.trim(),
      devilFruitType: newFruitType,
      hakiSummary: newHaki.trim() || 'Sin despertar',
      discipline: newDiscipline.trim() || 'Luchador libre',
      biography: `Añadido manualmente por el jugador en Año ${chronicle.currentDate.year}, Mes ${chronicle.currentDate.month}.`,
      wantsConscious: newWants.trim(),
      trueNeed: newNeed.trim() || 'Por descubrir a lo largo de la travesía.',
      realObstacle: 'Por establecer en escena.',
      imaginedObstacle: 'Por establecer en escena.',
      strengths: [],
      weaknesses: [],
      limits: newLimits.trim() || 'Sus límites se revelarán en escena.',
      signatureTechnique: 'Por definir',
      relationships: [],
      arcNotes: [],
      hiddenAgenda: newAgenda.trim() || 'Ninguna agenda oculta definida aún.',
    };
    onAddCharacter(created);
    onSelectId(created.id);
    setShowAddForm(false);
    setNewName('');
    setNewAlias('');
    setNewOrigin('');
    setNewBounty(0);
    setNewFruitName('');
    setNewFruitType('Ninguna');
    setNewHaki('Sin despertar');
    setNewIsCrew(false);
    setNewCrewRole('');
    setNewWants('');
    setNewNeed('');
    setNewLimits('');
    setNewAgenda('');
    setFormError('');
  };

  return (
    <div className="space-y-6 animate-scene-in">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#D5CBB7]">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1A1C20]">
            Tripulación y personajes
          </h1>
          <p className="text-sm text-[#565B63] mt-1">
            Edades, recompensas y vínculos sincronizados al Año {chronicle.currentDate.year}, Mes{' '}
            {chronicle.currentDate.month}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowHidden((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#C4B79E] bg-[#FBF8F1] text-xs font-medium text-[#1A1C20] hover:border-[#143652] cursor-pointer whitespace-nowrap"
          >
            {showHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showHidden ? 'Ocultar agendas' : 'Mostrar agendas ocultas'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Añadir personaje</span>
          </button>
        </div>
      </div>

      {/* Role filter bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {ROLE_FILTERS.map((role) => (
          <button
            key={role}
            type="button"
            onClick={() => setRoleFilter(role)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              roleFilter === role
                ? 'bg-[#1A1C20] text-[#FBF8F1]'
                : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
            }`}
          >
            {role}
          </button>
        ))}
      </div>

      {/* Autonomous Crew Life Strip */}
      {(roleFilter === 'Tripulación' || roleFilter === 'Todos') &&
        chronicle.characters.some((c) => c.isCrewMember && !c.isProtagonist) && (
          <section className="p-5 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#E2D9C7]">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
                  Vida autónoma de la tripulación
                </h2>
                <p className="text-xs text-[#565B63]">
                  Conversaciones, discusiones, propuestas de destino, entrenamiento y aventuras propias.
                </p>
              </div>
              {onTriggerCrewMoment && (
                <button
                  type="button"
                  onClick={onTriggerCrewMoment}
                  className="px-3.5 py-1.5 rounded-md border border-[#143652] text-[#143652] hover:bg-[#143652] hover:text-[#FBF8F1] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  Ver día de la tripulación
                </button>
              )}
            </div>

            {(chronicle.worldDirector?.crewEvents ?? []).length === 0 ? (
              <p className="text-sm text-[#565B63]">
                Aún no hay momentos recientes registrados. Avanza un día o pulsa «Ver día de la tripulación».
              </p>
            ) : (
              <div className="divide-y divide-[#E2D9C7]">
                {(chronicle.worldDirector?.crewEvents ?? [])
                  .slice(-4)
                  .reverse()
                  .map((ev) => (
                    <article key={ev.id} className="py-2.5 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-[#A67628]">
                          {CREW_EVENT_LABELS[ev.kind]} · {ev.actorNames.join(', ')}
                          {ev.berriesDelta ? ` · +${ev.berriesDelta.toLocaleString('es-ES')} ₿` : ''}
                        </p>
                        <p className="text-sm font-medium text-[#1A1C20]">{ev.title}</p>
                        <p className="text-xs text-[#565B63] leading-relaxed">{ev.summary}</p>
                      </div>
                      {ev.suggestedIsland && !ev.resolved && onAcceptCrewDestination && (
                        <button
                          type="button"
                          onClick={() => onAcceptCrewDestination(ev.id, ev.suggestedIsland!)}
                          className="shrink-0 px-3 py-1.5 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          Zarpar a {ev.suggestedIsland}
                        </button>
                      )}
                    </article>
                  ))}
              </div>
            )}
          </section>
        )}

      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="p-5 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
              Nuevo personaje en los mares
            </h2>
            <button
              type="button"
              aria-label="Cerrar formulario"
              onClick={() => setShowAddForm(false)}
              className="text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {formError && <p className="text-xs text-[#9B2226]">{formError}</p>}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Nombre</span>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Apodo / Epíteto</span>
              <input
                type="text"
                value={newAlias}
                onChange={(e) => setNewAlias(e.target.value)}
                placeholder="Ej. «Mano de Hierro»"
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Rol</span>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as CharacterRole)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              >
                {ROLE_FILTERS.filter((r) => r !== 'Todos' && r !== 'Protagonista').map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Edad actual</span>
              <input
                type="number"
                min={1}
                max={150}
                value={newAge}
                onChange={(e) => setNewAge(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Raza</span>
              <input
                type="text"
                value={newRace}
                onChange={(e) => setNewRace(e.target.value)}
                placeholder="Humano, Gyojin, Mink..."
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Origen</span>
              <input
                type="text"
                value={newOrigin}
                onChange={(e) => setNewOrigin(e.target.value)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Disciplina</span>
              <input
                type="text"
                value={newDiscipline}
                onChange={(e) => setNewDiscipline(e.target.value)}
                placeholder="Espadachín, Rokushiki..."
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Recompensa (₿)</span>
              <input
                type="number"
                min={0}
                step={1000000}
                value={newBounty}
                onChange={(e) => setNewBounty(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Tipo de Fruta del Diablo</span>
              <select
                value={newFruitType}
                onChange={(e) =>
                  setNewFruitType(e.target.value as DevilFruitType | 'Desconocida')
                }
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              >
                {FRUIT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Nombre de la Fruta</span>
              <input
                type="text"
                value={newFruitName}
                onChange={(e) => setNewFruitName(e.target.value)}
                disabled={newFruitType === 'Ninguna'}
                placeholder="Ej. Mera Mera no Mi"
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md disabled:opacity-50"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Dominio de Haki</span>
              <input
                type="text"
                value={newHaki}
                onChange={(e) => setNewHaki(e.target.value)}
                placeholder="Sin despertar, Observación básico..."
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Puesto en el barco</span>
              <input
                type="text"
                value={newCrewRole}
                onChange={(e) => setNewCrewRole(e.target.value)}
                placeholder="Navegante, Médico, Cocinero..."
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-[#565B63]">Lo que cree querer</span>
              <input
                type="text"
                value={newWants}
                onChange={(e) => setNewWants(e.target.value)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-[#565B63]">Lo que realmente necesita</span>
              <input
                type="text"
                value={newNeed}
                onChange={(e) => setNewNeed(e.target.value)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-[#565B63]">Debilidades y límites</span>
              <input
                type="text"
                value={newLimits}
                onChange={(e) => setNewLimits(e.target.value)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1 sm:col-span-2 flex items-end pb-2">
              <span className="inline-flex items-center gap-2 text-xs text-[#1A1C20] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newIsCrew}
                  onChange={(e) => setNewIsCrew(e.target.checked)}
                  className="accent-[#143652]"
                />
                <span>Es miembro de tu tripulación</span>
              </span>
            </label>
            <label className="space-y-1 sm:col-span-2 lg:col-span-4">
              <span className="text-xs font-medium text-[#565B63]">Agenda oculta (director)</span>
              <input
                type="text"
                value={newAgenda}
                onChange={(e) => setNewAgenda(e.target.value)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer"
            >
              Guardar ficha
            </button>
          </div>
        </form>
      )}

      {/* Master-detail */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 divide-y divide-[#D5CBB7] border-t border-b border-[#D5CBB7]">
          {filtered.map((char) => {
            const age = calculateAge(
              char.birthYear,
              char.birthMonth,
              chronicle.currentDate.year,
              chronicle.currentDate.month,
            );
            const isSelected = active?.id === char.id;
            return (
              <button
                key={char.id}
                type="button"
                onClick={() => onSelectId(char.id)}
                className={`w-full text-left py-3.5 px-3 transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#EDE5D5]' : 'hover:bg-[#FBF8F1]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-serif font-semibold text-base text-[#1A1C20]">
                    {char.name}
                    {char.isCrewMember ? ' ★' : ''}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#565B63]">
                    {age} años
                  </span>
                </div>
                <p className="text-xs text-[#565B63] mt-0.5">
                  {char.role} · {char.status}
                  {char.bounty > 0 ? ` · ${formatBounty(char.bounty)}` : ''}
                </p>
                <p className="text-[11px] text-[#7A7265] mt-0.5">{char.location}</p>
              </button>
            );
          })}
        </div>

        {active && (
          <div className="lg:col-span-8 lg:border-l border-[#D5CBB7] lg:pl-8 space-y-6">
            <header className="pb-4 border-b border-[#D5CBB7] flex flex-col sm:flex-row gap-5 items-start">
              <button
                type="button"
                onClick={onOpenPoster ? () => onOpenPoster(active.id) : undefined}
                className={`w-24 shrink-0 border-2 border-[#6F532A] bg-[#E9D7B0] p-1 ${onOpenPoster ? 'cursor-pointer hover:border-[#9B2226]' : ''}`}
                title="Ver cartel de recompensa"
              >
                <WantedPortrait
                  asset={resolvePortraitAsset(active, chronicle.portraits)}
                  characterName={active.name}
                  deceased={active.status === 'Fallecido'}
                  className="aspect-[4/5] w-full"
                />
              </button>

              <div className="flex-1 min-w-0 space-y-1.5">
                <p className="text-xs font-mono text-[#565B63] tabular-nums">
                  {active.role}
                  {active.isYonko && active.status === 'Vivo' ? ' · Emperador del Mar (Yonko)' : ''}
                  {active.isCrewMember && active.crewRole ? ` (${active.crewRole})` : ''} ·{' '}
                  {calculateAge(
                    active.birthYear,
                    active.birthMonth,
                    chronicle.currentDate.year,
                    chronicle.currentDate.month,
                  )}{' '}
                  años · {active.race ?? 'Humano'} · {active.status}
                </p>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h2 className="font-serif text-3xl font-semibold text-[#1A1C20]">
                    {active.name}
                    {active.alias ? (
                      <span className="text-lg font-normal text-[#A67628] ml-2">
                        «{active.alias}»
                      </span>
                    ) : null}
                  </h2>
                  {active.bounty > 0 && (
                    <p className="font-mono text-sm font-semibold text-[#9B2226] tabular-nums">
                      {active.status === 'Fallecido' ? 'FALLECIDO · ' : 'SE BUSCA · '}
                      {formatBounty(active.bounty)}
                    </p>
                  )}
                </div>
                <p className="text-sm text-[#565B63]">
                  {active.occupation} · Origen: {active.origin} · Ubicación: {active.location}
                </p>
                {typeof active.powerRating === 'number' && (
                  <p className="text-xs font-mono tabular-nums text-[#143652]">
                    Nivel de poder: {getPowerTierLabel(active.powerRating)} ({active.powerRating})
                  </p>
                )}
                {onOpenPoster && (
                  <button
                    type="button"
                    onClick={() => onOpenPoster(active.id)}
                    className="text-xs font-medium text-[#143652] hover:underline cursor-pointer"
                  >
                    Ver cartel e historial de recompensa ({chronicle.bountyRecords?.[active.id]?.history.length ?? 0} registros) →
                  </button>
                )}
              </div>
            </header>

            <section className="space-y-2">
              <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                Historia personal
              </h3>
              <p className="text-sm text-[#565B63] leading-relaxed max-w-[66ch]">
                {active.biography}
              </p>
            </section>

            <section className="grid md:grid-cols-2 gap-6 pt-4 border-t border-[#E2D9C7]">
              <div className="space-y-1">
                <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                  Lo que cree querer
                </h3>
                <p className="text-sm text-[#565B63] leading-relaxed">{active.wantsConscious}</p>
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                  Lo que realmente necesita
                </h3>
                <p className="text-sm text-[#565B63] leading-relaxed">{active.trueNeed}</p>
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                  Obstáculo real
                </h3>
                <p className="text-sm text-[#565B63] leading-relaxed">{active.realObstacle}</p>
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                  Obstáculo imaginado
                </h3>
                <p className="text-sm text-[#565B63] leading-relaxed">{active.imaginedObstacle}</p>
              </div>
              {active.philosophy && (
                <div className="space-y-1 md:col-span-2 pt-3 border-t border-[#E2D9C7]">
                  <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                    Sueño, voluntad y visión del mundo
                  </h3>
                  <p className="text-sm text-[#565B63] leading-relaxed">{active.philosophy}</p>
                </div>
              )}
              {active.strategyNote && (showHidden || active.isProtagonist) && (
                <div className="space-y-1 md:col-span-2">
                  <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                    Estrategia y método actual
                  </h3>
                  <p className="text-sm text-[#565B63] leading-relaxed">{active.strategyNote}</p>
                </div>
              )}
            </section>

            <section className="pt-4 border-t border-[#E2D9C7] space-y-3">
              <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                Combate, Fruta del Diablo y Haki
              </h3>
              <div className="grid sm:grid-cols-2 gap-3 text-xs font-mono text-[#565B63]">
                <p>
                  <span className="text-[#1A1C20] font-semibold">Disciplina: </span>
                  {active.discipline}
                </p>
                <p>
                  <span className="text-[#1A1C20] font-semibold">Técnica insignia: </span>
                  {active.signatureTechnique}
                </p>
                <p>
                  <span className="text-[#1A1C20] font-semibold">Fruta del Diablo: </span>
                  {active.devilFruitType === 'Ninguna'
                    ? 'Ninguna'
                    : active.devilFruitType === 'Desconocida'
                      ? 'Sin confirmar'
                      : `${active.devilFruitName || 'Sin nombre'} (${active.devilFruitType})`}
                </p>
                <p>
                  <span className="text-[#1A1C20] font-semibold">Haki: </span>
                  {active.hakiSummary}
                </p>
              </div>
              <p className="text-sm text-[#565B63] leading-relaxed">
                <span className="font-medium text-[#1A1C20]">Límites y costes: </span>
                {active.limits}
              </p>
              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="font-medium text-[#143652] text-xs mb-1">Fortalezas</p>
                  <ul className="space-y-1 text-[#565B63]">
                    {active.strengths.length > 0 ? (
                      active.strengths.map((s, i) => <li key={i}>— {s}</li>)
                    ) : (
                      <li>Sin registrar todavía</li>
                    )}
                  </ul>
                </div>
                <div>
                  <p className="font-medium text-[#9B2226] text-xs mb-1">Debilidades</p>
                  <ul className="space-y-1 text-[#565B63]">
                    {active.weaknesses.length > 0 ? (
                      active.weaknesses.map((w, i) => <li key={i}>— {w}</li>)
                    ) : (
                      <li>Sin registrar todavía</li>
                    )}
                  </ul>
                </div>
              </div>
            </section>

            {active.isCrewMember && !active.isProtagonist && active.crewProfile && (
              <section className="pt-4 border-t border-[#E2D9C7] space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                    Vida autónoma y progreso de nakama
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-[#565B63]">
                    Moral {active.crewProfile.morale}/100 · Entrenamiento {active.crewProfile.trainingLevel}%
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3 text-sm text-[#565B63]">
                  <p><span className="font-medium text-[#1A1C20]">Personalidad: </span>{active.crewProfile.personality}</p>
                  <p><span className="font-medium text-[#1A1C20]">Sueño: </span>{active.crewProfile.dream}</p>
                  <p><span className="font-medium text-[#1A1C20]">Objetivo actual: </span>{active.crewProfile.currentGoal}</p>
                  <p><span className="font-medium text-[#1A1C20]">Actividad actual: </span>{active.crewProfile.currentActivity}</p>
                  <p><span className="font-medium text-[#1A1C20]">Miedos: </span>{active.crewProfile.fears.join(', ')}</p>
                  <p><span className="font-medium text-[#1A1C20]">Gustos: </span>{active.crewProfile.likes.join(', ')}</p>
                  <p className="sm:col-span-2">
                    <span className="font-medium text-[#1A1C20]">Foco de entrenamiento: </span>
                    {active.crewProfile.trainingFocus}
                  </p>
                </div>
                {Object.keys(active.crewProfile.crewOpinions).length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <p className="text-xs font-mono uppercase tracking-wider text-[#565B63]">
                      Opiniones sobre sus compañeros
                    </p>
                    <ul className="space-y-1 text-xs text-[#565B63]">
                      {Object.entries(active.crewProfile.crewOpinions).map(([otherId, op]) => {
                        const mate = chronicle.characters.find((c) => c.id === otherId);
                        if (!mate) return null;
                        return (
                          <li key={otherId}>
                            <span className="font-medium text-[#1A1C20]">{mate.name}</span>{' '}
                            <span className="font-mono tabular-nums text-[#A67628]">
                              ({op.score >= 0 ? `+${op.score}` : op.score})
                            </span>
                            : {op.opinion}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {active.rivalProfile && (
              <section className="pt-4 border-t border-[#E2D9C7] space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                    Trayectoria persistente del rival
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-[#565B63]">
                    {RIVALRY_KIND_LABELS[active.rivalProfile.rivalryKind]} ·{' '}
                    {RIVAL_TRAJECTORY_LABELS[active.rivalProfile.trajectory]} ·{' '}
                    {active.rivalProfile.experienceTier}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3 text-sm text-[#565B63]">
                  <p><span className="font-medium text-[#1A1C20]">Tripulación: </span>{active.rivalProfile.crewName}{active.rivalProfile.crewMembers.length ? ` (${active.rivalProfile.crewMembers.join(', ')})` : ''}</p>
                  <p><span className="font-medium text-[#1A1C20]">Récord: </span>{active.rivalProfile.wins} victorias · {active.rivalProfile.losses} derrotas</p>
                  <p><span className="font-medium text-[#1A1C20]">Sueño: </span>{active.rivalProfile.dream}</p>
                  <p><span className="font-medium text-[#1A1C20]">Objetivo actual: </span>{active.rivalProfile.currentGoal}</p>
                  <p><span className="font-medium text-[#1A1C20]">Recursos: </span>{active.rivalProfile.resources}/100 · Experiencia {active.rivalProfile.experience}</p>
                  <p><span className="font-medium text-[#1A1C20]">Organización: </span>{active.rivalProfile.organization}</p>
                  <p className="sm:col-span-2"><span className="font-medium text-[#1A1C20]">Apariencia y porte: </span>{active.rivalProfile.appearance}</p>
                </div>
                {active.rivalProfile.evolutionHistory.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <p className="text-xs font-mono uppercase tracking-wider text-[#565B63]">
                      Historial vivido fuera de escena
                    </p>
                    <ul className="space-y-1 text-xs text-[#565B63]">
                      {active.rivalProfile.evolutionHistory
                        .slice(-5)
                        .reverse()
                        .map((ev) => (
                          <li key={ev.id}>
                            <span className="font-mono text-[#A67628]">{ev.dateLabel} ({ev.location}):</span>{' '}
                            {ev.summary}
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {!active.isProtagonist &&
              isAdultCharacter(active, chronicle) &&
              active.status !== 'Fallecido' &&
              active.status !== 'Capturado' &&
              onRomanceAction && (
                <section className="pt-4 border-t border-[#E2D9C7] space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                      Vínculo sentimental
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-[#9B2226] font-medium">
                      {ROMANCE_STAGE_LABELS[active.romance?.stage ?? 'ninguno']} ·{' '}
                      {active.romance?.score ?? 0}/100
                    </span>
                  </div>

                  <div className="h-2 bg-[#E5DCCB] rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#9B2226] transition-all duration-300"
                      style={{ width: `${Math.max(0, Math.min(100, active.romance?.score ?? 0))}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#565B63]">
                    <span>Besos: {active.romance?.kissesCount ?? 0}</span>
                    <span>Noches íntimas: {active.romance?.intimateMomentsCount ?? 0}</span>
                  </div>

                  <p className="text-sm text-[#565B63] leading-relaxed">
                    {active.romance?.chemistryNote ??
                      'Todavía no ha surgido tensión romántica entre ambos.'}
                  </p>

                  {romanceFeedback && (
                    <p className="text-xs text-[#143652] bg-[#143652]/6 border border-[#143652]/20 rounded px-3 py-2">
                      {romanceFeedback}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onRomanceAction(active.id, 'cita')}
                      className="px-3 py-1.5 rounded border border-[#C4B79E] bg-[#FBF8F1] hover:border-[#9B2226] text-xs font-medium text-[#1A1C20] cursor-pointer whitespace-nowrap"
                    >
                      Invitar a una cita
                    </button>
                    <button
                      type="button"
                      onClick={() => onRomanceAction(active.id, 'confesion')}
                      className="px-3 py-1.5 rounded border border-[#C4B79E] bg-[#FBF8F1] hover:border-[#9B2226] text-xs font-medium text-[#1A1C20] cursor-pointer whitespace-nowrap"
                    >
                      Confesar sentimientos
                    </button>
                    <button
                      type="button"
                      onClick={() => onRomanceAction(active.id, 'beso')}
                      className="px-3 py-1.5 rounded border border-[#9B2226]/40 bg-[#FBF8F1] hover:bg-[#9B2226]/8 text-xs font-medium text-[#9B2226] cursor-pointer whitespace-nowrap"
                    >
                      Compartir un beso
                    </button>
                    <button
                      type="button"
                      onClick={() => onRomanceAction(active.id, 'intimidad')}
                      className="px-3 py-1.5 rounded bg-[#9B2226] hover:bg-[#7F1B1E] text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      Pasar la noche juntos
                    </button>
                    <button
                      type="button"
                      onClick={() => onRomanceAction(active.id, 'promesa')}
                      className="px-3 py-1.5 rounded bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      Sellar promesa
                    </button>
                  </div>

                  {active.romance?.lastVignette && (
                    <article className="py-4 my-2 border-t border-b border-[#D5CBB7] space-y-2.5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A67628]">
                        {active.romance.lastVignette.dateLabel} · Escena íntima
                      </p>
                      <h4 className="font-serif text-lg font-semibold text-[#1A1C20] leading-snug">
                        {active.romance.lastVignette.title}
                      </h4>
                      <div className="space-y-2 font-serif text-[0.96rem] leading-[1.72] text-[#2F3339] max-w-[66ch]">
                        {active.romance.lastVignette.paragraphs.map((para, idx) => (
                          <p key={idx}>{para}</p>
                        ))}
                      </div>
                    </article>
                  )}

                  {(active.romance?.history ?? []).length > 0 && (
                    <ul className="pt-1 space-y-1 text-xs text-[#565B63]">
                      {(active.romance?.history ?? [])
                        .slice(-4)
                        .reverse()
                        .map((item) => (
                          <li key={item.id}>
                            <span className="font-mono text-[#A67628]">{item.dateLabel}:</span>{' '}
                            {item.note}
                          </li>
                        ))}
                    </ul>
                  )}
                </section>
              )}

            <section className="pt-4 border-t border-[#E2D9C7] space-y-3">
              <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                Relaciones y evolución emocional
              </h3>
              {active.relationships.length === 0 ? (
                <p className="text-sm text-[#565B63]">
                  Aún no hay vínculos registrados en su ficha.
                </p>
              ) : (
                <div className="space-y-4">
                  {active.relationships.map((rel) => (
                    <div
                      key={rel.targetId}
                      className="pb-3 border-b border-[#E2D9C7] last:border-b-0"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium text-sm text-[#1A1C20]">{rel.targetName}</span>
                        <span className="font-mono text-xs tabular-nums text-[#565B63]">
                          {rel.label} ({rel.score >= 0 ? `+${rel.score}` : rel.score})
                        </span>
                      </div>
                      <ul className="mt-1.5 space-y-1 text-xs text-[#565B63]">
                        {rel.history.map((h, i) => (
                          <li key={i}>
                            <span className="font-mono tabular-nums">{h.dateLabel}</span> (
                            {h.delta >= 0 ? `+${h.delta}` : h.delta}): {h.note}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {active.psychology && (
              <section className="pt-4 border-t border-[#E2D9C7] space-y-2.5">
                <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                  Psicología y carácter
                </h3>
                <div className="grid sm:grid-cols-2 gap-3 text-sm text-[#565B63]">
                  <div>
                    <span className="font-medium text-[#1A1C20]">Temperamento: </span>
                    {active.psychology.temperament}
                  </div>
                  <div>
                    <span className="font-medium text-[#1A1C20]">Valores: </span>
                    {active.psychology.values}
                  </div>
                  <div>
                    <span className="font-medium text-[#1A1C20]">Inseguridades: </span>
                    {active.psychology.insecurities}
                  </div>
                  <div>
                    <span className="font-medium text-[#1A1C20]">Límites morales: </span>
                    {active.psychology.moralLimits}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-medium text-[#1A1C20]">Forma de relacionarse: </span>
                    {active.psychology.socialStyle}
                  </div>
                </div>
              </section>
            )}

            {(active.memories ?? []).length > 0 && (
              <section className="pt-4 border-t border-[#E2D9C7] space-y-2">
                <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                  Memoria de hechos compartidos
                </h3>
                <ul className="space-y-1.5 text-sm text-[#565B63]">
                  {(active.memories ?? []).map((mem) => (
                    <li key={mem.id}>
                      <span className="font-mono text-xs text-[#A67628]">
                        {mem.dateLabel} · {mem.kind}:
                      </span>{' '}
                      <span>{mem.note}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="pt-4 border-t border-[#E2D9C7] space-y-2">
              <h3 className="font-serif text-base font-semibold text-[#1A1C20]">
                Arco de personaje
              </h3>
              {active.arcNotes.length === 0 ? (
                <p className="text-sm text-[#565B63]">
                  Su evolución se anotará tras cada escena clave.
                </p>
              ) : (
                <ul className="space-y-1.5 text-sm text-[#565B63]">
                  {active.arcNotes.map((note, idx) => (
                    <li key={idx}>— {note}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="p-4 bg-[#EDE5D5]/65 border border-[#D5CBB7] rounded-md space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#565B63]">
                  Agenda oculta (acciones fuera de escena)
                </h3>
                {!active.isProtagonist && (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Estado de ${active.name}`}
                      value={active.status}
                      onChange={(e) =>
                        onUpdateCharacter({
                          ...active,
                          status: e.target.value as CharacterSheet['status'],
                        })
                      }
                      className="px-2 py-1 rounded border border-[#C4B79E] bg-[#FBF8F1] text-xs text-[#1A1C20]"
                    >
                      {CHARACTER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCharacter({
                          ...active,
                          isCrewMember: !active.isCrewMember,
                        })
                      }
                      className="text-xs text-[#143652] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {active.isCrewMember ? 'Quitar de tripulación' : 'Sumar a tripulación'}
                    </button>
                  </div>
                )}
              </div>
              {showHidden || active.isProtagonist ? (
                <p className="text-sm text-[#1A1C20] leading-relaxed">{active.hiddenAgenda}</p>
              ) : (
                <p className="text-xs text-[#565B63] italic">
                  Oculto para preservar la sorpresa narrativa. Pulsa «Mostrar agendas ocultas» si
                  deseas ver el trasfondo como director.
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
