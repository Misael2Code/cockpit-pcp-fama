(function (root) {
  'use strict';

  function renderizar(container, state) {
    var H = root.PCPUIHelpers;
    var pendTela = state.pendencias.paraTela('excecoes');
    var bloqueado = state.pendencias.temBloqueio('excecoes');

    var html = '';
    if (pendTela.length > 0) {
      html += H.renderPendenciaCards(pendTela, 'Requisitos para análise de exceções');
    }

    if (bloqueado) {
      container.innerHTML = html;
      H.ligarEventosPendencias(container);
      return;
    }

    var excecoes = (state.resultado && state.resultado.excecoes) || [];
    var itensMap = {};
    ((state.resultado && state.resultado.itens) || []).forEach(function (it) {
      itensMap[it.cod] = it;
    });

    // Contraprova dos itens afetados por exceção
    var itensComExcecao = ((state.resultado && state.resultado.itens) || []).filter(function (it) {
      return it.anos.some(function (a) { return it.analisesPorAno[a].excecoesRemovidas.length > 0; });
    });

    if (itensComExcecao.length > 0) {
      var cardsComp = itensComExcecao.map(function (it) {
        var atualSug = it.semParametro ? 'sem parâmetro' : (H.fmtInt(it.minSugerido) + ' / ' + H.fmtInt(it.maxSugerido));
        var semTrat = it.semExcecoes.semParametro ? 'sem parâmetro' : (H.fmtInt(it.semExcecoes.minSugerido) + ' / ' + H.fmtInt(it.semExcecoes.maxSugerido));
        return (
          '<div class="step-box" style="margin:0;">' +
            '<h4>' + H.esc(it.cod) + ' — ' + H.esc(it.descricao) + '</h4>' +
            '<p>Com remoção de exceções: Parâmetro <strong>' + (it.parametroBase !== null ? H.fmtInt(it.parametroBase) : '—') + '</strong> → mín/máx <strong>' + atualSug + '</strong></p>' +
            '<p class="muted">Sem tratamento de exceções: Parâmetro <strong>' + (it.semExcecoes.parametroBase !== null ? H.fmtInt(it.semExcecoes.parametroBase) : '—') + '</strong> → mín/máx <strong>' + semTrat + '</strong></p>' +
          '</div>'
        );
      }).join('');

      html +=
        '<div class="card">' +
          '<div class="card-header"><h2>Impacto nos parâmetros (com vs sem tratamento de exceções)</h2></div>' +
          '<div class="card-body"><div class="grid-2">' + cardsComp + '</div></div>' +
        '</div>';
    }

    var linhasHtml = excecoes.map(function (ex) {
      var itemRes = itensMap[ex.cod];
      var sugCom = itemRes
        ? (itemRes.semParametro ? 'sem parâmetro' : (H.fmtInt(itemRes.minSugerido) + ' / ' + H.fmtInt(itemRes.maxSugerido)))
        : '—';
      var sugSem = itemRes
        ? (itemRes.semExcecoes.semParametro ? 'sem parâmetro' : (H.fmtInt(itemRes.semExcecoes.minSugerido) + ' / ' + H.fmtInt(itemRes.semExcecoes.maxSugerido)))
        : '—';

      var classBadge = ex.classificacaoRegra === 'Exceção'
        ? '<span class="badge badge-danger">Exceção</span>'
        : '<span class="badge badge-warn">Suspeita</span>';

      var statusDecisao = ex.decisaoHumana
        ? (ex.decisaoHumana === 'descartar'
          ? '<span class="badge badge-danger">Descarte confirmado</span>'
          : '<span class="badge badge-ok">Mantida manualmente</span>')
        : (ex.descartada
          ? '<span class="badge badge-muted">Removida pela regra</span>'
          : '<span class="badge badge-muted">Mantida pela regra</span>');

      var limIqrTxt = ex.iqrDisponivel ? H.fmtNum(ex.limiteSuperiorIQR, 2) : 'Indisp. (n < ' + (state.config.iqrMinClientes || 5) + ')';
      var sinais = [];
      if (ex.clienteUnico) sinais.push('Cliente único');
      if (ex.sinalA) sinais.push('Sinal A');
      if (ex.sinalB === true) sinais.push('Sinal B (IQR)');

      return (
        '<tr>' +
          '<td><strong>' + H.esc(ex.cod) + '</strong><div class="small muted">' + H.esc(ex.descricao) + '</div></td>' +
          '<td>' + ex.ano + '</td>' +
          '<td>' + H.esc(ex.cliente) + '</td>' +
          '<td class="num"><strong>' + H.fmtInt(ex.qtd) + '</strong></td>' +
          '<td class="num">' + H.fmtInt(ex.limiarFaixa) + '</td>' +
          '<td class="num">' + limIqrTxt + '</td>' +
          '<td>' + classBadge + '<div class="small muted">' + H.esc(sinais.join(' + ') || '—') + '</div></td>' +
          '<td><div><strong>' + sugCom + '</strong></div><div class="small muted">Sem exceções: ' + sugSem + '</div></td>' +
          '<td>' + statusDecisao + '</td>' +
          '<td>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-sm btn-danger" data-decisao="descartar" data-chave="' + H.esc(ex.chave) + '">Confirmar descarte</button>' +
              '<button type="button" class="btn btn-sm btn-success" data-decisao="manter" data-chave="' + H.esc(ex.chave) + '">Manter no cálculo</button>' +
              (ex.decisaoHumana ? '<button type="button" class="btn btn-sm btn-secondary" data-decisao="limpar" data-chave="' + H.esc(ex.chave) + '">Seguir regra</button>' : '') +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    html +=
      '<div class="card">' +
        '<div class="card-header">' +
          '<div><h2>Compras atípicas identificadas (' + excecoes.length + ')</h2><div class="small muted">A decisão humana prevalece sobre a regra automática e recalcula os parâmetros na hora.</div></div>' +
        '</div>' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr>' +
              '<th>Item</th><th>Ano</th><th>Cliente</th><th class="num">Qtd</th>' +
              '<th class="num">Limiar faixa</th><th class="num">Limite IQR</th>' +
              '<th>Classificação / Sinais</th><th>Sugerido (vs sem exceções)</th><th>Estado</th><th>Ação</th>' +
            '</tr></thead>' +
            '<tbody>' + (linhasHtml || '<tr><td colspan="10" class="muted">Nenhuma exceção ou suspeita encontrada nos dados atuais.</td></tr>') + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    container.innerHTML = html;
    H.ligarEventosPendencias(container);

    container.querySelectorAll('[data-decisao]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var acao = btn.getAttribute('data-decisao');
        var chave = btn.getAttribute('data-chave');
        root.PCPApp.definirDecisaoExcecao(chave, acao === 'limpar' ? null : acao);
      });
    });
  }

  root.PCPUIScreens = root.PCPUIScreens || {};
  root.PCPUIScreens.excecoes = renderizar;
}(typeof window !== 'undefined' ? window : this));
