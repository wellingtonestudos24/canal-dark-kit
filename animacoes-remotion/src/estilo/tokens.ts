// Identidade visual das animações (cores, fontes e tamanhos)

export const COR = {
  fundo1: '#0f151c',
  fundo2: '#18222d',
  chao: '#1d2833',
  chaoBorda: '#2a3846',
  texto: '#eef1f4',
  texto2: '#9aa8b6',
  ambar: '#f2b33d',
  vermelho: '#e5675c',
  verde: '#5dbb8a',
  teal: '#3fb6a8',
  fornecedor: '#5b7fa6',
  loja: '#c9563f',
  banco: '#d9d2c3',
  governo: '#8f8a7e',
  predio: '#6c7f94',
  caixa: '#a77b4a',
  caminhao: '#e8e4dc',
  moeda: '#f2b33d',
  madeira: '#7a5a3c',
  cartao: 'rgba(24,34,45,.96)',
  pilula: 'rgba(15,21,28,.88)',
  sombra: 'rgba(10,14,20,.55)',
} as const;

export const FONTE = "Inter, 'Helvetica Neue', Arial, sans-serif";

/** Cores que os roteiros podem pedir pelo nome. */
export const CORES_NOMEADAS = {
  ambar: COR.ambar,
  vermelho: COR.vermelho,
  verde: COR.verde,
  teal: COR.teal,
  texto: COR.texto,
  cinza: COR.texto2,
  azul: COR.fornecedor,
} as const;

export type NomeCor = keyof typeof CORES_NOMEADAS;

/** Aceita um nome do catálogo ou um hex (#rrggbb). */
export const cor = (c: string | undefined, padrao: string = COR.ambar): string => {
  if (!c) return padrao;
  if (c in CORES_NOMEADAS) return CORES_NOMEADAS[c as NomeCor];
  return c;
};

const hex = (c: string): [number, number, number] => {
  const n = parseInt(c.slice(1, 7), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

/**
 * Variação de tom: f < 1 escurece, f > 1 clareia em direção ao branco.
 * Topo das caixas = 1,08; face +y = 0,82; face +x = 0,62.
 */
export const tom = (c: string, f: number, alpha = 1): string => {
  const [r, g, b] = hex(c);
  const m = (v: number) => Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f);
  return `rgba(${m(r)},${m(g)},${m(b)},${alpha})`;
};

/** Faixa inferior reservada às legendas do pipeline (fração da altura). */
export const FAIXA_LEGENDA = 900 / 1080;
