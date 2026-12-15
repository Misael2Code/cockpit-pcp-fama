(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PCPWhatsApp = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STORAGE_WPP_KEY = 'cockpit_pcp_whatsapp_v1';

  function criarConfigPadrao() {
    return {
      numeroRemetente: '+55 11 99000-0000',
      nomeSessao: 'fama-pcp-remetente',
      modo: 'demo', // 'demo' | 'bridge'
      bridgeUrl: 'http://localhost:3001',
      statusConexao: 'desconectado', // 'desconectado' | 'aguardando_qr' | 'conectado'
      conectadoEm: null,
      logs: []
    };
  }

  function carregarConfig() {
    var padrao = criarConfigPadrao();
    if (typeof localStorage === 'undefined') return padrao;
    try {
      var raw = localStorage.getItem(STORAGE_WPP_KEY);
      if (!raw) return padrao;
      var parsed = JSON.parse(raw);
      return Object.assign(padrao, parsed, {
        logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, 20) : []
      });
    } catch (e) {
      return padrao;
    }
  }

  function salvarConfig(cfg) {
    var limpo = Object.assign(criarConfigPadrao(), cfg || {});
    limpo.numeroRemetente = String(limpo.numeroRemetente || '').trim();
    limpo.nomeSessao = String(limpo.nomeSessao || 'fama-pcp-remetente').trim() || 'fama-pcp-remetente';
    limpo.bridgeUrl = String(limpo.bridgeUrl || '').trim().replace(/\/+$/, '');
    limpo.logs = Array.isArray(limpo.logs) ? limpo.logs.slice(0, 20) : [];
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_WPP_KEY, JSON.stringify(limpo));
      } catch (e) {}
    }
    return limpo;
  }

  function restaurarPadrao() {
    var padrao = criarConfigPadrao();
    return salvarConfig(padrao);
  }

  /**
   * Converte telefone brasileiro (+55 11 99999-0000) para chatId do whatsapp-web.js (5511999990000@c.us).
   */
  function normalizarChatId(telefone) {
    var digitos = String(telefone || '').replace(/\D+/g, '');
    if (!digitos) return '';
    if (digitos.length <= 11 && digitos.indexOf('55') !== 0) {
      digitos = '55' + digitos;
    }
    return digitos + '@c.us';
  }

  /**
   * Gera um SVG determinístico simulando o QR Code de pareamento do whatsapp-web.js.
   */
  function gerarQrSvgSimulado(seedText) {
    var seed = String(seedText || 'fama-pcp');
    var h = 2166136261;
    for (var i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }

    var size = 21;
    var cell = 7;
    var rects = [];

    function finder(ox, oy) {
      rects.push('<rect x="' + (ox * cell) + '" y="' + (oy * cell) + '" width="' + (7 * cell) + '" height="' + (7 * cell) + '" fill="#111318"/>');
      rects.push('<rect x="' + ((ox + 1) * cell) + '" y="' + ((oy + 1) * cell) + '" width="' + (5 * cell) + '" height="' + (5 * cell) + '" fill="#ffffff"/>');
      rects.push('<rect x="' + ((ox + 2) * cell) + '" y="' + ((oy + 2) * cell) + '" width="' + (3 * cell) + '" height="' + (3 * cell) + '" fill="#111318"/>');
    }

    finder(0, 0);
    finder(size - 7, 0);
    finder(0, size - 7);

    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var inFinder =
          (x < 8 && y < 8) ||
          (x >= size - 8 && y < 8) ||
          (x < 8 && y >= size - 8);
        if (inFinder) continue;
        h ^= (x * 31 + y * 17);
        h = Math.imul(h, 16777619);
        if ((h >>> 0) % 2 === 0) {
          rects.push('<rect x="' + (x * cell) + '" y="' + (y * cell) + '" width="' + cell + '" height="' + cell + '" fill="#111318"/>');
        }
      }
    }

    var totalPx = size * cell;
    return '<svg width="148" height="148" viewBox="0 0 ' + totalPx + ' ' + totalPx + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="QR Code whatsapp-web.js">' +
      '<rect width="' + totalPx + '" height="' + totalPx + '" fill="#ffffff"/>' +
      rects.join('') +
    '</svg>';
  }

  /**
   * Consulta o status/QR no bridge Node.js (whatsapp-web.js) ou simula o pareamento no Modo Demo.
   */
  async function verificarOuGerarQr(cfg) {
    if (cfg.modo === 'bridge') {
      if (!cfg.bridgeUrl || !/^https?:\/\/.+/i.test(cfg.bridgeUrl)) {
        return {
          ok: false,
          erro: 'Informe uma URL válida para o servidor bridge do whatsapp-web.js (ex.: http://localhost:3001).'
        };
      }
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : null;
      try {
        var opts = { method: 'GET', headers: { 'Accept': 'application/json' } };
        if (ctrl) opts.signal = ctrl.signal;
        var resp = await fetch(cfg.bridgeUrl + '/status', opts);
        if (timer) clearTimeout(timer);
        if (!resp.ok) {
          return {
            ok: false,
            erro: 'Servidor whatsapp-web.js respondeu HTTP ' + resp.status + '.'
          };
        }
        var data = await resp.json();
        return {
          ok: true,
          simulado: false,
          conectado: !!data.ready || data.status === 'conectado',
          qrDataUrl: data.qrDataUrl || null,
          qrText: data.qr || null,
          numeroConectado: data.numero || cfg.numeroRemetente
        };
      } catch (err) {
        if (timer) clearTimeout(timer);
        return {
          ok: false,
          erro: 'Bridge whatsapp-web.js offline ou inacessível (' + ((err && err.message) || 'rede/CORS') + '). Use o Modo Demonstração enquanto o servidor Node.js não estiver conectado.'
        };
      }
    }

    // Modo Demonstração
    return {
      ok: true,
      simulado: true,
      conectado: false,
      qrText: '2@DEMO-FAMA-PCP|' + (cfg.nomeSessao || 'sessao') + '|' + Date.now()
    };
  }

  /**
   * Executa envio de teste em tempo real (bridge real whatsapp-web.js ou simulação imediata).
   */
  async function enviarTeste(cfg, destinoNumero, destinoNome, mensagem) {
    var chatId = normalizarChatId(destinoNumero);
    if (!chatId) {
      return {
        ok: false,
        erro: 'Informe um número de WhatsApp de destino válido (com DDD).'
      };
    }
    if (!String(mensagem || '').trim()) {
      return {
        ok: false,
        erro: 'Digite uma mensagem para testar o envio.'
      };
    }

    var payload = {
      lib: 'whatsapp-web.js',
      session: cfg.nomeSessao,
      from: cfg.numeroRemetente,
      chatId: chatId,
      text: String(mensagem).trim()
    };

    var inicio = Date.now();
    if (cfg.modo === 'bridge') {
      if (!cfg.bridgeUrl) {
        return { ok: false, erro: 'URL do servidor bridge whatsapp-web.js não configurada.' };
      }
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
      try {
        var opts = {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload)
        };
        if (ctrl) opts.signal = ctrl.signal;
        var resp = await fetch(cfg.bridgeUrl + '/send', opts);
        var lat = Date.now() - inicio;
        if (timer) clearTimeout(timer);
        if (!resp.ok) {
          return {
            ok: false,
            latenciaMs: lat,
            erro: 'Bridge respondeu HTTP ' + resp.status + ' ao enviar mensagem.'
          };
        }
        var data = await resp.json().catch(function () { return {}; });
        var regReal = {
          id: 'wpp-' + Date.now(),
          data: new Date().toISOString(),
          modo: 'bridge',
          de: cfg.numeroRemetente,
          para: destinoNumero,
          chatId: chatId,
          nomeDestino: destinoNome || destinoNumero,
          mensagem: payload.text,
          status: 'enviado (whatsapp-web.js)',
          latenciaMs: lat
        };
        cfg.logs = [regReal].concat(cfg.logs || []).slice(0, 20);
        salvarConfig(cfg);
        return { ok: true, simulado: false, latenciaMs: lat, payload: payload, resposta: data, registro: regReal };
      } catch (err) {
        if (timer) clearTimeout(timer);
        return {
          ok: false,
          latenciaMs: Date.now() - inicio,
          erro: 'Falha ao chamar bridge whatsapp-web.js (' + ((err && err.message) || 'offline') + ').'
        };
      }
    }

    // Modo Demonstração (simulado em tempo real)
    var latSim = 18;
    var regDemo = {
      id: 'wpp-' + Date.now(),
      data: new Date().toISOString(),
      modo: 'demo',
      de: cfg.numeroRemetente || 'Não configurado',
      para: destinoNumero,
      chatId: chatId,
      nomeDestino: destinoNome || destinoNumero,
      mensagem: payload.text,
      status: 'simulado (Modo Demo)',
      latenciaMs: latSim
    };
    cfg.logs = [regDemo].concat(cfg.logs || []).slice(0, 20);
    salvarConfig(cfg);
    return {
      ok: true,
      simulado: true,
      latenciaMs: latSim,
      payload: payload,
      registro: regDemo
    };
  }

  return {
    STORAGE_WPP_KEY: STORAGE_WPP_KEY,
    criarConfigPadrao: criarConfigPadrao,
    carregarConfig: carregarConfig,
    salvarConfig: salvarConfig,
    restaurarPadrao: restaurarPadrao,
    normalizarChatId: normalizarChatId,
    gerarQrSvgSimulado: gerarQrSvgSimulado,
    verificarOuGerarQr: verificarOuGerarQr,
    enviarTeste: enviarTeste
  };
}));
