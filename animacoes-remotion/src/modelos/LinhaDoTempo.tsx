import type {Som} from '../estilo/som';
import React from 'react';
import {COR, cor} from '../estilo/tokens';
import {Palco} from '../iso/primitivas';
import {back, clamp, ease, easeOut, fase, lerp} from '../tempo/curvas';
import type {BaseTempo} from '../tempo/quando';
import {sonsTitulo, TituloDaCena, useContexto, type Contexto} from './comum';
import type {LinhaDoTempoConteudo} from './esquemas';

// Eventos com data numa linha; a câmera desliza para acompanhar o evento narrado.

export const LinhaDoTempoCena: React.FC<{p: LinhaDoTempoConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => {
  const {t, tempo, W, H} = ctx;
  const vertical = H > W;
  const ev = p.eventos;
  const n = ev.length;
  const S = vertical ? 380 : 450;
  const ini = vertical ? H * 0.3 : 300;
  const fimTela = vertical ? H * 0.8 : W - 300;
  const centro = vertical ? H * 0.5 : W * 0.55;
  const pos = ev.map((_, i) => ini + i * S);
  const minOff = Math.min(0, fimTela - pos[n - 1]);
  const alvo = (i: number) => clamp(centro - pos[i], minOff, 0);

  const dur = ctx.tempo.duracao - ctx.inicio;
  const qs = ev.map((e, i) => tempo.q(e.quando, ctx.inicio + 0.6 + (i * (dur - 1.5)) / n));
  let off = alvo(0);
  for (let i = 1; i < n; i++) off += (alvo(i) - alvo(i - 1)) * ease(fase(t, qs[i] - 0.35, qs[i] + 0.65));
  let ativo = -1;
  qs.forEach((q, i) => {
    if (t >= q) ativo = i;
  });

  // linha: base apagada + progresso âmbar até o evento atual
  const limiteA = vertical ? H * 0.2 : -100;
  const linhaA = Math.max(limiteA, pos[0] - 220 + off);
  const linhaB = pos[n - 1] + 220 + off;
  let progresso = pos[0] + off;
  for (let i = 0; i < n; i++) {
    const k = ease(fase(t, qs[i] - 0.3, qs[i] + 0.3));
    if (i === 0) progresso = lerp(linhaA, Math.max(linhaA, pos[0] + off), k);
    else progresso = lerp(progresso, Math.max(linhaA, pos[i] + off), k);
  }
  const eixo = vertical ? 150 : H * 0.53;
  const L = (a: number, b: number, key: string, stroke: string, w: number, op = 1) =>
    vertical ? (
      <line key={key} x1={eixo} x2={eixo} y1={a} y2={b} stroke={stroke} strokeWidth={w} strokeLinecap="round" opacity={op} />
    ) : (
      <line key={key} x1={a} x2={b} y1={eixo} y2={eixo} stroke={stroke} strokeWidth={w} strokeLinecap="round" opacity={op} />
    );
  const aBase = easeOut(fase(t, ctx.inicio, ctx.inicio + 0.6));

  const svg: React.ReactNode[] = [L(linhaA, linhaB, 'base', COR.chaoBorda, 6, aBase), L(linhaA, progresso, 'prog', COR.ambar, 6)];
  const html: React.ReactNode[] = [];
  ev.forEach((e, i) => {
    const k = back(fase(t, qs[i], qs[i] + 0.6));
    if (k <= 0) return;
    const c = cor(e.cor, COR.ambar);
    const p0 = pos[i] + off;
    // some suavemente ao passar por baixo do título (vertical) ou da borda esquerda
    const borda = vertical ? clamp((pos[i] + off - H * 0.2) / (H * 0.06)) : clamp((pos[i] + off + 60) / 200);
    const apagado = (i < ativo ? 0.5 : 1) * borda;
    const [cx, cy] = vertical ? [eixo, p0] : [p0, eixo];
    svg.push(
      <g key={`n${i}`} transform={`translate(${cx},${cy}) scale(${k})`} opacity={apagado}>
        <circle r={22} fill={COR.fundo1} stroke={c} strokeWidth={6} />
        <circle r={9} fill={c} />
        {i === ativo ? <circle r={22 + ((t * 0.8) % 1) * 34} fill="none" stroke={c} strokeWidth={3} opacity={0.7 * (1 - ((t * 0.8) % 1))} /> : null}
      </g>,
    );
    const aTxt = easeOut(fase(t, qs[i] + 0.1, qs[i] + 0.7)) * apagado;
    const sobe = (1 - easeOut(fase(t, qs[i] + 0.1, qs[i] + 0.7))) * 24;
    if (vertical) {
      html.push(
        <div key={`t${i}`} style={{position: 'absolute', left: eixo + 50, top: p0 - 50 + sobe, width: W - eixo - 110, opacity: aTxt}}>
          <div style={{fontSize: 58, fontWeight: 800, color: c, lineHeight: 1}}>{e.data}</div>
          <div style={{fontSize: 40, fontWeight: 700, color: COR.texto, marginTop: 12, lineHeight: 1.15}}>{e.titulo}</div>
          {e.texto ? <div style={{fontSize: 30, fontWeight: 500, color: COR.texto2, marginTop: 10, lineHeight: 1.3}}>{e.texto}</div> : null}
        </div>,
      );
    } else {
      html.push(
        <div key={`d${i}`} style={{position: 'absolute', left: p0, top: eixo - 60 - sobe, translate: '-50% -100%', opacity: aTxt, fontSize: 66, fontWeight: 800, color: c, whiteSpace: 'nowrap'}}>
          {e.data}
        </div>,
        <div key={`t${i}`} style={{position: 'absolute', left: p0, top: eixo + 52 + sobe, translate: '-50% 0', width: S - 50, textAlign: 'center', opacity: aTxt}}>
          <div style={{fontSize: 36, fontWeight: 700, color: COR.texto, lineHeight: 1.15}}>{e.titulo}</div>
          {e.texto ? <div style={{fontSize: 26, fontWeight: 500, color: COR.texto2, marginTop: 10, lineHeight: 1.3}}>{e.texto}</div> : null}
        </div>,
      );
    }
  });

  const sons: Som[] = [...sonsTitulo(p.titulo, ctx, ctx.inicio + 0.2)];
  qs.forEach((q, i) => {
    if (i > 0) sons.push({tipo: 'whoosh_grave', t: q - 0.35, vol: 0.55});
    sons.push({tipo: 'pop', t: q, vol: 0.8});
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

export const LinhaDoTempo: React.FC<LinhaDoTempoConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <LinhaDoTempoCena p={props} ctx={ctx} />;
};
