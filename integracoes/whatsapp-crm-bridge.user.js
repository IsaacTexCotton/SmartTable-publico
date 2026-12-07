// ==UserScript==
// @name         SmartTable — Ponte WhatsApp Web / CRM
// @namespace    https://github.com/IsaacTexCotton/SmartTable
// @version      0.5.4
// @description  Transfere, por clique explícito, o telefone visível ou o nome da conversa (WhatsApp Web ou botão do WhatsApp Desktop) para a busca do SmartTable no CRM, com busca em cascata (telefone, raiz do CNPJ, razão social). O botão do Desktop entrega na aba do CRM já aberta, por um canal local (127.0.0.1).
// @match        https://web.whatsapp.com/*
// @match        https://texhub.texcotton.com.br/crm/*
// @updateURL    https://raw.githubusercontent.com/IsaacTexCotton/SmartTable-publico/main/integracoes/whatsapp-crm-bridge.user.js
// @downloadURL  https://raw.githubusercontent.com/IsaacTexCotton/SmartTable-publico/main/integracoes/whatsapp-crm-bridge.user.js
// @run-at       document-idle
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addValueChangeListener
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// @grant        unsafeWindow
// ==/UserScript==

(function () {
  'use strict';

  const NS = 'smarttable.whatsapp.crm.v1';
  const KEY_PEDIDO = NS + '.pedido';
  const KEY_RESULTADO = NS + '.resultado';
  const KEY_CONSUMIDOR = NS + '.consumidor';
  const EVENTO_BUSCA = 'smarttable:buscar-celular-whatsapp';
  // Marcador na URL usado pelo botão do WhatsApp Desktop (integracoes/whatsapp-desktop/nucleo.py, MARCADOR).
  const MARCADOR_BUSCA = 'smarttable-busca=';
  // Cascata (v0.4.0): a lista de termos vai ao Módulo 24, que tenta um por vez e só passa ao próximo se o
  // anterior não achar ninguém. origem -> tipo do termo. Os mesmos nomes valem em nucleo.py e no Módulo 24.
  const TIPO_POR_ORIGEM = { telefone: 'telefone', raiz: 'nome', razao: 'nome', nome: 'nome', palavra: 'nome' };
  const MAX_TERMOS = 4;
  const MAX_IDADE_MS = 2 * 60 * 1000;
  // Canal local com o botão do WhatsApp Desktop (integracoes/whatsapp-desktop/canal.py, PORTA e CABECALHO).
  const CANAL_URL = 'http://127.0.0.1:47615';
  const CANAL_CABECALHO = { 'X-SmartTable': '1' };
  // Identidade desta aba: se mais de uma aba do CRM receber a solicitação,
  // somente uma deve abrir a busca.
  const ID_ABA = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 12);
  const hostname = window.location.hostname;

  // Medição do canal com o botão do Desktop (ponte 0.5.3): imprime no console da aba do CRM só o nome fixo da etapa
  // e um número (segundos, contagem ou código HTTP), nunca termo, telefone, nome nem endereço (regra 2 do AGENTS.md).
  // Etapa fora da lista ou valor que não seja número finito é ignorado. Só marca eventos (pedido, falha de escuta);
  // a consulta longa que termina vazia a cada ~25 s não imprime nada.
  const ETAPAS_MEDICAO = new Set([
    'escuta-iniciada', 'escuta-falhou', 'escuta-status', 'escuta-voltou', 'pedido-pegou', 'smarttable-pronto',
    'entrega-ok', 'entrega-falhou', 'entrega-pagina-saiu', 'confirmacao-resposta', 'confirmacao-erro', 'aba-saindo-com-pedido',
  ]);
  function medir(etapa, valor, unidade = 's') {
    if (!ETAPAS_MEDICAO.has(etapa) || typeof valor !== 'number' || !Number.isFinite(valor)) return;
    try {
      console.log('[ponte] ' + etapa + ': ' + (unidade === 's' ? valor.toFixed(2) : String(valor)) + unidade);
    } catch { /* console indisponível: a medição nunca atrapalha a busca */ }
  }
  const emSegundos = (desde) => (Date.now() - desde) / 1000;
  const abaVisivel = () => (document.visibilityState === 'visible' ? 1 : 0);

  function normalizarTelefone(valor) {
    let digitos = String(valor ?? '').replace(/\D/g, '');
    if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
      digitos = digitos.slice(2);
    }
    return digitos.length === 10 || digitos.length === 11 ? digitos : '';
  }

  function visivel(elemento) {
    if (!elemento) return false;
    const estilo = window.getComputedStyle(elemento);
    const retangulo = elemento.getBoundingClientRect();
    return estilo.display !== 'none'
      && estilo.visibility !== 'hidden'
      && retangulo.width > 0
      && retangulo.height > 0;
  }

  function telefoneNoTexto(texto) {
    const achados = new Set();
    const padrao = /\+?\s*(?:55[\s().-]*)?(?:\(?\d{2}\)?[\s.-]*)?\d{4,5}[\s.-]?\d{4}/g;
    for (const correspondencia of String(texto ?? '').matchAll(padrao)) {
      const telefone = normalizarTelefone(correspondencia[0]);
      if (telefone) achados.add(telefone);
    }
    return [...achados];
  }

  function obterTelefoneDaConversa() {
    const main = document.querySelector('#main');
    if (!main) return { erro: 'Abra uma conversa individual antes de buscar no SmartTable.' };

    const header = main.querySelector('header');
    if (!header) return { erro: 'Não consegui identificar o cabeçalho da conversa atual.' };

    // Não tenta adivinhar um cliente a partir dos participantes de um grupo.
    // Os marcadores do WhatsApp variam; prioriza atributos estruturais e rótulos
    // de ação, sem inferir a partir do nome livre do grupo.
    const marcadorGrupo = header.querySelector(
      '[data-testid="group-info"], [data-testid="group-info-header"], [data-testid="default-group"], [data-icon="default-group"]'
    );
    const rotuloGrupo = [header, ...header.querySelectorAll('[title], [aria-label]')]
      .flatMap((elemento) => [
        elemento.getAttribute?.('title') || '',
        elemento.getAttribute?.('aria-label') || '',
      ])
      .some((rotulo) => /(?:group info|group details|view group|informações do grupo|dados do grupo|ver informações do grupo)/i.test(rotulo));
    if (marcadorGrupo || rotuloGrupo) {
      return { erro: 'Esta parece ser uma conversa em grupo. Abra a conversa individual do cliente e tente novamente.' };
    }

    const candidatos = new Set();
    const adicionar = (texto) => {
      for (const numero of telefoneNoTexto(texto)) candidatos.add(numero);
    };

    // Primeiro, atributos e links do cabeçalho da conversa — nunca mensagens.
    for (const elemento of [header, ...header.querySelectorAll('[title], [aria-label], a[href]')]) {
      adicionar(elemento.getAttribute?.('title'));
      adicionar(elemento.getAttribute?.('aria-label'));
      const href = elemento.getAttribute?.('href') || '';
      if (/^(tel:|https?:\/\/wa\.me\/)/i.test(href)) adicionar(href);
    }
    adicionar(header.textContent);

    // Se o número não aparece no cabeçalho, aceita apenas painel/modal de
    // informações visível. Não percorre a lista de chats nem o histórico.
    if (candidatos.size === 0) {
      const paines = [
        ...document.querySelectorAll('[role="dialog"], [data-testid*="drawer"], aside'),
      ].filter(visivel).filter((el) =>
        !el.closest('#pane-side')
        && !el.querySelector('#pane-side')
        && !el.querySelector('#main')
      );

      for (const painel of paines) {
        for (const elemento of [painel, ...painel.querySelectorAll('[title], [aria-label], a[href]')]) {
          adicionar(elemento.getAttribute?.('title'));
          adicionar(elemento.getAttribute?.('aria-label'));
          const href = elemento.getAttribute?.('href') || '';
          if (/^(tel:|https?:\/\/wa\.me\/)/i.test(href)) adicionar(href);
        }
        adicionar(painel.textContent);
      }
    }

    if (candidatos.size === 0) {
      return { erro: 'Telefone não visível. Abra os dados do contato no WhatsApp e tente novamente.' };
    }
    if (candidatos.size > 1) {
      return { erro: 'Encontrei mais de um telefone na área visível. Confira a conversa individual e tente novamente.' };
    }
    return { telefone: [...candidatos][0] };
  }

  // Lê somente o nome primário do cabeçalho; nunca procura nomes no histórico.
  function nomeVisivelDoCabecalho(header) {
    const seletores = [
      '[data-testid="conversation-info-header-chat-title"]',
      'span[dir="auto"][title]',
      'span[dir="auto"]',
      '[title]',
    ];
    const rotuloInterface = /^(?:pesquisar|search|chamada de voz|chamada de vídeo|voice call|video call|ligação|mais opções|more options|dados do contato|contact info|online|digitando\.\.\.|typing\.\.\.)$/i;
    for (const seletor of seletores) {
      for (const elemento of header.querySelectorAll(seletor)) {
        // O WhatsApp pode envolver o título da conversa em um controle clicável.
        // Aceita seletores específicos do título; os genéricos seguem ignorando botões.
        const seletorDoTitulo = seletor === '[data-testid="conversation-info-header-chat-title"]'
          || seletor === 'span[dir="auto"][title]';
        if (!seletorDoTitulo && elemento.closest('button,[role="button"]')) continue;
        const nome = String(elemento.getAttribute('title') || elemento.textContent || '')
          .replace(/\s+/g, ' ').trim();
        if (!nome || nome.length > 160 || rotuloInterface.test(nome)) continue;
        if (telefoneNoTexto(nome).length) continue;
        return nome;
      }
    }
    return '';
  }

  // Termos de busca pelo nome da conversa, na ordem de tentativa. No padrão "Razão Social - raiz CNPJ - UF -
  // responsável": a raiz (oito dígitos), a razão social e a primeira palavra. Fora do padrão: o nome inteiro e a
  // primeira palavra. Sem repetir termo (sem diferenciar maiúsculas) e sem passar de 100 caracteres.
  function termosPorNome(nome) {
    const texto = String(nome ?? '').replace(/\s+/g, ' ').trim();
    if (!texto) return [];
    const termos = [];
    const adicionar = (origem, valor) => {
      const v = String(valor ?? '').replace(/\s+/g, ' ').trim();
      if (v.length < 2 || v.length > 100) return;
      if (termos.some((t) => t.valor.toLowerCase() === v.toLowerCase())) return;
      termos.push({ origem, valor: v });
    };
    const partes = texto.split(/\s+-\s+/);
    if (partes.length >= 3) {
      const raiz = partes[1].trim();
      const digitos = raiz.replace(/\D/g, '');
      if (/^[\d.\s]+$/.test(raiz) && digitos.length === 8) adicionar('raiz', digitos);
      adicionar('razao', partes[0]);
    } else {
      adicionar('nome', texto);
    }
    adicionar('palavra', texto.match(/^[^\s]+/)?.[0] || '');
    return termos;
  }

  // Devolve {tipo, valor, consultas}: tipo e valor são do 1º termo (formato antigo); consultas é a cascata
  // [{origem, valor}] (telefone, se houver; depois os termos do nome da conversa).
  function obterConsultaDaConversa() {
    const leitura = obterTelefoneDaConversa();
    const consultas = [];
    if (leitura.telefone) {
      consultas.push({ origem: 'telefone', valor: leitura.telefone });
    } else if (/conversa em grupo|mais de um telefone/i.test(leitura.erro || '')) {
      // Nunca contorna a proteção de grupos nem resolve múltiplos telefones por adivinhação.
      return leitura;
    }

    const header = document.querySelector('#main header');
    if (header) consultas.push(...termosPorNome(nomeVisivelDoCabecalho(header)));
    if (consultas.length === 0) {
      if (!header) return { erro: leitura.erro || 'Não consegui identificar o cabeçalho da conversa atual.' };
      return { erro: 'Não consegui ler o nome no cabeçalho da conversa. Recarregue o WhatsApp e tente novamente.' };
    }
    const limitadas = consultas.slice(0, MAX_TERMOS);
    return { tipo: TIPO_POR_ORIGEM[limitadas[0].origem], valor: limitadas[0].valor, consultas: limitadas };
  }

  function mostrarAvisoWhatsapp(mensagem, ancora) {
    const id = 'smarttable-whatsapp-bridge-status';
    let aviso = document.getElementById(id);
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.id = id;
      Object.assign(aviso.style, {
        position: 'fixed',
        right: '20px',
        bottom: '20px',
        zIndex: '2147483647',
        maxWidth: '360px',
        padding: '12px 16px',
        borderRadius: '8px',
        background: '#16232F',
        color: '#fff',
        boxShadow: '0 4px 16px rgba(0,0,0,.25)',
        font: '13px/1.45 system-ui, sans-serif',
      });
      document.body.appendChild(aviso);
    }
    aviso.textContent = mensagem;
    if (ancora) aviso.dataset.requestId = ancora;
    clearTimeout(aviso._smartTableTimer);
    aviso._smartTableTimer = window.setTimeout(() => aviso.remove(), 6500);
  }

  function iniciarWhatsapp() {
    let ultimoPedidoId = null;
    let botao = null;
    let timeoutPedido = null;

    function criarBotao(header) {
      if (document.getElementById('smarttable-whatsapp-crm-button')) return;
      botao = document.createElement('button');
      botao.id = 'smarttable-whatsapp-crm-button';
      botao.type = 'button';
      botao.textContent = 'Buscar no SmartTable';
      botao.title = 'Tenta o telefone visível e, se não houver, identifica o cliente pelo nome da conversa.';
      Object.assign(botao.style, {
        marginInline: '8px',
        padding: '7px 10px',
        border: '1px solid #b7c8c2',
        borderRadius: '8px',
        background: '#e8f5ee',
        color: '#174b35',
        font: '600 12px system-ui, sans-serif',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      });
      botao.addEventListener('click', () => {
        const encontrado = obterConsultaDaConversa();
        if (encontrado.erro) {
          mostrarAvisoWhatsapp(encontrado.erro);
          return;
        }
        const pedido = {
          id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 10),
          tipo: encontrado.tipo,
          valor: encontrado.valor,
          // Mantém o campo antigo para abas que ainda executem a ponte 0.1.x.
          ...(encontrado.tipo === 'telefone' ? { telefone: encontrado.valor } : {}),
          alternativas: encontrado.consultas,
          criadoEm: Date.now(),
        };
        ultimoPedidoId = pedido.id;
        botao.disabled = true;
        botao.textContent = 'Enviando busca…';
        try {
          GM_setValue(KEY_PEDIDO, pedido);
          mostrarAvisoWhatsapp('Identificação enviada; aguardando o CRM.', pedido.id);
          clearTimeout(timeoutPedido);
          timeoutPedido = window.setTimeout(() => {
            if (ultimoPedidoId !== pedido.id) return;
            const pendente = GM_getValue(KEY_PEDIDO, null);
            if (pendente?.id === pedido.id) GM_setValue(KEY_PEDIDO, null);
            if (botao) {
              botao.disabled = false;
              botao.textContent = 'Buscar no SmartTable';
            }
            mostrarAvisoWhatsapp('O CRM não confirmou a solicitação. Deixe uma página do CRM aberta e tente novamente.');
          }, 20000);
        } catch {
          botao.disabled = false;
          botao.textContent = 'Buscar no SmartTable';
          mostrarAvisoWhatsapp('Não consegui comunicar com a ponte do SmartTable. Verifique o gerenciador de userscripts.');
        }
      });
      header.appendChild(botao);
    }

    function atualizarBotao() {
      const header = document.querySelector('#main header');
      if (!header) {
        botao?.remove();
        botao = null;
        return;
      }
      criarBotao(header);
      const existente = document.getElementById('smarttable-whatsapp-crm-button');
      if (existente && existente.parentElement !== header) header.appendChild(existente);
      botao = existente || botao;
    }

    GM_addValueChangeListener(KEY_RESULTADO, (_chave, _antigo, novo) => {
      if (!novo || novo.id !== ultimoPedidoId) return;
      clearTimeout(timeoutPedido);
      if (botao) {
        botao.disabled = false;
        botao.textContent = 'Buscar no SmartTable';
      }
      mostrarAvisoWhatsapp(novo.mensagem || (novo.ok ? 'Solicitação concluída no CRM.' : 'Não foi possível iniciar a busca no CRM.'));
    });

    let atualizacaoAgendada = false;
    const observador = new MutationObserver(() => {
      if (atualizacaoAgendada) return;
      atualizacaoAgendada = true;
      window.requestAnimationFrame(() => {
        atualizacaoAgendada = false;
        if (document.documentElement.isConnected) atualizarBotao();
      });
    });
    observador.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('pagehide', () => {
      clearTimeout(timeoutPedido);
      observador.disconnect();
      const aviso = document.getElementById('smarttable-whatsapp-bridge-status');
      if (aviso?._smartTableTimer) clearTimeout(aviso._smartTableTimer);
    }, { once: true });
    atualizarBotao();
  }

  // Mesmas regras para o pedido do WhatsApp Web e para o marcador do WhatsApp Desktop.
  function validarConsulta(origem, valorOriginal) {
    const tipo = Object.prototype.hasOwnProperty.call(TIPO_POR_ORIGEM, origem) ? TIPO_POR_ORIGEM[origem] : '';
    const valor = tipo === 'telefone'
      ? normalizarTelefone(valorOriginal)
      : String(valorOriginal ?? '').replace(/\s+/g, ' ').trim();
    if (!tipo || !valor
      || (tipo === 'nome' && valor.length > 100)
      || (origem === 'raiz' && !/^\d{8}$/.test(valor))) {
      return { erro: tipo === 'nome' ? 'O nome recebido não é válido para pesquisa.' : 'O telefone recebido não é válido para pesquisa.' };
    }
    return { origem, tipo, valor };
  }

  // Uma lista inválida (um item que seja) é recusada inteira.
  function validarLista(brutas) {
    if (!Array.isArray(brutas) || brutas.length === 0) return { erro: 'A busca recebida não tem nenhum termo.' };
    if (brutas.length > MAX_TERMOS) return { erro: 'A busca recebida tem termos demais.' };
    const consultas = [];
    for (const bruta of brutas) {
      const consulta = validarConsulta(bruta?.origem, bruta?.valor);
      if (consulta.erro) return consulta;
      consultas.push(consulta);
    }
    return { consultas };
  }

  function iniciarCrm() {
    let processandoId = null;
    let encerrado = false;
    let pedidoDesde = null; // início do pedido do botão que esta aba está entregando (para medir)
    window.addEventListener('pagehide', () => {
      encerrado = true;
      if (pedidoDesde !== null) medir('aba-saindo-com-pedido', emSegundos(pedidoDesde));
    }, { once: true });
    const pagina = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

    // Espera o Módulo 24 e dispara a Busca Rápida. Devolve {ok, mensagem}, ou null se a aba fechou.
    async function entregarAoSmartTable(consultas) {
      const inicioEspera = Date.now();
      const limite = Date.now() + 10000;
      while (!encerrado && Date.now() < limite && typeof pagina.__buscaRapida?.buscarCelularExterno !== 'function') {
        await new Promise((resolver) => window.setTimeout(resolver, 200));
      }
      if (encerrado) return null;
      medir('smarttable-pronto', emSegundos(inicioEspera));
      if (typeof pagina.__buscaRapida?.buscarCelularExterno !== 'function') {
        return { ok: false, mensagem: 'SmartTable não está pronto nesta página do CRM. Atualize a página e tente novamente.' };
      }
      try {
        // Prefixos mantêm o detail como string entre contextos do userscript. Módulo 24 com cascata
        // (buscarComAlternativas) recebe a lista; um mais antigo recebe só o primeiro termo, como antes.
        const primeira = consultas[0];
        const detalhe = typeof pagina.__buscaRapida?.buscarComAlternativas === 'function'
          ? 'lista:' + JSON.stringify(consultas.map(({ origem, valor }) => ({ origem, valor })))
          : (primeira.tipo === 'nome' ? 'nome:' : 'telefone:') + primeira.valor;
        const evento = new pagina.CustomEvent(EVENTO_BUSCA, { detail: detalhe });
        pagina.document.dispatchEvent(evento);
        if (!pagina.document.getElementById('smarttable-busca-rapida')) {
          return { ok: false, mensagem: 'O SmartTable recebeu o pedido, mas não abriu a busca. Atualize o CRM e tente novamente.' };
        }
        return { ok: true, mensagem: 'Identificação transferida ao CRM. Confira a busca do SmartTable.' };
      } catch {
        return { ok: false, mensagem: 'Falha ao entregar a identificação ao SmartTable.' };
      }
    }

    // Botão do WhatsApp Desktop (integracoes/whatsapp-desktop/): abre esta aba com
    // #smarttable-busca=<origem>:<valor> (repetido, um por termo da cascata). O marcador sai da barra de
    // endereço assim que a ponte carrega, antes de qualquer espera, e só esta aba o tem: não passa pelo
    // armazenamento do gerenciador nem pela trava entre abas.
    async function processarMarcadorDaUrl() {
      const hash = window.location.hash || '';
      if (!hash.startsWith('#' + MARCADOR_BUSCA)) return;
      // O marcador só sai da barra depois da entrega (ou se for inválido): se o CRM recarregar a página no meio,
      // a página nova ainda o encontra. Apagá-lo antes fazia a busca sumir sem aviso (relato de 04/12/2026).
      const limparMarcador = () => {
        try {
          window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        } catch { /* sem replaceState a busca ainda acontece; o termo só fica na barra */ }
      };
      let textos = [];
      try {
        textos = hash.slice(1).split('&')
          .filter((parte) => parte.startsWith(MARCADOR_BUSCA))
          .map((parte) => decodeURIComponent(parte.slice(MARCADOR_BUSCA.length)));
      } catch {
        limparMarcador();
        mostrarAvisoWhatsapp('O endereço aberto pelo WhatsApp Desktop veio corrompido. Clique no botão de novo.');
        return;
      }
      if (textos.some((texto) => texto.indexOf(':') <= 0)) {
        limparMarcador();
        mostrarAvisoWhatsapp('O endereço aberto pelo WhatsApp Desktop não tem o tipo da busca. Clique no botão de novo.');
        return;
      }
      const validada = validarLista(textos.map((texto) => {
        const separador = texto.indexOf(':');
        return { origem: texto.slice(0, separador), valor: texto.slice(separador + 1) };
      }));
      if (validada.erro) {
        limparMarcador();
        mostrarAvisoWhatsapp(validada.erro);
        return;
      }
      const resultado = await entregarAoSmartTable(validada.consultas);
      if (resultado) limparMarcador(); // null = a página está saindo: o marcador fica para a página seguinte
      if (resultado && !resultado.ok) mostrarAvisoWhatsapp(resultado.mensagem);
    }

    // Botão do WhatsApp Desktop, 2º caminho (preferido): em vez de abrir uma aba nova, o botão entrega a busca a esta
    // aba, que já está aberta. Esta aba fica pendurada numa consulta longa a 127.0.0.1 (só o gerenciador de userscripts
    // fala com ele; a página do CRM não). Sem o botão rodando a consulta falha na hora e tenta de novo depois.
    function escutarBotaoDesktop() {
      if (typeof GM_xmlhttpRequest !== 'function') return;
      let falhas = 0;
      let falhouDesde = null;
      function tentarDepois() {
        falhas += 1;
        if (falhouDesde === null) falhouDesde = Date.now();
        medir('escuta-falhou', falhas, '');
        if (!encerrado) window.setTimeout(escutar, Math.min(10000, 2000 * falhas));
      }
      function escutaOk() {
        if (falhouDesde !== null) medir('escuta-voltou', emSegundos(falhouDesde));
        falhas = 0;
        falhouDesde = null;
      }
      // ok=false avisa o botão de que a aba pegou o pedido mas NÃO conseguiu entregá-lo à Busca Rápida: ele então abre
      // uma aba nova em vez de dar o clique por atendido (antes a falha ficava só num aviso de 6,5 s na aba do CRM).
      function confirmar(id, ok = true) {
        GM_xmlhttpRequest({
          method: 'POST',
          // Com a entrega ok, leva o título desta aba: o botão a acha na lista de abas do Chrome por ele para trazê-la
          // para a frente (fica só em memória no botão, nunca impresso nem gravado). Título pode ter nome de cliente.
          url: CANAL_URL + '/recebido?id=' + encodeURIComponent(id)
            + (ok ? '&t=' + encodeURIComponent(String(document.title || '').slice(0, 300)) : '&ok=0'),
          headers: CANAL_CABECALHO,
          timeout: 5000,
          onload: (resposta) => medir('confirmacao-resposta', Number(resposta?.status), ''),
          onerror: () => medir('confirmacao-erro', 0, ''),
          ontimeout: () => medir('confirmacao-erro', 5, 's'),
        });
      }
      async function receber(texto) {
        let pedido = null;
        try { pedido = JSON.parse(texto); } catch { return; }
        const id = typeof pedido?.id === 'string' ? pedido.id : '';
        const validada = validarLista(pedido?.consultas);
        if (!id) return;
        medir('pedido-pegou', abaVisivel(), '');
        if (validada.erro) {
          confirmar(id);
          mostrarAvisoWhatsapp(validada.erro);
          return;
        }
        pedidoDesde = Date.now();
        const resultado = await entregarAoSmartTable(validada.consultas);
        const duracao = emSegundos(pedidoDesde);
        pedidoDesde = null;
        if (resultado === null) { // a aba fechou: sem confirmação o botão abre uma aba nova
          medir('entrega-pagina-saiu', duracao);
          return;
        }
        medir(resultado.ok === true ? 'entrega-ok' : 'entrega-falhou', duracao);
        confirmar(id, resultado.ok === true);
        if (!resultado.ok) mostrarAvisoWhatsapp(resultado.mensagem);
      }
      function escutar() {
        if (encerrado) return;
        try {
          GM_xmlhttpRequest({
            method: 'GET',
            url: CANAL_URL + '/espera',
            headers: CANAL_CABECALHO,
            timeout: 40000,
            onload: (resposta) => {
              if (resposta.status === 200) {
                escutaOk();
                void receber(resposta.responseText).finally(escutar);
              } else if (resposta.status === 204) {
                escutaOk();
                escutar(); // sem timer: aba em segundo plano não pode ser atrasada
              } else {
                medir('escuta-status', Number(resposta.status), '');
                tentarDepois();
              }
            },
            onerror: tentarDepois,
            ontimeout: tentarDepois,
          });
        } catch { tentarDepois(); }
      }
      medir('escuta-iniciada', abaVisivel(), '');
      escutar();
    }

    async function processarPedido(pedido) {
      if (!pedido || typeof pedido !== 'object' || !pedido.id) return;
      if (pedido.id === processandoId) return;
      if (Date.now() - Number(pedido.criadoEm) > MAX_IDADE_MS) {
        GM_setValue(KEY_RESULTADO, { id: pedido.id, ok: false, mensagem: 'A solicitação expirou. Clique novamente no WhatsApp.' });
        GM_setValue(KEY_PEDIDO, null);
        return;
      }

      // Compatível com pedidos antigos (campo "telefone") durante atualizações.
      // Pedido novo traz "alternativas" (cascata); o antigo, só tipo e valor (tipo "nome" = nome da conversa).
      const validada = validarLista(Array.isArray(pedido.alternativas) && pedido.alternativas.length > 0
        ? pedido.alternativas
        : [{ origem: pedido.tipo || 'telefone', valor: pedido.valor ?? pedido.telefone ?? '' }]);
      if (validada.erro) {
        GM_setValue(KEY_RESULTADO, { id: pedido.id, ok: false, mensagem: validada.erro });
        GM_setValue(KEY_PEDIDO, null);
        return;
      }

      // Todas as abas do CRM recebem a mesma mudança GM. Escalonar a
      // reivindicação e reler o lock evita processar a mesma solicitação em
      // várias abas abertas simultaneamente.
      await new Promise((resolver) => window.setTimeout(resolver, 40 + Math.random() * 120));
      if (encerrado) return;
      const consumidorAtual = GM_getValue(KEY_CONSUMIDOR, null);
      if (consumidorAtual?.pedidoId === pedido.id
        && Number(consumidorAtual.expiraEm) > Date.now()
        && consumidorAtual.tabId !== ID_ABA) return;

      GM_setValue(KEY_CONSUMIDOR, {
        pedidoId: pedido.id,
        tabId: ID_ABA,
        expiraEm: Date.now() + MAX_IDADE_MS,
      });
      await new Promise((resolver) => window.setTimeout(resolver, 40 + Math.random() * 60));
      const consumidorConfirmado = GM_getValue(KEY_CONSUMIDOR, null);
      if (consumidorConfirmado?.pedidoId !== pedido.id || consumidorConfirmado.tabId !== ID_ABA) return;

      processandoId = pedido.id;
      try {
        const resultado = await entregarAoSmartTable(validada.consultas);
        // Aba fechada no meio: deixa o pedido para outra aba do CRM.
        if (!resultado) return;
        GM_setValue(KEY_RESULTADO, { id: pedido.id, ...resultado });
        GM_setValue(KEY_PEDIDO, null);
      } catch {
        GM_setValue(KEY_RESULTADO, { id: pedido.id, ok: false, mensagem: 'Falha ao entregar a identificação ao SmartTable.' });
        GM_setValue(KEY_PEDIDO, null);
      } finally {
        processandoId = null;
      }
    }

    GM_addValueChangeListener(KEY_PEDIDO, (_chave, _antigo, novo) => {
      if (novo) void processarPedido(novo);
    });

    // Cobre o caso em que o CRM estava fechado quando o botão foi clicado.
    const pendente = GM_getValue(KEY_PEDIDO, null);
    if (pendente) void processarPedido(pendente);

    void processarMarcadorDaUrl();
    escutarBotaoDesktop();
  }

  if (hostname === 'web.whatsapp.com') {
    iniciarWhatsapp();
  } else if (hostname === 'texhub.texcotton.com.br' && /^\/crm(?:\/|$)/.test(window.location.pathname)) {
    iniciarCrm();
  }

  // Exposto apenas para testes locais em que o harness define ST_TEST_MODE.
  if (typeof window !== 'undefined' && window.ST_TEST_MODE === true) {
    window.__smartTableWhatsappBridgeTest = Object.freeze({
      normalizarTelefone,
      telefoneNoTexto,
      obterTelefoneDaConversa,
      nomeVisivelDoCabecalho,
      termosPorNome,
      obterConsultaDaConversa,
      validarConsulta,
      validarLista,
    });
  }
})();