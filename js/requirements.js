(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./engine.js'));
  } else {
    root.PCPRequirements = factory(root.PCPEngine);
  }
}(typeof self !== 'undefined' ? self : this, function (Engine) {
  'use strict';

  /**
   * Registro declarativo dos requisitos de dados por cálculo.
   * Permite avaliar pendências (bloqueios ou degradações) sem acoplamento à tela.
   */
  var REGISTRO_REQUISITOS = [
    {
      id: 'REQ-ITENS',
      dataset: 'itens',
      calculo: 'Parâmetros, estoque e alertas de item',
      tipo: 'bloqueia',
      escopo: ['cockpit', 'parametros', 'excecoes', 'estoque', 'alertas'],
      mensagem: 'Integre o cadastro de itens (código, segmento e curva) para calcular os parâmetros e estoques.'
    },
    {
      id: 'REQ-VENDAS',
      dataset: 'vendas',
      calculo: 'IQR, exceções e parâmetros',
      tipo: 'bloqueia',
      escopo: ['cockpit', 'parametros', 'excecoes'],
      mensagem: 'Integre as vendas de 2024, 2025 e 2026 para calcular o IQR e os parâmetros.'
    },
    {
      id: 'REQ-VENDAS-CLIENTE',
      dataset: 'vendas',
      campo: 'cliente',
      calculo: 'Identificação de compras atípicas (RP-05)',
      tipo: 'bloqueia',
      escopo: ['cockpit', 'parametros', 'excecoes'],
      mensagem: 'Inclua o cliente em cada venda para identificar compras atípicas.'
    },
    {
      id: 'REQ-VENDAS-ANOS',
      dataset: 'vendas',
      calculo: 'Tendência e exceções nos 3 anos (RP-01/RP-06)',
      tipo: 'degrada',
      escopo: ['cockpit', 'parametros', 'excecoes'],
      mensagemTemplate: 'Só há vendas de {anos}. A tendência e a exceção por ano ficam incompletas.'
    },
    {
      id: 'REQ-ITENS-PAI',
      dataset: 'itens',
      campo: 'pai_cod',
      calculo: 'Soma de vendas Pai e Filho (RP-02)',
      tipo: 'degrada',
      escopo: ['cockpit', 'parametros'],
      mensagem: 'Integre o vínculo Pai e Filho para somar as vendas dos códigos filhos. Calculando por código.'
    },
    {
      id: 'REQ-ITENS-ATUAL',
      dataset: 'itens',
      campo: 'min_atual/max_atual',
      calculo: 'Comparação com parâmetro atual (RP-11)',
      tipo: 'degrada',
      escopo: ['cockpit', 'parametros', 'alertas'],
      mensagem: 'Integre o parâmetro atual para comparar com o sugerido.'
    },
    {
      id: 'REQ-ESTOQUE',
      dataset: 'estoque',
      calculo: 'Excedente, cobertura e sugestão de OP (RE/RX)',
      tipo: 'bloqueia',
      escopo: ['cockpit', 'estoque', 'alertas'],
      mensagem: 'Integre o estoque (físico, reservado e OP aberta) para calcular excedente e sugestão de OP.'
    },
    {
      id: 'REQ-PRODUCAO',
      dataset: 'producao',
      calculo: 'Alerta A7 de produção diária por setor',
      tipo: 'bloqueia',
      escopo: ['cockpit', 'alertas'],
      mensagem: 'Integre a produção diária por setor para alertar desvios da meta.'
    }
  ];

  function colunaPresente(linhas, campo) {
    if (!Array.isArray(linhas) || linhas.length === 0) return false;
    return linhas.some(function (r) {
      return r && Object.prototype.hasOwnProperty.call(r, campo);
    });
  }

  function campoPreenchidoEmAlgum(linhas, campo) {
    if (!Array.isArray(linhas) || linhas.length === 0) return false;
    return linhas.some(function (r) {
      return r && r[campo] !== undefined && r[campo] !== null && String(r[campo]).trim() !== '';
    });
  }

  /**
   * Avalia os datasets carregados e retorna lista de cards de pendência
   * + flags por tela/cálculo.
   */
  function avaliarPendencias(datasets, config, resultadoMotor) {
    var ds = datasets || {};
    var cfg = config || {};
    var itens = Array.isArray(ds.itens) ? ds.itens : [];
    var vendas = Array.isArray(ds.vendas) ? ds.vendas : [];
    var estoque = Array.isArray(ds.estoque) ? ds.estoque : [];
    var producao = Array.isArray(ds.producao) ? ds.producao : [];

    var pendencias = [];

    if (itens.length === 0) {
      pendencias.push(Object.assign({}, REGISTRO_REQUISITOS[0]));
    } else {
      if (!colunaPresente(itens, 'pai_cod')) {
        pendencias.push(Object.assign({}, REGISTRO_REQUISITOS[4]));
      }
      var temMinAtual = campoPreenchidoEmAlgum(itens, 'min_atual');
      var temMaxAtual = campoPreenchidoEmAlgum(itens, 'max_atual');
      if (!temMinAtual && !temMaxAtual) {
        pendencias.push(Object.assign({}, REGISTRO_REQUISITOS[5]));
      }
    }

    if (vendas.length === 0) {
      pendencias.push(Object.assign({}, REGISTRO_REQUISITOS[1]));
    } else {
      if (!campoPreenchidoEmAlgum(vendas, 'cliente')) {
        pendencias.push(Object.assign({}, REGISTRO_REQUISITOS[2]));
      }

      var anosSet = {};
      vendas.forEach(function (v) {
        var ano = Engine && Engine.extrairAno ? Engine.extrairAno(v.data) : null;
        if (ano) anosSet[ano] = true;
      });
      var anosPresentes = Object.keys(anosSet).map(Number).sort();
      var anosEsperados = (cfg.anosBase && cfg.anosBase.length) ? cfg.anosBase : [2024, 2025, 2026];
      var anosFaltantes = anosEsperados.filter(function (a) { return !anosSet[a]; });

      if (anosPresentes.length > 0 && anosFaltantes.length > 0) {
        pendencias.push(Object.assign({}, REGISTRO_REQUISITOS[3], {
          mensagem: REGISTRO_REQUISITOS[3].mensagemTemplate.replace('{anos}', anosPresentes.join(', '))
        }));
      }
    }

    if (estoque.length === 0) {
      pendencias.push(Object.assign({}, REGISTRO_REQUISITOS[6]));
    }

    if (producao.length === 0) {
      pendencias.push(Object.assign({}, REGISTRO_REQUISITOS[7]));
    }

    // Pendências por item (n < 5 clientes no ano -> IQR indisponível)
    var avisosIqrPorItem = [];
    if (resultadoMotor && Array.isArray(resultadoMotor.itens)) {
      resultadoMotor.itens.forEach(function (it) {
        if (it.especial) return;
        (it.anos || []).forEach(function (ano) {
          var an = it.analisesPorAno && it.analisesPorAno[ano];
          if (an && an.nClientes > 0 && an.nClientes < ((cfg.iqrMinClientes) || 5)) {
            avisosIqrPorItem.push({
              cod: it.cod,
              ano: ano,
              nClientes: an.nClientes,
              tipo: 'degrada',
              mensagem: 'IQR indisponível para este item em ' + ano + ': menos de ' +
                ((cfg.iqrMinClientes) || 5) + ' clientes. Usando só o limiar por faixa.'
            });
          }
        });
      });
    }

    var bloqueiosPorTela = {};
    pendencias.forEach(function (p) {
      if (p.tipo === 'bloqueia') {
        (p.escopo || []).forEach(function (tela) {
          bloqueiosPorTela[tela] = true;
        });
      }
    });

    return {
      pendencias: pendencias,
      avisosIqrPorItem: avisosIqrPorItem,
      bloqueiosPorTela: bloqueiosPorTela,
      temBloqueio: function (tela) { return !!bloqueiosPorTela[tela]; },
      paraTela: function (tela) {
        return pendencias.filter(function (p) {
          return !p.escopo || p.escopo.indexOf(tela) !== -1;
        });
      }
    };
  }

  return {
    REGISTRO_REQUISITOS: REGISTRO_REQUISITOS,
    avaliarPendencias: avaliarPendencias
  };
}));
