import type {Som} from '../estilo/som';
import React from 'react';
import {COR, cor} from '../estilo/tokens';
import {Palco, Pilula} from '../iso/primitivas';
import {Simbolo} from '../iso/simbolo';
import {back, clamp, easeOut, fase} from '../tempo/curvas';
import type {BaseTempo} from '../tempo/quando';
import {sonsTitulo, TituloDaCena, useContexto, type Contexto} from './comum';
import type {NumeroConteudo} from './esquemas';

// Um valor grande com contagem ("R$ 42 bilhões"), legenda e comparação.

export const formatar = (v: number, casas?: number) => {
  const c = casas ?? (Math.abs(v) < 10 && !Number.isInteger(v) ? 1 : 0);
  return v.toLocaleString('pt-BR', {minimumFractionDigits: c, maximumFractionDigits: c});
};

export const NumeroCena: React.FC<{p: NumeroConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => {
  const {t, tempo, W, H} = ctx;
  const vertical = H > W;
  const q = tempo.q(p.quando, ctx.inicio + 0.4);
  const dur = p.contagem ?? 1.6;
  const k = easeOut(fase(t, q, q + dur));
  const entra = clamp(fase(t, q - 0.1, q + 0.3));
  const c = cor(p.cor, COR.ambar);
  const temSimbolo = !!p.simbolo;
  const yNum = temSimbolo ? H * (vertical ? 0.5 : 0.6) : H * (vertical ? 0.42 : 0.47);
  const tamNum = vertical ? 150 : 190;
  const texto = formatar(p.valor * k, p.casas);
  const qc = p.comparacao ? tempo.q(p.comparacao.quando, q + dur + 0.4) : 0;
  const sc = p.comparacao ? back(fase(t, qc, qc + 0.6)) : 0;
  const simboloArea = vertical
    ? {x0: W * 0.25, y0: H * 0.18, x1: W * 0.75, y1: H * 0.4}
    : {x0: W / 2 - 230, y0: H * 0.16, x1: W / 2 + 230, y1: H * 0.44};

  const sons: Som[] = [...sonsTitulo(p.titulo, ctx, ctx.inicio + 0.2), {tipo: 'subida', t: q - 1.0, vol: 0.55}];
  for (let i = 0; i < Math.min(14, Math.floor(dur / 0.11)); i++) sons.push({tipo: 'tique', t: q + i * 0.11 * (1 + i * 0.04), vol: 0.5});
  sons.push({tipo: 'baque', t: q + dur, vol: 0.9});
  if (p.comparacao) sons.push({tipo: 'pop', t: qc, vol: 0.8});
  // brilho pulsando depois que o número para
  const brilho = fase(t, q + dur, q + dur + 0.4) * (14 + 8 * Math.sin(t * 2.4));

  return (
    <Palco
      fundo={fundo}
      sons={sons}
      hud={<TituloDaCena titulo={p.titulo} ctx={ctx} padrao={ctx.inicio + 0.2} />}
      svg={temSimbolo ? <Simbolo tipo={p.simbolo!} area={simboloArea} k={fase(t, q - 0.6, q + 0.4)} t={t} /> : null}
      html={
        <>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: yNum,
              translate: `0 ${-50 + (1 - entra) * 20}%`,
              opacity: entra,
              textAlign: 'center',
              whiteSpace: 'nowrap',
              color: c,
              fontWeight: 800,
              lineHeight: 1,
              textShadow: `0 0 ${brilho}px ${c}66`,
            }}
          >
            {p.prefixo ? <span style={{fontSize: tamNum * 0.45, marginRight: tamNum * 0.08, verticalAlign: '0.6em'}}>{p.prefixo.trim()}</span> : null}
            <span style={{fontSize: tamNum, fontVariantNumeric: 'tabular-nums'}}>{texto}</span>
            {p.sufixo ? <span style={{fontSize: tamNum * 0.42, marginLeft: tamNum * 0.1}}>{p.sufixo.trim()}</span> : null}
          </div>
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: yNum + tamNum * 0.68,
              width: 160 * easeOut(fase(t, q + 0.2, q + 0.9)),
              height: 8,
              translate: '-50% 0',
              background: c,
            }}
          />
          {p.legenda ? (
            <div
              style={{
                position: 'absolute',
                left: '8%',
                right: '8%',
                top: yNum + tamNum * 0.68 + 40,
                textAlign: 'center',
                fontSize: vertical ? 42 : 38,
                fontWeight: 600,
                color: COR.texto2,
                opacity: easeOut(fase(t, q + 0.5, q + 1.1)),
              }}
            >
              {p.legenda}
            </div>
          ) : null}
          {p.comparacao ? (
            <Pilula
              txt={p.comparacao.texto}
              x={W / 2}
              y={yNum + tamNum * 0.68 + (p.legenda ? 150 : 90)}
              px={vertical ? 36 : 34}
              cor={COR.texto}
              borda={c}
              escala={sc}
              alpha={clamp(sc)}
            />
          ) : null}
        </>
      }
    />
  );
};

export const NumeroGrande: React.FC<NumeroConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <NumeroCena p={props} ctx={ctx} />;
};
