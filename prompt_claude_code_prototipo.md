# Prompt para o Claude Code: protótipo "Cockpit PCP" (parâmetros de estoque + alertas)

> Como usar: crie uma pasta vazia, abra o Claude Code nela e cole tudo abaixo desta linha. O prompt é autocontido (as regras de negócio estão no final).

---

Você vai construir um **protótipo web em HTML** para o PCP de uma fábrica de molas e peças de aço. Ele servirá para **apresentar a ideia** à diretoria, então prefira clareza e demonstração a robustez. Responda e escreva textos de interface em **português do Brasil**.

## 1. Objetivo

O protótipo tem três funções:

1. **Calcular parâmetros de estoque** (mínimo e máximo por item), **tirando do cálculo as compras atípicas** de um cliente que distorcem a média (método IQR combinado com um limiar por faixa de volume).
2. **Mostrar estoque, excedente e sugestão de produção** a partir desses parâmetros.
3. **Gerar alertas de cobrança** (desvios diários e semanais) com pré-visualização de e-mail e WhatsApp.

Quem vai usar são pessoas da operação, então a interface deve ser **simples e didática**: poucos botões, textos curtos, explicação de "como chegamos nesse número" em cada cálculo.

### Escopo (o que fazer)
- Tudo funciona no navegador, **sem backend e sem build**.
- Dados de exemplo (mock) para a demonstração.
- Importação de planilha (.xlsx e .csv) como fonte de dados real.
- Uma **camada de dados** preparada para trocar a fonte (mock, planilha, Totvs) sem mexer nas telas.
- **Cards de pendência** quando faltam dados para algum cálculo.
- Alertas com **envio simulado** (nada é enviado de verdade).

### Fora de escopo (não fazer agora)
- Backend, autenticação, banco de dados real, envio real de e-mail ou WhatsApp.
- Integração real com o Totvs: apenas o **adaptador preparado (stub)** descrito na seção 4.
- Cálculo de locação e gavetas (fase 2).

## 2. Stack e estrutura

- **HTML, CSS e JavaScript puro**, com `<script>` comuns. **Não use ES modules**, para o projeto abrir direto com duplo clique (`file://`) sem servidor.
- Única dependência externa: **SheetJS** (`xlsx` 0.18.5), via `https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js`. Se a CDN falhar, os recursos de planilha mostram uma mensagem clara e o resto continua funcionando.
- Layout responsivo e acessível, com contraste adequado, tema claro (modo escuro opcional).

Estrutura sugerida:

```
index.html
css/app.css
js/engine.js          # motor de regras: funções puras, sem DOM (UMD: funciona no navegador e no Node)
js/datasources.js     # MockSource, FileSource, TotvsSource (stub) + registro de datasets
js/requirements.js    # cards de pendência (requisitos de cada cálculo)
js/alerts.js          # geração de alertas e templates de e-mail/WhatsApp
js/config.js          # configuração padrão das regras + persistência (localStorage)
js/ui/*.js            # telas
data/mock.js          # dados de exemplo (seção 7)
tests/engine.test.js  # testes de aceitação em Node (sem framework: node tests/engine.test.js)
README.md             # como abrir, como importar planilhas, como ligar ao Totvs
```

**Regra de ouro:** o `engine.js` não conhece a tela nem a fonte dos dados. Recebe datasets e configuração e devolve resultados. Isso permite testar em Node e reaproveitar quando houver backend.

## 3. Modelo de dados

Quatro datasets (campos na seção "Dados de entrada" das regras, no final). Valide tipos e campos ao carregar e mostre erros por linha em linguagem simples (ex.: "Linha 12: quantidade não é um número").

Ao importar planilha:
- Reconheça os cabeçalhos **sem diferenciar maiúsculas, minúsculas e acentos**, e aceite sinônimos comuns (`codigo`/`cod`/`código`, `quantidade`/`qtd`).
- Mostre uma **pré-visualização** (primeiras 10 linhas) e o mapeamento de colunas antes de confirmar.
- Ofereça o botão **"Baixar modelo de planilha"** para cada dataset (arquivo com cabeçalhos e 3 linhas de exemplo).

## 4. Camada de dados (adaptadores)

Interface única, usada pelas telas:

```js
// DataSource
{ id, nome, async carregar(datasetId) -> { linhas: [...], atualizadoEm, origem } | lança Error }
```

- **MockSource:** devolve os dados de `data/mock.js`.
- **FileSource:** lê o arquivo importado pelo usuário e guarda o resultado em memória (e, opcionalmente, no `localStorage`, com aviso se o volume for grande).
- **TotvsSource (stub):** configurável (URL base, token), faz `GET {baseUrl}/pcp/{dataset}` e espera JSON com o mesmo formato dos datasets. Nesta versão, sem URL configurada, ele responde "Totvs não configurado" e **nunca quebra a tela**. Documente no README o contrato esperado.

Cada dataset pode vir de uma fonte diferente (ex.: vendas por planilha, estoque pelo Totvs). A tela **Dados e integrações** mostra, por dataset: fonte atual, nº de linhas, data da carga, e botões **Importar planilha**, **Conectar ao Totvs**, **Usar dados de exemplo**, **Limpar**.

> Observação para o README: o navegador não consegue falar direto com um banco de dados. Quando houver banco, a integração deve passar por uma pequena API (ex.: o REST do Totvs ou uma camada intermediária). O adaptador `TotvsSource` é o ponto de troca.

## 5. Cards de pendência

Crie um **registro de requisitos** (`requirements.js`): para cada cálculo, quais datasets e campos são necessários e se a falta **bloqueia** o cálculo ou apenas **degrada** o resultado. Se faltar dado, a tela mostra um **card de mensagem** no lugar do resultado (ou acima dele, no caso de degradação), com botões de ação.

Formato do texto: *"Integre {o quê, com período} para calcular {o quê}."* Exemplos:

| Situação | Tipo | Texto do card |
|---|---|---|
| sem `vendas` | bloqueia | "Integre as vendas de 2024, 2025 e 2026 para calcular o IQR e os parâmetros." |
| `vendas` sem a coluna `cliente` | bloqueia | "Inclua o cliente em cada venda para identificar compras atípicas." |
| `vendas` com menos de 3 anos | degrada | "Só há vendas de {anos}. A tendência e a exceção por ano ficam incompletas." |
| item com menos de 5 clientes no ano | degrada (por item) | "IQR indisponível para este item em {ano}: menos de 5 clientes. Usando só o limiar por faixa." |
| `itens` sem `pai_cod` | degrada | "Integre o vínculo Pai e Filho para somar as vendas dos códigos filhos. Calculando por código." |
| sem `estoque` | bloqueia o excedente | "Integre o estoque (físico, reservado e OP aberta) para calcular excedente e sugestão de OP." |
| `itens` sem `min_atual`/`max_atual` | degrada | "Integre o parâmetro atual para comparar com o sugerido." |
| sem `producao` | bloqueia o alerta A7 | "Integre a produção diária por setor para alertar desvios da meta." |

Cada card tem os botões **Importar planilha**, **Conectar ao Totvs** e **Usar dados de exemplo**.

**Para a demonstração:** um botão discreto "Modo demonstração" permite **remover um dataset** e ver os cards aparecerem, e restaurá-lo em seguida.

## 6. Telas

Navegação lateral com ícones grandes e rótulos curtos:

1. **Cockpit (início):** 4 indicadores grandes (parâmetros desatualizados, exceções de venda, itens com excedente, alertas abertos), a lista de cards de pendência e os 5 alertas mais graves.
2. **Parâmetros:** tabela com filtros (segmento, curva, status). Colunas: código, descrição, segmento, curva, venda de referência, tendência, mín/máx atual, **mín/máx sugerido**, divergência, status. Ao clicar numa linha abre um painel **"Como chegamos nesse número"** com o passo a passo: vendas por ano e por cliente, exceções removidas (com o motivo), venda de referência, fatores da curva, mín e máx. Esse painel é essencial para o diretor validar a lógica.
3. **Exceções de venda:** lista de compras classificadas como **Exceção** ou **Suspeita**: item, ano, cliente, quantidade, limiar da faixa, limite do IQR e qual sinal disparou. Botões por linha: **Confirmar descarte** e **Manter no cálculo**. A decisão fica salva e **prevalece sobre a regra**; os parâmetros recalculam na hora. Mostre, ao lado do parâmetro sugerido, o que ele seria **sem** o tratamento de exceções (para evidenciar o ganho).
4. **Estoque e excedente:** virtual, mín/máx, excedente, cobertura em meses, sugestão de OP, OP extra, e a explicação de origem do excedente (RX-04).
5. **Alertas:** lista com severidade, regra, item, destinatário, canal, prazo e situação (`pendente`, `enviado (simulado)`, `respondido`, `vencido`). Por alerta: **pré-visualizar e-mail**, **pré-visualizar WhatsApp**, **simular envio** e **simular resposta**. Um botão "Simular passagem do tempo" avança o relógio para mostrar o escalonamento.
6. **Dados e integrações:** descrita na seção 4.
7. **Regras:** edição das tabelas de configuração (fatores por curva, limiares por faixa, tolerância de OP, coberturas, fator de recuperação por segmento, política de remoção de exceções, limite de divergência, prazos dos alertas). Cada parâmetro mostra a etiqueta ✅ (dito pelo diretor), ⚠️ (assumido) ou ❓ (pendente), conforme o documento de regras. Botão "Restaurar padrão". Alterar uma regra recalcula tudo.

Formatação numérica em pt-BR (1.234,5), datas dd/mm/aaaa.

## 7. Dados de exemplo (mock)

Todos fictícios. A data "de hoje" no mock é **14/12/2026**. Para cada item, gere as vendas com este algoritmo **determinístico** (uma linha por cliente e ano; `data = AAAA-MM-15`, com `MM = (k mod 12) + 1`, `k` = índice do cliente):

```
distribuir(total, n, destaque?):
  se destaque: o 1º cliente compra `destaque`; total -= destaque; n -= 1
  base = floor(total / n); resto = total - base*n
  os `resto` primeiros clientes compram base+1; os demais compram base
```

Clientes comuns se chamam `Cliente 001`, `Cliente 002`, … O cliente em destaque tem o nome indicado na tabela.

| Código | Descrição | Segmento | Curva | Método / fator | 2024 (total, nº clientes) | 2025 | 2026 | físico | reservado | OP aberta | mín atual | máx atual |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| MOLA-0001 | Mola convencional dianteira | Convencional | A | padrão / 1,00 | 1050, 60 | 1000, 60 | 1080, 60 | 0 | 40 | 0 | 100 | 300 |
| MOLA-0002 | Mola convencional traseira | Convencional | B+ | padrão / 1,00 | 140, 14 | 150, 15 | 230, 12 (**Cliente Destaque A = 130**) | 120 | 10 | 0 | 60 | 250 |
| MOLA-0003 | Mola plana leve | Plana | B | padrão / **1,10** | 520, 52 | 450, 45 | 300, 35 | 150 | 20 | 0 | 30 | 200 |
| HELIC-0004 | Mola helicoidal média | Helicoidal | B+ | **média 25–26** / 1,00 | 100, 20 | 180, 25 | 260, 28 | 50 | 5 | 400 | 10 | 60 |
| MOLA-0005 | Mola convencional antiga | Convencional | C | padrão / 1,00 | 7, 4 | 5, 3 | 2, 2 | 16 | 0 | 0 | 3 | 10 |
| MOLA-0006 | Mola convencional sob encomenda | Convencional | B | padrão / 1,00 | 300, 1 (**Cliente Único**) | 300, 1 | 300, 1 | 220 | 0 | 0 | 20 | 60 |
| MOLA-0007 | Mola convencional parada | Convencional | B | padrão / 1,00 | 1800, 11 (**Cliente Destaque B = 1500**) | 200, 20 | 150, 15 | 900 | 0 | 0 | 300 | 900 |

Os campos `especial` e `suspenso` são "N" em todos, e `pai_cod` fica vazio.

**Produção (7 dias terminando em 13/12/2026, kg por dia; meta em parênteses):**
Plana (400): 410, 395, 405, 420, 390, 400, 415 · Convencional (500): 505, 498, 510, 495, 502, 500, **310** · Helicoidal (100): 100, 98, 102, 101, 99, 100, 97 · Fundição (300): 300, 305, 295, 310, 298, 302, 299.

### Resultados esperados (o motor deve reproduzir exatamente)

Vendas ajustadas = depois de remover exceções. Arredondamento "meio para cima".

| Código | Ajustado 24 / 25 / 26 | Exceções removidas | Tendência | Venda de referência | Mín / máx sugerido | Virtual | Excedente | Cobertura (meses) |
|---|---|---|---|---|---|---|---|---|
| MOLA-0001 | 1050 / 1000 / 1080 | nenhuma | neutra | 1080 | 108 / 270 | −40 | 0 | 0 |
| MOLA-0002 | 140 / 150 / 100 | 130 (Cliente Destaque A, 2026) | queda | 125 | 11 / 50 | 110 | 60 | 10,6 |
| MOLA-0003 | 520 / 450 / 300 | nenhuma | queda | 390 | 39 / 195 | 130 | 0 | 4,0 |
| HELIC-0004 | 100 / 180 / 260 | nenhuma | crescente | 220 | 20 / 88 | 45 | 0 | 2,5 |
| MOLA-0005 | 7 / 5 / 2 | nenhuma | queda | 3,5 | **0 / 0** (curva C, média 4,7 < 10) | 16 | 16 | sem giro |
| MOLA-0006 | 0 / 0 / 0 | todo o volume (cliente único, 3 anos) | não se aplica | — | **sem parâmetro** (sob pedido) | 220 | 220 | sem giro |
| MOLA-0007 | 300 / 200 / 150 | 1500 (Cliente Destaque B, 2024) | queda | 175 | 18 / 88 | 900 | 812 | 61,7 |

Contraprova a exibir na tela de exceções: **sem** remover a exceção, MOLA-0002 teria referência 230 e mín/máx 21 / 92 (o dobro do correto).

**Alertas esperados:**
- **A1:** MOLA-0001 (estoque físico zerado, com parâmetro 108/270).
- **A2:** MOLA-0001 (virtual −40 abaixo do mínimo 108; OP sugerida = 270 − (−40) = **310**).
- **A3:** HELIC-0004 (OP aberta 400 maior que o limite (88 − 45) × 1,2 = 51,6).
- **A4:** MOLA-0002 (excedente 60, cobertura 10,6 > 6), MOLA-0005 (16 sem giro), MOLA-0006 (220, cliente único), MOLA-0007 (812; cobertura 61,7 e origem: venda atípica de 1.500 em 2024).
- **A5:** MOLA-0002 (Cliente Destaque A, 130 em 2026) e MOLA-0006 (cliente único em 2026).
- **A6** (divergência > 25%): MOLA-0002 (máx atual 250 vs 50), HELIC-0004 (60 vs 88, 47%), MOLA-0005 (atual 10 vs 0), MOLA-0006 (atual 60 vs sem parâmetro), MOLA-0007 (900 vs 88).
- **A7:** setor Convencional ontem 310 kg = 62% da meta de 500.
- **Sem nenhum alerta (caso "tudo certo"):** MOLA-0003.

## 8. Alertas e mensagens

Gere alertas conforme a tabela da seção 5 das regras. Cada alerta tem: id, regra, severidade, item, texto, destinatário (papel e nome fictício), canal (e-mail, WhatsApp ou ambos), criado em, prazo, situação, histórico.

Templates (com variáveis, editáveis na tela de regras):

- **WhatsApp (curto):**
  `⚠️ PCP · {severidade}: {item} {descricao}. {o_que_aconteceu}. Ação: {acao}. Prazo: {prazo}. Responda aqui quando tratar.`
- **E-mail:** assunto `[PCP] {severidade}: {item} – {resumo}`; corpo com **o que aconteceu** (valores e regra), **por que importa**, **o que fazer**, **prazo** e **como responder**.

Mostre a pré-visualização de cada canal lado a lado. Prepare o código de envio como **interface** (`enviar(canal, destinatario, mensagem)`) com uma implementação simulada que só registra no histórico. Documente no README que o WhatsApp real sairá do número da empresa por um provedor oficial (API do WhatsApp Business), que exige um backend e modelos de mensagem aprovados.

Escalonamento simulado: se o prazo vence sem resposta, o alerta vira `vencido`, reenvia ao mesmo destinatário e avisa o superior indicado na regra.

## 9. Testes de aceitação

Crie `tests/engine.test.js`, executável com `node tests/engine.test.js` e sem dependências, que:
- gera o mock da seção 7;
- confere **todos os valores** da tabela de resultados esperados e a lista de alertas esperados;
- confere os casos de borda: `n < 5` (IQR indisponível), `n = 1`, política "remover quando A", decisão humana prevalecendo sobre a regra, dataset ausente gerando card de pendência em vez de erro, e `QUARTIL` igual ao do Excel em `[57,58,59,60,60,61,62,63,90,92]` (Q1 = 59,25 e Q3 = 62,75).

Se algum valor esperado não bater, **investigue antes de alterar o teste**: a tabela foi calculada com um script independente. Se concluir que a regra está ambígua, registre a dúvida no README em vez de ajustar o número silenciosamente.

## 10. Ordem de entrega

1. `engine.js` + `data/mock.js` + testes passando.
2. Camada de dados, cards de pendência e tela **Dados e integrações**.
3. Telas **Parâmetros** (com o painel "Como chegamos nesse número") e **Exceções de venda**.
4. Telas **Estoque e excedente** e **Alertas** (com pré-visualização e envio simulado).
5. Tela **Regras** e o **Cockpit**.
6. README e acabamento visual.

Ao final de cada etapa, rode os testes, abra a página e confira a tela. Ao concluir, liste o que ficou simplificado e o que depende de decisão do diretor.

## 11. Princípios de qualidade

- Nada de números "mágicos" espalhados: toda regra lê a configuração (`config.js`).
- Funções puras e pequenas no motor, com comentários citando o ID da regra (ex.: `// RP-05`).
- Mensagens de erro e de pendência sempre em linguagem simples, dizendo **o que fazer**.
- Nunca use dados reais da empresa no mock. Códigos, clientes e nomes são fictícios.

---

# Regras de negócio (fonte da verdade do motor)

Base: reunião com o diretor (Leandro) de 12/12/2026. Cada regra está escrita de forma testável (entrada → cálculo → saída).

**Legenda de confiança**
- ✅ **Dita na reunião:** vem do diretor.
- ⚠️ **Assumida:** valor ou critério que eu propus para o protótipo funcionar. Deve ser validado com o diretor e é configurável na tela de regras.
- ❓ **Pendente:** o diretor ainda não definiu. O protótipo usa um valor provisório e mostra um aviso.

---

### 1. Dados de entrada (datasets)

| Dataset | Campos mínimos | Uso |
|---|---|---|
| `itens` | `cod`, `descricao`, `segmento`, `curva`, `especial` (S/N), `suspenso` (S/N), `pai_cod` (opcional), `min_atual`, `max_atual` (opcionais) | cadastro e parâmetro hoje em vigor |
| `vendas` | `data`, `cod`, `cliente`, `qtd` | histórico de vendas 2024, 2025 e 2026 |
| `estoque` | `cod`, `fisico`, `reservado`, `op_aberta` | posição de estoque |
| `producao` | `data`, `setor`, `kg`, `meta_kg` | produção diária por setor |

Segmentos citados: mola plana, mola convencional, mola parabólica, mola helicoidal, grampo, fundido.
Curvas citadas: A, A−, B+, B, B−, C+, C, C− (7 a 8 faixas).

---

### 2. Cálculo do parâmetro (mínimo e máximo)

**RP-01 · Período-base ✅**
Usar as vendas de **3 anos (2024, 2025 e 2026)**, por código, por segmento e **por número de clientes distintos**. Cada segmento é analisado separadamente, porque o ano pode ter sido ruim para o grupo e bom para um segmento (exemplo: 2026 foi ruim no geral, mas a helicoidal cresceu).

**RP-02 · Pai e Filho ✅**
Se o item tem `pai_cod`, somar as vendas de todos os filhos no código pai. O parâmetro e o estoque pertencem ao pai. Sem a coluna `pai_cod`, calcular por código e exibir aviso (no Totvs esse vínculo ainda não existe).

**RP-03 · Itens fora do cálculo ✅**
Itens `especial = S` não têm parâmetro. Itens `suspenso = S` não geram sugestão de produção.

**RP-04 · Totais por cliente ✅**
Para cada item e ano, somar a quantidade por cliente. Chamar o total do cliente de `q_c` e o número de clientes distintos de `n`.

**RP-05 · Venda atípica (exceção) ⚠️/✅**
Objetivo: tirar do parâmetro a compra de um cliente que distorce a média, como no exemplo do evento da padaria. Análise por item e por ano.

1. **Cliente único ✅:** se `n = 1`, todo o volume do ano é exceção. "Um cara só comprando a gente nem faz produto para estoque."
2. **Sinal A, limiar por faixa de volume ✅/⚠️:** o diretor rejeitou percentual ("não dá pra fazer percentual") e usa faixas pelo **volume total do item no ano**. O sinal A fica verdadeiro se `q_c ≥ limiar` da faixa:

   | Volume anual do item (T) | Limiar (peças) |
   |---|---|
   | até 50 | 10 ✅ |
   | 50 a 100 | 20 ✅ |
   | 100 a 200 | 30 ✅ |
   | 200 a 500 | 50 ❓ (assumido) |
   | acima de 500 | 100 ✅ |

3. **Sinal B, IQR ⚠️:** só se `n ≥ 5`. Calcular `Q1` e `Q3` sobre os `q_c` do item no ano, com o método do Excel `QUARTIL` (posição = 1 + (n−1)·p, com interpolação linear). `IQR = Q3 − Q1`, `limite superior = Q3 + 1,5 × IQR`. O sinal B fica verdadeiro se `q_c > limite superior`. Com `n < 5`, o sinal B é "indisponível".
4. **Classificação:**
   - **Exceção:** sinal A verdadeiro **e** (sinal B verdadeiro **ou** indisponível). É removida do cálculo.
   - **Suspeita:** só o sinal A verdadeiro, com B falso. Permanece no cálculo e vai para a lista de revisão.
   - **Normal:** demais casos. Quem tem só o sinal B é ignorado, porque uma diferença pequena em peças absolutas não importa para o estoque.
5. **Política configurável:** "remover só quando A e B (padrão)" ou "remover quando A". A decisão humana (confirmar descarte ou manter) tem prioridade sobre a regra e fica registrada.

`ajustado(ano) = soma de q_c das compras que não são exceção`.

**RP-06 · Tendência (apenas informativa) ⚠️**
Comparar `ajustado` de 24→25 e de 25→26. Cada passo é "sobe" se a variação for maior que +10%, "cai" se for menor que −10%, e "estável" caso contrário. Classificação: *crescente* (sobe+sobe, sobe+estável), *queda* (cai+cai, cai+estável), *neutra* (estável+estável), *instável* (um sobe e outro cai). Se o ano-base for 0, "não se aplica".

**RP-07 · Venda anual de referência ⚠️**
Princípio do diretor: **não piorar o estoque por causa de um ano ruim**, e não extrapolar um ano muito forte. Para cada segmento existe um `método` e um `fator_recuperação`:

- `padrao`: `ref = máx( média(ajustado25 ; ajustado26 × fator) ; ajustado26 × fator )`.
- `media_25_26` (para segmentos que cresceram, como a helicoidal): `ref = média(ajustado25 ; ajustado26 × fator)`.
- `fator_recuperação`: padrão 1,00. Para segmentos em queda (mola plana), 1,10 ("pegar o 26 e jogar 10% para cima").

O ano de 2024 entra na tendência e na análise de exceções, não no `ref`.

**RP-08 · Mínimo e máximo pela curva ✅/⚠️**
`mín = arredondar(ref × fator_mín[curva])` e `máx = arredondar(ref × fator_máx[curva])`, com arredondamento "meio para cima".

| Curva | fator mín | fator máx | Origem |
|---|---|---|---|
| B+ | 0,09 | 0,40 | ✅ (exemplo: ref 150 dá mín 14 e máx 60) |
| A | 0,10 | 0,25 | ⚠️ ilustrativo (cobertura de ~3 meses) |
| B | 0,10 | 0,50 | ⚠️ ilustrativo (cobertura de ~6 meses) |
| C | 0,15 | 1,00 | ⚠️ ilustrativo (cobertura de ~12 meses) |
| demais curvas | — | — | ❓ o diretor deve informar a tabela completa |

**RP-09 · Parâmetro zero ✅**
Se a curva for C (C+, C, C−) e a média dos `ajustado` dos 3 anos for **menor que 10 unidades por ano**, então `mín = máx = 0` (produz só sob pedido). Curvas A e B **nunca** ficam com parâmetro zero: se acontecer, alertar inconsistência.

**RP-10 · Cliente único nos 3 anos ✅**
Se `n = 1` nos três anos, o item fica **sem parâmetro** (sob pedido), com o motivo "cliente único".

**RP-11 · Comparação com o parâmetro atual ⚠️**
`divergência = |máx_sugerido − máx_atual| ÷ máx_atual`. Se for maior que **25%** (configurável), marcar "parâmetro desatualizado – revisar". Se o sugerido for 0 ou "sem parâmetro" e o atual for maior que 0, a divergência é 100%.

---

### 3. Estoque e ordem de produção (OP)

**RE-01 · Estoque virtual ✅**
`virtual = físico − reservado`. Reservado é o que já foi vendido e ainda não saiu. `virtual_projetado = virtual + op_aberta`.

**RE-02 · Gatilho e sugestão de OP ✅**
Se `virtual_projetado < mín` e o item tem parâmetro > 0, sugerir OP de `máx − virtual_projetado`.

**RE-03 · Limite de OP ✅/⚠️**
`limite_op = (máx − virtual) × (1 + tolerância)`, com tolerância de 20% (o diretor citou 10 a 20%). Se `op_aberta > limite_op`, é **OP extra**: exige justificativa de quem tem a senha master.

**RE-04 · Estoque físico zerado ✅**
Se o item tem parâmetro > 0 e `físico = 0`, é falha da rotina de parâmetro. "O ideal é nunca zerar fisicamente."

---

### 4. Excedente

**RX-01 · Excedente ✅**
`excedente = máx(0 ; virtual − máx)`. Usar sempre o virtual, não o físico. Exemplo: máx 100, físico 200, reservado 20 dá virtual 180 e excedente 80.

**RX-02 · Cobertura em meses ✅/⚠️**
`cobertura = máx(virtual ; 0) ÷ (ref ÷ 12)`. Limite de atenção por grupo de curva: A = 3 meses, B = 6 meses, C = 12 meses (⚠️ confirmar). Acima do limite, o item entra na lista de excedente. Em curva C, acima de 36 meses a recomendação é liquidar. O diretor sugeriu revisar a cada 3 meses.

**RX-03 · Estoque sem parâmetro ✅**
Se `máx = 0` ou o item está sem parâmetro e `virtual > 0`, todo o virtual é excedente (item candidato a inativar ou vender).

**RX-04 · Origem do excedente ⚠️**
Se o item tem exceção de venda removida (RP-05) e `virtual > máx`, informar na linha: "estoque provavelmente gerado por venda atípica de [cliente] em [ano]".

---

### 5. Alertas

Cobrança com prazo de resposta é o ponto central do diretor: o alerta não pode ser só informativo. Canais: **e-mail e WhatsApp** (número da empresa). Prazos e escalonamento são ⚠️ (sugestão).

| ID | Gatilho | Frequência | Severidade | Destinatário (papel) | Prazo | Sem resposta |
|---|---|---|---|---|---|---|
| A1 | RE-04 estoque físico zerado com parâmetro | diária | crítica | PCP e gerente de produção | mesmo dia | reenvia e avisa o diretor |
| A2 | RE-02 virtual projetado abaixo do mínimo, sem OP | diária | alta | PCP | 1 dia útil | reenvia e avisa o gerente |
| A3 | RE-03 OP extra sem justificativa | imediata | alta | gerente de produção | 1 dia útil | reenvia e avisa o diretor |
| A4 | RX-02/RX-03 excedente acima da cobertura | semanal (sábado) | média | PCP e comercial | 3 dias úteis | reenvia na semana seguinte |
| A5 | RP-05 exceção de venda nos anos 25 e 26 | a cada nova carga de vendas | média | PCP e comercial | 3 dias úteis | reenvia |
| A6 | RP-11 parâmetro desatualizado | mensal | média | PCP | 5 dias úteis | reenvia |
| A7 | produção de ontem abaixo de 80% da meta do setor | diária | alta | gerente de produção | mesmo dia | avisa o diretor |

Estrutura mínima de toda mensagem: **o que aconteceu** (item, valor, regra), **o que fazer**, **prazo** e **como responder**.

---

### 6. Pendências para fechar com o diretor

1. Limiar da faixa de **200 a 500 peças** (RP-05) e se o corte vale por cliente no ano, como assumi.
2. **Tabela completa de curvas** (fator mín e máx das 7 ou 8 faixas) e se B+ 0,09 e 0,40 vale também para as demais.
3. Fator de recuperação por segmento e qual segmento usa média 25–26.
4. Limites de cobertura por curva e a regra de "torrar" excedente.
5. Destinatários reais, prazos e escalonamento dos alertas.
6. Vínculo **Pai e Filho** no Totvs.
7. Cálculo de gavetas (fase 2): ele citou máx 200 com 25 por gaveta e falou em 9 gavetas, mas a conta dá 8 (`⌈máx ÷ qtd_por_gaveta⌉`).
