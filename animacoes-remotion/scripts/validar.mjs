// Valida os dados de animação do roteiro com os mesmos esquemas zod do Remotion.
//
//   node scripts/validar.mjs < entrada.json
//
// entrada: [{"tipo": "FluxoEntreAtores", "props": {...}}, ...]
// saída:   [{"ok": true} | {"ok": false, "erros": ["caminho: mensagem", ...]}, ...]
import {build} from 'esbuild';
import {mkdirSync, readFileSync, statSync, existsSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const fonte = join(raiz, 'src', 'modelos', 'esquemas.ts');
const destino = join(raiz, '.bundles', 'esquemas.mjs');

if (!existsSync(destino) || statSync(destino).mtimeMs < statSync(fonte).mtimeMs) {
  mkdirSync(dirname(destino), {recursive: true});
  await build({entryPoints: [fonte], bundle: true, format: 'esm', platform: 'node', outfile: destino, logLevel: 'error'});
}
const E = await import(pathToFileURL(destino).href + `?v=${statSync(destino).mtimeMs}`);

const ESQUEMAS = {
  FluxoEntreAtores: E.zFluxoConteudo,
  CaixasDoBalanco: E.zCaixasConteudo,
  Citacao: E.zCitacaoConteudo,
  Composta: E.zComposta.omit({duracao: true, alinhamento: true, narracao: true}),
  NumeroGrande: E.zNumeroConteudo,
  GraficoLinha: E.zGraficoLinhaConteudo,
  GraficoBarras: E.zGraficoBarrasConteudo,
  LinhaDoTempo: E.zLinhaDoTempoConteudo,
  Lista: E.zListaConteudo,
  Abertura: E.zAberturaConteudo,
  Encerramento: E.zEncerramentoConteudo,
};

const entrada = JSON.parse(readFileSync(0, 'utf-8'));
const saida = entrada.map((m) => {
  const esquema = ESQUEMAS[m?.tipo];
  if (!esquema) return {ok: false, erros: [`tipo: modelo desconhecido "${m?.tipo}". Use um de: ${Object.keys(ESQUEMAS).join(', ')}`]};
  const r = esquema.strict ? esquema.strict().safeParse(m.props ?? {}) : esquema.safeParse(m.props ?? {});
  if (r.success) return {ok: true};
  return {ok: false, erros: r.error.issues.slice(0, 8).map((i) => `${i.path.join('.') || '(props)'}: ${i.message}`)};
});
process.stdout.write(JSON.stringify(saida));
