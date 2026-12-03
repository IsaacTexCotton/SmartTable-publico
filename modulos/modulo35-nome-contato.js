/* =========================================================================
 * MÓDULO 35: NOME PADRONIZADO DO CONTATO
 * Monta no perfil do cliente o nome para cadastro no WhatsApp/Google Contacts.
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__nomeContatoCarregado) return;
  window.__nomeContatoCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Nome Padronizado do Contato');

  const ID_CAMPO = 'smarttable-nome-padronizado';
  const ID_LAYOUT_RETORNO = 'smarttable-retorno-layout';
  let observador = null;

  function texto(valor) {
    return String(valor || '').replace(/\s+/g, ' ').trim();
  }

  // O CRM mostra o CNPJ de raiz iniciada em 0 sem o zero (13 dígitos): completa antes de tirar a raiz.
  function raizCnpj(valor) {
    return window.__smartTableUtil.cnpjCompleto(valor).slice(0, 8);
  }

  function limparCnpjDaRazao(razao) {
    let nome = texto(razao)
      .replace(/\bCNPJ\s*[:#-]?\s*\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/gi, ' ')
      .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, ' ')
      .replace(/\(\s*\)/g, ' ')
      .replace(/\s*[-–—]\s*[-–—]\s*/g, ' - ')
      .replace(/^\s*[-–—]\s*|\s*[-–—]\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    const sufixoSocietario = /([^\s])[\s,;:/-]+(?:EMPRESA\s+INDIVIDUAL\s+DE\s+RESPONSABILIDADE\s+LIMITADA|SOCIEDADE\s+LIMITADA\s+UNIPESSOAL|EMPRESA\s+DE\s+PEQUENO\s+PORTE|MICROEMPRESA|LIMITADA|EIRELI|LTDA|LTA|EPP|MEI|SLU|S\s*\/\s*A|S\.?\s*A|S\s*\/\s*S|S\.?\s*S|SCP|SCS|SCA|SNC|EI)\.?\s*$/i;
    let nomeSemSufixo = nome.match(sufixoSocietario);
    while (nomeSemSufixo) {
      nome = nome.replace(sufixoSocietario, '$1').trim();
      nomeSemSufixo = nome.match(sufixoSocietario);
    }
    return nome;
  }

  function elemento(tag, classe, conteudo) {
    const item = document.createElement(tag);
    if (classe) item.className = classe;
    if (conteudo !== undefined) item.textContent = conteudo;
    return item;
  }

  function obterGradePerfil() {
    const layout = document.getElementById(ID_LAYOUT_RETORNO);
    const gradeDoLayout = layout?.nextElementSibling;
    if (gradeDoLayout && gradeDoLayout.querySelector('#resp-nome-valor')) return gradeDoLayout;

    const gradeMarcada = document.querySelector('[data-smt-retorno-grade="true"]');
    if (gradeMarcada) return gradeMarcada;

    const gradeOriginal = document.getElementById('perfil-restante');
    if (gradeOriginal) return gradeOriginal;

    const responsavel = document.getElementById('resp-nome-valor');
    return responsavel?.parentElement?.parentElement || null;
  }

  // A razão social só muda quando a lista de títulos (ou a raiz) muda, mas era recalculada a cada mudança do DOM: regex pesada por título, Map e sort
  // (revisão de 26/11/2026). Guarda o último resultado por identidade da lista + tamanho + raiz. Limite conhecido: trocar um item da MESMA lista sem
  // mudar o tamanho não é visto (a lista do CRM é montada uma vez por página).
  const SEM_TITULOS = [];
  let memoRazao = { lista: null, tamanho: -1, raiz: null, valor: '' };

  function obterRazao(raiz) {
    const bruta = window.__TITULOS_ABERTOS__; // uma leitura só
    const titulos = Array.isArray(bruta) ? bruta : SEM_TITULOS;
    if (memoRazao.lista === titulos && memoRazao.tamanho === titulos.length && memoRazao.raiz === raiz) return memoRazao.valor;
    const valor = calcularRazao(titulos, raiz);
    memoRazao = { lista: titulos, tamanho: titulos.length, raiz: raiz, valor: valor };
    return valor;
  }

  function calcularRazao(titulos, raiz) {
    const razoes = new Map();
    titulos.forEach(function (titulo) {
      const razao = limparCnpjDaRazao(titulo && titulo.razaoSocial);
      if (!razao) return;
      const chave = razao.toLocaleUpperCase('pt-BR');
      const atual = razoes.get(chave) || { nome: razao, quantidade: 0, cliente: false };
      atual.quantidade += 1;
      const cnpjTitulo = raizCnpj(titulo.cnpj);
      if (raiz && cnpjTitulo === raiz) atual.cliente = true;
      razoes.set(chave, atual);
    });
    return Array.from(razoes.values()).sort(function (a, b) {
      return Number(b.cliente) - Number(a.cliente) || b.quantidade - a.quantidade;
    })[0]?.nome || '';
  }

  function obterDados() {
    const url = new URL(window.location.href);
    const cnpj = url.searchParams.get('cnpj') || window.__CLIENTE_CNPJ__ || '';
    const raiz = raizCnpj(cnpj);
    const grade = obterGradePerfil();
    const cidadeEstado = Array.from(grade?.children || []).find(function (campo) {
      return texto(campo.querySelector(':scope > p')?.textContent).toLocaleLowerCase('pt-BR') === 'cidade/estado';
    });
    const localidade = texto(cidadeEstado?.querySelectorAll(':scope > p')[1]?.textContent);
    const ufMatch = localidade.match(/\b([A-Z]{2})\s*$/i);
    const grupoMatch = url.pathname.match(/\/grupo\/(\d+)/i);
    const grupo = grupoMatch && Number(grupoMatch[1]) > 0 ? 'GP ' + grupoMatch[1] : '';
    const responsavel = texto(window.__RESPONSAVEL__?.nome || document.getElementById('resp-nome-valor')?.textContent)
      .replace(/^(não cadastrado|nao cadastrado|não informado|nao informado)$/i, '');
    return montarNome({ razao: obterRazao(raiz), raiz, uf: ufMatch ? ufMatch[1].toLocaleUpperCase('pt-BR') : '', grupo, responsavel });
  }

  function montarNome(dados = {}) {
    return [limparCnpjDaRazao(dados.razao), raizCnpj(dados.raiz || dados.cnpj), texto(dados.uf).toLocaleUpperCase('pt-BR'), texto(dados.grupo), texto(dados.responsavel)]
      .filter(Boolean).join(' - ');
  }

  function avisar(mensagem) {
    if (typeof window.__smartTableUtil?.toast === 'function') {
      window.__smartTableUtil.toast(mensagem, 3200);
    } else {
      console.info('[Nome Padronizado] ' + mensagem);
    }
  }

  function instalarCampo() {
    const grade = obterGradePerfil();
    if (!grade) return;
    let campo = document.getElementById(ID_CAMPO);
    if (!campo) {
      campo = elemento('div', 'smt-retorno-dado smt-retorno-nome-padronizado');
      campo.id = ID_CAMPO;
      campo.dataset.smtRetornoCampo = 'nome-padronizado'; // chave da ordem da grade (Módulo 34)
      const rotulo = elemento('p', '', 'Nome padronizado');
      const linha = elemento('div', 'smt-retorno-valor-linha');
      const valor = elemento('p', 'smt-retorno-valor');
      valor.id = ID_CAMPO + '-valor';
      const acoes = elemento('span', 'smt-retorno-dado-acoes smt-retorno-cadastrar-wrap');
      Object.assign(acoes.style, { display: 'flex', alignItems: 'center', opacity: '1' });
      const botao = elemento('button', 'smt-retorno-icone-acao smt-retorno-acao-copiar');
      botao.type = 'button';
      botao.title = 'Copiar nome padronizado';
      botao.setAttribute('aria-label', botao.title);
      Object.assign(botao.style, {
        display: 'inline-grid',
        placeItems: 'center',
        width: '28px',
        height: '28px',
        color: '#667085',
        background: 'transparent',
        border: '0',
        cursor: 'pointer',
      });
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('aria-hidden', 'true');
      const retangulo = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      retangulo.setAttribute('x', '9'); retangulo.setAttribute('y', '9');
      retangulo.setAttribute('width', '11'); retangulo.setAttribute('height', '11');
      retangulo.setAttribute('rx', '2');
      const caminho = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      caminho.setAttribute('d', 'M5 15V6a2 2 0 0 1 2-2h9');
      svg.append(retangulo, caminho);
      botao.appendChild(svg);
      botao.addEventListener('click', function () {
        const valorCopiar = botao.dataset.valorCopiar || '';
        if (!valorCopiar) return;
        const clipboard = window.navigator && window.navigator.clipboard;
        if (!clipboard || typeof clipboard.writeText !== 'function') {
          avisar('A cópia não está disponível neste navegador.');
          return;
        }
        clipboard.writeText(valorCopiar).then(
          function () { avisar('Nome padronizado copiado.'); },
          function () { avisar('Não foi possível copiar o nome.'); }
        );
      });
      acoes.appendChild(botao);
      linha.append(valor, acoes);
      campo.append(rotulo, linha);
      grade.insertBefore(campo, grade.firstChild);
    }
    const nome = obterDados();
    const exibicao = nome || 'Dados insuficientes';
    const valor = campo.querySelector('#' + ID_CAMPO + '-valor');
    const botao = campo.querySelector('button');
    if (valor && valor.textContent !== exibicao) valor.textContent = exibicao;
    // v1.149.0: o valor aparece inteiro (sem reticências), e o texto completo fica também no title.
    if (valor && valor.title !== nome) valor.title = nome;
    if (botao) {
      botao.dataset.valorCopiar = nome;
      botao.disabled = !nome;
      botao.title = nome ? 'Copiar nome padronizado' : 'Nome padronizado indisponível';
      botao.setAttribute('aria-label', botao.title);
    }
  }

  // O observer só AGENDA (um quadro): várias mudanças do DOM no mesmo quadro viram uma conferência só (igual ao Módulo 34).
  let instalacaoAgendada = false;
  function agendarInstalacao() {
    if (instalacaoAgendada) return;
    instalacaoAgendada = true;
    window.__smartTableUtil.agendarPorQuadro(function () { instalacaoAgendada = false; instalarCampo(); });
  }

  function instalar() {
    if (window.__smartTableUtil?.naPaginaDoCliente?.() === false) return; // o campo só existe no perfil do cliente: fora dele nem observer
    if (!document.body) {
      window.setTimeout(instalar, 100);
      return;
    }
    instalarCampo();
    if (observador) return;
    observador = new MutationObserver(agendarInstalacao);
    observador.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', instalar);
  else instalar();
  window.__nomeContatoPadronizado = { montarNome };
})();
