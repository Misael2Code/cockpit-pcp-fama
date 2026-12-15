(function (root) {
  'use strict';

  var filtroSituacao = '';
  var filtroSeveridade = '';
  var filtroVisaoUsuario = '';

  function renderReadPills(alerta, H) {
    var lidos = Object.keys(alerta.lidoPor || {}).map(function (k) { return alerta.lidoPor[k]; });
    if (lidos.length === 0) {
      return '<span class="small muted">Nenhum usuário leu este alerta ainda.</span>';
    }
    return '<div class="read-pills">' + lidos.map(function (r) {
      return '<span class="badge badge-ok" title="Lido em ' + H.esc(H.fmtDataHora(r.em)) + '">✓ ' + H.esc(r.nome) + ' (' + H.esc(r.perfil) + ')</span>';
    }).join('') + '</div>';
  }

  function renderThreadHtml(alerta, H) {
    var msgs = alerta.mensagensThread || [];
    if (msgs.length === 0) return '<div class="small muted">Sem mensagens registradas.</div>';
    return '<div class="thread-list">' + msgs.map(function (m) {
      var cls = m.tipo === 'sistema' ? 'sistema' : 'usuario';
      var tag = m.tipo === 'sistema'
        ? '<span class="badge badge-info">Sistema</span>'
        : '<span class="badge badge-muted">' + H.esc(m.perfil) + '</span>';
      return (
        '<div class="thread-msg ' + cls + '">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:3px;flex-wrap:wrap;">' +
            '<span><strong>' + H.esc(m.autor) + '</strong> ' + tag + ' <span class="small muted">→ ' + H.esc(m.para || 'Rota') + '</span></span>' +
            '<span class="small muted">' + H.fmtDataHora(m.data) + '</span>' +
          '</div>' +
          '<div>' + H.esc(m.texto) + '</div>' +
        '</div>'
      );
    }).join('') + '</div>';
  }

  function abrirModalPreview(alerta, state) {
    var H = root.PCPUIHelpers;
    var U = root.PCPUsers;
    var W = root.PCPWhatsApp;
    var usuarioAtivo = U && state.usersState ? U.obterUsuarioAtivo(state.usersState) : null;

    if (usuarioAtivo && root.PCPApp && root.PCPApp.marcarAlertaLido) {
      root.PCPApp.marcarAlertaLido(alerta.id, true);
    }

    var wppCfg = W ? W.carregarConfig() : { numeroRemetente: 'Não configurado', modo: 'demo' };
    var wppDestinos = (alerta.destinatario && alerta.destinatario.whatsapps && alerta.destinatario.whatsapps.length > 0)
      ? alerta.destinatario.whatsapps.join(', ')
      : 'Sem WhatsApp cadastrado';

    var histHtml = (alerta.historico || []).map(function (h) {
      return '<li><strong>' + H.fmtDataHora(h.data) + '</strong> — ' + H.esc(h.acao) + '<div class="small muted">' + H.esc(h.detalhe) + '</div></li>';
    }).join('');

    var usuariosAtivosLista = (state.usersState && state.usersState.usuarios || []).filter(function (u) { return u.ativo; });
    var opcoesPara = '<option value="">Toda a rota (' + H.esc(alerta.destinatario.papel) + ')</option>' +
      usuariosAtivosLista.map(function (u) {
        return '<option value="' + H.esc(u.id) + '">' + H.esc(u.nome + ' (' + u.perfil + ')') + '</option>';
      }).join('');

    var bodyHtml =
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
        H.badgeSeveridade(alerta.severidade) +
        ' <span class="badge badge-muted">Regra ' + H.esc(alerta.regra) + ' (' + H.esc(alerta.regraRef) + ')</span>' +
        ' ' + H.badgeSituacaoAlerta(alerta.situacao) +
        ' <span class="small muted">Rota: <strong>' + H.esc(alerta.destinatario.nome) + '</strong></span>' +
      '</div>' +

      '<div class="step-box" style="margin:0;">' +
        '<h4>Confirmação de leitura por usuário</h4>' +
        '<div id="al-prev-leituras">' + renderReadPills(alerta, H) + '</div>' +
      '</div>' +

      '<div class="preview-grid">' +
        '<div class="preview-card">' +
          '<h4>Pré-visualização WhatsApp (whatsapp-web.js)</h4>' +
          '<div class="small muted" style="margin-bottom:6px;">De: <code>' + H.esc(wppCfg.numeroRemetente || 'Remetente não configurado') + '</code> → Para: <code>' + H.esc(wppDestinos) + '</code></div>' +
          '<div class="whatsapp-bubble">' + H.esc(alerta.mensagens.whatsapp) + '</div>' +
          '<div class="small muted" style="margin-top:8px;">Modo: ' + (wppCfg.modo === 'bridge' ? 'Bridge Node.js (whatsapp-web.js)' : 'Demonstração (simulado)') + '.</div>' +
        '</div>' +
        '<div class="preview-card">' +
          '<h4>Pré-visualização E-mail</h4>' +
          '<div class="email-box"><strong>Assunto:</strong> ' + H.esc(alerta.mensagens.emailAssunto) + '\n\n' + H.esc(alerta.mensagens.emailCorpo) + '</div>' +
        '</div>' +
      '</div>' +

      '<div class="step-box" style="margin:0;">' +
        '<h4>Mensagens em atividade (Sistema &amp; Usuários)</h4>' +
        '<div id="al-prev-thread">' + renderThreadHtml(alerta, H) + '</div>' +
        '<div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;border-top:1px dashed var(--border);padding-top:10px;">' +
          '<div class="grid-2">' +
            '<div class="field">' +
              '<label for="al-msg-para">Responder / direcionar para</label>' +
              '<select id="al-msg-para">' + opcoesPara + '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label>Enviando como</label>' +
              '<div class="pill-info" style="margin-top:2px;">' + H.esc(usuarioAtivo ? (usuarioAtivo.nome + ' (' + usuarioAtivo.perfil + ')') : 'Sistema') + '</div>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;">' +
            '<div class="field" style="flex:1;min-width:220px;">' +
              '<label for="al-msg-texto">Mensagem ou justificativa na atividade</label>' +
              '<input type="text" id="al-msg-texto" placeholder="Ex.: OP 4512 aberta hoje, previsão de entrega amanhã..." />' +
            '</div>' +
            '<button type="button" class="btn btn-primary" id="al-msg-enviar">Enviar mensagem</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="step-box" style="margin:0;">' +
        '<h4>Histórico de cobrança e escalonamento</h4>' +
        '<ul id="al-prev-hist" style="margin:6px 0 0 18px;padding:0;">' + histHtml + '</ul>' +
      '</div>';

    var footerHtml =
      '<button type="button" class="btn btn-secondary" id="al-prev-fechar">Fechar</button>' +
      (alerta.situacao !== 'respondido'
        ? '<button type="button" class="btn btn-primary" id="al-prev-enviar">Simular envio agora</button>' +
          '<button type="button" class="btn btn-success" id="al-prev-responder">Simular resposta</button>'
        : '');

    H.abrirModal('Alerta ' + alerta.regra + ' — ' + alerta.item, bodyHtml, footerHtml);

    document.getElementById('al-prev-fechar').addEventListener('click', H.fecharModal);
    document.getElementById('al-msg-enviar').addEventListener('click', function () {
      var inp = document.getElementById('al-msg-texto');
      var txt = inp.value.trim();
      if (!txt) {
        H.toast('Digite uma mensagem antes de enviar.');
        return;
      }
      var paraId = document.getElementById('al-msg-para').value;
      root.PCPApp.enviarMensagemAlerta(alerta.id, txt, paraId);
      inp.value = '';
      document.getElementById('al-prev-thread').innerHTML = renderThreadHtml(alerta, H);
      document.getElementById('al-prev-leituras').innerHTML = renderReadPills(alerta, H);
      document.getElementById('al-prev-hist').innerHTML = (alerta.historico || []).map(function (h) {
        return '<li><strong>' + H.fmtDataHora(h.data) + '</strong> — ' + H.esc(h.acao) + '<div class="small muted">' + H.esc(h.detalhe) + '</div></li>';
      }).join('');
    });

    var btnEnv = document.getElementById('al-prev-enviar');
    if (btnEnv) {
      btnEnv.addEventListener('click', function () {
        root.PCPApp.simularEnvioAlerta(alerta.id);
        H.fecharModal();
      });
    }
    var btnResp = document.getElementById('al-prev-responder');
    if (btnResp) {
      btnResp.addEventListener('click', function () {
        root.PCPApp.simularRespostaAlerta(alerta.id);
        H.fecharModal();
      });
    }
  }

  function renderizar(container, state) {
    var H = root.PCPUIHelpers;
    var U = root.PCPUsers;
    var W = root.PCPWhatsApp;
    var pendTela = state.pendencias.paraTela('alertas');
    var alertas = state.alertas || [];
    var usuarioAtivo = U && state.usersState ? U.obterUsuarioAtivo(state.usersState) : null;
    var wppCfg = W ? W.carregarConfig() : { statusConexao: 'desconectado', numeroRemetente: '' };

    var html = '';
    if (pendTela.length > 0) {
      html += H.renderPendenciaCards(pendTela, 'Dados pendentes para geração completa dos alertas');
    }

    var filtrados = alertas.filter(function (a) {
      if (filtroSituacao && a.situacao !== filtroSituacao) return false;
      if (filtroSeveridade && a.severidade !== filtroSeveridade) return false;
      if (filtroVisaoUsuario === 'meu_perfil' && usuarioAtivo && U) {
        if (!U.usuarioRecebeAlerta(usuarioAtivo, a)) return false;
      }
      if (filtroVisaoUsuario === 'nao_lido' && usuarioAtivo) {
        if (a.lidoPor && a.lidoPor[usuarioAtivo.id]) return false;
      }
      return true;
    });

    var wppLabel = wppCfg.statusConexao === 'conectado'
      ? ('WhatsApp: ' + (wppCfg.numeroRemetente || 'Conectado'))
      : 'Configurar WhatsApp';

    html +=
      '<div class="card">' +
        '<div class="card-body">' +
          '<div class="toolbar">' +
            '<div class="field"><label for="flt-al-visao">Visão (' + H.esc(usuarioAtivo ? usuarioAtivo.nome : 'Usuário') + ')</label><select id="flt-al-visao">' +
              '<option value=""' + (filtroVisaoUsuario === '' ? ' selected' : '') + '>Todos os alertas</option>' +
              '<option value="meu_perfil"' + (filtroVisaoUsuario === 'meu_perfil' ? ' selected' : '') + '>Rota do meu perfil (' + H.esc(usuarioAtivo ? usuarioAtivo.perfil : '') + ')</option>' +
              '<option value="nao_lido"' + (filtroVisaoUsuario === 'nao_lido' ? ' selected' : '') + '>Não lidos por mim</option>' +
            '</select></div>' +
            '<div class="field"><label for="flt-al-sit">Situação</label><select id="flt-al-sit">' +
              '<option value=""' + (filtroSituacao === '' ? ' selected' : '') + '>Todas</option>' +
              '<option value="pendente"' + (filtroSituacao === 'pendente' ? ' selected' : '') + '>Pendente</option>' +
              '<option value="enviado (simulado)"' + (filtroSituacao === 'enviado (simulado)' ? ' selected' : '') + '>Enviado (simulado)</option>' +
              '<option value="vencido"' + (filtroSituacao === 'vencido' ? ' selected' : '') + '>Vencido (escalonado)</option>' +
              '<option value="respondido"' + (filtroSituacao === 'respondido' ? ' selected' : '') + '>Respondido</option>' +
            '</select></div>' +
            '<div class="field"><label for="flt-al-sev">Severidade</label><select id="flt-al-sev">' +
              '<option value=""' + (filtroSeveridade === '' ? ' selected' : '') + '>Todas</option>' +
              '<option value="crítica"' + (filtroSeveridade === 'crítica' ? ' selected' : '') + '>Crítica</option>' +
              '<option value="alta"' + (filtroSeveridade === 'alta' ? ' selected' : '') + '>Alta</option>' +
              '<option value="média"' + (filtroSeveridade === 'média' ? ' selected' : '') + '>Média</option>' +
            '</select></div>' +
            '<div style="margin-left:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-neon-info" id="btn-config-wpp">' + H.esc(wppLabel) + '</button>' +
              '<span class="pill-info">Relógio: <strong>' + H.fmtDataHora(state.estadoAlertas.relogioSimulado) + '</strong></span>' +
              '<button type="button" class="btn btn-warning" id="btn-avancar-tempo">+2 dias</button>' +
              '<button type="button" class="btn btn-secondary" id="btn-reset-alertas">Reiniciar</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var rowsHtml = filtrados.map(function (a) {
      var canalTxt = a.canal === 'ambos' ? 'E-mail + WhatsApp' : (a.canal === 'whatsapp' ? 'WhatsApp' : 'E-mail');
      var lidosCount = Object.keys(a.lidoPor || {}).length;
      var euLi = usuarioAtivo && a.lidoPor && a.lidoPor[usuarioAtivo.id];
      var msgsCount = (a.mensagensThread || []).length;
      var leituraHtml = euLi
        ? '<span class="badge badge-ok">✓ Lido por você</span><div class="small muted">' + lidosCount + ' leitura(s) · ' + msgsCount + ' msg(s)</div>'
        : '<span class="badge badge-warn">Não lido</span><div class="small muted">' + lidosCount + ' leitura(s) · ' + msgsCount + ' msg(s)</div>';

      return (
        '<tr>' +
          '<td>' + H.badgeSeveridade(a.severidade) + '</td>' +
          '<td><strong>' + H.esc(a.regra) + '</strong><div class="small muted">' + H.esc(a.regraRef) + ' · ' + H.esc(a.frequencia) + '</div></td>' +
          '<td><strong>' + H.esc(a.item) + '</strong><div class="small muted">' + H.esc(a.descricao) + '</div></td>' +
          '<td><div>' + H.esc(a.resumo) + '</div><div class="small muted">' + H.esc(a.detalhe) + '</div></td>' +
          '<td><div><strong>' + H.esc(a.destinatario.papel) + '</strong></div><div class="small muted">' + H.esc(a.destinatario.nome) + '</div></td>' +
          '<td>' + H.esc(canalTxt) + '</td>' +
          '<td><div>' + H.esc(a.prazo.texto) + '</div><div class="small muted">até ' + H.fmtData(a.prazo.dataLimite) + '</div></td>' +
          '<td>' + leituraHtml + '</td>' +
          '<td>' + H.badgeSituacaoAlerta(a.situacao) + '</td>' +
          '<td>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-sm btn-secondary" data-al-acao="preview" data-al-id="' + H.esc(a.id) + '">Abrir / Ler</button>' +
              '<button type="button" class="btn btn-sm btn-primary" data-al-acao="enviar" data-al-id="' + H.esc(a.id) + '"' + (a.situacao === 'respondido' ? ' disabled' : '') + '>Simular envio</button>' +
              '<button type="button" class="btn btn-sm btn-success" data-al-acao="responder" data-al-id="' + H.esc(a.id) + '"' + (a.situacao === 'respondido' ? ' disabled' : '') + '>Responder</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    html +=
      '<div class="card">' +
        '<div class="card-header">' +
          '<div><h2>Alertas de cobrança (' + filtrados.length + ')</h2><div class="small muted">Clique em <strong>Abrir / Ler</strong> para confirmar leitura, visualizar WhatsApp/E-mail e conversar na atividade com outros usuários.</div></div>' +
        '</div>' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr>' +
              '<th>Severidade</th><th>Regra</th><th>Item</th><th>O que aconteceu</th>' +
              '<th>Rota / Destinatários</th><th>Canal</th><th>Prazo</th><th>Leitura &amp; Mensagens</th><th>Situação</th><th>Ações</th>' +
            '</tr></thead>' +
            '<tbody>' + (rowsHtml || '<tr><td colspan="10" class="muted">Nenhum alerta encontrado com este filtro.</td></tr>') + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    container.innerHTML = html;
    H.ligarEventosPendencias(container);

    container.querySelector('#flt-al-visao').addEventListener('change', function (e) {
      filtroVisaoUsuario = e.target.value;
      renderizar(container, state);
    });
    container.querySelector('#flt-al-sit').addEventListener('change', function (e) {
      filtroSituacao = e.target.value;
      renderizar(container, state);
    });
    container.querySelector('#flt-al-sev').addEventListener('change', function (e) {
      filtroSeveridade = e.target.value;
      renderizar(container, state);
    });
    container.querySelector('#btn-config-wpp').addEventListener('click', function () {
      H.abrirModalWhatsApp(state);
    });
    container.querySelector('#btn-avancar-tempo').addEventListener('click', function () {
      root.PCPApp.avancarTempoAlertas(2);
    });
    container.querySelector('#btn-reset-alertas').addEventListener('click', function () {
      root.PCPApp.reiniciarSimulacaoAlertas();
    });

    container.querySelectorAll('[data-al-acao]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var acao = btn.getAttribute('data-al-acao');
        var id = btn.getAttribute('data-al-id');
        var alerta = alertas.find(function (a) { return a.id === id; });
        if (!alerta) return;
        if (acao === 'preview') {
          abrirModalPreview(alerta, state);
        } else if (acao === 'enviar') {
          root.PCPApp.simularEnvioAlerta(id);
        } else if (acao === 'responder') {
          root.PCPApp.simularRespostaAlerta(id);
        }
      });
    });
  }

  root.PCPUIScreens = root.PCPUIScreens || {};
  root.PCPUIScreens.alertas = renderizar;
  root.PCPUIScreens.abrirModalPreviewAlerta = abrirModalPreview;
}(typeof window !== 'undefined' ? window : this));
