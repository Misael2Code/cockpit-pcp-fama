(function (root) {
  'use strict';

  function renderizar(container, state) {
    var H = root.PCPUIHelpers;
    var cfg = state.config;

    // 1. Limiares por faixa (RP-05)
    var faixasRows = (cfg.faixasExcecao || []).map(function (f, idx) {
      return (
        '<tr>' +
          '<td>' + H.esc(f.rotulo) + '</td>' +
          '<td>' + (f.ate !== null ? 'até ' + H.fmtInt(f.ate) : 'acima de 500') + '</td>' +
          '<td><input type="number" step="1" min="1" class="regra-inp" data-grupo="faixa" data-idx="' + idx + '" value="' + f.limiar + '" style="width:90px;" /></td>' +
          '<td>' + H.badgeConfianca(f.confianca) + '</td>' +
        '</tr>'
      );
    }).join('');

    // 2. Segmentos (RP-07)
    var segKeys = Object.keys(cfg.segmentos || {});
    var segRows = segKeys.map(function (k) {
      var s = cfg.segmentos[k];
      return (
        '<tr>' +
          '<td><strong>' + H.esc(s.nome) + '</strong></td>' +
          '<td>' +
            '<select class="regra-inp" data-grupo="seg-metodo" data-key="' + H.esc(k) + '">' +
              '<option value="padrao"' + (s.metodo === 'padrao' ? ' selected' : '') + '>Padrão (máx média 25–26 ou 26)</option>' +
              '<option value="media_25_26"' + (s.metodo === 'media_25_26' ? ' selected' : '') + '>Média 25–26 (segmento em alta)</option>' +
            '</select>' +
          '</td>' +
          '<td><input type="number" step="0.05" min="0.5" max="3" class="regra-inp" data-grupo="seg-fator" data-key="' + H.esc(k) + '" value="' + s.fatorRecuperacao + '" style="width:90px;" /></td>' +
          '<td>' + H.badgeConfianca(s.confianca) + '</td>' +
        '</tr>'
      );
    }).join('');

    // 3. Curvas (RP-08 / RX-02)
    var curvaKeys = Object.keys(cfg.curvas || {});
    var curvaRows = curvaKeys.map(function (k) {
      var c = cfg.curvas[k];
      return (
        '<tr>' +
          '<td><strong>' + H.esc(k) + '</strong></td>' +
          '<td><input type="number" step="0.01" min="0" max="2" class="regra-inp" data-grupo="curva-min" data-key="' + H.esc(k) + '" value="' + c.fatorMin + '" style="width:85px;" /></td>' +
          '<td><input type="number" step="0.01" min="0" max="5" class="regra-inp" data-grupo="curva-max" data-key="' + H.esc(k) + '" value="' + c.fatorMax + '" style="width:85px;" /></td>' +
          '<td><input type="number" step="1" min="1" max="60" class="regra-inp" data-grupo="curva-cob" data-key="' + H.esc(k) + '" value="' + c.coberturaLimiteMeses + '" style="width:85px;" /></td>' +
          '<td>' + H.badgeConfianca(c.confianca) + '<div class="small muted">' + H.esc(c.obs || '') + '</div></td>' +
        '</tr>'
      );
    }).join('');

    // 4. Prazos dos alertas (Seção 5)
    var alKeys = Object.keys(cfg.alertas || {});
    var alRows = alKeys.map(function (k) {
      var a = cfg.alertas[k];
      return (
        '<tr>' +
          '<td><strong>' + H.esc(a.id) + '</strong> (' + H.esc(a.regra) + ')</td>' +
          '<td>' + H.esc(a.nome) + '</td>' +
          '<td>' +
            '<select class="regra-inp" data-grupo="al-canal" data-key="' + H.esc(k) + '">' +
              '<option value="ambos"' + (a.canal === 'ambos' ? ' selected' : '') + '>E-mail + WhatsApp</option>' +
              '<option value="email"' + (a.canal === 'email' ? ' selected' : '') + '>Somente E-mail</option>' +
              '<option value="whatsapp"' + (a.canal === 'whatsapp' ? ' selected' : '') + '>Somente WhatsApp</option>' +
            '</select>' +
          '</td>' +
          '<td><input type="number" step="1" min="0" max="30" class="regra-inp" data-grupo="al-prazo" data-key="' + H.esc(k) + '" value="' + a.prazoDiasUteis + '" style="width:75px;" /> d.u.</td>' +
          '<td>' + H.esc(a.acaoSemResposta) + '</td>' +
          '<td>' + H.badgeConfianca(a.confianca) + '</td>' +
        '</tr>'
      );
    }).join('');

    container.innerHTML =
      '<div class="card">' +
        '<div class="card-header">' +
          '<div><h2>Regras de negócio configuráveis</h2><div class="small muted">Qualquer alteração recalcula parâmetros, estoque e alertas imediatamente. Legenda: ✅ Dito pelo diretor · ⚠️ Assumido · ❓ Pendente.</div></div>' +
          '<button type="button" class="btn btn-secondary" id="btn-restaurar-regras">Restaurar padrão</button>' +
        '</div>' +
      '</div>' +

      '<div class="grid-2">' +
        '<div class="card">' +
          '<div class="card-header"><h3>Parâmetros gerais e políticas</h3></div>' +
          '<div class="card-body" style="display:flex;flex-direction:column;gap:12px;">' +
            '<div class="field">' +
              '<label>Política de remoção de exceções (RP-05) ' + H.badgeConfianca(cfg.politicaExcecaoConfianca) + '</label>' +
              '<select id="reg-politica-excecao">' +
                '<option value="A_e_B"' + (cfg.politicaExcecao === 'A_e_B' ? ' selected' : '') + '>Remover só quando Sinal A e B (ou IQR indisponível) — Padrão</option>' +
                '<option value="apenas_A"' + (cfg.politicaExcecao === 'apenas_A' ? ' selected' : '') + '>Remover sempre que atingir Sinal A (limiar da faixa)</option>' +
              '</select>' +
            '</div>' +
            '<div class="grid-2">' +
              '<div class="field">' +
                '<label>Divergência máxima (%) (RP-11) ' + H.badgeConfianca(cfg.limiteDivergenciaConfianca) + '</label>' +
                '<input type="number" step="1" min="1" max="200" id="reg-div-pct" value="' + Math.round((cfg.limiteDivergenciaPct || 0.25) * 100) + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label>Tolerância de OP extra (%) (RE-03) ' + H.badgeConfianca(cfg.toleranciaOpConfianca) + '</label>' +
                '<input type="number" step="1" min="0" max="200" id="reg-tol-op" value="' + Math.round((cfg.toleranciaOpPct || 0.20) * 100) + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label>Média mínima curva C (RP-09) ' + H.badgeConfianca(cfg.curvaCMediaMinimaConfianca) + '</label>' +
                '<input type="number" step="1" min="0" max="100" id="reg-curva-c-min" value="' + (cfg.curvaCMediaMinima !== undefined ? cfg.curvaCMediaMinima : 10) + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label>Meta mínima diária produção (%) (A7) ' + H.badgeConfianca(cfg.producaoMetaMinConfianca) + '</label>' +
                '<input type="number" step="1" min="10" max="100" id="reg-prod-meta" value="' + Math.round((cfg.producaoMetaMinPct || 0.80) * 100) + '" />' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="card-header"><h3>Limiares por faixa de volume anual (RP-05)</h3></div>' +
          '<div class="table-wrap">' +
            '<table class="data-table">' +
              '<thead><tr><th>Faixa</th><th>Volume (T)</th><th>Limiar (pçs)</th><th>Confiança</th></tr></thead>' +
              '<tbody>' + faixasRows + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-header"><h3>Fatores mínimo, máximo e cobertura por curva (RP-08 / RX-02)</h3></div>' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr><th>Curva</th><th>Fator mín</th><th>Fator máx</th><th>Cobertura máx (meses)</th><th>Origem / Confiança</th></tr></thead>' +
            '<tbody>' + curvaRows + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-header"><h3>Método e fator de recuperação por segmento (RP-07)</h3></div>' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr><th>Segmento</th><th>Método de referência</th><th>Fator recuperação</th><th>Confiança</th></tr></thead>' +
            '<tbody>' + segRows + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-header"><h3>Prazos, canais dos alertas e templates de mensagem</h3></div>' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr><th>ID</th><th>Gatilho</th><th>Canal</th><th>Prazo (dias úteis)</th><th>Sem resposta</th><th>Confiança</th></tr></thead>' +
            '<tbody>' + alRows + '</tbody>' +
          '</table>' +
        '</div>' +
        '<div class="card-body grid-2">' +
          '<div class="field">' +
            '<label>Template WhatsApp</label>' +
            '<textarea id="reg-tpl-wpp" rows="3">' + H.esc(cfg.templatesMensagens.whatsapp) + '</textarea>' +
          '</div>' +
          '<div class="field">' +
            '<label>Assunto do E-mail</label>' +
            '<input type="text" id="reg-tpl-email-assunto" value="' + H.esc(cfg.templatesMensagens.emailAssunto) + '" />' +
            '<label style="margin-top:6px;">Corpo do E-mail</label>' +
            '<textarea id="reg-tpl-email-corpo" rows="4">' + H.esc(cfg.templatesMensagens.emailCorpo) + '</textarea>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Listeners
    container.querySelector('#btn-restaurar-regras').addEventListener('click', function () {
      root.PCPApp.restaurarRegrasPadrao();
    });

    function atualizarCampo(fn) {
      fn(cfg);
      root.PCPApp.atualizarConfig(cfg);
    }

    container.querySelector('#reg-politica-excecao').addEventListener('change', function (e) {
      atualizarCampo(function (c) { c.politicaExcecao = e.target.value; });
    });
    container.querySelector('#reg-div-pct').addEventListener('change', function (e) {
      atualizarCampo(function (c) { c.limiteDivergenciaPct = (Number(e.target.value) || 25) / 100; });
    });
    container.querySelector('#reg-tol-op').addEventListener('change', function (e) {
      atualizarCampo(function (c) { c.toleranciaOpPct = (Number(e.target.value) || 20) / 100; });
    });
    container.querySelector('#reg-curva-c-min').addEventListener('change', function (e) {
      atualizarCampo(function (c) { c.curvaCMediaMinima = Number(e.target.value) || 0; });
    });
    container.querySelector('#reg-prod-meta').addEventListener('change', function (e) {
      atualizarCampo(function (c) { c.producaoMetaMinPct = (Number(e.target.value) || 80) / 100; });
    });
    container.querySelector('#reg-tpl-wpp').addEventListener('change', function (e) {
      atualizarCampo(function (c) { c.templatesMensagens.whatsapp = e.target.value; });
    });
    container.querySelector('#reg-tpl-email-assunto').addEventListener('change', function (e) {
      atualizarCampo(function (c) { c.templatesMensagens.emailAssunto = e.target.value; });
    });
    container.querySelector('#reg-tpl-email-corpo').addEventListener('change', function (e) {
      atualizarCampo(function (c) { c.templatesMensagens.emailCorpo = e.target.value; });
    });

    container.querySelectorAll('.regra-inp').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var grupo = inp.getAttribute('data-grupo');
        var key = inp.getAttribute('data-key');
        var idx = Number(inp.getAttribute('data-idx'));
        atualizarCampo(function (c) {
          if (grupo === 'faixa') c.faixasExcecao[idx].limiar = Number(inp.value) || 1;
          else if (grupo === 'seg-metodo') c.segmentos[key].metodo = inp.value;
          else if (grupo === 'seg-fator') c.segmentos[key].fatorRecuperacao = Number(inp.value) || 1;
          else if (grupo === 'curva-min') c.curvas[key].fatorMin = Number(inp.value) || 0;
          else if (grupo === 'curva-max') c.curvas[key].fatorMax = Number(inp.value) || 0;
          else if (grupo === 'curva-cob') c.curvas[key].coberturaLimiteMeses = Number(inp.value) || 1;
          else if (grupo === 'al-canal') c.alertas[key].canal = inp.value;
          else if (grupo === 'al-prazo') {
            var d = Number(inp.value) || 0;
            c.alertas[key].prazoDiasUteis = d;
            c.alertas[key].prazoTexto = d === 0 ? 'mesmo dia' : (d === 1 ? '1 dia útil' : d + ' dias úteis');
          }
        });
      });
    });
  }

  root.PCPUIScreens = root.PCPUIScreens || {};
  root.PCPUIScreens.regras = renderizar;
}(typeof window !== 'undefined' ? window : this));
