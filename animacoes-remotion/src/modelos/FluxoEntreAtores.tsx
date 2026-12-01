import React from 'react';
import {COR, cor} from '../estilo/tokens';
import {criarIso, enquadrar, type Iso, type Ponto} from '../iso/camera';
import {Caminhao, Carro, Chao, Estrada, TIPOS_ATOR} from '../iso/atores';
import {Check, curvaQuadratica, Moeda, Palco, Pilula, Relogio, Seta, Texto, type Ancora} from '../iso/primitivas';
import {back, clamp, ease, easeOut, fase, lerp} from '../tempo/curvas';
import {sonsTitulo, TituloDaCena, useContexto, type Contexto} from './comum';
import type {Som} from '../estilo/som';
import type {EventoFluxo, FluxoConteudo} from './esquemas';
import type {BaseTempo} from '../tempo/quando';

// Atores num tabuleiro isométrico + setas de dívida/pagamento, moedas, selos e entregas.

const LUGARES: Record<string, [number, number]> = {
  esquerda: [-7.2, 0.4],
  direita: [2.6, 1.0],
  fundo: [-1.0, -6.6],
  frente: [-3.0, 5.8],
};
const ORDEM_PADRAO = ['esquerda', 'direita', 'fundo', 'frente'];

type AtorResolvido = {
  id: string;
  tipo: keyof typeof TIPOS_ATOR;
  rotulo: string;
  x: number;
  y: number;
  alt: number;
  cor?: string;
  q: number;
};

const resolverAtores = (p: FluxoConteudo, ctx: Contexto): AtorResolvido[] => {
  const usados = new Set<string>(p.atores.map((a) => (typeof a.posicao === 'string' ? a.posicao : '')));
  const livres = ORDEM_PADRAO.filter((l) => !usados.has(l));
  return p.atores.map((a, i) => {
    const pos = a.posicao ?? livres.shift() ?? ORDEM_PADRAO[i % 4];
    const [x, y] = typeof pos === 'string' ? LUGARES[pos] : pos;
    return {
      id: a.id,
      tipo: a.tipo,
      rotulo: a.rotulo,
      x,
      y,
      alt: TIPOS_ATOR[a.tipo].altura,
      cor: a.cor ? cor(a.cor) : undefined,
      q: ctx.tempo.q(a.quando, ctx.inicio + 0.3 + i * 0.4),
    };
  });
};

const cameraPadrao = (atores: AtorResolvido[], W: number, H: number) => {
  const vertical = H > W;
  const area = vertical
    ? {x0: 110, y0: H * 0.26, x1: W - 110, y1: H * 0.68}
    : {x0: W * 0.05, y0: H * 0.19, x1: W * 0.89, y1: H * 0.82};
  return enquadrar(
    atores.map((a) => ({x: a.x - 0.4, y: a.y - 0.4, w: 3.8, d: 3.8, h: a.alt + 1.6})),
    area,
    vertical ? 60 : 56,
  );
};

export const FluxoCena: React.FC<{p: FluxoConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => {
  const {t, tempo, W, H} = ctx;
  const vertical = H > W;
  const atores = resolverAtores(p, ctx);
  const porId = new Map(atores.map((a) => [a.id, a]));
  const base = p.camera ?? cameraPadrao(atores, W, H);
  const q0 = Math.min(...atores.map((a) => a.q));
  const zoom = p.zoom_inicial === false || q0 < ctx.inicio ? 1 : ease(fase(t, ctx.inicio, ctx.inicio + 2.4));
  // câmera que acompanha a ação: desliza ~22% na direção de quem está agindo
  const iso0 = criarIso(base);
  const focoDe = (ids: string[]): Ponto | null => {
    const pts = ids.map((id) => atores.find((a) => a.id === id)).filter(Boolean) as AtorResolvido[];
    if (!pts.length) return null;
    const ps = pts.map((a) => iso0.P(a.x + 1.5, a.y + 1.5, a.alt * 0.5));
    return [ps.reduce((s0, q) => s0 + q[0], 0) / ps.length, ps.reduce((s0, q) => s0 + q[1], 0) / ps.length];
  };
  const centroTela = focoDe(atores.map((a) => a.id))!;
  const focos: {q: number; p: Ponto}[] = [];
  atores.forEach((a) => focos.push({q: a.q, p: focoDe([a.id])!}));
  (p.eventos ?? []).forEach((ev, i) => {
    const ids = 'de' in ev ? [ev.de, ev.para] : 'ator' in ev ? [ev.ator] : [];
    const f = focoDe(ids);
    if (f) focos.push({q: tempo.q(ev.quando, ctx.inicio + 1.5 + i * 1.2), p: f});
  });
  focos.sort((a, b) => a.q - b.q);
  let fx = 0,
    fy = 0;
  {
    let ax = 0,
      ay = 0;
    for (const f of focos) {
      const k = ease(fase(t, f.q, f.q + 1.3));
      const tx = (f.p[0] - centroTela[0]) * 0.16,
        ty = Math.min(0, (f.p[1] - centroTela[1]) * 0.16);
      fx += (tx - ax) * k;
      fy += (ty - ay) * k;
      ax = tx;
      ay = ty;
    }
  }
  const iso = criarIso({cx: base.cx - fx, cy: lerp(base.cy + 15, base.cy, zoom) - fy, s: base.s * lerp(50 / 54, 1, zoom)});
  const e = iso.s / 54;
  const topo = (a: AtorResolvido, z: number): Ponto => iso.P(a.x + 1.5, a.y + 1.5, z);
  const meiaLarg = 3 * 0.866 * iso.s;

  const eventos: EventoFluxo[] = p.eventos ?? [];
  const svgAtras: React.ReactNode[] = [];
  const profundos: {k: number; el: React.ReactNode}[] = [];
  const svgFrente: React.ReactNode[] = [];
  const html: React.ReactNode[] = [];
  const sons: Som[] = [...sonsTitulo(p.titulo, ctx, ctx.inicio + 0.5)];
  const flutua = (i: number) => Math.sin(t * 1.6 + i * 1.7) * 3 * e;

  // chão da cidade
  const minX = Math.min(...atores.map((a) => a.x)) - 2.3,
    maxX = Math.max(...atores.map((a) => a.x)) + 3.8,
    minY = Math.min(...atores.map((a) => a.y)) - 2.2,
    maxY = Math.max(...atores.map((a) => a.y)) + 5.2;
  const aChao = easeOut(fase(t, Math.min(q0 - 0.3, ctx.inicio), Math.min(q0 - 0.3, ctx.inicio) + 0.8));
  svgAtras.push(<Chao key="chao" iso={iso} x0={minX} y0={minY} x1={maxX} y1={maxY} a={aChao} />);
  // rua na borda da frente, com carros passando sem parar
  const yRua = maxY - 1.55;
  svgAtras.push(<Estrada key="rua" iso={iso} x0={minX + 0.2} x1={maxX - 0.2} y={yRua} a={aChao * 0.8} />);
  const vao = maxX - minX + 2;
  [
    {v: 1.1, o: 0, c: COR.ambar, faixa: 0.15},
    {v: 0.8, o: 0.55, c: COR.teal, faixa: 0.15},
    {v: -0.95, o: 0.3, c: '#c9563f', faixa: 0.8},
  ].forEach((cr, j) => {
    const u = ((((t * cr.v) / vao + cr.o) % 1) + 1) % 1;
    const x = minX - 1 + u * vao;
    if (x < minX + 0.1 || x > maxX - 1.1) return;
    profundos.push({k: x + yRua + 0.5, el: <Carro key={`car${j}`} iso={iso} x={x} y={yRua + cr.faixa} cor={cr.c} alpha={aChao} />});
  });
  // sombras de nuvens atravessando o tabuleiro
  [0, 1].forEach((j) => {
    const vaoN = maxX - minX + 12;
    const u = ((t * 0.32 + j * vaoN * 0.5) % vaoN) - 6;
    const [nx, ny] = iso.P(minX + u, minY + (maxY - minY) * (0.3 + j * 0.4), 0);
    svgAtras.push(
      <g key={`nuvem${j}`} clipPath="url(#chao-clip)">
        <ellipse cx={nx} cy={ny} rx={3.2 * iso.s} ry={1.4 * iso.s} fill="url(#sombra-nuvem)" opacity={aChao} />
      </g>,
    );
  });
  svgAtras.unshift(
    <defs key="defs">
      <clipPath id="chao-clip">
        <polygon points={[iso.P(minX, minY, 0), iso.P(maxX, minY, 0), iso.P(maxX, maxY, 0), iso.P(minX, maxY, 0)].map((q) => q.join(',')).join(' ')} />
      </clipPath>
      <radialGradient id="sombra-nuvem">
        <stop offset="0" stopColor="#05080c" stopOpacity={0.32} />
        <stop offset="1" stopColor="#05080c" stopOpacity={0} />
      </radialGradient>
    </defs>,
  );

  // atores
  for (const a of atores) {
    const {Comp} = TIPOS_ATOR[a.tipo];
    profundos.push({k: a.x + a.y + 3, el: <Comp key={a.id} iso={iso} x={a.x} y={a.y} k={fase(t, a.q, a.q + 1)} t={t} cor={a.cor} />});
    // anel de poeira quando o prédio "pousa"
    const kp = fase(t, a.q + 0.55, a.q + 1.35);
    if (kp > 0 && kp < 1) {
      const [px0, py0] = iso.P(a.x + 1.5, a.y + 1.5, 0);
      svgAtras.push(
        <ellipse key={`poeira-${a.id}`} cx={px0} cy={py0} rx={(1.6 + kp * 1.6) * iso.s} ry={(0.8 + kp * 0.8) * iso.s} fill="none" stroke={COR.texto2} strokeWidth={3} opacity={0.35 * (1 - kp)} />,
      );
    }
    const [lx, ly] = topo(a, a.alt + 1.25);
    html.push(<Pilula key={`r-${a.id}`} txt={a.rotulo} x={lx} y={ly + flutua(a.x) * 0.6} px={30} alpha={easeOut(fase(t, a.q + 1.0, a.q + 1.6))} />);
    sons.push({tipo: 'pop', t: a.q + 0.1, vol: 0.6}, {tipo: 'baque', t: a.q + 0.7, vol: 0.55});
  }

  // centro do tabuleiro (para curvar as setas para fora)
  const centro = atores.reduce<Ponto>((s, a) => {
    const p0 = topo(a, a.alt);
    return [s[0] + p0[0] / atores.length, s[1] + p0[1] / atores.length];
  }, [0, 0]);

  const empilhar = new Map<string, number>();

  eventos.forEach((ev, i) => {
    const padrao = ctx.inicio + 1.5 + i * 1.2;
    const q = tempo.q(ev.quando, padrao);
    switch (ev.tipo) {
      case 'seta': {
        const A = porId.get(ev.de),
          B = porId.get(ev.para);
        if (!A || !B) return;
        let a = topo(A, A.alt + 0.5),
          b = topo(B, B.alt + 0.4);
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          dl = Math.hypot(dx, dy) || 1;
        a = [a[0] + (dx / dl) * 60 * e, a[1] + (dy / dl) * 60 * e + 20 * e];
        b = [b[0] - (dx / dl) * 60 * e, b[1] - (dy / dl) * 60 * e + 20 * e];
        let curva = ev.curva;
        if (curva === undefined) {
          const m = 90 * e;
          const c1 = curvaQuadratica(a, b, m)(0.5),
            c2 = curvaQuadratica(a, b, -m)(0.5);
          const d1 = Math.hypot(c1[0] - centro[0], c1[1] - centro[1]),
            d2 = Math.hypot(c2[0] - centro[0], c2[1] - centro[1]);
          curva = d1 >= d2 ? m : -m;
        }
        const curvaF = curvaQuadratica(a, b, curva);
        const prog = ease(fase(t, q, q + (ev.desenho ?? 1.0)));
        const c = cor(ev.cor, COR.ambar);
        const riscar = ev.riscar_quando !== undefined ? fase(t, tempo.q(ev.riscar_quando, q + 2), tempo.q(ev.riscar_quando, q + 2) + 0.6) : 0;
        const tSome = ev.sumir_quando !== undefined ? tempo.q(ev.sumir_quando, q + 3) : Infinity;
        const alpha = 1 - ease(fase(t, tSome, tSome + 1.2)) * 0.85;
        svgFrente.push(<Seta key={`s${i}`} q={curvaF} prog={prog} cor={c} alpha={alpha} riscada={riscar} />);
        // pulsos correndo pela seta depois de desenhada (o dinheiro/dívida "flui")
        if (prog >= 1 && alpha > 0.5 && riscar <= 0) {
          [0, 0.5].forEach((o, j) => {
            const u = ((t - q) * 0.55 + o) % 1;
            const [px1, py1] = curvaF(u);
            svgFrente.push(<circle key={`pulso${i}-${j}`} cx={px1} cy={py1} r={7 * e} fill={c} opacity={0.9 * Math.sin(Math.PI * u) * alpha} />);
          });
        }
        sons.push({tipo: 'whoosh', t: q, vol: 0.7});
        if (ev.riscar_quando !== undefined) sons.push({tipo: 'carimbo', t: tempo.q(ev.riscar_quando, q + 2)});
        if (ev.rotulo) {
          const m = curvaF(0.5);
          html.push(<Pilula key={`sr${i}`} txt={ev.rotulo} x={m[0]} y={m[1] + flutua(i + 3)} px={27} cor={c} borda={c} alpha={alpha * easeOut((prog - 0.5) * 2)} />);
        }
        return;
      }
      case 'moedas': {
        const A = porId.get(ev.de),
          B = porId.get(ev.para);
        if (!A || !B) return;
        const [ax, ay] = topo(A, A.alt - 0.2),
          [bx0, by0] = topo(B, B.alt + 0.6);
        const bx = bx0 + 40 * e * Math.sign(bx0 - ax || 1),
          by = by0 - 30 * e;
        const n = ev.quantidade ?? 6;
        for (let j = 0; j < n; j++) {
          const k = ease(fase(t, q + j * 0.16, q + 1.2 + j * 0.16));
          if (k <= 0) continue;
          const x = lerp(ax, bx, k),
            y = lerp(ay, by, k) - Math.sin(k * Math.PI) * 170 * e;
          svgFrente.push(<Moeda key={`m${i}-${j}`} x={x} y={y} r={24 * e} alpha={k < 1 ? 1 : 0.9} giro={k < 1 ? t * 9 + j : 0} />);
        }
        for (let j = 0; j < Math.min(n, 4); j++) sons.push({tipo: 'moeda', t: q + 1.15 + j * 0.16, vol: 0.55});
        return;
      }
      case 'selo': {
        const A = porId.get(ev.ator);
        if (!A) return;
        let lado: string = ev.lado ?? 'direita';
        // no vertical não há espaço nas laterais
        if (vertical && lado === 'direita') lado = 'cima';
        if (vertical && lado === 'esquerda') lado = 'baixo';
        let chave = `${A.id}:${lado}`;
        let n = empilhar.get(chave) ?? 0;
        let pos = posicaoAoLado(iso, A, lado, meiaLarg);
        // a faixa de baixo é das legendas: se o selo cairia nela, vai para cima do prédio
        if (pos.y + n * 64 * e > H * 0.78 && lado !== 'cima') {
          // lado de fora do tabuleiro (o centro costuma ter setas e rótulos)
          lado = vertical ? 'cima' : topo(A, 0)[0] > centro[0] ? 'direita' : 'esquerda';
          pos = posicaoAoLado(iso, A, lado, meiaLarg);
          chave = `${A.id}:${lado}`;
          n = empilhar.get(chave) ?? 0;
        }
        empilhar.set(chave, n + 1);
        const c = cor(ev.cor, COR.texto);
        const fim = ev.ate !== undefined ? tempo.q(ev.ate, Infinity) : Infinity;
        const sai = 1 - easeOut(fase(t, fim, fim + 0.5));
        html.push(
          <Pilula
            key={`se${i}`}
            txt={ev.texto}
            x={pos.x}
            y={pos.y + (lado === 'cima' ? -1 : 1) * n * 64 * e + flutua(i)}
            ancora={pos.ancora}
            px={30}
            cor={c}
            borda={ev.cor ? c : COR.chaoBorda}
            escala={back(fase(t, q, q + 0.6))}
            alpha={clamp(fase(t, q, q + 0.2)) * sai}
          />,
        );
        sons.push({tipo: 'pop', t: q});
        return;
      }
      case 'relogio': {
        const A = porId.get(ev.ator);
        if (!A) return;
        const esquerda = (ev.lado ?? 'esquerda') !== 'direita';
        const [tx, yBase] = topo(A, 0);
        const x = vertical ? tx : tx + (esquerda ? -1 : 1) * 1.43 * meiaLarg;
        const y = vertical ? yBase + meiaLarg * 0.95 : topo(A, A.alt * 0.53)[1];
        svgFrente.push(<Relogio key={`rl${i}`} x={x} y={y} r={38 * e} t={t} alpha={easeOut(fase(t, q, q + 0.5))} />);
        sons.push({tipo: 'tique', t: q}, {tipo: 'tique', t: q + 0.5}, {tipo: 'tique', t: q + 1.0}, {tipo: 'tique', t: q + 1.5});
        if (ev.texto) html.push(<Pilula key={`rt${i}`} txt={ev.texto} x={x} y={y + 80 * e + 0.0} px={24} cor={COR.texto2} alpha={easeOut(fase(t, q + 0.2, q + 0.7))} />);
        return;
      }
      case 'entrega': {
        const A = porId.get(ev.de),
          B = porId.get(ev.para);
        if (!A || !B) return;
        const y = Math.max(A.y, B.y) + 2.2;
        const x0 = Math.min(A.x, B.x) + 0.6,
          x1 = Math.max(A.x, B.x) + 1.0;
        svgAtras.push(<Estrada key={`e${i}`} iso={iso} x0={x0} x1={x1} y={y} a={easeOut(fase(t, q, q + 0.7))} />);
        sons.push({tipo: 'whoosh_grave', t: q + 0.2, vol: 0.8}, {tipo: 'baque', t: q + 2.9, vol: 0.5});
        if (t > q + 0.1) {
          const ida = ease(fase(t, q + 0.2, q + 2.9));
          const ini = A.x + 1.6,
            fimX = B.x - 2.5;
          const px = lerp(ini, fimX, ida);
          const carga = 1 - fase(t, q + 3.0, q + 3.9);
          profundos.push({k: px + 1.4 + y + 0.55, el: <Caminhao key={`c${i}`} iso={iso} px={px} y={y + 0.1} carga={carga} />});
        }
        return;
      }
      case 'check': {
        const k = back(fase(t, q, q + 0.6));
        sons.push({tipo: 'sino', t: q, vol: 0.8});
        if (k <= 0) return;
        const x = W - 330 * (W / 1920),
          y = 300;
        svgFrente.push(<Check key={`ck${i}`} x={x} y={y} k={k} cor={cor(ev.cor, COR.verde)} />);
        html.push(<Texto key={`ct${i}`} txt={ev.texto} x={x} y={y + 95} px={38} peso={800} alinh="center" alpha={clamp(k)} />);
        if (ev.sub) {
          const qs = tempo.q(ev.sub_quando, q + 0.6);
          html.push(<Texto key={`cs${i}`} txt={ev.sub} x={x} y={y + 140} px={28} peso={500} cor={COR.texto2} alinh="center" alpha={easeOut(fase(t, qs, qs + 0.6))} />);
        }
        return;
      }
    }
  });

  profundos.sort((a, b) => a.k - b.k);

  return (
    <Palco
      fundo={fundo}
      sons={sons}
      hud={<TituloDaCena titulo={p.titulo} ctx={ctx} padrao={ctx.inicio + 0.5} />}
      svg={
        <>
          {svgAtras}
          {profundos.map((p0) => p0.el)}
          {svgFrente}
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

const posicaoAoLado = (iso: Iso, a: AtorResolvido, lado: string, meiaLarg: number): {x: number; y: number; ancora: Ancora} => {
  const [x, y] = iso.P(a.x + 1.5, a.y + 1.5, a.alt);
  const e = iso.s / 54;
  switch (lado) {
    case 'esquerda':
      return {x: x - meiaLarg * 0.5, y: y - 10 * e, ancora: 'direita'};
    case 'cima': {
      const [, yc] = iso.P(a.x + 1.5, a.y + 1.5, a.alt + 2.4);
      return {x, y: yc, ancora: 'centro'};
    }
    case 'baixo': {
      const [, yb] = iso.P(a.x + 1.5, a.y + 1.5, 0);
      return {x, y: yb + meiaLarg * 0.85, ancora: 'centro'};
    }
    default:
      return {x: x + meiaLarg * 0.5, y: y - 10 * e, ancora: 'esquerda'};
  }
};

export const FluxoEntreAtores: React.FC<FluxoConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <FluxoCena p={props} ctx={ctx} />;
};
