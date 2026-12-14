/* =========================================================================
 * MÓDULO 51: RETORNOS DO WHATSAPP, IMPORTAÇÃO E REGISTRO — CRM TexCotton
 * -------------------------------------------------------------------------
 * Etapa 5 do projeto de retornos do WhatsApp (retornos-whatsapp/docs/importacao.md).
 * Lê o status_<lote>.json e os resumos da IA, confere tudo (Módulo 50), mostra a
 * prévia e, depois da confirmação do Isaac, registra o retorno de cada cliente
 * no CRM PELA TELA DO CLIENTE: abre a página, usa o formulário nativo de contato
 * (os mesmos identificadores do Módulo 37) e confere o resultado na aba Contatos.
 * Nada é enviado por API: o código do cliente no CRM não é o CNPJ.
 *
 * Segurança (cada uma tem teste):
 *   - ENSAIO LIGADO POR PADRÃO: percorre os clientes e confere o formulário, sem
 *     preencher nem salvar nada.
 *   - Gravação real só depois de uma segunda confirmação na tela.
 *   - Antes de acionar Salvar, o estado "incerto" já está no histórico (window.localStorage):
 *     queda no meio nunca leva a uma segunda gravação. Gravação não confirmada para
 *     a fila inteira; nada é repetido sozinho.
 *   - Cliente que já tem o mesmo texto hoje na aba Contatos não é gravado de novo.
 *   - Limite de registros por execução (250); o resto fica para a próxima.
 *   - Botão Parar, sempre visível enquanto a fila roda.
 *
 * A fila (com o texto dos resumos) vive em window.sessionStorage, só nesta aba, e some ao
 * fechar a aba ou ao clicar em Fechar no resultado. O histórico por execução
 * (apelido e estado, sem texto e sem CNPJ) fica em window.localStorage, 45 dias. O mapa de
 * marcadores NÃO existe no MVP: o resumo vai com os marcadores como veio.
 *
 * Tudo que vai para console e para o histórico é só apelido, estado e contagem.
 * Depende dos Módulos 48 e 50; usa, se existirem, o Módulo 49 (tabela e capturas)
 * e o Diário (Módulo 8) para recuperar a tabela. Expõe window.__retornosImportar.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__retornosImportarCarregado) return;
  window.__retornosImportarCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Retornos: Importar');

  const CONFIG_IMPORTAR = {
    CHAVE_HISTORICO: 'smarttable_retornos_importacoes_v1',
    CHAVE_FILA: 'smarttable_retornos_fila_v1',
    VERSAO: 1,
    DIAS_HISTORICO: 45,
    MAX_EXECUCOES: 60,
    MAX_TENTATIVAS_NAVEGACAO: 3,
    MAX_FALHAS_SEGUIDAS: 3,
  };

  // Tempos (ms). Trocáveis pelos testes.
  const config = {
    intervaloMs: 250,
    esperaFormularioMs: 15000,
    esperaConfirmacaoMs: 9000,
    pausaEntreClientesMs: 400,
    navegar: (url) => { window.location.href = url; },
  };

  const ESTADOS_FINAIS = ['gravado', 'ja_no_crm', 'simulado', 'incerto', 'falhou'];
  const ROTULO_RESULTADO = { REGISTRO: 'Retornou' };
  const MOTIVOS_FALHA = Object.freeze({
    pagina_nao_abriu: 'A página do cliente não abriu',
    url_invalida: 'Endereço do cliente fora do CRM',
    formulario_nao_apareceu: 'O formulário de contato não apareceu',
    formulario_mudou: 'O formulário mudou durante o preenchimento (nada foi salvo)',
    historico_nao_gravou: 'Não consegui gravar o histórico (nada foi salvo)',
    ja_gravado_antes: 'Já gravado por uma execução anterior',
  });

  function nucleo() { return window.__retornosImportarNucleo || null; }
  function nucleoBase() { return window.__retornosNucleo || null; }

  function pausa(ms) {
    return new Promise((resolver) => setTimeout(resolver, ms));
  }

  /* ---------------------------------------------------------------------
   * 1. ARMAZENAMENTO
   * --------------------------------------------------------------------- */
  function lerHistorico() {
    try {
      const bruto = JSON.parse(window.localStorage.getItem(CONFIG_IMPORTAR.CHAVE_HISTORICO) || 'null');
      if (bruto && bruto.versao === CONFIG_IMPORTAR.VERSAO && Array.isArray(bruto.execucoes)) return bruto;
    } catch (erro) { /* ilegível: recomeça vazio */ }
    return { versao: CONFIG_IMPORTAR.VERSAO, execucoes: [] };
  }

  function gravarHistorico(historico) {
    try {
      window.localStorage.setItem(CONFIG_IMPORTAR.CHAVE_HISTORICO, JSON.stringify(historico));
      return true;
    } catch (erro) {
      return false;
    }
  }

  function podarHistorico(agora) {
    const historico = lerHistorico();
    const limite = agora.getTime() - CONFIG_IMPORTAR.DIAS_HISTORICO * 86400000;
    const antes = historico.execucoes.length;
    historico.execucoes = historico.execucoes
      .filter((e) => e && Date.parse(e.iniciadaEm) >= limite)
      .slice(-CONFIG_IMPORTAR.MAX_EXECUCOES);
    if (historico.execucoes.length !== antes) gravarHistorico(historico);
  }

  function iniciarExecucao(id, lote, modo, agora) {
    const historico = lerHistorico();
    historico.execucoes.push({ id, lote, modo, iniciadaEm: agora.toISOString(), itens: {} });
    historico.execucoes = historico.execucoes.slice(-CONFIG_IMPORTAR.MAX_EXECUCOES);
    return gravarHistorico(historico);
  }

  /** Grava o estado de um apelido na execução. Devolve false se não conseguiu (quem chama decide). */
  function registrarEstado(idExecucao, apelido, estado, motivo) {
    const historico = lerHistorico();
    const execucao = historico.execucoes.find((e) => e && e.id === idExecucao);
    if (!execucao) return false;
    execucao.itens[apelido] = { estado, em: new Date().toISOString() };
    if (motivo) execucao.itens[apelido].motivo = motivo;
    return gravarHistorico(historico);
  }

  function lerFila() {
    try {
      const bruto = JSON.parse(window.sessionStorage.getItem(CONFIG_IMPORTAR.CHAVE_FILA) || 'null');
      if (bruto && bruto.versao === CONFIG_IMPORTAR.VERSAO && Array.isArray(bruto.itens)) return bruto;
    } catch (erro) { /* sem fila */ }
    return null;
  }

  function gravarFila(fila) {
    try {
      window.sessionStorage.setItem(CONFIG_IMPORTAR.CHAVE_FILA, JSON.stringify(fila));
      return true;
    } catch (erro) {
      return false;
    }
  }

  function limparFila() {
    try { window.sessionStorage.removeItem(CONFIG_IMPORTAR.CHAVE_FILA); } catch (erro) { /* nada */ }
    removerFaixa();
  }

  /* ---------------------------------------------------------------------
   * 2. ANÁLISE DOS ARQUIVOS (sem gravar nada)
   * --------------------------------------------------------------------- */
  function classificar(dados) {
    if (Array.isArray(dados.resumos)) return 'resumos';
    if (Array.isArray(dados.clientes) && dados.clientes.length > 0) {
      const objetos = dados.clientes.filter((c) => c && typeof c === 'object');
      if (objetos.some((c) => 'mensagens' in c)) return 'arquivo_da_ia';
      if (objetos.length && objetos.every((c) => 'status_coleta' in c)) return 'status';
      if (objetos.some((c) => 'contatado_em' in c)) return 'contatados';
    }
    return '';
  }

  function montarUrlDoCliente(controle, cnpj) {
    return window.__smartTableUtil?.montarUrlCliente?.(controle, cnpj) || '';
  }

  function eventosDeContato() {
    try { return window.__diario?.eventos?.({ tipo: 'contato' }) ?? []; } catch (erro) { return []; }
  }

  function capturasDoDia(contatados) {
    const exportar = window.__retornosExportar;
    const lido = nucleo().lerContatados(contatados);
    if (!exportar || !lido.ok) return [];
    return exportar.lerCapturasDoDia(Number(lido.data.replace(/-/g, '')));
  }

  /**
   * Confere os arquivos escolhidos e monta o plano. Não grava nada. Qualquer problema nos arquivos devolve
   * ok=false com os motivos (só apelidos e contagens) e nenhum item.
   *
   * @param {string[]} textos Conteúdo de cada arquivo.
   * @param {object} [opcoes]
   * @param {number} [opcoes.limiteRegistros]
   * @returns {{ok: boolean, problemas: string[], lote?: string, itens?: object[], contagens?: object, tabelaFonte?: string, tabela?: object, recuperacao?: object}}
   */
  function analisar(textos, opcoes = {}) {
    const n = nucleo();
    if (!n || !nucleoBase()) return { ok: false, problemas: ['Os núcleos dos retornos não carregaram (Módulos 48 e 50). Recarregue a página.'] };
    const problemas = [];
    const porTipo = { status: [], resumos: [], contatados: [] };
    (Array.isArray(textos) ? textos : []).forEach((texto, indice) => {
      const lido = n.lerJson(texto);
      if (!lido.ok) { problemas.push(`Arquivo ${indice + 1}: ${lido.motivo}`); return; }
      const tipo = classificar(lido.dados);
      if (tipo === 'arquivo_da_ia') problemas.push(`Arquivo ${indice + 1}: é o arquivo que vai à IA (retornos_coletados), não o status nem os resumos.`);
      else if (!tipo) problemas.push(`Arquivo ${indice + 1}: não é um status, resumos nem contatados reconhecido.`);
      else porTipo[tipo].push(lido.dados);
    });
    if (porTipo.status.length !== 1) problemas.push(porTipo.status.length === 0
      ? 'Falta o arquivo status_<lote>.json.' : 'Há mais de um arquivo de status: escolha só o do lote.');
    if (porTipo.contatados.length > 1) problemas.push('Há mais de um arquivo de contatados: escolha só o do lote.');
    if (problemas.length) return { ok: false, problemas };

    const statusArquivo = porTipo.status[0];
    const lote = statusArquivo.lote;
    if (typeof lote !== 'string') return { ok: false, problemas: ['O status não informa o lote.'] };
    const semRetorno = !statusArquivo.clientes.some((c) => c && c.status_coleta === 'com_retorno');
    const resumosArquivos = porTipo.resumos.length === 0 && semRetorno
      ? [{ versao_formato: n.VERSAO_FORMATO, lote, resumos: [] }] : porTipo.resumos;

    let tabelaFonte = 'navegador';
    let recuperacao = null;
    let tabelaLote = window.__retornosExportar?.lerTabela?.()?.lotes?.[lote] || null;
    if ((!tabelaLote || !tabelaLote.data) && porTipo.contatados.length === 1) {
      const contatados = porTipo.contatados[0];
      if (contatados.lote !== lote) return { ok: false, problemas: ['O arquivo de contatados é de outro lote.'] };
      const rec = n.recuperarTabela({ arquivo: contatados, capturas: capturasDoDia(contatados), eventosDiario: eventosDeContato() });
      if (!rec.ok) return { ok: false, problemas: rec.problemas };
      if (rec.resolvidos === 0) {
        return { ok: false, problemas: ['Não consegui identificar nenhum cliente do lote nas capturas nem no Diário deste navegador.'] };
      }
      tabelaLote = rec.tabela;
      tabelaFonte = 'recuperada';
      recuperacao = { resolvidos: rec.resolvidos, naoResolvidos: rec.naoResolvidos.length, pelaCaptura: rec.pelaCaptura, peloDiario: rec.peloDiario };
    }
    const plano = n.montarPlano({
      lote, tabelaLote, statusArquivo, resumosArquivos,
      limiteRegistros: opcoes.limiteRegistros,
      ja: n.estadosJaGravados(lerHistorico(), lote),
    });
    if (!plano.ok) return { ok: false, problemas: plano.problemas };
    const itens = n.resolverClientes(plano.itens, window.CLIENTES, montarUrlDoCliente);
    return { ok: true, problemas: [], lote, itens, contagens: n.contarItens(itens), tabelaFonte, tabela: tabelaLote, recuperacao };
  }

  /* ---------------------------------------------------------------------
   * 3. A FILA
   * --------------------------------------------------------------------- */
  /** CNPJ (14 dígitos) do cliente aberto, do parâmetro ?cnpj= da URL; vazio fora da página do cliente. */
  function cnpjAberto() {
    try { return nucleoBase().chaveDoCnpj(new URL(window.location.href).searchParams.get('cnpj')); } catch (erro) { return ''; }
  }

  function naListaDeClientes() {
    return /^\/crm\/clientes\/?$/.test(window.location.pathname);
  }

  /**
   * Começa a fila. Só aceita análise válida e só se esta aba não tiver outra fila. Em gravação real, o
   * histórico precisa aceitar a execução antes de qualquer navegação.
   *
   * @param {object} analise Resultado de analisar().
   * @param {object} [opcoes]
   * @param {string} [opcoes.modo] 'ensaio' (padrão) ou 'real'.
   * @param {Date} [opcoes.agora]
   * @returns {{ok: boolean, motivo?: string, id?: string}}
   */
  function iniciar(analise, opcoes = {}) {
    if (!analise || !analise.ok) return { ok: false, motivo: 'Os arquivos ainda não foram conferidos.' };
    const modo = opcoes.modo === 'real' ? 'real' : 'ensaio';
    const existente = lerFila();
    if (existente && !existente.encerrada) return { ok: false, motivo: 'Já existe uma importação rodando nesta aba.' };
    // Quem está na lista do CRM vai primeiro; os abertos pelo endereço guardado (clientes que quitaram) vão por último. Se a página de
    // um cliente quitado não abrir, as falhas seguidas só param o que sobrou deles, nunca quem está na lista.
    const aRegistrar = analise.itens.filter((i) => i.acao === 'registrar');
    const itens = [...aRegistrar.filter((i) => i.endereco !== 'guardado'), ...aRegistrar.filter((i) => i.endereco === 'guardado')];
    if (itens.length === 0) return { ok: false, motivo: 'Nenhum cliente para registrar.' };
    const agora = opcoes.agora || new Date();
    const id = `${agora.getTime()}-${Math.floor(Math.random() * 1e6)}`;
    if (!iniciarExecucao(id, analise.lote, modo, agora)) {
      return { ok: false, motivo: 'Não consegui gravar o histórico no navegador; nada foi feito.' };
    }
    if (analise.tabelaFonte === 'recuperada' && window.__retornosExportar?.gravarTabela) {
      const tabela = window.__retornosExportar.lerTabela();
      tabela.lotes[analise.lote] = analise.tabela;
      window.__retornosExportar.gravarTabela(tabela);
    }
    const fila = {
      versao: CONFIG_IMPORTAR.VERSAO,
      id,
      lote: analise.lote,
      modo,
      iniciadaEm: agora.toISOString(),
      listaUrl: naListaDeClientes() ? window.location.pathname : '/crm/clientes',
      parar: false,
      encerrada: false,
      motivo: '',
      falhasSeguidas: 0,
      contagens: analise.contagens,
      naoRegistrados: analise.itens.filter((i) => i.acao !== 'registrar').map((i) => ({ apelido: i.apelido, acao: i.acao, motivo: i.motivo })),
      itens: itens.map((i) => ({
        apelido: i.apelido, cnpj: i.cnpj, url: i.url, endereco: i.endereco || '', resultado: i.resultado, texto: i.texto, estado: 'pendente', tentativas: 0,
      })),
    };
    if (!gravarFila(fila)) {
      return { ok: false, motivo: 'Não consegui guardar a fila nesta aba; nada foi feito.' };
    }
    fecharPainel();
    desenharFaixa(fila);
    setTimeout(() => { avancar(); }, 0);
    return { ok: true, id };
  }

  function parar() {
    const fila = lerFila();
    if (!fila || fila.encerrada) return false;
    fila.parar = true;
    gravarFila(fila);
    desenharFaixa(fila);
    return true;
  }

  function encerrar(fila, motivo) {
    fila.encerrada = true;
    fila.motivo = motivo;
    gravarFila(fila);
    desenharFaixa(fila);
    if (motivo === 'incerto') return; // fica na página do cliente: o Isaac confere a aba Contatos
    if (naListaDeClientes()) { abrirPainelResultado(); return; }
    irPara(new URL(fila.listaUrl, window.location.origin).href);
  }

  function irPara(url) {
    let destino;
    try { destino = new URL(url, window.location.href); } catch (erro) { destino = null; }
    if (!destino || destino.origin !== window.location.origin || !destino.pathname.startsWith('/crm/')) return false;
    config.navegar(destino.href);
    return true;
  }

  function marcar(fila, item, estado, motivo) {
    item.estado = estado;
    if (motivo) item.motivo = motivo; else delete item.motivo;
    if (estado === 'falhou') fila.falhasSeguidas += 1; else if (estado !== 'pendente' && estado !== 'em_andamento') fila.falhasSeguidas = 0;
    gravarFila(fila);
  }

  function pararIncerto(fila, item) {
    marcar(fila, item, 'incerto');
    registrarEstado(fila.id, item.apelido, 'incerto');
    fila.parar = true;
    encerrar(fila, 'incerto');
  }

  /**
   * Cliente "em andamento" ao carregar a página: o Salvar já foi acionado e a página recarregou. Sem a contagem de
   * contatos de ANTES do clique (fila antiga) ou sem prova na aba Contatos, continua incerto e a fila para. Se esta
   * página não é a do cliente, abre a dele UMA vez só para conferir (nenhum clique em Salvar).
   */
  async function verificarDepoisDaRecarga(fila, item) {
    const antes = item.antes;
    const valido = antes && Number.isInteger(antes.total) && Number.isInteger(antes.marcados);
    if (!valido) { pararIncerto(fila, item); return; }
    if (cnpjAberto() !== item.cnpj) {
      if (item.verificando) { pararIncerto(fila, item); return; }
      item.verificando = true;
      if (!gravarFila(fila) || !irPara(item.url)) pararIncerto(fila, item);
      return;
    }
    if (await esperarConfirmacao(antes.total, antes.marcados, item.texto)) {
      marcar(fila, item, 'gravado');
      registrarEstado(fila.id, item.apelido, 'gravado');
      await seguir(fila);
      return;
    }
    pararIncerto(fila, item);
  }

  /** Próximo passo da fila: parar, terminar, ir à página do cliente ou processar o cliente desta página. */
  async function avancar() {
    const fila = lerFila();
    if (!fila || fila.encerrada) return;
    desenharFaixa(fila);
    if (fila.parar) { encerrar(fila, 'parada'); return; }
    if (fila.falhasSeguidas >= CONFIG_IMPORTAR.MAX_FALHAS_SEGUIDAS) { encerrar(fila, 'falhas_seguidas'); return; }
    const item = fila.itens.find((i) => i.estado === 'pendente' || i.estado === 'em_andamento');
    if (!item) { encerrar(fila, 'concluida'); return; }
    if (item.estado === 'em_andamento') {
      // A página recarregou no meio da gravação (o CRM real recarrega a página do cliente depois de Salvar). Nunca
      // repetir o clique: só se VERIFICA a aba Contatos contra a contagem guardada antes do clique.
      await verificarDepoisDaRecarga(fila, item);
      return;
    }
    if (cnpjAberto() !== item.cnpj) {
      if (item.tentativas >= CONFIG_IMPORTAR.MAX_TENTATIVAS_NAVEGACAO) {
        marcar(fila, item, 'falhou', 'pagina_nao_abriu');
        if (fila.modo === 'real') registrarEstado(fila.id, item.apelido, 'falhou', 'pagina_nao_abriu');
        await avancar();
        return;
      }
      item.tentativas += 1;
      gravarFila(fila);
      if (!irPara(item.url)) {
        marcar(fila, item, 'falhou', 'url_invalida');
        await avancar();
      }
      return;
    }
    await processar(fila, item);
  }

  /* ---------------------------------------------------------------------
   * 4. O CLIENTE DESTA PÁGINA
   * --------------------------------------------------------------------- */
  function elementoVisivel(el) {
    if (!el || !el.isConnected) return false;
    let atual = el;
    while (atual && atual.nodeType === 1) {
      if (atual.hidden || atual.getAttribute('aria-hidden') === 'true') return false;
      if (atual.style && (atual.style.display === 'none' || atual.style.visibility === 'hidden')) return false;
      try {
        const estilo = window.getComputedStyle(atual);
        if (estilo.display === 'none' || estilo.visibility === 'hidden') return false;
      } catch (erro) { /* sem estilo: segue pela estrutura */ }
      atual = atual.parentElement;
    }
    return true;
  }

  function lerFormulario(item) {
    let form = window.document.getElementById('form-contato');
    if (!form || !elementoVisivel(form)) return { pronto: false, abrir: true };
    const codigo = form.querySelector('[name="clienteCodigo"]');
    const resumo = window.document.getElementById('contato-resumo');
    const salvar = window.document.getElementById('btn-salvar-contato');
    const contatos = window.document.getElementById('content-contatos');
    const resultado = window.document.getElementById(`btn-resultado-${item.resultado}`);
    const completo = codigo && String(codigo.value || '').trim() && resumo && salvar && contatos && resultado &&
      form.contains(resumo) && form.contains(salvar) && form.contains(resultado);
    return completo ? { pronto: true, form, codigo: String(codigo.value), resumo, salvar, contatos, resultado } : { pronto: false, abrir: false };
  }

  /** Espera, por condição, o formulário nativo de contato do cliente certo. Abre o modal uma vez, se preciso. */
  async function esperarFormulario(item) {
    let abriu = false;
    const limite = Date.now() + config.esperaFormularioMs;
    for (;;) {
      if (cnpjAberto() === item.cnpj) {
        const lido = lerFormulario(item);
        if (lido.pronto) return lido;
        if (lido.abrir && !abriu) {
          const abrir = window.document.querySelector('[onclick^="openModalContato"]');
          if (abrir) { abriu = true; abrir.click(); }
        }
      }
      if (Date.now() >= limite) return null;
      await pausa(config.intervaloMs);
    }
  }

  function contatosDaAba() {
    return Array.from(window.document.querySelectorAll('#content-contatos .contato-item'));
  }

  function textoDoContato(contato) {
    return String(contato.dataset.resumo || '') + '\n' + String(contato.textContent || '');
  }

  function dataDeHoje() {
    const agora = new Date();
    const dois = (n) => String(n).padStart(2, '0');
    return `${dois(agora.getDate())}/${dois(agora.getMonth() + 1)}/${agora.getFullYear()}`;
  }

  function normalizarEspacos(texto) {
    return String(texto || '').replace(/\s+/g, ' ');
  }

  function marcados(texto) {
    const alvo = normalizarEspacos(texto);
    return contatosDaAba().filter((c) => normalizarEspacos(textoDoContato(c)).includes(alvo));
  }

  /** Contato de hoje com o mesmo texto. Contato sem data legível conta como de hoje (lado seguro: não duplica). */
  function jaTemOTextoHoje(texto) {
    const hoje = dataDeHoje();
    return marcados(texto).some((c) => {
      const data = String(c.dataset.data || '').trim();
      return !/^\d{2}\/\d{2}\/\d{4}/.test(data) || data.startsWith(hoje);
    });
  }

  async function esperarConfirmacao(totalAntes, marcadosAntes, texto) {
    const limite = Date.now() + config.esperaConfirmacaoMs;
    for (;;) {
      if (contatosDaAba().length > totalAntes && marcados(texto).length > marcadosAntes) return true;
      if (Date.now() >= limite) return false;
      await pausa(config.intervaloMs);
    }
  }

  function preencher(resumo, texto) {
    resumo.value = texto;
    resumo.dispatchEvent(new window.Event('input', { bubbles: true }));
    resumo.dispatchEvent(new window.Event('change', { bubbles: true }));
  }

  async function seguir(fila) {
    desenharFaixa(fila);
    await pausa(config.pausaEntreClientesMs);
    await avancar();
  }

  async function falhar(fila, item, motivo) {
    marcar(fila, item, 'falhou', motivo);
    if (fila.modo === 'real') registrarEstado(fila.id, item.apelido, 'falhou', motivo);
    await seguir(fila);
  }

  async function processar(fila, item) {
    const lido = await esperarFormulario(item);
    if (!lido) { await falhar(fila, item, 'formulario_nao_apareceu'); return; }

    if (jaTemOTextoHoje(item.texto)) {
      marcar(fila, item, 'ja_no_crm');
      if (fila.modo === 'real') registrarEstado(fila.id, item.apelido, 'gravado', 'ja_no_crm');
      await seguir(fila);
      return;
    }
    if (fila.modo !== 'real') {
      marcar(fila, item, 'simulado');
      registrarEstado(fila.id, item.apelido, 'simulado');
      await seguir(fila);
      return;
    }
    // Outra aba pode ter gravado este cliente depois da prévia.
    const antesDeGravar = nucleo().estadosJaGravados(lerHistorico(), fila.lote)[item.apelido];
    if (antesDeGravar) { await falhar(fila, item, 'ja_gravado_antes'); return; }

    // Estado "em andamento" na fila e "incerto" no histórico ANTES de acionar Salvar: queda ou recarga a partir daqui
    // nunca levam a uma segunda gravação. A contagem de contatos de ANTES vai junto, para provar depois da recarga.
    const totalAntes = contatosDaAba().length;
    const marcadosAntes = marcados(item.texto).length;
    item.antes = { total: totalAntes, marcados: marcadosAntes };
    item.estado = 'em_andamento';
    if (!gravarFila(fila)) { await falhar(fila, item, 'historico_nao_gravou'); return; }
    if (!registrarEstado(fila.id, item.apelido, 'incerto')) {
      marcar(fila, item, 'falhou', 'historico_nao_gravou');
      fila.parar = true;
      encerrar(fila, 'historico');
      return;
    }
    try {
      lido.resultado.click();
      preencher(lido.resumo, item.texto);
      await pausa(0);
      const atual = lerFormulario(item);
      if (cnpjAberto() !== item.cnpj || !atual.pronto || atual.form !== lido.form || atual.salvar !== lido.salvar ||
          atual.codigo !== lido.codigo || lido.salvar.disabled || lido.resumo.value !== item.texto) {
        marcar(fila, item, 'falhou', 'formulario_mudou');
        registrarEstado(fila.id, item.apelido, 'falhou', 'formulario_mudou');
        await seguir(fila);
        return;
      }
    } catch (erro) {
      marcar(fila, item, 'falhou', 'formulario_mudou');
      registrarEstado(fila.id, item.apelido, 'falhou', 'formulario_mudou');
      await seguir(fila);
      return;
    }
    try {
      lido.salvar.click();
    } catch (erro) {
      // Depois do clique o resultado é incerto: nunca repetir.
      marcar(fila, item, 'incerto');
      fila.parar = true;
      encerrar(fila, 'incerto');
      return;
    }
    if (await esperarConfirmacao(totalAntes, marcadosAntes, item.texto)) {
      marcar(fila, item, 'gravado');
      registrarEstado(fila.id, item.apelido, 'gravado');
      await seguir(fila);
      return;
    }
    marcar(fila, item, 'incerto');
    fila.parar = true;
    encerrar(fila, 'incerto');
  }

  /* ---------------------------------------------------------------------
   * 5. TELA: faixa de andamento, botão, painel e resultado
   * --------------------------------------------------------------------- */
  const IDS = { BOTAO: 'smarttable-botao-importar-retornos', PAINEL: 'smarttable-painel-importar-retornos', FAIXA: 'smarttable-faixa-importar-retornos' };
  const CORES = {
    tinta: '#16232F', texto: '#344054', apagado: '#98a2b3', borda: '#d0d5dd', fundo: '#ffffff',
    perigo: '#B42318', aviso: '#B45309', sucesso: '#067647',
  };
  let painelEl = null;

  function el(tag, props, estilo) {
    const e = window.document.createElement(tag);
    Object.assign(e, props || {});
    if (estilo) Object.assign(e.style, estilo);
    return e;
  }

  function plural(n, singular, pluralTexto) {
    return `${n} ${n === 1 ? singular : pluralTexto}`;
  }

  function removerFaixa() {
    window.document.getElementById(IDS.FAIXA)?.remove();
  }

  function textoDaFaixa(fila) {
    const feitos = fila.itens.filter((i) => ESTADOS_FINAIS.includes(i.estado)).length;
    const modo = fila.modo === 'real' ? 'gravação real' : 'ensaio';
    if (!fila.encerrada) {
      return fila.parar
        ? `Parando a importação de retornos (${modo}) depois do cliente atual…`
        : `Importando retornos (${modo}): ${feitos} de ${fila.itens.length}`;
    }
    if (fila.motivo === 'incerto') {
      return 'A importação parou: o salvamento de um cliente não foi confirmado. Confira a aba Contatos desta página antes de qualquer nova tentativa.';
    }
    if (fila.motivo === 'historico') return 'A importação parou: o navegador não deixou gravar o histórico. Nada foi salvo para este cliente.';
    return `Importação de retornos encerrada (${modo}): ${feitos} de ${fila.itens.length}.`;
  }

  function desenharFaixa(fila) {
    if (!window.document.body) return;
    removerFaixa();
    const faixa = el('div', { id: IDS.FAIXA }, {
      position: 'fixed', top: '8px', left: '50%', transform: 'translateX(-50%)', zIndex: window.__smartTableUtil?.Z_INDEX_POPUP,
      maxWidth: '92vw', display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 14px', borderRadius: '8px',
      background: fila.encerrada && fila.motivo === 'incerto' ? '#FEF3F2' : CORES.tinta,
      color: fila.encerrada && fila.motivo === 'incerto' ? CORES.perigo : '#fff',
      fontFamily: 'system-ui, -apple-system, sans-serif', fontSize: '13px', boxShadow: '0 4px 14px rgba(16,24,40,0.25)',
    });
    faixa.setAttribute('role', 'status');
    faixa.appendChild(el('span', { textContent: textoDaFaixa(fila) }));
    const botao = (rotulo, aoClicar) => {
      const b = el('button', { type: 'button', textContent: rotulo }, {
        border: '1px solid #fff', background: 'transparent', color: 'inherit', borderRadius: '6px', padding: '3px 10px',
        cursor: 'pointer', fontSize: '12px', fontWeight: '600',
      });
      b.addEventListener('click', aoClicar);
      faixa.appendChild(b);
    };
    if (!fila.encerrada) {
      if (!fila.parar) botao('Parar', () => { parar(); });
    } else {
      botao('Ver resultado', () => { irPara(new URL(fila.listaUrl, window.location.origin).href); });
      botao('Fechar', () => { limparFila(); });
    }
    window.document.body.appendChild(faixa);
  }

  function fecharPainel() {
    if (!painelEl) return;
    painelEl.remove();
    painelEl = null;
  }

  function criarPainel(titulo) {
    window.__smartTableUtil?.fecharOutrosPaineis?.('retornosImportar');
    fecharPainel();
    painelEl = el('div', { id: IDS.PAINEL }, {
      position: 'fixed', bottom: '112px', left: '16px', zIndex: window.__smartTableUtil?.Z_INDEX_POPUP,
      width: '460px', maxWidth: '92vw', maxHeight: '75vh', overflowY: 'auto', boxSizing: 'border-box',
      background: CORES.fundo, border: `1px solid ${CORES.borda}`, borderRadius: '10px', padding: '14px 16px',
      boxShadow: '0 8px 24px rgba(16,24,40,0.18)', fontFamily: 'system-ui, -apple-system, sans-serif', color: CORES.texto,
    });
    painelEl.setAttribute('role', 'dialog');
    painelEl.setAttribute('aria-label', 'Importar retornos');
    const topo = el('div', {}, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' });
    topo.appendChild(el('div', { textContent: titulo }, { fontWeight: '700', fontSize: '15px', color: CORES.tinta }));
    const fechar = el('button', { type: 'button', textContent: '✕' }, { border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '15px', color: CORES.apagado });
    fechar.setAttribute('aria-label', 'Fechar importar retornos');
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

  function lerArquivo(arquivo) {
    if (typeof arquivo.text === 'function') return arquivo.text();
    return new Promise((resolver, rejeitar) => {
      const leitor = new window.FileReader();
      leitor.onload = () => resolver(String(leitor.result));
      leitor.onerror = () => rejeitar(leitor.error);
      leitor.readAsText(arquivo);
    });
  }

  function abrirPainel() {
    const fila = lerFila();
    if (fila && fila.encerrada) { abrirPainelResultado(); return; }
    if (fila) return; // fila rodando: a faixa tem o Parar
    const corpo = criarPainel('📥 Importar retornos');
    linha(corpo, 'Escolha, de uma vez, o status_<lote>.json e os resumos da IA (um arquivo por parte). ' +
      'Se este navegador perdeu a tabela de apelidos do lote, escolha também o contatados_hoje_<lote>.json.');
    const entrada = el('input', { type: 'file', multiple: true, accept: '.json,application/json' });
    entrada.setAttribute('aria-label', 'Arquivos de retornos');
    corpo.appendChild(entrada);
    const area = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '8px' });
    corpo.appendChild(area);
    entrada.addEventListener('change', async () => {
      area.textContent = '';
      let textos;
      try {
        textos = await Promise.all(Array.from(entrada.files || []).map(lerArquivo));
      } catch (erro) {
        linha(area, 'Não consegui ler um dos arquivos.', CORES.perigo);
        return;
      }
      desenharPrevia(area, analisar(textos));
    });
  }

  function desenharPrevia(area, analise) {
    area.textContent = '';
    if (!analise.ok) {
      linha(area, 'Nada será gravado. Corrija e escolha os arquivos de novo:', CORES.perigo);
      analise.problemas.forEach((p) => linha(area, `• ${p}`, CORES.perigo));
      return;
    }
    const c = analise.contagens;
    linha(area, `Lote ${analise.lote}: ${plural(c.total, 'cliente', 'clientes')}.`);
    if (analise.tabelaFonte === 'recuperada') {
      const r = analise.recuperacao;
      linha(area, `Tabela de apelidos recuperada do arquivo de contatados: ${r.resolvidos} identificados` +
        (r.naoResolvidos ? `, ${r.naoResolvidos} não (ficam sem registro)` : '') + ` (${r.pelaCaptura} pela captura, ${r.peloDiario} pelo Diário).`, CORES.aviso);
    }
    linha(area, `A registrar: ${c.registrar} (só os que responderam).`);
    if (c.sem_retorno) linha(area, `Sem retorno, não vão ao CRM: ${c.sem_retorno}.`);
    if (c.ja_registrado) linha(area, `Já registrados antes: ${c.ja_registrado} (não serão gravados de novo).`, CORES.aviso);
    if (c.adiado) linha(area, `Ficam para a próxima execução (limite de ${nucleo().LIMITE_REGISTROS_PADRAO}): ${c.adiado}.`, CORES.aviso);
    if (c.endereco_guardado) {
      linha(area, `Fora da lista do CRM (quitaram?), abertos pelo endereço guardado na captura do contato: ${c.endereco_guardado}. ` +
        'O ensaio só mostra que a página abre e tem o formulário: não prova que ela é a do cliente certo. ' +
        'Grave 1 a 3 desses primeiro e confira a aba Contatos de cada um.', CORES.aviso);
    }
    if (c.fora_da_lista) {
      const apelidos = analise.itens.filter((i) => i.motivo === 'fora_da_lista').map((i) => i.apelido);
      linha(area, `Saíram da lista do CRM (quitaram?) e este lote não tem o endereço deles guardado, não serão registrados: ${c.fora_da_lista}. ` +
        `Registre à mão se precisar: ${apelidos.slice(0, 12).join(', ')}${apelidos.length > 12 ? ' e outros' : ''}.`, CORES.aviso);
    }
    const outrosNaoRegistrados = c.nao_registrar - c.sem_retorno - c.fora_da_lista;
    if (outrosNaoRegistrados > 0) linha(area, `Não serão registrados: ${outrosNaoRegistrados}.`, CORES.aviso);

    const caixa = el('div', {}, {
      maxHeight: '240px', overflowY: 'auto', border: `1px solid ${CORES.borda}`, borderRadius: '6px', padding: '6px 8px',
      display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px',
    });
    analise.itens.forEach((item) => {
      const bloco = el('div', {}, { borderBottom: `1px solid #eaecf0`, paddingBottom: '4px' });
      const nome = item.nome || item.apelido;
      if (item.acao === 'registrar') {
        bloco.appendChild(el('div', { textContent: `${nome} — ${ROTULO_RESULTADO[item.resultado]}${item.endereco === 'guardado' ? ' (fora da lista, endereço guardado)' : ''}` }, { fontWeight: '600', color: CORES.tinta }));
        bloco.appendChild(el('div', { textContent: item.texto }, { whiteSpace: 'pre-wrap', wordBreak: 'break-word' }));
      } else {
        bloco.appendChild(el('div', { textContent: `${nome} — não registrado` }, { fontWeight: '600', color: CORES.aviso }));
        bloco.appendChild(el('div', { textContent: nucleo().descricaoDoMotivo(item.motivo, item) }));
      }
      caixa.appendChild(bloco);
    });
    area.appendChild(caixa);

    const rotuloEnsaio = el('label', {}, { display: 'flex', gap: '6px', alignItems: 'flex-start', fontSize: '13px' });
    const ensaio = el('input', { type: 'checkbox', checked: true });
    ensaio.setAttribute('aria-label', 'Ensaio');
    rotuloEnsaio.appendChild(ensaio);
    rotuloEnsaio.appendChild(el('span', { textContent: 'Ensaio: percorre os clientes e confere o formulário, mas não grava nada no CRM.' }));
    area.appendChild(rotuloEnsaio);

    const acoes = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '8px' });
    area.appendChild(acoes);
    const desenharAcoes = () => {
      acoes.textContent = '';
      const semNada = c.registrar === 0;
      const botao = botaoDoPainel(ensaio.checked ? 'Iniciar ensaio' : `Gravar ${c.registrar} no CRM`, () => {
        if (ensaio.checked) { iniciar(analise, { modo: 'ensaio' }); return; }
        confirmarGravacaoReal(acoes, analise, desenharAcoes);
      }, true);
      botao.disabled = semNada;
      botao.style.opacity = semNada ? '0.5' : '1';
      acoes.appendChild(botao);
    };
    ensaio.addEventListener('change', desenharAcoes);
    desenharAcoes();
  }

  function confirmarGravacaoReal(acoes, analise, voltar) {
    acoes.textContent = '';
    const jaGravouAntes = lerHistorico().execucoes.some((e) => e && e.modo === 'real');
    linha(acoes, `Isto grava ${plural(analise.contagens.registrar, 'registro', 'registros')} no CRM da empresa, um por cliente, ` +
      'e o SmartTable não desfaz. Acompanhe e use Parar se algo estranho aparecer.', CORES.perigo);
    if (!jaGravouAntes) {
      linha(acoes, 'É a primeira gravação real neste navegador: antes dela, valide com a TI ou o responsável pelo CRM.', CORES.aviso);
    }
    const linhaBotoes = el('div', {}, { display: 'flex', gap: '8px' });
    linhaBotoes.appendChild(botaoDoPainel('Sim, gravar', () => { iniciar(analise, { modo: 'real' }); }, true));
    linhaBotoes.appendChild(botaoDoPainel('Cancelar', voltar, false));
    acoes.appendChild(linhaBotoes);
  }

  const ROTULO_ESTADO = {
    gravado: 'Gravados', ja_no_crm: 'Já estavam no CRM', simulado: 'Simulados (ensaio)', incerto: 'Gravação não confirmada', falhou: 'Falharam',
    pendente: 'Não executados', em_andamento: 'Não executados',
  };
  const ROTULO_MOTIVO_FINAL = {
    concluida: 'Concluída.', parada: 'Parada por você.', incerto: 'Parou: um salvamento não foi confirmado.',
    falhas_seguidas: 'Parou: três falhas seguidas.', historico: 'Parou: o histórico não pôde ser gravado.',
  };

  function abrirPainelResultado() {
    const fila = lerFila();
    if (!fila) return;
    const corpo = criarPainel('📥 Resultado da importação');
    linha(corpo, `Lote ${fila.lote} (${fila.modo === 'real' ? 'gravação real' : 'ensaio, nada foi gravado'}). ${ROTULO_MOTIVO_FINAL[fila.motivo] || ''}`,
      fila.modo === 'real' ? CORES.tinta : CORES.aviso);
    const contagem = {};
    fila.itens.forEach((i) => { const r = ROTULO_ESTADO[i.estado]; contagem[r] = (contagem[r] || 0) + 1; });
    Object.keys(contagem).forEach((rotulo) => linha(corpo, `${rotulo}: ${contagem[rotulo]}`,
      rotulo === 'Falharam' || rotulo === 'Gravação não confirmada' ? CORES.perigo : undefined));
    const problemas = fila.itens.filter((i) => i.estado === 'falhou' || i.estado === 'incerto');
    problemas.forEach((i) => linha(corpo, `• ${i.apelido}: ${i.estado === 'incerto' ? 'confira a aba Contatos do cliente' : (MOTIVOS_FALHA[i.motivo] || i.motivo || 'falhou')}${i.endereco === 'guardado' ? ' (cliente fora da lista, aberto pelo endereço guardado na captura)' : ''}`, CORES.perigo));
    if (fila.naoRegistrados.length) {
      linha(corpo, `Não registrados pelo plano (${fila.naoRegistrados.length}):`, CORES.aviso);
      const caixa = el('div', {}, { maxHeight: '160px', overflowY: 'auto', fontSize: '12px', border: `1px solid ${CORES.borda}`, borderRadius: '6px', padding: '6px 8px' });
      fila.naoRegistrados.forEach((i) => caixa.appendChild(el('div', { textContent: `${i.apelido}: ${nucleo().descricaoDoMotivo(i.motivo)}` })));
      corpo.appendChild(caixa);
    }
    const sair = botaoDoPainel('Fechar', () => { limparFila(); fecharPainel(); }, true);
    corpo.appendChild(sair);
  }

  function criarBotao() {
    if (window.document.getElementById(IDS.BOTAO)) return;
    const botao = el('button', { type: 'button', id: IDS.BOTAO, textContent: '📥 Importar retornos' }, {
      border: `1px solid ${CORES.borda}`, cursor: 'pointer', background: CORES.fundo, color: CORES.texto,
    });
    botao.addEventListener('click', () => { if (painelEl) fecharPainel(); else abrirPainel(); });
    const ancora = window.filaDebug?.ancoraToolbarLista?.() ?? null;
    if (ancora) {
      botao.className = 'pbi-btn pbi-btn-quiet';
      ancora.appendChild(botao);
    } else {
      Object.assign(botao.style, {
        position: 'fixed', bottom: '16px', left: '16px', zIndex: 999997, padding: '10px 16px', borderRadius: '8px',
        fontSize: '13px', fontFamily: 'system-ui, -apple-system, sans-serif', boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
      });
      window.document.body.appendChild(botao);
      window.__smartTableUtil?.acompanharMenuLateral?.(botao);
    }
  }

  /** Cada carregamento de página: o botão (na lista) e, se houver fila nesta aba, o próximo passo. */
  let moduloIniciado = false;
  function iniciarModulo() {
    if (moduloIniciado) return;
    moduloIniciado = true;
    if (naListaDeClientes()) criarBotao();
    podarHistorico(new Date());
    const fila = lerFila();
    if (!fila) return;
    desenharFaixa(fila);
    if (fila.encerrada) {
      if (naListaDeClientes() && fila.motivo !== 'incerto') abrirPainelResultado();
      return;
    }
    setTimeout(() => { avancar(); }, 0);
  }

  if (window.document.readyState === 'loading') window.document.addEventListener('DOMContentLoaded', iniciarModulo);
  else iniciarModulo();

  window.document.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && painelEl) fecharPainel();
  });

  window.__smartTableUtil?.registrarPainel?.('retornosImportar', fecharPainel);

  window.__retornosImportar = {
    analisar,
    iniciar,
    parar,
    avancar,
    lerFila,
    limparFila,
    lerHistorico,
    abrirPainel,
    abrirPainelResultado,
    fecharPainel,
    criarBotao,
    config,
    CONFIG_IMPORTAR,
    estaAberto: () => painelEl !== null,
  };
})();
