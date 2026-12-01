"""Gera o roteiro (vídeo longo + Short + metadados) com a API da Anthropic."""
import json
import re

import requests

from .config import chave
from .catalogo_animacoes import texto_catalogo

PADRAO_MODELO = {
    "anthropic": "claude-sonnet-5-5",
    "openai": "gpt-5",
    "gemini": "gemini-2.5-pro",
}
NOME = {"anthropic": "Claude (Anthropic)", "openai": "ChatGPT (OpenAI)", "gemini": "Gemini (Google)"}


def chamar_ia(sistema, pedido, cfg, max_tokens=16000, timeout=600):
    """Envia o pedido para o provedor escolhido em config.yaml (roteiro.provedor)."""
    r = cfg["roteiro"]
    prov = r.get("provedor", "anthropic")
    modelo = r.get("modelo") or PADRAO_MODELO[prov]

    if prov == "anthropic":
        resp = requests.post(
            "https://api.anthropic.com/v1/messages",
            headers={"x-api-key": chave("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01",
                     "content-type": "application/json"},
            json={"model": modelo, "max_tokens": max_tokens, "system": sistema,
                  "messages": [{"role": "user", "content": pedido}]},
            timeout=timeout,
        )
        if resp.status_code == 200:
            return "".join(b.get("text", "") for b in resp.json()["content"] if b.get("type") == "text")

    elif prov == "openai":
        resp = requests.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {chave('OPENAI_API_KEY')}"},
            json={"model": modelo, "max_completion_tokens": max_tokens,
                  "response_format": {"type": "json_object"},
                  "messages": [{"role": "system", "content": sistema},
                               {"role": "user", "content": pedido}]},
            timeout=timeout,
        )
        if resp.status_code == 200:
            return resp.json()["choices"][0]["message"]["content"] or ""

    elif prov == "gemini":
        resp = requests.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent",
            headers={"x-goog-api-key": chave("GEMINI_API_KEY")},
            json={"systemInstruction": {"parts": [{"text": sistema}]},
                  "contents": [{"role": "user", "parts": [{"text": pedido}]}],
                  "generationConfig": {"maxOutputTokens": max_tokens,
                                       "responseMimeType": "application/json"}},
            timeout=timeout,
        )
        if resp.status_code == 200:
            partes = resp.json().get("candidates", [{}])[0].get("content", {}).get("parts", [])
            return "".join(p.get("text", "") for p in partes)
    else:
        raise SystemExit(f"Provedor de roteiro desconhecido: {prov}. Use anthropic, openai ou gemini.")

    raise SystemExit(f"Erro no {NOME[prov]} ({resp.status_code}): {resp.text[:500]}")

SISTEMA = """Você é roteirista-chefe de um canal de YouTube sem rosto (canal dark) brasileiro.
Seu trabalho é escrever roteiros ORIGINAIS, com voz autoral, que prendam a atenção do início ao fim.

Regras de ouro:
- Os primeiros 15 segundos são um gancho forte: uma pergunta, um detalhe perturbador ou uma promessa clara. Nada de "olá pessoal" ou "neste vídeo".
- Frases curtas, escritas para serem FALADAS (evite parênteses, siglas sem explicação, números longos — escreva-os por extenso quando ajudar a narração).
- A narração NÃO pode se perder. Para isso:
  * Logo no começo, diga em uma frase qual é a PERGUNTA do vídeo; responda essa pergunta perto do fim, com as mesmas palavras.
  * Divida a história em 3 ou 4 partes e anuncie cada uma na fala ("Parte dois: o teste"), com título grande na animação.
  * Uma ideia por cena. No máximo 2 números por cena, arredondados ("quase onze bilhões", não "10,8 bilhões").
  * Poucos nomes próprios: só os personagens centrais. Os demais viram função ("o diretor financeiro", "um banco").
  * No fim de cada parte, uma frase de resumo ("Resumindo até aqui: ..."). Antes das lições, recapitule a linha do tempo.
  * Quando usar um termo técnico, explique na mesma cena com uma comparação do dia a dia e repita o termo depois.
- Abra "loops" de curiosidade e feche-os mais adiante para manter retenção.
- Diferencie com clareza o que é fato documentado, o que é relato e o que é lenda. Nunca invente nomes de pessoas reais, datas ou citações como se fossem fatos.
- Traga uma perspectiva/análise própria (isso diferencia o canal de conteúdo genérico em massa).
- Encerre com uma reflexão e um convite natural para o próximo vídeo, sem pedir like de forma robótica.
- O vídeo é 100% animado: cada cena traz uma animação (animacao_modelo) que ilustra exatamente o que está sendo dito.
- O prompt_imagem é só reserva (se a animação falhar): em INGLÊS, sem rostos de pessoas reais, sem texto, sem violência gráfica.
Responda SOMENTE com JSON válido, sem comentários e sem markdown."""

MODELO_JSON = """{
  "titulo": "título principal (máx. 70 caracteres, curiosidade sem clickbait mentiroso)",
  "titulos_alternativos": ["opção 2", "opção 3"],
  "descricao": "descrição do YouTube com 2 a 3 parágrafos curtos + 3 hashtags no final",
  "tags": ["tag1", "tag2", "..."],
  "thumbnail": {"texto": "MÁX 4 PALAVRAS EM CAIXA ALTA", "prompt_imagem": "english prompt"},
  "cenas": [
    {"narracao": "texto narrado da cena (35 a 50 palavras)",
     "animacao_modelo": {"tipo": "um modelo do catálogo", "props": {"...": "campos do modelo"}},
     "prompt_imagem": "english visual description of the scene (reserva)",
     "busca_stock": "2-4 english keywords (reserva)"}
  ],
  "short": {
    "titulo": "título do Short (máx. 60 caracteres)",
    "cenas": [
      {"narracao": "frase(s) do Short", "animacao_modelo": {"tipo": "...", "props": {}}, "prompt_imagem": "english prompt", "busca_stock": "keywords"}
    ]
  },
  "fontes_para_checar": ["afirmações ou fatos que um humano deve conferir antes de publicar"]
}"""


def _extrair_json(texto):
    texto = texto.strip()
    texto = re.sub(r"^```(?:json)?\s*|\s*```$", "", texto)
    inicio, fim = texto.find("{"), texto.rfind("}")
    return json.loads(texto[inicio : fim + 1])


def gerar_roteiro(tema, cfg, observacoes=""):
    canal = cfg["canal"]
    r = cfg["roteiro"]
    palavras = int(r["duracao_minutos"] * r["palavras_por_minuto"])
    n_cenas = max(6, round(palavras / 43))

    pedido = f"""Canal: {canal['nome']}
Nicho: {canal['nicho']}
Público: {canal['publico']}
Tom: {canal['tom']}
Idioma da narração: {canal['idioma']}

TEMA DO VÍDEO: {tema}
{('Observações do criador: ' + observacoes) if observacoes else ''}

Escreva:
1. Um vídeo longo com cerca de {palavras} palavras de narração no total, dividido em aproximadamente {n_cenas} cenas.
2. Um Short independente (vertical, 35 a 50 segundos, 4 a 6 cenas) que funcione sozinho e desperte vontade de ver o vídeo longo — gancho já na primeira frase.
3. Metadados de SEO em português.

{texto_catalogo()}

Formato exato da resposta (JSON):
{MODELO_JSON}"""

    texto = chamar_ia(SISTEMA, pedido, cfg, max_tokens=32000, timeout=900)
    try:
        rot = _extrair_json(texto)
    except Exception:
        raise SystemExit("A resposta não veio em JSON válido. Rode de novo.\n\n" + texto[:1500])
    return corrigir_animacoes(rot, cfg)


def corrigir_animacoes(rot, cfg):
    """Valida as animações de todas as cenas; pede à IA para consertar as que têm erro
    (uma rodada). O que continuar com erro fica sem animação e vai para os avisos."""
    from . import animacao

    def todos_problemas():
        out = []
        for secao, cenas in (("longo", rot.get("cenas", [])), ("short", rot.get("short", {}).get("cenas", []))):
            for i, erros in animacao.problemas(cenas).items():
                out.append((secao, i, erros))
        return out

    ruins = todos_problemas()
    if ruins:
        itens = []
        for secao, i, erros in ruins:
            c = (rot["cenas"] if secao == "longo" else rot["short"]["cenas"])[i]
            itens.append({"secao": secao, "indice": i, "narracao": c["narracao"],
                          "animacao_modelo": c.get("animacao_modelo"), "erros": erros})
        pedido = f"""Estas cenas têm erros na animação. Corrija só o animacao_modelo de cada uma,
mantendo a ideia e seguindo o catálogo.

{texto_catalogo()}

CENAS COM ERRO:
{json.dumps(itens, ensure_ascii=False, indent=1)}

Responda só com JSON: {{"correcoes": [{{"secao": "longo|short", "indice": 0, "animacao_modelo": {{...}}}}]}}"""
        try:
            resp = _extrair_json(chamar_ia(SISTEMA, pedido, cfg, max_tokens=16000, timeout=600))
            for c in resp.get("correcoes", []):
                cenas = rot["cenas"] if c.get("secao") == "longo" else rot["short"]["cenas"]
                if 0 <= int(c["indice"]) < len(cenas) and isinstance(c.get("animacao_modelo"), dict):
                    cenas[int(c["indice"])]["animacao_modelo"] = c["animacao_modelo"]
        except (SystemExit, ValueError, KeyError, TypeError):
            pass
        ruins = todos_problemas()

    avisos = []
    for secao, i, erros in ruins:
        c = (rot["cenas"] if secao == "longo" else rot["short"]["cenas"])[i]
        # palavra de "quando" ausente só atrasa/adianta o elemento: mantém a animação
        if all("não aparece na narração" in e for e in erros):
            continue
        c.pop("animacao_modelo", None)
        avisos.append(f"{'Vídeo' if secao == 'longo' else 'Short'}, cena {i + 1}: animação removida ({'; '.join(erros[:3])})")
    rot["avisos_animacao"] = avisos
    return rot


def reescrever_cena(rot, secao, indice, instrucao, cfg):
    """Reescreve uma única cena mantendo a continuidade com as vizinhas."""
    cenas = rot["cenas"] if secao == "longo" else rot["short"]["cenas"]
    atual = cenas[indice]
    antes = cenas[indice - 1]["narracao"] if indice > 0 else "(início do vídeo)"
    depois = cenas[indice + 1]["narracao"] if indice + 1 < len(cenas) else "(fim do vídeo)"
    pedido = f"""Vídeo: {rot['titulo']}
Formato: {'vídeo longo' if secao == 'longo' else 'Short vertical'}

Cena anterior: {antes}
CENA ATUAL (reescrever): {atual['narracao']}
Cena seguinte: {depois}

Instrução do criador: {instrucao or 'deixe mais envolvente, mantendo os fatos e o tamanho'}

Animação atual da cena: {json.dumps(atual.get("animacao_modelo"), ensure_ascii=False)}
Reescreva também a animação para acompanhar a nova narração (os "quando" usam palavras da NOVA narração).

{texto_catalogo()}

Responda só com JSON: {{"narracao": "...", "animacao_modelo": {{"tipo": "...", "props": {{}}}}, "prompt_imagem": "english prompt", "busca_stock": "keywords"}}"""
    texto = chamar_ia(SISTEMA, pedido, cfg, max_tokens=6000, timeout=300)
    nova = _extrair_json(texto)
    cena = {**atual, **{k: nova[k] for k in ("narracao", "animacao_modelo", "prompt_imagem", "busca_stock") if k in nova}}
    from . import animacao
    if animacao.tem_modelo(cena) and animacao.validar([cena["animacao_modelo"]])[0]:
        cena["animacao_modelo"] = atual.get("animacao_modelo")  # IA errou: mantém a anterior
        if not cena["animacao_modelo"]:
            cena.pop("animacao_modelo", None)
    return cena


def roteiro_em_markdown(rot):
    """Versão legível para revisar o roteiro antes de gerar o vídeo."""
    linhas = [f"# {rot['titulo']}", ""]
    linhas += ["**Títulos alternativos:** " + " | ".join(rot.get("titulos_alternativos", [])), ""]
    linhas += [f"**Thumbnail:** {rot['thumbnail']['texto']}", ""]
    total = 0
    linhas.append("## Vídeo longo")
    for i, c in enumerate(rot["cenas"], 1):
        total += len(c["narracao"].split())
        anim = (c.get("animacao_modelo") or {}).get("tipo") or f"foto: {c.get('prompt_imagem', '')}"
        linhas += [f"**Cena {i}** — _{anim}_", "", c["narracao"], ""]
    linhas.insert(2, f"_~{total} palavras (~{total / 150:.1f} min)_\n")
    linhas.append(f"## Short — {rot['short']['titulo']}")
    for c in rot["short"]["cenas"]:
        linhas += [c["narracao"], ""]
    linhas += ["## Descrição", "", rot["descricao"], "", "**Tags:** " + ", ".join(rot["tags"]), ""]
    if rot.get("avisos_animacao"):
        linhas += ["## Animações removidas", ""] + [f"- {a}" for a in rot["avisos_animacao"]] + [""]
    linhas.append("## ⚠️ Conferir antes de publicar")
    linhas += [f"- [ ] {f}" for f in rot.get("fontes_para_checar", [])]
    return "\n".join(linhas)


def refazer_animacao(rot, secao, indice, instrucao, cfg):
    """Gera de novo só a animação de uma cena, mantendo a narração."""
    from . import animacao
    cenas = rot["cenas"] if secao == "longo" else rot["short"]["cenas"]
    atual = cenas[indice]
    antes = cenas[indice - 1] if indice > 0 else None
    pedido = f"""Vídeo: {rot['titulo']}
Formato: {'vídeo longo (horizontal)' if secao == 'longo' else 'Short (vertical)'}
Cena anterior: {antes['narracao'] if antes else '(início do vídeo)'}
Animação da cena anterior: {json.dumps(antes.get('animacao_modelo') if antes else None, ensure_ascii=False)}

NARRAÇÃO DA CENA (não mude): {atual['narracao']}
Animação atual: {json.dumps(atual.get('animacao_modelo'), ensure_ascii=False)}

Instrução do criador: {instrucao or 'crie uma animação melhor para esta narração'}

{texto_catalogo()}

Responda só com JSON: {{"animacao_modelo": {{"tipo": "...", "props": {{}}}}}}"""
    nova = _extrair_json(chamar_ia(SISTEMA, pedido, cfg, max_tokens=6000, timeout=300)).get("animacao_modelo")
    if not isinstance(nova, dict):
        raise SystemExit("A IA não devolveu uma animação. Tente de novo.")
    erros = animacao.validar([nova])[0]
    if erros:
        raise SystemExit("A animação que a IA criou tem erros:\n- " + "\n- ".join(erros[:5]))
    return {**atual, "animacao_modelo": nova}
