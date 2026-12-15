# Checklist de Controle das Entregas — Cockpit PCP

Marque `[x]` conforme validar/executar cada atividade e registre comentários na linha abaixo de cada item.
*(Você também pode controlar estes flags diretamente dentro do protótipo clicando em **Checklist (3 entregas)** no rodapé da barra lateral, com salvamento automático e exportação para Markdown.)*

---

## 1. Mapeamento do Fluxo Operacional e Regras de Negócio

- [ ] **Vínculo "Pai e Filho" (Estrutura de Produtos)** — *Entregue no motor (`RP-02`)*
  - Protótipo: soma vendas dos filhos no código pai; avisa se `pai_cod` faltar. Pendente extração do Totvs.
  - Comentário: 
- [ ] **Estoque Virtual vs. Estoque Físico (`Virtual = Físico − Reservado`)** — *Entregue (`RE-01`, `RE-02`)*
  - Protótipo: calcula `virtual` e `virtual_projetado` (+ OP aberta) para disparar sugestão de OP.
  - Comentário: 
- [ ] **Regras de Exceção e Descarte (Concentração de Clientes)** — *Entregue (`RP-04`, `RP-05`)*
  - Protótipo: cliente único (`n=1`), Sinal A por faixa + Sinal B (IQR) para `n >= 5`, revisão humana prevalecendo sobre a regra.
  - Comentário: 
- [ ] **Análise de Tendência (2024–2026) e Fator de Correção** — *Entregue (`RP-01`, `RP-06`, `RP-07`)*
  - Protótipo: evolução 3 anos com setas/mini-gráfico, método por segmento e fator de recuperação (ex.: `+10%` em Plana).
  - Comentário: 
- [ ] **Regra por Segmento (Convencional, Parabólica, Grampo, Fundido, DF)** — *Parcial*
  - Protótipo: Convencional, Plana e Helicoidal calibrados; Parabólica, Grampo e Fundido em valores provisórios (`❓`). Segmento DF pode ser adicionado em `js/config.js`.
  - Comentário: 
- [ ] **Ciclo de Produção, Setup, Lote Econômico e Curva ABC (`0/0` em C−)** — *Parcial*
  - Protótipo: regra `0/0` para Curva C com média `< 10` (`RP-09`) e fatores/coberturas (`A 3m`, `B 6m`, `C 12m`). Não calcula lote econômico automático nem lead time (`5–10` d.u. / `15–20` d.c.).
  - Comentário: 
- [ ] **Lógica de Locação Física (Gavetas e Prateleiras Coringas K e F)** — *Fase 2 (Não será entregue na v0.1)*
  - Protótipo: fora de escopo da v0.1; regra `⌈máx ÷ qtd_por_gaveta⌉` aguarda definição com o diretor.
  - Comentário: 

---

## 2. Protótipo da IA de Análise de Parâmetros e Alertas

- [ ] **Interface Didática ("Estilo Aplicativo", ícones claros)** — *Entregue*
  - Protótipo: navegação lateral simples, gráficos de evolução/cobertura/meta, tema claro/escuro e painel *"Como chegamos nesse número"*.
  - Comentário: 
- [ ] **Propriedade e Custo Zero (ativo interno sem mensalidade)** — *Entregue*
  - Protótipo: HTML/CSS/JS puro rodando direto via `file://` sem servidor ou mensalidade.
  - Comentário: 
- [ ] **Fluxo Input: Ingestão de Planilhas e Adaptador Totvs** — *Entregue*
  - Protótipo: importação `.xlsx`/`.csv` com sinônimos, pré-visualização, validação por linha, cards de pendência e stub `TotvsSource`.
  - Comentário: 
- [ ] **Análise Cruzada (Parâmetro inteiro + Mín/Máx por curva)** — *Parcial*
  - Protótipo: calcula o **Parâmetro** inteiro base e deriva **Mín/Máx** pelos fatores da curva; cálculo de **Gavetas** fica para a Fase 2.
  - Comentário: 
- [ ] **Auditoria de Excedentes (itens parados e ação para Comercial)** — *Parcial (`RX-01` a `RX-04`)*
  - Protótipo: calcula excedente, cobertura, indicação de liquidar (`> 36m` em C) e origem atípica (`RX-04`). Não tem filtro por prateleira `K/F/SM` nem lista de todos os compradores anteriores.
  - Comentário: 
- [ ] **Validação e Calibração antes do ERP** — *Parcial*
  - Protótipo: revisão manual em Exceções e recálculo imediato em Regras; falta amostragem aleatória e exportação de carga para o ERP.
  - Comentário: 

---

## 3. Fluxo de Alertas Automáticos (E-mail / WhatsApp)

- [ ] **Fábrica/PCP: Produção diária abaixo da meta por setor** — *Entregue (`A7`)*
  - Protótipo: alerta quando ontem fica abaixo de `80%` da meta, com barra de atingimento e gráfico de 7 dias no Cockpit.
  - Comentário: 
- [ ] **Fábrica/PCP: OP Extra acima do limite (e prazo de 20 dias)** — *Parcial (`A3`)*
  - Protótipo: alerta de OP Extra (`> 20%` acima da necessidade) entregue. Prazo de 20 dias de OP não implementado por não haver data de abertura da OP no dataset.
  - Comentário: 
- [ ] **Fábrica/PCP: Estoque Físico zerado com parâmetro ativo** — *Entregue (`A1`)*
  - Protótipo: alerta crítico diário (`RE-04`).
  - Comentário: 
- [ ] **Comercial: Queda abrupta / cliente recorrente parou de pedir (ex.: Morumbi)** — *Fase 2 (Não será entregue na v0.1)*
  - Protótipo: exige análise de recência/frequência por cliente entre pedidos.
  - Comentário: 
- [ ] **Comercial: Aumento atípico de pedidos em um item** — *Entregue (`A5`)*
  - Protótipo: alerta quando há compra atípica em 2025/2026 (`RP-05`).
  - Comentário: 
- [ ] **Estoque/Expedição: Entrada de itens nas prateleiras coringas K ou F** — *Fase 2 (Não será entregue na v0.1)*
  - Protótipo: depende de endereçamento/locação (Fase 2).
  - Comentário: 
- [ ] **Financeiro/Inadimplência: Novos devedores e cobrança** — *Fase 2 (Não será entregue na v0.1)*
  - Protótipo: sem dataset financeiro nesta fase.
  - Comentário: 
- [ ] **Dinâmica de Cobrança, Justificativa Obrigatória, SLA e Escalonamento** — *Simulado (`alerts.js`)*
  - Protótipo: pré-visualização WhatsApp/E-mail, envio/resposta simulados, relógio de SLA e escalonamento automático ao vencer. Disparo real requer backend + API oficial WhatsApp Business.
  - Comentário: 
