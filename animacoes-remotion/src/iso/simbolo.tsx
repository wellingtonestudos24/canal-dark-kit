import React from 'react';
import {COR} from '../estilo/tokens';
import {back} from '../tempo/curvas';
import {TIPOS_ATOR} from './atores';
import {criarIso, enquadrar} from './camera';
import {Caixa, TextoFaceY} from './primitivas';

/** Cubo âmbar com "R$": o símbolo da marca. */
export const CuboMarca: React.FC<{iso: ReturnType<typeof criarIso>; x: number; y: number; z: number; s: number; alpha?: number}> = ({
  iso,
  x,
  y,
  z,
  s,
  alpha = 1,
}) => (
  <g>
    <Caixa iso={iso} x={x} y={y} z={z} w={s} d={s} h={s} cor={COR.ambar} alpha={alpha} />
    <TextoFaceY iso={iso} txt="R$" x={x + s / 2} y={y + s} z={z + s / 2} px={34 * s} peso={800} cor="#2a1d05" alpha={alpha} />
  </g>
);

/**
 * Desenha um ator (ou o cubo da marca) sozinho, enquadrado num retângulo da tela.
 * Volta null se o tipo não existir.
 */
export const Simbolo: React.FC<{
  tipo: string;
  area: {x0: number; y0: number; x1: number; y1: number};
  k: number;
  t: number;
}> = ({tipo, area, k, t}) => {
  if (k <= 0) return null;
  if (tipo === 'cubo') {
    const cam = enquadrar([{x: 0, y: 0, w: 1, d: 1, h: 1.15}], area, 220);
    const iso = criarIso(cam);
    const sc = back(k);
    const off = (1 - sc) / 2;
    return <CuboMarca iso={iso} x={off} y={off} z={0.08 * Math.sin(t * 2)} s={Math.max(0.01, sc)} />;
  }
  const def = TIPOS_ATOR[tipo as keyof typeof TIPOS_ATOR];
  if (!def) return null;
  const cam = enquadrar([{x: -0.4, y: -0.4, w: 3.8, d: 3.8, h: def.altura}], area, 90);
  const iso = criarIso(cam);
  const {Comp} = def;
  return <Comp iso={iso} x={0} y={0} k={k} t={t} />;
};

export const TIPOS_SIMBOLO = ['cubo', ...Object.keys(TIPOS_ATOR)];
