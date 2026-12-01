# animacoes-remotion

Modelos de animação isométrica do **Canal Dark**, feitos com [Remotion](https://www.remotion.dev)
(React + TypeScript + zod). Cada modelo é uma `Composition` com props validadas; o pipeline Python
grava um `props.json` e chama o render.

## Instalar (uma vez, no Windows)

```powershell
cd "D:\Projeto IA\canal-dark\animacoes-remotion"
npm install
```

Na primeira renderização o Remotion baixa o Chrome Headless Shell dele (~100 MB).

## Ver e ajustar ao vivo

```powershell
npm run studio
```

Abre o Remotion Studio em http://localhost:3000. Pastas na barra lateral:

- **Modelos**: `FluxoEntreAtores`, `CaixasDoBalanco`, `Citacao`, `Composta` (com exemplos sincronizados por palavra)

## Renderizar uma cena

```powershell
npx remotion render src/index.ts FluxoEntreAtores saida.mp4 --props=props.json
```

A duração vem de `props.duracao` (segundos). Saída 1920×1080, 30 fps, sem áudio e sem legenda
(a faixa de baixo, y > 900, fica livre para as legendas do pipeline).

## Sincronia com a narração (`quando`)

Todo elemento aceita `quando`:

| Valor | Significa |
|---|---|
| `3.2` (número JSON) | 3,2 s desde o início da cena. Texto entre aspas é sempre palavra: `"1927"` é o ano narrado |
| `-5` | já estava na tela (continuação da cena anterior) |
| `"dívida"` | quando a palavra começa a ser narrada (sem acento e sem caixa) |
| `"dívida#2"` | a 2ª ocorrência |
| `"dívida+0.4"` | 0,4 s depois |
| `"dívida@fim"` | quando a palavra termina |
| `"R$ 97"` | sequência de palavras |

As palavras vêm de `alinhamento` (`[{palavra, inicio, fim}]`, gerado pela ElevenLabs na etapa 3).
Sem alinhamento, usa `narracao` (texto) distribuído pela duração. Palavra não encontrada → tempo padrão.

## Props comuns

```json
{
  "duracao": 16.65,
  "narracao": "texto da cena (opcional)",
  "alinhamento": [{"palavra": "Agora", "inicio": 0.0, "fim": 0.31}]
}
```

## Modelos prontos

### FluxoEntreAtores
Atores num tabuleiro (`fabrica`, `loja`, `banco`, `governo`, `predio`, `pessoas`, `aviao`, `aeroporto`, `tribunal`) em `esquerda`,
`direita`, `fundo`, `frente` ou `[x, y]`. Eventos:

- `seta` `{de, para, rotulo, cor, quando, riscar_quando, sumir_quando, curva, desenho}`
- `moedas` `{de, para, quantidade, quando}`
- `selo` `{ator, texto, cor, lado: direita|esquerda|cima|baixo, quando, ate}`
- `relogio` `{ator, texto, lado, quando}`
- `entrega` `{de, para, quando}` (caminhão por uma estrada, da esquerda para a direita)
- `check` `{texto, sub, quando, sub_quando}`

`titulo: {texto, sub, quando, grande, grande_ate}`: com `grande`, entra no centro e depois vai para o canto.

### CaixasDoBalanco
2 ou 3 `caixas` `{id, rotulo, legenda, cor: azul|vermelho|verde|ambar|teal|cinza|#hex}`,
`cubos` `{rotulo, em: "centro"|idCaixa, quando, duvida: {quando, ate}, movimentos: [{para: idCaixa|"centro"|"sumir", quando}]}`,
`fantasmas` `{caixa, rotulo, quando}`, `pergunta` `{quando, ate}` e `cartao` (uma Citacao à direita).

### Citacao
`{texto, destaque, autor, cargo, selo: {texto, quando}, quando, autor_quando, texto_quando, texto_ate}`.
As palavras entram no tempo em que são narradas (ou distribuídas entre `texto_quando` e `texto_ate`).

### Composta
Troca de modelo no meio da cena: `{partes: [{modelo, quando, props}]}`. A parte que sai desce; a próxima sobe.

### NumeroGrande
`{valor, prefixo, sufixo, casas, legenda, comparacao: {texto, quando}, cor, simbolo, quando, contagem}`. O número conta até o valor.

### GraficoLinha
`{pontos: [{x, y}], prefixo, sufixo, casas, cor, eventos: [{x, texto, quando}], destaque: {de, ate, texto, cor}, quando, ate}`.

### GraficoBarras
`{barras: [{rotulo, valor, cor, quando}], prefixo, sufixo, casas, cor}`: barras isométricas lado a lado.

### LinhaDoTempo
`{eventos: [{data, titulo, texto, cor, quando}]}`: a câmera desliza até o fato narrado.

### Lista
`{itens: [{texto, sub, quando}], numerada, cor}`.

### Abertura / Encerramento
Abertura: `{titulo, sub, data, simbolo, quando, titulo_quando}`. Encerramento: `{frase, proximo: {titulo, sub}, quando, proximo_quando}`.

`simbolo` aceita `cubo` (marca R$) ou qualquer tipo de ator.

Todos os modelos (menos Abertura e Encerramento) podem ser partes de uma `Composta`. Cada modelo tem a versão
`<Modelo>-Vertical` (1080×1920, Shorts) e um `Exemplo-<Modelo>` no Studio.

## Validar dados

```powershell
echo '[{"tipo":"Lista","props":{"itens":[{"texto":"oi"}]}}]' | node scripts/validar.mjs
```

O pipeline usa isso para conferir o que a IA escreveu (mesmos esquemas zod do render).

## Estrutura

```
src/
  estilo/   tokens de cor, fonte Inter (embutida em public/fonts, licença OFL)
  iso/      câmera isométrica, primitivas (caixa, seta, moeda, pílula, texto em face) e atores
  tempo/    curvas de animação e quando()
  modelos/  esquemas zod + um componente por modelo
  demos/    risco sacado (cenas 6–8)
```

Regras de estilo: sem logos reais, rostos ou fotos de pessoas reais; nomes de empresas só como texto.
