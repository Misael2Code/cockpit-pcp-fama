(function (root) {
  'use strict';

  var filtroTipo = '';

  function renderizar(container, state) {
    var H = root.PCPUIHelpers;
    var pendTela = state.pendencias.paraTela('estoque');
    var bloqueado = state.pendencias.temBloqueio('estoque');
    var itens = (state.resultado && state.resultado.itens) || [];

    var html = '';
    if (pendTela.length > 0) {
      html += H.renderPendenciaCards(pendTela, 'Requisitos para Estoque e Excedente');
    }

    if (bloqueado) {
      container.innerHTML = html;
      H.ligarEventosPendencias(container);
      return;
    }

    var filtrados = itens.filter(function (it) {
      if (filtroTipo === 'excedente') return (it.excedente || 0) > 0;
      if (filtroTipo === 'op_sugerida') return (it.sugestaoOp || 0) > 0;
      if (filtroTipo === 'op_extra') return it.opExtra;
      if (filtroTipo === 'zerado') return it.estoqueZerado;
      return true;
    });

    html +=
      '<div class="card">' +
        '<div class="card-body">' +
          '<div class="toolbar">' +
            '<div class="field"><label for="flt-est">Filtrar situação</label><select id="flt-est">' +
              '<option value=""' + (filtroTipo === '' ? ' selected' : '') + '>Todos os itens</option>' +
              '<option value="excedente"' + (filtroTipo === 'excedente' ? ' selected' : '') + '>Com excedente</option>' +
              '<option value="op_sugerida"' + (filtroTipo === 'op_sugerida' ? ' selected' : '') + '>Com sugestão de OP</option>' +
              '<option value="op_extra"' + (filtroTipo === 'op_extra' ? ' selected' : '') + '>OP extra (acima do limite)</option>' +
              '<option value="zerado"' + (filtroTipo === 'zerado' ? ' selected' : '') + '>Físico zerado</option>' +
            '</select></div>' +
            '<div class="small muted" style="margin-left:auto;">Virtual = Físico − Reservado · Projetado = Virtual + OP aberta</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var rowsHtml = filtrados.map(function (it) {
      if (!it.temEstoque) {
        return (
          '<tr>' +
            '<td><strong>' + H.esc(it.cod) + '</strong><div class="small muted">' + H.esc(it.descricao) + '</div></td>' +
            '<td colspan="9" class="muted">Sem registro no dataset de estoque.</td>' +
          '</tr>'
        );
      }

      var minMaxTxt = it.semParametro
        ? '<span class="badge badge-muted">sem parâmetro</span>'
        : (H.fmtInt(it.minSugerido) + ' / ' + H.fmtInt(it.maxSugerido));

      var alertasLinha = [];
      if (it.estoqueZerado) alertasLinha.push('<span class="badge badge-danger">RE-04 Físico zerado</span>');
      if (it.sugestaoOp > 0) alertasLinha.push('<span class="badge badge-warn">RE-02 Sugerir OP ' + H.fmtInt(it.sugestaoOp) + '</span>');
      if (it.opExtra) alertasLinha.push('<span class="badge badge-danger">RE-03 OP extra (lim. ' + H.fmtNum(it.limiteOp, 1) + ')</span>');
      if (it.liquidarRecomendado) alertasLinha.push('<span class="badge badge-warn">RX-02 Liquidar (&gt; 36m)</span>');

      var origemHtml = '';
      if (it.origemExcedente) {
        origemHtml = '<div class="small" style="color:var(--warn);margin-top:4px;"><strong>RX-04:</strong> ' + H.esc(it.origemExcedente) + '</div>';
      } else if (it.semParametro && it.excedente > 0) {
        origemHtml = '<div class="small muted" style="margin-top:4px;">RX-03: saldo em item sem parâmetro (' + H.esc(it.motivoSemParametro) + ').</div>';
      } else if (it.regraZeroAplicada && it.excedente > 0) {
        origemHtml = '<div class="small muted" style="margin-top:4px;">RX-03: saldo em item curva C com parâmetro 0/0.</div>';
      }

      var limiteCob = (it.curvaConfig && it.curvaConfig.coberturaLimiteMeses) || 6;
      var cobBarra = H.barraCobertura(it.coberturaMeses, limiteCob, it.coberturaTexto === 'sem giro');

      return (
        '<tr>' +
          '<td><strong>' + H.esc(it.cod) + '</strong><div class="small muted">' + H.esc(it.descricao) + ' · Curva ' + H.esc(it.curva) + '</div></td>' +
          '<td class="num">' + H.fmtInt(it.fisico) + '</td>' +
          '<td class="num">' + H.fmtInt(it.reservado) + '</td>' +
          '<td class="num"><strong>' + H.fmtInt(it.virtual) + '</strong></td>' +
          '<td class="num">' + H.fmtInt(it.opAberta) + (it.opExtra ? ' <span class="badge badge-danger">Extra</span>' : '') + '</td>' +
          '<td class="num">' + minMaxTxt + '</td>' +
          '<td class="num"><strong>' + (it.excedente > 0 ? '<span style="color:var(--warn);">' + H.fmtInt(it.excedente) + '</span>' : '0') + '</strong></td>' +
          '<td class="num"><div>' + H.esc(it.coberturaTexto) + (it.acimaCobertura ? ' <span class="badge badge-warn">Acima</span>' : '') + '</div>' + cobBarra + '</td>' +
          '<td class="num">' + (it.sugestaoOp > 0 ? '<strong>' + H.fmtInt(it.sugestaoOp) + '</strong>' : '—') + '</td>' +
          '<td>' + (alertasLinha.join(' ') || '<span class="badge badge-ok">Normal</span>') + origemHtml + '</td>' +
        '</tr>'
      );
    }).join('');

    html +=
      '<div class="card">' +
        '<div class="card-header"><h2>Posição de estoque, excedente e sugestão de OP (' + filtrados.length + ' itens)</h2></div>' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr>' +
              '<th>Item</th><th class="num">Físico</th><th class="num">Reservado</th><th class="num">Virtual</th>' +
              '<th class="num">OP aberta</th><th class="num">Mín/Máx</th><th class="num">Excedente</th>' +
              '<th class="num">Cobertura</th><th class="num">Sugestão OP</th><th>Situação &amp; Origem</th>' +
            '</tr></thead>' +
            '<tbody>' + (rowsHtml || '<tr><td colspan="10" class="muted">Nenhum item com o filtro selecionado.</td></tr>') + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    container.innerHTML = html;
    H.ligarEventosPendencias(container);

    container.querySelector('#flt-est').addEventListener('change', function (e) {
      filtroTipo = e.target.value;
      renderizar(container, state);
    });
  }

  root.PCPUIScreens = root.PCPUIScreens || {};
  root.PCPUIScreens.estoque = renderizar;
}(typeof window !== 'undefined' ? window : this));
