(function (root) {
  'use strict';

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtNum(val, casas) {
    if (val === null || val === undefined || isNaN(Number(val))) return '—';
    var n = Number(val);
    var opts = {
      minimumFractionDigits: casas || 0,
      maximumFractionDigits: casas !== undefined ? casas : 1
    };
    return n.toLocaleString('pt-BR', opts);
  }

  function fmtInt(val) {
    if (val === null || val === undefined || isNaN(Number(val))) return '—';
    return Math.round(Number(val)).toLocaleString('pt-BR');
  }

  function fmtPct(val, casas) {
    if (val === null || val === undefined || isNaN(Number(val))) return '—';
    return (Number(val) * 100).toLocaleString('pt-BR', {
      minimumFractionDigits: casas || 0,
      maximumFractionDigits: casas !== undefined ? casas : 0
    }) + '%';
  }

  function fmtData(iso) {
    return root.PCPEngine.formatarDataBr(iso);
  }

  function fmtDataHora(iso) {
    return root.PCPAlerts.formatarDataHoraBr(iso);
  }

  function badgeConfianca(nivel) {
    if (nivel === 'dito') {
      return '<span class="badge badge-ok" title="Definido pelo diretor na reunião">✅ Dito pelo diretor</span>';
    }
    if (nivel === 'pendente') {
      return '<span class="badge badge-danger" title="Valor provisório — aguardando definição do diretor">❓ Pendente</span>';
    }
    return '<span class="badge badge-warn" title="Critério assumido para o protótipo — validar com o diretor">⚠️ Assumido</span>';
  }

  function badgeSeveridade(sev) {
    if (sev === 'crítica') return '<span class="badge badge-danger">Crítica</span>';
    if (sev === 'alta') return '<span class="badge badge-warn">Alta</span>';
    return '<span class="badge badge-info">Média</span>';
  }

  function badgeSituacaoAlerta(sit) {
    if (sit === 'respondido') return '<span class="badge badge-ok">Respondido</span>';
    if (sit === 'vencido') return '<span class="badge badge-danger">Vencido</span>';
    if (sit === 'enviado (simulado)') return '<span class="badge badge-info">Enviado (simulado)</span>';
    return '<span class="badge badge-warn">Pendente</span>';
  }

  /**
   * Ícone + seta visual de tendência (RP-06).
   */
  function badgeTendencia(rotulo) {
    if (rotulo === 'crescente') {
      return '<span class="trend-pill trend-up" title="Tendência de alta nos 3 anos">' +
        '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M10 3h4v4h-1.5V5.56L8.22 9.84 5.72 7.34 2.53 10.53l-1.06-1.06 4.25-4.25 2.5 2.5L11.44 4.5H10V3z"/></svg>' +
        'Crescente</span>';
    }
    if (rotulo === 'queda') {
      return '<span class="trend-pill trend-down" title="Tendência de queda nos 3 anos">' +
        '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M10 13h4V9h-1.5v1.44L8.22 6.16 5.72 8.66 2.53 5.47 1.47 6.53l4.25 4.25 2.5-2.5 3.22 3.22H10V13z"/></svg>' +
        'Queda</span>';
    }
    if (rotulo === 'neutra') {
      return '<span class="trend-pill trend-flat" title="Estável nos 3 anos">' +
        '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M2 7.25h9.44L9.22 5.03l1.06-1.06L14.31 8l-4.03 4.03-1.06-1.06 2.22-2.22H2v-1.5z"/></svg>' +
        'Neutra</span>';
    }
    if (rotulo === 'instável') {
      return '<span class="trend-pill trend-instavel" title="Oscilação entre anos">' +
        '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M2 5h12v1.5H2V5zm0 4.5h12V11H2V9.5z"/></svg>' +
        'Instável</span>';
    }
    return '<span class="trend-pill trend-flat">— N/A</span>';
  }

  /**
   * Mini gráfico SVG de barras para evolução 2024 -> 2025 -> 2026 (ajustados).
   */
  function svgSparkline3Anos(valores, rotuloTendencia) {
    var v = Array.isArray(valores) ? valores : [0, 0, 0];
    var max = Math.max.apply(null, v.concat([1]));
    var cor = '#64748b';
    if (rotuloTendencia === 'crescente') cor = '#15803d';
    else if (rotuloTendencia === 'queda') cor = '#b91c1c';
    else if (rotuloTendencia === 'instável') cor = '#d97706';

    var w = 44, h = 20, bw = 10, gap = 4;
    var bars = v.map(function (val, idx) {
      var bh = val > 0 ? Math.max(3, Math.round((val / max) * (h - 2))) : 1;
      var x = idx * (bw + gap) + 2;
      var y = h - bh;
      var opacity = idx === 2 ? '1' : (idx === 1 ? '0.72' : '0.45');
      return '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bh + '" rx="2" fill="' + cor + '" fill-opacity="' + opacity + '"><title>' + (2024 + idx) + ': ' + fmtInt(val) + '</title></rect>';
    }).join('');
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-label="Evolução 2024 a 2026">' + bars + '</svg>';
  }

  /**
   * Seta e barra de divergência entre Máx Atual e Máx Sugerido.
   */
  function badgeDivergencia(it) {
    if (it.divergencia === null || it.divergencia === undefined) return '—';
    var pct = fmtPct(it.divergencia, 0);
    if (!it.desatualizado) return '<span style="color:var(--ok);font-weight:600;">✓ ' + pct + '</span>';
    var subiu = !it.semParametro && it.maxSugerido > (it.maxAtual || 0);
    var seta = subiu ? '↑' : '↓';
    var cor = subiu ? 'var(--info)' : 'var(--danger)';
    return '<span style="color:' + cor + ';font-weight:700;" title="Direção da revisão do máximo">' + seta + ' ' + pct + '</span>';
  }

  /**
   * Barra de progresso visual para posição de estoque ou cobertura vs limite.
   */
  function barraCobertura(coberturaMeses, limiteMeses, semGiro) {
    if (semGiro || coberturaMeses === null) {
      return '<div class="gauge-track" title="Sem giro"><div class="gauge-fill" style="width:100%;background:var(--danger);opacity:0.45;"></div></div>';
    }
    var lim = limiteMeses || 6;
    var maxEscala = Math.max(lim * 2, coberturaMeses, 1);
    var pctFill = Math.min(100, Math.round((coberturaMeses / maxEscala) * 100));
    var pctLim = Math.min(100, Math.round((lim / maxEscala) * 100));
    var cor = coberturaMeses > lim * 2 ? 'var(--danger)' : (coberturaMeses > lim ? '#d97706' : 'var(--ok)');
    return '<div class="gauge-track" title="Cobertura: ' + fmtNum(coberturaMeses, 1) + 'm | Limite: ' + lim + 'm">' +
      '<div class="gauge-fill" style="width:' + pctFill + '%;background:' + cor + ';"></div>' +
      '<div class="gauge-marker" style="left:' + pctLim + '%;" title="Limite da curva (' + lim + 'm)"></div>' +
    '</div>';
  }

  /**
   * Gráfico SVG de barras dos 7 dias de produção por setor vs linha da meta (80% e 100%).
   */
  function svgSparklineProducao7Dias(series7Dias, metaMinPct) {
    var serie = Array.isArray(series7Dias) ? series7Dias : [];
    if (serie.length === 0) return '';
    var maxVal = Math.max.apply(null, serie.map(function (d) { return Math.max(d.kg, d.meta_kg); }).concat([1]));
    var w = 126, h = 36, pad = 2;
    var step = (w - pad * 2) / serie.length;
    var bw = Math.max(8, step - 4);
    var metaRef = serie[serie.length - 1].meta_kg || 0;
    var yMeta = h - Math.round((metaRef / maxVal) * (h - 6)) - 2;
    var yMin = h - Math.round(((metaRef * (metaMinPct || 0.8)) / maxVal) * (h - 6)) - 2;

    var bars = serie.map(function (d, i) {
      var bh = Math.max(3, Math.round((d.kg / maxVal) * (h - 6)));
      var x = Math.round(pad + i * step + 1);
      var y = h - bh - 2;
      var ating = d.meta_kg > 0 ? d.kg / d.meta_kg : 1;
      var fill = ating < (metaMinPct || 0.8) ? '#b91c1c' : (ating < 1 ? '#d97706' : '#15803d');
      return '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bh + '" rx="2" fill="' + fill + '"><title>' + fmtData(d.data) + ': ' + fmtInt(d.kg) + ' kg (meta ' + fmtInt(d.meta_kg) + ')</title></rect>';
    }).join('');

    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-label="Produção últimos 7 dias">' +
      '<line x1="0" y1="' + yMeta + '" x2="' + w + '" y2="' + yMeta + '" stroke="#64748b" stroke-dasharray="2 2" stroke-width="1" />' +
      '<line x1="0" y1="' + yMin + '" x2="' + w + '" y2="' + yMin + '" stroke="#b91c1c" stroke-opacity="0.45" stroke-dasharray="2 2" stroke-width="1" />' +
      bars +
    '</svg>';
  }

  /**
   * Gráfico SVG de comparação 2024–2026 (Bruto vs Ajustado) para o painel "Como chegamos nesse número".
   */
  function svgGraficoAnualDetalhe(analisesPorAno, anos) {
    var lista = (anos || [2024, 2025, 2026]).map(function (a) {
      var an = analisesPorAno[a] || { totalBruto: 0, totalAjustado: 0 };
      return { ano: a, bruto: an.totalBruto, ajustado: an.totalAjustado };
    });
    var maxV = Math.max.apply(null, lista.map(function (r) { return r.bruto; }).concat([1]));
    var w = 310, h = 92, barAreaH = 60, topPad = 14;
    var colW = w / lista.length;

    var grupos = lista.map(function (r, idx) {
      var cx = idx * colW + 18;
      var hBruto = r.bruto > 0 ? Math.max(4, Math.round((r.bruto / maxV) * barAreaH)) : 2;
      var hAj = r.ajustado > 0 ? Math.max(4, Math.round((r.ajustado / maxV) * barAreaH)) : 2;
      var yBruto = topPad + (barAreaH - hBruto);
      var yAj = topPad + (barAreaH - hAj);
      var temExc = r.bruto > r.ajustado;

      return (
        '<rect x="' + cx + '" y="' + yBruto + '" width="22" height="' + hBruto + '" rx="3" fill="' + (temExc ? '#fbbf24' : '#cbd5e1') + '"><title>' + r.ano + ' Total vendido: ' + fmtInt(r.bruto) + '</title></rect>' +
        '<rect x="' + (cx + 26) + '" y="' + yAj + '" width="22" height="' + hAj + '" rx="3" fill="#e30613"><title>' + r.ano + ' Venda normal: ' + fmtInt(r.ajustado) + '</title></rect>' +
        '<text x="' + (cx + 24) + '" y="' + (topPad + barAreaH + 14) + '" text-anchor="middle" font-size="11" fill="currentColor" font-weight="600">' + r.ano + '</text>' +
        '<text x="' + (cx + 37) + '" y="' + Math.max(10, yAj - 3) + '" text-anchor="middle" font-size="10" fill="currentColor">' + fmtInt(r.ajustado) + '</text>'
      );
    }).join('');

    return (
      '<svg width="100%" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="max-width:340px;display:block;">' + grupos + '</svg>' +
      '<div class="chart-legend">' +
        '<span><i class="legend-dot" style="background:#cbd5e1;"></i>Total vendido (amarelo = teve compra fora do comum)</span>' +
        '<span><i class="legend-dot" style="background:#e30613;"></i>Venda normal (usada no cálculo)</span>' +
      '</div>'
    );
  }

  function toast(msg) {
    var cont = document.getElementById('toast-container');
    if (!cont) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    cont.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3400);
  }

  /**
   * Renderiza lista de cards de pendência com ações diretas.
   */
  function renderPendenciaCards(pendencias, tituloOpcional) {
    if (!pendencias || pendencias.length === 0) return '';
    var html = '<div class="pendencias-stack">';
    if (tituloOpcional) {
      html += '<div class="small muted"><strong>' + esc(tituloOpcional) + '</strong></div>';
    }
    pendencias.forEach(function (p) {
      var cls = p.tipo === 'bloqueia' ? 'bloqueia' : 'degrada';
      var tag = p.tipo === 'bloqueia' ? 'Bloqueia cálculo' : 'Resultado parcial';
      html +=
        '<div class="pendencia-card ' + cls + '">' +
          '<div class="pendencia-info">' +
            '<span class="pendencia-tag">' + tag + '</span>' +
            '<div class="pendencia-msg">' + esc(p.mensagem) + '</div>' +
            '<div class="pendencia-sub">Impacto: ' + esc(p.calculo) + '</div>' +
          '</div>' +
          '<div class="pendencia-actions">' +
            '<button type="button" class="btn btn-sm btn-primary" data-acao-pendencia="importar" data-dataset="' + esc(p.dataset) + '">Importar planilha</button>' +
            '<button type="button" class="btn btn-sm btn-secondary" data-acao-pendencia="totvs" data-dataset="' + esc(p.dataset) + '">Conectar ao Totvs</button>' +
            '<button type="button" class="btn btn-sm btn-secondary" data-acao-pendencia="mock" data-dataset="' + esc(p.dataset) + '">Usar dados de exemplo</button>' +
          '</div>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function ligarEventosPendencias(container) {
    if (!container) return;
    container.querySelectorAll('[data-acao-pendencia]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var acao = btn.getAttribute('data-acao-pendencia');
        var datasetId = btn.getAttribute('data-dataset');
        if (acao === 'importar') {
          abrirModalImportacao(datasetId);
        } else if (acao === 'totvs') {
          abrirModalTotvs(datasetId);
        } else if (acao === 'mock') {
          root.PCPApp.usarMock(datasetId);
        }
      });
    });
  }

  function abrirModal(titulo, bodyHtml, footerHtml) {
    var backdrop = document.getElementById('modal-backdrop');
    document.getElementById('modal-titulo').textContent = titulo;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml || '';
    backdrop.hidden = false;
  }

  function fecharModal() {
    var backdrop = document.getElementById('modal-backdrop');
    backdrop.hidden = true;
    document.getElementById('modal-body').innerHTML = '';
    document.getElementById('modal-footer').innerHTML = '';
  }

  /**
   * Modal completo de Importação de Planilha (.xlsx / .csv) com:
   * - botão baixar modelo
   * - pré-visualização das 10 primeiras linhas
   * - mapeamento de colunas
   * - validação por linha em linguagem simples
   */
  function abrirModalImportacao(datasetId) {
    var esquema = root.PCPDataSources.ESQUEMAS[datasetId];
    if (!esquema) return;

    var estadoImport = {
      lido: null,
      validacao: null
    };

    var bodyHtml =
      '<div class="card-body" style="padding:0;">' +
        '<p class="muted" style="margin-top:0;">' + esc(esquema.descricao) + '</p>' +
        '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px;">' +
          '<input type="file" id="imp-arquivo" accept=".xlsx,.xls,.csv" />' +
          '<button type="button" class="btn btn-sm btn-secondary" id="imp-baixar-modelo">Baixar modelo de planilha</button>' +
        '</div>' +
        (typeof window.XLSX === 'undefined'
          ? '<div class="pendencia-card degrada" style="margin-bottom:12px;"><div class="pendencia-info"><div class="pendencia-msg">CDN do SheetJS indisponível</div><div class="pendencia-sub">Arquivos .csv continuam funcionando normalmente; para .xlsx é necessário acesso à CDN.</div></div></div>'
          : '') +
        '<div id="imp-area-mapeamento"></div>' +
        '<div id="imp-area-erros"></div>' +
        '<div id="imp-area-preview"></div>' +
      '</div>';

    var footerHtml =
      '<button type="button" class="btn btn-secondary" id="imp-cancelar">Cancelar</button>' +
      '<button type="button" class="btn btn-primary" id="imp-confirmar" disabled>Confirmar importação</button>';

    abrirModal('Importar planilha — ' + esquema.nome, bodyHtml, footerHtml);

    document.getElementById('imp-cancelar').addEventListener('click', fecharModal);
    document.getElementById('imp-baixar-modelo').addEventListener('click', function () {
      var fmt = root.PCPDataSources.baixarModeloPlanilha(datasetId);
      toast('Modelo de ' + datasetId + ' baixado (' + fmt + ').');
    });

    function atualizarPreviewEValidacao() {
      if (!estadoImport.lido) return;
      var mapeamento = {};
      esquema.campos.forEach(function (c) {
        var sel = document.getElementById('map-' + c.nome);
        mapeamento[c.nome] = sel ? sel.value : '';
      });

      var res = root.PCPDataSources.validarEConverter(estadoImport.lido.linhasBrutas, mapeamento, datasetId);
      estadoImport.validacao = res;

      var errosEl = document.getElementById('imp-area-erros');
      if (res.erros.length > 0) {
        var listaErros = res.erros.slice(0, 8).map(function (e) {
          return '<li>' + esc(e.mensagem) + '</li>';
        }).join('');
        errosEl.innerHTML =
          '<div class="pendencia-card bloqueia" style="margin:10px 0;">' +
            '<div class="pendencia-info">' +
              '<span class="pendencia-tag">' + res.erros.length + ' erro(s) encontrado(s)</span>' +
              '<ul style="margin:6px 0 0 18px;padding:0;">' + listaErros + '</ul>' +
              (res.erros.length > 8 ? '<div class="small muted">... e mais ' + (res.erros.length - 8) + ' linha(s).</div>' : '') +
            '</div>' +
          '</div>';
      } else {
        errosEl.innerHTML =
          '<div class="badge badge-ok" style="margin:8px 0;">✓ ' + res.linhasValidas.length + ' linha(s) válidas prontas para importar</div>';
      }

      var previewEl = document.getElementById('imp-area-preview');
      var primeiras10 = res.linhasValidas.slice(0, 10);
      if (primeiras10.length > 0) {
        var cols = esquema.campos.map(function (c) { return c.nome; });
        var ths = cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('');
        var trs = primeiras10.map(function (r) {
          return '<tr>' + cols.map(function (c) {
            return '<td>' + esc(r[c] !== undefined && r[c] !== null ? r[c] : '') + '</td>';
          }).join('') + '</tr>';
        }).join('');
        previewEl.innerHTML =
          '<div class="small muted" style="margin:8px 0 4px;"><strong>Pré-visualização (primeiras ' + primeiras10.length + ' linhas convertidas):</strong></div>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody></table></div>';
      } else {
        previewEl.innerHTML = '';
      }

      document.getElementById('imp-confirmar').disabled = res.linhasValidas.length === 0;
    }

    document.getElementById('imp-arquivo').addEventListener('change', async function (ev) {
      var file = ev.target.files && ev.target.files[0];
      if (!file) return;
      try {
        var lido = await root.PCPDataSources.lerArquivoPlanilha(file, datasetId);
        estadoImport.lido = lido;

        var opcoesCab = '<option value="">(não mapear)</option>' +
          lido.cabecalhos.map(function (h) {
            return '<option value="' + esc(h) + '">' + esc(h) + '</option>';
          }).join('');

        var mapHtml = '<div class="step-box"><h4>Mapeamento de colunas (' + esc(lido.nomeArquivo) + ' — ' + lido.linhasBrutas.length + ' linhas)</h4><div class="grid-2">';
        esquema.campos.forEach(function (c) {
          mapHtml +=
            '<div class="field">' +
              '<label for="map-' + c.nome + '">' + esc(c.rotulo) + (c.obrigatorio ? ' *' : ' (opcional)') + '</label>' +
              '<select id="map-' + c.nome + '">' + opcoesCab + '</select>' +
            '</div>';
        });
        mapHtml += '</div></div>';

        document.getElementById('imp-area-mapeamento').innerHTML = mapHtml;
        esquema.campos.forEach(function (c) {
          var sel = document.getElementById('map-' + c.nome);
          if (sel && lido.mapeamento[c.nome]) {
            sel.value = lido.mapeamento[c.nome];
          }
          if (sel) sel.addEventListener('change', atualizarPreviewEValidacao);
        });

        atualizarPreviewEValidacao();
      } catch (err) {
        document.getElementById('imp-area-mapeamento').innerHTML = '';
        document.getElementById('imp-area-preview').innerHTML = '';
        document.getElementById('imp-area-erros').innerHTML =
          '<div class="pendencia-card bloqueia"><div class="pendencia-info"><div class="pendencia-msg">' + esc(err.message) + '</div></div></div>';
      }
    });

    document.getElementById('imp-confirmar').addEventListener('click', function () {
      if (!estadoImport.validacao || estadoImport.validacao.linhasValidas.length === 0) return;
      var salvo = root.PCPDataSources.salvarArquivoEmMemoria(
        datasetId,
        estadoImport.validacao.linhasValidas,
        estadoImport.lido.nomeArquivo
      );
      if (salvo.avisoQuota) {
        toast(salvo.avisoQuota);
      } else {
        toast('Planilha carregada em "' + esquema.nome + '" (' + estadoImport.validacao.linhasValidas.length + ' linhas).');
      }
      fecharModal();
      root.PCPApp.definirFonteDataset(datasetId, 'planilha');
    });
  }

  /**
   * Modal para configurar, testar em tempo real e conectar o adaptador TotvsSource.
   */
  function abrirModalTotvs(datasetId) {
    var cfgTotvs = root.PCPDataSources.obterConfigTotvs();
    var dsTestePadrao = datasetId || 'itens';
    var seletorDatasetHtml = datasetId
      ? ''
      : '<div class="field">' +
          '<label for="totvs-ds-teste">Dataset para testar</label>' +
          '<select id="totvs-ds-teste">' +
            '<option value="itens">itens (/pcp/itens)</option>' +
            '<option value="vendas">vendas (/pcp/vendas)</option>' +
            '<option value="estoque">estoque (/pcp/estoque)</option>' +
            '<option value="producao">producao (/pcp/producao)</option>' +
          '</select>' +
        '</div>';

    var bodyHtml =
      '<p class="muted" style="margin-top:0;">Configure o endpoint REST intermediário (ou Protheus REST) para carregar <strong>' + esc(datasetId || 'os datasets') + '</strong> e teste a comunicação antes de salvar.</p>' +
      '<div class="field">' +
        '<label for="totvs-url">URL base da API</label>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
          '<input type="url" id="totvs-url" style="flex:1;min-width:240px;" placeholder="Ex.: https://erp.empresa.local/api" value="' + esc(cfgTotvs.baseUrl) + '" />' +
          '<button type="button" class="btn btn-neon-info" id="totvs-testar">Testar API</button>' +
        '</div>' +
      '</div>' +
      seletorDatasetHtml +
      '<div class="field">' +
        '<label for="totvs-token">Token Bearer (opcional)</label>' +
        '<input type="password" id="totvs-token" placeholder="Token de autenticação" value="' + esc(cfgTotvs.token) + '" />' +
      '</div>' +
      '<div id="totvs-teste-resultado"></div>' +
      '<div class="step-box"><h4>Contrato esperado (GET {baseUrl}/pcp/<span id="totvs-contrato-ds">' + esc(dsTestePadrao) + '</span>)</h4>' +
        '<p class="small muted">Retorno JSON como array de objetos ou <code>{ "linhas": [...], "atualizadoEm": "ISO" }</code> com os mesmos campos da planilha. Sem URL configurada, a tela exibe aviso seguro e não quebra.</p>' +
      '</div>';

    var footerHtml =
      '<button type="button" class="btn btn-secondary" id="totvs-cancelar">Cancelar</button>' +
      '<button type="button" class="btn btn-primary" id="totvs-salvar">' + (datasetId ? 'Conectar este dataset ao Totvs' : 'Salvar configuração Totvs') + '</button>';

    abrirModal('Conectar ao Totvs (Adaptador REST)', bodyHtml, footerHtml);

    var selDs = document.getElementById('totvs-ds-teste');
    if (selDs) {
      selDs.addEventListener('change', function () {
        var elDs = document.getElementById('totvs-contrato-ds');
        if (elDs) elDs.textContent = selDs.value;
      });
    }

    document.getElementById('totvs-testar').addEventListener('click', async function () {
      var btnTestar = document.getElementById('totvs-testar');
      var resEl = document.getElementById('totvs-teste-resultado');
      var url = document.getElementById('totvs-url').value;
      var token = document.getElementById('totvs-token').value;
      var dsAlvo = selDs ? selDs.value : dsTestePadrao;

      btnTestar.disabled = true;
      btnTestar.textContent = 'Testando...';
      resEl.innerHTML = '<div class="step-box"><p class="muted">Consultando <code>' + esc(url.replace(/\/+$/, '') + '/pcp/' + dsAlvo) + '</code>...</p></div>';

      var res = await root.PCPDataSources.testarConexaoTotvs(url, token, dsAlvo);
      btnTestar.disabled = false;
      btnTestar.textContent = 'Testar API';

      if (res.ok) {
        var avisoCampos = res.camposFaltantes && res.camposFaltantes.length > 0
          ? '<div class="small" style="color:var(--warn);margin-top:4px;">Campos obrigatórios ausentes na 1ª linha: <code>' + esc(res.camposFaltantes.join(', ')) + '</code></div>'
          : '<div class="small" style="color:var(--ok);margin-top:4px;">✓ Estrutura compatível com o esquema esperado (' + res.totalLinhas + ' registro(s)).</div>';
        resEl.innerHTML =
          '<div class="pendencia-card" style="border-left:5px solid var(--ok);background:var(--ok-soft);">' +
            '<div class="pendencia-info">' +
              '<span class="badge badge-ok">API respondeu HTTP ' + res.status + ' · ' + res.latenciaMs + ' ms</span>' +
              '<div class="pendencia-msg" style="margin-top:4px;">Conexão validada em ' + esc(res.url) + '</div>' +
              avisoCampos +
            '</div>' +
          '</div>';
      } else {
        resEl.innerHTML =
          '<div class="pendencia-card bloqueia">' +
            '<div class="pendencia-info">' +
              '<span class="pendencia-tag">Falha no teste' + (res.status ? ' (HTTP ' + res.status + ')' : '') + '</span>' +
              '<div class="pendencia-msg">' + esc(res.erro) + '</div>' +
              (res.url ? '<div class="small muted">Endpoint testado: <code>' + esc(res.url) + '</code>' + (res.latenciaMs ? ' (' + res.latenciaMs + ' ms)' : '') + '</div>' : '') +
              (res.dica ? '<div class="small muted" style="margin-top:4px;">' + esc(res.dica) + '</div>' : '') +
            '</div>' +
          '</div>';
      }
    });

    document.getElementById('totvs-cancelar').addEventListener('click', fecharModal);
    document.getElementById('totvs-salvar').addEventListener('click', function () {
      var url = document.getElementById('totvs-url').value;
      var token = document.getElementById('totvs-token').value;
      root.PCPDataSources.salvarConfigTotvs({ baseUrl: url, token: token });
      fecharModal();
      if (datasetId) {
        root.PCPApp.definirFonteDataset(datasetId, 'totvs');
      } else {
        toast('Configuração do Totvs salva.');
        root.PCPApp.recalcular();
      }
    });
  }

  /**
   * Modal popup para configurar o número remetente do WhatsApp (whatsapp-web.js),
   * vincular via QR Code e testar envio em tempo real.
   */
  function abrirModalWhatsApp(state) {
    var W = root.PCPWhatsApp;
    var U = root.PCPUsers;
    if (!W) return;

    var cfg = W.carregarConfig();
    var usersList = (state && state.usersState && state.usersState.usuarios) || (U ? U.carregarEstado().usuarios : []);
    var ativos = usersList.filter(function (u) { return u.ativo && u.whatsapp; });

    function badgeStatusWpp(st) {
      if (st === 'conectado') return '<span class="badge badge-ok">Conectado (' + esc(cfg.numeroRemetente || 'sessão ativa') + ')</span>';
      if (st === 'aguardando_qr') return '<span class="badge badge-warn">Aguardando leitura do QR Code</span>';
      return '<span class="badge badge-muted">Desconectado (Modo Demonstração)</span>';
    }

    var opcoesDestino = ativos.map(function (u) {
      return '<option value="' + esc(u.whatsapp) + '" data-nome="' + esc(u.nome + ' (' + u.perfil + ')') + '">' +
        esc(u.nome + ' — ' + u.perfil + ' (' + u.whatsapp + ')') +
      '</option>';
    }).join('') + '<option value="__custom__">Outro número manual...</option>';

    var bodyHtml =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
        '<div id="wpp-status-badge">' + badgeStatusWpp(cfg.statusConexao) + '</div>' +
        '<span class="badge badge-info">Lib: whatsapp-web.js (LocalAuth)</span>' +
      '</div>' +

      '<div class="pendencia-card degrada" style="margin:0;">' +
        '<div class="pendencia-info">' +
          '<div class="pendencia-msg">Ambiente atual: Modo Demonstração (sem servidor Node.js / banco conectado)</div>' +
          '<div class="pendencia-sub">Configure aqui o número remetente oficial e valide o fluxo. Quando o serviço Node com <code>whatsapp-web.js</code> estiver rodando, alterne para "Servidor Bridge".</div>' +
        '</div>' +
      '</div>' +

      '<div class="grid-2">' +
        '<div class="field">' +
          '<label for="wpp-numero">Número do WhatsApp remetente</label>' +
          '<input type="tel" id="wpp-numero" placeholder="+55 11 99999-0000" value="' + esc(cfg.numeroRemetente) + '" />' +
        '</div>' +
        '<div class="field">' +
          '<label for="wpp-sessao">ID da sessão (LocalAuth)</label>' +
          '<input type="text" id="wpp-sessao" placeholder="fama-pcp-remetente" value="' + esc(cfg.nomeSessao) + '" />' +
        '</div>' +
      '</div>' +

      '<div class="grid-2">' +
        '<div class="field">' +
          '<label for="wpp-modo">Modo de operação</label>' +
          '<select id="wpp-modo">' +
            '<option value="demo"' + (cfg.modo === 'demo' ? ' selected' : '') + '>Modo Demonstração (Simulado em tempo real)</option>' +
            '<option value="bridge"' + (cfg.modo === 'bridge' ? ' selected' : '') + '>Servidor Bridge Node.js (whatsapp-web.js real)</option>' +
          '</select>' +
        '</div>' +
        '<div class="field">' +
          '<label for="wpp-bridge-url">URL do Bridge whatsapp-web.js</label>' +
          '<input type="url" id="wpp-bridge-url" placeholder="http://localhost:3001" value="' + esc(cfg.bridgeUrl) + '" />' +
        '</div>' +
      '</div>' +

      '<div class="step-box" style="margin:0;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
          '<div><h4 style="margin:0;">1. Vincular número remetente (QR Code)</h4><div class="small muted">Gera ou consulta o QR Code do <code>whatsapp-web.js</code> para autenticar o aparelho.</div></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-sm btn-secondary" id="wpp-btn-qr">Gerar / Verificar QR Code</button>' +
            '<button type="button" class="btn btn-sm btn-success" id="wpp-btn-simular-scan" hidden>Simular leitura do QR</button>' +
          '</div>' +
        '</div>' +
        '<div id="wpp-qr-area" style="margin-top:10px;"></div>' +
      '</div>' +

      '<div class="step-box" style="margin:0;">' +
        '<h4>2. Teste de envio em tempo real</h4>' +
        '<div class="grid-2">' +
          '<div class="field">' +
            '<label for="wpp-teste-dest-sel">Destinatário (Usuário cadastrado)</label>' +
            '<select id="wpp-teste-dest-sel">' + opcoesDestino + '</select>' +
          '</div>' +
          '<div class="field" id="wpp-teste-num-wrap" style="display:none;">' +
            '<label for="wpp-teste-num-custom">Número manual (com DDD)</label>' +
            '<input type="tel" id="wpp-teste-num-custom" placeholder="+55 11 98888-7777" />' +
          '</div>' +
        '</div>' +
        '<div class="field" style="margin-top:8px;">' +
          '<label for="wpp-teste-msg">Mensagem de teste</label>' +
          '<textarea id="wpp-teste-msg" rows="2">⚠️ [TESTE PCP Fama] Conexão WhatsApp validada. Alerta de exemplo: MOLA-0001 com estoque físico zerado.</textarea>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap;">' +
          '<span class="small muted" id="wpp-chatid-preview"></span>' +
          '<button type="button" class="btn btn-neon-info" id="wpp-btn-enviar-teste">Enviar teste em tempo real</button>' +
        '</div>' +
        '<div id="wpp-teste-feedback" style="margin-top:10px;"></div>' +
        '<div class="small muted" style="margin-top:8px;"><strong>Histórico recente de testes:</strong></div>' +
        '<div class="wpp-test-log" id="wpp-test-log"></div>' +
      '</div>';

    var footerHtml =
      '<button type="button" class="btn btn-secondary" id="wpp-fechar">Fechar</button>' +
      '<button type="button" class="btn btn-primary" id="wpp-salvar">Salvar configuração WhatsApp</button>';

    abrirModal('Configurar WhatsApp Remetente (whatsapp-web.js)', bodyHtml, footerHtml);

    function lerCamposFormulario() {
      cfg.numeroRemetente = document.getElementById('wpp-numero').value.trim();
      cfg.nomeSessao = document.getElementById('wpp-sessao').value.trim() || 'fama-pcp-remetente';
      cfg.modo = document.getElementById('wpp-modo').value;
      cfg.bridgeUrl = document.getElementById('wpp-bridge-url').value.trim().replace(/\/+$/, '');
      return cfg;
    }

    function atualizarPreviewChatId() {
      var sel = document.getElementById('wpp-teste-dest-sel');
      var customWrap = document.getElementById('wpp-teste-num-wrap');
      var num = sel.value === '__custom__'
        ? document.getElementById('wpp-teste-num-custom').value
        : sel.value;
      customWrap.style.display = sel.value === '__custom__' ? 'flex' : 'none';
      var cid = W.normalizarChatId(num);
      document.getElementById('wpp-chatid-preview').innerHTML = cid
        ? ('chatId alvo: <code>' + esc(cid) + '</code>')
        : 'Informe um telefone válido para gerar o chatId.';
    }

    function renderizarLog() {
      var logEl = document.getElementById('wpp-test-log');
      if (!cfg.logs || cfg.logs.length === 0) {
        logEl.textContent = 'Nenhum envio de teste registrado nesta sessão.';
        return;
      }
      logEl.innerHTML = cfg.logs.slice(0, 6).map(function (l) {
        return '[' + esc(fmtDataHora(l.data)) + '] ' + esc(l.status) + ' · De: ' + esc(l.de) + ' → ' + esc(l.nomeDestino) + ' (' + esc(l.chatId) + ') · ' + l.latenciaMs + 'ms';
      }).join('<br>');
    }

    atualizarPreviewChatId();
    renderizarLog();

    document.getElementById('wpp-teste-dest-sel').addEventListener('change', atualizarPreviewChatId);
    document.getElementById('wpp-teste-num-custom').addEventListener('input', atualizarPreviewChatId);

    document.getElementById('wpp-btn-qr').addEventListener('click', async function () {
      lerCamposFormulario();
      var qrArea = document.getElementById('wpp-qr-area');
      var btnScan = document.getElementById('wpp-btn-simular-scan');
      qrArea.innerHTML = '<div class="small muted">Consultando sessão <code>' + esc(cfg.nomeSessao) + '</code>...</div>';

      var res = await W.verificarOuGerarQr(cfg);
      if (!res.ok) {
        btnScan.hidden = true;
        qrArea.innerHTML = '<div class="pendencia-card bloqueia" style="margin:0;"><div class="pendencia-info"><div class="pendencia-msg">' + esc(res.erro) + '</div></div></div>';
        return;
      }

      if (res.conectado) {
        cfg.statusConexao = 'conectado';
        cfg.conectadoEm = new Date().toISOString();
        W.salvarConfig(cfg);
        document.getElementById('wpp-status-badge').innerHTML = badgeStatusWpp(cfg.statusConexao);
        btnScan.hidden = true;
        qrArea.innerHTML = '<div class="badge badge-ok">✓ Sessão whatsapp-web.js já autenticada (' + esc(res.numeroConectado) + ')</div>';
        if (root.PCPApp && root.PCPApp.atualizarStatusWhatsApp) root.PCPApp.atualizarStatusWhatsApp(cfg);
        return;
      }

      cfg.statusConexao = 'aguardando_qr';
      W.salvarConfig(cfg);
      document.getElementById('wpp-status-badge').innerHTML = badgeStatusWpp(cfg.statusConexao);

      var qrVisual = res.qrDataUrl
        ? '<img src="' + esc(res.qrDataUrl) + '" alt="QR Code WhatsApp" style="width:148px;height:148px;" />'
        : W.gerarQrSvgSimulado(res.qrText);

      btnScan.hidden = !res.simulado;
      qrArea.innerHTML =
        '<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;">' +
          '<div class="qr-box">' + qrVisual + '</div>' +
          '<div style="flex:1;min-width:200px;">' +
            '<strong>' + (res.simulado ? 'QR Code Simulado (Modo Demo)' : 'QR Code ao vivo do whatsapp-web.js') + '</strong>' +
            '<p class="small muted" style="margin:4px 0;">Abra o WhatsApp no aparelho remetente (<strong>' + esc(cfg.numeroRemetente || 'informe o número') + '</strong>) → Dispositivos conectados → Conectar aparelho.</p>' +
            (res.simulado ? '<p class="small" style="color:var(--warn);margin:4px 0;">No Modo Demonstração, clique em <strong>"Simular leitura do QR"</strong> para testar o estado conectado.</p>' : '') +
          '</div>' +
        '</div>';
    });

    document.getElementById('wpp-btn-simular-scan').addEventListener('click', function () {
      lerCamposFormulario();
      cfg.statusConexao = 'conectado';
      cfg.conectadoEm = new Date().toISOString();
      W.salvarConfig(cfg);
      document.getElementById('wpp-status-badge').innerHTML = badgeStatusWpp(cfg.statusConexao);
      document.getElementById('wpp-btn-simular-scan').hidden = true;
      document.getElementById('wpp-qr-area').innerHTML =
        '<div class="badge badge-ok">✓ Número ' + esc(cfg.numeroRemetente || 'remetente') + ' vinculado em Modo Demonstração (sessão ' + esc(cfg.nomeSessao) + ').</div>';
      if (root.PCPApp && root.PCPApp.atualizarStatusWhatsApp) root.PCPApp.atualizarStatusWhatsApp(cfg);
      toast('WhatsApp remetente vinculado (simulação).');
    });

    document.getElementById('wpp-btn-enviar-teste').addEventListener('click', async function () {
      lerCamposFormulario();
      var btn = document.getElementById('wpp-btn-enviar-teste');
      var sel = document.getElementById('wpp-teste-dest-sel');
      var num = sel.value === '__custom__'
        ? document.getElementById('wpp-teste-num-custom').value
        : sel.value;
      var opt = sel.options[sel.selectedIndex];
      var nomeDest = sel.value === '__custom__' ? num : ((opt && opt.getAttribute('data-nome')) || num);
      var msg = document.getElementById('wpp-teste-msg').value;
      var fbEl = document.getElementById('wpp-teste-feedback');

      btn.disabled = true;
      btn.textContent = 'Enviando...';
      var res = await W.enviarTeste(cfg, num, nomeDest, msg);
      btn.disabled = false;
      btn.textContent = 'Enviar teste em tempo real';

      if (res.ok) {
        fbEl.innerHTML =
          '<div class="pendencia-card" style="border-left:5px solid var(--ok);background:var(--ok-soft);margin:0;">' +
            '<div class="pendencia-info">' +
              '<span class="badge badge-ok">' + (res.simulado ? 'Simulação enviada em ' + res.latenciaMs + 'ms' : 'Enviado via whatsapp-web.js em ' + res.latenciaMs + 'ms') + '</span>' +
              '<div class="small" style="margin-top:6px;">Payload <code>client.sendMessage</code>: <code>' + esc(JSON.stringify(res.payload)) + '</code></div>' +
            '</div>' +
          '</div>';
        renderizarLog();
        toast(res.simulado ? 'Teste simulado registrado.' : 'Mensagem enviada via whatsapp-web.js!');
      } else {
        fbEl.innerHTML =
          '<div class="pendencia-card bloqueia" style="margin:0;"><div class="pendencia-info"><div class="pendencia-msg">' + esc(res.erro) + '</div></div></div>';
      }
    });

    document.getElementById('wpp-fechar').addEventListener('click', fecharModal);
    document.getElementById('wpp-salvar').addEventListener('click', function () {
      lerCamposFormulario();
      W.salvarConfig(cfg);
      if (root.PCPApp && root.PCPApp.atualizarStatusWhatsApp) root.PCPApp.atualizarStatusWhatsApp(cfg);
      fecharModal();
      toast('Configuração de WhatsApp salva.');
    });
  }

  root.PCPUIHelpers = {
    esc: esc,
    fmtNum: fmtNum,
    fmtInt: fmtInt,
    fmtPct: fmtPct,
    fmtData: fmtData,
    fmtDataHora: fmtDataHora,
    badgeConfianca: badgeConfianca,
    badgeSeveridade: badgeSeveridade,
    badgeSituacaoAlerta: badgeSituacaoAlerta,
    badgeTendencia: badgeTendencia,
    svgSparkline3Anos: svgSparkline3Anos,
    badgeDivergencia: badgeDivergencia,
    barraCobertura: barraCobertura,
    svgSparklineProducao7Dias: svgSparklineProducao7Dias,
    svgGraficoAnualDetalhe: svgGraficoAnualDetalhe,
    toast: toast,
    renderPendenciaCards: renderPendenciaCards,
    ligarEventosPendencias: ligarEventosPendencias,
    abrirModal: abrirModal,
    fecharModal: fecharModal,
    abrirModalImportacao: abrirModalImportacao,
    abrirModalTotvs: abrirModalTotvs,
    abrirModalWhatsApp: abrirModalWhatsApp
  };
}(typeof window !== 'undefined' ? window : this));
