import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Fundo, Particulas} from '../iso/primitivas';
import {Sons} from '../estilo/som';
import {ease, fase} from '../tempo/curvas';
import type {BaseTempo} from '../tempo/quando';
import {CaixasCena} from './CaixasDoBalanco';
import {CitacaoCena} from './Citacao';
import {useContexto, type Contexto} from './comum';
import type {ParteComposta} from './esquemas';
import {FluxoCena} from './FluxoEntreAtores';
import {GraficoBarrasCena} from './GraficoBarras';
import {GraficoLinhaCena} from './GraficoLinha';
import {LinhaDoTempoCena} from './LinhaDoTempo';
import {ListaCena} from './Lista';
import {NumeroCena} from './NumeroGrande';

// Uma cena que muda de modelo no meio da narração.
// A parte que sai desce e some; a próxima sobe de baixo.

const Parte: React.FC<{parte: ParteComposta; ctx: Contexto}> = ({parte, ctx}) => {
  switch (parte.modelo) {
    case 'FluxoEntreAtores':
      return <FluxoCena p={parte.props} ctx={ctx} fundo={false} />;
    case 'CaixasDoBalanco':
      return <CaixasCena p={parte.props} ctx={ctx} fundo={false} />;
    case 'Citacao':
      return <CitacaoCena p={parte.props} ctx={ctx} fundo={false} />;
    case 'NumeroGrande':
      return <NumeroCena p={parte.props} ctx={ctx} fundo={false} />;
    case 'GraficoLinha':
      return <GraficoLinhaCena p={parte.props} ctx={ctx} fundo={false} />;
    case 'GraficoBarras':
      return <GraficoBarrasCena p={parte.props} ctx={ctx} fundo={false} />;
    case 'LinhaDoTempo':
      return <LinhaDoTempoCena p={parte.props} ctx={ctx} fundo={false} />;
    case 'Lista':
      return <ListaCena p={parte.props} ctx={ctx} fundo={false} />;
  }
};

export const Composta: React.FC<{partes: ParteComposta[]} & BaseTempo> = (props) => {
  const ctx = useContexto(props);
  const {t, tempo, H} = ctx;
  const inicios = props.partes.map((p, i) => (i === 0 ? 0 : tempo.q(p.quando, (props.duracao * i) / props.partes.length)));
  return (
    <AbsoluteFill>
      <Fundo />
      <Particulas />
      <Sons lista={inicios.slice(1).map((q) => ({tipo: 'whoosh_grave' as const, t: q, vol: 0.8}))} />
      {props.partes.map((parte, i) => {
        const ini = inicios[i];
        const prox = i + 1 < inicios.length ? inicios[i + 1] : Infinity;
        if (t > prox + 0.8) return null;
        const sai = ease(fase(t, prox, prox + 0.7));
        const entra = i === 0 ? 1 : ease(fase(t, ini + 0.55, ini + 1.5));
        if (entra <= 0) return null;
        return (
          <AbsoluteFill
            key={i}
            style={{
              translate: `0px ${(sai * 700 + (1 - entra) * 540) * (H / 1080)}px`,
              opacity: (1 - sai) * entra,
            }}
          >
            <Parte parte={parte} ctx={{...ctx, inicio: ini}} />
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};
