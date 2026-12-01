"""Geração de narração (ElevenLabs) e imagens (OpenAI / Pexels / placeholder)."""
import base64
import json
import shutil
import subprocess
from pathlib import Path

import requests
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from .config import chave


# ----------------------------------------------------------------- áudio
def duracao(arquivo):
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(arquivo)],
            capture_output=True, text=True, check=True,
        )
    except FileNotFoundError:
        raise SystemExit("FFmpeg não encontrado. Instale com: winget install Gyan.FFmpeg (Windows) ou brew install ffmpeg (Mac), feche e abra o terminal e rode o Estúdio de novo.")
    return float(out.stdout.strip())


def narrar(texto, destino: Path, cfg, anterior="", proximo=""):
    if destino.exists() and destino.stat().st_size > 0:
        return destino
    v = cfg["voz"]
    if v["provedor"] == "silencio":
        segundos = max(2.0, len(texto.split()) / 2.5)
        if not shutil.which("ffmpeg"):
            raise SystemExit("FFmpeg não encontrado. Instale com: winget install Gyan.FFmpeg (Windows) ou brew install ffmpeg (Mac), feche e abra o terminal e rode o Estúdio de novo.")
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
             "-t", f"{segundos:.2f}", "-c:a", "libmp3lame", str(destino)],
            check=True,
        )
        return destino

    # endpoint "with-timestamps": devolve o áudio e o tempo de cada caractere
    url = (f"https://api.elevenlabs.io/v1/text-to-speech/{v['voice_id']}/with-timestamps"
           "?output_format=mp3_44100_128")
    corpo = {
        "text": texto,
        "model_id": v["modelo"],
        "voice_settings": {
            "stability": v["estabilidade"],
            "similarity_boost": v["similaridade"],
            "style": v["estilo"],
            "use_speaker_boost": True,
        },
    }
    # contexto ajuda a manter entonação contínua entre as cenas
    if anterior:
        corpo["previous_text"] = anterior
    if proximo:
        corpo["next_text"] = proximo
    resp = requests.post(url, headers={"xi-api-key": chave("ELEVENLABS_API_KEY")}, json=corpo, timeout=300)
    if resp.status_code != 200:
        raise SystemExit(f"Erro na ElevenLabs ({resp.status_code}): {resp.text[:400]}")
    dados = resp.json()
    destino.write_bytes(base64.b64decode(dados["audio_base64"]))
    al = dados.get("alignment") or dados.get("normalized_alignment")
    if al:
        palavras = palavras_de_caracteres(al["characters"], al["character_start_times_seconds"],
                                          al["character_end_times_seconds"])
        salvar_alinhamento(destino, texto, palavras, "elevenlabs")
    return destino


# ------------------------------------------------------- alinhamento por palavra
def arquivo_alinhamento(audio: Path) -> Path:
    """O alinhamento fica ao lado do mp3, com o mesmo nome e extensão .json."""
    return Path(audio).with_suffix(".json")


def palavras_de_caracteres(chars, inicios, fins):
    """Converte o alinhamento por caractere da ElevenLabs em [{palavra, inicio, fim}]."""
    palavras, atual, t0, t1 = [], "", 0.0, 0.0
    for c, a, b in zip(chars, inicios, fins):
        if c.isspace():
            if atual:
                palavras.append({"palavra": atual, "inicio": round(t0, 3), "fim": round(t1, 3)})
                atual = ""
            continue
        if not atual:
            t0 = a
        atual += c
        t1 = b
    if atual:
        palavras.append({"palavra": atual, "inicio": round(t0, 3), "fim": round(t1, 3)})
    return palavras


def salvar_alinhamento(audio: Path, texto, palavras, fonte):
    arquivo_alinhamento(audio).write_text(
        json.dumps({"texto": texto, "fonte": fonte, "palavras": palavras}, ensure_ascii=False, indent=1),
        encoding="utf-8")


def alinhamento_proporcional(texto, fala):
    """Sem tempos reais: distribui as palavras pela duração, proporcional ao tamanho."""
    brutas = texto.split()
    pesos = [len(p) + 1 for p in brutas]
    total = sum(pesos) or 1
    out, c = [], 0.0
    for p, w in zip(brutas, pesos):
        d = fala * w / total
        out.append({"palavra": p, "inicio": round(c, 3), "fim": round(c + d, 3)})
        c += d
    return out


def alinhamento(audio: Path, texto):
    """Palavras com tempo da narração. Usa o .json da ElevenLabs se existir e for do
    mesmo texto; senão (áudio antigo, voz "silencio"), cai no proporcional."""
    arq = arquivo_alinhamento(audio)
    if arq.exists():
        try:
            dados = json.loads(arq.read_text(encoding="utf-8"))
            if dados.get("texto") == texto and len(dados.get("palavras", [])) == len(texto.split()):
                return dados["palavras"]
        except (ValueError, KeyError):
            pass
    return alinhamento_proporcional(texto, duracao(audio))


def listar_vozes():
    resp = requests.get("https://api.elevenlabs.io/v1/voices",
                        headers={"xi-api-key": chave("ELEVENLABS_API_KEY")}, timeout=60)
    if resp.status_code != 200:
        raise SystemExit(f"Erro na ElevenLabs ({resp.status_code}): {resp.text[:300]}")
    return [
        {"id": v["voice_id"], "nome": v["name"], "preview": v.get("preview_url"),
         "rotulos": ", ".join(str(x) for x in (v.get("labels") or {}).values())}
        for v in resp.json().get("voices", [])
    ]


# ---------------------------------------------------------------- imagens
def _placeholder(destino, largura, altura, rotulo):
    img = Image.new("RGB", (largura, altura))
    d = ImageDraw.Draw(img)
    for y in range(altura):
        t = y / altura
        d.line([(0, y), (largura, y)], fill=(int(18 + 25 * t), int(16 + 10 * t), int(28 + 30 * t)))
    try:
        fonte = ImageFont.truetype("DejaVuSans-Bold.ttf", int(altura * 0.06))
    except OSError:
        fonte = ImageFont.load_default()
    d.text((largura / 2, altura / 2), rotulo, fill=(120, 110, 140), font=fonte, anchor="mm")
    img.save(destino, quality=92)


def _openai(prompt, destino, vertical, cfg):
    tamanho = "1024x1536" if vertical else "1536x1024"
    resp = requests.post(
        "https://api.openai.com/v1/images/generations",
        headers={"Authorization": f"Bearer {chave('OPENAI_API_KEY')}"},
        json={
            "model": cfg["imagens"]["modelo_openai"],
            "prompt": prompt,
            "size": tamanho,
            "quality": cfg["imagens"]["qualidade_openai"],
            "n": 1,
        },
        timeout=300,
    )
    if resp.status_code != 200:
        raise SystemExit(f"Erro na OpenAI Images ({resp.status_code}): {resp.text[:400]}")
    dado = resp.json()["data"][0]
    if dado.get("b64_json"):
        destino.write_bytes(base64.b64decode(dado["b64_json"]))
    else:
        destino.write_bytes(requests.get(dado["url"], timeout=120).content)


def _pexels(busca, destino, vertical):
    resp = requests.get(
        "https://api.pexels.com/v1/search",
        headers={"Authorization": chave("PEXELS_API_KEY")},
        params={"query": busca, "per_page": 5, "orientation": "portrait" if vertical else "landscape"},
        timeout=60,
    )
    fotos = resp.json().get("photos", []) if resp.status_code == 200 else []
    if not fotos:
        return False
    destino.write_bytes(requests.get(fotos[0]["src"]["large2x"], timeout=120).content)
    return True


def _pixabay(busca, destino, vertical):
    resp = requests.get(
        "https://pixabay.com/api/",
        params={"key": chave("PIXABAY_API_KEY"), "q": busca[:100], "image_type": "photo",
                "orientation": "vertical" if vertical else "horizontal",
                "safesearch": "true", "per_page": 5, "order": "popular"},
        timeout=60,
    )
    if resp.status_code != 200:
        raise SystemExit(f"Erro no Pixabay ({resp.status_code}): {resp.text[:300]}")
    fotos = resp.json().get("hits", [])
    if not fotos and " " in busca.strip():
        # tenta de novo só com as duas primeiras palavras
        return _pixabay(" ".join(busca.split()[:2]), destino, vertical)
    if not fotos:
        return False
    destino.write_bytes(requests.get(fotos[0]["largeImageURL"], timeout=120).content)
    return True


def imagem(cena, destino: Path, cfg, vertical=False, rotulo=""):
    if destino.exists() and destino.stat().st_size > 0:
        return destino
    prov = cfg["imagens"]["provedor"]
    cena = {**cena, "prompt_imagem": cena.get("prompt_imagem") or "business documentary, city skyline at night"}
    prompt = f"{cena['prompt_imagem']}. Style: {cfg['imagens']['estilo']}"
    if prov == "openai":
        _openai(prompt, destino, vertical, cfg)
    elif prov == "pexels" and _pexels(cena.get("busca_stock") or cena["prompt_imagem"][:60], destino, vertical):
        pass
    elif prov == "pixabay" and _pixabay(cena.get("busca_stock") or cena["prompt_imagem"][:60], destino, vertical):
        pass
    else:
        w, h = (1080, 1920) if vertical else (1920, 1080)
        _placeholder(destino, w, h, rotulo)
    return destino


# -------------------------------------------------------------- thumbnail
def _fonte(cfg, tamanho):
    for nome in ("C:/Windows/Fonts/impact.ttf", "C:/Windows/Fonts/ariblk.ttf", "C:/Windows/Fonts/arialbd.ttf",
                 "Impact.ttf", "/System/Library/Fonts/Supplemental/Impact.ttf",
                 "Arial Black.ttf", "/System/Library/Fonts/Supplemental/Arial Black.ttf",
                 "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(nome, tamanho)
        except OSError:
            continue
    return ImageFont.load_default()


def thumbnail(fundo: Path, texto, destino: Path, cfg):
    img = Image.open(fundo).convert("RGB")
    # recorte 16:9 e 1280x720 (padrão do YouTube)
    alvo = 16 / 9
    w, h = img.size
    if w / h > alvo:
        nw = int(h * alvo)
        img = img.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = int(w / alvo)
        img = img.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    img = img.resize((1280, 720), Image.LANCZOS)

    # escurece a esquerda para o texto saltar
    sombra = Image.new("L", (1280, 720))
    ds = ImageDraw.Draw(sombra)
    for x in range(1280):
        ds.line([(x, 0), (x, 720)], fill=int(190 * max(0, 1 - x / 900)))
    img = Image.composite(Image.new("RGB", img.size, (0, 0, 0)), img, sombra.filter(ImageFilter.GaussianBlur(8)))

    d = ImageDraw.Draw(img)
    palavras = texto.upper().split()
    linhas = [" ".join(palavras[i : i + 2]) for i in range(0, len(palavras), 2)]
    tam = 150 if len(linhas) <= 2 else 120
    fonte = _fonte(cfg, tam)
    y = 360 - (len(linhas) * tam * 1.05) / 2
    for i, linha in enumerate(linhas):
        cor = (255, 214, 0) if i == len(linhas) - 1 else (255, 255, 255)
        d.text((60, y), linha, font=fonte, fill=cor, stroke_width=10, stroke_fill=(0, 0, 0))
        y += tam * 1.05
    img.save(destino, quality=92)
    return destino
