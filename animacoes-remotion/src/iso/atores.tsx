import React from 'react';
import {COR, tom} from '../estilo/tokens';
import {back, clamp, easeOut} from '../tempo/curvas';
import type {Iso} from './camera';
import {Caixa, FaceX, FaceY, Poly} from './primitivas';

// Cada ator ocupa um lote de 3×3 unidades a partir de (x, y).
// k = progresso da construção (0 = nada, 1 = pronto). t = tempo (para fumaça etc.)

export type PropsAtor = {iso: Iso; x: number; y: number; k: number; t: number; cor?: string};

const hexDe = (c: string, f: number) => {
  const m = tom(c, f).match(/\d+/g)!;
  return '#' + m.slice(0, 3).map((v) => (+v).toString(16).padStart(2, '0')).join('');
};

const Lote: React.FC<{iso: Iso; x: number; y: number; alpha?: number}> = ({iso, x, y, alpha = 1}) => (
  <Caixa iso={iso} x={x - 0.2} y={y - 0.2} z={0} w={3.4} d={3.4} h={0.12} cor={COR.chao} alpha={alpha} />
);

export const Fabrica: React.FC<PropsAtor> = ({iso, x, y, k, t, cor = COR.fornecedor}) => {
  if (k <= 0) return null;
  const h = 3.0 * back(k);
  const d = easeOut((k - 0.6) / 0.4);
  return (
    <g>
      <Lote iso={iso} x={x} y={y} />
      <Caixa iso={iso} x={x} y={y} z={0} w={3} d={3} h={h} cor={cor} />
      {k > 0.6 ? (
        <>
          <Caixa iso={iso} x={x + 2.1} y={y + 0.4} z={h} w={0.55} d={0.55} h={1.1 * d} cor="#4a5d72" />
          {[0, 1, 2].map((i) => (
            <FaceY key={i} iso={iso} y={y + 3} x0={x + 0.35 + i * 0.9} x1={x + 0.95 + i * 0.9} z0={1.5} z1={2.3} cor={tom('#a9c7e6', 0.9, 0.85)} />
          ))}
          <FaceY iso={iso} y={y + 3} x0={x + 1.1} x1={x + 1.9} z0={0} z1={1.1} cor="#2b3a4c" />
          {[0, 1, 2, 3].map((i) => {
            const f = (t * 0.35 + i / 4) % 1;
            const [sx, sy] = iso.P(x + 2.38, y + 0.68, h + 1.2);
            const e = iso.s / 54;
            return <circle key={`f${i}`} cx={sx + f * 40 * e} cy={sy - f * 110 * e} r={(12 + f * 26) * e} fill={`rgba(200,210,220,${0.22 * (1 - f) * d})`} />;
          })}
        </>
      ) : null}
    </g>
  );
};

export const Loja: React.FC<PropsAtor> = ({iso, x, y, k, cor = COR.loja}) => {
  if (k <= 0) return null;
  const h = 2.6 * back(k);
  const a = easeOut((k - 0.6) / 0.4);
  return (
    <g>
      <Lote iso={iso} x={x} y={y} />
      <Caixa iso={iso} x={x} y={y} z={0} w={3} d={3} h={h} cor={cor} />
      {k > 0.6 ? (
        <>
          <FaceY iso={iso} y={y + 3} x0={x + 0.3} x1={x + 1.3} z0={0} z1={1.4} cor={tom('#ffe6b0', 0.95, 0.9 * a)} />
          <FaceY iso={iso} y={y + 3} x0={x + 1.7} x1={x + 2.6} z0={0} z1={1.6} cor={tom('#2b1a14', 1, a)} />
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const x0 = x + i * 0.5;
            const c = i % 2 ? '#f4efe6' : '#d64a3a';
            const {P} = iso;
            return (
              <Poly
                key={i}
                p={[P(x0, y + 3, 1.95), P(x0 + 0.5, y + 3, 1.95), P(x0 + 0.5, y + 3.55, 1.6), P(x0, y + 3.55, 1.6)]}
                fill={tom(c, 1, a)}
                stroke={`rgba(10,14,20,${0.4 * a})`}
              />
            );
          })}
        </>
      ) : null}
    </g>
  );
};

/** Prédio com colunas e frontão (banco). */
export const Banco: React.FC<PropsAtor> = ({iso, x, y, k, cor = COR.banco}) => {
  if (k <= 0) return null;
  const h = 2.4 * back(k);
  const a = clamp(k * 3);
  const zt = 0.3 + h * 0.8;
  const {P} = iso;
  const ph = 0.9 * easeOut((k - 0.5) / 0.5),
    z0 = zt + 0.25;
  return (
    <g>
      <Caixa iso={iso} x={x - 0.3} y={y - 0.3} z={0} w={3.6} d={3.6} h={0.3} cor="#9b958a" alpha={a} />
      <Caixa iso={iso} x={x} y={y} z={0.3} w={3} d={3} h={h * 0.12} cor={cor} alpha={a} />
      {[0, 1, 2, 3].map((i) => (
        <Caixa key={i} iso={iso} x={x + 0.15 + i * 0.8} y={y + 2.55} z={0.3} w={0.32} d={0.32} h={h * 0.8} cor="#efe9dc" alpha={a} />
      ))}
      <Caixa iso={iso} x={x} y={y} z={0.3} w={3} d={2.4} h={h * 0.8} cor={hexDe(cor, 0.85)} alpha={a} />
      <Caixa iso={iso} x={x - 0.1} y={y - 0.1} z={zt} w={3.2} d={3.2} h={0.25} cor={cor} alpha={a} />
      {k > 0.5 ? (
        <>
          <Poly p={[P(x - 0.1, y + 3.1, z0), P(x + 3.1, y + 3.1, z0), P(x + 1.5, y + 3.1, z0 + ph)]} fill={tom(cor, 0.85, a)} stroke="rgba(10,14,20,.5)" />
          <Poly
            p={[P(x + 1.5, y - 0.1, z0 + ph), P(x + 1.5, y + 3.1, z0 + ph), P(x + 3.1, y + 3.1, z0), P(x + 3.1, y - 0.1, z0)]}
            fill={tom(cor, 0.62, a)}
            stroke="rgba(10,14,20,.5)"
          />
        </>
      ) : null}
    </g>
  );
};

/** Prédio público com cúpula (governo, ministério, agência). Sem brasões. */
export const Governo: React.FC<PropsAtor> = ({iso, x, y, k, cor = COR.governo}) => {
  if (k <= 0) return null;
  const h = 2.0 * back(k);
  const a = clamp(k * 3);
  const d = easeOut((k - 0.55) / 0.45);
  const [cx, cy] = iso.P(x + 1.5, y + 1.5, h + 0.35);
  const r = 0.85 * iso.s * d;
  return (
    <g>
      <Caixa iso={iso} x={x - 0.3} y={y - 0.3} z={0} w={3.6} d={3.6} h={0.25} cor="#77736a" alpha={a} />
      <Caixa iso={iso} x={x} y={y} z={0.25} w={3} d={3} h={h} cor={cor} alpha={a} />
      {[0, 1, 2, 3, 4].map((i) => (
        <FaceY key={i} iso={iso} y={y + 3} x0={x + 0.25 + i * 0.55} x1={x + 0.45 + i * 0.55} z0={0.4} z1={0.25 + h * 0.85} cor={tom('#efe9dc', 1, 0.75 * a)} />
      ))}
      <Caixa iso={iso} x={x + 0.9} y={y + 0.9} z={0.25 + h} w={1.2} d={1.2} h={0.35 * d} cor={hexDe(cor, 1.1)} alpha={a} />
      {d > 0 ? (
        <g opacity={a}>
          <path d={`M${cx - r},${cy} A${r},${r} 0 0 1 ${cx + r},${cy} Z`} fill={tom(cor, 1.15)} stroke="rgba(10,14,20,.5)" strokeWidth={1.5} />
          <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.32} fill={tom(cor, 0.8)} stroke="rgba(10,14,20,.5)" strokeWidth={1.5} />
          <line x1={cx} y1={cy - r} x2={cx} y2={cy - r - 0.6 * iso.s * d} stroke={COR.texto2} strokeWidth={3} />
        </g>
      ) : null}
    </g>
  );
};

/** Torre de escritórios (empresa genérica, holding, corretora). */
export const Predio: React.FC<PropsAtor> = ({iso, x, y, k, t, cor = COR.predio}) => {
  if (k <= 0) return null;
  const h = 4.2 * back(k);
  const d = easeOut((k - 0.6) / 0.4);
  const andares = 5;
  return (
    <g>
      <Lote iso={iso} x={x} y={y} />
      <Caixa iso={iso} x={x + 0.3} y={y + 0.3} z={0} w={2.4} d={2.4} h={h} cor={cor} />
      {k > 0.6
        ? Array.from({length: andares}).flatMap((_, j) => {
            const z0 = 0.5 + j * 0.72;
            return [
              <FaceY key={`y${j}`} iso={iso} y={y + 2.7} x0={x + 0.5} x1={x + 2.5} z0={z0} z1={z0 + 0.38} cor={tom('#a9c7e6', 0.9, (0.55 + 0.2 * Math.sin(t * 1.1 + j * 2.3 + x)) * d)} />,
              <FaceX key={`x${j}`} iso={iso} x={x + 2.7} y0={y + 0.5} y1={y + 2.5} z0={z0} z1={z0 + 0.38} cor={tom('#a9c7e6', 0.7, (0.5 + 0.2 * Math.sin(t * 0.9 + j * 1.7 + y)) * d)} />,
              (Math.sin(t * 0.7 + j * 3.1 + x * 1.3) > 0.55 ? (
                <FaceY key={`l${j}`} iso={iso} y={y + 2.7} x0={x + 0.9 + (j % 2) * 0.8} x1={x + 1.3 + (j % 2) * 0.8} z0={z0 + 0.04} z1={z0 + 0.34} cor={tom(COR.ambar, 1, 0.75 * d)} />
              ) : null),
            ];
          })
        : null}
    </g>
  );
};

/** Grupo de três pessoas estilizadas (clientes, investidores, funcionários). Sem rostos. */
export const Pessoas: React.FC<PropsAtor> = ({iso, x, y, k, t, cor = COR.teal}) => {
  if (k <= 0) return null;
  const pos: [number, number][] = [
    [0.4, 1.3],
    [1.4, 0.4],
    [1.6, 1.8],
  ];
  return (
    <g>
      <Lote iso={iso} x={x} y={y} alpha={0.8} />
      {pos.map(([dx, dy], i) => {
        const ki = clamp((k - i * 0.15) / 0.7);
        if (ki <= 0) return null;
        const hb = 1.3 * back(ki) + (ki >= 1 ? 0.05 * Math.sin(t * 3 + i * 2) : 0);
        const [hx, hy] = iso.P(x + dx + 0.4, y + dy + 0.4, 0.12 + hb + 0.38);
        const c = i === 1 ? hexDe(cor, 1.15) : cor;
        return (
          <g key={i}>
            <Caixa iso={iso} x={x + dx} y={y + dy} z={0.12} w={0.8} d={0.8} h={hb} cor={c} />
            <circle cx={hx} cy={hy} r={0.36 * iso.s * clamp(ki * 1.4)} fill={tom('#e9dccb', 1)} stroke="rgba(10,14,20,.5)" strokeWidth={1.5} />
          </g>
        );
      })}
    </g>
  );
};

/** Avião estacionado (companhia aérea). Pintura genérica, sem marca. */
export const Aviao: React.FC<PropsAtor> = ({iso, x, y, k, t, cor = COR.teal}) => {
  if (k <= 0) return null;
  const a = clamp(k * 2.5);
  const s = back(k);
  const z0 = 0.45 * s;
  const fus = '#e8e4dc';
  const asa = '#aab4be';
  return (
    <g>
      <Lote iso={iso} x={x} y={y} alpha={0.7} />
      {/* estabilizador e asa de trás (lado y menor fica atrás) */}
      <Caixa iso={iso} x={x + 0.15} y={y + 0.75} z={z0 + 0.62} w={0.45} d={0.55} h={0.07} cor={asa} alpha={a} />
      <Caixa iso={iso} x={x + 1.05} y={y + 0.05} z={z0 + 0.22} w={0.85} d={1.15} h={0.09} cor={asa} alpha={a} />
      <Caixa iso={iso} x={x + 1.25} y={y + 0.55} z={z0 - 0.05} w={0.4} d={0.35} h={0.3} cor="#5d6873" alpha={a} />
      {/* fuselagem */}
      <Caixa iso={iso} x={x + 0.1} y={y + 1.2} z={z0} w={2.6} d={0.6} h={0.62} cor={fus} alpha={a} />
      <Caixa iso={iso} x={x + 2.7} y={y + 1.27} z={z0 + 0.05} w={0.28} d={0.46} h={0.48} cor={fus} alpha={a} />
      <FaceY iso={iso} y={y + 1.8} x0={x + 0.3} x1={x + 2.6} z0={z0 + 0.2} z1={z0 + 0.3} cor={tom(cor, 1, a)} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <FaceY key={i} iso={iso} y={y + 1.8} x0={x + 0.75 + i * 0.3} x1={x + 0.9 + i * 0.3} z0={z0 + 0.38} z1={z0 + 0.5} cor={tom('#2b3a4c', 1, a)} />
      ))}
      <FaceX iso={iso} x={x + 2.98} y0={y + 1.33} y1={y + 1.67} z0={z0 + 0.3} z1={z0 + 0.46} cor={tom('#2b3a4c', 1, a)} />
      {/* deriva (cauda) */}
      <Caixa iso={iso} x={x + 0.12} y={y + 1.42} z={z0 + 0.62} w={0.55} d={0.16} h={0.75 * s} cor={cor} alpha={a} />
      {k >= 1 && (t * 1.1) % 1 < 0.14
        ? (() => {
            const [bx, by] = iso.P(x + 0.4, y + 1.5, z0 + 0.62 + 0.75);
            return <circle cx={bx} cy={by} r={0.09 * iso.s} fill="#ff5a4e" opacity={0.95} />;
          })()
        : null}
      {/* asa da frente e motor */}
      <Caixa iso={iso} x={x + 1.05} y={y + 1.8} z={z0 + 0.22} w={0.85} d={1.15} h={0.09} cor={asa} alpha={a} />
      <Caixa iso={iso} x={x + 1.25} y={y + 2.1} z={z0 - 0.05} w={0.4} d={0.35} h={0.3} cor="#5d6873" alpha={a} />
    </g>
  );
};

/** Aeroporto: terminal baixo com vidro e torre de controle. */
export const Aeroporto: React.FC<PropsAtor> = ({iso, x, y, k, cor = '#7d8b99'}) => {
  if (k <= 0) return null;
  const h = 1.1 * back(k);
  const ht = 3.2 * back(k);
  const d = easeOut((k - 0.6) / 0.4);
  return (
    <g>
      <Lote iso={iso} x={x} y={y} />
      <Caixa iso={iso} x={x + 1.9} y={y + 0.1} z={0} w={0.7} d={0.7} h={ht} cor={cor} />
      {d > 0 ? (
        <>
          <Caixa iso={iso} x={x + 1.75} y={y - 0.05} z={ht} w={1.0} d={1.0} h={0.45 * d} cor="#a9c7e6" />
          <Caixa iso={iso} x={x + 1.7} y={y - 0.1} z={ht + 0.45 * d} w={1.1} d={1.1} h={0.1} cor={hexDe(cor, 0.8)} />
        </>
      ) : null}
      <Caixa iso={iso} x={x} y={y + 1.0} z={0} w={3} d={2} h={h} cor={hexDe(cor, 1.15)} />
      {k > 0.6 ? <FaceY iso={iso} y={y + 3} x0={x + 0.2} x1={x + 2.8} z0={0.2} z1={0.2 + h * 0.6} cor={tom('#a9c7e6', 0.9, 0.8 * d)} /> : null}
    </g>
  );
};

/** Tribunal / Justiça: prédio clássico em pedra cinza. Sem brasões. */
export const Tribunal: React.FC<PropsAtor> = (p) => <Banco {...p} cor={p.cor ?? '#9aa3ad'} />;

/** Plataforma de petróleo: lâmina d'água, 4 pernas, convés, torre e chama. */
export const Plataforma: React.FC<PropsAtor> = ({iso, x, y, k, t, cor = '#8a96a3'}) => {
  if (k <= 0) return null;
  const s = back(k);
  const d = easeOut((k - 0.55) / 0.45);
  const zc = 1.5 * s;
  const e = iso.s / 54;
  const agua = [iso.P(x - 0.3, y - 0.3, 0), iso.P(x + 3.3, y - 0.3, 0), iso.P(x + 3.3, y + 3.3, 0), iso.P(x - 0.3, y + 3.3, 0)];
  const [fx, fy] = iso.P(x + 0.72, y + 0.72, zc + 0.5 + 2.75 * d);
  const pisca = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3);
  return (
    <g>
      <polygon points={agua.map((p) => p.join(',')).join(' ')} fill="#1c3a52" stroke="#2c5674" strokeWidth={2 * e} />
      {[0, 1].map((i) => {
        const r = 0.9 + i * 0.7 + ((t * 0.25) % 0.7);
        const [cx, cy] = iso.P(x + 1.5, y + 1.5, 0);
        return <ellipse key={i} cx={cx} cy={cy} rx={r * iso.s * 0.9} ry={r * iso.s * 0.52} fill="none" stroke={`rgba(120,180,220,${0.16 * (1 - (r - 0.9) / 1.4)})`} strokeWidth={2 * e} />;
      })}
      {[[0.3, 0.3], [2.3, 0.3], [0.3, 2.3], [2.3, 2.3]].map(([dx, dy], i) => (
        <Caixa key={i} iso={iso} x={x + dx} y={y + dy} z={0} w={0.4} d={0.4} h={zc} cor="#5d6873" />
      ))}
      <Caixa iso={iso} x={x} y={y} z={zc} w={3} d={3} h={0.5} cor={cor} />
      {k > 0.55 ? (
        <>
          <Caixa iso={iso} x={x + 0.3} y={y + 0.3} z={zc + 0.5} w={0.85} d={0.85} h={1.1 * d} cor="#4a5d72" />
          <Caixa iso={iso} x={x + 0.45} y={y + 0.45} z={zc + 0.5 + 1.1 * d} w={0.55} d={0.55} h={0.9 * d} cor="#55697f" />
          <Caixa iso={iso} x={x + 0.6} y={y + 0.6} z={zc + 0.5 + 2.0 * d} w={0.25} d={0.25} h={0.7 * d} cor="#62788f" />
          <Caixa iso={iso} x={x + 1.6} y={y + 1.5} z={zc + 0.5} w={1.1} d={1.2} h={0.7 * d} cor={COR.ambar} />
          <FaceY iso={iso} y={y + 2.7} x0={x + 1.75} x1={x + 2.55} z0={zc + 0.72} z1={zc + 1.0} cor={tom('#a9d3ff', 0.95, 0.85 * d)} />
          <circle cx={fx} cy={fy - 10 * e} r={26 * e * pisca} fill={`rgba(242,179,61,${0.22 * d})`} />
          <ellipse cx={fx} cy={fy - 8 * e} rx={7 * e} ry={15 * e * pisca} fill={`rgba(255,196,84,${0.95 * d})`} />
          <ellipse cx={fx} cy={fy - 4 * e} rx={3.5 * e} ry={8 * e * pisca} fill={`rgba(255,240,200,${0.95 * d})`} />
        </>
      ) : null}
    </g>
  );
};

export const TIPOS_ATOR = {
  fabrica: {Comp: Fabrica, altura: 3.0},
  loja: {Comp: Loja, altura: 2.6},
  banco: {Comp: Banco, altura: 3.6},
  governo: {Comp: Governo, altura: 3.4},
  predio: {Comp: Predio, altura: 4.2},
  pessoas: {Comp: Pessoas, altura: 2.2},
  aviao: {Comp: Aviao, altura: 1.9},
  aeroporto: {Comp: Aeroporto, altura: 3.8},
  tribunal: {Comp: Tribunal, altura: 3.6},
  plataforma: {Comp: Plataforma, altura: 4.8},
} as const;

export type TipoAtor = keyof typeof TIPOS_ATOR;

// ---------------------------------------------------------------- veículos e chão

export const Caminhao: React.FC<{iso: Iso; px: number; y: number; carga: number}> = ({iso, px, y, carga}) => (
  <g>
    <Caixa iso={iso} x={px} y={y} z={0.3} w={2.0} d={1.1} h={1.3} cor={COR.caminhao} />
    {carga > 0
      ? [0, 1, 2].map((i) => <Caixa key={i} iso={iso} x={px + 0.15 + i * 0.6} y={y + 0.15} z={1.6} w={0.5} d={0.8} h={0.45 * carga} cor={COR.caixa} />)
      : null}
    <Caixa iso={iso} x={px + 2.05} y={y} z={0.3} w={0.8} d={1.1} h={0.95} cor="#3f6fb3" />
    <FaceX iso={iso} x={px + 2.85} y0={y + 0.12} y1={y + 0.98} z0={0.75} z1={1.15} cor="#a9d3ff" />
    {[px + 0.4, px + 1.6, px + 2.45].map((wx, i) => {
      const [sx, sy] = iso.P(wx, y + 1.1, 0.3);
      const e = iso.s / 54;
      return <ellipse key={i} cx={sx} cy={sy} rx={16 * e} ry={20 * e} transform={`rotate(28.6 ${sx} ${sy})`} fill="#151b22" />;
    })}
  </g>
);

/** Carrinho que circula pela rua do tabuleiro. */
export const Carro: React.FC<{iso: Iso; x: number; y: number; cor: string; alpha?: number}> = ({iso, x, y, cor, alpha = 1}) => (
  <g opacity={alpha}>
    <Caixa iso={iso} x={x} y={y} z={0.06} w={0.95} d={0.5} h={0.28} cor={cor} />
    <Caixa iso={iso} x={x + 0.22} y={y + 0.05} z={0.34} w={0.5} d={0.4} h={0.2} cor="#d8dee6" />
  </g>
);

export const Estrada: React.FC<{iso: Iso; x0: number; x1: number; y: number; a: number}> = ({iso, x0, x1, y, a}) => {
  if (a <= 0) return null;
  const {P} = iso;
  const p0 = P(x0 + 0.2, y + 0.7, 0.03),
    p1 = P(x1 - 0.2, y + 0.7, 0.03);
  return (
    <g>
      <Poly p={[P(x0, y, 0.02), P(x1, y, 0.02), P(x1, y + 1.4, 0.02), P(x0, y + 1.4, 0.02)]} fill={tom('#2a333d', 1, a)} />
      <line x1={p0[0]} y1={p0[1]} x2={p1[0]} y2={p1[1]} stroke={`rgba(242,179,61,${0.55 * a})`} strokeWidth={3} strokeDasharray="22 22" />
    </g>
  );
};

export const Chao: React.FC<{iso: Iso; x0: number; y0: number; x1: number; y1: number; a: number}> = ({iso, x0, y0, x1, y1, a}) => {
  if (a <= 0) return null;
  const {P} = iso;
  return <Poly p={[P(x0, y0, 0), P(x1, y0, 0), P(x1, y1, 0), P(x0, y1, 0)]} fill={tom(COR.chao, 1, a)} stroke={tom(COR.chaoBorda, 1, a)} lw={2} />;
};

