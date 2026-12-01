# Canal Dark — pipeline de produção

> Para instalar do zero, siga o [README.md](README.md) (passo a passo).

Do tema ao vídeo agendado no YouTube, 100% animado:

```
tema ─► roteiro com a animação de cada cena ─► VOCÊ REVISA ─► voz (ElevenLabs, com o tempo de cada palavra)
     ─► animações (Remotion) ─► vídeo longo 16:9 + Short 9:16 + thumbnail (FFmpeg) ─► VOCÊ ASSISTE ─► YouTube (agendado)
```

As duas pausas para revisão são de propósito: é o que separa um canal monetizável de "conteúdo inautêntico" em massa, que o YouTube está desmonetizando.

## 1. Instalação (Windows)

No PowerShell:

```powershell
winget install Gyan.FFmpeg
winget install Python.Python.3.12   # depois feche e abra o terminal
winget install OpenJS.NodeJS.LTS    # o Remotion (animações) precisa do Node
cd canal-dark
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
cd animacoes-remotion ; npm install ; cd ..
copy .env.example .env      # ou configure as chaves pela tela do Estúdio
python dark.py teste        # valida tudo sem gastar API (gera projetos\_teste)
```

No dia a dia, basta dar dois cliques em `abrir_estudio.bat`.

## Estúdio (interface web)

```bash
python -m app.servidor       # abre em http://localhost:8000
```

Tudo o que a linha de comando faz, com tela:
- **Projetos**: esteira Roteiro em revisão → Vídeo gerado → Aprovado → No YouTube
- **Novo vídeo**: tema, direção para o roteirista e duração
- **Roteiro / Short**: cada cena com a prévia da animação, narração editável e player de áudio; troque o modelo de animação, edite os dados, refaça só a voz ou peça para a IA reescrever a cena. *Gerar prévias* cria voz e imagem de todas as cenas sem montar o vídeo, para revisar barato antes.
- **Vídeo e thumbnail**: players do longo e do Short, texto e fundo da thumbnail
- **Revisar e publicar**: checklist de fatos, escolha do título, descrição, tags, aprovação e agendamento
- **Configurações**: nicho, voz (com amostras das suas vozes da ElevenLabs), estilo das imagens, música e chaves de API

Voz e imagem ficam em cache por cena: se você editar o texto de uma cena, só ela é refeita na próxima geração.

## 2. Chaves de API (.env)

Pode configurar pela tela de Configurações do estúdio ou direto no arquivo `.env`:

| Chave | Onde pegar | Para quê |
|---|---|---|
| `ANTHROPIC_API_KEY` | console.anthropic.com | roteiro com Claude |
| `GEMINI_API_KEY` | aistudio.google.com (tem cota grátis) | roteiro com Gemini |
| `ELEVENLABS_API_KEY` | elevenlabs.io → Profile → API keys | narração (plano pago = uso comercial) |
| `OPENAI_API_KEY` | platform.openai.com | roteiro com ChatGPT e imagens geradas |
| `PIXABAY_API_KEY` | pixabay.com/api/docs (grátis, faça login para ver a chave) | fotos de banco |
| `PEXELS_API_KEY` | pexels.com/api (grátis) | alternativa: fotos de banco |

No `config.yaml`, coloque o `voice_id` da voz escolhida (Voice Library da ElevenLabs → "Add to my voices" → copiar ID). Dica: teste 3 a 5 vozes masculinas graves em PT-BR e fique com uma só, ela vira a identidade do canal.

## 3. Uso no dia a dia

```bash
# 1) roteiro + Short + título/descrição/tags
python dark.py roteiro "O mistério do Edifício Joelma e os 13 corpos não identificados"

# 2) revise projetos/<projeto>/roteiro.md e edite o roteiro.json
#    (mude o gancho, coloque sua opinião, confira a lista "Conferir antes de publicar")

# 3) gera tudo
python dark.py gerar <projeto>

# 4) assista o video_longo.mp4 e o short.mp4. Se uma cena ficar ruim, apague
#    a imagem/áudio dela com --manter-partes e gere de novo (só ela é refeita)

# 5) no roteiro.json, troque "aprovado": false para true, e agende:
python dark.py publicar <projeto> --short "2026-11-11 12:00" --longo "2026-11-12 18:00"
```

`python dark.py listar` mostra todos os projetos e o status.

## 4. YouTube (uma vez só)

1. console.cloud.google.com → novo projeto → ative **YouTube Data API v3**
2. Tela de consentimento OAuth → tipo *Externo* → adicione seu e-mail como usuário de teste
3. Credenciais → *ID do cliente OAuth* → tipo **App para computador** → baixe o JSON
4. Salve como `client_secret.json` na pasta do projeto
5. No primeiro `publicar`, o navegador abre: escolha a conta do **canal** (não a pessoal, se forem diferentes)

Os vídeos sobem como privados com data de publicação; o YouTube publica sozinho no horário. A cota padrão da API (10.000 unidades/dia) dá para ~6 uploads por dia, mais que suficiente. Thumbnail personalizada exige canal verificado (youtube.com/verify).

## 5. Custos aproximados por vídeo de 8 min

- Roteiro (Claude): centavos
- Voz (~7.000 caracteres): consome boa parte do plano Starter/Creator da ElevenLabs
- Imagens (~30 com gpt-image-1 qualidade *medium*): alguns dólares; *low* é bem mais barato; Pexels é grátis

Comece com `provedor: "pexels"` nas imagens para validar o nicho barato, e migre para imagens geradas quando o canal pegar tração.

## 6. Checklist anti-desmonetização

- [ ] Gancho reescrito por você (não deixe o primeiro rascunho da IA)
- [ ] Pelo menos 1 trecho de opinião/análise sua em cada vídeo
- [ ] Fatos da lista "Conferir antes de publicar" checados
- [ ] Variar formato entre vídeos (duração, estrutura, tipo de abertura)
- [ ] Música licenciada (Epidemic/Artlist) ou nenhuma
- [ ] Ritmo sustentável: 2 a 3 longos por semana + Shorts, não 10 por dia

## Estrutura

```
abrir_estudio.bat       abre o Estúdio (dois cliques)
dark.py                 CLI
config.yaml             nicho, voz, estilo visual, vídeo
nucleo/roteiro.py       IA → roteiro JSON (com animações) + markdown para revisão
nucleo/catalogo_animacoes.py  modelos de animação que o roteiro pode usar
nucleo/midia.py         ElevenLabs (voz + tempo de cada palavra), imagens de reserva, thumbnail
nucleo/animacao.py      renderiza cada cena no Remotion (com cache)
nucleo/video.py         legendas por palavra, montagem, sons, música
nucleo/youtube.py       upload + agendamento + thumbnail
app/                    Estúdio (servidor + tela)
animacoes-remotion/     modelos de animação (React + TypeScript)
projetos/<slug>/        roteiro.json e roteiro.md (vão para o GitHub);
                        video_longo.mp4, short.mp4, thumbnail.jpg e partes (ficam só no computador)
```
