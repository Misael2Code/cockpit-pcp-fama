(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PCPUsers = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STORAGE_USERS_KEY = 'cockpit_pcp_users_v1';

  var PERFIS = ['Diretor', 'PCP', 'Gerente de Produção', 'Comercial', 'Admin'];

  function criarUsuariosPadrao() {
    return [
      {
        id: 'u-leandro',
        nome: 'Leandro',
        perfil: 'Diretor',
        whatsapp: '+55 11 99100-0001',
        email: 'leandro@molasfama.com.br',
        ativo: true
      },
      {
        id: 'u-paula',
        nome: 'Paula Martinelli Reis',
        perfil: 'Gerente de Produção',
        whatsapp: '+55 43 99999-9999',
        email: 'paula@molasfama.com.br',
        ativo: true
      },
      {
        id: 'u-claudemir',
        nome: 'Claudemir Rocha',
        perfil: 'Controller',
        whatsapp: '+55 43 9923-8401',
        email: 'contabilidade@molasfama.com.br',
        ativo: true
      },
      {
        id: 'u-misael',
        nome: 'Misael Dias Lima',
        perfil: 'Admin',
        whatsapp: '+55 27 99616-0143',
        email: 'misael.lima@molasfama.com.br',
        ativo: true
      }
    ];
  }

  function criarEstadoPadrao() {
    return {
      usuarioAtivoId: 'u-leandro',
      usuarios: criarUsuariosPadrao()
    };
  }

  function clonar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function carregarEstado() {
    var padrao = criarEstadoPadrao();
    if (typeof localStorage === 'undefined') return padrao;
    try {
      var raw = localStorage.getItem(STORAGE_USERS_KEY);
      if (!raw) return padrao;
      var parsed = JSON.parse(raw);
      var lista = Array.isArray(parsed.usuarios) && parsed.usuarios.length > 0
        ? parsed.usuarios
        : padrao.usuarios;
      var ativoId = parsed.usuarioAtivoId || lista[0].id;
      if (!lista.some(function (u) { return u.id === ativoId; })) {
        ativoId = lista[0].id;
      }
      return {
        usuarioAtivoId: ativoId,
        usuarios: lista
      };
    } catch (e) {
      return padrao;
    }
  }

  function salvarEstado(estado) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(estado));
    } catch (e) {}
  }

  function restaurarPadrao() {
    var padrao = criarEstadoPadrao();
    salvarEstado(padrao);
    return padrao;
  }

  function obterUsuarioAtivo(estado) {
    var lista = (estado && estado.usuarios) || [];
    var found = lista.find(function (u) { return u.id === estado.usuarioAtivoId; });
    return found || lista[0] || null;
  }

  function definirUsuarioAtivo(estado, userId) {
    if (!estado || !Array.isArray(estado.usuarios)) return estado;
    if (estado.usuarios.some(function (u) { return u.id === userId; })) {
      estado.usuarioAtivoId = userId;
      salvarEstado(estado);
    }
    return estado;
  }

  function salvarUsuario(estado, dados) {
    var lista = (estado && estado.usuarios) ? estado.usuarios.slice() : [];
    var id = (dados && dados.id) || ('u-' + Date.now());
    var novo = {
      id: id,
      nome: String((dados && dados.nome) || '').trim(),
      perfil: (dados && dados.perfil) || 'PCP',
      whatsapp: String((dados && dados.whatsapp) || '').trim(),
      email: String((dados && dados.email) || '').trim(),
      ativo: dados && dados.ativo !== undefined ? !!dados.ativo : true
    };
    var idx = lista.findIndex(function (u) { return u.id === id; });
    if (idx >= 0) lista[idx] = novo;
    else lista.push(novo);

    estado.usuarios = lista;
    if (!estado.usuarioAtivoId) estado.usuarioAtivoId = novo.id;
    salvarEstado(estado);
    return novo;
  }

  function alternarAtivo(estado, userId) {
    var u = (estado && estado.usuarios || []).find(function (x) { return x.id === userId; });
    if (!u) return estado;
    u.ativo = !u.ativo;
    salvarEstado(estado);
    return estado;
  }

  function removerUsuario(estado, userId) {
    if (!estado || !Array.isArray(estado.usuarios) || estado.usuarios.length <= 1) return estado;
    estado.usuarios = estado.usuarios.filter(function (u) { return u.id !== userId; });
    if (estado.usuarioAtivoId === userId) {
      estado.usuarioAtivoId = estado.usuarios[0].id;
    }
    salvarEstado(estado);
    return estado;
  }

  function resolverDestinatariosPorPerfis(estado, perfis) {
    var lista = (estado && estado.usuarios) || [];
    var alvo = Array.isArray(perfis) ? perfis : (perfis ? [perfis] : []);
    var encontrados = lista.filter(function (u) {
      return u.ativo && alvo.indexOf(u.perfil) !== -1;
    });
    return {
      usuarios: encontrados,
      nomesTexto: encontrados.map(function (u) { return u.nome + ' (' + u.perfil + ')'; }).join(' / '),
      whatsapps: encontrados.map(function (u) { return u.whatsapp; }).filter(Boolean),
      emails: encontrados.map(function (u) { return u.email; }).filter(Boolean)
    };
  }

  function usuarioRecebeAlerta(usuario, alerta) {
    if (!usuario || !alerta) return false;
    if (usuario.perfil === 'Admin') return true;
    var perfis = (alerta.destinatario && alerta.destinatario.perfis) || [];
    var escPerfis = (alerta.destinatario && alerta.destinatario.escalonamentoPerfis) || [];
    if (perfis.indexOf(usuario.perfil) !== -1) return true;
    if (alerta.situacao === 'vencido' && escPerfis.indexOf(usuario.perfil) !== -1) return true;
    return false;
  }

  return {
    STORAGE_USERS_KEY: STORAGE_USERS_KEY,
    PERFIS: PERFIS,
    criarUsuariosPadrao: criarUsuariosPadrao,
    criarEstadoPadrao: criarEstadoPadrao,
    carregarEstado: carregarEstado,
    salvarEstado: salvarEstado,
    restaurarPadrao: restaurarPadrao,
    obterUsuarioAtivo: obterUsuarioAtivo,
    definirUsuarioAtivo: definirUsuarioAtivo,
    salvarUsuario: salvarUsuario,
    alternarAtivo: alternarAtivo,
    removerUsuario: removerUsuario,
    resolverDestinatariosPorPerfis: resolverDestinatariosPorPerfis,
    usuarioRecebeAlerta: usuarioRecebeAlerta,
    clonar: clonar
  };
}));
