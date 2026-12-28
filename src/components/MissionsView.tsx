import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type {
  Chronicle,
  MissionCategory,
  MissionEntry,
  MissionStatus,
} from '../simulation/types';
import { buildId, formatShortDate, getMissionCounts } from '../simulation/engine';

interface MissionsViewProps {
  chronicle: Chronicle;
  onAddMission: (mission: MissionEntry) => void;
  onUpdateMission: (mission: MissionEntry) => void;
  onDeleteMission: (id: string) => void;
}

const CATEGORY_LABELS: Record<MissionCategory, string> = {
  mision: 'Misión activa',
  contrato: 'Encargo / Cazarrecompensas',
  deuda: 'Deuda o favor',
  objetivo: 'Objetivo personal',
};

const STATUS_LABELS: Record<MissionStatus, string> = {
  activa: 'Activa',
  en_riesgo: 'En riesgo',
  completada: 'Completada',
  fallida: 'Fallida',
};

export function MissionsView({
  chronicle,
  onAddMission,
  onUpdateMission,
  onDeleteMission,
}: MissionsViewProps) {
  const [catFilter, setCatFilter] = useState<'todas' | MissionCategory>('todas');
  const [statusFilter, setStatusFilter] = useState<'abiertas' | 'cerradas' | 'todas'>('abiertas');
  const [showAdd, setShowAdd] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const [category, setCategory] = useState<MissionCategory>('mision');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [issuer, setIssuer] = useState('');
  const [reward, setReward] = useState('');
  const [deadline, setDeadline] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [formError, setFormError] = useState('');

  const missions = chronicle.missions ?? [];
  const counts = getMissionCounts(missions);

  const filtered = missions.filter((m) => {
    const matchCat = catFilter === 'todas' ? true : m.category === catFilter;
    const isOpen = m.status === 'activa' || m.status === 'en_riesgo';
    const matchStatus =
      statusFilter === 'todas'
        ? true
        : statusFilter === 'abiertas'
          ? isOpen
          : !isOpen;
    return matchCat && matchStatus;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      setFormError('Escribe el título y una breve descripción.');
      return;
    }
    onAddMission({
      id: buildId('mis'),
      category,
      status: 'activa',
      title: title.trim(),
      summary: summary.trim(),
      issuerOrCreditor: issuer.trim() || 'Propio',
      rewardOrCost: reward.trim() || 'Por definir',
      deadline: deadline.trim() || undefined,
      nextStep: nextStep.trim() || undefined,
      progressNotes: [],
      createdAt: chronicle.currentDate,
      updatedAt: chronicle.currentDate,
    });
    setTitle('');
    setSummary('');
    setIssuer('');
    setReward('');
    setDeadline('');
    setNextStep('');
    setFormError('');
    setShowAdd(false);
    setStatusFilter('abiertas');
  };

  const handleAddProgressNote = (mission: MissionEntry) => {
    const text = (noteDrafts[mission.id] ?? '').trim();
    if (!text) return;
    onUpdateMission({
      ...mission,
      progressNotes: [
        ...mission.progressNotes,
        `${formatShortDate(chronicle.currentDate)}: ${text}`,
      ],
      updatedAt: chronicle.currentDate,
    });
    setNoteDrafts((prev) => ({ ...prev, [mission.id]: '' }));
  };

  return (
    <div className="space-y-6 animate-scene-in">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#D5CBB7]">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#1A1C20]">
            Misiones, encargos y deudas
          </h1>
          <p className="text-sm text-[#565B63] mt-1 font-mono tabular-nums">
            {counts.active} en curso · {counts.atRisk} en riesgo · {counts.debts} deuda(s) ·{' '}
            {counts.completed} completada(s)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nuevo registro</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['todas', 'mision', 'contrato', 'deuda', 'objetivo'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                catFilter === cat
                  ? 'bg-[#1A1C20] text-[#FBF8F1]'
                  : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              {cat === 'todas' ? 'Todo' : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-[#EDE5D5] rounded-md text-xs">
          {(
            [
              { id: 'abiertas', label: 'En curso' },
              { id: 'cerradas', label: 'Cerradas' },
              { id: 'todas', label: 'Todas' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatusFilter(s.id)}
              className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                statusFilter === s.id
                  ? 'bg-[#FBF8F1] text-[#1A1C20]'
                  : 'text-[#565B63] hover:text-[#1A1C20]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="p-5 bg-[#FBF8F1] border border-[#D5CBB7] rounded-md space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-[#1A1C20]">
              Registrar misión, encargo, deuda u objetivo
            </h2>
            <button
              type="button"
              aria-label="Cerrar formulario"
              onClick={() => setShowAdd(false)}
              className="text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {formError && <p className="text-xs text-[#9B2226]">{formError}</p>}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Tipo</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MissionCategory)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              >
                {(Object.keys(CATEGORY_LABELS) as MissionCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 lg:col-span-2">
              <span className="text-xs font-medium text-[#565B63]">Título</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Pagar la deuda del barco en Villa Foosha"
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1 sm:col-span-2 lg:col-span-3">
              <span className="text-xs font-medium text-[#565B63]">Detalle</span>
              <textarea
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Encargo / acreedor</span>
              <input
                type="text"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="Ej. Marina, Makino, Personal..."
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Recompensa o coste</span>
              <input
                type="text"
                value={reward}
                onChange={(e) => setReward(e.target.value)}
                placeholder="Ej. 50.000 ₿ / Suministros / Favor"
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#565B63]">Plazo (opcional)</span>
              <input
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="Ej. Año 1522, Mes 5"
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
            <label className="space-y-1 sm:col-span-2 lg:col-span-3">
              <span className="text-xs font-medium text-[#565B63]">Siguiente paso (opcional)</span>
              <input
                type="text"
                value={nextStep}
                onChange={(e) => setNextStep(e.target.value)}
                className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md"
              />
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 text-xs text-[#565B63] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer"
            >
              Guardar registro
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[#D5CBB7] border-t border-b border-[#D5CBB7]">
        {filtered.length === 0 ? (
          <p className="py-10 text-sm text-[#565B63] text-center">
            No hay registros en esta vista todavía.
          </p>
        ) : (
          filtered.map((mission) => (
            <article key={mission.id} className="py-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="text-xs font-mono text-[#565B63] tabular-nums">
                    {CATEGORY_LABELS[mission.category]} ·{' '}
                    <span
                      className={
                        mission.status === 'en_riesgo' || mission.status === 'fallida'
                          ? 'text-[#9B2226] font-semibold'
                          : mission.status === 'completada'
                            ? 'text-[#143652] font-semibold'
                            : 'text-[#1A1C20]'
                      }
                    >
                      {STATUS_LABELS[mission.status]}
                    </span>
                    {mission.deadline ? ` · Plazo: ${mission.deadline}` : ''}
                  </p>
                  <h2 className="font-serif text-xl font-semibold text-[#1A1C20]">
                    {mission.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0 text-xs">
                  <select
                    aria-label={`Estado de ${mission.title}`}
                    value={mission.status}
                    onChange={(e) =>
                      onUpdateMission({
                        ...mission,
                        status: e.target.value as MissionStatus,
                        updatedAt: chronicle.currentDate,
                      })
                    }
                    className="bg-[#FBF8F1] border border-[#C4B79E] rounded px-2 py-1 text-xs text-[#1A1C20]"
                  >
                    {(Object.keys(STATUS_LABELS) as MissionStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label={`Eliminar "${mission.title}"`}
                    onClick={() => onDeleteMission(mission.id)}
                    className="text-[#7A7265] hover:text-[#9B2226] p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-[#565B63] leading-relaxed max-w-[70ch]">
                {mission.summary}
              </p>

              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#1A1C20]">
                <span>
                  <strong className="font-medium text-[#565B63]">Con: </strong>
                  {mission.issuerOrCreditor}
                </span>
                <span>
                  <strong className="font-medium text-[#565B63]">En juego / pago: </strong>
                  {mission.rewardOrCost}
                </span>
                {mission.nextStep && (
                  <span>
                    <strong className="font-medium text-[#143652]">Siguiente paso: </strong>
                    {mission.nextStep}
                  </span>
                )}
              </div>

              {mission.progressNotes.length > 0 && (
                <ul className="space-y-1 text-xs text-[#565B63] pt-1">
                  {mission.progressNotes.map((note, idx) => (
                    <li key={idx}>— {note}</li>
                  ))}
                </ul>
              )}

              <div className="flex items-center gap-2 max-w-md pt-1">
                <input
                  type="text"
                  value={noteDrafts[mission.id] ?? ''}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({ ...prev, [mission.id]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddProgressNote(mission);
                    }
                  }}
                  placeholder="Anotar avance o cambio..."
                  className="flex-1 px-2.5 py-1.5 bg-[#FBF8F1] border border-[#D5CBB7] rounded text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleAddProgressNote(mission)}
                  className="px-3 py-1.5 text-xs font-medium text-[#143652] border border-[#C4B79E] rounded hover:border-[#143652] cursor-pointer whitespace-nowrap"
                >
                  Anotar
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
