"""Catálogo dos modelos de animação (Remotion) que a IA pode escolher para cada cena.

Ao criar um modelo novo em animacoes-remotion/, acrescente-o aqui e em
animacao.MODELOS. Os esquemas exatos estão em animacoes-remotion/src/modelos/esquemas.ts.
"""

REGRAS = """ANIMAÇÕES (o canal é 100% animado, sem fotos):
Cada cena tem "animacao_modelo": {"tipo": "<Modelo>", "props": {...}} escolhido do catálogo abaixo.
- "quando" diz em que momento o elemento aparece. Use uma PALAVRA que está escrita na narração DAQUELA cena,
  copiada como está (ex.: "dívida", "1927"). Variações: "dívida#2" (2ª ocorrência), "dívida+0.5" (meio segundo depois),
  "dívida@fim" (quando a palavra termina), "R$ 97" (palavras seguidas). Número JSON (sem aspas) = segundos (0.3).
  Número negativo (-5) = o elemento já estava na tela (continuação da cena anterior).
- A animação acompanha o raciocínio da fala: cada elemento entra quando o narrador fala dele.
- Textos curtos: rótulos até 22 caracteres, selos até 32, títulos até 32. Valores como "R$ 20 bi".
- Nada de logotipos, rostos ou fotos de pessoas reais. Nomes de empresas e pessoas só como texto.
- Citacao só para frases REAIS e documentadas (com autor e data); liste cada citação em "fontes_para_checar".
- Varie os modelos ao longo do vídeo; evite o mesmo modelo em mais de 3 cenas seguidas.
- A 1ª cena do vídeo longo é uma Abertura (ou FluxoEntreAtores com título grande) e a última um Encerramento.
- Números em gráficos e NumeroGrande devem ser reais e documentados; se forem aproximados ou ilustrativos,
  diga isso no subtítulo ("valores aproximados") e liste em "fontes_para_checar".
- Cenas seguidas podem continuar o mesmo cenário: repita os atores com "quando": -5 e acrescente os eventos novos.
- No Short (vertical), use no máximo 3 atores ou 2 caixas e textos ainda mais curtos.
- A tela mostra SÓ o que está sendo falado naquele momento: no máximo 4 elementos novos por cena, e o texto de cada
  selo/rótulo repete as palavras da narração (não acrescente informação que o narrador não disse).
- Use só os campos descritos. Cores: ambar, vermelho (dívida, perda), verde (ganho), teal, azul, cinza."""

CATALOGO = [
    {
        "tipo": "FluxoEntreAtores",
        "uso": "relações entre empresas, bancos, governo e pessoas: quem deve a quem, quem paga quem, entregas, "
               "transferências de dinheiro. Tabuleiro isométrico com prédios.",
        "campos": """titulo?: {texto, sub?, quando?, grande?: true (entra grande no centro e vai pro canto), grande_ate?}
atores: 1 a 4 de {id, tipo: fabrica|loja|banco|governo|predio|pessoas|aviao|aeroporto|tribunal|plataforma (de petróleo), rotulo, posicao?: esquerda|direita|fundo|frente, cor?, quando}
eventos: lista de
  {tipo: "seta", de, para, rotulo?, cor?, quando, riscar_quando?, sumir_quando?}   (de/para = id de ator)
  {tipo: "moedas", de, para, quantidade?, quando}
  {tipo: "selo", ator, texto, cor?, lado?: direita|esquerda|cima|baixo, quando, ate?}
  {tipo: "relogio", ator, texto?, quando}
  {tipo: "entrega", de, para, quando}   (caminhão do ator da esquerda para o da direita)
  {tipo: "check", texto, sub?, quando}""",
        "exemplo": {
            "titulo": {"texto": "Risco sacado", "sub": "uma operação comum no varejo", "quando": "risco", "grande": True},
            "atores": [
                {"id": "forn", "tipo": "fabrica", "rotulo": "Fornecedor", "posicao": "esquerda", "quando": "fornecedor"},
                {"id": "loja", "tipo": "loja", "rotulo": "Loja", "posicao": "direita", "quando": "loja"},
                {"id": "banco", "tipo": "banco", "rotulo": "Banco", "posicao": "fundo", "quando": "banco"},
            ],
            "eventos": [
                {"tipo": "entrega", "de": "forn", "para": "loja", "quando": "vende"},
                {"tipo": "seta", "de": "loja", "para": "forn", "rotulo": "Loja deve R$ 100", "cor": "ambar", "quando": "noventa"},
                {"tipo": "moedas", "de": "banco", "para": "forn", "quando": "adianta"},
                {"tipo": "selo", "ator": "forn", "texto": "Recebe R$ 97 hoje", "cor": "verde", "quando": "hoje"},
            ],
        },
    },
    {
        "tipo": "CaixasDoBalanco",
        "uso": "onde um valor está (ou deveria estar) no balanço: linhas como caixas abertas, cubos de valor que "
               "entram, saem, mudam de caixa ou somem; contorno fantasma para o que falta.",
        "campos": """titulo?: {texto, sub?, quando?}
caixas: 2 ou 3 de {id, rotulo, legenda? (explicação curta embaixo), cor?: azul|vermelho|verde|ambar|teal|cinza, quando?}
cubos: até 4 de {rotulo? (padrão "R$ 100"), em?: "centro" ou id de caixa, quando,
                 duvida?: {quando, ate?} (balança entre as caixas), movimentos?: [{para: id de caixa|"centro"|"sumir", quando}]}
fantasmas?: [{caixa, rotulo? (padrão "Deveria estar aqui"), quando}]
pergunta?: {quando, ate?}   (um "?" grande sobre o cubo)
cartao?: uma Citacao (mesmos campos do modelo Citacao) à direita; as caixas deslizam para a esquerda""",
        "exemplo": {
            "titulo": {"texto": "A pergunta contábil", "quando": "balanço"},
            "caixas": [
                {"id": "forn", "rotulo": "Fornecedores", "legenda": "conta com quem vende", "cor": "azul"},
                {"id": "divida", "rotulo": "Dívida com bancos", "legenda": "empréstimos", "cor": "vermelho"},
            ],
            "cubos": [{"rotulo": "R$ 100", "em": "centro", "quando": "dívida",
                       "movimentos": [{"para": "forn", "quando": "fornecedores"}]}],
            "fantasmas": [{"caixa": "divida", "quando": "deveria"}],
        },
    },
    {
        "tipo": "Citacao",
        "uso": "frase real e documentada de alguém, entrando palavra por palavra junto com a narração.",
        "campos": """texto (a frase, igual ao que o narrador lê), destaque? (trecho do texto pintado de vermelho),
autor, cargo? (cargo e data), selo?: {texto, quando}, quando (cartão entra)""",
        "exemplo": {"texto": "Risco sacado que não era lançado como dívida.", "destaque": "como dívida.",
                    "autor": "Sergio Rial", "cargo": "presidente da Americanas, janeiro de 2023",
                    "quando": "segundo", "selo": {"texto": "10 dias no cargo", "quando": "dez"}},
    },
    {
        "tipo": "Composta",
        "uso": "quando a cena muda de assunto no meio (ex.: começa no tabuleiro e termina no balanço). "
               "A primeira parte sai pra baixo e a próxima entra.",
        "campos": """partes: 2 a 4 de {modelo: FluxoEntreAtores|CaixasDoBalanco|Citacao|NumeroGrande|GraficoLinha|GraficoBarras|LinhaDoTempo|Lista, quando (início da parte; a 1ª é 0), props}""",
        "exemplo": {"partes": [
            {"modelo": "FluxoEntreAtores", "quando": 0, "props": {"atores": [
                {"id": "b", "tipo": "banco", "rotulo": "Banco", "posicao": "esquerda", "quando": "banco"},
                {"id": "f", "tipo": "fabrica", "rotulo": "Fábrica", "posicao": "direita", "quando": "fábrica"}],
                "eventos": [{"tipo": "moedas", "de": "b", "para": "f", "quando": "paga"}]}},
            {"modelo": "CaixasDoBalanco", "quando": "balanço", "props": {"caixas": [
                {"id": "forn", "rotulo": "Fornecedores", "cor": "azul"},
                {"id": "div", "rotulo": "Dívida", "cor": "vermelho"}],
                "cubos": [{"em": "centro", "quando": "conta", "movimentos": [{"para": "div", "quando": "dívida"}]}]}},
        ]},
    },
    {
        "tipo": "NumeroGrande",
        "uso": "um valor que impressiona (dívida, prejuízo, faturamento, número de clientes), com contagem animada.",
        "campos": """titulo?, valor (número puro: 7 para "R$ 7 bilhões"), prefixo? ("R$"), sufixo? ("bilhões", "%", "aviões"),
casas? (decimais), legenda? (o que é o número), comparacao?: {texto, quando}, cor?,
simbolo?: cubo|aviao|banco|fabrica|loja|predio|governo|aeroporto|tribunal|plataforma|pessoas (objeto acima do número), quando""",
        "exemplo": {"valor": 7, "prefixo": "R$", "sufixo": "bilhões", "legenda": "dívida no pedido de recuperação",
                    "comparacao": {"texto": "mais que o dobro do faturamento", "quando": "dobro"}, "cor": "vermelho",
                    "simbolo": "aviao", "quando": "devia"},
    },
    {
        "tipo": "GraficoLinha",
        "uso": "evolução no tempo (dívida, receita, ações, passageiros), desenhada aos poucos.",
        "campos": """titulo?, pontos: 2 a 40 de {x (rótulo, ex. "1998"), y (número)}, prefixo?, sufixo?, casas?, cor?,
eventos?: [{x (um rótulo dos pontos), texto, quando?}], destaque?: {de, ate (rótulos), texto?, cor?},
quando (começa a desenhar), ate? (termina)""",
        "exemplo": {"titulo": {"texto": "Dívida ano a ano", "sub": "valores aproximados"},
                    "pontos": [{"x": "1994", "y": 1.9}, {"x": "1996", "y": 2.9}, {"x": "1998", "y": 4.6}, {"x": "2000", "y": 5.8}],
                    "prefixo": "R$ ", "sufixo": " bi", "casas": 1, "destaque": {"de": "1996", "ate": "2000", "texto": "disparou", "cor": "vermelho"},
                    "quando": "subiu", "ate": "vez"},
    },
    {
        "tipo": "GraficoBarras",
        "uso": "comparar poucos itens (empresas, anos, fatias): barras isométricas crescendo.",
        "campos": """titulo?, barras: 2 a 8 de {rotulo (curto), valor, cor?, quando}, prefixo?, sufixo?, casas?, cor?""",
        "exemplo": {"barras": [{"rotulo": "Varig", "valor": 80, "quando": "oitenta"},
                               {"rotulo": "Concorrente", "valor": 40, "cor": "teal", "quando": "quarenta"}], "sufixo": " aviões"},
    },
    {
        "tipo": "LinhaDoTempo",
        "uso": "sequência de fatos com data (fundação, expansão, crise, fim); a câmera acompanha o fato narrado.",
        "campos": """titulo?, eventos: 2 a 8 de {data ("1927", "mar/2005"), titulo (curto), texto? (uma linha), cor?, quando}""",
        "exemplo": {"eventos": [{"data": "1927", "titulo": "Fundação", "quando": "1927"},
                                {"data": "2005", "titulo": "Recuperação judicial", "cor": "vermelho", "quando": "recuperação"}]},
    },
    {
        "tipo": "Lista",
        "uso": "fechamentos e resumos: 1 a 5 itens numerados (\"três lições\", \"os erros\").",
        "campos": """titulo?, itens: 1 a 5 de {texto (até 40 caracteres), sub?, quando}, numerada? (padrão true), cor?""",
        "exemplo": {"titulo": {"texto": "Três lições"}, "itens": [{"texto": "Dívida em dólar, receita em real", "quando": "dólar"}]},
    },
    {
        "tipo": "Abertura",
        "uso": "gancho do vídeo: objeto-símbolo se montando + título grande. Só na 1ª cena.",
        "campos": """titulo (até 45 caracteres), sub?, data? ("1927 – 2006"), simbolo? (cubo ou tipo de ator), quando, titulo_quando?""",
        "exemplo": {"titulo": "Como a maior aérea do país quebrou", "sub": "a história contada pelo balanço",
                    "data": "1927 – 2006", "simbolo": "aviao", "quando": 0.2},
    },
    {
        "tipo": "Encerramento",
        "uso": "última cena: marca do canal e o gancho do próximo vídeo.",
        "campos": """frase?, proximo?: {titulo, sub?}, quando, proximo_quando?""",
        "exemplo": {"proximo": {"titulo": "Encol: os prédios que nunca ficaram prontos"}, "quando": 0.1, "proximo_quando": "próximo"},
    },
]


def texto_catalogo():
    import json
    blocos = [REGRAS, "", "CATÁLOGO DE MODELOS:"]
    for m in CATALOGO:
        blocos += [f"\n### {m['tipo']}", f"Quando usar: {m['uso']}", "Campos:", m["campos"],
                   "Exemplo de props: " + json.dumps(m["exemplo"], ensure_ascii=False)]
    return "\n".join(blocos)
