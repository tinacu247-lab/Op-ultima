import { useState } from 'react';
import { Dices, Loader2, X } from 'lucide-react';
import type { Attributes } from '../simulation/types';
import { ATTRIBUTE_LABELS } from '../simulation/engine';

interface TimeSkipModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (params: {
    months: number;
    focus: string;
    attribute: keyof Attributes;
    withRoll: boolean;
  }) => Promise<boolean>;
}

const FOCUS_PRESETS = [
  'Entrenamiento físico, esgrima o dominio de Haki y Fruta del Diablo',
  'Recuperación de heridas y vida cotidiana junto a tu tripulación',
  'Trabajar en puerto para reunir Berries y seguir rumores del Periódico Mundial',
  'Navegar hacia una nueva isla siguiendo el Log Pose',
];

export function TimeSkipModal({
  isOpen,
  isSubmitting,
  onClose,
  onConfirm,
}: TimeSkipModalProps) {
  const [months, setMonths] = useState(1);
  const [focus, setFocus] = useState(FOCUS_PRESETS[0]);
  const [attribute, setAttribute] = useState<keyof Attributes>('voluntad');
  const [withRoll, setWithRoll] = useState(true);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!focus.trim() || isSubmitting) return;
    const ok = await onConfirm({
      months,
      focus: focus.trim(),
      attribute,
      withRoll,
    });
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1C20]/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="timeskip-title"
    >
      <div className="w-full max-w-lg bg-[#FBF8F1] border border-[#C4B79E] rounded-md p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#D5CBB7] pb-4">
          <div>
            <h2 id="timeskip-title" className="font-serif text-2xl font-semibold text-[#1A1C20]">
              Salto temporal coherente
            </h2>
            <p className="text-xs text-[#565B63] mt-1">
              Todas las edades, heridas temporales, recompensas y planes en los mares avanzarán al
              compás.
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar ventana"
            onClick={onClose}
            className="text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[#1A1C20]">Duración de la elipsis</span>
            <div className="grid grid-cols-5 gap-2">
              {[1, 3, 6, 12, 24].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonths(m)}
                  className={`py-2 rounded-md text-xs font-mono font-medium transition-colors cursor-pointer ${
                    months === m
                      ? 'bg-[#143652] text-[#FBF8F1]'
                      : 'bg-[#EDE5D5] text-[#565B63] hover:text-[#1A1C20]'
                  }`}
                >
                  {m === 24 ? '+2 años' : `+${m}m`}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="skip-focus" className="block text-sm font-medium text-[#1A1C20]">
              Enfoque durante este tiempo
            </label>
            <textarea
              id="skip-focus"
              rows={3}
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              className="w-full px-3 py-2 bg-[#F6F1E6] border border-[#C4B79E] rounded-md text-sm"
            />
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#565B63]">
              {FOCUS_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setFocus(preset)}
                  className="underline underline-offset-2 hover:text-[#143652] text-left cursor-pointer"
                >
                  Sugerencia {idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#1A1C20] cursor-pointer">
              <input
                type="checkbox"
                checked={withRoll}
                onChange={(e) => setWithRoll(e.target.checked)}
                className="accent-[#143652]"
              />
              <Dices className="w-4 h-4 text-[#A67628]" />
              <span>Tirar dado de progreso (d20)</span>
            </label>

            {withRoll && (
              <select
                aria-label="Atributo de entrenamiento"
                value={attribute}
                onChange={(e) => setAttribute(e.target.value as keyof Attributes)}
                className="bg-[#F6F1E6] border border-[#C4B79E] rounded px-2.5 py-1.5 text-xs text-[#1A1C20]"
              >
                {(Object.keys(ATTRIBUTE_LABELS) as Array<keyof Attributes>).map((key) => (
                  <option key={key} value={key}>
                    {ATTRIBUTE_LABELS[key]}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#D5CBB7]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[#565B63] hover:text-[#1A1C20] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !focus.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#143652] hover:bg-[#0D2539] disabled:opacity-50 text-[#FBF8F1] text-sm font-medium cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Avanzando...</span>
                </>
              ) : (
                <span>Ejecutar elipsis</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
