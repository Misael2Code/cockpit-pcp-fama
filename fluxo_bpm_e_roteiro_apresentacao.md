# Fluxo BPM e Guia de Apresentação — Cockpit PCP

Este documento traduz a arquitetura e as regras do protótipo **Cockpit PCP** em fluxos **BPM (Business Process Management)** e traz um roteiro pronto para você conduzir a demonstração à diretoria (Leandro e gestores).

---

## 1. Macrofluxo BPM (Visão Ponta a Ponta por Raias)

O processo conecta quatro áreas/atores principais: **Fontes de Dados**, **Motor PCP (Automático)**, **Operador PCP / Comercial** e **Produção / Diretoria**.

```mermaid
flowchart TD
    subgraph R1["Raia 1: Fontes de Dados (ERP / Planilhas)"]
        I1(["Início: Carga de Dados"])
        F1["Planilha Excel ou CSV"]
        F2["Totvs REST API (futuro)"]
        F3["Dados de Exemplo (Mock)"]
        I1 --> F1
        I1 --> F2
        I1 --> F3
    end

    subgraph R2["Raia 2: Motor de Regras e Pendências"]
        V1["Validar esquemas e tipos por linha"]
        G1{"Faltam dados ou colunas?"}
        P1["Exibir Card de Pendência (Bloqueia ou Degrada)"]
        M1["Agrupar Pai/Filho e calcular q_c por cliente/ano"]
        M2["Detectar Exceções (Cliente Único + Sinal A + Sinal B IQR)"]
        M3["Calcular Referência, Tendência e Mín/Máx por Curva"]
        M4["Avaliar Estoque Virtual, Sugestão de OP e Excedente"]
        M5["Verificar Produção Diária vs Meta (80%)"]
        M6["Gerar Alertas (A1 a A7) com Prazos"]

        F1 --> V1
        F2 --> V1
        F3 --> V1
        V1 --> G1
        G1 -->|"Sim"| P1
        G1 -->|"Não (ou parcial)"| M1
        M1 --> M2 --> M3 --> M4 --> M5 --> M6
    end

    subgraph R3["Raia 3: PCP e Comercial (Decisão e Ação)"]
        C1["Analisar Cockpit e Parâmetros ('Como chegamos nesse número')"]
        C2{"Há compras suspeitas ou exceções para revisar?"}
        C3["Confirmar Descarte ou Manter no Cálculo"]
        C4{"Parâmetro desatualizado (&gt; 25%)?"}
        C5["Atualizar Mín/Máx no ERP"]
        C6{"OP sugerida ou Excedente?"}
        C7["Emitir OP ou acionar Comercial para escoar sobra"]

        M6 --> C1
        C1 --> C2
        C2 -->|"Sim"| C3
        C3 -->|"Recalcula na hora"| M3
        C2 -->|"Não"| C4
        C4 -->|"Sim (A6)"| C5
        C4 -->|"Não"| C6
        C6 -->|"Sim (A2 / A4)"| C7
    end

    subgraph R4["Raia 4: Produção e Diretoria (Cobrança e Escalonamento)"]
        D1["Receber Alerta (E-mail e WhatsApp)"]
        D2{"Respondido dentro do prazo?"}
        D3(["Fim: Tratativa registrada no histórico"])
        D4["Alerta Vencido: Reenvio + Escalonamento ao Superior"]
        D5["Justificar OP Extra (Senha Master) ou Desvio de Meta"]

        M6 --> D1
        D1 --> D2
        D2 -->|"Sim"| D3
        D2 -->|"Não (Passagem do tempo)"| D4
        D4 --> D5
    end
```

---

## 2. Subprocessos Detalhados

### 2.1 Subprocesso de Ingestão e Qualidade de Dados (`datasources.js` + `requirements.js`)

O protótipo nunca "quebra" a tela se faltar uma planilha ou coluna. Em vez disso, o registro de requisitos decide se o cálculo é bloqueado ou rodado em modo degradado.

```mermaid
flowchart LR
    A["Usuário escolhe fonte por dataset (itens, vendas, estoque, producao)"] --> B{"Tipo de fonte"}
    B -->|"Planilha .xlsx/.csv"| C["Normalizar cabeçalhos (sem acento/caixa) e aplicar sinônimos"]
    C --> D["Pré-visualizar 10 linhas + mapear colunas"]
    D --> E{"Erros de tipo/campo?"}
    E -->|"Sim"| F["Listar erro por linha (ex: Linha 12: qtd não é número)"]
    E -->|"Não"| G["Salvar em memória/localStorage"]
    B -->|"Mock"| G
    B -->|"Totvs REST"| H{"URL configurada?"}
    H -->|"Não"| I["Exibir 'Totvs não configurado' sem quebrar"]
    H -->|"Sim"| G

    G --> J["requirements.js avalia requisitos"]
    J --> K{"Status do requisito"}
    K -->|"Atendido"| L["Cálculo completo liberado"]
    K -->|"Degrada (ex: sem pai_cod, &lt; 3 anos, n &lt; 5)"| M["Calcula com aviso amarelo e botões de ação"]
    K -->|"Bloqueia (ex: sem vendas ou sem cliente)"| N["Substitui resultado por Card vermelho com ação"]
```

---

### 2.2 Subprocesso de Cálculo de Parâmetros e Remoção de Atípicos (`RP-01` a `RP-11`)

Este é o coração técnico que você vai explicar para a diretoria: **por que a média simples falha e como o motor isola distorções**.

```mermaid
flowchart TD
    S1["1. Consolidar vendas de 2024, 2025 e 2026 no código Pai (RP-02)"] --> S2{"Item especial = S? (RP-03)"}
    S2 -->|"Sim"| S3["Sem parâmetro (sob encomenda)"]
    S2 -->|"Não"| S4["2. Somar quantidade por cliente (q_c) e contar clientes distintos (n) por ano"]

    S4 --> S5{"n = 1 no ano? (RP-05)"}
    S5 -->|"Sim"| S6["Todo volume do ano é Exceção (Cliente Único)"]
    S5 -->|"Não"| S7["Calcular Sinal A: q_c &gt;= limiar da faixa anual (10/20/30/50/100)"]

    S7 --> S8{"n &gt;= 5 clientes? (RP-05)"}
    S8 -->|"Sim"| S9["Calcular Q1, Q3 (QUARTIL Excel) e Limite IQR = Q3 + 1,5 * IQR"]
    S8 -->|"Não"| S10["Sinal B = Indisponível (usa só Sinal A)"]

    S9 --> S11{"Classificação automática"}
    S10 --> S11
    S11 -->|"Sinal A e (Sinal B ou Indisp.)"| S12["Exceção (removida)"]
    S11 -->|"Só Sinal A (com B falso)"| S13["Suspeita (mantida e enviada à revisão)"]
    S11 -->|"Demais"| S14["Normal (mantida)"]

    S6 --> S15{"Há decisão humana salva?"}
    S12 --> S15
    S13 --> S15
    S15 -->|"Sim (prevalece sobre a regra)"| S16["Aplicar 'Descartar' ou 'Manter'"]
    S15 -->|"Não"| S17["Somar q_c não descartados = ajustado(ano)"]
    S16 --> S17

    S17 --> S18{"n = 1 nos 3 anos? (RP-10)"}
    S18 -->|"Sim"| S3
    S18 -->|"Não"| S19["3. Calcular Venda de Referência (RP-07): padrão ou média 25-26 * fator"]
    S19 --> S20{"Curva C e média 3 anos &lt; 10? (RP-09)"}
    S20 -->|"Sim"| S21["Parâmetro 0 / 0 (produzir só sob pedido)"]
    S20 -->|"Não"| S22["4. Mín e Máx = arredondar(ref * fator_curva) (RP-08)"]
    S22 --> S23["5. Comparar Máx Sugerido vs Máx Atual (RP-11): &gt; 25% marca Desatualizado"]
```

---

### 2.3 Subprocesso de Estoque, OP e Excedente (`RE-01`..`RE-04` e `RX-01`..`RX-04`)

```mermaid
flowchart TD
    E1["Entradas: físico, reservado, op_aberta, mín/máx sugerido"] --> E2["virtual = físico - reservado; projetado = virtual + op_aberta (RE-01)"]
    E2 --> E3{"Físico = 0 com parâmetro &gt; 0? (RE-04)"}
    E3 -->|"Sim"| E4["Disparar Alerta A1 (Crítico)"]
    E2 --> E5{"projetado &lt; mín e não suspenso? (RE-02)"}
    E5 -->|"Sim"| E6["Sugerir OP = máx - projetado + Alerta A2"]
    E2 --> E7{"op_aberta &gt; (máx - virtual) * 1,20? (RE-03)"}
    E7 -->|"Sim"| E8["Marcar OP Extra (exige senha master) + Alerta A3"]
    E2 --> E9{"Sem parâmetro ou máx = 0 com virtual &gt; 0? (RX-03)"}
    E9 -->|"Sim"| E10["Todo virtual é Excedente ('sem giro') + Alerta A4"]
    E9 -->|"Não"| E11["excedente = máx(0 ; virtual - máx) e cobertura = virtual / (ref/12)"]
    E11 --> E12{"Cobertura &gt; limite da curva (3/6/12m)? (RX-02)"}
    E12 -->|"Sim"| E13["Entra na lista de Excedente + Alerta A4 + rastreia origem (RX-04)"]
```

---

### 2.4 Ciclo de Vida dos Alertas e Escalonamento (`alerts.js`)

```mermaid
stateDiagram-v2
    [*] --> Pendente: Motor detecta gatilho (A1..A7)
    Pendente --> EnviadoSimulado: Usuário clica "Simular envio"
    Pendente --> Respondido: Usuário clica "Simular resposta"
    EnviadoSimulado --> Respondido: Destinatário responde no prazo
    Pendente --> Vencido: Relógio ultrapassa prazo sem resposta
    EnviadoSimulado --> Vencido: Relógio ultrapassa prazo sem resposta
    Vencido --> Vencido: Reenvia ao destinatário + Escala ao superior (Gerente/Diretor)
    Vencido --> Respondido: Tratativa registrada após cobrança
    Respondido --> [*]
```

---

## 3. Guia Completo para Apresentação à Diretoria

### 3.1 A Mensagem Central (Pitch de 30 segundos)

> *"Hoje, quando um cliente faz uma compra pontual atípica, esse pico entra na média e faz a fábrica produzir estoque que depois fica encalhado. E, quando o estoque mínimo falha ou a produção cai, o aviso muitas vezes é informal e sem prazo. Este protótipo mostra três coisas na prática: **(1)** como limpar vendas atípicas de forma matemática e auditável para sugerir o Mín/Máx ideal, **(2)** quanto do estoque atual já é excedente e de onde ele veio, e **(3)** como transformar desvios em cobranças com prazo e escalonamento."*

---

### 3.2 Roteiro de Demonstração ao Vivo (10 a 15 minutos)

Siga exatamente esta ordem nas telas — os dados fictícios foram montados para contar uma história clara em cada clique:

#### Passo 1 — Tela **Cockpit** (1 min)
- **O que mostrar:** os 4 grandes indicadores no topo (`Parâmetros desatualizados`, `Exceções de venda`, `Itens com excedente`, `Alertas abertos`), os **5 alertas mais graves** e o resumo da **produção de ontem (13/12/2026)**, onde o setor **Convencional** aparece em vermelho com **62% da meta (310 kg / 500 kg)**.
- **Fala-chave:** *"Em uma única tela a gestão já enxerga o que está crítico agora — ruptura de estoque físico, produção abaixo da meta e parâmetros defasados."*

#### Passo 2 — Tela **Parâmetros** (3 min)
- **O que mostrar:**
  1. Clique na linha **`MOLA-0002` (Mola convencional traseira)** e aponte para o painel lateral **"Como chegamos nesse número"**.
     - Explique os 3 passos: em 2026 houve 230 peças, mas **130 peças foram do `Cliente Destaque A`** (removidas por Sinal A ≥ 50 e Sinal B IQR > 9). O ano ajustado caiu de 230 para **100**, dando referência **125** e Mín/Máx **11 / 50** (contra **250** que está cadastrado hoje no ERP).
     - Destaque o quadro azul **"Ganho do tratamento de exceções"**: sem esse filtro, o parâmetro seria **21 / 92** (quase o dobro).
  2. Clique em **`MOLA-0003` (Mola plana leve)**: mostre que no segmento *Plana* aplicou-se o fator **1,10** (`+10%` sobre 2026) conforme critério do diretor, resultando em **39 / 195** (praticamente alinhado ao `30 / 200` atual — **status OK**, zero alertas).
  3. Clique em **`HELIC-0004` (Mola helicoidal média)**: mostre a tendência **crescente** (100 → 180 → 260) usando a regra de **média 25–26** (ref **220**, parâmetro **20 / 88** vs `10 / 60` atual).
  4. Mostre **`MOLA-0005`** (Curva C com média `< 10` → sugerido **0 / 0**, produzir só sob pedido) e **`MOLA-0006`** (1 único cliente nos 3 anos → **sem parâmetro**, sob pedido).

#### Passo 3 — Tela **Exceções** (2 min)
- **O que mostrar:** os cards comparativos no topo (*com vs sem tratamento de exceções*) e a tabela de revisão humana.
- **Ação ao vivo:** clique em **"Manter no cálculo"** no `Cliente Destaque A` (`MOLA-0002`, 2026) e mostre que o parâmetro recalcula **instantaneamente** para `21 / 92` porque a decisão humana sempre prevalece sobre a regra. Depois clique em **"Seguir regra"** para voltar ao `11 / 50`.
- **Fala-chave:** *"A regra nunca engessa a operação: o algoritmo sugere o descarte, mas o PCP ou o Comercial têm a palavra final caso aquele cliente vá continuar comprando."*

#### Passo 4 — Tela **Estoque** (2 min)
- **O que mostrar:**
  - **`MOLA-0001`:** físico **0**, reservado **40** → virtual **−40**. O sistema dispara **RE-04 (Físico zerado)** e sugere **OP de 310 peças** (`270 − (−40)`).
  - **`HELIC-0004`:** OP aberta de **400 peças**, muito acima do limite tolerado de **51,6** (`(88 − 45) × 1,20`) → marcada como **OP extra** exigindo justificativa com senha master.
  - **`MOLA-0007`:** virtual **900**, máximo **88** → **excedente de 812 peças** (**61,7 meses de cobertura**) com a explicação **RX-04** na linha: *"Estoque provavelmente gerado por venda atípica de Cliente Destaque B em 2024 (1.500 pçs)"*.

#### Passo 5 — Tela **Alertas** (2 min)
- **O que mostrar:**
  1. Clique em **"Pré-visualizar"** no alerta `A1` (`MOLA-0001`) para exibir **lado a lado** a mensagem curta de **WhatsApp** e o **E-mail** estruturado (*o que aconteceu, por que importa, o que fazer, prazo, como responder*).
  2. Clique em **"Simular envio"** para mudar o status para `Enviado (simulado)`.
  3. Clique em **"Simular passagem do tempo (+2 dias)"** no topo: mostre o relógio avançando e os alertas sem resposta virando **`Vencido`** com registro automático no histórico de **escalonamento para o Gerente / Diretor**.
  4. Clique em **"Reiniciar simulação"** ao final para deixar limpo.

#### Passo 6 — Telas **Dados** e **Modo demonstração** (2 min)
- **O que mostrar:**
  1. Em **Dados**, explique que cada tabela (`itens`, `vendas`, `estoque`, `producao`) é desacoplada: hoje roda com dados de exemplo, já aceita **planilha real (.xlsx / .csv)** com botão **"Baixar modelo"**, e tem o adaptador pronto para o **Totvs (REST API)**.
  2. Clique em **Modo demonstração** no rodapé da barra lateral e marque **"Remover vendas"** ou **"Vendas sem cliente"**: volte ao Cockpit ou Parâmetros e mostre o **Card de pendência** explicando exatamente o que falta integrar e oferecendo os botões de ação. Depois clique em **"Restaurar todos os dados"**.

#### Passo 7 — Tela **Regras** (1 min)
- **O que mostrar:** todas as tabelas com as etiquetas visuais **✅ Dito pelo diretor**, **⚠️ Assumido** e **❓ Pendente**, e o botão **"Restaurar padrão"**.
- **Fala-chave:** *"Tudo o que foi assumido ou está pendente está isolado aqui em configuração — não está chumbado em código. Podemos ajustar juntos na reunião e ver o impacto na hora."*

---

### 3.3 Perguntas Esperadas na Reunião e Respostas Prontas

| Pergunta da Diretoria | Resposta objetiva |
|---|---|
| *"Isso já está lendo o Totvs / enviando WhatsApp de verdade?"* | Não. É um protótipo de validação sem backend: nenhum dado real é alterado e nenhuma mensagem é enviada de verdade. O adaptador `TotvsSource` e a interface de envio já estão prontos para conectar na próxima fase. |
| *"Se colocarmos uma planilha real nossa hoje, já funciona?"* | Sim. Na tela **Dados**, basta importar `.xlsx` ou `.csv` (mesmo com nomes de colunas diferentes, pois há mapeamento e pré-visualização). |
| *"Por que não usar apenas percentual para detectar venda atípica?"* | Conforme alinhado na reunião de 12/12, em itens de baixo volume um percentual pequeno distorce tudo. Por isso combinamos **faixas absolutas de volume (Sinal A)** com **estatística IQR (Sinal B)** quando há 5 ou mais clientes. |
| *"E se o item tiver menos de 5 clientes no ano?"* | O motor sinaliza *"IQR indisponível"* no painel explicativo e usa apenas o limiar da faixa de volume (ou regra de cliente único se `n = 1`). |
| *"Como o WhatsApp vai funcionar em produção?"* | Precisará sair pelo número oficial da empresa via **API oficial do WhatsApp Business (Meta Cloud API)** usando um pequeno backend com templates pré-aprovados. |

---

### 3.4 Checklist de Decisões para Fechar na Reunião (Fase 2)

Use a tela **Regras** aberta para validar estes 7 pontos com o diretor Leandro:

1. **Faixa de 200 a 500 peças (`RP-05`):** confirmar o limiar provisório de **50 peças** e se o corte é mesmo por cliente no ano.
2. **Tabela completa de curvas (`RP-08`):** definir os fatores mín/máx definitivos para `A`, `A−`, `B`, `B−`, `C+`, `C`, `C−` (hoje apenas `B+` = `0,09 / 0,40` veio da reunião).
3. **Fator de recuperação e método por segmento (`RP-07`):** confirmar se outros segmentos além de *Plana* (`1,10`) e *Helicoidal* (`média 25–26`) terão regras próprias.
4. **Limites de cobertura (`RX-02`):** validar `3 / 6 / 12` meses por curva e a regra de liquidação acima de `36` meses na curva C.
5. **Destinatários, prazos e escalonamento (`A1`–`A7`):** definir nomes/contatos reais e tolerância em dias úteis de cada alerta.
6. **Vínculo Pai e Filho no Totvs (`RP-02`):** definir qual campo/tabela do Totvs representará esse vínculo (ou se será mantido em tabela auxiliar).
7. **Cálculo de gavetas (Fase 2):** alinhar a regra exata de arredondamento (`⌈máx ÷ qtd_por_gaveta⌉` dá 8 para `200 ÷ 25`, vs 9 citado na reunião).
