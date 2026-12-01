// ===== INICIO - Registrar e Enviar (contato padronizado) =====
//
// Adiciona um botao novo no modal "Registrar Contato", ao lado de
// "Salvar Contato". Ao clicar:
//
//   1. Calcula uma anotação padronizada com atraso real, prioridade confiável
//      da régua v7 e saldo vencido quando os dados estiverem disponíveis.
//      Atraso real é o do título elegível mais antigo. Primeiro contato e
//      acordos mantêm suas anotações específicas.
//   2. Registra o contato via API com esse resumo (canal=WHATSAPP,
//      resultado=REGISTRO), sem depender do formulario nem do texto que
//      esta na caixa de observacao.
//   3. Abre o WhatsApp com a mensagem que estava na caixa de observacao
//      (a frase padrao que o operador escolheu manualmente) - essa caixa
//      NAO e alterada por este script. Por padrao NENHUMA aba nova e
//      aberta -- navega a propria aba do CRM pro protocolo do WhatsApp
//      Desktop (whatsapp://send?...), que nao troca de pagina (pedido do
//      usuario: Alt-Tab nao pode mais cair numa aba de WhatsApp). Com o
//      interruptor "Enviar pelo WhatsApp Web" ligado no painel Alt+O
//      (Modulo 9), vai pro web.whatsapp.com numa aba FIXA em vez do app.
//
// Depende de duas coisas que ja existem na pagina:
//   - window.__avisoCobranca.simular()  (modulo de Aviso de Cobranca)
//   - window.abrirWhatsAppCliente()     (script proprio da pagina)
// Se qualquer uma faltar, o botao avisa e nao quebra o resto da tela.
//
// Tambem adiciona, logo abaixo do botao "Atencao" (fora da secao de
// Promessa, a pedido do usuario), 3 botoes de agendamento rapido: cada um
// insere uma frase pronta na observacao (reaproveitando o mecanismo nativo
// de "Frases padrao" quando a frase ja existe la) e seleciona a data de
// hoje no campo "Data Prometida" da promessa, num clique so.
//
(function () {
    'use strict';

    if (window.__registrarEEnviarInstalado) return;
    window.__registrarEEnviarInstalado = true;
    window.__smartTableUtil?.registrarModuloCarregado?.('Registrar e Enviar');

    const ENDPOINT_CONTATOS = '/api/crm/contatos';
    const LIMITE_RESUMO_ALT_S = 250;

    // ============================================================
    // RESUMO PADRONIZADO
    // ============================================================

    // PEDIDO DO USUARIO: cliente sem NENHUM contato registrado ainda nao
    // esta em regua de cobranca -- registrar "Enviado cobranca Xo dia."
    // nesse caso conta uma historia errada no CRM (o dia de atraso do
    // titulo nao e o dia de cobranca do cliente). O Alt+A ja trata esse
    // caso na mensagem (so se apresenta e confirma o responsavel, ver
    // semContatoAnterior no Modulo 4), entao a nota do CRM passa a bater
    // com o que foi de fato enviado.
    //
    // semContatoAnterior vem do Modulo 6 (total de .contato-item na aba
    // Contatos === 0). Se o Modulo 6 nao estiver disponivel, cai no
    // comportamento de sempre -- este modulo nunca dependeu dele, entao a
    // ausencia nao pode quebrar nada.
    const RESUMO_PRIMEIRO_CONTATO = 'Primeiro contato - Tentativa';

    /**
     * Monta a anotação do Alt+S sem consultar DOM, cache ou APIs.
     * O limite pode ser reduzido nos testes para cobrir a saída segura se nem
     * o texto mínimo couber; em produção, usa sempre LIMITE_RESUMO_ALT_S.
     *
     * @param {{diasAtrasoReal?: number|null, prioridadeNome?: string|null, saldoVencidoTexto?: string|null}} dados
     * @param {number} limiteCaracteres
     * @returns {string|null} null se o texto mínimo exceder o limite
     */
    function construirAnotacaoAltS(dados = {}, limiteCaracteres = LIMITE_RESUMO_ALT_S) {
        if (!Number.isInteger(limiteCaracteres) || limiteCaracteres < 0) return null;

        const dias = Number.isInteger(dados.diasAtrasoReal) && dados.diasAtrasoReal >= 1
            ? dados.diasAtrasoReal
            : null;
        let prioridade = typeof dados.prioridadeNome === 'string' && dados.prioridadeNome.trim()
            ? dados.prioridadeNome.trim()
            : null;
        const saldoRecebido = typeof dados.saldoVencidoTexto === 'string'
            ? dados.saldoVencidoTexto.trim()
            : '';
        let saldo = /^R\$\s*-?[\d.]+,\d{2}$/u.test(saldoRecebido) ? saldoRecebido : null;
        let incluirAtraso = dias !== null;

        function montar() {
            let texto = 'Enviado cobrança';
            if (incluirAtraso) texto += ' — atraso de ' + dias + ' ' + (dias === 1 ? 'dia' : 'dias');
            texto += '.';
            if (prioridade) texto += ' Prioridade: ' + prioridade + '.';
            if (saldo) texto += ' Saldo: ' + saldo + '.';
            return texto;
        }

        let texto = montar();
        if (texto.length > limiteCaracteres && prioridade) {
            prioridade = null;
            texto = montar();
        }
        if (texto.length > limiteCaracteres && saldo) {
            saldo = null;
            texto = montar();
        }
        if (texto.length > limiteCaracteres && incluirAtraso) {
            incluirAtraso = false;
            texto = montar();
        }
        return texto.length <= limiteCaracteres ? texto : null;
    }

    function normalizarCnpjAltS(valor) {
        return String(valor ?? '').replace(/\D/g, '');
    }

    // AUTORIZADO pelo usuário (01/12/2026): a trava `VERSAO_REGUA !== 7` continua (o Alt+S só confia na prioridade da régua que conhece), mas quando o
    // Módulo 7 sobe a régua ela deixa de acusar: a prioridade sumia da mensagem em silêncio. Agora avisa UMA vez no console (só números).
    let _avisouReguaDiferente = false;
    function obterPrioridadeConfiavelAltS() {
        const fila = window.filaPrioridadeDebug;
        const versaoDaRegua = fila && fila.CONFIG ? fila.CONFIG.VERSAO_REGUA : undefined;
        if (fila && versaoDaRegua !== undefined && versaoDaRegua !== 7 && !_avisouReguaDiferente) {
            _avisouReguaDiferente = true;
            console.warn('[registrar-enviar] A régua de prioridade é a versão ' + versaoDaRegua + ', e o Alt+S só confia na versão 7: a prioridade fica fora da mensagem até o Módulo 2 ser revisado.');
        }
        if (
            !fila ||
            versaoDaRegua !== 7 ||
            typeof fila.lerCacheClassificacao !== 'function' ||
            !fila.NOMES_PRIORIDADE
        ) return null;

        let cnpjAtual = '';
        try {
            cnpjAtual = normalizarCnpjAltS(new URLSearchParams(window.location.search).get('cnpj'));
        } catch (erro) {
            return null;
        }
        if (!cnpjAtual) return null;

        try {
            const cache = fila.lerCacheClassificacao();
            const classificacao = cache?.resultados?.find((item) =>
                normalizarCnpjAltS(item?.cliente?.cnpj) === cnpjAtual
            );
            const faixa = classificacao?.prioridade;
            if (!Number.isInteger(faixa)) return null;
            const nome = fila.NOMES_PRIORIDADE[faixa];
            return typeof nome === 'string' && nome.trim() ? nome : null;
        } catch (erro) {
            return null;
        }
    }

    function obterSaldoVencidoFormatadoAltS(registros) {
        const fila = window.filaPrioridadeDebug;
        const util = window.__smartTableUtil;
        if (
            !Array.isArray(registros) ||
            registros.length === 0 ||
            typeof fila?.valorVencidoEntre !== 'function' ||
            typeof util?.numeroDeMoedaBr !== 'function' ||
            typeof util?.formatarMoeda !== 'function'
        ) return null;

        let todosSaldosLegiveis = false;
        try {
            todosSaldosLegiveis = registros.every((registro) => {
                const valor = util.numeroDeMoedaBr(registro?.saldoTexto);
                return typeof valor === 'number' && Number.isFinite(valor);
            });
        } catch (erro) {
            return null;
        }
        if (!todosSaldosLegiveis) return null;

        try {
            const total = fila.valorVencidoEntre(registros);
            if (typeof total !== 'number' || !Number.isFinite(total)) return null;
            const texto = util.formatarMoeda(total);
            return typeof texto === 'string' && texto !== '--' && texto.includes('R$') && /\d/.test(texto)
                ? texto
                : null;
        } catch (erro) {
            return null;
        }
    }

    function ehPrimeiroContato() {
        return !!(window.__contextoAdicional && window.__contextoAdicional.semContatoAnterior);
    }

    // Usa os dias reais do Módulo 1, a classificação v7 do cache existente
    // e a soma oficial do Módulo 7; não recalcula a régua nem o saldo.
    function calcularResumoPadronizado() {
        if (ehPrimeiroContato()) return RESUMO_PRIMEIRO_CONTATO;

        if (!window.__avisoCobranca || typeof window.__avisoCobranca.simular !== 'function') {
            console.warn('[registrar-enviar] Módulo de Aviso de Cobrança indisponível; usando resumo genérico.');
            return 'Enviado cobrança.';
        }

        let dados;
        try {
            dados = window.__avisoCobranca.simular();
        } catch (erro) {
            console.warn('[registrar-enviar] Falha ao classificar títulos:', erro);
            return 'Enviado cobrança.';
        }

        const registros = dados.registros || [];
        // ACORDO (v1.41.0, AUTORIZADO pelo usuário): com todos os títulos
        // num acordo ATIVA (Módulo 16), a mensagem só fala da parcela -- a
        // nota do CRM conta a mesma história, e não "Enviado cobrança.".
        if (registros.length === 0) {
            const ativa = window.__negociacoes && window.__negociacoes.resumoDeCobranca
                ? window.__negociacoes.resumoDeCobranca().ativa
                : null;
            if (ativa) {
                return ativa.atrasada
                    ? 'Cobrança da parcela ' + ativa.parcela.numero + ' do acordo #' + ativa.acordo.id + '.'
                    : 'Lembrete do acordo #' + ativa.acordo.id + ' - parcela ' + ativa.parcela.numero + '.';
            }
            return 'Enviado cobrança.';
        }

        // O atraso vem do título vencido mais antigo. Dias informados pelo
        // CRM nunca substituem diasAtrasoReal. Se houver qualquer vencimento
        // ilegível, não é possível garantir qual título é o mais antigo.
        const temVencimentoIlegivel = (dados.ignorados || []).some((item) =>
            typeof item?.motivo === 'string' && item.motivo.startsWith('vencimento ilegível:')
        );
        const maiorAtrasoReal = registros.reduce((maior, registro) => (
            Number.isInteger(registro?.diasAtrasoReal) && registro.diasAtrasoReal > maior
                ? registro.diasAtrasoReal
                : maior
        ), 0);
        const maiorAtrasoNaoCobrar = (dados.naoCobrar || []).reduce((maior, registro) => (
            Number.isInteger(registro?.diasAtrasoReal) && registro.diasAtrasoReal > maior
                ? registro.diasAtrasoReal
                : maior
        ), 0);
        const atrasoConfiavel = !temVencimentoIlegivel && maiorAtrasoReal > maiorAtrasoNaoCobrar;

        const anotacao = construirAnotacaoAltS({
            diasAtrasoReal: atrasoConfiavel && maiorAtrasoReal >= 1 ? maiorAtrasoReal : null,
            prioridadeNome: obterPrioridadeConfiavelAltS(),
            saldoVencidoTexto: obterSaldoVencidoFormatadoAltS(registros),
        });
        if (anotacao === null) {
            throw new Error('Não foi possível montar uma anotação dentro do limite de 250 caracteres.');
        }
        return anotacao;
    }

    // ============================================================
    // FEEDBACK (toast proprio, nao bloqueante - sem alert())
    // ============================================================

    function toast(mensagem, tipo) {
        if (typeof window.showToast === 'function') {
            window.showToast(mensagem, tipo);
            return;
        }
        const cores = tipo === 'error'
            ? { fundo: '#FDF3F1', borda: '#E8C7BE', texto: '#8A2A16' }
            : { fundo: '#EFF6F1', borda: '#B9D9C4', texto: '#1B6B4A' };

        const el = document.createElement('div');
        el.textContent = mensagem;
        Object.assign(el.style, {
            position: 'fixed', bottom: '20px', left: '20px', zIndex: '999999',
            maxWidth: '360px', padding: '12px 16px', borderRadius: '8px',
            background: cores.fundo, border: '1px solid ' + cores.borda, color: cores.texto,
            fontSize: '13px', fontFamily: '-apple-system, Segoe UI, Arial, sans-serif',
            boxShadow: '0 4px 14px rgba(21,26,33,0.18)', lineHeight: '1.4',
            opacity: '0', transition: 'opacity 180ms ease-out'
        });
        document.body.appendChild(el);
        requestAnimationFrame(() => { el.style.opacity = '1'; });
        setTimeout(() => {
            el.style.opacity = '0';
            setTimeout(() => el.remove(), 200);
        }, tipo === 'error' ? 6000 : 3500);
    }

    // ============================================================
    // ABRIR WHATSAPP SEM NOVA ABA (item pedido pelo usuário)
    // ============================================================
    // DUAS TENTATIVAS ANTERIORES (removidas, o usuário confirmou que
    // nenhuma resolvia o problema real):
    //   1. Fechar a aba via window.close() num temporizador fixo (1.5s) --
    //      não confiável quando o link dispara o handoff pro app desktop
    //      (diálogo nativo do Chrome compete com o fechamento por script).
    //   2. Reaproveitar a aba com um nome fixo de alvo -- resolvia
    //      "acumular abas", mas não o problema de verdade: mesmo
    //      reaproveitada, a aba SEMPRE rouba o foco ao abrir (comportamento
    //      do navegador -- não tem como um site pedir "abra em segundo
    //      plano", o Chrome bloqueia isso de propósito). O pedido real do
    //      usuário era outro: ao apertar Alt-Tab depois de mandar a
    //      mensagem no app, ele caía nessa aba, não na guia do CRM.
    //
    // ABORDAGEM NOVA (a URL do protocolo foi testada e confirmada AO VIVO
    // pelo usuário antes de implementar -- ver conversa): em vez de abrir
    // QUALQUER aba, navega a própria aba do CRM direto pro protocolo do
    // WhatsApp Desktop (whatsapp://send?phone=...&text=...). Como não é um
    // endereço http(s), o navegador não troca de página -- só entrega pro
    // sistema operacional abrir o app, e a aba do CRM continua exatamente
    // onde estava. Sem aba nova, não existe nada pro Alt-Tab "errar".
    //
    // window.abrirWhatsAppCliente() (função própria da página, fora dos
    // nossos módulos) já faz toda a validação e montagem do telefone
    // (responsável -> celular -> telefone do cadastro, prefixo 55, mínimo
    // de dígitos) antes de chamar window.open(url, '_blank', ...) com a
    // URL do wa.me pronta (https://wa.me/<telefone>?text=<mensagem>).
    // Interceptamos só essa chamada final pra reaproveitar o telefone/
    // mensagem já validados, sem duplicar essa lógica -- se as regras de
    // validação mudarem na página, continuamos sincronizados sem precisar
    // mexer aqui.
    // Separado de abrirWhatsAppSemNovaAba só pra ser testável isoladamente
    // (função pura -- dada a URL do wa.me, devolve a URL do protocolo do
    // WhatsApp Desktop) sem precisar simular a navegação de verdade.
    function soDigitosDoTelefone(caminho) {
        let texto = caminho;
        try { texto = decodeURIComponent(caminho); } catch (_) { /* % solto: usa o texto como veio */ }
        return texto.replace(/\D/g, '');
    }

    function construirUrlProtocoloWhatsApp(urlWaMe) {
        const urlAnalisada = new URL(urlWaMe, window.location.href);
        // A8 (rodada B, AUTORIZADO pelo usuário em 09/10/2026): só dígitos no telefone (espaço, '+' ou traço quebram a URL do WhatsApp).
        const telefone = soDigitosDoTelefone(urlAnalisada.pathname);
        const mensagem = urlAnalisada.searchParams.get('text') || '';
        return 'whatsapp://send?phone=' + telefone + '&text=' + encodeURIComponent(mensagem);
    }

    // Mesma URL, mas pro WhatsApp WEB (https://web.whatsapp.com/send?...).
    // Pura, pelo mesmo motivo da irmã acima: testável sem simular navegação.
    //
    // PRA QUE SERVE: atender pela conta de OUTRA pessoa sem desvincular a
    // sua do app Desktop. O app tem uma conta logada por vez; o navegador
    // não. Com o interruptor ligado num perfil separado do Chrome, a
    // mensagem sai pela conta logada NAQUELE perfil, e o seu WhatsApp
    // Desktop nunca é tocado. CONFIRMADO AO VIVO pelo usuário antes de
    // implementar: a URL abre a conversa com o texto já preenchido.
    function construirUrlWhatsAppWeb(urlWaMe) {
        const urlAnalisada = new URL(urlWaMe, window.location.href);
        // A8 (rodada B, AUTORIZADO pelo usuário em 09/10/2026): só dígitos no telefone (espaço, '+' ou traço quebram a URL do WhatsApp).
        const telefone = soDigitosDoTelefone(urlAnalisada.pathname);
        const mensagem = urlAnalisada.searchParams.get('text') || '';
        return 'https://web.whatsapp.com/send?phone=' + telefone + '&text=' + encodeURIComponent(mensagem);
    }

    // Devolve true se a página chegou a abrir o WhatsApp (chamou window.open
    // com a URL do wa.me). REVISÃO GERAL (29/09/2026, AUTORIZADO pelo
    // usuário, lote D): abrirWhatsAppCliente() pode voltar sem abrir nada
    // (telefone ou mensagem que a página recusa), e o Registrar e Enviar
    // dizia "Contato registrado" como se a mensagem tivesse saído.
    function abrirWhatsAppSemNovaAba() {
        const openOriginal = window.open;
        let abriu = false;

        window.open = function (url) {
            abriu = true;
            // O canal é lido AQUI, no clique, e não no carregamento do
            // módulo: assim virar o interruptor no painel (Alt+O) vale na
            // próxima mensagem, sem recarregar a página. O padrão é o
            // comportamento de sempre (app Desktop) -- quem nunca abriu o
            // painel não tem nada mudando embaixo dos pés, e se o Módulo 0
            // não carregar o `?.` devolve undefined e cai no Desktop.
            if (window.__smartTableUtil?.config?.ligado('usarWhatsAppWeb')) {
                // Aba NOMEADA: a mesma conversa (e as seguintes) reusam
                // sempre esta aba, em vez de empilhar uma por cliente.
                openOriginal(construirUrlWhatsAppWeb(url), 'smarttable_zap');
                return null;
            }
            window.location.href = construirUrlProtocoloWhatsApp(url);
            return null; // valor de retorno não é usado por abrirWhatsAppCliente()
        };

        try {
            window.abrirWhatsAppCliente();
        } finally {
            window.open = openOriginal; // restaura sempre, mesmo se der erro lá dentro
        }
        return abriu;
    }

    // ============================================================
    // EVITAR REGISTRO DUPLICADO NO MESMO DIA
    // ============================================================
    // A data do contato vem de data-data, não do texto visível do card:
    // o texto também pode conter a data prometida e gerar falso positivo.
    // Reutiliza o leitor do Módulo 6 quando disponível; o DOM é fallback.
    const SELETOR_ITEM_CONTATO = '#content-contatos .contato-item';

    function datasDosContatos() {
        const modulo6 = window.__contextoAdicionalDebug;
        if (modulo6 && typeof modulo6.lerTodosContatos === 'function') {
            try {
                return modulo6.lerTodosContatos()
                    .map((contato) => contato && contato.data)
                    .filter((data) => data && typeof data.getTime === 'function' && !Number.isNaN(data.getTime()));
            } catch (erro) {
                console.warn('[registrar-enviar] Falha ao ler contatos pelo Módulo 6; lendo o DOM direto:', erro);
            }
        }

        return Array.from(document.querySelectorAll(SELETOR_ITEM_CONTATO))
            .map((item) => {
                const correspondencia = (item.dataset.data || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})/);
                if (!correspondencia) return null;

                const dia = Number(correspondencia[1]);
                const mes = Number(correspondencia[2]) - 1;
                const ano = Number(correspondencia[3]);
                const data = new Date(ano, mes, dia);

                // Rejeita datas impossíveis que o construtor normalizaria.
                if (data.getFullYear() !== ano || data.getMonth() !== mes || data.getDate() !== dia) return null;
                return data;
            })
            .filter(Boolean);
    }

    function mesmoDiaDeHoje(data) {
        if (!data || typeof data.getTime !== 'function' || Number.isNaN(data.getTime())) return false;

        const hoje = new Date();
        return data.getFullYear() === hoje.getFullYear() &&
            data.getMonth() === hoje.getMonth() &&
            data.getDate() === hoje.getDate();
    }

    function jaTemContatoHoje() {
        return datasDosContatos().some(mesmoDiaDeHoje);
    }

    // ============================================================
    // ACAO DO BOTAO
    // ============================================================

    async function aoClicarRegistrarEEnviar(evento) {
        evento.preventDefault();
        const botao = evento.currentTarget;

        const textarea = document.getElementById('contato-resumo');
        const mensagem = textarea ? textarea.value.trim() : '';
        if (!mensagem) {
            toast('Selecione uma frase padrão (ou digite a mensagem) antes de registrar e enviar.', 'error');
            return;
        }

        const form = document.getElementById('form-contato');
        const inputCliente = form ? form.querySelector('[name="clienteCodigo"]') : null;
        const clienteCodigo = inputCliente ? inputCliente.value : null;
        if (!clienteCodigo) {
            toast('Não foi possível identificar o cliente. Recarregue a página.', 'error');
            return;
        }

        const checkFixar = document.getElementById('check-fixar-contato');
        const fixado = !!(checkFixar && checkFixar.checked);

        const rotuloOriginal = botao.textContent;
        botao.disabled = true;
        botao.style.opacity = '0.6';
        botao.style.cursor = 'wait';
        botao.textContent = 'Registrando...';

        // Consulta a lista antes do POST, enquanto o DOM ainda reflete o estado
        // anterior ao clique. Se já houve contato hoje, apenas abre o WhatsApp.
        let contatoRegistrado = false;
        let resumoPadronizado = null;

        try {
            const jaRegistradoHoje = jaTemContatoHoje();
            if (!jaRegistradoHoje) {
                resumoPadronizado = calcularResumoPadronizado();

                const resposta = await fetch(ENDPOINT_CONTATOS, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        clienteCodigo,
                        canal: 'WHATSAPP',
                        resultado: 'REGISTRO',
                        resumo: resumoPadronizado,
                        fixado
                    })
                });

                const tipoConteudo = resposta.headers.get('content-type') || '';
                if (!tipoConteudo.includes('application/json')) {
                    throw new Error('Sessão expirada. Recarregue a página e faça login novamente.');
                }

                const json = await resposta.json();
                if (!resposta.ok || !json.success) {
                    throw new Error((json.error && json.error.message) || json.message || 'Erro ao registrar contato.');
                }
                // Depois daqui, qualquer falha não pode liberar um segundo POST.
                contatoRegistrado = true;
            }

            // A observação não é alterada: a função da página lê a mensagem já
            // escolhida pelo operador no campo original.
            let whatsAppAbriu = false;
            if (typeof window.abrirWhatsAppCliente === 'function') {
                whatsAppAbriu = abrirWhatsAppSemNovaAba();
            } else {
                console.warn('[registrar-enviar] abrirWhatsAppCliente() não encontrada nesta página.');
            }

            if (!whatsAppAbriu) {
                if (!contatoRegistrado) {
                    toast('Já havia contato registrado hoje (não registrei de novo), mas o WhatsApp não abriu. Envie a mensagem à mão.', 'error');
                    botao.disabled = false;
                    botao.style.opacity = '';
                    botao.style.cursor = 'pointer';
                    botao.textContent = rotuloOriginal;
                    return;
                }

                // O contato já está no CRM, mas o WhatsApp não abriu. Mantém
                // o botão travado para impedir que um novo clique duplique o POST.
                toast('O contato FOI registrado no CRM, mas o WhatsApp não abriu (telefone ou mensagem recusados pela página). ' +
                    'Envie a mensagem à mão; não clique de novo, senão o contato é registrado outra vez.', 'error');
                botao.textContent = rotuloOriginal;
                botao.style.cursor = 'not-allowed';
                return;
            }

            // Se o registro de hoje já existia, não há registro novo para recarregar.
            if (!contatoRegistrado) {
                toast('Já havia contato registrado hoje: não registrei de novo. WhatsApp aberto.', 'success');
                if (typeof window.closeModalContato === 'function') {
                    window.closeModalContato();
                }
                botao.disabled = false;
                botao.style.opacity = '';
                botao.style.cursor = 'pointer';
                botao.textContent = rotuloOriginal;
                return;
            }

            toast('Contato registrado: "' + resumoPadronizado + '"', 'success');

            if (typeof window.closeModalContato === 'function') {
                window.closeModalContato();
            }

            // Atualiza a aba Contatos/Timeline para exibir o registro recém-criado.
            window.location.hash = 'contatos';
            window.location.reload();
        } catch (erro) {
            console.error('[registrar-enviar]', erro);
            if (contatoRegistrado) {
                toast('O contato FOI registrado no CRM, mas deu erro depois e o WhatsApp pode não ter aberto. ' +
                    'Envie a mensagem à mão; não clique de novo, senão o contato é registrado outra vez.', 'error');
                botao.textContent = rotuloOriginal;
                botao.style.cursor = 'not-allowed';
                return;
            }

            toast(erro.message || 'Não foi possível registrar o contato.', 'error');
            botao.disabled = false;
            botao.style.opacity = '';
            botao.style.cursor = 'pointer';
            botao.textContent = rotuloOriginal;
        }
    }

    // ============================================================
    // AGENDAMENTO RAPIDO (observacao + data de pagamento = hoje)
    // ============================================================
    // PEDIDO DO USUARIO: 3 botoes com frases prontas pra quando o cliente
    // ja avisou algo sobre o pagamento (comprovante, confirmacao verbal ou
    // agendamento) -- cada um preenche a observacao com a frase certa E
    // seleciona a data de hoje no campo "Data Prometida" da promessa, sem
    // precisar digitar nem abrir o seletor de data manualmente.

    const FRASES_AGENDAMENTO_RAPIDO = [
        { rotulo: 'Comprovante enviado', frase: 'Cliente enviou comprovante de pagamento.' },
        { rotulo: 'Cliente informou que pagou', frase: 'Cliente informou que pagou' },
        { rotulo: 'Pagamento agendado', frase: 'Cliente agendou o pagamento.' }
    ];

    function dataDeHojeIso() {
        const hoje = new Date();
        const ano = hoje.getFullYear();
        const mes = String(hoje.getMonth() + 1).padStart(2, '0');
        const dia = String(hoje.getDate()).padStart(2, '0');
        return ano + '-' + mes + '-' + dia;
    }

    // Reaproveita o botao nativo de "Frases padrao" quando a frase ja existe
    // la (confirmado com o usuario: as 3 frases usadas aqui ja existem) --
    // evita duplicar o comportamento de insercao (separador, formatacao)
    // que nao e nosso. Comparacao exata em vez de selecionar por atributo
    // (title) pra nao precisar escapar aspas/caracteres especiais da frase.
    function encontrarBotaoFraseNativo(frase) {
        const botoes = document.querySelectorAll('.btn-inserir-frase');
        for (let i = 0; i < botoes.length; i++) {
            if (botoes[i].title === frase) return botoes[i];
        }
        return null;
    }

    function inserirFraseNaObservacao(frase) {
        const botaoNativo = encontrarBotaoFraseNativo(frase);
        if (botaoNativo) {
            botaoNativo.click();
            return;
        }

        // Fallback defensivo, caso a frase deixe de existir na lista nativa
        // -- ainda funciona (acrescenta na observacao), so sem o
        // comportamento exato que a lista nativa teria.
        console.warn('[registrar-enviar] Frase "' + frase + '" não encontrada nas Frases padrão -- inserindo direto na observação.');
        const textarea = document.getElementById('contato-resumo');
        if (!textarea) return;
        const atual = textarea.value.trim();
        textarea.value = atual ? atual + '\n' + frase : frase;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function selecionarDataDePagamentoHoje() {
        const inputData = document.getElementById('input-data-promessa');
        if (!inputData) return;
        inputData.value = dataDeHojeIso();
        // Dispara o onchange nativo (atualizarValorPromessaContato) -- sem
        // isso, o "Valor calculado" (saldo + juros/multa até a data) fica
        // desatualizado, porque so recalcula em resposta a esse evento.
        inputData.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // BUG REAL (relatado pelo usuário): os botões preenchiam a observação e
    // a data, mas a seção de promessa (com a lista de títulos pra marcar)
    // só aparece depois de selecionar "Promessa de Pagamento" como
    // resultado do contato -- sem isso, o campo de data ficava preenchido
    // só que escondido, e não dava pra selecionar título nenhum. Clica no
    // botão nativo de resultado (mesmo que um clique manual do operador
    // faria) pra abrir a seção antes de preencher o resto.
    function selecionarResultadoPromessaDePagamento() {
        const botaoResultado = document.getElementById('btn-resultado-PROMESSA_PAGAMENTO');
        if (!botaoResultado) return;
        botaoResultado.click();
    }

    function aoClicarAgendamentoRapido(frase) {
        selecionarResultadoPromessaDePagamento();
        inserirFraseNaObservacao(frase);
        selecionarDataDePagamentoHoje();
        toast('Promessa de Pagamento selecionada, observação preenchida e data definida para hoje.', 'success');
    }

    function criarBotoesAgendamentoRapido() {
        if (document.getElementById('agendamento-rapido-wrap')) return;

        const btnAtencao = document.getElementById('btn-resultado-ATENCAO');
        if (!btnAtencao || !btnAtencao.parentElement) return;

        // NOTA: classes Tailwind aqui sao restritas de proposito as que ja
        // aparecem literalmente em algum lugar do HTML real da pagina
        // (confirmado via diagnostico ao vivo) -- o build do CRM e
        // pre-compilado e purgado, e uma classe que nenhum template do
        // servidor usa simplesmente nao existe no CSS final, sem erro
        // nenhum (ja aconteceu de verdade neste projeto com "h-64", ver
        // comentario no HTML de Frases padrao). Por isso "indigo-200"/
        // "indigo-50"/"indigo-900" (usados em #valores-por-razao-wrap) e o
        // hover "yellow-400"/"yellow-50" (usado em .resultado-btn,
        // .canal-btn e no proprio botao Atencao) -- nunca uma cor nova so
        // porque "combinaria melhor".
        const wrap = document.createElement('div');
        wrap.id = 'agendamento-rapido-wrap';
        wrap.className = 'mt-2 border-t border-gray-100 space-y-2';

        const rotulo = document.createElement('label');
        rotulo.className = 'block text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-1';
        rotulo.textContent = 'Agendar pagamento (observação + data de hoje)';
        wrap.appendChild(rotulo);

        FRASES_AGENDAMENTO_RAPIDO.forEach(function (item) {
            const botao = document.createElement('button');
            botao.type = 'button';
            botao.className = 'w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-indigo-200 ' +
                              'bg-indigo-50 text-indigo-900 text-xs font-medium text-left transition ' +
                              'hover:border-yellow-400 hover:bg-yellow-50';
            botao.title = item.frase + ' (e seleciona a data de hoje)';

            const icone = document.createElement('span');
            icone.textContent = '📅';
            icone.className = 'flex-shrink-0';

            const texto = document.createElement('span');
            texto.textContent = item.rotulo;

            botao.appendChild(icone);
            botao.appendChild(texto);
            botao.addEventListener('click', function () {
                aoClicarAgendamentoRapido(item.frase);
            });

            wrap.appendChild(botao);
        });

        btnAtencao.parentElement.insertBefore(wrap, btnAtencao.nextSibling);
    }

    // ============================================================
    // INSTALACAO DO BOTAO NO MODAL
    // ============================================================

    function criarBotao() {
        if (document.getElementById('btn-registrar-enviar')) return;

        const btnSalvar = document.getElementById('btn-salvar-contato');
        if (!btnSalvar || !btnSalvar.parentElement) return;

        const botao = document.createElement('button');
        botao.type = 'button';
        botao.id = 'btn-registrar-enviar';
        botao.textContent = 'Registrar e Enviar';
        botao.title = 'Registra um resumo padronizado e abre o WhatsApp com a mensagem selecionada.';
        botao.className = 'px-5 py-2 text-sm bg-emerald-600 hover:bg-emerald-500 ' +
                          'text-white rounded-lg font-semibold transition flex items-center gap-2';
        botao.addEventListener('click', aoClicarRegistrarEEnviar);

        // Insere entre "Cancelar" e "Salvar Contato", no mesmo grupo de botoes.
        btnSalvar.parentElement.insertBefore(botao, btnSalvar);
    }

    let _observerInstalacao = null;

    function instalar() {
        if (!document.body) {
            setTimeout(instalar, 100);
            return;
        }

        if (document.getElementById('btn-salvar-contato')) {
            criarBotao();
            criarBotoesAgendamentoRapido();
            return;
        }

        // O modal de contato normalmente ja esta no HTML desde o carregamento
        // da pagina, mas observa por seguranca caso isso mude no futuro.
        if (_observerInstalacao) return;
        _observerInstalacao = new MutationObserver(() => {
            if (document.getElementById('btn-salvar-contato')) {
                _observerInstalacao.disconnect();
                _observerInstalacao = null;
                criarBotao();
                criarBotoesAgendamentoRapido();
            }
        });
        _observerInstalacao.observe(document.body, { childList: true, subtree: true });

        setTimeout(() => {
            if (_observerInstalacao) {
                _observerInstalacao.disconnect();
                _observerInstalacao = null;
            }
        }, 20000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', instalar);
    } else {
        instalar();
    }

})();
// ===== FIM - Registrar e Enviar (contato padronizado) =====
