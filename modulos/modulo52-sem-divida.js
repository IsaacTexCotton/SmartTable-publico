/* =========================================================================
 * MÓDULO 52: CADASTRAR CLIENTES SEM DÍVIDA EM LOTE — CRM TexCotton
 * -------------------------------------------------------------------------
 * Pedido do Isaac (14/12/2026): o cadastro de "cliente sem dívida" (exceção) é feito um a um na
 * página /crm/clientes-sem-divida (buscar, cadastrar, achar na lista). Este módulo acrescenta nela o
 * botão "➕ Cadastrar vários": o Isaac cola CNPJs (um por linha), vê uma PRÉVIA que só lê, confirma, e
 * o módulo cadastra um por vez, pelo mesmo caminho que a própria página usa:
 *   1. busca     GET  /api/crm/excecoes/sugestoes?q=<cnpj>   (acha o cliente e traz o CNPJ como o CRM o guarda)
 *   2. cadastro  POST /api/crm/excecoes  { cnpj, motivo }    (motivo = null quando vazio)
 *   3. conferência GET /api/crm/excecoes (o cliente está na lista e ativo?)
 * Formatos confirmados por diagnóstico do Isaac (docs/crm-e-armadilhas.md, última seção). NÃO confirmado: o que o
 * POST responde para cliente já cadastrado, CNPJ inexistente ou cliente que ainda tem dívida.
 *
 * Segurança (cada uma tem teste):
 *   - A prévia nunca grava: só GET. O cadastro só começa depois de uma segunda confirmação na tela.
 *   - Um POST por vez, com pausa; nunca o mesmo CNPJ duas vezes; limite de 100 por execução.
 *   - Quem já está ativo na lista não é cadastrado de novo; quem está INATIVO não é reativado nem recadastrado
 *     (reativar é com você, na tabela). O módulo nunca inativa, exclui nem atribui negociador.
 *   - Resposta que não veio como JSON, ou queda de rede, depois do envio = resultado incerto: a fila PARA e nada
 *     é repetido. Três falhas seguidas (o CRM respondeu recusando) também param a fila. Botão Parar sempre visível.
 *   - Só cadastra quem a busca achou: o cliente (nome, cidade) aparece na prévia para você conferir.
 *   - Nada é guardado no navegador (sem localStorage, sem histórico): CNPJ e nome só existem na tela. O console só
 *     recebe contagens.
 *
 * Roda só na página /crm/clientes-sem-divida. Expõe window.__semDivida.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__semDividaCarregado) return;
  window.__semDividaCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Clientes sem dívida');

  const CONFIG_SEM_DIVIDA = {
    ROTA: /^\/crm\/clientes-sem-divida\/?$/,
    API_LISTA: '/api/crm/excecoes',
    API_BUSCA: '/api/crm/excecoes/sugestoes',
    MAX_POR_EXECUCAO: 100,
    MAX_FALHAS_SEGUIDAS: 3,
    MAX_BUSCAS_SEGUIDAS_COM_ERRO: 3,
    MAX_MOTIVO: 500,
    ROTULO_BOTAO_DA_PAGINA: 'Cadastrar exceção',
  };

  // Tempos (ms). Trocáveis pelos testes.
  const config = { pausaMs: 300, timeoutMs: 20000 };

  const ROTULO_ESTADO = Object.freeze({
    novo: 'Novo: será cadastrado',
    ja_ativo: 'Já está na lista (ativo)',
    inativo: 'Está INATIVO: reative na tabela, não será cadastrado',
    nao_achado: 'Não achei na busca do CRM: não será cadastrado',
    erro_busca: 'A busca falhou: não será cadastrado',
  });

  /* ---------------------------------------------------------------------
   * 1. ENTRADA: CNPJs colados
   * --------------------------------------------------------------------- */
  /**
   * CNPJ como a própria página o aceita (`/^[0-9A-Z]{12}\d{2}$/` depois de tirar a pontuação e passar para maiúsculas):
   * os 12 primeiros podem ter letras (CNPJ alfanumérico), os 2 últimos são dígitos.
   *
   * @param {*} valor
   * @returns {string} 14 caracteres, ou '' se não for um CNPJ nesse formato.
   */
  function normalizarCnpj(valor) {
    const limpo = String(valor ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    return /^[0-9A-Z]{12}\d{2}$/.test(limpo) ? limpo : '';
  }

  function formatarCnpjDoCrm(chave) {
    return `${chave.slice(0, 8)}/${chave.slice(8, 12)}-${chave.slice(12)}`;
  }

  /**
   * Separa o texto colado em CNPJs. Um por linha (também aceita vírgula, ponto e vírgula e espaço).
   *
   * @param {string} texto
   * @returns {{validos: string[], invalidos: string[], repetidos: number, excedentes: number}}
   *   `validos` já sem repetição e limitado a MAX_POR_EXECUCAO; `excedentes` = válidos que ficaram de fora do limite.
   */
  function lerLista(texto) {
    const fichas = String(texto ?? '').split(/[\s,;]+/).filter(Boolean);
    const vistos = new Set();
    const validos = [];
    const invalidos = [];
    let repetidos = 0;
    fichas.forEach((ficha) => {
      const chave = normalizarCnpj(ficha);
      if (!chave) { invalidos.push(ficha.slice(0, 30)); return; }
      if (vistos.has(chave)) { repetidos += 1; return; }
      vistos.add(chave);
      validos.push(chave);
    });
    const excedentes = Math.max(0, validos.length - CONFIG_SEM_DIVIDA.MAX_POR_EXECUCAO);
    return { validos: validos.slice(0, CONFIG_SEM_DIVIDA.MAX_POR_EXECUCAO), invalidos, repetidos, excedentes };
  }

  /* ---------------------------------------------------------------------
   * 2. REDE (só o que o CRM já aceita da própria página)
   * --------------------------------------------------------------------- */
  /**
   * @returns {Promise<{ok: boolean, motivo?: string, http?: number, json?: object}>}
   *   motivo: 'rede' (não respondeu), 'nao_json' (resposta que não é JSON; a página chama de "sessão expirou"),
   *   'recusado' (o CRM respondeu e recusou; traz `json`).
   */
  async function pedir(caminho, opcoes) {
    const ctl = new window.AbortController();
    const relogio = setTimeout(() => ctl.abort(), config.timeoutMs);
    try {
      const resposta = await window.fetch(caminho, Object.assign({ credentials: 'same-origin', signal: ctl.signal }, opcoes || {}));
      const tipo = (resposta.headers && resposta.headers.get && resposta.headers.get('content-type')) || '';
      if (!tipo.includes('application/json')) return { ok: false, motivo: 'nao_json', http: resposta.status };
      let json = null;
      try { json = await resposta.json(); } catch (erro) { return { ok: false, motivo: 'nao_json', http: resposta.status }; }
      if (resposta.ok && json && json.success === true) return { ok: true, http: resposta.status, json };
      return { ok: false, motivo: 'recusado', http: resposta.status, json };
    } catch (erro) {
      return { ok: false, motivo: 'rede' };
    } finally {
      clearTimeout(relogio);
    }
  }

  function pausa(ms) {
    return new Promise((resolver) => setTimeout(resolver, ms));
  }

  /** Mapa chave -> ativo (boolean) com o que a API e a tabela da página já têm. Inativo na página vence "ativo" ausente. */
  async function lerExcecoes() {
    const r = await pedir(CONFIG_SEM_DIVIDA.API_LISTA, { method: 'GET', headers: { Accept: 'application/json' } });
    if (!r.ok || !Array.isArray(r.json.data)) return { ok: false, motivo: r.motivo || 'formato' };
    const mapa = new Map();
    const somar = (lista) => {
      lista.forEach((e) => {
        const chave = normalizarCnpj(e && e.cnpj);
        if (!chave) return;
        const ativo = e.ativo !== false;
        // Se qualquer das duas fontes diz que está ativo, está ativo.
        mapa.set(chave, mapa.get(chave) === true || ativo);
      });
    };
    somar(r.json.data);
    if (Array.isArray(window.EXCECOES)) somar(window.EXCECOES);
    return { ok: true, mapa };
  }

  /**
   * Procura o cliente na busca do CRM, com o CNPJ no formato em que o CRM o guarda (########/####-##) e, se não achar,
   * só com os caracteres. Só vale o item cujo `cnpj` normalizado é o pedido.
   */
  async function buscarCliente(chave) {
    const variantes = [formatarCnpjDoCrm(chave), chave];
    for (let i = 0; i < variantes.length; i += 1) {
      const r = await pedir(`${CONFIG_SEM_DIVIDA.API_BUSCA}?q=${encodeURIComponent(variantes[i])}`, { method: 'GET', headers: { Accept: 'application/json' } });
      if (!r.ok || !Array.isArray(r.json.data)) return { estado: 'erro_busca' };
      const item = r.json.data.find((x) => x && normalizarCnpj(x.cnpj) === chave);
      if (item) return { estado: 'achado', item };
      if (i < variantes.length - 1) await pausa(config.pausaMs);
    }
    return { estado: 'nao_achado' };
  }

  /* ---------------------------------------------------------------------
   * 3. PRÉVIA (só leitura)
   * --------------------------------------------------------------------- */
  function textoDoCampo(valor) {
    return typeof valor === 'string' ? valor.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  }

  /**
   * Prévia: para cada CNPJ, diz o que aconteceria. Não grava nada. Devolve `ok: false` se não deu para ler a lista do CRM.
   *
   * @param {string} texto Os CNPJs colados.
   * @param {{aoAndar?: function(number, number): void}} [opcoes]
   */
  async function analisar(texto, opcoes) {
    const lido = lerLista(texto);
    if (lido.validos.length === 0) return { ok: false, motivo: 'vazio', lido };
    const existentes = await lerExcecoes();
    if (!existentes.ok) return { ok: false, motivo: 'lista_nao_lida', lido };
    const itens = [];
    let errosSeguidos = 0;
    for (let i = 0; i < lido.validos.length; i += 1) {
      const chave = lido.validos[i];
      if (opcoes && opcoes.aoAndar) opcoes.aoAndar(i, lido.validos.length);
      if (existentes.mapa.has(chave)) {
        itens.push({ chave, estado: existentes.mapa.get(chave) ? 'ja_ativo' : 'inativo', nome: '', local: '' });
        continue;
      }
      if (i > 0) await pausa(config.pausaMs);
      const achado = await buscarCliente(chave);
      if (achado.estado === 'achado') {
        errosSeguidos = 0;
        itens.push({
          chave, estado: 'novo', cnpjDoCrm: String(achado.item.cnpj), nome: textoDoCampo(achado.item.razaoSocial) || textoDoCampo(achado.item.nomeFantasia),
          local: [textoDoCampo(achado.item.cidade), textoDoCampo(achado.item.estado)].filter(Boolean).join('/'),
        });
      } else {
        errosSeguidos = achado.estado === 'erro_busca' ? errosSeguidos + 1 : 0;
        itens.push({ chave, estado: achado.estado, nome: '', local: '' });
        if (errosSeguidos >= CONFIG_SEM_DIVIDA.MAX_BUSCAS_SEGUIDAS_COM_ERRO) {
          // O restante nem é tentado: o CRM não está respondendo (ou a sessão caiu).
          lido.validos.slice(i + 1).forEach((c) => itens.push({ chave: c, estado: 'erro_busca', nome: '', local: '' }));
          break;
        }
      }
    }
    const contagens = { novo: 0, ja_ativo: 0, inativo: 0, nao_achado: 0, erro_busca: 0 };
    itens.forEach((i) => { contagens[i.estado] += 1; });
    console.info(`[SemDívida] Prévia: ${contagens.novo} novos, ${contagens.ja_ativo} já ativos, ${contagens.inativo} inativos, ${contagens.nao_achado} não achados, ${contagens.erro_busca} com erro na busca.`);
    return { ok: true, itens, contagens, lido };
  }

  /* ---------------------------------------------------------------------
   * 4. CADASTRO (um por vez)
   * --------------------------------------------------------------------- */
  let corrida = null;

  function mensagemDoCrm(resposta) {
    const m = resposta && resposta.json && resposta.json.error && resposta.json.error.message;
    return typeof m === 'string' ? m.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
  }

  /**
   * Cadastra os itens "novo" da prévia, um por vez. Só deve ser chamada depois da confirmação na tela.
   *
   * @param {object} analise Resultado de `analisar`.
   * @param {{motivo?: string, aoMudar?: function(object): void}} [opcoes]
   * @returns {Promise<object>} A corrida encerrada: itens com `resultado` ('cadastrado', 'falhou', 'incerto', 'pendente'),
   *   `motivo` ('concluida', 'parada', 'incerto', 'falhas_seguidas') e `conferencia` ('confirmada', 'nao_confirmada', 'nao_feita').
   */
  async function executar(analise, opcoes) {
    if (corrida && !corrida.encerrada) return corrida;
    const motivoTexto = String((opcoes && opcoes.motivo) || '').trim().slice(0, CONFIG_SEM_DIVIDA.MAX_MOTIVO);
    const aoMudar = (opcoes && opcoes.aoMudar) || (() => {});
    const itens = analise.itens.filter((i) => i.estado === 'novo').map((i) => ({ chave: i.chave, cnpjDoCrm: i.cnpjDoCrm, nome: i.nome, local: i.local, resultado: 'pendente', mensagem: '', confirmado: null }));
    corrida = { itens, encerrada: false, parar: false, motivo: '', conferencia: 'nao_feita' };
    const fila = corrida;
    let falhasSeguidas = 0;
    aoMudar(fila);
    for (let i = 0; i < itens.length; i += 1) {
      const item = itens[i];
      if (i > 0) await pausa(config.pausaMs);
      if (fila.parar) { fila.motivo = 'parada'; break; }
      item.resultado = 'enviando';
      aoMudar(fila);
      const r = await pedir(CONFIG_SEM_DIVIDA.API_LISTA, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cnpj: item.cnpjDoCrm, motivo: motivoTexto || null }),
      });
      if (r.ok) {
        item.resultado = 'cadastrado';
        falhasSeguidas = 0;
      } else if (r.motivo === 'recusado') {
        item.resultado = 'falhou';
        item.mensagem = mensagemDoCrm(r);
        falhasSeguidas += 1;
        if (falhasSeguidas >= CONFIG_SEM_DIVIDA.MAX_FALHAS_SEGUIDAS) { fila.motivo = 'falhas_seguidas'; aoMudar(fila); break; }
      } else {
        // Sem resposta ou resposta que não é JSON depois do envio: pode ter gravado. Nunca repetir.
        item.resultado = 'incerto';
        fila.motivo = 'incerto';
        aoMudar(fila);
        break;
      }
      aoMudar(fila);
    }
    if (!fila.motivo) fila.motivo = 'concluida';
    // Conferência: uma leitura da lista no fim (a lista tem centenas de itens; ler a cada cliente seria pesado).
    if (itens.some((i) => i.resultado === 'cadastrado')) {
      const existentes = await lerExcecoes();
      if (existentes.ok) {
        fila.conferencia = 'confirmada';
        itens.filter((i) => i.resultado === 'cadastrado').forEach((i) => {
          i.confirmado = existentes.mapa.get(i.chave) === true;
          if (!i.confirmado) fila.conferencia = 'nao_confirmada';
        });
      } else {
        fila.conferencia = 'nao_confirmada';
        itens.filter((i) => i.resultado === 'cadastrado').forEach((i) => { i.confirmado = false; });
      }
    }
    fila.encerrada = true;
    const n = (resultado) => itens.filter((i) => i.resultado === resultado).length;
    console.info(`[SemDívida] Cadastro encerrado (${fila.motivo}): ${n('cadastrado')} cadastrados, ${n('falhou')} falharam, ${n('incerto')} incertos, ${n('pendente')} não executados. Conferência: ${fila.conferencia}.`);
    aoMudar(fila);
    return fila;
  }

  function parar() {
    if (corrida && !corrida.encerrada) corrida.parar = true;
  }

  /* ---------------------------------------------------------------------
   * 5. TELA: botão e painel
   * --------------------------------------------------------------------- */
  const IDS = { BOTAO: 'smarttable-botao-sem-divida', PAINEL: 'smarttable-painel-sem-divida' };
  const CORES = {
    tinta: '#16232F', texto: '#344054', apagado: '#98a2b3', borda: '#d0d5dd', fundo: '#ffffff',
    perigo: '#B42318', aviso: '#B45309', sucesso: '#067647',
  };
  let painelEl = null;

  function naPaginaSemDivida() {
    return CONFIG_SEM_DIVIDA.ROTA.test(window.location.pathname);
  }

  function el(tag, props, estilo) {
    const e = window.document.createElement(tag);
    Object.assign(e, props || {});
    if (estilo) Object.assign(e.style, estilo);
    return e;
  }

  function plural(n, singular, pluralTexto) {
    return `${n} ${n === 1 ? singular : pluralTexto}`;
  }

  function fecharPainel() {
    if (!painelEl) return;
    painelEl.remove();
    painelEl = null;
  }

  function criarPainel(titulo) {
    window.__smartTableUtil?.fecharOutrosPaineis?.('semDivida');
    fecharPainel();
    painelEl = el('div', { id: IDS.PAINEL }, {
      position: 'fixed', bottom: '112px', left: '16px', zIndex: window.__smartTableUtil?.Z_INDEX_POPUP,
      width: '460px', maxWidth: '92vw', maxHeight: '75vh', overflowY: 'auto', boxSizing: 'border-box',
      background: CORES.fundo, border: `1px solid ${CORES.borda}`, borderRadius: '10px', padding: '14px 16px',
      boxShadow: '0 8px 24px rgba(16,24,40,0.18)', fontFamily: 'system-ui, -apple-system, sans-serif', color: CORES.texto,
    });
    painelEl.setAttribute('role', 'dialog');
    painelEl.setAttribute('aria-label', 'Cadastrar clientes sem dívida');
    const topo = el('div', {}, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' });
    topo.appendChild(el('div', { textContent: titulo }, { fontWeight: '700', fontSize: '15px', color: CORES.tinta }));
    const fechar = el('button', { type: 'button', textContent: '✕' }, { border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '15px', color: CORES.apagado });
    fechar.setAttribute('aria-label', 'Fechar cadastro de clientes sem dívida');
    fechar.addEventListener('click', fecharPainel);
    topo.appendChild(fechar);
    painelEl.appendChild(topo);
    const corpo = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', lineHeight: '1.4' });
    painelEl.appendChild(corpo);
    window.document.body.appendChild(painelEl);
    window.__smartTableUtil?.acompanharMenuLateral?.(painelEl);
    return corpo;
  }

  function linha(corpo, texto, cor) {
    const e = el('div', { textContent: texto }, cor ? { color: cor } : {});
    corpo.appendChild(e);
    return e;
  }

  function botaoDoPainel(rotulo, aoClicar, primario) {
    const b = el('button', { type: 'button', textContent: rotulo }, {
      padding: '7px 10px', borderRadius: '6px', fontSize: '13px', fontWeight: '600', cursor: 'pointer',
      border: primario ? 'none' : `1px solid ${CORES.borda}`, background: primario ? CORES.tinta : CORES.fundo, color: primario ? '#fff' : CORES.texto,
    });
    b.addEventListener('click', aoClicar);
    return b;
  }

  function caixaRolavel(corpo) {
    const caixa = el('div', {}, { maxHeight: '180px', overflowY: 'auto', fontSize: '12px', border: `1px solid ${CORES.borda}`, borderRadius: '6px', padding: '6px 8px' });
    corpo.appendChild(caixa);
    return caixa;
  }

  function abrirPainel() {
    if (corrida && !corrida.encerrada) { criarPainel('➕ Cadastrar clientes sem dívida'); desenharAndamento(corrida); return; }
    const corpo = criarPainel('➕ Cadastrar clientes sem dívida');
    linha(corpo, 'Cole os CNPJs, um por linha. Primeiro eu só confiro (nada é cadastrado): busco cada cliente no CRM e mostro o que aconteceria.');
    const caixa = el('textarea', { rows: 7, placeholder: 'Um CNPJ por linha' }, { width: '100%', boxSizing: 'border-box', fontSize: '13px', padding: '6px', border: `1px solid ${CORES.borda}`, borderRadius: '6px' });
    caixa.setAttribute('aria-label', 'CNPJs dos clientes sem dívida');
    corpo.appendChild(caixa);
    const motivo = el('textarea', { rows: 2, maxLength: CONFIG_SEM_DIVIDA.MAX_MOTIVO, placeholder: 'Motivo (opcional, o mesmo para todos)' }, { width: '100%', boxSizing: 'border-box', fontSize: '13px', padding: '6px', border: `1px solid ${CORES.borda}`, borderRadius: '6px' });
    motivo.setAttribute('aria-label', 'Motivo do cadastro');
    corpo.appendChild(motivo);
    const area = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '8px' });
    const conferir = botaoDoPainel('Conferir lista', async () => {
      conferir.disabled = true;
      area.textContent = '';
      const andamento = linha(area, 'Conferindo…', CORES.apagado);
      const analise = await analisar(caixa.value, {
        aoAndar: (i, total) => { andamento.textContent = `Conferindo ${i + 1} de ${total}…`; },
      });
      conferir.disabled = false;
      area.textContent = '';
      desenharPrevia(area, analise, motivo.value);
    }, true);
    corpo.appendChild(conferir);
    corpo.appendChild(area);
    caixa.focus();
  }

  function desenharPrevia(area, analise, motivo) {
    if (!analise.ok) {
      linha(area, analise.motivo === 'vazio'
        ? 'Não achei nenhum CNPJ válido no texto. Confira se cada linha tem os 14 caracteres do CNPJ.'
        : 'Não consegui ler a lista de exceções do CRM (a sessão pode ter caído). Recarregue a página e tente de novo. Nada foi cadastrado.', CORES.perigo);
      if (analise.lido && analise.lido.invalidos.length) linha(area, `Linhas que não são CNPJ: ${analise.lido.invalidos.length}`, CORES.aviso);
      return;
    }
    const c = analise.contagens;
    linha(area, `A cadastrar: ${c.novo}`, c.novo ? CORES.sucesso : CORES.apagado).style.fontWeight = '700';
    if (c.ja_ativo) linha(area, `Já estavam na lista (ativos): ${c.ja_ativo}`);
    if (c.inativo) linha(area, `Estão INATIVOS (reative na tabela, não cadastro): ${c.inativo}`, CORES.aviso);
    if (c.nao_achado) linha(area, `Não achei na busca do CRM: ${c.nao_achado}`, CORES.aviso);
    if (c.erro_busca) linha(area, `A busca falhou: ${c.erro_busca}`, CORES.perigo);
    if (analise.lido.invalidos.length) linha(area, `Linhas que não são CNPJ (ignoradas): ${analise.lido.invalidos.length}`, CORES.aviso);
    if (analise.lido.repetidos) linha(area, `CNPJ repetido no texto (contado uma vez): ${analise.lido.repetidos}`);
    if (analise.lido.excedentes) linha(area, `Passou do limite de ${CONFIG_SEM_DIVIDA.MAX_POR_EXECUCAO} por vez: ${analise.lido.excedentes} ficaram de fora. Cole-os depois.`, CORES.aviso);
    const caixa = caixaRolavel(area);
    analise.itens.forEach((item) => {
      const cor = item.estado === 'novo' ? CORES.texto : CORES.apagado;
      const quem = item.nome ? `${item.nome}${item.local ? ` (${item.local})` : ''}` : item.chave;
      caixa.appendChild(el('div', { textContent: `${quem} — ${ROTULO_ESTADO[item.estado]}` }, { color: cor }));
    });
    const acoes = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '8px' });
    area.appendChild(acoes);
    const botao = botaoDoPainel(`Cadastrar ${c.novo}`, () => confirmarCadastro(acoes, analise, motivo), true);
    botao.disabled = c.novo === 0;
    botao.style.opacity = c.novo === 0 ? '0.5' : '1';
    acoes.appendChild(botao);
  }

  function confirmarCadastro(acoes, analise, motivo) {
    acoes.textContent = '';
    linha(acoes, `Isto cadastra ${plural(analise.contagens.novo, 'cliente', 'clientes')} como SEM DÍVIDA no CRM da empresa. ` +
      'O SmartTable não desfaz (para desfazer, use Inativar na tabela). Confira, na lista acima, que nenhum deles deve nada.', CORES.perigo);
    const linhaBotoes = el('div', {}, { display: 'flex', gap: '8px' });
    linhaBotoes.appendChild(botaoDoPainel('Sim, cadastrar', () => {
      executar(analise, { motivo, aoMudar: desenharAndamento });
    }, true));
    linhaBotoes.appendChild(botaoDoPainel('Cancelar', () => { acoes.textContent = ''; abrirPainel(); }, false));
    acoes.appendChild(linhaBotoes);
  }

  const ROTULO_RESULTADO = { cadastrado: 'Cadastrado', falhou: 'Falhou', incerto: 'Resultado incerto', pendente: 'Não executado', enviando: 'Enviando…' };
  const ROTULO_MOTIVO_FINAL = {
    concluida: 'Concluído.', parada: 'Parado por você.', incerto: 'Parou: o CRM não confirmou um cadastro. Confira a tabela antes de tentar de novo.',
    falhas_seguidas: 'Parou: o CRM recusou três seguidos.',
  };

  function desenharAndamento(fila) {
    if (!painelEl) return; // o painel foi fechado: a fila continua, e o resumo vai para o console
    const corpo = painelEl.children[1];
    corpo.textContent = '';
    const feitos = fila.itens.filter((i) => !['pendente', 'enviando'].includes(i.resultado)).length;
    if (!fila.encerrada) {
      linha(corpo, fila.parar ? 'Parando depois do cliente atual…' : `Cadastrando: ${feitos} de ${fila.itens.length}`, CORES.tinta).style.fontWeight = '700';
      if (!fila.parar) corpo.appendChild(botaoDoPainel('Parar', parar, false));
    } else {
      linha(corpo, ROTULO_MOTIVO_FINAL[fila.motivo] || 'Encerrado.', fila.motivo === 'concluida' ? CORES.sucesso : CORES.perigo).style.fontWeight = '700';
    }
    const contagem = {};
    fila.itens.forEach((i) => { const r = ROTULO_RESULTADO[i.resultado]; contagem[r] = (contagem[r] || 0) + 1; });
    Object.keys(contagem).forEach((rotulo) => linha(corpo, `${rotulo}: ${contagem[rotulo]}`,
      rotulo === 'Falhou' || rotulo === 'Resultado incerto' ? CORES.perigo : undefined));
    if (fila.encerrada && fila.conferencia === 'confirmada') linha(corpo, 'Conferi na lista do CRM: todos os cadastrados aparecem ativos.', CORES.sucesso);
    if (fila.encerrada && fila.conferencia === 'nao_confirmada') linha(corpo, 'Não consegui confirmar na lista do CRM todos os cadastrados. Recarregue a página e confira a tabela.', CORES.aviso);
    const caixa = caixaRolavel(corpo);
    fila.itens.forEach((i) => {
      const quem = i.nome ? `${i.nome}${i.local ? ` (${i.local})` : ''}` : i.chave;
      const extra = i.mensagem ? `: ${i.mensagem}` : (i.resultado === 'cadastrado' && i.confirmado === false ? ' (não achei na lista)' : '');
      caixa.appendChild(el('div', { textContent: `${quem} — ${ROTULO_RESULTADO[i.resultado]}${extra}` },
        i.resultado === 'falhou' || i.resultado === 'incerto' ? { color: CORES.perigo } : {}));
    });
    if (fila.encerrada) {
      const recarregar = botaoDoPainel('Recarregar a página', () => { window.location.reload(); }, true);
      const fechar = botaoDoPainel('Fechar', fecharPainel, false);
      const botoes = el('div', {}, { display: 'flex', gap: '8px' });
      botoes.appendChild(recarregar);
      botoes.appendChild(fechar);
      corpo.appendChild(botoes);
    }
  }

  function criarBotao() {
    if (window.document.getElementById(IDS.BOTAO)) return;
    const botao = el('button', { type: 'button', id: IDS.BOTAO, textContent: '➕ Cadastrar vários' });
    botao.addEventListener('click', () => { if (painelEl) fecharPainel(); else abrirPainel(); });
    const nativo = Array.from(window.document.querySelectorAll('button'))
      .find((b) => String(b.textContent || '').trim() === CONFIG_SEM_DIVIDA.ROTULO_BOTAO_DA_PAGINA);
    if (nativo && nativo.parentElement) {
      // Ao lado do botão da própria página, com a mesma aparência dele.
      botao.className = nativo.className;
      botao.style.marginLeft = '8px';
      nativo.insertAdjacentElement('afterend', botao);
      return;
    }
    Object.assign(botao.style, {
      position: 'fixed', bottom: '16px', left: '16px', zIndex: 999997, padding: '10px 16px', borderRadius: '8px',
      border: `1px solid ${CORES.borda}`, cursor: 'pointer', background: CORES.fundo, color: CORES.texto,
      fontSize: '13px', fontFamily: 'system-ui, -apple-system, sans-serif', boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
    });
    window.document.body.appendChild(botao);
    window.__smartTableUtil?.acompanharMenuLateral?.(botao);
  }

  let moduloIniciado = false;
  function iniciarModulo() {
    if (moduloIniciado) return;
    moduloIniciado = true;
    if (naPaginaSemDivida()) criarBotao();
  }

  if (window.document.readyState === 'loading') window.document.addEventListener('DOMContentLoaded', iniciarModulo);
  else iniciarModulo();

  window.document.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && painelEl && !(corrida && !corrida.encerrada)) fecharPainel();
  });

  window.__smartTableUtil?.registrarPainel?.('semDivida', fecharPainel);

  window.__semDivida = {
    normalizarCnpj,
    lerLista,
    analisar,
    executar,
    parar,
    lerCorrida: () => corrida,
    abrirPainel,
    fecharPainel,
    criarBotao,
    config,
    CONFIG_SEM_DIVIDA,
    estaAberto: () => painelEl !== null,
  };
})();
