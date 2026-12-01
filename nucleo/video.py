"""Montagem do vídeo: Ken Burns por cena + narração + legendas queimadas + música."""
import hashlib
import math
import re
import shutil
import subprocess
from pathlib import Path

from . import animacao, midia


def _ffmpeg(args, cwd=None):
    try:
        r = subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", *args],
                           cwd=cwd, capture_output=True, text=True)
    except FileNotFoundError:
        raise SystemExit("FFmpeg não encontrado. Instale com: winget install Gyan.FFmpeg (Windows) ou brew install ffmpeg (Mac), feche e abra o terminal e rode o Estúdio de novo.")
    if r.returncode != 0:
        raise SystemExit("Erro no FFmpeg:\n" + r.stderr[-2000:])


# ------------------------------------------------------------- Ken Burns
def _movimento(tipo, frames):
    F = max(frames, 1)
    centro_x, centro_y = "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
    if tipo == "zoom_out":
        return f"1.14-0.14*on/{F}", centro_x, centro_y
    if tipo == "pan_esquerda":
        return "1.14", f"(iw-iw/zoom)*(1-on/{F})", centro_y
    if tipo == "pan_direita":
        return "1.14", f"(iw-iw/zoom)*on/{F}", centro_y
    return f"1+0.14*on/{F}", centro_x, centro_y  # zoom_in (padrão)


# tratamento de cor aplicado a todas as cenas, para fotos de banco diferentes
# parecerem parte do mesmo filme
TRATAMENTOS = {
    "nenhum": "",
    "documentario": ",eq=contrast=1.10:brightness=-0.05:saturation=0.72:gamma=0.95,vignette=PI/4.5",
    "noir": ",eq=contrast=1.18:brightness=-0.07:saturation=0.35:gamma=0.92,vignette=PI/4",
}


def _clip(img, audio, destino, movimento, W, H, fps, pausa, tratamento="documentario"):
    dur = midia.duracao(audio) + pausa
    frames = math.ceil(dur * fps)
    z, x, y = _movimento(movimento, frames)
    vf = (f"scale={W * 2}:{H * 2}:force_original_aspect_ratio=increase,crop={W * 2}:{H * 2},"
          f"zoompan=z='{z}':x='{x}':y='{y}':d={frames}:s={W}x{H}:fps={fps}"
          f"{TRATAMENTOS.get(tratamento, '')},format=yuv420p")
    _ffmpeg([
        "-i", str(img), "-i", str(audio),
        "-filter_complex", f"[0:v]{vf}[v];[1:a]aresample=44100,apad=pad_dur={pausa}[a]",
        "-map", "[v]", "-map", "[a]", "-t", f"{dur:.3f}",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", str(fps),
        "-c:a", "aac", "-b:a", "192k", "-ac", "2", str(destino),
    ])
    return dur


def _clip_animado(anim, audio, destino, W, H, fps, pausa):
    """Usa um vídeo de animação no lugar da foto. A narração define a duração:
    se a animação for mais curta, o último quadro fica parado até o fim."""
    dur = midia.duracao(audio) + pausa
    vf = (f"scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=0x0f151c,"
          f"fps={fps},tpad=stop_mode=clone:stop_duration={dur:.3f},format=yuv420p")
    voz = f"[1:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur={pausa}"
    if _tem_audio(anim):
        # efeitos sonoros da animação por baixo da narração
        fa = (f"{voz}[voz];[0:a]aresample=44100,aformat=channel_layouts=stereo,apad[sfx];"
              f"[voz][sfx]amix=inputs=2:duration=first:normalize=0[a]")
    else:
        fa = f"{voz}[a]"
    _ffmpeg([
        "-i", str(anim), "-i", str(audio),
        "-filter_complex", f"[0:v]{vf}[v];{fa}",
        "-map", "[v]", "-map", "[a]", "-t", f"{dur:.3f}",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", str(fps),
        "-c:a", "aac", "-b:a", "192k", "-ac", "2", str(destino),
    ])
    return dur


def _tem_audio(arquivo):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index",
                        "-of", "csv=p=0", str(arquivo)], capture_output=True, text=True)
    return bool(r.stdout.strip())


def animacao_da_cena(pasta: Path, cena, nome=None, i=None):
    """Animação da cena: o último render do Remotion (campo "animacao_modelo") ou
    um vídeo pronto indicado no campo "animacao"."""
    if animacao.tem_modelo(cena) and nome is not None and i is not None:
        return animacao.ultimo_render(pasta, nome, i)
    rel = cena.get("animacao")
    if not rel:
        return None
    arq = (pasta / rel).resolve()
    return arq if arq.is_file() else None


# ----------------------------------------------------------------- legendas
def _tempo(s):
    h, s = divmod(s, 3600)
    m, s = divmod(s, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def _blocos(texto, max_palavras):
    palavras, blocos, atual = texto.split(), [], []
    for p in palavras:
        atual.append(p)
        fim_frase = re.search(r"[.!?…:;,]$", p) and len(atual) >= max(2, max_palavras // 2)
        if len(atual) >= max_palavras or fim_frase:
            blocos.append(" ".join(atual))
            atual = []
    if atual:
        blocos.append(" ".join(atual))
    return blocos


def _eventos_legenda(texto, palavras, t0, fala, max_palavras):
    """Cada bloco de legenda entra quando sua primeira palavra é dita e fica até
    o próximo bloco começar."""
    blocos = _blocos(texto, max_palavras)
    eventos, i = [], 0
    inicios = []
    for b in blocos:
        inicios.append(palavras[min(i, len(palavras) - 1)]["inicio"] if palavras else 0.0)
        i += len(b.split())
    for k, b in enumerate(blocos):
        ini = inicios[k]
        if k + 1 < len(blocos):
            fim = inicios[k + 1]
        else:
            fim = min(fala, (palavras[-1]["fim"] if palavras else fala) + 0.4)
        if fim - ini < 0.2:
            fim = ini + 0.2
        eventos.append((t0 + ini, t0 + fim, b))
    return eventos


def _ass(eventos, W, H, cfg, vertical):
    v = cfg["video"]
    tam = v["tamanho_legenda_short"] if vertical else v["tamanho_legenda"]
    # no Short a legenda fica na faixa de baixo (acima da UI do YouTube), longe da animação
    alinh, margem = (2, int(H * 0.17)) if vertical else (2, int(H * 0.07))
    cab = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{v['fonte_legenda']},{tam},&H00FFFFFF,&H000000FF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,{6 if vertical else 4},2,{alinh},{int(W * 0.08)},{int(W * 0.08)},{margem},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    linhas = []
    for ini, fim, txt in eventos:
        txt = txt.replace("{", "(").replace("}", ")").replace("\n", " ")
        if vertical:
            txt = txt.upper()
        linhas.append(f"Dialogue: 0,{_tempo(ini)},{_tempo(fim)},Default,,0,0,0,,{{\\fad(80,60)}}{txt}")
    return cab + "\n".join(linhas) + "\n"


# --------------------------------------------------------------- pipeline
def _hash(*partes):
    return hashlib.sha1("|".join(str(p) for p in partes).encode()).hexdigest()[:8]


def arquivos_cena(pasta: Path, nome, i, cena, cfg):
    """Caminhos de áudio e imagem da cena. O nome inclui um hash do conteúdo,
    então editar o texto ou o prompt invalida só aquela cena."""
    tmp = pasta / f"_partes_{nome}"
    v, im = cfg["voz"], cfg["imagens"]
    n = f"{i + 1:02d}"
    h_voz = _hash(cena["narracao"], v["provedor"], v["voice_id"], v["modelo"], v["estabilidade"], v["estilo"])
    h_img = _hash(cena.get("prompt_imagem", ""), cena.get("busca_stock", ""), im["provedor"], im["estilo"])
    return tmp / f"voz_{n}_{h_voz}.mp3", tmp / f"img_{n}_{h_img}.png"


def preparar_cena(cenas, i, pasta, nome, cfg, vertical=False, rotulo="Cena"):
    """Gera (ou reaproveita do cache) a narração e a imagem de uma cena."""
    cena = cenas[i]
    audio, img = arquivos_cena(pasta, nome, i, cena, cfg)
    audio.parent.mkdir(exist_ok=True)
    anterior = cenas[i - 1]["narracao"] if i > 0 else ""
    proximo = cenas[i + 1]["narracao"] if i + 1 < len(cenas) else ""
    midia.narrar(cena["narracao"], audio, cfg, anterior, proximo)
    if animacao.tem_modelo(cena):  # animação do Remotion: não precisa de foto
        animacao.renderizar_cena(pasta, nome, i, cena, audio, cfg, vertical)
    elif not animacao_da_cena(pasta, cena):
        midia.imagem(cena, img, cfg, vertical, f"{rotulo} {i + 1:02d}")
    return audio, img


def renderizar(cenas, pasta: Path, nome, cfg, vertical=False, rotulo="Cena", progresso=None):
    v = cfg["video"]
    W, H = (1080, 1920) if vertical else (v["largura"], v["altura"])
    fps, pausa = v["fps"], cfg["voz"]["pausa_entre_cenas"]
    tmp = pasta / f"_partes_{nome}"
    tmp.mkdir(exist_ok=True)

    eventos, t, clips = [], 0.0, []
    for i, cena in enumerate(cenas):
        n = f"{i + 1:02d}"
        print(f"  [{nome}] cena {n}/{len(cenas)}", flush=True)
        if progresso:
            progresso(i, len(cenas), f"Cena {i + 1} de {len(cenas)}")
        audio, img = preparar_cena(cenas, i, pasta, nome, cfg, vertical, rotulo)
        clip = tmp / f"clip_{n}.mp4"
        if animacao.tem_modelo(cena):
            anim = animacao.renderizar_cena(pasta, nome, i, cena, audio, cfg, vertical)
        else:
            anim = animacao_da_cena(pasta, cena)
        if anim:
            dur = _clip_animado(anim, audio, clip, W, H, fps, pausa)
        else:
            dur = _clip(img, audio, clip, cena.get("movimento", "zoom_in"), W, H, fps, pausa,
                        v.get("tratamento", "documentario"))
        clips.append(clip)

        # legendas no tempo real de cada palavra (alinhamento da ElevenLabs)
        palavras = midia.alinhamento(audio, cena["narracao"])
        eventos += _eventos_legenda(cena["narracao"], palavras, t, dur - pausa, 3 if vertical else 8)
        t += dur

    (tmp / "lista.txt").write_text("".join(f"file '{c.name}'\n" for c in clips))
    _ffmpeg(["-f", "concat", "-safe", "0", "-i", "lista.txt", "-c", "copy", "junto.mp4"], cwd=tmp)

    total = t
    vf = []
    if v["legendas"]:
        (tmp / "legendas.ass").write_text(_ass(eventos, W, H, cfg, vertical), encoding="utf-8")
        vf.append("subtitles=legendas.ass")
    vf += ["fade=t=in:st=0:d=0.6", f"fade=t=out:st={max(0, total - 1):.2f}:d=1"]

    entradas = ["-i", "junto.mp4"]
    musica = v.get("musica")
    if musica and Path(musica).expanduser().exists():
        entradas += ["-stream_loop", "-1", "-i", str(Path(musica).expanduser().resolve())]
        filtro_audio = (f"[1:a]volume={v['volume_musica']},afade=t=in:d=2,"
                        f"afade=t=out:st={max(0, total - 3):.2f}:d=3[m];"
                        f"[0:a][m]amix=inputs=2:duration=first:normalize=0[a]")
    else:
        filtro_audio = f"[0:a]afade=t=out:st={max(0, total - 1):.2f}:d=1[a]"

    if progresso:
        progresso(len(cenas), len(cenas), "Montando vídeo final (legendas, música)")
    saida = pasta / f"{nome}.mp4"
    _ffmpeg([*entradas, "-filter_complex", f"[0:v]{','.join(vf)}[v];{filtro_audio}",
             "-map", "[v]", "-map", "[a]", "-t", f"{total:.3f}",
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
             "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(saida.resolve())], cwd=tmp)
    return saida, total


def limpar(pasta: Path):
    for p in pasta.glob("_partes_*"):
        shutil.rmtree(p, ignore_errors=True)
