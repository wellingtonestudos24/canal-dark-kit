import React, {useMemo} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {TituloGrande, TituloSecao} from '../iso/primitivas';
import {fase} from '../tempo/curvas';
import {criarTempo, type BaseTempo, type Tempo} from '../tempo/quando';
import type {TituloSecaoP} from './esquemas';
import type {Som} from '../estilo/som';

/** O que todo modelo recebe internamente. */
export type Contexto = {
  t: number;
  tempo: Tempo;
  /** Início desta parte (0 numa cena simples; o `quando` da parte numa Composta). */
  inicio: number;
  W: number;
  H: number;
};

export const useContexto = (base: BaseTempo): Contexto => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const tempo = useMemo(
    () => criarTempo(base),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base.duracao, base.alinhamento, base.narracao],
  );
  return {t: frame / fps, tempo, inicio: 0, W: width, H: height};
};

export const TituloDaCena: React.FC<{titulo?: TituloSecaoP; ctx: Contexto; padrao: number}> = ({titulo, ctx, padrao}) => {
  if (!titulo) return null;
  const {t, tempo} = ctx;
  // o título é a moldura da cena: nunca deixa a tela vazia esperando a narração
  const q = Math.min(tempo.q(titulo.quando, padrao), ctx.inicio + 0.3);
  if (titulo.grande) {
    const sai = tempo.q(titulo.grande_ate, q + 2.4);
    return (
      <>
        <TituloGrande txt={titulo.texto} t={t} entra={q} sai={sai} />
        <TituloSecao txt={titulo.texto} sub={titulo.sub} k={fase(t, sai + 0.4, sai + 1.1)} />
      </>
    );
  }
  return <TituloSecao txt={titulo.texto} sub={titulo.sub} k={fase(t, q, q + 0.7)} />;
};

/** Sons do título da cena: "subida" + "baque" no título grande, "whoosh" no título de seção. */
export const sonsTitulo = (titulo: TituloSecaoP | undefined, ctx: Contexto, padrao: number): Som[] => {
  if (!titulo) return [];
  const q = Math.min(ctx.tempo.q(titulo.quando, padrao), ctx.inicio + 0.3);
  if (titulo.grande) {
    const sai = ctx.tempo.q(titulo.grande_ate, q + 2.4);
    return [
      {tipo: 'subida', t: q - 0.9, vol: 0.7},
      {tipo: 'baque', t: q + 0.15, vol: 0.8},
      {tipo: 'whoosh', t: sai, vol: 0.5},
    ];
  }
  return [{tipo: 'whoosh', t: q, vol: 0.45}];
};
