import os
import re
import unicodedata
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parent.parent
PROJETOS = RAIZ / "projetos"


def localizar_ffmpeg():
    """No Windows, o winget instala o FFmpeg numa pasta que terminais já abertos
    não enxergam. Procura nos lugares de sempre e coloca no PATH deste processo."""
    import glob
    import shutil
    if shutil.which("ffmpeg") and shutil.which("ffprobe"):
        return
    base = os.environ.get("LOCALAPPDATA", "")
    candidatos = [os.path.join(base, "Microsoft", "WinGet", "Links")]
    candidatos += glob.glob(os.path.join(base, "Microsoft", "WinGet", "Packages", "Gyan.FFmpeg*", "*", "bin"))
    candidatos += [r"C:\ffmpeg\bin", r"C:\Program Files\ffmpeg\bin", "/opt/homebrew/bin", "/usr/local/bin"]
    for pasta in candidatos:
        exe = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
        if pasta and os.path.isfile(os.path.join(pasta, exe)):
            os.environ["PATH"] = pasta + os.pathsep + os.environ.get("PATH", "")
            return


def carregar_env():
    localizar_ffmpeg()
    env = RAIZ / ".env"
    if env.exists():
        for linha in env.read_text(encoding="utf-8").splitlines():
            linha = linha.strip()
            if not linha or linha.startswith("#") or "=" not in linha:
                continue
            k, v = linha.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def carregar_config():
    carregar_env()
    with open(RAIZ / "config.yaml", encoding="utf-8") as f:
        return yaml.safe_load(f)


def chave(nome, obrigatoria=True):
    valor = os.environ.get(nome, "").strip()
    if obrigatoria and not valor:
        raise SystemExit(f"Falta a chave {nome} no arquivo .env")
    return valor


def slugify(texto, limite=60):
    t = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    t = re.sub(r"[^a-zA-Z0-9]+", "-", t).strip("-").lower()
    return t[:limite].strip("-") or "video"


def pasta_projeto(slug):
    p = PROJETOS / slug
    if not p.exists():
        raise SystemExit(f"Projeto '{slug}' não encontrado em {PROJETOS}")
    return p
