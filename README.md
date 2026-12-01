# Canal Dark: passo a passo para rodar no seu PC

Este projeto faz vídeos animados para YouTube: você dá um tema, ele escreve o roteiro, gera a narração, as animações e monta o vídeo. Tudo roda no seu computador, por uma tela no navegador (o **Estúdio**).

Siga os passos na ordem. É feito para **Windows**.

---

## Passo 1: instalar os programas (uma vez só)

Abra o **PowerShell** (menu Iniciar → digite "PowerShell") e rode, um por vez:

```powershell
winget install Git.Git
winget install Python.Python.3.12
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
```

Se aparecer pergunta de aceitar termos, digite `Y` e Enter.

**Depois de instalar, feche o PowerShell e abra de novo** (senão ele não enxerga os programas novos).

Para conferir, rode:

```powershell
git --version
python --version
node --version
```

Os três devem mostrar um número de versão.

---

## Passo 2: baixar o projeto

Ainda no PowerShell:

```powershell
cd $HOME\Documents
git clone https://github.com/wellingtonestudos24/canal-dark-kit.git
cd canal-dark-kit
```

O projeto fica em `Documentos\canal-dark-kit`.

---

## Passo 3: instalar as dependências

Dentro da pasta do projeto (o PowerShell já está nela):

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
cd animacoes-remotion
npm install
cd ..
```

Demora uns minutos. Se o `activate` der erro de "execução de scripts desabilitada", rode isto e tente de novo:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

---

## Passo 4: testar se está tudo certo

```powershell
python dark.py teste
```

Esse teste **não gasta nada** (não usa nenhuma API). Se terminar sem erro, a instalação está ok. Ele cria um vídeo de teste em `projetos\_teste`.

---

## Passo 5: colocar as suas chaves de API

O projeto usa serviços pagos/gratuitos que precisam de chave. **Cada um usa as próprias chaves.**

1. Na pasta do projeto, copie o arquivo de exemplo:
   ```powershell
   copy .env.example .env
   ```
2. Abra o `.env` no Bloco de Notas (`notepad .env`) e preencha o que for usar:

| Chave | Onde pegar | Precisa? |
|---|---|---|
| `ELEVENLABS_API_KEY` | elevenlabs.io → Profile → API keys | **Sim** (é a voz do vídeo) |
| `PIXABAY_API_KEY` | pixabay.com/api/docs (grátis, faça login) | Sim (fotos) |
| `ANTHROPIC_API_KEY` | console.anthropic.com | Uma das três de IA, para escrever o roteiro |
| `GEMINI_API_KEY` | aistudio.google.com (tem cota grátis) | Uma das três de IA |
| `OPENAI_API_KEY` | platform.openai.com | Uma das três de IA |
| `PEXELS_API_KEY` | pexels.com/api (grátis) | Opcional |

Também dá para colocar as chaves pela tela de **Configurações** do Estúdio.

Nunca mande o arquivo `.env` para ninguém nem suba para o GitHub (ele já está bloqueado no `.gitignore`).

---

## Passo 6: abrir o Estúdio

Dê **dois cliques em `abrir_estudio.bat`** na pasta do projeto.

Ele abre o navegador em **http://localhost:8000**. É por essa tela que você faz tudo: cria vídeo novo, revisa o roteiro, gera e publica.

(Se preferir pelo PowerShell: `.venv\Scripts\activate` e depois `python -m app.servidor`.)

---

## Passo 7: deixar o canal com a sua cara

Abra o `config.yaml` (ou a tela **Configurações** do Estúdio) e troque:

- **`canal`**: nome, nicho, público e tom do **seu** canal (vem com textos de exemplo para trocar).
- **`voz → voice_id`**: a voz da ElevenLabs que você escolher (Voice Library → "Add to my voices" → copiar o ID).
- **`roteiro → provedor`**: `anthropic`, `gemini` ou `openai`, conforme a chave que você colocou.

Os vídeos que você criar ficam na pasta `projetos`, um subpasta para cada vídeo.

---

## Passo 8 (opcional): publicar direto no YouTube

Só precisa se quiser que ele suba e agende os vídeos sozinho.

1. Entre em console.cloud.google.com → crie um projeto → ative a **YouTube Data API v3**.
2. **Tela de consentimento OAuth** → tipo *Externo* → adicione seu e-mail como usuário de teste.
3. **Credenciais** → *ID do cliente OAuth* → tipo **App para computador** → baixe o JSON.
4. Salve esse arquivo na pasta do projeto com o nome `client_secret.json`.
5. Na primeira vez que publicar, o navegador abre pedindo login: escolha a conta do **canal**.

---

## Deu erro?

- **"python/node/git não é reconhecido"**: feche e abra o PowerShell de novo (Passo 1).
- **Erro de FFmpeg**: rode `winget install Gyan.FFmpeg` de novo e reinicie o PC.
- **"Falta a chave ... no arquivo .env"**: falta preencher aquela chave no Passo 5.
- **Outro erro**: copie a mensagem inteira e mande para quem te passou o projeto.

Para entender todas as funções (linha de comando, custos, checklist anti-desmonetização), veja o [GUIA_COMPLETO.md](GUIA_COMPLETO.md).
