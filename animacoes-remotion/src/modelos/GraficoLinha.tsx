import type {Som} from '../estilo/som';
import React from 'react';
import {COR, cor} from '../estilo/tokens';
import {Palco, Pilula, Texto} from '../iso/primitivas';
import {back, clamp, ease, easeOut, fase, lerp} from '../tempo/curvas';
import type {BaseTempo} from '../tempo/quando';
import {sonsTitulo, TituloDaCena, useContexto, type Contexto} from './comum';
import type {GraficoLinhaConteudo} from './esquemas';
import {formatar} from './NumeroGrande';

// Série temporal desenhada aos poucos, com marcações de eventos e trecho em destaque.

const passoBonito = (bruto: number) => {
  const p = Math.pow(10, Math.floor(Math.log10(bruto)));
  const n = bruto / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

export const GraficoLinhaCena: React.FC<{p: GraficoLinhaConteudo; ctx: Contexto; fundo?: boolean}> = ({p, ctx, fundo = true}) => {
  const {t, tempo, W, H} = ctx;
  const vertical = H > W;
  const pts = p.pontos;
  const n = pts.length;
  const c = cor(p.cor, COR.ambar);
  const fmt = (v: number) => `${p.prefixo ?? ''}${formatar(v, p.casas)}${p.sufixo ?? ''}`;

  // área do gráfico
  const x0 = vertical ? 170 : 230,
    x1 = vertical ? W - 90 : W - 190,
    y0 = vertical ? H * 0.3 : 300,
    y1 = vertical ? H * 0.68 : 830;

  // escala y
  const ys = pts.map((q) => q.y);
  let lo = Math.min(0, ...ys),
    hi = Math.max(...ys);
  if (hi === lo) hi = lo + 1;
  const passo = passoBonito((hi - lo) / 4);
  lo = Math.floor(lo / passo) * passo;
  hi = Math.ceil((hi * 1.05) / passo) * passo;
  const X = (i: number) => lerp(x0, x1, n === 1 ? 0.5 : i / (n - 1));
  const Y = (v: number) => lerp(y1, y0, (v - lo) / (hi - lo));
  const idx = (rot: string) => pts.findIndex((q) => q.x === rot);

  // progresso do desenho
  const q = tempo.q(p.quando, ctx.inicio + 0.6);
  const fim = tempo.q(p.ate, Math.max(q + 1.5, Math.min(q + 1.2 + n * 0.35, ctx.tempo.duracao - 1)));
  const prog = ease(fase(t, q, fim));
  const f = prog * (n - 1);
  const iUlt = Math.floor(f);
  const frac = f - iUlt;
  const cabeca: [number, number] =
    iUlt >= n - 1 ? [X(n - 1), Y(pts[n - 1].y)] : [lerp(X(iUlt), X(iUlt + 1), frac), lerp(Y(pts[iUlt].y), Y(pts[iUlt + 1].y), frac)];
  const valorCabeca = iUlt >= n - 1 ? pts[n - 1].y : lerp(pts[iUlt].y, pts[iUlt + 1].y, frac);

  const caminho = (ini: number, ate: number) => {
    // pontos de ini até ate (índices fracionários), limitado ao progresso
    const fimF = Math.min(ate, f);
    if (fimF <= ini) return '';
    const lista: [number, number][] = [];
    for (let i = Math.ceil(ini); i <= Math.floor(fimF); i++) lista.push([X(i), Y(pts[i].y)]);
    if (!Number.isInteger(ini)) {
      const a = Math.floor(ini);
      lista.unshift([lerp(X(a), X(a + 1), ini - a), lerp(Y(pts[a].y), Y(pts[a + 1].y), ini - a)]);
    }
    if (!Number.isInteger(fimF)) {
      const a = Math.floor(fimF);
      lista.push([lerp(X(a), X(a + 1), fimF - a), lerp(Y(pts[a].y), Y(pts[a + 1].y), fimF - a)]);
    }
    return lista.map((pt, i) => `${i ? 'L' : 'M'}${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(' ');
  };
  const linha = caminho(0, n - 1);
  const area = linha ? `${linha} L${cabeca[0].toFixed(1)},${y1} L${x0},${y1} Z` : '';

  const eixo = easeOut(fase(t, ctx.inicio, ctx.inicio + 0.6));
  const grade: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += passo) grade.push(v);
  const cada = Math.max(1, Math.ceil(n / (vertical ? 6 : 12)));

  // destaque
  const d = p.destaque;
  const dIni = d ? idx(d.de) : -1,
    dFim = d ? idx(d.ate) : -1;
  const dCor = cor(d?.cor, COR.vermelho);
  const temDestaque = d && dIni >= 0 && dFim > dIni;

  const html: React.ReactNode[] = [];
  const svgEventos: React.ReactNode[] = [];
  (p.eventos ?? []).forEach((ev, j) => {
    const i = idx(ev.x);
    if (i < 0) return;
    const qe = tempo.q(ev.quando, lerp(q, fim, i / Math.max(1, n - 1)));
    const a = easeOut(fase(t, qe, qe + 0.4));
    if (a <= 0) return;
    const x = X(i);
    svgEventos.push(<line key={`e${j}`} x1={x} x2={x} y1={y0 - 10} y2={y1} stroke={COR.texto2} strokeWidth={2} strokeDasharray="8 8" opacity={0.6 * a} />);
    html.push(<Pilula key={`ep${j}`} txt={ev.texto} x={x} y={y0 - 40 - (j % 2) * 58} px={vertical ? 28 : 26} escala={back(fase(t, qe, qe + 0.5))} alpha={a} />);
  });
  if (temDestaque && d!.texto && f >= dIni) {
    const meio = Math.round((dIni + dFim) / 2);
    const k = back(fase(f, dIni, Math.min(dFim, dIni + 1)));
    html.push(
      <Pilula
        key="dt"
        txt={d!.texto}
        x={X(meio) + 30}
        y={Y(pts[meio].y) + 64}
        px={30}
        cor={dCor}
        borda={dCor}
        escala={k}
        alpha={clamp(k)}
      />,
    );
  }

  const sons: Som[] = [...sonsTitulo(p.titulo, ctx, ctx.inicio + 0.2), {tipo: 'whoosh', t: q, vol: 0.5}];
  if (n <= 16) for (let i = 1; i < n; i++) sons.push({tipo: 'tique', t: q + ((fim - q) * i) / (n - 1), vol: 0.45});
  (p.eventos ?? []).forEach((ev) => {
    const i = idx(ev.x);
    if (i >= 0) sons.push({tipo: 'pop', t: tempo.q(ev.quando, lerp(q, fim, i / Math.max(1, n - 1))), vol: 0.8});
  });
  if (temDestaque) sons.push({tipo: 'erro', t: q + ((fim - q) * dIni) / Math.max(1, n - 1), vol: 0.6});
  // anel pulsando na ponta da linha
  const anel = (t * 0.9) % 1;

  return (
    <Palco
      fundo={fundo}
      sons={sons}
      hud={<TituloDaCena titulo={p.titulo} ctx={ctx} padrao={ctx.inicio + 0.2} />}
      svg={
        <>
          <defs>
            <linearGradient id="gl-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={c} stopOpacity={0.28} />
              <stop offset="1" stopColor={c} stopOpacity={0} />
            </linearGradient>
          </defs>
          <g opacity={eixo}>
            {grade.map((v, i) => (
              <line key={i} x1={x0} x2={x1} y1={Y(v)} y2={Y(v)} stroke={COR.chaoBorda} strokeWidth={v === 0 ? 3 : 1.5} />
            ))}
          </g>
          {svgEventos}
          {area ? <path d={area} fill="url(#gl-area)" /> : null}
          {linha ? <path d={linha} fill="none" stroke={c} strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" /> : null}
          {temDestaque ? (
            <path d={caminho(dIni, dFim)} fill="none" stroke={dCor} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          {prog > 0 ? (
            <>
              <circle cx={cabeca[0]} cy={cabeca[1]} r={16} fill={c} opacity={0.25} />
              <circle cx={cabeca[0]} cy={cabeca[1]} r={12 + anel * 30} fill="none" stroke={c} strokeWidth={3} opacity={0.6 * (1 - anel)} />
              <circle cx={cabeca[0]} cy={cabeca[1]} r={9} fill={COR.texto} stroke={c} strokeWidth={4} />
            </>
          ) : null}
        </>
      }
      html={
        <>
          {grade.map((v, i) => (
            <Texto key={`g${i}`} txt={fmt(v)} x={x0 - 18} y={Y(v)} px={vertical ? 28 : 24} peso={500} cor={COR.texto2} alinh="right" meio alpha={eixo} />
          ))}
          {pts.map((pt, i) =>
            i % cada === 0 || i === n - 1 ? (
              <Texto key={`x${i}`} txt={pt.x} x={X(i)} y={y1 + 36} px={vertical ? 30 : 24} peso={600} cor={COR.texto2} alinh="center" meio alpha={eixo} />
            ) : null,
          )}
          {html}
          {prog > 0 ? (
            <Pilula txt={fmt(valorCabeca)} x={cabeca[0]} y={cabeca[1] - 52} px={30} peso={800} cor={COR.fundo1} fundo={c} borda={null} ancora={cabeca[0] > x1 - 120 ? 'direita' : 'centro'} />
          ) : null}
        </>
      }
    />
  );
};

export const GraficoLinha: React.FC<GraficoLinhaConteudo & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  return <GraficoLinhaCena p={props} ctx={ctx} />;
};
