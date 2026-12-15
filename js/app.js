(function (root) {
  'use strict';

  var STORAGE_DECISOES_KEY = 'cockpit_pcp_decisoes_v1';
  var STORAGE_TEMA_KEY = 'cockpit_pcp_tema_v1';

  var METADADOS_TELAS = {
    cockpit:    { titulo: 'Cockpit', subtitulo: 'Visão executiva de parâmetros, exceções, excedente e alertas' },
    parametros: { titulo: 'Parâmetros de Estoque', subtitulo: 'Cálculo de mínimo e máximo por item com explicação simples e auditável' },
    excecoes:   { titulo: 'Exceções de Venda', subtitulo: 'Revisão de compras atípicas (IQR + limiar por faixa)' },
    estoque:    { titulo: 'Estoque e Excedente', subtitulo: 'Posição virtual, cobertura em meses, sugestões de OP e origem de sobras' },
    alertas:    { titulo: 'Alertas e Cobrança', subtitulo: 'Leitura por usuário, pré-visualização e envio via WhatsApp (whatsapp-web.js) / E-mail' },
    usuarios:   { titulo: 'Usuários e Perfis', subtitulo: 'Cadastro de responsáveis, perfis (Diretor, PCP, Produção, Comercial) e rota de alertas' },
    dados:      { titulo: 'Dados e Integrações', subtitulo: 'Fontes ativas por dataset (Mock, Planilha .xlsx/.csv ou Totvs REST) e WhatsApp' },
    regras:     { titulo: 'Regras de Negócio', subtitulo: 'Parâmetros configuráveis do motor com origem da validação' },
    checklist:  { titulo: 'Checklist das 3 Atividades', subtitulo: 'Controle dinâmico do que já é entregue pelo protótipo vs Fase 2 e comentários' }
  };

  function carregarDecisoes() {
    if (typeof localStorage === 'undefined') return {};
    try {
      var raw = localStorage.getItem(STORAGE_DECISOES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function salvarDecisoes(dec) {
    if (typeof localStorage === 'undefined') return;
    try { localStorage.setItem(STORAGE_DECISOES_KEY, JSON.stringify(dec)); } catch (e) {}
  }

  var state = {
    telaAtual: 'cockpit',
    config: root.PCPConfig.carregarConfig(),
    usersState: root.PCPUsers ? root.PCPUsers.carregarEstado() : { usuarioAtivoId: '', usuarios: [] },
    whatsappConfig: root.PCPWhatsApp ? root.PCPWhatsApp.carregarConfig() : null,
    registroFontes: root.PCPDataSources.carregarRegistroFontes(),
    decisoesExcecoes: carregarDecisoes(),
    estadoAlertas: null,
    overridesDemo: {},
    datasets: {},
    statusFontes: {},
    resultado: null,
    pendencias: null,
    alertas: []
  };

  state.estadoAlertas = root.PCPAlerts.carregarEstadoPersistido(state.config.dataReferencia);

  async function recalcular() {
    // Aplicar overrides de dataset ausente do Modo Demonstração sem destruir o registro real
    var regEfetivo = Object.assign({}, state.registroFontes);
    if (state.overridesDemo.sem_vendas) regEfetivo.vendas = 'vazio';
    if (state.overridesDemo.sem_estoque) regEfetivo.estoque = 'vazio';
    if (state.overridesDemo.sem_producao) regEfetivo.producao = 'vazio';

    var overridesColuna = {};
    if (state.overridesDemo.sem_cliente) overridesColuna.vendas = 'sem_cliente';
    else if (state.overridesDemo.apenas_2026) overridesColuna.vendas = 'apenas_2026';

    if (state.overridesDemo.sem_pai_cod) overridesColuna.itens = 'sem_pai_cod';
    else if (state.overridesDemo.sem_param_atual) overridesColuna.itens = 'sem_param_atual';

    var carga = await root.PCPDataSources.carregarTodosDatasets(regEfetivo, overridesColuna);
    state.datasets = carga.datasets;
    state.statusFontes = carga.status;

    state.resultado = root.PCPEngine.calcularTudo(state.datasets, state.config, {
      decisoesExcecoes: state.decisoesExcecoes
    });
    state.pendencias = root.PCPRequirements.avaliarPendencias(state.datasets, state.config, state.resultado);
    state.alertas = root.PCPAlerts.construirAlertas(
      state.resultado.alertasDetectados,
      state.config,
      state.estadoAlertas,
      state.usersState
    );

    atualizarBarraEBadges();
    renderizarTelaAtual();
  }

  function atualizarBarraEBadges() {
    var abertos = state.alertas.filter(function (a) { return a.situacao !== 'respondido'; }).length;
    var badge = document.getElementById('badge-alertas');
    if (badge) {
      badge.textContent = String(abertos);
      badge.hidden = abertos === 0;
    }

    var pillDemo = document.getElementById('pill-demo-ativo');
    var temDemo = Object.keys(state.overridesDemo).some(function (k) { return !!state.overridesDemo[k]; });
    if (pillDemo) pillDemo.hidden = !temDemo;

    var meta = METADADOS_TELAS[state.telaAtual] || METADADOS_TELAS.cockpit;
    document.getElementById('titulo-tela').textContent = meta.titulo;
    document.getElementById('subtitulo-tela').textContent = meta.subtitulo;
    document.getElementById('pill-data-ref').textContent = 'Hoje: ' + root.PCPUIHelpers.fmtData(state.config.dataReferencia);

    sincronizarSeletorUsuario();
    atualizarStatusWhatsApp(state.whatsappConfig);
  }

  function sincronizarSeletorUsuario() {
    var sel = document.getElementById('select-usuario-ativo');
    if (!sel || !root.PCPUsers) return;
    var lista = state.usersState.usuarios || [];
    sel.innerHTML = lista.map(function (u) {
      return '<option value="' + root.PCPUIHelpers.esc(u.id) + '"' + (u.id === state.usersState.usuarioAtivoId ? ' selected' : '') + '>' +
        root.PCPUIHelpers.esc(u.nome + ' · ' + u.perfil + (u.ativo ? '' : ' (Inativo)')) +
      '</option>';
    }).join('');
  }

  function atualizarStatusWhatsApp(cfg) {
    if (cfg) state.whatsappConfig = cfg;
    var w = state.whatsappConfig || (root.PCPWhatsApp ? root.PCPWhatsApp.carregarConfig() : null);
    var dot = document.getElementById('topbar-wpp-dot');
    var txt = document.getElementById('topbar-wpp-txt');
    if (!dot || !txt || !w) return;
    var conectado = w.statusConexao === 'conectado';
    dot.classList.toggle('online', conectado);
    txt.textContent = conectado
      ? ('WhatsApp: ' + (w.numeroRemetente || 'Conectado'))
      : ('WhatsApp: ' + (w.modo === 'bridge' ? 'Bridge offline' : 'Modo Demo'));
  }

  function renderizarTelaAtual() {
    var cont = document.getElementById('app-content');
    var renderer = root.PCPUIScreens[state.telaAtual];
    if (cont && renderer) {
      renderer(cont, state);
    }
  }

  function navegarPara(tela) {
    if (!METADADOS_TELAS[tela]) return;
    var bd = document.getElementById('drawer-backdrop');
    if (bd) bd.hidden = true;
    state.telaAtual = tela;
    document.querySelectorAll('#nav-list .nav-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-tela') === tela);
    });
    atualizarBarraEBadges();
    renderizarTelaAtual();
  }

  function definirFonteDataset(datasetId, fonteId) {
    state.registroFontes[datasetId] = fonteId;
    root.PCPDataSources.salvarRegistroFontes(state.registroFontes);
    // Limpa eventual override demo daquele dataset para a ação do usuário surtir efeito imediato
    if (datasetId === 'vendas') {
      delete state.overridesDemo.sem_vendas;
      delete state.overridesDemo.sem_cliente;
      delete state.overridesDemo.apenas_2026;
    }
    if (datasetId === 'estoque') delete state.overridesDemo.sem_estoque;
    if (datasetId === 'producao') delete state.overridesDemo.sem_producao;
    if (datasetId === 'itens') {
      delete state.overridesDemo.sem_pai_cod;
      delete state.overridesDemo.sem_param_atual;
    }
    sincronizarCheckboxesDemo();
    recalcular();
  }

  function usarMock(datasetId) {
    definirFonteDataset(datasetId, 'mock');
    root.PCPUIHelpers.toast('Dados de exemplo ativados para "' + datasetId + '".');
  }

  function limparDataset(datasetId) {
    definirFonteDataset(datasetId, 'vazio');
    root.PCPUIHelpers.toast('Dataset "' + datasetId + '" limpo.');
  }

  function definirDecisaoExcecao(chave, decisao) {
    if (decisao) {
      state.decisoesExcecoes[chave] = decisao;
    } else {
      delete state.decisoesExcecoes[chave];
    }
    salvarDecisoes(state.decisoesExcecoes);
    root.PCPUIHelpers.toast('Decisão salva — parâmetros recalculados.');
    recalcular();
  }

  function atualizarConfig(novaConfig) {
    state.config = novaConfig;
    root.PCPConfig.salvarConfig(novaConfig);
    root.PCPUIHelpers.toast('Regra atualizada — cálculos recalculados.');
    recalcular();
  }

  function restaurarRegrasPadrao() {
    state.config = root.PCPConfig.restaurarConfigPadrao();
    root.PCPUIHelpers.toast('Regras restauradas para o padrão.');
    recalcular();
  }

  function simularEnvioAlerta(alertaId) {
    var al = state.alertas.find(function (a) { return a.id === alertaId; });
    if (!al) return;
    root.PCPAlerts.simularEnvio(al, state.estadoAlertas);
    root.PCPUIHelpers.toast('Envio simulado registrado para ' + al.item + '.');
    recalcular();
  }

  function simularRespostaAlerta(alertaId) {
    var al = state.alertas.find(function (a) { return a.id === alertaId; });
    if (!al) return;
    root.PCPAlerts.simularResposta(al, state.estadoAlertas);
    root.PCPUIHelpers.toast('Resposta simulada registrada para ' + al.item + '.');
    recalcular();
  }

  function avancarTempoAlertas(dias) {
    var res = root.PCPAlerts.simularPassagemTempo(state.alertas, state.estadoAlertas, dias);
    root.PCPUIHelpers.toast('Relógio avançado para ' + root.PCPAlerts.formatarDataHoraBr(res.novoRelogio) + ' (' + res.escalonados + ' alerta(s) escalonado(s)).');
    recalcular();
  }

  function reiniciarSimulacaoAlertas() {
    state.estadoAlertas = root.PCPAlerts.limparEstadoPersistido(state.config.dataReferencia);
    root.PCPUIHelpers.toast('Simulação de alertas reiniciada.');
    recalcular();
  }

  function definirUsuarioAtivo(userId) {
    if (!root.PCPUsers) return;
    root.PCPUsers.definirUsuarioAtivo(state.usersState, userId);
    var u = root.PCPUsers.obterUsuarioAtivo(state.usersState);
    root.PCPUIHelpers.toast('Operando como ' + (u ? u.nome + ' (' + u.perfil + ')' : userId) + '.');
    atualizarBarraEBadges();
    renderizarTelaAtual();
  }

  function salvarUsuario(dados) {
    if (!root.PCPUsers) return;
    var u = root.PCPUsers.salvarUsuario(state.usersState, dados);
    root.PCPUIHelpers.toast('Usuário "' + u.nome + '" salvo.');
    recalcular();
  }

  function alternarUsuarioAtivo(userId) {
    if (!root.PCPUsers) return;
    root.PCPUsers.alternarAtivo(state.usersState, userId);
    root.PCPUIHelpers.toast('Status do usuário atualizado.');
    recalcular();
  }

  function restaurarUsuariosPadrao() {
    if (!root.PCPUsers) return;
    state.usersState = root.PCPUsers.restaurarPadrao();
    root.PCPUIHelpers.toast('Usuários padrão restaurados.');
    recalcular();
  }

  function marcarAlertaLido(alertaId, manterModalAberto) {
    var al = state.alertas.find(function (a) { return a.id === alertaId; });
    var u = root.PCPUsers ? root.PCPUsers.obterUsuarioAtivo(state.usersState) : null;
    if (!al || !u) return;
    root.PCPAlerts.marcarLido(al, state.estadoAlertas, u);
    if (!manterModalAberto) {
      recalcular();
    } else {
      atualizarBarraEBadges();
      renderizarTelaAtual();
    }
  }

  function enviarMensagemAlerta(alertaId, texto, usuarioDestinoId) {
    var al = state.alertas.find(function (a) { return a.id === alertaId; });
    var uAutor = root.PCPUsers ? root.PCPUsers.obterUsuarioAtivo(state.usersState) : null;
    if (!al || !uAutor) return;
    var uDest = usuarioDestinoId
      ? (state.usersState.usuarios || []).find(function (x) { return x.id === usuarioDestinoId; })
      : null;
    root.PCPAlerts.adicionarMensagemUsuario(al, state.estadoAlertas, uAutor, texto, uDest);
    root.PCPUIHelpers.toast('Mensagem registrada na atividade do alerta.');
    atualizarBarraEBadges();
    renderizarTelaAtual();
  }

  function sincronizarCheckboxesDemo() {
    document.querySelectorAll('[data-demo-toggle]').forEach(function (chk) {
      var k = chk.getAttribute('data-demo-toggle');
      chk.checked = !!state.overridesDemo[k];
    });
  }

  function inicializarEventosGlobais() {
    document.querySelectorAll('#nav-list .nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navegarPara(btn.getAttribute('data-tela'));
      });
    });

    document.getElementById('modal-fechar').addEventListener('click', root.PCPUIHelpers.fecharModal);
    document.getElementById('modal-backdrop').addEventListener('click', function (e) {
      if (e.target.id === 'modal-backdrop') root.PCPUIHelpers.fecharModal();
    });

    // Seletor de usuário ativo e pill WhatsApp na topbar
    var selUsr = document.getElementById('select-usuario-ativo');
    if (selUsr) {
      selUsr.addEventListener('change', function () {
        definirUsuarioAtivo(selUsr.value);
      });
    }
    var btnTopbarWpp = document.getElementById('btn-topbar-wpp');
    if (btnTopbarWpp) {
      btnTopbarWpp.addEventListener('click', function () {
        root.PCPUIHelpers.abrirModalWhatsApp(state);
      });
    }

    // Checklist das 3 atividades
    var btnChecklist = document.getElementById('btn-checklist');
    if (btnChecklist) {
      btnChecklist.addEventListener('click', function () {
        navegarPara('checklist');
      });
    }

    // Modo demonstração
    var demoBar = document.getElementById('demo-bar');
    document.getElementById('btn-modo-demo').addEventListener('click', function () {
      demoBar.hidden = !demoBar.hidden;
    });
    document.querySelectorAll('[data-demo-toggle]').forEach(function (chk) {
      chk.addEventListener('change', function () {
        var k = chk.getAttribute('data-demo-toggle');
        if (chk.checked) state.overridesDemo[k] = true;
        else delete state.overridesDemo[k];
        recalcular();
      });
    });
    document.getElementById('btn-demo-restaurar').addEventListener('click', function () {
      state.overridesDemo = {};
      state.registroFontes = { itens: 'mock', vendas: 'mock', estoque: 'mock', producao: 'mock' };
      root.PCPDataSources.salvarRegistroFontes(state.registroFontes);
      sincronizarCheckboxesDemo();
      recalcular();
      root.PCPUIHelpers.toast('Todos os dados de demonstração foram restaurados.');
    });

    // Tema claro / escuro
    var btnTema = document.getElementById('btn-tema');
    function aplicarTema(escuro) {
      document.body.classList.toggle('dark-mode', escuro);
      btnTema.textContent = escuro ? 'Tema claro' : 'Tema escuro';
    }
    var temaSalvo = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_TEMA_KEY) === 'dark';
    aplicarTema(temaSalvo);
    btnTema.addEventListener('click', function () {
      var escuro = !document.body.classList.contains('dark-mode');
      aplicarTema(escuro);
      try { localStorage.setItem(STORAGE_TEMA_KEY, escuro ? 'dark' : 'light'); } catch (e) {}
    });
  }

  root.PCPApp = {
    navegarPara: navegarPara,
    recalcular: recalcular,
    definirFonteDataset: definirFonteDataset,
    usarMock: usarMock,
    limparDataset: limparDataset,
    definirDecisaoExcecao: definirDecisaoExcecao,
    atualizarConfig: atualizarConfig,
    restaurarRegrasPadrao: restaurarRegrasPadrao,
    simularEnvioAlerta: simularEnvioAlerta,
    simularRespostaAlerta: simularRespostaAlerta,
    avancarTempoAlertas: avancarTempoAlertas,
    reiniciarSimulacaoAlertas: reiniciarSimulacaoAlertas,
    definirUsuarioAtivo: definirUsuarioAtivo,
    salvarUsuario: salvarUsuario,
    alternarUsuarioAtivo: alternarUsuarioAtivo,
    restaurarUsuariosPadrao: restaurarUsuariosPadrao,
    marcarAlertaLido: marcarAlertaLido,
    enviarMensagemAlerta: enviarMensagemAlerta,
    atualizarStatusWhatsApp: atualizarStatusWhatsApp
  };

  document.addEventListener('DOMContentLoaded', function () {
    inicializarEventosGlobais();
    recalcular();
  });
}(typeof window !== 'undefined' ? window : this));
