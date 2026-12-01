// Sincronia com a narração.
//
// Cada elemento de um modelo pode ter `quando`, que aceita:
//   - número (JSON): segundos desde o início da cena (negativo = já estava na tela)
//   - "palavra": quando essa palavra começa a ser narrada (texto é sempre palavra, até "1927")
//   - "duas palavras": sequência de palavras seguidas
//   - "palavra#2": a 2ª ocorrência
//   - "palavra+0.4" / "palavra-0.3": com deslocamento em segundos
//   - "palavra@fim": quando a palavra termina
//
// Fonte das palavras, em ordem de preferência:
//   1. `alinhamento` (ElevenLabs with-timestamps convertido em palavras)
//   2. `narracao` (texto) distribuído proporcionalmente pela duração
// Se a palavra não for encontrada, usa o `padrao` de quem chamou.

export type PalavraTempo = {palavra: string; inicio: number; fim: number};

export type Quando = number | string | undefined | null;

export type BaseTempo = {
  duracao: number;
  alinhamento?: PalavraTempo[] | null;
  narracao?: string | null;
};

/** Pausa que o pipeline adiciona ao fim de cada narração. */
export const PAUSA_FINAL = 0.35;

export const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();

const tokens = (s: string) => normalizar(s).split(' ').filter(Boolean);

/** Distribui as palavras do texto pela duração, proporcional ao tamanho. */
export const alinhamentoProporcional = (texto: string, duracao: number): PalavraTempo[] => {
  const brutas = texto.split(/\s+/).filter(Boolean);
  const pesos = brutas.map((p) => p.length + 1);
  const total = pesos.reduce((a, b) => a + b, 0) || 1;
  const fala = Math.max(0.1, duracao - PAUSA_FINAL);
  let c = 0;
  return brutas.map((palavra, i) => {
    const d = (fala * pesos[i]) / total;
    const r = {palavra, inicio: c, fim: c + d};
    c += d;
    return r;
  });
};

type Indexada = PalavraTempo & {norm: string[]};

const indexar = (lista: PalavraTempo[]): Indexada[] => {
  // uma palavra do alinhamento pode virar mais de um token ("R$97" -> r, 97)
  const out: Indexada[] = [];
  for (const p of lista) {
    const ts = tokens(p.palavra);
    if (ts.length === 0) continue;
    out.push({...p, norm: ts});
  }
  return out;
};

const ESPEC = /^(.*?)(?:#(\d+))?(@fim)?(?:([+-]\d+(?:[.,]\d+)?))?$/;

export type Tempo = {
  /** Resolve um `quando` para segundos. */
  q: (spec: Quando, padrao: number) => number;
  /** Tempos de cada palavra de um trecho, procurando a partir de `aPartirDe`. */
  trecho: (texto: string, aPartirDe?: number) => (number | null)[];
  palavras: PalavraTempo[];
  duracao: number;
};

export const criarTempo = (base: BaseTempo): Tempo => {
  const fonte =
    base.alinhamento && base.alinhamento.length > 0
      ? base.alinhamento
      : base.narracao
        ? alinhamentoProporcional(base.narracao, base.duracao)
        : [];
  const idx = indexar(fonte);
  // lista plana de tokens apontando para a palavra de origem
  const plano: {tok: string; p: Indexada}[] = [];
  for (const p of idx) for (const tok of p.norm) plano.push({tok, p});

  const achar = (alvo: string[], ocorrencia: number, inicioMin = -Infinity): Indexada | null => {
    if (alvo.length === 0) return null;
    const tentar = (prefixo: boolean) => {
      let n = 0;
      for (let i = 0; i + alvo.length <= plano.length; i++) {
        if (plano[i].p.inicio < inicioMin) continue;
        let ok = true;
        for (let j = 0; j < alvo.length; j++) {
          const tok = plano[i + j].tok;
          const ultimo = j === alvo.length - 1;
          if (!(tok === alvo[j] || (prefixo && ultimo && tok.startsWith(alvo[j])))) {
            ok = false;
            break;
          }
        }
        if (ok && ++n === ocorrencia) return plano[i].p;
      }
      return null;
    };
    return tentar(false) ?? tentar(true);
  };

  const q = (spec: Quando, padrao: number): number => {
    if (spec === undefined || spec === null || spec === '') return padrao;
    if (typeof spec === 'number') return spec;
    // texto é sempre palavra ("1927" é o ano narrado, não 1927 segundos)
    const m = spec.trim().match(ESPEC);
    if (!m) return padrao;
    const [, texto, oc, fim, desl] = m;
    const p = achar(tokens(texto), oc ? parseInt(oc, 10) : 1);
    if (!p) return padrao;
    const d = desl ? Number(desl.replace(',', '.')) : 0;
    return (fim ? p.fim : p.inicio) + d;
  };

  const trecho = (texto: string, aPartirDe = -Infinity) => {
    let cursor = aPartirDe;
    return texto
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => {
        const p = achar(tokens(w), 1, cursor);
        if (!p) return null;
        cursor = p.inicio + 0.001;
        return p.inicio;
      });
  };

  return {q, trecho, palavras: fonte, duracao: base.duracao};
};

/**
 * Preenche os buracos de uma lista de tempos (palavras não encontradas)
 * interpolando entre `ini` e `fim`.
 */
export const completarTempos = (ts: (number | null)[], ini: number, fim: number): number[] => {
  const n = ts.length;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const v = ts[i];
    if (v !== null) {
      out[i] = v;
      continue;
    }
    let a = i - 1;
    while (a >= 0 && ts[a] === null) a--;
    let b = i + 1;
    while (b < n && ts[b] === null) b++;
    const ta = a >= 0 ? (ts[a] as number) : ini;
    const tb = b < n ? (ts[b] as number) : fim;
    const ia = a >= 0 ? a : -1;
    const ib = b < n ? b : n;
    out[i] = ta + ((tb - ta) * (i - ia)) / (ib - ia);
  }
  return out;
};
