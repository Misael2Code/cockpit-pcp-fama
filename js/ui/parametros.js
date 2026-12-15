(function (root) {
  'use strict';

  var filtroSegmento = '';
  var filtroCurva = '';
  var filtroStatus = '';
  var itemSelecionadoCod = null;
  var drawerAberto = false;
  var escListenerLigado = false;

  function criarBotaoFx(idFx, formulaHtml) {
    return (
      '<span class="fx-wrap">' +
        '<button type="button" class="fx-btn" data-fx-toggle="' + idFx + '" title="Passar o mouse ou clicar para ver a fórmula técnica" aria-expanded="false" aria-controls="' + idFx + '">ƒx</button>' +
      '</span>'
    );
  }

  function criarPopoverFx(idFx, formulaHtml) {
    return '<div class="fx-popover" id="' + idFx + '" data-fx-pinned="false">' + formulaHtml + '</div>';
  }

  function ligarEventosFx(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('[data-fx-toggle]').forEach(function (btn) {
      var targetId = btn.getAttribute('data-fx-toggle');
      var pop = rootEl.querySelector('#' + targetId);
      if (!pop) return;

      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var pinned = pop.getAttribute('data-fx-pinned') === 'true';
        var nextPinned = !pinned;
        pop.setAttribute('data-fx-pinned', nextPinned ? 'true' : 'false');
        pop.classList.toggle('open', nextPinned);
        btn.classList.toggle('active', nextPinned);
        btn.setAttribute('aria-expanded', nextPinned ? 'true' : 'false');
      });

      btn.addEventListener('mouseenter', function () {
        if (pop.getAttribute('data-fx-pinned') !== 'true') {
          pop.classList.add('open');
        }
      });

      btn.addEventListener('mouseleave', function () {
        if (pop.getAttribute('data-fx-pinned') !== 'true') {
          pop.classList.remove('open');
        }
      });
    });
  }

  function descreverCurvaSimples(curva) {
    if (!curva) return 'giro padrão';
    if (curva.indexOf('A') === 0) return 'alta saída (vende todo mês)';
    if (curva.indexOf('B') === 0) return 'saída média (vende com frequência)';
    return 'baixa saída (vende poucas vezes ao ano)';
  }

  function descreverComparacaoAtual(it, H) {
    if (it.semParametro) {
      return {
        valor: 'Sob pedido',
        dica: 'Sem estoque mínimo/máximo fixo.'
      };
    }
    if (it.minAtual === null || it.maxAtual === null) {
      return {
        valor: 'Novo',
        dica: 'Ainda não há mínimo/máximo cadastrado no ERP para comparar.'
      };
    }
    var atualTxt = H.fmtInt(it.minAtual) + ' / ' + H.fmtInt(it.maxAtual);
    if (!it.desatualizado) {
      return {
        valor: '✓ Alinhado',
        dica: 'Hoje no ERP: ' + atualTxt + '. Está bem próximo do ideal.'
      };
    }
    var subiu = it.maxSugerido > it.maxAtual;
    var pct = H.fmtPct(it.divergencia, 0);
    return {
      valor: (subiu ? '↑ Aumentar ' : '↓ Reduzir ') + pct,
      dica: 'Hoje no ERP está ' + atualTxt + '. Sugerimos ajustar para ' + H.fmtInt(it.minSugerido) + ' / ' + H.fmtInt(it.maxSugerido) + '.'
    };
  }

  function construirConteudoDrawer(it, config) {
    var H = root.PCPUIHelpers;
    if (!it) {
      return '<div class="muted">Selecione um item na lista para ver a explicação.</div>';
    }

    var comp = descreverComparacaoAtual(it, H);
    var minHero = it.semParametro ? '—' : H.fmtInt(it.minSugerido);
    var maxHero = it.semParametro ? '—' : H.fmtInt(it.maxSugerido);
    var minHint = it.semParametro
      ? 'Produzir só quando o cliente pedir.'
      : (it.regraZeroAplicada ? 'Item de giro muito baixo (zerado).' : 'Quando chegar nisso, hora de produzir.');
    var maxHint = it.semParametro
      ? 'Sem estoque parado na prateleira.'
      : (it.regraZeroAplicada ? 'Não manter estoque parado.' : 'Limite ideal para não sobrar nem faltar.');

    var heroHtml =
      '<div class="explain-hero">' +
        '<div class="explain-hero-card highlight">' +
          '<span class="explain-hero-label">Mínimo sugerido</span>' +
          '<span class="explain-hero-val">' + minHero + (it.semParametro ? '' : ' <small style="font-size:13px;font-weight:600;">pçs</small>') + '</span>' +
          '<span class="explain-hero-hint">' + H.esc(minHint) + '</span>' +
        '</div>' +
        '<div class="explain-hero-card highlight">' +
          '<span class="explain-hero-label">Máximo sugerido</span>' +
          '<span class="explain-hero-val">' + maxHero + (it.semParametro ? '' : ' <small style="font-size:13px;font-weight:600;">pçs</small>') + '</span>' +
          '<span class="explain-hero-hint">' + H.esc(maxHint) + '</span>' +
        '</div>' +
        '<div class="explain-hero-card">' +
          '<span class="explain-hero-label">Comparando com hoje</span>' +
          '<span class="explain-hero-val" style="font-size:18px;">' + H.esc(comp.valor) + '</span>' +
          '<span class="explain-hero-hint">' + H.esc(comp.dica) + '</span>' +
        '</div>' +
      '</div>';

    // Passo 1: História simples ano a ano + botão fx para cada ano
    var anosStoriesHtml = it.anos.map(function (ano) {
      var an = it.analisesPorAno[ano];
      var fxId = 'fx-ano-' + ano;
      var badgeAno = '<span class="badge badge-ok">Normal</span>';
      var textoSimples = '';

      if (an.nClientes === 0 || an.totalBruto === 0) {
        badgeAno = '<span class="badge badge-muted">Sem vendas</span>';
        textoSimples = 'Não houve venda registrada neste ano.';
      } else if (an.clienteUnico) {
        badgeAno = '<span class="badge badge-warn">1 cliente só</span>';
        textoSimples = 'Apenas 1 cliente (<strong>' + H.esc(an.registrosClientes[0].cliente) + '</strong>) comprou ' +
          H.fmtInt(an.totalBruto) + ' peças o ano inteiro. Como não temos outros clientes comprando, não contamos isso como venda regular (ficou em <strong>0</strong>).';
      } else if (an.excecoesRemovidas.length > 0) {
        badgeAno = '<span class="badge badge-danger">Compra fora do comum removida</span>';
        var nomesExc = an.excecoesRemovidas.map(function (ex) {
          return '<strong>' + H.esc(ex.cliente) + '</strong> (' + H.fmtInt(ex.qtd) + ' pçs)';
        }).join(', ');
        textoSimples = 'Vendemos <strong>' + H.fmtInt(an.totalBruto) + '</strong> peças para ' + an.nClientes + ' clientes. ' +
          'Porém, ' + nomesExc + ' comprou muito acima do normal e foi tirado da conta. ' +
          'A venda normal do dia a dia ficou em <strong>' + H.fmtInt(an.totalAjustado) + ' peças</strong>.';
      } else if (an.suspeitas.length > 0) {
        badgeAno = '<span class="badge badge-warn">Venda alta mantida</span>';
        textoSimples = 'Vendemos <strong>' + H.fmtInt(an.totalAjustado) + ' peças</strong> entre ' + an.nClientes + ' clientes. ' +
          'Houve um pedido maior (' + H.esc(an.suspeitas[0].cliente) + ': ' + H.fmtInt(an.suspeitas[0].qtd) + ' pçs), mas mantivemos na conta porque não fugiu do padrão estatístico.';
      } else {
        textoSimples = 'Vendemos <strong>' + H.fmtInt(an.totalAjustado) + ' peças</strong> de forma bem dividida entre ' + an.nClientes + ' clientes, sem nenhum exagero.';
      }

      var topCli = an.registrosClientes.slice(0, 4).map(function (r) {
        return H.esc(r.cliente) + ': ' + H.fmtInt(r.qtd) + (r.descartada ? ' (removida)' : '');
      }).join(' · ');

      var formulaHtml =
        '<div><strong>Detalhe técnico (' + ano + '):</strong></div>' +
        '<div>Bruto: <code>' + H.fmtInt(an.totalBruto) + '</code> pçs | Clientes: <code>' + an.nClientes + '</code> | Ajustado: <code>' + H.fmtInt(an.totalAjustado) + '</code> pçs</div>' +
        '<div>Limiar da faixa: <code>' + (an.limiarFaixa !== null ? H.fmtInt(an.limiarFaixa) + ' pçs' : '—') + '</code> | ' +
        'Limite IQR: <code>' + (an.iqrDisponivel ? H.fmtNum(an.limiteSuperiorIQR, 2) : 'Indisponível (n < ' + (config.iqrMinClientes || 5) + ')') + '</code></div>' +
        (topCli ? '<div class="muted" style="margin-top:3px;">Maiores clientes: ' + topCli + '</div>' : '');

      return (
        '<div class="year-story-card">' +
          '<div class="year-story-top">' +
            '<div><strong>' + ano + '</strong> · Venda normal: <strong>' + H.fmtInt(an.totalAjustado) + ' pçs</strong></div>' +
            '<div style="display:flex;align-items:center;gap:6px;">' + badgeAno + criarBotaoFx(fxId) + '</div>' +
          '</div>' +
          '<div>' + textoSimples + '</div>' +
          criarPopoverFx(fxId, formulaHtml) +
        '</div>'
      );
    }).join('');

    // Passo 2: Qual é o ritmo normal por ano (Parâmetro Base)
    var seg = it.segmentoConfig;
    var aj25 = it.ajustados[1];
    var aj26 = it.ajustados[2];
    var v26Fator = aj26 * (seg.fatorRecuperacao || 1);
    var formulaRef;
    var textoPasso2;

    if (it.semParametro) {
      formulaRef = 'Não calculado (' + it.motivoSemParametro + ').';
      textoPasso2 = 'Como este item está classificado como <strong>' + H.esc(it.motivoSemParametro) + '</strong>, não definimos um volume anual fixo de estoque.';
    } else if (seg.metodo === 'media_25_26') {
      formulaRef = 'arredondar(média(2025: ' + H.fmtInt(aj25) + ' ; 2026×' + H.fmtNum(seg.fatorRecuperacao, 2) + ': ' + H.fmtNum(v26Fator, 1) + ')) = ' + H.fmtInt(it.parametroBase);
      textoPasso2 = 'Para o segmento <strong>' + H.esc(it.segmento) + '</strong>, usamos a média dos últimos 2 anos (' + H.fmtInt(aj25) + ' em 2025 e ' + H.fmtInt(aj26) + ' em 2026). ' +
        'Assim, o ritmo normal ficou em <strong>' + H.fmtInt(it.parametroBase) + ' peças por ano</strong>.';
    } else {
      formulaRef = 'arredondar(máx(média(' + H.fmtInt(aj25) + ' ; ' + H.fmtNum(v26Fator, 1) + ') ; ' + H.fmtNum(v26Fator, 1) + ')) = ' + H.fmtInt(it.parametroBase);
      if ((seg.fatorRecuperacao || 1) > 1) {
        var pctRec = Math.round(((seg.fatorRecuperacao - 1) * 100));
        textoPasso2 = 'As vendas de <strong>' + H.esc(it.segmento) + '</strong> em 2026 recebem um reforço de <strong>+' + pctRec + '%</strong> para recuperação de mercado, e pegamos o maior valor entre 2026 ajustado e a média de 2025–2026. ' +
          'Ritmo base: <strong>' + H.fmtInt(it.parametroBase) + ' peças por ano</strong>.';
      } else {
        textoPasso2 = 'Comparamos as vendas normais de 2025 (' + H.fmtInt(aj25) + ' pçs) e 2026 (' + H.fmtInt(aj26) + ' pçs) e escolhemos o valor mais seguro para não faltar produto. ' +
          'Ritmo base: <strong>' + H.fmtInt(it.parametroBase) + ' peças por ano</strong>.';
      }
    }

    var formulaPasso2Html =
      '<div><strong>Regra RP-06 / RP-07:</strong></div>' +
      '<div>Segmento: <code>' + H.esc(it.segmento) + '</code> | Método: <code>' + H.esc(seg.metodo) + '</code> | Fator: <code>' + H.fmtNum(seg.fatorRecuperacao, 2) + '</code></div>' +
      '<div style="margin-top:4px;">Fórmula: <code>' + H.esc(formulaRef) + '</code></div>';

    // Passo 3: Quanto guardar na prateleira
    var textoPasso3 = '';
    var formulaPasso3Html = '';

    if (it.semParametro) {
      textoPasso3 = 'Sem estoque mínimo ou máximo. Só produzimos quando entrar um pedido de cliente.';
      formulaPasso3Html = '<div>Regra RP-04/RP-03: item sem parâmetro fixo (<code>' + H.esc(it.motivoSemParametro) + '</code>).</div>';
    } else if (it.regraZeroAplicada) {
      textoPasso3 = 'Este item vende muito pouco (média de <strong>' + H.fmtNum(it.media3Anos, 1) + ' peças/ano</strong> na Curva ' + H.esc(it.curva) + ', abaixo de ' + (config.curvaCMediaMinima || 10) + '). ' +
        'Para não deixar dinheiro parado na prateleira, o mínimo e o máximo ficam em <strong>0 / 0</strong> (produzir só sob pedido).';
      formulaPasso3Html =
        '<div><strong>Regra RP-09 (Curva C):</strong></div>' +
        '<div>Média 3 anos = <code>' + H.fmtNum(it.media3Anos, 1) + '</code> &lt; <code>' + (config.curvaCMediaMinima || 10) + '</code> → Mín/Máx = <code>0 / 0</code></div>';
    } else if (it.curvaConfig) {
      var pctMin = Math.round(it.curvaConfig.fatorMin * 100);
      var pctMax = Math.round(it.curvaConfig.fatorMax * 100);
      textoPasso3 = 'Este item é da <strong>Curva ' + H.esc(it.curva) + '</strong> (' + descreverCurvaSimples(it.curva) + '). ' +
        'Para essa curva, guardamos pelo menos <strong>' + pctMin + '%</strong> e no máximo <strong>' + pctMax + '%</strong> do volume do ano: ' +
        'entre <strong>' + H.fmtInt(it.minSugerido) + ' e ' + H.fmtInt(it.maxSugerido) + ' peças</strong>.';
      formulaPasso3Html =
        '<div><strong>Regra RP-08 (Curva ' + H.esc(it.curva) + '):</strong></div>' +
        '<div>Mín = <code>arredondar(' + H.fmtInt(it.parametroBase) + ' × ' + H.fmtNum(it.curvaConfig.fatorMin, 2) + ') = ' + H.fmtInt(it.minSugerido) + '</code></div>' +
        '<div>Máx = <code>arredondar(' + H.fmtInt(it.parametroBase) + ' × ' + H.fmtNum(it.curvaConfig.fatorMax, 2) + ') = ' + H.fmtInt(it.maxSugerido) + '</code></div>';
    }

    // Contraprova amigável
    var temExcecoesRemovidas = it.anos.some(function (a) { return it.analisesPorAno[a].excecoesRemovidas.length > 0; });
    var contraprovaHtml = '';
    if (temExcecoesRemovidas) {
      var semTxt = it.semExcecoes.semParametro
        ? 'sem parâmetro'
        : (H.fmtInt(it.semExcecoes.minSugerido) + ' / ' + H.fmtInt(it.semExcecoes.maxSugerido));
      contraprovaHtml =
        '<div class="plain-step" style="border-color:var(--primary);background:var(--primary-soft);">' +
          '<div class="plain-step-head">' +
            '<h4 class="plain-step-title">Por que limpar compras fora do comum faz diferença?</h4>' +
            criarBotaoFx('fx-contraprova') +
          '</div>' +
          '<p style="margin:0;font-size:13px;">Se não tivéssemos tirado as compras atípicas, o sistema pediria um estoque de <strong>' + semTxt + ' peças</strong> — você compraria e fabricaria estoque parado sem precisar!</p>' +
          criarPopoverFx('fx-contraprova', '<div>Sem limpeza de exceções: Parâmetro = <code>' + H.fmtInt(it.semExcecoes.parametroBase) + '</code> → Mín/Máx = <code>' + semTxt + '</code></div>') +
        '</div>';
    }

    return (
      heroHtml +
      '<div class="plain-step">' +
        '<div class="plain-step-head">' +
          '<h4 class="plain-step-title"><span class="step-num-badge">1</span>Quanto vendemos de verdade (2024 a 2026)</h4>' +
        '</div>' +
        H.svgGraficoAnualDetalhe(it.analisesPorAno, it.anos) +
        '<div class="year-story-list">' + anosStoriesHtml + '</div>' +
      '</div>' +
      '<div class="plain-step">' +
        '<div class="plain-step-head">' +
          '<h4 class="plain-step-title"><span class="step-num-badge">2</span>Qual é o ritmo normal por ano?</h4>' +
          criarBotaoFx('fx-passo-2') +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<span class="small muted">Tendência nos 3 anos:</span>' + H.badgeTendencia(it.tendencia.rotulo) +
        '</div>' +
        '<p style="margin:0;font-size:13px;">' + textoPasso2 + '</p>' +
        criarPopoverFx('fx-passo-2', formulaPasso2Html) +
      '</div>' +
      '<div class="plain-step">' +
        '<div class="plain-step-head">' +
          '<h4 class="plain-step-title"><span class="step-num-badge">3</span>Quanto guardar na prateleira?</h4>' +
          criarBotaoFx('fx-passo-3') +
        '</div>' +
        '<p style="margin:0;font-size:13px;">' + textoPasso3 + '</p>' +
        criarPopoverFx('fx-passo-3', formulaPasso3Html) +
      '</div>' +
      contraprovaHtml
    );
  }

  function atualizarDrawer(filtrados, config) {
    var backdrop = document.getElementById('drawer-backdrop');
    if (!backdrop) return;

    if (!drawerAberto || !itemSelecionadoCod) {
      backdrop.hidden = true;
      return;
    }

    var idx = filtrados.findIndex(function (i) { return i.cod === itemSelecionadoCod; });
    var it = idx >= 0 ? filtrados[idx] : null;
    if (!it) {
      backdrop.hidden = true;
      drawerAberto = false;
      return;
    }

    document.getElementById('drawer-titulo').textContent = 'Como chegamos nesse número';
    document.getElementById('drawer-subtitulo').textContent = it.cod + ' — ' + it.descricao + ' (' + it.segmento + ' · Curva ' + it.curva + ')';

    var body = document.getElementById('drawer-body');
    body.innerHTML = construirConteudoDrawer(it, config);
    ligarEventosFx(body);

    var btnPrev = document.getElementById('drawer-prev');
    var btnNext = document.getElementById('drawer-next');
    btnPrev.disabled = idx <= 0;
    btnNext.disabled = idx >= filtrados.length - 1;

    btnPrev.onclick = function () {
      if (idx > 0) {
        itemSelecionadoCod = filtrados[idx - 1].cod;
        atualizarSelecaoTabela(filtrados);
        atualizarDrawer(filtrados, config);
      }
    };
    btnNext.onclick = function () {
      if (idx < filtrados.length - 1) {
        itemSelecionadoCod = filtrados[idx + 1].cod;
        atualizarSelecaoTabela(filtrados);
        atualizarDrawer(filtrados, config);
      }
    };

    backdrop.hidden = false;
  }

  function atualizarSelecaoTabela(filtrados) {
    document.querySelectorAll('#tabela-parametros tr[data-cod]').forEach(function (r) {
      r.classList.toggle('selected-row', r.getAttribute('data-cod') === itemSelecionadoCod);
    });
  }

  function ligarEventosDrawerFechar() {
    var backdrop = document.getElementById('drawer-backdrop');
    var btnFechar = document.getElementById('drawer-fechar');
    if (btnFechar) {
      btnFechar.onclick = function () {
        drawerAberto = false;
        if (backdrop) backdrop.hidden = true;
      };
    }
    if (backdrop) {
      backdrop.onclick = function (e) {
        if (e.target === backdrop) {
          drawerAberto = false;
          backdrop.hidden = true;
        }
      };
    }
    if (!escListenerLigado) {
      escListenerLigado = true;
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && drawerAberto) {
          drawerAberto = false;
          var bd = document.getElementById('drawer-backdrop');
          if (bd) bd.hidden = true;
        }
      });
    }
  }

  function renderizar(container, state) {
    var H = root.PCPUIHelpers;
    var pendTela = state.pendencias.paraTela('parametros');
    var bloqueado = state.pendencias.temBloqueio('parametros');
    var itens = (state.resultado && state.resultado.itens) || [];

    var segmentos = [];
    var curvas = [];
    itens.forEach(function (i) {
      if (i.segmento && segmentos.indexOf(i.segmento) === -1) segmentos.push(i.segmento);
      if (i.curva && curvas.indexOf(i.curva) === -1) curvas.push(i.curva);
    });

    var html = '';
    if (pendTela.length > 0) {
      html += H.renderPendenciaCards(pendTela, 'Requisitos e avisos para Parâmetros');
    }

    if (bloqueado) {
      drawerAberto = false;
      var bd = document.getElementById('drawer-backdrop');
      if (bd) bd.hidden = true;
      container.innerHTML = html;
      H.ligarEventosPendencias(container);
      return;
    }

    var filtrados = itens.filter(function (i) {
      if (filtroSegmento && i.segmento !== filtroSegmento) return false;
      if (filtroCurva && i.curva !== filtroCurva) return false;
      if (filtroStatus === 'desatualizado' && !i.desatualizado) return false;
      if (filtroStatus === 'ok' && i.statusParametro !== 'OK') return false;
      if (filtroStatus === 'sob_pedido' && !i.semParametro && !i.regraZeroAplicada) return false;
      return true;
    });

    if (!itemSelecionadoCod || !filtrados.some(function (i) { return i.cod === itemSelecionadoCod; })) {
      itemSelecionadoCod = filtrados.length > 0 ? filtrados[0].cod : null;
    }

    html +=
      '<div class="card">' +
        '<div class="card-body">' +
          '<div class="toolbar">' +
            '<div class="field"><label for="flt-seg">Segmento</label><select id="flt-seg"><option value="">Todos</option>' +
              segmentos.map(function (s) { return '<option value="' + H.esc(s) + '"' + (filtroSegmento === s ? ' selected' : '') + '>' + H.esc(s) + '</option>'; }).join('') +
            '</select></div>' +
            '<div class="field"><label for="flt-curva">Curva</label><select id="flt-curva"><option value="">Todas</option>' +
              curvas.map(function (c) { return '<option value="' + H.esc(c) + '"' + (filtroCurva === c ? ' selected' : '') + '>' + H.esc(c) + '</option>'; }).join('') +
            '</select></div>' +
            '<div class="field"><label for="flt-status">Status</label><select id="flt-status">' +
              '<option value=""' + (filtroStatus === '' ? ' selected' : '') + '>Todos</option>' +
              '<option value="desatualizado"' + (filtroStatus === 'desatualizado' ? ' selected' : '') + '>Desatualizado (&gt; divergência)</option>' +
              '<option value="ok"' + (filtroStatus === 'ok' ? ' selected' : '') + '>OK</option>' +
              '<option value="sob_pedido"' + (filtroStatus === 'sob_pedido' ? ' selected' : '') + '>Sob pedido (0/0 ou sem parâmetro)</option>' +
            '</select></div>' +
            '<div style="margin-left:auto;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
              '<span class="small muted">Clique em qualquer item para abrir a explicação detalhada sem cortar a tabela.</span>' +
              (filtrados.length > 0 ? '<button type="button" class="btn btn-sm btn-primary" id="btn-abrir-explicacao">Como chegamos nesse número</button>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var linhasHtml = filtrados.map(function (it) {
      var selCls = it.cod === itemSelecionadoCod ? ' selected-row' : '';
      var atualTxt = (it.minAtual !== null && it.maxAtual !== null)
        ? (H.fmtInt(it.minAtual) + ' / ' + H.fmtInt(it.maxAtual))
        : '—';
      var paramTxt = it.semParametro
        ? '<span class="badge badge-muted">sob pedido</span>'
        : ('<strong>' + H.fmtInt(it.parametroBase) + '</strong>');
      var sugTxt = it.semParametro
        ? '—'
        : ('<strong>' + H.fmtInt(it.minSugerido) + ' / ' + H.fmtInt(it.maxSugerido) + '</strong>');
      var divHtml = H.badgeDivergencia(it);

      var badgeSt = 'badge-ok';
      if (it.desatualizado || it.inconsistencia) badgeSt = 'badge-danger';
      else if (it.semParametro || it.regraZeroAplicada) badgeSt = 'badge-warn';

      return (
        '<tr class="clickable-row' + selCls + '" data-cod="' + H.esc(it.cod) + '">' +
          '<td><strong>' + H.esc(it.cod) + '</strong></td>' +
          '<td>' + H.esc(it.descricao) + (it.filhos.length ? '<div class="small muted">Inclui filhos: ' + H.esc(it.filhos.join(', ')) + '</div>' : '') + '</td>' +
          '<td>' + H.esc(it.segmento) + '</td>' +
          '<td><span class="badge badge-muted">' + H.esc(it.curva) + '</span></td>' +
          '<td class="num">' + paramTxt + '</td>' +
          '<td><div class="spark-wrap">' + H.svgSparkline3Anos(it.ajustados, it.tendencia.rotulo) + H.badgeTendencia(it.tendencia.rotulo) + '</div></td>' +
          '<td class="num">' + atualTxt + '</td>' +
          '<td class="num">' + sugTxt + '</td>' +
          '<td class="num">' + divHtml + '</td>' +
          '<td><span class="badge ' + badgeSt + '">' + H.esc(it.statusParametro) + '</span></td>' +
          '<td><button type="button" class="btn btn-sm btn-secondary" data-explicar="' + H.esc(it.cod) + '">Explicar</button></td>' +
        '</tr>'
      );
    }).join('');

    html +=
      '<div class="card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h2>Parâmetros calculados (' + filtrados.length + ' itens)</h2>' +
            '<div class="small muted">Passe o mouse ou clique nos ícones <strong>ƒx</strong> para ver as fórmulas. A lista completa permanece sempre visível.</div>' +
          '</div>' +
        '</div>' +
        '<div id="fx-th-popovers" style="padding:0 18px;">' +
          criarPopoverFx('fx-col-param', '<strong>Ritmo Anual (Parâmetro Base):</strong> é o volume normal de vendas por ano (depois de tirar compras fora do comum). É a base para calcular o Mínimo e o Máximo.') +
          criarPopoverFx('fx-col-minmax', '<strong>Mínimo e Máximo pela Curva:</strong> <code>Mín = arredondar(Parâmetro × fator_mín)</code> e <code>Máx = arredondar(Parâmetro × fator_máx)</code> conforme a curva ABC do item.') +
          criarPopoverFx('fx-col-div', '<strong>Divergência:</strong> <code>|Máx sugerido − Máx atual| ÷ Máx atual</code>. Se passar do limite configurado (padrão 25%), marca como Desatualizado.') +
        '</div>' +
        '<div class="table-wrap">' +
          '<table class="data-table" id="tabela-parametros">' +
            '<thead><tr>' +
              '<th>Código</th><th>Descrição</th><th>Segmento</th><th>Curva</th>' +
              '<th class="num"><span class="fx-th-wrap">Ritmo / ano ' + criarBotaoFx('fx-col-param') + '</span></th>' +
              '<th>Evolução 24–26</th><th class="num">Mín/Máx hoje</th>' +
              '<th class="num"><span class="fx-th-wrap">Mín/Máx ideal ' + criarBotaoFx('fx-col-minmax') + '</span></th>' +
              '<th class="num"><span class="fx-th-wrap">Diferença ' + criarBotaoFx('fx-col-div') + '</span></th>' +
              '<th>Status</th><th>Detalhe</th>' +
            '</tr></thead>' +
            '<tbody>' + (linhasHtml || '<tr><td colspan="11" class="muted">Nenhum item encontrado com os filtros aplicados.</td></tr>') + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    container.innerHTML = html;
    H.ligarEventosPendencias(container);
    ligarEventosFx(container);
    ligarEventosDrawerFechar();

    container.querySelector('#flt-seg').addEventListener('change', function (e) {
      filtroSegmento = e.target.value;
      renderizar(container, state);
    });
    container.querySelector('#flt-curva').addEventListener('change', function (e) {
      filtroCurva = e.target.value;
      renderizar(container, state);
    });
    container.querySelector('#flt-status').addEventListener('change', function (e) {
      filtroStatus = e.target.value;
      renderizar(container, state);
    });

    var btnAbrir = container.querySelector('#btn-abrir-explicacao');
    if (btnAbrir) {
      btnAbrir.addEventListener('click', function () {
        drawerAberto = true;
        atualizarSelecaoTabela(filtrados);
        atualizarDrawer(filtrados, state.config);
      });
    }

    container.querySelectorAll('#tabela-parametros tr[data-cod]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        itemSelecionadoCod = tr.getAttribute('data-cod');
        drawerAberto = true;
        atualizarSelecaoTabela(filtrados);
        atualizarDrawer(filtrados, state.config);
      });
    });

    container.querySelectorAll('[data-explicar]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        itemSelecionadoCod = btn.getAttribute('data-explicar');
        drawerAberto = true;
        atualizarSelecaoTabela(filtrados);
        atualizarDrawer(filtrados, state.config);
      });
    });

    if (drawerAberto) {
      atualizarDrawer(filtrados, state.config);
    }
  }

  root.PCPUIScreens = root.PCPUIScreens || {};
  root.PCPUIScreens.parametros = renderizar;
}(typeof window !== 'undefined' ? window : this));
