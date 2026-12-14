// REMOVIDO (v1.46.0, revisão de código, AUTORIZADO pelo usuário): este
// arquivo começava com uma cópia de ~700 linhas do componente de tabela
// "SmartTable" (o do CRM, que desenha a tabela de títulos) e a publicava em
// window.SmartTable -- SOBRESCREVENDO a do próprio CRM, que a página já
// carrega de /js/components/smart-table.js. Nenhum módulo nosso usava a
// classe; o efeito era só o CRM passar a usar a nossa cópia (possivelmente
// desatualizada) em toda tabela criada depois do carregamento do script.
// O usuário confirmou que não é uma biblioteca dele.

// ===== INICIO - Aviso de Cobranca (v4) =====
//
// Modulo de classificacao e geracao do relatorio de cobranca.
//
// MUDANCAS EM RELACAO A v3:
//   - Paleta refeita: cada situacao passa a ter TINT (fundo da linha) e RAIL
//     (barra saturada de 3px + cor do texto do badge). Codificacao em dois
//     canais sobrevive a compressao do WhatsApp e a impressao em preto e branco.
//   - Todas as combinacoes de fundo/texto validadas em WCAG AA (4.5:1); a
//     maioria em AAA. Tabela de contrastes no comentario de cada situacao.
//   - "Prazo final" saiu do lilas para cinza-quente: o ambar passa a pertencer
//     exclusivamente ao trilho cartorio, eliminando uma colisao em deuteranopia.
//   - Cabecalho em azul-petroleo (#16232F) no lugar de preto.
//   - Numeros com tabular-nums: casas decimais alinhadas em coluna.
//   - Rotulo interno "Verificar posicao" nao vaza para o documento do cliente
//     (ver ROTULOS_INTERNOS_NO_DOCUMENTO abaixo).
//
(function () {
    'use strict';

    if (window.__avisoCobrancaInstalado) return;
    window.__avisoCobrancaInstalado = true;
    window.__smartTableUtil?.registrarModuloCarregado?.('Aviso de Cobrança');

    // ============================================================
    // CONFIGURACAO
    // ============================================================

    // v1.5.8 (usada até a v1.29.13) tem bug de renderização confirmado em
    // elementos inline com padding/border -- o próprio pacote marca a serie
    // 1.5.x como deprecated ("Known rendering bugs exist"). Reproduzido aqui
    // com Playwright + Chromium real, comparando contra o layout nativo do
    // navegador: a 1.5.8 desenha a borda torta/cortando o texto, a 2.4.4
    // (atual) desenha igual ao navegador. Nenhuma das seis rodadas de ajuste
    // de CSS no badge (flexbox, inline-block, span+padding, td com fundo,
    // NBSP, line-height) era necessária -- o defeito sempre esteve na
    // biblioteca, não no HTML/CSS do relatório.
    // Dois CDNs independentes, mesma versão fixada e mesmo hash SRI. O
    // jsDelivr é primário; unpkg é a alternativa se o primeiro falhar.
    // Nunca usamos o html2canvas do CRM como fallback: ele já foi confirmado
    // como causa da formatação torta dos selos inline.
    const HTML2CANVAS_URLS = [
        'https://cdn.jsdelivr.net/npm/html2canvas-pro@2.4.4/dist/html2canvas-pro.min.js',
        'https://unpkg.com/html2canvas-pro@2.4.4/dist/html2canvas-pro.min.js',
    ];
    const HTML2CANVAS_URL = HTML2CANVAS_URLS[0];
    // SHA-384 do arquivo oficial de html2canvas-pro 2.4.4.
    // Se a URL, a versão ou o bundle mudar, recalcular o hash antes de publicar.
    const HTML2CANVAS_INTEGRIDADE = 'sha384-p1jiYALFnUMa2gZZSne9+5HrPM/5ByRopgI0w/sKXu8PNCSFPaaZpZyq+mXGToaD';

    const SELETOR_TABELA = '#tabela-titulos-ds table';

    // BUG REAL (relatado pelo usuário: "o relatório baixa mas às vezes não
    // vai pra área de transferência"): navigator.clipboard.write() exige
    // que o documento esteja em foco -- se o operador já foi pro WhatsApp
    // Desktop (ou qualquer outra janela) enquanto o html2canvas ainda
    // estava capturando a tela, a escrita falhava em silêncio, e só o
    // download (que não depende de foco) acontecia. Teto de segurança pra
    // esperar o foco voltar antes de tentar copiar -- ver aguardarFoco.
    const TIMEOUT_AGUARDAR_FOCO_MS = 8000;

    // "Verificar posicao" e um estado OPERACIONAL: quem verifica e o negociador,
    // nao o cliente. Como a imagem vai por WhatsApp para o devedor, por padrao o
    // documento mostra um rotulo neutro e o termo interno fica apenas no destaque
    // da tela e no console.
    // Coloque true se preferir que o rotulo interno apareca tambem na imagem.
    const ROTULOS_INTERNOS_NO_DOCUMENTO = false;

    // Colunas exigidas, pelo data-key emitido pela SmartTable.
    const COLUNAS_EXIGIDAS = [
        'numeroTitulo',
        'razaoSocial',
        'dataVencimento',
        'posicaoDescricao',
        'valorEmAberto',
        'diasAtraso',
        'portadorDescricao',
        'sequencia'
    ];

    // Portadores que sabidamente demoram mais de 1 dia útil pra atualizar a
    // posicaoDescricao pra CARTORIO no sistema, mesmo com o título já
    // protestado de fato. Comparação sem acento/caixa (ver normalizarTexto).
    const PORTADORES_CARTORIO_LENTO_PARA_ATUALIZAR = ['ITAU'];

    // Valores de posicaoDescricao que significam "não cobrar este título",
    // confirmados com o usuário. Comparação sem acento/caixa (normalizarTexto).
    const POSICOES_EXCLUIDAS_DE_COBRANCA = ['NAO COBRAR', 'CARTEIRA'];

    // Valor de posicaoDescricao do título que NÃO vai a protesto (confirmado
    // por diagnóstico do usuário em 29/09/2026). Diferente dos dois de cima,
    // este título DEVE ser cobrado -- ver SEM_PROTESTO em classificar.
    const POSICAO_NAO_PROTESTAR = 'NAO PROTESTAR';

    // Prazo-base em dias corridos a partir do vencimento (vencimento = dia 0).
    const DIAS_PRAZO_BASE = 6;

    // Faixa de atraso considerada "inicial", antes do prazo-base.
    const DIAS_ATRASO_MIN = 1;
    const DIAS_ATRASO_MAX = 5;

    // Feriados especificos da empresa ou do municipio, no formato AAAA-MM-DD.
    // Bancos fechados em feriado municipal contam para o prazo.
    const FERIADOS_ADICIONAIS = [];

    // Feriados nacionais de data fixa.
    const FERIADOS_FIXOS = [
        '01-01', // Confraternizacao Universal
        '04-21', // Tiradentes
        '05-01', // Dia Mundial do Trabalho
        '09-07', // Independencia do Brasil
        '10-12', // Nossa Senhora Aparecida
        '11-02', // Finados
        '11-15', // Proclamacao da Republica
        '12-25'  // Natal
    ];

    // Consciencia Negra so passou a ser feriado nacional em 2024 (Lei 14.759/2023).
    const CONSCIENCIA_NEGRA = { mesDia: '11-20', vigenteA_partir_de: 2024 };

    // ============================================================
    // TOKENS VISUAIS
    // ============================================================
    //
    // Contrastes sobre papel branco:
    //   tinta      17.48:1  AAA
    //   tinta2      6.40:1  AA
    //   branco sobre cabecalho  15.96:1  AAA
    //   atencao     7.18:1  AAA
    //
    const TOKENS = {
        papel:      '#FFFFFF',
        superficie: '#F6F8FA',
        cabecalho:  '#16232F',  // azul-petroleo: le como extrato bancario, nao como template
        tinta:      '#151A21',
        tinta2:     '#55606D',
        divisor:    '#DFE3E8',
        atencao:    '#8A6608'   // marcador de divergencia de dias
    };

    // ============================================================
    // REGISTRO DE SITUACOES
    // ============================================================
    //
    // Fonte unica de verdade: cores, rotulo, ordem na legenda e aviso.
    //
    // Codificacao em dois canais:
    //   tint = fundo da linha        -> agrupamento visual
    //   rail = barra 3px + cor texto -> diferenciacao que sobrevive a P&B
    //
    // Trilhos semanticos (matiz != gravidade):
    //   neutro frio / quente = informativo
    //   vermelho             = acao necessaria hoje
    //   ambar                = trilho cartorio
    //   indigo               = trilho SCPC
    //   violeta              = flag operacional interno
    //
    // `relatorio` (v1.165.0, AUTORIZADO pelo usuario em 11/12/2026, visual aprovado no
    // artefato "Laboratorio do Relatorio"): cores SO da imagem do relatorio (Alt+R), mesmos
    // matizes de tint/rail, com trilho mais profundo e fundo "medio". tint/rail acima seguem
    // pintando a tela do CRM e o Modulo 17; nao os troque aqui sem pedir.
    // Contraste (tests/relatorio-contraste.test.js): texto/fundo >= 7, barra/fundo >= 3, selo >= 4,5.
    const SITUACOES = {
        // texto/tint 15.4 AAA | rail/tint 5.96 AA
        EM_ATRASO: {
            ordem: 1,
            rotulo: () => 'Em atraso',
            rotuloLegenda: 'Em atraso (1 a 5 dias)',
            tint: '#EDF1F5', rail: '#4E5D6C', corTexto: '#151A21',
            relatorio: { rail: '#3E4C5A', tint: '#DCE4EB' },
            pintaTela: false
        },
        // texto/tint 15.5 AAA | rail/tint 5.51 AA
        PRAZO_FINAL: {
            ordem: 2,
            rotulo: (reg) => 'Prazo final em ' + formatarDataBr(reg.prazos.dataLimitePagamento),
            rotuloLegenda: 'Prazo final prorrogado (6º dia em dia não útil)',
            tint: '#F5F1EA', rail: '#6B5F52', corTexto: '#151A21',
            relatorio: { rail: '#594E42', tint: '#EBE2D3' },
            pintaTela: false
        },
        // texto/tint 14.9 AAA | rail/tint 6.30 AA
        // Rail e o mais escuro do conjunto (L=9.2%): urgencia por profundidade,
        // nao por vermelho berrante.
        ULTIMO_DIA: {
            ordem: 3,
            rotulo: () => 'Último dia para pagamento',
            rotuloLegenda: 'Último dia para pagamento',
            tint: '#FBE9E3', rail: '#A3251A', corTexto: '#151A21',
            relatorio: { rail: '#8A1C13', tint: '#F6D3C9' },
            pintaTela: true,
            aviso: {
                titulo: 'Cartório — Último dia para pagamento',
                texto: 'Último dia para regularização. Caso o pagamento não seja identificado ' +
                       'até o final do expediente bancário de hoje, o título será encaminhado ' +
                       'automaticamente para cartório.',
                borda: '#E8D4CC', fundo: '#FDF6F3'
            },
            avisoScpc: {
                titulo: 'SCPC — Último dia antes da negativação',
                texto: 'Após o último dia para ' +
                       'pagamento, o título será encaminhado automaticamente para negativação ' +
                       'junto ao SCPC.',
                borda: '#CDD3EA', fundo: '#F4F6FC'
            }
        },
        // texto/tint 14.2 AAA | rail/tint 5.17 AA
        EM_CARTORIO: {
            ordem: 4,
            rotulo: () => 'Em cartório',
            rotuloLegenda: 'Em cartório',
            tint: '#F8E7B0', rail: '#7A5A0C', corTexto: '#151A21',
            relatorio: { rail: '#65480A', tint: '#F3D985' },
            pintaTela: true
        },
        // texto/tint 14.6 AAA | rail/tint 8.28 AAA
        NEGATIVADO_SCPC: {
            ordem: 5,
            rotulo: () => 'Negativado (SCPC)',
            rotuloLegenda: 'Negativado (SCPC)',
            tint: '#E7EAF6', rail: '#313A8C', corTexto: '#151A21',
            relatorio: { rail: '#273078', tint: '#D3D9EF' },
            pintaTela: true
        },
        // texto/tint 14.8 AAA | rail/tint 7.39 AAA
        VERIFICAR_POSICAO: {
            ordem: 6,
            rotulo: () => 'Verificar posição',
            // Rotulo neutro usado no documento que vai para o cliente.
            rotuloCliente: () => 'Vencido',
            rotuloLegenda: 'Verificar posição no sistema',
            rotuloLegendaCliente: 'Vencido',
            tint: '#EFEAF4', rail: '#54407C', corTexto: '#151A21',
            relatorio: { rail: '#45336A', tint: '#E1D8EC' },
            pintaTela: true
        },
        // v1.57.0 (AUTORIZADO pelo usuário em 29/09/2026, com o visual
        // aprovado: rótulo "Vencido" e a MESMA cor do atraso comum, sem cor
        // nova): título com posição "NAO PROTESTAR" no fluxo cartório, do 6º
        // dia em diante. Ele nunca vai a cartório, então nada de "último dia",
        // "prazo final" nem "em cartório" pra ele -- é só um título vencido
        // que precisa ser cobrado. Mesmas cores do EM_ATRASO (contraste já
        // medido), sem pintar a tela.
        SEM_PROTESTO: {
            ordem: 7,
            rotulo: () => 'Vencido',
            rotuloLegenda: 'Vencido',
            tint: '#EDF1F5', rail: '#4E5D6C', corTexto: '#151A21',
            relatorio: { rail: '#3E4C5A', tint: '#DCE4EB' },
            pintaTela: false
        }
    };

    // Rotulo do badge no documento, respeitando o flag de rotulos internos.
    function rotuloDocumento(situacao, registro) {
        if (!ROTULOS_INTERNOS_NO_DOCUMENTO && situacao.rotuloCliente) {
            return situacao.rotuloCliente(registro);
        }
        return situacao.rotulo(registro);
    }

    function rotuloLegendaDocumento(situacao) {
        if (!ROTULOS_INTERNOS_NO_DOCUMENTO && situacao.rotuloLegendaCliente) {
            return situacao.rotuloLegendaCliente;
        }
        return situacao.rotuloLegenda;
    }

    // ============================================================
    // CALENDARIO
    // ============================================================

    // Meio-dia evita que horario de verao empurre a data para o dia anterior.
    function normalizarData(data) {
        const d = new Date(data);
        d.setHours(12, 0, 0, 0);
        return d;
    }

    function chaveData(data) {
        const ano = data.getFullYear();
        const mes = String(data.getMonth() + 1).padStart(2, '0');
        const dia = String(data.getDate()).padStart(2, '0');
        return ano + '-' + mes + '-' + dia;
    }

    function formatarDataBr(data) {
        const dia = String(data.getDate()).padStart(2, '0');
        const mes = String(data.getMonth() + 1).padStart(2, '0');
        return dia + '/' + mes;
    }

    function adicionarDias(data, quantidade) {
        const d = normalizarData(data);
        d.setDate(d.getDate() + quantidade);
        return normalizarData(d);
    }

    function mesmaData(a, b) {
        return normalizarData(a).getTime() === normalizarData(b).getTime();
    }

    function compararDatas(a, b) {
        const ta = normalizarData(a).getTime();
        const tb = normalizarData(b).getTime();
        return ta < tb ? -1 : (ta > tb ? 1 : 0);
    }

    function diferencaEmDias(maior, menor) {
        const ms = normalizarData(maior).getTime() - normalizarData(menor).getTime();
        return Math.round(ms / 86400000);
    }

    // Algoritmo de Meeus/Butcher. Base para os tres feriados moveis brasileiros.
    function calcularPascoa(ano) {
        const a = ano % 19;
        const b = Math.floor(ano / 100);
        const c = ano % 100;
        const d = Math.floor(b / 4);
        const e = b % 4;
        const f = Math.floor((b + 8) / 25);
        const g = Math.floor((b - f + 1) / 3);
        const h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4);
        const k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const mes = Math.floor((h + l - 7 * m + 114) / 31);
        const dia = ((h + l - 7 * m + 114) % 31) + 1;
        return new Date(ano, mes - 1, dia, 12, 0, 0, 0);
    }

    // Memoiza por ano: com milhares de linhas, recalcular a cada consulta pesa.
    const _feriadosPorAno = new Map();

    function feriadosDoAno(ano) {
        if (_feriadosPorAno.has(ano)) return _feriadosPorAno.get(ano);

        const pascoa = calcularPascoa(ano);
        const aPartirDaPascoa = (offset) => chaveData(adicionarDias(pascoa, offset));

        const datas = FERIADOS_FIXOS.map(md => ano + '-' + md);

        if (ano >= CONSCIENCIA_NEGRA.vigenteA_partir_de) {
            datas.push(ano + '-' + CONSCIENCIA_NEGRA.mesDia);
        }

        datas.push(aPartirDaPascoa(-48)); // Carnaval (segunda)
        datas.push(aPartirDaPascoa(-47)); // Carnaval (terca)
        datas.push(aPartirDaPascoa(-2));  // Sexta-feira Santa
        datas.push(aPartirDaPascoa(60));  // Corpus Christi

        FERIADOS_ADICIONAIS.forEach(d => datas.push(d));

        const conjunto = new Set(datas);
        _feriadosPorAno.set(ano, conjunto);
        return conjunto;
    }

    function ehFeriado(data) {
        return feriadosDoAno(data.getFullYear()).has(chaveData(data));
    }

    function ehDiaUtil(data) {
        const diaSemana = data.getDay();
        if (diaSemana === 0 || diaSemana === 6) return false;
        return !ehFeriado(data);
    }

    // Se a propria data ja for util, ela e retornada.
    function primeiroDiaUtilAPartirDe(data) {
        let d = normalizarData(data);
        let guarda = 0;
        while (!ehDiaUtil(d)) {
            d = adicionarDias(d, 1);
            if (++guarda > 30) {
                throw new Error('Não foi possível encontrar dia útil a partir de ' + chaveData(data));
            }
        }
        return d;
    }

    // Sempre procura um dia util DEPOIS da data informada.
    function proximoDiaUtil(data) {
        return primeiroDiaUtilAPartirDe(adicionarDias(data, 1));
    }

    function calcularPrazos(dataVencimento) {
        const vencimento = normalizarData(dataVencimento);
        const dataSextoDia = adicionarDias(vencimento, DIAS_PRAZO_BASE);
        const dataLimitePagamento = primeiroDiaUtilAPartirDe(dataSextoDia);
        const dataEncaminhamento = proximoDiaUtil(dataLimitePagamento);
        return { dataVencimento: vencimento, dataSextoDia, dataLimitePagamento, dataEncaminhamento };
    }

    // ============================================================
    // LEITURA DO DOM
    // ============================================================

    // Remove acentos e padroniza caixa -- usado pra comparar texto vindo do
    // CRM (ex.: nome de portador) sem depender de como cada banco foi
    // digitado ("Itaú" vs "ITAU S/A" vs "itau").
    function normalizarTexto(texto) {
        return (texto || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase();
    }

    function esc(texto) {
        if (texto == null) return '';
        return String(texto).replace(/[&<>"']/g, c =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
        );
    }

    function extrairDias(texto) {
        if (!texto) return null;
        const m = texto.match(/(\d+)/);
        return m ? parseInt(m[1], 10) : null;
    }

    function converterDataBrasileira(texto) {
        if (!texto) return null;
        const m = texto.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
        if (!m) return null;

        const dia = parseInt(m[1], 10);
        const mes = parseInt(m[2], 10);
        let ano = parseInt(m[3], 10);
        if (ano < 100) ano += 2000;

        const data = new Date(ano, mes - 1, dia, 12, 0, 0, 0);
        const valida = data.getFullYear() === ano
                    && data.getMonth() === mes - 1
                    && data.getDate() === dia;
        return valida ? data : null;
    }

    function localizarTabela() {
        const direta = document.querySelector(SELETOR_TABELA);
        if (direta) return direta;

        // Fallback: le apenas o cabecalho, nao o textContent da tabela inteira.
        const candidatas = document.querySelectorAll('table');
        for (const t of candidatas) {
            const cab = (t.querySelector('thead') || {}).textContent || '';
            const up = cab.toUpperCase();
            if (up.includes('ATRASO') && up.includes('RAZ')) return t;
        }
        return null;
    }

    // Deriva os indices do data-key emitido pela SmartTable, em vez de fixar
    // numeros. Se uma coluna for adicionada, removida ou reordenada, continua
    // funcionando; se sumir de vez, falha com mensagem clara.
    function mapearColunas(tabela) {
        const idx = {};
        tabela.querySelectorAll('thead th[data-key]').forEach((th, i) => {
            idx[th.dataset.key] = i;
        });

        const faltando = COLUNAS_EXIGIDAS.filter(k => idx[k] === undefined);
        if (faltando.length > 0) {
            throw new Error('Coluna não encontrada na tabela: ' + faltando.join(', ') +
                            '. Verifique se a tela de títulos foi alterada.');
        }
        return idx;
    }

    // O campo SCPC fica no cabecalho do cliente. Ha dois <p> com a mesma classe,
    // entao a busca localiza o rotulo "SCPC:" e le o span seguinte.
    function obterValorScpc() {
        const paragrafos = document.querySelectorAll('p.text-sm.text-gray-700.mt-1');
        for (const p of paragrafos) {
            const spans = p.querySelectorAll('span');
            for (let i = 0; i < spans.length; i++) {
                if (spans[i].textContent.trim().toUpperCase() === 'SCPC:') {
                    const valor = spans[i + 1];
                    if (valor) return valor.textContent.trim().toLowerCase();
                }
            }
        }
        return null;
    }

    // ============================================================
    // CLASSIFICACAO
    // ============================================================
    //
    // Funcao pura: mesma entrada, mesma saida. Nao toca no DOM.
    //
    // Ordem de decisao:
    //   1. Posicao CARTORIO no CRM vence qualquer inferencia por data.
    //   2. Antes do prazo-base (1 a 5 dias): atraso inicial.
    //   2b. Posicao NAO PROTESTAR no fluxo cartorio, do 6o dia em diante:
    //       SEM_PROTESTO (v1.57.0) -- nunca vai a cartorio, entao nao tem
    //       ultimo dia, prazo final nem "em cartorio". No SCPC nada muda.
    //   3. Hoje e a data limite: ultimo dia.
    //   4. Ainda nao chegou na data limite: prazo prorrogado.
    //   5. Passou da data limite: negativado (SCPC) ou verificar posicao (cartorio).
    //
    function classificar(titulo, fluxo, hoje) {
        const { posicao, prazos, diasAtrasoReal, portador } = titulo;

        // posicao já vem em caixa alta (ver coletarRegistros), mas pode
        // chegar acentuada ("CARTÓRIO"); comparamos as duas formas aqui em
        // vez de chamar normalizarTexto() pra não alterar o formato usado
        // no resto da função.
        if (posicao.includes('CARTORIO') || posicao.includes('CARTÓRIO')) return 'EM_CARTORIO';
        // Posição PROTESTO (v1.130.0, AUTORIZADO pelo usuário em 18/11/2026: "tratar
        // PROTESTO como cartório"; valor confirmado por diagnóstico censurado em 3
        // clientes). Título protestado é título em cartório, qualquer que seja o
        // portador ou os dias. Palavra inteira: "NAO PROTESTAR" não casa.
        if (/(^|[^A-Z])PROTESTO([^A-Z]|$)/.test(normalizarTexto(posicao))) return 'EM_CARTORIO';

        if (diasAtrasoReal >= DIAS_ATRASO_MIN && diasAtrasoReal <= DIAS_ATRASO_MAX) {
            return 'EM_ATRASO';
        }

        // BUG REAL (confirmado com dado do usuário em 29/09/2026): um título
        // NAO PROTESTAR do Itaú, vencido há 10 dias, virava EM_CARTORIO pela
        // regra do portador lento abaixo, e o cliente saía da fila e do Alt+A
        // (na época, todos os vencidos "em cartório" viravam naoCobrar; regra
        // removida na v1.96.0). O usuário quer COBRAR quem tem "não protestar".
        if (fluxo !== 'SCPC' && normalizarTexto(posicao).includes(POSICAO_NAO_PROTESTAR)) return 'SEM_PROTESTO';

        const comparacao = compararDatas(hoje, prazos.dataLimitePagamento);

        if (comparacao === 0) return 'ULTIMO_DIA';
        if (comparacao < 0) return 'PRAZO_FINAL';

        // Passou do prazo.
        if (fluxo === 'SCPC') return 'NEGATIVADO_SCPC';

        // Fluxo cartorio: o prazo venceu mas o CRM ainda mostra COBRANCA.
        //
        // CORREÇÃO (regra de negócio confirmada pelo usuário): alguns
        // portadores -- Itaú confirmado -- demoram mais de um dia útil pra
        // atualizar a posicaoDescricao pra CARTORIO no sistema, mesmo com o
        // título já protestado de fato. Pra esses portadores, uma vez que o
        // prazo já passou, tratamos como EM_CARTORIO mesmo sem essa
        // confirmação explícita do CRM -- em vez de esperar um dado que,
        // pra esses bancos, sabidamente chega atrasado.
        const portadorNormalizado = normalizarTexto(portador);
        const ehPortadorLentoParaAtualizar = PORTADORES_CARTORIO_LENTO_PARA_ATUALIZAR.some(
            (nome) => portadorNormalizado.includes(nome)
        );
        if (ehPortadorLentoParaAtualizar) return 'EM_CARTORIO';

        // Outros portadores: nao assumimos que foi para cartorio; sinalizamos
        // para conferencia manual.
        return 'VERIFICAR_POSICAO';
    }

    // ============================================================
    // COLETA
    // ============================================================

    // FONTE DOS TÍTULOS (v1.45.0, AUTORIZADO pelo usuário: "aceitar uma
    // lista de títulos, sem mudar nenhuma regra de classificação"). A
    // página do cliente baixada por fetch (Alt+U sem abrir aba) não tem a
    // tabela desenhada -- ela traz os MESMOS dados em __TITULOS_ABERTOS__, que
    // a SmartTable do CRM usa pra desenhar a tabela. Cada título vira aqui o
    // MESMO texto que a célula mostraria (confirmado na fixture real:
    // "14/09/2026", "7 dias"/"Em dia", posição/portador como vêm), e passa
    // pelo MESMO laço e pela MESMA classificar() da tabela da tela.
    function isoParaDataBrasileira(iso) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
        return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
    }

    function textoDoTituloComoNaTabela(t, chave) {
        const v = t ? t[chave] : undefined;
        if (chave === 'dataVencimento') return isoParaDataBrasileira(v);
        if (chave === 'diasAtraso') return (typeof v === 'number' && v > 0) ? v + ' dias' : 'Em dia';
        if (chave === 'valorEmAberto') {
            return typeof v === 'number' && isFinite(v)
                ? 'R$\u00a0' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                : '';
        }
        return v === null || v === undefined ? '' : String(v).trim();
    }

    /**
     * @param {Date} hoje
     * @param {{titulos: object[], scpc: string|null, tituloEmAcordo?: Function, tituloForaDoRelatorio?: Function}} [fonte]
     *   Sem fonte: a tabela desta página (o de sempre). Com fonte: a lista
     *   de títulos de outra página (__TITULOS_ABERTOS__), o SCPC dela ("s"/"n")
     *   e quem responde "este título está em acordo?" / "está fora do
     *   relatório?" pra ELA.
     */
    function coletarRegistros(hoje, fonte) {
        let linhasFonte;
        let scpc;
        let tituloEmAcordo = window.__negociacoes?.tituloEmAcordo;
        let tituloForaDoRelatorio = window.__alertaCliente?.tituloForaDoRelatorio;
        if (fonte) {
            if (!Array.isArray(fonte.titulos)) throw new Error('Lista de títulos inválida.');
            linhasFonte = fonte.titulos.map((t) => ({ linha: null, ler: (chave) => textoDoTituloComoNaTabela(t, chave) }));
            scpc = typeof fonte.scpc === 'string' ? fonte.scpc.trim().toLowerCase() : null;
            tituloEmAcordo = fonte.tituloEmAcordo;
            tituloForaDoRelatorio = fonte.tituloForaDoRelatorio;
        } else {
            const tabela = localizarTabela();
            if (!tabela) {
                throw new Error('Tabela de títulos não encontrada nesta página.');
            }
            const idx = mapearColunas(tabela);
            scpc = obterValorScpc();
            linhasFonte = [];
            tabela.querySelectorAll('tbody tr').forEach((linha) => {
                const celulas = linha.querySelectorAll('td');
                linhasFonte.push({
                    linha,
                    vazia: celulas.length === 0,
                    ler: (chave) => (celulas[idx[chave]] ? celulas[idx[chave]].textContent.trim() : ''),
                });
            });
        }
        const fluxo = scpc === 's' ? 'SCPC' : 'CARTORIO';

        const registros = [];
        const ignorados = [];
        const naoCobrar = [];
        // ACORDO (v1.41.0, AUTORIZADO pelo usuário: "tirar do relatório os
        // títulos que estão no acordo"): título de acordo ATIVA ou CONCLUIDA
        // (Módulo 16) não é cobrado -- fica aqui, fora do relatório e da
        // mensagem. Sem o Módulo 16, nada muda.
        const emAcordo = [];
        // FORA DO RELATÓRIO (v1.47.0, AUTORIZADO pelo usuário: "consultar a
        // lista de títulos escondidos no mesmo ponto em que hoje consulta os
        // títulos em acordo"): título em cartório marcado no painel "⚠
        // Alerta" (Módulo 12) sai da cobrança inteira -- relatório, mensagem,
        // nota e Alt+U -- até constar como pago. Sem o Módulo 12, nada muda.
        const foraDoRelatorio = [];

        linhasFonte.forEach(({ linha, vazia, ler }, ordem) => {
            try {
                if (vazia) return;

                const vencimentoTexto = ler('dataVencimento');
                const dataVencimento = converterDataBrasileira(vencimentoTexto);

                if (!dataVencimento) {
                    ignorados.push({ ordem, motivo: 'vencimento ilegível: "' + vencimentoTexto + '"' });
                    // A3 (rodada B, AUTORIZADO pelo usuário em 09/10/2026): título "NÃO COBRAR"/"CARTEIRA" com
                    // vencimento ilegível também dispara o banner (antes sumia calado, sem data para calcular).
                    const posicaoIlegivel = ler('posicaoDescricao').toUpperCase();
                    if (POSICOES_EXCLUIDAS_DE_COBRANCA.some((p) => normalizarTexto(posicaoIlegivel).includes(p))) {
                        naoCobrar.push({
                            linha, ordem, titulo: ler('numeroTitulo'), parcela: ler('sequencia'),
                            tituloCompleto: ler('numeroTitulo') + '/' + ler('sequencia'), razaoSocial: ler('razaoSocial'),
                            vencimentoTexto, saldoTexto: ler('valorEmAberto'), posicao: posicaoIlegivel, portador: ler('portadorDescricao'),
                            diasAtrasoReal: null, diasInformados: null, divergenciaDias: false, fluxo,
                        });
                    }
                    return;
                }

                const diasAtrasoReal = diferencaEmDias(hoje, dataVencimento);

                // Titulo a vencer nao entra no relatorio.
                if (diasAtrasoReal < DIAS_ATRASO_MIN) return;

                const diasInformados = extrairDias(ler('diasAtraso'));

                const registro = {
                    linha,
                    ordem,
                    titulo: ler('numeroTitulo'),
                    parcela: ler('sequencia'),
                    // Formato "901968/4" -- mesmo padrão usado na tela de
                    // Promessas, pra permitir cruzar título da promessa
                    // com título da tabela principal.
                    tituloCompleto: ler('numeroTitulo') + '/' + ler('sequencia'),
                    razaoSocial: ler('razaoSocial'),
                    vencimentoTexto,
                    saldoTexto: ler('valorEmAberto'),
                    posicao: ler('posicaoDescricao').toUpperCase(),
                    portador: ler('portadorDescricao'),
                    diasAtrasoReal,
                    diasInformados,
                    // Divergencia entre o que o CRM mostra e o que calculamos aqui.
                    // Costuma indicar dado desatualizado no ERP.
                    divergenciaDias: diasInformados !== null && diasInformados !== diasAtrasoReal,
                    prazos: calcularPrazos(dataVencimento),
                    fluxo
                };

                // SEGURANÇA (bug real reportado pelo usuário: cliente foi
                // cobrado por engano com título marcado "NÃO COBRAR" no CRM).
                // Confirmado no HTML real: "NAO COBRAR" e "CARTEIRA" são
                // valores possíveis de posicaoDescricao (junto de
                // "COBRANCA"/"CARTORIO") -- confirmado com o usuário que
                // AMBOS significam "não cobrar este título". Nunca entram em
                // registros -- ficam de fora do relatório, da mensagem do
                // Alt+A e da nota do Módulo 2, não importa os dias de
                // atraso. Guardados à parte só pra rastreabilidade/aviso
                // visual (ver avisarSeNaoCobrar mais abaixo).
                const posicaoNormalizada = normalizarTexto(registro.posicao);
                const motivoExclusao = POSICOES_EXCLUIDAS_DE_COBRANCA.find((p) => posicaoNormalizada.includes(p));
                if (motivoExclusao) {
                    naoCobrar.push(registro);
                    return;
                }

                registro.situacaoKey = classificar(registro, fluxo, hoje);
                if (tituloEmAcordo?.(registro.tituloCompleto)) {
                    emAcordo.push(registro);
                    return;
                }
                if (tituloForaDoRelatorio?.(registro.tituloCompleto)) {
                    foraDoRelatorio.push(registro);
                    return;
                }
                registros.push(registro);

            } catch (erro) {
                ignorados.push({ ordem, motivo: erro.message });
            }
        });

        // CENSURADO (revisão geral, 29/09/2026, AUTORIZADO pelo usuário,
        // lote D): o motivo trazia o texto da célula e a mensagem do erro,
        // que podem ter dado do cliente. O console mostra só a posição e o tipo.
        if (ignorados.length > 0) {
            console.warn('[aviso-cobranca] ' + ignorados.length + ' linha(s) ignorada(s):',
                ignorados.map(i => ({
                    ordem: i.ordem,
                    motivo: String(i.motivo).startsWith('vencimento ilegível') ? 'vencimento ilegível' : 'erro ao ler a linha'
                })));
        }

        // REGRA REMOVIDA (v1.96.0, AUTORIZADO pelo usuário, 09/10/2026): "todos
        // os títulos vencidos em cartório" deixou de virar naoCobrar. Os títulos
        // ficam em "registros" e o cliente é cobrado normalmente (Alt+A, Alt+S);
        // na fila do Alt+U ele cai na faixa 16, a última (Módulo 7). Só NAO
        // COBRAR / CARTEIRA por título (acima) e o "Não cobrar" do Alerta
        // (Módulo 12) continuam tirando o cliente da cobrança.

        // CENSURADO (mesma revisão): número do título e vencimento ligam o
        // log a um cliente. Sai o apelido estável do título (Módulo 8) e os
        // dois números de dias.
        const divergentes = registros.filter(r => r.divergenciaDias);
        if (divergentes.length > 0) {
            const apelido = (valor) => window.__smartTableUtil?.apelidoParaLog?.(valor) ?? 'tit.????';
            console.warn('[aviso-cobranca] Divergência entre dias do CRM e dias calculados:',
                divergentes.map(r => ({
                    titulo: apelido(r.tituloCompleto),
                    crm: r.diasInformados,
                    calculado: r.diasAtrasoReal
                })));
        }

        return { registros, fluxo, scpc, ignorados, divergentes, naoCobrar, emAcordo, foraDoRelatorio };
    }

    async function aguardarGrupoParaRelatorio() {
        if (window.__alertaGrupo) return window.__alertaGrupo;
        if (window.__alertaGrupoCarregado !== true) return null;

        const prazoFinal = Date.now() + 3500;
        while (!window.__alertaGrupo && Date.now() < prazoFinal) {
            await new Promise((resolver) => setTimeout(resolver, 100));
        }
        if (!window.__alertaGrupo) {
            throw new Error('A leitura do grupo econômico não terminou. Confira a aba Grupo e tente gerar o relatório novamente.');
        }
        return window.__alertaGrupo;
    }

    function consolidarDadosDoGrupo(dadosPagina, fontesGrupo) {
        if (!Array.isArray(fontesGrupo) || fontesGrupo.length === 0) return dadosPagina;
        if (!Array.isArray(dadosPagina?.registros)) throw new Error('Dados da razão atual inválidos para consolidação.');
        if (dadosPagina.ignorados?.length) {
            throw new Error('Há títulos da razão atual que não puderam ser lidos. O relatório consolidado foi bloqueado para evitar uma imagem incompleta.');
        }

        const fontes = [{ cnpj: new URL(window.location.href).searchParams.get('cnpj') || '', dados: dadosPagina }, ...fontesGrupo];
        const registros = [];
        const chaves = new Set();
        let duplicados = 0;

        for (const fonte of fontes) {
            if (!fonte?.dados || !Array.isArray(fonte.dados.registros)) {
                throw new Error('Uma das fontes do grupo retornou dados inválidos.');
            }
            const cnpj = String(fonte.cnpj || '').replace(/\D/g, '');
            for (const registro of fonte.dados.registros) {
                const chave = cnpj + '|' + String(registro.tituloCompleto || '').trim();
                if (chaves.has(chave)) {
                    duplicados += 1;
                    continue;
                }
                chaves.add(chave);
                registros.push({
                    ...registro,
                    razaoSocial: String(fonte.razaoSocial || registro.razaoSocial || '').trim(),
                    fluxo: registro.fluxo || fonte.dados.fluxo,
                });
            }
        }

        if (duplicados) {
            console.warn('[aviso-cobranca] Títulos repetidos entre as fontes do grupo foram deduplicados:', duplicados);
        }

        const fluxos = new Set(registros.map((r) => r.fluxo).filter((f) => f === 'SCPC' || f === 'CARTORIO'));
        const fluxo = fluxos.size > 1 ? 'MISTO' : (fluxos.values().next().value || dadosPagina.fluxo);
        const juntar = (campo) => fontes.flatMap((f) => Array.isArray(f.dados[campo]) ? f.dados[campo] : []);
        return {
            ...dadosPagina,
            registros,
            fluxo,
            scpc: fluxo === 'MISTO' ? null : (fluxo === 'SCPC' ? 's' : 'n'),
            divergentes: registros.filter((r) => r.divergenciaDias),
            naoCobrar: juntar('naoCobrar'),
            emAcordo: juntar('emAcordo'),
            foraDoRelatorio: juntar('foraDoRelatorio'),
            ignorados: juntar('ignorados'),
        };
    }

    async function obterDadosDoRelatorio(hoje, dadosPagina) {
        const grupo = await aguardarGrupoParaRelatorio();
        if (!grupo) return dadosPagina;
        if (grupo.leituraIncompleta) {
            throw new Error('Não consegui ler a tabela do grupo econômico. O relatório foi bloqueado para evitar omitir uma razão social.');
        }
        if (!Array.isArray(grupo.empresasComVencido)) {
            throw new Error('A lista de empresas com saldo vencido do grupo está inválida.');
        }
        if (grupo.empresasComVencido.length === 0) return dadosPagina;
        if (typeof window.__grupoEconomico?.buscarDadosParaRelatorio !== 'function') {
            throw new Error('O leitor consolidado do grupo não está disponível. Atualize o SmartTable e tente novamente.');
        }

        const fontesGrupo = await window.__grupoEconomico.buscarDadosParaRelatorio(hoje);
        if (!Array.isArray(fontesGrupo)) throw new Error('A leitura das outras razões retornou um formato inválido.');
        return consolidarDadosDoGrupo(dadosPagina, fontesGrupo);
    }

    // ============================================================
    // DESTAQUE NA TELA
    // ============================================================
    //
    // Usa classe CSS em vez de style inline: a SmartTable recria o tbody ao
    // ordenar ou filtrar. O box-shadow inset desenha o rail sem deslocar o
    // layout de colunas ja calculado pela SmartTable.
    //
    let _estiloInjetado = false;

    function injetarEstilos() {
        if (_estiloInjetado) return;
        _estiloInjetado = true;

        const regras = Object.keys(SITUACOES)
            .filter(k => SITUACOES[k].pintaTela)
            .map(k => {
                const s = SITUACOES[k];
                const cls = '.cob-' + k.toLowerCase();
                return cls + ' > td {' +
                       ' background-color: ' + s.tint + ' !important;' +
                       ' color: ' + s.corTexto + ' !important; }\n' +
                       cls + ' > td:first-child {' +
                       ' box-shadow: inset 3px 0 0 ' + s.rail + '; }';
            })
            .join('\n');

        const estilo = document.createElement('style');
        estilo.id = 'aviso-cobranca-estilos';
        estilo.textContent = regras;
        document.head.appendChild(estilo);
    }

    function limparDestaques(tabela) {
        tabela.querySelectorAll('tbody tr').forEach(tr => {
            tr.className = tr.className.replace(/\bcob-\S+/g, '').trim();
            tr.style.backgroundColor = '';
        });
    }

    function aplicarDestaques(registros) {
        registros.forEach(r => {
            const s = SITUACOES[r.situacaoKey];
            if (s.pintaTela && r.linha && r.linha.isConnected) {
                r.linha.classList.add('cob-' + r.situacaoKey.toLowerCase());
            }
        });
    }

    // A SmartTable recria as linhas em cada ordenacao/filtro, o que apagaria os
    // destaques. O observer reaplica pelo TÍTULO de cada linha.
    //
    // CORRIGIDO (revisão geral, 29/09/2026, AUTORIZADO pelo usuário, lote D):
    // reaplicava pelo ÍNDICE da linha. Depois de ordenar ou filtrar, a cor
    // de "Último dia", "Em cartório" ou "SCPC" caía em OUTRO título. Agora
    // cada linha é lida pelas colunas número/sequência (as mesmas da coleta)
    // e a classe velha sai antes.
    let _observer = null;

    function observarTabela(tabela, registros) {
        if (_observer) _observer.disconnect();

        const tbody = tabela.querySelector('tbody');
        if (!tbody) return;

        let idx;
        try {
            idx = mapearColunas(tabela);
        } catch (erro) {
            return; // sem as colunas, não há como saber qual título é qual linha
        }
        const porTitulo = new Map(registros.map(r => [r.tituloCompleto, r.situacaoKey]));
        const tituloDaLinha = (tr) => {
            const celulas = tr.querySelectorAll('td');
            const numero = celulas[idx.numeroTitulo] ? celulas[idx.numeroTitulo].textContent.trim() : '';
            const sequencia = celulas[idx.sequencia] ? celulas[idx.sequencia].textContent.trim() : '';
            return numero ? numero + '/' + sequencia : null;
        };

        _observer = new MutationObserver(() => {
            tbody.querySelectorAll('tr').forEach((tr) => {
                tr.className = tr.className.replace(/\bcob-\S+/g, '').trim();
                const key = porTitulo.get(tituloDaLinha(tr));
                if (key && SITUACOES[key].pintaTela) {
                    tr.classList.add('cob-' + key.toLowerCase());
                }
            });
        });

        _observer.observe(tbody, { childList: true });
    }

    // ============================================================
    // RELATORIO
    // ============================================================

    // Marcador discreto quando o CRM e o calculo divergem.
    function marcaDivergencia(r) {
        return r.divergenciaDias
            ? ' <span title="Dias informados pelo CRM: ' + r.diasInformados + '" ' +
              'style="color:' + TOKENS.atencao + '; font-weight:700;">*</span>'
            : '';
    }

    // "1 dia" no singular (v1.165.0): o relatorio escrevia "1 dias".
    function textoDias(n) {
        return Number(n) === 1 ? '1 dia' : n + ' dias';
    }

    // Selo da situacao (rotulo e cores vem so do SITUACOES). Usado pelo
    // Desktop e pelo Celular.
    // CAUSA RAIZ DE VERDADE (depois de seis rodadas de ajuste de CSS que não
    // resolviam de vez): não era o HTML/CSS do badge, era a versão da lib
    // html2canvas-pro (ver comentário em HTML2CANVAS_URL). Confirmado
    // reproduzindo com Playwright + Chromium real -- o badge original (com
    // padding/border-radius) renderiza perfeito na 2.4.4. Badge vazado:
    // contorno + texto no rail. Le melhor que fundo solido sobre uma linha
    // que ja e colorida.
    // `cheio` (so o Celular): fundo na cor do rail e texto branco, para as
    // situacoes de acao. Sem ele, o selo e o de sempre (Desktop inalterado).
    function seloSituacao(s, r, tamanho, cheio) {
        const trilho = s.relatorio.rail;
        return '<span style="padding:3px 9px; border-radius:3px; ' +
            'font-size:' + (tamanho || '11.5px') + '; font-weight:700; letter-spacing:0.01em; ' +
            'border:1px solid ' + trilho + '; color:' + (cheio ? '#FFFFFF' : trilho) + '; ' +
            'background:' + (cheio ? trilho : 'rgba(255,255,255,0.55)') + ';">' +
            esc(rotuloDocumento(s, r)) + '</span>';
    }

    const FILETE_SOBRE_FUNDO = 'rgba(255,255,255,0.7)';

    function montarLinhas(registros) {
        return registros.map(r => {
            const s = SITUACOES[r.situacaoKey];
            // v1.165.0: filete claro sobre o fundo colorido (antes cinza, que cortava a barra).
            const celula = 'padding:11px 14px; border-bottom:1px solid ' + FILETE_SOBRE_FUNDO +
                           '; color:' + s.corTexto + ';';
            // nowrap: com razão social longa, a tabela (layout automático)
            // espreme as demais colunas até a largura mínima do conteúdo --
            // sem isso "R$ 1.651,96" e o badge "Negativado (SCPC)" quebravam
            // em duas linhas. A coluna Cliente absorve a quebra no lugar.
            const numerica = celula + ' font-variant-numeric:tabular-nums; white-space:nowrap;';

            const marca = marcaDivergencia(r);

            return '<tr style="background:' + s.relatorio.tint + ';">' +
                // Rail: barra de cor a esquerda. Segundo canal de diferenciacao,
                // legivel mesmo em preto e branco ou sob compressao. v1.165.0: 6px
                // continuos (tabela "separate", sem espaco entre linhas). NAO use
                // box-shadow inset aqui: no html2canvas-pro (que gera a imagem) ele sai com
                // ~3px e um fio fantasma na coluna; border-left:6px sai identico ao navegador.
                '<td style="' + celula + ' font-weight:600; border-left:6px solid ' + s.relatorio.rail + ';">' +
                    esc(r.titulo) + '</td>' +
                '<td style="' + numerica + ' text-align:center;">' + esc(r.parcela) + '</td>' +
                '<td style="' + celula + '">' + esc(r.razaoSocial) + '</td>' +
                '<td style="' + numerica + ' text-align:center;">' + esc(r.vencimentoTexto) + '</td>' +
                '<td style="' + numerica + ' text-align:right;">' + esc(r.saldoTexto) + '</td>' +
                '<td style="' + numerica + ' text-align:center;">' +
                    textoDias(r.diasAtrasoReal) + marca + '</td>' +
                '<td style="' + celula + ' text-align:center; white-space:nowrap;">' +
                    seloSituacao(s, r) +
                '</td>' +
            '</tr>';
        }).join('');
    }

    function montarLegenda(registros) {
        const usadas = new Set(registros.map(r => r.situacaoKey));

        return Object.keys(SITUACOES)
            .filter(k => usadas.has(k))
            .sort((a, b) => SITUACOES[a].ordem - SITUACOES[b].ordem)
            .map(k => {
                const s = SITUACOES[k];
                return '<div style="display:flex; align-items:center; gap:6px; font-size:11px; ' +
                    'color:' + TOKENS.tinta2 + ';">' +
                    // Amostra reproduz o par tint+rail da linha, nao um quadrado chapado.
                    '<span style="width:16px; height:12px; border-radius:2px; flex-shrink:0; ' +
                    'background:' + s.relatorio.tint + '; border-left:3px solid ' + s.relatorio.rail + ';"></span>' +
                    esc(rotuloLegendaDocumento(s)) + '</div>';
            })
            .join('');
    }

    function montarAvisos(registros, fluxo, hoje, tamanho) {
        // Em relatório consolidado, cada título mantém seu próprio fluxo:
        // pode haver aviso de Cartório e de SCPC na mesma imagem.
        const fluxos = fluxo === 'MISTO'
            ? [...new Set(registros
                .filter((r) => r.situacaoKey === 'ULTIMO_DIA' && mesmaData(r.prazos.dataLimitePagamento, hoje))
                .map((r) => r.fluxo)
                .filter((f) => f === 'SCPC' || f === 'CARTORIO'))]
            : [fluxo];
        return fluxos.map((fluxoDoAviso) => {
            const registrosDoFluxo = fluxo === 'MISTO'
                ? registros.filter((r) => r.fluxo === fluxoDoAviso)
                : registros;
            const temUltimoDia = registrosDoFluxo.some((r) =>
                r.situacaoKey === 'ULTIMO_DIA' && mesmaData(r.prazos.dataLimitePagamento, hoje)
            );
            if (!temUltimoDia) return '';

            const cfg = fluxoDoAviso === 'SCPC' ? SITUACOES.ULTIMO_DIA.avisoScpc : SITUACOES.ULTIMO_DIA.aviso;
            const corBarra = fluxoDoAviso === 'SCPC'
                ? SITUACOES.NEGATIVADO_SCPC.relatorio.rail
                : SITUACOES.ULTIMO_DIA.relatorio.rail;

            return '<div style="display:flex; gap:10px; margin-top:16px; width:100%; ' +
                'flex-wrap:wrap; box-sizing:border-box;">' +
                '<div style="flex:1; min-width:280px; padding:11px 13px; border:1px solid ' + cfg.borda +
                '; border-left:3px solid ' + corBarra + '; background:' + cfg.fundo +
                '; border-radius:4px; box-sizing:border-box;">' +
                    '<div style="font-size:' + (tamanho || '11.5px') + '; font-weight:700; color:' + corBarra +
                    '; margin-bottom:4px;">' + esc(cfg.titulo) + '</div>' +
                    '<div style="font-size:' + (tamanho || '10.5px') + '; line-height:1.45; color:' + TOKENS.tinta2 + ';">' +
                        esc(cfg.texto) + '</div>' +
                '</div></div>';
        }).join('');
    }

    function montarRodape(divergentes, tamanho) {
        if (divergentes.length === 0) return '';
        return '<div style="margin-top:10px; font-size:' + (tamanho || '10px') + '; color:' + TOKENS.tinta2 + ';">' +
            '<span style="color:' + TOKENS.atencao + '; font-weight:700;">*</span> ' +
            'Dias de atraso calculados a partir da data de vencimento. ' +
            divergentes.length + ' título(s) apresentam contagem diferente da exibida no sistema.' +
            '</div>';
    }

    // Converte texto de moeda em formato brasileiro ("R$ 1.234,56") pra
    // número -- remove separador de milhar (.) e troca a vírgula decimal
    // por ponto. Retorna null se não conseguir reconhecer um número.
    function converterMoedaBrasileira(texto) {
        if (!texto) return null;
        const limpo = String(texto).replace(/[^\d,.-]/g, '').trim();
        if (!limpo) return null;
        const numerico = limpo.replace(/\./g, '').replace(',', '.');
        const valor = parseFloat(numerico);
        return Number.isFinite(valor) ? valor : null;
    }

    function formatarMoedaBrasileira(valor) {
        return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    // Cartão de total: só faz sentido com 2+ títulos (com 1 só, seria igual
    // ao saldo já mostrado na própria linha) -- CONFIRMADO com o usuário.
    function montarTotalizador(registros, tamanho) {
        if (registros.length <= 1) return '';

        const valores = registros.map(r => converterMoedaBrasileira(r.saldoTexto));
        const semValorReconhecido = valores.filter(v => v === null).length;
        if (semValorReconhecido > 0) {
            console.warn('[aviso-cobranca] ' + semValorReconhecido + ' saldo(s) não reconhecido(s) como valor ' +
                'monetário -- ficaram de fora do Valor Total do relatório.');
        }

        const total = valores.reduce((soma, v) => soma + (v || 0), 0);

        // Cartão de resumo, não uma linha "grudada" na tabela -- mesma
        // linguagem visual do cabeçalho (fundo escuro, texto branco) pra
        // ler como o total de um extrato, não como um dado jogado a mais.
        return '<div style="display:flex; justify-content:space-between; align-items:center; ' +
            'margin-top:12px; padding:9px 16px; background:' + TOKENS.cabecalho + '; ' +
            'border-radius:6px; box-sizing:border-box;">' +
                '<div style="font-size:' + (tamanho || '11px') + '; font-weight:600; letter-spacing:0.03em; ' +
                'color:rgba(255,255,255,0.7); text-transform:uppercase;">' +
                    registros.length + ' títulos vencidos</div>' +
                '<div style="text-align:right;">' +
                    '<div style="font-size:' + (tamanho || '10px') + '; font-weight:600; letter-spacing:0.03em; ' +
                    'color:rgba(255,255,255,0.7); text-transform:uppercase; margin-bottom:1px;">' +
                        'Valor total</div>' +
                    '<div style="font-size:16px; font-weight:700; color:#FFFFFF; ' +
                    'font-variant-numeric:tabular-nums;">' +
                        esc(formatarMoedaBrasileira(total)) + '</div>' +
                '</div>' +
            '</div>';
    }

    // ============================================================
    // FORMATO DO RELATORIO (Celular / Desktop) -- so APRESENTACAO
    // ============================================================
    //
    // O formato escolhido so decide qual HTML vai para a captura; coleta,
    // classificacao, totalizador e avisos sao os mesmos. Desktop = relatorio
    // de sempre. Celular = layout vertical proprio (360px): ate 5 titulos em
    // cards, 6 a 10 em lista compacta, 11 ou mais em uma linha por titulo.
    const FORMATOS = ['celular', 'desktop'];
    const CHAVE_FORMATO = 'smarttable_aviso_formato_v1';
    const LIMITE_CARDS = 5;            // 1 a 5 titulos: cards
    const LIMITE_LISTA_COMPACTA = 10;  // 6 a 10: lista compacta; acima de 10 (11+): uma linha por titulo (sem teto)
    const LARGURA_CELULAR_PX = 768;   // so o padrao do 1o acesso, nunca a fonte de verdade
    let _formatoDaSessao = null;      // clique desta pagina (vale mesmo se o storage falhar)

    function formatoAtual() {
        if (FORMATOS.includes(_formatoDaSessao)) return _formatoDaSessao;
        try {
            const salvo = window.localStorage.getItem(CHAVE_FORMATO);
            if (FORMATOS.includes(salvo)) return salvo;
        } catch (e) { /* storage indisponivel: segue com o padrao */ }
        return (window.innerWidth || 1024) < LARGURA_CELULAR_PX ? 'celular' : 'desktop';
    }

    function salvarFormato(formato) {
        if (!FORMATOS.includes(formato)) return;
        _formatoDaSessao = formato;
        try { window.localStorage.setItem(CHAVE_FORMATO, formato); }
        catch (e) { /* sem persistencia: a escolha vale so ate recarregar */ }
    }

    // Rotulo do botao Gerar: diz em qual formato o proximo relatorio sai.
    function rotuloDoBotao() {
        return 'Gerar Relatório · ' + (formatoAtual() === 'celular' ? 'Celular' : 'Desktop');
    }

    const FONTE_RELATORIO = "font-family:-apple-system,'Segoe UI',Arial,sans-serif;";
    const LARGURA_RELATORIO_CELULAR_PX = 360;   // imagem mais estreita = texto maior no WhatsApp
    const TAMANHO_MIN_CELULAR = '12px';         // piso do selo e das linhas secundarias

    // Selo cheio so nas situacoes de acao que o cliente ve como tal.
    const SELO_CHEIO = ['ULTIMO_DIA', 'EM_CARTORIO', 'NEGATIVADO_SCPC'];

    // Ordem de prioridade do relatório (regra aprovada para Celular em
    // 08/10/2026 e agora aplicada também ao Desktop). No fluxo Cartório:
    // último dia, prazo final, em atraso (e "vencido"), em cartório; dentro de
    // cada grupo, maior atraso primeiro. No SCPC: maior atraso primeiro. Em
    // grupos mistos, todo o SCPC vem antes do Cartório. Ordena uma cópia:
    // os registros originais continuam intactos para os cálculos e avisos.
    const URGENCIA_RELATORIO = {
        ULTIMO_DIA: 0, PRAZO_FINAL: 1, EM_ATRASO: 2, SEM_PROTESTO: 2,
        VERIFICAR_POSICAO: 2, EM_CARTORIO: 3, NEGATIVADO_SCPC: 3
    };
    function ordenarPorPrioridade(registros, fluxo) {
        const posicao = new Map(registros.map((r, i) => [r, i]));
        const grupo = (r) => {
            const fluxoDoRegistro = fluxo === 'MISTO' ? r.fluxo : fluxo;
            if (fluxoDoRegistro === 'SCPC') return fluxo === 'MISTO' ? -1 : 0;
            return URGENCIA_RELATORIO[r.situacaoKey] ?? 2;
        };
        return registros.slice().sort((a, b) =>
            (grupo(a) - grupo(b)) ||
            (b.diasAtrasoReal - a.diasAtrasoReal) ||
            (posicao.get(a) - posicao.get(b)));
    }

    // Nome do cliente no cabecalho: a razao social da propria tabela, so se
    // TODAS as linhas tiverem a mesma. Com razoes diferentes (ou vazia), nao
    // mostra nome no cabecalho e cada linha mantem a sua.
    function nomeDoCabecalho(registros) {
        const nomes = new Set(registros.map(r => (r.razaoSocial || '').trim()));
        if (nomes.size !== 1) return '';
        return [...nomes][0];
    }

    // Bloco unico (v1.165.0): os titulos do Celular nao tem vao entre si. Cada um e uma barra de
    // cor de 6px continua + o conteudo com um filete de 1px embaixo (nada de margin entre
    // titulos). O contorno arredondado recorta o conjunto e a margem negativa esconde o filete
    // do ultimo.
    function envolverTitulos(itens) {
        return '<div style="border:1px solid ' + TOKENS.divisor + '; border-radius:6px; overflow:hidden;">' +
            '<div style="margin-bottom:-1px;">' + itens + '</div></div>';
    }

    function barraDoTitulo(s) {
        return '<div style="width:6px; flex-shrink:0; background:' + s.relatorio.rail + ';"></div>';
    }

    // Card detalhado (1 a 5 titulos), fundo neutro: a cor fica na barra e no
    // selo. Prioridade: titulo, saldo, atraso, parcela, vencimento, situacao.
    function montarCards(registros, nome) {
        return envolverTitulos(registros.map(r => {
            const s = SITUACOES[r.situacaoKey];
            const cheio = SELO_CHEIO.includes(r.situacaoKey);
            return '<div style="display:flex; background:' + TOKENS.papel + '; color:' + s.corTexto + ';">' +
                barraDoTitulo(s) +
                '<div style="flex:1; min-width:0; padding:12px 14px; border-bottom:1px solid ' + TOKENS.divisor + ';">' +
                '<div style="font-size:18px; font-weight:700; letter-spacing:-0.1px;">' +
                    'Título nº ' + esc(r.titulo) + '</div>' +
                '<div style="display:flex; justify-content:space-between; align-items:baseline; ' +
                'margin-top:6px; font-variant-numeric:tabular-nums;">' +
                    '<span style="font-size:22px; font-weight:700;">' + esc(r.saldoTexto) + '</span>' +
                    '<span style="font-size:16px; font-weight:700; white-space:nowrap;">' +
                        textoDias(r.diasAtrasoReal) + marcaDivergencia(r) + '</span>' +
                '</div>' +
                '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; ' +
                'margin-top:6px; font-size:' + TAMANHO_MIN_CELULAR + '; color:' + TOKENS.tinta2 + ';">' +
                    '<span>Parcela ' + esc(r.parcela) + (nome ? '' : ' · ' + esc(r.razaoSocial)) + '</span>' +
                    '<span style="white-space:nowrap; font-variant-numeric:tabular-nums;">Venc. ' +
                        esc(r.vencimentoTexto) + '</span>' +
                '</div>' +
                '<div style="margin-top:8px;">' + seloSituacao(s, r, TAMANHO_MIN_CELULAR, cheio) + '</div>' +
                '</div></div>';
        }).join(''));
    }

    // Lista compacta (6 a 10 titulos): 3 linhas por titulo, sem cabecalho
    // de colunas. Com o nome no cabecalho, a 3a linha leva so o selo.
    function montarListaCompacta(registros, nome) {
        return envolverTitulos(registros.map(r => {
            const s = SITUACOES[r.situacaoKey];
            const cheio = SELO_CHEIO.includes(r.situacaoKey);
            return '<div style="display:flex; background:' + TOKENS.papel + '; color:' + s.corTexto + ';">' +
                barraDoTitulo(s) +
                '<div style="flex:1; min-width:0; padding:8px 12px; border-bottom:1px solid ' + TOKENS.divisor + ';">' +
                '<div style="display:flex; justify-content:space-between; align-items:baseline; ' +
                'font-variant-numeric:tabular-nums;">' +
                    '<span style="font-size:15px; font-weight:700;">' + esc(r.titulo) + '</span>' +
                    '<span style="font-size:15px; font-weight:700;">' + esc(r.saldoTexto) + '</span>' +
                '</div>' +
                '<div style="display:flex; justify-content:space-between; align-items:baseline; ' +
                'margin-top:2px; font-size:' + TAMANHO_MIN_CELULAR + '; font-variant-numeric:tabular-nums;">' +
                    '<span>Parc ' + esc(r.parcela) + ' · Venc. ' + esc(r.vencimentoTexto) + '</span>' +
                    '<span style="font-size:13px; font-weight:700; white-space:nowrap;">' +
                        textoDias(r.diasAtrasoReal) + marcaDivergencia(r) + '</span>' +
                '</div>' +
                '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; ' +
                'margin-top:4px;">' +
                    (nome ? '' : '<span style="font-size:' + TAMANHO_MIN_CELULAR + '; color:' + TOKENS.tinta2 + ';">' +
                        esc(r.razaoSocial) + '</span>') +
                    '<span style="white-space:nowrap;">' + seloSituacao(s, r, TAMANHO_MIN_CELULAR, cheio) + '</span>' +
                '</div>' +
                '</div></div>';
        }).join(''));
    }

    // Uma linha por titulo (11 ou mais, sem teto): colunas Titulo | Venc. | Saldo | Atraso, com o
    // fundo e a barra da situacao; a razao social desce para uma 2a linha quando ha mais de uma.
    // SEM filete entre as linhas (decisao do usuario, 11/12/2026: o filete claro parecia um vao
    // no html2canvas-pro): so a mudanca de cor separa; a margem negativa do bloco nao e usada aqui.
    // Parcela (v1.167.0, AUTORIZADO pelo usuario em 14/12/2026, proposta A com ajuste dele): vai na
    // propria coluna Titulo, no formato "80007 / 3" (parcela mais leve, sem coluna nem cabecalho novo).
    // Sem parcela no registro, so o numero do titulo.
    // As larguras de Titulo e Atraso crescem se o texto real for maior que o do desenho (46px e
    // 52px: titulo de 5 digitos sem parcela, "45 dias"), para nao sobrepor a coluna ao lado.
    function montarLinhaUnica(registros, nome) {
        const textoAtraso = (r) => textoDias(r.diasAtrasoReal) + (r.divergenciaDias ? ' *' : '');
        const maior = (f) => Math.max(0, ...registros.map(r => String(f(r)).length));
        const larguraDoTitulo = (r) => 8 * String(r.titulo).length +
            (r.parcela ? 4 + 13 + 7 * String(r.parcela).length : 0) + 6;
        const larguraTitulo = Math.max(46, ...registros.map(larguraDoTitulo));
        // o numero do titulo ocupa sempre a mesma largura: assim a barra "/ parcela" alinha entre as linhas
        const larguraNumero = 8 * maior(r => r.titulo) + 4;
        const larguraAtraso = Math.max(52, 7 * maior(textoAtraso) + 3);
        const cabecalho = 'display:flex; gap:6px; align-items:baseline; padding:6px 10px 6px 16px; ' +
            'font-size:12px; font-weight:600; color:' + TOKENS.tinta2 + '; background:' + TOKENS.superficie + '; ' +
            'border-bottom:1px solid ' + TOKENS.divisor + ';';
        return '<div style="border:1px solid ' + TOKENS.divisor + '; border-radius:6px; overflow:hidden;">' +
            '<div style="' + cabecalho + '">' +
                '<span style="width:' + larguraTitulo + 'px;">Título</span>' +
                '<span style="width:74px;">Venc.</span>' +
                '<span style="flex:1; text-align:right;">Saldo</span>' +
                '<span style="width:' + larguraAtraso + 'px; text-align:right;">Atraso</span>' +
            '</div>' +
            registros.map(r => {
                const s = SITUACOES[r.situacaoKey];
                return '<div style="display:flex; background:' + s.relatorio.tint + '; color:' + s.corTexto + '; ' +
                    'font-variant-numeric:tabular-nums;">' +
                    barraDoTitulo(s) +
                    '<div style="flex:1; min-width:0; padding:6px 10px;">' +
                    '<div style="display:flex; gap:6px; align-items:baseline; font-size:13px;">' +
                        '<span style="width:' + larguraTitulo + 'px; font-weight:700; white-space:nowrap;">' +
                            '<span style="display:inline-block; width:' + larguraNumero + 'px;">' + esc(r.titulo) + '</span>' +
                            (r.parcela ? '<span style="font-weight:400; font-size:12px;"> / ' + esc(r.parcela) + '</span>' : '') + '</span>' +
                        '<span style="width:74px; font-size:12px;">' + esc(r.vencimentoTexto) + '</span>' +
                        '<span style="flex:1; text-align:right; font-weight:700; white-space:nowrap;">' + esc(r.saldoTexto) + '</span>' +
                        '<span style="width:' + larguraAtraso + 'px; text-align:right; font-weight:700; white-space:nowrap;">' +
                            textoDias(r.diasAtrasoReal) + marcaDivergencia(r) + '</span>' +
                    '</div>' +
                    (!nome && r.razaoSocial
                        ? '<div style="font-size:' + TAMANHO_MIN_CELULAR + '; color:' + TOKENS.tinta2 + '; margin-top:2px;">' +
                            esc(r.razaoSocial) + '</div>'
                        : '') +
                    '</div></div>';
            }).join('') + '</div>';
    }

    // Legenda do modo uma linha, em lista abaixo dos titulos: amostra (fundo + barra) + texto
    // neutro, na ordem em que a situacao aparece, sem repetir o mesmo texto e sem contador.
    function montarLegendaEmLista(registros) {
        const vistos = new Set();
        const itens = [];
        registros.forEach(r => {
            const s = SITUACOES[r.situacaoKey];
            const texto = rotuloLegendaDocumento(s);
            if (vistos.has(texto)) return;
            vistos.add(texto);
            itens.push('<div style="display:flex; align-items:center; gap:10px; font-size:' + TAMANHO_MIN_CELULAR +
                '; line-height:1.3; color:' + TOKENS.tinta + ';">' +
                '<span style="width:24px; height:14px; flex-shrink:0; box-sizing:border-box; background:' + s.relatorio.tint +
                '; border:1px solid ' + TOKENS.divisor + '; border-left:4px solid ' + s.relatorio.rail + '; border-radius:2px;"></span>' +
                '<span>' + esc(texto) + '</span></div>');
        });
        return '<div style="display:flex; flex-direction:column; gap:6px; margin-top:10px; padding-top:8px; ' +
            'border-top:1px solid ' + TOKENS.divisor + ';">' + itens.join('') + '</div>';
    }

    function montarRelatorioCelular(dados, hoje) {
        const { fluxo, divergentes, registros } = dados;
        const nome = nomeDoCabecalho(registros);

        // Cabecalho (v1.165.0): com uma razao social, so o nome dela; com duas ou mais, nenhum.
        const cabecalho = nome
            ? '<div style="border-bottom:2px solid ' + TOKENS.cabecalho + '; padding-bottom:8px; ' +
              'font-size:16px; font-weight:700; letter-spacing:-0.1px;">' + esc(nome) + '</div>'
            : '';

        const titulos = registros.length <= LIMITE_CARDS ? montarCards(registros, nome)
            : registros.length <= LIMITE_LISTA_COMPACTA ? montarListaCompacta(registros, nome)
            : montarLinhaUnica(registros, nome) + montarLegendaEmLista(registros);

        return '<div style="width:' + LARGURA_RELATORIO_CELULAR_PX + 'px; ' + FONTE_RELATORIO + ' background:' + TOKENS.papel + '; ' +
            'padding:18px; box-sizing:border-box; color:' + TOKENS.tinta + ';">' +

            cabecalho +

            // Totalizador no topo (prioridade de leitura), mesmo cartao do Desktop.
            montarTotalizador(registros, TAMANHO_MIN_CELULAR) +
            '<div style="margin-top:12px;">' + titulos + '</div>' +

            // Legenda so no modo uma linha (la nao ha selo); nos demais cada selo ja traz o nome.
            montarAvisos(registros, fluxo, hoje, TAMANHO_MIN_CELULAR) +
            montarRodape(divergentes, TAMANHO_MIN_CELULAR) +

        '</div>';
    }

    function montarRelatorio(dados, hoje, formato) {
        // A prioridade deve ser idêntica em qualquer apresentação. O helper
        // ordena uma cópia; dados.registros mantém a ordem original da coleta.
        const dadosOrdenados = {
            ...dados,
            registros: ordenarPorPrioridade(dados.registros, dados.fluxo)
        };
        if (formato === 'celular') return montarRelatorioCelular(dadosOrdenados, hoje);
        const { registros, fluxo, divergentes } = dadosOrdenados;

        const dataHora = new Date().toLocaleString('pt-BR', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });

        const th = 'padding:11px 14px; color:#FFFFFF; font-weight:600; font-size:11.5px;';

        return '<div style="width:900px; font-family:-apple-system,\'Segoe UI\',Arial,sans-serif; ' +
            'background:' + TOKENS.papel + '; padding:32px; box-sizing:border-box; ' +
            'color:' + TOKENS.tinta + ';">' +

            // CABECALHO
            '<div style="display:flex; justify-content:space-between; align-items:flex-end; ' +
            'border-bottom:2px solid ' + TOKENS.cabecalho + '; padding-bottom:16px; ' +
            'margin-bottom:22px;">' +
                '<div>' +
                    '<div style="font-size:21px; font-weight:700; color:' + TOKENS.tinta +
                    '; letter-spacing:-0.2px;">Relatório</div>' +
                    '<div style="font-size:13px; color:' + TOKENS.tinta2 + '; margin-top:4px;">' +
                        'Títulos vencidos em aberto</div>' +
                '</div>' +
                '<div style="font-size:12px; color:' + TOKENS.tinta2 + '; text-align:right;">' +
                    'Gerado em<br>' +
                    '<strong style="color:' + TOKENS.tinta + '; font-variant-numeric:tabular-nums;">' +
                    dataHora + '</strong></div>' +
            '</div>' +

            // TABELA
            '<table style="width:100%; border-collapse:separate; border-spacing:0; font-size:13px;">' +
                '<thead><tr style="background:' + TOKENS.cabecalho + ';">' +
                    '<th style="' + th + ' text-align:left;">Título</th>' +
                    '<th style="' + th + ' text-align:center;">Parcela</th>' +
                    '<th style="' + th + ' text-align:left;">Cliente</th>' +
                    '<th style="' + th + ' text-align:center;">Vencimento</th>' +
                    '<th style="' + th + ' text-align:right;">Saldo</th>' +
                    '<th style="' + th + ' text-align:center;">Atraso</th>' +
                    '<th style="' + th + ' text-align:center;">Situação</th>' +
                '</tr></thead>' +
                '<tbody>' + montarLinhas(registros) + '</tbody>' +
            '</table>' +

            montarTotalizador(registros) +

            // LEGENDA
            '<div style="display:flex; gap:16px; margin-top:14px; padding:10px 12px; ' +
            'background:' + TOKENS.superficie + '; border-radius:4px; flex-wrap:wrap;">' +
                montarLegenda(registros) + '</div>' +

            montarAvisos(registros, fluxo, hoje) +
            montarRodape(divergentes) +

        '</div>';
    }

    // ============================================================
    // EXPORTACAO
    // ============================================================

    // O CRM pode carregar uma versão própria de html2canvas 1.x. Ela nunca
    // será usada para o relatório: seu defeito de renderização já foi
    // confirmado. Cada URL abaixo tem o mesmo bundle 2.4.4 e SRI.
    // Limite por CDN; a falha de um host não faz o operador esperar 15 s.
    const TIMEOUT_CARREGAR_HTML2CANVAS_MS = 5000;
    const CHAVE_CDN_HTML2CANVAS_PREFERIDO = 'smarttable_html2canvas_cdn_preferido';
    const CHAVE_FALHA_HTML2CANVAS_ATE = 'smarttable_html2canvas_cdn_falha_ate';
    const COOLDOWN_FALHA_CDNS_HTML2CANVAS_MS = 30000;
    let _origemUltimaCaptura = null;

    // Todos os clientes do grupo compartilham localStorage. Se um CDN já
    // funcionou, tenta-o primeiro nas próximas capturas; se ambos falharem,
    // evita repetir até 10 s de espera em cada aba do mesmo atendimento.
    function obterEstadoDosCdnsHtml2Canvas() {
        try {
            const falhaAte = Number(localStorage.getItem(CHAVE_FALHA_HTML2CANVAS_ATE)) || 0;
            if (falhaAte > Date.now()) {
                return { urls: [], cooldownRestanteMs: falhaAte - Date.now() };
            }
            if (falhaAte) localStorage.removeItem(CHAVE_FALHA_HTML2CANVAS_ATE);

            const preferido = localStorage.getItem(CHAVE_CDN_HTML2CANVAS_PREFERIDO);
            const urls = HTML2CANVAS_URLS.includes(preferido)
                ? [preferido, ...HTML2CANVAS_URLS.filter(url => url !== preferido)]
                : [...HTML2CANVAS_URLS];
            return { urls, cooldownRestanteMs: 0 };
        } catch (erro) {
            // Storage pode estar bloqueado. A captura continua sem cache de CDN.
            return { urls: [...HTML2CANVAS_URLS], cooldownRestanteMs: 0 };
        }
    }

    function registrarCdnHtml2CanvasFuncional(url) {
        try {
            localStorage.setItem(CHAVE_CDN_HTML2CANVAS_PREFERIDO, url);
            localStorage.removeItem(CHAVE_FALHA_HTML2CANVAS_ATE);
        } catch (erro) {
            // Falha de storage não deve impedir o relatório.
        }
    }

    function registrarFalhaDosCdnsHtml2Canvas() {
        try {
            localStorage.removeItem(CHAVE_CDN_HTML2CANVAS_PREFERIDO);
            localStorage.setItem(
                CHAVE_FALHA_HTML2CANVAS_ATE,
                String(Date.now() + COOLDOWN_FALHA_CDNS_HTML2CANVAS_MS)
            );
        } catch (erro) {
            // Falha de storage não deve substituir o erro real de captura.
        }
    }

    function carregarHtml2CanvasNoIframe(iframe, url = HTML2CANVAS_URL) {
        return new Promise((resolver, rejeitar) => {
            const doc = iframe.contentDocument;
            const script = doc.createElement('script');
            let finalizado = false;
            let timer = null;
            const finalizar = (erro, lib) => {
                if (finalizado) return;
                finalizado = true;
                if (timer !== null) clearTimeout(timer);
                script.onload = null;
                script.onerror = null;
                if (erro) {
                    script.remove();
                    rejeitar(erro);
                } else {
                    resolver(lib);
                }
            };
            timer = setTimeout(() => {
                finalizar(new Error('tempo esgotado carregando ' + url));
            }, TIMEOUT_CARREGAR_HTML2CANVAS_MS);
            script.integrity = HTML2CANVAS_INTEGRIDADE;
            script.crossOrigin = 'anonymous';
            script.src = url;
            script.onload = () => {
                const lib = iframe.contentWindow.html2canvas;
                if (typeof lib === 'function') finalizar(null, lib);
                else finalizar(new Error('script carregou mas não definiu html2canvas em ' + url));
            };
            script.onerror = () => {
                finalizar(new Error('falha de rede/CSP/integridade carregando ' + url));
            };
            doc.head.appendChild(script);
        });
    }

    async function obterHtml2Canvas(iframe) {
        const estado = obterEstadoDosCdnsHtml2Canvas();
        if (estado.cooldownRestanteMs > 0) {
            throw new Error(
                'Os CDNs de html2canvas-pro falharam há poucos segundos. ' +
                'Para evitar novas esperas longas, tente novamente em ' +
                Math.ceil(estado.cooldownRestanteMs / 1000) + ' s.'
            );
        }

        const falhas = [];
        for (const url of estado.urls) {
            try {
                const lib = await carregarHtml2CanvasNoIframe(iframe, url);
                registrarCdnHtml2CanvasFuncional(url);
                _origemUltimaCaptura = url;
                return lib;
            } catch (erro) {
                falhas.push(url + ': ' + (erro?.message || String(erro)));
                console.warn('[aviso-cobranca] Falha ao carregar html2canvas-pro em ' + url + ':', erro?.message || erro);
            }
        }

        registrarFalhaDosCdnsHtml2Canvas();
        // Falhar de forma explícita é intencional: usar window.html2canvas do
        // CRM gera imagens com layout incorreto. O Alt+A receberá o estado
        // "erro" e não seguirá para preparar/enviar uma cobrança sem relatório.
        throw new Error(
            'Não foi possível carregar html2canvas-pro 2.4.4 por nenhum dos CDNs. ' +
            'Confira a conexão e tente gerar o relatório novamente. ' + falhas.join(' | ')
        );
    }

    // Abre as conexões com os dois hosts e aquece o cache do CDN primário.
    // O script só é executado dentro do iframe de captura, nunca nesta página.
    function aquecerHtml2Canvas() {
        const origens = Array.from(new Set(HTML2CANVAS_URLS.map(url => new URL(url).origin)));
        for (const origem of origens) {
            if (document.querySelector('link[data-smarttable-html2canvas-preconnect="' + origem + '"]')) continue;
            const preconnect = document.createElement('link');
            preconnect.rel = 'preconnect';
            preconnect.href = origem;
            preconnect.crossOrigin = 'anonymous';
            preconnect.setAttribute('data-smarttable-html2canvas-preconnect', origem);
            document.head.appendChild(preconnect);
        }

        if (document.querySelector('link[data-smarttable-html2canvas]')) return;
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.crossOrigin = 'anonymous';
        link.href = HTML2CANVAS_URL;
        link.setAttribute('data-smarttable-html2canvas', '');
        document.head.appendChild(link);
    }

    function gerarNomeArquivo() {
        const agora = new Date();
        const p = n => String(n).padStart(2, '0');
        return 'relatorio-cobranca-' +
               agora.getFullYear() + p(agora.getMonth() + 1) + p(agora.getDate()) + '-' +
               p(agora.getHours()) + p(agora.getMinutes()) + '.png';
    }

    // Cópia local -- o Módulo 4 tem a sua própria versão desta mesma função
    // (aguardarFoco), e módulos protegidos mantêm cópias locais de
    // propósito (ver README). Resolve assim que o documento tem foco, ou
    // depois que o timeout esgota (nesse caso a tentativa de copiar segue
    // mesmo assim -- pode falhar de novo, mas não trava o Alt+A/Alt+R pra
    // sempre esperando um foco que talvez nunca volte).
    function aguardarFoco(timeoutMs) {
        if (document.hasFocus()) return Promise.resolve();
        return new Promise((resolve) => {
            let resolvido = false;
            const finalizar = () => {
                if (resolvido) return;
                resolvido = true;
                window.removeEventListener('focus', aoGanharFoco);
                resolve();
            };
            const aoGanharFoco = () => finalizar();
            window.addEventListener('focus', aoGanharFoco);
            setTimeout(finalizar, timeoutMs);
        });
    }

    // Guarda a última imagem gerada -- ver recopiarUltimaImagem logo abaixo.
    let _ultimaImagemBlob = null;

    // BUG REAL (relatado pelo usuário, com prints: badge "Em atraso" cortado
    // e deslocado no canto direito da tabela -- duas correções anteriores,
    // v1 (wrapper flexbox) e v2 (remover inline-block), NÃO resolveram, e a
    // v2 até piorou). CAUSA RAIZ: capturarEExportar anexava o container
    // direto em document.body -- ou seja, DENTRO do mesmo documento da
    // página do CRM. Como o HTML do relatório usa tags soltas (table, tr,
    // td, span) sem classe nenhuma, QUALQUER regra CSS do CRM que mire
    // essas tags genericamente (ex.: "table { table-layout: fixed }" da
    // grade de títulos, encolhendo a coluna Situação abaixo da largura do
    // badge) valia também pro nosso relatório -- por isso nenhuma das duas
    // correções anteriores, focadas só no CSS do PRÓPRIO badge, resolvia:
    // o problema nunca esteve lá. Um <iframe> tem um DOCUMENTO separado --
    // nenhuma regra CSS da página cruza essa fronteira (garantido pela
    // especificação, não é um truque frágil), então o relatório fica imune
    // a qualquer estilo do CRM, atual ou futuro.
    async function capturarEExportar(html) {
        const iframe = document.createElement('iframe');
        Object.assign(iframe.style, {
            position: 'fixed', top: '-9999px', left: '-9999px', border: '0', width: '1000px', height: '3000px',
        });
        document.body.appendChild(iframe);

        try {
            const doc = iframe.contentDocument;
            doc.open();
            doc.write('<!doctype html><html><head></head><body style="margin:0;"></body></html>');
            doc.close();
            doc.body.innerHTML = html;
            const container = doc.body.firstElementChild;

            const lib = await obterHtml2Canvas(iframe);
            const canvas = await lib(container, {
                backgroundColor: TOKENS.papel,
                scale: 2,
                width: container.scrollWidth,
                height: container.scrollHeight,
                windowWidth: container.scrollWidth,
                windowHeight: container.scrollHeight,
            });
            const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
            if (!blob) throw new Error('Falha ao converter o relatório em imagem.');
            _ultimaImagemBlob = blob;

            let copiado = false;
            if (navigator.clipboard && window.ClipboardItem) {
                try {
                    // Abas de outras razões do grupo rodam ocultas. Esperar
                    // foco nelas acrescentava 8 s por relatório sem chance
                    // real de o operador trocar para cada aba; tenta copiar
                    // imediatamente e, se o navegador negar, usa o download.
                    if (document.visibilityState !== 'hidden') {
                        await aguardarFoco(TIMEOUT_AGUARDAR_FOCO_MS);
                    }
                    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                    copiado = true;
                } catch (erro) {
                    console.warn('[aviso-cobranca] Cópia para a área de transferência falhou:', erro);
                }
            }

            // A cópia para a área de transferência basta (pedido do usuário,
            // 30/09/2026: "o download do arquivo no Alt+A não é mais
            // necessário"). O arquivo só é baixado como PLANO B, quando a
            // cópia falhou (aba sem foco no tempo do teto, API indisponível):
            // sem isso o operador ficaria sem a imagem.
            if (!copiado) {
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.download = gerarNomeArquivo();
                link.href = url;
                document.body.appendChild(link);
                link.click();
                link.remove();
                // Revogar de imediato pode abortar o download em alguns navegadores.
                setTimeout(() => URL.revokeObjectURL(url), 10000);
            }

            return { copiado, baixado: !copiado };
        } finally {
            iframe.remove();
        }
    }

    // BUG REAL, PRIORIDADE TOTAL (relatado pelo usuário: "no Alt+R sempre
    // copia, no Alt+A a maioria das vezes não vai pra área de
    // transferência"): o Alt+A gera o relatório (imagem vai pra área de
    // transferência) e, logo em seguida, escreve a mensagem -- que dispara
    // um laço em segundo plano (Módulo 4, copiarPartesParaAreaDeTransferencia)
    // copiando cada PARTE DE TEXTO da mensagem pra área de transferência,
    // uma de cada vez, pro histórico do Win+V. Cada escrita de texto
    // SUBSTITUI o conteúdo atual -- então, poucos segundos depois do
    // relatório ser copiado com sucesso, a última parte de texto
    // sobrescreve a imagem. Um Ctrl+V logo depois do Alt+A cola texto, não
    // a imagem -- ela só continua acessível via Win+V (histórico), que nem
    // todo operador usa por hábito. Alt+R sozinho nunca aciona esse laço de
    // texto, por isso nunca sofre disso.
    //
    // ATÉ A v1.41.2: chamado pelo Módulo 4 DEPOIS que o laço de texto
    // terminava, pra recolocar a imagem por cima. DESDE A v1.41.3: o Módulo 4
    // chama esta função DE DENTRO do laço, na posição da imagem na mensagem
    // (Win+V na ordem de envio). DESDE A v1.49.0: com até 3 tentativas e
    // confirmação, como qualquer outra parte -- o retorno (true/false) é a
    // confirmação; se falhar em todas, o Alt+S não envia. Ver "CONFIRMAÇÃO
    // DA CÓPIA DO Alt+A" no Módulo 4.
    async function recopiarUltimaImagem() {
        if (!_ultimaImagemBlob) return false;
        if (!navigator.clipboard || !window.ClipboardItem) return false;
        try {
            await aguardarFoco(TIMEOUT_AGUARDAR_FOCO_MS);
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': _ultimaImagemBlob })]);
            return true;
        } catch (erro) {
            console.warn('[aviso-cobranca] Não consegui recolocar a imagem do relatório na área de transferência:', erro);
            return false;
        }
    }

        // ============================================================
    // FEEDBACK
    // ============================================================

    let _toastAtual = null;

    function notificar(mensagem, tipo) {
        // Se a pagina tiver seu proprio sistema de toast, aproveita ele.
        if (typeof window.showToast === 'function') {
            window.showToast(mensagem, tipo);
            return;
        }
        exibirToastProprio(mensagem, tipo);
    }

    // Aviso proprio, nao bloqueante: aparece e some sozinho. Nunca usa alert(),
    // que trava a tela ate o usuario clicar e era a causa da lentidao percebida.
    function exibirToastProprio(mensagem, tipo) {
        // Remove um toast anterior ainda visivel, para nao empilhar varios.
        if (_toastAtual) {
            clearTimeout(_toastAtual._timer);
            _toastAtual.remove();
            _toastAtual = null;
        }

        const cores = tipo === 'error'
            ? { fundo: '#FDF3F1', borda: '#E8C7BE', texto: '#8A2A16' }
            : { fundo: '#EFF6F1', borda: '#B9D9C4', texto: '#1B6B4A' };

        const toast = document.createElement('div');
        toast.textContent = mensagem;
        Object.assign(toast.style, {
            position: 'fixed', bottom: '78px', right: '20px', zIndex: '999999',
            maxWidth: '360px', padding: '12px 16px', borderRadius: '8px',
            background: cores.fundo, border: '1px solid ' + cores.borda, color: cores.texto,
            fontSize: '13px', fontFamily: '-apple-system, Segoe UI, Arial, sans-serif',
            boxShadow: '0 4px 14px rgba(21,26,33,0.18)', lineHeight: '1.4',
            opacity: '0', transition: 'opacity 180ms ease-out'
        });
        document.body.appendChild(toast);
        requestAnimationFrame(() => { toast.style.opacity = '1'; });

        const tempoVisivel = tipo === 'error' ? 6000 : 3500;
        toast._timer = setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 200);
            if (_toastAtual === toast) _toastAtual = null;
        }, tempoVisivel);

        _toastAtual = toast;
    }

    // ============================================================
    // ORQUESTRACAO
    // ============================================================

    async function gerarRelatorio() {
        // Limpa a imagem em cache ANTES de tentar gerar uma nova -- se esta
        // tentativa falhar antes de capturar nada, recopiarUltimaImagem não
        // deve devolver a imagem de um cliente/tentativa anterior (a página
        // não recarrega ao trocar de cliente, ver instalarBotao/aguardarTabelaEInstalar).
        _ultimaImagemBlob = null;
        _origemUltimaCaptura = null;

        // Acordos (Módulo 16, v1.41.0): o relatório só sai depois de saber
        // quais títulos estão em acordo -- nunca uma imagem com título
        // negociado por ter gerado cedo demais. Espera com teto, sempre.
        //
        // REVISÃO GERAL (29/09/2026, AUTORIZADO pelo usuário, lote D): o
        // retorno da espera era ignorado. Estourado o teto (a leitura dos
        // acordos ainda não terminou), o relatório saía com os títulos do
        // acordo como vencidos comuns. Agora não gera e pede para tentar de
        // novo; a próxima tentativa espera outra vez.
        if (window.__negociacoes?.aguardar) {
            const acordosLidos = await window.__negociacoes.aguardar();
            if (acordosLidos === false) {
                throw new Error('Ainda estou lendo os acordos do cliente (aba Negociações). Tente de novo em alguns segundos -- ' +
                    'sem isso o relatório poderia sair com título que está em acordo.');
            }
        }
        const avisoAcordos = window.__negociacoes?.avisoPendente?.() || null;

        const hoje = normalizarData(new Date());
        const dadosPagina = coletarRegistros(hoje);
        const dados = await obterDadosDoRelatorio(hoje, dadosPagina);

        if (dados.registros.length === 0) {
            // Linha com vencimento ilegível não é "nenhum título": diz quantas.
            const ilegiveis = dados.ignorados.length > 0
                ? ' ' + dados.ignorados.length + ' linha(s) da tabela não puderam ser lidas (vencimento ilegível) -- confira a tabela.'
                : '';
            throw new Error((dados.emAcordo.length > 0
                ? 'Todos os títulos vencidos estão em acordo -- sem relatório (veja a aba Negociações).'
                : dados.foraDoRelatorio.length > 0 && dados.naoCobrar.length === 0
                    ? 'Os títulos vencidos restantes estão marcados como fora do relatório (painel ⚠ Alerta).'
                    : 'Nenhum título vencido encontrado para este cliente.') + ilegiveis);
        }

        const tabela = localizarTabela();
        injetarEstilos();
        limparDestaques(tabela);
        aplicarDestaques(dados.registros);
        observarTabela(tabela, dados.registros);

        const html = montarRelatorio(dados, hoje, formatoAtual());
        const resultado = await capturarEExportar(html);

        return {
            total: dados.registros.length,
            copiado: resultado.copiado,
            baixado: resultado.baixado,
            divergentes: dados.divergentes.length,
            ignorados: dados.ignorados.length,
            // Saldo que ficou FORA do "Valor total" (só existe cartão de total com 2+ títulos).
            semValorNoTotal: dados.registros.length > 1
                ? dados.registros.filter(r => converterMoedaBrasileira(r.saldoTexto) === null).length
                : 0,
            avisoAcordos
        };
    }

    async function aoClicar(evento) {
        const botao = evento.currentTarget;
        botao.dataset.relatorioStatus = 'gerando';
        delete botao.dataset.relatorioErro;
        botao.disabled = true;
        botao.style.opacity = '0.6';
        botao.style.cursor = 'wait';
        botao.textContent = 'Gerando...';

        try {
            const r = await gerarRelatorio();
            botao.dataset.relatorioStatus = 'sucesso';

            let msg = r.total + ' título(s) no relatório. ';
            if (r.copiado) msg += 'Imagem copiada.';
            if (r.divergentes > 0) {
                msg += ' ' + r.divergentes + ' com contagem divergente do sistema.';
            }
            // REVISÃO GERAL (29/09/2026, AUTORIZADO, lote D): o que ficou de
            // fora da imagem sem ninguém saber agora aparece no aviso.
            const atencao = [];
            if (!r.copiado) atencao.push('A imagem NÃO foi copiada (o Ctrl+V não vai colar o relatório): o arquivo foi baixado no lugar');
            if (r.ignorados > 0) atencao.push(r.ignorados + ' linha(s) da tabela ficaram FORA do relatório (vencimento ilegível) -- confira a tabela');
            if (r.semValorNoTotal > 0) atencao.push(r.semValorNoTotal + ' saldo(s) não reconhecido(s) ficaram FORA do Valor total');
            if (r.avisoAcordos) atencao.push(r.avisoAcordos);
            if (atencao.length > 0) {
                notificar(msg + ' ATENÇÃO: ' + atencao.join('. ') + '.', 'error');
            } else {
                notificar(msg, 'success');
            }

        } catch (erro) {
            botao.dataset.relatorioStatus = 'erro';
            botao.dataset.relatorioErro = erro?.message || 'Não foi possível gerar o relatório.';
            console.error('[aviso-cobranca]', erro);
            notificar(botao.dataset.relatorioErro, 'error');

        } finally {
            botao.disabled = false;
            botao.style.opacity = '';
            botao.style.cursor = 'pointer';
            botao.textContent = rotuloDoBotao();
        }
    }

       // ============================================================
    // INSTALACAO
    // ============================================================

    let _observerInstalacao = null;

    // Banner fixo, SEM botão de fechar -- de propósito. O bug que motivou
    // isso foi justamente cobrar por falta de atenção; um aviso que dá pra
    // fechar e esquecer não protege contra isso.
    //
    // PEDIDO DO USUÁRIO (prévia visual aprovada antes de aplicar): mesma
    // urgência (vermelho, sem botão de fechar), mas com hierarquia melhor
    // -- selo com ícone, título curto em destaque, detalhe secundário --
    // em vez de uma única frase corrida em negrito.
    let _avisouFalhaNaoCobrar = false;

    function avisarSeNaoCobrar(refazer = false) {
        const existente = document.getElementById('aviso-nao-cobrar-banner');
        if (existente && !refazer) return; // já existe, não duplica

        let dados;
        try {
            dados = coletarRegistros(normalizarData(new Date()));
        } catch (erro) {
            // Sem tabela ainda: normal no carregamento, a instalação chama de
            // novo. QUALQUER OUTRO erro (ex.: o CRM mudou as colunas) deixava
            // o banner de segurança sumir calado (revisão geral, 29/09/2026,
            // AUTORIZADO, lote D): agora avisa, uma vez por página.
            if (!/Tabela de títulos não encontrada/.test(String(erro?.message))) {
                console.warn('[aviso-cobranca] Não consegui conferir os títulos "NÃO COBRAR" desta página:', erro?.message);
                if (!_avisouFalhaNaoCobrar) {
                    _avisouFalhaNaoCobrar = true;
                    notificar('Não consegui conferir se este cliente tem título "NÃO COBRAR" (' + (erro?.message || 'erro') + '). Confira a tabela antes de cobrar.', 'error');
                }
            }
            return;
        }

        // Releitura (A2): o banner antigo só sai depois de a nova leitura dar certo, nunca no meio de uma falha.
        if (existente) existente.remove();
        if (!dados.naoCobrar || dados.naoCobrar.length === 0) return;

        const banner = document.createElement('div');
        banner.id = 'aviso-nao-cobrar-banner';
        Object.assign(banner.style, {
            position: 'fixed',
            top: '0',
            left: '0',
            right: '0',
            zIndex: 999998,
            background: 'linear-gradient(180deg, #2A1414 0%, #1F0F0F 100%)',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            padding: '14px 22px',
            fontFamily: '-apple-system, Segoe UI, Arial, sans-serif',
        });

        const selo = document.createElement('div');
        Object.assign(selo.style, {
            flexShrink: '0',
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            background: '#DC2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 0 4px rgba(220,38,38,0.18)',
        });
        // Ícone estático (sem dado dinâmico interpolado) -- seguro usar
        // innerHTML aqui, diferente do texto dos títulos abaixo (nomes de
        // posição vêm do CRM e continuam usando nós de texto).
        selo.innerHTML =
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" ' +
            'stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/>' +
            '<line x1="6.5" y1="6.5" x2="17.5" y2="17.5"/></svg>';

        const corpo = document.createElement('div');
        corpo.style.lineHeight = '1.35';

        const titulo = document.createElement('div');
        titulo.textContent = 'Não cobrar este cliente';
        Object.assign(titulo.style, {
            fontSize: '13px',
            fontWeight: '700',
            letterSpacing: '.04em',
            color: '#FCA5A5',
            textTransform: 'uppercase',
            marginBottom: '2px',
        });

        // Nós de texto reais, sem innerHTML -- mesmo padrão de segurança já
        // usado no Módulo 5 (item A1): tituloCompleto/posicao vêm do CRM.
        const detalhe = document.createElement('div');
        detalhe.style.fontSize = '14px';
        detalhe.style.color = '#F1E4E4';
        detalhe.append('Título(s) ');
        dados.naoCobrar.forEach((r, i) => {
            if (i > 0) detalhe.append(', ');
            const destaque = document.createElement('b');
            destaque.style.color = '#fff';
            destaque.style.fontWeight = '600';
            destaque.textContent = `${r.tituloCompleto} (${r.posicao})`;
            detalhe.appendChild(destaque);
        });
        detalhe.append(' -- não entre em contato de cobrança sobre ele(s).');

        corpo.appendChild(titulo);
        corpo.appendChild(detalhe);
        banner.appendChild(selo);
        banner.appendChild(corpo);

        document.body.appendChild(banner);
    }

    // Seletor de formato (9B/10B, AUTORIZADOS em 08/10/2026): UM botao-pilula
    // "Formato: Celular ⇄" que alterna entre os dois formatos. So grava a
    // preferencia e atualiza o rotulo do Gerar; quem gera continua sendo o
    // botao unico. Rotulo com largura propria (nao encolhe nem some).
    function criarSeletorFormato(fixo) {
        const chip = document.createElement('button');
        chip.id = 'aviso-cobranca-formato';
        chip.type = 'button';
        Object.assign(chip.style, {
            display: 'inline-flex', alignItems: 'center', gap: '6px', marginRight: '8px',
            padding: '5px 10px', borderRadius: '14px', border: '1px solid #C5CCD3',
            background: '#FFFFFF', color: TOKENS.tinta, fontSize: '12px', fontWeight: '600',
            cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: '0',
            fontFamily: '-apple-system, Segoe UI, Arial, sans-serif'
        });
        if (fixo) {
            Object.assign(chip.style, {
                position: 'fixed', bottom: '68px', right: '20px', zIndex: '999999',
                boxShadow: '0 4px 12px rgba(21,26,33,0.25)'
            });
        }
        const pintar = () => {
            const ativo = formatoAtual();
            const outro = ativo === 'celular' ? 'Desktop' : 'Celular';
            chip.dataset.formato = ativo;
            chip.textContent = 'Formato: ' + (ativo === 'celular' ? 'Celular' : 'Desktop') + ' ⇄';
            chip.setAttribute('aria-label', 'Formato do relatório: ' + (ativo === 'celular' ? 'Celular' : 'Desktop') +
                '. Ativar para trocar para ' + outro);
            // Durante a geracao o botao mostra "Gerando..." (aoClicar restaura depois).
            const botao = document.getElementById('aviso-cobranca-botao');
            if (botao && !botao.disabled) botao.textContent = rotuloDoBotao();
        };
        chip.addEventListener('click', () => {
            salvarFormato(formatoAtual() === 'celular' ? 'desktop' : 'celular');
            pintar();
        });
        pintar();
        return chip;
    }

    let _vigiaMenuFerramentasInstalada = false;

    function fecharMenuFerramentas() {
        const menu = document.getElementById('smarttable-ferramentas-menu');
        const gatilho = document.getElementById('smarttable-ferramentas-gatilho');
        if (!menu || !gatilho) return;
        menu.hidden = true;
        menu.style.display = 'none';
        gatilho.setAttribute('aria-expanded', 'false');
    }

    function criarBotao() {
        if (document.getElementById('aviso-cobranca-botao')) return;
        document.getElementById('aviso-cobranca-formato')?.remove();
        document.getElementById('smarttable-ferramentas-container')?.remove();

        const ancora = document.querySelector('[onclick^="openModalContato"]')?.parentElement
            || document.getElementById('fluxo-cobranca')?.parentElement
            || null;

        const container = document.createElement('div');
        container.id = 'smarttable-ferramentas-container';
        Object.assign(container.style, {
            position: 'relative', display: 'inline-flex', alignItems: 'center',
            fontFamily: 'inherit'
        });

        const gatilho = document.createElement('button');
        gatilho.id = 'smarttable-ferramentas-gatilho';
        gatilho.type = 'button';
        // "Ferramentas" com seta (chevron), montada por DOM (sem innerHTML).
        const seta = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        seta.setAttribute('viewBox', '0 0 24 24');
        seta.setAttribute('width', '12');
        seta.setAttribute('height', '12');
        seta.setAttribute('fill', 'none');
        seta.setAttribute('stroke', 'currentColor');
        seta.setAttribute('stroke-width', '2.4');
        seta.setAttribute('aria-hidden', 'true');
        seta.style.verticalAlign = '-1px';
        const trecho = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        trecho.setAttribute('d', 'm6 9 6 6 6-6');
        seta.appendChild(trecho);
        gatilho.append('Ferramentas ', seta);
        gatilho.setAttribute('aria-haspopup', 'menu');
        gatilho.setAttribute('aria-expanded', 'false');
        Object.assign(gatilho.style, {
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            gap: '6px', padding: '6px 11px', background: '#FFFFFF',
            color: '#344054', border: '1px solid #D0D5DD', borderRadius: '8px',
            fontSize: '13px', fontWeight: '600', cursor: 'pointer',
            whiteSpace: 'nowrap', fontFamily: 'inherit'
        });

        const menu = document.createElement('div');
        menu.id = 'smarttable-ferramentas-menu';
        menu.hidden = true;
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-label', 'Ferramentas do cliente');
        Object.assign(menu.style, {
            position: 'absolute', right: '0', top: 'calc(100% + 7px)',
            zIndex: window.__smartTableUtil?.Z_INDEX_POPUP, minWidth: '210px', display: 'none',
            flexDirection: 'column', gap: '7px', padding: '9px',
            background: '#FFFFFF', border: '1px solid #D0D5DD',
            borderRadius: '10px', boxShadow: '0 8px 24px rgba(16,24,40,.16)'
        });

        const formato = criarSeletorFormato(false);
        formato.setAttribute('role', 'menuitem');
        Object.assign(formato.style, {
            display: 'flex', width: '100%', justifyContent: 'space-between',
            margin: '0', padding: '8px 10px', borderRadius: '7px',
            boxSizing: 'border-box'
        });

        const botao = document.createElement('button');
        botao.id = 'aviso-cobranca-botao';
        botao.type = 'button';
        botao.textContent = rotuloDoBotao();
        botao.setAttribute('role', 'menuitem');
        botao.onmouseenter = () => { if (!botao.disabled) botao.style.background = '#22394D'; };
        botao.onmouseleave = () => { if (!botao.disabled) botao.style.background = TOKENS.cabecalho; };
        Object.assign(botao.style, {
            display: 'block', width: '100%', boxSizing: 'border-box',
            margin: '0', padding: '9px 10px', background: TOKENS.cabecalho,
            color: '#FFFFFF', border: 'none', borderRadius: '7px',
            fontSize: '13px', fontWeight: '600', cursor: 'pointer',
            textAlign: 'left', fontFamily: 'inherit'
        });
        botao.addEventListener('click', aoClicar);
        botao.addEventListener('click', fecharMenuFerramentas);

        const abrirOuFechar = () => {
            const abrir = menu.hidden;
            menu.hidden = !abrir;
            menu.style.display = abrir ? 'flex' : 'none';
            gatilho.setAttribute('aria-expanded', String(abrir));
        };
        gatilho.addEventListener('click', abrirOuFechar);
        menu.append(formato, botao);
        container.append(gatilho, menu);

        if (ancora) {
            ancora.appendChild(container);
        } else {
            Object.assign(container.style, {
                position: 'fixed', bottom: '20px', right: '20px',
                zIndex: window.__smartTableUtil?.Z_INDEX_POPUP
            });
            menu.style.top = 'auto';
            menu.style.bottom = 'calc(100% + 7px)';
            document.body.appendChild(container);
        }

        if (!_vigiaMenuFerramentasInstalada) {
            _vigiaMenuFerramentasInstalada = true;
            document.addEventListener('pointerdown', (evento) => {
                const atual = document.getElementById('smarttable-ferramentas-container');
                if (atual && !atual.contains(evento.target)) fecharMenuFerramentas();
            }, true);
            document.addEventListener('keydown', (evento) => {
                if (evento.key !== 'Escape') return;
                const atual = document.getElementById('smarttable-ferramentas-menu');
                if (!atual || atual.hidden) return;
                fecharMenuFerramentas();
                document.getElementById('smarttable-ferramentas-gatilho')?.focus();
            });
        }

        aquecerHtml2Canvas();
    }

    // A tabela de titulos e montada por OUTRO script (o que chama
    // "new SmartTable('#tabela-titulos-ds', ...)"), que roda DEPOIS deste
    // arquivo no carregamento da pagina. Se checarmos so uma vez no
    // DOMContentLoaded, corremos o risco de checar ANTES da tabela existir e
    // desistir para sempre. Por isso observamos o DOM ate ela aparecer.
    // A2 (rodada B, AUTORIZADO pelo usuário em 09/10/2026): o banner era avaliado uma vez só. Se a tabela chegava vazia
    // ou as linhas mudavam depois (cliente trocado sem recarregar), ele ficava desatualizado. Agora a tabela é vigiada e
    // o banner é refeito quando as linhas mudam (com atraso curto para juntar várias mudanças numa só).
    let _vigiaDaTabela = null;
    let _refazerNaoCobrarEm = null;

    function vigiarTabelaDoNaoCobrar() {
        if (_vigiaDaTabela) return;
        const tabela = localizarTabela();
        const raiz = (tabela && (tabela.parentElement || tabela)) || null;
        if (!raiz) return;
        _vigiaDaTabela = new MutationObserver(() => {
            clearTimeout(_refazerNaoCobrarEm);
            _refazerNaoCobrarEm = setTimeout(() => avisarSeNaoCobrar(true), 250);
        });
        _vigiaDaTabela.observe(raiz, { childList: true, subtree: true, characterData: true });
    }

    function aguardarTabelaEInstalar() {
        if (_observerInstalacao) return; // ja esta observando, nao duplica

        // AUTORIZADO pelo usuário (01/12/2026): o callback rodava localizarTabela() (querySelectorAll('table') e leitura do cabeçalho de cada tabela) a CADA
        // mudança do DOM por até 20 s, também nas telas que nunca terão a tabela (medido: 300 mudanças = 301 varreduras). Agora só AGENDA: várias mudanças no mesmo
        // quadro viram uma conferência (agendarPorQuadro, Módulo 0). Sem o Módulo 0, confere na hora, como antes.
        let _conferenciaAgendada = false;
        const _conferirInstalacao = () => {
            if (!_observerInstalacao) return; // já desistiu (20 s) ou já instalou
            if (localizarTabela()) {
                _observerInstalacao.disconnect();
                _observerInstalacao = null;
                criarBotao();
                avisarSeNaoCobrar();
                vigiarTabelaDoNaoCobrar();
            }
        };
        _observerInstalacao = new MutationObserver(() => {
            const agendar = window.__smartTableUtil?.agendarPorQuadro;
            if (typeof agendar !== 'function') { _conferirInstalacao(); return; }
            if (_conferenciaAgendada) return;
            _conferenciaAgendada = true;
            agendar(() => { _conferenciaAgendada = false; _conferirInstalacao(); });
        });
        _observerInstalacao.observe(document.body, { childList: true, subtree: true });

        // Rede de seguranca: em paginas do CRM que nunca vao ter essa tabela
        // (Dashboard, Negociacoes, etc.), para de observar apos 20s em vez de
        // ficar rodando para sempre.
        setTimeout(() => {
            if (_observerInstalacao) {
                _observerInstalacao.disconnect();
                _observerInstalacao = null;
            }
        }, 20000);
    }

    function instalarBotao() {
        if (!document.body) {
            setTimeout(instalarBotao, 100);
            return;
        }

        if (localizarTabela()) {
            criarBotao();
            avisarSeNaoCobrar();
            vigiarTabelaDoNaoCobrar();
        } else {
            aguardarTabelaEInstalar();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', instalarBotao);
    } else {
        instalarBotao();
    }

    // Exposto para conferencia manual pelo console, sem gerar imagem.
      window.__avisoCobranca = {
        simular: () => coletarRegistros(normalizarData(new Date())),
        // v1.45.0: a mesma classificação a partir da lista de títulos de
        // outra página (Alt+U sem abrir aba). Ver coletarRegistros.
        simularTitulos: (fonte, hoje) => coletarRegistros(normalizarData(hoje || new Date()), fonte),
        consolidarDadosDoGrupo,
        obterDadosDoRelatorio,
        prazosDe: (dataBr) => calcularPrazos(converterDataBrasileira(dataBr)),
        feriados: (ano) => Array.from(feriadosDoAno(ano)).sort(),
        tokens: TOKENS,
        situacoes: SITUACOES,
        instalarBotao: instalarBotao,
        aguardarFoco,
        recopiarUltimaImagem,
        // Diagnóstico no console: qual html2canvas gerou o último relatório.
        origemHtml2Canvas: () => _origemUltimaCaptura,
        HTML2CANVAS_URL,
        HTML2CANVAS_URLS: [...HTML2CANVAS_URLS],
        HTML2CANVAS_INTEGRIDADE,
    };

})();
// ===== FIM - Aviso de Cobranca (v4) =====
