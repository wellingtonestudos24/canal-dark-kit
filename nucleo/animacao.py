"""Render das animações de cada cena com o Remotion (pasta animacoes-remotion/).

No roteiro, a cena animada tem:
    "animacao_modelo": {"tipo": "FluxoEntreAtores", "props": {...}}

O pipeline acrescenta duracao (narração + pausa), alinhamento (palavras com tempo)
e narracao, grava um props.json e roda o Remotion. O resultado fica em cache: só
renderiza de novo se o modelo, os dados, a narração ou o código das animações mudarem.
"""
import hashlib
import json
import os
import shutil
import subprocess
from pathlib import Path

from . import midia
from .config import RAIZ

PASTA = RAIZ / "animacoes-remotion"
MODELOS = ["FluxoEntreAtores", "CaixasDoBalanco", "Citacao", "Composta", "NumeroGrande", "GraficoLinha",
           "GraficoBarras", "LinhaDoTempo", "Lista", "Abertura", "Encerramento"]


def tem_modelo(cena):
    m = cena.get("animacao_modelo")
    return isinstance(m, dict) and bool(m.get("tipo"))


# ------------------------------------------------------------------ node / npx
def _exe(nome):
    caminho = shutil.which(nome) or shutil.which(nome + ".cmd")
    if not caminho:
        raise SystemExit("Node.js não encontrado. Instale com: winget install OpenJS.NodeJS.LTS "
                         "(Windows) ou brew install node (Mac), feche e abra o terminal e rode de novo.")
    return caminho


def _rodar(args, mensagem_erro):
    r = subprocess.run(args, cwd=PASTA, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        saida = (r.stderr or "") + "\n" + (r.stdout or "")
        raise SystemExit(f"{mensagem_erro}:\n{saida.strip()[-2500:]}")
    return r


def _garantir_instalado():
    if (PASTA / "node_modules" / "remotion").is_dir():
        return
    print("  [animação] instalando dependências do Remotion (só na primeira vez)...", flush=True)
    _rodar([_exe("npm"), "install", "--no-audit", "--no-fund"], "Erro no npm install")


def _hash_codigo():
    """Muda quando qualquer arquivo de src/ ou public/ muda."""
    h = hashlib.sha1()
    for base in ("src", "public"):
        for arq in sorted((PASTA / base).rglob("*")):
            if arq.is_file():
                h.update(str(arq.relative_to(PASTA)).encode())
                h.update(arq.read_bytes())
    h.update((PASTA / "package.json").read_bytes())
    return h.hexdigest()[:10]


_BUNDLE = {}


def _bundle():
    """Empacota o projeto uma vez por versão do código (economiza ~10 s por cena)."""
    _garantir_instalado()
    versao = _hash_codigo()
    if versao in _BUNDLE:
        return _BUNDLE[versao], versao
    destino = PASTA / ".bundles" / versao
    if not (destino / "index.html").exists():
        print("  [animação] empacotando os modelos...", flush=True)
        _rodar([_exe("npx"), "remotion", "bundle", "src/index.ts", f"--out-dir={destino}"],
               "Erro ao empacotar as animações")
    _BUNDLE[versao] = destino
    return destino, versao


# ------------------------------------------------------------------ render
def props_da_cena(cena, audio: Path, pausa):
    """Props completos: os da cena + duração e tempos da narração."""
    modelo = cena["animacao_modelo"]
    fala = midia.duracao(audio)
    return {
        **(modelo.get("props") or {}),
        "duracao": round(fala + pausa, 3),
        "alinhamento": midia.alinhamento(audio, cena["narracao"]),
        "narracao": cena["narracao"],
    }


def composicao(cena, vertical):
    tipo = cena["animacao_modelo"]["tipo"]
    if tipo not in MODELOS:
        raise SystemExit(f"Modelo de animação desconhecido: {tipo}. Disponíveis: {', '.join(MODELOS)}")
    return f"{tipo}-Vertical" if vertical else tipo


def arquivo_render(pasta: Path, nome, i, cena, props, vertical, versao):
    chave = json.dumps({"c": composicao(cena, vertical), "p": props, "v": versao},
                       sort_keys=True, ensure_ascii=False)
    h = hashlib.sha1(chave.encode()).hexdigest()[:8]
    return pasta / f"_partes_{nome}" / f"anim_{i + 1:02d}_{h}.mp4"


def renderizar_cena(pasta: Path, nome, i, cena, audio: Path, cfg, vertical=False):
    """Gera (ou reaproveita) o vídeo da animação da cena e devolve o caminho."""
    bundle, versao = _bundle()
    props = props_da_cena(cena, audio, cfg["voz"]["pausa_entre_cenas"])
    saida = arquivo_render(Path(pasta).resolve(), nome, i, cena, props, vertical, versao)
    if saida.exists() and saida.stat().st_size > 0:
        return saida
    saida.parent.mkdir(exist_ok=True)
    arq_props = saida.with_suffix(".props.json")
    arq_props.write_text(json.dumps(props, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"  [animação] cena {i + 1:02d}: {composicao(cena, vertical)}", flush=True)
    tmp = saida.with_suffix(".tmp.mp4")
    _rodar([_exe("npx"), "remotion", "render", str(bundle), composicao(cena, vertical), str(tmp),
            f"--props={arq_props}", "--crf=18", "--log=error"],
           f"Erro ao renderizar a animação da cena {i + 1}")
    os.replace(tmp, saida)
    return saida


def ultimo_render(pasta: Path, nome, i):
    """Render mais recente da cena (para mostrar a prévia no Estúdio)."""
    achados = sorted((pasta / f"_partes_{nome}").glob(f"anim_{i + 1:02d}_*.mp4"),
                     key=lambda p: p.stat().st_mtime)
    achados = [a for a in achados if not a.name.endswith(".tmp.mp4")]
    return achados[-1] if achados else None


# ------------------------------------------------------------------ validação
def validar(modelos):
    """Valida uma lista de {"tipo", "props"} com os esquemas zod do Remotion.
    Devolve, para cada um, a lista de erros (vazia = ok)."""
    if not modelos:
        return []
    _garantir_instalado()
    r = subprocess.run([_exe("node"), "scripts/validar.mjs"], cwd=PASTA, input=json.dumps(modelos, ensure_ascii=False),
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        raise SystemExit("Erro ao validar as animações:\n" + (r.stderr or r.stdout)[-1500:])
    return [[] if x.get("ok") else x.get("erros", ["inválido"]) for x in json.loads(r.stdout)]


_CAMPOS_TEMPO = {"quando", "ate", "grande_ate", "texto_quando", "texto_ate", "autor_quando",
                 "sub_quando", "riscar_quando", "sumir_quando", "titulo_quando", "proximo_quando"}


def _norm(s):
    import re
    import unicodedata
    s = unicodedata.normalize("NFD", str(s))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9%]+", " ", s).split()


def palavras_ausentes(cena):
    """Valores de "quando" que citam palavras que não estão na narração da cena."""
    import re
    narr = _norm(cena.get("narracao", ""))
    faltando = []

    def existe(alvo):
        for i in range(len(narr) - len(alvo) + 1):
            if all(narr[i + j] == a or (j == len(alvo) - 1 and narr[i + j].startswith(a)) for j, a in enumerate(alvo)):
                return True
        return False

    def andar(v, caminho):
        if isinstance(v, dict):
            for k, x in v.items():
                if k in _CAMPOS_TEMPO and isinstance(x, str) and not caminho.endswith("destaque."):
                    # texto é sempre palavra ("1927" é o ano narrado); segundos vêm como número
                    texto = re.sub(r"(#\d+)?(@fim)?([+-]\d+([.,]\d+)?)?$", "", x.strip())
                    alvo = _norm(texto)
                    if alvo and not existe(alvo):
                        faltando.append(f"{caminho}{k}: a palavra \"{texto}\" não aparece na narração da cena")
                else:
                    andar(x, f"{caminho}{k}.")
        elif isinstance(v, list):
            for i, x in enumerate(v):
                andar(x, f"{caminho}{i}.")

    andar((cena.get("animacao_modelo") or {}).get("props") or {}, "")
    return faltando


def problemas(cenas):
    """Erros de cada cena (esquema + palavras de "quando"). Cena sem modelo conta como erro."""
    com = [i for i, c in enumerate(cenas) if tem_modelo(c)]
    erros_esquema = validar([cenas[i]["animacao_modelo"] for i in com])
    out = {}
    for i, c in enumerate(cenas):
        if not tem_modelo(c):
            out[i] = ["cena sem animacao_modelo"]
    for i, e in zip(com, erros_esquema):
        e = e + palavras_ausentes(cenas[i])
        if e:
            out[i] = e
    return out
