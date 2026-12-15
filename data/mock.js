(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PCPMock = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function pad3(n) {
    var s = String(n);
    while (s.length < 3) s = '0' + s;
    return s;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  /**
   * Algoritmo determinístico da Seção 7 para gerar vendas por cliente no ano.
   * data = AAAA-MM-15, com MM = (k mod 12) + 1, k = índice do cliente (0..n-1)
   */
  function distribuirVendas(cod, ano, total, n, destaque) {
    var linhas = [];
    var k = 0;
    var restanteTotal = total;
    var restanteN = n;

    if (destaque) {
      var mmDest = (k % 12) + 1;
      linhas.push({
        data: ano + '-' + pad2(mmDest) + '-15',
        cod: cod,
        cliente: destaque.nome,
        qtd: destaque.qtd
      });
      restanteTotal -= destaque.qtd;
      restanteN -= 1;
      k += 1;
    }

    if (restanteN > 0) {
      var base = Math.floor(restanteTotal / restanteN);
      var resto = restanteTotal - base * restanteN;
      for (var i = 0; i < restanteN; i++) {
        var qtd = i < resto ? base + 1 : base;
        var mm = (k % 12) + 1;
        var numCliente = destaque ? i + 1 : i + 1;
        linhas.push({
          data: ano + '-' + pad2(mm) + '-15',
          cod: cod,
          cliente: 'Cliente ' + pad3(numCliente),
          qtd: qtd
        });
        k += 1;
      }
    }

    return linhas;
  }

  function gerarDadosMock() {
    var itens = [
      {
        cod: 'MOLA-0001',
        descricao: 'Mola convencional dianteira',
        segmento: 'Convencional',
        curva: 'A',
        especial: 'N',
        suspenso: 'N',
        pai_cod: '',
        min_atual: 100,
        max_atual: 300
      },
      {
        cod: 'MOLA-0002',
        descricao: 'Mola convencional traseira',
        segmento: 'Convencional',
        curva: 'B+',
        especial: 'N',
        suspenso: 'N',
        pai_cod: '',
        min_atual: 60,
        max_atual: 250
      },
      {
        cod: 'MOLA-0003',
        descricao: 'Mola plana leve',
        segmento: 'Plana',
        curva: 'B',
        especial: 'N',
        suspenso: 'N',
        pai_cod: '',
        min_atual: 30,
        max_atual: 200
      },
      {
        cod: 'HELIC-0004',
        descricao: 'Mola helicoidal média',
        segmento: 'Helicoidal',
        curva: 'B+',
        especial: 'N',
        suspenso: 'N',
        pai_cod: '',
        min_atual: 10,
        max_atual: 60
      },
      {
        cod: 'MOLA-0005',
        descricao: 'Mola convencional antiga',
        segmento: 'Convencional',
        curva: 'C',
        especial: 'N',
        suspenso: 'N',
        pai_cod: '',
        min_atual: 3,
        max_atual: 10
      },
      {
        cod: 'MOLA-0006',
        descricao: 'Mola convencional sob encomenda',
        segmento: 'Convencional',
        curva: 'B',
        especial: 'N',
        suspenso: 'N',
        pai_cod: '',
        min_atual: 20,
        max_atual: 60
      },
      {
        cod: 'MOLA-0007',
        descricao: 'Mola convencional parada',
        segmento: 'Convencional',
        curva: 'B',
        especial: 'N',
        suspenso: 'N',
        pai_cod: '',
        min_atual: 300,
        max_atual: 900
      }
    ];

    var vendas = []
      // MOLA-0001
      .concat(distribuirVendas('MOLA-0001', 2024, 1050, 60))
      .concat(distribuirVendas('MOLA-0001', 2025, 1000, 60))
      .concat(distribuirVendas('MOLA-0001', 2026, 1080, 60))
      // MOLA-0002
      .concat(distribuirVendas('MOLA-0002', 2024, 140, 14))
      .concat(distribuirVendas('MOLA-0002', 2025, 150, 15))
      .concat(distribuirVendas('MOLA-0002', 2026, 230, 12, { nome: 'Cliente Destaque A', qtd: 130 }))
      // MOLA-0003
      .concat(distribuirVendas('MOLA-0003', 2024, 520, 52))
      .concat(distribuirVendas('MOLA-0003', 2025, 450, 45))
      .concat(distribuirVendas('MOLA-0003', 2026, 300, 35))
      // HELIC-0004
      .concat(distribuirVendas('HELIC-0004', 2024, 100, 20))
      .concat(distribuirVendas('HELIC-0004', 2025, 180, 25))
      .concat(distribuirVendas('HELIC-0004', 2026, 260, 28))
      // MOLA-0005
      .concat(distribuirVendas('MOLA-0005', 2024, 7, 4))
      .concat(distribuirVendas('MOLA-0005', 2025, 5, 3))
      .concat(distribuirVendas('MOLA-0005', 2026, 2, 2))
      // MOLA-0006
      .concat(distribuirVendas('MOLA-0006', 2024, 300, 1, { nome: 'Cliente Único', qtd: 300 }))
      .concat(distribuirVendas('MOLA-0006', 2025, 300, 1, { nome: 'Cliente Único', qtd: 300 }))
      .concat(distribuirVendas('MOLA-0006', 2026, 300, 1, { nome: 'Cliente Único', qtd: 300 }))
      // MOLA-0007
      .concat(distribuirVendas('MOLA-0007', 2024, 1800, 11, { nome: 'Cliente Destaque B', qtd: 1500 }))
      .concat(distribuirVendas('MOLA-0007', 2025, 200, 20))
      .concat(distribuirVendas('MOLA-0007', 2026, 150, 15));

    var estoque = [
      { cod: 'MOLA-0001', fisico: 0,   reservado: 40, op_aberta: 0 },
      { cod: 'MOLA-0002', fisico: 120, reservado: 10, op_aberta: 0 },
      { cod: 'MOLA-0003', fisico: 150, reservado: 20, op_aberta: 0 },
      { cod: 'HELIC-0004', fisico: 50, reservado: 5,  op_aberta: 400 },
      { cod: 'MOLA-0005', fisico: 16,  reservado: 0,  op_aberta: 0 },
      { cod: 'MOLA-0006', fisico: 220, reservado: 0,  op_aberta: 0 },
      { cod: 'MOLA-0007', fisico: 900, reservado: 0,  op_aberta: 0 }
    ];

    // 7 dias terminando em 13/12/2026 (2026-12-07 a 2026-12-13)
    var datas = [
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13'
    ];
    var seriesProducao = [
      { setor: 'Plana',        meta_kg: 400, kgs: [410, 395, 405, 420, 390, 400, 415] },
      { setor: 'Convencional', meta_kg: 500, kgs: [505, 498, 510, 495, 502, 500, 310] },
      { setor: 'Helicoidal',   meta_kg: 100, kgs: [100, 98, 102, 101, 99, 100, 97] },
      { setor: 'Fundição',     meta_kg: 300, kgs: [300, 305, 295, 310, 298, 302, 299] }
    ];

    var producao = [];
    seriesProducao.forEach(function (serie) {
      datas.forEach(function (dt, idx) {
        producao.push({
          data: dt,
          setor: serie.setor,
          kg: serie.kgs[idx],
          meta_kg: serie.meta_kg
        });
      });
    });

    return {
      itens: itens,
      vendas: vendas,
      estoque: estoque,
      producao: producao,
      hoje: '2026-12-14'
    };
  }

  return {
    gerarDadosMock: gerarDadosMock,
    distribuirVendas: distribuirVendas
  };
}));
