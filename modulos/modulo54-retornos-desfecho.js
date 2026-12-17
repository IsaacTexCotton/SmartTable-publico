/* =========================================================================
 * MÓDULO 54: RETORNOS DO WHATSAPP, LEITURA DO DESFECHO — CRM TexCotton
 * -------------------------------------------------------------------------
 * Etapa 5 da análise de padrões da cobrança (retornos-whatsapp/docs/analise-padroes.md). Para cada cliente de um lote já exportado
 * (Módulo 49), abre a página dele por `fetch`, lê os títulos pagos e os abertos SEM executar nada da página (DOMParser não roda
 * script) e baixa `desfecho_<lote>_<AAAAMMDD>.json`: só apelido, dias, contagens e o quartil do valor pago (a conta é do Módulo 53).
 * O Python junta esse arquivo à ficha pelo apelido (`Juntar_Desfecho.bat`).
 *
 *   - O endereço da página vem da tabela apelido -> cliente que o Módulo 49 guardou (45 dias, só neste navegador): código do grupo
 *     (`grupo`, lotes da v1.164.0 em diante) + CNPJ. Cliente sem o código fica "sem endereço". Cliente que quitou e saiu da lista
 *     continua legível por esse endereço (é a mesma razão de o código ser guardado).
 *   - Leitura LENTA e uma página por vez (pausa de 2 a 3,5 s): o CRM não pode sentir. Para sozinha depois de 3 falhas seguidas
 *     (sessão caída, CRM fora do ar) e o botão "Parar" pára depois da página atual.
 *   - O que sai no console, na tela e no arquivo são só números e apelidos: nunca CNPJ, nome, valor exato nem número de título.
 *   - Só LÊ: nada é gravado no CRM nem enviado a lugar nenhum. O arquivo vai para a pasta de downloads do navegador.
 *
 * Também oferece `diagnosticoDaPagina()` para o ensaio do "dia real do pagamento": na página de UM cliente aberta, mostra só as
 * datas dos pagamentos (dias atrás e dia da semana) para o Isaac comparar com um pagamento de dia conhecido.
 *
 * Depende dos Módulos 49 e 53. Expõe window.__retornosDesfecho.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__retornosDesfechoCarregado) return;
  window.__retornosDesfechoCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Retornos: Desfecho');

  const CONFIG_DESFECHO = {
    MAX_FALHAS_SEGUIDAS: 3,
    // O lote só tem a janela de 5 dias úteis completa quando a leitura é feita depois dela.
    DIAS_UTEIS_DA_JANELA: 5,
    // A página do cliente parece mostrar só ~30 dias de pagamentos (hipótese): passada esta idade, o lote pode ter perdido pagamentos.
    DIAS_ATE_PERDER_PAGAMENTOS: 25,
  };

  // Tempos (ms). Trocáveis pelos testes.
  const config = {
    pausaMinimaMs: 2000,
    pausaExtraMs: 1500,
    esperaPaginaMs: 25000,
  };

  function nucleo() { return window.__retornosDesfechoNucleo || null; }
  function exportador() { return window.__retornosExportar || null; }

  function pausa(ms) { return new Promise((resolver) => setTimeout(resolver, ms)); }

  function dataIso(agora) {
    const p = (n) => String(n).padStart(2, '0');
    return `${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())}`;
  }

  function ehFeriadoDoModulo1(iso) {
    try {
      const ano = Number(iso.slice(0, 4));
      return (window.__avisoCobranca?.feriados?.(ano) || []).includes(iso);
    } catch (erro) { return false; }
  }

  /**
   * O CNPJ como o CRM o mostra no endereço da página: `########/####-##` (sem pontos), e sem o zero à esquerda quando a raiz começa
   * em zero (13 dígitos; fato do CRM em docs/crm-e-armadilhas.md). A tabela guarda os 14 dígitos.
   *
   * @param {string} chave 14 dígitos.
   * @returns {string} '' se não for um CNPJ de 14 dígitos.
   */
  function cnpjParaOEndereco(chave) {
    if (typeof chave !== 'string' || !/^\d{14}$/.test(chave)) return '';
    const digitos = chave.startsWith('0') ? chave.slice(1) : chave;
    return `${digitos.slice(0, -6)}/${digitos.slice(-6, -2)}-${digitos.slice(-2)}`;
  }

  function enderecoDoCliente(cliente) {
    if (!cliente || typeof cliente.grupo !== 'string' || !cliente.grupo) return '';
    const cnpj = cnpjParaOEndereco(cliente.cnpj);
    if (!cnpj) return '';
    try { return String(window.__smartTableUtil?.montarUrlCliente?.(cliente.grupo, cnpj) || ''); } catch (erro) { return ''; }
  }

  /**
   * Os lotes que este navegador ainda lembra (45 dias), do mais novo para o mais velho, só com números.
   *
   * @param {Date} [agora]
   * @returns {{lote: string, data: string, clientes: number, comEndereco: number, idadeDias: number, idadeDiasUteis: number,
   *   janelaCompleta: boolean, podePerderPagamentos: boolean}[]}
   */
  function lotesDisponiveis(agora = new Date()) {
    const n = nucleo();
    const e = exportador();
    if (!n || !e) return [];
    const hoje = n.numeroDoDia(dataIso(agora));
    const tabela = e.lerTabela();
    return Object.keys(tabela.lotes).map((lote) => {
      const dados = tabela.lotes[lote] || {};
      const contato = n.numeroDoDia(dados.data);
      const clientes = dados.clientes && typeof dados.clientes === 'object' ? Object.keys(dados.clientes) : [];
      if (contato === null || contato > hoje || clientes.length === 0) return null;
      const du = n.diasUteisEntre(contato, hoje, ehFeriadoDoModulo1);
      return {
        lote,
        data: dados.data,
        clientes: clientes.length,
        comEndereco: clientes.filter((a) => enderecoDoCliente(dados.clientes[a])).length,
        idadeDias: hoje - contato,
        idadeDiasUteis: du,
        janelaCompleta: du >= CONFIG_DESFECHO.DIAS_UTEIS_DA_JANELA,
        podePerderPagamentos: hoje - contato > CONFIG_DESFECHO.DIAS_ATE_PERDER_PAGAMENTOS,
      };
    }).filter(Boolean).sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : (a.lote < b.lote ? 1 : -1)));
  }

  /** Lê `__TITULOS_PAGOS__` e `__TITULOS_ABERTOS__` de um texto HTML sem executar nada. Nunca lança. */
  function lerListasDoHtml(html) {
    try {
      const doc = new window.DOMParser().parseFromString(html, 'text/html');
      const ler = (nome) => window.__smartTableUtil.lerVariavelDoScript(doc, nome);
      return { pagos: ler('__TITULOS_PAGOS__'), abertos: ler('__TITULOS_ABERTOS__') };
    } catch (erro) {
      return { erro: true };
    }
  }

  async function baixarPagina(url, buscar) {
    const controle = typeof window.AbortController === 'function' ? new window.AbortController() : null;
    const limite = setTimeout(() => controle?.abort(), config.esperaPaginaMs);
    try {
      const resposta = await buscar(url, { credentials: 'same-origin', signal: controle?.signal });
      if (!resposta || !resposta.ok) return null;
      return await resposta.text();
    } catch (erro) {
      return null;
    } finally {
      clearTimeout(limite);
    }
  }

  let leituraEmAndamento = null;

  /**
   * Lê os pagamentos de todos os clientes de um lote (um por vez, devagar) e monta o arquivo. Não baixa nada: quem chama decide.
   *
   * @param {string} lote
   * @param {object} [opcoes]
   * @param {Date} [opcoes.agora]
   * @param {function} [opcoes.buscar] Padrão: window.fetch.
   * @param {function(object): void} [opcoes.aoProgredir] Recebe `{feitos, total, falhasSeguidas}`.
   * @param {function(): boolean} [opcoes.deveParar]
   * @returns {Promise<{ok: boolean, motivo?: string, arquivo?: object, parou?: string, contagens?: object}>}
   */
  async function lerLote(lote, opcoes = {}) {
    const n = nucleo();
    const e = exportador();
    if (!n || !e) return { ok: false, motivo: 'Os Módulos 49 e 53 não carregaram.' };
    if (leituraEmAndamento) return { ok: false, motivo: 'Já existe uma leitura em andamento nesta aba.' };
    const agora = opcoes.agora || new Date();
    const buscar = opcoes.buscar || ((...a) => window.fetch(...a));
    const dados = e.lerTabela().lotes[lote];
    if (!dados || !dados.clientes || typeof dados.clientes !== 'object') return { ok: false, motivo: 'Este navegador não tem a tabela desse lote.' };
    const apelidos = Object.keys(dados.clientes).sort();
    const estado = { parar: false };
    leituraEmAndamento = estado;
    const leituras = [];
    let falhasSeguidas = 0;
    let parou = '';
    try {
      for (let i = 0; i < apelidos.length; i += 1) {
        if (estado.parar || (opcoes.deveParar && opcoes.deveParar())) { parou = 'pedido'; break; }
        const apelido = apelidos[i];
        const url = enderecoDoCliente(dados.clientes[apelido]);
        let resumo;
        if (!url) {
          resumo = { leitura: 'sem_endereco' };
        } else {
          const html = await baixarPagina(url, buscar);
          if (html === null) {
            resumo = { leitura: 'pagina_nao_abriu' };
            falhasSeguidas += 1;
          } else {
            falhasSeguidas = 0;
            const listas = lerListasDoHtml(html);
            resumo = listas.erro
              ? { leitura: 'formato_inesperado' }
              : n.resumirPagina({ pagos: listas.pagos, abertos: listas.abertos, dataContato: dados.data, ehFeriado: ehFeriadoDoModulo1 });
          }
        }
        leituras.push({ apelido, resumo });
        if (opcoes.aoProgredir) opcoes.aoProgredir({ feitos: leituras.length, total: apelidos.length, falhasSeguidas });
        if (falhasSeguidas >= CONFIG_DESFECHO.MAX_FALHAS_SEGUIDAS) { parou = 'falhas'; break; }
        if (url && i < apelidos.length - 1) await pausa(config.pausaMinimaMs + Math.random() * config.pausaExtraMs);
      }
    } finally {
      leituraEmAndamento = null;
    }
    if (leituras.length === 0) return { ok: false, motivo: 'Nenhum cliente foi lido.', parou };
    const arquivo = n.montarArquivo({ lote, dataContato: dados.data, dataLeitura: dataIso(agora), leituras, ehFeriado: ehFeriadoDoModulo1 });
    return { ok: true, arquivo, parou, contagens: n.contarLeituras(arquivo.clientes), total: apelidos.length };
  }

  function pararLeitura() {
    if (leituraEmAndamento) leituraEmAndamento.parar = true;
    return Boolean(leituraEmAndamento);
  }

  /** Baixa o arquivo do desfecho (por Blob, como a exportação). */
  function baixarArquivo(arquivo) {
    const n = nucleo();
    const e = exportador();
    if (!n || !e || !arquivo) return { ok: false, motivo: 'Nada para baixar.' };
    const nome = n.nomeDoArquivo(arquivo.lote, arquivo.lido_em);
    return e.baixarTexto(nome, JSON.stringify(arquivo, null, 2)) ? { ok: true, nome } : { ok: false, motivo: 'O navegador não deixou baixar o arquivo.' };
  }

  /**
   * Ensaio do dia real do pagamento: na página de UM cliente aberta, só as datas dos pagos (dias atrás, dia da semana, nº de
   * títulos). Escreve no console e devolve a lista; nunca número de título, valor nem identificação do cliente.
   */
  function diagnosticoDaPagina(agora = new Date()) {
    const n = nucleo();
    if (!n) return null;
    let pagos;
    try { pagos = window.__smartTableUtil.lerVariavelDoScript(window.document, '__TITULOS_PAGOS__'); } catch (erro) { pagos = undefined; }
    const dias = n.diasDosPagamentos(pagos, dataIso(agora));
    if (dias === null) { console.log('[Desfecho] Esta página não tem a lista de títulos pagos.'); return null; }
    console.log(`[Desfecho] ${dias.length} dia(s) com pagamento nesta página (dias atrás, dia da semana, títulos):`);
    dias.forEach((d) => console.log(`[Desfecho]  ${d.diasAtras} dia(s) atrás, ${d.diaDaSemana}, ${d.titulos} título(s)`));
    return dias;
  }

  /* ---------------------------------------------------------------------
   * TELA: botão na barra da lista e painel (aprovado pelo Isaac em 17/12/2026)
   * --------------------------------------------------------------------- */
  const IDS = { BOTAO: 'smarttable-botao-ler-desfecho', PAINEL: 'smarttable-painel-ler-desfecho' };
  const CORES = {
    tinta: '#16232F', texto: '#344054', apagado: '#98a2b3', borda: '#d0d5dd', fundo: '#ffffff',
    perigo: '#B42318', aviso: '#B45309', sucesso: '#067647',
  };
  let painelEl = null;
  let ultimoResultado = null;

  function el(tag, props, estilo) {
    const e = window.document.createElement(tag);
    Object.assign(e, props || {});
    if (estilo) Object.assign(e.style, estilo);
    return e;
  }

  function plural(total, singular, pluralTexto) { return `${total} ${total === 1 ? singular : pluralTexto}`; }

  function naListaDeClientes() { return /^\/crm\/clientes\/?$/.test(window.location.pathname); }

  function fecharPainel() {
    if (!painelEl) return;
    painelEl.remove();
    painelEl = null;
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

  function criarPainel() {
    window.__smartTableUtil?.fecharOutrosPaineis?.('retornosDesfecho');
    fecharPainel();
    painelEl = el('div', { id: IDS.PAINEL }, {
      position: 'fixed', bottom: '112px', left: '16px', zIndex: window.__smartTableUtil?.Z_INDEX_POPUP,
      width: '460px', maxWidth: '92vw', maxHeight: '75vh', overflowY: 'auto', boxSizing: 'border-box',
      background: CORES.fundo, border: `1px solid ${CORES.borda}`, borderRadius: '10px', padding: '14px 16px',
      boxShadow: '0 8px 24px rgba(16,24,40,0.18)', fontFamily: 'system-ui, -apple-system, sans-serif', color: CORES.texto,
    });
    painelEl.setAttribute('role', 'dialog');
    painelEl.setAttribute('aria-label', 'Ler desfecho');
    const topo = el('div', {}, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' });
    topo.appendChild(el('div', { textContent: '📊 Ler desfecho' }, { fontWeight: '700', fontSize: '15px', color: CORES.tinta }));
    const fechar = el('button', { type: 'button', textContent: '✕' }, { border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '15px', color: CORES.apagado });
    fechar.setAttribute('aria-label', 'Fechar ler desfecho');
    fechar.addEventListener('click', fecharPainel);
    topo.appendChild(fechar);
    painelEl.appendChild(topo);
    const corpo = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', lineHeight: '1.4' });
    painelEl.appendChild(corpo);
    window.document.body.appendChild(painelEl);
    window.__smartTableUtil?.acompanharMenuLateral?.(painelEl);
    return corpo;
  }

  function descricaoDoLote(l) {
    const dia = `${l.data.slice(8, 10)}/${l.data.slice(5, 7)}`;
    const situacao = l.janelaCompleta ? 'janela completa' : 'ainda cedo';
    return `${l.lote} (${dia}, ${plural(l.clientes, 'cliente', 'clientes')}, ${situacao})`;
  }

  function mostrarResultado(area, resultado) {
    area.textContent = '';
    if (!resultado.ok) { linha(area, resultado.motivo, CORES.perigo); return; }
    const c = resultado.contagens;
    const lidos = resultado.arquivo.clientes.length;
    linha(area, `Lidos ${lidos} de ${resultado.total}. Com pagamento depois do contato: ${c.com_pagamento_depois}. ` +
      `Sem endereço guardado: ${c.sem_endereco}. Página não abriu: ${c.pagina_nao_abriu}. Sem a lista de pagos: ${c.sem_lista_de_pagos}. ` +
      `Formato inesperado: ${c.formato_inesperado}.`);
    if (resultado.parou === 'falhas') {
      linha(area, `Parei sozinho: ${CONFIG_DESFECHO.MAX_FALHAS_SEGUIDAS} páginas seguidas não abriram (sessão caída?). Entre no CRM e leia de novo.`, CORES.perigo);
    } else if (resultado.parou === 'pedido') {
      linha(area, 'Leitura parada por você: o arquivo tem só os clientes já lidos.', CORES.aviso);
    }
    if (resultado.arquivo.lido_em_du < CONFIG_DESFECHO.DIAS_UTEIS_DA_JANELA) {
      linha(area, 'A janela de 5 dias úteis ainda não fechou: a ficha vai marcar "janela incompleta" para este lote.', CORES.aviso);
    }
    const baixar = botaoDoPainel('Baixar o arquivo de novo', () => {
      const r = baixarArquivo(ultimoResultado);
      if (!r.ok) linha(area, r.motivo, CORES.perigo);
    });
    area.appendChild(baixar);
  }

  function abrirPainel() {
    const n = nucleo();
    const corpo = criarPainel();
    if (!n || !exportador()) { linha(corpo, 'Os módulos dos retornos não carregaram.', CORES.perigo); return; }
    const lotes = lotesDisponiveis(new Date());
    if (lotes.length === 0) {
      linha(corpo, 'Este navegador não lembra nenhum lote exportado (a tabela dura 45 dias e é só deste navegador).');
      return;
    }
    linha(corpo, 'Lê, devagar, os pagamentos dos clientes de um lote e baixa um arquivo só com números (sem nome, CNPJ nem valor). ' +
      'Deixe esta aba aberta até acabar. Nada é gravado no CRM. Leia depois de 5 dias úteis do contato e até uns 20 dias.');
    const seletor = el('select', {}, { padding: '6px', border: `1px solid ${CORES.borda}`, borderRadius: '6px', fontSize: '13px' });
    seletor.setAttribute('aria-label', 'Lote do desfecho');
    lotes.forEach((l) => seletor.appendChild(el('option', { value: l.lote, textContent: descricaoDoLote(l) })));
    corpo.appendChild(seletor);
    const aviso = el('div', {}, { color: CORES.aviso });
    corpo.appendChild(aviso);
    const atualizarAviso = () => {
      const l = lotes.find((x) => x.lote === seletor.value);
      const partes = [];
      if (l && l.comEndereco < l.clientes) partes.push(`${plural(l.clientes - l.comEndereco, 'cliente sem endereço guardado', 'clientes sem endereço guardado')} (não serão lidos).`);
      if (l && !l.janelaCompleta) partes.push(`Passaram só ${plural(l.idadeDiasUteis, 'dia útil', 'dias úteis')}: a leitura sai marcada como janela incompleta.`);
      if (l && l.podePerderPagamentos) partes.push('Lote com mais de 25 dias: a página pode já ter esquecido pagamentos.');
      aviso.textContent = partes.join(' ');
    };
    seletor.addEventListener('change', atualizarAviso);
    atualizarAviso();
    const area = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '8px' });
    const acoes = el('div', {}, { display: 'flex', gap: '8px' });
    const ler = botaoDoPainel('Ler pagamentos', async () => {
      ler.disabled = true;
      seletor.disabled = true;
      parar.style.display = '';
      area.textContent = '';
      const andamento = linha(area, 'Começando…');
      const resultado = await lerLote(seletor.value, {
        aoProgredir: (p) => { andamento.textContent = `Lendo: ${p.feitos} de ${p.total}`; },
      });
      parar.style.display = 'none';
      ler.disabled = false;
      seletor.disabled = false;
      let baixado = { ok: true };
      if (resultado.ok) {
        ultimoResultado = resultado.arquivo;
        baixado = baixarArquivo(resultado.arquivo);
      }
      mostrarResultado(area, resultado);
      if (!baixado.ok) linha(area, `${baixado.motivo} Use "Baixar o arquivo de novo".`, CORES.perigo);
    }, true);
    const parar = botaoDoPainel('Parar', () => { pararLeitura(); });
    parar.style.display = 'none';
    acoes.appendChild(ler);
    acoes.appendChild(parar);
    corpo.appendChild(acoes);
    corpo.appendChild(area);
  }

  function criarBotao() {
    if (window.document.getElementById(IDS.BOTAO)) return;
    const botao = el('button', { type: 'button', id: IDS.BOTAO, textContent: '📊 Ler desfecho' }, {
      border: `1px solid ${CORES.borda}`, cursor: 'pointer', background: CORES.fundo, color: CORES.texto,
    });
    botao.addEventListener('click', () => { if (painelEl) fecharPainel(); else abrirPainel(); });
    const ancora = window.filaDebug?.ancoraToolbarLista?.() ?? null;
    if (ancora) {
      botao.className = 'pbi-btn pbi-btn-quiet';
      ancora.appendChild(botao);
    } else {
      Object.assign(botao.style, {
        position: 'fixed', bottom: '64px', left: '16px', zIndex: 999997, padding: '10px 16px', borderRadius: '8px',
        fontSize: '13px', fontFamily: 'system-ui, -apple-system, sans-serif', boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
      });
      window.document.body.appendChild(botao);
      window.__smartTableUtil?.acompanharMenuLateral?.(botao);
    }
  }

  let moduloIniciado = false;
  function iniciarModulo() {
    if (moduloIniciado) return;
    moduloIniciado = true;
    if (naListaDeClientes()) criarBotao();
  }

  if (window.document.readyState === 'loading') window.document.addEventListener('DOMContentLoaded', iniciarModulo);
  else iniciarModulo();

  window.document.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && painelEl) fecharPainel();
  });

  window.__smartTableUtil?.registrarPainel?.('retornosDesfecho', fecharPainel);

  window.__retornosDesfecho = {
    lotesDisponiveis,
    lerLote,
    pararLeitura,
    baixarArquivo,
    diagnosticoDaPagina,
    cnpjParaOEndereco,
    enderecoDoCliente,
    abrirPainel,
    fecharPainel,
    criarBotao,
    config,
    CONFIG_DESFECHO,
    estaAberto: () => painelEl !== null,
  };
})();
