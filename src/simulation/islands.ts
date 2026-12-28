export type Marine = 'ninguna' | 'baja' | 'alta';
export interface Island {
  name: string; identity: string; marine: Marine;
  places: string[]; // los dos primeros se conocen al llegar; el resto se descubre
  events: string[];
}
const I = (name: string, marine: Marine, identity: string, places: string, events: string): Island =>
  ({ name, marine, identity, places: places.split('|'), events: events.split('|') });

export const ISLANDS: Island[] = [
  I('Loguetown', 'alta', 'ciudad portuaria donde empezó y terminó el Rey de los Piratas', 'Puerto|Mercado|Plaza del patíbulo|Armería antigua|Taberna clandestina', 'subasta de un sable famoso|un viajero busca tripulación|redada en los muelles'),
  I('Reverse Mountain', 'ninguna', 'entrada al Grand Line, mar violento y soledad', 'Faro|Canal de ascenso|Cabo Gemelo|Interior de la ballena|Restos de un naufragio', 'tormenta que daña barcos|el farero pide ayuda|aparece un náufrago'),
  I('Whiskey Peak', 'ninguna', 'pueblo demasiado hospitalario que oculta cazarrecompensas', 'Puerto|Cantina|Cementerio de cactus|Sótano del alcalde|Refugio de agentes', 'fiesta sospechosa|desaparece un marinero|disputa entre cazadores'),
  I('Little Garden', 'ninguna', 'jungla prehistórica con bestias y gigantes', 'Playa|Jungla|Volcán|Campamento de gigantes|Cueva de huesos', 'erupción inminente|estampida de dinosaurios|duelo de honor'),
  I('Drum', 'baja', 'reino nevado famoso por su medicina', 'Aldea|Montañas nevadas|Castillo|Laboratorio oculto|Bosque de cerezos', 'epidemia|avalancha|festival de invierno'),
  I('Alabasta', 'baja', 'reino del desierto con política e historia antigua', 'Nanohana|Desierto|Alubarna|Tumba real|Oasis perdido', 'sequía y protestas|caravana desaparecida|celebración real'),
  I('Jaya', 'ninguna', 'isla sin ley de piratas soñadores y burlones', 'Mock Town|Bar del puerto|Bosque del sur|Casa del explorador|Fondo marino', 'pelea de apuestas|expedición al tesoro|rumor de una isla en el cielo'),
  I('Water 7', 'baja', 'ciudad de canales y carpinteros navales', 'Canales|Astilleros|Estación del tren marino|Barrio de desguace|Archivo secreto', 'llega la Aqua Laguna|carrera de yaras|sabotaje en un astillero'),
  I('Sabaody', 'alta', 'manglar de burbujas, lujo y crimen', 'Manglares turísticos|Parque de diversiones|Taller de revestimiento|Casa de subastas|Bar escondido', 'visita de un noble mundial|reunión de novatos|secuestro'),
  I('Isla Gyojin', 'ninguna', 'reino submarino marcado por viejas heridas con los humanos', 'Coral Hill|Plaza real|Bosque del mar|Distrito gyojin|Barco hundido', 'banquete|tensión racial|profecía de una adivina'),
  I('Dressrosa', 'baja', 'reino de flores, pasión y gladiadores', 'Acacia|Coliseo|Campo de flores|Puerto oculto|Colina de los juguetes', 'torneo|duelo de baile|contrabando'),
  I('Zou', 'ninguna', 'país sobre el lomo de un elefante milenario, hogar de los mink', 'Ciudad Kurau|Bosque de la Ballena|Lomo del elefante|Santuario|Pata trasera', 'lluvia del elefante|festejo mink|llega un intruso'),
  I('Wano', 'ninguna', 'país cerrado de samuráis y tradiciones', 'Kuri|Capital de las Flores|Dojo|Ringo|Onigashima', 'festival del fuego|hambre en una aldea|desafío de espadachines'),
  I('Elbaf', 'ninguna', 'tierra de guerreros gigantes y leyendas', 'Aldea gigante|Bosque colosal|Biblioteca|Mar de raíces|Ruinas solares', 'fiesta de guerreros|bestia suelta|relato prohibido'),
];

export const findIsland = (location: string) => ISLANDS.find((i) => location.toLowerCase().includes(i.name.toLowerCase()));

export function knownPlaces(island: Island, discovered: string[] = []): string[] {
  return island.places.filter((p, i) => i < 2 || discovered.includes(`${island.name}:${p}`));
}

export function islandContext(location: string, year: number, month: number, discovered: string[] = []): string {
  const island = findIsland(location);
  if (!island) return 'Isla sin ficha: dale identidad, lugares y conflicto propios.';
  const event = island.events[(year * 12 + month) % island.events.length];
  return `${island.name}: ${island.identity}. Presencia de la Marina: ${island.marine}. Lugares conocidos: ${knownPlaces(island, discovered).join(', ')}. Acontecimiento local posible: ${event}.`;
}
