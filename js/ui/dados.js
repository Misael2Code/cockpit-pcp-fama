(function (root) {
  'use strict';

  function renderizar(container, state) {
    var H = root.PCPUIHelpers;
    var DS = root.PCPDataSources;
    var ids = ['itens', 'vendas', 'estoque', 'producao'];

    var cardsHtml = ids.map(function (id) {
      var esquema = DS.ESQUEMAS[id];
      var st = state.statusFontes[id] || {};
      var badgeFonte = '<span class="badge badge-info">' + H.esc(st.fonteNome || 'Não configurado') + '</span>';
      if (st.fonteId === 'vazio') badgeFonte = '<span class="badge badge-warn">Vazio / Removido</span>';
      if (st.erro) badgeFonte = '<span class="badge badge-danger">Com pendência</span>';

      var erroHtml = st.erro
        ? '<div class="pendencia-card bloqueia" style="margin-top:8px;"><div class="pendencia-info"><div class="pendencia-msg">' + H.esc(st.erro) + '</div></div></div>'
        : '';

      return (
        '<div class="card">' +
          '<div class="card-header">' +
            '<div><h3>' + H.esc(esquema.nome) + ' (<code>' + H.esc(id) + '</code>)</h3><div class="small muted">' + H.esc(esquema.descricao) + '</div></div>' +
            badgeFonte +
          '</div>' +
          '<div class="card-body">' +
            '<div class="grid-2" style="margin-bottom:10px;">' +
              '<div><span class="small muted">Linhas carregadas</span><div><strong>' + H.fmtInt(st.linhas || 0) + '</strong></div></div>' +
              '<div><span class="small muted">Última carga</span><div><strong>' + (st.atualizadoEm ? H.fmtDataHora(st.atualizadoEm) : '—') + '</strong></div></div>' +
            '</div>' +
            '<div class="small muted" style="margin-bottom:12px;">Origem: ' + H.esc(st.origem || '—') + '</div>' +
            erroHtml +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">' +
              '<button type="button" class="btn btn-sm btn-primary" data-ds-acao="importar" data-ds-id="' + id + '">Importar planilha</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" data-ds-acao="totvs" data-ds-id="' + id + '">Conectar ao Totvs</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" data-ds-acao="mock" data-ds-id="' + id + '">Usar dados de exemplo</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" data-ds-acao="modelo" data-ds-id="' + id + '">Baixar modelo</button>' +
              '<button type="button" class="btn btn-sm btn-danger" data-ds-acao="limpar" data-ds-id="' + id + '">Limpar</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    var totvsCfg = DS.obterConfigTotvs();
    var wppCfg = root.PCPWhatsApp ? root.PCPWhatsApp.carregarConfig() : { numeroRemetente: '', statusConexao: 'desconectado' };

    container.innerHTML =
      '<div class="card">' +
        '<div class="card-header">' +
          '<div><h2>Camada de dados e integrações</h2><div class="small muted">Cada dataset pode vir de uma fonte independente (planilha, exemplo ou Totvs REST) sem alterar os cálculos ou telas.</div></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-neon-info" id="btn-config-wpp-dados">Configurar WhatsApp (' + H.esc(wppCfg.numeroRemetente || 'Remetente') + ')</button>' +
            '<button type="button" class="btn btn-secondary" id="btn-config-totvs">Configurar API Totvs' + (totvsCfg.baseUrl ? ' (' + H.esc(totvsCfg.baseUrl) + ')' : '') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="grid-2">' + cardsHtml + '</div>';

    container.querySelector('#btn-config-wpp-dados').addEventListener('click', function () {
      H.abrirModalWhatsApp(state);
    });
    container.querySelector('#btn-config-totvs').addEventListener('click', function () {
      H.abrirModalTotvs(null);
    });

    container.querySelectorAll('[data-ds-acao]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var acao = btn.getAttribute('data-ds-acao');
        var id = btn.getAttribute('data-ds-id');
        if (acao === 'importar') {
          H.abrirModalImportacao(id);
        } else if (acao === 'totvs') {
          H.abrirModalTotvs(id);
        } else if (acao === 'mock') {
          root.PCPApp.usarMock(id);
        } else if (acao === 'modelo') {
          var fmt = DS.baixarModeloPlanilha(id);
          H.toast('Modelo de ' + id + ' baixado (' + fmt + ').');
        } else if (acao === 'limpar') {
          root.PCPApp.limparDataset(id);
        }
      });
    });
  }

  root.PCPUIScreens = root.PCPUIScreens || {};
  root.PCPUIScreens.dados = renderizar;
}(typeof window !== 'undefined' ? window : this));
