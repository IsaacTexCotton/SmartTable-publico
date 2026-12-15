/* =========================================================================
 * MÓDULO 48: RETORNOS DO WHATSAPP, NÚCLEO PURO — CRM TexCotton
 * -------------------------------------------------------------------------
 * Funções puras da exportação "contatados de hoje" (Etapa 2 do projeto de
 * retornos do WhatsApp; design e formatos em retornos-whatsapp/docs/). Não
 * toca em DOM, localStorage, rede nem relógio: recebe tudo por parâmetro.
 * Quem guarda, baixa e desenha é o Módulo 49.
 *
 * Contrato com o Python (retornos-whatsapp/src/retornos/nucleo):
 *   - impressaoDoTexto repete IGUAL a impressao_do_texto do Python; os vetores
 *     de retornos-whatsapp/tests/fixtures/impressao_vetores.json são conferidos
 *     pelos dois lados.
 *   - O arquivo montado é o contatados_hoje_<lote>.json (design 6.1) e é
 *     aceito por ler_contatados (conferido por um exemplo gravado no repositório).
 *
 * Privacidade: nenhum texto de mensagem é guardado (só a impressão digital) e o
 * CNPJ nunca entra no arquivo: ele só aparece na tabela apelido -> cliente,
 * que fica no armazenamento do navegador (Módulo 49).
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__retornosNucleoCarregado) return;
  window.__retornosNucleoCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Retornos: Núcleo');

  const VERSAO_FORMATO = 1;
  const TAMANHO_IMPRESSAO = 60; // pontos de código do texto normalizado
  const TAMANHO_HASH = 12; // caracteres hexadecimais da impressão
  const TAMANHO_MAXIMO_NOME = 120;
  // Código do grupo do cliente no endereço da página dele (`/crm/clientes/grupo/<código>?cnpj=...`). Só letras, dígitos, `_` e `-`.
  const RE_GRUPO = /^[A-Za-z0-9_-]{1,40}$/;
  const LETRAS_DE_LOTE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // Contexto do contato para a análise de padrões (Etapa 4). Chave do catálogo de mensagens (`cta.generico`), com `:forma` quando a
  // forma não é a única (`situacao.ultimoDia:plural`, `saudacao:manha|comNome`). Só letras e dígitos: nenhum texto de mensagem passa por aqui.
  const RE_CHAVE_DE_VARIANTE = /^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z0-9]+){0,3}(:[A-Za-z][A-Za-z0-9|]*)?$/;
  const MAXIMO_VARIANTES = 80;
  const MAXIMO_CENTAVOS = 1e12;
  // Um modelo de frase só vale como prova de "esta variante saiu" se sobra pelo menos isto de texto fixo (sem as {{variáveis}}).
  const MINIMO_DE_TEXTO_FIXO = 8;
  const RE_VARIAVEL_DO_MODELO = /\{\{\s*[a-zA-Z0-9_.]+\s*\}\}/g;

  /* ---------------------------------------------------------------------
   * 1. IMPRESSÃO DIGITAL DO TEXTO DA PARTE 1 (âncora forte)
   * --------------------------------------------------------------------- */
  // Brancos que o split() do Python considera (str.isspace), para a conta bater.
  const BRANCOS = /[\t\n\v\f\r\u001c-\u001f \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/g;

  /**
   * Texto normalizado da parte 1: NFD sem acento, minúsculas, sem `*`,
   * `_` e `~`, qualquer sequência de branco vira um espaço, aparado.
   *
   * @param {string} texto
   * @returns {string}
   */
  function normalizarParaImpressao(texto) {
    if (typeof texto !== 'string') return '';
    // semAcento (Módulo 0): NFD, tira \u0300-\u036f (todos os acentos do português) e põe em minúsculas. O Python tira
    // TODA marca de combinação (unicodedata.combining); só difere em texto com marca de outro alfabeto (hebraico,
    // árabe, devanágari...), que não vem de cliente brasileiro e, se vier, só enfraquece a âncora (cai na fraca).
    return window.__smartTableUtil.semAcento(texto).replace(/[*_~]/g, '').replace(BRANCOS, ' ').trim();
  }

  const K256 = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  /**
   * SHA-256 síncrono (a captura acontece no clique e não pode esperar uma
   * Promise: a página recarrega logo depois). Devolve hexadecimal minúsculo.
   *
   * @param {Uint8Array} bytes
   * @returns {string}
   */
  function sha256Hex(bytes) {
    const h = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ]);
    const tamanho = bytes.length;
    const total = (((tamanho + 9 + 63) >> 6) << 6);
    const bloco = new Uint8Array(total);
    bloco.set(bytes);
    bloco[tamanho] = 0x80;
    const visao = new DataView(bloco.buffer);
    visao.setUint32(total - 8, Math.floor((tamanho * 8) / 0x100000000), false);
    visao.setUint32(total - 4, (tamanho * 8) >>> 0, false);
    const w = new Uint32Array(64);
    const girar = (x, n) => (x >>> n) | (x << (32 - n));
    for (let inicio = 0; inicio < total; inicio += 64) {
      for (let i = 0; i < 16; i += 1) w[i] = visao.getUint32(inicio + i * 4, false);
      for (let i = 16; i < 64; i += 1) {
        const s0 = girar(w[i - 15], 7) ^ girar(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = girar(w[i - 2], 17) ^ girar(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i += 1) {
        const S1 = girar(e, 6) ^ girar(e, 11) ^ girar(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K256[i] + w[i]) >>> 0;
        const S0 = girar(a, 2) ^ girar(a, 13) ^ girar(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
    }
    return Array.from(h, (x) => x.toString(16).padStart(8, '0')).join('');
  }

  /** UTF-8 de um texto (sem depender de TextEncoder, que nem todo ambiente de teste tem). */
  function bytesUtf8(texto) {
    const bytes = [];
    for (const letra of texto) {
      const p = letra.codePointAt(0);
      if (p < 0x80) bytes.push(p);
      else if (p < 0x800) bytes.push(0xc0 | (p >> 6), 0x80 | (p & 0x3f));
      else if (p < 0x10000) bytes.push(0xe0 | (p >> 12), 0x80 | ((p >> 6) & 0x3f), 0x80 | (p & 0x3f));
      else bytes.push(0xf0 | (p >> 18), 0x80 | ((p >> 12) & 0x3f), 0x80 | ((p >> 6) & 0x3f), 0x80 | (p & 0x3f));
    }
    return Uint8Array.from(bytes);
  }

  /**
   * Impressão digital (12 hexadecimais) do texto da parte 1, ou null se não
   * sobrar nada depois de normalizar. Repete impressao_do_texto do Python:
   * os 60 primeiros PONTOS DE CÓDIGO (Array.from, não slice da string, por
   * causa de emoji), SHA-256 do UTF-8, 12 primeiros caracteres.
   *
   * @param {string} texto
   * @returns {string|null}
   */
  function impressaoDoTexto(texto) {
    const limpo = normalizarParaImpressao(texto);
    if (!limpo) return null;
    const corte = Array.from(limpo).slice(0, TAMANHO_IMPRESSAO).join('');
    return sha256Hex(bytesUtf8(corte)).slice(0, TAMANHO_HASH);
  }

  /* ---------------------------------------------------------------------
   * 2. LINK DO WHATSAPP, TELEFONE E CNPJ
   * --------------------------------------------------------------------- */
  function soDigitos(valor) {
    return String(valor == null ? '' : valor).replace(/\D/g, '');
  }

  /**
   * Telefone e texto de uma URL de WhatsApp (https://wa.me/<telefone>?text=...,
   * a que a página passa ao window.open). Mesma leitura do Módulo 2: só dígitos
   * do caminho e o parâmetro `text`. Devolve null se não for uma URL legível.
   *
   * @param {string} url
   * @param {string} [base] Para URL relativa.
   * @returns {{telefone: string, texto: string}|null}
   */
  function lerLinkWhatsApp(url, base) {
    if (typeof url !== 'string' || !url) return null;
    let analisada;
    try {
      analisada = new URL(url, base || 'https://texhub.texcotton.com.br/');
    } catch (erro) {
      return null;
    }
    let caminho = analisada.pathname;
    try { caminho = decodeURIComponent(caminho); } catch (erro) { /* % solto: usa como veio */ }
    let telefone = soDigitos(caminho);
    if (!telefone) telefone = soDigitos(analisada.searchParams.get('phone'));
    return { telefone, texto: analisada.searchParams.get('text') || '' };
  }

  /**
   * O telefone serve para a coleta? Mesma regra de normalizar_telefone do
   * Python (10 ou 11 dígitos, ou 12 ou 13 começando em 55; DDD sem 0): um
   * número recusado lá derruba o arquivo inteiro, então é filtrado aqui.
   *
   * @param {string} telefone Só dígitos.
   * @returns {boolean}
   */
  function telefoneServeParaColeta(telefone) {
    if (typeof telefone !== 'string' || !/^\d+$/.test(telefone)) return false;
    const t = telefone.length;
    let completo;
    if (t === 10 || t === 11) completo = '55' + telefone;
    else if ((t === 12 || t === 13) && telefone.startsWith('55')) completo = telefone;
    else return false;
    const ddd = completo.slice(2, 4);
    return ddd[0] !== '0' && ddd[1] !== '0';
  }

  /**
   * Chave estável do cliente: só dígitos do CNPJ. A matriz aparece sem o zero
   * da frente (13 dígitos) em algumas telas; completa para 14.
   *
   * @param {string} valor
   * @returns {string} '' se não parecer um CNPJ.
   */
  function chaveDoCnpj(valor) {
    let d = soDigitos(valor);
    if (d.length === 13) d = '0' + d;
    return d.length === 14 ? d : '';
  }

  /**
   * Código do grupo do cliente, lido do endereço da página dele (`/crm/clientes/grupo/<código>?cnpj=...`). É o código interno
   * que o CRM usa para abrir a página do cliente; vai junto da captura do contato para a importação poder abrir a página
   * mesmo depois de o cliente sair da lista (v1.164.0). Não é CNPJ nem nome.
   *
   * @param {string} href Endereço completo da página.
   * @returns {string} '' se o endereço não for o da página de um cliente.
   */
  function grupoDaUrl(href) {
    try {
      const m = /^\/crm\/clientes\/grupo\/([^/]+)\/?$/.exec(new URL(href).pathname);
      return m && RE_GRUPO.test(m[1]) ? m[1] : '';
    } catch (erro) {
      return '';
    }
  }

  /* ---------------------------------------------------------------------
   * 3. DATAS
   * --------------------------------------------------------------------- */
  function dois(n) {
    return String(n).padStart(2, '0');
  }

  /** 'AAAA-MM-DD' do relógio local. */
  function dataIsoLocal(data) {
    return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`;
  }

  /** 'AAAA-MM-DDTHH:MM:SS-03:00' do relógio local, com o fuso do PC. */
  function dataHoraIsoComFuso(data) {
    const deslocamento = -data.getTimezoneOffset();
    const sinal = deslocamento >= 0 ? '+' : '-';
    const abs = Math.abs(deslocamento);
    return `${dataIsoLocal(data)}T${dois(data.getHours())}:${dois(data.getMinutes())}:${dois(data.getSeconds())}` +
      `${sinal}${dois(Math.floor(abs / 60))}:${dois(abs % 60)}`;
  }

  /* ---------------------------------------------------------------------
   * 4. LOTE E APELIDO
   * --------------------------------------------------------------------- */
  /**
   * Nome do próximo lote do dia: 'L' + AAMMDD + letra (L261207A, L261207B...).
   * Reexportar gera sempre um lote novo; nunca reaproveita um que já exista.
   *
   * @param {Date} agora
   * @param {Iterable<string>} lotesExistentes
   * @returns {string}
   */
  function proximoLote(agora, lotesExistentes) {
    const base = `L${dois(agora.getFullYear() % 100)}${dois(agora.getMonth() + 1)}${dois(agora.getDate())}`;
    const usados = new Set(lotesExistentes || []);
    for (const letra of LETRAS_DE_LOTE) {
      if (!usados.has(base + letra)) return base + letra;
    }
    throw new Error('Já foram gerados 26 lotes hoje. Não dá para gerar outro.');
  }

  function apelidoDoCliente(lote, numero) {
    return `${lote}-C${String(numero).padStart(3, '0')}`;
  }

  /* ---------------------------------------------------------------------
   * 5. CAPTURAS GUARDADAS (leitura defensiva)
   * --------------------------------------------------------------------- */
  function texto120(valor) {
    if (typeof valor !== 'string') return '';
    return valor.replace(/\s+/g, ' ').trim().slice(0, TAMANHO_MAXIMO_NOME);
  }

  /* ---------------------------------------------------------------------
   * 5a. CONTEXTO DO CONTATO (análise de padrões, Etapa 4)
   * --------------------------------------------------------------------- */
  const ehInteiro = (v, minimo, maximo) => Number.isInteger(v) && v >= minimo && v <= maximo;

  /**
   * Confere o contexto guardado na captura: faixa da régua do Alt+U (com a versão da régua, que dá o sentido ao número), valor
   * vencido em centavos, as variantes de frase que saíram (chave do catálogo + índice + tamanho da lista) e a revisão do catálogo.
   * Só números e chaves em formato fixo; qualquer campo fora do formato é descartado. O texto da mensagem nunca entra.
   *
   * @param {*} bruto
   * @returns {object|null} null se não sobrou nada.
   */
  function conferirContexto(bruto) {
    if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return null;
    const contexto = {};
    if (ehInteiro(bruto.faixa_regua, 1, 99) && ehInteiro(bruto.versao_regua, 1, 999)) {
      contexto.faixa_regua = bruto.faixa_regua;
      contexto.versao_regua = bruto.versao_regua;
    }
    if (ehInteiro(bruto.valor_centavos, 0, MAXIMO_CENTAVOS)) contexto.valor_centavos = bruto.valor_centavos;
    if (Array.isArray(bruto.variantes)) {
      const vistas = new Set();
      const variantes = [];
      for (const v of bruto.variantes.slice(0, MAXIMO_VARIANTES)) {
        if (!v || typeof v !== 'object') continue;
        if (typeof v.chave !== 'string' || v.chave.length > 60 || !RE_CHAVE_DE_VARIANTE.test(v.chave) || vistas.has(v.chave)) continue;
        if (!ehInteiro(v.de, 2, 99) || !ehInteiro(v.indice, 0, v.de - 1)) continue;
        vistas.add(v.chave);
        variantes.push({ chave: v.chave, indice: v.indice, de: v.de });
      }
      if (variantes.length > 0) {
        contexto.variantes = variantes;
        contexto.catalogo_rev = ehInteiro(bruto.catalogo_rev, 0, 1e9) ? bruto.catalogo_rev : 0;
      }
    }
    return Object.keys(contexto).length > 0 ? contexto : null;
  }

  /**
   * Entre as variantes que o catálogo diz ter usado, só as que de fato estão no texto enviado: cada pedaço fixo do modelo da frase
   * (o que sobra tirando as {{variáveis}}) precisa aparecer no texto, comparados pela mesma normalização da impressão digital. Sem
   * isso uma montagem anterior na mesma página, ou um texto que o usuário editou, poderia atribuir ao contato uma frase que não saiu.
   * Se o catálogo mudou no meio (revisões diferentes), vale só a revisão mais nova entre as encontradas.
   *
   * @param {{chave: string, forma: string, indice: number, de: number, rev: number, modelo: string}[]} usos
   * @param {string} texto O texto do link do WhatsApp.
   * @returns {{variantes: {chave: string, indice: number, de: number}[], catalogo_rev: number}|null}
   */
  function variantesNoTexto(usos, texto) {
    if (!Array.isArray(usos) || typeof texto !== 'string') return null;
    const alvo = normalizarParaImpressao(texto);
    if (!alvo) return null;
    const achadas = [];
    for (const uso of usos) {
      if (!uso || typeof uso.modelo !== 'string' || typeof uso.chave !== 'string') continue;
      const pedacos = uso.modelo.split(RE_VARIAVEL_DO_MODELO).map(normalizarParaImpressao).filter(Boolean);
      const fixo = pedacos.reduce((soma, p) => soma + p.length, 0);
      if (fixo < MINIMO_DE_TEXTO_FIXO || !pedacos.every((p) => alvo.includes(p))) continue;
      const chave = uso.forma && uso.forma !== 'unico' ? `${uso.chave}:${uso.forma}` : uso.chave;
      achadas.push({ chave, indice: uso.indice, de: uso.de, rev: Number.isInteger(uso.rev) ? uso.rev : 0 });
    }
    if (achadas.length === 0) return null;
    const revisao = Math.max(...achadas.map((a) => a.rev));
    const variantes = achadas.filter((a) => a.rev === revisao).map(({ chave, indice, de }) => ({ chave, indice, de }));
    const contexto = conferirContexto({ variantes, catalogo_rev: revisao });
    return contexto && contexto.variantes ? { variantes: contexto.variantes, catalogo_rev: contexto.catalogo_rev } : null;
  }

  /**
   * Confere um registro de captura lido do armazenamento. Devolve o registro
   * limpo ou null. Campos: ts (ms), c (CNPJ, 14 dígitos), tel (dígitos do link),
   * imp (impressão, opcional), g (código do grupo na página do cliente, opcional), rs/nf/nc (razão social, fantasia,
   * contato).
   *
   * @param {*} bruto
   * @returns {object|null}
   */
  function conferirCaptura(bruto) {
    if (!bruto || typeof bruto !== 'object') return null;
    if (!Number.isInteger(bruto.ts) || bruto.ts <= 0) return null;
    const c = chaveDoCnpj(bruto.c);
    if (!c) return null;
    if (typeof bruto.tel !== 'string' || !/^\d{1,20}$/.test(bruto.tel)) return null;
    const captura = { ts: bruto.ts, c, tel: bruto.tel };
    if (typeof bruto.imp === 'string' && /^[0-9a-f]{12}$/.test(bruto.imp)) captura.imp = bruto.imp;
    if (typeof bruto.g === 'string' && RE_GRUPO.test(bruto.g)) captura.g = bruto.g;
    const contexto = conferirContexto(bruto.x);
    if (contexto) captura.x = contexto;
    for (const campo of ['rs', 'nf', 'nc']) {
      const valor = texto120(bruto[campo]);
      if (valor) captura[campo] = valor;
    }
    return captura;
  }

  /**
   * Completa razão social e fantasia das capturas que vieram sem elas, a partir da lista de clientes da
   * página (`window.CLIENTES`, que só existe na LISTA). Na tela do cliente a lista não está na página, então a
   * captura do contato costuma sair sem esses nomes; o botão de exportar vive na lista, onde ela existe.
   * Não muda as capturas recebidas e não sobrescreve nome que já veio.
   *
   * @param {object[]} capturas Já conferidas.
   * @param {object[]} listaDeClientes Cada item com `cnpj`, `razaoSocial` e `nomeFantasia`.
   * @returns {object[]} Cópia, com `rs`/`nf` preenchidos quando a lista os tem.
   */
  function completarCadastro(capturas, listaDeClientes) {
    const porCnpj = new Map();
    for (const cliente of Array.isArray(listaDeClientes) ? listaDeClientes : []) {
      const chave = cliente && chaveDoCnpj(cliente.cnpj);
      if (chave && !porCnpj.has(chave)) porCnpj.set(chave, cliente);
    }
    return (capturas || []).map((captura) => {
      if (captura.rs || captura.nf) return captura;
      const cliente = porCnpj.get(captura.c);
      if (!cliente) return captura;
      const completa = Object.assign({}, captura);
      const rs = texto120(cliente.razaoSocial);
      const nf = texto120(cliente.nomeFantasia);
      if (rs) completa.rs = rs;
      if (nf) completa.nf = nf;
      return completa;
    });
  }

  /* ---------------------------------------------------------------------
   * 6. MONTAGEM DO ARQUIVO contatados_hoje_<lote>.json
   * --------------------------------------------------------------------- */
  /**
   * Monta o arquivo do dia e a tabela apelido -> cliente.
   *
   * Cada captura vira uma linha. O mesmo cliente (mesmo CNPJ) leva sempre o
   * mesmo apelido, na ordem do primeiro contato; dois números ou dois contatos
   * do mesmo cliente são duas linhas com o mesmo apelido (design, item 3).
   * Captura com número que a coleta recusaria fica de fora e é contada.
   * Só entram capturas do dia de `dia` (padrão: o dia de `agora`). O campo `data` do arquivo é esse dia (o coletor
   * exige que todo `contatado_em` seja dele); `gerado_em` é sempre o instante de `agora`.
   *
   * @param {object} entrada
   * @param {object[]} entrada.capturas Registros já conferidos (conferirCaptura).
   * @param {Date} entrada.agora
   * @param {string} entrada.lote
   * @param {Date} [entrada.dia] Dia dos contatos, quando não é hoje (lote de ontem).
   * @returns {{arquivo: object, tabela: object, resumo: object}|null} null se não sobrou nenhuma linha.
   */
  function montarContatadosHoje({ capturas, agora, lote, dia }) {
    const hoje = dataIsoLocal(dia || agora);
    const resumo = { linhas: 0, clientes: 0, foraDoDia: 0, telefoneRecusado: 0, semNome: 0, semImpressao: 0, semFaixa: 0, semVariantes: 0 };
    const doDia = [];
    for (const captura of capturas || []) {
      if (dataIsoLocal(new Date(captura.ts)) !== hoje) { resumo.foraDoDia += 1; continue; }
      if (!telefoneServeParaColeta(captura.tel)) { resumo.telefoneRecusado += 1; continue; }
      doDia.push(captura);
    }
    if (doDia.length === 0) return { arquivo: null, tabela: null, resumo };

    doDia.sort((a, b) => a.ts - b.ts);
    const apelidoPorCliente = new Map();
    const tabela = { lote, data: hoje, gerado_em: dataHoraIsoComFuso(agora), clientes: {} };
    const clientes = doDia.map((captura) => {
      if (!apelidoPorCliente.has(captura.c)) {
        const apelido = apelidoDoCliente(lote, apelidoPorCliente.size + 1);
        apelidoPorCliente.set(captura.c, apelido);
        tabela.clientes[apelido] = { cnpj: captura.c };
      }
      // Código do grupo (só na tabela do navegador, nunca no arquivo exportado): o primeiro que aparecer para o cliente.
      if (captura.g && !tabela.clientes[apelidoPorCliente.get(captura.c)].grupo) tabela.clientes[apelidoPorCliente.get(captura.c)].grupo = captura.g;
      const linha = {
        apelido: apelidoPorCliente.get(captura.c),
        celular: captura.tel,
        contatado_em: dataHoraIsoComFuso(new Date(captura.ts)),
      };
      const nome = captura.rs || captura.nf || '';
      if (nome) linha.nome = nome; else resumo.semNome += 1;
      if (captura.rs) linha.razao_social = captura.rs;
      if (captura.nf && captura.nf !== captura.rs) linha.nome_fantasia = captura.nf;
      if (captura.nc) linha.nome_contato = captura.nc;
      if (captura.imp) linha.impressao_texto = captura.imp; else resumo.semImpressao += 1;
      if (captura.x) linha.contexto = captura.x;
      if (!captura.x || captura.x.faixa_regua === undefined) resumo.semFaixa += 1;
      if (!captura.x || !captura.x.variantes) resumo.semVariantes += 1;
      return linha;
    });
    resumo.linhas = clientes.length;
    resumo.clientes = apelidoPorCliente.size;
    const arquivo = {
      versao_formato: VERSAO_FORMATO,
      data: hoje,
      gerado_em: dataHoraIsoComFuso(agora),
      lote,
      clientes,
    };
    return { arquivo, tabela, resumo };
  }

  /* ---------------------------------------------------------------------
   * 7. CONFERÊNCIA COM O DIÁRIO
   * --------------------------------------------------------------------- */
  /**
   * Quantos contatos do Diário (evento `contato`: CNPJ `c`, minutos `h`, dia `d`)
   * não têm captura do número usado no link. Um contato casa com uma captura do
   * mesmo CNPJ feita no mesmo minuto (ou no vizinho, porque os dois relógios
   * são lidos em instantes diferentes); cada captura casa com um contato só.
   * Contatos anteriores à instalação desta versão e os de "Números diferentes"
   * (que não passam pela captura) aparecem aqui.
   *
   * @param {object[]} eventosDiario Só os do dia, tipo `contato`.
   * @param {object[]} capturas Do mesmo dia, já conferidas.
   * @returns {number}
   */
  function contarContatosSemCaptura(eventosDiario, capturas) {
    const livres = (capturas || []).map((c) => {
      const d = new Date(c.ts);
      return { c: c.c, minuto: d.getHours() * 60 + d.getMinutes(), usada: false };
    });
    let sem = 0;
    for (const evento of eventosDiario || []) {
      const chave = chaveDoCnpj(evento && evento.c);
      const h = evento && evento.h;
      const par = chave && Number.isInteger(h)
        ? livres.find((l) => !l.usada && l.c === chave && Math.abs(l.minuto - h) <= 1)
        : null;
      if (par) par.usada = true; else sem += 1;
    }
    return sem;
  }

  /** Nome do arquivo baixado. */
  function nomeDoArquivo(lote) {
    return `contatados_hoje_${lote}.json`;
  }

  window.__retornosNucleo = {
    VERSAO_FORMATO,
    normalizarParaImpressao,
    impressaoDoTexto,
    sha256Hex,
    bytesUtf8,
    lerLinkWhatsApp,
    telefoneServeParaColeta,
    chaveDoCnpj,
    grupoDaUrl,
    dataIsoLocal,
    dataHoraIsoComFuso,
    proximoLote,
    apelidoDoCliente,
    conferirCaptura,
    conferirContexto,
    variantesNoTexto,
    completarCadastro,
    montarContatadosHoje,
    contarContatosSemCaptura,
    nomeDoArquivo,
  };
})();
