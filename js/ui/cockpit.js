(function (root) {
  'use strict';

  function renderizar(container, state) {
    var H = root.PCPUIHelpers;
    var res = state.resultado || {};
    var itens = res.itens || [];
    var alertas = state.alertas || [];
    var pendencias = state.pendencias ? state.pendencias.pendencias : [];

    var qtdDesatualizados = itens.filter(function (i) { return i.desatualizado; }).length;
    var qtdExcecoes = (res.excecoes || []).filter(function (e) { return e.descartada; }).length;
    var qtdSuspeitas = (res.excecoes || []).filter(function (e) { return !e.descartada && e.classificacaoRegra === 'Suspeita'; }).length;
    var qtdExcedente = itens.filter(function (i) { return (i.excedente || 0) > 0; }).length;
    var alertasAbertos = alertas.filter(function (a) { return a.situacao !== 'respondido'; });

    var html =
      '<div class="kpi-grid">' +
        '<div class="kpi-card kpi-warn" data-nav="parametros">' +
          '<span class="kpi-label">Parâmetros desatualizados</span>' +
          '<span class="kpi-value">' + qtdDesatualizados + '</span>' +
          '<span class="kpi-sub">de ' + itens.length + ' itens analisados (&gt; ' + Math.round((state.config.limiteDivergenciaPct || 0.25) * 100) + '% divergência)</span>' +
        '</div>' +
        '<div class="kpi-card kpi-info" data-nav="excecoes">' +
          '<span class="kpi-label">Exceções de venda</span>' +
          '<span class="kpi-value">' + qtdExcecoes + '</span>' +
          '<span class="kpi-sub">' + qtdSuspeitas + ' suspeita(s) para revisão</span>' +
        '</div>' +
        '<div class="kpi-card kpi-warn" data-nav="estoque">' +
          '<span class="kpi-label">Itens com excedente</span>' +
          '<span class="kpi-value">' + qtdExcedente + '</span>' +
          '<span class="kpi-sub">virtual acima do máximo ou sem giro</span>' +
        '</div>' +
        '<div class="kpi-card kpi-danger" data-nav="alertas">' +
          '<span class="kpi-label">Alertas abertos</span>' +
          '<span class="kpi-value">' + alertasAbertos.length + '</span>' +
          '<span class="kpi-sub">' + alertas.filter(function (a) { return a.severidade === 'crítica' && a.situacao !== 'respondido'; }).length + ' crítico(s) · ' + alertas.length + ' no total</span>' +
        '</div>' +
      '</div>';

    if (pendencias.length > 0) {
      html += H.renderPendenciaCards(pendencias, 'Pendências de integração detectadas');
    }

    // Top 5 alertas mais graves
    var top5 = alertasAbertos.slice(0, 5);
    var top5Html = top5.map(function (a) {
      return (
        '<tr>' +
          '<td>' + H.badgeSeveridade(a.severidade) + '</td>' +
          '<td><strong>' + H.esc(a.regra) + '</strong></td>' +
          '<td><strong>' + H.esc(a.item) + '</strong><div class="small muted">' + H.esc(a.descricao) + '</div></td>' +
          '<td><div>' + H.esc(a.resumo) + '</div><div class="small muted">' + H.esc(a.detalhe) + '</div></td>' +
          '<td>' + H.esc(a.destinatario.papel) + '</td>' +
          '<td>' + H.badgeSituacaoAlerta(a.situacao) + '</td>' +
          '<td><button type="button" class="btn btn-sm btn-secondary" data-cockpit-al="' + H.esc(a.id) + '">Ver mensagem</button></td>' +
        '</tr>'
      );
    }).join('');

    html +=
      '<div class="card">' +
        '<div class="card-header">' +
          '<div><h2>5 alertas mais graves</h2><div class="small muted">Ordenados por severidade (crítica → alta → média).</div></div>' +
          '<button type="button" class="btn btn-sm btn-primary" data-nav="alertas">Abrir todos os alertas</button>' +
        '</div>' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr><th>Severidade</th><th>Regra</th><th>Item</th><th>Motivo</th><th>Responsável</th><th>Situação</th><th>Ação</th></tr></thead>' +
            '<tbody>' + (top5Html || '<tr><td colspan="7" class="muted">Nenhum alerta aberto no momento.</td></tr>') + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    // Resumo rápido de produção de ontem (A7) com barra de atingimento + gráfico 7 dias
    var prod = res.producao || { setores: [] };
    if (prod.setores && prod.setores.length > 0) {
      var minMetaPct = (state.config && state.config.producaoMetaMinPct) || 0.80;
      var prodCards = prod.setores.map(function (s) {
        var pct = Math.round(s.atingimento * 100);
        var cls = s.abaixoMeta ? 'badge-danger' : 'badge-ok';
        var seta = s.abaixoMeta ? '▼' : (pct >= 100 ? '▲' : '●');
        var corBarra = s.abaixoMeta ? 'var(--danger)' : (pct >= 100 ? 'var(--ok)' : '#d97706');
        var fillW = Math.min(100, Math.round((s.atingimento / 1.1) * 100));
        var markerW = Math.round((minMetaPct / 1.1) * 100);

        return (
          '<div class="step-box" style="margin:0;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
              '<strong>' + H.esc(s.setor) + '</strong>' +
              '<span class="badge ' + cls + '">' + seta + ' ' + pct + '% da meta</span>' +
            '</div>' +
            '<div class="prod-chart-row">' +
              '<div style="flex:1;">' +
                '<div class="small muted" style="margin-bottom:4px;">Ontem: <strong>' + H.fmtInt(s.kg) + ' kg</strong> / ' + H.fmtInt(s.meta_kg) + ' kg</div>' +
                '<div class="gauge-track" title="Linha preta = mínimo aceitável (' + Math.round(minMetaPct * 100) + '%)">' +
                  '<div class="gauge-fill" style="width:' + fillW + '%;background:' + corBarra + ';"></div>' +
                  '<div class="gauge-marker" style="left:' + markerW + '%;"></div>' +
                '</div>' +
              '</div>' +
              '<div>' + H.svgSparklineProducao7Dias(s.series7Dias, minMetaPct) + '</div>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      html +=
        '<div class="card">' +
          '<div class="card-header"><div><h2>Produção por setor (' + H.fmtData(prod.dataAnalisada) + ' e últimos 7 dias)</h2><div class="small muted">Barra mostra o atingimento de ontem (marcador = ' + Math.round(minMetaPct * 100) + '%); gráfico à direita mostra os últimos 7 dias.</div></div></div>' +
          '<div class="card-body"><div class="grid-2">' + prodCards + '</div></div>' +
        '</div>';
    }

    container.innerHTML = html;
    H.ligarEventosPendencias(container);

    container.querySelectorAll('[data-nav]').forEach(function (el) {
      el.addEventListener('click', function () {
        root.PCPApp.navegarPara(el.getAttribute('data-nav'));
      });
    });

    container.querySelectorAll('[data-cockpit-al]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-cockpit-al');
        var al = alertas.find(function (a) { return a.id === id; });
        if (al && root.PCPUIScreens.abrirModalPreviewAlerta) {
          root.PCPUIScreens.abrirModalPreviewAlerta(al, state);
        }
      });
    });
  }

  root.PCPUIScreens = root.PCPUIScreens || {};
  root.PCPUIScreens.cockpit = renderizar;
}(typeof window !== 'undefined' ? window : this));
