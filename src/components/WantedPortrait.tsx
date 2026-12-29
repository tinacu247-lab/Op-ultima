import { useState } from 'react';
import type { PortraitAsset, PortraitVisualSpec } from '../simulation/types';
import { buildDeterministicPortraitSpec } from '../utils/portraitCatalog';

interface WantedPortraitProps {
  asset: PortraitAsset;
  characterName: string;
  deceased?: boolean;
  className?: string;
}

const BG_PALETTES: Record<PortraitVisualSpec['bgTone'], [string, string]> = {
  sepia: ['#E5D2AE', '#C4A574'],
  marino: ['#C7D3D9', '#7B93A3'],
  tormenta: ['#C4C6C9', '#6E747E'],
  brasa: ['#E6C6A5', '#B9784F'],
  carmesi: ['#E0C0B9', '#9E5A54'],
  ambar: ['#ECD6A2', '#BA9048'],
};

function ProceduralPortraitSvg({
  spec,
  deceased,
}: {
  spec: PortraitVisualSpec;
  deceased?: boolean;
}) {
  const [bgTop, bgBot] = BG_PALETTES[spec.bgTone] ?? BG_PALETTES.sepia;
  const gradId = `wp-bg-${spec.seed}`;
  const auraColor =
    spec.aura === 'fuego'
      ? '#C85428'
      : spec.aura === 'relampago'
        ? '#D9A732'
        : spec.aura === 'oscuridad'
          ? '#261D2E'
          : spec.aura === 'haki'
            ? '#8B1E24'
            : spec.aura === 'hielo'
              ? '#4E8BA8'
              : spec.aura === 'viento'
                ? '#4D8067'
                : spec.aura === 'mar'
                  ? '#1F5C85'
                  : spec.aura === 'humo'
                    ? '#7D7B76'
                    : null;

  return (
    <svg
      viewBox="0 0 240 300"
      className={`w-full h-full block ${deceased ? 'grayscale contrast-125 opacity-85' : ''}`}
      role="img"
      aria-label="Retrato dibujado a tinta"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bgTop} />
          <stop offset="100%" stopColor={bgBot} />
        </linearGradient>
      </defs>

      {/* Aged poster backdrop */}
      <rect width="240" height="300" fill={`url(#${gradId})`} />

      {/* Subtle crosshatch / woodcut sky lines */}
      <g opacity="0.16" stroke="#3B2B1B" strokeWidth="1">
        <line x1="0" y1="38" x2="240" y2="28" />
        <line x1="0" y1="74" x2="240" y2="62" />
        <line x1="0" y1="112" x2="240" y2="104" />
        <line x1="0" y1="152" x2="240" y2="146" />
        <line x1="18" y1="0" x2="8" y2="300" />
        <line x1="224" y1="0" x2="232" y2="300" />
      </g>

      {/* Devil Fruit / Haki Aura */}
      {auraColor && (
        <g opacity="0.32">
          <path
            d="M35 280 Q20 180 65 110 Q95 55 120 42 Q155 58 178 112 Q220 182 204 280 Z"
            fill="none"
            stroke={auraColor}
            strokeWidth="10"
          />
          <path
            d="M52 275 Q38 188 78 122 Q104 72 120 62 Q142 74 166 124 Q202 188 188 275 Z"
            fill={auraColor}
            opacity="0.22"
          />
        </g>
      )}

      {/* Back Hair (long/wavy) */}
      {(spec.hairStyle === 'largo' || spec.hairStyle === 'ondulado') && (
        <path
          d="M58 115 C52 175 44 220 64 252 L176 252 C196 220 188 175 182 115 Z"
          fill={spec.hairColor}
          stroke="#1D1712"
          strokeWidth="3.5"
        />
      )}

      {/* Shoulders & Coat */}
      <g>
        {spec.coatStyle === 'capa' || spec.coatStyle === 'abrigo_capitan' || spec.coatStyle === 'uniforme_marine' ? (
          <path
            d="M16 300 L28 232 Q74 198 120 202 Q166 198 212 232 L224 300 Z"
            fill={spec.coatColor}
            stroke="#1D1712"
            strokeWidth="4"
          />
        ) : (
          <path
            d="M34 300 L44 236 Q84 206 120 208 Q156 206 196 236 L206 300 Z"
            fill={spec.coatColor}
            stroke="#1D1712"
            strokeWidth="4"
          />
        )}
        {/* Collar */}
        <path
          d="M78 210 L62 184 L96 218 Z M162 210 L178 184 L144 218 Z"
          fill={spec.coatStyle === 'uniforme_marine' ? '#1A3450' : '#2C231D'}
          stroke="#1D1712"
          strokeWidth="3"
        />
        {/* Open chest / shirt */}
        <path
          d="M90 212 L120 264 L150 212 Z"
          fill={spec.coatStyle === 'kimono' ? '#F2EBDC' : spec.skinTone}
          stroke="#1D1712"
          strokeWidth="3"
        />
        {spec.accessory === 'cicatriz_pecho' && (
          <path d="M106 226 L134 252 M134 226 L106 252" stroke="#7A2A24" strokeWidth="3.5" strokeLinecap="round" />
        )}
        {spec.accessory === 'collar' && (
          <path d="M92 216 Q120 242 148 216" fill="none" stroke="#B68B3A" strokeWidth="4" />
        )}
      </g>

      {/* Neck */}
      <rect x="101" y="182" width="38" height="40" rx="6" fill={spec.skinTone} stroke="#1D1712" strokeWidth="3.5" />
      <path d="M102 192 Q120 208 138 192" fill="#1D1712" opacity="0.22" />

      {/* Ears */}
      <ellipse cx="69" cy="144" rx="11" ry="16" fill={spec.skinTone} stroke="#1D1712" strokeWidth="3.5" />
      <ellipse cx="171" cy="144" rx="11" ry="16" fill={spec.skinTone} stroke="#1D1712" strokeWidth="3.5" />
      {spec.accessory === 'pendientes' && (
        <>
          <circle cx="67" cy="164" r="5" fill="#C9A13B" stroke="#1D1712" strokeWidth="2" />
          <circle cx="173" cy="164" r="5" fill="#C9A13B" stroke="#1D1712" strokeWidth="2" />
        </>
      )}

      {/* Head shape */}
      <path
        d="M72 114 C72 78 94 64 120 64 C146 64 168 78 168 114 L166 156 C164 184 142 200 120 200 C98 200 76 184 74 156 Z"
        fill={spec.skinTone}
        stroke="#1D1712"
        strokeWidth="4"
      />

      {/* Hair front */}
      {spec.hairStyle === 'despeinado' && (
        <path
          d="M66 128 C64 78 86 58 120 56 C154 58 176 78 174 128 L162 110 L150 126 L136 102 L120 122 L104 98 L90 124 L76 108 Z"
          fill={spec.hairColor}
          stroke="#1D1712"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}
      {spec.hairStyle === 'puntas' && (
        <path
          d="M64 126 L56 88 L82 90 L92 52 L116 74 L128 46 L142 74 L166 58 L166 88 L188 94 L174 128 L158 106 L140 120 L120 98 L100 118 L82 104 Z"
          fill={spec.hairColor}
          stroke="#1D1712"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}
      {(spec.hairStyle === 'corto' || spec.hairStyle === 'coleta') && (
        <path
          d="M68 126 C66 82 88 60 120 60 C152 60 174 82 172 126 L158 104 C138 92 102 92 82 104 Z"
          fill={spec.hairColor}
          stroke="#1D1712"
          strokeWidth="3.5"
        />
      )}
      {(spec.hairStyle === 'largo' || spec.hairStyle === 'ondulado') && (
        <path
          d="M66 130 C64 80 86 58 120 58 C154 58 176 80 174 130 L162 104 C146 96 130 98 120 116 C108 98 92 96 78 106 Z"
          fill={spec.hairColor}
          stroke="#1D1712"
          strokeWidth="3.5"
        />
      )}
      {spec.hairStyle === 'rapado' && (
        <path d="M74 110 C76 76 96 64 120 64 C144 64 164 76 166 110" fill="none" stroke="#1D1712" strokeWidth="2.5" strokeDasharray="3 3" opacity="0.45" />
      )}

      {/* Eyebrows */}
      <path
        d={
          spec.eyeStyle === 'fiero' || spec.eyeStyle === 'intenso'
            ? 'M86 126 L112 132 M154 126 L128 132'
            : 'M86 127 Q99 121 111 127 M129 127 Q141 121 154 127'
        }
        stroke="#1D1712"
        strokeWidth="4.5"
        strokeLinecap="round"
      />

      {/* Eyes */}
      <g>
        {spec.accessory === 'parche' ? (
          <>
            <line x1="72" y1="118" x2="170" y2="148" stroke="#1D1712" strokeWidth="3.5" />
            <ellipse cx="99" cy="140" rx="13" ry="11" fill="#1D1712" />
          </>
        ) : (
          <>
            <ellipse cx="99" cy="140" rx="9" ry={spec.eyeStyle === 'cansado' ? 5 : 6.5} fill="#FBF8F1" stroke="#1D1712" strokeWidth="2.5" />
            <circle cx="100" cy="140" r="3.4" fill="#1D1712" />
          </>
        )}
        <ellipse cx="141" cy="140" rx="9" ry={spec.eyeStyle === 'cansado' ? 5 : 6.5} fill="#FBF8F1" stroke="#1D1712" strokeWidth="2.5" />
        <circle cx="140" cy="140" r="3.4" fill="#1D1712" />
      </g>

      {/* Nose */}
      <path d="M120 138 L116 158 L125 160" fill="none" stroke="#1D1712" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />

      {/* Scars */}
      {spec.scar === 'ojo' && (
        <path d="M98 118 L102 162" stroke="#7A2A24" strokeWidth="3" strokeLinecap="round" />
      )}
      {spec.scar === 'mejilla' && (
        <path d="M84 150 L94 166" stroke="#7A2A24" strokeWidth="2.8" strokeLinecap="round" />
      )}
      {spec.scar === 'cruz' && (
        <path d="M138 148 L152 162 M152 148 L138 162" stroke="#7A2A24" strokeWidth="2.6" strokeLinecap="round" />
      )}
      {spec.scar === 'ceja' && (
        <path d="M136 116 L142 134" stroke="#7A2A24" strokeWidth="3" strokeLinecap="round" />
      )}

      {/* Mouth / Expression */}
      {spec.expression === 'sonrisa' && (
        <path d="M98 172 Q120 190 142 172 Q120 176 98 172 Z" fill="#FBF8F1" stroke="#1D1712" strokeWidth="2.8" />
      )}
      {spec.expression === 'desafiante' && (
        <path d="M100 176 Q122 184 142 169" fill="none" stroke="#1D1712" strokeWidth="3.5" strokeLinecap="round" />
      )}
      {spec.expression === 'burla' && (
        <path d="M104 176 Q126 178 140 168" fill="none" stroke="#1D1712" strokeWidth="3.2" strokeLinecap="round" />
      )}
      {spec.expression === 'serio' && (
        <path d="M102 176 L138 174" fill="none" stroke="#1D1712" strokeWidth="3.4" strokeLinecap="round" />
      )}
      {spec.expression === 'calma' && (
        <path d="M104 174 Q120 181 136 174" fill="none" stroke="#1D1712" strokeWidth="2.8" strokeLinecap="round" />
      )}

      {/* Facial Hair */}
      {spec.facialHair === 'bigote' && (
        <path d="M84 172 Q104 162 120 168 Q136 162 156 172 Q136 176 120 170 Q104 176 84 172 Z" fill={spec.hairColor} stroke="#1D1712" strokeWidth="2.5" />
      )}
      {spec.facialHair === 'perilla' && (
        <path d="M110 186 L120 198 L130 186 Z" fill={spec.hairColor} stroke="#1D1712" strokeWidth="2" />
      )}
      {spec.facialHair === 'barba' && (
        <path d="M82 172 C84 198 104 206 120 206 C136 206 156 198 158 172 L148 180 C138 194 102 194 92 180 Z" fill={spec.hairColor} stroke="#1D1712" strokeWidth="2.5" opacity="0.88" />
      )}

      {/* Hats */}
      {spec.hat === 'paja' && (
        <g>
          <ellipse cx="120" cy="86" rx="84" ry="18" fill="#D5AD59" stroke="#1D1712" strokeWidth="3.5" />
          <path d="M76 84 C78 46 162 46 164 84 Z" fill="#E0BC68" stroke="#1D1712" strokeWidth="3.5" />
          <path d="M77 75 Q120 84 163 75 L164 84 Q120 92 76 84 Z" fill="#9B2226" stroke="#1D1712" strokeWidth="2.2" />
        </g>
      )}
      {spec.hat === 'tricornio' && (
        <path d="M48 92 L92 48 L120 62 L148 48 L192 92 Q120 108 48 92 Z" fill={spec.hatColor} stroke="#1D1712" strokeWidth="3.5" strokeLinejoin="round" />
      )}
      {spec.hat === 'vaquero' && (
        <g>
          <ellipse cx="120" cy="90" rx="88" ry="16" fill={spec.hatColor} stroke="#1D1712" strokeWidth="3.5" />
          <path d="M78 88 L88 46 Q120 38 152 46 L162 88 Z" fill={spec.hatColor} stroke="#1D1712" strokeWidth="3.5" />
        </g>
      )}
      {spec.hat === 'gorra_marine' && (
        <g>
          <path d="M68 92 L78 52 L162 52 L172 92 Z" fill="#F2EDE1" stroke="#1D1712" strokeWidth="3.5" />
          <path d="M68 92 Q120 106 172 92 L178 106 Q120 116 62 106 Z" fill="#18314D" stroke="#1D1712" strokeWidth="3" />
          <circle cx="120" cy="72" r="9" fill="#18314D" />
          <text x="120" y="75" textAnchor="middle" fill="#F2EDE1" fontSize="9" fontFamily="serif" fontWeight="bold">M</text>
        </g>
      )}
      {spec.hat === 'bandana' && (
        <path d="M68 102 C72 64 168 64 172 102 Q120 88 68 102 Z" fill={spec.hatColor} stroke="#1D1712" strokeWidth="3.5" />
      )}
      {spec.hat === 'corona' && (
        <path d="M72 86 L80 44 L100 66 L120 36 L140 66 L160 44 L168 86 Z" fill="#C9A041" stroke="#1D1712" strokeWidth="3" strokeLinejoin="round" />
      )}
      {spec.hat === 'capucha' && (
        <path d="M56 124 C56 54 184 54 184 124 L170 100 C150 68 90 68 70 100 Z" fill={spec.hatColor} stroke="#1D1712" strokeWidth="3.5" />
      )}

      {/* Goggles accessory on forehead */}
      {spec.accessory === 'gafas' && (
        <g>
          <rect x="68" y="88" width="104" height="10" rx="4" fill="#3B2B1B" />
          <circle cx="98" cy="92" r="13" fill="#4E8BA8" stroke="#1D1712" strokeWidth="3" />
          <circle cx="142" cy="92" r="13" fill="#4E8BA8" stroke="#1D1712" strokeWidth="3" />
          <circle cx="94" cy="88" r="3" fill="#FFFFFF" opacity="0.6" />
          <circle cx="138" cy="88" r="3" fill="#FFFFFF" opacity="0.6" />
        </g>
      )}

      {/* Ink vignette */}
      <rect width="240" height="300" fill="none" stroke="#2D2014" strokeWidth="10" opacity="0.25" />
    </svg>
  );
}

export function WantedPortrait({
  asset,
  characterName,
  deceased = false,
  className = '',
}: WantedPortraitProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const showImage =
    !imgFailed && (asset.kind === 'static' || asset.kind === 'uploaded') && Boolean(asset.imageUrl);

  const fallbackSpec =
    asset.spec ??
    buildDeterministicPortraitSpec({
      id: asset.characterId,
      name: characterName,
      role: 'Pirata' as never,
      occupation: '',
      discipline: '',
      devilFruitName: '',
      devilFruitType: 'Ninguna',
    });

  return (
    <div className={`relative overflow-hidden bg-[#D9C69F] ${className}`}>
      {showImage ? (
        <img
          src={asset.imageUrl}
          alt={asset.alt || `Retrato de ${characterName}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-top block ${
            deceased ? 'grayscale contrast-125 opacity-85' : ''
          }`}
        />
      ) : (
        <ProceduralPortraitSvg spec={fallbackSpec} deceased={deceased} />
      )}
    </div>
  );
}
