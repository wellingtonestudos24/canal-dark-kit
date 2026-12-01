import type {Som} from '../estilo/som';
import React from 'react';
import {COR, cor} from '../estilo/tokens';
import {criarIso, enquadrar} from '../iso/camera';
import {Caixa, Palco, Pilula, Texto} from '../iso/primitivas';
import {back, clamp, easeOut, fase} from '../tempo/curvas';
import type {BaseTempo} from '../tempo/quando';
import {sonsTitulo, TituloDaCena, useContexto, type Contexto} from './comum';
import type {GraficoBarrasConteudo} from './esquemas';
import {formatar} from './NumeroGrande';

// Barras isométricas crescendo, lado a lado na tela.

const LADO = 1.7,
  PASSO = 2.15,
  HMAX = 4.2;

export const GraficoBarrasCena: React.FC<{p: GraficoBarrasConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => {
  const {t, tempo, W, H} = ctx;
  const vertical = H > W;
  const barras = p.barras;
  const max = Math.max(...barras.map((b) => b.valor), 1e-9);
  const fmt = (v: number) => `${p.prefixo ?? ''}${formatar(v, p.casas)}${p.sufixo ?? ''}`;

  const pos = barras.map((_, i) => ({x: i * PASSO, y: -i * PASSO}));
  const area = vertical ? {x0: 60, y0: H * 0.3, x1: W - 60, y1: H * 0.7} : {x0: W * 0.1, y0: H * 0.24, x1: W * 0.9, y1: H * 0.8};
  const cam = enquadrar(
    pos.map((q) => ({x: q.x - 0.2, y: q.y - 0.2, w: LADO + 0.4, d: LADO + 0.4, h: HMAX + 1.2})),
    area,
    vertical ? 80 : 110,
  );
  const iso = criarIso(cam);
  const e = iso.s / 70;

  const svg: React.ReactNode[] = [];
  const html: React.ReactNode[] = [];
  barras.forEach((b, i) => {
    const {x, y} = pos[i];
    const qb = tempo.q(b.quando, ctx.inicio + 0.5 + i * 0.35);
    const base = easeOut(fase(t, qb - 0.4, qb));
    const k = back(fase(t, qb, qb + 0.9));
    const h = Math.max(0.001, (Math.max(0, b.valor) / max) * HMAX * k);
    const c = cor(b.cor, cor(p.cor, COR.ambar));
    svg.push(
      <g key={i}>
        <Caixa iso={iso} x={x - 0.2} y={y - 0.2} z={0} w={LADO + 0.4} d={LADO + 0.4} h={0.12} cor={COR.chao} alpha={base} />
        {k > 0 ? <Caixa iso={iso} x={x} y={y} z={0.12} w={LADO} d={LADO} h={h} cor={c} /> : null}
      </g>,
    );
    const [cx] = iso.P(x + LADO / 2, y + LADO / 2, 0);
    const [, yBase] = iso.P(x + LADO + 0.2, y + LADO + 0.2, 0);
    const [, yTopo] = iso.P(x + LADO / 2, y + LADO / 2, 0.12 + h);
    html.push(
      <Texto key={`r${i}`} txt={b.rotulo} x={cx} y={yBase + 34 * e} px={vertical ? 30 : 28} peso={700} cor={COR.texto} alinh="center" meio alpha={base} />,
    );
    if (k > 0)
      html.push(
        <Pilula
          key={`v${i}`}
          txt={fmt(b.valor * clamp(fase(t, qb, qb + 0.9)))}
          x={cx}
          y={yTopo - LADO * 0.5 * iso.s * 0.5 - 34 * e}
          px={vertical ? 30 : 28}
          peso={800}
          cor={c}
          borda={c}
          alpha={clamp(k * 2)}
        />,
      );
  });

  const sons: Som[] = [...sonsTitulo(p.titulo, ctx, ctx.inicio + 0.2)];
  barras.forEach((b, i) => {
    const qb = tempo.q(b.quando, ctx.inicio + 0.5 + i * 0.35);
    sons.push({tipo: 'whoosh', t: qb, vol: 0.45}, {tipo: 'baque', t: qb + 0.75, vol: 0.6});
  });

  return (
    <Palco
      fundo={fundo}
      sons={sons}
      hud={<TituloDaCena titulo={p.titulo} ctx={ctx} padrao={ctx.inicio + 0.2} />}
      svg={<>{svg}</>}
      html={
        <>
          {html}
        </>
      }
    />
  );
};

export const GraficoBarras: React.FC<GraficoBarrasConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <GraficoBarrasCena p={props} ctx={ctx} />;
};
