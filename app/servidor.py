"""
Estúdio do canal dark — servidor local.
Rode na raiz do projeto:  python -m app.servidor   →  http://localhost:8000
"""
import json
import os
import shutil
import threading
import traceback
import uuid
from pathlib import Path

import yaml
from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.responses import FileResponse, JSONResponse, Response
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from nucleo import animacao, midia, roteiro, video
from nucleo.catalogo_animacoes import CATALOGO
from nucleo.config import PROJETOS, RAIZ, carregar_config, slugify

WEB = Path(__file__).parent / "web"
CHAVES = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "ELEVENLABS_API_KEY", "PIXABAY_API_KEY", "PEXELS_API_KEY"]

JOBS = {}            # id -> estado do job
OCUPADOS = {}        # slug -> id do job em andamento
TRAVA = threading.Lock()


# ================================================================ utilidades
def erro(msg, status=400):
    return JSONResponse({"erro": msg}, status_code=status)


def pasta(slug):
    p = (PROJETOS / slug).resolve()
    if PROJETOS.resolve() not in p.parents or not (p / "roteiro.json").exists():
        return None
    return p


def ler(slug):
    return json.loads((PROJETOS / slug / "roteiro.json").read_text(encoding="utf-8"))


def salvar(slug, rot):
    p = PROJETOS / slug
    (p / "roteiro.json").write_text(json.dumps(rot, ensure_ascii=False, indent=2), encoding="utf-8")
    (p / "roteiro.md").write_text(roteiro.roteiro_em_markdown(rot), encoding="utf-8")


def url_arquivo(slug, caminho: Path):
    if not caminho.exists():
        return None
    rel = caminho.relative_to(PROJETOS / slug).as_posix()
    return f"/api/projetos/{slug}/arquivo/{rel}?v={int(caminho.stat().st_mtime)}"


def status_projeto(rot, p):
    if rot.get("youtube_longo") or rot.get("youtube_short"):
        return "agendado" if rot.get("agendado_longo") or rot.get("agendado_short") else "publicado"
    if rot.get("aprovado"):
        return "aprovado"
    if (p / "video_longo.mp4").exists():
        return "pronto"
    return "rascunho"


def iniciar_job(tipo, slug, funcao):
    """Roda `funcao(job)` numa thread e devolve o id para acompanhar."""
    with TRAVA:
        if slug and slug in OCUPADOS:
            return None
        jid = uuid.uuid4().hex[:10]
        job = {"id": jid, "tipo": tipo, "slug": slug, "estado": "rodando",
               "progresso": 0, "mensagem": "Iniciando...", "erro": None}
        JOBS[jid] = job
        if slug:
            OCUPADOS[slug] = jid

    def alvo():
        try:
            funcao(job)
            job.update(estado="ok", progresso=100, mensagem=job.get("final") or "Concluído")
        except BaseException as e:  # SystemExit carrega as mensagens de erro do núcleo
            traceback.print_exc()
            job.update(estado="erro", erro=str(e) or e.__class__.__name__)
        finally:
            with TRAVA:
                if job.get("slug") in OCUPADOS:
                    OCUPADOS.pop(job["slug"], None)

    threading.Thread(target=alvo, daemon=True).start()
    return jid


# ================================================================ config
async def get_config(req):
    cfg = carregar_config()
    chaves = {k: bool(os.environ.get(k, "").strip()) for k in CHAVES}
    return JSONResponse({"config": cfg, "chaves": chaves})


async def put_config(req):
    corpo = await req.json()
    if "config" in corpo:
        with open(RAIZ / "config.yaml", "w", encoding="utf-8") as f:
            yaml.safe_dump(corpo["config"], f, allow_unicode=True, sort_keys=False)
    novas = {k: v.strip() for k, v in (corpo.get("chaves") or {}).items() if k in CHAVES and v and v.strip()}
    if novas:
        env = RAIZ / ".env"
        atuais = {}
        if env.exists():
            for linha in env.read_text(encoding="utf-8").splitlines():
                if "=" in linha and not linha.strip().startswith("#"):
                    k, v = linha.split("=", 1)
                    atuais[k.strip()] = v.strip()
        atuais.update(novas)
        env.write_text("".join(f"{k}={v}\n" for k, v in atuais.items()), encoding="utf-8")
        os.environ.update(novas)
    return await get_config(req)


async def get_vozes(req):
    try:
        return JSONResponse(midia.listar_vozes())
    except SystemExit as e:
        return erro(str(e))


# ================================================================ projetos
async def listar(req):
    itens = []
    if PROJETOS.exists():
        for p in PROJETOS.iterdir():
            if not (p / "roteiro.json").exists() or p.name.startswith("_"):
                continue
            rot = json.loads((p / "roteiro.json").read_text(encoding="utf-8"))
            itens.append({
                "slug": p.name, "titulo": rot["titulo"], "tema": rot.get("tema", ""),
                "status": status_projeto(rot, p), "cenas": len(rot["cenas"]),
                "thumb": url_arquivo(p.name, p / "thumbnail.jpg"),
                "agendado_longo": rot.get("agendado_longo"), "agendado_short": rot.get("agendado_short"),
                "atualizado": (p / "roteiro.json").stat().st_mtime,
                "job": OCUPADOS.get(p.name),
            })
    itens.sort(key=lambda x: -x["atualizado"])
    return JSONResponse(itens)


async def criar(req):
    corpo = await req.json()
    tema = (corpo.get("tema") or "").strip()
    if not tema:
        return erro("Informe o tema do vídeo.")

    def tarefa(job):
        cfg = carregar_config()
        if corpo.get("duracao"):
            cfg["roteiro"]["duracao_minutos"] = float(corpo["duracao"])
        job["mensagem"] = f"{roteiro.NOME[cfg['roteiro'].get('provedor', 'anthropic')]} está escrevendo o roteiro (cerca de 1 minuto)..."
        job["progresso"] = 15
        rot = roteiro.gerar_roteiro(tema, cfg, corpo.get("obs") or "")
        rot.update(tema=tema, aprovado=False, checklist=[False] * len(rot.get("fontes_para_checar", [])))
        slug = slugify(rot["titulo"])
        base, n = slug, 2
        while (PROJETOS / slug).exists():
            slug, n = f"{base}-{n}", n + 1
        (PROJETOS / slug).mkdir(parents=True)
        salvar(slug, rot)
        job["slug_criado"] = slug
        job["final"] = "Roteiro pronto"

    return JSONResponse({"job": iniciar_job("roteiro", None, tarefa)})


async def detalhe(req):
    slug = req.path_params["slug"]
    p = pasta(slug)
    if not p:
        return erro("Projeto não encontrado", 404)
    cfg = carregar_config()
    rot = ler(slug)

    def midias(cenas, nome):
        out = []
        for i, c in enumerate(cenas):
            a, im = video.arquivos_cena(p, nome, i, c, cfg)
            anim = video.animacao_da_cena(p, c, nome, i)
            out.append({"audio": url_arquivo(slug, a), "imagem": url_arquivo(slug, im),
                        "animacao": url_arquivo(slug, anim) if anim else None})
        return out

    return JSONResponse({
        "slug": slug, "roteiro": rot, "status": status_projeto(rot, p),
        "midias_longo": midias(rot["cenas"], "video_longo"),
        "midias_short": midias(rot.get("short", {}).get("cenas", []), "short"),
        "video_longo": url_arquivo(slug, p / "video_longo.mp4"),
        "short": url_arquivo(slug, p / "short.mp4"),
        "thumbnail": url_arquivo(slug, p / "thumbnail.jpg"),
        "job": OCUPADOS.get(slug),
    })


async def atualizar(req):
    slug = req.path_params["slug"]
    if not pasta(slug):
        return erro("Projeto não encontrado", 404)
    if slug in OCUPADOS:
        return erro("Espere a tarefa em andamento terminar.")
    novo = (await req.json())["roteiro"]
    atual = ler(slug)
    if novo.get("aprovado") and not all(novo.get("checklist") or [True]):
        return erro("Marque todos os itens de conferência antes de aprovar.")
    for k in ("youtube_longo", "youtube_short", "agendado_longo", "agendado_short"):
        if k in atual:
            novo[k] = atual[k]  # o front não sobrescreve dados de publicação
    salvar(slug, novo)
    return await detalhe(req)


async def apagar(req):
    import shutil
    slug = req.path_params["slug"]
    p = pasta(slug)
    if not p:
        return erro("Projeto não encontrado", 404)
    if slug in OCUPADOS:
        return erro("Espere a tarefa em andamento terminar.")
    shutil.rmtree(p)
    return JSONResponse({"ok": True})


async def arquivo(req):
    slug, caminho = req.path_params["slug"], req.path_params["caminho"]
    p = pasta(slug)
    if not p:
        return Response(status_code=404)
    alvo = (p / caminho).resolve()
    if p not in alvo.parents or not alvo.is_file():
        return Response(status_code=404)
    return FileResponse(alvo)


# ================================================================ ações
def _cenas(rot, secao):
    return rot["cenas"] if secao == "longo" else rot["short"]["cenas"]


async def acao_cena(req):
    slug = req.path_params["slug"]
    if not pasta(slug):
        return erro("Projeto não encontrado", 404)
    corpo = await req.json()
    secao, i, acao = corpo.get("secao", "longo"), int(corpo["indice"]), corpo["acao"]

    def tarefa(job):
        cfg = carregar_config()
        rot = ler(slug)
        cenas = _cenas(rot, secao)
        nome = "video_longo" if secao == "longo" else "short"
        vertical = secao == "short"
        p = PROJETOS / slug
        if acao == "animacao_ia":
            job["mensagem"] = "Refazendo a animação com IA..."
            cenas[i] = roteiro.refazer_animacao(rot, secao, i, corpo.get("instrucao", ""), cfg)
            salvar(slug, rot)
            job["final"] = "Animação refeita — clique em Gerar animação para ver"
            return
        if acao == "reescrever":
            job["mensagem"] = "Reescrevendo a cena..."
            cenas[i] = roteiro.reescrever_cena(rot, secao, i, corpo.get("instrucao", ""), cfg)
            salvar(slug, rot)
            job["final"] = "Cena reescrita"
            return
        audio, img = video.arquivos_cena(p, nome, i, cenas[i], cfg)
        if acao in ("imagem", "tudo") and img.exists():
            img.unlink()
        if acao in ("voz", "tudo") and audio.exists():
            audio.unlink()
        job["mensagem"] = {"imagem": "Gerando imagem...", "voz": "Gerando narração...",
                           "animacao": "Gerando animação (narração + render)..."}.get(acao, "Gerando prévia...")
        video.preparar_cena(cenas, i, p, nome, cfg, vertical)
        job["final"] = "Prévia atualizada"

    jid = iniciar_job("cena", slug, tarefa)
    return JSONResponse({"job": jid}) if jid else erro("Já existe uma tarefa rodando neste projeto.")


async def gerar(req):
    slug = req.path_params["slug"]
    if not pasta(slug):
        return erro("Projeto não encontrado", 404)
    alvo = (await req.json()).get("alvo", "tudo")  # tudo | longo | short | previas

    def tarefa(job):
        cfg = carregar_config()
        rot = ler(slug)
        p = PROJETOS / slug
        etapas = []
        if alvo == "previas":
            todas = [("video_longo", rot["cenas"], False), ("short", rot["short"]["cenas"], True)]
            total = sum(len(c) for _, c, _ in todas)
            feito = 0
            for nome, cenas, vertical in todas:
                for i in range(len(cenas)):
                    job.update(mensagem=f"Prévia {feito + 1} de {total}", progresso=int(feito / total * 100))
                    video.preparar_cena(cenas, i, p, nome, cfg, vertical)
                    feito += 1
            job["final"] = "Prévias prontas — confira cena a cena"
            return
        if alvo in ("tudo", "longo"):
            etapas.append(("video_longo", rot["cenas"], False))
        if alvo in ("tudo", "short"):
            etapas.append(("short", rot["short"]["cenas"], True))
        fatia = 100 / len(etapas)
        for k, (nome, cenas, vertical) in enumerate(etapas):
            rotulo = "Vídeo longo" if nome == "video_longo" else "Short"

            def prog(i, total, msg, k=k, rotulo=rotulo):
                job.update(progresso=int(k * fatia + fatia * 0.95 * i / max(total, 1)),
                           mensagem=f"{rotulo}: {msg}")

            video.renderizar(cenas, p, nome, cfg, vertical, progresso=prog)
            if nome == "video_longo":
                job["mensagem"] = "Thumbnail..."
                if (p / "thumbnail_personalizada.jpg").exists():  # feita à mão: tem prioridade
                    shutil.copy(p / "thumbnail_personalizada.jpg", p / "thumbnail.jpg")
                else:
                    fundo = midia.imagem(rot["thumbnail"], p / "_thumb_fundo.png", cfg, rotulo="Thumb")
                    midia.thumbnail(fundo, rot["thumbnail"]["texto"], p / "thumbnail.jpg", cfg)
        job["final"] = "Vídeo pronto — assista antes de aprovar"

    jid = iniciar_job("gerar", slug, tarefa)
    return JSONResponse({"job": jid}) if jid else erro("Já existe uma tarefa rodando neste projeto.")


async def refazer_thumb(req):
    slug = req.path_params["slug"]
    p = pasta(slug)
    if not p:
        return erro("Projeto não encontrado", 404)
    corpo = await req.json()
    cfg = carregar_config()
    rot = ler(slug)
    if corpo.get("texto"):
        rot["thumbnail"]["texto"] = corpo["texto"]
    if corpo.get("nova_imagem") and (p / "_thumb_fundo.png").exists():
        (p / "_thumb_fundo.png").unlink()
    salvar(slug, rot)

    def tarefa(job):
        job["mensagem"] = "Gerando thumbnail..."
        fundo = midia.imagem(rot["thumbnail"], p / "_thumb_fundo.png", cfg, rotulo="Thumb")
        midia.thumbnail(fundo, rot["thumbnail"]["texto"], p / "thumbnail.jpg", cfg)
        job["final"] = "Thumbnail atualizada"

    jid = iniciar_job("thumb", slug, tarefa)
    return JSONResponse({"job": jid}) if jid else erro("Já existe uma tarefa rodando neste projeto.")


async def publicar(req):
    slug = req.path_params["slug"]
    p = pasta(slug)
    if not p:
        return erro("Projeto não encontrado", 404)
    corpo = await req.json()
    rot = ler(slug)
    if not rot.get("aprovado"):
        return erro("Aprove o projeto antes de publicar.")
    if corpo.get("titulo"):
        rot["titulo"] = corpo["titulo"][:100]
        salvar(slug, rot)

    def tarefa(job):
        from nucleo import youtube
        cfg = carregar_config()
        r = ler(slug)
        if corpo.get("longo_ativo", True) and (p / "video_longo.mp4").exists() and not r.get("youtube_longo"):
            job.update(mensagem="Enviando vídeo longo...", progresso=10)
            r["youtube_longo"] = youtube.enviar(p / "video_longo.mp4", r["titulo"], r["descricao"], r["tags"],
                                                cfg, corpo.get("longo") or None, p / "thumbnail.jpg")
            r["agendado_longo"] = corpo.get("longo") or None
            salvar(slug, r)
        if corpo.get("short_ativo", True) and (p / "short.mp4").exists() and not r.get("youtube_short"):
            job.update(mensagem="Enviando Short...", progresso=60)
            link = f"\n\nVídeo completo: https://youtu.be/{r['youtube_longo']}" if r.get("youtube_longo") else ""
            r["youtube_short"] = youtube.enviar(p / "short.mp4", r["short"]["titulo"] + " #Shorts",
                                                r["short"]["titulo"] + link + "\n\n#Shorts", r["tags"][:10],
                                                cfg, corpo.get("short") or None)
            r["agendado_short"] = corpo.get("short") or None
            salvar(slug, r)
        job["final"] = "Enviado ao YouTube"

    jid = iniciar_job("publicar", slug, tarefa)
    return JSONResponse({"job": jid}) if jid else erro("Já existe uma tarefa rodando neste projeto.")


async def get_job(req):
    job = JOBS.get(req.path_params["jid"])
    return JSONResponse(job) if job else erro("Tarefa não encontrada", 404)


# ================================================================ animações
async def get_catalogo(req):
    return JSONResponse({"modelos": CATALOGO})


async def validar_animacao(req):
    corpo = await req.json()
    modelo = corpo.get("modelo")
    if not modelo:
        return JSONResponse({"erros": []})

    def conferir():
        try:
            erros = animacao.validar([modelo])[0]
        except SystemExit as e:
            return [str(e)]
        return erros + animacao.palavras_ausentes({"narracao": corpo.get("narracao", ""), "animacao_modelo": modelo})

    return JSONResponse({"erros": await run_in_threadpool(conferir)})


async def index(req):
    return FileResponse(WEB / "index.html")


app = Starlette(routes=[
    Route("/", index),
    Route("/api/config", get_config, methods=["GET"]),
    Route("/api/config", put_config, methods=["PUT"]),
    Route("/api/vozes", get_vozes),
    Route("/api/projetos", listar, methods=["GET"]),
    Route("/api/projetos", criar, methods=["POST"]),
    Route("/api/projetos/{slug}", detalhe, methods=["GET"]),
    Route("/api/projetos/{slug}", atualizar, methods=["PUT"]),
    Route("/api/projetos/{slug}", apagar, methods=["DELETE"]),
    Route("/api/projetos/{slug}/arquivo/{caminho:path}", arquivo),
    Route("/api/projetos/{slug}/cena", acao_cena, methods=["POST"]),
    Route("/api/projetos/{slug}/gerar", gerar, methods=["POST"]),
    Route("/api/projetos/{slug}/thumbnail", refazer_thumb, methods=["POST"]),
    Route("/api/projetos/{slug}/publicar", publicar, methods=["POST"]),
    Route("/api/jobs/{jid}", get_job),
    Route("/api/animacoes/catalogo", get_catalogo),
    Route("/api/animacoes/validar", validar_animacao, methods=["POST"]),
    Mount("/static", StaticFiles(directory=WEB), name="static"),
])


if __name__ == "__main__":
    import uvicorn
    PROJETOS.mkdir(exist_ok=True)
    print("\n  Estúdio aberto em  http://localhost:8000\n")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")
