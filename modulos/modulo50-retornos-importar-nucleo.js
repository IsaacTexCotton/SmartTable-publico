/* =========================================================================
 * MÓDULO 50: RETORNOS DO WHATSAPP, NÚCLEO PURO DA IMPORTAÇÃO — CRM TexCotton
 * -------------------------------------------------------------------------
 * Etapa 5 do projeto de retornos do WhatsApp (retornos-whatsapp/docs/importacao.md).
 * Sem DOM, sem localStorage, sem relógio e sem rede: tudo recebe os dados por
 * argumento e devolve resultado, para ser testado sem navegador. A gravação no
 * CRM, a tela e a fila ficam no Módulo 51.
 *
 * O que decide aqui:
 *   1. Ler e conferir os arquivos (versão do formato, lote, apelidos): as mesmas
 *      regras do núcleo Python (validar_status / validar_resumos). Qualquer falha
 *      bloqueia tudo e diz o motivo, sem repetir dado de cliente.
 *   2. Montar o PLANO: para cada apelido da tabela, o que será gravado (texto e
 *      resultado do CRM) ou por que NÃO será gravado. O resumo da IA entra como
 *      veio (com os marcadores [TELEFONE] etc.): restaurar marcadores é melhoria
 *      futura, fora do MVP.
 *   3. Recuperar a tabela apelido -> CNPJ de um contatados_hoje_<lote>.json
 *      (design, item 9): casa cada linha com as capturas do Módulo 49 (número +
 *      segundo do contato) e, sem captura, com o Diário (CNPJ + minuto) só se
 *      houver um único cliente possível.
 *
 * O texto de erro nunca leva telefone, CNPJ, nome nem texto de conversa: só
 * apelidos (que não identificam ninguém fora da tabela) e contagens.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__retornosImportarNucleoCarregado) return;
  window.__retornosImportarNucleoCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Retornos: Importar (núcleo)');

  const VERSAO_FORMATO = 1;
  const STATUS_COLETA = Object.freeze(['com_retorno', 'sem_retorno', 'numero_nao_encontrado', 'erro_leitura', 'sem_envio_detectado']);
  // Limite do campo de observação do CRM (Módulos 2 e 37 usam o mesmo).
  const LIMITE_CRM = 250;
  const LIMITE_REGISTROS_PADRAO = 250;
  const TAMANHO_MAXIMO_ARQUIVO = 5000000;
  // O texto gravado começa com o dia do contato (dia do lote) em dia/mês: "10/12: <resumo>" (v1.163.0).
  const RESULTADO_RETORNOU = 'REGISTRO';
  const RE_LOTE = /^[A-Za-z0-9_]{1,20}$/;
  // Mesmo formato do código do grupo do Módulo 48 (endereço da página do cliente).
  const RE_GRUPO = /^[A-Za-z0-9_-]{1,40}$/;
  const RE_SUFIXO_APELIDO = /^[A-Za-z0-9]{1,12}$/;
  const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
  const RE_DATA_HORA = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
  // Caractere invisível ou de controle no texto da IA: recusado (nada de texto escondido no CRM).
  const RE_INVISIVEL = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/u;

  function ehObjeto(valor) {
    return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
  }

  function apelidoPertence(apelido, lote) {
    return typeof apelido === 'string' && typeof lote === 'string' && apelido.startsWith(lote + '-') &&
      RE_SUFIXO_APELIDO.test(apelido.slice(lote.length + 1));
  }

  function apelidoLegivel(apelido) {
    return typeof apelido === 'string' && /^[A-Za-z0-9_]{1,20}-[A-Za-z0-9]{1,12}$/.test(apelido);
  }

  function mostrarApelidos(lista) {
    const legiveis = lista.filter(apelidoLegivel);
    const mostrados = legiveis.slice(0, 10).join(', ');
    return (mostrados || 'formato inválido') + (legiveis.length > 10 ? ' e outros' : '');
  }

  /* ---------------------------------------------------------------------
   * 1. LEITURA E CONFERÊNCIA DOS ARQUIVOS
   * --------------------------------------------------------------------- */
  /**
   * Texto -> objeto JSON. Aceita BOM. Recusa arquivo grande demais ou que não seja um objeto.
   *
   * @param {string} texto
   * @returns {{ok: boolean, dados?: object, motivo?: string}}
   */
  function lerJson(texto) {
    if (typeof texto !== 'string') return { ok: false, motivo: 'O arquivo não pôde ser lido como texto.' };
    if (texto.length > TAMANHO_MAXIMO_ARQUIVO) return { ok: false, motivo: 'O arquivo é grande demais para ser um arquivo de retornos.' };
    let dados;
    try {
      dados = JSON.parse(texto.charCodeAt(0) === 0xFEFF ? texto.slice(1) : texto);
    } catch (erro) {
      return { ok: false, motivo: 'O arquivo não é um JSON válido (confira se foi copiado inteiro).' };
    }
    if (!ehObjeto(dados)) return { ok: false, motivo: 'O arquivo precisa conter um objeto JSON no topo.' };
    return { ok: true, dados };
  }

  /** Confere `versao_formato`. Devolve a mensagem do problema ou ''. */
  function problemaDeVersao(dados) {
    if (!ehObjeto(dados)) return 'O arquivo precisa conter um objeto JSON no topo.';
    if (!('versao_formato' in dados)) return 'O arquivo não informa a versão do formato (versao_formato).';
    const versao = dados.versao_formato;
    if (!Number.isInteger(versao) || versao !== VERSAO_FORMATO) {
      return `O arquivo é da versão ${Number.isInteger(versao) ? versao : 'desconhecida'} do formato; este importador lê a versão ${VERSAO_FORMATO}. ` +
        'Gere o arquivo de novo com a mesma versão do programa.';
    }
    return '';
  }

  /**
   * Compara a lista de apelidos de um arquivo com a esperada: repetido, faltando e a mais são problemas.
   * `esperados` null = só confere repetição.
   */
  function conferirApelidos(apelidos, esperados, problemas, contexto) {
    const contagem = new Map();
    apelidos.forEach((a) => contagem.set(a, (contagem.get(a) || 0) + 1));
    const repetidos = [...contagem.keys()].filter((a) => contagem.get(a) > 1 && typeof a === 'string');
    if (repetidos.length) problemas.push(`${contexto}: apelido repetido (${mostrarApelidos(repetidos)}).`);
    if (!esperados) return;
    const presentes = new Set(apelidos);
    const esperadosSet = new Set(esperados);
    const faltam = esperados.filter((a) => !presentes.has(a));
    const sobram = [...presentes].filter((a) => !esperadosSet.has(a));
    if (faltam.length) problemas.push(`${contexto}: falta(m) ${faltam.length} apelido(s): ${mostrarApelidos(faltam)}.`);
    if (sobram.length) problemas.push(`${contexto}: ${sobram.length} apelido(s) que não são deste lote ou não foram exportados (${mostrarApelidos(sobram)}).`);
  }

  /**
   * `status_<lote>.json` (design 6.5) -> status de cada apelido.
   *
   * @param {*} dados
   * @param {string} lote Lote esperado (o da tabela).
   * @param {string[]|null} apelidosEsperados Apelidos da tabela; null só confere repetição.
   * @returns {{ok: boolean, problemas: string[], porApelido: Object<string,string>, ordem: string[]}}
   */
  function validarStatus(dados, lote, apelidosEsperados) {
    const problemas = [];
    const porApelido = Object.create(null);
    const ordem = [];
    const versao = problemaDeVersao(dados);
    if (versao) return { ok: false, problemas: [versao], porApelido, ordem };
    if (dados.lote !== lote) problemas.push('O arquivo de status é de outro lote.');
    if (!Array.isArray(dados.clientes)) {
      problemas.push('O campo clientes do status precisa ser uma lista.');
    } else {
      const apelidos = [];
      dados.clientes.forEach((item, indice) => {
        if (!ehObjeto(item)) { problemas.push(`Status: o cliente ${indice + 1} não é um objeto.`); return; }
        apelidos.push(item.apelido);
        if (!STATUS_COLETA.includes(item.status_coleta)) {
          problemas.push(`Status: o cliente ${indice + 1} tem status_coleta inválido.`);
        } else if (!apelidoPertence(item.apelido, lote)) {
          problemas.push(`Status: o cliente ${indice + 1} tem apelido que não é deste lote.`);
        } else if (!(item.apelido in porApelido)) {
          porApelido[item.apelido] = item.status_coleta;
          ordem.push(item.apelido);
        }
      });
      conferirApelidos(apelidos, apelidosEsperados, problemas, 'Status');
    }
    return { ok: problemas.length === 0, problemas, porApelido, ordem };
  }

  /**
   * Um ou mais `resumos` devolvidos pela IA (design 6.3, item 4) -> texto de cada apelido.
   * `esperados` = os apelidos `com_retorno` do status: faltando, a mais ou repetido bloqueia.
   * Retorno vazio, que não seja texto ou com caractere invisível bloqueia. O tamanho NÃO é conferido aqui
   * (é conferido no plano, com o limite do CRM, cliente a cliente).
   *
   * @param {*[]} arquivos
   * @param {string} lote
   * @param {string[]} esperados
   * @returns {{ok: boolean, problemas: string[], textos: Object<string,string>}}
   */
  function validarResumos(arquivos, lote, esperados) {
    const problemas = [];
    const textos = Object.create(null);
    if (!Array.isArray(arquivos) || arquivos.length === 0) {
      return { ok: false, problemas: ['Nenhum arquivo de resumos foi informado.'], textos };
    }
    const apelidos = [];
    arquivos.forEach((dados, indice) => {
      const onde = `Resumos, arquivo ${indice + 1}`;
      const versao = problemaDeVersao(dados);
      if (versao) { problemas.push(`${onde}: ${versao}`); return; }
      if (dados.lote !== lote) { problemas.push(`${onde}: é de outro lote.`); return; }
      if (!Array.isArray(dados.resumos)) { problemas.push(`${onde}: o campo resumos precisa ser uma lista.`); return; }
      dados.resumos.forEach((item, posicao) => {
        const item1 = posicao + 1;
        if (!ehObjeto(item)) { problemas.push(`${onde}, item ${item1}: precisa ser um objeto.`); return; }
        apelidos.push(item.apelido);
        const retorno = item.retorno;
        if (typeof retorno !== 'string' || !retorno.trim()) {
          problemas.push(`${onde}, item ${item1}: o retorno precisa ser um texto não vazio.`);
        } else if (RE_INVISIVEL.test(retorno.replace(/\s+/g, ' '))) {
          problemas.push(`${onde}, item ${item1}: o retorno tem caractere invisível ou de controle.`);
        } else if (apelidoPertence(item.apelido, lote) && !(item.apelido in textos)) {
          textos[item.apelido] = retorno;
        }
      });
    });
    conferirApelidos(apelidos, esperados, problemas, 'Resumos');
    return { ok: problemas.length === 0, problemas, textos };
  }

  /* ---------------------------------------------------------------------
   * 2. TEXTO E PLANO
   * --------------------------------------------------------------------- */
  /** Resultado do CRM para o status: 'REGISTRO' (Retornou); '' se não grava (inclusive `sem_retorno`, que não vai ao CRM). */
  function resultadoDoStatus(status) {
    if (status === 'com_retorno') return RESULTADO_RETORNOU;
    return '';
  }

  /**
   * Início do texto do CRM: o dia do contato em dia/mês e dois-pontos ("10/12: "). O CRM carimba a data de HOJE e não aceita
   * data retroativa, então o dia real do contato (o do lote) vai no texto.
   *
   * @param {*} dataIso `AAAA-MM-DD` (campo `data` da tabela do lote).
   * @returns {string} '' se a data não for um dia real do calendário.
   */
  function prefixoDoRetorno(dataIso) {
    const partes = RE_DATA.exec(typeof dataIso === 'string' ? dataIso : '');
    if (!partes) return '';
    const [ano, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
    const d = new Date(Date.UTC(ano, mes - 1, dia));
    if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return '';
    return `${partes[3]}/${partes[2]}: `;
  }

  /**
   * Texto que vai para o campo de observação. Só `com_retorno` grava: dia do contato + resumo da IA com os brancos
   * reduzidos a um espaço (uma linha só no CRM). Quem não respondeu (`sem_retorno`) não vai ao CRM. Nunca corta: o
   * tamanho é conferido no plano.
   *
   * @param {string} status
   * @param {string} [resumo]
   * @param {string} [dataIso] Dia do contato (`AAAA-MM-DD`). Sem uma data válida não há texto (nada é gravado sem o dia).
   * @returns {string} '' se o status não grava ou a data é inválida.
   */
  function textoDoRegistro(status, resumo, dataIso) {
    if (status !== 'com_retorno') return '';
    const prefixo = prefixoDoRetorno(dataIso);
    if (!prefixo) return '';
    return prefixo + String(resumo == null ? '' : resumo).replace(/\s+/g, ' ').trim();
  }

  const MOTIVOS = Object.freeze({
    numero_nao_encontrado: 'Número não encontrado no WhatsApp',
    erro_leitura: 'Erro de leitura da conversa',
    sem_envio_detectado: 'Mensagem do contato não encontrada na conversa',
    cliente_nao_identificado: 'Cliente não identificado na tabela de apelidos',
    texto_longo: 'Texto maior que o limite do campo do CRM',
    sem_resumo: 'Sem resumo da IA',
    sem_retorno: 'Sem resposta do cliente: não é registrado no CRM',
    ja_gravado: 'Já gravado por uma execução anterior',
    incerto: 'Gravação anterior sem confirmação: confira a aba Contatos',
    adiado: 'Fica para a próxima execução (limite de registros)',
    fora_da_lista: 'Cliente não está mais na lista do CRM (quitou?) e o lote não tem o endereço dele guardado: registre à mão se precisar',
    endereco_indisponivel: 'O lote tem o código do cliente, mas o endereço dele não pôde ser montado (o utilitário de endereço do SmartTable não respondeu): registre à mão se precisar',
  });

  /**
   * Monta o plano de gravação. Só arquivos já conferidos entram: um problema nos arquivos devolve ok=false e
   * nenhum item (nada é gravado).
   *
   * @param {object} entrada
   * @param {string} entrada.lote
   * @param {object} entrada.tabelaLote `{lote, clientes: {apelido: {cnpj}}}` (a tabela do Módulo 49).
   * @param {*} entrada.statusArquivo conteúdo do status_<lote>.json
   * @param {*[]} entrada.resumosArquivos conteúdos dos resumos
   * @param {number} [entrada.limiteCrm]
   * @param {number} [entrada.limiteRegistros]
   * @param {Object<string,string>} [entrada.ja] apelido -> 'gravado' | 'incerto' (histórico das execuções reais)
   * @returns {{ok: boolean, problemas: string[], itens: object[], contagens: object}}
   */
  function montarPlano(entrada) {
    const { lote, tabelaLote, statusArquivo, resumosArquivos } = entrada || {};
    const limiteCrm = Number.isInteger(entrada && entrada.limiteCrm) && entrada.limiteCrm > 0 ? entrada.limiteCrm : LIMITE_CRM;
    const limiteRegistros = Number.isInteger(entrada && entrada.limiteRegistros) && entrada.limiteRegistros > 0
      ? entrada.limiteRegistros : LIMITE_REGISTROS_PADRAO;
    const ja = (entrada && entrada.ja) || {};
    const falha = (problemas) => ({ ok: false, problemas, itens: [], contagens: contar([]) });

    if (typeof lote !== 'string' || !RE_LOTE.test(lote)) return falha(['O lote não é válido.']);
    if (!ehObjeto(tabelaLote) || tabelaLote.lote !== lote || !ehObjeto(tabelaLote.clientes)) {
      return falha(['Este navegador não tem a tabela de apelidos deste lote. Recupere-a com o arquivo contatados_hoje do lote.']);
    }
    const apelidosDaTabela = Object.keys(tabelaLote.clientes);
    const status = validarStatus(statusArquivo, lote, apelidosDaTabela);
    const problemas = [...status.problemas];
    const comRetorno = status.ok ? status.ordem.filter((a) => status.porApelido[a] === 'com_retorno') : [];
    const resumos = status.ok ? validarResumos(resumosArquivos, lote, comRetorno) : null;
    if (resumos) problemas.push(...resumos.problemas);
    // O texto do CRM começa com o dia do contato: sem a data, só bloqueia quando alguém seria registrado.
    if (comRetorno.length && !prefixoDoRetorno(tabelaLote.data)) {
      problemas.push('A tabela de apelidos deste lote não tem a data do contato (campo data), e o texto do CRM começa com ela. Escolha também o arquivo de contatados do lote (ele traz a data) ou registre à mão.');
    }
    if (problemas.length) return falha(problemas);

    let aGravar = 0;
    const itens = apelidosDaTabela.map((apelido) => {
      const st = status.porApelido[apelido];
      const cnpj = tabelaLote.clientes[apelido] && tabelaLote.clientes[apelido].cnpj;
      const grupo = tabelaLote.clientes[apelido] && tabelaLote.clientes[apelido].grupo;
      const item = { apelido, status: st, cnpj: typeof cnpj === 'string' ? cnpj : '', grupo: typeof grupo === 'string' && RE_GRUPO.test(grupo) ? grupo : '', acao: 'nao_registrar', motivo: '', resultado: '', texto: '' };
      const resultado = resultadoDoStatus(st);
      if (!resultado) { item.motivo = st; return item; }
      if (!/^\d{14}$/.test(item.cnpj)) { item.motivo = 'cliente_nao_identificado'; return item; }
      const texto = textoDoRegistro(st, resumos.textos[apelido], tabelaLote.data);
      if (texto.length > limiteCrm) {
        item.motivo = 'texto_longo';
        item.tamanho = texto.length;
        item.limite = limiteCrm;
        return item;
      }
      item.resultado = resultado;
      item.texto = texto;
      if (ja[apelido] === 'gravado') { item.acao = 'ja_registrado'; item.motivo = 'ja_gravado'; return item; }
      if (ja[apelido] === 'incerto') { item.acao = 'ja_registrado'; item.motivo = 'incerto'; return item; }
      aGravar += 1;
      if (aGravar > limiteRegistros) { item.acao = 'adiado'; item.motivo = 'adiado'; return item; }
      item.acao = 'registrar';
      return item;
    });
    return { ok: true, problemas: [], itens, contagens: contar(itens) };
  }

  function contar(itens) {
    const c = { total: itens.length, registrar: 0, nao_registrar: 0, ja_registrado: 0, adiado: 0, retornou: 0, sem_retorno: 0, fora_da_lista: 0, endereco_guardado: 0 };
    itens.forEach((item) => {
      c[item.acao] += 1;
      if (item.acao === 'registrar') c.retornou += 1;
      if (item.status === 'sem_retorno') c.sem_retorno += 1;
      if (item.motivo === 'fora_da_lista') c.fora_da_lista += 1;
      if (item.endereco === 'guardado' && item.acao === 'registrar') c.endereco_guardado += 1;
    });
    return c;
  }

  /**
   * Junta ao plano o nome para mostrar na prévia e o endereço da página de cada cliente, lidos da lista do CRM
   * (`window.CLIENTES`, que só existe na lista e só tem quem deve). Cliente que saiu da lista (quitou) ou que está nela
   * sem o código do grupo usa o código GUARDADO na captura do contato (`item.grupo`, v1.164.0): `item.endereco` vira
   * 'guardado' (a lista, quando tem o cliente, sempre manda: 'lista'; item sem CNPJ válido já saiu do plano). Cliente a gravar sem endereço por nenhum dos dois
   * caminhos deixa de ser gravado (`fora_da_lista`). Não muda o plano recebido.
   *
   * @param {object[]} itens Itens do plano.
   * @param {object[]} lista Cada item com `cnpj`, `controleCliente`, `razaoSocial`, `nomeFantasia`.
   * @param {function(*, string): string} montarUrl Monta o endereço da página do cliente.
   * @returns {object[]}
   */
  function resolverClientes(itens, lista, montarUrl) {
    const porCnpj = new Map();
    (Array.isArray(lista) ? lista : []).forEach((cliente) => {
      const chave = cliente ? chaveDoCnpj(String(cliente.cnpj == null ? '' : cliente.cnpj)) : '';
      if (chave && !porCnpj.has(chave)) porCnpj.set(chave, cliente);
    });
    return itens.map((original) => {
      const item = Object.assign({}, original);
      const registro = porCnpj.get(item.cnpj);
      if (registro) {
        item.nome = String(registro.razaoSocial || registro.nomeFantasia || '').replace(/\s+/g, ' ').trim().slice(0, 120);
        const controle = registro.controleCliente;
        if (controle !== undefined && controle !== null && controle !== '' && typeof montarUrl === 'function') {
          try { item.url = String(montarUrl(controle, registro.cnpj) || ''); } catch (erro) { item.url = ''; }
        }
      }
      if (item.url) {
        item.endereco = 'lista';
      } else if (item.grupo && typeof montarUrl === 'function' && (item.acao === 'registrar' || item.acao === 'adiado')) {
        try { item.url = String(montarUrl(item.grupo, item.cnpj) || ''); } catch (erro) { item.url = ''; }
        if (item.url) item.endereco = 'guardado';
      }
      if (item.acao === 'registrar' && !item.url) {
        item.acao = 'nao_registrar';
        item.motivo = item.grupo ? 'endereco_indisponivel' : 'fora_da_lista';
      }
      return item;
    });
  }

  /** Texto curto, sem dado de cliente, para mostrar o motivo de um item não gravado. */
  function descricaoDoMotivo(motivo, item) {
    const base = MOTIVOS[motivo] || motivo || '';
    if (motivo === 'texto_longo' && item && item.tamanho) return `${base} (${item.tamanho} de ${item.limite})`;
    return base;
  }

  /* ---------------------------------------------------------------------
   * 3. RECUPERAÇÃO DA TABELA apelido -> CNPJ (design, item 9)
   * --------------------------------------------------------------------- */
  function soDigitos(valor) {
    return typeof valor === 'string' ? valor.replace(/\D+/g, '') : '';
  }

  function chaveDoCnpj(valor) {
    let d = soDigitos(typeof valor === 'string' ? valor : '');
    if (d.length === 13) d = '0' + d;
    return d.length === 14 ? d : '';
  }

  /** Confere `contatados_hoje_<lote>.json` só no que a recuperação usa. Devolve {ok, problemas, lote, data, linhas}. */
  function lerContatados(dados) {
    const versao = problemaDeVersao(dados);
    if (versao) return { ok: false, problemas: [versao] };
    const problemas = [];
    const lote = dados.lote;
    if (typeof lote !== 'string' || !RE_LOTE.test(lote)) problemas.push('O lote do arquivo de contatados não é válido.');
    const data = RE_DATA.exec(typeof dados.data === 'string' ? dados.data : '');
    if (!data) problemas.push('A data do arquivo de contatados não é válida.');
    const linhas = [];
    if (!Array.isArray(dados.clientes) || dados.clientes.length === 0) {
      problemas.push('O arquivo de contatados não tem clientes.');
    } else {
      dados.clientes.forEach((item, indice) => {
        const onde = `Contatados, linha ${indice + 1}`;
        if (!ehObjeto(item)) { problemas.push(`${onde}: não é um objeto.`); return; }
        if (!apelidoPertence(item.apelido, lote)) { problemas.push(`${onde}: apelido que não é deste lote.`); return; }
        const momento = RE_DATA_HORA.exec(typeof item.contatado_em === 'string' ? item.contatado_em : '');
        const ms = momento ? Date.parse(item.contatado_em) : NaN;
        if (!momento || Number.isNaN(ms)) { problemas.push(`${onde}: contatado_em inválido.`); return; }
        let tel = soDigitos(item.celular);
        if (tel.length === 10 || tel.length === 11) tel = '55' + tel;
        if (tel.length < 12 || tel.length > 13) { problemas.push(`${onde}: celular inválido.`); return; }
        linhas.push({
          apelido: item.apelido,
          tel,
          segundo: Math.floor(ms / 1000),
          // Relógio local escrito no próprio texto (o Diário grava dia e minuto do relógio do PC).
          dia: Number(momento[1]) * 10000 + Number(momento[2]) * 100 + Number(momento[3]),
          minuto: Number(momento[4]) * 60 + Number(momento[5]),
        });
      });
    }
    if (problemas.length) return { ok: false, problemas };
    return { ok: true, problemas: [], lote, data: dados.data, geradoEm: typeof dados.gerado_em === 'string' ? dados.gerado_em : '', linhas };
  }

  /**
   * Reconstrói a tabela apelido -> CNPJ de um lote a partir do arquivo de contatados.
   *
   * Cada linha vale pelo que se achar: (1) captura com o mesmo número e o mesmo segundo do contato; sem
   * captura, (2) evento do Diário no mesmo minuto (±1) se TODOS os eventos possíveis forem do mesmo CNPJ.
   * Duas fontes que discordam, vários clientes possíveis, linhas do mesmo apelido que apontam para clientes
   * diferentes ou dois apelidos para o mesmo cliente deixam o apelido sem CNPJ (nunca se escolhe um).
   *
   * @param {object} entrada
   * @param {*} entrada.arquivo contatados_hoje_<lote>.json já em objeto
   * @param {object[]} entrada.capturas capturas conferidas (Módulo 48 conferirCaptura), de todos os dias guardados
   * @param {object[]} entrada.eventosDiario eventos `contato` do Diário (`{d, h, c}`)
   * @returns {{ok: boolean, problemas: string[], tabela?: object, resolvidos?: number, naoResolvidos?: object[], pelaCaptura?: number, peloDiario?: number}}
   */
  function recuperarTabela(entrada) {
    const lido = lerContatados(entrada && entrada.arquivo);
    if (!lido.ok) return { ok: false, problemas: lido.problemas };
    const capturas = (entrada.capturas || []).filter((c) => c && typeof c.tel === 'string' && Number.isInteger(c.ts));
    const eventos = (entrada.eventosDiario || []).filter((e) => e && Number.isInteger(e.d) && Number.isInteger(e.h) && chaveDoCnpj(e.c));

    const porApelido = new Map();
    lido.linhas.forEach((linha) => {
      if (!porApelido.has(linha.apelido)) porApelido.set(linha.apelido, { cnpjs: new Set(), fontes: new Set(), falhas: new Set(), grupos: new Set() });
      const alvo = porApelido.get(linha.apelido);
      const casadas = capturas.filter((c) => c.tel === linha.tel && Math.floor(c.ts / 1000) === linha.segundo);
      const daCaptura = new Set(casadas.map((c) => chaveDoCnpj(c.c)).filter(Boolean));
      if (daCaptura.size === 1) {
        alvo.cnpjs.add([...daCaptura][0]);
        alvo.fontes.add('captura');
        casadas.forEach((c) => { if (typeof c.g === 'string' && RE_GRUPO.test(c.g)) alvo.grupos.add(c.g); });
        return;
      }
      if (daCaptura.size > 1) { alvo.falhas.add('varios_clientes'); return; }
      const doDiario = new Set(eventos
        .filter((e) => e.d === linha.dia && Math.abs(e.h - linha.minuto) <= 1)
        .map((e) => chaveDoCnpj(e.c)));
      if (doDiario.size === 1) { alvo.cnpjs.add([...doDiario][0]); alvo.fontes.add('diario'); return; }
      alvo.falhas.add(doDiario.size === 0 ? 'sem_registro' : 'varios_clientes');
    });

    const clientes = {};
    const naoResolvidos = [];
    const cnpjParaApelidos = new Map();
    porApelido.forEach((alvo, apelido) => {
      if (alvo.falhas.size === 0 && alvo.cnpjs.size === 1) {
        const cnpj = [...alvo.cnpjs][0];
        clientes[apelido] = alvo.grupos.size === 1 ? { cnpj, grupo: [...alvo.grupos][0] } : { cnpj };
        if (!cnpjParaApelidos.has(cnpj)) cnpjParaApelidos.set(cnpj, []);
        cnpjParaApelidos.get(cnpj).push(apelido);
      } else {
        clientes[apelido] = { cnpj: '' };
        naoResolvidos.push({ apelido, motivo: alvo.cnpjs.size > 1 ? 'linhas_discordam' : [...alvo.falhas][0] || 'sem_registro' });
      }
    });
    cnpjParaApelidos.forEach((apelidos) => {
      if (apelidos.length < 2) return;
      apelidos.forEach((apelido) => {
        clientes[apelido] = { cnpj: '' };
        naoResolvidos.push({ apelido, motivo: 'cnpj_repetido' });
      });
    });
    let pelaCaptura = 0;
    let peloDiario = 0;
    Object.keys(clientes).forEach((apelido) => {
      if (!clientes[apelido].cnpj) return;
      if (porApelido.get(apelido).fontes.has('diario')) peloDiario += 1; else pelaCaptura += 1;
    });
    const resolvidos = Object.keys(clientes).filter((a) => clientes[a].cnpj).length;
    const tabela = { lote: lido.lote, data: lido.data, gerado_em: lido.geradoEm, clientes, recuperada: true };
    return { ok: true, problemas: [], tabela, resolvidos, naoResolvidos, pelaCaptura, peloDiario };
  }

  /* ---------------------------------------------------------------------
   * 4. HISTÓRICO DAS EXECUÇÕES (puro: o Módulo 51 guarda no navegador)
   * --------------------------------------------------------------------- */
  /**
   * Do histórico, o estado de cada apelido do lote nas execuções REAIS: 'gravado' (confirmado na aba Contatos)
   * ou 'incerto' (o salvamento foi acionado e não se confirmou). Ensaio nunca conta.
   *
   * @param {{execucoes?: object[]}} historico
   * @param {string} lote
   * @returns {Object<string,string>}
   */
  function estadosJaGravados(historico, lote) {
    const resultado = Object.create(null);
    const execucoes = historico && Array.isArray(historico.execucoes) ? historico.execucoes : [];
    execucoes.forEach((execucao) => {
      if (!execucao || execucao.lote !== lote || execucao.modo !== 'real' || !ehObjeto(execucao.itens)) return;
      Object.keys(execucao.itens).forEach((apelido) => {
        const estado = execucao.itens[apelido] && execucao.itens[apelido].estado;
        if (estado === 'gravado') resultado[apelido] = 'gravado';
        else if (estado === 'incerto' && resultado[apelido] !== 'gravado') resultado[apelido] = 'incerto';
      });
    });
    return resultado;
  }

  window.__retornosImportarNucleo = {
    VERSAO_FORMATO,
    STATUS_COLETA,
    LIMITE_CRM,
    LIMITE_REGISTROS_PADRAO,
    prefixoDoRetorno,
    RESULTADO_RETORNOU,
    lerJson,
    validarStatus,
    validarResumos,
    resultadoDoStatus,
    textoDoRegistro,
    montarPlano,
    resolverClientes,
    contarItens: contar,
    descricaoDoMotivo,
    lerContatados,
    recuperarTabela,
    estadosJaGravados,
  };
})();
