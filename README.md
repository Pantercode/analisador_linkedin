<div align="center">

# revisa.in

### Seu LinkedIn revisado por IA, como um especialista em Recrutamento e Seleção faria

Cole o link do seu perfil e receba nota por seção, leitura da sua trajetória, skills a desenvolver,
textos reescritos e um plano de ação, com base em uma pesquisa de mercado feita na hora.

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![LangChain](https://img.shields.io/badge/LangChain-orquestração-1C3C3C?logo=langchain&logoColor=white)
![Gemini](https://img.shields.io/badge/Google%20Gemini-API%20gratuita-8E75B2?logo=googlegemini&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-sem%20framework-F7DF1E?logo=javascript&logoColor=black)
![Render](https://img.shields.io/badge/Render-hospedagem%20gratuita-46E3B7?logo=render&logoColor=white)

### [Acessar o app: analisador-linkedin.onrender.com](https://analisador-linkedin.onrender.com/)

![Página inicial do revisa.in](docs/img/landing.png)

**Desenvolvido por Marcell Felipe de Paula Oliveira**

</div>

---

## Sumário

- [O que o app faz](#o-que-o-app-faz)
- [Como funciona](#como-funciona)
- [O relatório](#o-relatório)
- [PDF personalizado](#pdf-personalizado)
- [Funciona no celular](#funciona-no-celular)
- [A IA: Gemini gratuito + LangChain](#a-ia-gemini-gratuito--langchain)
- [Hospedagem gratuita no Render](#hospedagem-gratuita-no-render)
- [Arquitetura e tecnologias](#arquitetura-e-tecnologias)
- [Rodar no seu computador](#rodar-no-seu-computador)
- [Limitações e privacidade](#limitações-e-privacidade)

---

## O que o app faz

O revisa.in avalia perfis do LinkedIn de **qualquer profissão** (saúde, direito, vendas, engenharia,
educação, tecnologia...). A IA trabalha como um especialista sênior em Recrutamento e Seleção: verifica
se o perfil aparece nas buscas de recrutadores, se a mensagem fica clara em poucos segundos, se as
competências estão comprovadas e o que faria alguém passar direto pelo perfil.

| O que você recebe | Como aparece |
| --- | --- |
| Nota geral de 0 a 100 | Medidor segmentado |
| 4 indicadores: encontrabilidade, clareza, prova de resultados e aderência ao cargo | Medidores em blocos |
| Primeira impressão de um recrutador e sinais de alerta | Texto e cartões de alerta |
| Pesquisa de mercado feita na hora na internet, com as fontes | Achados e links consultados |
| Sua história profissional: tempo em cada empresa, descrição de cada empresa e capítulos da carreira | Gráfico de colunas e linha do tempo |
| Cada experiência reescrita para colar no LinkedIn | Texto pronto com botão Copiar |
| Pontos fortes e onde está o valor do perfil | Gráfico de rosca |
| Skills a desenvolver: o que você mostra hoje contra o que o mercado espera | Barras em pílula |
| Cargos para os quais você já é competitivo | Barras de aderência |
| Nota e melhorias por seção (Headline, Sobre, Experiência...) | Lista expansível |
| 3 headlines, Sobre reescrito, palavras-chave e ideias de posts | Textos com botão Copiar |
| Plano de ação em ordem de prioridade | Lista numerada com impacto e esforço |

![Recursos do relatório com gráficos de exemplo](docs/img/recursos.png)

---

## Como funciona

### A jornada de quem usa

```mermaid
flowchart LR
    A["Cola o link do LinkedIn<br/>e o cargo desejado"] --> B{"Enviou o PDF<br/>do perfil?"}
    B -- "Sim" --> C["Lê o PDF completo"]
    B -- "Não" --> D["Tenta ler a página<br/>pública do LinkedIn"]
    D -- "Bloqueado" --> E["Gemini busca na internet<br/>o que é público sobre o perfil"]
    D -- "Liberado" --> F["Análise parcial"]
    E -- "Encontrou" --> F
    E -- "Não encontrou" --> G["Pede o PDF<br/>ou o texto colado"]
    C --> H["Pesquisa de mercado<br/>+ análise com IA"]
    F --> H
    H --> I["Relatório completo<br/>com gráficos"]
    I --> J["Baixa o PDF<br/>personalizado"]
```

### O que acontece por trás: duas etapas de IA com LangChain

```mermaid
sequenceDiagram
    autonumber
    actor U as Pessoa
    participant F as Frontend (JavaScript)
    participant A as API (FastAPI)
    participant P as Etapa 1: Pesquisa
    participant R as Etapa 2: Análise
    participant G as Gemini + Busca Google

    U->>F: link, cargo desejado e PDF
    F->>A: POST /api/analyze
    A->>A: valida o link e extrai o texto do PDF
    A->>P: perfil resumido + cargo
    P->>G: pesquisa vagas, skills, palavras-chave e tendências da área
    G-->>P: briefing de mercado + fontes
    A->>R: perfil completo + briefing
    R->>G: avaliação como especialista em R&S
    G-->>R: resposta estruturada (Pydantic)
    R-->>A: análise validada
    A-->>F: JSON com análise e fontes
    F-->>U: relatório com gráficos, linha do tempo e textos prontos
```

1. **Etapa 1, pesquisa de mercado.** O Gemini usa a Busca Google integrada para levantar o que o mercado
   pede hoje para o cargo da pessoa: competências e ferramentas mais pedidas, palavras-chave de
   recrutadores, como perfis de destaque descrevem experiências e certificações ou registros
   obrigatórios (COREN, OAB, CREA...).
2. **Etapa 2, análise.** O Gemini avalia o perfil com base nessa pesquisa e devolve uma resposta
   estruturada, validada por um modelo Pydantic. Se a resposta vier incompleta, a cadeia tenta de novo
   automaticamente.

---

## O relatório

![Topo do relatório com nota geral, primeira impressão e indicadores](docs/img/relatorio.png)

<table>
  <tr>
    <td width="58%"><img src="docs/img/trajetoria.png" alt="Gráfico de tempo em cada empresa com o cartão da empresa"></td>
    <td><img src="docs/img/skills.png" alt="Gráfico de skills a desenvolver"></td>
  </tr>
  <tr>
    <td><b>Sua história profissional.</b> Passe o mouse ou toque em uma coluna para ver a descrição da empresa, o que você fez e o destaque. Clique para ir ao capítulo na linha do tempo.</td>
    <td><b>Skills a desenvolver.</b> Laranja é o que o perfil mostra hoje; creme é o que o mercado espera para o cargo.</td>
  </tr>
</table>

Cada passagem vira um capítulo da sua carreira, com a experiência reescrita no formato que funciona
melhor no LinkedIn:

![Capítulo da linha do tempo com a experiência reescrita](docs/img/capitulo.png)

> Os exemplos usam um perfil fictício. Trechos entre colchetes, como `[X%]`, indicam números que a
> própria pessoa deve preencher: a IA nunca inventa resultados.

---

## PDF personalizado

O botão **Baixar relatório em PDF** gera um documento com a identidade do revisa.in: capa com a marca,
nome, cargo desejado, data e nota; páginas internas claras para leitura e impressão; cabeçalho, rodapé
com o crédito do desenvolvedor e numeração em todas as páginas. O arquivo já sai com o nome
`revisa.in - Relatório LinkedIn - Nome`.

![Capa e páginas internas do PDF](docs/img/pdf.png)

---

## Funciona no celular

Layout responsivo testado em telas de 360 px e 390 px, sem rolagem lateral. Os gráficos se adaptam
(as barras viram horizontais) e respondem ao toque.

![Telas no celular](docs/img/mobile.png)

---

## A IA: Gemini gratuito + LangChain

### Por que Gemini

O app usa a **API do Google Gemini no plano gratuito**. Basta criar uma chave no
[Google AI Studio](https://aistudio.google.com/apikey), sem cartão de crédito. O modelo padrão é o
`gemini-2.5-flash`, rápido e capaz de usar a Busca Google como ferramenta, o que permite a pesquisa de
mercado em tempo real.

| | Plano gratuito do Gemini |
| --- | --- |
| Custo | Zero |
| Como obter | Chave em [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| Limites | Requisições por minuto e por dia, que variam por modelo. Veja [limites atuais](https://ai.google.dev/gemini-api/docs/rate-limits) |
| Busca Google integrada | Incluída, com cota diária própria. Veja [preços](https://ai.google.dev/gemini-api/docs/pricing) |
| Privacidade | No plano gratuito, o Google pode usar o conteúdo enviado para melhorar os produtos dele. Para dados sensíveis, use o plano pago |

Cada análise faz de 2 a 3 chamadas ao Gemini (pesquisa de mercado, análise e, quando não há PDF, a busca
pública do perfil). Para proteger a cota gratuita, o app limita cada pessoa a **5 análises a cada 10
minutos**, e tentativas que falham por culpa da IA não contam no limite.

### Por que LangChain

O LangChain organiza as chamadas como cadeias reutilizáveis:

| Cadeia | Arquivo | O que faz |
| --- | --- | --- |
| `_lookup_chain` | [app/analyzer.py](app/analyzer.py) | Busca na internet as informações públicas de um perfil quando o LinkedIn bloqueia a leitura |
| `_research_chain` | [app/analyzer.py](app/analyzer.py) | `prompt \| Gemini + google_search`: pesquisa de mercado com fontes |
| `_analysis_chain` | [app/analyzer.py](app/analyzer.py) | `prompt \| Gemini.with_structured_output(AnaliseLinkedIn) \| validação`, com `with_retry` |

O formato da resposta é definido em [app/schemas.py](app/schemas.py) com Pydantic. Isso garante que o
frontend sempre receba os campos que os gráficos esperam, como notas de 0 a 100, anos por empresa e
níveis de skills.

---

## Hospedagem gratuita no Render

O app fica online no [Render](https://render.com), uma plataforma que publica aplicações direto de um
repositório do GitHub. O plano gratuito atende bem este projeto: o próprio FastAPI serve a API e as
páginas, então um único serviço resolve tudo.

```mermaid
flowchart LR
    Dev["git push"] --> GH["Repositório<br/>no GitHub"]
    GH -- "deploy automático" --> R["Render<br/>Web Service gratuito"]
    R --> App["FastAPI<br/>API + páginas"]
    App -- "chave em variável<br/>de ambiente" --> Gem["API do Gemini"]
    User["Pessoas<br/>no navegador"] -- "https://...onrender.com" --> App
```

### Publicar em 4 passos

1. Suba este repositório para o GitHub.
2. No Render, clique em **New > Blueprint** e escolha o repositório. O arquivo
   [render.yaml](render.yaml) já configura tudo: Python 3.12, instalação, comando de início e verificação
   de saúde em `/api/health`.
3. Quando o Render pedir, cole a `GOOGLE_API_KEY`. Ela fica guardada no Render e **nunca vai para o
   GitHub**.
4. Pronto: o app fica disponível no endereço do serviço. Esta versão está em
   <https://analisador-linkedin.onrender.com/>. Cada `git push` publica a nova versão automaticamente.

| | Plano gratuito do Render |
| --- | --- |
| Custo | Zero, com HTTPS incluso |
| Hibernação | O serviço "dorme" após 15 minutos sem acesso; o primeiro acesso depois disso leva cerca de 1 minuto |
| Limite | Horas de uso mensais gratuitas, suficientes para um serviço ligado o mês todo |
| Domínio | Endereço `.onrender.com`, com opção de domínio próprio |

---

## Arquitetura e tecnologias

| Camada | Tecnologia | Papel |
| --- | --- | --- |
| Frontend | HTML, CSS e JavaScript puro (módulos ES) | Página inicial, formulário, relatório e gráficos em SVG, sem framework e sem etapa de build |
| Backend | Python + FastAPI | API, leitura do PDF, limite de uso e entrega das páginas |
| IA | LangChain + Google Gemini | Pesquisa de mercado, busca pública e análise estruturada |
| Leitura de perfil | pypdf, httpx e BeautifulSoup | Texto do PDF exportado e tentativa de leitura da página pública |
| Hospedagem | Render | Deploy automático a partir do GitHub |

```text
analisador_linkedin/
├── app/
│   ├── main.py          # rotas da API, limite de uso e entrega das páginas
│   ├── analyzer.py      # cadeias LangChain: busca pública, pesquisa de mercado e análise
│   ├── schemas.py       # formato da resposta da IA (Pydantic)
│   ├── extractor.py     # leitura do PDF, do texto colado e da página pública
│   └── config.py        # variáveis de ambiente
├── static/
│   ├── index.html       # página inicial e estrutura do relatório
│   ├── styles.css       # visual, responsivo e layout do PDF
│   ├── app.js           # formulário, envio, novas tentativas e relatório
│   ├── charts.js        # medidor, rosca, barras e gráfico de trajetória
│   ├── effects.js       # efeitos da página inicial
│   └── dom.js           # utilitários de DOM e tooltip
├── docs/img/            # imagens deste README
├── render.yaml          # configuração do Render
├── requirements.txt
└── .env.example
```

### Endpoints

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/health` | Status do serviço e se a chave do Gemini está configurada |
| `POST` | `/api/analyze` | Recebe `url`, `cargo_alvo`, `texto` e `pdf` (multipart) e devolve a análise |
| `GET` | `/api/docs` | Documentação interativa da API |

---

## Rodar no seu computador

```powershell
git clone <url-do-repositorio>
cd analisador_linkedin
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
copy .env.example .env      # depois cole sua GOOGLE_API_KEY no arquivo .env
.\.venv\Scripts\uvicorn app.main:app --reload
```

Abra <http://127.0.0.1:8000>.

### Variáveis de ambiente

| Variável | Padrão | Uso |
| --- | --- | --- |
| `GOOGLE_API_KEY` | | Chave da API do Gemini (obrigatória) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Modelo usado pelo LangChain |
| `RATE_LIMIT_PER_WINDOW` | `5` | Análises por pessoa a cada 10 minutos |

---

## Limitações e privacidade

- **O LinkedIn bloqueia leituras automáticas.** Por isso o caminho recomendado é enviar o PDF que o
  próprio LinkedIn gera em *Perfil > Mais > Salvar em PDF*. Sem ele, o app busca o que é público na
  internet e faz uma análise parcial, deixando isso claro no relatório.
- **Nada fica salvo.** O app não tem banco de dados: o conteúdo do perfil é usado só para gerar a análise.
- **A chave da API fica no servidor**, em variável de ambiente, e nunca é exposta no navegador nem no
  repositório.
- **Revise antes de publicar.** As sugestões são geradas por IA; troque os trechos entre colchetes pelos
  seus dados reais.

---

<div align="center">

Desenvolvido por **Marcell Felipe de Paula Oliveira**

</div>
