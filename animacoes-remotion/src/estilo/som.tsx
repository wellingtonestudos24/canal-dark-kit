import {Audio} from '@remotion/media';
import React from 'react';
import {Sequence, staticFile, useVideoConfig} from 'remotion';

// Efeitos sonoros sincronizados com os eventos da animação.
// Os arquivos de public/sfx foram sintetizados por código (sem licença de terceiros).

export const SONS = {
  whoosh: 0.5,
  whoosh_grave: 0.8,
  pop: 0.12,
  moeda: 0.45,
  baque: 0.35,
  tique: 0.04,
  sino: 1.2,
  subida: 1.1,
  erro: 0.4,
  carimbo: 0.3,
} as const;

export type TipoSom = keyof typeof SONS;
export type Som = {tipo: TipoSom; t: number; vol?: number};

/** Volume geral dos efeitos (a narração fica por cima). */
const VOLUME = 0.22; // discreto: a voz manda

/** Toca a lista de sons, cada um no seu tempo. Sons em tempo negativo são ignorados. */
export const Sons: React.FC<{lista: Som[]}> = ({lista}) => {
  const {fps, durationInFrames} = useVideoConfig();
  // evita empilhar o mesmo som no mesmo instante
  const vistos = new Set<string>();
  return (
    <>
      {lista.map((s, i) => {
        if (!Number.isFinite(s.t) || s.t < 0) return null;
        const from = Math.round(s.t * fps);
        if (from >= durationInFrames) return null;
        const chave = `${s.tipo}@${from}`;
        if (vistos.has(chave)) return null;
        vistos.add(chave);
        const dur = Math.max(2, Math.ceil(SONS[s.tipo] * fps) + 2);
        return (
          <Sequence key={i} from={from} durationInFrames={Math.min(dur, durationInFrames - from)} layout="none" name={`som ${s.tipo}`}>
            <Audio src={staticFile(`sfx/${s.tipo}.wav`)} volume={VOLUME * (s.vol ?? 1)} />
          </Sequence>
        );
      })}
    </>
  );
};
