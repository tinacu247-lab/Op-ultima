import type {
  CharacterSheet,
  Chronicle,
  RomanceMilestone,
  RomanceStage,
  RomanceState,
  RomanceVignette,
} from './types';
import { calculateAge } from './engine';

export const ROMANCE_STAGE_LABELS: Record<RomanceStage, string> = {
  ninguno: 'Sin romance',
  atraccion: 'Atracción',
  confianza: 'Confianza íntima',
  noviazgo: 'Noviazgo',
  pareja: 'Pareja consolidada',
  matrimonio: 'Compromiso / Matrimonio',
  complicado: 'Complicado',
};

export type RomanceActionKind = 'cita' | 'confesion' | 'beso' | 'intimidad' | 'promesa';

function makeMilestoneId(): string {
  return `rom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

function stageFromScore(score: number): RomanceStage {
  if (score >= 92) return 'matrimonio';
  if (score >= 72) return 'pareja';
  if (score >= 52) return 'noviazgo';
  if (score >= 30) return 'confianza';
  if (score >= 12) return 'atraccion';
  return 'ninguno';
}

export function isAdultCharacter(char: CharacterSheet, chronicle: Chronicle): boolean {
  const age = calculateAge(
    char.birthYear,
    char.birthMonth,
    chronicle.currentDate.year,
    chronicle.currentDate.month,
  );
  return age >= 18;
}

function emptyRomance(): RomanceState {
  return {
    stage: 'ninguno',
    score: 0,
    chemistryNote: 'Todavía no ha surgido tensión romántica.',
    kissesCount: 0,
    intimateMomentsCount: 0,
    history: [],
  };
}

interface PersonaSceneCopy {
  title: string;
  paragraphs: string[];
  chem: string;
  note: string;
}

type PersonaBuilder = (heroName: string, location: string, target: CharacterSheet) => Record<RomanceActionKind, PersonaSceneCopy>;

/**
 * Perfiles con voz propia para evitar diálogos y escenas genéricas.
 * Las escenas íntimas mantienen un tono maduro, cercano y con personalidad
 * real del personaje (elegancia y fundido a negro, nunca contenido explícito).
 */
const NAMED_PERSONAS: Record<string, PersonaBuilder> = {
  robin: (heroName, location) => ({
    cita: {
      title: 'Café amargo, mapas antiguos y humor negro',
      paragraphs: [
        `Nico Robin te cita lejos del bullicio de ${location}, en una terraza silenciosa donde el viento trae olor a sal y papel viejo. Sobre la mesa hay dos tazas de café negro y una carta náutica llena de anotaciones de su puño y letra.`,
        `«Curioso», murmura sin apartar los ojos de tu cara, apoyando el mentón en la palma de la mano. «Normalmente la gente teme quedarse a solas conmigo por si saco un comentario sobre naufragios o huesos antiguos. Contigo, en cambio, parece que la calma dura demasiado poco.»`,
        `Cuando te ríes, su sonrisa se suaviza de un modo que casi nunca deja ver frente a la tripulación. A mitad de la charla, una mano adicional brota discretamente cerca de tu muñeca solo para dejarte una pequeña flor seca doblada en un pergamino.`,
      ],
      chem: 'Entre ironía serena y complicidad silenciosa, Robin disfruta bajar la guardia contigo.',
      note: `Velada a solas con Nico Robin entre cartas náuticas, café y su característico humor en ${location}.`,
    },
    confesion: {
      title: 'Lo que los libros no se atreven a nombrar',
      paragraphs: [
        `Robin cierra despacio el tomo que llevaba bajo el brazo y te escucha sin interrumpirte una sola vez. La brisa le mueve los mechones oscuros sobre el hombro mientras sus ojos azules analizan cada palabra con esa serenidad suya tan desarmante.`,
        `«Me pasé años aprendiendo a no prometer futuros», responde con voz grave y cálida, acercándose medio paso. «Fui prudente hasta el cansancio. Pero contigo ocurre algo imperdonable: me haces imaginar qué se siente quedarse.»`,
        `Sus dedos rozan los tuyos con firmeza deliberada, sin prisas ni dramatismos, como quien sella una traducción que nadie más en el mundo sabría leer.`,
      ],
      chem: 'Robin aceptó tu franqueza con una ternura serena y consciente de lo que arriesgan.',
      note: `Declaración sincera con Nico Robin; ella correspondió bajando su coraza de siempre.`,
    },
    beso: {
      title: 'Dos segundos fuera de la historia',
      paragraphs: [
        `El murmullo del mar llega apagado al pasillo exterior. Robin inclina ligeramente la cabeza, divertidamente tranquila, hasta que la distancia entre ambos desaparece por completo.`,
        `«¿Sabes? Un arqueólogo diría que es imprudente cruzar ciertas fronteras de noche», susurra rozando tus labios antes de sonreír contra tu boca. «Por suerte hoy no estoy trabajando.»`,
        `El beso empieza pausado, seguro y elegante —muy suyo— antes de volverse más profundo cuando ella entrelaza sus dedos en tu nuca y se permite perder la compostura por primera vez en toda la travesía.`,
      ],
      chem: 'Calma peligrosa y deseo contenido: Robin ya no esconde cómo te busca.',
      note: 'Primer beso lento, seguro e inolvidable con Nico Robin.',
    },
    intimidad: {
      title: 'A puerta cerrada con la arqueóloga',
      paragraphs: [
        `En su camarote iluminado apenas por una lámpara de aceite, los libros quedan apartados en el suelo y el reloj deja de importar. Robin cierra el pestillo con un gesto tranquilo y se gira hacia ti con esa mezcla suya de elegancia imperturbable y picardía en voz baja.`,
        `«Siempre he preferido ir al ritmo justo», bromea suavemente mientras te quita la capa y te obliga a sentarte a su lado sin dejarte apresurarte. «No pienso darte una escena aburrida después de todo lo que sobrevivimos, ${heroName}.»`,
        `Lo que sigue es solo para ustedes: risas contenidas, susurros provocadores junto al oído, la confianza absoluta de quien por fin no necesita huir de nadie y la calidez de dos cuerpos que se conocen sin máscaras hasta que la lámpara se extingue. Al amanecer, despiertas con su brazo apoyado sobre tu pecho y una sonrisa satisfecha en su rostro mientras vuelve a leer como si no hubiera dormido nada.`,
      ],
      chem: 'Confianza íntima absoluta: fuera es serenidad y misterio; a solas contigo, es cálida, ingeniosa y profundamente entregada.',
      note: `Noche íntima con Nico Robin: complicidad, humor en voz baja y entrega sin máscaras en su camarote.`,
    },
    promesa: {
      title: 'El único nombre que no quiero olvidar',
      paragraphs: [
        `Robin toma tus dos manos entre las suyas y las sostiene con fuerza silenciosa. «Toda mi vida busqué la verdad en piedras de hace siglos», dice con los ojos brillantes. «Qué ironía haber encontrado mi verdadero hogar en una persona que ni siquiera está quieta en el mapa.»`,
        `No hay juramentos ruidosos: solo una promesa firme, adulta y compartida bajo las estrellas de que volverán a elegirse puerto tras puerto.`,
      ],
      chem: 'Un pacto sereno e inquebrantable de compañeros de vida.',
      note: 'Promesa de vida compartida con Nico Robin bajo el cielo nocturno.',
    },
  }),
  hancock: (heroName, location) => ({
    cita: {
      title: 'Una audiencia privada con la Emperatriz',
      paragraphs: [
        `Boa Hancock insiste en que nadie en ${location} es digno de compartir mesa contigo salvo ella. Se sienta erguida, con porte imperial, aunque sus mejillas la delatan apenas le dedicas un cumplido directo.`,
        `«No te acostumbres a verme así», advierte inclinando la barbilla hacia arriba mientras te acerca la mejor copa. «Solo a ti te concedo el privilegio de hablarme sin bajar la mirada.»`,
      ],
      chem: 'Orgullo imperial por fuera, devoción ardiente e impulsiva por dentro.',
      note: `Velada privada con Boa Hancock llena de porte real y sonrojos contenidos en ${location}.`,
    },
    confesion: {
      title: 'El orgullo que se rinde',
      paragraphs: [
        `Al oírte hablar con honestidad, Hancock pierde su pose por un segundo y se lleva la mano al pecho. «Eres terriblemente peligroso, ${heroName}... Me haces olvidar que se supone que debo dominar la conversación.»`,
        `Se acerca con intensidad regia y murmura que nunca imaginó entregar su lealtad así, sin condiciones.`,
      ],
      chem: 'Su coraza de Emperatriz se disuelve por completo ante tu franqueza.',
      note: 'Confesión correspondida por Boa Hancock.',
    },
    beso: {
      title: 'Un decreto sin apelación',
      paragraphs: [
        `Hancock toma el cuello de tu camisa como si fuera un asunto de Estado, vacila una fracción de segundo con el rostro encendido y luego te besa con decisión feroz y apasionada.`,
        `Al separarse, apoya la frente en la tuya intentando recuperar el aliento y el orgullo al mismo tiempo.`,
      ],
      chem: 'Intensa, posesiva y sorprendentemente tierna cuando se siente a salvo.',
      note: 'Beso apasionado y decisivo con Boa Hancock.',
    },
    intimidad: {
      title: 'La Emperatriz sin corona',
      paragraphs: [
        `Detrás de las cortinas de seda del camarote, Hancock deja caer la altivez frente al mundo y solo queda su forma franca, apasionada y casi nerviosamente dedicada de quererte.`,
        `«Mírame solo a mí esta noche», susurra en tono imperativo que se quiebra en una risa suave cuando le respondes al oído. La velada transcurre entre intensidad sincera, caricias que no admiten distancias y una calma cálida que la deja dormida sobre tu hombro cuando despunta el alba.`,
      ],
      chem: 'Entrega apasionada y lealtad total cuando el mundo se queda afuera.',
      note: 'Noche íntima llena de intensidad y ternura sin armaduras con Boa Hancock.',
    },
    promesa: {
      title: 'Corona compartida',
      paragraphs: [
        `«Si alguna vez te apartas de mi lado, cruzaré todos los mares para traerte de vuelta», promete Boa Hancock con una mezcla de amenaza elegante y ternura absoluta.`,
      ],
      chem: 'Compromiso feroz e indestructible.',
      note: 'Promesa de vida con Boa Hancock.',
    },
  }),
  nami: (heroName, location) => ({
    cita: {
      title: 'Sin cuentas, solo viento y vino',
      paragraphs: [
        `Nami te cobra en broma «una tasa portuaria de conversación» por llevarla a cenar en ${location}, pero guarda la libreta a los cinco minutos y ya no la vuelve a abrir en toda la noche.`,
        `Entre risas y chismes de la tripulación, apoya el codo en la mesa y te mira con una calidez mucho menos calculada de lo que pretende mostrar.`,
      ],
      chem: 'Pícara, despierta y con un afecto genuino que se le escapa entre bromas.',
      note: `Cena relajada con Nami entre risas y complicidad en ${location}.`,
    },
    confesion: {
      title: 'Lo que no se compra con Berries',
      paragraphs: [
        `Nami te mira incrédula primero y luego exhala una risa suave, negando con la cabeza. «Eres el único tonto capaz de hacerme perder el hilo de mis planes... y aun así quiero que te quedes.»`,
      ],
      chem: 'Sorprendida y feliz de bajar la guardia contigo.',
      note: 'Confesión sincera correspondida por Nami.',
    },
    beso: {
      title: 'La mejor brújula',
      paragraphs: [
        `Te tira del brazo con una sonrisa traviesa y te roba un beso rápido que enseguida convierte en uno largo y cálido. «Eso no entra en las deudas del barco», susurra.`,
      ],
      chem: 'Chispa juguetona y ternura directa.',
      note: 'Beso juguetón y cálido con Nami.',
    },
    intimidad: {
      title: 'Tormenta calma en el camarote',
      paragraphs: [
        `Lejos de los mapas y los gritos de cubierta, Nami demuestra la misma energía viva y segura de siempre, combinada con bromas en voz baja cuando nota cómo la miras.`,
        `No hay silencios incómodos: solo cercanía real, risas contra la almohada y el abrigo de dos personas que confían la una en la otra antes de que las luces se apaguen. Al amanecer te despierta robándose tu manta con total descaro.`,
      ],
      chem: 'Vívida, cómplice y cálida detrás de puertas cerradas.',
      note: 'Noche íntima cercana, divertida y afectuosa con Nami.',
    },
    promesa: {
      title: 'El mapa que dibujamos juntos',
      paragraphs: [
        `«Pienso dibujar el mapa del mundo entero... y asegurarte un lugar fijo en el centro», promete Nami apretando tu mano.`,
      ],
      chem: 'Compañeros de viaje inseparables.',
      note: 'Promesa de vida con Nami.',
    },
  }),
};

function buildGenericPersona(
  heroName: string,
  location: string,
  target: CharacterSheet,
): Record<RomanceActionKind, PersonaSceneCopy> {
  const trait = target.psychology?.temperament || target.crewProfile?.personality || 'sereno y decidido';
  const trade = target.crewRole || target.occupation || target.discipline || 'viajero de los mares';
  const firstName = target.name.split(' ')[0];

  return {
    cita: {
      title: `Velada en ${location}`,
      paragraphs: [
        `Compartes una noche tranquila con ${target.name} lejos del bullicio de ${location}. Su carácter (${trait}) le da un ritmo propio a la charla: hablan de sus rutas, de viejos miedos y de lo que ambos buscan en el horizonte.`,
        `Antes de regresar, ${firstName} se despide con una mirada sostenida que deja claro que la distancia entre ustedes ya cambió.`,
      ],
      chem: `Una complicidad natural empieza a crecer acorde al carácter ${trait} de ${target.name}.`,
      note: `Velada a solas con ${target.name} en ${location}.`,
    },
    confesion: {
      title: 'Palabras sin rodeos',
      paragraphs: [
        `Con honestidad directa, le dices a ${target.name} lo que sientes. ${firstName} responde fiel a su naturaleza (${trait}), tomando un respiro antes de acercarse con emoción genuina.`,
        `«Me alegra que no te lo guardaras, ${heroName}. Yo también llevaba tiempo sintiéndolo.»`,
      ],
      chem: `${target.name} correspondió a tu franqueza con emoción sincera.`,
      note: `Expresaste tus sentimientos a ${target.name} y fueron correspondidos.`,
    },
    beso: {
      title: 'Un instante compartido',
      paragraphs: [
        `Bajo el murmullo de la marea, ${target.name} reduce la distancia con un gesto muy propio de quien vive como ${trade}. El beso es cálido, pausado y correspondido, sellando la tensión acumulada entre ambos.`,
      ],
      chem: `La atracción entre ambos ya es evidente y mutua.`,
      note: `Compartieron un beso lento y correspondido con ${target.name}.`,
    },
    intimidad: {
      title: `A puerta cerrada con ${firstName}`,
      paragraphs: [
        `Cuando la puerta del camarote se cierra, el peso de los mares queda afuera. ${target.name} mantiene su personalidad (${trait}) incluso en la intimidad: entre palabras en voz baja, humor sincero y gestos seguros, ambos comparten una noche cercana y de confianza mutua.`,
        `Las luces se atenúan con naturalidad mientras el silencio nocturno los envuelve. Al amanecer, la calma entre ustedes se siente más firme que nunca.`,
      ],
      chem: `Un lazo íntimo y profundo fiel al carácter de ${target.name}.`,
      note: `Pasaron la noche juntos en intimidad y confianza mutua con ${target.name}.`,
    },
    promesa: {
      title: 'Rumbo compartido',
      paragraphs: [
        `${target.name} sella contigo una promesa de permanecer juntos más allá de las tormentas del Gran Azul, hablando con la convicción tranquila de quien ya eligió su hogar.`,
      ],
      chem: `Compañeros de vida unidos por una promesa sincera.`,
      note: `Se prometieron permanecer juntos pase lo que pase en el Gran Azul.`,
    },
  };
}

function getPersonaCopy(
  heroName: string,
  location: string,
  target: CharacterSheet,
  action: RomanceActionKind,
): PersonaSceneCopy {
  const lower = target.name.toLowerCase();
  const matchedKey = Object.keys(NAMED_PERSONAS).find((k) => lower.includes(k));
  const builder = matchedKey ? NAMED_PERSONAS[matchedKey] : buildGenericPersona;
  return builder(heroName, location, target)[action];
}

/**
 * Avanza de manera orgánica, madura, personalizada y consensuada una relación sentimental
 * entre el protagonista y otro personaje adulto (nunca explícito/gráfico; intimidad
 * narrada con voz propia del personaje y fundido a negro elegante).
 */
export function performRomanceAction(
  chronicle: Chronicle,
  targetId: string,
  action: RomanceActionKind,
): { chronicle: Chronicle; message: string; ok: boolean; vignette?: RomanceVignette } {
  const hero = chronicle.characters.find((c) => c.isProtagonist);
  const target = chronicle.characters.find((c) => c.id === targetId);
  if (!hero || !target || target.isProtagonist) {
    return { chronicle, ok: false, message: 'Personaje no válido.' };
  }
  if (target.status === 'Fallecido' || target.status === 'Capturado') {
    return { chronicle, ok: false, message: `${target.name} no está disponible ahora mismo.` };
  }
  if (!isAdultCharacter(hero, chronicle) || !isAdultCharacter(target, chronicle)) {
    return {
      chronicle,
      ok: false,
      message: 'Las interacciones románticas solo están disponibles entre personajes adultos.',
    };
  }

  const prev = target.romance ?? emptyRomance();
  const dateLabel = `Año ${chronicle.currentDate.year} · Mes ${chronicle.currentDate.month}`;

  if (action === 'beso' && prev.score < 22) {
    return {
      chronicle,
      ok: false,
      message: `${target.name} retrocede suavemente con una sonrisa serena: todavía hace falta construir más confianza antes de dar ese paso.`,
    };
  }
  if (action === 'intimidad' && prev.score < 48) {
    return {
      chronicle,
      ok: false,
      message: `${target.name} prefiere ir más despacio y compartir más tiempo antes de pasar la noche juntos.`,
    };
  }
  if (action === 'promesa' && prev.score < 68) {
    return {
      chronicle,
      ok: false,
      message: 'Aún es pronto para una promesa de vida; sigan compartiendo camino primero.',
    };
  }

  const scoreByAction: Record<RomanceActionKind, number> = {
    cita: 14,
    confesion: 18,
    beso: 16,
    intimidad: 20,
    promesa: 18,
  };
  const scoreGain = scoreByAction[action];
  const copy = getPersonaCopy(hero.name, chronicle.protagonist.location, target, action);
  const kisses = prev.kissesCount + (action === 'beso' ? 1 : 0);
  const intimate = prev.intimateMomentsCount + (action === 'intimidad' ? 1 : 0);

  const nextScore = Math.min(100, prev.score + scoreGain);
  const nextStage = stageFromScore(nextScore);
  const milestone: RomanceMilestone = {
    id: makeMilestoneId(),
    dateLabel,
    kind: action,
    note: copy.note,
  };
  const vignette: RomanceVignette = {
    title: copy.title,
    paragraphs: copy.paragraphs,
    dateLabel,
    kind: action,
  };

  const nextRomance: RomanceState = {
    stage: nextStage,
    score: nextScore,
    chemistryNote: copy.chem,
    kissesCount: kisses,
    intimateMomentsCount: intimate,
    history: [...prev.history, milestone].slice(-18),
    lastVignette: vignette,
  };

  const nextChars = chronicle.characters.map((ch) => {
    if (ch.id === target.id) {
      const nextCrewProf = ch.crewProfile
        ? { ...ch.crewProfile, morale: Math.min(100, ch.crewProfile.morale + 10) }
        : ch.crewProfile;
      return {
        ...ch,
        romance: nextRomance,
        crewProfile: nextCrewProf,
        memories: [
          ...(ch.memories ?? []),
          { id: `mem-${milestone.id}-t`, dateLabel, kind: 'promesa' as const, note: copy.note },
        ].slice(-25),
      };
    }
    if (ch.isProtagonist) {
      const existingRel = ch.relationships.find((r) => r.targetId === target.id);
      const relScore = Math.min(100, Math.max(nextScore, (existingRel?.score ?? 0) + Math.round(scoreGain * 0.8)));
      const nextRels = existingRel
        ? ch.relationships.map((r) =>
            r.targetId === target.id
              ? {
                  ...r,
                  score: relScore,
                  label:
                    nextStage === 'matrimonio'
                      ? 'Pareja de vida'
                      : nextStage === 'pareja' || nextStage === 'noviazgo'
                        ? 'Romance'
                        : r.label,
                  history: [...r.history, { dateLabel, delta: Math.round(scoreGain * 0.8), note: copy.note }].slice(-12),
                }
              : r,
          )
        : [
            ...ch.relationships,
            {
              targetId: target.id,
              targetName: target.name,
              label: nextStage === 'noviazgo' || nextStage === 'pareja' ? 'Romance' : 'Vínculo especial',
              score: relScore,
              history: [{ dateLabel, delta: Math.round(scoreGain * 0.8), note: copy.note }],
            },
          ];
      return {
        ...ch,
        relationships: nextRels,
        memories: [
          ...(ch.memories ?? []),
          { id: `mem-${milestone.id}-h`, dateLabel, kind: 'promesa' as const, note: `${target.name}: ${copy.note}` },
        ].slice(-25),
      };
    }
    return ch;
  });

  return {
    chronicle: { ...chronicle, characters: nextChars },
    ok: true,
    message: `${copy.title} — vínculo con ${target.name} ahora en ${ROMANCE_STAGE_LABELS[nextStage]} (${nextScore}/100).`,
    vignette,
  };
}

export function buildRomancePromptContext(chronicle: Chronicle): string {
  const active = chronicle.characters.filter((c) => c.romance && c.romance.stage !== 'ninguno');
  if (!active.length) return '';
  return [
    'RELACIONES SENTIMENTALES ACTIVAS (tratarlas con voz única del personaje, humor/ternura propios y madurez; intimidad siempre elegante con fundido a negro no gráfico):',
    ...active.map(
      (c) =>
        `- ${c.name}: ${ROMANCE_STAGE_LABELS[c.romance!.stage]} (${c.romance!.score}/100) — ${c.romance!.chemistryNote}`,
    ),
  ].join('\n');
}
