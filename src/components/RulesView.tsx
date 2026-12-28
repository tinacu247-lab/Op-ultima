import { useRef, useState } from 'react';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import type { Chronicle, SimulationRules } from '../simulation/types';
import { formatShortDate, parseImportedChronicle, serializeChronicle } from '../simulation/engine';
import { downloadJsonFile } from '../utils/storage';

interface RulesViewProps {
  chronicle: Chronicle;
  savedRuns: Chronicle[];
  onUpdateRules: (rules: SimulationRules) => void;
  onLoadRun: (run: Chronicle) => void;
  onDeleteRun: (id: string) => void;
  onImportRun: (run: Chronicle) => void;
  onNewRun: () => void;
}

export function RulesView({
  chronicle,
  savedRuns,
  onUpdateRules,
  onLoadRun,
  onDeleteRun,
  onImportRun,
  onNewRun,
}: RulesViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMessage, setImportMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const setRule = <K extends keyof SimulationRules>(key: K, value: SimulationRules[K]) => {
    onUpdateRules({ ...chronicle.rules, [key]: value });
  };

  const handleExport = () => {
    const safeName = chronicle.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    downloadJsonFile(`${safeName}.json`, serializeChronicle(chronicle));
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedChronicle(text);
      onImportRun(imported);
      setImportMessage({ type: 'ok', text: `Crónica «${imported.title}» importada correctamente.` });
    } catch (err) {
      setImportMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo leer el archivo JSON.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-10 animate-scene-in max-w-4xl">
      <div className="pb-5 border-b border-[#D5CBB7]">
        <h1 className="font-serif text-3xl font-semibold text-[#1A1C20]">
          Reglas y archivo de travesías
        </h1>
        <p className="text-sm text-[#565B63] mt-1">
          Estas reglas ajustan la fidelidad al canon de One Piece, el ritmo de crecimiento de Haki y
          Frutas del Diablo, y la conducción del director.
        </p>
      </div>

      <section className="grid sm:grid-cols-2 gap-6">
        <label className="space-y-1.5 sm:col-span-2">
          <span className="block text-sm font-medium text-[#1A1C20]">
            Modo de canon
          </span>
          <select
            value={chronicle.rules.canonMode}
            onChange={(e) => setRule('canonMode', e.target.value as SimulationRules['canonMode'])}
            className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
          >
            <option value="canon_estricto">
              Canon estricto (respeta la línea oficial de Oda salvo que tus actos la cambien)
            </option>
            <option value="universo_alternativo">
              Universo alternativo (libertad para reescribir sagas, alianzas y destinos desde ya)
            </option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-[#1A1C20]">Tono narrativo</span>
          <select
            value={chronicle.rules.tone}
            onChange={(e) => setRule('tone', e.target.value as SimulationRules['tone'])}
            className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
          >
            <option value="realista">Realista y exigente (consecuencias duras)</option>
            <option value="canon">Equilibrado (fiel a One Piece)</option>
            <option value="aventura">Aventura clásica (más épico y benévolo)</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-[#1A1C20]">
            Letalidad e impacto de heridas
          </span>
          <select
            value={chronicle.rules.lethality}
            onChange={(e) => setRule('lethality', e.target.value as SimulationRules['lethality'])}
            className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
          >
            <option value="alta">Alta (secuelas y pérdidas permanentes posibles)</option>
            <option value="media">Media (recuperaciones largas en meses)</option>
            <option value="moderada">Moderada (enfoque dramático shonen)</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-[#1A1C20]">
            Progresión de Haki y Fruta
          </span>
          <select
            value={chronicle.rules.powerProgression}
            onChange={(e) =>
              setRule('powerProgression', e.target.value as SimulationRules['powerProgression'])
            }
            className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
          >
            <option value="lenta">Lenta y realista (años de mar y batallas)</option>
            <option value="estandar">Estándar (constancia, mentor y duelos)</option>
            <option value="prodigio">Prodigio (crecimiento acelerado en batalla)</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-[#1A1C20]">
            Frecuencia de vida cotidiana en puerto
          </span>
          <select
            value={chronicle.rules.sliceOfLifeFrequency}
            onChange={(e) =>
              setRule(
                'sliceOfLifeFrequency',
                e.target.value as SimulationRules['sliceOfLifeFrequency'],
              )
            }
            className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
          >
            <option value="alta">Alta (equilibrio entre travesía y calma)</option>
            <option value="media">Media</option>
            <option value="baja">Baja (predominio de acción y conflicto)</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-[#1A1C20]">
            Visibilidad de agendas ocultas
          </span>
          <select
            value={chronicle.rules.hiddenAgendaVisibility}
            onChange={(e) =>
              setRule(
                'hiddenAgendaVisibility',
                e.target.value as SimulationRules['hiddenAgendaVisibility'],
              )
            }
            className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
          >
            <option value="oculta">Oculta por defecto (máxima sorpresa)</option>
            <option value="al_descubrir">Revelar solo al descubrirse</option>
            <option value="director">Visible por defecto (modo director)</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-sm font-medium text-[#1A1C20]">Sistema de tiradas d20</span>
          <select
            value={chronicle.rules.diceMode}
            onChange={(e) => setRule('diceMode', e.target.value as SimulationRules['diceMode'])}
            className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
          >
            <option value="dificiles">En retos difíciles y entrenamientos</option>
            <option value="siempre">En cada acción relevante</option>
            <option value="nunca">Desactivado (narrativa pura)</option>
          </select>
        </label>

        <label className="space-y-1.5 sm:col-span-2">
          <span className="block text-sm font-medium text-[#1A1C20]">
            Velocidad del narrador
          </span>
          <select
            value={chronicle.rules.responseSpeed ?? 'equilibrado'}
            onChange={(e) =>
              setRule(
                'responseSpeed',
                e.target.value as NonNullable<SimulationRules['responseSpeed']>,
              )
            }
            className="w-full px-3.5 py-2.5 bg-[#FBF8F1] border border-[#C4B79E] rounded-md text-sm"
          >
            <option value="rapido">Rápido (pocos segundos, sin pausa de razonamiento)</option>
            <option value="equilibrado">
              Equilibrado (rápido en escena, algo más táctico en elipsis y combates)
            </option>
            <option value="profundo">Profundo (más análisis estratégico en cada turno)</option>
          </select>
        </label>
      </section>

      <section className="pt-8 border-t border-[#D5CBB7] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-[#1A1C20]">
            Travesías guardadas
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#C4B79E] bg-[#FBF8F1] text-xs font-medium text-[#1A1C20] hover:border-[#143652] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#C4B79E] bg-[#FBF8F1] text-xs font-medium text-[#1A1C20] hover:border-[#143652] cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={onNewRun}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva vida</span>
            </button>
          </div>
        </div>

        {importMessage && (
          <p
            className={`text-xs ${
              importMessage.type === 'ok' ? 'text-[#143652]' : 'text-[#9B2226]'
            }`}
          >
            {importMessage.text}
          </p>
        )}

        <div className="divide-y divide-[#D5CBB7] border-t border-b border-[#D5CBB7]">
          {savedRuns.map((run) => {
            const isActive = run.id === chronicle.id;
            return (
              <div key={run.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-serif font-semibold text-base text-[#1A1C20]">
                    {run.title} {isActive ? '· Activa' : ''}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#565B63]">
                    {formatShortDate(run.currentDate)} · {run.protagonist.location} ·{' '}
                    {run.scenes.length} escenas
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onLoadRun(run)}
                      className="text-[#143652] font-medium hover:underline cursor-pointer"
                    >
                      Abrir
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Eliminar "${run.title}"`}
                    onClick={() => onDeleteRun(run.id)}
                    className="text-[#7A7265] hover:text-[#9B2226] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
