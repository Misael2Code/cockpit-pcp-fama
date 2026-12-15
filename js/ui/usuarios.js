(function (root) {
  'use strict';

  function abrirModalUsuario(usuarioExistente) {
    var H = root.PCPUIHelpers;
    var U = root.PCPUsers;
    var ed = usuarioExistente || { id: '', nome: '', perfil: 'PCP', whatsapp: '+55 11 ', email: '', ativo: true };

    var opcoesPerfil = U.PERFIS.map(function (p) {
      return '<option value="' + H.esc(p) + '"' + (ed.perfil === p ? ' selected' : '') + '>' + H.esc(p) + '</option>';
    }).join('');

    var bodyHtml =
      '<div class="grid-2">' +
        '<div class="field">' +
          '<label for="usr-nome">Nome completo *</label>' +
          '<input type="text" id="usr-nome" placeholder="Ex.: Marcos Andrade" value="' + H.esc(ed.nome) + '" />' +
        '</div>' +
        '<div class="field">' +
          '<label for="usr-perfil">Perfil (define a rota de alertas) *</label>' +
          '<select id="usr-perfil">' + opcoesPerfil + '</select>' +
        '</div>' +
        '<div class="field">' +
          '<label for="usr-wpp">WhatsApp (com DDD)</label>' +
          '<input type="tel" id="usr-wpp" placeholder="+55 11 99999-0000" value="' + H.esc(ed.whatsapp) + '" />' +
        '</div>' +
        '<div class="field">' +
          '<label for="usr-email">E-mail corporativo</label>' +
          '<input type="email" id="usr-email" placeholder="nome@fama.ind.br" value="' + H.esc(ed.email) + '" />' +
        '</div>' +
      '</div>' +
      '<label class="demo-chip" style="width:fit-content;"><input type="checkbox" id="usr-ativo"' + (ed.ativo !== false ? ' checked' : '') + ' /> Usuário ativo para receber alertas e acessar o cockpit</label>';

    var footerHtml =
      '<button type="button" class="btn btn-secondary" id="usr-cancelar">Cancelar</button>' +
      '<button type="button" class="btn btn-primary" id="usr-salvar">Salvar usuário</button>';

    H.abrirModal(ed.id ? 'Editar usuário — ' + ed.nome : 'Novo usuário do Cockpit PCP', bodyHtml, footerHtml);

    document.getElementById('usr-cancelar').addEventListener('click', H.fecharModal);
    document.getElementById('usr-salvar').addEventListener('click', function () {
      var nome = document.getElementById('usr-nome').value.trim();
      if (!nome) {
        H.toast('Informe o nome do usuário.');
        return;
      }
      root.PCPApp.salvarUsuario({
        id: ed.id || undefined,
        nome: nome,
        perfil: document.getElementById('usr-perfil').value,
        whatsapp: document.getElementById('usr-wpp').value.trim(),
        email: document.getElementById('usr-email').value.trim(),
        ativo: document.getElementById('usr-ativo').checked
      });
      H.fecharModal();
    });
  }

  function renderizar(container, state) {
    var H = root.PCPUIHelpers;
    var U = root.PCPUsers;
    var usersState = state.usersState || U.carregarEstado();
    var usuarios = usersState.usuarios || [];
    var ativo = U.obterUsuarioAtivo(usersState);
    var cfgAlertas = (state.config && state.config.alertas) || {};

    function alertasPorPerfil(perfil) {
      if (perfil === 'Admin') return ['Todos (Admin)'];
      var lista = [];
      Object.keys(cfgAlertas).forEach(function (k) {
        var a = cfgAlertas[k];
        var pDest = a.destinatarioPerfis || [];
        var pEsc = a.escalonamentoPerfis || [];
        if (pDest.indexOf(perfil) !== -1) lista.push(k);
        else if (pEsc.indexOf(perfil) !== -1) lista.push(k + ' (esc.)');
      });
      return lista;
    }

    var rowsHtml = usuarios.map(function (u) {
      var isAtual = ativo && ativo.id === u.id;
      var rotas = alertasPorPerfil(u.perfil);
      var rotasHtml = rotas.length > 0
        ? rotas.map(function (r) { return '<span class="badge badge-info">' + H.esc(r) + '</span>'; }).join(' ')
        : '<span class="muted small">Sem rota automática</span>';

      return (
        '<tr class="' + (isAtual ? 'selected-row' : '') + '">' +
          '<td>' +
            '<strong>' + H.esc(u.nome) + '</strong>' +
            (isAtual ? ' <span class="badge badge-ok">Sessão ativa</span>' : '') +
          '</td>' +
          '<td><span class="badge badge-muted">' + H.esc(u.perfil) + '</span></td>' +
          '<td>' + (u.whatsapp ? '<code>' + H.esc(u.whatsapp) + '</code>' : '<span class="muted">—</span>') + '</td>' +
          '<td>' + (u.email ? H.esc(u.email) + '' : '<span class="muted">—</span>') + '</td>' +
          '<td><div style="display:flex;gap:4px;flex-wrap:wrap;">' + rotasHtml + '</div></td>' +
          '<td>' + (u.ativo ? '<span class="badge badge-ok">Ativo</span>' : '<span class="badge badge-danger">Inativo</span>') + '</td>' +
          '<td>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-sm btn-primary" data-usr-acao="assumir" data-usr-id="' + H.esc(u.id) + '"' + (isAtual ? ' disabled' : '') + '>Assumir visão</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" data-usr-acao="editar" data-usr-id="' + H.esc(u.id) + '">Editar</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" data-usr-acao="toggle" data-usr-id="' + H.esc(u.id) + '">' + (u.ativo ? 'Desativar' : 'Ativar') + '</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    container.innerHTML =
      '<div class="card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h2>Controle de Usuários, Perfis e Rota de Mensagens</h2>' +
            '<div class="small muted">Os perfis determinam automaticamente quem recebe cada alerta (A1–A7) por WhatsApp/E-mail e quem lê/responde cada atividade.</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-neon-info" id="usr-config-wpp">Configurar WhatsApp Remetente</button>' +
            '<button type="button" class="btn btn-primary" id="usr-novo">+ Novo usuário</button>' +
            '<button type="button" class="btn btn-secondary" id="usr-restaurar">Restaurar padrão</button>' +
          '</div>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="pendencia-card degrada" style="margin:0;">' +
            '<div class="pendencia-info">' +
              '<div class="pendencia-msg">Usuário operando no momento: <strong>' + H.esc(ativo ? (ativo.nome + ' (' + ativo.perfil + ')') : '—') + '</strong></div>' +
              '<div class="pendencia-sub">Use o seletor no topo da tela ou clique em <strong>"Assumir visão"</strong> para testar como cada perfil lê os alertas e troca mensagens na atividade.</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr><th>Nome</th><th>Perfil</th><th>WhatsApp</th><th>E-mail</th><th>Rota de Alertas</th><th>Status</th><th>Ações</th></tr></thead>' +
            '<tbody>' + rowsHtml + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    container.querySelector('#usr-novo').addEventListener('click', function () {
      abrirModalUsuario(null);
    });
    container.querySelector('#usr-config-wpp').addEventListener('click', function () {
      H.abrirModalWhatsApp(state);
    });
    container.querySelector('#usr-restaurar').addEventListener('click', function () {
      root.PCPApp.restaurarUsuariosPadrao();
    });

    container.querySelectorAll('[data-usr-acao]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var acao = btn.getAttribute('data-usr-acao');
        var id = btn.getAttribute('data-usr-id');
        var u = usuarios.find(function (x) { return x.id === id; });
        if (!u) return;
        if (acao === 'assumir') root.PCPApp.definirUsuarioAtivo(id);
        else if (acao === 'editar') abrirModalUsuario(u);
        else if (acao === 'toggle') root.PCPApp.alternarUsuarioAtivo(id);
      });
    });
  }

  root.PCPUIScreens = root.PCPUIScreens || {};
  root.PCPUIScreens.usuarios = renderizar;
}(typeof window !== 'undefined' ? window : this));
