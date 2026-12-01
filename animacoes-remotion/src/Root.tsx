import React from 'react';
import {Composition, Folder, type CalculateMetadataFunction} from 'remotion';
import type {z} from 'zod';
import {EXEMPLOS} from './demos/exemplos';
import {carregarFontes} from './estilo/fontes';
import {Abertura, Encerramento} from './modelos/AberturaEncerramento';
import {CaixasDoBalanco} from './modelos/CaixasDoBalanco';
import {Citacao} from './modelos/Citacao';
import {Composta} from './modelos/Composta';
import * as E from './modelos/esquemas';
import {FluxoEntreAtores} from './modelos/FluxoEntreAtores';
import {GraficoBarras} from './modelos/GraficoBarras';
import {GraficoLinha} from './modelos/GraficoLinha';
import {LinhaDoTempo} from './modelos/LinhaDoTempo';
import {Lista} from './modelos/Lista';
import {NumeroGrande} from './modelos/NumeroGrande';

carregarFontes();

export const FPS = 30;

// A duração do vídeo vem sempre de props.duracao (duração da narração + pausa).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pelaDuracao: CalculateMetadataFunction<any> = ({props}) => ({
  durationInFrames: Math.max(1, Math.ceil((props as {duracao: number}).duracao * FPS)),
});

type Modelo = {
  id: keyof typeof EXEMPLOS;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: React.FC<any>;
  schema: z.ZodType;
  /**
   * Defaults mínimos. O Remotion MISTURA defaultProps com os props que o pipeline passa,
   * então aqui só entram campos obrigatórios (que o pipeline sempre sobrescreve).
   */
  minimo: Record<string, unknown>;
};

// Cada modelo vira três composições: <id> (1920x1080, usada pelo pipeline),
// <id>-Vertical (1080x1920, Shorts) e Exemplo-<id> (para ver no Studio).
const MODELOS: Modelo[] = [
  {id: 'FluxoEntreAtores', component: FluxoEntreAtores, schema: E.zFluxoEntreAtores, minimo: {atores: [{id: 'a', tipo: 'predio', rotulo: 'Empresa'}], eventos: []}},
  {id: 'CaixasDoBalanco', component: CaixasDoBalanco, schema: E.zCaixasDoBalanco, minimo: {caixas: [{id: 'a', rotulo: 'Ativo'}, {id: 'b', rotulo: 'Passivo'}], cubos: [], fantasmas: []}},
  {id: 'Citacao', component: Citacao, schema: E.zCitacao, minimo: {texto: 'Frase citada.', autor: 'Autor'}},
  {id: 'Composta', component: Composta, schema: E.zComposta, minimo: {partes: [{modelo: 'Citacao', props: {texto: 'Frase citada.', autor: 'Autor'}}]}},
  {id: 'NumeroGrande', component: NumeroGrande, schema: E.zNumeroGrande, minimo: {valor: 0}},
  {id: 'GraficoLinha', component: GraficoLinha, schema: E.zGraficoLinha, minimo: {pontos: [{x: 'A', y: 0}, {x: 'B', y: 1}], eventos: []}},
  {id: 'GraficoBarras', component: GraficoBarras, schema: E.zGraficoBarras, minimo: {barras: [{rotulo: 'A', valor: 1}, {rotulo: 'B', valor: 2}]}},
  {id: 'LinhaDoTempo', component: LinhaDoTempo, schema: E.zLinhaDoTempo, minimo: {eventos: [{data: '2000', titulo: 'A'}, {data: '2001', titulo: 'B'}]}},
  {id: 'Lista', component: Lista, schema: E.zLista, minimo: {itens: [{texto: 'Item'}]}},
  {id: 'Abertura', component: Abertura, schema: E.zAbertura, minimo: {titulo: 'Título'}},
  {id: 'Encerramento', component: Encerramento, schema: E.zEncerramento, minimo: {}},
];

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Modelos">
        {MODELOS.map((m) => (
          <Composition key={m.id} id={m.id} component={m.component} schema={m.schema} calculateMetadata={pelaDuracao} durationInFrames={150} fps={FPS} width={1920} height={1080} defaultProps={{duracao: 5, ...m.minimo}} />
        ))}
      </Folder>
      <Folder name="Vertical">
        {MODELOS.map((m) => (
          <Composition key={m.id} id={`${m.id}-Vertical`} component={m.component} schema={m.schema} calculateMetadata={pelaDuracao} durationInFrames={150} fps={FPS} width={1080} height={1920} defaultProps={{duracao: 5, ...m.minimo}} />
        ))}
      </Folder>
      <Folder name="Exemplos">
        {MODELOS.map((m) => (
          <Composition key={m.id} id={`Exemplo-${m.id}`} component={m.component} schema={m.schema} calculateMetadata={pelaDuracao} durationInFrames={150} fps={FPS} width={1920} height={1080} defaultProps={EXEMPLOS[m.id]} />
        ))}
        {MODELOS.map((m) => (
          <Composition key={`v${m.id}`} id={`Exemplo-${m.id}-Vertical`} component={m.component} schema={m.schema} calculateMetadata={pelaDuracao} durationInFrames={150} fps={FPS} width={1080} height={1920} defaultProps={EXEMPLOS[m.id]} />
        ))}
      </Folder>
    </>
  );
};
