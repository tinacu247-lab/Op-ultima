import newsCooBanner from '../assets/images/news_coo_banner_1798474329763.jpg';
import portraitLuffy from '../assets/images/portrait_luffy_1798474331673.jpg';
import portraitAce from '../assets/images/portrait_ace_1798474331159.jpg';
import portraitShanks from '../assets/images/portrait_shanks_1798474331076.jpg';
import portraitKaido from '../assets/images/portrait_kaido_1798474331459.jpg';
import portraitBlackbeard from '../assets/images/portrait_blackbeard_1798474332152.jpg';
import type { CharacterSheet, PortraitAsset, PortraitVisualSpec } from '../simulation/types';

export const NEWS_COO_BANNER = newsCooBanner;

interface StaticEntry {
  match: (char: Pick<CharacterSheet, 'id' | 'name'>) => boolean;
  url: string;
  label: string;
}

const STATIC_PORTRAITS: StaticEntry[] = [
  { match: (c) => c.id === 'canon-luffy' || /\bluffy\b/i.test(c.name), url: portraitLuffy, label: 'Retrato oficial de archivo' },
  { match: (c) => c.id === 'canon-ace' || /\bportgas d\. ace\b|\bace\b/i.test(c.name), url: portraitAce, label: 'Retrato oficial de archivo' },
  { match: (c) => c.id === 'canon-shanks' || /\bshanks\b/i.test(c.name), url: portraitShanks, label: 'Retrato oficial de archivo' },
  { match: (c) => c.id === 'canon-kaido' || /\bkaido\b/i.test(c.name), url: portraitKaido, label: 'Retrato oficial de archivo' },
  { match: (c) => c.id === 'canon-blackbeard' || /barbanegra|\bteach\b/i.test(c.name), url: portraitBlackbeard, label: 'Retrato oficial de archivo' },
];

export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededPick<T>(seed: number, offset: number, list: readonly T[]): T {
  const idx = Math.abs(Math.imul(seed ^ (offset * 2654435761), 1597334677)) % list.length;
  return list[idx];
}

export function buildDeterministicPortraitSpec(
  char: Pick<
    CharacterSheet,
    'id' | 'name' | 'role' | 'occupation' | 'discipline' | 'devilFruitName' | 'devilFruitType' | 'isYonko' | 'isCrewMember'
  >,
): PortraitVisualSpec {
  const seed = hashSeed(`${char.id}:${char.name}`);
  const lower = `${char.name} ${char.occupation ?? ''} ${char.discipline ?? ''} ${char.devilFruitName ?? ''}`.toLowerCase();

  let archetype: PortraitVisualSpec['archetype'] = 'pirata';
  if (char.isYonko) archetype = 'emperador';
  else if (char.role === 'Marina / Gobierno' || /marine|vicealmirante|almirante/.test(lower)) archetype = 'marine';
  else if (/revolucionari|dragon|sabo/.test(lower)) archetype = 'revolucionario';
  else if (/espadach|zoro|mihawk|kuro|katana/.test(lower)) archetype = 'espadachin';
  else if (/médic|medico|doctor|law/.test(lower)) archetype = 'medico';
  else if (/navegant|nami|cartógraf/.test(lower)) archetype = 'navegante';
  else if (/cazarrecompens/.test(lower)) archetype = 'cazarrecompensas';
  else if (char.isCrewMember) archetype = 'capitan';

  // Characteristic presets for recognizable canon silhouettes without static photos
  if (/zoro/.test(lower)) {
    return {
      seed,
      archetype: 'espadachin',
      hairStyle: 'corto',
      hairColor: '#3E6B47',
      skinTone: '#E0B48C',
      eyeStyle: 'fiero',
      expression: 'serio',
      hat: 'ninguno',
      hatColor: '#2D4A34',
      scar: 'ojo',
      facialHair: 'ninguno',
      accessory: 'pendientes',
      coatStyle: 'kimono',
      coatColor: '#2C4A38',
      aura: 'haki',
      bgTone: 'marino',
    };
  }
  if (/nami/.test(lower)) {
    return {
      seed,
      archetype: 'navegante',
      hairStyle: 'ondulado',
      hairColor: '#C96A29',
      skinTone: '#E6BEA0',
      eyeStyle: 'astuto',
      expression: 'sonrisa',
      hat: 'ninguno',
      hatColor: '#B88940',
      scar: 'ninguna',
      facialHair: 'ninguno',
      accessory: 'pendientes',
      coatStyle: 'chaleco',
      coatColor: '#1E4A6B',
      aura: 'relampago',
      bgTone: 'ambar',
    };
  }
  if (/sanji/.test(lower)) {
    return {
      seed,
      archetype: 'capitan',
      hairStyle: 'largo',
      hairColor: '#C8A33F',
      skinTone: '#E5BD9B',
      eyeStyle: 'sereno',
      expression: 'burla',
      hat: 'ninguno',
      hatColor: '#222222',
      scar: 'ninguna',
      facialHair: 'perilla',
      accessory: 'ninguno',
      coatStyle: 'abrigo_capitan',
      coatColor: '#1D222B',
      aura: 'fuego',
      bgTone: 'brasa',
    };
  }
  if (/barbablanca|newgate/.test(lower)) {
    return {
      seed,
      archetype: 'emperador',
      hairStyle: 'rapado',
      hairColor: '#E5E0D5',
      skinTone: '#D6A47E',
      eyeStyle: 'intenso',
      expression: 'desafiante',
      hat: 'bandana',
      hatColor: '#1D1D1D',
      scar: 'ceja',
      facialHair: 'bigote',
      accessory: 'cicatriz_pecho',
      coatStyle: 'capa',
      coatColor: '#F3EFE4',
      aura: 'haki',
      bgTone: 'tormenta',
    };
  }
  if (/big mom|linlin/.test(lower)) {
    return {
      seed,
      archetype: 'emperador',
      hairStyle: 'ondulado',
      hairColor: '#C96B8C',
      skinTone: '#E6B8A2',
      eyeStyle: 'fiero',
      expression: 'burla',
      hat: 'tricornio',
      hatColor: '#3A1E2B',
      scar: 'ninguna',
      facialHair: 'ninguno',
      accessory: 'pendientes',
      coatStyle: 'capa',
      coatColor: '#9E3356',
      aura: 'fuego',
      bgTone: 'carmesi',
    };
  }
  if (/mihawk/.test(lower)) {
    return {
      seed,
      archetype: 'espadachin',
      hairStyle: 'corto',
      hairColor: '#1C1B1A',
      skinTone: '#DFB695',
      eyeStyle: 'intenso',
      expression: 'serio',
      hat: 'vaquero',
      hatColor: '#1E1A18',
      scar: 'ninguna',
      facialHair: 'perilla',
      accessory: 'collar',
      coatStyle: 'abrigo_capitan',
      coatColor: '#5B1B20',
      aura: 'haki',
      bgTone: 'carmesi',
    };
  }
  if (/garp/.test(lower)) {
    return {
      seed,
      archetype: 'marine',
      hairStyle: 'corto',
      hairColor: '#CFCAC0',
      skinTone: '#D49E78',
      eyeStyle: 'fiero',
      expression: 'sonrisa',
      hat: 'ninguno',
      hatColor: '#1A304A',
      scar: 'ojo',
      facialHair: 'barba',
      accessory: 'ninguno',
      coatStyle: 'uniforme_marine',
      coatColor: '#EDE7DA',
      aura: 'haki',
      bgTone: 'marino',
    };
  }
  if (/sabo/.test(lower)) {
    return {
      seed,
      archetype: 'revolucionario',
      hairStyle: 'ondulado',
      hairColor: '#C99F3D',
      skinTone: '#E6BD99',
      eyeStyle: 'sereno',
      expression: 'sonrisa',
      hat: 'tricornio',
      hatColor: '#1F1E22',
      scar: 'ojo',
      facialHair: 'ninguno',
      accessory: 'gafas',
      coatStyle: 'gabardina',
      coatColor: '#1C3550',
      aura: 'fuego',
      bgTone: 'brasa',
    };
  }
  if (/dragon/.test(lower)) {
    return {
      seed,
      archetype: 'revolucionario',
      hairStyle: 'puntas',
      hairColor: '#1B1A19',
      skinTone: '#D4A17C',
      eyeStyle: 'intenso',
      expression: 'serio',
      hat: 'capucha',
      hatColor: '#23402E',
      scar: 'mejilla',
      facialHair: 'ninguno',
      accessory: 'ninguno',
      coatStyle: 'capa',
      coatColor: '#23402E',
      aura: 'viento',
      bgTone: 'tormenta',
    };
  }
  if (/law/.test(lower)) {
    return {
      seed,
      archetype: 'medico',
      hairStyle: 'despeinado',
      hairColor: '#1A1C20',
      skinTone: '#DFB694',
      eyeStyle: 'cansado',
      expression: 'desafiante',
      hat: 'bandana',
      hatColor: '#EAE4D8',
      scar: 'ninguna',
      facialHair: 'perilla',
      accessory: 'pendientes',
      coatStyle: 'gabardina',
      coatColor: '#1D2228',
      aura: 'hielo',
      bgTone: 'marino',
    };
  }
  if (/hancock/.test(lower)) {
    return {
      seed,
      archetype: 'capitan',
      hairStyle: 'largo',
      hairColor: '#1A181B',
      skinTone: '#EAC3A8',
      eyeStyle: 'astuto',
      expression: 'burla',
      hat: 'ninguno',
      hatColor: '#8B2635',
      scar: 'ninguna',
      facialHair: 'ninguno',
      accessory: 'pendientes',
      coatStyle: 'kimono',
      coatColor: '#8B2635',
      aura: 'haki',
      bgTone: 'carmesi',
    };
  }

  // Seeded procedural diversity for protagonist & original characters
  const hairColors = ['#1E1B18', '#3B281E', '#6B3E26', '#A66E38', '#C9A145', '#23394D', '#7A2424', '#C4BFB5'] as const;
  const skinTones = ['#EBC4A6', '#DFB08A', '#CF9972', '#BA7F58', '#8F5E3F'] as const;
  const coatColors = ['#1A3550', '#6E2626', '#2B3E31', '#222429', '#5A4326', '#462C42', '#D8CEBA'] as const;
  const hatColors = ['#1E1B18', '#C89E52', '#17324D', '#6E2424', '#3D352B'] as const;

  let aura: PortraitVisualSpec['aura'] = 'ninguna';
  if (/fuego|mera|llama|magma|ceniza/.test(lower)) aura = 'fuego';
  else if (/rayo|relámpago|goro|trueno/.test(lower)) aura = 'relampago';
  else if (/oscur|sombra|yami/.test(lower)) aura = 'oscuridad';
  else if (/hielo|nieve|hie/.test(lower)) aura = 'hielo';
  else if (/viento|aire|tormenta/.test(lower)) aura = 'viento';
  else if (/humo|moku|niebla/.test(lower)) aura = 'humo';
  else if (/agua|mar|marea/.test(lower)) aura = 'mar';
  else if (char.isYonko || (char.devilFruitName && char.devilFruitType !== 'Ninguna')) aura = 'haki';

  const hatOptions: readonly PortraitVisualSpec['hat'][] =
    archetype === 'marine'
      ? ['gorra_marine', 'ninguno']
      : archetype === 'emperador'
        ? ['tricornio', 'corona', 'ninguno', 'bandana']
        : ['ninguno', 'ninguno', 'bandana', 'tricornio', 'vaquero', 'capucha'];

  const coatOptions: readonly PortraitVisualSpec['coatStyle'][] =
    archetype === 'marine'
      ? ['uniforme_marine']
      : archetype === 'espadachin'
        ? ['kimono', 'gabardina', 'capa']
        : ['abrigo_capitan', 'chaleco', 'capa', 'gabardina', 'tunica'];

  return {
    seed,
    archetype,
    hairStyle: seededPick(seed, 1, ['despeinado', 'corto', 'largo', 'puntas', 'coleta', 'ondulado', 'rapado'] as const),
    hairColor: seededPick(seed, 2, hairColors),
    skinTone: seededPick(seed, 3, skinTones),
    eyeStyle: seededPick(seed, 4, ['fiero', 'sereno', 'sonriente', 'astuto', 'intenso'] as const),
    expression: seededPick(seed, 5, ['sonrisa', 'serio', 'desafiante', 'calma', 'burla'] as const),
    hat: seededPick(seed, 6, hatOptions),
    hatColor: seededPick(seed, 7, hatColors),
    scar: seededPick(seed, 8, ['ninguna', 'ninguna', 'ojo', 'mejilla', 'ceja', 'cruz'] as const),
    facialHair: seededPick(seed, 9, ['ninguno', 'ninguno', 'ninguno', 'barba', 'perilla', 'bigote'] as const),
    accessory: seededPick(seed, 10, ['ninguno', 'ninguno', 'parche', 'gafas', 'pendientes', 'collar'] as const),
    coatStyle: seededPick(seed, 11, coatOptions),
    coatColor: archetype === 'marine' ? '#EDE7DA' : seededPick(seed, 12, coatColors),
    aura,
    bgTone: seededPick(seed, 13, ['sepia', 'marino', 'tormenta', 'brasa', 'carmesi', 'ambar'] as const),
  };
}

/**
 * Resolves the authoritative portrait for a character WITHOUT regenerating on open.
 * Priority:
 * 1. Explicit asset saved in chronicle.portraits[characterId] (uploaded / AI svg_spec / static).
 * 2. Official static generated illustration for featured canon characters.
 * 3. Deterministic bespoke SVG spec tailored to the character's identity.
 */
export function resolvePortraitAsset(
  char: Pick<
    CharacterSheet,
    'id' | 'name' | 'role' | 'occupation' | 'discipline' | 'devilFruitName' | 'devilFruitType' | 'isYonko' | 'isCrewMember'
  >,
  portraits: Record<string, PortraitAsset> | undefined,
): PortraitAsset {
  const saved = portraits?.[char.id];
  if (saved) {
    if (saved.kind === 'uploaded' && saved.imageUrl) return saved;
    if (saved.kind === 'svg_spec' && saved.spec) return saved;
    if (saved.kind === 'static' && saved.imageUrl) return saved;
  }

  const staticHit = STATIC_PORTRAITS.find((entry) => entry.match(char));
  if (staticHit) {
    return {
      characterId: char.id,
      kind: 'static',
      imageUrl: staticHit.url,
      sourceLabel: staticHit.label,
      alt: `Retrato de ${char.name}`,
      generatedAt: 'archivo',
      revision: 1,
    };
  }

  return {
    characterId: char.id,
    kind: 'svg_spec',
    spec: buildDeterministicPortraitSpec(char),
    sourceLabel: 'Ilustración de cartel',
    alt: `Retrato ilustrado de ${char.name}`,
    generatedAt: 'local',
    revision: 1,
  };
}

/**
 * Compresses a user-selected image file into a compact JPEG data URL (~240x300)
 * so custom portraits persist safely inside localStorage without blowing quota.
 */
export function compressUploadedPortrait(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = () => {
        const targetW = 240;
        const targetH = 300;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen en este navegador.'));
          return;
        }
        // Center-crop cover
        const scale = Math.max(targetW / img.width, targetH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const offsetX = (targetW - drawW) / 2;
        const offsetY = (targetH - drawH) / 2;
        ctx.fillStyle = '#E6D6B3';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        resolve(canvas.toDataURL('image/jpeg', 0.74));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
