"""Upload e agendamento no YouTube via YouTube Data API v3."""
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from .config import RAIZ

ESCOPOS = ["https://www.googleapis.com/auth/youtube.upload",
           "https://www.googleapis.com/auth/youtube"]


def _servico():
    try:
        from google.auth.transport.requests import Request
        from google.oauth2.credentials import Credentials
        from google_auth_oauthlib.flow import InstalledAppFlow
        from googleapiclient.discovery import build
    except ImportError:
        raise SystemExit("Instale as dependências: pip install -r requirements.txt")

    segredo = RAIZ / "client_secret.json"
    token = RAIZ / "token.json"
    if not segredo.exists():
        raise SystemExit("Coloque o client_secret.json (OAuth do Google Cloud) na pasta do projeto. Veja o README.")
    cred = Credentials.from_authorized_user_file(str(token), ESCOPOS) if token.exists() else None
    if not cred or not cred.valid:
        if cred and cred.expired and cred.refresh_token:
            cred.refresh(Request())
        else:
            # abre o navegador para você escolher o canal e autorizar
            cred = InstalledAppFlow.from_client_secrets_file(str(segredo), ESCOPOS).run_local_server(port=0)
        token.write_text(cred.to_json())
    return build("youtube", "v3", credentials=cred)


def _iso_utc(quando, fuso):
    local = datetime.strptime(quando, "%Y-%m-%d %H:%M").replace(tzinfo=ZoneInfo(fuso))
    if local <= datetime.now(ZoneInfo(fuso)):
        raise SystemExit("A data de agendamento precisa estar no futuro.")
    return local.astimezone(ZoneInfo("UTC")).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def enviar(video: Path, titulo, descricao, tags, cfg, quando=None, thumb: Path = None):
    from googleapiclient.http import MediaFileUpload

    yt = _servico()
    status = {
        "selfDeclaredMadeForKids": False,
        "containsSyntheticMedia": bool(cfg["youtube"].get("conteudo_sintetico", True)),
    }
    if quando:
        status["privacyStatus"] = "private"
        status["publishAt"] = _iso_utc(quando, cfg["youtube"]["fuso"])
    else:
        status["privacyStatus"] = "private"  # sobe privado para você revisar no Studio

    corpo = {
        "snippet": {
            "title": titulo[:100],
            "description": descricao[:5000],
            "tags": tags[:30],
            "categoryId": cfg["youtube"]["categoria_id"],
            "defaultLanguage": "pt-BR",
            "defaultAudioLanguage": "pt-BR",
        },
        "status": status,
    }
    pedido = yt.videos().insert(
        part="snippet,status", body=corpo,
        media_body=MediaFileUpload(str(video), chunksize=8 * 1024 * 1024, resumable=True),
    )
    resposta = None
    while resposta is None:
        progresso, resposta = pedido.next_chunk()
        if progresso:
            print(f"  enviando... {int(progresso.progress() * 100)}%", flush=True)
    vid = resposta["id"]
    if thumb and thumb.exists():
        try:
            yt.thumbnails().set(videoId=vid, media_body=MediaFileUpload(str(thumb))).execute()
        except Exception as e:  # canal precisa estar verificado para thumbnail personalizada
            print(f"  (thumbnail não enviada: {e}. Verifique o canal em youtube.com/verify)")
    return vid
