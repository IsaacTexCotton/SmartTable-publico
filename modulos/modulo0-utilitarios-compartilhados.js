/* =========================================================================
 * MÓDULO 0: UTILITÁRIOS COMPARTILHADOS — CRM TexCotton
 * -------------------------------------------------------------------------
 * Funções e constantes usadas por 2+ módulos: datas, toast e pilha de
 * avisos, posição junto ao menu do CRM, título representativo do cliente,
 * configurações (Alt+O), semana de cobrança, painéis exclusivos, registro
 * de módulos e rotação de frases. Tudo sai em window.__smartTableUtil.
 *
 * Deve ser o PRIMEIRO módulo no @require do wrapper: todos os outros
 * dependem de window.__smartTableUtil já existir quando executam.
 *
 * Módulos 1 e 2 são protegidos e mantêm cópias locais de normalizarData e
 * maiorAtraso; não migrar sem autorização do usuário.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__utilitariosCompartilhadosCarregados) return;
  window.__utilitariosCompartilhadosCarregados = true;

  // ============================================================
  // CALENDÁRIO / DATAS
  // ============================================================

  // Meio-dia evita que horário de verão empurre a data para o dia anterior.
  // Convenção de TODOS os módulos que comparam datas: nunca meia-noite (uma
  // promessa de hoje virava "futura" e o cliente saía da Fila por Prioridade).
  function normalizarData(data) {
    const d = new Date(data);
    d.setHours(12, 0, 0, 0);
    return d;
  }

  // ============================================================
  // UI: TOAST (não bloqueante, some sozinho)
  // ============================================================
  function toast(mensagem, duracaoMs) {
    duracaoMs = duracaoMs || 3200;
    const el = document.createElement('div');
    el.textContent = mensagem;
    // Leitor de tela anuncia o aviso sem roubar o foco.
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    Object.assign(el.style, {
      background: '#16232F',
      color: '#fff',
      padding: '12px 18px',
      borderRadius: '8px',
      boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
      fontSize: '14px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      maxWidth: '360px',
      opacity: '0',
      transition: 'opacity .25s ease',
      pointerEvents: 'none',
    });
    colocarNaPilha(el);
    requestAnimationFrame(() => { el.style.opacity = '1'; });
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
    }, duracaoMs);
  }

  // ============================================================
  // UI: PILHA DE AVISOS
  // ============================================================
  // Avisos entram numa coluna (o mais novo embaixo, no máximo
  // MAX_AVISOS_NA_PILHA) para não se cobrirem no mesmo ponto.
  //
  // DISTANCIA_RODAPE_PILHA_PX: o aviso do relatório é do Módulo 1
  // (protegido, não muda de lugar): fica a 78px do rodapé e tem até ~2
  // linhas (topo a ~140px). A pilha começa ACIMA disso.
  const ID_PILHA_AVISOS = 'smarttable-pilha-avisos';
  const MAX_AVISOS_NA_PILHA = 3;
  const DISTANCIA_RODAPE_PILHA_PX = 150;

  function pilhaDeAvisos() {
    let pilha = document.getElementById(ID_PILHA_AVISOS);
    if (pilha) return pilha;
    pilha = document.createElement('div');
    pilha.id = ID_PILHA_AVISOS;
    Object.assign(pilha.style, {
      position: 'fixed',
      right: '24px',
      bottom: `${DISTANCIA_RODAPE_PILHA_PX}px`,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end',
      gap: '8px',
      zIndex: 999999,
      pointerEvents: 'none',
    });
    document.body.appendChild(pilha);
    return pilha;
  }

  /**
   * Põe um aviso na pilha, abaixo dos que já estão lá.
   *
   * @param {HTMLElement} el O aviso (qualquer estilo visual; a POSIÇÃO é da pilha).
   * @param {{fixo?: boolean}} [opcoes] fixo: um indicador que fica até o dono
   *   remover (ex.: progresso do Alt+U) -- nunca é tirado pra dar lugar a
   *   um aviso novo.
   */
  function colocarNaPilha(el, opcoes = {}) {
    const pilha = pilhaDeAvisos();
    Object.assign(el.style, { position: 'static', top: '', right: '', bottom: '', left: '' });
    if (opcoes.fixo) el.dataset.pilhaFixo = '1';
    pilha.appendChild(el);
    const soltos = Array.from(pilha.children).filter((filho) => !filho.dataset.pilhaFixo);
    while (pilha.children.length > MAX_AVISOS_NA_PILHA && soltos.length > 0) soltos.shift().remove();
  }

  // ============================================================
  // UI: MENU LATERAL E CABEÇALHO DO CRM
  // ============================================================
  // CONFIRMADO no CRM real:
  //   - aside#sidebar: fixo, left 0, abaixo do cabeçalho, 256px (w-64),
  //     camada 40, escondido abaixo de 1024px (hidden lg:flex); o botão
  //     #sidebar-toggle-btn chama toggleSidebar().
  //   - header#sit-header: fixo no topo, 80px de altura, camada 50.
  // Painéis nossos (camada 30) ficam atrás do menu se abrirem em left 16px.
  //
  // A margem é MEDIDA, nunca fixada em 256: não sabemos como o CRM recolhe
  // o menu (esconde, estreita ou desliza); medir a borda direita serve aos
  // três casos e ao menu que some em tela pequena.
  const ID_MENU_LATERAL = 'sidebar';
  const ID_CABECALHO = 'sit-header';
  const FOLGA_MENU_PX = 16;
  // O CRM pode animar o menu ao recolher/expandir: mede de novo depois.
  const ESPERA_ANIMACAO_MENU_MS = 350;

  function elementoVisivel(el) {
    if (!el) return null;
    const estilo = getComputedStyle(el);
    if (estilo.display === 'none' || estilo.visibility === 'hidden') return null;
    const caixa = el.getBoundingClientRect();
    return caixa.width > 0 && caixa.height > 0 ? caixa : null;
  }

  /** Onde termina o menu lateral do CRM, em px (0 = sem menu visível). */
  function margemMenuLateral() {
    const caixa = elementoVisivel(document.getElementById(ID_MENU_LATERAL));
    return caixa && caixa.right > 0 ? Math.round(caixa.right) : 0;
  }

  /** Onde termina o cabeçalho fixo do CRM, em px (0 = sem cabeçalho). */
  function alturaCabecalho() {
    const caixa = elementoVisivel(document.getElementById(ID_CABECALHO));
    return caixa && caixa.bottom > 0 ? Math.round(caixa.bottom) : 0;
  }

  const acompanhados = new Map(); // elemento -> folga em px
  let vigiaDoMenuInstalada = false;

  function reposicionarAcompanhados() {
    const margem = margemMenuLateral();
    for (const [el, folga] of acompanhados) {
      if (!el.isConnected) {
        acompanhados.delete(el);
        continue;
      }
      el.style.left = `${margem + folga}px`;
    }
  }

  function instalarVigiaDoMenu() {
    if (vigiaDoMenuInstalada) return;
    vigiaDoMenuInstalada = true;
    // Só AGENDA (um quadro): várias mudanças de classe/estilo no mesmo quadro viram uma reação só (v1.143.6; antes, 2 leituras de layout e um timer por mudança).
    let reacaoAgendada = false;
    const reagir = () => {
      if (reacaoAgendada) return;
      reacaoAgendada = true;
      agendarPorQuadro(() => {
        reacaoAgendada = false;
        reposicionarAcompanhados();
        setTimeout(reposicionarAcompanhados, ESPERA_ANIMACAO_MENU_MS);
      });
    };
    window.addEventListener('resize', reposicionarAcompanhados);
    try {
      const vigia = new MutationObserver(reagir);
      // Recolher pode trocar classe/estilo do próprio menu OU de html/body.
      [document.getElementById(ID_MENU_LATERAL), document.documentElement, document.body]
        .filter(Boolean)
        .forEach((alvo) => vigia.observe(alvo, { attributes: true, attributeFilter: ['class', 'style'] }));
      const menu = document.getElementById(ID_MENU_LATERAL);
      if (menu) {
        menu.addEventListener('transitionend', reposicionarAcompanhados);
        if (typeof ResizeObserver === 'function') new ResizeObserver(reposicionarAcompanhados).observe(menu);
      }
    } catch (erro) {
      console.warn('[SmartTable] Não consegui vigiar o menu lateral -- os painéis ficam onde abriram.', erro);
    }
  }

  /**
   * Mantém um elemento fixo logo à direita do menu lateral do CRM, e o move
   * quando o menu é recolhido/expandido. Para de acompanhar sozinho quando
   * o elemento sai da página.
   *
   * @param {HTMLElement} el
   * @param {number} [folga] Distância do menu, em px.
   */
  function acompanharMenuLateral(el, folga = FOLGA_MENU_PX) {
    if (!el) return;
    acompanhados.set(el, folga);
    el.style.left = `${margemMenuLateral() + folga}px`;
    instalarVigiaDoMenu();
  }

  // ============================================================
  // ASSÍNCRONO
  // ============================================================
  function esperar(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Roda `funcao` uma vez, no próximo quadro (requestAnimationFrame), com reserva por tempo: aba escondida não roda rAF, e sem a reserva uma conferência
   * pendente nunca mais seria agendada. Para observers: o callback só marca "há trabalho" e chama isto, e várias mudanças do DOM no mesmo quadro viram UMA
   * execução (padrão dos Módulos 34, 35, 39 e 46; v1.143.6).
   * @param {() => void} funcao
   */
  function agendarPorQuadro(funcao) {
    let feito = false;
    let reserva = null;
    const rodar = () => {
      if (feito) return;
      feito = true;
      if (reserva !== null) window.clearTimeout(reserva);
      funcao();
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(rodar);
      reserva = window.setTimeout(rodar, 250);
    } else {
      window.setTimeout(rodar, 16);
    }
  }

  // ============================================================
  // NAVEGAÇÃO
  // ============================================================
  function montarUrlCliente(grupoId, cnpj) {
    return `${location.origin}/crm/clientes/grupo/${grupoId}?cnpj=${encodeURIComponent(cnpj)}`;
  }

  /**
   * `<div>` com texto (só `textContent`, nunca HTML) e estilo inline. Era copiada, idêntica, em 8 módulos (v1.143.7).
   * @param {string} [texto]
   * @param {Object<string, string>} [estilo]
   * @returns {HTMLDivElement}
   */
  function criarDiv(texto, estilo) {
    const el = document.createElement('div');
    if (texto) el.textContent = texto;
    Object.assign(el.style, estilo || {});
    return el;
  }

  /**
   * Elemento com classe, texto (só `textContent`, nunca HTML), filhos e estilo inline. Era copiado, igual, nos Módulos 39, 43, 44, 45 (sem `estilo`) e 46 (v1.143.10).
   * @param {string} tag
   * @param {string} [classe]
   * @param {string|number|null} [texto]
   * @param {(Node|null|undefined|false)[]} [filhos]
   * @param {Object<string, string>} [estilo]
   * @returns {HTMLElement}
   */
  function no(tag, classe, texto, filhos, estilo) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (estilo) Object.assign(e.style, estilo);
    if (texto !== undefined && texto !== null) e.textContent = texto;
    (filhos || []).forEach((f) => { if (f) e.appendChild(f); });
    return e;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';

  /**
   * Ícone SVG de um traço (contorno arredondado, `currentColor`), no padrão dos ícones do CRM. `caminho` é o atributo `d` do `<path>`.
   * @param {string} classe
   * @param {string} caminho
   * @returns {SVGSVGElement}
   */
  function icone(classe, caminho) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', classe);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('d', caminho);
    svg.appendChild(path);
    return svg;
  }

  // ============================================================
  // CELULAR (v1.144.3): era copiado e divergia entre os Módulos 24, 28, 34, 37 e 46. Escolha de segurança: FIXO NUNCA é celular; o número só vale
  // com DDD + 9 dígitos começando em 9, ou (formato antigo de 10 dígitos) com 6 a 9 na 3ª posição.
  // ============================================================

  /** Dígitos do celular como o CRM mostra ("+55 (DD) 9XXXX-XXXX" -> "DD9XXXXXXXX"), sem DDI 55, ramal, rótulo nem 0 de discagem. */
  function digitosDoCelular(valor) {
    let texto = String(valor ?? '').normalize('NFKC').trim();
    // Remove um ramal/extensão explícito no final; não mistura seus dígitos ao celular.
    texto = texto.replace(/\s*(?:[,;]?\s*(?:ramal|rml|ext(?:\.?|ensão|ensao|ension)?|x|#)\s*[:=.]?\s*\d+)\s*$/iu, '');
    // Alguns CSVs/relatórios misturam um rótulo ao número (ex.: "Celular 1: +55 ...").
    texto = texto.replace(/^\s*(?:(?:telefone|tel\.?|celular|whatsapp|whats|m[oó]vel|mobile|phone)\s*(?:n[ºo.]?\s*)?\d*\s*[:=\-]\s*)+/iu, '');
    let d = texto.replace(/\D/g, '');
    // DDI 55 antes do telefone nacional (8 ou 9 dígitos do assinante).
    if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
    // Prefixo de discagem nacional: 0 + DDD, ou 0 + código de operadora + DDD.
    if (d.startsWith('0')) {
      if (d.length === 13 || d.length === 14) d = d.slice(3);
      else if (d.length === 11 || d.length === 12) d = d.slice(1);
    }
    return d;
  }

  /** "+55 (DD) 9XXXX-XXXX" (com ou sem máscara) -> "DD9XXXXXXXX"; null se não for celular (DDD + 9 dígitos, o 1º é 9). Estrito: 10 dígitos NUNCA é celular aqui. */
  function normalizarCelular(valor) {
    let d = String(valor ?? '').replace(/\D/g, '');
    if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
    return d.length === 11 && d[2] === '9' ? d : null;
  }

  /**
   * Chave para dizer se dois celulares são o MESMO número: DDD + os 8 últimos dígitos. O CRM tem celulares de 10 dígitos (sem o 9 da frente) e outras
   * fontes trazem 11: "(DD) 9999-9999" e "(DD) 99999-9999" são o mesmo. null se não for celular (vazio, fixo de outro tamanho, lixo).
   */
  function chaveDoCelular(valor) {
    const d = digitosDoCelular(valor);
    if (d.length === 11 && d[2] === '9') return d.slice(0, 2) + d.slice(3);
    if (d.length === 10) return d;
    return null;
  }

  /** Como `chaveDoCelular`, mas só devolve a chave de celular DE VERDADE: 11 dígitos com 9, ou 10 dígitos com 6 a 9 na 3ª posição. Fixo não entra. */
  function chaveCelularValido(valor) {
    const d = digitosDoCelular(valor);
    if (d.length === 11 && d[2] === '9') return chaveDoCelular(d);
    if (d.length === 10 && /[6-9]/.test(d[2] || '')) return chaveDoCelular(d);
    return null;
  }

  /**
   * O número serve de celular (WhatsApp, Systêxtil)? Aceita, com ou sem 55: DDD + 9 dígitos com o 1º em 9; ou o formato antigo de 10 dígitos com 6 a 9 na 3ª
   * posição, que ganha o 9 na frente (`completado: true`, decisão do usuário de 25/11/2026). Fixo (2 a 5) e DDD inválido (0 em qualquer posição) não servem.
   * @returns {{ddd: string, numero: string, completado: boolean} | null} `numero` são os 9 dígitos do assinante.
   */
  function celularMovelCompleto(valor) {
    let d = String(valor ?? '').replace(/\D/g, '');
    if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
    if (d.length !== 10 && d.length !== 11) return null;
    const ddd = d.slice(0, 2);
    if (!/^[1-9][1-9]$/.test(ddd)) return null;
    if (d.length === 11) return d[2] === '9' ? { ddd, numero: d.slice(2), completado: false } : null;
    return /[6-9]/.test(d[2]) ? { ddd, numero: '9' + d.slice(2), completado: true } : null;
  }

  /**
   * Está na tela do cliente? Ela é `/crm/clientes/grupo/{id}?cnpj=...` (fato do CRM, `docs/crm-e-armadilhas.md`). Módulo que só tem o que fazer ali usa isto
   * para NÃO montar observer nem sondagem nas outras telas (v1.143.5). Lê o endereço no carregamento: o CRM troca de tela recarregando a página.
   * @returns {boolean}
   */
  function naPaginaDoCliente() {
    try {
      return /^\/crm\/clientes\/grupo\/\d+\/?$/.test(window.location.pathname);
    } catch (_) {
      return false;
    }
  }

  /*
   * LISTA DE CLIENTES (v1.172.0). CONFIRMADO no CRM real (diagnóstico censurado do usuário, 15/12/2026, só nomes e números): a página
   * `/crm/clientes` NÃO traz mais `var CLIENTES = [...]`. `carregarClientes()` do CRM faz
   * `fetch('/crm/clientes/dados' + window.location.search, { headers: { Accept: 'application/json' } })` e a resposta é JSON
   * `{ clientes: [...], totalElements, kpi... }`, com os mesmos campos de antes (`controleCliente`, `cnpj`, `grupoCliente`, `razaoSocial`...). O servidor
   * ainda filtra por `search` (e pelos outros parâmetros da URL): `search` sem ninguém devolve `clientes: []`.
   * Os módulos continuam lendo `window.CLIENTES`; quem o publica agora é `carregarListaDeClientes()`, que repete a MESMA chamada do CRM e avisa com o
   * evento `smarttable:lista-de-clientes` no `document` (quem lê no carregamento da página ouve esse evento).
   */
  const ENDERECO_DADOS_DA_LISTA = '/crm/clientes/dados';
  const EVENTO_LISTA_DE_CLIENTES = 'smarttable:lista-de-clientes';
  let promessaDaLista = null;

  /** Está na LISTA de clientes (`/crm/clientes`, sem nada depois do caminho)? */
  function naListaDeClientes() {
    try {
      return /^\/crm\/clientes\/?$/.test(window.location.pathname);
    } catch (_) {
      return false;
    }
  }

  /**
   * Os clientes de uma resposta da lista. Aceita o JSON atual (`{ clientes: [...] }`) e, por compatibilidade, o HTML antigo com `var CLIENTES = [...]`
   * (até 14/12/2026). Qualquer outra coisa (sessão expirada, resposta quebrada) devolve null: nunca um palpite.
   * @param {string} texto corpo da resposta
   * @returns {object[]|null}
   */
  function lerClientesDaResposta(texto) {
    const bruto = String(texto ?? '');
    try {
      const dados = JSON.parse(bruto);
      return Array.isArray(dados?.clientes) ? dados.clientes : null;
    } catch (_) {
      /* não é JSON: tenta o formato antigo */
    }
    try {
      const doc = new window.DOMParser().parseFromString(bruto, 'text/html');
      const lista = lerVariavelDoScript(doc, 'CLIENTES');
      return Array.isArray(lista) ? lista : null;
    } catch (_) {
      return null;
    }
  }

  /**
   * Publica `window.CLIENTES` na lista de clientes. Fora da lista devolve null sem buscar nada. Uma busca só por página; se falhar, a próxima chamada
   * tenta de novo. Nada de dado de cliente vai ao console.
   * @returns {Promise<object[]|null>}
   */
  function carregarListaDeClientes() {
    if (Array.isArray(window.CLIENTES)) return Promise.resolve(window.CLIENTES);
    if (!naListaDeClientes() || typeof window.fetch !== 'function') return Promise.resolve(null);
    if (!promessaDaLista) {
      promessaDaLista = (async () => {
        try {
          const resposta = await window.fetch(`${ENDERECO_DADOS_DA_LISTA}${window.location.search}`, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
          if (!resposta.ok) return null;
          const lista = lerClientesDaResposta(await resposta.text());
          if (!lista) return null;
          if (!Array.isArray(window.CLIENTES)) window.CLIENTES = lista;
          document.dispatchEvent(new window.CustomEvent(EVENTO_LISTA_DE_CLIENTES, { detail: { total: window.CLIENTES.length } }));
          return window.CLIENTES;
        } catch (erro) {
          console.warn('[SmartTable] Não consegui ler a lista de clientes.', erro?.name);
          return null;
        }
      })().then((lista) => {
        if (lista === null) promessaDaLista = null;
        return lista;
      });
    }
    return promessaDaLista;
  }

  // ============================================================
  // TÍTULO REPRESENTATIVO (regra de negócio confirmada com o usuário):
  // qual título "representa" o cliente na nota do CRM e na mensagem.
  // Primeira faixa não-vazia decide:
  //   1. ULTIMO_DIA (prazo final antes de cartório/SCPC)
  //   2. NEGATIVADO_SCPC na janela de aviso de suspensão de cadastro
  //   3. Maior atraso real, ignorando EM_CARTORIO
  // ============================================================

  // CONFIRMADO com o usuário: 16 a 18 dias de atraso o SCPC avisa que a
  // suspensão de cadastro vem; o 19º dia é o último antes da suspensão de
  // verdade (cadastro vai pra um analista).
  const DIAS_AVISO_SUSPENSAO_SCPC_MIN = 16;
  const DIAS_AVISO_SUSPENSAO_SCPC_MAX = 18;
  const DIAS_ULTIMO_DIA_SUSPENSAO_SCPC = 19;

  function maiorAtrasoEntre(lista) {
    return lista.reduce((a, b) => (b.diasAtrasoReal > a.diasAtrasoReal ? b : a));
  }

  function escolherTituloRepresentativo(dados) {
    if (!dados || !dados.registros || dados.registros.length === 0) return null;

    const emUltimoDia = dados.registros.filter((r) => r.situacaoKey === 'ULTIMO_DIA');
    if (emUltimoDia.length > 0) return maiorAtrasoEntre(emUltimoDia);

    const emAvisoSuspensaoScpc = dados.registros.filter(
      (r) =>
        r.situacaoKey === 'NEGATIVADO_SCPC' &&
        r.diasAtrasoReal >= DIAS_AVISO_SUSPENSAO_SCPC_MIN &&
        r.diasAtrasoReal <= DIAS_ULTIMO_DIA_SUSPENSAO_SCPC
    );
    if (emAvisoSuspensaoScpc.length > 0) return maiorAtrasoEntre(emAvisoSuspensaoScpc);

    // CONFIRMADO com o usuário: título EM_CARTORIO saiu da cobrança amigável.
    // O título da mensagem é sempre um que AINDA NÃO foi pra cartório, mesmo
    // com menos dias de atraso. Só cai num título em cartório se não sobrar
    // outro (cliente com todos em cartório chega aqui desde a v1.96.0:
    // é cobrado normal, faixa 16 da fila).
    // DECISÃO DO USUÁRIO: VERIFICAR_POSICAO pode ser o escolhido; se for o
    // mais atrasado, o Alt+A não gera mensagem (situação incerta), mesmo
    // havendo outro título normal. Travado em tests/mensagens.test.js.
    const naoCartorio = dados.registros.filter((r) => r.situacaoKey !== 'EM_CARTORIO');
    if (naoCartorio.length > 0) return maiorAtrasoEntre(naoCartorio);

    return maiorAtrasoEntre(dados.registros);
  }

  // ============================================================
  // CONFIGURAÇÕES DO USUÁRIO (interruptores do painel Alt+O)
  // ============================================================
  //
  // Ficam aqui porque o Módulo 0 carrega PRIMEIRO: qualquer módulo lê uma
  // configuração sem depender de ordem de carga. O Módulo 9 só desenha o
  // que estiver declarado em DEFINICOES.
  //
  // Interruptor novo: uma entrada em DEFINICOES (painel e teste seguem
  // sozinhos); quem precisa do valor chama ligado('aChave').
  //
  // O padrão de TODO interruptor é o comportamento anterior a ele: quem
  // nunca abriu o painel não pode ver nada mudar.
  const CHAVE_CONFIG = 'smarttable_config_v1';

  const DEFINICOES = Object.freeze({
    usarWhatsAppWeb: Object.freeze({
      titulo: 'Enviar pelo WhatsApp Web',
      descricao:
        'Desligado (padrão): a mensagem abre no app do WhatsApp Desktop. ' +
        'Ligado: abre em web.whatsapp.com, sempre na mesma aba. ' +
        'Serve pra atender por outra conta sem desvincular a sua do app.',
      padrao: false,
    }),
  });

  /**
   * Lê o objeto de configuração inteiro do localStorage.
   *
   * Nunca lança (localStorage cheio, bloqueado ou com JSON corrompido):
   * o script segue com os padrões.
   *
   * @returns {Record<string, boolean>} Só as chaves declaradas em DEFINICOES.
   */
  function lerConfigBruta() {
    let cru = null;
    try {
      cru = window.localStorage.getItem(CHAVE_CONFIG);
    } catch (erro) {
      console.warn('[Util] Não consegui ler as configurações; usando os padrões.', erro);
      return {};
    }
    if (!cru) return {};

    let objeto = null;
    try {
      objeto = JSON.parse(cru);
    } catch (erro) {
      console.warn('[Util] Configurações corrompidas no localStorage; usando os padrões.', erro);
      return {};
    }
    if (!objeto || typeof objeto !== 'object') return {};

    // Só chave declarada com valor booleano; lixo não vira comportamento.
    const limpo = {};
    Object.keys(DEFINICOES).forEach((chave) => {
      if (typeof objeto[chave] === 'boolean') limpo[chave] = objeto[chave];
    });
    return limpo;
  }

  /**
   * Valor atual de um interruptor.
   *
   * @param {string} chave Chave declarada em DEFINICOES.
   * @returns {boolean} O valor salvo, ou o padrão da definição.
   */
  function configLigado(chave) {
    const definicao = DEFINICOES[chave];
    if (!definicao) {
      console.warn(`[Util] Configuração desconhecida: "${chave}". Tratando como desligada.`);
      return false;
    }
    const salvo = lerConfigBruta()[chave];
    return typeof salvo === 'boolean' ? salvo : definicao.padrao;
  }

  /**
   * Grava um interruptor.
   *
   * @param {string} chave Chave declarada em DEFINICOES.
   * @param {boolean} valor
   * @returns {boolean} true se gravou; false se a chave não existe ou o
   *   localStorage recusou (cota cheia, modo anônimo).
   */
  function configDefinir(chave, valor) {
    if (!DEFINICOES[chave]) {
      console.warn(`[Util] Configuração desconhecida: "${chave}". Nada foi gravado.`);
      return false;
    }
    const atual = lerConfigBruta();
    atual[chave] = valor === true;
    try {
      window.localStorage.setItem(CHAVE_CONFIG, JSON.stringify(atual));
      return true;
    } catch (erro) {
      console.warn('[Util] Não consegui gravar a configuração.', erro);
      return false;
    }
  }

  /**
   * Inverte um interruptor.
   *
   * @param {string} chave
   * @returns {boolean} O valor que passou a valer. Se a gravação falhar,
   *   devolve o valor que continua valendo -- a tela nunca mente sobre o
   *   que está em vigor.
   */
  function configAlternar(chave) {
    const novo = !configLigado(chave);
    return configDefinir(chave, novo) ? novo : configLigado(chave);
  }

  const config = {
    DEFINICOES,
    CHAVE_CONFIG,
    ligado: configLigado,
    definir: configDefinir,
    alternar: configAlternar,
  };

  // ============================================================
  // SEMANA DE COBRANÇA (sábado a sexta) E IDENTIDADE DE USUÁRIO
  // ============================================================
  //
  // A semana da cobrança vai de SÁBADO a SEXTA (definição do usuário).
  // Sábado é o PRIMEIRO dia da semana nova, não o último da anterior.

  /**
   * Data em AAAA-MM-DD, montada campo a campo.
   *
   * NUNCA usar toISOString(): converte pra UTC e, com a convenção de
   * meio-dia, um fuso negativo devolve o dia ANTERIOR.
   *
   * @param {Date} data
   * @returns {string}
   */
  function dataIso(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  /**
   * Só os dígitos do CNPJ, com o zero à esquerda restaurado. O CRM mostra (na tabela do grupo e na URL) o CNPJ
   * de raiz iniciada em 0 SEM o zero: "#######/####-##", 13 dígitos (fato confirmado em diagnóstico censurado,
   * 23/11/2026). Com 12 ou 13 dígitos completa para 14; qualquer outro tamanho volta como veio (o chamador valida).
   * Use para validar, comparar e tirar a raiz (8 primeiros dígitos). Para CONSULTAR o CRM ou o Módulo 12 use o
   * valor cru, do jeito que o CRM apresenta.
   *
   * @param {unknown} valor
   * @returns {string}
   */
  function cnpjCompleto(valor) {
    // v1.144.3: mantém LETRAS (CNPJ alfanumérico, raiz com letras): antes elas eram apagadas e o CNPJ encolhia. Só dígitos continuam como sempre; o zero
    // só é restaurado em número de 12 ou 13 DÍGITOS (o CRM perde o zero da raiz numérica, nunca de uma raiz com letras).
    const limpo = String(valor ?? '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    return /^\d{12,13}$/.test(limpo) ? limpo.padStart(14, '0') : limpo;
  }

  /**
   * Texto sem acento. `caixa`: 'minuscula' (padrão), 'maiuscula' ou 'manter'. Seguro com `null`/`undefined` (devolve ''; antes uma cópia devolvia o texto "undefined"). Era copiada em 8
   * módulos, uma delas com o intervalo de acentos escrito com caracteres invisíveis (v1.144.3). Para comparar sem diferença de maiúscula, acento e espaços repetidos, junte
   * o `.replace(/\s+/g, ' ').trim()` no chamador.
   * @param {unknown} texto
   * @param {{caixa?: 'minuscula'|'maiuscula'|'manter'}} [opcoes]
   * @returns {string}
   */
  function semAcento(texto, { caixa = 'minuscula' } = {}) {
    const limpo = String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (caixa === 'maiuscula') return limpo.toUpperCase();
    return caixa === 'manter' ? limpo : limpo.toLowerCase();
  }

  /** O parâmetro `cnpj` da URL da página, CRU, do jeito que o CRM apresenta ('' se não houver). É a chave do Módulo 12; não mexa no formato. */
  function cnpjDaPagina() {
    try {
      return new URLSearchParams(window.location.search).get('cnpj') || '';
    } catch (_) {
      return '';
    }
  }

  /** O CNPJ da URL completo e VALIDADO: 14 caracteres (raiz de 12 letras ou números e 2 dígitos finais, em maiúsculas), com o zero restaurado. '' se não servir. */
  function cnpjCompletoDaPagina() {
    const limpo = cnpjCompleto(cnpjDaPagina());
    return /^[0-9A-Z]{12}[0-9]{2}$/.test(limpo) ? limpo : '';
  }

  /**
   * "R$ 1.234,56" (ou "R$\u00a01.234,56") -> 1234.56; null se não for número.
   * Mesma regra do Módulo 4 (converterMoedaBrParaNumero).
   *
   * @param {unknown} texto
   * @returns {number|null}
   */
  function numeroDeMoedaBr(texto) {
    if (texto == null || texto === '') return null;
    const limpo = String(texto).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
    const numero = parseFloat(limpo);
    return Number.isFinite(numero) ? numero : null;
  }

  /**
   * Identificador CENSURADO pra log/console/diagnóstico (regra permanente de
   * privacidade). Devolve o apelido estável do Módulo 8 ("cli.xxxx", o mesmo
   * valor sempre no mesmo apelido), nunca o CNPJ, a razão social ou o número
   * do título. Sem o Módulo 8, um marcador fixo -- nunca o valor.
   *
   * @param {unknown} valor CNPJ, número de título, id de acordo...
   * @returns {string}
   */
  function apelidoParaLog(valor) {
    // CNPJ com ou sem pontuação é o MESMO cliente: normaliza pros dígitos,
    // senão viram dois apelidos e os logs não cruzam.
    const texto = String(valor ?? '');
    const chave = /^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/.test(texto.trim()) ? texto.replace(/\D/g, '') : texto;
    try {
      const a = window.__diario?.apelido?.(chave);
      if (typeof a === 'string' && a) return a;
    } catch (erro) {
      /* cai no marcador */
    }
    return 'cli.????';
  }

  /**
   * Lê `nome = [ ... ]` / `{ ... }` de um script da página SEM executar
   * nada: casa colchetes/chaves respeitando texto entre aspas e escape.
   * Serve pro HTML baixado (Módulo 7) e pra página aberta (__TITULOS_PAGOS__,
   * Módulo 12); não depende de como o CRM declara a variável.
   * @returns {*} o valor (JSON.parse) ou undefined se não achou
   */
  function lerVariavelDoScript(doc, nome) {
    // Fronteira antes do nome: 'CLIENTES' não pode casar o fim de 'FILTRO_CLIENTES = {' (devolveria o objeto errado).
    const padrao = new RegExp(`(?<![\\w$])${nome.replace(/[$]/g, '\\$')}\\s*=\\s*[\\[{]`);
    for (const script of doc.querySelectorAll('script:not([src])')) {
      const t = script.textContent || '';
      const i = t.search(padrao);
      if (i < 0) continue;
      const abre = t.indexOf('=', i) + 1 + t.slice(t.indexOf('=', i) + 1).search(/[[{]/);
      const fecha = t[abre] === '[' ? ']' : '}';
      let profundidade = 0;
      let emTexto = null;
      let escapado = false;
      for (let j = abre; j < t.length; j++) {
        const ch = t[j];
        if (emTexto) {
          if (escapado) escapado = false;
          else if (ch === '\\') escapado = true;
          else if (ch === emTexto) emTexto = null;
          continue;
        }
        if (ch === '"' || ch === "'") { emTexto = ch; continue; }
        if (ch === t[abre]) profundidade += 1;
        else if (ch === fecha) {
          profundidade -= 1;
          if (profundidade === 0) return JSON.parse(t.slice(abre, j + 1));
        }
      }
    }
    return undefined;
  }

  /**
   * 'AAAA-MM-DD' (com ou sem hora depois) -> 'DD/MM'; '' se não for data.
   * Única versão do projeto (Módulos 16 e 17 usam esta).
   *
   * @param {string} iso
   * @returns {string}
   */
  function dataCurtaDeIso(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
    return m ? `${m[3]}/${m[2]}` : '';
  }

  /**
   * O sábado e a sexta da semana que contém a data de referência.
   *
   * @param {Date} [referencia] Padrão: hoje.
   * @returns {{inicio: Date, fim: Date, inicioIso: string, fimIso: string}}
   */
  function semanaSabadoASexta(referencia) {
    const base = normalizarData(referencia ?? new Date());
    // getDay(): 0=domingo ... 6=sábado. Dias decorridos desde o sábado:
    // sábado=0, domingo=1, segunda=2, ..., sexta=6.
    const desdeSabado = (base.getDay() + 1) % 7;

    const inicio = normalizarData(new Date(base));
    inicio.setDate(base.getDate() - desdeSabado);

    const fim = normalizarData(new Date(inicio));
    fim.setDate(inicio.getDate() + 6);

    return { inicio, fim, inicioIso: dataIso(inicio), fimIso: dataIso(fim) };
  }

  /**
   * O primeiro nome dentro de um identificador de usuário do CRM.
   *
   * A API do dashboard consolidado devolve DOIS esquemas de identificação na
   * MESMA resposta:
   *
   *   depositos/acordos  -> "isaac.s"      (login: nome.inicial)
   *   promessas/contatos -> "ISAAC.03876"  (código do CRM)
   *
   * Comparar o identificador inteiro acharia a pessoa em duas seções e
   * devolveria R$ 0,00 nas outras, sem erro na tela. O que vem antes do
   * ponto é igual nos dois esquemas.
   *
   * CONFERIDO com dado real: nas quatro seções, nenhum primeiro nome se
   * repete entre os usuários do time.
   *
   * @param {string|null|undefined} usuario
   * @returns {string} Em minúsculas, ou '' se não der pra extrair.
   */
  function primeiroNomeDeUsuario(usuario) {
    return String(usuario ?? '').trim().split('.')[0].toLowerCase();
  }

  /*
   * LISTA DE CLIENTES FILTRADA? (usada pelo Alt+U e pelo diário)
   * Com um filtro do CRM ligado, window.CLIENTES traz só parte da carteira.
   * CONFIRMADO no CRM: o formulário de filtros é GET; filtro ligado vai pro
   * endereço (?cartorio=true&diasCartorio=6&cartorioModo=QUALQUER) e a lista
   * sem filtro não tem parâmetro nenhum. Com o filtro de dia, cada cliente
   * traz titulosNoDiaFiltrado (número); sem ele, null (segunda verificação).
   *
   * diasCartorio/cartorioModo só valem com cartorio=true (o formulário os
   * envia mesmo desligados). Parâmetro DESCONHECIDO com valor conta como
   * filtro: melhor recusar e dizer por quê do que gravar parcial calado.
   */
  const FILTROS_LISTA_LIGA_COM_TRUE = { cartorio: 'Dias de atraso (Cartório)', apenasNovos: 'Apenas novos', bloqueio97: 'Bloqueio 97', comFiador: 'Com fiador' };
  const FILTROS_LISTA_COM_VALOR = { search: 'Buscar', filtroScpc: 'SCPC' };
  const PARAMETROS_DO_FILTRO_DE_DIA = ['diasCartorio', 'cartorioModo'];

  /**
   * @param {object[]} lista window.CLIENTES
   * @param {{busca?: string, pessoas?: string[]}} [opcoes] busca: o
   *   location.search; pessoas: primeiros nomes da carteira (o negociador
   *   de uma delas, "Meus" e "Todos" mantêm a lista completa).
   * @returns {string[]|null} rótulos dos filtros ligados, como na tela; null = lista completa
   */
  function filtrosAtivosNaListaDeClientes(lista, opcoes = {}) {
    const pessoas = Array.isArray(opcoes.pessoas) ? opcoes.pessoas : [];
    const filtros = [];
    new URLSearchParams(opcoes.busca ?? window.location.search ?? '').forEach((valorCru, chave) => {
      const valor = String(valorCru).trim();
      if (chave in FILTROS_LISTA_LIGA_COM_TRUE) {
        if (valor === 'true') filtros.push(FILTROS_LISTA_LIGA_COM_TRUE[chave]);
      } else if (chave in FILTROS_LISTA_COM_VALOR) {
        if (valor !== '') filtros.push(FILTROS_LISTA_COM_VALOR[chave]);
      } else if (chave === 'negociador') {
        // Usuário de quem está na carteira mantém; "SEM_NEGOCIADOR" e outra pessoa, não.
        if (!(valor === '' || valor === 'MEUS' || pessoas.includes(primeiroNomeDeUsuario(valor)))) filtros.push('Negociador');
      } else if (!PARAMETROS_DO_FILTRO_DE_DIA.includes(chave) && valor !== '') {
        filtros.push(`"${chave}"`);
      }
    });
    if (Array.isArray(lista) && lista.some((c) => c && c.titulosNoDiaFiltrado !== null && c.titulosNoDiaFiltrado !== undefined)) {
      filtros.push(FILTROS_LISTA_LIGA_COM_TRUE.cartorio);
    }
    const unicos = [...new Set(filtros)];
    return unicos.length > 0 ? unicos : null;
  }

  /**
   * Número em reais. Aceita null/undefined/NaN devolvendo '--' em vez de
   * "R$ NaN" -- um painel que mostra NaN é pior que um que admite não saber.
   *
   * @param {number|null|undefined} valor
   * @returns {string}
   */
  /**
   * "R$ 1.234,56". `espacoComum`: troca o espaço inseparável do `toLocaleString` por espaço comum (o texto das mensagens e os cartões usam "R$ 770,49"; v1.144.3).
   * Valor que não é número finito vira '--'.
   * @param {unknown} valor
   * @param {{espacoComum?: boolean}} [opcoes]
   */
  function formatarMoeda(valor, { espacoComum = false } = {}) {
    if (typeof valor !== 'number' || !Number.isFinite(valor)) return '--';
    const texto = valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    return espacoComum ? texto.replace(/[\u00a0\u202f]/g, ' ') : texto;
  }

  /**
   * 'AAAA-MM-DD' -> Date ao meio-dia local (convenção do projeto), ou null. VALIDA o dia: 2026-02-31 é null (o Date "corrigiria" para março). Só aceita o texto exato.
   * @param {unknown} iso
   * @returns {Date|null}
   */
  function dataDeIso(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
    return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null;
  }

  // ============================================================
  // PAINÉIS FLUTUANTES: SÓ UM ABERTO POR VEZ
  // ============================================================
  //
  // Só um painel flutuante nosso na tela: abrir qualquer um fecha os demais.
  // Os painéis abrem na mesma posição, então empilhariam. Reposicionar não
  // resolve (a próxima cópia repete o erro); o espaço é EXCLUSIVO.
  //
  // É também o orçamento de tela do projeto: todo painel novo deve passar
  // por aqui.
  const paineisRegistrados = new Map();

  /**
   * Registra o fechador de um painel flutuante.
   *
   * @param {string} nome Identificador do painel (ex.: 'configuracoes').
   * @param {() => void} fechar Função que fecha esse painel.
   */
  function registrarPainel(nome, fechar) {
    paineisRegistrados.set(nome, fechar);
  }

  /**
   * Fecha todos os painéis flutuantes MENOS o que está abrindo.
   *
   * Chamado pelo painel no momento em que ele abre. Erro no fechador de um
   * painel não pode impedir a abertura do outro -- daí o try/catch por
   * item.
   *
   * @param {string} nomeQueAbre
   */
  function fecharOutrosPaineis(nomeQueAbre) {
    paineisRegistrados.forEach((fechar, nome) => {
      if (nome === nomeQueAbre) return;
      try {
        fechar();
      } catch (erro) {
        console.warn(`[Util] Falha ao fechar o painel "${nome}".`, erro);
      }
    });
  }

  // ============================================================
  // REGISTRO DE MÓDULOS CARREGADOS
  // ============================================================
  //
  // Cada módulo se anuncia sozinho, na mesma linha em que seta sua flag
  // (`window.__xCarregado = true`).
  //
  // MODULOS_ESPERADOS é mantida à mão: a página não descobre em runtime
  // quantos @require o Tampermonkey concatenou. Módulo novo: acrescentar o
  // nome aqui; um nome que não bate avisa no console na hora.
  const MODULOS_ESPERADOS = Object.freeze([
    'Utilitários Compartilhados',
    'Aviso de Cobrança',
    'Registrar e Enviar',
    'Fila de Atendimento',
    'Alerta do Cliente',
    'Fila por Prioridade',
    'Progresso da Fila',
    'Alerta de Grupo Econômico',
    'Atalhos de Teclado',
    'Log de Atualização',
    'Contexto Adicional',
    'Diário',
    'Checagem de Retornos',
    'Painel de Configurações',
    'Recebido na Semana',
    'Alertas Gerais',
    'Negociações',
    'Promessa Rápida',
    'Mensagens de Cobrança',
    'DOM dos Atalhos',
    'Envio e Cópia',
    'Busca Rápida',
    'Lembretes de Bloqueio',
    'Meta Semanal',
    'Catálogo de Mensagens',
    'Cenários da Prévia',
    'Editor de Mensagens',
    'Retorno Rápido',
    'Nome Padronizado do Contato',
    'Guia de Implementações',
    'Ponte CRM → Systextil',
    'Plano de Regularização',
    'Plano da Carteira',
    'Plano do Cliente',
    'Verificar no Banco',
    'Aviso de Suspensão',
    'Celular no Systêxtil',
    'Desempenho',
    'Retornos: Núcleo',
    'Retornos: Exportar',
    'Retornos: Importar (núcleo)',
    'Retornos: Importar',
    'Clientes sem dívida',
    'Retornos: Desfecho (núcleo)',
    'Retornos: Desfecho',
  ]);

  const modulosCarregadosRegistrados = new Set();

  /**
   * Cada módulo chama isto na mesma linha em que já seta sua própria flag
   * de "já carreguei" (`window.__xCarregado = true`).
   *
   * @param {string} nome Um dos nomes em MODULOS_ESPERADOS.
   */
  function registrarModuloCarregado(nome) {
    if (!MODULOS_ESPERADOS.includes(nome)) {
      console.warn(
        `[Util] registrarModuloCarregado("${nome}") -- esse nome não está em MODULOS_ESPERADOS. ` +
        'Typo, ou esqueceu de acrescentar o nome novo na lista do Módulo 0?'
      );
    }
    modulosCarregadosRegistrados.add(nome);
  }

  /** @returns {string[]} Nomes que já se anunciaram, na ordem em que chegaram. */
  function modulosCarregados() {
    return Array.from(modulosCarregadosRegistrados);
  }

  /** @returns {string[]} Nomes esperados que ainda não se anunciaram. */
  function modulosFaltando() {
    return MODULOS_ESPERADOS.filter((nome) => !modulosCarregadosRegistrados.has(nome));
  }

  // Precisa vir DEPOIS de modulosCarregadosRegistrados existir.
  registrarModuloCarregado('Utilitários Compartilhados');

  // ============================================================
  // ROTAÇÃO DE FRASES (variar sem soar aleatório)
  // ============================================================
  //
  // Evita o mesmo cliente ler a mesma frase todo dia.
  //
  // A escolha é DETERMINÍSTICA por semente, não sorteada:
  //   - mesmo cliente, dia seguinte  -> frase diferente
  //   - mesmo cliente, mesmo dia     -> frase IDÊNTICA, mesmo apertando
  //                                     Alt+A duas vezes
  //   - clientes diferentes, mesmo dia -> frases diferentes entre si
  //
  // Hash próprio, separado do hashEstavel do Módulo 8: aquele gera os
  // apelidos censurados (cli.xxxx), que não podem mudar. Não unificar.

  /**
   * Hash estável de uma string (FNV-1a). Mesmo texto, mesmo número, sempre
   * -- inclusive entre navegadores e entre dias.
   *
   * @param {string} texto
   * @returns {number} Inteiro não negativo.
   */
  function hashDeFrase(texto) {
    let h = 0x811c9dc5;
    const s = String(texto);
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return Math.abs(h | 0);
  }

  /**
   * Escolhe uma variante de frase de forma estável para a semente dada.
   *
   * @param {string} semente Normalmente `${cnpj}|${dia}`.
   * @param {string[]} variantes Todas com a MESMA firmeza e o mesmo pedido.
   * @returns {string} '' quando não há variante (quem chama decide o que fazer).
   */
  function escolherVariante(semente, variantes) {
    if (!Array.isArray(variantes) || variantes.length === 0) return '';
    if (variantes.length === 1) return variantes[0];
    return variantes[hashDeFrase(semente) % variantes.length];
  }

  // ============================================================
  // EXPORT
  // ============================================================
  // Camada dos POPUPS nossos (painéis, avisos, sobreposição da promessa). O menu dos
  // atalhos do módulo (#sit-quicknav, z-40) fica DENTRO do cabeçalho do CRM
  // (#sit-header, fixed, z-50), então para a página inteira o menu vale 50, o
  // mesmo dos modais. Confirmado no CRM real (diagnóstico censurado, 2026-10-01).
  // 55 passa por cima do menu e do cabeçalho, e fica abaixo dos modais z-60 do
  // CRM (confirmação, upsell de grupo, senha) e do toast z-70 dele. Botões fixos
  // (gatilho do progresso, botão Alerta) NÃO usam esta camada.
  const Z_INDEX_POPUP = 55;

  /**
   * LIMPEZA ÚNICA dos dados dos Contatos do Google (v1.145.0), que saíram do SmartTable: apaga, uma vez por navegador, o banco dos contatos importados do CSV
   * (IndexedDB `smarttable_contatos_google`) e as chaves do `localStorage` que aqueles módulos guardavam (metadados e modo da importação, índice de telefones e o
   * Client ID do Google). Decisão do usuário, 01/12/2026. Nada é enviado nem registrado. O token do Google nunca foi guardado (só em memória). A marca só é
   * gravada depois de o banco ser apagado (se outra aba o mantiver aberto, tenta de novo na próxima carga). Pode ser removida numa versão futura.
   */
  const MARCA_LIMPEZA_CONTATOS_GOOGLE = 'smarttable_limpeza_contatos_google_v1';
  function limparResiduosDosContatosDoGoogle() {
    try {
      if (localStorage.getItem(MARCA_LIMPEZA_CONTATOS_GOOGLE)) return;
      ['smarttable_contatos_google_meta_v1', 'smarttable_contatos_google_modo_v1', 'smarttable_google_contacts_client_id_v1'].forEach((chave) => localStorage.removeItem(chave));
      const indices = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const chave = localStorage.key(i);
        if (chave && chave.startsWith('smarttable_phone_index_v1__')) indices.push(chave);
      }
      indices.forEach((chave) => localStorage.removeItem(chave));
      const marcar = () => { try { localStorage.setItem(MARCA_LIMPEZA_CONTATOS_GOOGLE, '1'); } catch (_) { /* sem espaço: tenta de novo na próxima carga */ } };
      // Sem IndexedDB (navegador sem suporte) não pode ter banco antigo: nada a apagar e nenhuma marca a gravar.
      if (typeof window.indexedDB === 'undefined' || typeof window.indexedDB.deleteDatabase !== 'function') return;
      const pedido = window.indexedDB.deleteDatabase('smarttable_contatos_google');
      pedido.onsuccess = marcar; // erro ou bloqueio: sem marca, a próxima carga repete
    } catch (_) {
      /* armazenamento indisponível: nada a limpar */
    }
  }
  limparResiduosDosContatosDoGoogle();
  carregarListaDeClientes();

  window.__smartTableUtil = {
    Z_INDEX_POPUP,
    normalizarData,
    toast,
    colocarNaPilha,
    margemMenuLateral,
    alturaCabecalho,
    acompanharMenuLateral,
    esperar,
    montarUrlCliente,
    naPaginaDoCliente,
    naListaDeClientes,
    lerClientesDaResposta,
    carregarListaDeClientes,
    ENDERECO_DADOS_DA_LISTA,
    EVENTO_LISTA_DE_CLIENTES,
    criarDiv,
    normalizarCelular,
    chaveDoCelular,
    chaveCelularValido,
    celularMovelCompleto,
    no,
    icone,
    agendarPorQuadro,
    escolherTituloRepresentativo,
    config,
    registrarPainel,
    fecharOutrosPaineis,
    registrarModuloCarregado,
    modulosCarregados,
    modulosFaltando,
    MODULOS_ESPERADOS,
    escolherVariante,
    dataIso,
    dataCurtaDeIso,
    apelidoParaLog,
    numeroDeMoedaBr,
    cnpjCompleto,
    cnpjDaPagina,
    cnpjCompletoDaPagina,
    semAcento,
    lerVariavelDoScript,
    semanaSabadoASexta,
    primeiroNomeDeUsuario,
    filtrosAtivosNaListaDeClientes,
    formatarMoeda,
    dataDeIso,
    DIAS_AVISO_SUSPENSAO_SCPC_MIN,
    DIAS_AVISO_SUSPENSAO_SCPC_MAX,
    DIAS_ULTIMO_DIA_SUSPENSAO_SCPC,
  };
})();
