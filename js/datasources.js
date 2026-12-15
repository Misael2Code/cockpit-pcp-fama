(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./engine.js'), require('../data/mock.js'));
  } else {
    root.PCPDataSources = factory(root.PCPEngine, root.PCPMock);
  }
}(typeof self !== 'undefined' ? self : this, function (Engine, Mock) {
  'use strict';

  var STORAGE_FILES_KEY = 'cockpit_pcp_files_v1';
  var STORAGE_REGISTRY_KEY = 'cockpit_pcp_registry_v1';
  var STORAGE_TOTVS_KEY = 'cockpit_pcp_totvs_v1';

  /**
   * Esquema dos 4 datasets com campos obrigatórios, opcionais e sinônimos de cabeçalho.
   */
  var ESQUEMAS = {
    itens: {
      id: 'itens',
      nome: 'Cadastro de Itens',
      descricao: 'Cadastro mestre, segmento, curva ABC e parâmetros vigentes.',
      campos: [
        { nome: 'cod', rotulo: 'Código', obrigatorio: true, tipo: 'texto', sinonimos: ['cod', 'codigo', 'item', 'codigo_item', 'cod_item', 'sku', 'produto'] },
        { nome: 'descricao', rotulo: 'Descrição', obrigatorio: true, tipo: 'texto', sinonimos: ['descricao', 'desc', 'nome', 'nome_item'] },
        { nome: 'segmento', rotulo: 'Segmento', obrigatorio: true, tipo: 'texto', sinonimos: ['segmento', 'linha', 'familia', 'grupo'] },
        { nome: 'curva', rotulo: 'Curva', obrigatorio: true, tipo: 'texto', sinonimos: ['curva', 'abc', 'curva_abc', 'classe'] },
        { nome: 'especial', rotulo: 'Especial (S/N)', obrigatorio: false, tipo: 'sn', padrao: 'N', sinonimos: ['especial', 'item_especial', 'sob_encomenda'] },
        { nome: 'suspenso', rotulo: 'Suspenso (S/N)', obrigatorio: false, tipo: 'sn', padrao: 'N', sinonimos: ['suspenso', 'inativo', 'bloqueado'] },
        { nome: 'pai_cod', rotulo: 'Código Pai', obrigatorio: false, tipo: 'texto', sinonimos: ['pai_cod', 'pai', 'codigo_pai', 'cod_pai', 'item_pai'] },
        { nome: 'min_atual', rotulo: 'Mín. Atual', obrigatorio: false, tipo: 'numero_opcional', sinonimos: ['min_atual', 'minimo_atual', 'min', 'estoque_minimo', 'min_erp'] },
        { nome: 'max_atual', rotulo: 'Máx. Atual', obrigatorio: false, tipo: 'numero_opcional', sinonimos: ['max_atual', 'maximo_atual', 'max', 'estoque_maximo', 'max_erp'] }
      ]
    },
    vendas: {
      id: 'vendas',
      nome: 'Histórico de Vendas',
      descricao: 'Movimentações de vendas por data, item, cliente e quantidade (2024–2026).',
      campos: [
        { nome: 'data', rotulo: 'Data', obrigatorio: true, tipo: 'data', sinonimos: ['data', 'dt', 'data_venda', 'emissao', 'dia'] },
        { nome: 'cod', rotulo: 'Código', obrigatorio: true, tipo: 'texto', sinonimos: ['cod', 'codigo', 'item', 'codigo_item', 'cod_item', 'sku'] },
        { nome: 'cliente', rotulo: 'Cliente', obrigatorio: true, tipo: 'texto', sinonimos: ['cliente', 'cli', 'nome_cliente', 'razao_social', 'cod_cliente'] },
        { nome: 'qtd', rotulo: 'Quantidade', obrigatorio: true, tipo: 'numero', sinonimos: ['qtd', 'quantidade', 'qtde', 'volume', 'pecas', 'unidades'] }
      ]
    },
    estoque: {
      id: 'estoque',
      nome: 'Posição de Estoque',
      descricao: 'Estoque físico, quantidade reservada e OPs abertas por item.',
      campos: [
        { nome: 'cod', rotulo: 'Código', obrigatorio: true, tipo: 'texto', sinonimos: ['cod', 'codigo', 'item', 'codigo_item', 'cod_item', 'sku'] },
        { nome: 'fisico', rotulo: 'Físico', obrigatorio: true, tipo: 'numero', sinonimos: ['fisico', 'estoque_fisico', 'saldo_fisico', 'saldo'] },
        { nome: 'reservado', rotulo: 'Reservado', obrigatorio: true, tipo: 'numero', sinonimos: ['reservado', 'reserva', 'empenhado', 'qtd_reservada'] },
        { nome: 'op_aberta', rotulo: 'OP Aberta', obrigatorio: true, tipo: 'numero', sinonimos: ['op_aberta', 'op', 'ops_abertas', 'em_producao', 'ordem_producao'] }
      ]
    },
    producao: {
      id: 'producao',
      nome: 'Produção Diária por Setor',
      descricao: 'Produção diária em kg e meta por setor fabril.',
      campos: [
        { nome: 'data', rotulo: 'Data', obrigatorio: true, tipo: 'data', sinonimos: ['data', 'dt', 'data_producao', 'dia'] },
        { nome: 'setor', rotulo: 'Setor', obrigatorio: true, tipo: 'texto', sinonimos: ['setor', 'centro_trabalho', 'celula', 'area', 'departamento'] },
        { nome: 'kg', rotulo: 'Produzido (kg)', obrigatorio: true, tipo: 'numero', sinonimos: ['kg', 'peso', 'producao_kg', 'realizado_kg', 'produzido', 'quantidade'] },
        { nome: 'meta_kg', rotulo: 'Meta (kg)', obrigatorio: true, tipo: 'numero', sinonimos: ['meta_kg', 'meta', 'objetivo_kg', 'meta_diaria'] }
      ]
    }
  };

  function normHeader(txt) {
    return Engine.normalizarTexto(txt).replace(/[\s\-./]+/g, '_').replace(/^_+|_+$/g, '');
  }

  function parseNumeroBr(val) {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'number') return isNaN(val) ? null : val;
    var s = String(val).trim();
    if (!s) return null;
    // Formato pt-BR: 1.234,56 ou 12,5
    if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(s) || /^-?\d+,\d+$/.test(s)) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
    var n = Number(s);
    return isNaN(n) ? null : n;
  }

  function parseData(val) {
    if (val === null || val === undefined || val === '') return null;
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.toISOString().slice(0, 10);
    }
    if (typeof val === 'number' && val > 20000 && val < 90000) {
      // Número serial de data do Excel (base 1899-12-30)
      var dt = new Date(Math.round((val - 25569) * 86400 * 1000));
      if (!isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
    }
    return Engine.normalizarDataIso(String(val));
  }

  function parseSN(val, padrao) {
    var s = Engine.normalizarTexto(val);
    if (!s) return padrao || 'N';
    if (s === 's' || s === 'sim' || s === '1' || s === 'true' || s === 'y') return 'S';
    return 'N';
  }

  /**
   * Parser simples de CSV (suporta ; ou , e aspas duplas), caso CDN do SheetJS falhe.
   */
  function parseCsvTexto(texto) {
    var linhasTxt = String(texto || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (l) {
      return l.trim().length > 0;
    });
    if (linhasTxt.length === 0) return { cabecalhos: [], linhasBrutas: [] };

    // Detectar delimitador na primeira linha
    var primeira = linhasTxt[0];
    var sep = (primeira.split(';').length > primeira.split(',').length) ? ';' : ',';

    function splitLinha(linha) {
      var cols = [];
      var atual = '';
      var emAspas = false;
      for (var i = 0; i < linha.length; i++) {
        var ch = linha[i];
        if (ch === '"') {
          if (emAspas && linha[i + 1] === '"') {
            atual += '"';
            i += 1;
          } else {
            emAspas = !emAspas;
          }
        } else if (ch === sep && !emAspas) {
          cols.push(atual.trim());
          atual = '';
        } else {
          atual += ch;
        }
      }
      cols.push(atual.trim());
      return cols;
    }

    var cabecalhos = splitLinha(linhasTxt[0]);
    var linhasBrutas = [];
    for (var r = 1; r < linhasTxt.length; r++) {
      var vals = splitLinha(linhasTxt[r]);
      var obj = {};
      var temValor = false;
      for (var c = 0; c < cabecalhos.length; c++) {
        var h = cabecalhos[c] || ('Coluna_' + (c + 1));
        obj[h] = vals[c] !== undefined ? vals[c] : '';
        if (obj[h] !== '') temValor = true;
      }
      if (temValor) linhasBrutas.push(obj);
    }
    return { cabecalhos: cabecalhos, linhasBrutas: linhasBrutas };
  }

  /**
   * Lê um arquivo (.xlsx, .xls ou .csv) e retorna cabeçalhos + linhas brutas + sugestão de mapeamento.
   */
  async function lerArquivoPlanilha(file, datasetId) {
    if (!file) throw new Error('Nenhum arquivo selecionado.');
    var nome = file.name || '';
    var ext = nome.split('.').pop().toLowerCase();
    var sheetJsDisponivel = typeof window !== 'undefined' && typeof window.XLSX !== 'undefined';

    var parsed;
    if (ext === 'csv' || ext === 'txt') {
      var txt = await file.text();
      if (sheetJsDisponivel) {
        try {
          var wbCsv = window.XLSX.read(txt, { type: 'string', raw: false });
          var sheetCsv = wbCsv.Sheets[wbCsv.SheetNames[0]];
          var rowsCsv = window.XLSX.utils.sheet_to_json(sheetCsv, { defval: '' });
          var headersCsv = rowsCsv.length > 0 ? Object.keys(rowsCsv[0]) : [];
          parsed = { cabecalhos: headersCsv, linhasBrutas: rowsCsv };
        } catch (e) {
          parsed = parseCsvTexto(txt);
        }
      } else {
        parsed = parseCsvTexto(txt);
      }
    } else if (ext === 'xlsx' || ext === 'xls') {
      if (!sheetJsDisponivel) {
        throw new Error(
          'A biblioteca de planilhas Excel (SheetJS) não pôde ser carregada da internet. ' +
          'Verifique a conexão ou salve a planilha como CSV (.csv) e importe novamente.'
        );
      }
      var buf = await file.arrayBuffer();
      var wb = window.XLSX.read(buf, { type: 'array', cellDates: true });
      var sheet = wb.Sheets[wb.SheetNames[0]];
      var rows = window.XLSX.utils.sheet_to_json(sheet, { defval: '' });
      var headers = rows.length > 0 ? Object.keys(rows[0]) : [];
      parsed = { cabecalhos: headers, linhasBrutas: rows };
    } else {
      throw new Error('Formato não suportado (' + ext + '). Use arquivos .xlsx ou .csv.');
    }

    var mapeamentoSugerido = sugerirMapeamento(parsed.cabecalhos, datasetId);
    return {
      nomeArquivo: nome,
      cabecalhos: parsed.cabecalhos,
      linhasBrutas: parsed.linhasBrutas,
      mapeamento: mapeamentoSugerido
    };
  }

  /**
   * Mapeia automaticamente cabeçalhos da planilha para os campos do dataset.
   */
  function sugerirMapeamento(cabecalhos, datasetId) {
    var esquema = ESQUEMAS[datasetId];
    if (!esquema) return {};
    var mapa = {};
    var cabNorms = (cabecalhos || []).map(function (c) {
      return { original: c, norm: normHeader(c) };
    });

    esquema.campos.forEach(function (campo) {
      var encontrado = cabNorms.find(function (cn) {
        return cn.norm === campo.nome || (campo.sinonimos && campo.sinonimos.indexOf(cn.norm) !== -1);
      });
      mapa[campo.nome] = encontrado ? encontrado.original : '';
    });
    return mapa;
  }

  /**
   * Converte e valida linhas brutas usando o mapeamento escolhido pelo usuário.
   * Produz mensagens de erro claras por linha ("Linha 12: quantidade não é um número").
   */
  function validarEConverter(linhasBrutas, mapeamento, datasetId) {
    var esquema = ESQUEMAS[datasetId];
    if (!esquema) throw new Error('Dataset desconhecido: ' + datasetId);

    var linhasValidas = [];
    var erros = [];

    (linhasBrutas || []).forEach(function (row, idx) {
      var numLinha = idx + 2; // linha 1 é cabeçalho
      var obj = {};
      var erroLinha = null;

      for (var i = 0; i < esquema.campos.length; i++) {
        var campo = esquema.campos[i];
        var colOrigem = mapeamento[campo.nome];

        // Se a coluna não foi mapeada, só incluir a chave se for obrigatório ou padrão S/N
        if (!colOrigem) {
          if (campo.obrigatorio) {
            // Campo obrigatório não mapeado: ainda assim registramos aviso/erro ou deixamos requirements capturar se for coluna opcional contextual (ex: cliente)
            if (campo.nome === 'cliente' && datasetId === 'vendas') {
              // Permite carregar sem coluna cliente para demonstrar card de pendência, mas avisa
              obj[campo.nome] = '';
              continue;
            }
            erroLinha = 'Linha ' + numLinha + ': coluna "' + campo.rotulo + '" não mapeada.';
            break;
          }
          if (campo.tipo === 'sn') obj[campo.nome] = campo.padrao || 'N';
          continue;
        }

        var bruto = row[colOrigem];

        if (campo.tipo === 'texto') {
          var txt = bruto === null || bruto === undefined ? '' : String(bruto).trim();
          if (campo.obrigatorio && !txt) {
            erroLinha = 'Linha ' + numLinha + ': ' + campo.rotulo.toLowerCase() + ' está em branco.';
            break;
          }
          obj[campo.nome] = txt;
        } else if (campo.tipo === 'numero') {
          var num = parseNumeroBr(bruto);
          if (num === null) {
            erroLinha = 'Linha ' + numLinha + ': ' + campo.rotulo.toLowerCase() + ' ("' + bruto + '") não é um número.';
            break;
          }
          obj[campo.nome] = num;
        } else if (campo.tipo === 'numero_opcional') {
          if (bruto === '' || bruto === null || bruto === undefined) {
            obj[campo.nome] = null;
          } else {
            var numOp = parseNumeroBr(bruto);
            if (numOp === null) {
              erroLinha = 'Linha ' + numLinha + ': ' + campo.rotulo.toLowerCase() + ' ("' + bruto + '") não é um número.';
              break;
            }
            obj[campo.nome] = numOp;
          }
        } else if (campo.tipo === 'data') {
          var dt = parseData(bruto);
          if (!dt) {
            erroLinha = 'Linha ' + numLinha + ': data ("' + bruto + '") inválida. Use dd/mm/aaaa ou AAAA-MM-DD.';
            break;
          }
          obj[campo.nome] = dt;
        } else if (campo.tipo === 'sn') {
          obj[campo.nome] = parseSN(bruto, campo.padrao);
        }
      }

      if (erroLinha) {
        erros.push({ linha: numLinha, mensagem: erroLinha });
      } else {
        linhasValidas.push(obj);
      }
    });

    return { linhasValidas: linhasValidas, erros: erros };
  }

  /**
   * Gera e baixa arquivo modelo de planilha (.xlsx se SheetJS disponível, senão .csv)
   * com cabeçalhos e 3 linhas de exemplo.
   */
  function gerarDadosModelo(datasetId) {
    var exemplos = {
      itens: [
        { cod: 'EX-001', descricao: 'Mola helicoidal exemplo', segmento: 'Helicoidal', curva: 'B+', especial: 'N', suspenso: 'N', pai_cod: '', min_atual: 20, max_atual: 80 },
        { cod: 'EX-002', descricao: 'Mola plana exemplo', segmento: 'Plana', curva: 'A', especial: 'N', suspenso: 'N', pai_cod: '', min_atual: 50, max_atual: 150 },
        { cod: 'EX-003', descricao: 'Mola convencional exemplo', segmento: 'Convencional', curva: 'C', especial: 'N', suspenso: 'N', pai_cod: 'EX-002', min_atual: 5, max_atual: 20 }
      ],
      vendas: [
        { data: '2024-06-15', cod: 'EX-001', cliente: 'Cliente Exemplo 01', qtd: 45 },
        { data: '2025-07-15', cod: 'EX-001', cliente: 'Cliente Exemplo 02', qtd: 52 },
        { data: '2026-08-15', cod: 'EX-001', cliente: 'Cliente Exemplo 03', qtd: 60 }
      ],
      estoque: [
        { cod: 'EX-001', fisico: 35, reservado: 5, op_aberta: 0 },
        { cod: 'EX-002', fisico: 180, reservado: 20, op_aberta: 0 },
        { cod: 'EX-003', fisico: 0, reservado: 0, op_aberta: 25 }
      ],
      producao: [
        { data: '2026-12-13', setor: 'Plana', kg: 410, meta_kg: 400 },
        { data: '2026-12-13', setor: 'Convencional', kg: 490, meta_kg: 500 },
        { data: '2026-12-13', setor: 'Helicoidal', kg: 105, meta_kg: 100 }
      ]
    };
    return exemplos[datasetId] || [];
  }

  function baixarModeloPlanilha(datasetId) {
    var linhas = gerarDadosModelo(datasetId);
    if (typeof window === 'undefined') return;
    if (typeof window.XLSX !== 'undefined') {
      var ws = window.XLSX.utils.json_to_sheet(linhas);
      var wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, datasetId);
      window.XLSX.writeFile(wb, 'modelo_' + datasetId + '.xlsx');
      return 'xlsx';
    }
    // Fallback CSV se SheetJS estiver offline
    var cols = Object.keys(linhas[0] || {});
    var csv = [cols.join(';')].concat(linhas.map(function (r) {
      return cols.map(function (c) { return r[c] === null || r[c] === undefined ? '' : String(r[c]); }).join(';');
    })).join('\r\n');
    var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'modelo_' + datasetId + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return 'csv';
  }

  // ==================== ADAPTADORES DE FONTE (Seção 4) ====================

  var dadosEmMemoria = {};
  var dadosTotvsConfig = carregarConfigTotvs();
  var cacheMock = null;

  function obterMock() {
    if (!cacheMock) cacheMock = Mock.gerarDadosMock();
    return cacheMock;
  }

  /**
   * Adaptador 1: MockSource (dados fictícios da seção 7)
   */
  var MockSource = {
    id: 'mock',
    nome: 'Dados de Exemplo (Mock)',
    async carregar(datasetId) {
      var mock = obterMock();
      var linhas = mock[datasetId];
      if (!linhas) throw new Error('Dataset inexistente no mock: ' + datasetId);
      return {
        linhas: JSON.parse(JSON.stringify(linhas)),
        atualizadoEm: mock.hoje + 'T08:00:00',
        origem: 'Dados de exemplo (14/12/2026)'
      };
    }
  };

  /**
   * Adaptador 2: FileSource (planilhas importadas em memória + localStorage opcional)
   */
  function carregarArquivosSalvos() {
    if (typeof localStorage === 'undefined') return;
    try {
      var raw = localStorage.getItem(STORAGE_FILES_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        Object.keys(parsed).forEach(function (k) {
          dadosEmMemoria[k] = parsed[k];
        });
      }
    } catch (e) {}
  }

  function salvarArquivoEmMemoria(datasetId, linhas, nomeArquivo) {
    var registro = {
      linhas: linhas,
      atualizadoEm: new Date().toISOString(),
      origem: 'Planilha: ' + (nomeArquivo || 'importada')
    };
    dadosEmMemoria[datasetId] = registro;

    var avisoQuota = null;
    if (typeof localStorage !== 'undefined') {
      try {
        var paraSalvar = {};
        Object.keys(dadosEmMemoria).forEach(function (k) {
          paraSalvar[k] = dadosEmMemoria[k];
        });
        var json = JSON.stringify(paraSalvar);
        if (json.length > 2 * 1024 * 1024) {
          avisoQuota = 'Arquivo grande (> 2 MB): mantido apenas nesta sessão da aba (não salvo no navegador).';
        } else {
          localStorage.setItem(STORAGE_FILES_KEY, json);
        }
      } catch (e) {
        avisoQuota = 'Volume grande para armazenamento local: dados mantidos em memória nesta sessão.';
      }
    }
    return { registro: registro, avisoQuota: avisoQuota };
  }

  var FileSource = {
    id: 'planilha',
    nome: 'Planilha (.xlsx / .csv)',
    async carregar(datasetId) {
      if (!dadosEmMemoria[datasetId]) {
        throw new Error('Nenhuma planilha importada ainda para "' + datasetId + '".');
      }
      return dadosEmMemoria[datasetId];
    }
  };

  /**
   * Adaptador 3: TotvsSource (stub pronto para API REST intermediária)
   */
  function carregarConfigTotvs() {
    if (typeof localStorage === 'undefined') return { baseUrl: '', token: '' };
    try {
      var raw = localStorage.getItem(STORAGE_TOTVS_KEY);
      return raw ? JSON.parse(raw) : { baseUrl: '', token: '' };
    } catch (e) {
      return { baseUrl: '', token: '' };
    }
  }

  function salvarConfigTotvs(cfg) {
    dadosTotvsConfig = {
      baseUrl: String((cfg && cfg.baseUrl) || '').trim().replace(/\/+$/, ''),
      token: String((cfg && cfg.token) || '').trim()
    };
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_TOTVS_KEY, JSON.stringify(dadosTotvsConfig));
      } catch (e) {}
    }
    return dadosTotvsConfig;
  }

  var TotvsSource = {
    id: 'totvs',
    nome: 'Totvs (REST API)',
    async carregar(datasetId) {
      if (!dadosTotvsConfig.baseUrl) {
        throw new Error('Totvs não configurado. Informe a URL base da API REST para conectar.');
      }
      var url = dadosTotvsConfig.baseUrl + '/pcp/' + encodeURIComponent(datasetId);
      var headers = { 'Accept': 'application/json' };
      if (dadosTotvsConfig.token) {
        headers['Authorization'] = 'Bearer ' + dadosTotvsConfig.token;
      }
      var resp = await fetch(url, { method: 'GET', headers: headers });
      if (!resp.ok) {
        throw new Error('Erro ao consultar Totvs (' + resp.status + ' ' + resp.statusText + ').');
      }
      var payload = await resp.json();
      var linhas = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.linhas) ? payload.linhas : null);
      if (!linhas) {
        throw new Error('Resposta do Totvs em formato inesperado (esperado array JSON ou { linhas: [...] }).');
      }
      return {
        linhas: linhas,
        atualizadoEm: (payload && payload.atualizadoEm) || new Date().toISOString(),
        origem: 'Totvs (' + dadosTotvsConfig.baseUrl + ')'
      };
    }
  };

  /**
   * Testa a conexão com o endpoint REST do Totvs em tempo real, validando status HTTP,
   * latência, formato JSON e campos esperados pelo esquema do dataset.
   */
  async function testarConexaoTotvs(baseUrl, token, datasetId) {
    var limpa = String(baseUrl || '').trim().replace(/\/+$/, '');
    var dsId = datasetId || 'itens';
    if (!limpa) {
      return {
        ok: false,
        url: '',
        erro: 'Informe a URL base da API Totvs antes de testar.'
      };
    }
    if (!/^https?:\/\/.+/i.test(limpa)) {
      return {
        ok: false,
        url: limpa,
        erro: 'A URL deve começar com http:// ou https:// (ex.: https://erp.empresa.local/api).'
      };
    }

    var url = limpa + '/pcp/' + encodeURIComponent(dsId);
    var headers = { 'Accept': 'application/json' };
    if (token && String(token).trim()) {
      headers['Authorization'] = 'Bearer ' + String(token).trim();
    }

    var inicio = Date.now();
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;

    try {
      var opts = { method: 'GET', headers: headers };
      if (ctrl) opts.signal = ctrl.signal;
      var resp = await fetch(url, opts);
      var latenciaMs = Date.now() - inicio;
      if (timer) clearTimeout(timer);

      if (!resp.ok) {
        return {
          ok: false,
          url: url,
          status: resp.status,
          statusText: resp.statusText,
          latenciaMs: latenciaMs,
          erro: 'API respondeu HTTP ' + resp.status + ' (' + (resp.statusText || 'Erro') + ').',
          dica: resp.status === 401 || resp.status === 403
            ? 'Verifique se o Token Bearer é válido ou tem permissão neste endpoint.'
            : 'Confirme se a rota /pcp/' + dsId + ' está publicada na API.'
        };
      }

      var payload = await resp.json();
      var linhas = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.linhas) ? payload.linhas : null);
      if (!linhas) {
        return {
          ok: false,
          url: url,
          status: resp.status,
          latenciaMs: latenciaMs,
          erro: 'JSON recebido, mas fora do contrato esperado (array [...] ou { "linhas": [...] }).'
        };
      }

      var esquema = ESQUEMAS[dsId];
      var primeiraLinha = linhas[0] || {};
      var camposEncontrados = Object.keys(primeiraLinha);
      var camposFaltantes = [];
      if (esquema && linhas.length > 0) {
        esquema.campos.forEach(function (c) {
          if (c.obrigatorio && !Object.prototype.hasOwnProperty.call(primeiraLinha, c.nome)) {
            camposFaltantes.push(c.nome);
          }
        });
      }

      return {
        ok: true,
        url: url,
        status: resp.status,
        latenciaMs: latenciaMs,
        totalLinhas: linhas.length,
        camposEncontrados: camposEncontrados,
        camposFaltantes: camposFaltantes
      };
    } catch (err) {
      if (timer) clearTimeout(timer);
      var latErr = Date.now() - inicio;
      var msg = err && err.name === 'AbortError'
        ? 'Tempo esgotado (timeout de 8s) ao tentar conectar no endpoint.'
        : 'Não foi possível alcançar o endpoint (' + ((err && err.message) || 'falha de rede ou CORS') + ').';
      return {
        ok: false,
        url: url,
        latenciaMs: latErr,
        erro: msg,
        dica: 'No modo demonstração local sem servidor ERP/CORS habilitado, isso é esperado. Quando publicar a API Totvs REST, teste novamente por aqui.'
      };
    }
  }

  /**
   * Registro por dataset: qual fonte está ativa ('mock' | 'planilha' | 'totvs' | 'vazio')
   */
  function criarRegistroPadrao() {
    return {
      itens: 'mock',
      vendas: 'mock',
      estoque: 'mock',
      producao: 'mock'
    };
  }

  function carregarRegistroFontes() {
    carregarArquivosSalvos();
    var padrao = criarRegistroPadrao();
    if (typeof localStorage === 'undefined') return padrao;
    try {
      var raw = localStorage.getItem(STORAGE_REGISTRY_KEY);
      if (!raw) return padrao;
      return Object.assign(padrao, JSON.parse(raw));
    } catch (e) {
      return padrao;
    }
  }

  function salvarRegistroFontes(reg) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_REGISTRY_KEY, JSON.stringify(reg));
    } catch (e) {}
  }

  function obterAdaptador(fonteId) {
    if (fonteId === 'mock') return MockSource;
    if (fonteId === 'planilha') return FileSource;
    if (fonteId === 'totvs') return TotvsSource;
    return null;
  }

  /**
   * Carrega todos os 4 datasets segundo o registro ativo, nunca quebrando se um falhar.
   */
  async function carregarTodosDatasets(registro, overridesDemo) {
    var datasets = { itens: [], vendas: [], estoque: [], producao: [] };
    var status = {};
    var ids = ['itens', 'vendas', 'estoque', 'producao'];

    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      var fonteId = (registro && registro[id]) || 'mock';

      if (fonteId === 'vazio') {
        datasets[id] = [];
        status[id] = {
          id: id,
          fonteId: 'vazio',
          fonteNome: 'Vazio / Removido',
          linhas: 0,
          atualizadoEm: null,
          origem: 'Nenhum dado carregado',
          erro: null
        };
        continue;
      }

      var adaptador = obterAdaptador(fonteId);
      try {
        var res = await adaptador.carregar(id);
        var linhas = res.linhas || [];

        // Suporte ao Modo Demonstração (simular falta de coluna ou redução de anos)
        if (overridesDemo && overridesDemo[id]) {
          linhas = aplicarOverrideDemo(id, linhas, overridesDemo[id]);
        }

        datasets[id] = linhas;
        status[id] = {
          id: id,
          fonteId: fonteId,
          fonteNome: adaptador.nome,
          linhas: linhas.length,
          atualizadoEm: res.atualizadoEm,
          origem: res.origem,
          erro: null
        };
      } catch (err) {
        datasets[id] = [];
        status[id] = {
          id: id,
          fonteId: fonteId,
          fonteNome: adaptador ? adaptador.nome : fonteId,
          linhas: 0,
          atualizadoEm: null,
          origem: 'Falha ao carregar',
          erro: err.message
        };
      }
    }

    return { datasets: datasets, status: status };
  }

  function aplicarOverrideDemo(datasetId, linhas, modo) {
    if (modo === 'sem_cliente' && datasetId === 'vendas') {
      return linhas.map(function (r) {
        var copy = Object.assign({}, r);
        delete copy.cliente;
        return copy;
      });
    }
    if (modo === 'apenas_2026' && datasetId === 'vendas') {
      return linhas.filter(function (r) {
        return String(r.data || '').indexOf('2026') === 0;
      });
    }
    if (modo === 'sem_pai_cod' && datasetId === 'itens') {
      return linhas.map(function (r) {
        var copy = Object.assign({}, r);
        delete copy.pai_cod;
        return copy;
      });
    }
    if (modo === 'sem_param_atual' && datasetId === 'itens') {
      return linhas.map(function (r) {
        var copy = Object.assign({}, r);
        delete copy.min_atual;
        delete copy.max_atual;
        return copy;
      });
    }
    return linhas;
  }

  return {
    ESQUEMAS: ESQUEMAS,
    MockSource: MockSource,
    FileSource: FileSource,
    TotvsSource: TotvsSource,
    obterConfigTotvs: function () { return Object.assign({}, dadosTotvsConfig); },
    salvarConfigTotvs: salvarConfigTotvs,
    testarConexaoTotvs: testarConexaoTotvs,
    carregarRegistroFontes: carregarRegistroFontes,
    salvarRegistroFontes: salvarRegistroFontes,
    salvarArquivoEmMemoria: salvarArquivoEmMemoria,
    lerArquivoPlanilha: lerArquivoPlanilha,
    sugerirMapeamento: sugerirMapeamento,
    validarEConverter: validarEConverter,
    baixarModeloPlanilha: baixarModeloPlanilha,
    carregarTodosDatasets: carregarTodosDatasets,
    parseNumeroBr: parseNumeroBr
  };
}));
