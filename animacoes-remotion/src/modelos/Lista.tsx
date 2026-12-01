import type {Som} from '../estilo/som';
import React from 'react';
import {COR, cor} from '../estilo/tokens';
import {Palco} from '../iso/primitivas';
import {back, easeOut, fase} from '../tempo/curvas';
import type {BaseTempo} from '../tempo/quando';
import {sonsTitulo, TituloDaCena, useContexto, type Contexto} from './comum';
import type {ListaConteudo} from './esquemas';

// 1 a 5 itens numerados entrando um a um ("3 lições").

export const ListaCena: React.FC<{p: ListaConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => {
  const {t, tempo, W, H} = ctx;
  const vertical = H > W;
  const itens = p.itens;
  const n = itens.length;
  const c = cor(p.cor, COR.ambar);
  const numerada = p.numerada !== false;
  const temSub = itens.some((i) => i.sub);
  const alt = vertical ? (temSub ? 230 : 170) : temSub ? 150 : 112;
  const gap = vertical ? 34 : 26;
  const total = n * alt + (n - 1) * gap;
  const topoArea = vertical ? H * 0.22 : p.titulo ? 250 : 160;
  const baseArea = vertical ? H * 0.78 : 880;
  const y0 = topoArea + Math.max(0, (baseArea - topoArea - total) / 2);
  const larg = vertical ? W - 120 : Math.min(1300, W - 300);
  const x0 = (W - larg) / 2;
  const dur = ctx.tempo.duracao - ctx.inicio;

  const sons: Som[] = [...sonsTitulo(p.titulo, ctx, ctx.inicio + 0.2)];
  itens.forEach((it, i) => {
    const q = tempo.q(it.quando, ctx.inicio + 0.5 + (i * (dur - 1.2)) / n);
    sons.push({tipo: 'whoosh', t: q, vol: 0.4}, {tipo: 'pop', t: q + 0.15, vol: 0.8});
  });

  return (
    <Palco
      fundo={fundo}
      sons={sons}
      hud={<TituloDaCena titulo={p.titulo} ctx={ctx} padrao={ctx.inicio + 0.2} />}
      svg={null}
      html={
        <>
          {itens.map((it, i) => {
            const q = tempo.q(it.quando, ctx.inicio + 0.5 + (i * (dur - 1.2)) / n);
            const k = easeOut(fase(t, q, q + 0.6));
            if (k <= 0) return null;
            const kn = back(fase(t, q + 0.1, q + 0.6));
            const y = y0 + i * (alt + gap);
            const circ = vertical ? 96 : 78;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: x0,
                  top: y,
                  width: larg,
                  height: alt,
                  opacity: k,
                  translate: `${(1 - k) * -60}px 0`,
                  background: COR.cartao,
                  border: `2px solid ${COR.chaoBorda}`,
                  borderRadius: 20,
                  display: 'flex',
                  alignItems: 'center',
                  gap: vertical ? 34 : 30,
                  padding: `0 ${vertical ? 40 : 36}px`,
                  boxSizing: 'border-box',
                }}
              >
                <div
                  style={{
                    flex: 'none',
                    width: circ,
                    height: circ,
                    borderRadius: circ,
                    background: c,
                    color: COR.fundo1,
                    fontSize: numerada ? circ * 0.52 : circ * 0.3,
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    scale: String(kn),
                  }}
                >
                  {numerada ? i + 1 : ''}
                </div>
                <div style={{minWidth: 0}}>
                  <div style={{fontSize: vertical ? 46 : 42, fontWeight: 800, color: COR.texto, lineHeight: 1.15}}>{it.texto}</div>
                  {it.sub ? <div style={{fontSize: vertical ? 32 : 28, fontWeight: 500, color: COR.texto2, marginTop: 8, lineHeight: 1.3}}>{it.sub}</div> : null}
                </div>
              </div>
            );
          })}
        </>
      }
    />
  );
};

export const Lista: React.FC<ListaConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <ListaCena p={props} ctx={ctx} />;
};
