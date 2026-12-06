// =========================================================
// Finanças — contas e sincronização (Supabase, sem bibliotecas)
// Conversa com a API de autenticação e com o banco por fetch.
// =========================================================
(() => {
  'use strict';

  const cfg = window.FINANCAS_CONFIG || {};
  const URL_BASE = String(cfg.supabaseUrl || '').trim().replace(/\/+$/, '');
  const CHAVE = String(cfg.supabaseKey || '').trim();
  const SESSAO_KEY = 'financas.sessao';

  // O Supabase identifica contas por e-mail. Cada nome de usuário vira um
  // endereço interno num domínio reservado (.invalid), que nunca recebe mensagens.
  const DOMINIO = 'usuarios.financas.invalid';

  const ativo = Boolean(URL_BASE && CHAVE);

  class ErroNuvem extends Error {
    constructor(mensagem, codigo) {
      super(mensagem);
      this.codigo = codigo;
    }
  }

  // ---------- Sessão ----------
  let sessao = lerSessao();

  function lerSessao() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSAO_KEY));
      return s && s.token && s.refresh && s.id ? s : null;
    } catch {
      return null;
    }
  }

  function gravarSessao(s) {
    sessao = s;
    try {
      if (s) localStorage.setItem(SESSAO_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSAO_KEY);
    } catch { /* sem armazenamento: sessão só nesta aba */ }
  }

  function guardarTokens(j, usuario) {
    gravarSessao({
      token: j.access_token,
      refresh: j.refresh_token,
      expira: Date.now() + Math.max((j.expires_in || 3600) - 60, 30) * 1000,
      id: j.user.id,
      usuario: usuario || (j.user.user_metadata && j.user.user_metadata.usuario) || '',
    });
    return sessao;
  }

  // ---------- Usuário ----------
  const normalizarUsuario = (u) => String(u || '').trim().toLowerCase();
  const usuarioValido = (u) => /^[a-z0-9._-]{3,30}$/.test(u);
  const emailDe = (u) => `${u}@${DOMINIO}`;

  // ---------- HTTP ----------
  async function chamar(caminho, { metodo = 'GET', corpo, token, cabecalhos = {} } = {}) {
    let resp;
    try {
      resp = await fetch(URL_BASE + caminho, {
        method: metodo,
        headers: {
          apikey: CHAVE,
          // Sem sessão, a chave publicável basta; o Authorization leva só o token da pessoa.
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Content-Type': 'application/json',
          ...cabecalhos,
        },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      });
    } catch {
      throw new ErroNuvem('Sem conexão com o servidor. Verifique a internet e tente de novo.', 'rede');
    }
    const texto = await resp.text();
    let json = null;
    try { json = texto ? JSON.parse(texto) : null; } catch { /* resposta sem JSON */ }
    if (!resp.ok) throw traduzirErro(resp.status, json);
    return json;
  }

  function traduzirErro(status, j) {
    const cod = String((j && (j.error_code || j.code || j.error)) || '');
    const msg = String((j && (j.msg || j.message || j.error_description)) || '').toLowerCase();

    if (status === 409 || cod === '23505') {
      return new ErroNuvem('Os dados mudaram em outro aparelho.', 'conflito');
    }
    if (cod === 'user_already_exists' || msg.includes('already registered')) {
      return new ErroNuvem('Este nome de usuário já está em uso. Escolha outro.', 'existe');
    }
    if (cod === 'invalid_credentials' || msg.includes('invalid login')) {
      return new ErroNuvem('Usuário ou senha incorretos.', 'credenciais');
    }
    if (cod === 'weak_password' || msg.includes('password should')) {
      return new ErroNuvem('A senha precisa ter pelo menos 6 caracteres.', 'senha_fraca');
    }
    if (cod === 'same_password') {
      return new ErroNuvem('A nova senha precisa ser diferente da atual.', 'mesma_senha');
    }
    if (cod === 'email_not_confirmed') {
      return new ErroNuvem('O servidor está pedindo confirmação por e-mail. O administrador precisa desativar "Confirm email" no Supabase.', 'confirmacao');
    }
    if (status === 429 || cod === 'over_request_rate_limit' || cod === 'over_email_send_rate_limit') {
      return new ErroNuvem('Muitas tentativas seguidas. Espere um minuto e tente de novo.', 'limite');
    }
    if (status === 401 || cod === 'bad_jwt' || cod === 'session_not_found' || cod === 'refresh_token_not_found') {
      return new ErroNuvem('Sua sessão expirou. Entre de novo.', 'sessao');
    }
    if (cod === '42501' || status === 403) {
      return new ErroNuvem('Acesso negado.', 'negado');
    }
    if (cod === 'P0002') {
      return new ErroNuvem('Este pedido já foi atendido ou não existe mais.', 'pedido');
    }
    return new ErroNuvem('O servidor não conseguiu concluir a operação. Tente de novo em instantes.', 'servidor');
  }

  // Uma renovação por vez: chamadas simultâneas esperam o mesmo resultado,
  // porque o token de renovação só pode ser usado uma vez.
  let renovacao = null;

  async function tokenValido(forcarRenovacao = false) {
    if (!sessao) throw new ErroNuvem('Você não está conectado.', 'sessao');
    if (!forcarRenovacao && Date.now() < sessao.expira) return sessao.token;
    if (!renovacao) {
      const refresh = sessao.refresh;
      renovacao = (async () => {
        try {
          const j = await chamar('/auth/v1/token?grant_type=refresh_token', {
            metodo: 'POST',
            corpo: { refresh_token: refresh },
          });
          guardarTokens(j, sessao && sessao.usuario);
          return sessao.token;
        } catch (e) {
          if (e.codigo !== 'rede') gravarSessao(null);
          throw e;
        } finally {
          renovacao = null;
        }
      })();
    }
    return renovacao;
  }

  // Chamada com a sessão da pessoa. Se o servidor recusar o acesso,
  // renova a sessão uma vez e tenta de novo.
  async function autenticado(caminho, opcoes = {}) {
    try {
      return await chamar(caminho, { ...opcoes, token: await tokenValido() });
    } catch (e) {
      if (e.codigo !== 'sessao' || !sessao) throw e;
      return chamar(caminho, { ...opcoes, token: await tokenValido(true) });
    }
  }

  function rpc(nome, args = {}, anonimo = false) {
    const opcoes = { metodo: 'POST', corpo: args };
    return anonimo ? chamar(`/rest/v1/rpc/${nome}`, opcoes) : autenticado(`/rest/v1/rpc/${nome}`, opcoes);
  }

  // ---------- Conta ----------
  async function cadastrar(usuario, senha) {
    const u = normalizarUsuario(usuario);
    const j = await chamar('/auth/v1/signup', {
      metodo: 'POST',
      corpo: { email: emailDe(u), password: senha, data: { usuario: u } },
    });
    if (!j || !j.access_token) {
      throw new ErroNuvem('A conta foi criada, mas o servidor está pedindo confirmação por e-mail. O administrador precisa desativar "Confirm email" no Supabase.', 'confirmacao');
    }
    return guardarTokens(j, u);
  }

  async function entrar(usuario, senha) {
    const u = normalizarUsuario(usuario);
    const j = await chamar('/auth/v1/token?grant_type=password', {
      metodo: 'POST',
      corpo: { email: emailDe(u), password: senha },
    });
    return guardarTokens(j, u);
  }

  async function sair() {
    const s = sessao;
    gravarSessao(null);
    if (!s) return;
    try {
      // scope=local: sai só deste aparelho; os outros continuam conectados
      await chamar('/auth/v1/logout?scope=local', { metodo: 'POST', token: s.token });
    } catch { /* a sessão local já foi apagada */ }
  }

  async function trocarSenha(nova) {
    await autenticado('/auth/v1/user', { metodo: 'PUT', corpo: { password: nova } });
    await rpc('senha_trocada');
  }

  async function perfil() {
    const r = await autenticado(`/rest/v1/perfis?id=eq.${sessao.id}&select=usuario,admin,trocar_senha`);
    return (r && r[0]) || null;
  }

  // ---------- Dados ----------
  async function baixarDados() {
    const r = await autenticado(`/rest/v1/dados?user_id=eq.${sessao.id}&select=conteudo,atualizado_em`);
    return (r && r[0]) || null;
  }

  // Grava os dados só se o servidor ainda estiver na versão `versaoBase`, a última
  // que este aparelho recebeu ou enviou. Sem versão, cria o registro da conta.
  // Devolve null quando outro aparelho gravou antes (conflito).
  async function enviarDados(conteudo, versaoBase) {
    const opcoes = { cabecalhos: { Prefer: 'return=representation' }, corpo: { conteudo } };
    if (versaoBase) {
      const filtro = `user_id=eq.${sessao.id}&atualizado_em=eq.${encodeURIComponent(versaoBase)}`;
      const r = await autenticado(`/rest/v1/dados?${filtro}&select=atualizado_em`, { ...opcoes, metodo: 'PATCH' });
      return (r && r[0]) || null;
    }
    try {
      const r = await autenticado('/rest/v1/dados?select=atualizado_em', {
        ...opcoes,
        metodo: 'POST',
        corpo: { user_id: sessao.id, conteudo },
      });
      return (r && r[0]) || null;
    } catch (e) {
      if (e.codigo === 'conflito') return null;
      throw e;
    }
  }

  // ---------- Nova senha ----------
  const pedirNovaSenha = (usuario) => rpc('pedir_nova_senha', { p_usuario: normalizarUsuario(usuario) }, true);
  const listarPedidos = () => rpc('listar_pedidos');
  const redefinirSenha = (id) => rpc('redefinir_senha', { p_pedido: id });
  const descartarPedido = (id) => rpc('descartar_pedido', { p_pedido: id });

  window.FinancasNuvem = {
    ativo,
    sessao: () => sessao,
    normalizarUsuario,
    usuarioValido,
    cadastrar,
    entrar,
    sair,
    trocarSenha,
    perfil,
    baixarDados,
    enviarDados,
    pedirNovaSenha,
    listarPedidos,
    redefinirSenha,
    descartarPedido,
    ErroNuvem,
  };
})();
