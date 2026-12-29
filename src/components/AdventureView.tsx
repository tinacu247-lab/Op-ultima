import { STARTING_NPCS } from '../simulation/world';
import { ISLANDS, findIsland, knownPlaces } from '../simulation/islands';
import { CombatPanel } from './CombatPanel';
import { WantedPosterCard } from './WantedPosterCard';
import { RELIABILITY_LABELS } from '../simulation/newspaper';
import type { CharacterSheet, Chronicle } from '../simulation/types';
import { formatBerries, formatShortDate } from '../simulation/engine';

const UPGRADES: Array<[string, number]> = [
  ['Casco reforzado', 2_000_000], ['Cañones', 1_500_000], ['Cocina', 500_000], ['Enfermería', 800_000],
];
const ROLES = ['Navegante', 'Médico', 'Cocinero', 'Espadachín', 'Francotirador', 'Carpintero', 'Músico', 'Arqueólogo', 'Timonel'];
const card = 'rounded-lg border border-[#E5DCCB] bg-[#FBF8F1] p-5';
const btn = 'px-3 py-1.5 rounded-md bg-[#143652] text-[#FBF8F1] text-xs disabled:opacity-40 cursor-pointer';

interface Props {
  chronicle: Chronicle;
  busy: boolean;
  onUpdate: (next: Chronicle) => void;
  onTravel: (island: string) => void;
  onExplore: (action: string, discovery?: string) => void;
  onOpenNewspaper?: () => void;
  onOpenPosters?: (characterId?: string) => void;
  onOpenMap?: () => void;
}

export function AdventureView({
  chronicle,
  busy,
  onUpdate,
  onTravel,
  onExplore,
  onOpenNewspaper,
  onOpenPosters,
  onOpenMap,
}: Props) {
  const p = chronicle.protagonist;
  const hero = chronicle.characters.find((c) => c.isProtagonist);
  const island = findIsland(p.location);
  const known = island ? knownPlaces(island, chronicle.discovered) : [];
  const hidden = island?.places.find((x) => !known.includes(x));
  const upgrades = chronicle.shipUpgrades ?? [];
  const articles = [...(chronicle.newspaperArticles ?? [])]
    .filter((a) => a.publicationStatus === 'publicado')
    .slice(-4)
    .reverse();
  const crew = chronicle.characters.filter((c) => c.isCrewMember && !c.isProtagonist);
  const bonds = [...(hero?.relationships ?? [])].sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
  const setRole = (member: CharacterSheet, crewRole: string) =>
    onUpdate({ ...chronicle, characters: chronicle.characters.map((c) => (c.id === member.id ? { ...c, crewRole } : c)) });

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {island && (
        <section className={`md:col-span-2 ${card}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
            <h2 className="font-serif text-xl font-semibold">Explorar {island.name}</h2>
            <span className="font-mono text-xs tabular-nums text-[#6E747E]">
              Día {chronicle.worldDirector?.worldDay ?? 1} · Calor {chronicle.worldDirector?.islandHeat ?? 15}/100
            </span>
          </div>
          <p className="text-sm mb-2">{island.identity}</p>
          {chronicle.worldDirector?.lastTickNote && (
            <p className="text-xs text-[#143652] mb-3">{chronicle.worldDirector.lastTickNote}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {known.map((place) => (
              <button key={place} type="button" className={btn} disabled={busy}
                onClick={() => onExplore(`Exploro ${place} en ${island.name}: miro, converso con la gente y busco algo interesante.`)}>
                {place}
              </button>
            ))}
            {hidden && (
              <button type="button" className={btn} disabled={busy}
                onClick={() => onExplore(`Sigo pistas y rumores en ${island.name} hasta dar con un lugar nuevo: ${hidden}.`, `${island.name}:${hidden}`)}>
                Buscar lugar desconocido (???)
              </button>
            )}
          </div>
        </section>
      )}
      <section className={`md:col-span-2 ${card}`}>
        <h2 className="font-serif text-xl font-semibold mb-2">Gente en esta isla</h2>
        {(chronicle.npcs ?? STARTING_NPCS).filter((n) => n.island === island?.name).map((n) => (
          <div key={n.name} className="flex justify-between items-center gap-3 py-1 text-sm">
            <span>{n.name} · {n.kind}, {n.trait}</span>
            <button type="button" className={btn} disabled={busy} onClick={() => onExplore(`Me acerco a ${n.name} y entablo conversación.`)}>Hablar</button>
          </div>
        ))}
        {!(chronicle.npcs ?? STARTING_NPCS).some((n) => n.island === island?.name) && <p className="text-sm">No hay viajeros conocidos acá por ahora.</p>}
      </section>
      <CombatPanel chronicle={chronicle} onUpdate={onUpdate} />
      <section className="space-y-2.5">
        {hero && (
          <div className="max-w-xs mx-auto">
            <WantedPosterCard
              character={hero}
              bountyRecord={chronicle.bountyRecords?.[hero.id]}
              portraits={chronicle.portraits}
              onClick={onOpenPosters ? () => onOpenPosters(hero.id) : undefined}
            />
          </div>
        )}
        {onOpenPosters && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => onOpenPosters(hero?.id)}
              className="text-xs font-medium text-[#143652] hover:underline cursor-pointer"
            >
              Abrir galería de carteles de recompensa →
            </button>
          </div>
        )}
      </section>

      <section className={card}>
        <div className="flex items-baseline justify-between gap-2 border-b-2 border-[#1A1C20] pb-1.5">
          <h2 className="font-serif text-xl font-bold">Diario Económico Mundial</h2>
          {onOpenNewspaper && (
            <button
              type="button"
              onClick={onOpenNewspaper}
              className="text-xs font-medium text-[#143652] hover:underline whitespace-nowrap cursor-pointer"
            >
              Leer edición completa →
            </button>
          )}
        </div>
        {articles.length === 0 && (
          <p className="mt-3 text-sm text-[#565B63]">
            Todavía no hay ediciones publicadas. Abrí el Periódico para avanzar el mundo.
          </p>
        )}
        <div className="divide-y divide-[#E5DCCB]">
          {articles.map((art) => (
            <article key={art.id} className="py-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#7A7265]">
                {RELIABILITY_LABELS[art.reliability]} · {art.region} · {formatShortDate(art.publishedDate)}
              </p>
              <h3 className="font-serif font-semibold text-[#1A1C20] mt-0.5">{art.headline}</h3>
              <p className="text-sm text-[#565B63] mt-0.5 line-clamp-2">{art.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
          <h2 className="font-serif text-xl font-semibold">Mapa del Grand Line</h2>
          {onOpenMap && (
            <button
              type="button"
              onClick={onOpenMap}
              className="text-xs font-medium text-[#143652] hover:underline cursor-pointer"
            >
              Abrir Mapa de calor y oportunidades →
            </button>
          )}
        </div>
        <p className="text-xs mb-3">Estás en: {p.location}</p>
        <div className="flex flex-wrap gap-2">
          {ISLANDS.map(({ name, identity }) => (
            <button key={name} type="button" className={btn} title={identity} disabled={busy} onClick={() => onTravel(name)}>
              {chronicle.timeline.some((t) => `${t.title} ${t.summary}`.includes(name)) ? '✓ ' : ''}{name}
            </button>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="font-serif text-xl font-semibold">Barco: {p.shipName}</h2>
        <p className="text-xs mb-3">Tenés {formatBerries(p.berries)}</p>
        {UPGRADES.map(([name, cost]) => (
          <div key={name} className="flex justify-between items-center py-1 text-sm">
            <span>{name} · {formatBerries(cost)}</span>
            <button
              type="button"
              className={btn}
              disabled={busy || upgrades.includes(name) || p.berries < cost}
              onClick={() => onUpdate({ ...chronicle, shipUpgrades: [...upgrades, name], protagonist: { ...p, berries: p.berries - cost } })}
            >
              {upgrades.includes(name) ? 'Instalado' : 'Comprar'}
            </button>
          </div>
        ))}
      </section>

      <section className={card}>
        <h2 className="font-serif text-xl font-semibold mb-2">Roles de la tripulación</h2>
        {crew.length === 0 && <p className="text-sm">Todavía no tenés nakamas.</p>}
        {crew.map((c) => (
          <label key={c.id} className="flex justify-between py-1 text-sm">
            {c.name}
            <select value={c.crewRole ?? ''} disabled={busy} onChange={(e) => setRole(c, e.target.value)}>
              <option value="">Sin rol</option>
              {c.crewRole && !ROLES.includes(c.crewRole) && <option>{c.crewRole}</option>}
              {ROLES.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
        ))}
      </section>

      <section className={card}>
        <h2 className="font-serif text-xl font-semibold mb-2">Amigos y enemigos</h2>
        {bonds.length === 0 && <p className="text-sm">Todavía no tenés vínculos.</p>}
        {bonds.map((r) => (
          <div key={r.targetId} className="flex justify-between py-1 text-sm">
            <span>{r.targetName} · {r.label}</span>
            <strong className={r.score >= 30 ? 'text-green-800' : r.score <= -30 ? 'text-[#9B2226]' : ''}>
              {r.score >= 30 ? 'Amigo' : r.score <= -30 ? 'Enemigo' : 'Neutral'} ({r.score})
            </strong>
          </div>
        ))}
      </section>
    </div>
  );
}
