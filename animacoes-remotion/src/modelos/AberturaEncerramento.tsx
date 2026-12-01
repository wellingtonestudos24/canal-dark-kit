import type {Som} from '../estilo/som';
import React from 'react';
import {COR} from '../estilo/tokens';
import {criarIso, enquadrar} from '../iso/camera';
import {Palco, Pilula} from '../iso/primitivas';
import {CuboMarca, Simbolo} from '../iso/simbolo';
import {back, clamp, easeOut, fase} from '../tempo/curvas';
import type {BaseTempo} from '../tempo/quando';
import {useContexto, type Contexto} from './comum';
import type {AberturaConteudo, EncerramentoConteudo} from './esquemas';

// ------------------------------------------------------------------ Abertura
// Gancho: objeto-símbolo se montando, título grande, subtítulo e período.

export const AberturaCena: React.FC<{p: AberturaConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => {
  const {t, tempo, W, H} = ctx;
  const vertical = H > W;
  const q = tempo.q(p.quando, ctx.inicio + 0.2);
  const qt = tempo.q(p.titulo_quando, q + 0.7);
  const kt = easeOut(fase(t, qt, qt + 0.8));
  const ks = easeOut(fase(t, qt + 0.4, qt + 1.1));
  const kd = back(fase(t, qt + 0.8, qt + 1.4));
  const area = vertical
    ? {x0: W * 0.2, y0: H * 0.17, x1: W * 0.8, y1: H * 0.43}
    : {x0: W / 2 - 260, y0: 80, x1: W / 2 + 260, y1: 420};
  const yTitulo = vertical ? H * 0.5 : 470;
  const sons: Som[] = [
    {tipo: 'whoosh_grave', t: q, vol: 0.7},
    {tipo: 'baque', t: q + 0.75, vol: 0.9},
    {tipo: 'whoosh', t: qt, vol: 0.6},
    {tipo: 'pop', t: qt + 0.8, vol: 0.7},
  ];
  const tam = vertical ? 92 : p.titulo.length > 32 ? 84 : 100;

  return (
    <Palco
      fundo={fundo}
      sons={sons}
      svg={<Simbolo tipo={p.simbolo ?? 'cubo'} area={area} k={fase(t, q, q + 1.1)} t={t} />}
      html={
        <div style={{position: 'absolute', left: vertical ? 60 : 160, right: vertical ? 60 : 160, top: yTitulo, textAlign: 'center'}}>
          <div style={{fontSize: tam, fontWeight: 800, color: COR.texto, lineHeight: 1.08, opacity: kt, translate: `0 ${(1 - kt) * 30}px`}}>{p.titulo}</div>
          <div style={{width: 220 * kt, height: 10, background: COR.ambar, margin: '26px auto 0'}} />
          {p.sub ? (
            <div style={{fontSize: vertical ? 42 : 40, fontWeight: 500, color: COR.texto2, marginTop: 26, opacity: ks, lineHeight: 1.3}}>{p.sub}</div>
          ) : null}
          {p.data ? (
            <div style={{position: 'relative', height: 80, marginTop: 20}}>
              <Pilula txt={p.data} x={(W - (vertical ? 120 : 320)) / 2} y={40} px={32} peso={700} cor={COR.ambar} borda={COR.ambar} escala={kd} alpha={clamp(kd)} />
            </div>
          ) : null}
        </div>
      }
    />
  );
};

export const Abertura: React.FC<AberturaConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <AberturaCena p={props} ctx={ctx} />;
};

// ------------------------------------------------------------------ Encerramento
// Marca do canal + gancho do próximo vídeo.

export const EncerramentoCena: React.FC<{p: EncerramentoConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => {
  const {t, tempo, W, H} = ctx;
  const vertical = H > W;
  const q = tempo.q(p.quando, ctx.inicio + 0.2);
  const qp = tempo.q(p.proximo_quando, q + 1.4);
  const kc = fase(t, q, q + 0.9);
  const km = easeOut(fase(t, q + 0.4, q + 1.1));
  const kf = easeOut(fase(t, q + 0.8, q + 1.4));
  const kp = easeOut(fase(t, qp, qp + 0.8));
  const temProx = !!p.proximo;
  const cuboArea = vertical
    ? {x0: W / 2 - 120, y0: H * 0.16, x1: W / 2 + 120, y1: H * 0.3}
    : temProx
      ? {x0: W / 2 - 100, y0: 120, x1: W / 2 + 100, y1: 330}
      : {x0: W / 2 - 140, y0: 180, x1: W / 2 + 140, y1: 470};
  const cam = enquadrar([{x: 0, y: 0, w: 1, d: 1, h: 1.15}], cuboArea, 260);
  const iso = criarIso(cam);
  const sc = back(kc);
  const off = (1 - sc) / 2;
  const yMarca = vertical ? H * 0.33 : temProx ? 390 : 530;
  const sons: Som[] = [{tipo: 'baque', t: q + 0.5, vol: 0.8}, {tipo: 'sino', t: q + 0.6, vol: 0.7}];
  if (temProx) sons.push({tipo: 'whoosh', t: qp, vol: 0.6});

  return (
    <Palco
      fundo={fundo}
      sons={sons}
      svg={kc > 0 ? <CuboMarca iso={iso} x={off} y={off} z={0.06 * Math.sin(t * 2)} s={Math.max(0.01, sc)} /> : null}
      html={
        <>
          <div style={{position: 'absolute', left: 0, right: 0, top: yMarca, textAlign: 'center', opacity: km}}>
            <div style={{fontSize: vertical ? 84 : 76, fontWeight: 800, color: COR.texto, letterSpacing: -1}}>
              Balanço <span style={{color: COR.ambar}}>Aberto</span>
            </div>
            {p.frase ? <div style={{fontSize: vertical ? 38 : 34, fontWeight: 500, color: COR.texto2, marginTop: 14, opacity: kf}}>{p.frase}</div> : null}
          </div>
          {temProx ? (
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: vertical ? H * 0.5 : 640,
                width: vertical ? W - 120 : 1000,
                translate: `-50% ${(1 - kp) * 40}px`,
                opacity: kp,
                background: COR.cartao,
                border: `2px solid ${COR.chaoBorda}`,
                borderRadius: 20,
                padding: '30px 40px',
                boxSizing: 'border-box',
                borderLeft: `8px solid ${COR.ambar}`,
              }}
            >
              <div style={{fontSize: 26, fontWeight: 700, color: COR.ambar, textTransform: 'uppercase', letterSpacing: 2}}>No próximo vídeo</div>
              <div style={{fontSize: vertical ? 50 : 46, fontWeight: 800, color: COR.texto, marginTop: 10, lineHeight: 1.15}}>{p.proximo!.titulo}</div>
              {p.proximo!.sub ? <div style={{fontSize: 30, fontWeight: 500, color: COR.texto2, marginTop: 10}}>{p.proximo!.sub}</div> : null}
            </div>
          ) : null}
        </>
      }
    />
  );
};

export const Encerramento: React.FC<EncerramentoConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <EncerramentoCena p={props} ctx={ctx} />;
};
