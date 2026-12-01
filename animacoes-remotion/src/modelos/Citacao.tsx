import type {Som} from '../estilo/som';
import React from 'react';
import {COR} from '../estilo/tokens';
import {Palco, Pilula} from '../iso/primitivas';
import {back, clamp, ease, easeOut, fase, lerp} from '../tempo/curvas';
import {completarTempos, type BaseTempo} from '../tempo/quando';
import {useContexto, type Contexto} from './comum';
import type {CitacaoConteudo} from './esquemas';

// Cartão com a frase entrando palavra por palavra, junto com a narração.

export type LayoutCartao = {x: number; y: number; w: number; h: number; px: number; entrada: 'direita' | 'baixo'};

export const CartaoCitacao: React.FC<{c: CitacaoConteudo; ctx: Contexto; layout: LayoutCartao}> = ({c, ctx, layout}) => {
  const {t, tempo, W} = ctx;
  const q = tempo.q(c.quando, ctx.inicio + 0.3);
  const k = ease(fase(t, q, q + 1.0));
  if (k <= 0) return null;
  const {w, h, px} = layout;
  const x0 = layout.entrada === 'direita' ? lerp(W + 40, layout.x, k) : layout.x;
  const y0 = layout.entrada === 'baixo' ? lerp(layout.y + 80, layout.y, k) : layout.y;
  const opac = layout.entrada === 'baixo' ? k : 1;

  // tempos das palavras
  const palavras = c.texto.split(/\s+/).filter(Boolean);
  const ini = tempo.q(c.texto_quando, q + 1.0);
  const fim = tempo.q(c.texto_ate, ini + palavras.length * 0.38);
  const achados = tempo.trecho(c.texto, q - 0.5);
  // se a narração não traz a frase, distribui entre ini e fim
  const algum = achados.some((v) => v !== null);
  const tempos = completarTempos(algum ? achados : achados.map(() => null), ini, fim);

  // que palavras ficam em destaque (vermelho)
  const marcadas = new Set<number>();
  if (c.destaque) {
    const alvo = c.destaque.split(/\s+/).filter(Boolean);
    for (let i = 0; i + alvo.length <= palavras.length; i++) {
      if (alvo.every((a, j) => palavras[i + j].toLowerCase() === a.toLowerCase())) {
        alvo.forEach((_, j) => marcadas.add(i + j));
        break;
      }
    }
  }

  const qa = tempo.q(c.autor_quando, q + 0.6);
  const aAutor = easeOut(fase(t, qa, qa + 0.7));
  const qs = c.selo ? tempo.q(c.selo.quando, q + 1.8) : 0;
  const s = c.selo ? back(fase(t, qs, qs + 0.6)) : 0;

  return (
    <div style={{position: 'absolute', left: x0, top: y0, width: w, height: h, opacity: opac}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: COR.cartao,
          border: `2px solid ${COR.chaoBorda}`,
          borderRadius: 20,
        }}
      />
      <div style={{position: 'absolute', left: 0, top: 40, width: 8, height: h - 80, background: COR.ambar}} />
      <div style={{position: 'absolute', left: 50, top: 18, fontSize: 150, fontWeight: 800, color: COR.ambar, lineHeight: 1}}>“</div>
      <div
        style={{
          position: 'absolute',
          left: 60,
          right: 90,
          top: 128,
          fontSize: px,
          fontWeight: 800,
          lineHeight: 1.27,
          color: COR.texto,
        }}
      >
        {palavras.map((pw, i) => {
          const a = clamp((t - tempos[i]) / 0.12);
          return (
            <span key={i} style={{opacity: a, color: marcadas.has(i) ? COR.vermelho : COR.texto}}>
              {pw}{' '}
            </span>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: 60, bottom: 44, opacity: aAutor}}>
        <div style={{fontSize: 30, fontWeight: 700, color: COR.texto}}>{c.autor}</div>
        {c.cargo ? <div style={{fontSize: 24, fontWeight: 500, color: COR.texto2, marginTop: 8}}>{c.cargo}</div> : null}
      </div>
      {c.selo ? (
        <Pilula txt={c.selo.texto} x={w - 150} y={62} px={26} cor={COR.ambar} borda={COR.ambar} escala={s} alpha={clamp(s)} />
      ) : null}
    </div>
  );
};

/** Altura do cartão estimada pelo tamanho do texto (Inter 800 ≈ 0,56 em por caractere). */
const alturaCartao = (c: CitacaoConteudo, w: number, px: number) => {
  const largTexto = w - 150;
  const linhas = Math.max(1, Math.ceil((c.texto.length * px * 0.56) / largTexto));
  return 128 + linhas * px * 1.27 + 40 + (c.cargo ? 110 : 80);
};

/** Sons do cartão de citação: entrada e selo. */
export const sonsCitacao = (c: CitacaoConteudo, ctx: Contexto): Som[] => {
  const q = ctx.tempo.q(c.quando, ctx.inicio + 0.3);
  const out: Som[] = [{tipo: 'whoosh', t: q, vol: 0.6}];
  if (c.selo) out.push({tipo: 'carimbo', t: ctx.tempo.q(c.selo.quando, q + 1.8) + 0.1, vol: 0.8});
  return out;
};

export const layoutCitacaoSozinha = (c: CitacaoConteudo, W: number, H: number): LayoutCartao => {
  if (H > W) {
    const w = W - 120,
      px = 64,
      h = alturaCartao(c, w, px);
    return {x: 60, y: Math.max(H * 0.2, (H * 0.8 - h) / 2), w, h, px, entrada: 'baixo'};
  }
  const w = 1240,
    px = 66,
    h = alturaCartao(c, w, px);
  return {x: (W - w) / 2, y: Math.max(150, (H * 0.83 - h) / 2), w, h, px, entrada: 'baixo'};
};

export const CitacaoCena: React.FC<{p: CitacaoConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => (
  <Palco fundo={fundo} sons={sonsCitacao(p, ctx)} svg={null} html={<CartaoCitacao c={p} ctx={ctx} layout={layoutCitacaoSozinha(p, ctx.W, ctx.H)} />} />
);

export const Citacao: React.FC<CitacaoConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <CitacaoCena p={props} ctx={ctx} />;
};
