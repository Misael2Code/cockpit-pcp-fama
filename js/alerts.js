(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./users.js'));
  } else {
    root.PCPAlerts = factory(root.PCPUsers);
  }
}(typeof self !== 'undefined' ? self : this, function (Users) {
  'use strict';

  var STORAGE_ALERTS_KEY = 'cockpit_pcp_alerts_state_v1';

  /**
   * Interface de envio de mensagens (Seção 8).
   * Nesta versão, utiliza apenas a implementação simulada.
   */
  var EnviadorSimulado = {
    enviar: function (canal, destinatario, mensagem, timestamp) {
      return {
        ok: true,
        simulado: true,
        canal: canal,
        destinatario: destinatario,
        resumoMensagem: typeof mensagem === 'string' ? mensagem.slice(0, 120) : (mensagem && mensagem.assunto) || '',
        registradoEm: timestamp || new Date().toISOString()
      };
    }
  };

  function adicionarDiasUteis(isoDateStr, diasUteis) {
    var base = new Date(isoDateStr + 'T18:00:00');
    if (isNaN(base.getTime())) base = new Date('2026-12-14T18:00:00');
    var restantes = Math.max(0, Number(diasUteis) || 0);
    while (restantes > 0) {
      base.setDate(base.getDate() + 1);
      var dow = base.getDay();
      if (dow !== 0 && dow !== 6) {
        restantes -= 1;
      }
    }
    return base.toISOString().slice(0, 19);
  }

  function formatarDataHoraBr(isoStr) {
    if (!isoStr) return '—';
    var d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    var dd = ('0' + d.getDate()).slice(-2);
    var mm = ('0' + (d.getMonth() + 1)).slice(-2);
    var yyyy = d.getFullYear();
    var hh = ('0' + d.getHours()).slice(-2);
    var min = ('0' + d.getMinutes()).slice(-2);
    return dd + '/' + mm + '/' + yyyy + ' ' + hh + ':' + min;
  }

  function formatarDataBr(isoStr) {
    if (!isoStr) return '—';
    var d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    var dd = ('0' + d.getDate()).slice(-2);
    var mm = ('0' + (d.getMonth() + 1)).slice(-2);
    var yyyy = d.getFullYear();
    return dd + '/' + mm + '/' + yyyy;
  }

  function aplicarTemplate(tpl, vars) {
    return String(tpl || '').replace(/\{([a-zA-Z0-9_]+)\}/g, function (_, k) {
      return vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : '';
    });
  }

  function renderizarMensagens(alerta, config) {
    var tpls = (config && config.templatesMensagens) || {};
    var vars = {
      severidade: String(alerta.severidade || '').toUpperCase(),
      item: alerta.item,
      descricao: alerta.descricao,
      resumo: alerta.resumo,
      o_que_aconteceu: alerta.detalhe,
      por_que_importa: alerta.porQueImporta,
      acao: alerta.acao,
      prazo: alerta.prazo.texto + ' (' + formatarDataBr(alerta.prazo.dataLimite) + ')',
      destinatario: alerta.destinatario.nome
    };

    return {
      whatsapp: aplicarTemplate(tpls.whatsapp, vars),
      emailAssunto: aplicarTemplate(tpls.emailAssunto, vars),
      emailCorpo: aplicarTemplate(tpls.emailCorpo, vars)
    };
  }

  function carregarEstadoPersistido(dataRef) {
    var padrao = {
      relogioSimulado: (dataRef || '2026-12-14') + 'T09:00:00',
      porId: {}
    };
    if (typeof localStorage === 'undefined') return padrao;
    try {
      var raw = localStorage.getItem(STORAGE_ALERTS_KEY);
      if (!raw) return padrao;
      var parsed = JSON.parse(raw);
      return {
        relogioSimulado: parsed.relogioSimulado || padrao.relogioSimulado,
        porId: parsed.porId || {}
      };
    } catch (e) {
      return padrao;
    }
  }

  function salvarEstadoPersistido(estado) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(estado));
    } catch (e) {}
  }

  function limparEstadoPersistido(dataRef) {
    if (typeof localStorage !== 'undefined') {
      try { localStorage.removeItem(STORAGE_ALERTS_KEY); } catch (e) {}
    }
    return {
      relogioSimulado: (dataRef || '2026-12-14') + 'T09:00:00',
      porId: {}
    };
  }

  var ORDEM_SEVERIDADE = { 'crítica': 0, 'alta': 1, 'média': 2, 'baixa': 3 };

  /**
   * Constrói a lista completa de alertas combinando detecções do motor + config + estado simulado + rota de usuários por perfil.
   */
  function construirAlertas(alertasDetectados, config, estado, usersState) {
    var cfgAlertas = (config && config.alertas) || {};
    var dataBase = (config && config.dataReferencia) || '2026-12-14';
    var criadoPadrao = dataBase + 'T08:30:00';
    var porId = (estado && estado.porId) || {};

    var lista = (alertasDetectados || []).map(function (det) {
      var regraCfg = cfgAlertas[det.regraId] || {};
      var id = det.regraId + '::' + det.cod;
      var salvo = porId[id] || null;
      var prazoIso = adicionarDiasUteis(dataBase, regraCfg.prazoDiasUteis || 0);

      var perfisDest = regraCfg.destinatarioPerfis || (regraCfg.destinatarioPapel ? [regraCfg.destinatarioPapel] : ['PCP']);
      var perfisEsc = regraCfg.escalonamentoPerfis || ['Diretor'];
      var rota = (Users && usersState) ? Users.resolverDestinatariosPorPerfis(usersState, perfisDest) : null;
      var rotaEsc = (Users && usersState) ? Users.resolverDestinatariosPorPerfis(usersState, perfisEsc) : null;

      var nomeDest = (rota && rota.nomesTexto) || regraCfg.destinatarioNome || 'Equipe PCP';
      var nomeEsc = (rotaEsc && rotaEsc.nomesTexto) || regraCfg.escalonamentoPara || 'Diretoria';
      var papelDest = Array.isArray(perfisDest) ? perfisDest.join(' / ') : (regraCfg.destinatarioPapel || 'PCP');

      var mensagensThread = (salvo && Array.isArray(salvo.mensagensThread) && salvo.mensagensThread.slice()) || [
        {
          id: 'sys-' + id,
          tipo: 'sistema',
          autor: 'Sistema PCP',
          perfil: 'Automático',
          para: papelDest,
          data: criadoPadrao,
          texto: det.resumo + ' — ' + det.detalhe + ' Ação recomendada: ' + det.acao
        }
      ];

      var alerta = {
        id: id,
        regra: det.regraId,
        regraRef: regraCfg.regra || det.regraId,
        regraNome: regraCfg.nome || det.regraId,
        frequencia: regraCfg.frequencia || 'diária',
        severidade: regraCfg.severidade || 'média',
        item: det.cod,
        descricao: det.descricao,
        resumo: det.resumo,
        detalhe: det.detalhe,
        porQueImporta: det.porQueImporta,
        acao: det.acao,
        texto: det.resumo + ' — ' + det.detalhe,
        destinatario: {
          papel: papelDest,
          perfis: perfisDest,
          escalonamentoPerfis: perfisEsc,
          nome: nomeDest,
          usuarios: rota ? rota.usuarios : [],
          whatsapps: rota ? rota.whatsapps : [],
          emails: rota ? rota.emails : [],
          escalonamentoPara: nomeEsc,
          escalonamentoUsuarios: rotaEsc ? rotaEsc.usuarios : []
        },
        canal: regraCfg.canal || 'ambos',
        criadoEm: (salvo && salvo.criadoEm) || criadoPadrao,
        prazo: {
          diasUteis: regraCfg.prazoDiasUteis || 0,
          texto: regraCfg.prazoTexto || 'mesmo dia',
          dataLimite: (salvo && salvo.prazoDataLimite) || prazoIso,
          acaoSemResposta: regraCfg.acaoSemResposta || 'reenvia'
        },
        situacao: (salvo && salvo.situacao) || 'pendente',
        lidoPor: (salvo && salvo.lidoPor) ? Object.assign({}, salvo.lidoPor) : {},
        mensagensThread: mensagensThread,
        historico: (salvo && salvo.historico && salvo.historico.slice()) || [
          {
            data: criadoPadrao,
            acao: 'Alerta gerado pelo motor (' + det.regraId + ')',
            detalhe: 'Rota definida para perfil ' + papelDest + ': ' + nomeDest + '.'
          }
        ]
      };

      alerta.mensagens = renderizarMensagens(alerta, config);
      return alerta;
    });

    lista.sort(function (a, b) {
      var sa = ORDEM_SEVERIDADE[a.severidade] !== undefined ? ORDEM_SEVERIDADE[a.severidade] : 9;
      var sb = ORDEM_SEVERIDADE[b.severidade] !== undefined ? ORDEM_SEVERIDADE[b.severidade] : 9;
      if (sa !== sb) return sa - sb;
      if (a.regra !== b.regra) return a.regra.localeCompare(b.regra);
      return a.item.localeCompare(b.item);
    });

    return lista;
  }

  function persistirAlertaNoEstado(estado, alerta) {
    estado.porId[alerta.id] = {
      criadoEm: alerta.criadoEm,
      prazoDataLimite: alerta.prazo.dataLimite,
      situacao: alerta.situacao,
      lidoPor: alerta.lidoPor || {},
      mensagensThread: alerta.mensagensThread || [],
      historico: alerta.historico
    };
    salvarEstadoPersistido(estado);
  }

  function marcarLido(alerta, estado, usuario) {
    if (!alerta || !estado || !usuario) return alerta;
    var agora = estado.relogioSimulado || new Date().toISOString().slice(0, 19);
    alerta.lidoPor = alerta.lidoPor || {};
    if (!alerta.lidoPor[usuario.id]) {
      alerta.lidoPor[usuario.id] = {
        userId: usuario.id,
        nome: usuario.nome,
        perfil: usuario.perfil,
        em: agora
      };
      alerta.historico.push({
        data: agora,
        acao: 'Leitura confirmada',
        detalhe: usuario.nome + ' (' + usuario.perfil + ') visualizou o alerta.'
      });
      persistirAlertaNoEstado(estado, alerta);
    }
    return alerta;
  }

  function adicionarMensagemUsuario(alerta, estado, usuarioAutor, texto, usuarioDestino) {
    if (!alerta || !estado || !usuarioAutor || !String(texto || '').trim()) return alerta;
    var agora = estado.relogioSimulado || new Date().toISOString().slice(0, 19);
    var paraTxt = usuarioDestino
      ? (usuarioDestino.nome + ' (' + usuarioDestino.perfil + ')')
      : alerta.destinatario.papel;

    alerta.mensagensThread = alerta.mensagensThread || [];
    alerta.mensagensThread.push({
      id: 'msg-' + Date.now(),
      tipo: 'usuario',
      autor: usuarioAutor.nome,
      autorId: usuarioAutor.id,
      perfil: usuarioAutor.perfil,
      para: paraTxt,
      data: agora,
      texto: String(texto).trim()
    });
    alerta.lidoPor = alerta.lidoPor || {};
    if (!alerta.lidoPor[usuarioAutor.id]) {
      alerta.lidoPor[usuarioAutor.id] = {
        userId: usuarioAutor.id,
        nome: usuarioAutor.nome,
        perfil: usuarioAutor.perfil,
        em: agora
      };
    }
    alerta.historico.push({
      data: agora,
      acao: 'Mensagem de ' + usuarioAutor.nome + ' (' + usuarioAutor.perfil + ')',
      detalhe: 'Para ' + paraTxt + ': "' + String(texto).trim().slice(0, 120) + '"'
    });
    persistirAlertaNoEstado(estado, alerta);
    return alerta;
  }

  function simularEnvio(alerta, estado, enviador) {
    var sender = enviador || EnviadorSimulado;
    var agora = estado.relogioSimulado || new Date().toISOString().slice(0, 19);
    var canais = alerta.canal === 'ambos' ? ['email', 'whatsapp'] : [alerta.canal];

    canais.forEach(function (c) {
      var msg = c === 'whatsapp'
        ? alerta.mensagens.whatsapp
        : { assunto: alerta.mensagens.emailAssunto, corpo: alerta.mensagens.emailCorpo };
      sender.enviar(c, alerta.destinatario.nome, msg, agora);
    });

    alerta.situacao = 'enviado (simulado)';
    alerta.historico.push({
      data: agora,
      acao: 'Envio simulado (' + (alerta.canal === 'ambos' ? 'E-mail + WhatsApp' : alerta.canal) + ')',
      detalhe: 'Enviado para ' + alerta.destinatario.nome + ' (nenhuma mensagem real foi disparada).'
    });
    persistirAlertaNoEstado(estado, alerta);
    return alerta;
  }

  function simularResposta(alerta, estado, comentario) {
    var agora = estado.relogioSimulado || new Date().toISOString().slice(0, 19);
    alerta.situacao = 'respondido';
    alerta.historico.push({
      data: agora,
      acao: 'Resposta registrada (simulação)',
      detalhe: comentario || ('Tratativa confirmada por ' + alerta.destinatario.nome + '.')
    });
    persistirAlertaNoEstado(estado, alerta);
    return alerta;
  }

  /**
   * Avança o relógio simulado em N dias e executa escalonamento de alertas vencidos.
   */
  function simularPassagemTempo(alertas, estado, diasAvancar, enviador) {
    var sender = enviador || EnviadorSimulado;
    var dt = new Date((estado.relogioSimulado || '2026-12-14T09:00:00'));
    dt.setDate(dt.getDate() + (diasAvancar || 1));
    var novoRelogio = dt.toISOString().slice(0, 19);
    estado.relogioSimulado = novoRelogio;

    var escalonados = 0;
    (alertas || []).forEach(function (alerta) {
      if (alerta.situacao === 'respondido' || alerta.situacao === 'vencido') return;
      var prazoDt = new Date(alerta.prazo.dataLimite);
      if (dt.getTime() > prazoDt.getTime()) {
        alerta.situacao = 'vencido';
        sender.enviar(alerta.canal, alerta.destinatario.nome, alerta.mensagens.whatsapp, novoRelogio);
        sender.enviar('email', alerta.destinatario.escalonamentoPara, {
          assunto: '[ESCALONADO] ' + alerta.mensagens.emailAssunto,
          corpo: alerta.mensagens.emailCorpo
        }, novoRelogio);

        alerta.historico.push({
          data: novoRelogio,
          acao: 'Prazo vencido — escalonamento automático (simulado)',
          detalhe: 'Reenviado para ' + alerta.destinatario.nome + ' e notificado superior: ' +
            alerta.destinatario.escalonamentoPara + ' (' + alerta.prazo.acaoSemResposta + ').'
        });
        persistirAlertaNoEstado(estado, alerta);
        escalonados += 1;
      }
    });

    salvarEstadoPersistido(estado);
    return { novoRelogio: novoRelogio, escalonados: escalonados };
  }

  return {
    EnviadorSimulado: EnviadorSimulado,
    carregarEstadoPersistido: carregarEstadoPersistido,
    salvarEstadoPersistido: salvarEstadoPersistido,
    limparEstadoPersistido: limparEstadoPersistido,
    construirAlertas: construirAlertas,
    marcarLido: marcarLido,
    adicionarMensagemUsuario: adicionarMensagemUsuario,
    simularEnvio: simularEnvio,
    simularResposta: simularResposta,
    simularPassagemTempo: simularPassagemTempo,
    formatarDataHoraBr: formatarDataHoraBr,
    formatarDataBr: formatarDataBr
  };
}));
