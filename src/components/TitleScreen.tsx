import DESK_LOGBOOK_IMG from '../assets/images/one_piece_desk_logbook_1798391693355.jpg';
import HERO_SEA_IMG from '../assets/images/one_piece_hero_sea_1798391692499.jpg';
import { useState } from 'react';
import { ArrowRight, BookOpen, Compass } from 'lucide-react';
import type { Chronicle } from '../simulation/types';
import { formatBounty, formatShortDate } from '../simulation/engine';
import { NauticalCrest } from './NauticalArtwork';


interface TitleScreenProps {
  savedChronicle: Chronicle | null;
  onStartNew: () => void;
  onContinue: () => void;
  onStartDemo: () => void;
}

export function TitleScreen({
  savedChronicle,
  onStartNew,
  onContinue,
  onStartDemo,
}: TitleScreenProps) {
  const [heroOk, setHeroOk] = useState(true);
  const [deskOk, setDeskOk] = useState(true);

  return (
    <div className="min-h-screen bg-[#F6F1E6] text-[#1A1C20] flex flex-col">
      {/* Compact top masthead */}
      <header className="w-full max-w-6xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5 text-[#143652]">
          <NauticalCrest className="w-7 h-7" />
          <span className="font-serif font-semibold tracking-tight text-lg text-[#1A1C20]">
            Bitácora del Gran Azul
          </span>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="text-xs font-medium text-[#143652] hover:text-[#0D2539] underline underline-offset-4 whitespace-nowrap cursor-pointer"
        >
          Nueva travesía
        </button>
      </header>

      {/* Atmospheric Grand Line hero */}
      <section className="relative w-full max-w-6xl mx-auto px-6 md:px-10 pt-2">
        <div className="relative rounded-md overflow-hidden border border-[#D6CBB7] min-h-[22rem] md:min-h-[26rem] flex items-end bg-[#0D2539]">
          {heroOk ? (
            <img
              src={HERO_SEA_IMG}
              alt="Horizonte oceánico y galeón rumbo a Grand Line"
              referrerPolicy="no-referrer"
              onError={() => setHeroOk(false)}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{ background: 'linear-gradient(135deg, #0D2539 0%, #143652 55%, #2B5B78 100%)' }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to top, rgba(13,37,57,0.92) 0%, rgba(13,37,57,0.52) 55%, rgba(13,37,57,0.18) 100%)',
            }}
          />

          <div className="relative z-10 w-full p-7 md:p-11 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-mono tracking-wider uppercase text-[#EEDBB8]">
                Simulador narrativo de One Piece · Año 1522 / 1524
              </p>
              <h1
                className="font-serif text-4xl md:text-5xl font-semibold leading-[1.08] tracking-tight text-[#FBF8F1]"
                style={{ textWrap: 'balance' }}
              >
                Traza tu propia era en los cuatro mares y Grand Line
              </h1>
              <p className="text-sm md:text-base text-[#EAE3D3] leading-relaxed max-w-[58ch]">
                Frutas del Diablo, Haki, recompensas en Berries, tripulación y arcos fieles al
                canon de Eiichiro Oda — o completamente alterados por tus decisiones.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {savedChronicle ? (
                <button
                  type="button"
                  onClick={onContinue}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#FBF8F1] hover:bg-[#EDE5D4] text-[#0D2539] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Continuar crónica</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStartNew}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#FBF8F1] hover:bg-[#EDE5D4] text-[#0D2539] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Crear personaje</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onStartDemo}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-md border border-[#EEDBB8]/70 bg-[#0D2539]/55 hover:bg-[#0D2539]/80 text-[#FBF8F1] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[#EEDBB8]" />
                <span>Zarpar en East Blue</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial continuation & desk still life */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 md:px-10 py-10 md:py-12">
        <div className="grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-6">
            <div className="grid sm:grid-cols-3 gap-6 border-t border-b border-[#D6CBB7] py-5">
              <div className="space-y-1">
                <p className="font-serif text-lg font-semibold text-[#143652]">Canon o alternativo</p>
                <p className="text-xs text-[#505660] leading-relaxed">
                  Elige seguir el canon estricto o reescribir el destino de cada saga con tus actos.
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-serif text-lg font-semibold text-[#143652]">Frutas y Haki reales</p>
                <p className="text-xs text-[#505660] leading-relaxed">
                  Paramecia, Zoan, Logia, Despertar, Observación, Armadura y Haki del Rey con reglas fieles.
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-serif text-lg font-semibold text-[#143652]">Mundo autónomo</p>
                <p className="text-xs text-[#505660] leading-relaxed">
                  Marina, Yonko, Revolucionarios y rivales actúan fuera de escena con memoria propia.
                </p>
              </div>
            </div>

            {savedChronicle && (
              <div className="nautical-frame rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11px] font-mono text-[#A67628]">Última partida guardada</p>
                  <p className="font-serif text-lg font-semibold text-[#1A1C20] truncate">
                    {savedChronicle.title}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#505660]">
                    {formatShortDate(savedChronicle.currentDate)} · {savedChronicle.protagonist.location} ·{' '}
                    {formatBounty(savedChronicle.protagonist.bounty)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onStartNew}
                    className="text-xs font-medium text-[#505660] hover:text-[#1A1C20] underline underline-offset-4 cursor-pointer"
                  >
                    Empezar otra
                  </button>
                  <button
                    type="button"
                    onClick={onContinue}
                    className="px-4 py-2 rounded-md bg-[#143652] hover:bg-[#0D2539] text-[#FBF8F1] text-xs font-medium cursor-pointer"
                  >
                    Abrir
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="md:col-span-5">
            <div className="rounded-md overflow-hidden border border-[#D6CBB7] aspect-[4/3] bg-[#0D2539]">
              {deskOk ? (
                <img
                  src={DESK_LOGBOOK_IMG}
                  alt="Bitácora abierta, brújula Log Pose y fruta espiralada sobre madera de barco"
                  referrerPolicy="no-referrer"
                  onError={() => setDeskOk(false)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#EEDBB8]">
                  <NauticalCrest className="w-16 h-16" />
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
