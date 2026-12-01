import {z} from 'zod';

// ------------------------------------------------------------------ comuns

/** Segundos (número) ou palavra da narração ("dívida", "dívida#2", "dívida+0.4", "dívida@fim"). */
export const zQuando = z.union([z.number(), z.string()]).optional();

/** Nome do catálogo (ambar, vermelho, verde, teal, azul, cinza, texto) ou hex #rrggbb. */
export const zCor = z.string().optional();

export const zPalavra = z.object({
  palavra: z.string(),
  inicio: z.number(),
  fim: z.number(),
});

/** Todo modelo recebe isto do pipeline. */
export const zBase = z.object({
  duracao: z.number().positive(),
  alinhamento: z.array(zPalavra).optional(),
  narracao: z.string().optional(),
});

export const zTituloSecao = z.object({
  texto: z.string(),
  sub: z.string().optional(),
  quando: zQuando,
  /** Começa grande no centro e depois vai para o canto. */
  grande: z.boolean().optional(),
  /** Quando o título grande sai do centro (padrão: 2,4 s depois de entrar). */
  grande_ate: zQuando,
});

// ------------------------------------------------------------------ Citacao

export const zCitacaoConteudo = z.object({
  texto: z.string(),
  /** Trecho do texto pintado de vermelho (precisa estar contido em `texto`). */
  destaque: z.string().optional(),
  autor: z.string(),
  cargo: z.string().optional(),
  selo: z.object({texto: z.string(), quando: zQuando}).optional(),
  /** Quando o cartão entra. */
  quando: zQuando,
  autor_quando: zQuando,
  /** Sem alinhamento, as palavras são distribuídas entre estes dois tempos. */
  texto_quando: zQuando,
  texto_ate: zQuando,
});

export const zCitacao = zBase.extend(zCitacaoConteudo.shape);

// ------------------------------------------------------------------ FluxoEntreAtores

export const TIPOS_ATOR = ['fabrica', 'loja', 'banco', 'governo', 'predio', 'pessoas', 'aviao', 'aeroporto', 'tribunal', 'plataforma'] as const;
export const POSICOES = ['esquerda', 'direita', 'fundo', 'frente'] as const;
export const LADOS = ['direita', 'esquerda', 'cima', 'baixo'] as const;

export const zAtor = z.object({
  id: z.string(),
  tipo: z.enum(TIPOS_ATOR),
  rotulo: z.string(),
  /** Lugar no tabuleiro, ou coordenadas [x, y] do mundo. */
  posicao: z.union([z.enum(POSICOES), z.tuple([z.number(), z.number()])]).optional(),
  cor: zCor,
  quando: zQuando,
});

const zSeta = z.object({
  tipo: z.literal('seta'),
  de: z.string(),
  para: z.string(),
  rotulo: z.string().optional(),
  cor: zCor,
  quando: zQuando,
  /** Risco vermelho por cima ("não deve mais"). */
  riscar_quando: zQuando,
  /** Esmaece a seta (fica 15% visível). */
  sumir_quando: zQuando,
  /** Curvatura em px (sinal escolhe o lado). Padrão: curva para fora do tabuleiro. */
  curva: z.number().optional(),
  /** Duração do desenho em segundos. */
  desenho: z.number().optional(),
});

const zMoedas = z.object({
  tipo: z.literal('moedas'),
  de: z.string(),
  para: z.string(),
  quantidade: z.number().int().min(1).max(12).optional(),
  quando: zQuando,
});

const zSelo = z.object({
  tipo: z.literal('selo'),
  ator: z.string(),
  texto: z.string(),
  cor: zCor,
  lado: z.enum(LADOS).optional(),
  quando: zQuando,
  ate: zQuando,
});

const zRelogio = z.object({
  tipo: z.literal('relogio'),
  ator: z.string(),
  texto: z.string().optional(),
  lado: z.enum(LADOS).optional(),
  quando: zQuando,
});

const zEntrega = z.object({
  tipo: z.literal('entrega'),
  de: z.string(),
  para: z.string(),
  quando: zQuando,
});

const zCheck = z.object({
  tipo: z.literal('check'),
  texto: z.string(),
  sub: z.string().optional(),
  quando: zQuando,
  sub_quando: zQuando,
  cor: zCor,
});

export const zEventoFluxo = z.discriminatedUnion('tipo', [zSeta, zMoedas, zSelo, zRelogio, zEntrega, zCheck]);

export const zFluxoConteudo = z.object({
  titulo: zTituloSecao.optional(),
  atores: z.array(zAtor).min(1).max(4),
  eventos: z.array(zEventoFluxo).default([]),
  /** Aproximação suave da câmera no começo. */
  zoom_inicial: z.boolean().optional(),
  camera: z.object({cx: z.number(), cy: z.number(), s: z.number()}).optional(),
});

export const zFluxoEntreAtores = zBase.extend(zFluxoConteudo.shape);

// ------------------------------------------------------------------ CaixasDoBalanco

export const zCaixa = z.object({
  id: z.string(),
  rotulo: z.string(),
  /** Explicação curta embaixo da caixa. */
  legenda: z.string().optional(),
  /** azul, vermelho, verde, ambar, teal ou hex. */
  cor: zCor,
  quando: zQuando,
});

export const zCubo = z.object({
  rotulo: z.string().optional(),
  cor: zCor,
  quando: zQuando,
  /** Onde aparece: "centro" (flutuando) ou o id de uma caixa. */
  em: z.string().optional(),
  /** Balança entre as duas primeiras caixas, indeciso. */
  duvida: z.object({quando: zQuando, ate: zQuando}).optional(),
  /** Para onde vai e quando: id de caixa, "centro" ou "sumir". */
  movimentos: z.array(z.object({para: z.string(), quando: zQuando})).default([]),
});

export const zCaixasConteudo = z.object({
  titulo: zTituloSecao.optional(),
  caixas: z.array(zCaixa).min(2).max(3),
  cubos: z.array(zCubo).max(4).default([]),
  /** Contorno tracejado pulsando: "deveria estar aqui". */
  fantasmas: z.array(z.object({caixa: z.string(), rotulo: z.string().optional(), quando: zQuando})).default([]),
  pergunta: z.object({quando: zQuando, ate: zQuando}).optional(),
  /** Cartão de citação à direita (as caixas deslizam para a esquerda). */
  cartao: zCitacaoConteudo.optional(),
});

export const zCaixasDoBalanco = zBase.extend(zCaixasConteudo.shape);

export type CitacaoConteudo = z.input<typeof zCitacaoConteudo>;
export type FluxoConteudo = z.input<typeof zFluxoConteudo>;
export type CaixasConteudo = z.input<typeof zCaixasConteudo>;
export type EventoFluxo = z.input<typeof zEventoFluxo>;
export type TituloSecaoP = z.input<typeof zTituloSecao>;

// ================================================================== modelos da etapa 7

const zFormato = {
  /** Texto antes do número ("R$ "). */
  prefixo: z.string().optional(),
  /** Texto depois do número (" bi", "%", " aviões"). */
  sufixo: z.string().optional(),
  /** Casas decimais. */
  casas: z.number().int().min(0).max(3).optional(),
};

// ------------------------------------------------------------------ NumeroGrande
export const zNumeroConteudo = z.object({
  titulo: zTituloSecao.optional(),
  valor: z.number(),
  ...zFormato,
  /** Explicação curta embaixo do número. */
  legenda: z.string().optional(),
  /** Comparação em destaque ("= 2× o lucro de 2019"). */
  comparacao: z.object({texto: z.string(), quando: zQuando}).optional(),
  cor: zCor,
  /** Objeto isométrico acima do número (um tipo de ator ou "cubo"). */
  simbolo: z.string().optional(),
  quando: zQuando,
  /** Segundos da contagem (padrão 1,6). */
  contagem: z.number().optional(),
});
export const zNumeroGrande = zBase.extend(zNumeroConteudo.shape);

// ------------------------------------------------------------------ GraficoLinha
export const zGraficoLinhaConteudo = z.object({
  titulo: zTituloSecao.optional(),
  /** Pontos em ordem: rótulo do eixo x ("2001") e valor. */
  pontos: z.array(z.object({x: z.string(), y: z.number()})).min(2).max(40),
  ...zFormato,
  cor: zCor,
  /** Marcações verticais de eventos num ponto do eixo x. */
  eventos: z.array(z.object({x: z.string(), texto: z.string(), quando: zQuando})).default([]),
  /** Trecho pintado em outra cor (queda ou subida), entre dois rótulos do eixo x. */
  destaque: z.object({de: z.string(), ate: z.string(), texto: z.string().optional(), cor: zCor}).optional(),
  /** Começo e fim do desenho da linha. */
  quando: zQuando,
  ate: zQuando,
});
export const zGraficoLinha = zBase.extend(zGraficoLinhaConteudo.shape);

// ------------------------------------------------------------------ GraficoBarras
export const zGraficoBarrasConteudo = z.object({
  titulo: zTituloSecao.optional(),
  barras: z.array(z.object({rotulo: z.string(), valor: z.number(), cor: zCor, quando: zQuando})).min(2).max(8),
  ...zFormato,
  cor: zCor,
});
export const zGraficoBarras = zBase.extend(zGraficoBarrasConteudo.shape);

// ------------------------------------------------------------------ LinhaDoTempo
export const zLinhaDoTempoConteudo = z.object({
  titulo: zTituloSecao.optional(),
  eventos: z
    .array(z.object({data: z.string(), titulo: z.string(), texto: z.string().optional(), cor: zCor, quando: zQuando}))
    .min(2)
    .max(8),
});
export const zLinhaDoTempo = zBase.extend(zLinhaDoTempoConteudo.shape);

// ------------------------------------------------------------------ Lista
export const zListaConteudo = z.object({
  titulo: zTituloSecao.optional(),
  itens: z.array(z.object({texto: z.string(), sub: z.string().optional(), quando: zQuando})).min(1).max(5),
  /** Números (1, 2, 3) ou marcadores. */
  numerada: z.boolean().optional(),
  cor: zCor,
});
export const zLista = zBase.extend(zListaConteudo.shape);

// ------------------------------------------------------------------ Abertura
export const zAberturaConteudo = z.object({
  titulo: z.string(),
  sub: z.string().optional(),
  /** Pílula com período ou data ("1927 – 2006"). */
  data: z.string().optional(),
  /** Objeto isométrico no centro (um tipo de ator ou "cubo"). */
  simbolo: z.string().optional(),
  quando: zQuando,
  titulo_quando: zQuando,
});
export const zAbertura = zBase.extend(zAberturaConteudo.shape);

// ------------------------------------------------------------------ Encerramento
export const zEncerramentoConteudo = z.object({
  /** Gancho do próximo vídeo. */
  proximo: z.object({titulo: z.string(), sub: z.string().optional()}).optional(),
  frase: z.string().optional(),
  quando: zQuando,
  proximo_quando: zQuando,
});
export const zEncerramento = zBase.extend(zEncerramentoConteudo.shape);

export type NumeroConteudo = z.input<typeof zNumeroConteudo>;
export type GraficoLinhaConteudo = z.input<typeof zGraficoLinhaConteudo>;
export type GraficoBarrasConteudo = z.input<typeof zGraficoBarrasConteudo>;
export type LinhaDoTempoConteudo = z.input<typeof zLinhaDoTempoConteudo>;
export type ListaConteudo = z.input<typeof zListaConteudo>;
export type AberturaConteudo = z.input<typeof zAberturaConteudo>;
export type EncerramentoConteudo = z.input<typeof zEncerramentoConteudo>;

// ------------------------------------------------------------------ Composta

export const zParte = z.discriminatedUnion('modelo', [
  z.object({modelo: z.literal('FluxoEntreAtores'), quando: zQuando, props: zFluxoConteudo}),
  z.object({modelo: z.literal('CaixasDoBalanco'), quando: zQuando, props: zCaixasConteudo}),
  z.object({modelo: z.literal('Citacao'), quando: zQuando, props: zCitacaoConteudo}),
  z.object({modelo: z.literal('NumeroGrande'), quando: zQuando, props: zNumeroConteudo}),
  z.object({modelo: z.literal('GraficoLinha'), quando: zQuando, props: zGraficoLinhaConteudo}),
  z.object({modelo: z.literal('GraficoBarras'), quando: zQuando, props: zGraficoBarrasConteudo}),
  z.object({modelo: z.literal('LinhaDoTempo'), quando: zQuando, props: zLinhaDoTempoConteudo}),
  z.object({modelo: z.literal('Lista'), quando: zQuando, props: zListaConteudo}),
]);

/** Uma cena que troca de modelo no meio (ex.: cidade → balanço). */
export const zComposta = zBase.extend({partes: z.array(zParte).min(1).max(4)});
export type ParteComposta = z.input<typeof zParte>;
