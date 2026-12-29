import type { BountyRecord, CharacterSheet, PortraitAsset } from '../simulation/types';
import { formatBounty } from '../simulation/engine';
import { resolvePortraitAsset } from '../utils/portraitCatalog';
import { WantedPortrait } from './WantedPortrait';

interface WantedPosterCardProps {
  character: CharacterSheet;
  bountyRecord?: BountyRecord;
  portraits?: Record<string, PortraitAsset>;
  compact?: boolean;
  onClick?: () => void;
}

const STAMP_LABELS: Record<string, { text: string; color: string }> = {
  Fallecido: { text: 'FALLECIDO', color: '#7D191B' },
  Capturado: { text: 'CAPTURADO', color: '#1A3A59' },
  Congelado: { text: 'CONGELADO', color: '#4A5D6E' },
  Cancelado: { text: 'CANCELADO', color: '#5D554B' },
};

export function WantedPosterCard({
  character,
  bountyRecord,
  portraits,
  compact = false,
  onClick,
}: WantedPosterCardProps) {
  const bounty = bountyRecord?.currentBounty ?? character.bounty ?? 0;
  const status = bountyRecord?.posterStatus ?? (character.status === 'Fallecido' ? 'Fallecido' : character.status === 'Capturado' ? 'Capturado' : bounty > 0 ? 'Activo' : 'Sin recompensa');
  const condition = bountyRecord?.wantedCondition ?? character.wantedStatus ?? (bounty > 0 ? 'Vivo o Muerto' : 'Sin recompensa');
  const portraitAsset = resolvePortraitAsset(character, portraits);
  const stamp = STAMP_LABELS[status];
  const isDeceased = status === 'Fallecido' || character.status === 'Fallecido';

  const content = (
    <div
      className={`poster-surface relative flex flex-col justify-between bg-[#E9D7B0] text-[#352512] border-2 ${
        character.isYonko && !isDeceased ? 'border-[#8B1E24]/80' : 'border-[#6F532A]'
      } shadow-[0_4px_16px_rgba(45,30,12,0.18)] font-serif select-none overflow-hidden ${
        compact ? 'p-3' : 'p-4 sm:p-5'
      } ${onClick ? 'cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(45,30,12,0.24)]' : ''}`}
    >
      {/* Subtle parchment inner frame */}
      <div className="pointer-events-none absolute inset-1 border border-[#9B7A48]/45" aria-hidden="true" />

      {/* Header */}
      <div className="text-center leading-none">
        <p
          className={`font-bold tracking-[0.22em] text-[#2F1E0C] ${
            compact ? 'text-xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          SE BUSCA
        </p>
        <p
          className={`mt-1 uppercase font-semibold tracking-[0.26em] text-[#5B401E] ${
            compact ? 'text-[9px]' : 'text-[11px]'
          }`}
        >
          {condition === 'Solo Vivo' ? 'SOLO VIVO' : bounty > 0 ? 'VIVO O MUERTO' : 'ARCHIVO NAVAL'}
        </p>
      </div>

      {/* Portrait frame */}
      <div className={`relative border-2 border-[#4C3518] bg-[#CBB286] ${compact ? 'my-2 aspect-[4/5]' : 'my-3 aspect-[4/5]'}`}>
        <WantedPortrait
          asset={portraitAsset}
          characterName={character.name}
          deceased={isDeceased}
          className="w-full h-full"
        />

        {stamp && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span
              className={`border-[3px] font-mono font-bold uppercase tracking-[0.22em] -rotate-12 bg-[#E9D7B0]/75 ${
                compact ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-sm'
              }`}
              style={{ borderColor: stamp.color, color: stamp.color }}
            >
              {stamp.text}
            </span>
          </div>
        )}
      </div>

      {/* Identity & Bounty */}
      <div className="text-center space-y-0.5">
        {character.isYonko && !isDeceased && (
          <p className="text-[10px] font-mono font-semibold uppercase tracking-[0.18em] text-[#8B1E24]">
            Emperador del Mar · Yonko
          </p>
        )}
        <p
          className={`font-bold uppercase tracking-wider text-[#26180A] truncate ${
            compact ? 'text-sm' : 'text-lg sm:text-xl'
          }`}
          title={character.name}
        >
          {character.name}
        </p>
        {character.alias && (
          <p className={`italic text-[#5D4322] truncate ${compact ? 'text-[11px]' : 'text-xs'}`}>
            «{character.alias}»
          </p>
        )}
        <div className={`border-t border-[#8B6B3B]/60 ${compact ? 'mt-1.5 pt-1.5' : 'mt-2.5 pt-2'}`}>
          <p
            className={`font-mono font-bold tabular-nums tracking-tight text-[#2B1B0B] ${
              compact ? 'text-xs' : 'text-base sm:text-lg'
            }`}
          >
            {bounty > 0 ? formatBounty(bounty) : 'SIN RECOMPENSA'}
          </p>
        </div>
        {!compact && (
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6B502B] pt-0.5 truncate">
            {character.occupation || character.role}
          </p>
        )}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="w-full text-left focus:outline-none">
        {content}
      </button>
    );
  }
  return content;
}
