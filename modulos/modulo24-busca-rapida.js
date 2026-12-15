/* =========================================================================
 * MÓDULO 24: BUSCA RÁPIDA (Alt+B) — CRM TexCotton
 * -------------------------------------------------------------------------
 * Busca por nome, CNPJ ou celular. O celular é comparado aos campos usuais
 * do cadastro e ao celular do responsável financeiro, lido da ficha individual
 * pelo leitor deste próprio módulo (lerPaginaDoCliente). Até quatro fichas são consultadas em
 * paralelo; falhas são indicadas e nunca viram 'não encontrado' conclusivo.
 *
 * A ponte opcional integracoes/whatsapp-crm-bridge.user.js envia, por clique
 * explícito, o telefone visível ou um termo derivado do nome da conversa. No
 * padrão da TexCotton usa a raiz de oito dígitos do CNPJ; fora dele, a primeira
 * palavra. O Módulo 24 reutiliza esta busca. O telefone não vai à URL; o termo
 * de nome usa a busca textual existente do CRM. Nenhum dos dois vai ao console.
 *
 * Com resultados conclusivos: zero -> aviso; um -> abre diretamente; vários ->
 * lista para escolha. A busca por nome/CNPJ conserva o comportamento antigo.
 *
 * FATOS CONFIRMADOS NO CRM (diagnóstico censurado do usuário, 30/09/2026):
 *   - /crm/clientes?search=... já vem FILTRADO pelo servidor, com a lista
 *     `var CLIENTES = [...]` embutida na própria página (mesmo formato de
 *     window.CLIENTES), em ~200 ms. A tabela só é desenhada no navegador, então
 *     a contagem sai de CLIENTES, não das linhas do HTML.
 *   - MUDOU em 15/12/2026 (diagnóstico censurado do usuário): a página não traz mais
 *     `var CLIENTES`. A lista vem de `/crm/clientes/dados?search=...` (JSON `{ clientes: [...] }`,
 *     mesmos campos, `search` ainda filtra no servidor). A contagem e a busca por celular
 *     agora leem esse endereço (v1.172.0); a lista nativa continua em /crm/clientes?search=.
 *   - A lista só tem quem DEVE: cliente sem dívida dá zero (o aviso diz isso).
 *   - A busca por celular consulta a lista disponível sem `search` e compara
 *     telefones normalizados localmente; respeita os demais filtros do CRM.
 *   - Os outros parâmetros da URL (negociador, filtroScpc...) valem na busca,
 *     como sempre valeram na navegação.
 *   - O número de /crm/clientes/grupo/N é o campo `controleCliente` (igual em
 *     161 de 161 linhas); `grupoCliente` NÃO é (72 de 161).
 *
 * Só para depuração: nada de dado de cliente vai para o console (nem o termo).
 * Depende do Módulo 0 (window.__smartTableUtil: lerVariavelDoScript,
 * montarUrlCliente, formatarMoeda, chaveCelularValido). Expõe window.__buscaRapida; o Módulo 4
 * chama e cuida da tecla. Precisa carregar ANTES do Módulo 4.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__buscaRapidaCarregada) return;
  window.__buscaRapidaCarregada = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Busca Rápida');

  const CONFIG_BUSCA = {
    // Id do overlay; o Módulo 4 e os testes procuram por ele.
    ID_OVERLAY: 'smarttable-busca-rapida',
    // Até quantos clientes vão para a lista do popup; acima disso, lista nativa.
    MAX_NO_POPUP: 5,
    // Busca por nome/CNPJ mantém o teto curto; celular também consulta fichas individuais.
    TIMEOUT_MS: 8000,
    TIMEOUT_CELULAR_MS: 60000,
    TIMEOUT_PAGINA_MS: 15000,
    TEXTO_ZERO: 'Nenhum cliente com dívida encontrado com esses dados.',
    TEXTO_ZERO_CELULAR: 'Nenhum cliente com esse celular encontrado na lista disponível.',
  };

  // Indireção só para os testes: navegar de verdade não roda no jsdom.
  const navegacao = {
    ir(url) { window.location.href = url; },
  };

  let overlayEl = null;
  let cancelarBuscaEmAndamento = null;
  const fontesCelular = new Map();
  const cacheResponsavel = new Map();
  const CACHE_RESPONSAVEL_TTL_MS = 5 * 60 * 1000;
  let diagnosticoBuscaCelular = { total: 0, fichasConsultadas: 0, falhasDeLeitura: 0 };
  let sequenciaContagemCelular = 0;

  // Cascata de busca (v1.156.0). A ponte do WhatsApp manda uma lista de termos (telefone, raiz do CNPJ, razão
  // social, nome da conversa, primeira palavra). Cada um só é tentado se o anterior NÃO achou ninguém; erro de rede
  // ou tempo esgotado não avança. Achado por nome (razão, nome, primeira palavra) com UM só cliente abre direto, como o
  // telefone e a raiz (decisão do usuário, 07/12/2026; antes pedia conferência). Com mais de um, lista com aviso para
  // conferir, porque o texto pode bater com outra empresa.
  const MAX_TERMOS_CASCATA = 4;
  const ORIGENS_CASCATA = {
    telefone: { por: 'pelo telefone', porNome: false },
    raiz: { por: 'pela raiz do CNPJ', porNome: false },
    razao: { por: 'pela razão social', porNome: true },
    nome: { por: 'pelo nome da conversa', porNome: true },
    palavra: { por: 'pela primeira palavra', porNome: true },
  };
  /** @type {{atual: {origem: string, valor: string}, fila: object[], tentados: object[], incompletas: number} | null} */
  let cascata = null;

  /** Endereço da lista nativa com o termo, preservando os outros parâmetros da URL atual. */
  function urlDaLista(termo) {
    const params = new URLSearchParams(location.search);
    params.set('search', termo);
    return `${location.origin}/crm/clientes?${params.toString()}`;
  }

  /**
   * Endereço de onde a lista vem HOJE: `/crm/clientes/dados` (JSON), com os mesmos parâmetros da lista nativa. Fato de 15/12/2026: a página
   * `/crm/clientes` não traz mais `var CLIENTES`; o CRM busca a lista neste endereço, que também filtra por `search`.
   * `cnpj` não é filtro da lista (é da ficha individual).
   */
  function urlDosDados(termo) {
    const params = new URLSearchParams(location.search);
    params.delete('cnpj');
    if (termo === undefined) params.delete('search');
    else params.set('search', termo);
    const query = params.toString();
    return `${location.origin}/crm/clientes/dados${query ? `?${query}` : ''}`;
  }

  /** Lista atual do CRM sem o termo de busca; preserva os outros filtros. */
  function urlDaListaSemBusca() {
    const params = new URLSearchParams(location.search);
    params.delete('search');
    // cnpj é parâmetro da ficha individual, não filtro da lista. A ponte pode
    // ser acionada mesmo quando o CRM está aberto dentro de um cadastro.
    params.delete('cnpj');
    const query = params.toString();
    return `${location.origin}/crm/clientes${query ? `?${query}` : ''}`;
  }

  // Campos já usados pelo CRM/SmartTable para localizar telefone do cliente.
  const CAMPOS_TELEFONE_CLIENTE = ['celular', 'telefoneCelular', 'telefoneContato', 'telefone'];

  /** Normaliza telefone brasileiro para DDD+número, aceitando entrada com +55. */
  function normalizarCelular(valor) {
    let digitos = String(valor ?? '').replace(/\D/g, '');
    if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
      digitos = digitos.slice(2);
    }
    return digitos.length === 10 || digitos.length === 11 ? digitos : '';
  }

  /** Retorna as formas equivalentes para celulares antigos sem o nono dígito. */
  function variantesCelular(valor) {
    const numero = normalizarCelular(valor);
    if (!numero) return [];
    if (numero.length === 11 && numero[2] === '9') {
      return [numero, numero.slice(0, 2) + numero.slice(3)];
    }
    if (numero.length === 10 && /[6-9]/.test(numero[2])) {
      return [numero, numero.slice(0, 2) + '9' + numero.slice(2)];
    }
    return [numero];
  }

  function celularesEquivalentes(a, b) {
    const variantes = new Set(variantesCelular(a));
    return variantesCelular(b).some((numero) => variantes.has(numero));
  }

  /** Termos com formato inequívoco de CPF/CNPJ continuam na busca textual do CRM. */
  function celularDaConsulta(termo) {
    const texto = String(termo ?? '').trim();
    if (texto.includes('/') || /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(texto)) return '';
    return normalizarCelular(texto);
  }

  /** Números sem formatação são ambíguos: podem ser telefone ou documento/prefixo. */
  function termoNumericoAmbiguo(termo) {
    const texto = String(termo ?? '').trim();
    return /^\d{10,11}$/.test(texto) || /^55\d{10,11}$/.test(texto);
  }

  function telefoneDoCliente(cliente, celularAlvo) {
    for (const campo of CAMPOS_TELEFONE_CLIENTE) {
      const valor = cliente?.[campo];
      if (valor === null || valor === undefined || String(valor).trim() === '') continue;
      if (normalizarCelular(valor)
        && (!celularAlvo || celularesEquivalentes(valor, celularAlvo))) return String(valor).trim();
    }
    return '';
  }

  function clienteTemCelular(cliente, celularNormalizado) {
    return CAMPOS_TELEFONE_CLIENTE.some((campo) =>
      celularesEquivalentes(cliente?.[campo], celularNormalizado)
    );
  }

  /**
   * Diagnóstico dos telefones do cadastro preservando a prioridade dos campos desta busca.
   * A validação estrita é a do Módulo 0 (chaveCelularValido); não duplica regras de celular.
   */
  function diagnosticarCelularDoCliente(cliente) {
    if (!cliente || typeof cliente !== 'object') {
      return { camposDisponiveis: false, status: 'indisponivel', campo: null, valor: '', chave: null };
    }
    const camposDisponiveis = CAMPOS_TELEFONE_CLIENTE.filter((campo) => campo in cliente);
    let primeiroInvalido = null;
    for (const campo of CAMPOS_TELEFONE_CLIENTE) {
      const valor = cliente[campo];
      if (valor === null || valor === undefined || String(valor).trim() === '') continue;
      const bruto = String(valor).trim();
      const chave = window.__smartTableUtil?.chaveCelularValido?.(bruto) ?? null;
      if (chave) return { camposDisponiveis: camposDisponiveis.length > 0, status: 'valido', campo, valor: bruto, chave };
      if (!primeiroInvalido) primeiroInvalido = { campo, valor: bruto };
    }
    if (primeiroInvalido) {
      return { camposDisponiveis: camposDisponiveis.length > 0, status: 'invalido', campo: primeiroInvalido.campo, valor: primeiroInvalido.valor, chave: null };
    }
    return { camposDisponiveis: camposDisponiveis.length > 0, status: camposDisponiveis.length ? 'vazio' : 'indisponivel', campo: null, valor: '', chave: null };
  }

  /**
   * Diagnostica TODOS os campos telefônicos presentes no cadastro.
   * Distingue campos ausentes, valores inválidos e números utilizáveis; deduplica
   * formatos equivalentes (com/sem nono dígito) sem alterar o comportamento da busca rápida.
   */
  function diagnosticarCelularesDoCliente(cliente) {
    if (!cliente || typeof cliente !== 'object') {
      return { camposDisponiveis: false, status: 'indisponivel', telefones: [], invalidos: [] };
    }
    const camposDisponiveis = CAMPOS_TELEFONE_CLIENTE.filter((campo) => campo in cliente);
    const porChave = new Map();
    const invalidos = [];
    CAMPOS_TELEFONE_CLIENTE.forEach((campo) => {
      const valor = cliente[campo];
      if (valor === null || valor === undefined || String(valor).trim() === '') return;
      const bruto = String(valor).trim();
      const chave = window.__smartTableUtil?.chaveCelularValido?.(bruto) ?? null;
      if (!chave) {
        invalidos.push({ campo, valor: bruto });
        return;
      }
      if (!porChave.has(chave)) porChave.set(chave, { campo, valor: bruto, chave });
    });
    const telefones = Array.from(porChave.values());
    const status = telefones.length
      ? 'valido'
      : invalidos.length ? 'invalido'
        : camposDisponiveis.length ? 'vazio' : 'indisponivel';
    return { camposDisponiveis: camposDisponiveis.length > 0, status, telefones, invalidos };
  }

  /** Lista nativa do CRM (o comportamento de sempre). */
  function buscarCliente(termo) {
    const alvo = (termo || '').trim();
    if (!alvo) return;
    navegacao.ir(urlDaLista(alvo));
  }

  /** O cliente tem o que é preciso para abrir a página dele sem adivinhar? */
  function clienteAbrivel(c) {
    return Boolean(c) && typeof c.cnpj === 'string' && c.cnpj.trim() !== '' && c.controleCliente !== null && c.controleCliente !== undefined && Number.isFinite(Number(c.controleCliente));
  }

  /** Endereço da página do cliente (o N do endereço é o controleCliente). */
  function urlDoCliente(c) {
    return window.__smartTableUtil.montarUrlCliente(Number(c.controleCliente), c.cnpj);
  }

  /**
   * O que fazer com o resultado da busca. Função pura.
   * @param {object[]|null|undefined} clientes CLIENTES da resposta; null/undefined = não deu para ler.
   * @returns {{acao: 'lista-nativa'|'nenhum'|'direto'|'popup', clientes: object[]}}
   */
  function decidir(clientes, opcoes = {}) {
    if (!Array.isArray(clientes)) return { acao: 'lista-nativa', clientes: [] };
    // Mesmo CNPJ duas vezes é o mesmo cliente; CNPJs diferentes (matriz/filial) são dois.
    const vistos = new Set();
    const unicos = clientes.filter((c) => {
      const chave = typeof c?.cnpj === 'string' ? c.cnpj : null;
      if (chave === null) return true;
      if (vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    });
    if (unicos.length === 0) return { acao: 'nenhum', clientes: [] };
    if (unicos.length > CONFIG_BUSCA.MAX_NO_POPUP && opcoes?.permitirListaGrande !== true) return { acao: 'lista-nativa', clientes: unicos };
    // Sem o que abrir a página de algum deles, não adivinha: lista nativa.
    if (!unicos.every(clienteAbrivel)) return { acao: 'lista-nativa', clientes: unicos };
    // Termo de nome da cascata: mesmo com um só resultado, o operador confere antes de abrir.
    if (unicos.length === 1 && opcoes?.semAbrirDireto !== true) return { acao: 'direto', clientes: unicos };
    return { acao: 'popup', clientes: unicos };
  }

  /**
   * Lê a lista da resposta de `/crm/clientes/dados` (JSON `{ clientes: [...] }`). Aceita também o HTML antigo com `var CLIENTES = [...]`. undefined se não achou.
   * (O nome ficou da época em que a lista vinha no HTML; os testes e o diagnóstico usam.)
   */
  function lerClientesDoHtml(texto) {
    const lista = window.__smartTableUtil.lerClientesDaResposta(texto);
    return lista === null ? undefined : lista;
  }

  /**
   * Busca em segundo plano e devolve CLIENTES, ou null se não deu para saber
   * (rede, sessão expirada, resposta que não é a lista...).
   */
  async function contarClientes(termo, sinal) {
    try {
      const resposta = await window.fetch(urlDosDados(termo), { credentials: 'same-origin', signal: sinal });
      if (!resposta.ok) return null;
      const lista = lerClientesDoHtml(await resposta.text());
      return Array.isArray(lista) ? lista : null;
    } catch (erro) {
      if (erro?.name !== 'AbortError') console.warn('[Busca] Não consegui contar os clientes; usando a lista do CRM.', erro?.name);
      return null;
    }
  }

  /**
   * Lê `__RESPONSAVEL__ = { nome: null|'texto', celular: null|'texto' }` do HTML de uma página de cliente baixada por fetch (formato confirmado no diagnóstico do
   * usuário em 02/10/2026: objeto JavaScript simples, NÃO JSON). Só aceita esse formato: qualquer outra coisa é erro, nunca um palpite. (Movida do antigo Módulo 28,
   * v1.145.0, quando os Contatos do Google saíram.)
   * @returns {{nome: string, celular: string} | {erro: 'sem-variavel'|'formato'}}
   */
  function lerResponsavelDoHtml(html) {
    const texto = String(html ?? '');
    const m = /__RESPONSAVEL__\s*=\s*\{/.exec(texto);
    if (!m) return { erro: 'sem-variavel' };
    const re = /\s*(nome|celular)\s*:\s*(null|'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")\s*(,|\})/y;
    re.lastIndex = m.index + m[0].length;
    const campos = {};
    for (;;) {
      const c = re.exec(texto);
      if (!c) return { erro: 'formato' };
      const bruto = c[3] ?? c[4];
      if (bruto !== undefined && /\\[^\\'"]/.test(bruto)) return { erro: 'formato' };
      if (c[1] in campos) return { erro: 'formato' };
      campos[c[1]] = bruto === undefined ? '' : bruto.replace(/\\(['"\\])/g, '$1');
      if (c[5] === '}') break;
    }
    return 'nome' in campos && 'celular' in campos ? { nome: campos.nome, celular: campos.celular } : { erro: 'formato' };
  }

  /** Endereço da página do cliente (o N de /grupo/N é o `controleCliente`, confirmado no Alt+B). */
  function enderecoDoCliente(c) {
    if (c?.controleCliente == null || !c?.cnpj) return null;
    return `/crm/clientes/grupo/${encodeURIComponent(c.controleCliente)}?cnpj=${encodeURIComponent(c.cnpj)}`;
  }

  /**
   * Baixa a página do cliente (somente leitura, mesma origem, 15 s) e lê o responsável. (Movida do antigo Módulo 29, v1.145.0.)
   * @returns {Promise<{crm: {nome: string, celular: string}} | {erro: 'rede'|'http'|'sem-variavel'|'formato'|'sem-endereco'}>}
   */
  async function lerPaginaDoCliente(c, sinalDeFora) {
    const endereco = enderecoDoCliente(c);
    if (!endereco) return { erro: 'sem-endereco' };
    const ctl = new window.AbortController();
    const aoCancelar = () => ctl.abort();
    if (sinalDeFora?.aborted) ctl.abort(); // já cancelado antes de começar (o evento "abort" não repete)
    sinalDeFora?.addEventListener?.('abort', aoCancelar);
    const relogio = setTimeout(() => ctl.abort(), CONFIG_BUSCA.TIMEOUT_PAGINA_MS);
    try {
      const r = await window.fetch(endereco, { credentials: 'same-origin', signal: ctl.signal });
      if (!r.ok) return { erro: 'http' };
      const lido = lerResponsavelDoHtml(await r.text());
      return lido.erro ? { erro: lido.erro } : { crm: lido };
    } catch {
      return { erro: 'rede' };
    } finally {
      clearTimeout(relogio);
      sinalDeFora?.removeEventListener?.('abort', aoCancelar);
    }
  }

  /**
   * Pesquisa o número na lista atual do CRM, sem depender do filtro textual
   * nativo (que pode não pesquisar telefone). O número não vai para o console.
   */
  async function lerCelularResponsavel(cliente, sinal) {
    const chave = String(cliente?.cnpj || '') + '|' + String(cliente?.controleCliente ?? '');
    const cacheado = cacheResponsavel.get(chave);
    if (cacheado && Date.now() - cacheado.lidoEm < CACHE_RESPONSAVEL_TTL_MS) {
      return { celular: cacheado.celular, erro: null, cache: true };
    }

    try {
      let leitura = await lerPaginaDoCliente(cliente, sinal);
      // Uma falha transitória de rede/HTTP pode ser temporária. Faz só uma
      // nova tentativa, com jitter e respeitando o cancelamento da busca.
      if (leitura?.erro && ['rede', 'http'].includes(leitura.erro) && !sinal?.aborted) {
        await new Promise((resolver) => window.setTimeout(resolver, 200 + Math.random() * 300));
        if (sinal?.aborted) return { celular: '', erro: 'cancelada', cache: false };
        leitura = await lerPaginaDoCliente(cliente, sinal);
      }
      if (!leitura?.crm) {
        return {
          celular: '',
          erro: sinal?.aborted ? 'cancelada' : (leitura?.erro || 'formato'),
          cache: false,
        };
      }
      const celular = normalizarCelular(leitura.crm.celular);
      cacheResponsavel.set(chave, { celular, lidoEm: Date.now() });
      return { celular, erro: null, cache: false };
    } catch (erro) {
      return { celular: '', erro: erro?.name === 'AbortError' ? 'cancelada' : 'rede', cache: false };
    }
  }

  /**
   * Pesquisa primeiro os telefones do cadastro e depois os responsáveis das
   * demais fichas (4 consultas simultâneas). A lista/fichas são somente leitura.
   * Retorna null apenas se a própria lista base não puder ser lida.
   */
  async function contarClientesPorCelular(celularNormalizado, sinal, aoProgresso, opcoes = {}) {
    const idContagem = ++sequenciaContagemCelular;
    const fontesLocais = new Map();

    function publicarDiagnostico(diagnostico) {
      if (idContagem !== sequenciaContagemCelular) return;
      fontesCelular.clear();
      for (const [chave, valor] of fontesLocais) fontesCelular.set(chave, valor);
      diagnosticoBuscaCelular = diagnostico;
    }

    try {
      const resposta = await window.fetch(urlDosDados(), { credentials: 'same-origin', signal: sinal });
      if (!resposta.ok) return null;
      const lista = lerClientesDoHtml(await resposta.text());
      if (!Array.isArray(lista)) return null;

      const encontrados = new Map();
      for (const cliente of lista) {
        if (!clienteTemCelular(cliente, celularNormalizado)) continue;
        const chave = String(cliente?.cnpj || cliente?.controleCliente || '');
        if (!encontrados.has(chave)) {
          encontrados.set(chave, cliente);
          fontesLocais.set(chave, { fonte: 'cadastro do cliente', telefone: telefoneDoCliente(cliente, celularNormalizado) });
        }
      }

      const candidatos = [];
      const vistos = new Set();
      let falhas = 0;
      for (const cliente of lista) {
        const chave = String(cliente?.cnpj || cliente?.controleCliente || '');
        if (encontrados.has(chave) || vistos.has(chave)) continue;
        vistos.add(chave);
        if (!clienteAbrivel(cliente)) {
          falhas += 1;
          continue;
        }
        candidatos.push(cliente);
      }

      // Retorna imediatamente quando o próprio cadastro já corresponde. O operador
      // pode abrir o resultado ou pedir explicitamente a pesquisa mais cara dos
      // responsáveis financeiros, em vez de esperar por todas as fichas.
      if (encontrados.size > 0 && opcoes.continuarResponsaveis !== true) {
        publicarDiagnostico({
          total: lista.length,
          fichasConsultadas: 0,
          falhasDeLeitura: falhas,
          responsaveisPendentes: candidatos.length > 0,
        });
        return [...encontrados.values()];
      }

      let proximo = 0;
      let feitos = 0;
      const trabalhador = async () => {
        while (proximo < candidatos.length && !sinal?.aborted) {
          const cliente = candidatos[proximo++];
          const leitura = await lerCelularResponsavel(cliente, sinal);
          feitos += 1;
          if (leitura.erro) {
            if (leitura.erro !== 'cancelada') falhas += 1;
          } else if (celularesEquivalentes(leitura.celular, celularNormalizado)) {
            const chave = String(cliente?.cnpj || cliente?.controleCliente || '');
            if (!encontrados.has(chave)) {
              encontrados.set(chave, cliente);
              fontesLocais.set(chave, { fonte: 'responsável financeiro', telefone: leitura.celular });
            }
          }
          aoProgresso?.(feitos, candidatos.length);
        }
      };

      await Promise.all(Array.from({ length: 4 }, () => trabalhador()));
      if (sinal?.aborted) return null;
      publicarDiagnostico({
        total: lista.length,
        fichasConsultadas: feitos,
        falhasDeLeitura: falhas,
        responsaveisPendentes: false,
      });
      return [...encontrados.values()];
    } catch (erro) {
      if (erro?.name !== 'AbortError') {
        console.warn('[Busca] Não consegui consultar a lista para pesquisar celular.', erro?.name);
      }
      return null;
    }
  }

  function fecharBuscaRapida() {
    cascata = null;
    if (cancelarBuscaEmAndamento) {
      cancelarBuscaEmAndamento();
      cancelarBuscaEmAndamento = null;
    }
    if (overlayEl) {
      overlayEl.remove();
      overlayEl = null;
    }
  }

  function estaBuscaRapidaAberta() {
    return overlayEl !== null;
  }

  function criarItem(c, indice) {
    const util = window.__smartTableUtil;
    const item = document.createElement('div');
    item.id = `smarttable-busca-item-${indice}`;
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', 'false');
    item.dataset.indice = String(indice);
    Object.assign(item.style, { padding: '8px 10px', borderRadius: '8px', cursor: 'pointer', borderLeft: '3px solid transparent' });

    const nome = document.createElement('div');
    nome.textContent = String(c.razaoSocial || c.nomeFantasia || c.cnpj);
    Object.assign(nome.style, { fontSize: '14px', fontWeight: '600', color: '#16232F' });

    const detalhe = document.createElement('div');
    const partes = [c.cnpjFormatado || c.cnpj];
    const chaveCorrespondencia = String(c?.cnpj || c?.controleCliente || '');
    const correspondencia = fontesCelular.get(chaveCorrespondencia);
    const telefone = correspondencia?.fonte === 'cadastro do cliente' && correspondencia.telefone
      ? correspondencia.telefone
      : telefoneDoCliente(c);
    if (telefone) partes.push(`Celular: ${telefone}`);
    if (correspondencia?.fonte === 'responsável financeiro' && correspondencia.telefone) {
      partes.push(`Responsável financeiro: ${correspondencia.telefone}`);
    }
    if (correspondencia?.fonte) partes.push(`Correspondência: ${correspondencia.fonte}`);
    if (typeof c.diasAtraso === 'number') partes.push(`${c.diasAtraso} dias de atraso`);
    if (typeof c.dividaVencida === 'number') partes.push((util?.formatarMoeda?.(c.dividaVencida, { espacoComum: true }) ?? String(c.dividaVencida)));
    detalhe.textContent = partes.join(' · ');
    Object.assign(detalhe.style, { fontSize: '12px', color: '#667085', marginTop: '2px' });

    item.appendChild(nome);
    item.appendChild(detalhe);
    return item;
  }

  function abrirBuscaRapida() {
    if (overlayEl) {
      fecharBuscaRapida();
      return;
    }

    const overlay = document.createElement('div');
    overlayEl = overlay;
    overlay.id = CONFIG_BUSCA.ID_OVERLAY;
    Object.assign(overlay.style, {
      position: 'fixed', top: '0', left: '0', right: '0', bottom: '0',
      background: 'rgba(22, 35, 47, 0.35)',
      zIndex: 9999999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'system-ui, -apple-system, sans-serif',
    });

    const caixa = document.createElement('div');
    Object.assign(caixa.style, {
      background: '#fff', borderRadius: '12px', boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
      padding: '16px', width: '460px', maxWidth: '90vw', maxHeight: '90vh', overflowY: 'auto',
    });

    const titulo = document.createElement('div');
    titulo.textContent = 'Buscar cliente (nome, CNPJ ou celular)';
    Object.assign(titulo.style, {
      fontSize: '12px', fontWeight: '600', color: '#667085', marginBottom: '8px',
      textTransform: 'uppercase', letterSpacing: '.03em',
    });

    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Digite nome, CNPJ ou celular e aperte Enter...';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', 'smarttable-busca-lista');
    Object.assign(input.style, {
      width: '100%', boxSizing: 'border-box', padding: '10px 12px', fontSize: '15px',
      border: '1px solid #d0d5dd', borderRadius: '8px', outline: 'none',
    });

    const aviso = document.createElement('div');
    aviso.setAttribute('role', 'status');
    Object.assign(aviso.style, { fontSize: '13px', marginTop: '10px', minHeight: '0', color: '#667085' });

    const lista = document.createElement('div');
    lista.id = 'smarttable-busca-lista';
    lista.setAttribute('role', 'listbox');
    Object.assign(lista.style, { marginTop: '8px' });

    const dica = document.createElement('div');
    Object.assign(dica.style, { fontSize: '11px', color: '#98a2b3', marginTop: '8px', display: 'none' });

    const botaoContinuarResponsaveis = document.createElement('button');
    botaoContinuarResponsaveis.type = 'button';
    botaoContinuarResponsaveis.textContent = 'Continuar buscando nos responsáveis financeiros';
    Object.assign(botaoContinuarResponsaveis.style, {
      display: 'none', marginTop: '10px', padding: '8px 10px',
      border: '1px solid #b7c8c2', borderRadius: '8px', background: '#fff',
      color: '#174b35', cursor: 'pointer', font: '600 12px system-ui, sans-serif',
    });

    let clientes = [];
    let selecionado = -1;
    let sequenciaBusca = 0;
    let ocupado = false;

    function mostrarAviso(texto, cor) {
      aviso.textContent = texto;
      aviso.style.color = cor || '#667085';
    }

    function limparLista() {
      clientes = [];
      selecionado = -1;
      lista.textContent = '';
      dica.style.display = 'none';
      botaoContinuarResponsaveis.style.display = 'none';
      botaoContinuarResponsaveis.disabled = false;
      botaoContinuarResponsaveis.onclick = null;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    }

    function selecionar(indice) {
      if (clientes.length === 0) return;
      selecionado = (indice + clientes.length) % clientes.length;
      [...lista.children].forEach((el, i) => {
        const ativo = i === selecionado;
        el.setAttribute('aria-selected', String(ativo));
        el.style.background = ativo ? '#EEF2FF' : 'transparent';
        el.style.borderLeftColor = ativo ? '#313A8C' : 'transparent';
      });
      input.setAttribute('aria-activedescendant', lista.children[selecionado].id);
    }

    function abrirCliente(indice) {
      const c = clientes[indice];
      if (!c) return;
      fecharBuscaRapida();
      navegacao.ir(urlDoCliente(c));
    }

    function mostrarLista(achados, avisoExtra = '', opcoes = {}) {
      limparLista();
      clientes = achados;
      achados.forEach((c, i) => {
        const item = criarItem(c, i);
        // mousedown não tira o foco do campo (as setas continuam valendo).
        item.addEventListener('mousedown', (e) => e.preventDefault());
        item.addEventListener('mousemove', () => { if (selecionado !== i) selecionar(i); });
        item.addEventListener('click', () => abrirCliente(i));
        lista.appendChild(item);
      });
      mostrarAviso(`${achados.length === 1 ? '1 cliente encontrado.' : `${achados.length} clientes encontrados.`}${avisoExtra ? ' ' + avisoExtra : ''}`, avisoExtra ? '#B54708' : undefined);
      dica.textContent = '↑ ↓ escolhem · Enter abre o cliente · Esc volta para a busca';
      dica.style.display = 'block';
      botaoContinuarResponsaveis.style.display = typeof opcoes.onContinuar === 'function' ? 'block' : 'none';
      botaoContinuarResponsaveis.disabled = false;
      botaoContinuarResponsaveis.onclick = opcoes.onContinuar || null;
      input.setAttribute('aria-expanded', 'true');
      selecionar(0);
    }

    async function buscar(opcoes = {}) {
      const idBusca = ++sequenciaBusca;
      const termo = input.value.trim();
      if (!termo) {
        fecharBuscaRapida();
        return;
      }
      ocupado = true;
      limparLista();
      mostrarAviso(opcoes.aviso || 'Buscando...');
      let celularBusca = celularDaConsulta(termo);
      const ambiguoNumerico = termoNumericoAmbiguo(termo);
      const controle = new window.AbortController();
      const tetoMs = celularBusca ? CONFIG_BUSCA.TIMEOUT_CELULAR_MS : CONFIG_BUSCA.TIMEOUT_MS;
      let tempoEsgotado = false;
      const teto = setTimeout(() => {
        tempoEsgotado = true;
        controle.abort();
      }, tetoMs);
      cancelarBuscaEmAndamento = () => { clearTimeout(teto); controle.abort(); };
      let achados;
      if (celularBusca) {
        achados = await contarClientesPorCelular(celularBusca, controle.signal, (feitos, total) => {
          if (overlayEl === overlay) mostrarAviso(`Consultando responsáveis financeiros: ${feitos}/${total} fichas...`);
        }, { continuarResponsaveis: opcoes.continuarResponsaveis === true });

        // Números sem formatação podem ser telefone, CPF ou prefixo numérico.
        // Se a busca telefônica não encontrar nada, preserva a busca textual antiga.
        if (Array.isArray(achados)
          && achados.length === 0
          && ambiguoNumerico
          && diagnosticoBuscaCelular.falhasDeLeitura === 0) {
          achados = await contarClientes(termo, controle.signal);
          celularBusca = '';
        }
      } else {
        achados = await contarClientes(termo, controle.signal);
      }
      clearTimeout(teto);
      // A caixa foi fechada ou o termo mudou enquanto buscava: descarta a resposta
      // antiga sem alterar o estado da pesquisa mais nova.
      if (overlayEl !== overlay || idBusca !== sequenciaBusca) return;
      ocupado = false;
      cancelarBuscaEmAndamento = null;

      if (celularBusca && achados === null && cascata && cascata.fila.length > 0) {
        // Telefone sem resposta (tempo esgotado ou falha de rede): a cascata segue pelos termos baratos (raiz, razão,
        // palavra) em vez de parar, e o aviso final lembra que o telefone não foi concluído.
        const anterior = cascata.atual;
        const proximo = cascata.fila.shift();
        cascata.telefoneNaoConcluiu = true;
        cascata.atual = proximo;
        cascata.tentados.push(proximo);
        input.value = proximo.valor;
        void buscar({
          aviso: `A busca ${ORIGENS_CASCATA[anterior.origem].por} não terminou (${tempoEsgotado ? 'tempo esgotado' : 'falha na consulta'}). Buscando ${ORIGENS_CASCATA[proximo.origem].por}...`,
        });
        return;
      }

      if (celularBusca && achados === null) {
        mostrarAviso(
          tempoEsgotado
            ? 'A busca por celular excedeu o limite de 60 segundos. Tente novamente; alguns resultados podem já estar em cache nesta página.'
            : 'Não foi possível consultar a lista do CRM. Verifique a conexão e tente novamente; a busca não foi concluída.',
          '#B42308',
        );
        input.focus();
        return;
      }

      if (celularBusca
        && opcoes.continuarResponsaveis !== true
        && Array.isArray(achados)
        && achados.length > 0
        && diagnosticoBuscaCelular.responsaveisPendentes) {
        mostrarLista(
          achados,
          'Correspondência pelo cadastro. Você pode abrir um resultado ou continuar a busca nos responsáveis financeiros.',
          { onContinuar: () => { void buscar({ continuarResponsaveis: true }); } },
        );
        return;
      }

      const conferirNome = Boolean(cascata && ORIGENS_CASCATA[cascata.atual.origem]?.porNome);
      const decisao = decidir(achados, { permitirListaGrande: Boolean(celularBusca) });
      if (decisao.acao === 'nenhum') {
        const falhasTelefone = celularBusca ? diagnosticoBuscaCelular.falhasDeLeitura : 0;
        if (cascata && cascata.fila.length > 0) {
          // Nada neste termo: tenta o próximo da cascata.
          const anterior = cascata.atual;
          const proximo = cascata.fila.shift();
          cascata.incompletas += falhasTelefone;
          cascata.atual = proximo;
          cascata.tentados.push(proximo);
          const ressalva = falhasTelefone > 0 ? ` (busca incompleta: ${falhasTelefone} fichas não verificadas)` : '';
          input.value = proximo.valor;
          void buscar({ aviso: `Nada ${ORIGENS_CASCATA[anterior.origem].por}${ressalva}. Buscando ${ORIGENS_CASCATA[proximo.origem].por}...` });
          return;
        }
        if (cascata && cascata.tentados.length > 1) {
          const incompleta = cascata.incompletas + falhasTelefone > 0 || cascata.telefoneNaoConcluiu === true;
          mostrarAviso(textoZeroCascata(cascata.tentados, cascata.incompletas + falhasTelefone, cascata.telefoneNaoConcluiu === true), incompleta ? '#B54708' : '#B42318');
        } else if (celularBusca && diagnosticoBuscaCelular.falhasDeLeitura > 0) {
          mostrarAviso(`Busca incompleta: ${diagnosticoBuscaCelular.falhasDeLeitura} fichas não puderam ser verificadas; não é possível confirmar ausência de correspondência.`, '#B54708');
        } else {
          mostrarAviso(celularBusca ? CONFIG_BUSCA.TEXTO_ZERO_CELULAR : CONFIG_BUSCA.TEXTO_ZERO, '#B42318');
        }
        input.focus();
        input.select();
      } else if (decisao.acao === 'direto') {
        if (celularBusca && diagnosticoBuscaCelular.falhasDeLeitura > 0) {
          mostrarLista(decisao.clientes, `Busca parcial: ${diagnosticoBuscaCelular.falhasDeLeitura} fichas não puderam ser verificadas; confirme o cadastro antes de abrir.`);
          return;
        }
        fecharBuscaRapida();
        navegacao.ir(urlDoCliente(decisao.clientes[0]));
      } else if (decisao.acao === 'popup') {
        const extra = conferirNome
          ? `Achado ${ORIGENS_CASCATA[cascata.atual.origem].por}: confira se é o cliente certo antes de abrir.`
          : celularBusca && diagnosticoBuscaCelular.falhasDeLeitura > 0
            ? `Busca parcial: ${diagnosticoBuscaCelular.falhasDeLeitura} fichas não puderam ser verificadas.`
            : '';
        mostrarLista(decisao.clientes, extra);
      } else {
        if (celularBusca) {
          mostrarAviso('Não consegui abrir esses resultados com segurança porque faltam identificadores de cliente. Confira a lista do CRM manualmente.', '#B54708');
        } else {
          fecharBuscaRapida();
          buscarCliente(termo);
        }
      }
    }

    input.addEventListener('input', () => {
      // Mexeu no texto: a cascata acaba (o termo que vale é o digitado agora).
      cascata = null;
      // Cancela a busca antiga e invalida qualquer resposta atrasada.
      if (ocupado) {
        sequenciaBusca += 1;
        cancelarBuscaEmAndamento?.();
        cancelarBuscaEmAndamento = null;
        ocupado = false;
      }
      sequenciaContagemCelular += 1;
      fontesCelular.clear();
      diagnosticoBuscaCelular = { total: 0, fichasConsultadas: 0, falhasDeLeitura: 0 };
      if (clientes.length > 0 || aviso.textContent) {
        limparLista();
        mostrarAviso('');
      }
    });

    input.addEventListener('keydown', (e) => {
      // Não deixa Enter/Escape/setas vazarem pro listener global de atalhos.
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        if (clientes.length > 0) {
          limparLista();
          mostrarAviso('');
          input.select();
        } else {
          fecharBuscaRapida();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (ocupado) return;
        if (clientes.length > 0) abrirCliente(selecionado);
        else buscar();
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && clientes.length > 0) {
        e.preventDefault();
        selecionar(selecionado + (e.key === 'ArrowDown' ? 1 : -1));
      }
    });

    overlay.addEventListener('mousedown', (e) => {
      if (e.target === overlay) fecharBuscaRapida(); // clicar fora fecha
    });

    caixa.appendChild(titulo);
    caixa.appendChild(input);
    caixa.appendChild(aviso);
    caixa.appendChild(lista);
    caixa.appendChild(dica);
    caixa.appendChild(botaoContinuarResponsaveis);
    overlay.appendChild(caixa);
    document.body.appendChild(overlay);

    input.focus();
  }

  function preencherBuscaExterna(valor, cascataInicial = null) {
    const termo = String(valor ?? '').replace(/\s+/g, ' ').trim();
    if (!termo || termo.length > 100) return false;
    if (overlayEl) fecharBuscaRapida();
    abrirBuscaRapida();
    const campo = overlayEl?.querySelector('input');
    if (!campo) return false;
    campo.value = termo;
    campo.dispatchEvent(new window.Event('input', { bubbles: true }));
    // O evento 'input' acima zera a cascata; ela só vale a partir daqui.
    cascata = cascataInicial;
    campo.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    return true;
  }

  function buscarCelularExterno(valor) {
    const celular = normalizarCelular(valor);
    if (!celular) {
      window.__smartTableUtil?.toast?.('O WhatsApp não forneceu um telefone válido para pesquisar.', 5000);
      return false;
    }
    return preencherBuscaExterna(celular);
  }

  // Recebe também termos de nome/CNPJ-raiz enviados pela ponte do WhatsApp.
  function buscarClienteExterno(valor) {
    const termo = String(valor ?? '').replace(/\s+/g, ' ').trim();
    if (!termo || termo.length > 100) {
      window.__smartTableUtil?.toast?.('O WhatsApp não forneceu um nome válido para pesquisar.', 5000);
      return false;
    }
    return preencherBuscaExterna(termo);
  }

  /** "Nenhum cliente encontrado pelo telefone, pela raiz do CNPJ nem pela razão social." */
  function textoZeroCascata(tentados, incompletas, telefoneNaoConcluiu = false) {
    const por = tentados.map((t) => ORIGENS_CASCATA[t.origem].por);
    const lista = por.length > 1 ? `${por.slice(0, -1).join(', ')} nem ${por[por.length - 1]}` : por[0];
    const ressalva = telefoneNaoConcluiu
      ? ' Atenção: a busca por telefone não terminou (tempo esgotado ou falha na consulta).'
      : incompletas > 0 ? ` Atenção: a busca por telefone foi incompleta (${incompletas} fichas não verificadas).` : '';
    return `Nenhum cliente encontrado ${lista}.${ressalva}`;
  }

  /**
   * Busca em cascata (v1.156.0): `lista` é [{origem, valor}] na ordem de tentativa, com origem em
   * telefone | raiz | razao | nome | palavra. Qualquer item inválido recusa a lista inteira.
   */
  function buscarComAlternativas(lista) {
    const recusar = () => {
      window.__smartTableUtil?.toast?.('O WhatsApp não forneceu uma busca válida para pesquisar.', 5000);
      return false;
    };
    if (!Array.isArray(lista) || lista.length === 0 || lista.length > MAX_TERMOS_CASCATA) return recusar();
    const itens = [];
    const vistos = new Set();
    for (const bruto of lista) {
      const origem = typeof bruto?.origem === 'string' ? bruto.origem : '';
      if (!Object.prototype.hasOwnProperty.call(ORIGENS_CASCATA, origem)) return recusar();
      const valor = origem === 'telefone'
        ? normalizarCelular(bruto.valor)
        : String(bruto.valor ?? '').replace(/\s+/g, ' ').trim();
      if (!valor || valor.length > 100) return recusar();
      if (origem === 'raiz' && !/^\d{8}$/.test(valor)) return recusar();
      const chave = valor.toLowerCase();
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      itens.push({ origem, valor });
    }
    const [primeiro, ...fila] = itens;
    return preencherBuscaExterna(primeiro.valor, { atual: primeiro, fila, tentados: [primeiro], incompletas: 0 });
  }

  document.addEventListener('smarttable:buscar-celular-whatsapp', (evento) => {
    const detalhe = evento.detail;
    // Formato antigo: telefone puro. Novo formato: "telefone:...", "nome:..." ou "lista:" + JSON (cascata).
    if (typeof detalhe !== 'string') return;
    if (detalhe.startsWith('lista:')) {
      let lista = null;
      try { lista = JSON.parse(detalhe.slice(6)); } catch { lista = null; }
      buscarComAlternativas(lista);
    } else if (detalhe.startsWith('nome:')) buscarClienteExterno(detalhe.slice(5));
    else if (detalhe.startsWith('telefone:')) buscarCelularExterno(detalhe.slice(9));
    else buscarCelularExterno(detalhe);
  });

  window.__buscaRapida = Object.freeze({
    abrirBuscaRapida,
    fecharBuscaRapida,
    estaBuscaRapidaAberta,
    buscarCliente,
    decidir,
    urlDaLista,
    urlDosDados,
    urlDaListaSemBusca,
    urlDoCliente,
    normalizarCelular,
    variantesCelular,
    celularesEquivalentes,
    celularDaConsulta,
    termoNumericoAmbiguo,
    telefoneDoCliente,
    clienteTemCelular,
    diagnosticarCelularDoCliente,
    diagnosticarCelularesDoCliente,
    lerCelularResponsavel,
    lerResponsavelDoHtml,
    lerPaginaDoCliente,
    contarClientesPorCelular,
    buscarCelularExterno,
    buscarClienteExterno,
    buscarComAlternativas,
    lerClientesDoHtml,
    CONFIG_BUSCA,
    navegacao,
  });
})();
