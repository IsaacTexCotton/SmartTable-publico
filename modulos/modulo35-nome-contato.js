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
    // v1.154.0: devolve também as partes, para o CSV conferir razão e raiz sem reler a tela. O campo e o CSV usam o MESMO `nome`.
    const partes = { razao: obterRazao(raiz), raiz, uf: ufMatch ? ufMatch[1].toLocaleUpperCase('pt-BR') : '', grupo, responsavel };
    return { nome: montarNome(partes), partes };
  }

  function montarNome(dados = {}) {
    return [limparCnpjDaRazao(dados.razao), raizCnpj(dados.raiz || dados.cnpj), texto(dados.uf).toLocaleUpperCase('pt-BR'), texto(dados.grupo), texto(dados.responsavel)]
      .filter(Boolean).join(' - ');
  }

  /* ---------------------------------------------------------------------
   * CSV DO CONTATO PARA O GOOGLE CONTACTS (v1.154.0)
   * Nome padronizado + Celular Responsável. Só gera quando TUDO está certo; senão devolve o motivo e nada é baixado.
   * Formato do antigo CSV de contatos novos (removido na v1.145.0): BOM, CRLF, aspas só quando a célula precisa. O nome inteiro vai em
   * "First Name" e Middle/Last ficam vazios (o Google quebra o texto pelos espaços quando ele vem espalhado).
   * --------------------------------------------------------------------- */
  const CABECALHO_CSV = ['First Name', 'Middle Name', 'Last Name', 'Phone 1 - Label', 'Phone 1 - Value'];
  const MOTIVOS_CSV = Object.freeze({
    nome: 'Nome padronizado incompleto: falta a razão social ou a raiz do CNPJ.',
    naoLido: 'Celular Responsável não encontrado na página.',
    semCelular: 'Celular Responsável não cadastrado.',
    invalido: 'Celular Responsável não é um celular válido (fixo ou formato inválido).',
  });

  function celulaCsv(valor) {
    const t = String(valor ?? '');
    return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }

  // "+55 DD 9XXXX-XXXX". O Módulo 0 decide o que é celular (completa o 9 do formato antigo; fixo e DDD inválido dão null).
  function celularParaCsv(bruto) {
    const celular = window.__smartTableUtil?.celularMovelCompleto?.(bruto);
    if (!celular) return null;
    return '+55 ' + celular.ddd + ' ' + celular.numero.slice(0, 5) + '-' + celular.numero.slice(5);
  }

  function montarCsvContato({ nome, celular }) {
    const linhas = [CABECALHO_CSV, [nome, '', '', 'Mobile', celular]];
    return '\uFEFF' + linhas.map(function (linha) { return linha.map(celulaCsv).join(','); }).join('\r\n') + '\r\n';
  }

  // Mesma leitura do Módulo 46: a variável do CRM (confirmada) ou, sem ela, o texto da tela. null = sem leitura.
  function lerCelularResponsavel() {
    const variavel = window.__RESPONSAVEL__;
    if (variavel && typeof variavel === 'object') return typeof variavel.celular === 'string' ? variavel.celular.trim() : '';
    const el = document.getElementById('resp-celular-valor');
    if (!el) return null;
    const textoCelular = texto((el.querySelector('span') || el).textContent); // o selo WHATS fica em outro span
    return !textoCelular || /n[ãa]o cadastrado|n[ãa]o informado/i.test(textoCelular) ? '' : textoCelular;
  }

  // `dados`: no quadro do observer reaproveita o que o campo já calculou (uma leitura só); sem argumento (o clique) lê tudo de novo.
  function avaliarContatoCsv(dados) {
    const { nome, partes } = dados || obterDados();
    if (!limparCnpjDaRazao(partes.razao) || !/^[0-9A-Z]{8}$/.test(raizCnpj(partes.raiz))) return { ok: false, motivo: MOTIVOS_CSV.nome };
    const bruto = lerCelularResponsavel();
    if (bruto === null) return { ok: false, motivo: MOTIVOS_CSV.naoLido };
    if (!bruto) return { ok: false, motivo: MOTIVOS_CSV.semCelular };
    const celular = celularParaCsv(bruto);
    if (!celular) return { ok: false, motivo: MOTIVOS_CSV.invalido };
    return { ok: true, motivo: '', csv: montarCsvContato({ nome, celular }), nomeArquivo: 'contato-google-' + raizCnpj(partes.raiz) + '.csv' };
  }

  function baixarArquivo(nomeArquivo, conteudo) {
    const blob = new window.Blob([conteudo], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nomeArquivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () {
      try { window.URL.revokeObjectURL(url); } catch (_) { /* liberar o link é faxina: o arquivo já foi entregue */ }
    }, 1000);
  }

  function aoClicarBaixarCsv() {
    const avaliacao = avaliarContatoCsv(); // reavalia no clique: não confia no estado guardado no ícone
    if (!avaliacao.ok) {
      avisar(avaliacao.motivo);
      return;
    }
    baixarArquivo(avaliacao.nomeArquivo, avaliacao.csv);
    avisar('Contato baixado para importar no Google Contacts.'); // sem a raiz do CNPJ: se cair no console.info, não vaza dado de cliente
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
      // v1.154.0: baixar o contato (nome + celular do responsável) em CSV para o Google Contacts. Mesmas classes e mesmo estilo do copiar.
      const botaoCsv = elemento('button', 'smt-retorno-icone-acao smt-retorno-acao-csv');
      botaoCsv.type = 'button';
      Object.assign(botaoCsv.style, {
        display: 'inline-grid',
        placeItems: 'center',
        width: '28px',
        height: '28px',
        color: '#667085',
        background: 'transparent',
        border: '0',
        cursor: 'pointer',
      });
      const svgCsv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svgCsv.setAttribute('viewBox', '0 0 24 24');
      svgCsv.setAttribute('fill', 'none');
      svgCsv.setAttribute('stroke', 'currentColor');
      svgCsv.setAttribute('stroke-width', '2');
      svgCsv.setAttribute('aria-hidden', 'true');
      const caminhoCsv = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      caminhoCsv.setAttribute('d', 'M12 4v11m0 0l-4-4m4 4l4-4M5 20h14');
      svgCsv.appendChild(caminhoCsv);
      botaoCsv.appendChild(svgCsv);
      botaoCsv.addEventListener('click', aoClicarBaixarCsv);
      acoes.appendChild(botaoCsv);
      linha.append(valor, acoes);
      campo.append(rotulo, linha);
      grade.insertBefore(campo, grade.firstChild);
    }
    const dados = obterDados();
    const nome = dados.nome;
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
    // v1.154.0: o ícone do CSV acompanha o que falta (aria-disabled, não `disabled`: o clique ainda diz o motivo e o title aparece).
    const botaoCsv = campo.querySelector('.smt-retorno-acao-csv');
    if (botaoCsv) {
      const avaliacao = avaliarContatoCsv(dados);
      const titulo = avaliacao.ok ? 'Baixar contato para o Google (CSV)' : 'Contato para o Google indisponível: ' + avaliacao.motivo;
      botaoCsv.setAttribute('aria-disabled', avaliacao.ok ? 'false' : 'true');
      botaoCsv.style.opacity = avaliacao.ok ? '1' : '0.4';
      botaoCsv.style.cursor = avaliacao.ok ? 'pointer' : 'not-allowed';
      if (botaoCsv.title !== titulo) botaoCsv.title = titulo;
      if (botaoCsv.getAttribute('aria-label') !== titulo) botaoCsv.setAttribute('aria-label', titulo);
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
  window.__nomeContatoPadronizado = { montarNome, montarCsvContato, celularParaCsv };
})();
