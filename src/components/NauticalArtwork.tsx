import type { DevilFruitState, DiceRollResult, HakiMastery } from '../simulation/types';

export function NauticalCrest({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="1.5" opacity="0.45" />
      <circle cx="32" cy="32" r="22" stroke="#A67628" strokeWidth="1.2" opacity="0.7" />
      <path d="M32 6L37 27L58 32L37 37L32 58L27 37L6 32L27 27L32 6Z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M32 10L35 29L54 32L35 35L32 54L29 35L10 32L29 29L32 10Z" stroke="#A67628" strokeWidth="1.1" />
      <circle cx="32" cy="32" r="3.5" fill="#9B2226" />
    </svg>
  );
}

export function DieGlyph({
  value,
  tier,
}: {
  value: number;
  tier: DiceRollResult['tier'];
}) {
  const accent =
    tier === 'Crítico legendario'
      ? '#A67628'
      : tier === 'Éxito'
        ? '#143652'
        : tier === 'Éxito con costo'
          ? '#2B5B78'
          : '#9B2226';

  return (
    <div
      className="relative w-12 h-12 shrink-0 flex items-center justify-center rounded-md border bg-[#FBF8F1]"
      style={{ borderColor: accent }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 w-full h-full opacity-20">
        <polygon points="24,4 44,18 36,42 12,42 4,18" fill="none" stroke={accent} strokeWidth="2" />
      </svg>
      <span className="font-mono text-lg font-semibold tabular-nums" style={{ color: accent }}>
        {value}
      </span>
    </div>
  );
}

export function HakiFruitRadar({
  haki,
  devilFruit,
  compact = false,
}: {
  haki: HakiMastery;
  devilFruit: DevilFruitState;
  compact?: boolean;
}) {
  const axes = [
    { label: 'Obs.', value: haki.kenbunshoku },
    { label: 'Arm.', value: haki.busoshoku },
    { label: 'Rey', value: haki.haoshoku ? Math.max(15, haki.haoshokuLevel) : 0 },
    { label: 'Fruta', value: devilFruit.hasFruit ? devilFruit.mastery : 0 },
  ];

  const peak = Math.max(...axes.map((a) => a.value));
  const maxScale = Math.max(100, Math.ceil(peak / 25) * 25);
  const brokeLimit = peak > 100;

  const size = compact ? 160 : 204;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = compact ? 48 : 62;

  const pointAt = (index: number, rawValue: number) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / axes.length;
    const pct = Math.max(0.08, Math.min(1, rawValue / maxScale));
    const r = pct * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const;
  };

  const labelAt = (index: number) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / axes.length;
    const r = maxR * 1.28;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const;
  };

  const gridRings = [0.33, 0.66, 1.0];
  const polyPoints = axes.map((a, i) => pointAt(i, a.value).join(',')).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="Gráfico de dominio de Haki y Fruta del Diablo"
      >
        {gridRings.map((ring) => (
          <polygon
            key={ring}
            points={axes.map((_, i) => pointAt(i, ring * maxScale).join(',')).join(' ')}
            fill="none"
            stroke="#D6CBB7"
            strokeWidth="1"
          />
        ))}
        {brokeLimit && (
          <polygon
            points={axes.map((_, i) => pointAt(i, 100).join(',')).join(' ')}
            fill="none"
            stroke="#A67628"
            strokeWidth="1.2"
            strokeDasharray="3 2"
            opacity="0.85"
          />
        )}
        {axes.map((_, i) => {
          const [x, y] = pointAt(i, maxScale);
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#E5DCCB" strokeWidth="1" />;
        })}
        <polygon
          points={polyPoints}
          fill={brokeLimit ? 'rgba(155, 34, 38, 0.14)' : 'rgba(20, 54, 82, 0.16)'}
          stroke={brokeLimit ? '#9B2226' : '#143652'}
          strokeWidth="1.8"
        />
        {axes.map((a, i) => {
          const [px, py] = pointAt(i, a.value);
          const [lx, ly] = labelAt(i);
          return (
            <g key={a.label}>
              <circle cx={px} cy={py} r="3.2" fill={a.value > 100 ? '#9B2226' : a.value > 0 ? '#143652' : '#A67628'} />
              <text
                x={lx}
                y={ly + 3}
                textAnchor="middle"
                className="fill-[#505660] font-mono"
                fontSize={compact ? 10 : 11}
              >
                {a.label}
              </text>
            </g>
          );
        })}
      </svg>
      {brokeLimit && (
        <p className="text-[10px] font-mono text-[#9B2226] tabular-nums -mt-1">
          Escala ampliada · techo de {maxScale}%
        </p>
      )}
    </div>
  );
}

