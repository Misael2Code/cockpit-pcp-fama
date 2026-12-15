(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PCPConfig = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STORAGE_KEY = 'cockpit_pcp_config_v1';

  /**
   * Configuração padrão das regras de negócio do Cockpit PCP.
   * Cada parâmetro registra sua origem/confiança:
   * - 'dito'     (✅ Dito pelo diretor na reunião de 12/12/2026)
   * - 'assumido' (⚠️ Assumido para o protótipo — validar com o diretor)
   * - 'pendente' (❓ Pendente — valor provisório aguardando definição)
   */
  function criarConfigPadrao() {
    return {
      anosBase: [2024, 2025, 2026],
      dataReferencia: '2026-12-14', // Data "hoje" padrão no protótipo

      // RP-05 · Limiares por faixa de volume anual total do item (T)
      faixasExcecao: [
        { id: 'f1', rotulo: 'Até 50 peças', ate: 50, limiar: 10, confianca: 'dito' },
        { id: 'f2', rotulo: '50 a 100 peças', ate: 100, limiar: 20, confianca: 'dito' },
        { id: 'f3', rotulo: '100 a 200 peças', ate: 200, limiar: 30, confianca: 'dito' },
        { id: 'f4', rotulo: '200 a 500 peças', ate: 500, limiar: 50, confianca: 'pendente' },
        { id: 'f5', rotulo: 'Acima de 500 peças', ate: null, limiar: 100, confianca: 'dito' }
      ],

      // RP-05 · IQR e política de remoção
      iqrMultiplicador: 1.5,
      iqrMinClientes: 5,
      politicaExcecao: 'A_e_B', // 'A_e_B' (padrão) | 'apenas_A'
      politicaExcecaoConfianca: 'assumido',

      // RP-06 · Tendência (variação percentual)
      tendenciaLimiarPct: 0.10,
      tendenciaConfianca: 'assumido',

      // RP-07 · Método e fator de recuperação por segmento
      segmentos: {
        convencional: { nome: 'Mola convencional', metodo: 'padrao', fatorRecuperacao: 1.00, confianca: 'assumido' },
        plana: { nome: 'Mola plana', metodo: 'padrao', fatorRecuperacao: 1.10, confianca: 'dito' },
        helicoidal: { nome: 'Mola helicoidal', metodo: 'media_25_26', fatorRecuperacao: 1.00, confianca: 'dito' },
        parabolica: { nome: 'Mola parabólica', metodo: 'padrao', fatorRecuperacao: 1.00, confianca: 'pendente' },
        grampo: { nome: 'Grampo', metodo: 'padrao', fatorRecuperacao: 1.00, confianca: 'pendente' },
        fundido: { nome: 'Fundido', metodo: 'padrao', fatorRecuperacao: 1.00, confianca: 'pendente' }
      },

      // RP-08 · Fatores mínimo e máximo por curva
      curvas: {
        'A':  { fatorMin: 0.10, fatorMax: 0.25, coberturaLimiteMeses: 3,  confianca: 'assumido', obs: 'Cobertura ilustrativa ~3 meses' },
        'A-': { fatorMin: 0.10, fatorMax: 0.32, coberturaLimiteMeses: 3,  confianca: 'pendente', obs: 'Aguardando tabela completa do diretor' },
        'B+': { fatorMin: 0.09, fatorMax: 0.40, coberturaLimiteMeses: 6,  confianca: 'dito',     obs: 'Exemplo do diretor: ref 150 → 14 / 60' },
        'B':  { fatorMin: 0.10, fatorMax: 0.50, coberturaLimiteMeses: 6,  confianca: 'assumido', obs: 'Cobertura ilustrativa ~6 meses' },
        'B-': { fatorMin: 0.12, fatorMax: 0.65, coberturaLimiteMeses: 6,  confianca: 'pendente', obs: 'Aguardando tabela completa do diretor' },
        'C+': { fatorMin: 0.12, fatorMax: 0.80, coberturaLimiteMeses: 12, confianca: 'pendente', obs: 'Aguardando tabela completa do diretor' },
        'C':  { fatorMin: 0.15, fatorMax: 1.00, coberturaLimiteMeses: 12, confianca: 'assumido', obs: 'Cobertura ilustrativa ~12 meses' },
        'C-': { fatorMin: 0.15, fatorMax: 1.00, coberturaLimiteMeses: 12, confianca: 'pendente', obs: 'Aguardando tabela completa do diretor' }
      },

      // RP-09 · Parâmetro zero para curva C
      curvaCMediaMinima: 10,
      curvaCMediaMinimaConfianca: 'dito',

      // RP-11 · Divergência máxima permitida em relação ao parâmetro atual
      limiteDivergenciaPct: 0.25,
      limiteDivergenciaConfianca: 'assumido',

      // RE-03 · Tolerância de OP aberta acima de (máx - virtual)
      toleranciaOpPct: 0.20,
      toleranciaOpConfianca: 'assumido',

      // RX-02 · Cobertura para recomendação de liquidação em curva C
      coberturaLiquidarMesesC: 36,
      coberturaConfianca: 'assumido',

      // A7 · Produção mínima diária em % da meta
      producaoMetaMinPct: 0.80,
      producaoMetaMinConfianca: 'assumido',

      // Seção 5 · Regras e prazos dos alertas
      alertas: {
        A1: {
          id: 'A1', nome: 'Estoque físico zerado', regra: 'RE-04',
          frequencia: 'diária', severidade: 'crítica',
          destinatarioPerfis: ['PCP', 'Gerente de Produção'],
          escalonamentoPerfis: ['Diretor'],
          destinatarioPapel: 'PCP e Gerente de Produção',
          destinatarioNome: 'Carla Mendes (PCP) / Roberto Silva (Produção)',
          escalonamentoPara: 'Leandro (Diretor)',
          canal: 'ambos', prazoDiasUteis: 0, prazoTexto: 'mesmo dia',
          acaoSemResposta: 'reenvia e avisa o diretor', confianca: 'assumido'
        },
        A2: {
          id: 'A2', nome: 'Virtual projetado abaixo do mínimo sem OP', regra: 'RE-02',
          frequencia: 'diária', severidade: 'alta',
          destinatarioPerfis: ['PCP'],
          escalonamentoPerfis: ['Gerente de Produção'],
          destinatarioPapel: 'PCP',
          destinatarioNome: 'Carla Mendes (PCP)',
          escalonamentoPara: 'Roberto Silva (Gerente de Produção)',
          canal: 'ambos', prazoDiasUteis: 1, prazoTexto: '1 dia útil',
          acaoSemResposta: 'reenvia e avisa o gerente', confianca: 'assumido'
        },
        A3: {
          id: 'A3', nome: 'OP extra sem justificativa', regra: 'RE-03',
          frequencia: 'imediata', severidade: 'alta',
          destinatarioPerfis: ['Gerente de Produção'],
          escalonamentoPerfis: ['Diretor'],
          destinatarioPapel: 'Gerente de Produção',
          destinatarioNome: 'Roberto Silva (Gerente de Produção)',
          escalonamentoPara: 'Leandro (Diretor)',
          canal: 'ambos', prazoDiasUteis: 1, prazoTexto: '1 dia útil',
          acaoSemResposta: 'reenvia e avisa o diretor', confianca: 'assumido'
        },
        A4: {
          id: 'A4', nome: 'Excedente acima da cobertura', regra: 'RX-02/RX-03',
          frequencia: 'semanal (sábado)', severidade: 'média',
          destinatarioPerfis: ['PCP', 'Comercial'],
          escalonamentoPerfis: ['PCP', 'Comercial'],
          destinatarioPapel: 'PCP e Comercial',
          destinatarioNome: 'Carla Mendes (PCP) / Juliana Costa (Comercial)',
          escalonamentoPara: 'Carla Mendes (PCP) / Juliana Costa (Comercial)',
          canal: 'email', prazoDiasUteis: 3, prazoTexto: '3 dias úteis',
          acaoSemResposta: 'reenvia na semana seguinte', confianca: 'assumido'
        },
        A5: {
          id: 'A5', nome: 'Exceção de venda (2025/2026)', regra: 'RP-05',
          frequencia: 'a cada nova carga de vendas', severidade: 'média',
          destinatarioPerfis: ['PCP', 'Comercial'],
          escalonamentoPerfis: ['PCP', 'Comercial'],
          destinatarioPapel: 'PCP e Comercial',
          destinatarioNome: 'Carla Mendes (PCP) / Juliana Costa (Comercial)',
          escalonamentoPara: 'Carla Mendes (PCP) / Juliana Costa (Comercial)',
          canal: 'email', prazoDiasUteis: 3, prazoTexto: '3 dias úteis',
          acaoSemResposta: 'reenvia', confianca: 'assumido'
        },
        A6: {
          id: 'A6', nome: 'Parâmetro desatualizado (> divergência)', regra: 'RP-11',
          frequencia: 'mensal', severidade: 'média',
          destinatarioPerfis: ['PCP'],
          escalonamentoPerfis: ['PCP'],
          destinatarioPapel: 'PCP',
          destinatarioNome: 'Carla Mendes (PCP)',
          escalonamentoPara: 'Carla Mendes (PCP)',
          canal: 'email', prazoDiasUteis: 5, prazoTexto: '5 dias úteis',
          acaoSemResposta: 'reenvia', confianca: 'assumido'
        },
        A7: {
          id: 'A7', nome: 'Produção diária abaixo de 80% da meta', regra: 'A7',
          frequencia: 'diária', severidade: 'alta',
          destinatarioPerfis: ['Gerente de Produção'],
          escalonamentoPerfis: ['Diretor'],
          destinatarioPapel: 'Gerente de Produção',
          destinatarioNome: 'Roberto Silva (Gerente de Produção)',
          escalonamentoPara: 'Leandro (Diretor)',
          canal: 'ambos', prazoDiasUteis: 0, prazoTexto: 'mesmo dia',
          acaoSemResposta: 'avisa o diretor', confianca: 'assumido'
        }
      },

      templatesMensagens: {
        whatsapp: '⚠️ PCP · {severidade}: {item} {descricao}. {o_que_aconteceu}. Ação: {acao}. Prazo: {prazo}. Responda aqui quando tratar.',
        emailAssunto: '[PCP] {severidade}: {item} – {resumo}',
        emailCorpo:
          'Olá, {destinatario},\n\n' +
          'O QUE ACONTECEU:\n{o_que_aconteceu}\n\n' +
          'POR QUE IMPORTA:\n{por_que_importa}\n\n' +
          'O QUE FAZER:\n{acao}\n\n' +
          'PRAZO: {prazo}\n\n' +
          'COMO RESPONDER:\nResponda este e-mail com o status do tratamento ou registre a justificativa diretamente no Cockpit PCP.'
      }
    };
  }

  function clonar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function carregarConfig() {
    var padrao = criarConfigPadrao();
    if (typeof localStorage === 'undefined') return padrao;
    try {
      var salvo = localStorage.getItem(STORAGE_KEY);
      if (!salvo) return padrao;
      var parsed = JSON.parse(salvo);
      return mesclarProfundo(padrao, parsed);
    } catch (e) {
      return padrao;
    }
  }

  function salvarConfig(config) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (e) {
      // ignora erro de quota
    }
  }

  function restaurarConfigPadrao() {
    var padrao = criarConfigPadrao();
    if (typeof localStorage !== 'undefined') {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    }
    return padrao;
  }

  function mesclarProfundo(base, override) {
    if (!override || typeof override !== 'object') return clonar(base);
    var res = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(override).forEach(function (k) {
      if (Array.isArray(override[k])) {
        res[k] = clonar(override[k]);
      } else if (
        override[k] &&
        typeof override[k] === 'object' &&
        base[k] &&
        typeof base[k] === 'object' &&
        !Array.isArray(base[k])
      ) {
        res[k] = mesclarProfundo(base[k], override[k]);
      } else {
        res[k] = override[k];
      }
    });
    return res;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    criarConfigPadrao: criarConfigPadrao,
    carregarConfig: carregarConfig,
    salvarConfig: salvarConfig,
    restaurarConfigPadrao: restaurarConfigPadrao,
    clonar: clonar
  };
}));
