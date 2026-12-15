(function (root) {
  'use strict';

  var STORAGE_CHECKLIST_KEY = 'cockpit_pcp_checklist_v1';

  var ATIVIDADES_ORIGEM = [
    {
      grupo: '1. Mapeamento do Fluxo Operacional e Regras de Negócio',
      itens: [
        {
          id: 'A1-PAI-FILHO',
          titulo: 'Vínculo "Pai e Filho" (Estrutura de Produtos)',
          statusPrototipo: 'entregue',
          resumoEntrega: 'Regra RP-02 implementada no motor (engine.js): vendas dos códigos filhos são somadas no código pai. Exibe card de aviso se a coluna pai_cod faltar. Pendente extração no Totvs.'
        },
        {
          id: 'A1-VIRTUAL',
          titulo: 'Estoque Virtual vs. Estoque Físico (Virtual = Físico − Reservado)',
          statusPrototipo: 'entregue',
          resumoEntrega: 'Regras RE-01 e RE-02 entregues: virtual, virtual projetado (+ OP aberta) e gatilho de OP comparando projetado vs mínimo.'
        },
        {
          id: 'A1-OUTLIERS',
          titulo: 'Regras de Exceção e Descarte (Concentração de Clientes)',
          statusPrototipo: 'entregue',
          resumoEntrega: 'Regras RP-04 e RP-05 entregues: cliente único (n=1), faixas por volume (Sinal A) + IQR Excel (Sinal B) e revisão humana sobrepondo a regra.'
        },
        {
          id: 'A1-TENDENCIA',
          titulo: 'Análise de Tendência (2024–2026) e Fator de Correção',
          statusPrototipo: 'entregue',
          resumoEntrega: 'Regras RP-01, RP-06 e RP-07 entregues: 3 anos com evolução visual, método por segmento (padrão ou média 25–26) e fator de recuperação (ex.: +10% em Plana).'
        },
        {
          id: 'A1-SEGMENTOS',
          titulo: 'Regra por Segmento (Convencional, Parabólica, Grampo, Fundido, DF)',
          statusPrototipo: 'parcial',
          resumoEntrega: 'Convencional, Plana e Helicoidal calibrados; Parabólica, Grampo e Fundido estão configuráveis com valores provisórios (❓). Segmento DF pode ser adicionado na config se necessário.'
        },
        {
          id: 'A1-CICLO-ABC',
          titulo: 'Ciclo de Produção, Setup, Lote Econômico e Curva ABC (0/0 em C−)',
          statusPrototipo: 'parcial',
          resumoEntrega: 'Regra 0/0 em curva C com média < 10 (RP-09) e fatores/coberturas (A 3m, B 6m, C 12m) entregues. Não calcula lote econômico automático nem lead time (5–10 d.u. / 15–20 d.c.).'
        },
        {
          id: 'A1-GAVETAS',
          titulo: 'Lógica de Locação Física (Gavetas e Prateleiras Coringas K e F)',
          statusPrototipo: 'fase2',
          resumoEntrega: 'Marcado fora de escopo da v0.1 (Fase 2). Regra ⌈máx ÷ qtd_por_gaveta⌉ pendente de alinhamento com o diretor.'
        }
      ]
    },
    {
      grupo: '2. Protótipo da IA de Análise de Parâmetros e Alertas',
      itens: [
        {
          id: 'A2-UI-APP',
          titulo: 'Interface Didática ("Estilo Aplicativo", ícones claros)',
          statusPrototipo: 'entregue',
          resumoEntrega: '7 telas diretas com barra lateral visual, tema claro/escuro e painel explicativo "Como chegamos nesse número".'
        },
        {
          id: 'A2-PROPRIEDADE',
          titulo: 'Propriedade e Custo Zero (ativo interno sem mensalidade)',
          statusPrototipo: 'entregue',
          resumoEntrega: '100% HTML/CSS/JS puro rodando via file:// sem backend ou dependência paga.'
        },
        {
          id: 'A2-INGESTAO',
          titulo: 'Fluxo Input: Ingestão de Planilhas e Adaptador Totvs',
          statusPrototipo: 'entregue',
          resumoEntrega: 'Importador .xlsx/.csv com mapeamento de sinônimos, pré-visualização, validação por linha, cards de pendência e stub TotvsSource.'
        },
        {
          id: 'A2-ANALISE',
          titulo: 'Análise Cruzada (Parâmetro inteiro + Mín/Máx por curva)',
          statusPrototipo: 'parcial',
          resumoEntrega: 'Parâmetro inteiro base e Mín/Máx por curva calculados e auditáveis; cálculo de quantidade de gavetas fica para a Fase 2.'
        },
        {
          id: 'A2-EXCEDENTES',
          titulo: 'Auditoria de Excedentes (itens parados e ação para Comercial)',
          statusPrototipo: 'parcial',
          resumoEntrega: 'Calcula excedente, cobertura, indicação de liquidar (>36m em C) e origem atípica (RX-04). Não possui filtro de prateleiras K/F/SM nem lista completa de compradores anteriores.'
        },
        {
          id: 'A2-CALIBRACAO',
          titulo: 'Validação e Calibração antes do ERP',
          statusPrototipo: 'parcial',
          resumoEntrega: 'Revisão manual de exceções e ajuste imediato de regras em tela. Ainda não gera amostragem aleatória nem exporta arquivo de carga para ERP.'
        }
      ]
    },
    {
      grupo: '3. Fluxo de Alertas Automáticos (E-mail / WhatsApp)',
      itens: [
        {
          id: 'A3-PROD-META',
          titulo: 'Fábrica/PCP: Produção diária abaixo da meta por setor',
          statusPrototipo: 'entregue',
          resumoEntrega: 'Alerta A7 implementado: compara produção de ontem vs 80% da meta por setor com gráfico dos últimos 7 dias.'
        },
        {
          id: 'A3-OP-EXTRA',
          titulo: 'Fábrica/PCP: OP Extra acima do limite (e prazo de 20 dias)',
          statusPrototipo: 'parcial',
          resumoEntrega: 'Alerta A3 (OP aberta > limite com tolerância de 20%) entregue. Prazo de 20 dias de OP não implementado por não haver data de abertura da OP no dataset de estoque.'
        },
        {
          id: 'A3-FISICO-ZERO',
          titulo: 'Fábrica/PCP: Estoque Físico zerado com parâmetro ativo',
          statusPrototipo: 'entregue',
          resumoEntrega: 'Alerta A1 (crítico) implementado pela regra RE-04.'
        },
        {
          id: 'A3-QUEDA-CLIENTE',
          titulo: 'Comercial: Queda abrupta / cliente recorrente parou de pedir (ex.: Morumbi)',
          statusPrototipo: 'fase2',
          resumoEntrega: 'Não será entregue nesta v0.1: exige análise de recência/frequência por cliente entre pedidos.'
        },
        {
          id: 'A3-AUMENTO-ATIPICO',
          titulo: 'Comercial: Aumento atípico de pedidos em um item',
          statusPrototipo: 'entregue',
          resumoEntrega: 'Alerta A5 detecta compras atípicas nos anos de 2025 e 2026 via RP-05.'
        },
        {
          id: 'A3-PRAT-KF',
          titulo: 'Estoque/Expedição: Entrada de itens nas prateleiras coringas K ou F',
          statusPrototipo: 'fase2',
          resumoEntrega: 'Não será entregue nesta v0.1 (depende do módulo de endereçamento/gavetas da Fase 2).'
        },
        {
          id: 'A3-FINANCEIRO',
          titulo: 'Financeiro/Inadimplência: Novos devedores e cobrança',
          statusPrototipo: 'fase2',
          resumoEntrega: 'Não será entregue nesta v0.1 (não há base financeira integrada ao escopo atual).'
        },
        {
          id: 'A3-SLA',
          titulo: 'Dinâmica de Cobrança, Justificativa Obrigatória, SLA e Escalonamento',
          statusPrototipo: 'parcial',
          resumoEntrega: 'Simulado na tela Alertas: templates WhatsApp/E-mail, envio simulado, resposta obrigatória, relógio de SLA e escalonamento para superior ao vencer. Disparo real exige backend + WhatsApp Business API.'
        }
      ]
    }
  ];

  function carregarEstadoChecklist() {
    var base = {};
    // Pré-marca como checados automaticamente na primeira abertura apenas os itens já 100% entregues?
    // Melhor deixar todos desmarcados para o usuário controlar manualmente sua conferência!
    if (typeof localStorage === 'undefined') return base;
    try {
      var raw = localStorage.getItem(STORAGE_CHECKLIST_KEY);
      return raw ? JSON.parse(raw) : base;
    } catch (e) {
      return base;
    }
  }

  function salvarEstadoChecklist(st) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_CHECKLIST_KEY, JSON.stringify(st));
    } catch (e) {}
  }

  function obterStatusEfetivo(it, reg) {
    if (it.statusPrototipo === 'entregue') return 'entregue';
    if (reg && reg.feito) return 'entregue_manual';
    return it.statusPrototipo;
  }

  function badgeEntrega(statusEfetivo, statusOriginal) {
    if (statusEfetivo === 'entregue') {
      return '<span class="badge badge-ok">Entregue no cockpit</span>';
    }
    if (statusEfetivo === 'entregue_manual') {
      var origLabel = statusOriginal === 'parcial' ? 'Parcial / Simulado' : 'Fase 2 / Não entregue';
      return '<span class="badge badge-ok" title="Originalmente: ' + origLabel + ' — marcado como entregue">Entregue</span>';
    }
    if (statusEfetivo === 'parcial') return '<span class="badge badge-warn">Parcial / Simulado</span>';
    return '<span class="badge badge-muted">Fase 2 / Não entregue</span>';
  }

  function exportarMarkdown(estado) {
    var linhas = ['# Checklist de Entregas — Cockpit PCP\n'];
    ATIVIDADES_ORIGEM.forEach(function (g) {
      linhas.push('## ' + g.grupo + '\n');
      g.itens.forEach(function (it) {
        var reg = estado[it.id] || {};
        var flag = reg.feito ? '[x]' : '[ ]';
        var stEf = obterStatusEfetivo(it, reg);
        var stTxt = (stEf === 'entregue' || stEf === 'entregue_manual')
          ? 'Entregue'
          : (stEf === 'parcial' ? 'Parcial/Simulado' : 'Fase 2 / Não entregue');
        linhas.push('- ' + flag + ' **' + it.titulo + '** _(' + stTxt + ')_');
        linhas.push('  - Protótipo: ' + it.resumoEntrega);
        if (reg.comentario && reg.comentario.trim()) {
          linhas.push('  - Comentário: ' + reg.comentario.trim());
        }
      });
      linhas.push('');
    });
    var blob = new Blob([linhas.join('\n')], { type: 'text/markdown;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'checklist_entregas_pcp.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function renderizar(container) {
    var H = root.PCPUIHelpers;
    var estado = carregarEstadoChecklist();

    var totalItens = 0;
    var marcados = 0;
    var entregues = 0;
    var parciais = 0;
    var fase2 = 0;

    ATIVIDADES_ORIGEM.forEach(function (g) {
      g.itens.forEach(function (it) {
        var reg = estado[it.id] || {};
        var stEf = obterStatusEfetivo(it, reg);
        totalItens += 1;
        if (reg.feito) marcados += 1;
        if (stEf === 'entregue' || stEf === 'entregue_manual') entregues += 1;
        else if (stEf === 'parcial') parciais += 1;
        else fase2 += 1;
      });
    });

    var pctMarcados = totalItens > 0 ? Math.round((marcados / totalItens) * 100) : 0;

    var html =
      '<div class="card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h2>Meu Controle de Entregas (3 Atividades)</h2>' +
            '<div class="small muted">Itens já prontos vêm automaticamente como entregues. Ao marcar um item parcial ou não entregue, a situação muda dinamicamente para <strong>Entregue</strong> (e volta ao desmarcar).</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-sm btn-primary" id="chk-marcar-entregues">Marcar itens entregues</button>' +
            '<button type="button" class="btn btn-sm btn-secondary" id="chk-exportar">Exportar Markdown</button>' +
            '<button type="button" class="btn btn-sm btn-secondary" id="chk-limpar">Limpar flags</button>' +
          '</div>' +
        '</div>' +
        '<div class="card-body">' +
          '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">' +
            '<span><strong>Conferidos: ' + marcados + ' / ' + totalItens + ' (' + pctMarcados + '%)</strong></span>' +
            '<span class="badge badge-ok">' + entregues + ' entregue(s)</span>' +
            '<span class="badge badge-warn">' + parciais + ' parcial(is) / simulado(s)</span>' +
            '<span class="badge badge-muted">' + fase2 + ' fase 2 / não entregue(s)</span>' +
          '</div>' +
          '<div class="gauge-track"><div class="gauge-fill" style="width:' + pctMarcados + '%;background:var(--primary);"></div></div>' +
        '</div>' +
      '</div>';

    ATIVIDADES_ORIGEM.forEach(function (grupo) {
      var rows = grupo.itens.map(function (it) {
        var reg = estado[it.id] || { feito: false, comentario: '' };
        var stEf = obterStatusEfetivo(it, reg);
        return (
          '<tr>' +
            '<td style="width:44px;text-align:center;">' +
              '<input type="checkbox" data-chk-flag="' + H.esc(it.id) + '"' + (reg.feito ? ' checked' : '') + ' style="width:18px;height:18px;cursor:pointer;" aria-label="Marcar ' + H.esc(it.titulo) + '" />' +
            '</td>' +
            '<td>' +
              '<strong>' + H.esc(it.titulo) + '</strong>' +
              '<div class="small muted" style="margin-top:3px;">' + H.esc(it.resumoEntrega) + '</div>' +
            '</td>' +
            '<td style="width:180px;">' + badgeEntrega(stEf, it.statusPrototipo) + '</td>' +
            '<td style="min-width:250px;">' +
              '<textarea rows="2" placeholder="Seu comentário ou pendência..." data-chk-obs="' + H.esc(it.id) + '" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--border);background:var(--surface);color:var(--text);font-family:inherit;font-size:12px;">' + H.esc(reg.comentario || '') + '</textarea>' +
            '</td>' +
          '</tr>'
        );
      }).join('');

      html +=
        '<div class="card">' +
          '<div class="card-header"><h3>' + H.esc(grupo.grupo) + '</h3></div>' +
          '<div class="table-wrap">' +
            '<table class="data-table">' +
              '<thead><tr><th>Flag</th><th>Item solicitado</th><th>Situação no Cockpit</th><th>Comentário</th></tr></thead>' +
              '<tbody>' + rows + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>';
    });

    container.innerHTML = html;

    container.querySelectorAll('[data-chk-flag]').forEach(function (chk) {
      chk.addEventListener('change', function () {
        var id = chk.getAttribute('data-chk-flag');
        estado[id] = estado[id] || { feito: false, comentario: '' };
        estado[id].feito = chk.checked;
        salvarEstadoChecklist(estado);
        renderizar(container);
      });
    });

    container.querySelectorAll('[data-chk-obs]').forEach(function (ta) {
      ta.addEventListener('change', function () {
        var id = ta.getAttribute('data-chk-obs');
        estado[id] = estado[id] || { feito: false, comentario: '' };
        estado[id].comentario = ta.value;
        salvarEstadoChecklist(estado);
        H.toast('Comentário salvo.');
      });
    });

    container.querySelector('#chk-marcar-entregues').addEventListener('click', function () {
      ATIVIDADES_ORIGEM.forEach(function (g) {
        g.itens.forEach(function (it) {
          if (it.statusPrototipo === 'entregue') {
            estado[it.id] = estado[it.id] || { feito: false, comentario: '' };
            estado[it.id].feito = true;
          }
        });
      });
      salvarEstadoChecklist(estado);
      H.toast('Itens entregues marcados no checklist.');
      renderizar(container);
    });

    container.querySelector('#chk-exportar').addEventListener('click', function () {
      exportarMarkdown(estado);
      H.toast('Checklist exportado em Markdown.');
    });

    container.querySelector('#chk-limpar').addEventListener('click', function () {
      ATIVIDADES_ORIGEM.forEach(function (g) {
        g.itens.forEach(function (it) {
          if (estado[it.id]) estado[it.id].feito = false;
        });
      });
      salvarEstadoChecklist(estado);
      renderizar(container);
    });
  }

  root.PCPUIScreens = root.PCPUIScreens || {};
  root.PCPUIScreens.checklist = renderizar;
}(typeof window !== 'undefined' ? window : this));
