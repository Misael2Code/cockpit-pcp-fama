(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PCPEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Arredondamento "meio para cima" (RP-08).
   * Evita imprecisões de ponto flutuante como 17.499999999999996.
   */
  function arredondarMeioParaCima(valor) {
    if (valor === null || valor === undefined || isNaN(valor)) return null;
    if (valor >= 0) {
      return Math.floor(valor + 0.5 + 1e-9);
    }
    return -Math.floor(-valor + 0.5 + 1e-9);
  }

  /**
   * Normaliza texto para comparação insensível a maiúsculas, acentos e espaços extras.
   */
  function normalizarTexto(txt) {
    return String(txt || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  /**
   * Extrai o ano (número inteiro, ex.: 2026) de datas ISO (AAAA-MM-DD) ou dd/mm/aaaa.
   */
  function extrairAno(dataStr) {
    if (!dataStr) return null;
    var s = String(dataStr).trim();
    var mIso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (mIso) return parseInt(mIso[1], 10);
    var mBr = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (mBr) return parseInt(mBr[3], 10);
    var d = new Date(s);
    return isNaN(d.getTime()) ? null : d.getFullYear();
  }

  /**
   * Calcula quartil compatível com Excel QUARTIL / QUARTILE.INC (RP-05).
   * pos = 1 + (n - 1) * p, com interpolação linear.
   */
  function calcularQuartilExcel(valoresOrdenados, p) {
    var n = valoresOrdenados.length;
    if (n === 0) return null;
    if (n === 1) return valoresOrdenados[0];
    var pos = 1 + (n - 1) * p; // 1-based
    var idxInf = Math.floor(pos) - 1; // 0-based
    var idxSup = Math.ceil(pos) - 1;
    var frac = pos - Math.floor(pos);
    if (idxInf === idxSup) return valoresOrdenados[idxInf];
    return valoresOrdenados[idxInf] + frac * (valoresOrdenados[idxSup] - valoresOrdenados[idxInf]);
  }

  /**
   * Resolve a configuração de segmento aceitando variações ("Plana" ou "Mola plana"). (RP-07)
   */
  function obterConfigSegmento(segmento, config) {
    var chave = normalizarTexto(segmento).replace(/^mola\s+/, '');
    var segmentos = (config && config.segmentos) || {};
    if (segmentos[chave]) return segmentos[chave];
    var keys = Object.keys(segmentos);
    for (var i = 0; i < keys.length; i++) {
      var kNorm = normalizarTexto(segmentos[keys[i]].nome).replace(/^mola\s+/, '');
      if (kNorm === chave || keys[i] === chave) return segmentos[keys[i]];
    }
    return { nome: segmento || 'Padrão', metodo: 'padrao', fatorRecuperacao: 1.00, confianca: 'assumido' };
  }

  /**
   * Normaliza e obtém fatores da curva (RP-08).
   */
  function obterConfigCurva(curva, config) {
    var c = String(curva || '').trim().toUpperCase().replace('−', '-');
    var curvas = (config && config.curvas) || {};
    if (curvas[c]) return { codigo: c, cfg: curvas[c] };
    return { codigo: c, cfg: null };
  }

  /**
   * Obtém limiar de peça pela faixa de volume total anual T (RP-05).
   */
  function obterLimiarFaixa(totalAnual, config) {
    var faixas = (config && config.faixasExcecao) || [];
    for (var i = 0; i < faixas.length; i++) {
      var f = faixas[i];
      if (f.ate === null || f.ate === undefined || totalAnual <= f.ate) {
        return f;
      }
    }
    return { rotulo: 'Acima de 500 peças', ate: null, limiar: 100 };
  }

  /**
   * Analisa um ano de um item quanto a compras atípicas (RP-04, RP-05).
   */
  function analisarAnoItem(cod, ano, vendasClienteMap, config, decisoesExcecoes, ignorarExcecoes) {
    var clientes = Object.keys(vendasClienteMap || {});
    var n = clientes.length;
    if (n === 0) {
      return {
        ano: ano,
        nClientes: 0,
        totalBruto: 0,
        totalAjustado: 0,
        limiarFaixa: null,
        faixaRotulo: null,
        iqrDisponivel: false,
        q1: null,
        q3: null,
        iqr: null,
        limiteSuperiorIQR: null,
        clienteUnico: false,
        registrosClientes: [],
        excecoesRemovidas: [],
        suspeitas: []
      };
    }

    var lista = clientes.map(function (cli) {
      return { cliente: cli, qtd: Number(vendasClienteMap[cli]) || 0 };
    });
    var totalBruto = lista.reduce(function (acc, r) { return acc + r.qtd; }, 0);
    var faixa = obterLimiarFaixa(totalBruto, config);
    var limiar = faixa.limiar;

    var minClientesIQR = (config && config.iqrMinClientes) || 5;
    var multIQR = (config && config.iqrMultiplicador !== undefined) ? config.iqrMultiplicador : 1.5;
    var politica = (config && config.politicaExcecao) || 'A_e_B';
    var iqrDisponivel = n >= minClientesIQR;

    var valoresOrd = lista.map(function (r) { return r.qtd; }).sort(function (a, b) { return a - b; });
    var q1 = iqrDisponivel ? calcularQuartilExcel(valoresOrd, 0.25) : null;
    var q3 = iqrDisponivel ? calcularQuartilExcel(valoresOrd, 0.75) : null;
    var iqr = iqrDisponivel ? (q3 - q1) : null;
    var limiteSuperiorIQR = iqrDisponivel ? (q3 + multIQR * iqr) : null;

    var clienteUnico = n === 1;
    var totalAjustado = 0;
    var excecoesRemovidas = [];
    var suspeitas = [];
    var registros = [];

    lista.sort(function (a, b) { return b.qtd - a.qtd; });

    for (var i = 0; i < lista.length; i++) {
      var itemCli = lista[i];
      var qc = itemCli.qtd;
      var sinalA = qc >= limiar;
      var sinalB = iqrDisponivel ? (qc > limiteSuperiorIQR) : null; // null = indisponível

      var classificacaoRegra = 'Normal';
      var motivo = '';

      if (clienteUnico) {
        // RP-05.1 · Cliente único: todo volume do ano é exceção
        classificacaoRegra = 'Exceção';
        motivo = 'Cliente único no ano (n = 1)';
      } else if (sinalA && (politica === 'apenas_A' || sinalB === true || !iqrDisponivel)) {
        // RP-05.4 / RP-05.5
        classificacaoRegra = 'Exceção';
        if (!iqrDisponivel) {
          motivo = 'Sinal A (≥ ' + limiar + ') com IQR indisponível (n < ' + minClientesIQR + ')';
        } else if (politica === 'apenas_A' && sinalB === false) {
          motivo = 'Sinal A (≥ ' + limiar + ') — política "remover quando A"';
        } else {
          motivo = 'Sinal A (≥ ' + limiar + ') e Sinal B (> ' + limiteSuperiorIQR.toFixed(2).replace('.', ',') + ')';
        }
      } else if (sinalA && sinalB === false) {
        classificacaoRegra = 'Suspeita';
        motivo = 'Apenas Sinal A (≥ ' + limiar + '), dentro do limite IQR';
      }

      var chaveDecisao = cod + '::' + ano + '::' + itemCli.cliente;
      var decisaoHumana = (!ignorarExcecoes && decisoesExcecoes && decisoesExcecoes[chaveDecisao]) || null;

      var descartada;
      if (ignorarExcecoes) {
        descartada = false;
      } else if (decisaoHumana === 'descartar') {
        descartada = true;
      } else if (decisaoHumana === 'manter') {
        descartada = false;
      } else {
        descartada = classificacaoRegra === 'Exceção';
      }

      if (!descartada) {
        totalAjustado += qc;
      }

      var registro = {
        chave: chaveDecisao,
        cod: cod,
        ano: ano,
        cliente: itemCli.cliente,
        qtd: qc,
        totalAnoBruto: totalBruto,
        nClientes: n,
        limiarFaixa: limiar,
        limiteSuperiorIQR: limiteSuperiorIQR,
        iqrDisponivel: iqrDisponivel,
        clienteUnico: clienteUnico,
        sinalA: sinalA,
        sinalB: sinalB,
        classificacaoRegra: classificacaoRegra,
        motivo: motivo,
        decisaoHumana: decisaoHumana,
        descartada: descartada
      };

      registros.push(registro);

      if (descartada) {
        excecoesRemovidas.push(registro);
      }
      if (classificacaoRegra === 'Exceção' || classificacaoRegra === 'Suspeita' || decisaoHumana) {
        suspeitas.push(registro);
      }
    }

    return {
      ano: ano,
      nClientes: n,
      totalBruto: totalBruto,
      totalAjustado: totalAjustado,
      limiarFaixa: limiar,
      faixaRotulo: faixa.rotulo,
      iqrDisponivel: iqrDisponivel,
      q1: q1,
      q3: q3,
      iqr: iqr,
      limiteSuperiorIQR: limiteSuperiorIQR,
      clienteUnico: clienteUnico,
      registrosClientes: registros,
      excecoesRemovidas: excecoesRemovidas,
      suspeitas: suspeitas
    };
  }

  /**
   * RP-06 · Calcula tendência comparando ajustados 2024 -> 2025 -> 2026.
   */
  function calcularTendencia(a24, a25, a26, limiarPct) {
    if (a24 <= 0 || a25 <= 0) {
      return {
        rotulo: 'não se aplica',
        passo1: null,
        passo2: null,
        var24_25: null,
        var25_26: null
      };
    }

    function classificarPasso(anterior, atual) {
      var v = (atual - anterior) / anterior;
      if (v > limiarPct) return { direcao: 'sobe', variacao: v };
      if (v < -limiarPct) return { direcao: 'cai', variacao: v };
      return { direcao: 'estavel', variacao: v };
    }

    var p1 = classificarPasso(a24, a25);
    var p2 = classificarPasso(a25, a26);
    var d1 = p1.direcao;
    var d2 = p2.direcao;

    var rotulo;
    if ((d1 === 'sobe' && d2 === 'sobe') || (d1 === 'sobe' && d2 === 'estavel') || (d1 === 'estavel' && d2 === 'sobe')) {
      rotulo = 'crescente';
    } else if ((d1 === 'cai' && d2 === 'cai') || (d1 === 'cai' && d2 === 'estavel') || (d1 === 'estavel' && d2 === 'cai')) {
      rotulo = 'queda';
    } else if (d1 === 'estavel' && d2 === 'estavel') {
      rotulo = 'neutra';
    } else {
      rotulo = 'instável';
    }

    return {
      rotulo: rotulo,
      passo1: p1.direcao,
      passo2: p2.direcao,
      var24_25: p1.variacao,
      var25_26: p2.variacao
    };
  }

  /**
   * Calcula parâmetros de venda e referência de um item (RP-01 a RP-11).
   */
  function calcularParametroItem(item, vendasPorAnoCliente, config, decisoesExcecoes, ignorarExcecoes) {
    var anos = (config && config.anosBase) || [2024, 2025, 2026];
    var a1 = anos[0], a2 = anos[1], a3 = anos[2];

    var analisesPorAno = {};
    anos.forEach(function (ano) {
      analisesPorAno[ano] = analisarAnoItem(
        item.cod,
        ano,
        (vendasPorAnoCliente && vendasPorAnoCliente[ano]) || {},
        config,
        decisoesExcecoes,
        ignorarExcecoes
      );
    });

    var aj1 = analisesPorAno[a1].totalAjustado;
    var aj2 = analisesPorAno[a2].totalAjustado;
    var aj3 = analisesPorAno[a3].totalAjustado;

    var segCfg = obterConfigSegmento(item.segmento, config);
    var curvaInfo = obterConfigCurva(item.curva, config);
    var curvaCfg = curvaInfo.cfg;

    var tendencia = calcularTendencia(aj1, aj2, aj3, (config && config.tendenciaLimiarPct) || 0.10);

    var especial = String(item.especial || 'N').toUpperCase() === 'S';
    var suspenso = String(item.suspenso || 'N').toUpperCase() === 'S';

    // RP-10 · Cliente único nos 3 anos (só quando n === 1 em todos os 3 anos e regra aplicada)
    var clienteUnico3Anos = anos.every(function (ano) {
      return analisesPorAno[ano].clienteUnico;
    });
    // Se decisão humana manteve alguma venda de cliente único, ajustado > 0:
    var todasExcecoesUnicoMantidas = clienteUnico3Anos && (aj1 + aj2 + aj3 === 0);

    var semParametro = false;
    var motivoSemParametro = null;
    var ref = null;
    var parametroBase = null;
    var minSug = null;
    var maxSug = null;
    var regraZeroAplicada = false;
    var inconsistencia = null;

    if (especial) {
      // RP-03 · especial = S não tem parâmetro
      semParametro = true;
      motivoSemParametro = 'item especial';
    } else if (todasExcecoesUnicoMantidas) {
      // RP-10 · cliente único nos 3 anos -> sem parâmetro (sob pedido)
      semParametro = true;
      motivoSemParametro = 'cliente único';
    } else {
      // RP-07 · Venda anual de referência (usa 2025 e 2026) -> Parâmetro anual inteiro
      var fator = segCfg.fatorRecuperacao || 1.00;
      var v26AjustadoFator = aj3 * fator;
      var media25_26 = (aj2 + v26AjustadoFator) / 2;

      if (segCfg.metodo === 'media_25_26') {
        ref = media25_26;
      } else {
        ref = Math.max(media25_26, v26AjustadoFator);
      }
      parametroBase = arredondarMeioParaCima(ref);

      // RP-09 · Parâmetro zero para curva C com média 3 anos < 10
      var media3Anos = (aj1 + aj2 + aj3) / anos.length;
      var ehCurvaC = curvaInfo.codigo.indexOf('C') === 0;
      var limiteMediaC = (config && config.curvaCMediaMinima !== undefined) ? config.curvaCMediaMinima : 10;

      if (ehCurvaC && media3Anos < limiteMediaC) {
        parametroBase = 0;
        minSug = 0;
        maxSug = 0;
        regraZeroAplicada = true;
      } else if (!curvaCfg) {
        semParametro = true;
        motivoSemParametro = 'curva sem fator definido (' + curvaInfo.codigo + ')';
      } else {
        // RP-08 · Mínimo e Máximo derivados do Parâmetro único pela curva (arredondamento meio para cima)
        minSug = arredondarMeioParaCima(parametroBase * curvaCfg.fatorMin);
        maxSug = arredondarMeioParaCima(parametroBase * curvaCfg.fatorMax);

        // RP-09 · Curvas A e B nunca ficam com parâmetro zero
        var ehCurvaAB = curvaInfo.codigo.indexOf('A') === 0 || curvaInfo.codigo.indexOf('B') === 0;
        if (ehCurvaAB && (minSug === 0 || maxSug === 0)) {
          inconsistencia = 'Inconsistência (RP-09): curva ' + curvaInfo.codigo + ' resultou em parâmetro zero.';
        }
      }
    }

    // RP-11 · Divergência com parâmetro atual
    var maxAtual = (item.max_atual !== null && item.max_atual !== undefined && item.max_atual !== '')
      ? Number(item.max_atual) : null;
    var minAtual = (item.min_atual !== null && item.min_atual !== undefined && item.min_atual !== '')
      ? Number(item.min_atual) : null;

    var divergencia = null;
    var desatualizado = false;
    var limiteDiv = (config && config.limiteDivergenciaPct !== undefined) ? config.limiteDivergenciaPct : 0.25;

    if (!especial && maxAtual !== null && !isNaN(maxAtual)) {
      if (semParametro || maxSug === 0) {
        divergencia = maxAtual > 0 ? 1.0 : 0;
      } else if (maxAtual === 0) {
        divergencia = maxSug > 0 ? 1.0 : 0;
      } else {
        divergencia = Math.abs(maxSug - maxAtual) / maxAtual;
      }
      desatualizado = divergencia > limiteDiv;
    }

    return {
      anos: anos,
      analisesPorAno: analisesPorAno,
      ajustados: [aj1, aj2, aj3],
      media3Anos: (aj1 + aj2 + aj3) / anos.length,
      segmentoConfig: segCfg,
      curvaCodigo: curvaInfo.codigo,
      curvaConfig: curvaCfg,
      tendencia: tendencia,
      ref: ref,
      parametroBase: parametroBase,
      minSugerido: minSug,
      maxSugerido: maxSug,
      semParametro: semParametro,
      motivoSemParametro: motivoSemParametro,
      regraZeroAplicada: regraZeroAplicada,
      inconsistencia: inconsistencia,
      minAtual: minAtual,
      maxAtual: maxAtual,
      divergencia: divergencia,
      desatualizado: desatualizado,
      especial: especial,
      suspenso: suspenso
    };
  }

  /**
   * Executa todo o motor de regras sobre os datasets disponíveis.
   * Função pura: não depende de DOM, rede ou localStorage.
   */
  function calcularTudo(datasets, config, opcoes) {
    var ds = datasets || {};
    var cfg = config || {};
    var opts = opcoes || {};
    var decisoes = opts.decisoesExcecoes || {};

    var itensRaw = Array.isArray(ds.itens) ? ds.itens : [];
    var vendasRaw = Array.isArray(ds.vendas) ? ds.vendas : [];
    var estoqueRaw = Array.isArray(ds.estoque) ? ds.estoque : [];
    var producaoRaw = Array.isArray(ds.producao) ? ds.producao : [];

    var temItens = itensRaw.length > 0;
    var temVendas = vendasRaw.length > 0;
    var temEstoque = estoqueRaw.length > 0;
    var temProducao = producaoRaw.length > 0;

    // RP-02 · Mapa de Pai e Filho
    var mapaPai = {};
    var filhosPorPai = {};
    var usaPaiFilho = false;
    itensRaw.forEach(function (it) {
      var cod = String(it.cod || '').trim();
      var pai = String(it.pai_cod || '').trim();
      if (cod && pai && pai !== cod) {
        mapaPai[cod] = pai;
        usaPaiFilho = true;
        if (!filhosPorPai[pai]) filhosPorPai[pai] = [];
        filhosPorPai[pai].push(cod);
      }
    });

    function resolverCodigoPai(cod) {
      var atual = String(cod || '').trim();
      var visitados = {};
      while (mapaPai[atual] && !visitados[atual]) {
        visitados[atual] = true;
        atual = mapaPai[atual];
      }
      return atual;
    }

    // RP-04 · Agregação de vendas por (itemPai, ano, cliente)
    var vendasAgrupadas = {};
    var anosPresentesMap = {};
    vendasRaw.forEach(function (v) {
      var ano = extrairAno(v.data);
      if (!ano) return;
      anosPresentesMap[ano] = true;
      var codEfetivo = resolverCodigoPai(v.cod);
      var cli = String(v.cliente || '').trim();
      var qtd = Number(v.qtd) || 0;
      if (!codEfetivo || !cli) return;

      if (!vendasAgrupadas[codEfetivo]) vendasAgrupadas[codEfetivo] = {};
      if (!vendasAgrupadas[codEfetivo][ano]) vendasAgrupadas[codEfetivo][ano] = {};
      vendasAgrupadas[codEfetivo][ano][cli] = (vendasAgrupadas[codEfetivo][ano][cli] || 0) + qtd;
    });

    // Mapa de estoque por código
    var estoqueMap = {};
    estoqueRaw.forEach(function (e) {
      var cod = String(e.cod || '').trim();
      if (!cod) return;
      estoqueMap[cod] = {
        cod: cod,
        fisico: Number(e.fisico) || 0,
        reservado: Number(e.reservado) || 0,
        op_aberta: Number(e.op_aberta) || 0
      };
    });

    var resultadosItens = [];
    var todasExcecoes = [];
    var alertasDetectados = [];

    // Processar apenas itens raiz (ou sem pai_cod) para parâmetros e estoque (RP-02)
    itensRaw.forEach(function (item) {
      var cod = String(item.cod || '').trim();
      if (!cod) return;
      var pai = String(item.pai_cod || '').trim();
      if (pai && pai !== cod) {
        return; // Vendas deste filho já foram somadas no pai
      }

      var vendasDoItem = vendasAgrupadas[cod] || {};
      var calc = calcularParametroItem(item, vendasDoItem, cfg, decisoes, false);
      var semExcecoes = calcularParametroItem(item, vendasDoItem, cfg, null, true);

      // Coletar todas as exceções e suspeitas do item para revisão
      calc.anos.forEach(function (ano) {
        var an = calc.analisesPorAno[ano];
        an.suspeitas.forEach(function (reg) {
          todasExcecoes.push(Object.assign({}, reg, {
            descricao: item.descricao || '',
            segmento: item.segmento || '',
            curva: item.curva || ''
          }));
        });
      });

      // RE-01 .. RE-04 e RX-01 .. RX-04
      var est = estoqueMap[cod] || null;
      var fisico = est ? est.fisico : null;
      var reservado = est ? est.reservado : null;
      var opAberta = est ? est.op_aberta : null;
      var virtual = est ? (fisico - reservado) : null;
      var virtualProjetado = est ? (virtual + opAberta) : null;

      var temParametroAtivo = !calc.semParametro && calc.maxSugerido !== null && calc.maxSugerido > 0;
      var sugestaoOp = 0;
      var limiteOp = null;
      var opExtra = false;
      var estoqueZerado = false;

      var excedente = null;
      var coberturaMeses = null;
      var coberturaTexto = '—';
      var acimaCobertura = false;
      var liquidarRecomendado = false;
      var origemExcedente = null;

      if (est) {
        // RE-02 · Gatilho e sugestão de OP
        if (!calc.suspenso && temParametroAtivo && virtualProjetado < calc.minSugerido) {
          sugestaoOp = calc.maxSugerido - virtualProjetado;
        }

        // RE-03 · Limite de OP
        var tol = (cfg.toleranciaOpPct !== undefined) ? cfg.toleranciaOpPct : 0.20;
        if (temParametroAtivo) {
          limiteOp = Math.max(0, (calc.maxSugerido - virtual) * (1 + tol));
          if (opAberta > 0 && opAberta > limiteOp) {
            opExtra = true;
          }
        }

        // RE-04 · Estoque físico zerado com parâmetro > 0
        if (temParametroAtivo && fisico === 0) {
          estoqueZerado = true;
        }

        // RX-01 · Excedente (sempre sobre virtual)
        if (calc.semParametro || calc.maxSugerido === 0) {
          // RX-03 · Sem parâmetro ou máx = 0: todo virtual > 0 é excedente
          excedente = Math.max(0, virtual);
        } else if (calc.maxSugerido !== null) {
          excedente = Math.max(0, virtual - calc.maxSugerido);
        }

        // RX-02 · Cobertura em meses
        if (calc.semParametro || calc.maxSugerido === 0 || !calc.ref || calc.ref <= 0) {
          coberturaMeses = null;
          coberturaTexto = 'sem giro';
        } else {
          coberturaMeses = Math.max(virtual, 0) / (calc.ref / 12);
          coberturaTexto = coberturaMeses.toFixed(1).replace('.', ',') + ' meses';
          if (calc.curvaConfig && coberturaMeses > calc.curvaConfig.coberturaLimiteMeses) {
            acimaCobertura = true;
          }
          if (calc.curvaCodigo.indexOf('C') === 0 && cfg.coberturaLiquidarMesesC && coberturaMeses > cfg.coberturaLiquidarMesesC) {
            liquidarRecomendado = true;
          }
        }

        // RX-04 · Origem do excedente (exceção removida + virtual > máx ou sem parâmetro)
        var ehExcedenteAtivo = virtual > 0 && (calc.semParametro || calc.maxSugerido === 0 || virtual > calc.maxSugerido);
        if (ehExcedenteAtivo) {
          var excecoesItem = [];
          calc.anos.forEach(function (ano) {
            calc.analisesPorAno[ano].excecoesRemovidas.forEach(function (ex) {
              excecoesItem.push(ex);
            });
          });
          if (excecoesItem.length > 0) {
            // Prioriza a exceção mais recente (maior ano / maior qtd)
            excecoesItem.sort(function (a, b) {
              if (b.ano !== a.ano) return b.ano - a.ano;
              return b.qtd - a.qtd;
            });
            var principal = excecoesItem[0];
            origemExcedente = 'Estoque provavelmente gerado por venda atípica de ' +
              principal.cliente + ' em ' + principal.ano + ' (' + principal.qtd + ' pçs).';
          }
        }
      }

      var statusParametro = 'OK';
      if (calc.inconsistencia) {
        statusParametro = 'Inconsistente';
      } else if (calc.semParametro) {
        statusParametro = 'Sem parâmetro';
      } else if (calc.minSugerido === 0 && calc.maxSugerido === 0) {
        statusParametro = calc.desatualizado ? 'Desatualizado (zerar)' : 'Sob pedido (0/0)';
      } else if (calc.desatualizado) {
        statusParametro = 'Desatualizado';
      }

      var resultadoItem = {
        cod: cod,
        descricao: item.descricao || '',
        segmento: item.segmento || '',
        curva: calc.curvaCodigo,
        especial: calc.especial,
        suspenso: calc.suspenso,
        filhos: filhosPorPai[cod] || [],
        // Parâmetros
        anos: calc.anos,
        analisesPorAno: calc.analisesPorAno,
        ajustados: calc.ajustados,
        media3Anos: calc.media3Anos,
        tendencia: calc.tendencia,
        segmentoConfig: calc.segmentoConfig,
        curvaConfig: calc.curvaConfig,
        ref: calc.ref,
        parametroBase: calc.parametroBase,
        minSugerido: calc.minSugerido,
        maxSugerido: calc.maxSugerido,
        semParametro: calc.semParametro,
        motivoSemParametro: calc.motivoSemParametro,
        regraZeroAplicada: calc.regraZeroAplicada,
        inconsistencia: calc.inconsistencia,
        minAtual: calc.minAtual,
        maxAtual: calc.maxAtual,
        divergencia: calc.divergencia,
        desatualizado: calc.desatualizado,
        statusParametro: statusParametro,
        // Contraprova sem tratamento de exceções
        semExcecoes: {
          ajustados: semExcecoes.ajustados,
          ref: semExcecoes.ref,
          parametroBase: semExcecoes.parametroBase,
          minSugerido: semExcecoes.minSugerido,
          maxSugerido: semExcecoes.maxSugerido,
          semParametro: semExcecoes.semParametro
        },
        // Estoque e Excedente
        temEstoque: !!est,
        fisico: fisico,
        reservado: reservado,
        opAberta: opAberta,
        virtual: virtual,
        virtualProjetado: virtualProjetado,
        sugestaoOp: sugestaoOp,
        limiteOp: limiteOp,
        opExtra: opExtra,
        estoqueZerado: estoqueZerado,
        excedente: excedente,
        coberturaMeses: coberturaMeses,
        coberturaTexto: coberturaTexto,
        acimaCobertura: acimaCobertura,
        liquidarRecomendado: liquidarRecomendado,
        origemExcedente: origemExcedente
      };

      resultadosItens.push(resultadoItem);

      // Detecção de Alertas A1..A6 por item
      if (temVendas && est) {
        // A1 · RE-04 estoque físico zerado com parâmetro > 0
        if (estoqueZerado) {
          alertasDetectados.push({
            regraId: 'A1',
            cod: cod,
            descricao: resultadoItem.descricao,
            resumo: 'Estoque físico zerado com parâmetro ativo',
            detalhe: 'Físico = 0, reservado = ' + reservado + ', virtual = ' + virtual + ' (parâmetro ' + calc.minSugerido + '/' + calc.maxSugerido + ').',
            acao: 'Priorizar reposição imediata e investigar por que o estoque zerou antes da abertura de OP.',
            porQueImporta: 'Item com giro e parâmetro definido zerou fisicamente, gerando risco imediato de ruptura e atraso ao cliente.',
            valores: { fisico: fisico, min: calc.minSugerido, max: calc.maxSugerido, virtual: virtual }
          });
        }

        // A2 · RE-02 virtual projetado abaixo do mínimo, sem OP (ou OP insuficiente)
        if (sugestaoOp > 0) {
          alertasDetectados.push({
            regraId: 'A2',
            cod: cod,
            descricao: resultadoItem.descricao,
            resumo: 'Virtual projetado abaixo do mínimo',
            detalhe: 'Virtual projetado = ' + virtualProjetado + ' abaixo do mínimo ' + calc.minSugerido + ' (OP aberta: ' + opAberta + '). Sugestão de OP: ' + sugestaoOp + ' pçs.',
            acao: 'Emitir OP de ' + sugestaoOp + ' peças para recompor o estoque até o máximo (' + calc.maxSugerido + ').',
            porQueImporta: 'Sem nova OP, o estoque disponível projetado fica abaixo da margem de segurança.',
            valores: { virtualProjetado: virtualProjetado, min: calc.minSugerido, max: calc.maxSugerido, sugestaoOp: sugestaoOp }
          });
        }

        // A3 · RE-03 OP extra acima do limite
        if (opExtra) {
          alertasDetectados.push({
            regraId: 'A3',
            cod: cod,
            descricao: resultadoItem.descricao,
            resumo: 'OP extra acima da tolerância',
            detalhe: 'OP aberta de ' + opAberta + ' pçs supera o limite permitido de ' + limiteOp.toFixed(1).replace('.', ',') + ' pçs ((máx ' + calc.maxSugerido + ' − virtual ' + virtual + ') × 1,' + Math.round((cfg.toleranciaOpPct || 0.2) * 100) + ').',
            acao: 'Justificar a necessidade da OP extra com senha master ou ajustar a quantidade da OP.',
            porQueImporta: 'Produzir acima do teto imobiliza aço e ocupa capacidade produtiva de outros itens.',
            valores: { opAberta: opAberta, limiteOp: limiteOp, max: calc.maxSugerido, virtual: virtual }
          });
        }

        // A4 · RX-02 / RX-03 Excedente acima da cobertura ou sem giro/parâmetro
        var ehSemGiroComSaldo = (calc.semParametro || calc.maxSugerido === 0) && virtual > 0;
        if (ehSemGiroComSaldo || (acimaCobertura && excedente > 0)) {
          var motivoA4;
          if (ehSemGiroComSaldo) {
            motivoA4 = 'Excedente de ' + excedente + ' pçs (' + (calc.motivoSemParametro || 'sem giro — curva C') + ').';
          } else {
            motivoA4 = 'Excedente de ' + excedente + ' pçs e cobertura de ' + coberturaTexto + ' (acima do limite de ' + calc.curvaConfig.coberturaLimiteMeses + ' meses).';
          }
          if (origemExcedente) {
            motivoA4 += ' ' + origemExcedente;
          }
          alertasDetectados.push({
            regraId: 'A4',
            cod: cod,
            descricao: resultadoItem.descricao,
            resumo: 'Excedente acima do limite',
            detalhe: motivoA4,
            acao: liquidarRecomendado
              ? 'Avaliar campanha comercial ou liquidação do saldo excedente (cobertura > ' + cfg.coberturaLiquidarMesesC + ' meses).'
              : 'Bloquear novas OPs e acionar comercial para escoar o excedente.',
            porQueImporta: 'Capital parado em estoque excessivo sem giro compatível com a demanda real.',
            valores: { excedente: excedente, coberturaMeses: coberturaMeses, origem: origemExcedente }
          });
        }
      }

      // A5 · RP-05 exceção de venda nos anos 2025 e 2026
      if (temVendas) {
        var anosRecentes = [2025, 2026];
        var excecoes25_26 = [];
        anosRecentes.forEach(function (ano) {
          if (calc.analisesPorAno[ano]) {
            calc.analisesPorAno[ano].excecoesRemovidas.forEach(function (ex) {
              excecoes25_26.push(ex);
            });
          }
        });
        if (excecoes25_26.length > 0) {
          // Prioriza 2026 para resumo claro, mantendo menção caso também haja em 2025
          excecoes25_26.sort(function (a, b) { return b.ano - a.ano || b.qtd - a.qtd; });
          var exTop = excecoes25_26[0];
          alertasDetectados.push({
            regraId: 'A5',
            cod: cod,
            descricao: resultadoItem.descricao,
            resumo: 'Venda atípica detectada em ' + exTop.ano,
            detalhe: 'Compra de ' + exTop.cliente + ' (' + exTop.qtd + ' pçs em ' + exTop.ano + ') classificada como exceção e removida do parâmetro.',
            acao: 'Confirmar com o comercial se a demanda é pontual (manter descarte) ou recorrente (manter no cálculo).',
            porQueImporta: 'Vendas atípicas inflam a média e geram estoque excedente após a entrega pontual.',
            valores: { cliente: exTop.cliente, ano: exTop.ano, qtd: exTop.qtd, totalExcecoes25_26: excecoes25_26.length }
          });
        }
      }

      // A6 · RP-11 parâmetro desatualizado (> 25%)
      if (temVendas && calc.desatualizado) {
        var sugeridoTxt = calc.semParametro
          ? 'sem parâmetro'
          : (calc.minSugerido + '/' + calc.maxSugerido);
        var divPct = Math.round(calc.divergencia * 100);
        alertasDetectados.push({
          regraId: 'A6',
          cod: cod,
          descricao: resultadoItem.descricao,
          resumo: 'Parâmetro desatualizado (' + divPct + '% de divergência)',
          detalhe: 'Máximo atual = ' + calc.maxAtual + ' pçs vs sugerido = ' + (calc.semParametro ? 'sem parâmetro' : calc.maxSugerido + ' pçs') + ' (sugestão: ' + sugeridoTxt + ').',
          acao: 'Revisar e atualizar o parâmetro vigente no ERP para ' + sugeridoTxt + '.',
          porQueImporta: 'Parâmetros defasados mantêm OPs desalinhadas com a demanda real (risco de falta ou excesso).',
          valores: { maxAtual: calc.maxAtual, maxSugerido: calc.maxSugerido, divergencia: calc.divergencia }
        });
      }
    });

    // A7 · Produção diária por setor (dia anterior à data de referência ou último dia disponível)
    var resumoProducao = analisarProducao(producaoRaw, cfg);
    resumoProducao.abaixoDaMeta.forEach(function (p) {
      alertasDetectados.push({
        regraId: 'A7',
        cod: 'SETOR-' + normalizarTexto(p.setor).toUpperCase(),
        descricao: 'Setor ' + p.setor,
        resumo: 'Produção abaixo de ' + Math.round((cfg.producaoMetaMinPct || 0.80) * 100) + '% da meta',
        detalhe: 'Setor ' + p.setor + ' produziu ' + p.kg + ' kg em ' + formatarDataBr(p.data) + ' = ' + Math.round(p.atingimento * 100) + '% da meta de ' + p.meta_kg + ' kg.',
        acao: 'Identificar o motivo da queda (quebra, setup, falta de matéria-prima) e informar plano de recuperação.',
        porQueImporta: 'Desvio diário acima de 20% compromete a cobertura dos itens críticos e o cumprimento das OPs.',
        valores: { setor: p.setor, data: p.data, kg: p.kg, meta_kg: p.meta_kg, atingimento: p.atingimento }
      });
    });

    return {
      itens: resultadosItens,
      excecoes: todasExcecoes,
      producao: resumoProducao,
      alertasDetectados: alertasDetectados,
      metadados: {
        temItens: temItens,
        temVendas: temVendas,
        temEstoque: temEstoque,
        temProducao: temProducao,
        usaPaiFilho: usaPaiFilho,
        anosVendas: Object.keys(anosPresentesMap).map(Number).sort()
      }
    };
  }

  /**
   * Analisa produção diária de ontem (ou último dia disponível) por setor (A7).
   */
  function analisarProducao(producaoRaw, config) {
    if (!Array.isArray(producaoRaw) || producaoRaw.length === 0) {
      return { dataAnalisada: null, setores: [], abaixoDaMeta: [], historico: [] };
    }

    var minPct = (config && config.producaoMetaMinPct !== undefined) ? config.producaoMetaMinPct : 0.80;

    // Determinar "ontem" em relação a dataReferencia ou o dia mais recente nos dados
    var datasUnicas = {};
    producaoRaw.forEach(function (r) {
      var d = normalizarDataIso(r.data);
      if (d) datasUnicas[d] = true;
    });
    var datasOrdenadas = Object.keys(datasUnicas).sort();
    var dataAlvo = datasOrdenadas.length > 0 ? datasOrdenadas[datasOrdenadas.length - 1] : null;

    if (config && config.dataReferencia) {
      var refDt = new Date(config.dataReferencia + 'T12:00:00');
      if (!isNaN(refDt.getTime())) {
        refDt.setDate(refDt.getDate() - 1);
        var ontemIso = refDt.toISOString().slice(0, 10);
        if (datasUnicas[ontemIso]) {
          dataAlvo = ontemIso;
        }
      }
    }

    var porSetor = {};
    var seriePorSetor = {};
    producaoRaw.forEach(function (r) {
      var d = normalizarDataIso(r.data);
      var setor = String(r.setor || '').trim();
      if (!setor || !d) return;
      if (!seriePorSetor[setor]) seriePorSetor[setor] = [];
      seriePorSetor[setor].push({
        data: d,
        kg: Number(r.kg) || 0,
        meta_kg: Number(r.meta_kg) || 0
      });

      if (d !== dataAlvo) return;
      if (!porSetor[setor]) {
        porSetor[setor] = { setor: setor, data: d, kg: 0, meta_kg: 0 };
      }
      porSetor[setor].kg += Number(r.kg) || 0;
      porSetor[setor].meta_kg += Number(r.meta_kg) || 0;
    });

    var setores = Object.keys(porSetor).map(function (s) {
      var info = porSetor[s];
      var atingimento = info.meta_kg > 0 ? (info.kg / info.meta_kg) : 1;
      var serie = (seriePorSetor[s] || []).sort(function (a, b) {
        return a.data.localeCompare(b.data);
      }).slice(-7);
      return {
        setor: info.setor,
        data: info.data,
        kg: info.kg,
        meta_kg: info.meta_kg,
        atingimento: atingimento,
        abaixoMeta: info.meta_kg > 0 && atingimento < minPct,
        series7Dias: serie
      };
    });

    var abaixo = setores.filter(function (s) { return s.abaixoMeta; });

    return {
      dataAnalisada: dataAlvo,
      setores: setores,
      abaixoDaMeta: abaixo,
      historico: producaoRaw
    };
  }

  function normalizarDataIso(dataStr) {
    if (!dataStr) return null;
    var s = String(dataStr).trim();
    var mIso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (mIso) {
      return mIso[1] + '-' + ('0' + mIso[2]).slice(-2) + '-' + ('0' + mIso[3]).slice(-2);
    }
    var mBr = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (mBr) {
      return mBr[3] + '-' + ('0' + mBr[2]).slice(-2) + '-' + ('0' + mBr[1]).slice(-2);
    }
    return null;
  }

  function formatarDataBr(iso) {
    var d = normalizarDataIso(iso);
    if (!d) return String(iso || '');
    var partes = d.split('-');
    return partes[2] + '/' + partes[1] + '/' + partes[0];
  }

  return {
    arredondarMeioParaCima: arredondarMeioParaCima,
    normalizarTexto: normalizarTexto,
    extrairAno: extrairAno,
    normalizarDataIso: normalizarDataIso,
    formatarDataBr: formatarDataBr,
    calcularQuartilExcel: calcularQuartilExcel,
    obterConfigSegmento: obterConfigSegmento,
    obterConfigCurva: obterConfigCurva,
    obterLimiarFaixa: obterLimiarFaixa,
    analisarAnoItem: analisarAnoItem,
    calcularTendencia: calcularTendencia,
    calcularParametroItem: calcularParametroItem,
    analisarProducao: analisarProducao,
    calcularTudo: calcularTudo
  };
}));
