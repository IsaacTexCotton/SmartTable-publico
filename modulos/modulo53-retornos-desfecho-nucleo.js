/* =========================================================================
 * MÓDULO 53: RETORNOS DO WHATSAPP, NÚCLEO PURO DO DESFECHO — CRM TexCotton
 * -------------------------------------------------------------------------
 * Etapa 5 da análise de padrões da cobrança (retornos-whatsapp/docs/analise-padroes.md).
 * Sem DOM, sem localStorage, sem relógio e sem rede: recebe os dados por argumento e devolve resultado, para ser testado sem
 * navegador. A leitura das páginas, a tela e o download ficam no Módulo 54.
 *
 * O que decide aqui:
 *   1. Ler a lista de títulos pagos (`__TITULOS_PAGOS__`) e a de abertos (`__TITULOS_ABERTOS__`) de UMA página de cliente e reduzir
 *      a números: quantos títulos foram pagos em cada dia, em dias corridos e em dias úteis contados a partir do dia do contato
 *      (negativo = antes do contato). Nunca guarda número de título, valor exato nem datas absolutas por cliente.
 *   2. Montar o arquivo `desfecho_<lote>_<AAAAMMDD>.json` do lote: só apelido, dias, contagens e o quartil do valor pago (quartil
 *      DENTRO do lote lido, calculado aqui, igual ao do Python: posto mais próximo, 8 clientes com valor no mínimo).
 *
 * Fatos que sustentam a leitura (diagnóstico do Isaac, 15/12/2026, 3 clientes): `dataPagamento` vem preenchida em
 * `__TITULOS_PAGOS__` e nula em `__TITULOS_ABERTOS__`; a página só mostra pagamentos de cerca de 30 dias (HIPÓTESE). Não se sabe
 * ainda se `dataPagamento` é o dia real do pagamento ou a compensação do ERP: por isso o arquivo guarda o dia do pagamento sem
 * interpretar, e o Python trata o pagamento do MESMO dia do contato como "no dia" (nunca como efeito do contato).
 *
 * O texto de erro nunca leva CNPJ, nome nem valor: só apelidos e contagens.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__retornosDesfechoNucleoCarregado) return;
  window.__retornosDesfechoNucleoCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Retornos: Desfecho (núcleo)');

  const VERSAO_DESFECHO = 1;
  // Pagamento mais antigo ou mais novo que isto, em dias corridos do contato, é ignorado (a página mostra ~30 dias; o resto é lixo).
  const DIAS_MINIMO = -90;
  const DIAS_MAXIMO = 90;
  const MAXIMO_DIAS_DISTINTOS = 60;
  const MINIMO_PARA_QUARTIS = 8;
  const MOTIVOS = Object.freeze(['ok', 'sem_endereco', 'pagina_nao_abriu', 'sem_lista_de_pagos', 'formato_inesperado']);
  const RE_LOTE = /^[A-Za-z0-9_]{1,20}$/;
  const RE_APELIDO = /^[A-Za-z0-9_]{1,20}-[A-Za-z0-9]{1,12}$/;
  const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/;
  const RE_DATA_EXATA = /^\d{4}-\d{2}-\d{2}$/;
  const DIA_EM_MS = 86400000;

  /** 'AAAA-MM-DD' (com ou sem hora depois) -> número de dias desde 1970 (UTC, sem fuso), ou null se não é uma data de verdade. */
  function numeroDoDia(texto) {
    const m = typeof texto === 'string' ? RE_DATA.exec(texto) : null;
    if (!m) return null;
    const ano = Number(m[1]);
    const mes = Number(m[2]);
    const dia = Number(m[3]);
    const d = new Date(Date.UTC(ano, mes - 1, dia));
    if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
    return Math.round(d.getTime() / DIA_EM_MS);
  }

  function isoDoNumero(numero) {
    return new Date(numero * DIA_EM_MS).toISOString().slice(0, 10);
  }

  function ehDiaUtil(numero, ehFeriado) {
    const semana = new Date(numero * DIA_EM_MS).getUTCDay();
    if (semana === 0 || semana === 6) return false;
    let feriado = false;
    try { feriado = typeof ehFeriado === 'function' && ehFeriado(isoDoNumero(numero)) === true; } catch (erro) { /* sem calendário */ }
    return !feriado;
  }

  /**
   * Dias úteis de `de` até `ate` (sinal: positivo se `ate` é depois): quantos dias úteis há em (de, ate]. Se `ate` é antes, o
   * mesmo número negativo, contado em (ate, de]. Sábado, domingo e feriado não contam; o dia de partida nunca conta.
   *
   * @param {number} de Número do dia (de `numeroDoDia`).
   * @param {number} ate
   * @param {function(string): boolean} [ehFeriado] Recebe 'AAAA-MM-DD'.
   * @returns {number}
   */
  function diasUteisEntre(de, ate, ehFeriado) {
    if (de === ate) return 0;
    const [ini, fim, sinal] = ate > de ? [de, ate, 1] : [ate, de, -1];
    let total = 0;
    for (let dia = ini + 1; dia <= fim; dia += 1) if (ehDiaUtil(dia, ehFeriado)) total += 1;
    return sinal * total;
  }

  function valorEmCentavos(valor) {
    return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 ? Math.round(valor * 100) : null;
  }

  /**
   * Reduz UMA página de cliente a números.
   *
   * @param {object} entrada
   * @param {*} entrada.pagos `__TITULOS_PAGOS__` (undefined se a página não tem).
   * @param {*} entrada.abertos `__TITULOS_ABERTOS__`.
   * @param {string} entrada.dataContato 'AAAA-MM-DD', o dia do lote.
   * @param {function(string): boolean} [entrada.ehFeriado]
   * @returns {{leitura: string, pagamentos?: {d: number, du: number, n: number}[], ignorados?: number, titulos_abertos?: number|null,
   *   valorDepoisCentavos?: number}}
   */
  function resumirPagina({ pagos, abertos, dataContato, ehFeriado }) {
    const contato = numeroDoDia(dataContato);
    if (contato === null) throw new Error('Dia do contato inválido.');
    if (pagos === undefined) return { leitura: 'sem_lista_de_pagos' };
    if (!Array.isArray(pagos) || !pagos.every((t) => t !== null && typeof t === 'object' && !Array.isArray(t))) {
      return { leitura: 'formato_inesperado' };
    }
    const porDia = new Map();
    let ignorados = 0;
    let valorDepois = 0;
    pagos.forEach((titulo) => {
      const dia = numeroDoDia(titulo.dataPagamento);
      const d = dia === null ? null : dia - contato;
      if (d === null || d < DIAS_MINIMO || d > DIAS_MAXIMO) { ignorados += 1; return; }
      porDia.set(d, (porDia.get(d) || 0) + 1);
      if (d >= 1) valorDepois += valorEmCentavos(titulo.valorPago) || 0;
    });
    if (porDia.size > MAXIMO_DIAS_DISTINTOS) return { leitura: 'formato_inesperado' };
    const pagamentos = Array.from(porDia.keys()).sort((a, b) => a - b)
      .map((d) => ({ d, du: diasUteisEntre(contato, contato + d, ehFeriado), n: porDia.get(d) }));
    return {
      leitura: 'ok',
      pagamentos,
      ignorados,
      titulos_abertos: Array.isArray(abertos) ? abertos.length : null,
      valorDepoisCentavos: valorDepois,
    };
  }

  /** Os três cortes (25%, 50% e 75%) pelo posto mais próximo, ou null com menos de 8 valores. Igual a `quartis_do_lote` do Python. */
  function cortesDosQuartis(valores) {
    if (!Array.isArray(valores) || valores.length < MINIMO_PARA_QUARTIS) return null;
    const ordenados = valores.slice().sort((a, b) => a - b);
    const total = ordenados.length;
    return [1, 2, 3].map((k) => ordenados[Math.ceil((total * k) / 4) - 1]);
  }

  /** 1 (os menores) a 4 (os maiores); null sem valor ou sem cortes. Valor igual a um corte fica no quartil de baixo. */
  function quartilDoValor(valor, cortes) {
    if (valor === null || valor === undefined || !cortes) return null;
    return 1 + cortes.filter((corte) => valor > corte).length;
  }

  /**
   * Monta o arquivo do desfecho do lote.
   *
   * @param {object} entrada
   * @param {string} entrada.lote
   * @param {string} entrada.dataContato 'AAAA-MM-DD' (campo `data` do lote na tabela).
   * @param {string} entrada.dataLeitura 'AAAA-MM-DD' (hoje, no momento da leitura).
   * @param {{apelido: string, resumo: object}[]} entrada.leituras `resumo` = resultado de `resumirPagina`, ou `{leitura: <motivo>}`.
   * @param {function(string): boolean} [entrada.ehFeriado]
   * @returns {object}
   */
  function montarArquivo({ lote, dataContato, dataLeitura, leituras, ehFeriado }) {
    if (typeof lote !== 'string' || !RE_LOTE.test(lote)) throw new Error('Lote fora do formato.');
    const contato = numeroDoDia(dataContato);
    const leitura = numeroDoDia(dataLeitura);
    if (contato === null || leitura === null || !RE_DATA_EXATA.test(dataContato) || !RE_DATA_EXATA.test(dataLeitura)) {
      throw new Error('Data do contato ou da leitura inválida.');
    }
    if (leitura < contato) throw new Error('A leitura não pode ser antes do contato.');
    const lidos = leituras.filter((l) => l && l.resumo && l.resumo.leitura === 'ok' && l.resumo.valorDepoisCentavos > 0)
      .map((l) => l.resumo.valorDepoisCentavos);
    const cortes = cortesDosQuartis(lidos);
    const vistos = new Set();
    const clientes = leituras.map((l) => {
      if (!l || typeof l.apelido !== 'string' || !RE_APELIDO.test(l.apelido) || !l.apelido.startsWith(lote + '-')) {
        throw new Error('Apelido fora do formato ou de outro lote.');
      }
      if (vistos.has(l.apelido)) throw new Error('Apelido repetido na leitura.');
      vistos.add(l.apelido);
      const r = l.resumo || {};
      const motivo = MOTIVOS.includes(r.leitura) ? r.leitura : 'formato_inesperado';
      if (motivo !== 'ok') {
        return { apelido: l.apelido, leitura: motivo, pagamentos: null, ignorados: null, titulos_abertos: null, valor_pago_quartil: null };
      }
      return {
        apelido: l.apelido,
        leitura: 'ok',
        pagamentos: r.pagamentos,
        ignorados: r.ignorados,
        titulos_abertos: r.titulos_abertos,
        valor_pago_quartil: r.valorDepoisCentavos > 0 ? quartilDoValor(r.valorDepoisCentavos, cortes) : null,
      };
    });
    return {
      versao_desfecho: VERSAO_DESFECHO,
      lote,
      data: dataContato,
      lido_em: dataLeitura,
      lido_em_dias: leitura - contato,
      lido_em_du: diasUteisEntre(contato, leitura, ehFeriado),
      clientes,
    };
  }

  /** Contagens por motivo, só números, para a tela. */
  function contarLeituras(clientes) {
    const contagem = {};
    MOTIVOS.forEach((m) => { contagem[m] = 0; });
    (clientes || []).forEach((c) => { if (c && c.leitura in contagem) contagem[c.leitura] += 1; });
    contagem.com_pagamento_depois = (clientes || []).filter((c) => c && c.leitura === 'ok' && c.pagamentos.some((p) => p.d >= 1)).length;
    return contagem;
  }

  /** O nome do arquivo: `desfecho_<lote>_<AAAAMMDD>.json`. */
  function nomeDoArquivo(lote, dataLeitura) {
    if (!RE_LOTE.test(lote) || !RE_DATA_EXATA.test(dataLeitura)) throw new Error('Lote ou data fora do formato.');
    return `desfecho_${lote}_${dataLeitura.replace(/-/g, '')}.json`;
  }

  /**
   * Só diagnóstico (ensaio do "dia real do pagamento"): de uma lista de pagos, quantos títulos por dia, em dias atrás de `hoje` e dia
   * da semana. Devolve só datas e contagens, nunca número de título nem valor.
   *
   * @param {*} pagos
   * @param {string} hoje 'AAAA-MM-DD'
   * @returns {{diasAtras: number, diaDaSemana: string, titulos: number}[]|null} null se a lista não é lista.
   */
  function diasDosPagamentos(pagos, hoje) {
    const agora = numeroDoDia(hoje);
    if (agora === null || !Array.isArray(pagos)) return null;
    const nomes = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
    const porDia = new Map();
    pagos.forEach((t) => {
      const dia = t && typeof t === 'object' ? numeroDoDia(t.dataPagamento) : null;
      if (dia !== null) porDia.set(dia, (porDia.get(dia) || 0) + 1);
    });
    return Array.from(porDia.keys()).sort((a, b) => b - a)
      .map((dia) => ({ diasAtras: agora - dia, diaDaSemana: nomes[new Date(dia * DIA_EM_MS).getUTCDay()], titulos: porDia.get(dia) }));
  }

  window.__retornosDesfechoNucleo = {
    VERSAO_DESFECHO,
    MOTIVOS,
    MINIMO_PARA_QUARTIS,
    numeroDoDia,
    diasUteisEntre,
    resumirPagina,
    cortesDosQuartis,
    quartilDoValor,
    montarArquivo,
    contarLeituras,
    nomeDoArquivo,
    diasDosPagamentos,
  };
})();
