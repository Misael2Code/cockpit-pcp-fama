'use strict';

var assert = require('assert');
var Config = require('../js/config.js');
var Mock = require('../data/mock.js');
var Engine = require('../js/engine.js');
var Requirements = require('../js/requirements.js');
var Users = require('../js/users.js');
var WhatsApp = require('../js/whatsapp.js');
var Alerts = require('../js/alerts.js');
var DataSources = require('../js/datasources.js');

var falhas = 0;
var total = 0;
var pendentes = [];

function testar(nome, fn) {
  total += 1;
  try {
    var ret = fn();
    if (ret && typeof ret.then === 'function') {
      pendentes.push(
        ret.then(
          function () { console.log('  [OK] ' + nome); },
          function (err) {
            falhas += 1;
            console.error('  [FALHA] ' + nome + '\n    ' + err.message);
          }
        )
      );
    } else {
      console.log('  [OK] ' + nome);
    }
  } catch (err) {
    falhas += 1;
    console.error('  [FALHA] ' + nome + '\n    ' + err.message);
  }
}

console.log('=== Testes de Aceitação: Motor PCP ===\n');

var cfg = Config.criarConfigPadrao();
var dadosMock = Mock.gerarDadosMock();
var resultado = Engine.calcularTudo(dadosMock, cfg);

function obterItem(cod) {
  var found = resultado.itens.find(function (i) { return i.cod === cod; });
  assert.ok(found, 'Item ' + cod + ' deve existir no resultado');
  return found;
}

testar('Gera corretamente os 7 itens e 7 dias de produção do mock', function () {
  assert.strictEqual(dadosMock.itens.length, 7);
  assert.strictEqual(dadosMock.estoque.length, 7);
  assert.strictEqual(dadosMock.producao.length, 28); // 4 setores * 7 dias
  assert.strictEqual(resultado.itens.length, 7);
});

testar('QUARTIL compatível com Excel em [57,58,59,60,60,61,62,63,90,92]', function () {
  var arr = [57, 58, 59, 60, 60, 61, 62, 63, 90, 92];
  var q1 = Engine.calcularQuartilExcel(arr, 0.25);
  var q3 = Engine.calcularQuartilExcel(arr, 0.75);
  assert.strictEqual(q1, 59.25);
  assert.strictEqual(q3, 62.75);
});

testar('MOLA-0001: ajustado 1050/1000/1080, neutra, ref 1080, 108/270, virtual -40, exc 0, cob 0', function () {
  var it = obterItem('MOLA-0001');
  assert.deepStrictEqual(it.ajustados, [1050, 1000, 1080]);
  assert.strictEqual(it.tendencia.rotulo, 'neutra');
  assert.strictEqual(it.ref, 1080);
  assert.strictEqual(it.minSugerido, 108);
  assert.strictEqual(it.maxSugerido, 270);
  assert.strictEqual(it.virtual, -40);
  assert.strictEqual(it.excedente, 0);
  assert.strictEqual(it.coberturaMeses, 0);
  assert.strictEqual(it.sugestaoOp, 310); // 270 - (-40)
  assert.strictEqual(it.estoqueZerado, true);
});

testar('MOLA-0002: remove 130 (2026), queda, ref 125, 11/50, virtual 110, exc 60, cob 10,6 + contraprova 21/92', function () {
  var it = obterItem('MOLA-0002');
  assert.deepStrictEqual(it.ajustados, [140, 150, 100]);
  assert.strictEqual(it.analisesPorAno[2026].excecoesRemovidas.length, 1);
  assert.strictEqual(it.analisesPorAno[2026].excecoesRemovidas[0].cliente, 'Cliente Destaque A');
  assert.strictEqual(it.analisesPorAno[2026].excecoesRemovidas[0].qtd, 130);
  assert.strictEqual(it.tendencia.rotulo, 'queda');
  assert.strictEqual(it.ref, 125);
  assert.strictEqual(it.parametroBase, 125);
  assert.ok(Number.isInteger(it.parametroBase));
  assert.strictEqual(it.minSugerido, 11);
  assert.strictEqual(it.maxSugerido, 50);
  assert.strictEqual(it.virtual, 110);
  assert.strictEqual(it.excedente, 60);
  assert.strictEqual(Number(it.coberturaMeses.toFixed(1)), 10.6);
  // Contraprova sem exceções
  assert.strictEqual(it.semExcecoes.ref, 230);
  assert.strictEqual(it.semExcecoes.minSugerido, 21);
  assert.strictEqual(it.semExcecoes.maxSugerido, 92);
});

testar('MOLA-0003: ajustado 520/450/300, queda, fator 1,10 -> ref 390, 39/195, virtual 130, exc 0, cob 4,0, sem alertas', function () {
  var it = obterItem('MOLA-0003');
  assert.deepStrictEqual(it.ajustados, [520, 450, 300]);
  assert.strictEqual(it.tendencia.rotulo, 'queda');
  assert.strictEqual(Math.round(it.ref * 100) / 100, 390);
  assert.strictEqual(it.minSugerido, 39);
  assert.strictEqual(it.maxSugerido, 195);
  assert.strictEqual(it.virtual, 130);
  assert.strictEqual(it.excedente, 0);
  assert.strictEqual(Number(it.coberturaMeses.toFixed(1)), 4.0);
});

testar('HELIC-0004: ajustado 100/180/260, crescente, ref 220, 20/88, virtual 45, OP extra 400 > 51,6', function () {
  var it = obterItem('HELIC-0004');
  assert.deepStrictEqual(it.ajustados, [100, 180, 260]);
  assert.strictEqual(it.tendencia.rotulo, 'crescente');
  assert.strictEqual(it.ref, 220);
  assert.strictEqual(it.minSugerido, 20);
  assert.strictEqual(it.maxSugerido, 88);
  assert.strictEqual(it.virtual, 45);
  assert.strictEqual(it.excedente, 0);
  assert.strictEqual(Number(it.coberturaMeses.toFixed(1)), 2.5);
  assert.strictEqual(Number(it.limiteOp.toFixed(1)), 51.6);
  assert.strictEqual(it.opExtra, true);
});

testar('MOLA-0005: ajustado 7/5/2, queda, ref 3,5, 0/0 (curva C < 10), virtual 16, exc 16, sem giro', function () {
  var it = obterItem('MOLA-0005');
  assert.deepStrictEqual(it.ajustados, [7, 5, 2]);
  assert.strictEqual(it.tendencia.rotulo, 'queda');
  assert.strictEqual(it.ref, 3.5);
  assert.strictEqual(it.minSugerido, 0);
  assert.strictEqual(it.maxSugerido, 0);
  assert.strictEqual(it.regraZeroAplicada, true);
  assert.strictEqual(it.virtual, 16);
  assert.strictEqual(it.excedente, 16);
  assert.strictEqual(it.coberturaTexto, 'sem giro');
});

testar('MOLA-0006: cliente único 3 anos -> ajustado 0/0/0, sem parâmetro, virtual 220, exc 220, sem giro', function () {
  var it = obterItem('MOLA-0006');
  assert.deepStrictEqual(it.ajustados, [0, 0, 0]);
  assert.strictEqual(it.tendencia.rotulo, 'não se aplica');
  assert.strictEqual(it.semParametro, true);
  assert.strictEqual(it.motivoSemParametro, 'cliente único');
  assert.strictEqual(it.minSugerido, null);
  assert.strictEqual(it.maxSugerido, null);
  assert.strictEqual(it.virtual, 220);
  assert.strictEqual(it.excedente, 220);
  assert.strictEqual(it.coberturaTexto, 'sem giro');
});

testar('MOLA-0007: remove 1500 (2024), queda, ref 175, 18/88, virtual 900, exc 812, cob 61,7 + origem RX-04', function () {
  var it = obterItem('MOLA-0007');
  assert.deepStrictEqual(it.ajustados, [300, 200, 150]);
  assert.strictEqual(it.analisesPorAno[2024].excecoesRemovidas.length, 1);
  assert.strictEqual(it.analisesPorAno[2024].excecoesRemovidas[0].cliente, 'Cliente Destaque B');
  assert.strictEqual(it.analisesPorAno[2024].excecoesRemovidas[0].qtd, 1500);
  assert.strictEqual(it.tendencia.rotulo, 'queda');
  assert.strictEqual(it.ref, 175);
  assert.strictEqual(it.minSugerido, 18);
  assert.strictEqual(it.maxSugerido, 88);
  assert.strictEqual(it.virtual, 900);
  assert.strictEqual(it.excedente, 812);
  assert.strictEqual(Number(it.coberturaMeses.toFixed(1)), 61.7);
  assert.ok(it.origemExcedente && it.origemExcedente.indexOf('Cliente Destaque B') !== -1);
});

testar('Lista completa de alertas esperados (A1 a A7 e MOLA-0003 sem alertas)', function () {
  function codsPorRegra(regraId) {
    return resultado.alertasDetectados
      .filter(function (a) { return a.regraId === regraId; })
      .map(function (a) { return a.cod; })
      .sort();
  }

  assert.deepStrictEqual(codsPorRegra('A1'), ['MOLA-0001']);
  assert.deepStrictEqual(codsPorRegra('A2'), ['MOLA-0001']);
  assert.deepStrictEqual(codsPorRegra('A3'), ['HELIC-0004']);
  assert.deepStrictEqual(codsPorRegra('A4'), ['MOLA-0002', 'MOLA-0005', 'MOLA-0006', 'MOLA-0007']);
  assert.deepStrictEqual(codsPorRegra('A5'), ['MOLA-0002', 'MOLA-0006']);
  assert.deepStrictEqual(codsPorRegra('A6'), ['HELIC-0004', 'MOLA-0002', 'MOLA-0005', 'MOLA-0006', 'MOLA-0007']);
  assert.deepStrictEqual(codsPorRegra('A7'), ['SETOR-CONVENCIONAL']);

  var alertasMola3 = resultado.alertasDetectados.filter(function (a) { return a.cod === 'MOLA-0003'; });
  assert.strictEqual(alertasMola3.length, 0);
});

testar('Caso de borda: n < 5 (IQR indisponível) usa apenas o limiar por faixa', function () {
  var res = Engine.analisarAnoItem(
    'TEST-N3',
    2026,
    { 'Cli A': 40, 'Cli B': 10, 'Cli C': 10 }, // T = 60 -> limiar 20; n = 3 < 5
    cfg,
    {},
    false
  );
  assert.strictEqual(res.iqrDisponivel, false);
  assert.strictEqual(res.excecoesRemovidas.length, 1);
  assert.strictEqual(res.excecoesRemovidas[0].cliente, 'Cli A');
  assert.strictEqual(res.totalAjustado, 20);
});

testar('Caso de borda: n = 1 remove todo volume do ano', function () {
  var res = Engine.analisarAnoItem(
    'TEST-N1',
    2026,
    { 'Unico': 15 },
    cfg,
    {},
    false
  );
  assert.strictEqual(res.clienteUnico, true);
  assert.strictEqual(res.excecoesRemovidas.length, 1);
  assert.strictEqual(res.totalAjustado, 0);
});

testar('Caso de borda: política "remover quando A" remove suspeita que tinha apenas Sinal A', function () {
  // T = 240 (faixa 200-500, limiar 50). 5 clientes: 60, 50, 45, 45, 40.
  // Q1 = 45, Q3 = 50, IQR = 5, limSup = 57.5 -> 60 tem A+B, 50 tem só A (Suspeita em A_e_B).
  var vendasMap = { 'C1': 60, 'C2': 50, 'C3': 45, 'C4': 45, 'C5': 40 };
  var resPadrao = Engine.analisarAnoItem('TEST-POL', 2026, vendasMap, cfg, {}, false);
  assert.strictEqual(resPadrao.excecoesRemovidas.length, 1);
  assert.strictEqual(resPadrao.suspeitas.length, 2);

  var cfgA = Config.clonar(cfg);
  cfgA.politicaExcecao = 'apenas_A';
  var resA = Engine.analisarAnoItem('TEST-POL', 2026, vendasMap, cfgA, {}, false);
  assert.strictEqual(resA.excecoesRemovidas.length, 2);
  assert.strictEqual(resA.totalAjustado, 130);
});

testar('Caso de borda: decisão humana prevalece sobre a regra', function () {
  var decisoes = {
    'MOLA-0002::2026::Cliente Destaque A': 'manter'
  };
  var resComDecisao = Engine.calcularTudo(dadosMock, cfg, { decisoesExcecoes: decisoes });
  var m2 = resComDecisao.itens.find(function (i) { return i.cod === 'MOLA-0002'; });
  assert.strictEqual(m2.ajustados[2], 230);
  assert.strictEqual(m2.ref, 230);
  assert.strictEqual(m2.minSugerido, 21);
  assert.strictEqual(m2.maxSugerido, 92);
});

testar('Caso de borda: dataset ausente gera card de pendência sem lançar erro', function () {
  var dsSemVendas = {
    itens: dadosMock.itens,
    vendas: [],
    estoque: [],
    producao: []
  };
  var resSem = Engine.calcularTudo(dsSemVendas, cfg);
  var aval = Requirements.avaliarPendencias(dsSemVendas, cfg, resSem);
  assert.ok(aval.pendencias.some(function (p) { return p.id === 'REQ-VENDAS' && p.tipo === 'bloqueia'; }));
  assert.ok(aval.pendencias.some(function (p) { return p.id === 'REQ-ESTOQUE' && p.tipo === 'bloqueia'; }));
  assert.ok(aval.pendencias.some(function (p) { return p.id === 'REQ-PRODUCAO' && p.tipo === 'bloqueia'; }));
});

testar('Caso de borda: vínculo Pai e Filho (RP-02) soma vendas dos filhos no pai', function () {
  var vendasPF = [];
  [2024, 2025, 2026].forEach(function (ano) {
    for (var i = 1; i <= 5; i++) {
      vendasPF.push({ data: ano + '-05-15', cod: 'PAI-01', cliente: 'Cli ' + i, qtd: 10 });
      vendasPF.push({ data: ano + '-05-15', cod: 'FILHO-01', cliente: 'Cli ' + (i + 5), qtd: 10 });
    }
  });
  var dsPaiFilho = {
    itens: [
      { cod: 'PAI-01', descricao: 'Item Pai', segmento: 'Convencional', curva: 'A', especial: 'N', suspenso: 'N', pai_cod: '', min_atual: 10, max_atual: 30 },
      { cod: 'FILHO-01', descricao: 'Item Filho', segmento: 'Convencional', curva: 'A', especial: 'N', suspenso: 'N', pai_cod: 'PAI-01' }
    ],
    vendas: vendasPF,
    estoque: [{ cod: 'PAI-01', fisico: 20, reservado: 0, op_aberta: 0 }],
    producao: dadosMock.producao
  };
  var resPF = Engine.calcularTudo(dsPaiFilho, cfg);
  assert.strictEqual(resPF.itens.length, 1);
  assert.deepStrictEqual(resPF.itens[0].filhos, ['FILHO-01']);
  assert.deepStrictEqual(resPF.itens[0].ajustados, [100, 100, 100]);
  assert.strictEqual(resPF.itens[0].minSugerido, 10);
  assert.strictEqual(resPF.itens[0].maxSugerido, 25);
});

testar('Usuários e Perfis: resolve rota de destinatários e filtro por perfil', function () {
  var uState = Users.criarEstadoPadrao();
  var rota = Users.resolverDestinatariosPorPerfis(uState, ['PCP', 'Gerente de Produção']);
  assert.strictEqual(rota.usuarios.length, 2);
  assert.ok(rota.nomesTexto.indexOf('Carla Mendes') !== -1);
  assert.ok(rota.nomesTexto.indexOf('Roberto Silva') !== -1);

  var alertas = Alerts.construirAlertas(resultado.alertasDetectados, cfg, { relogioSimulado: '2026-12-14T09:00:00', porId: {} }, uState);
  var a1 = alertas.find(function (a) { return a.regra === 'A1'; });
  assert.ok(a1 && a1.destinatario.whatsapps.length === 2);

  var juliana = uState.usuarios.find(function (u) { return u.id === 'u-juliana'; });
  var carla = uState.usuarios.find(function (u) { return u.id === 'u-carla'; });
  assert.strictEqual(Users.usuarioRecebeAlerta(carla, a1), true);
  assert.strictEqual(Users.usuarioRecebeAlerta(juliana, a1), false);
});

testar('Alertas: leitura por usuário e troca de mensagens na atividade', function () {
  var uState = Users.criarEstadoPadrao();
  var estadoAl = { relogioSimulado: '2026-12-14T10:15:00', porId: {} };
  var alertas = Alerts.construirAlertas(resultado.alertasDetectados, cfg, estadoAl, uState);
  var al = alertas[0];
  var carla = uState.usuarios.find(function (u) { return u.id === 'u-carla'; });
  var leandro = uState.usuarios.find(function (u) { return u.id === 'u-leandro'; });

  Alerts.marcarLido(al, estadoAl, carla);
  assert.ok(al.lidoPor[carla.id]);
  assert.strictEqual(al.lidoPor[carla.id].perfil, 'PCP');

  Alerts.adicionarMensagemUsuario(al, estadoAl, carla, 'OP aberta hoje cedo.', leandro);
  assert.strictEqual(al.mensagensThread.length, 2);
  assert.strictEqual(al.mensagensThread[1].autor, 'Carla Mendes');
  assert.ok(al.mensagensThread[1].para.indexOf('Leandro') !== -1);
});

testar('WhatsApp (whatsapp-web.js): normaliza chatId e envia teste simulado no Modo Demo', async function () {
  assert.strictEqual(WhatsApp.normalizarChatId('+55 (11) 99100-0002'), '5511991000002@c.us');
  var svg = WhatsApp.gerarQrSvgSimulado('teste-fama');
  assert.ok(svg.indexOf('<svg') === 0);

  var wCfg = WhatsApp.criarConfigPadrao();
  var res = await WhatsApp.enviarTeste(wCfg, '+55 11 99100-0002', 'Carla Mendes', 'Teste de alerta PCP');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.simulado, true);
  assert.strictEqual(res.payload.chatId, '5511991000002@c.us');
  assert.strictEqual(wCfg.logs.length, 1);
});

testar('Totvs REST: validação síncrona de URL vazia/inválida em testarConexaoTotvs', function () {
  assert.strictEqual(typeof DataSources.testarConexaoTotvs, 'function');
  return DataSources.testarConexaoTotvs('', '', 'itens').then(function (r) {
    assert.strictEqual(r.ok, false);
    assert.ok(r.erro.indexOf('Informe a URL') !== -1);
  });
});

Promise.all(pendentes).then(function () {
  console.log('\nResumo: ' + (total - falhas) + '/' + total + ' testes passaram.');
  if (falhas > 0) {
    process.exit(1);
  }
});
