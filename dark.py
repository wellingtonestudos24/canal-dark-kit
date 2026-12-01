#!/usr/bin/env python3
"""
Canal Dark — pipeline de produção
=================================
  python dark.py roteiro "tema do vídeo" [--obs "observações"]
  python dark.py gerar <projeto> [--so-longo | --so-short]
  python dark.py publicar <projeto> --longo "2026-11-12 18:00" --short "2026-11-11 12:00"
  python dark.py listar
  python dark.py teste            # roda o pipeline inteiro sem APIs (valida FFmpeg)
"""
import argparse
import copy
import json
import shutil
import sys
import time

from nucleo import midia, roteiro, video
from nucleo.config import PROJETOS, carregar_config, pasta_projeto, slugify


def cmd_roteiro(a, cfg):
    print(f"Escrevendo roteiro sobre: {a.tema}")
    rot = roteiro.gerar_roteiro(a.tema, cfg, a.obs or "")
    rot["tema"] = a.tema
    rot["aprovado"] = False
    slug = slugify(rot["titulo"])
    pasta = PROJETOS / slug
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / "roteiro.json").write_text(json.dumps(rot, ensure_ascii=False, indent=2), encoding="utf-8")
    (pasta / "roteiro.md").write_text(roteiro.roteiro_em_markdown(rot), encoding="utf-8")
    print(f"\n✔ Projeto: {slug}")
    print(f"  Revise e edite: {pasta / 'roteiro.json'}  (versão legível: roteiro.md)")
    print(f"  Depois rode:    python dark.py gerar {slug}")


def cmd_gerar(a, cfg):
    pasta = pasta_projeto(a.projeto)
    rot = json.loads((pasta / "roteiro.json").read_text(encoding="utf-8"))
    inicio = time.time()

    if not a.so_short:
        print("Gerando vídeo longo...")
        saida, dur = video.renderizar(rot["cenas"], pasta, "video_longo", cfg)
        print(f"✔ {saida.name} ({dur / 60:.1f} min)")
        print("Gerando thumbnail...")
        if (pasta / "thumbnail_personalizada.jpg").exists():  # feita à mão: tem prioridade
            shutil.copy(pasta / "thumbnail_personalizada.jpg", pasta / "thumbnail.jpg")
        else:
            fundo = midia.imagem(rot["thumbnail"], pasta / "_thumb_fundo.png", cfg, rotulo="Thumb")
            midia.thumbnail(fundo, rot["thumbnail"]["texto"], pasta / "thumbnail.jpg", cfg)
        print("✔ thumbnail.jpg")

    if not a.so_longo and rot.get("short"):
        print("Gerando Short vertical...")
        saida, dur = video.renderizar(rot["short"]["cenas"], pasta, "short", cfg, vertical=True)
        print(f"✔ {saida.name} ({dur:.0f}s)")

    if not a.manter_partes:
        video.limpar(pasta)
    print(f"\nPronto em {(time.time() - inicio) / 60:.1f} min → {pasta}")
    print("Assista, ajuste o que precisar e marque \"aprovado\": true no roteiro.json antes de publicar.")


def cmd_publicar(a, cfg):
    from nucleo import youtube

    pasta = pasta_projeto(a.projeto)
    rot = json.loads((pasta / "roteiro.json").read_text(encoding="utf-8"))
    if not rot.get("aprovado"):
        raise SystemExit('Marque "aprovado": true no roteiro.json depois de revisar fatos e assistir o vídeo.')

    if (pasta / "video_longo.mp4").exists() and not a.so_short:
        print("Enviando vídeo longo...")
        vid = youtube.enviar(pasta / "video_longo.mp4", rot["titulo"], rot["descricao"], rot["tags"],
                             cfg, a.longo, pasta / "thumbnail.jpg")
        rot["youtube_longo"] = vid
        print(f"✔ https://youtu.be/{vid}" + (f"  (agendado: {a.longo})" if a.longo else "  (privado)"))

    if (pasta / "short.mp4").exists() and not a.so_longo:
        print("Enviando Short...")
        link = f"\n\nVídeo completo: https://youtu.be/{rot['youtube_longo']}" if rot.get("youtube_longo") else ""
        vid = youtube.enviar(pasta / "short.mp4", rot["short"]["titulo"] + " #Shorts",
                             rot["short"]["titulo"] + link + "\n\n#Shorts", rot["tags"][:10], cfg, a.short)
        rot["youtube_short"] = vid
        print(f"✔ https://youtube.com/shorts/{vid}" + (f"  (agendado: {a.short})" if a.short else "  (privado)"))

    (pasta / "roteiro.json").write_text(json.dumps(rot, ensure_ascii=False, indent=2), encoding="utf-8")


def cmd_listar(a, cfg):
    if not PROJETOS.exists():
        return print("Nenhum projeto ainda.")
    for p in sorted(PROJETOS.iterdir()):
        if (p / "roteiro.json").exists():
            r = json.loads((p / "roteiro.json").read_text(encoding="utf-8"))
            estado = "publicado" if r.get("youtube_longo") else ("aprovado" if r.get("aprovado") else "rascunho")
            arquivos = [f for f in ("video_longo.mp4", "short.mp4") if (p / f).exists()]
            print(f"{p.name:60s} {estado:10s} {' '.join(arquivos)}")


def cmd_teste(a, cfg):
    """Pipeline completo sem APIs: voz em silêncio e imagens placeholder."""
    cfg = copy.deepcopy(cfg)
    cfg["voz"]["provedor"] = "silencio"
    cfg["imagens"]["provedor"] = "placeholder"
    frases = [
        "Em mil novecentos e setenta e quatro, uma cidade inteira do interior acordou com o mesmo sonho.",
        "Ninguém conseguia explicar por que todos descreviam a mesma porta vermelha, no fim de uma estrada de terra.",
        "Os jornais da época trataram como histeria coletiva. Mas os registros da prefeitura contam outra história.",
    ]
    movs = ["zoom_in", "pan_direita", "zoom_out"]
    cenas = [{"narracao": f, "prompt_imagem": "-", "movimento": m} for f, m in zip(frases, movs)]
    pasta = PROJETOS / "_teste"
    pasta.mkdir(parents=True, exist_ok=True)
    s1, d1 = video.renderizar(cenas, pasta, "video_longo", cfg)
    s2, d2 = video.renderizar(cenas[:2], pasta, "short", cfg, vertical=True)
    fundo = midia.imagem(cenas[0], pasta / "_thumb_fundo.png", cfg, rotulo="Thumb")
    midia.thumbnail(fundo, "A PORTA VERMELHA", pasta / "thumbnail.jpg", cfg)
    video.limpar(pasta)
    print(f"✔ Teste OK: {s1} ({d1:.1f}s), {s2} ({d2:.1f}s), thumbnail.jpg")


def main():
    ap = argparse.ArgumentParser(description="Pipeline de canal dark")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("roteiro", help="gera roteiro + Short + SEO a partir de um tema")
    p.add_argument("tema")
    p.add_argument("--obs", help="observações extras para o roteirista")

    p = sub.add_parser("gerar", help="gera voz, imagens, vídeo longo, Short e thumbnail")
    p.add_argument("projeto")
    g = p.add_mutually_exclusive_group()
    g.add_argument("--so-longo", action="store_true")
    g.add_argument("--so-short", action="store_true")
    p.add_argument("--manter-partes", action="store_true", help="não apaga áudios/imagens intermediários")

    p = sub.add_parser("publicar", help="envia e agenda no YouTube")
    p.add_argument("projeto")
    p.add_argument("--longo", help='data/hora local "AAAA-MM-DD HH:MM"')
    p.add_argument("--short", help='data/hora local "AAAA-MM-DD HH:MM"')
    g = p.add_mutually_exclusive_group()
    g.add_argument("--so-longo", action="store_true")
    g.add_argument("--so-short", action="store_true")

    sub.add_parser("listar", help="lista os projetos")
    sub.add_parser("teste", help="testa o pipeline sem gastar API")

    a = ap.parse_args()
    cfg = carregar_config()
    {"roteiro": cmd_roteiro, "gerar": cmd_gerar, "publicar": cmd_publicar,
     "listar": cmd_listar, "teste": cmd_teste}[a.cmd](a, cfg)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(1)
