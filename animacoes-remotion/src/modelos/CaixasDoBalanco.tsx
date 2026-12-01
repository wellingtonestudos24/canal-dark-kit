import type {Som} from '../estilo/som';
import React from 'react';
import {COR, cor, tom} from '../estilo/tokens';
import {criarIso, type Iso} from '../iso/camera';
import {Caixa, Palco, Pilula, Poly, Texto, TextoFaceY} from '../iso/primitivas';
import {back, clamp, ease, easeOut, fase, lerp} from '../tempo/curvas';
import type {BaseTempo} from '../tempo/quando';
import {CartaoCitacao, sonsCitacao, type LayoutCartao} from './Citacao';
import {sonsTitulo, TituloDaCena, useContexto, type Contexto} from './comum';
import type {CaixasConteudo} from './esquemas';

// Caixas abertas = linhas do balanço. Cubos de valor entram, saem ou mudam de caixa.

const CW = 3.2,
  CD = 3.2,
  CH = 1.7;

const CORES_CAIXA: Record<string, string> = {
  azul: '#3a5873',
  vermelho: '#7a3b36',
  verde: '#2f6b52',
  ambar: '#7a5a24',
  teal: '#2a6b64',
  cinza: '#4a5663',
};
const corCaixa = (c: string | undefined, i: number) =>
  c ? (CORES_CAIXA[c] ?? c) : [CORES_CAIXA.azul, CORES_CAIXA.vermelho, CORES_CAIXA.verde][i % 3];

const POS: Record<number, [number, number][]> = {
  2: [
    [-1.2, 2.4],
    [2.4, -1.2],
  ],
  3: [
    [-3.0, 4.2],
    [0.6, 0.6],
    [4.2, -3.0],
  ],
};

type Lugar = {x: number; y: number; z: number; caixa: string | null};
type EstadoCubo = Lugar & {esc: number; alpha: number};

const OFFS: [number, number][] = [
  [0, 0],
  [0.85, -0.85],
  [-0.85, 0.85],
  [0.85, 0.85],
];

export const CaixasCena: React.FC<{p: CaixasConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => {
  const {t, tempo, W, H} = ctx;
  const vertical = H > W;
  const n = p.caixas.length;
  const caixas = p.caixas.map((c, i) => ({
    ...c,
    x: POS[n][i][0],
    y: POS[n][i][1],
    corBase: corCaixa(c.cor, i),
    q: tempo.q(c.quando, ctx.inicio + 0.2 + i * 0.25),
  }));
  const porId = new Map(caixas.map((c) => [c.id, c]));
  const cubos = p.cubos ?? [];
  const tamCubo = cubos.length > 1 ? 1.0 : 1.25;

  // câmera
  const escala = W / 1920;
  const s0 = n === 2 ? 76 : 68;
  const sBase = vertical ? Math.min(s0, (W - 120) / (n === 2 ? 11.8 : 18)) : s0 * escala;
  const qCartao = p.cartao ? tempo.q(p.cartao.quando, ctx.inicio + 0.3) : Infinity;
  const desl = ease(fase(t, qCartao - 0.1, qCartao + 1.1));
  const cxBase = W / 2 + 20 * escala;
  const cyBase = vertical ? H * 0.47 : 560 * (H / 1080);
  const iso: Iso = criarIso({
    cx: vertical ? cxBase : lerp(cxBase, cxBase - 380 * escala * (n === 3 ? 1.1 : 1), desl),
    cy: vertical ? lerp(cyBase, H * 0.3, desl) : cyBase,
    s: n === 3 && !vertical ? lerp(sBase, sBase * 0.82, desl) : sBase,
  });

  // ----------------------------------------------------- posições dos cubos
  const centro = {
    x: caixas.reduce((a, c) => a + c.x, 0) / n + CW / 2,
    y: caixas.reduce((a, c) => a + c.y, 0) / n + CD / 2,
  };
  const lugar = (alvo: string, i: number): Lugar => {
    const [ox, oy] = cubos.length > 1 ? OFFS[i % 4] : [0, 0];
    const cx = porId.get(alvo);
    if (cx) return {x: cx.x + CW / 2 - tamCubo / 2 + ox, y: cx.y + CD / 2 - tamCubo / 2 + oy, z: 0.2, caixa: cx.id};
    return {x: centro.x - tamCubo / 2 + ox * 1.3, y: centro.y - tamCubo / 2 + oy * 1.3, z: 3.4, caixa: null};
  };

  const estado = (i: number): EstadoCubo => {
    const c = cubos[i];
    const q = tempo.q(c.quando, ctx.inicio + 1.2 + i * 0.4);
    const ap = back(fase(t, q, q + 0.7));
    let cur: Lugar = lugar(c.em ?? 'centro', i);
    let esc = Math.max(0.01, ap),
      alpha = clamp(ap * 1.5);
    let parado = true;
    const movs = (c.movimentos ?? []).map((m, j) => ({...m, q: tempo.q(m.quando, q + 3 + j * 3)})).sort((a, b) => a.q - b.q);
    for (const m of movs) {
      if (t < m.q) break;
      if (m.para === 'sumir') {
        const k = fase(t, m.q, m.q + 0.6);
        esc *= 1 - ease(k) * 0.999;
        alpha *= 1 - k;
        if (k < 1) parado = false;
        continue;
      }
      const dest = lugar(m.para, i);
      const precisaSubir = cur.z < 3;
      const L = precisaSubir ? 0.5 : 0;
      const zTopo = 3.4;
      const kSobe = precisaSubir ? ease(fase(t, m.q, m.q + 0.6)) : 1;
      const kxy = ease(fase(t, m.q + L, m.q + L + 1.4));
      const kz = ease(fase(t, m.q + L + 0.4, m.q + L + 1.7));
      const zIni = lerp(cur.z, zTopo, kSobe);
      const z = lerp(zIni, dest.z, kz);
      const fim = m.q + L + 1.7;
      if (t < fim) {
        parado = false;
        cur = {x: lerp(cur.x, dest.x, kxy), y: lerp(cur.y, dest.y, kxy), z, caixa: kz > 0.55 ? dest.caixa : null};
        break;
      }
      cur = dest;
    }
    let {x, y, z} = cur;
    if (parado && cur.caixa === null) z += Math.sin(t * 2.2) * 0.08;
    if (c.duvida && (movs.length === 0 || t < movs[0].q)) {
      const dq = tempo.q(c.duvida.quando, q + 1),
        da = tempo.q(c.duvida.ate, dq + 1.9);
      const d = fase(t, dq, da);
      const w = Math.sin(d * Math.PI * 2.5) * 0.9 * Math.sin(d * Math.PI);
      x += w;
      y -= w;
    }
    return {x, y, z, caixa: cur.caixa, esc, alpha};
  };

  const estados = cubos.map((_, i) => estado(i));

  const desenharCubo = (i: number) => {
    const st = estados[i];
    if (st.alpha <= 0.001) return null;
    const s = tamCubo * st.esc;
    const off = (tamCubo - s) / 2;
    const c = cubos[i];
    return (
      <g key={`cubo${i}`}>
        <Caixa iso={iso} x={st.x + off} y={st.y + off} z={st.z} w={s} d={s} h={s} cor={cor(c.cor, COR.ambar)} alpha={st.alpha} />
        <TextoFaceY iso={iso} txt={c.rotulo ?? 'R$ 100'} x={st.x + off + s / 2} y={st.y + off + s} z={st.z + s / 2} px={25 * (tamCubo / 1.25) * st.esc} cor="#2a1d05" alpha={st.alpha} />
      </g>
    );
  };

  // ----------------------------------------------------- fantasmas
  const fantasmas = (p.fantasmas ?? []).map((f, j) => {
    const q = tempo.q(f.quando, ctx.inicio + 2 + j);
    return {...f, q, a: easeOut(fase(t, q, q + 0.7))};
  });
  const pulsa = 0.65 + 0.35 * Math.sin(t * 5);

  const Fantasma: React.FC<{x: number; y: number; z: number; s: number; a: number}> = ({x, y, z, s, a}) => {
    const {P} = iso;
    return (
      <g opacity={a}>
        <Poly p={[P(x, y + s, z), P(x + s, y + s, z), P(x + s, y + s, z + s), P(x, y + s, z + s)]} fill="rgba(229,103,92,.10)" stroke={COR.vermelho} lw={4} dash="14 10" />
        <Poly p={[P(x + s, y, z), P(x + s, y + s, z), P(x + s, y + s, z + s), P(x + s, y, z + s)]} fill="rgba(229,103,92,.07)" stroke={COR.vermelho} lw={4} dash="14 10" />
        <Poly p={[P(x, y, z + s), P(x + s, y, z + s), P(x + s, y + s, z + s), P(x, y + s, z + s)]} fill="rgba(229,103,92,.12)" stroke={COR.vermelho} lw={4} dash="14 10" />
      </g>
    );
  };

  // ----------------------------------------------------- desenho
  const {P} = iso;
  const dentroDe = (id: string) =>
    estados.map((st, i) => ({st, i})).filter(({st}) => {
      const b = porId.get(id)!;
      const mx = st.x + tamCubo / 2,
        my = st.y + tamCubo / 2;
      return st.z < CH + 0.2 && mx > b.x && mx < b.x + CW && my > b.y && my < b.y + CD;
    });
  const desenhados = new Set<number>();

  const svgCaixas = [...caixas]
    .sort((a, b) => a.x + a.y - (b.x + b.y))
    .map((b) => {
      const a = easeOut(fase(t, b.q, b.q + 0.6));
      if (a <= 0) return null;
      const {x, y, corBase: c} = b;
      const dentro = dentroDe(b.id);
      dentro.forEach(({i}) => desenhados.add(i));
      const fs = fantasmas.filter((f) => f.caixa === b.id && f.a > 0);
      return (
        <g key={b.id} opacity={a}>
          <Caixa iso={iso} x={x - 0.15} y={y - 0.15} z={0} w={CW + 0.3} d={CD + 0.3} h={0.15} cor="#232f3b" />
          <Poly p={[P(x, y, 0.15), P(x + CW, y, 0.15), P(x + CW, y + CD, 0.15), P(x, y + CD, 0.15)]} fill={tom(c, 0.35)} />
          <Poly p={[P(x, y, 0.15), P(x + CW, y, 0.15), P(x + CW, y, CH), P(x, y, CH)]} fill={tom(c, 0.5)} />
          <Poly p={[P(x, y, 0.15), P(x, y + CD, 0.15), P(x, y + CD, CH), P(x, y, CH)]} fill={tom(c, 0.42)} />
          {fs.map((f, j) => (
            <Fantasma key={`fa${j}`} x={x + CW / 2 - 0.62} y={y + CD / 2 - 0.62} z={0.2} s={1.25} a={f.a * pulsa} />
          ))}
          {dentro.map(({i}) => desenharCubo(i))}
          <Poly p={[P(x, y + CD, 0.15), P(x + CW, y + CD, 0.15), P(x + CW, y + CD, CH), P(x, y + CD, CH)]} fill={tom(c, 0.85)} stroke="rgba(10,14,20,.6)" />
          <Poly p={[P(x + CW, y, 0.15), P(x + CW, y + CD, 0.15), P(x + CW, y + CD, CH), P(x + CW, y, CH)]} fill={tom(c, 0.65)} stroke="rgba(10,14,20,.6)" />
          <Poly p={[P(x, y, CH), P(x + CW, y, CH), P(x + CW, y + CD, CH), P(x, y + CD, CH)]} stroke={tom(c, 1.25)} lw={3} />
          <TextoFaceY iso={iso} txt={b.rotulo} x={x + CW / 2} y={y + CD} z={CH * 0.5} px={b.rotulo.length > 18 ? 25 : 30} cor={COR.texto} />
        </g>
      );
    });

  const svgSoltos = estados.map((_, i) => (desenhados.has(i) ? null : desenharCubo(i)));

  // ----------------------------------------------------- HTML: legendas, "?", selos
  const html: React.ReactNode[] = [];
  for (const b of caixas) {
    if (!b.legenda) continue;
    const [lx] = P(b.x + CW / 2, b.y + CD / 2, 0);
    const [, ly] = P(b.x + CW, b.y + CD, 0);
    html.push(
      <Texto
        key={`lg${b.id}`}
        txt={b.legenda}
        x={lx}
        y={ly + 62 * (iso.s / 76)}
        px={26}
        peso={500}
        cor={COR.texto2}
        alinh="center"
        alpha={easeOut(fase(t, b.q + 0.4, b.q + 1.0)) * (1 - desl)}
      />,
    );
  }
  if (p.pergunta) {
    const pq = tempo.q(p.pergunta.quando, ctx.inicio + 2.5);
    const primeiroMov = Math.min(
      ...cubos.flatMap((c) => (c.movimentos ?? []).map((m) => tempo.q(m.quando, Infinity))),
      Infinity,
    );
    const pa = tempo.q(p.pergunta.ate, Number.isFinite(primeiroMov) ? primeiroMov : Infinity);
    const k = back(fase(t, pq, pq + 0.5)) * (1 - fase(t, pa, pa + 0.4));
    if (k > 0) {
      const [qx, qy] = P(centro.x, centro.y, 5.5);
      html.push(<Texto key="perg" txt="?" x={qx} y={qy} px={150 * k} peso={800} cor={COR.ambar} alinh="center" meio />);
    }
  }
  for (const [j, f] of fantasmas.entries()) {
    const b = porId.get(f.caixa);
    if (!b || f.a <= 0) continue;
    const [gx, gy] = P(b.x + CW / 2, b.y + CD / 2, 3.2);
    html.push(
      <Pilula
        key={`fp${j}`}
        txt={f.rotulo ?? 'Deveria estar aqui'}
        x={gx - 40 * (iso.s / 76)}
        y={gy - 20}
        px={30}
        cor={COR.vermelho}
        borda={COR.vermelho}
        escala={back(fase(t, f.q + 0.1, f.q + 0.7))}
        alpha={f.a}
      />,
    );
  }

  const layoutCartao: LayoutCartao = vertical
    ? {x: 60, y: H * 0.52, w: W - 120, h: 560, px: 56, entrada: 'baixo'}
    : {x: 1130 * escala, y: 230 * (H / 1080), w: 700 * escala, h: 470 * (H / 1080), px: 52 * escala, entrada: 'direita'};

  // ----------------------------------------------------- sons
  const sons: Som[] = [...sonsTitulo(p.titulo, ctx, ctx.inicio + 0.5)];
  caixas.forEach((b) => sons.push({tipo: 'pop', t: b.q, vol: 0.6}));
  cubos.forEach((c, i) => {
    const q = tempo.q(c.quando, ctx.inicio + 1.2 + i * 0.4);
    sons.push({tipo: 'pop', t: q});
    let antes = c.em ?? 'centro';
    (c.movimentos ?? []).forEach((m, j) => {
      const mq = tempo.q(m.quando, q + 3 + j * 3);
      if (m.para === 'sumir') {
        sons.push({tipo: 'erro', t: mq, vol: 0.6});
        return;
      }
      const L = porId.has(antes) ? 0.5 : 0;
      sons.push({tipo: 'whoosh', t: mq + L, vol: 0.55});
      if (porId.has(m.para)) sons.push({tipo: 'baque', t: mq + L + 1.45, vol: 0.8});
      antes = m.para;
    });
  });
  fantasmas.forEach((f) => sons.push({tipo: 'erro', t: f.q, vol: 0.7}));
  if (p.pergunta) sons.push({tipo: 'pop', t: tempo.q(p.pergunta.quando, ctx.inicio + 2.5), vol: 0.8});
  if (p.cartao) sons.push(...sonsCitacao(p.cartao, ctx));

  return (
    <Palco
      fundo={fundo}
      sons={sons}
      hud={
        <>
          <TituloDaCena titulo={p.titulo} ctx={ctx} padrao={ctx.inicio + 0.5} />
          {p.cartao ? <CartaoCitacao c={p.cartao} ctx={ctx} layout={layoutCartao} /> : null}
        </>
      }
      svg={
        <>
          {svgCaixas}
          {svgSoltos}
        </>
      }
      html={
        <>
          {html}
        </>
      }
    />
  );
};

export const CaixasDoBalanco: React.FC<CaixasConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <CaixasCena p={props} ctx={ctx} />;
};
