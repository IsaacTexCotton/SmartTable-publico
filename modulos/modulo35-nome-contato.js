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
    cadastroInvalido: 'O Celular do cadastro também não é um celular válido (fixo ou formato inválido).',
  });
  // Nome do contato do Celular do CADASTRO quando ele ficaria igual ao do responsável (sem nome de responsável) e os dois vão para o Google.
  const SUFIXO_CADASTRO = 'Empresa';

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

  // `contatos`: lista de { nome, celular } (uma linha por contato) ou um contato só.
  function montarCsvContato(contatos) {
    const lista = Array.isArray(contatos) ? contatos : [contatos];
    const linhas = [CABECALHO_CSV].concat(lista.map(function (contato) { return [contato.nome, '', '', 'Mobile', contato.celular]; }));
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

  // "Celular" do CADASTRO da empresa, na grade do perfil. Não é o do responsável (nos dados reais quase nunca coincidem, `docs/crm-e-armadilhas.md`). null = campo não achado; '' = vazio.
  function lerCelularCadastro() {
    const grade = obterGradePerfil();
    const rotulo = Array.from((grade || document).querySelectorAll('p')).find(function (p) { return texto(p.textContent).toLocaleLowerCase('pt-BR') === 'celular'; });
    const campo = rotulo && rotulo.parentElement;
    if (!campo) return null;
    const valor = campo.querySelector('.smt-retorno-valor') || Array.from(campo.querySelectorAll('p')).find(function (p) { return p !== rotulo; });
    if (!valor) return null;
    const textoCelular = texto((valor.querySelector('span') || valor).textContent);
    if (!textoCelular || /n[ãa]o cadastrado|n[ãa]o informado/i.test(textoCelular)) return '';
    const achado = textoCelular.match(/\+?[\d(][\d\s().-]{7,}\d/);
    return achado ? achado[0].trim() : '';
  }

  // Só DDD e os 4 últimos dígitos: o menu nunca mostra o número inteiro (mesma máscara do Módulo 46).
  function mascararCelular(celularCsv) {
    const partes = /^\+55 (\d{2}) \d{5}-(\d{4})$/.exec(celularCsv || '');
    return partes ? '(' + partes[1] + ') *****-' + partes[2] : '';
  }

  // Quais contatos podem ir para o Google: o Celular Responsável (nome com o responsável) e o Celular do cadastro (nome SEM o responsável: o número não é dele).
  // Número inválido (vazio, fixo, formato errado) não entra; os dois iguais valem um contato só (o do responsável). Sem nenhum válido: ok false e o motivo.
  // `dados`: no quadro do observer reaproveita o que o campo já calculou (uma leitura só); sem argumento (o clique) lê tudo de novo.
  function avaliarContatoCsv(dados) {
    const { nome, partes } = dados || obterDados();
    if (!limparCnpjDaRazao(partes.razao) || !/^[0-9A-Z]{8}$/.test(raizCnpj(partes.raiz))) return { ok: false, motivo: MOTIVOS_CSV.nome, opcoes: [] };
    const brutoResponsavel = lerCelularResponsavel();
    const brutoCadastro = lerCelularCadastro();
    const celularResponsavel = brutoResponsavel ? celularParaCsv(brutoResponsavel) : null;
    let celularCadastro = brutoCadastro ? celularParaCsv(brutoCadastro) : null;
    if (celularCadastro && celularCadastro === celularResponsavel) celularCadastro = null; // mesmo número: um contato só
    const opcoes = [];
    if (celularResponsavel) opcoes.push({ id: 'responsavel', rotulo: 'Responsável', celular: celularResponsavel, nome });
    if (celularCadastro) {
      const semResponsavel = montarNome(Object.assign({}, partes, { responsavel: '' }));
      const igualAoDoResponsavel = !!celularResponsavel && !partes.responsavel;
      opcoes.push({ id: 'cadastro', rotulo: 'Cadastro', celular: celularCadastro, nome: igualAoDoResponsavel ? semResponsavel + ' - ' + SUFIXO_CADASTRO : semResponsavel });
    }
    const raiz = raizCnpj(partes.raiz);
    if (opcoes.length) return { ok: true, motivo: '', opcoes, raiz };
    let motivo = brutoResponsavel === null ? MOTIVOS_CSV.naoLido : !brutoResponsavel ? MOTIVOS_CSV.semCelular : MOTIVOS_CSV.invalido;
    if (brutoCadastro) motivo += ' ' + MOTIVOS_CSV.cadastroInvalido; // tinha número no cadastro e ele não serve
    return { ok: false, motivo, opcoes: [] };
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

  // Um arquivo só, na ordem responsável, cadastro. Um contato: contato-google-<raiz>.csv (o do cadastro leva "-cadastro"); os dois: contatos-google-<raiz>.csv.
  function baixarEscolha(avaliacao, ids) {
    const escolhidos = avaliacao.opcoes.filter(function (opcao) { return ids.indexOf(opcao.id) !== -1; });
    if (!escolhidos.length) return;
    const nomeArquivo = escolhidos.length > 1
      ? 'contatos-google-' + avaliacao.raiz + '.csv'
      : 'contato-google-' + avaliacao.raiz + (escolhidos[0].id === 'cadastro' ? '-cadastro' : '') + '.csv';
    baixarArquivo(nomeArquivo, montarCsvContato(escolhidos));
    // sem a raiz do CNPJ: se cair no console.info, não vaza dado de cliente
    avisar(escolhidos.length > 1 ? 'Contatos baixados para importar no Google Contacts.' : 'Contato baixado para importar no Google Contacts.');
  }

  /* Menu da escolha (só quando há DOIS celulares diferentes). Fixo na tela, preso à camada dos popups, fora da grade do perfil: não mexe no layout. */
  const ID_ESTILOS_MENU = 'smarttable-nome-contato-estilos';
  const ID_MENU = 'smarttable-contato-csv-menu';
  let menuAberto = null;

  function garantirEstilosDoMenu() {
    if (document.getElementById(ID_ESTILOS_MENU)) return;
    const estilo = document.createElement('style');
    estilo.id = ID_ESTILOS_MENU;
    const m = '#' + ID_MENU;
    estilo.textContent = [
      m + '{position:fixed;z-index:' + (window.__smartTableUtil?.Z_INDEX_POPUP || 55) + ';min-width:236px;max-width:calc(100vw - 16px);box-sizing:border-box;background:#fff;color:#344054;border:1px solid #d0d5dd;border-radius:8px;box-shadow:0 8px 24px rgba(16,24,40,.16);padding:4px;font-family:inherit;font-size:12px;}',
      m + ' button{display:flex;align-items:center;justify-content:space-between;gap:18px;width:100%;box-sizing:border-box;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;text-align:left;padding:7px 9px;cursor:pointer;}',
      m + ' button:hover,' + m + ' button:focus-visible{background:#edf2ff;color:#2f5bea;}',
      m + ' button:focus-visible{outline:2px solid #2f5bea;outline-offset:-2px;}',
      m + ' .smt-contato-menu-rotulo{font-weight:600;}',
      m + ' .smt-contato-menu-detalhe{color:#667085;font-variant-numeric:tabular-nums;}',
      m + ' button:hover .smt-contato-menu-detalhe,' + m + ' button:focus-visible .smt-contato-menu-detalhe{color:inherit;}',
      m + ' .smt-contato-menu-separador{height:1px;background:#eaecf0;margin:4px 2px;}',
    ].join('');
    (document.head || document.documentElement).appendChild(estilo);
  }

  function fecharMenu() {
    if (!menuAberto) return;
    const menu = menuAberto;
    menuAberto = null;
    menu.raiz.remove();
    document.removeEventListener('mousedown', menu.aoClicarFora, true);
    document.removeEventListener('keydown', menu.aoTeclar, true);
    window.removeEventListener('resize', fecharMenu);
    window.removeEventListener('scroll', fecharMenu, true);
    menu.botao.setAttribute('aria-expanded', 'false');
  }

  function abrirMenu(avaliacao, botao) {
    garantirEstilosDoMenu();
    const raiz = elemento('div');
    raiz.id = ID_MENU;
    raiz.setAttribute('role', 'menu');
    raiz.setAttribute('aria-label', 'Baixar contato para o Google');
    const itens = [];
    function adicionarItem(rotulo, detalhe, ids) {
      const item = elemento('button');
      item.type = 'button';
      item.setAttribute('role', 'menuitem');
      item.append(elemento('span', 'smt-contato-menu-rotulo', rotulo), elemento('span', 'smt-contato-menu-detalhe', detalhe));
      item.addEventListener('click', function () {
        fecharMenu();
        botao.focus(); // o item sai do DOM: o foco volta ao ícone
        baixarEscolha(avaliacao, ids);
      });
      raiz.appendChild(item);
      itens.push(item);
    }
    avaliacao.opcoes.forEach(function (opcao) { adicionarItem(opcao.rotulo, mascararCelular(opcao.celular), [opcao.id]); });
    raiz.appendChild(elemento('div', 'smt-contato-menu-separador')).setAttribute('role', 'separator');
    adicionarItem('Os dois', '1 arquivo', avaliacao.opcoes.map(function (opcao) { return opcao.id; }));
    document.body.appendChild(raiz);

    // Abre embaixo do ícone (em cima se não couber), sempre dentro da tela.
    const caixa = botao.getBoundingClientRect();
    const largura = raiz.offsetWidth;
    const altura = raiz.offsetHeight;
    let topo = caixa.bottom + 4;
    if (topo + altura > window.innerHeight - 8 && caixa.top - altura - 4 >= 8) topo = caixa.top - altura - 4;
    raiz.style.left = Math.max(8, Math.min(caixa.left, window.innerWidth - largura - 8)) + 'px';
    raiz.style.top = topo + 'px';

    const menu = {
      raiz,
      botao,
      chave: chaveDasOpcoes(avaliacao),
      aoClicarFora: function (evento) {
        if (!raiz.contains(evento.target) && !botao.contains(evento.target)) fecharMenu();
      },
      aoTeclar: function (evento) {
        if (evento.key === 'Escape') {
          evento.preventDefault();
          evento.stopPropagation(); // um Esc fecha só o menu, não também outro painel aberto
          fecharMenu();
          botao.focus();
        } else if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
          evento.preventDefault();
          const atual = itens.indexOf(document.activeElement);
          const passo = evento.key === 'ArrowDown' ? 1 : -1;
          const proximo = atual < 0 ? (passo > 0 ? 0 : itens.length - 1) : (atual + passo + itens.length) % itens.length;
          itens[proximo].focus();
        } else if (evento.key === 'Tab') {
          fecharMenu();
        }
      },
    };
    menuAberto = menu;
    document.addEventListener('mousedown', menu.aoClicarFora, true);
    document.addEventListener('keydown', menu.aoTeclar, true);
    window.addEventListener('resize', fecharMenu);
    window.addEventListener('scroll', fecharMenu, true);
    botao.setAttribute('aria-expanded', 'true');
    itens[0].focus();
  }

  function chaveDasOpcoes(avaliacao) {
    return avaliacao.opcoes.map(function (opcao) { return opcao.id + ':' + opcao.celular + ':' + opcao.nome; }).join('|');
  }

  function aoClicarBaixarCsv(evento) {
    if (menuAberto) { // segundo clique no ícone fecha o menu
      fecharMenu();
      return;
    }
    const avaliacao = avaliarContatoCsv(); // reavalia no clique: não confia no estado guardado no ícone
    if (!avaliacao.ok) {
      avisar(avaliacao.motivo);
      return;
    }
    if (avaliacao.opcoes.length === 1) {
      baixarEscolha(avaliacao, [avaliacao.opcoes[0].id]);
      return;
    }
    abrirMenu(avaliacao, evento.currentTarget);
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
      const doisCelulares = avaliacao.ok && avaliacao.opcoes.length > 1;
      const titulo = !avaliacao.ok ? 'Contato para o Google indisponível: ' + avaliacao.motivo
        : doisCelulares ? 'Baixar contato para o Google (CSV): escolher o celular' : 'Baixar contato para o Google (CSV)';
      if (menuAberto && (!doisCelulares || menuAberto.chave !== chaveDasOpcoes(avaliacao))) fecharMenu(); // o que havia para escolher mudou
      if (doisCelulares) {
        botaoCsv.setAttribute('aria-haspopup', 'menu');
        if (!botaoCsv.hasAttribute('aria-expanded')) botaoCsv.setAttribute('aria-expanded', 'false');
      } else {
        botaoCsv.removeAttribute('aria-haspopup');
        botaoCsv.removeAttribute('aria-expanded');
      }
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
