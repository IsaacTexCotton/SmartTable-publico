/* =========================================================================
 * MÓDULO 10: RECEBIDO NA SEMANA (Alt+D) — CRM TexCotton
 * -------------------------------------------------------------------------
 * Mostra quanto entrou na carteira do Isaac e da Bianca na semana vigente
 * (SÁBADO a SEXTA), com botão para a semana anterior.
 *
 * Depósitos: GET /api/crm/dashboard-consolidado?inicio=&fim= (já agregado por
 * usuário; uma chamada só). É dado financeiro real, não inferência.
 *
 * SÃO DOIS NÚMEROS DE ORIGEM DIFERENTE (definição do usuário):
 *   - Depósitos           -> recuperado por NEGOCIAÇÕES (seção `depositos`).
 *   - Promessas cumpridas -> recuperado por PROMESSAS (lista, não o consolidado).
 * O TOTAL RECUPERADO soma os dois (decisão do usuário). Nada na API prova que
 * os conjuntos sejam disjuntos e o endpoint não permite conferir (só traz
 * totais por usuário). Se o total parecer alto, sobreposição é o primeiro
 * suspeito; por isso as duas parcelas continuam na tela.
 *
 * PROMESSAS CUMPRIDAS: o consolidado agrupa pela PROMESSA, não pelo pagamento,
 * então a soma sai da lista GET /api/crm/promessas (a da tela /crm/promessas):
 *   - entram CUMPRIDA, PARCIAL e CUMPRIDA_PARCIAL (valor pago; nas parciais, o
 *     efetivamente pago);
 *   - o crédito é de quem CRIOU a promessa (`usuarioCriacao`, "ISAAC.03876").
 *
 * DOIS CRITÉRIOS DE SEMANA, um por painel (decisão do usuário, 02/12/2026):
 *   - ALT+D (buscarPromessasPrometidasNaSemana, v1.146.0): a semana da DATA
 *     PROMETIDA, igual ao cartão "Cumpridas" da tela Promessas. A lista pede só
 *     sábado a sexta (`dataInicio`/`dataFim` filtram a data prometida), então
 *     abre rápido. Promessa prometida antes da semana e paga nela NÃO entra.
 *   - (SEM USO desde a v1.169.0, quando o Alt+M/Carteira foi removido; buscarPromessasDaSemana ficou
 *     só como código e teste, candidato a limpeza): a semana do DIA DO PAGAMENTO
 *     estimado (abaixo). A busca vai de DIAS_RETROATIVOS antes do início da
 *     semana até DIAS_ADIANTE depois da sexta (promessa agendada para a frente
 *     e paga antes tem data prometida fora da semana). Verificação de promessa
 *     mais antiga que isso fica de fora: aumente DIAS_RETROATIVOS. Limite
 *     conhecido: verificar de novo uma parcial move o valor de semana.
 *
 * CACHE: o painel guarda a leitura completa por CACHE_MS (5 min), por semana e
 * dia de abertura; abrir de novo ou trocar de semana nesse prazo não consulta o
 * CRM. O botão "Atualizar" ignora o cache. Erro nunca é guardado.
 *
 * DATA DO PAGAMENTO (só do antigo Alt+M, removido na v1.169.0; decisão do usuário): o CRM não guarda o dia do pagamento.
 * A verificação é automática, de madrugada, no dia útil DEPOIS do pagamento
 * (diagnóstico do usuário: 95% de um só verificador, 90% entre 0h e 7h). Então
 * o pagamento é estimado como o DIA ÚTIL ANTERIOR à verificação (fim de semana
 * e feriado pulados, calendário do Módulo 1): verificada na segunda, paga na
 * sexta (semana ANTERIOR). Pagamento de sábado/domingo é estimado como sexta.
 * A data da verificação sozinha NÃO decide a semana.
 *
 * PROMESSAS FEITAS HOJE: bloco à parte com quantidade e valor PROMETIDO das
 * promessas CRIADAS hoje (`dataCriacao`), de qualquer status, no nome de quem
 * criou. No Alt+D (desde a v1.146.0) só as com data prometida na semana, porque a
 * lista vem limitada a ela. É dinheiro prometido: NÃO entra no Total recuperado.
 * O valor pode incluir juros e multa (como no CRM).
 *
 * ONDE COLAR: depois do Módulo 0 (usa semanaSabadoASexta, dataIso,
 * primeiroNomeDeUsuario e formatarMoeda de lá). Usa o calendário do Módulo 1
 * (`window.__avisoCobranca.feriados`) quando presente.
 * O Módulo 26 (meta semanal), se carregado, desenha o bloco "Meta da semana" depois do total.
 * Expõe: window.__recebidoSemana (ver o fim do arquivo).
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__recebidoSemanaCarregado) return;
  window.__recebidoSemanaCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Recebido na Semana');

  const CONFIG_RECEBIDO = {
    ENDPOINT: '/api/crm/dashboard-consolidado',
    ID_PAINEL: 'smarttable-painel-recebido',
    // Camada dos popups nossos: acima do menu dos atalhos e do cabeçalho do CRM (ver Módulo 0).
    Z_INDEX_POPUP: window.__smartTableUtil?.Z_INDEX_POPUP,
    TIMEOUT_MS: 15000,

    // Quem aparece no painel, pelo PRIMEIRO NOME (ver primeiroNomeDeUsuario no
    // Módulo 0). Minúsculas, sem acento. Quem não teve movimento aparece com
    // R$ 0,00: nunca some da tabela nem vira erro.
    PESSOAS: ['isaac', 'bianca'],

    // Cada métrica aponta para sua seção e seu campo na resposta da API.
    METRICAS: [
      {
        chave: 'depositos',
        rotulo: 'Depósitos',
        detalhe: 'recuperado por negociações',
        secao: 'depositos',
        campo: 'valor',
      },
      {
        chave: 'promessasCumpridas',
        rotulo: 'Promessas cumpridas',
        detalhe: 'recuperado por promessas prometidas na semana (como a tela Promessas)',
        // Não vem do consolidado: ver "PROMESSAS CUMPRIDAS" no cabeçalho.
        origem: 'promessasVerificadas',
      },
    ],

    // Lista de promessas do CRM (mesma da tela /crm/promessas; confirmado no CRM).
    PROMESSAS: {
      ENDPOINT: '/api/crm/promessas',
      TAMANHO_PAGINA: 1000,
      MAX_PAGINAS: 10,
      // Data prometida a partir de N dias antes do início da semana.
      DIAS_RETROATIVOS: 60,
      // ...e até N dias depois da sexta (promessa agendada pra frente e paga antes;
      // e as criadas hoje para a semana que vem).
      DIAS_ADIANTE: 90,
      // Cumprida + o efetivamente pago das parciais (definição do usuário).
      STATUS_QUE_ENTRAM: ['CUMPRIDA', 'PARCIAL', 'CUMPRIDA_PARCIAL'],
      // Detalhes lidos ao mesmo tempo (promessa que veio sem valor pago na lista).
      DETALHES_EM_PARALELO: 5,
    },

    // Quanto tempo o painel reaproveita o que já leu (abrir de novo, trocar de semana).
    CACHE_MS: 5 * 60 * 1000,
  };

  const CORES = {
    tinta: '#16232F',
    texto: '#344054',
    apagado: '#98a2b3',
    borda: '#d0d5dd',
    linha: '#eef2f6',
    destaque: '#1B6B4A',
    erro: '#B42318',
    fundo: '#ffffff',
    cartao: '#f8fafc',
  };

  // Os testes trocam `agora` para fixar o dia.
  const relogio = { agora: () => new Date() };
  let painelEl = null;
  // true = semana anterior (botão do painel); volta a false quando o Alt+D abre do zero.
  let semanaAnterior = false;

  /** @returns {object|null} */
  function util() {
    return window.__smartTableUtil ?? null;
  }

  /**
   * Busca o consolidado de um período.
   *
   * @param {string} inicioIso AAAA-MM-DD.
   * @param {string} fimIso AAAA-MM-DD.
   * @returns {Promise<object>} O objeto `data` da resposta.
   * @throws {Error} Com mensagem já legível pra tela.
   */
  async function buscarConsolidado(inicioIso, fimIso) {
    const url = `${CONFIG_RECEBIDO.ENDPOINT}?inicio=${encodeURIComponent(inicioIso)}&fim=${encodeURIComponent(fimIso)}`;
    const corpo = await buscarJson(url);
    if (!corpo?.data) throw new Error('A resposta do CRM veio sem o campo "data".');
    return corpo.data;
  }

  /**
   * GET de um endereço do CRM, com timeout, e o corpo JSON inteiro.
   * Só leitura. Erros já saem com mensagem legível pra tela.
   *
   * @param {string} url Caminho + parâmetros, mesma origem.
   * @returns {Promise<object>}
   * @throws {Error}
   */
  async function buscarJson(url) {
    // AbortController: sem timeout, backend lento deixa o painel em
    // "Carregando..." para sempre.
    // window.fetch/window.AbortController com prefixo EXPLÍCITO: identificador
    // livre resolve para o global do Node nos testes (que recusa URL relativa).
    const controle = new window.AbortController();
    const relogio = setTimeout(() => controle.abort(), CONFIG_RECEBIDO.TIMEOUT_MS);

    let resposta;
    try {
      resposta = await window.fetch(url, {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        signal: controle.signal,
      });
    } catch (erro) {
      throw new Error(
        erro.name === 'AbortError'
          ? `O CRM não respondeu em ${CONFIG_RECEBIDO.TIMEOUT_MS / 1000}s.`
          : `Não consegui falar com o CRM: ${erro.message}`
      );
    } finally {
      clearTimeout(relogio);
    }

    if (!resposta.ok) {
      throw new Error(
        resposta.status === 401 || resposta.status === 403
          ? 'O CRM recusou o acesso (sessão expirada?). Recarregue a página e entre de novo.'
          : `O CRM respondeu ${resposta.status}.`
      );
    }

    try {
      return await resposta.json();
    } catch {
      throw new Error('A resposta do CRM não veio em JSON.');
    }
  }

  /* ---------------------------------------------------------------------
   * PROMESSAS CUMPRIDAS: pelo dia estimado do pagamento, no crédito de quem criou
   * --------------------------------------------------------------------- */

  /** AAAA-MM-DD -> Date ao meio-dia (a convenção de data do projeto). */
  function dataDeIso(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0) : null;
  }

  /** Feriados (AAAA-MM-DD) do ano, do calendário do Módulo 1; sem ele, só o fim de semana é pulado. */
  function feriadosDoAno(ano) {
    try {
      const lista = window.__avisoCobranca?.feriados?.(ano);
      return Array.isArray(lista) ? lista : [];
    } catch (_) {
      return [];
    }
  }

  function ehDiaUtilIso(iso) {
    const d = dataDeIso(iso);
    if (!d || d.getDay() === 0 || d.getDay() === 6) return false;
    return !feriadosDoAno(d.getFullYear()).includes(iso);
  }

  /**
   * O dia útil imediatamente ANTERIOR a uma data (fim de semana e feriado pulados).
   * @param {string} iso AAAA-MM-DD
   * @returns {string|null}
   */
  function diaUtilAnteriorIso(iso) {
    const d = dataDeIso(iso);
    if (!d) return null;
    for (let i = 0; i < 30; i += 1) {
      d.setDate(d.getDate() - 1);
      const dia = util().dataIso(d);
      if (ehDiaUtilIso(dia)) return dia;
    }
    return null;
  }

  /**
   * O dia (estimado) em que o cliente pagou: o dia útil anterior à verificação.
   * @param {object} item Promessa da API.
   * @returns {string|null} AAAA-MM-DD, ou null sem verificação válida.
   */
  function diaDoPagamentoDaPromessa(item) {
    const verificacao = String(item?.dataVerificacao ?? '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(verificacao) ? diaUtilAnteriorIso(verificacao) : null;
  }

  /** A promessa entra na conta da semana? (status que entra + dia do pagamento estimado dentro da semana) */
  function promessaEntraNaSemana(item, semana) {
    if (!CONFIG_RECEBIDO.PROMESSAS.STATUS_QUE_ENTRAM.includes(item?.status)) return false;
    const dia = diaDoPagamentoDaPromessa(item);
    return dia !== null && dia >= semana.inicioIso && dia <= semana.fimIso;
  }

  /**
   * Critério do Alt+D desde a v1.146.0 (igual ao da tela Promessas): status que entra +
   * DATA PROMETIDA dentro da semana. Não olha a verificação nem o dia do pagamento.
   */
  function promessaPrometidaNaSemana(item, semana) {
    if (!CONFIG_RECEBIDO.PROMESSAS.STATUS_QUE_ENTRAM.includes(item?.status)) return false;
    const dia = String(item?.dataPrometida ?? '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(dia) && dia >= semana.inicioIso && dia <= semana.fimIso;
  }

  /**
   * Soma, por pessoa, o valor pago das promessas que entram na semana.
   * Função pura: separada da rede pra ser testada sem navegador.
   *
   * @param {object[]} itens Promessas da lista da API.
   * @param {{inicioIso: string, fimIso: string}} semana
   * @param {Object<string, number>} [valoresDoDetalhe] valorPago lido no detalhe (por id), pra quem veio sem valor na lista.
   * @param {(item: object, semana: object) => boolean} [criterio] Quem entra; padrão: o dia estimado do pagamento (do antigo Alt+M).
   * @returns {{porPessoa: {nome: string, valor: number, quantidade: number, presente: boolean}[], semValor: number}}
   */
  function apurarPromessas(itens, semana, valoresDoDetalhe = {}, criterio = promessaEntraNaSemana) {
    const porPessoa = CONFIG_RECEBIDO.PESSOAS.map((nome) => ({ nome, valor: 0, quantidade: 0, presente: false }));
    let semValor = 0;
    (Array.isArray(itens) ? itens : []).forEach((item) => {
      if (!criterio(item, semana)) return;
      // Crédito de quem CRIOU a promessa (decisão do usuário), não de quem verificou.
      const pessoa = porPessoa.find((p) => p.nome === util()?.primeiroNomeDeUsuario(item.usuarioCriacao));
      if (!pessoa) return;
      const bruto = typeof item.valorPago === 'number' ? item.valorPago : valoresDoDetalhe[item.id];
      pessoa.presente = true;
      pessoa.quantidade += 1;
      if (typeof bruto === 'number' && Number.isFinite(bruto)) pessoa.valor += bruto;
      else semValor += 1;
    });
    return { porPessoa, semValor };
  }

  /**
   * Promessas CRIADAS no dia (quantidade e valor prometido), por pessoa: as de qualquer
   * status e para qualquer data prometida, no nome de quem criou. Função pura.
   *
   * @param {object[]} itens Promessas da lista da API.
   * @param {string} hojeIso AAAA-MM-DD.
   * @returns {{porPessoa: {nome: string, quantidade: number, valor: number}[], semValor: number}}
   */
  function apurarPromessasFeitasNoDia(itens, hojeIso) {
    const porPessoa = CONFIG_RECEBIDO.PESSOAS.map((nome) => ({ nome, quantidade: 0, valor: 0 }));
    let semValor = 0;
    (Array.isArray(itens) ? itens : []).forEach((item) => {
      if (String(item?.dataCriacao ?? '').slice(0, 10) !== hojeIso) return;
      const pessoa = porPessoa.find((p) => p.nome === util()?.primeiroNomeDeUsuario(item.usuarioCriacao));
      if (!pessoa) return;
      pessoa.quantidade += 1;
      if (typeof item.valorPrometido === 'number' && Number.isFinite(item.valorPrometido)) pessoa.valor += item.valorPrometido;
      else semValor += 1;
    });
    return { porPessoa, semValor };
  }

  /**
   * Busca na API as promessas da janela e apura a semana.
   *
   * Serve para qualquer PERÍODO (o antigo Alt+M, removido na v1.169.0, usava para o mês): a janela vai de
   * DIAS_RETROATIVOS antes do início até DIAS_ADIANTE depois do fim.
   *
   * @param {{inicio: Date, inicioIso: string, fimIso: string}} semana
   * @param {Date} [hoje] Padrão: agora (o dia das "promessas feitas hoje").
   * @returns {Promise<{porPessoa: object[], semValor: number, feitasHoje: object}>}
   * @throws {Error} Com mensagem já legível pra tela.
   */
  async function buscarPromessasDaSemana(semana, hoje = new Date()) {
    const c = CONFIG_RECEBIDO.PROMESSAS;
    const desde = new Date(semana.inicio);
    desde.setDate(desde.getDate() - c.DIAS_RETROATIVOS);
    const desdeIso = util().dataIso(desde);
    const ate = dataDeIso(semana.fimIso);
    if (!ate) throw new Error('Período inválido para a busca de promessas.');
    ate.setDate(ate.getDate() + c.DIAS_ADIANTE);
    const ateIso = util().dataIso(ate);

    const itens = await buscarListaPromessas(desdeIso, ateIso);
    const valoresDoDetalhe = await lerValoresDoDetalhe(itens, semana, promessaEntraNaSemana);
    return {
      ...apurarPromessas(itens, semana, valoresDoDetalhe),
      feitasHoje: apurarPromessasFeitasNoDia(itens, util().dataIso(hoje)),
    };
  }

  /**
   * Busca na API as promessas PROMETIDAS na semana (critério do Alt+D desde a v1.146.0,
   * o mesmo da tela Promessas): a lista pede só sábado a sexta, sem janela larga.
   *
   * @param {{inicioIso: string, fimIso: string}} semana
   * @param {Date} [hoje] Padrão: agora (o dia das "promessas feitas hoje").
   * @returns {Promise<{porPessoa: object[], semValor: number, feitasHoje: object}>}
   * @throws {Error} Com mensagem já legível pra tela.
   */
  async function buscarPromessasPrometidasNaSemana(semana, hoje = new Date()) {
    if (!dataDeIso(semana?.inicioIso) || !dataDeIso(semana?.fimIso)) throw new Error('Período inválido para a busca de promessas.');
    const itens = await buscarListaPromessas(semana.inicioIso, semana.fimIso);
    const valoresDoDetalhe = await lerValoresDoDetalhe(itens, semana, promessaPrometidaNaSemana);
    return {
      ...apurarPromessas(itens, semana, valoresDoDetalhe, promessaPrometidaNaSemana),
      feitasHoje: apurarPromessasFeitasNoDia(itens, util().dataIso(hoje)),
    };
  }

  /**
   * Lê a lista de promessas do CRM com data prometida entre duas datas, página por página.
   *
   * @param {string} desdeIso AAAA-MM-DD.
   * @param {string} ateIso AAAA-MM-DD.
   * @returns {Promise<object[]>}
   * @throws {Error} Com mensagem já legível pra tela.
   */
  async function buscarListaPromessas(desdeIso, ateIso) {
    const c = CONFIG_RECEBIDO.PROMESSAS;
    const itens = [];
    let completo = false;
    for (let pagina = 0; pagina < c.MAX_PAGINAS && !completo; pagina += 1) {
      const url = `${c.ENDPOINT}?page=${pagina}&size=${c.TAMANHO_PAGINA}&dataInicio=${desdeIso}&dataFim=${ateIso}`;
      const corpo = await buscarJson(url);
      if (!Array.isArray(corpo?.data)) throw new Error('A lista de promessas do CRM veio em formato inesperado.');
      itens.push(...corpo.data);
      // Com totalPages na resposta, só ele decide: se a API limitasse a página
      // abaixo do pedido, "página curta" pareceria o fim e perderia páginas em silêncio.
      const brutoTotal = corpo.pagination?.totalPages;
      const totalPaginas = brutoTotal === null || brutoTotal === '' ? NaN : Number(brutoTotal);
      completo = Number.isFinite(totalPaginas)
        ? pagina + 1 >= totalPaginas
        : corpo.data.length < c.TAMANHO_PAGINA;
    }
    // Melhor recusar do que somar só parte da lista e mostrar como se fosse tudo.
    if (!completo) throw new Error(`Há promessas demais na janela (mais de ${c.MAX_PAGINAS * c.TAMANHO_PAGINA}): a soma ficaria incompleta.`);
    return itens;
  }

  /**
   * Quem entra na conta mas veio sem valor pago na lista: lê o detalhe da promessa,
   * até DETALHES_EM_PARALELO por vez. Falha num detalhe deixa a promessa sem valor
   * (ela é contada em semValor por apurarPromessas).
   *
   * @param {object[]} itens Promessas da lista.
   * @param {{inicioIso: string, fimIso: string}} semana
   * @param {(item: object, semana: object) => boolean} criterio Quem entra na conta.
   * @returns {Promise<Object<string, number>>} valorPago lido, por id.
   */
  async function lerValoresDoDetalhe(itens, semana, criterio) {
    const c = CONFIG_RECEBIDO.PROMESSAS;
    const fila = itens.filter((item) => criterio(item, semana) && typeof item.valorPago !== 'number');
    const valores = {};
    let proximo = 0;
    const trabalhador = async () => {
      while (proximo < fila.length) {
        const item = fila[proximo];
        proximo += 1;
        try {
          const detalhe = await buscarJson(`${c.ENDPOINT}/${encodeURIComponent(item.id)}`);
          if (typeof detalhe?.data?.valorPago === 'number') valores[item.id] = detalhe.data.valorPago;
        } catch (_) { /* fica sem valor e é contada em semValor */ }
      }
    };
    await Promise.all(Array.from({ length: Math.min(c.DETALHES_EM_PARALELO, fila.length) }, trabalhador));
    return valores;
  }

  /**
   * O valor de uma métrica para uma pessoa.
   *
   * Pessoa sem movimento NÃO aparece em porUsuario (confirmado no CRM).
   * Ausência é ZERO, nunca erro nem linha em branco.
   *
   * @param {object} dados O `data` da API.
   * @param {object} metrica Entrada de CONFIG_RECEBIDO.METRICAS.
   * @param {string} primeiroNome Já em minúsculas.
   * @returns {{valor: number, presente: boolean}}
   */
  function valorDaPessoa(dados, metrica, primeiroNome) {
    const u = util();
    const lista = dados?.[metrica.secao]?.porUsuario;
    if (!Array.isArray(lista)) return { valor: 0, presente: false };

    const linha = lista.find(
      (item) => u?.primeiroNomeDeUsuario(item?.usuario) === primeiroNome
    );
    if (!linha) return { valor: 0, presente: false };

    const bruto = linha[metrica.campo];
    return { valor: typeof bruto === 'number' && Number.isFinite(bruto) ? bruto : 0, presente: true };
  }

  /**
   * Monta a tabela de números (aritmética do módulo, separada do DOM).
   *
   * @param {object} dados O `data` do consolidado.
   * @param {{porPessoa: object[], semValor?: number}|{erro: string}} [promessas] A apuração de
   *   promessas (buscarPromessasPrometidasNaSemana). Com `erro`, a métrica aparece como indisponível
   *   e o total NÃO é mostrado (melhor nada do que um total que esconde parte). Ausente =
   *   sem promessas (zero por ausência), como nos testes puros.
   * @returns {{metricas: object[], pessoas: string[]}}
   */
  function montarResumo(dados, promessas) {
    const metricas = CONFIG_RECEBIDO.METRICAS.map((metrica) => {
      if (metrica.origem === 'promessasVerificadas') {
        const porPessoa = CONFIG_RECEBIDO.PESSOAS.map((nome) => {
          const achada = promessas?.porPessoa?.find((p) => p.nome === nome);
          return { nome, valor: achada?.valor ?? 0, presente: achada?.presente === true };
        });
        return {
          ...metrica,
          porPessoa,
          total: porPessoa.reduce((soma, p) => soma + p.valor, 0),
          semValor: promessas?.semValor ?? 0,
          erro: promessas?.erro ?? null,
        };
      }
      const porPessoa = CONFIG_RECEBIDO.PESSOAS.map((nome) => ({
        nome,
        ...valorDaPessoa(dados, metrica, nome),
      }));
      return {
        ...metrica,
        porPessoa,
        total: porPessoa.reduce((soma, p) => soma + p.valor, 0),
      };
    });

    // TOTAL RECUPERADO = depósitos + promessas cumpridas (decisão do usuário:
    // origens diferentes; sobreposição não é verificável, ver cabeçalho).
    const totalPorPessoa = CONFIG_RECEBIDO.PESSOAS.map((nome) => ({
      nome,
      valor: metricas.reduce(
        (soma, m) => soma + (m.porPessoa.find((p) => p.nome === nome)?.valor ?? 0),
        0
      ),
    }));

    // Promessas feitas hoje: bloco à parte, FORA do total recuperado (é valor prometido).
    const feitas = promessas?.feitasHoje?.porPessoa ?? [];
    const feitasHoje = {
      porPessoa: CONFIG_RECEBIDO.PESSOAS.map((nome) => ({
        nome,
        quantidade: feitas.find((p) => p.nome === nome)?.quantidade ?? 0,
        valor: feitas.find((p) => p.nome === nome)?.valor ?? 0,
      })),
      semValor: promessas?.feitasHoje?.semValor ?? 0,
      erro: promessas?.erro ?? null,
    };
    feitasHoje.totalQuantidade = feitasHoje.porPessoa.reduce((t, p) => t + p.quantidade, 0);
    feitasHoje.totalValor = feitasHoje.porPessoa.reduce((t, p) => t + p.valor, 0);

    return {
      metricas,
      feitasHoje,
      pessoas: CONFIG_RECEBIDO.PESSOAS,
      totalPorPessoa,
      totalGeral: totalPorPessoa.reduce((soma, p) => soma + p.valor, 0),
      // Uma métrica sem leitura: o total ficaria parcial sem dizer, então a tela não o mostra.
      totalIndisponivel: metricas.some((m) => m.erro),
    };
  }

  /* ---------------------------------------------------------------------
   * DESENHO
   * --------------------------------------------------------------------- */

  const criarDiv = (texto, estilo) => window.__smartTableUtil.criarDiv(texto, estilo); // Módulo 0

  function fecharPainel() {
    if (!painelEl) return;
    painelEl.remove();
    painelEl = null;
  }

  const textoPeriodo = (semana) =>
    `${semana.inicio.toLocaleDateString('pt-BR')} (sáb) a ${semana.fim.toLocaleDateString('pt-BR')} (sex)`;

  /** Mostra, na outra ponta da linha do período, a hora em que os números foram lidos do CRM (a original, se vieram do cache). */
  function marcarHoraDaLeitura(quando) {
    const atualizado = painelEl?.querySelector('[data-papel="atualizado"]');
    if (!atualizado) return;
    const hora = new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    atualizado.textContent = `atualizado às ${hora}`;
  }

  /** @returns {HTMLElement} O corpo, que é trocado quando os dados chegam. */
  function criarEsqueleto(semana, anterior = false) {
    painelEl = document.createElement('div');
    painelEl.id = CONFIG_RECEBIDO.ID_PAINEL;
    Object.assign(painelEl.style, {
      position: 'fixed',
      bottom: '112px',
      left: '16px',
      background: CORES.fundo,
      border: `1px solid ${CORES.borda}`,
      borderRadius: '10px',
      padding: '14px 16px',
      boxShadow: '0 4px 18px rgba(0,0,0,0.18)',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      zIndex: CONFIG_RECEBIDO.Z_INDEX_POPUP,
      width: '460px',
      maxWidth: '92vw',
      maxHeight: '70vh',
      overflowY: 'auto',
    });

    const cabecalho = criarDiv('', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' });
    const titulo = criarDiv(anterior ? 'Entrou na semana anterior' : 'Entrou na semana', {
      color: CORES.tinta, fontWeight: '700', fontSize: '14px',
    });
    cabecalho.appendChild(titulo);
    const alternar = document.createElement('button');
    alternar.type = 'button';
    alternar.dataset.papel = 'alternar-semana';
    alternar.textContent = anterior ? 'semana atual ▶' : '◀ semana anterior';
    alternar.setAttribute('aria-label', anterior ? 'Voltar para a semana atual' : 'Ver a semana anterior');
    Object.assign(alternar.style, {
      border: `1px solid ${CORES.borda}`, background: CORES.fundo, color: CORES.texto, borderRadius: '6px',
      padding: '3px 8px', fontSize: '12px', cursor: 'pointer', whiteSpace: 'nowrap',
    });
    alternar.addEventListener('click', () => { semanaAnterior = !anterior; abrirPainel(); });

    const atualizar = document.createElement('button');
    atualizar.type = 'button';
    atualizar.dataset.papel = 'atualizar';
    atualizar.textContent = '↻ Atualizar';
    atualizar.setAttribute('aria-label', 'Atualizar os números, consultando o CRM de novo');
    Object.assign(atualizar.style, {
      border: `1px solid ${CORES.borda}`, background: CORES.fundo, color: CORES.texto, borderRadius: '6px',
      padding: '3px 8px', fontSize: '12px', cursor: 'pointer', whiteSpace: 'nowrap',
    });
    // Mantém a semana que está na tela e ignora o que já foi lido.
    atualizar.addEventListener('click', () => { semanaAnterior = anterior; abrirPainel({ forcar: true }); });

    const botoes = criarDiv('', { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' });
    botoes.appendChild(atualizar);
    botoes.appendChild(alternar);
    cabecalho.appendChild(botoes);
    painelEl.appendChild(cabecalho);

    // Período à esquerda e "atualizado às" na outra ponta (quebra de linha se faltar espaço).
    const periodo = criarDiv('', {
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', columnGap: '12px',
      color: CORES.apagado, fontSize: '11.5px', marginTop: '2px', paddingBottom: '8px', borderBottom: `1px solid ${CORES.linha}`,
    });
    periodo.dataset.papel = 'periodo';
    periodo.appendChild(criarDiv(textoPeriodo(semana), {}));
    const atualizado = criarDiv('', {});
    atualizado.dataset.papel = 'atualizado';
    periodo.appendChild(atualizado);
    painelEl.appendChild(periodo);

    const corpo = criarDiv('', { paddingTop: '4px' });
    corpo.dataset.papel = 'corpo';
    painelEl.appendChild(corpo);

    const dica = criarDiv('Alt+D ou Esc pra fechar', {
      marginTop: '8px', paddingTop: '8px', borderTop: `1px solid ${CORES.linha}`,
      color: CORES.apagado, fontSize: '11px', textAlign: 'center',
    });
    painelEl.appendChild(dica);

    document.body.appendChild(painelEl);
    // Fora do menu lateral do CRM, e acompanhando quando ele recolhe.
    window.__smartTableUtil?.acompanharMenuLateral?.(painelEl);
    return corpo;
  }

  /* Números em system-ui com algarismos tabulares: alinham em coluna sem o ar de terminal. */
  const NUMERO = { fontVariantNumeric: 'tabular-nums' };
  const moedaDe = (valor) => util()?.formatarMoeda(valor) ?? String(valor);
  const nomeDe = (nome) => nome.charAt(0).toUpperCase() + nome.slice(1);

  /**
   * A tabela pessoa × métrica (depósitos, promessas cumpridas, total) e a linha "Os dois".
   * Cada célula leva `data-pessoa` e `data-coluna`. Cinza = a pessoa não teve movimento
   * (zero por ausência); métrica com leitura falha mostra "indisponível", nunca zero.
   *
   * @param {object} resumo Saída de montarResumo().
   * @returns {HTMLElement}
   */
  function criarTabela(resumo) {
    const colunas = resumo.metricas;
    const grade = criarDiv('', {
      display: 'grid',
      gridTemplateColumns: `minmax(48px, auto) repeat(${colunas.length + 1}, minmax(0, 1fr))`,
      alignItems: 'baseline', marginTop: '12px',
    });
    grade.dataset.papel = 'tabela';

    const celula = (pessoa, coluna, texto, estilo = {}) => {
      const el = criarDiv(texto, { textAlign: 'right', padding: '4px 0 4px 8px', ...NUMERO, ...estilo });
      el.dataset.pessoa = pessoa;
      el.dataset.coluna = coluna;
      grade.appendChild(el);
      return el;
    };
    const rotulo = (pessoa, texto, estilo = {}) => {
      const el = criarDiv(texto, { padding: '4px 0', color: CORES.texto, ...estilo });
      el.dataset.pessoa = pessoa;
      grade.appendChild(el);
    };
    const indisponivel = { color: CORES.erro, fontSize: '11.5px' };
    const cabecalho = { color: CORES.texto, fontSize: '11.5px', fontWeight: '600', paddingBottom: '2px' };

    // Cabeçalho: o `title` de cada coluna explica de onde vem o número.
    grade.appendChild(criarDiv('', {}));
    colunas.forEach((m) => { celula('cabecalho', m.chave, m.rotulo, cabecalho).title = m.detalhe; });
    celula('cabecalho', 'total', 'Total', cabecalho);

    resumo.pessoas.forEach((nome) => {
      rotulo(nome, nomeDe(nome));
      colunas.forEach((m) => {
        if (m.erro) { celula(nome, m.chave, 'indisponível', indisponivel); return; }
        const p = m.porPessoa.find((x) => x.nome === nome);
        celula(nome, m.chave, moedaDe(p?.valor ?? 0), { color: p?.presente ? CORES.texto : CORES.apagado });
      });
      if (resumo.totalIndisponivel) { celula(nome, 'total', 'indisponível', indisponivel); return; }
      const t = resumo.totalPorPessoa.find((x) => x.nome === nome);
      celula(nome, 'total', moedaDe(t?.valor ?? 0), { color: CORES.texto, fontWeight: '600' });
    });

    // "Os dois": separado por um filete e com o peso do título.
    const filete = { borderTop: `1px solid ${CORES.linha}`, marginTop: '4px', paddingTop: '6px' };
    rotulo('osDois', 'Os dois', { color: CORES.tinta, fontWeight: '700', ...filete });
    colunas.forEach((m) => {
      if (m.erro) { celula('osDois', m.chave, 'indisponível', { ...indisponivel, ...filete }); return; }
      celula('osDois', m.chave, moedaDe(m.total), { color: CORES.tinta, fontWeight: '700', ...filete });
    });
    if (resumo.totalIndisponivel) celula('osDois', 'total', 'indisponível', { ...indisponivel, ...filete });
    else celula('osDois', 'total', moedaDe(resumo.totalGeral), { color: CORES.destaque, fontWeight: '700', ...filete });
    return grade;
  }

  /**
   * Legenda e avisos abaixo da tabela: de onde vem cada coluna, o que o cinza quer dizer
   * e as leituras que falharam ou vieram sem valor.
   *
   * @param {object} resumo Saída de montarResumo().
   * @returns {HTMLElement}
   */
  function criarNotasDaTabela(resumo) {
    const notas = criarDiv('', { marginTop: '6px' });
    notas.dataset.papel = 'notas-tabela';
    const algumCinza = resumo.metricas.some((m) => !m.erro && m.porPessoa.some((p) => !p.presente));
    const origem = resumo.metricas.map((m) => `${m.rotulo}: ${m.detalhe}.`).join(' ');
    notas.appendChild(criarDiv(`${algumCinza ? 'Cinza: sem movimento. ' : ''}${origem}`, {
      color: CORES.apagado, fontSize: '11px', lineHeight: '1.45',
    }));
    resumo.metricas.forEach((m) => {
      // Falha na leitura desta métrica: diz aqui, sem números (um zero pareceria "não entrou nada").
      if (m.erro) {
        notas.appendChild(criarDiv(m.erro, { color: CORES.erro, fontSize: '12px', lineHeight: '1.5', paddingTop: '4px' }));
      } else if (m.semValor > 0) {
        notas.appendChild(criarDiv(
          `${m.semValor} promessa(s) verificada(s) sem valor pago lido: o total pode estar baixo.`,
          { color: CORES.erro, fontSize: '11px', paddingTop: '4px' }
        ));
      }
    });
    return notas;
  }

  /**
   * O TOTAL RECUPERADO em destaque: depósitos + promessas cumpridas, os dois juntos.
   * Com qualquer leitura falha, o total NÃO aparece (melhor nada do que um número parcial).
   *
   * @param {object} resumo Saída de montarResumo().
   * @returns {HTMLElement}
   */
  function criarBlocoTotal(resumo) {
    const bloco = criarDiv('', {});
    bloco.dataset.papel = 'total';
    bloco.appendChild(criarDiv('Total recuperado, os dois', { color: CORES.tinta, fontWeight: '700', fontSize: '13px' }));

    if (resumo.totalIndisponivel) {
      bloco.appendChild(criarDiv('Indisponível: uma das leituras falhou (veja abaixo).', { color: CORES.erro, fontSize: '12px', padding: '3px 0' }));
      return bloco;
    }
    const valor = criarDiv(moedaDe(resumo.totalGeral), {
      ...NUMERO, color: CORES.destaque, fontWeight: '700', fontSize: '28px', lineHeight: '1.15', margin: '2px 0',
    });
    valor.dataset.papel = 'total-valor';
    bloco.appendChild(valor);
    // A composição fica escrita na tela.
    bloco.appendChild(criarDiv('depósitos + promessas cumpridas', { color: CORES.apagado, fontSize: '11.5px' }));
    return bloco;
  }

  const textoPromessas = (n) => `${n} ${n === 1 ? 'promessa' : 'promessas'}`;

  /**
   * A nota "Prometido hoje": quantidade e valor prometido das criadas hoje. Fica por último,
   * mais discreta que o resto, e NÃO entra no total (é dinheiro prometido, não recuperado).
   *
   * @param {object} feitas Saída de montarResumo().feitasHoje.
   * @returns {HTMLElement}
   */
  function criarBlocoFeitasHoje(feitas) {
    const bloco = criarDiv('', { marginTop: '12px', paddingTop: '10px', borderTop: `1px dashed ${CORES.borda}` });
    bloco.dataset.papel = 'feitas-hoje';
    bloco.appendChild(criarDiv('Prometido hoje', { color: CORES.texto, fontWeight: '600', fontSize: '12px' }));
    bloco.appendChild(criarDiv('criadas hoje com data prometida até sexta, pelo valor prometido (não é dinheiro que entrou)', {
      color: CORES.apagado, fontSize: '11px', marginBottom: '4px',
    }));
    if (feitas.erro) {
      bloco.appendChild(criarDiv(feitas.erro, { color: CORES.erro, fontSize: '12px', lineHeight: '1.5', padding: '3px 0' }));
      return bloco;
    }
    const linha = criarDiv('', { display: 'flex', flexWrap: 'wrap', columnGap: '16px', rowGap: '2px', fontSize: '12px', ...NUMERO });
    const item = (nome, quantidade, valor) => {
      const el = criarDiv('', { color: CORES.texto });
      el.appendChild(criarDiv(nome, { display: 'inline', fontWeight: '600', color: CORES.tinta }));
      el.appendChild(criarDiv(` ${textoPromessas(quantidade)}, ${moedaDe(valor)}`, { display: 'inline' }));
      linha.appendChild(el);
    };
    feitas.porPessoa.forEach((p) => item(nomeDe(p.nome), p.quantidade, p.valor));
    item('Os dois', feitas.totalQuantidade, feitas.totalValor);
    bloco.appendChild(linha);
    if (feitas.semValor > 0) {
      bloco.appendChild(criarDiv(`${feitas.semValor} promessa(s) sem valor prometido lido: o valor pode estar baixo.`, { color: CORES.erro, fontSize: '11px', marginTop: '4px' }));
    }
    return bloco;
  }

  /** @param {HTMLElement} corpo @param {object} resumo */
  function desenharResumo(corpo, resumo, { semanaAnterior: anterior = false, semana = null, hojeIso = null } = {}) {
    corpo.textContent = '';

    // Topo: o total e, junto dele, a meta (é a mesma pergunta: quanto entrou e quanto falta).
    const topo = criarDiv('', {
      background: CORES.cartao, border: `1px solid ${CORES.linha}`, borderRadius: '8px', padding: '10px 12px', marginTop: '8px',
    });
    topo.dataset.papel = 'resumo-topo';
    topo.appendChild(criarBlocoTotal(resumo));
    // Meta da semana (Módulo 26, opcional): só na semana ATUAL, contra o mesmo total.
    if (!anterior && semana && window.__metaSemanal?.criarBloco) {
      try {
        topo.appendChild(window.__metaSemanal.criarBloco({
          resumo, semana, hojeIso: hojeIso ?? util().dataIso(relogio.agora()), ehDiaUtilIso,
        }));
      } catch (erro) {
        // A meta nunca derruba o painel de recebimentos.
        console.warn('[Recebido na semana] Meta semanal:', erro?.name);
      }
    }
    corpo.appendChild(topo);

    corpo.appendChild(criarTabela(resumo));
    corpo.appendChild(criarNotasDaTabela(resumo));
    // "Prometido hoje" é do dia de hoje: não faz sentido na semana anterior.
    if (!anterior) corpo.appendChild(criarBlocoFeitasHoje(resumo.feitasHoje));
  }

  // O que já foi lido, por semana e dia de abertura (a virada do dia troca a chave). Só leituras
  // completas entram: erro nunca fica guardado. É só do painel.
  const cacheLeituras = new Map();

  function leituraEmCache(chave) {
    const guardada = cacheLeituras.get(chave);
    if (!guardada) return null;
    if (relogio.agora().getTime() - guardada.quando >= CONFIG_RECEBIDO.CACHE_MS) {
      cacheLeituras.delete(chave);
      return null;
    }
    return guardada;
  }

  /**
   * @param {number} quando Hora em que a leitura COMEÇOU (é a hora que o painel mostra).
   *   Uma leitura mais velha que a já guardada (resposta lenta que chega depois de um Atualizar) não sobrescreve.
   */
  function guardarLeitura(chave, quando, dados, promessas) {
    const agora = relogio.agora().getTime();
    cacheLeituras.forEach((v, k) => { if (agora - v.quando >= CONFIG_RECEBIDO.CACHE_MS) cacheLeituras.delete(k); });
    if ((cacheLeituras.get(chave)?.quando ?? -Infinity) >= quando) return;
    cacheLeituras.set(chave, { quando, dados, promessas });
  }

  /**
   * @param {{forcar?: boolean}} [opcoes] `forcar` ignora o que já foi lido (botão Atualizar).
   */
  async function abrirPainel({ forcar = false } = {}) {
    window.__smartTableUtil?.fecharOutrosPaineis?.('recebidoSemana');

    const u = util();
    if (!u || typeof u.semanaSabadoASexta !== 'function') {
      painelEl = criarDiv('O Módulo 0 não carregou — não dá pra calcular a semana.', {
        position: 'fixed', bottom: '112px', left: '16px', background: CORES.fundo,
        border: `1px solid ${CORES.borda}`, borderRadius: '10px', padding: '14px 16px',
        color: CORES.erro, fontSize: '13px', zIndex: CONFIG_RECEBIDO.Z_INDEX_POPUP,
        fontFamily: 'system-ui, sans-serif',
      });
      painelEl.id = CONFIG_RECEBIDO.ID_PAINEL;
      document.body.appendChild(painelEl);
      window.__smartTableUtil?.acompanharMenuLateral?.(painelEl);
      return;
    }

    const anterior = semanaAnterior;
    // O "hoje" é o da abertura, o mesmo da semana: uma resposta que chega depois da meia-noite não troca o dia.
    const agora = relogio.agora();
    const hojeIso = u.dataIso(agora);
    // Semana anterior: a semana que contém o mesmo dia da semana passada.
    const referencia = new Date(agora);
    if (anterior) referencia.setDate(referencia.getDate() - 7);
    const semana = u.semanaSabadoASexta(referencia);
    // Trocar de semana pelo botão refaz o painel (o de antes sai sem devolver nada a ninguém).
    if (painelEl) { painelEl.remove(); painelEl = null; }
    const corpo = criarEsqueleto(semana, anterior);

    // Já lido há pouco (e sem pedido de atualizar): desenha na hora, sem consultar o CRM.
    const chave = `${semana.inicioIso}|${hojeIso}`;
    const guardada = forcar ? null : leituraEmCache(chave);
    if (guardada) {
      desenharResumo(corpo, montarResumo(guardada.dados, guardada.promessas), { semanaAnterior: anterior, semana, hojeIso });
      marcarHoraDaLeitura(guardada.quando);
      return;
    }
    corpo.appendChild(criarDiv('Consultando o CRM...', { color: CORES.apagado, padding: '6px 0' }));

    // Enquanto lê, o Atualizar fica parado: cada clique dispararia uma leitura completa.
    const botaoAtualizar = painelEl.querySelector('[data-papel="atualizar"]');
    const travarAtualizar = (travado) => {
      if (!botaoAtualizar) return;
      botaoAtualizar.disabled = travado;
      botaoAtualizar.style.opacity = travado ? '0.55' : '1';
      botaoAtualizar.style.cursor = travado ? 'default' : 'pointer';
    };
    travarAtualizar(true);

    try {
      // As duas leituras andam juntas; se só a das promessas falhar, os depósitos
      // aparecem e as promessas mostram o erro (nunca um zero no lugar).
      const [rDados, rPromessas] = await Promise.allSettled([
        buscarConsolidado(semana.inicioIso, semana.fimIso),
        buscarPromessasPrometidasNaSemana(semana, agora),
      ]);
      // Só a leitura completa fica guardada, mesmo que o painel tenha sido fechado enquanto vinha.
      if (rDados.status === 'fulfilled' && rPromessas.status === 'fulfilled') {
        guardarLeitura(chave, agora.getTime(), rDados.value, rPromessas.value);
      } else if (forcar && (cacheLeituras.get(chave)?.quando ?? -Infinity) <= agora.getTime()) {
        // Pediu para atualizar e não deu: o que estava guardado deixa de valer, para não reaparecer como se fosse novo.
        // (Uma leitura mais nova, de outro Atualizar, que terminou antes desta falha, fica.)
        cacheLeituras.delete(chave);
      }
      // O painel pode ter sido fechado enquanto a resposta vinha.
      if (!painelEl || !corpo.isConnected) return;
      if (rDados.status === 'rejected') throw rDados.reason;
      let promessas;
      if (rPromessas.status === 'fulfilled') {
        promessas = rPromessas.value;
      } else {
        console.warn('[Recebido na semana] Promessas:', rPromessas.reason?.message);
        promessas = { erro: `Não consegui ler as promessas: ${rPromessas.reason?.message ?? 'erro desconhecido'}` };
      }
      desenharResumo(corpo, montarResumo(rDados.value, promessas), { semanaAnterior: anterior, semana, hojeIso });
      if (!promessas.erro) marcarHoraDaLeitura(agora.getTime());
    } catch (erro) {
      if (!painelEl || !corpo.isConnected) return;
      corpo.textContent = '';
      corpo.appendChild(criarDiv(erro.message, { color: CORES.erro, lineHeight: '1.5', padding: '6px 0' }));
      corpo.appendChild(criarDiv('Clique em Atualizar pra tentar outra vez.', { color: CORES.apagado, fontSize: '11px' }));
      console.warn('[Recebido na semana]', erro);
    } finally {
      travarAtualizar(false);
    }
  }

  /** Abre se fechado, fecha se aberto. É o que o Alt+D chama. */
  function alternarPainel() {
    if (painelEl) {
      fecharPainel();
      return;
    }
    semanaAnterior = false;
    abrirPainel();
  }

  // Registrado uma vez na carga: um listener por abertura vazaria a cada Alt+D.
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && painelEl) fecharPainel();
  });

  window.__smartTableUtil?.registrarPainel?.('recebidoSemana', fecharPainel);

  window.__recebidoSemana = {
    alternarPainel,
    abrirPainel,
    fecharPainel,
    estaAberto: () => painelEl !== null,
    // Esquece o que o painel já leu (os testes com relógio fixo conferem a URL pedida).
    limparCache: () => cacheLeituras.clear(),
    buscarConsolidado,
    buscarPromessasDaSemana,
    buscarPromessasPrometidasNaSemana,
    apurarPromessas,
    apurarPromessasFeitasNoDia,
    promessaEntraNaSemana,
    promessaPrometidaNaSemana,
    diaUtilAnteriorIso,
    ehDiaUtilIso,
    diaDoPagamentoDaPromessa,
    montarResumo,
    valorDaPessoa,
    CONFIG_RECEBIDO,
    relogio,
  };
})();
