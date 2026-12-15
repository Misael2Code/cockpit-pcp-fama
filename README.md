# Cockpit PCP — Protótipo de Parâmetros de Estoque e Alertas

Protótipo web sem backend e sem build para apresentação à diretoria do PCP (fábrica de molas e peças de aço). Calcula parâmetros mínimo/máximo removendo compras atípicas (método IQR + limiar por faixa de volume), exibe estoque virtual/excedente/sugestão de OP e gera alertas com pré-visualização de e-mail e WhatsApp.

## Como abrir

1. Abra o arquivo [index.html](index.html) diretamente no navegador (duplo clique, via `file://`) — **não precisa de servidor nem de instalação**.
2. O sistema inicia automaticamente com dados fictícios de exemplo (data de referência: **14/12/2026**).
3. Para testar os cards de pendência durante a apresentação, clique em **Modo demonstração** no rodapé da barra lateral e marque/desmarque os datasets ou colunas que deseja simular como ausentes.

## Como rodar os testes de aceitação

Requer apenas Node.js instalado (sem dependências externas):

```bash
node tests/engine.test.js
```

## Estrutura do projeto

- `index.html` — página única com scripts clássicos (sem ES modules) e SheetJS (`0.18.5`) via CDN.
- `css/app.css` — layout responsivo, tema claro e modo escuro opcional.
- `js/config.js` — configuração padrão das regras (com legenda ✅ dito pelo diretor, ⚠️ assumido, ❓ pendente) e persistência em `localStorage`.
- `data/mock.js` — gerador determinístico dos dados fictícios da seção 7.
- `js/engine.js` — motor puro de cálculo (`RP-01` a `RP-11`, `RE-01` a `RE-04`, `RX-01` a `RX-04`, `A1` a `A7`), independente de DOM e compatível com Node e navegador.
- `js/requirements.js` — registro declarativo de requisitos por cálculo e geração dos cards de pendência.
- `js/datasources.js` — adaptadores `MockSource`, `FileSource` (`.xlsx`/`.csv`) e `TotvsSource` (stub REST).
- `js/alerts.js` — gerador de alertas, templates e interface simulada de envio/escalonamento (`EnviadorSimulado`).
- `js/ui/*.js` — telas do sistema (`cockpit.js`, `parametros.js`, `excecoes.js`, `estoque.js`, `alertas.js`, `dados.js`, `regras.js`) e auxiliares (`helpers.js`).
- `js/app.js` — controlador de navegação, estado e recálculo imediato.
- `tests/engine.test.js` — suíte de testes de aceitação sem framework.

## Como importar planilhas (.xlsx e .csv)

1. Acesse a tela **Dados** (ou clique em **Importar planilha** em qualquer card de pendência).
2. Caso não tenha uma planilha pronta, clique em **Baixar modelo** para gerar um arquivo `.xlsx` (ou `.csv` se estiver offline) com os cabeçalhos esperados e 3 linhas de exemplo.
3. Ao selecionar seu arquivo:
   - Os cabeçalhos são reconhecidos sem diferenciar maiúsculas, minúsculas ou acentos, aceitando sinônimos comuns (`codigo`/`cod`/`código`, `quantidade`/`qtd`, etc.).
   - Você pode ajustar o mapeamento das colunas e revisar a pré-visualização das 10 primeiras linhas antes de confirmar.
   - Erros de tipo ou campos vazios são exibidos por linha em linguagem simples (ex.: *"Linha 12: quantidade não é um número"*).
   - Se a CDN do SheetJS estiver inacessível, arquivos `.csv` continuam funcionando pelo parser nativo em JavaScript.

## Como conectar ao Totvs (contrato esperado)

O navegador não consegue se conectar diretamente a um banco de dados SQL/Oracle. Quando houver integração real com o ERP Totvs (Protheus/Datasul), ela deve passar por uma API REST (do próprio Totvs ou uma pequena API intermediária).

O adaptador `TotvsSource` em `js/datasources.js` é o ponto de troca e espera:

- **Requisição:** `GET {baseUrl}/pcp/{dataset}` (onde `{dataset}` é `itens`, `vendas`, `estoque` ou `producao`), com header opcional `Authorization: Bearer {token}`.
- **Resposta JSON esperada:** um array de objetos ou `{ "linhas": [...], "atualizadoEm": "2026-12-14T08:00:00Z" }` usando os mesmos campos das planilhas:
  - `itens`: `cod`, `descricao`, `segmento`, `curva`, `especial` (`S`/`N`), `suspenso` (`S`/`N`), `pai_cod`, `min_atual`, `max_atual`
  - `vendas`: `data`, `cod`, `cliente`, `qtd`
  - `estoque`: `cod`, `fisico`, `reservado`, `op_aberta`
  - `producao`: `data`, `setor`, `kg`, `meta_kg`

Sem URL configurada, o adaptador informa *"Totvs não configurado"* com segurança e nunca quebra as telas.

## Sobre o envio real de e-mail e WhatsApp

Neste protótipo, nenhum e-mail ou mensagem de WhatsApp é enviado de verdade. O módulo `js/alerts.js` define a interface `enviar(canal, destinatario, mensagem)` implementada por `EnviadorSimulado`, que apenas registra o histórico na tela.

Em produção, o WhatsApp oficial deverá sair do número da empresa por meio de um provedor oficial (**API do WhatsApp Business / Meta Cloud API** ou integrador homologado), o que exige um backend para guardar credenciais, gerenciar webhooks de resposta e utilizar modelos de mensagem pré-aprovados.

## O que ficou simplificado e o que depende de decisão do diretor (Leandro)

### Simplificações do protótipo
- Sem backend, login/autenticação ou banco de dados (os dados importados, decisões manuais de exceção e regras editadas ficam salvos apenas no `localStorage` do navegador).
- Envio e resposta de alertas simulados localmente, com relógio avançável manualmente na tela **Alertas**.
- Cálculo de locação e gavetas deixado para a **fase 2**, conforme escopo.

### Pendências para validar com o diretor
1. **Limiar da faixa de 200 a 500 peças (RP-05):** atualmente com valor provisório de **50 peças** (`❓`) e corte aplicado por cliente no ano.
2. **Tabela completa de curvas (RP-08):** apenas `B+` (`0,09` / `0,40`) veio da reunião; `A`, `B` e `C` usam fatores ilustrativos (`⚠️`) e `A−`, `B−`, `C+`, `C−` usam valores provisórios (`❓`).
3. **Fator de recuperação e método por segmento (RP-07):** confirmar quais outros segmentos (além de *Mola plana* com `1,10` e *Mola helicoidal* com `média 25–26`) têm regras específicas.
4. **Limites de cobertura por curva (RX-02) e liquidação:** confirmar limites (`A = 3m`, `B = 6m`, `C = 12m`) e regra acima de 36 meses para liquidação.
5. **Destinatários reais, canais, prazos e escalonamento dos alertas (A1–A7).**
6. **Vínculo Pai e Filho no Totvs (RP-02):** definir como esse relacionamento será extraído do ERP.
7. **Cálculo de gavetas (fase 2):** alinhar a regra exata de arredondamento (ex.: `⌈200 ÷ 25⌉ = 8` vs `9` citado na reunião).
