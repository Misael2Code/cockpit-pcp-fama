# Regras de negócio – PCP: parâmetros de estoque e alertas (v0.1, protótipo)

Base: reunião com o diretor (Leandro) de 12/12/2026. Cada regra está escrita de forma testável (entrada → cálculo → saída).

**Legenda de confiança**
- ✅ **Dita na reunião:** vem do diretor.
- ⚠️ **Assumida:** valor ou critério que eu propus para o protótipo funcionar. Deve ser validado com o diretor e é configurável na tela de regras.
- ❓ **Pendente:** o diretor ainda não definiu. O protótipo usa um valor provisório e mostra um aviso.

---

## 1. Dados de entrada (datasets)

| Dataset | Campos mínimos | Uso |
|---|---|---|
| `itens` | `cod`, `descricao`, `segmento`, `curva`, `especial` (S/N), `suspenso` (S/N), `pai_cod` (opcional), `min_atual`, `max_atual` (opcionais) | cadastro e parâmetro hoje em vigor |
| `vendas` | `data`, `cod`, `cliente`, `qtd` | histórico de vendas 2024, 2025 e 2026 |
| `estoque` | `cod`, `fisico`, `reservado`, `op_aberta` | posição de estoque |
| `producao` | `data`, `setor`, `kg`, `meta_kg` | produção diária por setor |

Segmentos citados: mola plana, mola convencional, mola parabólica, mola helicoidal, grampo, fundido.
Curvas citadas: A, A−, B+, B, B−, C+, C, C− (7 a 8 faixas).

---

## 2. Cálculo do parâmetro (mínimo e máximo)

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

## 3. Estoque e ordem de produção (OP)

**RE-01 · Estoque virtual ✅**
`virtual = físico − reservado`. Reservado é o que já foi vendido e ainda não saiu. `virtual_projetado = virtual + op_aberta`.

**RE-02 · Gatilho e sugestão de OP ✅**
Se `virtual_projetado < mín` e o item tem parâmetro > 0, sugerir OP de `máx − virtual_projetado`.

**RE-03 · Limite de OP ✅/⚠️**
`limite_op = (máx − virtual) × (1 + tolerância)`, com tolerância de 20% (o diretor citou 10 a 20%). Se `op_aberta > limite_op`, é **OP extra**: exige justificativa de quem tem a senha master.

**RE-04 · Estoque físico zerado ✅**
Se o item tem parâmetro > 0 e `físico = 0`, é falha da rotina de parâmetro. "O ideal é nunca zerar fisicamente."

---

## 4. Excedente

**RX-01 · Excedente ✅**
`excedente = máx(0 ; virtual − máx)`. Usar sempre o virtual, não o físico. Exemplo: máx 100, físico 200, reservado 20 dá virtual 180 e excedente 80.

**RX-02 · Cobertura em meses ✅/⚠️**
`cobertura = máx(virtual ; 0) ÷ (ref ÷ 12)`. Limite de atenção por grupo de curva: A = 3 meses, B = 6 meses, C = 12 meses (⚠️ confirmar). Acima do limite, o item entra na lista de excedente. Em curva C, acima de 36 meses a recomendação é liquidar. O diretor sugeriu revisar a cada 3 meses.

**RX-03 · Estoque sem parâmetro ✅**
Se `máx = 0` ou o item está sem parâmetro e `virtual > 0`, todo o virtual é excedente (item candidato a inativar ou vender).

**RX-04 · Origem do excedente ⚠️**
Se o item tem exceção de venda removida (RP-05) e `virtual > máx`, informar na linha: "estoque provavelmente gerado por venda atípica de [cliente] em [ano]".

---

## 5. Alertas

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

## 6. Pendências para fechar com o diretor

1. Limiar da faixa de **200 a 500 peças** (RP-05) e se o corte vale por cliente no ano, como assumi.
2. **Tabela completa de curvas** (fator mín e máx das 7 ou 8 faixas) e se B+ 0,09 e 0,40 vale também para as demais.
3. Fator de recuperação por segmento e qual segmento usa média 25–26.
4. Limites de cobertura por curva e a regra de "torrar" excedente.
5. Destinatários reais, prazos e escalonamento dos alertas.
6. Vínculo **Pai e Filho** no Totvs.
7. Cálculo de gavetas (fase 2): ele citou máx 200 com 25 por gaveta e falou em 9 gavetas, mas a conta dá 8 (`⌈máx ÷ qtd_por_gaveta⌉`).
