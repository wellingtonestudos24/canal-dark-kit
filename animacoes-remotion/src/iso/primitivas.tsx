import React from 'react';
import {AbsoluteFill, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {Sons, type Som} from '../estilo/som';
import {COR, FONTE, tom} from '../estilo/tokens';
import {back, clamp, easeOut} from '../tempo/curvas';
import type {Iso, Ponto} from './camera';

// ---------------------------------------------------------------- SVG básico

const pts = (p: Ponto[]) => p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');

export const Poly: React.FC<{
  p: Ponto[];
  fill?: string | null;
  stroke?: string | null;
  lw?: number;
  dash?: string;
  opacity?: number;
}> = ({p, fill, stroke, lw = 1.5, dash, opacity}) => (
  <polygon
    points={pts(p)}
    fill={fill ?? 'none'}
    stroke={stroke ?? 'none'}
    strokeWidth={lw}
    strokeDasharray={dash}
    strokeLinejoin="round"
    opacity={opacity}
  />
);

/** Caixa com as três faces visíveis: face +y (esquerda), face +x (direita) e topo. */
export const Caixa: React.FC<{
  iso: Iso;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  cor: string;
  alpha?: number;
  borda?: boolean;
}> = ({iso, x, y, z, w, d, h, cor, alpha = 1, borda = true}) => {
  if (h <= 0.001 || alpha <= 0.001) return null;
  const {P} = iso;
  const st = borda ? `rgba(10,14,20,${0.55 * alpha})` : null;
  return (
    <g>
      <Poly p={[P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)]} fill={tom(cor, 0.82, alpha)} stroke={st} />
      <Poly p={[P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)]} fill={tom(cor, 0.62, alpha)} stroke={st} />
      <Poly p={[P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)]} fill={tom(cor, 1.08, alpha)} stroke={st} />
    </g>
  );
};

/** Retângulo pintado na face +y (frente esquerda). */
export const FaceY: React.FC<{iso: Iso; y: number; x0: number; x1: number; z0: number; z1: number; cor: string}> = ({
  iso,
  y,
  x0,
  x1,
  z0,
  z1,
  cor,
}) => <Poly p={[iso.P(x0, y, z0), iso.P(x1, y, z0), iso.P(x1, y, z1), iso.P(x0, y, z1)]} fill={cor} />;

/** Retângulo pintado na face +x (frente direita). */
export const FaceX: React.FC<{iso: Iso; x: number; y0: number; y1: number; z0: number; z1: number; cor: string}> = ({
  iso,
  x,
  y0,
  y1,
  z0,
  z1,
  cor,
}) => <Poly p={[iso.P(x, y0, z0), iso.P(x, y1, z0), iso.P(x, y1, z1), iso.P(x, y0, z1)]} fill={cor} />;

/** Texto "pintado" na face +y, acompanhando a perspectiva. */
export const TextoFaceY: React.FC<{
  iso: Iso;
  txt: string;
  x: number;
  y: number;
  z: number;
  px: number;
  cor: string;
  alpha?: number;
  peso?: number;
}> = ({iso, txt, x, y, z, px, cor, alpha = 1, peso = 700}) => {
  if (alpha <= 0.001) return null;
  const [ox, oy] = iso.P(x, y, z);
  const k = iso.s / 70;
  return (
    <text
      transform={`matrix(${0.866 * k},${0.5 * k},0,${k},${ox},${oy})`}
      fill={cor}
      opacity={alpha}
      fontFamily={FONTE}
      fontWeight={peso}
      fontSize={px}
      textAnchor="middle"
      dominantBaseline="central"
    >
      {txt}
    </text>
  );
};

// ---------------------------------------------------------------- setas e moedas

export type Curva = (k: number) => Ponto;

export const curvaQuadratica = (a: Ponto, b: Ponto, curva: number): Curva => {
  const mx = (a[0] + b[0]) / 2,
    my = (a[1] + b[1]) / 2;
  const nx = -(b[1] - a[1]),
    ny = b[0] - a[0],
    nl = Math.hypot(nx, ny) || 1;
  const c: Ponto = [mx + (nx / nl) * curva, my + (ny / nl) * curva];
  return (k) => [
    (1 - k) ** 2 * a[0] + 2 * (1 - k) * k * c[0] + k * k * b[0],
    (1 - k) ** 2 * a[1] + 2 * (1 - k) * k * c[1] + k * k * b[1],
  ];
};

/** Seta curva com desenho progressivo (prog 0→1) e risco opcional por cima. */
export const Seta: React.FC<{
  q: Curva;
  prog: number;
  cor: string;
  alpha?: number;
  tracejada?: boolean;
  riscada?: number;
  espessura?: number;
}> = ({q, prog, cor, alpha = 1, tracejada = true, riscada = 0, espessura = 5}) => {
  if (prog <= 0.001 || alpha <= 0.001) return null;
  const N = 60;
  const lista: Ponto[] = [];
  for (let i = 0; i <= N * prog; i++) lista.push(q(i / N));
  const d = lista.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  let ponta: React.ReactNode = null;
  if (prog > 0.97) {
    const p1 = q(1),
      p0 = q(0.96),
      ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    ponta = (
      <Poly
        p={[
          p1,
          [p1[0] - 26 * Math.cos(ang - 0.45), p1[1] - 26 * Math.sin(ang - 0.45)],
          [p1[0] - 26 * Math.cos(ang + 0.45), p1[1] - 26 * Math.sin(ang + 0.45)],
        ]}
        fill={cor}
      />
    );
  }
  let risco: React.ReactNode = null;
  if (riscada > 0) {
    const m = q(0.5);
    const r = 70 * easeOut(riscada);
    risco = (
      <line
        x1={m[0] - 70}
        y1={m[1] - 40}
        x2={m[0] - 70 + 2 * r}
        y2={m[1] - 40 + 80 * (r / 70)}
        stroke={COR.vermelho}
        strokeWidth={7}
        strokeLinecap="round"
      />
    );
  }
  return (
    <g opacity={alpha}>
      <path d={d} fill="none" stroke={cor} strokeWidth={espessura} strokeLinecap="round" strokeDasharray={tracejada ? '16 14' : undefined} />
      {ponta}
      {risco}
    </g>
  );
};

/** Moeda; com `giro` (radianos) ela gira no ar. */
export const Moeda: React.FC<{x: number; y: number; r: number; alpha?: number; giro?: number}> = ({x, y, r, alpha = 1, giro = 0}) => {
  const g = giro ? 0.3 + 0.7 * Math.abs(Math.cos(giro)) : 1;
  return (
    <g opacity={alpha}>
      <ellipse cx={x} cy={y + r * 0.22} rx={r * g} ry={r * 0.5} fill={tom(COR.moeda, 0.7)} />
      <ellipse cx={x} cy={y} rx={r * g} ry={r * 0.5} fill={COR.moeda} />
      <ellipse cx={x} cy={y} rx={r * 0.68 * g} ry={r * 0.34} fill="none" stroke={tom(COR.moeda, 0.75)} strokeWidth={2} />
    </g>
  );
};

export const Relogio: React.FC<{x: number; y: number; r: number; t: number; alpha: number}> = ({x, y, r, t, alpha}) => {
  if (alpha <= 0.001) return null;
  const a1 = t * 7 - 1.57,
    a2 = t * 0.6 - 1.57;
  return (
    <g opacity={alpha} transform={`translate(${x},${y})`}>
      <circle r={r} fill="rgba(15,21,28,.92)" stroke={COR.ambar} strokeWidth={5} />
      <line x2={Math.cos(a1) * r * 0.7} y2={Math.sin(a1) * r * 0.7} stroke={COR.texto} strokeWidth={5} strokeLinecap="round" />
      <line x2={Math.cos(a2) * r * 0.45} y2={Math.sin(a2) * r * 0.45} stroke={COR.texto} strokeWidth={6} strokeLinecap="round" />
    </g>
  );
};

/** Selo circular verde com "check". */
export const Check: React.FC<{x: number; y: number; k: number; cor?: string}> = ({x, y, k, cor = COR.verde}) => {
  if (k <= 0) return null;
  return (
    <g transform={`translate(${x},${y}) scale(${k})`}>
      <circle r={54} fill={cor} />
      <path d="M-24,2 L-6,21 L27,-18" fill="none" stroke={COR.fundo1} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
};

// ---------------------------------------------------------------- HTML por cima do SVG

export const Fundo: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse 75% 75% at 50% 45%, ${COR.fundo2} 0%, ${COR.fundo1} 100%)`,
    }}
  />
);

/** Poeira de luz subindo devagar no fundo (dá vida a qualquer cena). */
export const Particulas: React.FC<{n?: number}> = ({n = 34}) => {
  const frame = useCurrentFrame();
  const {fps, width: W, height: H} = useVideoConfig();
  const t = frame / fps;
  return (
    <svg width="100%" height="100%" style={{position: 'absolute', inset: 0}}>
      {Array.from({length: n}).map((_, i) => {
        const x0 = random(`px${i}`) * W,
          y0 = random(`py${i}`) * H;
        const vel = 0.012 + random(`pv${i}`) * 0.03;
        const r = 1.2 + random(`pr${i}`) * 2.6;
        const fase = random(`pf${i}`) * 6.28;
        const y = (((y0 - t * vel * H) % H) + H) % H;
        const x = x0 + Math.sin(t * 0.35 + fase) * 26;
        const a = (0.05 + random(`pa${i}`) * 0.13) * (0.6 + 0.4 * Math.sin(t * 0.8 + fase));
        const ambar = random(`pc${i}`) < 0.25;
        return <circle key={i} cx={x} cy={y} r={r} fill={ambar ? COR.ambar : COR.texto2} opacity={a} />;
      })}
    </svg>
  );
};

/**
 * Cena inteira: fundo + mundo (SVG e HTML presos ao cenário) + HUD (títulos fixos na tela) + sons.
 * O mundo tem câmera viva: aproximação lenta contínua e um leve balanço.
 * Entrada e saída suaves (a cena "nasce" e "some" no fundo, que é igual em todas as cenas).
 */
export const Palco: React.FC<{
  svg: React.ReactNode;
  html?: React.ReactNode;
  hud?: React.ReactNode;
  sons?: Som[];
  fundo?: boolean;
}> = ({svg, html, hud, sons, fundo = true}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const dur = durationInFrames / fps;
  const entra = clamp(t / 0.45);
  const entraE = 1 - Math.pow(1 - entra, 3);
  const sai = clamp((t - (dur - 0.3)) / 0.3);
  const zoom = 1 + 0.04 * clamp(t / Math.max(1, dur));
  const esc = zoom * (1.045 - 0.045 * entraE);
  const dx = Math.sin(t * 0.23) * 9,
    dy = Math.sin(t * 0.31 + 1) * 5;
  const opac = entraE * (1 - sai);
  return (
    <AbsoluteFill>
      {fundo ? (
        <>
          <Fundo />
          <Particulas />
        </>
      ) : null}
      <AbsoluteFill style={{opacity: opac, scale: String(esc), translate: `${dx}px ${dy}px`}}>
        <AbsoluteFill>
          <SvgTela>{svg}</SvgTela>
        </AbsoluteFill>
        <AbsoluteFill style={{fontFamily: FONTE}}>{html}</AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{fontFamily: FONTE, opacity: opac}}>{hud}</AbsoluteFill>
      {sons ? <Sons lista={sons} /> : null}
    </AbsoluteFill>
  );
};

const SvgTela: React.FC<{children: React.ReactNode}> = ({children}) => (
  <svg width="100%" height="100%" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
    {children}
  </svg>
);

export type Ancora = 'centro' | 'esquerda' | 'direita';

export const Pilula: React.FC<{
  txt: string;
  x: number;
  y: number;
  cor?: string;
  fundo?: string;
  borda?: string | null;
  px?: number;
  peso?: number;
  alpha?: number;
  escala?: number;
  ancora?: Ancora;
}> = ({txt, x, y, cor = COR.texto, fundo = COR.pilula, borda = COR.chaoBorda, px = 30, peso = 600, alpha = 1, escala = 1, ancora = 'centro'}) => {
  if (alpha <= 0.001 || escala <= 0.001) return null;
  const tx = ancora === 'centro' ? '-50%' : ancora === 'esquerda' ? '0%' : '-100%';
  const origem = ancora === 'centro' ? 'center' : ancora === 'esquerda' ? 'left center' : 'right center';
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        translate: `${tx} -50%`,
        scale: String(escala),
        transformOrigin: origem,
        opacity: clamp(alpha),
        whiteSpace: 'nowrap',
        height: px * 1.75,
        lineHeight: `${px * 1.75 - 4}px`,
        padding: `0 ${px * 0.55}px`,
        borderRadius: px,
        background: fundo,
        border: borda ? `2px solid ${borda}` : 'none',
        color: cor,
        fontSize: px,
        fontWeight: peso,
        boxSizing: 'border-box',
      }}
    >
      {txt}
    </div>
  );
};

/** Texto solto. `y` é a linha de base (como no canvas). */
export const Texto: React.FC<{
  txt: string;
  x: number;
  y: number;
  px?: number;
  peso?: number;
  cor?: string;
  alinh?: 'left' | 'center' | 'right';
  alpha?: number;
  meio?: boolean;
  largura?: number;
}> = ({txt, x, y, px = 40, peso = 700, cor = COR.texto, alinh = 'left', alpha = 1, meio = false, largura}) => {
  if (alpha <= 0.001) return null;
  const tx = alinh === 'left' ? '0%' : alinh === 'center' ? '-50%' : '-100%';
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        translate: `${tx} ${meio ? '-50%' : '-78%'}`,
        opacity: clamp(alpha),
        color: cor,
        fontSize: px,
        fontWeight: peso,
        lineHeight: 1.15,
        whiteSpace: largura ? 'normal' : 'nowrap',
        width: largura,
        textAlign: alinh,
      }}
    >
      {txt}
    </div>
  );
};

/** Título de seção no canto superior esquerdo, com barra âmbar. */
export const TituloSecao: React.FC<{txt: string; sub?: string | null; k: number}> = ({txt, sub, k}) => {
  const a = easeOut(k);
  if (a <= 0.001) return null;
  return (
    <>
      <Texto txt={txt} x={96} y={118} px={54} peso={800} alpha={a} />
      <div style={{position: 'absolute', left: 98, top: 140, width: 120 * a, height: 7, background: COR.ambar, opacity: a}} />
      {sub ? <Texto txt={sub} x={96} y={194} px={30} peso={500} cor={COR.texto2} alpha={a} /> : null}
    </>
  );
};

/** Título grande no centro que depois sobe e encolhe (some para dar lugar ao título de seção). */
export const TituloGrande: React.FC<{txt: string; t: number; entra: number; sai: number; y?: number}> = ({txt, t, entra, sai, y = 200}) => {
  if (t < entra || t > sai + 0.8) return null;
  const kIn = back(clamp((t - entra) / 0.7));
  const kOut = clamp((t - sai) / 0.8);
  const kOutE = kOut < 0.5 ? 4 * kOut ** 3 : 1 - Math.pow(-2 * kOut + 2, 3) / 2;
  const alpha = clamp((t - entra) / 0.3) * (1 - kOutE);
  const esc = 0.6 + 0.4 * kIn;
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: y - 60 * kOutE,
        translate: '-50% -78%',
        scale: String(esc),
        opacity: alpha,
        textAlign: 'center',
      }}
    >
      <div style={{fontSize: 112, fontWeight: 800, color: COR.texto, whiteSpace: 'nowrap', lineHeight: 1.15}}>{txt}</div>
      <div style={{width: 300, height: 10, background: COR.ambar, margin: '14px auto 0'}} />
    </div>
  );
};
