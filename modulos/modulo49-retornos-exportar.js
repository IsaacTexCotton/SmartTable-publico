/* =========================================================================
 * MÓDULO 49: RETORNOS DO WHATSAPP, EXPORTAÇÃO — CRM TexCotton
 * -------------------------------------------------------------------------
 * Etapa 2 do projeto de retornos do WhatsApp (retornos-whatsapp/docs/). Gera o
 * contatados_hoje_<lote>.json que o coletor Python lê.
 *
 * Três partes:
 *   1. CAPTURA. O Módulo 3 embrulha window.abrirWhatsAppCliente e, no instante em
 *      que a página chama window.open com a URL do WhatsApp, entrega a URL a
 *      capturarContato. Daqui saem o número exato usado no link e a impressão
 *      digital do texto da parte 1 (o texto em si NÃO é guardado). Nenhum Módulo
 *      protegido (1 e 2) é tocado.
 *   2. EXPORTAÇÃO. exportar() monta o arquivo do dia, grava a tabela apelido ->
 *      cliente SÓ no localStorage e baixa o arquivo por Blob (o instalador usa
 *      @grant none: não existe GM_setValue nem GM_download).
 *   3. BOTÃO "📤 Exportar contatados" na barra da lista de clientes (ao lado de
 *      "Alertas gerais"; aprovado pelo Isaac em 07/12/2026) e o painel com a escolha
 *      do dia (Hoje ou Último dia útil, 10/12/2026: na segunda lê a sexta), as
 *      contagens, o lote e "Gerar arquivo". O painel só mostra números.
 *
 * Contexto do contato (v1.170.0, análise de padrões): a captura também guarda a faixa da régua do Alt+U e o valor vencido (da
 * classificação do dia do Módulo 7) e as variantes de frase do catálogo (Módulo 30) que estão no texto enviado: só chave, índice e
 * tamanho da lista, nunca a frase. O valor vai ao arquivo do coletor em centavos; a ficha local só guarda o quartil.
 *
 * Armazenamento (localStorage, só neste navegador):
 *   smarttable_retornos_capturas_v1_AAAAMMDD  capturas do dia (7 dias de retenção)
 *   smarttable_retornos_tabela_v1             lotes e a tabela apelido -> CNPJ
 *
 * O que sai no console e no retorno de exportar() são só números e o nome do
 * lote: nunca telefone, CNPJ, nome ou texto.
 *
 * Depende do Módulo 48 (núcleo puro). Usa, se existirem, o Diário (Módulo 8)
 * para contar contatos sem captura. Expõe window.__retornosExportar.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__retornosExportarCarregado) return;
  window.__retornosExportarCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Retornos: Exportar');

  const CONFIG_RETORNOS = {
    PREFIXO_CAPTURAS: 'smarttable_retornos_capturas_v1_',
    CHAVE_TABELA: 'smarttable_retornos_tabela_v1',
    VERSAO_TABELA: 1,
    // Capturas guardam nome de cadastro e número: só o que a exportação do dia precisa.
    DIAS_CAPTURAS: 7,
    DIAS_TABELA: 45,
  };

  function nucleo() {
    return window.__retornosNucleo || null;
  }

  function chaveDia(data) {
    return data.getFullYear() * 10000 + (data.getMonth() + 1) * 100 + data.getDate();
  }

  /**
   * O dia dos contatos que a exportação trata: `agora` (0) ou um dia anterior, até o que as capturas guardam.
   * Devolve `agora` mesmo quando é hoje; para outro dia, meio-dia dele (a convenção do projeto contra virada de horário).
   *
   * @param {Date} agora
   * @param {number} [diasAtras] 0 = hoje, 1 = ontem...
   * @returns {Date|null} null se `diasAtras` não for um inteiro de 0 até DIAS_CAPTURAS.
   */
  function diaDosContatos(agora, diasAtras = 0) {
    if (!Number.isInteger(diasAtras) || diasAtras < 0 || diasAtras > CONFIG_RETORNOS.DIAS_CAPTURAS) return null;
    if (diasAtras === 0) return agora;
    return new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - diasAtras, 12, 0, 0);
  }

  function chaveDasCapturas(dia) {
    return CONFIG_RETORNOS.PREFIXO_CAPTURAS + dia;
  }

  /* ---------------------------------------------------------------------
   * 1. CAPTURAS
   * --------------------------------------------------------------------- */
  function lerCapturasDoDia(dia) {
    const n = nucleo();
    if (!n) return [];
    try {
      const bruto = JSON.parse(localStorage.getItem(chaveDasCapturas(dia)) || '[]');
      if (!Array.isArray(bruto)) return [];
      return bruto.map((item) => n.conferirCaptura(item)).filter(Boolean);
    } catch (erro) {
      return [];
    }
  }

  function gravarCapturasDoDia(dia, capturas) {
    try {
      localStorage.setItem(chaveDasCapturas(dia), JSON.stringify(capturas));
      return true;
    } catch (erro) {
      console.warn('[Retornos] Não consegui gravar a captura do contato (armazenamento cheio?).');
      return false;
    }
  }

  function cadastroDoCliente(chave) {
    const n = nucleo();
    const resultado = {};
    try {
      const lista = Array.isArray(window.CLIENTES) ? window.CLIENTES : [];
      const registro = lista.find((cliente) => cliente && n.chaveDoCnpj(cliente.cnpj) === chave);
      if (registro) {
        if (typeof registro.razaoSocial === 'string') resultado.rs = registro.razaoSocial;
        if (typeof registro.nomeFantasia === 'string') resultado.nf = registro.nomeFantasia;
      }
    } catch (erro) { /* sem cadastro: o arquivo sai sem esse termo e o resumo avisa */ }
    try {
      const responsavel = window.__RESPONSAVEL__;
      if (responsavel && typeof responsavel.nome === 'string') resultado.nc = responsavel.nome;
    } catch (erro) { /* idem */ }
    return resultado;
  }

  /**
   * Faixa da régua do Alt+U e valor vencido do cliente, lidos da classificação do dia que o Módulo 7 guarda (a mesma que o Alt+S
   * usa para a prioridade). Só vale se a régua da classificação é a atual (o Módulo 7 já descarta a de outro dia ou outra régua).
   * Cliente que não está na classificação de hoje (cobrado fora da fila) fica sem estes campos. Nunca lança.
   *
   * @param {string} chave CNPJ do cliente (14 dígitos).
   * @returns {{faixa_regua?: number, versao_regua?: number, valor_centavos?: number}}
   */
  function contextoDaFila(chave) {
    const resultado = {};
    try {
      const fila = window.filaPrioridadeDebug;
      const versao = fila?.CONFIG?.VERSAO_REGUA;
      if (typeof fila?.lerCacheClassificacao !== 'function' || !Number.isInteger(versao)) return resultado;
      const n = nucleo();
      const item = fila.lerCacheClassificacao()?.resultados?.find((r) => n.chaveDoCnpj(r?.cliente?.cnpj) === chave);
      if (!item) return resultado;
      if (Number.isInteger(item.prioridade)) {
        resultado.faixa_regua = item.prioridade;
        resultado.versao_regua = versao;
      }
      const valor = Number(item.valorVencido);
      // 0 é o que o Módulo 7 grava quando não leu nenhum saldo: tratado como "sem valor", nunca como dívida de zero real.
      if (Number.isFinite(valor) && valor > 0) resultado.valor_centavos = Math.round(valor * 100);
    } catch (erro) { /* sem a classificação do dia: o contato sai sem faixa e sem valor */ }
    return resultado;
  }

  /**
   * Variantes de frase do catálogo (Módulo 30) que estão no texto que vai para o WhatsApp, com a revisão do catálogo.
   * Só a chave, o índice e o tamanho da lista saem daqui: nunca a frase. Nunca lança.
   *
   * @param {string} texto
   * @returns {{variantes?: object[], catalogo_rev?: number}}
   */
  function variantesDoTexto(texto) {
    try {
      const usos = window.__catalogoMensagens?.variantesUsadas?.();
      return nucleo().variantesNoTexto(usos, texto) || {};
    } catch (erro) {
      return {};
    }
  }

  /**
   * Guarda o número usado no link e a impressão digital do texto da parte 1.
   * Chamada pelo Módulo 3 com a URL que a página entregou ao window.open. Nunca
   * lança: uma falha aqui não pode atrapalhar o envio.
   *
   * @param {string} url
   * @returns {boolean} true se gravou.
   */
  function capturarContato(url) {
    try {
      const n = nucleo();
      if (!n) return false;
      const link = n.lerLinkWhatsApp(url, location.href);
      if (!link || !link.telefone) {
        console.warn('[Retornos] Contato não capturado: a URL do WhatsApp não trouxe um número legível.');
        return false;
      }
      const chave = n.chaveDoCnpj(new URL(location.href).searchParams.get('cnpj'));
      if (!chave) {
        console.warn('[Retornos] Contato não capturado: a página não tem o CNPJ do cliente na URL.');
        return false;
      }
      const agora = new Date();
      const registro = Object.assign({ ts: agora.getTime(), c: chave, tel: link.telefone }, cadastroDoCliente(chave));
      const imp = n.impressaoDoTexto(link.texto);
      if (imp) registro.imp = imp;
      const grupo = n.grupoDaUrl(location.href);
      if (grupo) registro.g = grupo;
      // Contexto da análise de padrões (Etapa 4): faixa da régua, valor e variantes de frase. Falha aqui nunca derruba a captura.
      const contexto = n.conferirContexto(Object.assign({}, contextoDaFila(chave), variantesDoTexto(link.texto)));
      if (contexto) registro.x = contexto;
      const dia = chaveDia(agora);
      const guardadas = lerCapturasDoDia(dia);
      guardadas.push(registro);
      return gravarCapturasDoDia(dia, guardadas);
    } catch (erro) {
      console.warn('[Retornos] Falha inesperada ao capturar o contato -- o envio segue normal.');
      return false;
    }
  }

  /**
   * Capturas do dia com razão social e fantasia completadas pela lista da página (existe na lista de clientes, onde
   * fica o botão). A captura do contato é feita na tela do cliente, onde a lista não está.
   */
  function capturasParaExportar(dia) {
    return nucleo().completarCadastro(lerCapturasDoDia(dia), window.CLIENTES);
  }

  /** Apaga capturas e lotes antigos. Roda uma vez por carregamento. */
  function limparAntigos() {
    try {
      const limite = chaveDia(new Date(Date.now() - CONFIG_RETORNOS.DIAS_CAPTURAS * 86400000));
      const apagar = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const chave = localStorage.key(i);
        if (chave && chave.startsWith(CONFIG_RETORNOS.PREFIXO_CAPTURAS)) {
          const dia = Number(chave.slice(CONFIG_RETORNOS.PREFIXO_CAPTURAS.length));
          if (!(dia >= limite)) apagar.push(chave);
        }
      }
      apagar.forEach((chave) => localStorage.removeItem(chave));
    } catch (erro) { /* tenta de novo no próximo carregamento */ }
  }

  /* ---------------------------------------------------------------------
   * 2. TABELA apelido -> cliente (só aqui, nunca em arquivo)
   * --------------------------------------------------------------------- */
  function lerTabela() {
    try {
      const bruto = JSON.parse(localStorage.getItem(CONFIG_RETORNOS.CHAVE_TABELA) || 'null');
      if (bruto && bruto.versao === CONFIG_RETORNOS.VERSAO_TABELA && bruto.lotes && typeof bruto.lotes === 'object') {
        return bruto;
      }
    } catch (erro) { /* tabela ilegível: começa vazia (a recuperação é da Etapa 5) */ }
    return { versao: CONFIG_RETORNOS.VERSAO_TABELA, lotes: {} };
  }

  function gravarTabela(tabela) {
    try {
      localStorage.setItem(CONFIG_RETORNOS.CHAVE_TABELA, JSON.stringify(tabela));
      return true;
    } catch (erro) {
      return false;
    }
  }

  function podarTabela(tabela, agora) {
    const limite = new Date(agora.getTime() - CONFIG_RETORNOS.DIAS_TABELA * 86400000);
    const iso = nucleo().dataIsoLocal(limite);
    Object.keys(tabela.lotes).forEach((lote) => {
      if (!(tabela.lotes[lote] && tabela.lotes[lote].data >= iso)) delete tabela.lotes[lote];
    });
  }

  /* ---------------------------------------------------------------------
   * 3. RESUMO E EXPORTAÇÃO
   * --------------------------------------------------------------------- */
  function eventosDeContatoDoDia(dia) {
    try {
      const todos = window.__diario?.eventos?.({ tipo: 'contato' }) ?? [];
      return todos.filter((e) => e && e.d === dia);
    } catch (erro) {
      return [];
    }
  }

  /**
   * O que a exportação de agora levaria, sem gravar nem baixar nada. Só números.
   *
   * @param {Date} [agora]
   * @param {number} [diasAtras] 0 = hoje (padrão), 1 = ontem... (as capturas ficam 7 dias).
   * @returns {object}
   */
  function resumoDoDia(agora = new Date(), diasAtras = 0) {
    const n = nucleo();
    if (!n) return { disponivel: false };
    const diaEscolhido = diaDosContatos(agora, diasAtras);
    if (!diaEscolhido) return { disponivel: false };
    const dia = chaveDia(diaEscolhido);
    const capturas = capturasParaExportar(dia);
    const tabela = lerTabela();
    const lotesDoDia = Object.keys(tabela.lotes).filter((l) => tabela.lotes[l].data === n.dataIsoLocal(diaEscolhido));
    const proximo = n.proximoLote(diaEscolhido, Object.keys(tabela.lotes));
    const montagem = n.montarContatadosHoje({ capturas, agora, lote: proximo, dia: diaEscolhido });
    return {
      disponivel: true,
      diasAtras,
      nomeDoDia: nomeDoDia(diasAtras, agora),
      data: n.dataIsoLocal(diaEscolhido),
      capturas: capturas.length,
      linhas: montagem.resumo.linhas,
      clientes: montagem.resumo.clientes,
      telefoneRecusado: montagem.resumo.telefoneRecusado,
      semNome: montagem.resumo.semNome,
      semImpressao: montagem.resumo.semImpressao,
      semFaixa: montagem.resumo.semFaixa,
      semVariantes: montagem.resumo.semVariantes,
      contatosSemCaptura: n.contarContatosSemCaptura(eventosDeContatoDoDia(dia), capturas),
      lotesDeHoje: lotesDoDia.length,
      proximoLote: proximo,
    };
  }

  /**
   * Baixa um texto como arquivo, por Blob. Devolve false se o navegador não deixar.
   *
   * @param {string} nome
   * @param {string} conteudo
   * @returns {boolean}
   */
  function baixarTexto(nome, conteudo) {
    try {
      const blob = new Blob([conteudo], { type: 'application/json;charset=utf-8' });
      const endereco = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = endereco;
      link.download = nome;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(endereco), 10000);
      return true;
    } catch (erro) {
      return false;
    }
  }

  const DIAS_DA_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

  /** 'hoje', 'ontem' ou o dia da semana (ex.: 'sexta'), para as mensagens. */
  function nomeDoDia(diasAtras, agora = new Date()) {
    if (diasAtras === 0) return 'hoje';
    if (diasAtras === 1) return 'ontem';
    const d = diaDosContatos(agora, diasAtras);
    return d ? DIAS_DA_SEMANA[d.getDay()] : `${diasAtras} dias atrás`;
  }

  /**
   * Quantos dias atrás foi o último dia útil antes de hoje: 1 de terça a sexta, 3 na segunda (sexta), mais se houver
   * feriado. Dia útil = nem sábado, domingo nem feriado do Módulo 1 (`__avisoCobranca.feriados(ano)`, chaves
   * AAAA-MM-DD). Sem o Módulo 1, só fim de semana conta. Se nada servir dentro do que as capturas guardam, 1.
   *
   * @param {Date} [agora]
   * @returns {number}
   */
  function diasDoUltimoDiaUtil(agora = new Date()) {
    let feriados = () => [];
    try {
      if (typeof window.__avisoCobranca?.feriados === 'function') feriados = (ano) => window.__avisoCobranca.feriados(ano) || [];
    } catch (erro) { /* sem calendário: só fim de semana */ }
    for (let atras = 1; atras <= CONFIG_RETORNOS.DIAS_CAPTURAS; atras += 1) {
      const d = diaDosContatos(agora, atras);
      const semana = d.getDay();
      if (semana === 0 || semana === 6) continue;
      const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      let feriado = false;
      try { feriado = feriados(d.getFullYear()).includes(chave); } catch (erro) { /* idem */ }
      if (!feriado) return atras;
    }
    return 1;
  }

  /**
   * Gera o lote do dia: monta o arquivo, grava a tabela e baixa. A tabela é
   * gravada ANTES do download: se o armazenamento falhar, nada é baixado (um
   * arquivo sem tabela não poderia ser importado depois).
   *
   * @param {object} [opcoes]
   * @param {boolean} [opcoes.baixar] Padrão true.
   * @param {Date} [opcoes.agora]
   * @param {number} [opcoes.diasAtras] 0 = contatos de hoje (padrão), 1 = de ontem... O lote e o campo `data` do
   *   arquivo levam o dia dos contatos; só o `gerado_em` é o instante da exportação.
   * @returns {{ok: boolean, motivo?: string, lote?: string, data?: string, nomeArquivo?: string, resumo?: object}}
   */
  function exportar(opcoes = {}) {
    const n = nucleo();
    if (!n) return { ok: false, motivo: 'Núcleo dos retornos não carregou (Módulo 48).' };
    const agora = opcoes.agora || new Date();
    const diasAtras = opcoes.diasAtras === undefined ? 0 : opcoes.diasAtras;
    const diaEscolhido = diaDosContatos(agora, diasAtras);
    if (!diaEscolhido) {
      return { ok: false, motivo: `Dia inválido: escolha de 0 (hoje) a ${CONFIG_RETORNOS.DIAS_CAPTURAS} dias atrás.` };
    }
    const capturas = capturasParaExportar(chaveDia(diaEscolhido));
    const tabela = lerTabela();
    podarTabela(tabela, agora);
    let lote;
    try {
      lote = n.proximoLote(diaEscolhido, Object.keys(tabela.lotes));
    } catch (erro) {
      return { ok: false, motivo: erro.message };
    }
    const montagem = n.montarContatadosHoje({ capturas, agora, lote, dia: diaEscolhido });
    if (!montagem.arquivo) {
      return { ok: false, motivo: `Nenhum contato de ${nomeDoDia(diasAtras, agora)} com número capturado.`, resumo: montagem.resumo };
    }
    tabela.lotes[lote] = montagem.tabela;
    if (!gravarTabela(tabela)) {
      return { ok: false, motivo: 'Não consegui gravar a tabela de apelidos no navegador; nada foi baixado.' };
    }
    const nomeArquivo = n.nomeDoArquivo(lote);
    if (opcoes.baixar !== false && !baixarTexto(nomeArquivo, JSON.stringify(montagem.arquivo, null, 2))) {
      return { ok: false, motivo: 'O navegador não deixou baixar o arquivo.', lote, resumo: montagem.resumo };
    }
    return { ok: true, lote, data: n.dataIsoLocal(diaEscolhido), nomeDoDia: nomeDoDia(diasAtras, agora), nomeArquivo, resumo: montagem.resumo };
  }

  /* ---------------------------------------------------------------------
   * 4. BOTÃO E PAINEL (só na lista de clientes; aprovado pelo Isaac em 07/12/2026)
   * --------------------------------------------------------------------- */
  const IDS = {
    BOTAO: 'smarttable-botao-exportar-contatados',
    PAINEL: 'smarttable-painel-exportar-contatados',
    SELETOR_DIA: 'smarttable-exportar-contatados-dia',
  };
  const CORES = {
    tinta: '#16232F', texto: '#344054', apagado: '#98a2b3', borda: '#d0d5dd', fundo: '#ffffff',
    perigo: '#B42318', sucesso: '#067647',
  };
  let painelEl = null;
  // Dia dos contatos que o painel trata: 0 = hoje ou o último dia útil (lote lido no dia seguinte; Isaac, 10/12/2026:
  // "último dia útil, seria o mais ideal": na segunda lê a sexta). Volta a hoje ao abrir.
  let diasAtrasEscolhido = 0;
  let redesenharPainel = () => {};
  let opcoesDeDia = [];

  function el(tag, props, estilo) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    if (estilo) Object.assign(e.style, estilo);
    return e;
  }

  function naListaDeClientes() {
    return /^\/crm\/clientes\/?$/.test(location.pathname);
  }

  function fecharPainel() {
    if (!painelEl) return;
    painelEl.remove();
    painelEl = null;
    redesenharPainel = () => {};
  }

  function plural(n, singular, pluralTexto) {
    return `${n} ${n === 1 ? singular : pluralTexto}`;
  }

  /** '2026-12-09' -> '09/12'. */
  function diaMes(iso) {
    const partes = String(iso || '').split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}` : '';
  }

  /** Linhas de texto do painel, só com números (nunca nome, número de telefone ou CNPJ). */
  function linhasDoResumo(r) {
    if (!r.disponivel) return [{ texto: 'O núcleo dos retornos não carregou. Recarregue a página.', alerta: true }];
    const linhas = [];
    const dia = r.diasAtras > 0 ? `${r.nomeDoDia || nomeDoDia(r.diasAtras)} (${diaMes(r.data)})` : 'hoje';
    linhas.push({ texto: r.linhas === 0
      ? `Nenhum contato de ${dia} com número capturado.`
      : `Contatos de ${dia} com número capturado: ${r.linhas} (${plural(r.clientes, 'cliente', 'clientes')}).` });
    if (r.contatosSemCaptura > 0) {
      linhas.push({ texto: `${plural(r.contatosSemCaptura, 'contato do Diário', 'contatos do Diário')} sem número capturado ficam de fora ` +
        '(feitos antes desta versão ou por "Números diferentes").', aviso: true });
    }
    if (r.telefoneRecusado > 0) {
      linhas.push({ texto: `${plural(r.telefoneRecusado, 'contato', 'contatos')} com número que o leitor não aceita ficam de fora.`, aviso: true });
    }
    if (r.semNome > 0) {
      linhas.push({ texto: `${plural(r.semNome, 'linha', 'linhas')} sem nome do cadastro: o nome dela não será mascarado nas mensagens.`, aviso: true });
    }
    linhas.push({ texto: `Lote que será gerado: ${r.proximoLote}` + (r.lotesDeHoje > 0 ? ` (já houve ${plural(r.lotesDeHoje, 'lote', 'lotes')} ${r.diasAtras > 0 ? 'deste dia' : 'hoje'}).` : '.') });
    return linhas;
  }

  /** Escolhe o dia dos contatos do painel aberto: 0 = hoje ou os dias atrás do último dia útil. Outro valor é ignorado. */
  function escolherDia(diasAtras) {
    if (!opcoesDeDia.some((opcao) => opcao.diasAtras === diasAtras)) return false;
    diasAtrasEscolhido = diasAtras;
    redesenharPainel();
    return true;
  }

  function abrirPainel() {
    window.__smartTableUtil?.fecharOutrosPaineis?.('retornosExportar');
    fecharPainel();
    diasAtrasEscolhido = 0;
    opcoesDeDia = [{ diasAtras: 0, rotulo: 'Hoje' }, { diasAtras: diasDoUltimoDiaUtil(new Date()), rotulo: 'Último dia útil' }];

    painelEl = el('div', { id: IDS.PAINEL }, {
      position: 'fixed', bottom: '112px', left: '16px', zIndex: window.__smartTableUtil?.Z_INDEX_POPUP,
      width: '340px', maxWidth: '92vw', maxHeight: '70vh', overflowY: 'auto', boxSizing: 'border-box',
      background: CORES.fundo, border: `1px solid ${CORES.borda}`, borderRadius: '10px', padding: '14px 16px',
      boxShadow: '0 8px 24px rgba(16,24,40,0.18)', fontFamily: 'system-ui, -apple-system, sans-serif', color: CORES.texto,
    });
    painelEl.setAttribute('role', 'dialog');
    painelEl.setAttribute('aria-label', 'Exportar contatados');

    const topo = el('div', {}, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' });
    topo.appendChild(el('div', { textContent: '📤 Exportar contatados' }, { fontWeight: '700', fontSize: '15px', color: CORES.tinta }));
    const fechar = el('button', { type: 'button', textContent: '✕' }, {
      border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '15px', color: CORES.apagado,
    });
    fechar.setAttribute('aria-label', 'Fechar exportar contatados');
    fechar.addEventListener('click', fecharPainel);
    topo.appendChild(fechar);
    painelEl.appendChild(topo);

    // Escolha do dia dos contatos: Hoje (padrão) ou o último dia útil. Aprovada pelo Isaac em 10/12/2026.
    const seletor = el('div', { id: IDS.SELETOR_DIA }, { display: 'flex', gap: '0', marginBottom: '10px' });
    seletor.setAttribute('role', 'group');
    seletor.setAttribute('aria-label', 'Dia dos contatos');
    const botoesDeDia = opcoesDeDia.map((opcao, indice) => {
      const botaoDia = el('button', { type: 'button', textContent: opcao.rotulo }, {
        flex: '1', padding: '6px 10px', fontSize: '13px', fontWeight: '600', cursor: 'pointer',
        border: `1px solid ${CORES.tinta}`, borderRadius: indice === 0 ? '6px 0 0 6px' : '0 6px 6px 0',
        marginLeft: indice === 0 ? '0' : '-1px',
      });
      botaoDia.dataset.diasAtras = String(opcao.diasAtras);
      botaoDia.addEventListener('click', () => escolherDia(opcao.diasAtras));
      seletor.appendChild(botaoDia);
      return botaoDia;
    });
    painelEl.appendChild(seletor);

    const corpo = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', lineHeight: '1.4' });
    painelEl.appendChild(corpo);
    const status = el('div', {}, { fontSize: '12px', marginTop: '8px', minHeight: '0' });
    status.setAttribute('role', 'status');
    const gerar = el('button', { type: 'button', textContent: 'Gerar arquivo' }, {
      marginTop: '10px', width: '100%', padding: '7px 10px', border: 'none', borderRadius: '6px',
      background: CORES.tinta, color: '#fff', fontSize: '13px', fontWeight: '600', cursor: 'pointer',
    });

    function desenhar() {
      botoesDeDia.forEach((botaoDia) => {
        const ativo = Number(botaoDia.dataset.diasAtras) === diasAtrasEscolhido;
        botaoDia.setAttribute('aria-pressed', ativo ? 'true' : 'false');
        botaoDia.style.background = ativo ? CORES.tinta : CORES.fundo;
        botaoDia.style.color = ativo ? '#fff' : CORES.tinta;
      });
      const r = resumoDoDia(new Date(), diasAtrasEscolhido);
      corpo.textContent = '';
      linhasDoResumo(r).forEach((linha) => {
        corpo.appendChild(el('div', { textContent: linha.texto }, { color: linha.alerta ? CORES.perigo : linha.aviso ? '#B45309' : CORES.texto }));
      });
      const semNada = !r.disponivel || r.linhas === 0;
      gerar.disabled = semNada;
      gerar.style.opacity = semNada ? '0.5' : '1';
      gerar.style.cursor = semNada ? 'not-allowed' : 'pointer';
    }

    gerar.addEventListener('click', () => {
      const r = exportar({ diasAtras: diasAtrasEscolhido });
      if (r.ok) {
        status.style.color = CORES.sucesso;
        const doDia = diasAtrasEscolhido > 0 ? `, contatos de ${r.nomeDoDia} ${diaMes(r.data)}` : '';
        status.textContent = `✓ ${r.nomeArquivo} baixado (${plural(r.resumo.linhas, 'linha', 'linhas')}${doDia}). Guarde-o só neste computador.`;
      } else {
        status.style.color = CORES.perigo;
        status.textContent = r.motivo;
      }
      desenhar();
    });

    // Trocar o dia refaz as contagens e apaga o resultado do arquivo anterior.
    redesenharPainel = () => { status.textContent = ''; desenhar(); };
    painelEl.appendChild(gerar);
    painelEl.appendChild(status);
    document.body.appendChild(painelEl);
    window.__smartTableUtil?.acompanharMenuLateral?.(painelEl);
    desenhar();
    gerar.focus();
  }

  function alternarPainel() {
    if (painelEl) fecharPainel();
    else abrirPainel();
  }

  function criarBotao() {
    if (document.getElementById(IDS.BOTAO)) return;
    const botao = el('button', { type: 'button', id: IDS.BOTAO, textContent: '📤 Exportar contatados' }, {
      border: `1px solid ${CORES.borda}`, cursor: 'pointer', background: CORES.fundo, color: CORES.texto,
    });
    botao.addEventListener('click', alternarPainel);
    // Mesma barra e classe nativa do botão "Alertas gerais" (Módulo 15).
    const ancora = window.filaDebug?.ancoraToolbarLista?.() ?? null;
    if (ancora) {
      botao.className = 'pbi-btn pbi-btn-quiet';
      ancora.appendChild(botao);
    } else {
      Object.assign(botao.style, {
        position: 'fixed', bottom: '56px', left: '16px', zIndex: 999997, padding: '10px 16px', borderRadius: '8px',
        fontSize: '13px', fontFamily: 'system-ui, -apple-system, sans-serif', boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
      });
      document.body.appendChild(botao);
      window.__smartTableUtil?.acompanharMenuLateral?.(botao);
    }
  }

  function iniciar() {
    if (!naListaDeClientes()) return;
    criarBotao();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && painelEl) fecharPainel();
  });

  window.__smartTableUtil?.registrarPainel?.('retornosExportar', fecharPainel);

  limparAntigos();

  window.__retornosExportar = {
    capturarContato,
    resumoDoDia,
    exportar,
    lerCapturasDoDia,
    lerTabela,
    gravarTabela,
    baixarTexto,
    limparAntigos,
    abrirPainel,
    fecharPainel,
    alternarPainel,
    escolherDia,
    diasDoUltimoDiaUtil,
    criarBotao,
    linhasDoResumo,
    estaAberto: () => painelEl !== null,
    CONFIG_RETORNOS,
  };
})();
