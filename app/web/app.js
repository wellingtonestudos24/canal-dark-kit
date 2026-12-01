import { h, render } from "https://esm.sh/preact@10.24.3";
import { useState, useEffect, useRef, useCallback } from "https://esm.sh/preact@10.24.3/hooks";
import htm from "https://esm.sh/htm@3.1.1";

const html = htm.bind(h);

// ================================================================ api
async function api(url, opcoes = {}) {
  const r = await fetch(url, {
    method: opcoes.method || "GET",
    headers: { "content-type": "application/json" },
    body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro || `Erro ${r.status}`);
  return dados;
}

// ================================================================ tarefas em segundo plano
const ouvintes = new Set();
let tarefaAtual = null;
function publicarTarefa(t) { tarefaAtual = t; ouvintes.forEach((f) => f(t)); }
function useTarefa() {
  const [t, setT] = useState(tarefaAtual);
  useEffect(() => { ouvintes.add(setT); return () => ouvintes.delete(setT); }, []);
  return t;
}
function mostrarErro(e) { publicarTarefa({ estado: "erro", erro: e.message || String(e) }); }

function acompanhar(jid, aoTerminar) {
  const passo = async () => {
    try {
      const job = await api(`/api/jobs/${jid}`);
      publicarTarefa(job);
      if (job.estado === "rodando") return setTimeout(passo, 1000);
      if (job.estado === "ok") {
        aoTerminar && aoTerminar(job);
        setTimeout(() => tarefaAtual && tarefaAtual.id === jid && publicarTarefa(null), 3500);
      }
    } catch (e) { mostrarErro(e); }
  };
  passo();
}

function Tarefa() {
  const t = useTarefa();
  if (!t) return null;
  const classe = t.estado === "erro" ? "erro" : t.estado === "ok" ? "ok" : "";
  return html`<div class="tarefa ${classe}" role="status" aria-live="polite">
    ${t.estado !== "rodando" && html`<button class="botao discreto fechar" onClick=${() => publicarTarefa(null)} aria-label="Fechar">✕</button>`}
    <div class="msg">${t.estado === "erro" ? t.erro : t.mensagem}</div>
    ${t.estado === "rodando" && html`<div class="barra"><div style=${{ width: `${Math.max(4, t.progresso)}%` }}></div></div>`}
  </div>`;
}

// ================================================================ rotas
function useRota() {
  const [rota, setRota] = useState(location.hash.slice(1) || "/");
  useEffect(() => {
    const f = () => { setRota(location.hash.slice(1) || "/"); window.scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  return rota;
}

function App() {
  const rota = useRota();
  let pagina;
  if (rota.startsWith("/p/")) pagina = html`<${Projeto} slug=${decodeURIComponent(rota.slice(3))} key=${rota} />`;
  else if (rota === "/novo") pagina = html`<${Novo} />`;
  else if (rota === "/config") pagina = html`<${Config} />`;
  else pagina = html`<${Painel} />`;
  const ativo = (r) => (rota === r ? "ativo" : "");
  return html`<div class="casca">
    <aside class="lateral">
      <div class="marca">Estúdio <span>Dark</span></div>
      <nav class="nav">
        <a href="#/" class=${ativo("/")}>Projetos</a>
        <a href="#/config" class=${ativo("/config")}>Configurações</a>
        <a href="#/novo" class="novo">Novo vídeo</a>
      </nav>
    </aside>
    <main class="conteudo">${pagina}</main>
    <${Tarefa} />
  </div>`;
}

// ================================================================ painel
const COLUNAS = [
  { id: "rascunho", nome: "Roteiro em revisão", vazio: "Roteiros novos aparecem aqui." },
  { id: "pronto", nome: "Vídeo gerado", vazio: "Gere o vídeo de um roteiro revisado." },
  { id: "aprovado", nome: "Aprovado", vazio: "Assista, confira os fatos e aprove." },
  { id: "youtube", nome: "No YouTube", vazio: "Vídeos enviados e agendados." },
];

function quando(txt) {
  if (!txt) return "";
  const [d, hora] = txt.split(" ");
  const [a, m, dia] = d.split("-");
  return `${dia}/${m} às ${hora}`;
}

function Painel() {
  const [itens, setItens] = useState(null);
  const tarefa = useTarefa();
  useEffect(() => { api("/api/projetos").then(setItens).catch(mostrarErro); }, [tarefa && tarefa.estado]);
  if (!itens) return null;
  if (!itens.length) {
    return html`<div class="boas-vindas">
      <h1>Seu primeiro vídeo começa com um tema.</h1>
      <p class="sub">Escreva o assunto, revise o roteiro cena por cena, gere voz e imagens, assista e agende no YouTube. Tudo daqui.</p>
      <a class="botao primario" href="#/novo">Escrever o primeiro roteiro</a>
    </div>`;
  }
  const grupo = (id) => itens.filter((i) => (id === "youtube" ? ["agendado", "publicado"].includes(i.status) : i.status === id));
  return html`
    <h1>Projetos</h1>
    <p class="sub">Cada vídeo anda da esquerda para a direita. Nada vai ao ar sem passar pela sua aprovação.</p>
    <div class="esteira">
      ${COLUNAS.map((c, n) => html`<section class="coluna">
        <h2><span><span class="etapa">${n + 1}</span><b>${c.nome}</b></span><span>${grupo(c.id).length}</span></h2>
        <div class="cartoes">
          ${grupo(c.id).length === 0 && html`<div class="vazio-coluna">${c.vazio}</div>`}
          ${grupo(c.id).map((p) => html`<a class="cartao" href=${`#/p/${encodeURIComponent(p.slug)}`}>
            <div class="capa">${p.thumb ? html`<img src=${p.thumb} alt="" />` : p.tema}</div>
            <div class="info">
              <div class="titulo">${p.titulo}</div>
              <div class="meta">
                ${p.job ? html`<span class="rodando">Processando…</span>`
                  : p.agendado_longo ? `Vai ao ar ${quando(p.agendado_longo)}`
                  : `${p.cenas} cenas`}
              </div>
            </div>
          </a>`)}
        </div>
      </section>`)}
    </div>`;
}

// ================================================================ novo vídeo
function Novo() {
  const [tema, setTema] = useState("");
  const [obs, setObs] = useState("");
  const [duracao, setDuracao] = useState("8");
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    try {
      const { job } = await api("/api/projetos", { method: "POST", body: { tema, obs, duracao } });
      acompanhar(job, (j) => { location.hash = `#/p/${encodeURIComponent(j.slug_criado)}`; });
    } catch (err) { mostrarErro(err); setEnviando(false); }
  };

  return html`<form onSubmit=${enviar} style="max-width:720px">
    <h1>Novo vídeo</h1>
    <p class="sub">Quanto mais específico o tema, melhor o roteiro. Um caso, um lugar e uma pergunta funcionam melhor que um assunto amplo.</p>
    <label class="campo"><span>Tema</span>
      <textarea rows="3" required value=${tema} onInput=${(e) => setTema(e.target.value)}
        placeholder="A cidade mineira onde todos os relógios pararam na mesma noite de 1952"></textarea>
    </label>
    <label class="campo"><span>Direção para o roteirista (opcional)</span>
      <textarea rows="3" value=${obs} onInput=${(e) => setObs(e.target.value)}
        placeholder="Abrir pelo depoimento do padre. Terminar questionando a versão oficial. Evitar sobrenatural explícito."></textarea>
    </label>
    <label class="campo" style="max-width:240px"><span>Duração do vídeo longo</span>
      <select value=${duracao} onChange=${(e) => setDuracao(e.target.value)}>
        ${["5", "8", "10", "12", "15", "20"].map((d) => html`<option value=${d}>${d} minutos</option>`)}
      </select>
    </label>
    <div class="linha-acoes">
      <button class="botao primario" disabled=${enviando || !tema.trim()}>${enviando ? "Escrevendo roteiro…" : "Escrever roteiro"}</button>
      <span class="dica">Leva cerca de 1 minuto. O Short e o SEO saem juntos.</span>
    </div>
  </form>`;
}

// ================================================================ projeto
const MOVIMENTOS = { zoom_in: "Aproximar", zoom_out: "Afastar", pan_esquerda: "Panorâmica ←", pan_direita: "Panorâmica →" };
const palavras = (t) => (t || "").trim().split(/\s+/).filter(Boolean).length;

function Projeto({ slug }) {
  const [det, setDet] = useState(null);
  const [rot, setRot] = useState(null);
  const [sujo, setSujo] = useState(false);
  const [aba, setAba] = useState("roteiro");
  const sujoRef = useRef(false);
  sujoRef.current = sujo;
  const tarefa = useTarefa();
  const ocupado = !!(det && det.job) || (tarefa && tarefa.estado === "rodando" && tarefa.slug === slug);

  const carregar = useCallback(async () => {
    try {
      const d = await api(`/api/projetos/${slug}`);
      setDet(d);
      if (!sujoRef.current) setRot(d.roteiro);
    } catch (e) { mostrarErro(e); }
  }, [slug]);

  useEffect(() => { carregar(); }, [carregar]);
  // atualiza prévias enquanto uma tarefa deste projeto roda
  useEffect(() => { if (tarefa && tarefa.slug === slug) carregar(); }, [tarefa && tarefa.progresso, tarefa && tarefa.estado, tarefa && tarefa.mensagem]);

  if (!det || !rot) return null;

  const mudar = (novo) => { setRot(novo); setSujo(true); };
  const salvar = async (r = rot) => {
    const d = await api(`/api/projetos/${slug}`, { method: "PUT", body: { roteiro: r } });
    setDet(d); setRot(d.roteiro); setSujo(false);
    return d;
  };
  const executar = async (url, corpo) => {
    try {
      if (sujo) await salvar();
      const { job } = await api(url, { method: "POST", body: corpo });
      acompanhar(job, () => { setSujo(false); sujoRef.current = false; carregar(); });
    } catch (e) { mostrarErro(e); }
  };
  const apagar = async () => {
    if (!confirm(`Apagar "${rot.titulo}" e todos os arquivos gerados? Não dá para desfazer.`)) return;
    try { await api(`/api/projetos/${slug}`, { method: "DELETE" }); location.hash = "#/"; } catch (e) { mostrarErro(e); }
  };

  const secaoShort = aba === "short";
  const cenas = secaoShort ? rot.short.cenas : rot.cenas;
  const midias = secaoShort ? det.midias_short : det.midias_longo;
  const totalPalavras = cenas.reduce((s, c) => s + palavras(c.narracao), 0);
  const ROTULOS = { rascunho: "Roteiro em revisão", pronto: "Vídeo gerado", aprovado: "Aprovado", agendado: "Agendado", publicado: "Publicado" };

  return html`
    <header class="cabecalho">
      <div style="flex:1;min-width:280px">
        <span class="selo ${det.status}">${ROTULOS[det.status]}</span>
        <h1>${rot.titulo}</h1>
        <p class="tema">${rot.tema}</p>
      </div>
      <div class="linha-acoes">
        <button class="botao discreto perigo" onClick=${apagar} disabled=${ocupado}>Apagar</button>
        <button class="botao" onClick=${() => salvar().catch(mostrarErro)} disabled=${!sujo || ocupado}>${sujo ? "Salvar alterações" : "Salvo"}</button>
        <button class="botao" onClick=${() => executar(`/api/projetos/${slug}/gerar`, { alvo: "previas" })} disabled=${ocupado}
          title="Gera só voz e imagem de cada cena, para revisar antes de montar o vídeo">Gerar prévias</button>
        <button class="botao primario" onClick=${() => { setAba("video"); executar(`/api/projetos/${slug}/gerar`, { alvo: "tudo" }); }} disabled=${ocupado}>Gerar vídeo</button>
      </div>
    </header>

    ${(aba === "roteiro" || aba === "short") && html`
      <div class="legenda-faixa">
        <span>${cenas.length} cenas, cerca de ${totalPalavras < 150 ? Math.round(totalPalavras / 2.5) + " segundos" : (totalPalavras / 150).toFixed(1).replace(".", ",") + " min"} de narração</span>
        <span>a primeira cena é o gancho</span>
      </div>
      <nav class="faixa" aria-label="Cenas">
        ${cenas.map((c, i) => html`<button
          class=${[midias[i] && (midias[i].imagem || midias[i].animacao) ? "com-midia" : "", i === 0 ? "gancho" : ""].join(" ")}
          style=${{ flexGrow: Math.max(1, palavras(c.narracao)), backgroundImage: midias[i] && midias[i].imagem ? `url(${midias[i].imagem})` : "", backgroundColor: midias[i] && midias[i].animacao ? "#3a2e14" : "" }}
          title=${`Cena ${i + 1}: ${c.narracao.slice(0, 80)}…`}
          onClick=${() => document.getElementById(`cena-${i}`).scrollIntoView({ behavior: "smooth" })}></button>`)}
      </nav>`}

    <div class="abas" role="tablist">
      ${[["roteiro", "Roteiro"], ["short", "Short"], ["video", "Vídeo e thumbnail"], ["publicar", "Revisar e publicar"]].map(([id, nome]) =>
        html`<button role="tab" aria-selected=${aba === id} class=${aba === id ? "ativa" : ""} onClick=${() => setAba(id)}>${nome}</button>`)}
    </div>

    ${(aba === "roteiro" || aba === "short") && html`<${ListaCenas}
      cenas=${cenas} midias=${midias} vertical=${secaoShort} ocupado=${ocupado}
      tituloShort=${secaoShort ? rot.short.titulo : null}
      onTituloShort=${(t) => mudar({ ...rot, short: { ...rot.short, titulo: t } })}
      onMudar=${(novas) => mudar(secaoShort ? { ...rot, short: { ...rot.short, cenas: novas } } : { ...rot, cenas: novas })}
      onAcao=${(i, acao, instrucao) => executar(`/api/projetos/${slug}/cena`, { secao: secaoShort ? "short" : "longo", indice: i, acao, instrucao })} />`}

    ${aba === "video" && html`<${AbaVideo} det=${det} rot=${rot} ocupado=${ocupado} mudar=${mudar}
      gerar=${(alvo) => executar(`/api/projetos/${slug}/gerar`, { alvo })}
      thumb=${(corpo) => executar(`/api/projetos/${slug}/thumbnail`, corpo)} />`}

    ${aba === "publicar" && html`<${AbaPublicar} det=${det} rot=${rot} ocupado=${ocupado} mudar=${mudar} salvar=${salvar}
      publicar=${(corpo) => executar(`/api/projetos/${slug}/publicar`, corpo)} />`}
  `;
}

function ListaCenas({ cenas, midias, vertical, ocupado, onMudar, onAcao, tituloShort, onTituloShort }) {
  const tarefa = useTarefa();
  const campo = (i, k, v) => onMudar(cenas.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
  return html`<div>
    ${vertical && html`<label class="campo" style="max-width:600px"><span>Título do Short</span>
      <input type="text" value=${tituloShort} maxlength="60" onInput=${(e) => onTituloShort(e.target.value)} /></label>`}
    ${cenas.map((c, i) => html`<${Cena} key=${i} i=${i} cena=${c} midia=${midias[i] || {}} vertical=${vertical} ocupado=${ocupado}
      gerando=${ocupado && tarefa && tarefa.estado === "rodando"}
      onCampo=${(k, v) => campo(i, k, v)} onAcao=${(acao, instrucao) => onAcao(i, acao, instrucao)} />`)}
  </div>`;
}

function Cena({ i, cena, midia, vertical, ocupado, gerando, onCampo, onAcao }) {
  const [instrucao, setInstrucao] = useState("");
  const catalogo = useCatalogo();
  const temAnim = !!(cena.animacao_modelo && cena.animacao_modelo.tipo);
  const trocarVisual = (tipo) => {
    if (tipo === "foto") return onCampo("animacao_modelo", null);
    if (temAnim && cena.animacao_modelo.tipo === tipo) return;
    const m = catalogo.find((x) => x.tipo === tipo);
    onCampo("animacao_modelo", { tipo, props: m ? JSON.parse(JSON.stringify(m.exemplo)) : {} });
  };
  const n = palavras(cena.narracao);
  return html`<article class="cena ${vertical ? "vertical" : ""}" id=${`cena-${i}`}>
    <div>
      <div class="quadro ${!midia.imagem && !midia.animacao && gerando ? "carregando" : ""}">
        ${midia.animacao ? html`<video key=${midia.animacao} src=${midia.animacao + "#t=3"} muted loop playsinline preload="metadata" controls style="width:100%;height:100%;object-fit:contain;background:#0f151c"></video>`
          : temAnim ? html`<span>${cena.animacao_modelo.tipo}<br/><small>clique em Gerar animação</small></span>`
          : midia.imagem ? html`<img src=${midia.imagem} alt=${cena.prompt_imagem} loading="lazy" />` : html`<span>Sem imagem ainda</span>`}
      </div>
      <div class="botoes-quadro">
        <select value=${temAnim ? cena.animacao_modelo.tipo : "foto"} disabled=${ocupado} aria-label="Visual da cena"
          onChange=${(e) => trocarVisual(e.target.value)} style="width:auto;padding:4px 8px;font-size:13px">
          ${catalogo.map((m) => html`<option value=${m.tipo}>${m.tipo}</option>`)}
          ${temAnim && !catalogo.some((m) => m.tipo === cena.animacao_modelo.tipo) ? html`<option value=${cena.animacao_modelo.tipo}>${cena.animacao_modelo.tipo}</option>` : null}
          <option value="foto">Foto (reserva)</option>
        </select>
        ${temAnim
          ? html`<button class="botao discreto" disabled=${ocupado} onClick=${() => onAcao("animacao")}>${midia.animacao ? "Atualizar animação" : "Gerar animação"}</button>`
          : midia.animacao
          ? html`<span class="selo pronto" style="margin:6px 0 0">Animação</span>
                 <button class="botao discreto" disabled=${ocupado} onClick=${() => onCampo("animacao", null)} title="Volta a usar foto nesta cena">Usar foto</button>`
          : html`<button class="botao discreto" disabled=${ocupado} onClick=${() => onAcao("imagem")}>${midia.imagem ? "Nova imagem" : "Gerar imagem"}</button>
        <select value=${cena.movimento || "zoom_in"} onChange=${(e) => onCampo("movimento", e.target.value)} style="width:auto;padding:4px 8px;font-size:13px" aria-label="Movimento de câmera">
          ${Object.entries(MOVIMENTOS).map(([k, v]) => html`<option value=${k}>${v}</option>`)}
        </select>`}
      </div>
    </div>
    <div class="lado">
      <div class="topo">
        <div class="numero">${i === 0 ? "Gancho" : `Cena ${i + 1}`}<small>${n} palavras, ~${Math.round(n / 2.5)}s</small></div>
      </div>
      <textarea class="narracao" value=${cena.narracao} onInput=${(e) => onCampo("narracao", e.target.value)} aria-label=${`Narração da cena ${i + 1}`}></textarea>
      <div class="linha-acoes">
        ${midia.audio ? html`<audio controls preload="none" src=${midia.audio} style="flex:1;min-width:200px"></audio>`
          : html`<span class="dica" style="flex:1;margin:0">Narração ainda não gerada</span>`}
        <button class="botao discreto" disabled=${ocupado} onClick=${() => onAcao("voz")}>${midia.audio ? "Narrar de novo" : "Gerar narração"}</button>
      </div>
      ${temAnim && html`<${EditorAnimacao} cena=${cena} ocupado=${ocupado} catalogo=${catalogo}
        onMudar=${(am) => onCampo("animacao_modelo", am)} onRefazer=${(instr) => onAcao("animacao_ia", instr)} />`}
      <details>
        <summary>Imagem e reescrita</summary>
        <label class="campo"><span>Descrição da imagem (em inglês)</span>
          <textarea rows="2" value=${cena.prompt_imagem} onInput=${(e) => onCampo("prompt_imagem", e.target.value)}></textarea></label>
        <label class="campo"><span>Busca no banco de imagens</span>
          <input type="text" value=${cena.busca_stock || ""} onInput=${(e) => onCampo("busca_stock", e.target.value)} /></label>
        <div class="reescrita">
          <input type="text" placeholder="Ex.: mais suspense, terminar com uma pergunta" value=${instrucao} onInput=${(e) => setInstrucao(e.target.value)} />
          <button class="botao" disabled=${ocupado} onClick=${() => onAcao("reescrever", instrucao)}>Reescrever com IA</button>
        </div>
      </details>
    </div>
  </article>`;
}

// ================================================================ animações
let catalogoCache = null;
const ouvintesCatalogo = new Set();
function useCatalogo() {
  const [c, setC] = useState(catalogoCache || []);
  useEffect(() => {
    if (catalogoCache) return;
    ouvintesCatalogo.add(setC);
    if (ouvintesCatalogo.size === 1)
      api("/api/animacoes/catalogo").then((d) => { catalogoCache = d.modelos; ouvintesCatalogo.forEach((f) => f(d.modelos)); })
        .catch(mostrarErro);
    return () => ouvintesCatalogo.delete(setC);
  }, []);
  return c;
}

function EditorAnimacao({ cena, ocupado, catalogo, onMudar, onRefazer }) {
  const am = cena.animacao_modelo;
  const textoAtual = JSON.stringify(am.props || {}, null, 2);
  const [texto, setTexto] = useState(textoAtual);
  const [erroJson, setErroJson] = useState("");
  const [erros, setErros] = useState(null);
  const [instr, setInstr] = useState("");
  const info = catalogo.find((m) => m.tipo === am.tipo);
  // dados trocados por fora (IA, troca de modelo): recarrega o editor
  useEffect(() => {
    try { if (JSON.stringify(JSON.parse(texto)) === JSON.stringify(am.props || {})) return; } catch (e) { /* edição em andamento */ }
    setTexto(textoAtual); setErroJson(""); setErros(null);
  }, [textoAtual]);
  const editar = (v) => {
    setTexto(v); setErros(null);
    try { onMudar({ ...am, props: JSON.parse(v) }); setErroJson(""); }
    catch (e) { setErroJson("JSON incompleto: " + e.message); }
  };
  const conferir = async () => {
    try { setErros((await api("/api/animacoes/validar", { method: "POST", body: { modelo: am, narracao: cena.narracao } })).erros); }
    catch (e) { mostrarErro(e); }
  };
  return html`<details>
    <summary>Animação: ${am.tipo}</summary>
    ${info && html`<p class="dica" style="margin:0 0 8px">${info.uso}</p>
      <details style="margin-bottom:8px"><summary>Campos do modelo</summary><pre class="campos-modelo">${info.campos}</pre></details>`}
    <label class="campo" style="margin-bottom:6px"><span>Dados (JSON). "quando" = palavra da narração em que o elemento aparece</span>
      <textarea class="json" rows="12" spellcheck="false" value=${texto} onInput=${(e) => editar(e.target.value)}></textarea></label>
    ${erroJson && html`<p class="dica erro-campo">${erroJson}</p>`}
    <div class="linha-acoes">
      <button class="botao discreto" disabled=${ocupado || !!erroJson} onClick=${conferir}>Conferir dados</button>
      ${erros && (erros.length ? html`<span class="dica erro-campo" style="margin:0">${erros.length} problema(s)</span>` : html`<span class="dica" style="margin:0;color:var(--verde)">Tudo certo</span>`)}
    </div>
    ${erros && erros.length > 0 && html`<ul class="lista-erros">${erros.map((e) => html`<li>${e}</li>`)}</ul>`}
    <div class="reescrita" style="margin-top:10px">
      <input type="text" placeholder="Ex.: use uma linha do tempo, destaque a dívida" value=${instr} onInput=${(e) => setInstr(e.target.value)} />
      <button class="botao" disabled=${ocupado} onClick=${() => onRefazer(instr)}>Refazer com IA</button>
    </div>
  </details>`;
}

function AbaVideo({ det, rot, ocupado, gerar, thumb, mudar }) {
  const [texto, setTexto] = useState(rot.thumbnail.texto);
  return html`<div>
    <div class="players">
      <section>
        <div class="linha-acoes" style="justify-content:space-between;margin-bottom:10px">
          <h2 style="margin:0">Vídeo longo</h2>
          <button class="botao" disabled=${ocupado} onClick=${() => gerar("longo")}>${det.video_longo ? "Gerar de novo" : "Gerar vídeo longo"}</button>
        </div>
        ${det.video_longo ? html`<video controls preload="metadata" src=${det.video_longo}></video>`
          : html`<div class="vazio-video">Revise as cenas e gere o vídeo. Cenas que você não mudou reaproveitam a voz e a imagem já geradas.</div>`}
      </section>
      <section>
        <div class="linha-acoes" style="justify-content:space-between;margin-bottom:10px">
          <h2 style="margin:0">Short</h2>
          <button class="botao" disabled=${ocupado} onClick=${() => gerar("short")}>${det.short ? "Gerar de novo" : "Gerar Short"}</button>
        </div>
        ${det.short ? html`<video controls preload="metadata" src=${det.short} style="aspect-ratio:9/16;max-height:640px;object-fit:contain"></video>`
          : html`<div class="vazio-video vertical">O Short sai junto com o vídeo longo.</div>`}
      </section>
    </div>
    <section class="painel" style="margin-top:28px">
      <h2>Thumbnail</h2>
      <div class="grade-2">
        ${det.thumbnail ? html`<img class="thumb-img" src=${det.thumbnail} alt="Thumbnail" />` : html`<div class="vazio-video">A thumbnail é criada junto com o vídeo longo.</div>`}
        <div>
          <label class="campo"><span>Texto (até 4 palavras)</span>
            <input type="text" value=${texto} onInput=${(e) => setTexto(e.target.value)} /></label>
          <label class="campo"><span>Descrição da imagem de fundo</span>
            <textarea rows="3" value=${rot.thumbnail.prompt_imagem} onInput=${(e) => mudar({ ...rot, thumbnail: { ...rot.thumbnail, prompt_imagem: e.target.value } })}></textarea></label>
          <div class="linha-acoes">
            <button class="botao" disabled=${ocupado} onClick=${() => thumb({ texto })}>Atualizar texto</button>
            <button class="botao discreto" disabled=${ocupado} onClick=${() => thumb({ texto, nova_imagem: true })}>Gerar outra imagem</button>
          </div>
          <p class="dica">Texto grande e curto funciona melhor no celular. Teste ver a thumbnail bem pequena.</p>
        </div>
      </div>
    </section>
  </div>`;
}

function proximaData(dias, hora) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${hora}`;
}

function AbaPublicar({ det, rot, ocupado, mudar, salvar, publicar }) {
  const opcoes = useRef([...new Set([rot.titulo, ...(rot.titulos_alternativos || [])])]).current;
  const [dataShort, setDataShort] = useState(proximaData(1, "12:00"));
  const [dataLongo, setDataLongo] = useState(proximaData(2, "18:00"));
  const [agendar, setAgendar] = useState(true);
  const fontes = rot.fontes_para_checar || [];
  const check = rot.checklist && rot.checklist.length === fontes.length ? rot.checklist : fontes.map(() => false);
  const tudoConferido = check.every(Boolean);
  const temVideo = !!det.video_longo;
  const enviado = rot.youtube_longo || rot.youtube_short;

  const escolherTitulo = (t) => mudar({ ...rot, titulo: t, titulos_alternativos: opcoes.filter((o) => o !== t) });
  const aprovar = async (valor) => {
    try { await salvar({ ...rot, checklist: check, aprovado: valor }); } catch (e) { mostrarErro(e); }
  };

  return html`<div style="max-width:860px">
    ${!temVideo && html`<div class="aviso">Gere e assista o vídeo antes de aprovar. É a sua revisão que mantém o canal elegível para monetização.</div>`}

    <section style="margin-bottom:28px">
      <h2>Confira antes de publicar</h2>
      <p class="dica" style="margin-top:-6px">Afirmações que a IA marcou para checagem humana. Corrija o roteiro se algo não se confirmar.</p>
      <div class="checklist">
        ${fontes.length === 0 && html`<p class="dica">Nenhum item marcado.</p>`}
        ${fontes.map((f, i) => html`<label>
          <input type="checkbox" checked=${check[i]} disabled=${rot.aprovado}
            onChange=${(e) => mudar({ ...rot, checklist: check.map((c, j) => (j === i ? e.target.checked : c)) })} />
          <span>${f}</span></label>`)}
      </div>
    </section>

    <section style="margin-bottom:28px">
      <h2>Título</h2>
      <div class="titulos">
        ${opcoes.map((t) => html`<label>
          <input type="radio" name="titulo" checked=${rot.titulo === t} disabled=${rot.aprovado} onChange=${() => escolherTitulo(t)} />
          <span>${t}</span><span class="contagem">${t.length}/100</span></label>`)}
      </div>
    </section>

    <section class="grade-2">
      <label class="campo"><span>Descrição</span>
        <textarea rows="9" value=${rot.descricao} disabled=${rot.aprovado} onInput=${(e) => mudar({ ...rot, descricao: e.target.value })}></textarea></label>
      <label class="campo"><span>Tags (separadas por vírgula)</span>
        <textarea rows="9" value=${rot.tags.join(", ")} disabled=${rot.aprovado}
          onInput=${(e) => mudar({ ...rot, tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })}></textarea></label>
    </section>

    <div class="aprovar ${rot.aprovado ? "ok" : ""}">
      <div>
        <b>${rot.aprovado ? "Aprovado para publicação" : "Aprovação"}</b>
        <div class="dica" style="margin:2px 0 0">${rot.aprovado ? "Para editar de novo, desfaça a aprovação."
          : !temVideo ? "Gere o vídeo primeiro." : !tudoConferido ? "Marque todos os itens conferidos." : "Assistiu o vídeo inteiro? Então pode aprovar."}</div>
      </div>
      ${rot.aprovado
        ? html`<button class="botao" disabled=${ocupado || enviado} onClick=${() => aprovar(false)}>Desfazer aprovação</button>`
        : html`<button class="botao primario" disabled=${ocupado || !temVideo || !tudoConferido} onClick=${() => aprovar(true)}>Aprovar</button>`}
    </div>

    <section class="painel">
      <h2>Enviar ao YouTube</h2>
      ${enviado ? html`<div>
          ${rot.youtube_longo && html`<p>Vídeo longo: <a class="link-yt" href=${`https://youtu.be/${rot.youtube_longo}`} target="_blank" rel="noopener">youtu.be/${rot.youtube_longo}</a>
            ${rot.agendado_longo ? ` vai ao ar ${quando(rot.agendado_longo)}` : " (privado)"}</p>`}
          ${rot.youtube_short && html`<p>Short: <a class="link-yt" href=${`https://youtube.com/shorts/${rot.youtube_short}`} target="_blank" rel="noopener">abrir no YouTube</a>
            ${rot.agendado_short ? ` vai ao ar ${quando(rot.agendado_short)}` : " (privado)"}</p>`}
        </div>`
      : html`<div>
          <label style="display:flex;gap:8px;align-items:center;margin-bottom:16px;cursor:pointer">
            <input type="checkbox" checked=${agendar} onChange=${(e) => setAgendar(e.target.checked)} style="accent-color:var(--ambar)" />
            Agendar publicação (sem isso, os vídeos sobem como privados)</label>
          ${agendar && html`<div class="grade-2">
            <label class="campo"><span>Short vai ao ar</span><input type="datetime-local" value=${dataShort} onInput=${(e) => setDataShort(e.target.value)} /></label>
            <label class="campo"><span>Vídeo longo vai ao ar</span><input type="datetime-local" value=${dataLongo} onInput=${(e) => setDataLongo(e.target.value)} /></label>
          </div>`}
          <p class="dica" style="margin-top:0">Soltar o Short um dia antes ajuda a aquecer o público para o vídeo longo.</p>
          <button class="botao primario" disabled=${ocupado || !rot.aprovado}
            onClick=${() => publicar({ short: agendar ? dataShort.replace("T", " ") : null, longo: agendar ? dataLongo.replace("T", " ") : null })}>
            ${agendar ? "Enviar e agendar" : "Enviar como privado"}</button>
        </div>`}
    </section>
  </div>`;
}

// ================================================================ configurações
const NOMES_CHAVES = {
  ANTHROPIC_API_KEY: ["Anthropic", "Roteiros com Claude"],
  OPENAI_API_KEY: ["OpenAI", "Roteiros com ChatGPT e imagens geradas"],
  GEMINI_API_KEY: ["Google AI Studio", "Roteiros com Gemini"],
  ELEVENLABS_API_KEY: ["ElevenLabs", "Narração"],
  PIXABAY_API_KEY: ["Pixabay", "Fotos de banco, grátis"],
  PEXELS_API_KEY: ["Pexels", "Fotos de banco, grátis (alternativa)"],
};
const IAS = { anthropic: "Claude (Anthropic)", openai: "ChatGPT (OpenAI)", gemini: "Gemini (Google)" };
const MODELO_PADRAO = { anthropic: "claude-sonnet-5-5", openai: "gpt-5", gemini: "gemini-2.5-pro" };
const CHAVE_DA_IA = { anthropic: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY", gemini: "GEMINI_API_KEY" };

function Config() {
  const [cfg, setCfg] = useState(null);
  const [chaves, setChaves] = useState({});
  const [novasChaves, setNovasChaves] = useState({});
  const [vozes, setVozes] = useState(null);
  const [salvo, setSalvo] = useState(true);
  const audio = useRef(null);

  useEffect(() => { api("/api/config").then((d) => { setCfg(d.config); setChaves(d.chaves); }).catch(mostrarErro); }, []);
  if (!cfg) return null;

  const set = (secao, k, v) => { setCfg({ ...cfg, [secao]: { ...cfg[secao], [k]: v } }); setSalvo(false); };
  const salvar = async () => {
    try {
      const d = await api("/api/config", { method: "PUT", body: { config: cfg, chaves: novasChaves } });
      setCfg(d.config); setChaves(d.chaves); setNovasChaves({}); setSalvo(true);
      publicarTarefa({ estado: "ok", mensagem: "Configurações salvas" });
      setTimeout(() => publicarTarefa(null), 2500);
    } catch (e) { mostrarErro(e); }
  };
  const carregarVozes = async () => { try { setVozes(await api("/api/vozes")); } catch (e) { mostrarErro(e); } };
  const ouvir = (url) => { if (audio.current) { audio.current.src = url; audio.current.play(); } };

  const texto = (secao, k, rotulo, extra = {}) => html`<label class="campo"><span>${rotulo}</span>
    <input type=${extra.tipo || "text"} step=${extra.step} value=${cfg[secao][k]}
      onInput=${(e) => set(secao, k, extra.tipo === "number" ? Number(e.target.value) : e.target.value)} /></label>`;
  const opcoes = (secao, k, rotulo, lista) => html`<label class="campo"><span>${rotulo}</span>
    <select value=${cfg[secao][k]} onChange=${(e) => set(secao, k, e.target.value)}>
      ${Object.entries(lista).map(([v, n]) => html`<option value=${v}>${n}</option>`)}</select></label>`;

  return html`<div style="max-width:860px">
    <div class="cabecalho">
      <div><h1>Configurações</h1><p class="sub" style="margin:0">Valem para os próximos vídeos gerados.</p></div>
      <button class="botao primario" onClick=${salvar} disabled=${salvo && !Object.keys(novasChaves).length}>Salvar</button>
    </div>

    <section class="painel" style="margin-bottom:20px">
      <h2>Canal</h2>
      <div class="grade-2">${texto("canal", "nome", "Nome do canal")}${texto("canal", "nicho", "Nicho")}</div>
      ${texto("canal", "publico", "Público")}
      <label class="campo"><span>Tom de voz do roteiro</span>
        <textarea rows="3" value=${cfg.canal.tom} onInput=${(e) => set("canal", "tom", e.target.value)}></textarea></label>
    </section>

    <section class="painel" style="margin-bottom:20px">
      <h2>Roteiro</h2>
      <div class="grade-2">
        <label class="campo"><span>IA que escreve os roteiros</span>
          <select value=${cfg.roteiro.provedor || "anthropic"}
            onChange=${(e) => { setCfg({ ...cfg, roteiro: { ...cfg.roteiro, provedor: e.target.value, modelo: MODELO_PADRAO[e.target.value] } }); setSalvo(false); }}>
            ${Object.entries(IAS).map(([v, n]) => html`<option value=${v}>${n}</option>`)}
          </select></label>
        ${texto("roteiro", "modelo", "Modelo")}
      </div>
      ${!chaves[CHAVE_DA_IA[cfg.roteiro.provedor || "anthropic"]] && html`<p class="aviso" style="margin-top:0">Falta a chave da ${IAS[cfg.roteiro.provedor || "anthropic"]}. Cole em Chaves de API, no fim da página.</p>`}
      <div class="grade-2">${texto("roteiro", "duracao_minutos", "Duração padrão (min)", { tipo: "number" })}<span></span></div>
      <p class="dica" style="margin-top:0">Vale testar o mesmo tema nas três e ficar com a que escreve melhor no tom do canal. O Gemini tem cota gratuita no Google AI Studio.</p>
    </section>

    <section class="painel" style="margin-bottom:20px">
      <h2>Voz</h2>
      <div class="grade-2">
        ${opcoes("voz", "provedor", "Narração", { elevenlabs: "ElevenLabs", silencio: "Silêncio (teste sem custo)" })}
        ${texto("voz", "voice_id", "ID da voz")}
      </div>
      <div class="grade-2">
        ${texto("voz", "estabilidade", "Estabilidade (menor = mais expressiva)", { tipo: "number", step: "0.05" })}
        ${texto("voz", "estilo", "Exagero de estilo", { tipo: "number", step: "0.05" })}
      </div>
      <button class="botao" onClick=${carregarVozes} disabled=${!chaves.ELEVENLABS_API_KEY}>Escolher entre minhas vozes</button>
      ${!chaves.ELEVENLABS_API_KEY && html`<span class="dica" style="margin-left:10px">Configure a chave da ElevenLabs abaixo.</span>`}
      <audio ref=${audio} hidden></audio>
      ${vozes && html`<div class="vozes">
        ${vozes.map((v) => html`<div role="button" tabindex="0" class="voz ${cfg.voz.voice_id === v.id ? "escolhida" : ""}"
            onClick=${() => set("voz", "voice_id", v.id)} onKeyDown=${(e) => e.key === "Enter" && set("voz", "voice_id", v.id)}>
          <b>${v.nome}</b><small>${v.rotulos}</small>
          ${v.preview && html`<div><button class="botao discreto" style="padding:2px 0" onClick=${(e) => { e.stopPropagation(); ouvir(v.preview); }}>Ouvir amostra</button></div>`}
        </div>`)}
      </div>`}
      <p class="dica">Fique com uma voz só. Ela vira a identidade do canal.</p>
    </section>

    <section class="painel" style="margin-bottom:20px">
      <h2>Imagens</h2>
      <div class="grade-2">
        ${opcoes("imagens", "provedor", "Origem das imagens", { pixabay: "Banco de fotos (Pixabay, grátis)", pexels: "Banco de fotos (Pexels, grátis)", openai: "Geradas por IA (OpenAI)", placeholder: "Fundo neutro (teste)" })}
        ${opcoes("imagens", "qualidade_openai", "Qualidade da IA", { low: "Baixa (mais barata)", medium: "Média", high: "Alta" })}
      </div>
      <label class="campo"><span>Estilo visual (em inglês, vai em todas as imagens)</span>
        <textarea rows="3" value=${cfg.imagens.estilo} onInput=${(e) => set("imagens", "estilo", e.target.value)}></textarea></label>
    </section>

    <section class="painel" style="margin-bottom:20px">
      <h2>Vídeo</h2>
      <div class="grade-2">
        ${texto("video", "musica", "Música de fundo (caminho de um .mp3 licenciado)")}
        ${texto("video", "volume_musica", "Volume da música", { tipo: "number", step: "0.02" })}
      </div>
      <div class="grade-2">
        ${opcoes("video", "tratamento", "Tratamento de cor", { documentario: "Documentário (escurece e dessatura)", noir: "Noir (quase preto e branco)", nenhum: "Nenhum (cores originais)" })}
      </div>
      <div class="grade-2">
        ${texto("video", "fonte_legenda", "Fonte da legenda")}
        <label class="campo"><span>Legendas</span>
          <select value=${cfg.video.legendas ? "1" : "0"} onChange=${(e) => set("video", "legendas", e.target.value === "1")}>
            <option value="1">Queimadas no vídeo</option><option value="0">Sem legendas</option></select></label>
      </div>
      <div class="grade-2">
        ${opcoes("youtube", "categoria_id", "Categoria no YouTube", { 24: "Entretenimento", 27: "Educação", 22: "Pessoas e blogs", 25: "Notícias e política" })}
        <label class="campo"><span>Declarar conteúdo sintético</span>
          <select value=${cfg.youtube.conteudo_sintetico ? "1" : "0"} onChange=${(e) => set("youtube", "conteudo_sintetico", e.target.value === "1")}>
            <option value="1">Sim (recomendado)</option><option value="0">Não</option></select></label>
      </div>
    </section>

    <section class="painel">
      <h2>Chaves de API</h2>
      <p class="dica" style="margin-top:-6px">Ficam só no arquivo .env do seu computador.</p>
      ${Object.entries(NOMES_CHAVES).map(([k, [nome, uso]]) => html`<label class="campo">
        <span>${nome}, ${uso.toLowerCase()} ${chaves[k] && html`<span class="chave-ok">configurada</span>`}</span>
        <input type="password" autocomplete="off" placeholder=${chaves[k] ? "Deixe vazio para manter a atual" : "Cole a chave aqui"}
          value=${novasChaves[k] || ""} onInput=${(e) => setNovasChaves({ ...novasChaves, [k]: e.target.value })} /></label>`)}
    </section>
  </div>`;
}

render(html`<${App} />`, document.getElementById("app"));
