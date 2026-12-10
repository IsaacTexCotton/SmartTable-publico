/* =========================================================================
 * MÓDULO 44: VERIFICAR NO BANCO — CRM TexCotton
 * -------------------------------------------------------------------------
 * Pedido do usuário (23/11/2026): "montar algo que me lembre de verificar estes títulos no banco e registrar a informação depois". "Estes
 * títulos" são os que o CRM marca com o ícone `span.titulo-alerta` ("Vencido há N dias e não está negativado, em cartório nem protestado.
 * Verificar o motivo."). Decisões do usuário: gatilho AUTOMÁTICO (todo título com o alerta do CRM vira pendência); lembrete AO ABRIR O
 * CLIENTE; resultado escolhido numa lista fechada de quatro opções; depois de "Registrar" o título some do aviso até o alerta mudar (se o
 * alerta sumir e voltar, avisa de novo); o texto vai para a ÁREA DE TRANSFERÊNCIA e o usuário cola no "Registrar Contato" (nada é preenchido
 * nem gravado no CRM por este módulo). Texto e desenho aprovados pelo usuário em 23/11/2026.
 *
 * A REGRA DO ALERTA (decisão do usuário, 01/12/2026, SUBSTITUI a que espelhava o `precisaAlerta` do CRM; ver docs/recursos/verificar-no-banco.md):
 *   (v1.158.0, decisão do usuário, 09/12/2026: o corte fixo de 10 dias virou o PRAZO do Módulo 1) cliente de CARTÓRIO (SCPC "n" da página, o mesmo
 *   critério do Módulo 45) com título aberto (`!__pago`), com `sitCobrancaCodigo`, que CONTINUA na posição COBRANCA (`posicaoDescricao`) quando
 *   hoje >= o 1º dia útil depois do último dia (`prazosDe().dataEncaminhamento`), ou o 2º dia útil depois dele se o portador é o Itaú. Título sem posição, em CARTORIO, PROTESTO ou NAO PROTESTAR não alerta; cliente com SCPC "s"
 *   não alerta nenhum título; SCPC ilegível = leitura impossível (`null`, nunca "nenhum alerta"). Como a regra deixou de ser a do CRM, a conferência
 *   com os ícones `span.titulo-alerta` da tela foi retirada.
 *
 * PADRÃO NATIVO: o aviso e o formulário usam só classes que existem no HTML/CSS reais do CRM (as fixtures de tests/fixtures/); o formulário
 * é o modal do "Registrar Contato" (botões de resultado, textarea e botão amarelo de salvar são os dele). `tests/verificar-no-banco.test.js`
 * confere que cada classe de `CLASSES` existe. DOM seguro: textContent, nunca innerHTML com dado do CRM.
 *
 * O que fica guardado (localStorage, só neste navegador): por cliente (CNPJ completo) e título (número/sequência): o resultado, a observação
 * e a data. Nada vai a sistema externo. Carga: depois do Módulo 0. Expõe window.__verificarBanco.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__verificarBancoCarregado) return;
  window.__verificarBancoCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Verificar no Banco');

  const CONFIG = Object.freeze({
    CHAVE_STORAGE: 'smarttable_verificar_banco_v1',
    ID_AVISO: 'smarttable-aviso-verificar-banco',
    ID_FORMULARIO: 'smarttable-formulario-verificar-banco',
    // Regra do usuário (ver o cabeçalho). `posicaoDescricao` COBRANCA é fato confirmado (docs/crm-e-armadilhas.md); o código numérico dela não é.
    // Prazo (decisão do usuário, 09/12/2026): o título de cliente de cartório ainda em COBRANCA alerta a partir do dia útil seguinte ao último dia
    // (`dataEncaminhamento` do Módulo 1) e, no Itaú, do 2º dia útil depois do último dia.
    PORTADORES_LENTOS: ['ITAU'], // o mesmo critério do Módulo 1 (PORTADORES_CARTORIO_LENTO_PARA_ATUALIZAR), repetido por ele não ser exposto
    DIAS_UTEIS_APOS_ULTIMO_DIA: 1,
    DIAS_UTEIS_APOS_ULTIMO_DIA_LENTO: 2,
    POSICAO_COBRANCA: 'COBRANCA',
    Z_INDEX_POPUP: window.__smartTableUtil?.Z_INDEX_POPUP,
  });

  const RESULTADOS = Object.freeze([
    { codigo: 'EM_CARTORIO_PROTESTO', rotulo: 'Já está em cartório/protesto' },
    { codigo: 'PAGO_AGUARDANDO_BAIXA', rotulo: 'Pago, aguardando baixa' },
    { codigo: 'NEGATIVADO_SCPC', rotulo: 'Negativado/SCPC' },
    { codigo: 'AGUARDANDO_BANCO', rotulo: 'Aguardando o banco / sem retorno' },
  ]);

  // Classes NATIVAS do CRM (vistas nas fixtures reais; o teste confere). Nada aqui foi inventado.
  const CLASSES = Object.freeze({
    // Aviso: o cartão do modal (rounded-2xl, borda, sombra) na posição do toast nativo (fixed bottom-5 right-5).
    avisoCartao: 'fixed bottom-5 right-5 bg-white rounded-2xl shadow-xl border border-gray-200 flex flex-col',
    // Modal (o do "Registrar Contato")
    fundo: 'fixed inset-0 bg-gray-900/40 backdrop-blur-sm items-center justify-center z-50 py-4 flex outline-none',
    cartao: 'bg-white rounded-2xl shadow-xl w-full max-w-6xl mx-4 my-auto border border-gray-200 flex flex-col max-h-[calc(100vh-2rem)]',
    topo: 'px-5 py-3 border-b border-gray-100 flex items-center justify-between flex-shrink-0',
    topoEsquerda: 'flex items-center gap-2.5',
    iconeCaixa: 'p-1.5 bg-gray-100 rounded-lg',
    icone: 'w-4 h-4 text-gray-400',
    titulo: 'text-sm font-semibold text-gray-800',
    subtitulo: 'text-xs text-gray-500 mt-0.5',
    fechar: 'text-gray-400 hover:text-gray-600 transition',
    iconeFechar: 'w-5 h-5',
    corpo: 'overflow-y-auto px-5 py-4 flex-1 space-y-4',
    rotulo: 'block text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide',
    rodape: 'flex flex-col sm:flex-row sm:justify-between gap-3 px-5 py-3 border-t border-gray-200 bg-gray-50 flex-shrink-0',
    rodapeDireita: 'flex justify-end gap-3',
    botaoSecundario: 'px-5 py-2 text-sm text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 rounded-lg font-medium transition',
    botaoPrimario: 'px-5 py-2 text-sm bg-yellow-400 hover:bg-yellow-500 disabled:bg-gray-200 disabled:cursor-not-allowed text-gray-800 rounded-lg font-semibold transition flex items-center gap-2',
    // Botão pequeno do cartão do cliente (o do Responsável financeiro): "Registrar" em cada linha do aviso.
    botaoDoCartao: 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-[11px] font-medium text-gray-600 hover:text-gray-900 transition',
    // Botões de resultado do "Registrar Contato" (e o selecionado, no estilo do botão de canal selecionado).
    opcao: 'w-full flex items-center gap-1.5 px-2.5 py-2 rounded-lg border-2 border-gray-200 bg-white text-gray-700 text-left transition hover:border-yellow-400 hover:bg-yellow-50',
    opcaoSelecionada: 'w-full flex items-center gap-1.5 px-2.5 py-2 rounded-lg border-2 transition border-yellow-400 bg-yellow-50 text-yellow-700',
    textarea: 'w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 resize-none text-sm',
    // Linhas do aviso e textos
    caixa: 'bg-white border border-gray-200 rounded-xl px-4 py-3',
    linhaTitulo: 'flex items-center justify-between gap-3',
    nota: 'flex items-start gap-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg',
    notaTexto: 'text-xs text-gray-700',
    texto: 'text-sm text-gray-700',
    apagado: 'text-xs text-gray-500',
    negrito: 'font-semibold',
    espaco2: 'space-y-2',
    erro: 'bg-red-100 text-red-800 rounded-lg px-3 py-2 text-sm',
  });

  /* ---------------------------------------------------------------------
   * REGRA DO ALERTA (a do CRM) E IDENTIDADE DO TÍTULO
   * --------------------------------------------------------------------- */
  /**
   * SCPC da página ("s" ou "n", minúsculo): a MESMA leitura do Módulo 1 (obterValorScpc) e do Módulo 5. `null` = não achou ou valor inesperado.
   * A raiz é OBRIGATÓRIA e sem valor padrão: um `document` implícito leria o SCPC da página aberta e o aplicaria aos títulos de OUTRO cliente
   * (a aba de outro cliente que fechou, um objeto sem `document`). Sem raiz utilizável = `null` (leitura impossível, falha fechada).
   */
  function scpcDaPagina(raiz) {
    if (!raiz || typeof raiz.querySelectorAll !== 'function') return null;
    for (const p of raiz.querySelectorAll('p.text-sm.text-gray-700.mt-1')) {
      const spans = p.querySelectorAll('span');
      for (let i = 0; i < spans.length; i += 1) {
        if ((spans[i].textContent || '').trim().toUpperCase() === 'SCPC:' && spans[i + 1]) {
          const valor = (spans[i + 1].textContent || '').trim().toLowerCase();
          return valor === 's' || valor === 'n' ? valor : null;
        }
      }
    }
    return null;
  }

  const normalizarScpc = (scpc) => {
    const v = String(scpc ?? '').trim().toLowerCase();
    return v === 's' || v === 'n' ? v : null;
  };

  const semAcento = (v) => window.__smartTableUtil.semAcento(v, { caixa: 'maiuscula' }); // Módulo 0
  const calendario = () => (typeof window.__avisoCobranca?.prazosDe === 'function' && typeof window.__avisoCobranca?.feriados === 'function' ? window.__avisoCobranca : null);
  const hojeNormalizado = (hoje) => window.__smartTableUtil?.normalizarData?.(hoje || new Date()) ?? null;

  /** Dia útil (nem sábado, domingo ou feriado do Módulo 1). `feriados(ano)` devolve as chaves AAAA-MM-DD. */
  function ehDiaUtil(data, cal) {
    const d = data.getDay();
    if (d === 0 || d === 6) return false;
    const chave = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
    return !cal.feriados(data.getFullYear()).includes(chave);
  }

  /** A data (meio-dia) em que o título passa a alertar; `null` se o vencimento não é uma data ISO válida. */
  function dataDoAlerta(titulo, cal) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(titulo.dataVencimento ?? ''));
    if (!m) return null;
    const conferida = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (conferida.getMonth() !== Number(m[2]) - 1 || conferida.getDate() !== Number(m[3])) return null; // 45/13 não existe: o Date "rola" e enganaria
    let prazos;
    try { prazos = cal.prazosDe(`${m[3]}/${m[2]}/${m[1]}`); } catch (e) { return null; }
    const base = prazos?.dataLimitePagamento;
    if (!(base instanceof Date) || Number.isNaN(base.getTime())) return null;
    const lento = CONFIG.PORTADORES_LENTOS.some((n) => semAcento(titulo.portadorDescricao).includes(n));
    let faltam = lento ? CONFIG.DIAS_UTEIS_APOS_ULTIMO_DIA_LENTO : CONFIG.DIAS_UTEIS_APOS_ULTIMO_DIA;
    const d = new Date(base.getTime());
    let guarda = 0;
    while (faltam > 0) {
      d.setDate(d.getDate() + 1);
      if (ehDiaUtil(d, cal)) faltam -= 1;
      if (++guarda > 30) return null;
    }
    return d;
  }

  /** A regra do título (sem o SCPC, que é do cliente). Não lança: dado estranho = sem alerta. */
  function tituloForaDoPrazo(titulo, hoje) {
    if (!titulo || typeof titulo !== 'object' || titulo.__pago) return false;
    if (!titulo.sitCobrancaCodigo) return false;
    if (String(titulo.posicaoDescricao ?? '').trim().toUpperCase() !== CONFIG.POSICAO_COBRANCA) return false;
    const cal = calendario();
    const agora = hojeNormalizado(hoje);
    if (!cal || !agora) return false;
    const alerta = dataDoAlerta(titulo, cal);
    return !!alerta && agora.getTime() >= alerta.getTime();
  }

  /** O título alerta: cliente de cartório (SCPC "n") + a regra do título. `hoje` opcional (testes). Não lança: dado estranho = sem alerta. */
  function precisaAlerta(titulo, scpc, hoje) {
    return normalizarScpc(scpc) === 'n' && tituloForaDoPrazo(titulo, hoje);
  }

  const textoSimples = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
  const chaveDoTitulo = (t) => `${textoSimples(t?.numeroTitulo)}/${textoSimples(t?.sequencia)}`;
  const cnpjDaPagina = () => window.__smartTableUtil?.cnpjDaPagina?.() ?? ''; // Módulo 0
  const cnpjCompleto = (v) => window.__smartTableUtil?.cnpjCompleto?.(v) ?? String(v ?? '').replace(/\D/g, '');
  const chaveDoCliente = () => cnpjCompleto(cnpjDaPagina());

  /**
   * Os títulos com alerta da página aberta (sem repetidos), do mais atrasado para o menos. `null` se a página não trouxe a lista OU o SCPC não
   * pôde ser lido (leitura impossível; diferente de `[]`, que é "leu e nenhum alerta"). SCPC "s" = `[]`.
   */
  function titulosComAlerta() {
    const lista = window.__TITULOS_ABERTOS__;
    if (!Array.isArray(lista)) return null;
    const scpc = scpcDaPagina(document);
    if (!scpc || !calendario()) return null;
    const vistos = new Set();
    return lista.filter((t) => {
      if (!precisaAlerta(t, scpc)) return false;
      const k = chaveDoTitulo(t);
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    }).sort((a, b) => b.diasAtraso - a.diasAtraso);
  }

  /* ---------------------------------------------------------------------
   * GUARDA (localStorage, por cliente e título)
   * --------------------------------------------------------------------- */
  function lerTudo() {
    try {
      const bruto = JSON.parse(window.localStorage.getItem(CONFIG.CHAVE_STORAGE) || '{}');
      return bruto && typeof bruto === 'object' && !Array.isArray(bruto) ? bruto : {};
    } catch { return {}; }
  }
  function gravarTudo(todos) {
    try { window.localStorage.setItem(CONFIG.CHAVE_STORAGE, JSON.stringify(todos)); return true; } catch { return false; }
  }
  const registrosDoCliente = () => {
    const r = lerTudo()[chaveDoCliente()];
    return r && typeof r === 'object' ? r : {};
  };

  function registrarVerificacao(titulo, resultado, observacao, hoje) {
    const cliente = chaveDoCliente();
    if (!cliente) return false;
    const todos = lerTudo();
    const doCliente = todos[cliente] && typeof todos[cliente] === 'object' ? todos[cliente] : {};
    doCliente[chaveDoTitulo(titulo)] = { resultado, observacao, verificadoEm: dataIso(hoje) };
    todos[cliente] = doCliente;
    return gravarTudo(todos);
  }

  /** Tira do registro o título que deixou de alertar (quitado, em cartório...): se o alerta voltar, avisa de novo. */
  function podarRegistros(comAlerta) {
    const cliente = chaveDoCliente();
    if (!cliente || !Array.isArray(comAlerta) || !Array.isArray(window.__TITULOS_ABERTOS__) || window.__TITULOS_ABERTOS__.length === 0) return;
    const todos = lerTudo();
    const doCliente = todos[cliente];
    if (!doCliente || typeof doCliente !== 'object') return;
    const vivos = new Set(comAlerta.map(chaveDoTitulo));
    let mudou = false;
    Object.keys(doCliente).forEach((k) => { if (!vivos.has(k)) { delete doCliente[k]; mudou = true; } });
    if (!mudou) return;
    if (Object.keys(doCliente).length === 0) delete todos[cliente];
    gravarTudo(todos);
  }

  function pendentes() {
    const comAlerta = titulosComAlerta();
    if (!comAlerta) return [];
    const feitos = registrosDoCliente();
    return comAlerta.filter((t) => !feitos[chaveDoTitulo(t)]);
  }

  /**
   * Para o progresso da fila (Módulos 7 e 11): as chaves (número/sequência, sem repetidas) dos títulos de uma lista qualquer que a regra marca, dado o
   * SCPC do cliente ("n"/"s", em qualquer caixa). Pura: não lê a página aberta nem o registro. Lista que não é lista, ou SCPC que não é "n" nem "s" =
   * `null` (leitura impossível, diferente de "nenhum"). SCPC "s" = `[]`.
   */
  function chavesComAlerta(lista, scpc, hoje) {
    if (!Array.isArray(lista)) return null;
    const cliente = normalizarScpc(scpc);
    if (!cliente || !calendario()) return null;
    const chaves = [];
    lista.forEach((t) => {
      if (!precisaAlerta(t, cliente, hoje)) return;
      const k = chaveDoTitulo(t);
      if (!chaves.includes(k)) chaves.push(k);
    });
    return chaves;
  }

  /**
   * O cliente (CNPJ em qualquer formatação) está verificado quando TODAS as chaves dadas têm registro neste navegador. Sem chaves = falso
   * (não há o que verificar, então não conta como verificado). Só lê o registro; nunca grava.
   */
  function clienteVerificado(cnpj, chaves) {
    if (!Array.isArray(chaves) || chaves.length === 0) return false;
    const feitos = lerTudo()[cnpjCompleto(cnpj)];
    if (!feitos || typeof feitos !== 'object') return false;
    return chaves.every((k) => Boolean(feitos[k]));
  }

  /* ---------------------------------------------------------------------
   * TEXTO PARA O CRM
   * --------------------------------------------------------------------- */
  function dataIso(data) {
    const d = window.__smartTableUtil?.normalizarData?.(data ?? new Date()) ?? (data ?? new Date());
    return window.__smartTableUtil?.dataIso?.(d) ?? '';
  }
  function dataBr(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
  }
  const rotuloDoResultado = (codigo) => RESULTADOS.find((r) => r.codigo === codigo)?.rotulo || '';

  /** "Verificado no banco em DD/MM/AAAA: título N/S — Resultado. Obs.: ..." (a observação só entra se foi escrita). */
  function montarTexto({ titulo, resultado, observacao, hoje }) {
    const rotulo = rotuloDoResultado(resultado);
    if (!rotulo) return '';
    const obs = textoSimples(observacao);
    return `Verificado no banco em ${dataBr(dataIso(hoje))}: título ${chaveDoTitulo(titulo)} — ${rotulo}.${obs ? ` Obs.: ${obs}` : ''}`;
  }

  async function copiar(texto) {
    try {
      const clipboard = window.navigator?.clipboard;
      if (clipboard && typeof clipboard.writeText === 'function') {
        await clipboard.writeText(texto);
        return true;
      }
    } catch { /* cai para o plano B */ }
    try {
      const area = document.createElement('textarea');
      area.value = texto;
      area.setAttribute('readonly', '');
      Object.assign(area.style, { position: 'fixed', top: '-1000px', opacity: '0' });
      document.body.appendChild(area);
      area.select();
      const ok = typeof document.execCommand === 'function' && document.execCommand('copy') === true;
      area.remove();
      return ok;
    } catch { return false; }
  }

  /* ---------------------------------------------------------------------
   * DOM
   * --------------------------------------------------------------------- */
  const money = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? (window.__smartTableUtil?.formatarMoeda?.(n, { espacoComum: true }) ?? String(n)) : '—';
  };

  /** Elemento com `classe` (as nativas, de CLASSES), texto (textContent), filhos e, só no que classe nenhuma resolve, estilo. */
  const no = (tag, classe, texto, filhos, estilo) => window.__smartTableUtil.no(tag, classe, texto, filhos, estilo); // Módulo 0
  const CAMINHO_AVISO = 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z';
  const CAMINHO_X = 'M6 18L18 6M6 6l12 12';
  const icone = (classe, caminho) => window.__smartTableUtil.icone(classe, caminho); // Módulo 0

  let avisoEl = null;
  let formularioEl = null;
  let focoAnterior = null;
  let notaDoAviso = '';

  /* ---------------------------------------------------------------------
   * AVISO (ao abrir o cliente)
   * --------------------------------------------------------------------- */
  function renderAviso() {
    const lista = pendentes();
    if (lista.length === 0 && !notaDoAviso) { fecharAviso(); return; }
    if (!avisoEl) {
      avisoEl = no('div', CLASSES.avisoCartao, null, null, { zIndex: CONFIG.Z_INDEX_POPUP, width: 'min(400px, calc(100vw - 2.5rem))', maxHeight: 'calc(100vh - 2.5rem)' });
      avisoEl.id = CONFIG.ID_AVISO;
      avisoEl.setAttribute('role', 'region');
      avisoEl.setAttribute('aria-label', 'Verificar no banco');
      document.body.appendChild(avisoEl);
    }
    const titulo = no('h3', CLASSES.titulo, lista.length ? `Verificar no banco (${lista.length})` : 'Verificar no banco');
    const subtitulo = no('p', CLASSES.subtitulo, lista.length ? 'Estes títulos passaram do prazo de encaminhamento ao cartório e continuam em cobrança.' : '');
    const topo = no('div', CLASSES.topo, null, [no('div', CLASSES.topoEsquerda, null, [no('div', CLASSES.iconeCaixa, null, [icone(CLASSES.icone, CAMINHO_AVISO)]), no('div', null, null, [titulo, subtitulo])])]);
    const linhas = lista.map((t) => {
      const botao = no('button', CLASSES.botaoDoCartao, 'Registrar');
      botao.type = 'button';
      botao.dataset.acao = 'registrar';
      botao.dataset.titulo = chaveDoTitulo(t);
      botao.addEventListener('click', () => abrirFormulario(t));
      const dias = `vencido há ${t.diasAtraso} dias`;
      const descricao = no('div', null, null, [
        no('p', `${CLASSES.texto} ${CLASSES.negrito}`, `Título ${chaveDoTitulo(t)}`),
        no('p', CLASSES.apagado, `${dias} · ${money(t.valorEmAberto)}`),
      ]);
      const linha = no('div', CLASSES.caixa, null, [no('div', CLASSES.linhaTitulo, null, [descricao, botao])]);
      linha.dataset.titulo = chaveDoTitulo(t);
      return linha;
    });
    const filhos = [...linhas];
    if (notaDoAviso) {
      const nota = no('div', CLASSES.nota, null, [no('p', CLASSES.notaTexto, notaDoAviso)]);
      nota.dataset.nota = 'copiado';
      filhos.push(nota);
    }
    const corpo = no('div', CLASSES.corpo, null, filhos);
    const depois = no('button', CLASSES.botaoSecundario, lista.length ? 'Lembrar depois' : 'Fechar');
    depois.type = 'button';
    depois.dataset.acao = 'lembrar-depois';
    depois.addEventListener('click', fecharAviso);
    const rodape = no('div', CLASSES.rodape, null, [no('span'), no('div', CLASSES.rodapeDireita, null, [depois])]);
    avisoEl.replaceChildren(topo, corpo, rodape);
  }

  function fecharAviso() {
    avisoEl?.remove();
    avisoEl = null;
    notaDoAviso = '';
  }

  /* ---------------------------------------------------------------------
   * FORMULÁRIO (o modal do "Registrar Contato")
   * --------------------------------------------------------------------- */
  function abrirFormulario(titulo, opcoes = {}) {
    if (formularioEl) return;
    window.__smartTableUtil?.fecharOutrosPaineis?.('verificarBanco');
    focoAnterior = document.activeElement;
    let escolhido = null;
    const hoje = opcoes.hoje;

    const tituloEl = no('h3', CLASSES.titulo, 'Verificação no banco');
    tituloEl.id = `${CONFIG.ID_FORMULARIO}-titulo`;
    const esquerda = no('div', CLASSES.topoEsquerda, null, [no('div', CLASSES.iconeCaixa, null, [icone(CLASSES.icone, CAMINHO_AVISO)]), no('div', null, null, [tituloEl, no('p', CLASSES.subtitulo, `Título ${chaveDoTitulo(titulo)}`)])]);
    const fechar = no('button', CLASSES.fechar, null, [icone(CLASSES.iconeFechar, CAMINHO_X)]);
    fechar.type = 'button';
    fechar.dataset.acao = 'fechar';
    fechar.setAttribute('aria-label', 'Fechar');
    fechar.addEventListener('click', fecharFormulario);
    const topo = no('div', CLASSES.topo, null, [esquerda, fechar]);

    const confirmar = no('button', CLASSES.botaoPrimario, 'Copiar texto e marcar como verificado');
    confirmar.type = 'button';
    confirmar.dataset.acao = 'confirmar';
    confirmar.disabled = true;
    const botoesOpcao = RESULTADOS.map((r) => {
      const b = no('button', CLASSES.opcao, r.rotulo);
      b.type = 'button';
      b.dataset.resultado = r.codigo;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => {
        escolhido = r.codigo;
        botoesOpcao.forEach((o) => {
          const ativo = o.dataset.resultado === escolhido;
          o.className = ativo ? CLASSES.opcaoSelecionada : CLASSES.opcao;
          o.setAttribute('aria-pressed', ativo ? 'true' : 'false');
        });
        confirmar.disabled = false;
      });
      return b;
    });
    const observacao = no('textarea', CLASSES.textarea);
    observacao.rows = 3;
    observacao.id = `${CONFIG.ID_FORMULARIO}-observacao`;
    observacao.dataset.campo = 'observacao';
    const rotuloObs = no('label', CLASSES.rotulo, 'Observação (opcional)');
    rotuloObs.setAttribute('for', observacao.id);
    const erro = no('div', CLASSES.erro, '');
    erro.hidden = true;
    erro.setAttribute('role', 'alert');
    const corpo = no('div', CLASSES.corpo, null, [
      no('section', null, null, [no('p', CLASSES.rotulo, 'Resultado'), no('div', CLASSES.espaco2, null, botoesOpcao)]),
      no('section', null, null, [rotuloObs, observacao]),
      erro,
    ]);

    const cancelar = no('button', CLASSES.botaoSecundario, 'Cancelar');
    cancelar.type = 'button';
    cancelar.dataset.acao = 'cancelar';
    cancelar.addEventListener('click', fecharFormulario);
    const rodape = no('div', CLASSES.rodape, null, [no('span'), no('div', CLASSES.rodapeDireita, null, [cancelar, confirmar])]);

    let enviando = false;
    confirmar.addEventListener('click', async () => {
      if (!escolhido || enviando) return;
      enviando = true;
      confirmar.disabled = true;
      erro.hidden = true;
      const texto = montarTexto({ titulo, resultado: escolhido, observacao: observacao.value, hoje });
      const copiou = await copiar(texto);
      if (!formularioEl) return; // fechado enquanto copiava
      if (!copiou) {
        erro.textContent = 'Não consegui copiar o texto. O título continua pendente: tente de novo.';
        erro.hidden = false;
        enviando = false;
        confirmar.disabled = false;
        return;
      }
      const gravou = registrarVerificacao(titulo, escolhido, textoSimples(observacao.value), hoje);
      if (!gravou) {
        erro.textContent = 'O texto foi copiado, mas não consegui guardar a verificação neste navegador. O título continua pendente.';
        erro.hidden = false;
        enviando = false;
        confirmar.disabled = false;
        return;
      }
      notaDoAviso = 'Texto copiado para a área de transferência. Cole no Registrar Contato do CRM.';
      fecharFormulario();
      renderAviso();
    });

    formularioEl = no('div', CLASSES.fundo, null, [no('div', CLASSES.cartao, null, [topo, corpo, rodape])], { zIndex: CONFIG.Z_INDEX_POPUP });
    formularioEl.id = CONFIG.ID_FORMULARIO;
    formularioEl.setAttribute('role', 'dialog');
    formularioEl.setAttribute('aria-modal', 'true');
    formularioEl.setAttribute('aria-labelledby', tituloEl.id);
    formularioEl.addEventListener('click', (evento) => { if (evento.target === formularioEl) fecharFormulario(); });
    document.body.appendChild(formularioEl);
    formularioEl.tabIndex = -1;
    formularioEl.focus();
  }

  function fecharFormulario() {
    if (!formularioEl) return;
    formularioEl.remove();
    formularioEl = null;
    if (focoAnterior && typeof focoAnterior.focus === 'function' && focoAnterior.isConnected) focoAnterior.focus();
    focoAnterior = null;
  }

  /** Tab fica dentro do formulário (aria-modal): circula entre os controles dele. */
  function prenderTab(evento) {
    const controles = [...formularioEl.querySelectorAll('button:not([disabled]), textarea')];
    if (!controles.length) { evento.preventDefault(); return; }
    const primeiro = controles[0];
    const ultimo = controles[controles.length - 1];
    const atual = document.activeElement;
    if (atual === formularioEl || !formularioEl.contains(atual)) { evento.preventDefault(); (atual === formularioEl && evento.shiftKey ? ultimo : primeiro).focus(); return; }
    if (evento.shiftKey && atual === primeiro) { evento.preventDefault(); ultimo.focus(); } else if (!evento.shiftKey && atual === ultimo) { evento.preventDefault(); primeiro.focus(); }
  }

  function aoTeclar(evento) {
    if (!formularioEl) return;
    if (evento.code === 'Escape') { fecharFormulario(); return; }
    if (evento.code === 'Tab' && !evento.altKey && !evento.ctrlKey && !evento.metaKey) prenderTab(evento);
  }

  /* ---------------------------------------------------------------------
   * CARGA
   * --------------------------------------------------------------------- */
  function iniciar() {
    if (!chaveDoCliente()) return; // só na tela do cliente
    const comAlerta = titulosComAlerta();
    if (comAlerta) podarRegistros(comAlerta);
    if (document.getElementById(CONFIG.ID_AVISO)) return; // idempotente: um segundo DOMContentLoaded não duplica o aviso
    if (pendentes().length > 0) renderAviso();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
  document.addEventListener('keydown', aoTeclar);
  window.__smartTableUtil?.registrarPainel?.('verificarBanco', fecharFormulario);

  window.__verificarBanco = {
    CONFIG,
    CLASSES,
    RESULTADOS,
    precisaAlerta,
    scpcDaPagina,
    titulosComAlerta,
    chavesComAlerta,
    clienteVerificado,
    pendentes,
    montarTexto,
    abrirFormulario,
    fecharFormulario,
    renderAviso,
    fecharAviso,
    estaAberto: () => formularioEl !== null,
    avisoAberto: () => avisoEl !== null,
  };
})();
