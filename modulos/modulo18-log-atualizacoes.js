/* =========================================================================
 * MÓDULO 18: LOG DE ATUALIZAÇÃO (Alt+L) — CRM TexCotton
 * -------------------------------------------------------------------------
 * Só DADOS: o que mudou em cada versão, em linguagem de quem USA o script --
 * não mensagem de commit. A entrada mais recente fica em primeiro. O painel
 * que mostra isto é do Módulo 4 (Alt+L), que lê window.__logAtualizacoes.
 *
 * Separado do Módulo 4 na v1.46.0 (revisão de código): eram ~600 linhas de
 * texto no meio do código dos atalhos, e todo bump de versão mexia nele.
 *
 * MANTER ATUALIZADO a cada bump: tests/changelog.test.js FALHA se a versão
 * do topo desta lista não for a mesma de VERSAO_SMARTTABLE (Módulo 6) e do
 * @version do wrapper. É de propósito -- changelog que envelhece em silêncio
 * é pior que não ter, porque passa a mentir sobre o que está rodando.
 *
 * Carrega ANTES do Módulo 4 (ordem do @require no wrapper).
 * ========================================================================= */
(function () {
  'use strict';

  if (window.__logAtualizacoesCarregado) return;
  window.__logAtualizacoesCarregado = true;
  window.__smartTableUtil?.registrarModuloCarregado?.('Log de Atualização');

  const LOG_ATUALIZACOES = [
    {
      versao: '1.143.11', data: '01/12/2026',
      mudancas: [
        'Menos trabalho em segundo plano nas telas do CRM sem a tabela de títulos: o botão do relatório (Alt+R) espera a tabela aparecer conferindo uma vez por quadro, e não a cada mudança da tela. O relatório e o botão funcionam igual.',
        'Se a régua de prioridade mudar de versão, o Alt+S avisa uma vez no console que a prioridade fica fora da mensagem até ser revisado (antes ela sumia sem aviso). Nada muda enquanto a régua for a atual.',
      ],
    },
    {
      versao: '1.143.10', data: '01/12/2026',
      mudancas: [
        'Organização interna, sem mudança no uso: as funções que montam elementos e ícones dos painéis no padrão do CRM (2ª via, Plano, Verificar no banco, Aviso de suspensão e Celular no Systêxtil) estavam copiadas em 5 módulos e passaram a existir só no Módulo 0.',
      ],
    },
    {
      versao: '1.143.9', data: '01/12/2026',
      mudancas: [
        'Organização interna, sem mudança no uso: saíram do código três funções que nenhum módulo usava (maiorAtrasoEntre e hashDeFrase do Módulo 0 como itens públicos, e esperarElementoVisivelPorTextoNaJanela do Módulo 20).',
      ],
    },
    {
      versao: '1.143.8', data: '01/12/2026',
      mudancas: [
        'Organização interna, com um ajuste pequeno: os Módulos 34 (Retorno rápido), 35 (nome padronizado) e 39 (2ª via) passaram a usar a mesma rotina do Módulo 0 para esperar o próximo quadro. No Retorno rápido e no nome padronizado isso acrescenta uma proteção para aba escondida (o ajuste não fica preso até a aba voltar).',
      ],
    },
    {
      versao: '1.143.7', data: '01/12/2026',
      mudancas: [
        'Organização interna, sem mudança no uso: a função que monta caixas de texto dos painéis (criarDiv) estava copiada igual em 8 módulos e passou a existir só no Módulo 0.',
      ],
    },
    {
      versao: '1.143.6', data: '01/12/2026',
      mudancas: [
        'Menos trabalho em segundo plano quando o CRM redesenha a tela: o selo dos títulos em acordo, o reposicionamento dos painéis ao lado do menu lateral, o cartão "Aviso de suspensão" e a espera da Checagem de Retornos passaram a reagir uma vez por quadro, e não a cada mudança. O comportamento é o mesmo; o selo e o cartão podem levar um quadro (cerca de 16 ms) a mais para se ajustar.',
      ],
    },
    {
      versao: '1.143.5', data: '01/12/2026',
      mudancas: [
        'Os botões "Preparar 2ª via" e o campo de nome padronizado deixaram de vigiar a página nas telas em que não aparecem (lista de clientes e outras telas): menos trabalho em segundo plano. Na tela do cliente nada muda.',
      ],
    },
    {
      versao: '1.143.4', data: '01/12/2026',
      mudancas: [
        'O SmartTable passa a carregar só na janela principal do CRM, não dentro de quadros da página. O CRM não abre suas próprias telas em quadros, então nada muda no uso; é menos código carregado à toa.',
      ],
    },
    {
      versao: '1.143.3', data: '01/12/2026',
      mudancas: [
        'Corrigido: em cliente cujo CNPJ começa com zero (a tela mostra 13 dígitos), os botões "Preparar 2ª via" e "Celular no Systêxtil" não funcionavam: a 2ª via recusava o CNPJ e o botão do celular nem aparecia. Agora o zero é restaurado e o Systêxtil recebe o CNPJ completo. O "Não cobrar" desses clientes continua sendo consultado como antes.',
      ],
    },
    {
      versao: '1.143.2', data: '01/12/2026',
      mudancas: [
        'Preparar 2ª via: reabrir a janela em até 1 minuto reaproveita a leitura das outras razões do grupo, em vez de baixar a página de cada razão a cada abertura. "Não cobrar" e "fora do relatório" continuam conferidos na hora, e enviar um lote esvazia essa leitura guardada.',
        'O relatório do grupo (Alt+A) não usa essa leitura guardada: continua lendo as páginas na hora.',
      ],
    },
    {
      versao: '1.143.1', data: '01/12/2026',
      mudancas: [
        'O botão "Preparar 2ª via" passou a conferir a página uma vez por quadro em vez de a cada mudança do CRM (medido: 300 mudanças faziam 300 conferências, agora cerca de 80). Menos trabalho em computador lento; o botão continua aparecendo e voltando se o CRM o remover.',
        'Gravador de desempenho (console): o registro agora diz se o navegador mede quadros longos (campo quadros_disponiveis). "0 quadros" só quer dizer "nenhum" quando ele mede.',
        'O Guia (Shift+Alt+I) passou a descrever a regra atual do "Verificar no banco": cliente de cartório (SCPC "n") com título vencido há 10 dias ou mais que continua em COBRANCA.',
        'Verificar no banco: se a aba de outro cliente fechar durante a classificação do Alt+U, o SmartTable não aplica a ela o SCPC da página que está aberta; sem leitura, o cliente fica sem a marca em vez de ganhar uma errada.',
      ],
    },
    {
      versao: '1.143.0', data: '01/12/2026',
      mudancas: [
        'O aviso "Verificar no banco" mudou de regra: agora lembra dos títulos de clientes de cartório (SCPC "n") vencidos há 10 dias ou mais que continuam na posição COBRANÇA. Antes seguia a regra do CRM (mais de 15 dias, fora de algumas posições).',
        'Cliente que não é de cartório (SCPC "s") deixa de aparecer no aviso e no grupo "Verificar no banco" do Progresso da fila. O que já tinha sido verificado nesses clientes sai do registro quando o cliente é aberto; se o título voltar a cair na regra, o aviso volta.',
        'Foi retirada a nota "A regra do CRM pode ter mudado", porque a regra deixou de ser a do ícone do CRM. O grupo do Progresso da fila já gravado hoje só muda na próxima classificação completa do dia (Shift+Alt+U refaz).',
      ],
    },
    {
      versao: '1.142.2', data: '27/11/2026',
      mudancas: [
        'Na espera entre uma emissão e outra, a linha do título mostra quanto falta (por exemplo, "Aguardando intervalo (faltam 1 min 35 s)").',
        'Se a aba do Systextil estiver em segundo plano, o painel avisa para deixá-la visível, de preferência em uma janela própria: o navegador pode atrasar ou pausar o relógio de abas escondidas e o lote parar de andar. Se o Systextil ficar mais de 90 segundos sem dar sinal no meio do lote, o painel avisa para conferir a aba antes de enviar de novo.',
        'Os motivos dos títulos que não saíram agora aparecem inteiros, com o diagnóstico do ERP. Exige o userscript do Systextil na versão 1.1.2 ou superior.',
      ],
    },
    {
      versao: '1.142.1', data: '27/11/2026',
      mudancas: [
        'Na 2ª via, quando um título não sai (por exemplo, o segundo do lote), o painel agora mostra o que o Systextil informou sobre ele, em vez de só "Não emitido". Assim dá para ver por que o título não foi emitido.',
        'Exige o userscript do Systextil na versão 1.1.1 ou superior, que dá Enter no campo do título (o que faz o ERP assumir o número) e na busca de programas, e mostra esse mesmo motivo no console da aba do Systextil.',
      ],
    },
    {
      versao: '1.142.0', data: '27/11/2026',
      mudancas: [
        'Preparar 2ª via virou uma lista de títulos no padrão do CRM: mostra os títulos em aberto da empresa e das outras razões do grupo, vencidos e a vencer. Marque até 6 (há "Selecionar todos" e "Só vencidos"), confirme no rodapé e o Systextil consulta e emite os boletos, um a cada 3 minutos, e depois baixa os PDFs na pasta Downloads.',
        'Títulos "Não cobrar", "Carteira", em acordo ou fora do relatório aparecem com o motivo e sem caixa de seleção. Um título já enviado nesta sessão não pode ser marcado de novo. Cada linha mostra o andamento (Na fila, Consultando, Emitido, PDF salvo…). Se algum título ficar incerto, o painel pede para conferir no Systextil e só libera novas emissões depois de recarregar o CRM.',
        'Exige o userscript do Systextil na versão 1.1.0 ou superior, que também passa a abrir sozinho a Consulta de títulos. Com a versão antiga o painel avisa para atualizar.',
        'Os atalhos Alt não agem mais atrás do painel da 2ª via.',
      ],
    },
    {
      versao: '1.141.0', data: '27/11/2026',
      mudancas: [
        'Preparar 2ª via agora pede confirmação antes de emitir: o botão da linha virou "Emitir 2ª via" e abre, na própria linha, o aviso "O Systextil vai consultar este título, solicitar a emissão e salvar o PDF em Downloads" com Confirmar emissão e Cancelar. Nada é enviado antes de Confirmar.',
        'Os textos do modal passaram a descrever o fluxo automático (o Systextil consulta, emite e baixa o PDF; deixe uma aba dele aberta). Com um título em andamento, as outras linhas ficam travadas, porque o Systextil só aceita um por vez.',
        'Corrige a linha que mostrava erro e "Tentar novamente" enquanto o pedido ainda andava no Systextil: um erro não encerra mais o acompanhamento, e o andamento ou a conclusão do mesmo pedido voltam a aparecer. Quando o Systextil recusa porque já há um pedido ou um bloqueio a conferir, a linha pede conferência em vez de oferecer nova tentativa.',
        'Para diagnosticar um travamento: no console do CRM, copy(JSON.stringify(__smartTableSystextilDebug.historico())). O resultado traz só estados e tempos, sem título, CNPJ nem nome.',
      ],
    },
    {
      versao: '1.140.0', data: '27/11/2026',
      mudancas: [
        'Gravador de desempenho (sem tela, sem botão): a cada página, o SmartTable guarda sozinho, só neste navegador, alguns números do carregamento (quanto cada pedido do CRM esperou na fila do navegador, primeira pintura, travamentos e tamanho do armazenamento). Serve para descobrir a causa da lentidão que aparece "do nada" em alguns computadores. Nada é enviado para fora, e nenhum nome, CNPJ ou valor é guardado.',
        'Quando a lentidão aparecer, abra o console do CRM (F12) e rode copy(JSON.stringify(__desempenho.ler(), null, 1)); o resultado vai para a área de transferência e pode ser colado numa conversa. Nada muda no uso do dia a dia.',
      ],
    },
    {
      versao: '1.139.0', data: '27/11/2026',
      mudancas: [
        'Celular no Systêxtil: a ponte agora abre sozinha a tela Cadastro de Clientes. Com o Systêxtil aberto em outra tela, ela digita pedi_f010 em "Buscar programas" e aperta Enter, como você faz. Atenção: a tela atual é trocada na mesma aba, então qualquer coisa não salva nela pode se perder (decisão sua). A ponte nunca clica em nada nem responde a caixas de confirmação do Systêxtil.',
        'Se o Enter automático não valer, o modal avisa ("a tela não abriu sozinha. Aperte Enter nesse campo") uma única vez e a ponte continua sozinha quando a tela abrir. Sem o Systêxtil aberto no navegador, continua valendo abrir uma aba dele.',
        'Atualize também a ponte do Systêxtil (versão 0.3.0). Quem salva continua sendo você, com F9.',
      ],
    },
    {
      versao: '1.138.0', data: '27/11/2026',
      mudancas: [
        'Celular no Systêxtil: quando o Celular Responsável está no formato antigo (DDD + 8 dígitos, sem o 9), o botão agora aparece. O SmartTable completa o número com o 9 na frente e o modal avisa, mostrando o número já completado (só o DDD e os 4 últimos dígitos). Fixo (começa com 2 a 5) continua sem botão.',
        'Celular no Systêxtil: agora o DDD também vai. Além do campo Celular, o Systêxtil recebe o DDD do celular (o campo de 4 dígitos, "00" + DDD). Antes só o número ia, e o DDD ficava como estava. O botão também aparece quando só o DDD difere. Quem salva continua sendo você, com F9.',
        'Atualize também a ponte do Systêxtil (versão 0.2.0): a ponte antiga não entende o novo pedido, e o modal avisará que não houve resposta da ponte.',
        'Junto, a ponte passou a reconhecer o cliente carregado pela razão social (o código do cliente não vem preenchido nessa tela). Isso corrigiu o "aperte F7" que aparecia com o cliente já na tela e fez a proteção contra "outro cliente já aberto" valer de verdade.',
      ],
    },
    {
      versao: '1.137.2', data: '26/11/2026',
      mudancas: [
        'Desempenho na tela do cliente: o SmartTable passou a fazer bem menos trabalho quando a página muda sozinha (o CRM atualizando algo, avisos, painéis). Em teste, 300 mudanças seguidas gastavam cerca de 230 ms de processamento, 600 leituras de layout e 300 varreduras da lista de títulos; agora gastam cerca de 22 ms, nenhuma leitura de layout e nenhuma varredura. Nada muda no que aparece na tela.',
        'Isto mira o relato de lentidão que aparece "do nada" e some ao recarregar a página, mas a causa ainda NÃO foi confirmada na máquina de quem teve o problema. Se a lentidão voltar, anote se o F5 resolve e o que o Gerenciador de Tarefas do Chrome (Shift+Esc) mostra para a aba do CRM (CPU alta e constante, memória grande, ou CPU parada).'
      ],
    },
    {
      versao: '1.137.1', data: '25/11/2026',
      mudancas: [
        'Celular no Systêxtil: ao clicar em "Enviar ao Systêxtil", o modal agora diz "Pedido enviado. Aguardando a ponte confirmar o recebimento…"; só depois que a ponte responde ele diz "entregue à ponte" (antes dizia "entregue" no instante do clique, sem a ponte ter confirmado nada).',
        'A ponte do celular (userscript, versão 0.1.1) passou a escrever no console linhas de estado CENSURADAS, com o prefixo "[SmartTable ponte celular]" (sem CNPJ, sem número, sem valor de campo), para mostrar onde um pedido parou. Depois de instalar ou atualizar a ponte, recarregue (F5) as abas do CRM e do Systêxtil: o Tampermonkey só liga o script em páginas carregadas depois da instalação.'
      ],
    },
    {
      versao: '1.137.0', data: '25/11/2026',
      mudancas: [
        'Celular no Systêxtil: na tela do cliente, quando o "Celular" do cadastro é diferente do "Celular Responsável" (e o do responsável é um celular completo: DDD e 9 dígitos), aparece o botão "Celular no Systêxtil" ao lado do Plano. O modal mostra os dois números com máscara e, ao confirmar, a ponte preenche o campo Celular da tela Cadastro de Clientes do Systêxtil (só o número, sem o DDD). Quem salva é você, com F9: nada é gravado sozinho.',
        'Para usar, instale no Tampermonkey o userscript "SmartTable — Ponte Celular CRM / Systêxtil". Sem ele o modal avisa que a ponte não respondeu; o resto do SmartTable segue igual. Responsável sem celular completo, ou números iguais: o botão não aparece.'
      ],
    },
    {
      versao: '1.136.0', data: '24/11/2026',
      mudancas: [
        'Aviso de suspensão: cliente de cartório (SCPC "n" na lista) só entra no grupo com 28 dias de atraso ou mais; quem é SCPC "S" ou "s" continua entrando só pelo "!" do CRM. O grupo do dia gravado hoje com a regra antiga é refeito na próxima vez que você abrir a lista de clientes completa (o total muda uma vez); as marcas "Verificado" ficam.',
        'Aviso de suspensão: agora dá para ir ao próximo cliente do grupo. Ao entrar pelo clique na barra "Aviso de suspensão" do Progresso, o Alt+P vai ao próximo cliente do grupo ainda sem "Verificado" (do último, dá a volta e pula os já verificados) e avisa quando o grupo termina. O Alt+U, o clique numa faixa ou no outro grupo, ou abrir um cliente de fora do grupo voltam o Alt+P para a fila de sempre.'
      ],
    },
    {
      versao: '1.135.0', data: '24/11/2026',
      mudancas: [
        'Novo grupo "Aviso de suspensão" no Progresso da fila, logo abaixo do "Verificar no banco": conta os clientes da lista que têm o "!" na situação (título protestado com saldo ou vencido há mais de 20 dias, que pela regra deveria estar com crédito Suspenso e cobrança Devedor Tex). Como o "!" não se retira à mão, ao abrir um desses clientes aparece um cartão "Aviso de suspensão" com o botão "Verificado": marcado, o cliente conta como feito na barra e sai da pendência até o "!" ser retirado e voltar. Clicar na barra leva ao primeiro cliente ainda sem verificação. O total do dia fica fixo (gravado na primeira vez que você abre a lista completa, sem filtro). A ordem da fila não mudou.'
      ],
    },
    {
      versao: '1.134.0', data: '23/11/2026',
      mudancas: [
        'O Progresso da fila ganhou um grupo especial "Verificar no banco", no topo do painel, acima das faixas. Conta os clientes da lista que têm título com o alerta de "Verificar no banco" (vencido há mais de 15 dias, sem negativação, cartório ou protesto), e a barra anda quando todos os títulos com alerta do cliente foram registrados no Verificar no banco. Entram todos os clientes que o Alt+U visita, inclusive os que a fila corta (por exemplo, acima de 19 dias). Clicar na barra leva ao primeiro cliente ainda sem verificação. O cliente continua na faixa dele e também aparece neste grupo; a ordem da fila não mudou. O grupo é gravado na primeira classificação completa do dia (Alt+U ou Shift+Alt+U): se o painel avisar que não há leitura de hoje, rode Shift+Alt+U.'
      ],
    },
    {
      versao: '1.133.0', data: '23/11/2026',
      mudancas: [
        'Novo lembrete "Verificar no banco": ao abrir um cliente, um aviso no canto lista os títulos que o CRM marca com o ícone de alerta (vencidos há mais de 15 dias, sem negativação, cartório ou protesto), com um botão Registrar em cada um. Registrar abre um formulário no padrão do "Registrar Contato" com quatro resultados (já está em cartório/protesto, pago aguardando baixa, negativado/SCPC, aguardando o banco) e uma observação, copia o texto pronto ("Verificado no banco em ...") para você colar no contato do CRM e tira o título do aviso até o alerta mudar. Nada é gravado no CRM por este recurso; o registro fica só neste navegador.'
      ],
    },
    {
      versao: '1.132.3', data: '23/11/2026',
      mudancas: [
        'Corrigido o mesmo problema do CNPJ sem o zero à esquerda (o CRM esconde o zero das raízes que começam em 0) em mais três lugares: a fila do Alt+U não junta mais a razão de 13 dígitos com as irmãs do mesmo grupo (o cliente entrava duas vezes), o nome padronizado do contato passa a levar a raiz certa do CNPJ, e a busca de contatos do Google pela raiz volta a achar o contato dessas razões.'
      ],
    },
    {
      versao: '1.132.2', data: '23/11/2026',
      mudancas: [
        'Corrigido: o relatório em conjunto do grupo só era gerado numa das razões quando uma delas tem CNPJ que começa com zero. O CRM mostra esse CNPJ sem o zero (13 dígitos) e o SmartTable o tratava como inválido ("A lista de empresas do grupo contém um CNPJ inválido."), bloqueando o relatório em todas as outras razões do grupo. Agora o zero é restaurado ao validar e comparar. O Plano do cliente também passou a juntar no mesmo grupo as razões de CNPJ sem o zero.'
      ],
    },
    {
      versao: '1.132.1', data: '23/11/2026',
      mudancas: [
        'Plano de regularização: título com a posição "Cartório" aparece como "Em cartório: pagar pelo cartório" (com custas a confirmar e sem data-limite). Antes aparecia como "Protestado". Só a posição "Protesto" é "Protestado: pagar direto, sem prazo".'
      ],
    },
    {
      versao: '1.132.0', data: '19/11/2026',
      mudancas: [
        'Novo botão "Plano" na tela do cliente, ao lado do Alerta, e atalho Shift+Alt+P: abre o plano de regularização do grupo de empresas do cliente (situação de cada título, valor devido hoje com multa de 2% e juros de 3% ao mês, e o cronograma de datas-limite) numa janela no mesmo padrão visual do CRM (a do "Registrar Contato": fundo escurecido, cabeçalho com ícone e X, rodapé cinza com Atualizar e Fechar, clique fora fecha, Esc fecha), com a tabela e os chips dos títulos no estilo da tabela de títulos do CRM. A próxima data-limite do grupo aparece em destaque no topo, com o valor a pagar nesse dia. Só lê; nada é gravado no CRM. O plano é montado só ao abrir, a partir da página do cliente e das outras empresas da mesma raiz de CNPJ. Com o plano aberto, os outros atalhos Alt ficam parados atrás dele.',
        'O painel local "CRM Diário" e a ponte do plano de regularização saíram: o plano passa a existir só dentro do CRM. Se você instalou a ponte no Tampermonkey, pode desinstalá-la.'
      ],
    },
    {
      versao: '1.131.3', data: '19/11/2026',
      mudancas: [
        'O console e o aviso de carregamento deixam de apontar um módulo "faltando" que não existe mais (Menu Novo): a contagem agora fecha (por exemplo 40 de 40).',
        'Plano de regularização: a mensagem "SmartTable desatualizado" (no painel local e na ponte) agora pede a versão certa, 1.128.0 ou mais nova (dizia 1.127.0, que ainda não tem o coletor).'
      ],
    },
    {
      versao: '1.131.2', data: '19/11/2026',
      mudancas: [
        'Alt+U: quem entra no CRM com outro login (que não o da carteira configurada) tinha a PRÓPRIA lista tratada como "filtrada". A fila saía só com os clientes dessa lista, o cache do dia, o progresso e o diário não eram gravados e o Alt+S registrava a anotação sem "Prioridade:". Agora a lista do usuário logado vale como lista completa. A lista de OUTRA pessoa segue como filtro.'
      ],
    },
    {
      versao: '1.131.1', data: '19/11/2026',
      mudancas: [
        'Alt+U: o diário voltou a registrar a baixa (título que sumiu da lista) de TODOS os clientes da fila. Na v1.131.0, ao baixar só a página do cliente, só a baixa de quem você abria era vista, o que distorcia as taxas de baixa do diário.',
        'Os diagnósticos de console passam a mostrar, em cada montagem da fila, se a baixa foi detectada.'
      ],
    },
    {
      versao: '1.131.0', data: '19/11/2026',
      mudancas: [
        'Alt+U: a fila agora é montada baixando a página de cada cliente, sem abrir abas (antes essa leitura só era conferida em segundo plano). Se a página de um cliente falhar, só ele é lido pela aba.',
        'Alt+U: uma vez por dia, 6 clientes são conferidos pelas abas contra a leitura da página, agora também no valor vencido (desempate dentro da faixa). Se houver diferença, a fila do dia é refeita pelas abas e a página volta amanhã.',
        'O tempo de cada montagem da fila passa a ser guardado (só números) para medir quanto o novo caminho ganhou.'
      ],
    },
    {
      versao: '1.130.2', data: '19/11/2026',
      mudancas: [
        'Plano de regularização: título em acordo (Negociações) e título em cartório marcado "fora do relatório" no painel Alerta agora ficam fora do plano, como no relatório. Antes entravam com multa e juros, porque a pergunta era feita com o formato errado do título.',
        'Plano de regularização: empresa que aparece duas vezes na lista de clientes é lida e somada uma vez só (antes os totais do grupo dobravam).',
        'Plano de regularização: no cronograma do grupo, eventos da mesma data seguem a mesma ordem do cronograma de cada empresa (vencimento antes do último dia antes do cartório).',
        'Leitura de dados da página: o nome de uma variável não é mais confundido com o final de outra mais longa (ex.: CLIENTES dentro de FILTRO_CLIENTES).'
      ],
    },
    {
      versao: '1.130.1', data: '18/11/2026',
      mudancas: [
        'Plano de regularização: título com posição PROTESTO agora entra na fase "protestado" (pagamento direto, custas de cartório a confirmar, sem data-limite), igual ao que já valia para a posição CARTORIO.',
        'Alt+N (promessa rápida): a posição PROTESTO aparece como "Em cartório", com a cor de cartório, também quando o Módulo 1 não classificou o título (antes aparecia o texto cru).'
      ],
    },
    {
      versao: '1.130.0', data: '18/11/2026',
      mudancas: [
        'Título com posição PROTESTO agora é tratado como título em cartório, em qualquer portador e com qualquer atraso. Antes, fora do Itaú, ele era lido como "verificar posição" e o Alt+A não montava a mensagem; agora usa a mensagem de cartório que já existia. "NAO PROTESTAR" não mudou.'
      ],
    },
    {
      versao: '1.129.1', data: '18/11/2026',
      mudancas: [
        'Interno, sem mudança visual: o menu Ferramentas do Aviso de Cobrança e o menu da fila deixaram de guardar uma cópia do número da camada dos popups; passam a ler só do Módulo 0 (a mesma regra dos outros painéis).'
      ],
    },
    {
      versao: '1.129.0', data: '18/11/2026',
      mudancas: [
        'Alt+U, SCPC último dia (faixa 12): agora só entra quem NÃO tem título além do último dia. Cliente com título de último dia e outro negativado vai pela faixa do negativado (19º dia: 8; 16º a 18º: 9; abaixo disso: 11); com título em cartório, para a 13.',
        'Alt+U, cliente de cartório (SCPC "n"): não segue mais o teto de 19 dias, em nenhuma situação dos títulos. Fica na fila até ir para o analista. O teto continua valendo para o SCPC.',
        'Alt+U: faixa nova, a 17, "Protestados", por último na fila: cliente com qualquer título de posição PROTESTO. As faixas 1 a 12 ainda passam na frente; as demais numerações não mudaram.'
      ],
    },
    {
      versao: '1.128.0', data: '18/11/2026',
      mudancas: [
        'Novo Módulo 42 (Plano da Carteira): lê a lista de clientes e a página de cada empresa no CRM, agrupa pela raiz do CNPJ e monta o plano de regularização com as regras do Módulo 41, informando cada etapa.',
        'Nova ponte integracoes/plano-regularizacao-ponte.user.js: o painel local "CRM Diário" pede o plano e acompanha o processo ao vivo, sem você tocar no CRM. Só lê; o plano é apagado do armazenamento assim que o painel o recebe.',
        'Novo painel/crm_v22.11.html: o CRM Diário com a janela "Plano de regularização" (processo passo a passo, resumo, grupos, cronograma de datas-limite e empresas não lidas).'
      ],
    },
    {
      versao: '1.127.0', data: '18/11/2026',
      mudancas: [
        'Novo Módulo 41 (Plano de Regularização): regras que calculam, por grupo de empresas, os marcos de cada título (prazo do dia 6, cartório, SCPC e suspensão no 20º dia), o valor devido em cada data (multa de 2% e juros de 3% ao mês proporcionais) e o cronograma de datas-limite.',
        'Ainda sem tela: o painel do plano depende da aprovação do desenho. Nada é gravado no CRM.'
      ],
    },
    {
      versao: '1.126.1', data: '13/11/2026',
      mudancas: [
        'Restaura o comportamento estável da versão 1.125.1 e remove o relatório agrupado introduzido na 1.126.0.',
        'A versão foi incrementada para permitir que o Tampermonkey reconheça e aplique a atualização de recuperação.'
      ],
    },
    {
      versao: '1.125.1', data: '09/11/2026',
      mudancas: [
        'O SmartTable passa a acompanhar consulta, emissão e download da segunda via no Systextil.',
        'Quando o Systextil confirma o download, o SmartTable mostra 2ª via concluída e informa que o PDF foi salvo em Downloads.',
        'Resultados indeterminados ficam em conferência manual e não liberam uma nova tentativa automaticamente.'
      ],
    },
    {
      versao: '1.125.0', data: '06/11/2026',
      mudancas: [
        'Remove o menu + Novo e restaura Contato, Negociação e Tarefa nos controles nativos e nas posições originais do CRM.',
        'Mantém Promessa no cabeçalho e preserva o Registro Rápido como recurso adicional, sem substituir os acessos nativos.'
      ],
    },
    {
      versao: '1.124.0', data: '06/11/2026',
      mudancas: [
        'Agrupa Formato e Gerar Relatório no menu Ferramentas, mantendo o mesmo botão e os atalhos existentes.',
        'Reúne Negociação e Tarefa em + Novo, acionando os controles originais do CRM; o contato continua no Registro Rápido.',
        'Move Preparar 2ª via para a área de títulos vencidos e desabilita a ação quando não há títulos elegíveis ou a leitura está incompleta.',
        'Compacta a fila em um único chip com setas de navegação e deixa Encerrar fila dentro do menu de ações.'
      ],
    },
    {
      versao: '1.123.0', data: '06/11/2026',
      mudancas: [
        'Permite selecionar um título elegível no CRM e transferir número, parcela e referências da empresa para o painel de segunda via do Systextil.',
        'A transferência reutiliza a classificação do CRM, inclui empresas do grupo econômico com CNPJ próprio e mantém F7, emissão e download sob ação manual.'
      ],
    },
    {
      versao: '1.122.1', data: '03/11/2026',
      mudancas: [
        'A ordenação por prioridade dos títulos passa a ser aplicada também ao relatório Desktop, mantendo a mesma sequência do Celular.',
        'Em relatórios com fluxos mistos, os títulos SCPC ficam agrupados primeiro, ordenados pelo maior atraso; em seguida vêm os títulos do fluxo Cartório por prioridade.'
      ],
    },
    {
      versao: '1.122.0', data: '03/11/2026',
      mudancas: [
        'O botão Gerar Relatório passa a identificar automaticamente outras razões do mesmo grupo com saldo vencido e reúne os títulos em uma única imagem.',
        'Cada razão mantém seu próprio fluxo Cartório/SCPC, razão social, acordos e exclusões; falha ou leitura incompleta bloqueia a imagem parcial.',
        'Celular e Desktop usam o mesmo relatório consolidado. O Alt+A reutiliza o botão atual e deixa de abrir abas auxiliares para as outras razões.'
      ],
    },
    {
      versao: '1.121.3', data: '30/10/2026',
      mudancas: [
        'A Central de Contatos passa a respeitar a camada compartilhada de popups do CRM, ficando abaixo de diálogos e notificações nativos.',
        'Os estados de conferência geral e andamento recebem identificadores estáveis; a importação antiga mantém um aviso claro após a atualização do painel.',
        'A exportação de clientes ausentes continua bloqueada quando não há CSV local confiável nem consulta atual da agenda Google; os testes passam a verificar essa proteção.'
      ],
    },
    {
      versao: '1.121.2', data: '29/10/2026',
      mudancas: [
        'Melhora a hierarquia da Central de Contatos com uma ação principal para importar o CSV e atalhos contextuais desabilitados enquanto seus dados não estão prontos.',
        'Uniformiza os estados do CSV, CRM e agenda Google, esconde contagens durante a leitura, mostra progresso determinado e usa skeletons no lugar de traços.',
        'Aumenta a legibilidade e o contraste, adiciona foco por teclado, anúncios de status acessíveis, números tabulares e respeito à preferência por movimento reduzido.'
      ],
    },
    {
      versao: '1.121.1', data: '29/10/2026',
      mudancas: [
        'Corrige a normalização do índice global de celulares para DDI 55, prefixo nacional/operadora, ramais e rótulos junto ao número; telefones fixos continuam fora do índice.',
        'A importação informa a quantidade de celulares únicos indexados e de valores rejeitados, com até três exemplos mascarados; a conferência mostra a chave canônica usada.',
        'As abas Visão geral e Sem contato do Google passam a respeitar o índice global e não exportam como novos os clientes cujo celular já consta no CSV.',
        'O upgrade do IndexedDB não fica pendurado se outra aba bloquear a troca de versão; nesse caso a importação avisa que está usando memória nesta aba.'
      ],
    },
    {
      versao: '1.121.0', data: '29/10/2026',
      mudancas: [
        'Inclui a conferência local dos celulares do responsável financeiro e do cadastro do cliente contra um índice global de todos os celulares válidos no Google CSV, inclusive contatos sem nome padronizado por CNPJ.',
        'Números equivalentes com e sem o nono dígito são deduplicados; números inválidos, clientes sem leitura e telefones compartilhados não são exportados automaticamente.',
        'O CSV de novos contatos é preparado localmente, com prévia e escapamento correto, sem consultar a People API nem gravar dados no CRM ou na agenda Google. A importação antiga precisa ser refeita para construir o índice global.'
      ],
    },
    {
      versao: '1.120.3', data: '29/10/2026',
      mudancas: [
        'Reorganiza a área Contatos do Google em uma central com visão geral, comparação Google CSV → CRM, ausentes, sincronização direta opcional e gestão de arquivos.',
        'Mantém a integração direta com a API Google como fluxo separado e explícito, com prévia e confirmação; a análise local do CSV continua independente dela.'
      ],
    },
    {
      versao: '1.119.0', data: '28/10/2026',
      mudancas: [
        'A ponte com o WhatsApp também identifica a conversa pelo nome: usa a raiz de oito dígitos do CNPJ no padrão Razão Social - raiz - UF - responsável e, fora dele, pesquisa pela primeira palavra.',
        'A busca por nome reutiliza o Módulo 24; a captura continua limitada ao cabeçalho, não lê mensagens nem aceita o fallback de nome em grupos reconhecidos.'
      ],
    },
    {
      versao: '1.118.0', data: '28/10/2026',
      mudancas: [
        'A Busca Rápida corrige celulares com e sem o nono dígito, preserva a busca textual para números ambíguos e permite continuar a pesquisa nos responsáveis financeiros após mostrar correspondências do cadastro.',
        'Leituras transitórias dos responsáveis podem ser repetidas uma vez; buscas antigas são canceladas ao alterar o termo e o timeout tem mensagem específica.',
        'A ponte com WhatsApp recusa cabeçalhos reconhecidos como conversas em grupo. O instalador principal e a ponte recebem versões novas para que o Tampermonkey possa detectar as atualizações.'
      ],
    },
    {
      versao: '1.117.0', data: '27/10/2026',
      mudancas: [
        'A Busca Rápida (Alt+B) pesquisa telefones tanto nos campos do cadastro quanto no celular do responsável financeiro, reutilizando a leitura de ficha do Módulo 29.',
        'A busca por celular consulta até quatro fichas em paralelo, informa falhas e não abre automaticamente um único resultado quando a leitura ficou incompleta.',
        'Inclui script opcional de ponte com o WhatsApp Web: por clique explícito, transfere o telefone visível da conversa atual para o CRM sem enviar o número em URL nem ler o histórico de mensagens. A ponte precisa ser instalada separadamente.'
      ],
    },
    {
      versao: '1.116.0', data: '27/10/2026',
      mudancas: [
        'A Busca Rápida (Alt+B) aceita número de celular com DDD, com ou sem pontuação e código do Brasil, e abre o cadastro correspondente.',
        'Quando há mais de um cliente com o mesmo celular, mostra uma lista para escolher. A consulta usa os registros disponíveis no CRM e mantém os demais filtros; se a consulta falhar, conserva o fallback para a busca nativa.',
      ],
    },
    {
      versao: '1.115.0', data: '27/10/2026',
      mudancas: [
        'Inclui o Guia de Implementações pelo atalho Shift+Alt+I, com explicações dos recursos atuais agrupadas por função.',
        'O guia tem busca e uma aba de histórico que reutiliza as entradas de versão já registradas neste log, sem manter uma segunda cópia do histórico.',
      ],
    },
    {
      versao: '1.114.0', data: '27/10/2026',
      mudancas: [
        'A geração do relatório tenta duas origens para a mesma versão segura do renderizador; se ambas falharem, avisa claramente em vez de produzir uma imagem com a formatação antiga do CRM.',
        'Alt+A só avança quando a geração confirma sucesso. Se o relatório falhar ou expirar, interrompe o atendimento antes de preparar uma cobrança incompleta.',
        'A espera pelas abas das outras razões ocorre em paralelo, com teto total de 30 segundos para a etapa do grupo; capturas ocultas não esperam pelo foco. A geração continua sequencial para proteger a área de transferência.',
      ],
    },
    {
      versao: '1.113.0', data: '26/10/2026',
      mudancas: [
        'A Checagem de Retornos agora abre pelo atalho Shift+Alt+R, sem botão flutuante, e possui Iniciar checagem, pausa e setas para navegar entre clientes.',
        'O fluxo navega automaticamente entre clientes e abre link direto do WhatsApp usando primeiro o celular do responsável financeiro; o celular do cliente é fallback. Há link manual se o navegador bloquear a abertura.',
        'Novo contato no mesmo dia reabre a checagem. A confirmação usa os IDs dos botões nativos do CRM, sem depender do texto exibido; gravações incertas nunca são repetidas automaticamente.',
      ],
    },
    {
      versao: '1.112.0', data: '26/10/2026',
      mudancas: [
        'Inclui uma fila local de Checagem de Retornos baseada nos contatos de WhatsApp de hoje, ordenada pelo horário e independente da régua de prioridade.',
        'Retornou e Sem retorno usam o formulário nativo do CRM. O cliente só sai da fila após confirmação de um novo item na aba Contatos; Não foi possível verificar não grava no CRM.',
        'Falhas de confirmação permanecem na fila e não são repetidas automaticamente. A checagem não altera o fluxo normal do Alt+S, as prioridades nem os contadores.',
      ],
    },
    {
      versao: '1.111.0', data: '23/10/2026',
      mudancas: [
        'Alt+S usa atraso real, prioridade da régua v7 apenas com cache de hoje para o cliente, e saldo vencido apenas com saldos legíveis. O atraso é omitido quando um vencimento é ilegível ou o título mais antigo é NÃO COBRAR/CARTEIRA.',
        'O resumo tem limite de 250 caracteres; trechos opcionais são removidos sem truncar valores. O envio ao WhatsApp e a prevenção de registro duplicado permanecem iguais.',
      ],
    },
    {
      versao: '1.110.0', data: '23/10/2026',
      mudancas: [
        'Une Registro Rápido e Frases Fixadas no mesmo formulário: os atalhos passam a aparecer como chips compactos entre o resultado e a observação.',
        'Clicar numa frase fixada insere somente o texto na observação, preserva o resultado selecionado e não registra automaticamente. O botão Registrar contato continua explícito.',
        'Em telas largas, a coluna de registro fica limitada a aproximadamente 380 px e as informações de contato recebem o espaço restante; em telas menores, as áreas se empilham sem rolagem horizontal.',
      ],
    },
    {
      versao: '1.109.2', data: '23/10/2026',
      mudancas: [
        'O cartão Informações de Contato passa a usar a área principal mensurável mesmo quando está dentro de uma coluna estreita; preserva 24 px de margem e não usa 100vw nem transform.',
        'O ajuste é recalculado ao redimensionar a janela ou alternar estados de navegação. Foram adicionados testes de regressão no DOM simulado e no Chromium com sidebar aberta/fechada.',
      ],
    },
    {
      versao: '1.109.0', data: '23/10/2026',
      mudancas: [
        'O checkup reconhece nomes fora do padrão, evita oferecer CSV de padronização quando já há contato padronizado e avisa quando o CSV guardado é antigo. Celular inválido sem nome não gera contato ausente; com nome, é exibido para referência, mas não entra no CSV.',
        'A sincronização direta mostra uma amostra antes/depois, gera backup JSON antes de gravar e permite desfazer enquanto o ETag não mudar. Retentativas e timeouts protegem as chamadas Google; conflitos e falhas de autorização interrompem gravações com segurança.',
      ],
    },
    {
      versao: '1.108.0', data: '22/10/2026',
      mudancas: [
        'Acrescenta sincronização direta com Google Contacts por OAuth: consulta os contatos atuais e prepara uma prévia de correções de nome e celular a partir do responsável financeiro do CRM.',
        'Só grava os campos selecionados após confirmação explícita; preserva outros telefones e bloqueia contatos ambíguos ou alterados desde a leitura. Exige configurar um OAuth Client ID e habilitar a People API.',
      ],
    },
    {
      versao: '1.107.0', data: '22/10/2026',
      mudancas: [
        'O checkup dos Contatos do Google agora confere todos os clientes da lista, aponta quem não tem contato e permite baixar um CSV de novos contatos com os dados disponíveis do responsável no CRM. Diferenças e falhas de leitura aparecem separadas.',
        'O aviso automático "Contato do Google Contatos para este cliente" foi removido da página do cliente. A importação e o checkup na lista continuam disponíveis.',
      ],
    },
    {
      versao: '1.106.6', data: '22/10/2026',
      mudancas: [
        'Remove da razão social o CNPJ completo e sufixos societários finais como LTDA, ME, EPP e S/A; mantém a raiz nos oito primeiros dígitos, sem pontuação.',
      ],
    },
    {
      versao: '1.106.1', data: '22/10/2026',
      mudancas: [
        'Mantém visível o botão de cópia do nome padronizado e exibe o campo no perfil mesmo quando o identificador do responsável financeiro não está presente.',
      ],
    },
    {
      versao: '1.106.0', data: '22/10/2026',
      mudancas: [
        'Inclui no perfil do cliente um nome padronizado para cadastro no WhatsApp e no Google Contacts, com botão para copiar.',
      ],
    },
    {
      versao: '1.105.2', data: '22/10/2026',
      mudancas: [
        'No registro rápido do perfil, o resultado do contato começa selecionado em Registro, acompanhando a opção nativa do CRM.',
      ],
    },
    {
      versao: '1.105.1', data: '22/10/2026',
      mudancas: [
        'Corrige uma repetição de mutações no cartão do cliente: o observador agora reconhece o botão Retorno mesmo dentro do formulário e deixa de movê-lo continuamente.',
      ],
    },
    {
      versao: '1.105.0', data: '22/10/2026',
      mudancas: [
        'Reorganiza o cartão do cliente conforme a referência: identificação e indicadores financeiros acima; contato e registro rápido lado a lado abaixo. As frases fixadas agora preenchem o formulário sem registrar; o envio ocorre somente ao clicar em Registrar contato. O menu, a fila e as abas permanecem como estavam.',
      ],
    },
    {
      versao: '1.104.0', data: '22/10/2026',
      mudancas: [
        'Inclui registro rápido no perfil do cliente: escolha o resultado do contato no CRM, digite a frase da observação e registre pelo botão nativo. O formulário fica à esquerda das frases fixadas, centralizado verticalmente na área.',
      ],
    },
    {
      versao: '1.103.5', data: '21/10/2026',
      mudancas: [
        'Corrige a largura do cartão Informações de Contato: preenche 100% da área interna disponível, remove o limite de 1180 px e o deslocamento em relação à janela. A organização e o visual interno permanecem iguais.',
      ],
    },
    {
      versao: '1.103.4', data: '21/10/2026',
      mudancas: [
        'Corrige a proporção do cartão Informações de Contato: usa a largura disponível da tela até 1180 px e centraliza a caixa independentemente do limite estreito do contêiner anterior, preservando o espaçamento em telas menores.',
      ],
    },
    {
      versao: '1.103.3', data: '21/10/2026',
      mudancas: [
        'Aplica o design de Informações de Contato: cartão branco centralizado com borda leve, título discreto, Responsável financeiro e Alerta à esquerda, Retorno e frases fixadas à direita e dados do cliente em grade. Inclui ações de copiar, abrir WhatsApp no celular e cadastrar campos ausentes.',
      ],
    },
    {
      versao: '1.103.2', data: '21/10/2026',
      mudancas: [
        'Refina o visual das frases fixadas no perfil: cartões brancos mais compactos, alfinete discreto, contador integrado ao cabeçalho e paginação menor na mesma linha. Textos longos ficam truncados sem esticar a área; a grade usa menos espaço entre colunas e itens.',
      ],
    },
    {
      versao: '1.103.1', data: '21/10/2026',
      mudancas: [
        'Corrige o layout dos botões no perfil: a grade de Responsável financeiro, Alerta, Retorno e frases fixadas passa a ocupar uma linha própria abaixo do cabeçalho Informações de Contato, sem ser comprimida ao lado do título do CRM.',
      ],
    },
    {
      versao: '1.103.0', data: '21/10/2026',
      mudancas: [
        'Organiza os botões do perfil no padrão visual do CRM: Responsável financeiro e Alerta à esquerda; Retorno à direita.',
        'Permite fixar frases reutilizáveis com o ícone de alfinete para aparecerem abaixo de Retorno no perfil. São exibidas até cinco por página, com setas de navegação quando houver mais.',
      ],
    },
    {
      versao: '1.102.1', data: '21/10/2026',
      mudancas: [
        'Corrige a posição do botão Retorno: agora aparece abaixo de Alerta no perfil do cliente, em vez de dentro do modal Registrar Contato. O botão tem estilo próprio para continuar visível no CRM.',
      ],
    },
    {
      versao: '1.102.0', data: '21/10/2026',
      mudancas: [
        'Novo módulo Retorno: cria e edita várias frases reutilizáveis com um resultado nativo do CRM; ao aplicar uma frase, seleciona o resultado, preenche a observação e aciona Salvar Contato pelo próprio CRM.',
      ],
    },
    {
      versao: '1.101.5', data: '21/10/2026',
      mudancas: [
        'Registrar e Enviar (Alt+S ou botão): se já existe qualquer contato registrado hoje na aba Contatos, não cria outro registro; abre o WhatsApp com a mensagem escolhida. Se o WhatsApp não abrir nesse caso, avisa para enviar manualmente e permite tentar de novo sem duplicar o contato. Contatos de dias anteriores não bloqueiam um novo registro.',
      ],
    },
    {
      versao: '1.101.4', data: '09/10/2026',
      mudancas: [
        'Registrar e Enviar (Alt+S ou botão): se der erro DEPOIS de o contato já ter sido registrado no CRM (por exemplo, a página falhar ao abrir o WhatsApp), o botão agora fica travado e o aviso diz que o contato FOI registrado e para não clicar de novo. Antes o botão voltava a ficar disponível e um segundo clique registrava o mesmo contato em dobro.',
      ],
    },
    {
      versao: '1.101.3', data: '09/10/2026',
      mudancas: [
        'Alt+N (promessa rápida): com o diálogo aberto, os outros atalhos Alt+letra não agem mais por trás dele. Antes, um Alt+S apertado ali clicava em "Registrar e Enviar" por baixo do diálogo. Só o Alt+N, que fecha, continua valendo.',
        'Acordos: se a aba Negociações trouxer um acordo com situação que o script não conhece (diferente de ativa, concluída, inadimplente, proposta enviada e cancelada), aparece o aviso "Acordo com situação que não conheço... confira a aba Negociações antes de cobrar", e o Alt+A pergunta se segue. Antes esse acordo era ignorado sem avisar. Quem é cobrado não muda.',
      ],
    },
    {
      versao: '1.101.2', data: '09/10/2026',
      mudancas: [
        'Alertas gerais: ao excluir um dos alertas de hoje, o aviso da lista de clientes é refeito na hora. Antes ele continuava mostrando o alerta que você tinha acabado de excluir (e a contagem velha).',
        'Bastidores: o painel de configurações (Alt+O) não deixa mais um painel sobrando na tela se for aberto duas vezes seguidas por código.',
      ],
    },
    {
      versao: '1.101.1', data: '09/10/2026',
      mudancas: [
        'Bastidores (nada muda na tela): a trava que impede dado de cliente de ir para o repositório público ficou mais rígida. Telefone real com "0000" no meio e e-mail com domínio começando em número deixavam de ser barrados.',
        'Bastidores: o aviso de "nada a publicar" agora aparece quando o espelho público roda sem saber qual commit publicar, e o gerador do golden das mensagens recusa argumento inválido antes de gravar qualquer coisa.',
      ],
    },
    {
      versao: '1.101.0', data: '09/10/2026',
      mudancas: [
        'Alt+I (fila de atendimento original, por dias de atraso) foi excluído: a tecla não faz mais nada e saiu da ajuda (Alt+H). A fila de hoje começa só pelo Alt+U. O "Continuar fila anterior", o painel Voltar/Próximo e o Alt+P/Alt+V seguem como estavam.',
        'Grupo econômico: se a tabela "Clientes do grupo" não carregar em 2,5 s, aparece um aviso ("Não consegui ler o grupo a tempo...") em vez de o script concluir calado que não há outra razão com vencido.',
        'Console (só números): ao calcular o contexto do cliente, o Módulo 6 registra quantas linhas a tabela de títulos tinha e quantos títulos a página declara, para conferir se o cálculo roda antes de a tabela estar montada.',
      ],
    },
    {
      versao: '1.100.1', data: '09/10/2026',
      mudancas: [
        'Alt+U: o cliente cujo acordo tem parcela atrasada voltou para a faixa "Promessa não cumprida" (a 7). Na renumeração da régua ele tinha caído sem querer em "Dia da promessa de pagamento" (a 6).',
        'Alt+U: cliente acima de 19 dias sem nenhum título em cobrança (por exemplo, tudo "fora do relatório") sai como excluído por dias, e não mais como "erro/timeout" no resumo.',
        'Detecção de pagamento (baixa de título): se a tabela de títulos ainda está sendo montada quando a página carrega, o retrato dos títulos do cliente não é mais apagado, e nenhum título é dado como pago por engano.',
      ],
    },
    {
      versao: '1.100.0', data: '09/10/2026',
      mudancas: [
        'Alt+N (promessa rápida): título que JÁ está em cartório deixa de ser recusado, já que o cliente só-cartório agora é cobrado. A recusa continua só para o título que ainda não está em cartório mas já estará na data escolhida (aviso vermelho com a data máxima).',
      ],
    },
    {
      versao: '1.99.0', data: '09/10/2026',
      mudancas: [
        'Aviso "Não cobrar este cliente": agora acompanha a tabela. Se as linhas chegam depois da página ou mudam sem recarregar, o aviso aparece, troca de título ou sai sozinho. Título "NÃO COBRAR"/"CARTEIRA" com vencimento ilegível também dispara o aviso.',
        'Registrar e Enviar: o telefone enviado ao WhatsApp (app e web) leva só dígitos; "+", espaço, parênteses e traço não quebram mais o endereço.',
        'Contatos do Google: tratamentos antes do nome (Sr., Sra., Dr., Dra., Dona, Prof.) são ignorados: "Sr. João" vira "João".',
        'Carteira: sem IndexedDB no navegador, um aviso diário diz na hora que a fotografia vale só nesta aba. O texto livre "próxima tarefa" deixa de ser gravado nas novas fotografias.',
      ],
    },
    {
      versao: '1.98.0', data: '09/10/2026',
      mudancas: [
        'Alt+S: o bloqueio de "não cobrar" agora vale também no Alt+S comum. Antes só barrava quando "Números diferentes" estava ligado; um cliente com "Não cobrar" no Alerta (ou com todos os títulos "fora do relatório") recebia o envio normalmente. Agora aparece "Envio bloqueado: ..." e nada é enviado.',
        'Alt+S: se a leitura de um acordo falhou e você não passou pelo Alt+A (que pergunta se quer seguir), o Alt+S não envia mais; avisa para apertar o Alt+A ou recarregar.',
        'Alt+A: a outra razão do grupo que está com "Não cobrar" no Alerta não ganha mais relatório em aba de fundo.',
        'Alerta do cliente: o "Não cobrar" passa a valer para o mesmo CNPJ escrito com ou sem pontos e traços (antes dependia de a lista e a página escreverem igual).',
      ],
    },
    {
      versao: '1.97.0', data: '09/10/2026',
      mudancas: [
        'Alt+U: o teto de 19 dias de atraso deixou de cortar o cliente de cartório. Cliente do fluxo Cartório com todos os títulos vencidos em cartório entra na fila (faixa 16, por último) mesmo com mais de 19 dias. O teto continua valendo para o fluxo de negativação (SCPC) e para quem tem algum título fora do cartório; Cluster Novo continua isento. Efeito: o Alt+U passa a visitar também os clientes acima de 19 dias para saber o fluxo, então a primeira montagem do dia demora mais.',
      ],
    },
    {
      versao: '1.96.0', data: '09/10/2026',
      mudancas: [
        'Cliente com TODOS os títulos vencidos em cartório deixou de ser "não cobrar": não aparece mais o banner vermelho "Não cobrar este cliente", e o Alt+A, o Alt+S e o registro funcionam normalmente para ele. Quem tem título em NÃO COBRAR / CARTEIRA, ou "Não cobrar" marcado no Alerta, continua bloqueado como antes.',
        'Alt+U: faixa nova, a 16, "Todos os títulos em cartório", por último na fila (depois de "Demais dias"), com cor própria. Só cai nela quem nenhuma faixa de cima pegou: Cluster Novo, sem contato, promessa etc. continuam na frente. A numeração das faixas de 1 a 15 não mudou.',
      ],
    },
    {
      versao: '1.95.1', data: '08/10/2026',
      mudancas: [
        'Corrigir CSV e baixar (Alt+J): o corretor não reescreve mais um contato quando isso perderia texto. Uma razão social com mais de 120 letras (o Alt+J guarda só as 120 primeiras) agora fica de fora e entra em "sem como corrigir", em vez de ir cortada para o arquivo que você importa no Google. O mesmo vale para "SP GP 3 Maria", em que sem hífen não dá para saber onde o grupo termina: fica para você corrigir à mão.',
        'Corrigir CSV e baixar (Alt+J): o contato que o Alt+J já lê pelo File As ou pela Organization Name passa a contar em "já estavam no padrão" (antes entrava em "sem como corrigir"). Um defeito interno do corretor passa a aparecer no console do navegador (só o tipo e a mensagem do erro).',
      ],
    },
    {
      versao: '1.95.0', data: '08/10/2026',
      mudancas: [
        'Contatos do Google (Alt+J): novo botão "Corrigir CSV e baixar". Você escolhe o CSV exportado do Google e ele baixa um CSV SÓ com os contatos que o Alt+J consegue arrumar (por exemplo "RAZÃO - 12345678 - SP Maria" ou "RAZÃO - 12345678-SP-Maria"), com o nome inteiro no padrão "RAZÃO - RAIZ - UF - nome" na coluna First Name; as outras colunas não mudam. Contato que já está no padrão, contato sem UF e contato de pessoa não entram no arquivo. O arquivo é lido e baixado no seu navegador, nada é enviado. Antes de importar o arquivo no Google, teste com 2 contatos para ver se ele duplica ou atualiza.',
        'Contatos do Google (Alt+J): o resumo da importação explica os contatos "sem o nome do responsável" (o Google não tem nome depois da UF) e a linha do padrão diz que também vale só "RAZÃO - RAIZ", sem a UF.',
      ],
    },
    {
      versao: '1.94.0', data: '08/10/2026',
      mudancas: [
        'Contatos do Google (Alt+J): o contato que traz só a razão e a raiz do CNPJ, sem a UF ("RAZÃO - 12345678"), agora é reconhecido e liga ao cliente pela raiz; o cartão do aviso mostra o contato sem a linha de UF. Vale só quando a raiz é o ÚLTIMO trecho e há uma razão antes: um número de 8 dígitos sozinho, ou uma raiz seguida de algo que não é UF ("12345678 - XX - Maria"), continua fora do padrão. Para valer nos contatos já guardados, importe o CSV de novo no Alt+J.',
      ],
    },
    {
      versao: '1.93.0', data: '08/10/2026',
      mudancas: [
        'Contatos do Google (Alt+J): o nome do contato passa a ser entendido também quando o padrão vem com um detalhe fora do lugar. "RAZÃO - 12345678 - SP Maria" (nome colado na UF só por espaço), "RAZÃO - 12345678-SP" e "RAZÃO - 12345678-SP-Maria" (hífen sem espaços) agora são reconhecidos, em vez de caírem em "fora do padrão". Continua valendo: a raiz tem 8 caracteres, a UF é uma sigla de verdade em MAIÚSCULAS e vem logo depois da raiz. Para valer nos contatos já guardados, importe o CSV de novo no Alt+J.',
      ],
    },
    {
      versao: '1.92.0', data: '08/10/2026',
      mudancas: [
        'Limpeza pedida por você: saíram os atalhos Alt+F (selecionar a 1ª frase padrão), Alt+G (abrir em abas as outras razões do grupo), Alt+K (console de diagnóstico) e Alt+T (copiar títulos um por um, com o Shift+Alt+T). O Alt+A segue gerando o relatório das outras razões do grupo.',
        'Os comandos de diagnóstico do ritmo do operador continuam no console do navegador (window.__diag.qualidade(), .ritmo() e .filaDefasada()); só o painel do Alt+K, que tinha botões para eles, saiu.',
      ],
    },
    {
      versao: '1.91.0', data: '08/10/2026',
      mudancas: [
        'Lista de clientes: o botão "▶ Iniciar Fila de Atendimento" saiu da barra. A fila de atendimento original continua no atalho Alt+I (e a fila por prioridade no Alt+U); o botão "Continuar fila anterior" segue onde estava.',
      ],
    },
    {
      versao: '1.90.0', data: '08/10/2026',
      mudancas: [
        'Contatos do Google (Alt+J e botão da lista): o nome do responsável passa a ser só o PRIMEIRO NOME do contato. "ANA PAULA SOUZA" vira "Ana" ao preencher o CRM; palavra toda em maiúsculas ou minúsculas ganha só a inicial maiúscula. Números, parênteses e separadores (/ , & ;) antes do nome são ignorados.',
        'A comparação com o CRM usa o primeiro nome (sem acento nem maiúscula): "Ana" e "Ana Paula" são o mesmo responsável, então deixam de aparecer como diferença. Contatos importados antes desta versão já valem assim, sem importar de novo.',
      ],
    },
    {
      versao: '1.89.0', data: '08/10/2026',
      mudancas: [
        'Alt+X: botão "Limites…" ao lado de "+ Nova situação". Você escolhe o máximo de situações (de 5 a 200) e o máximo de caracteres no nome de uma situação (de 10 a 200). Vale na hora, sem Publicar, e nenhuma mensagem muda.',
        'Os limites nunca ficam abaixo do que já está em uso (rascunho ou publicado): a tela diz até onde dá para baixar. "Voltar ao padrão" restaura 20 situações e 60 caracteres.',
      ],
    },
    {
      versao: '1.88.0', data: '08/10/2026',
      mudancas: [
        'Alt+A, Celular: o nome do cliente aparece no cabeçalho (quando todos os títulos são da mesma razão social, e então some das linhas). Os cards ficam com fundo neutro: a cor está na barra e no selo, que sai cheio em último dia, cartório e SCPC.',
        'Alt+A, Celular: a imagem ficou mais estreita (360px) e nenhum texto fica abaixo de 12px, para ler melhor no WhatsApp. A legenda do fim saiu, porque cada selo já diz a situação.',
        'Alt+A, Celular: a ordem muda. Fora do SCPC: último dia, em atraso, em cartório (mais dias primeiro em cada grupo). Cliente SCPC: só os dias de atraso, do maior para o menor. O Desktop continua na ordem da tabela.',
        'O seletor virou um botão só, "Formato: Celular ⇄", que alterna. O botão passa a dizer o formato do próximo relatório ("Gerar Relatório · Celular"). Desktop: nada mudou.',
      ],
    },
    {
      versao: '1.87.0', data: '08/10/2026',
      mudancas: [
        'Alt+A: ao lado do botão "Gerar Relatório" agora você escolhe o Formato, Celular ou Desktop. A escolha fica salva neste navegador e só vale na próxima geração (trocar não gera nada).',
        'Celular: imagem vertical própria. Até 5 títulos saem em cards (título, saldo e dias de atraso em destaque); com 6 ou mais, em lista compacta, com a razão social na terceira linha. O total fica no topo.',
        'Desktop: o relatório continua exatamente como era. Nenhuma regra de cobrança mudou.',
      ],
    },
    {
      versao: '1.86.0', data: '07/10/2026',
      mudancas: [
        'Alt+X: agora você organiza as situações (os grupos da lista). "+ Nova situação" cria uma vazia; "Renomear", "↑" e "↓" mudam o nome e a ordem de qualquer uma, inclusive das 5 de sempre.',
        'Alt+X: cada texto ganhou "Mover para", para trocá-lo de situação. "Restaurar o padrão" também devolve o texto à situação de origem.',
        'Só situação criada por você e vazia pode ser apagada (com confirmação). As 5 de sempre não se apagam. Vale só depois de publicar, e a versão anterior volta pelo Histórico.',
        'É só organização da tela: nenhuma mensagem do Alt+A muda. O Publicar mostra a organização à parte dos textos que mudam.',
      ],
    },
    {
      versao: '1.85.0', data: '06/10/2026',
      mudancas: [
        'Alt+X: cada texto ganhou o interruptor "Usar este trecho na mensagem". Desativado, a mensagem do Alt+A sai sem aquele trecho (vale só depois de publicar; "Reativar" volta). Nas perguntas finais pede confirmação, porque sem elas a mensagem sai sem pergunta.',
        'Alt+X: novo botão "Renomear" em cada texto, para mudar o nome e a nota (a nota não muda quando a frase vale; é só um lembrete seu). "Restaurar o padrão" também reativa o trecho e devolve o nome e a nota originais.',
        'Pedaços de uma frase maior (a saudação, "ontem", o destino do encaminhamento e as cores da legenda) só podem ser renomeados: vazios, a frase em volta sairia quebrada.',
        'A prévia avisa nas situações em que o trecho desativado faz diferença, e a tela Publicar conta quantos trechos ficam desativados (é só um lembrete: não impede de publicar).',
        'Correção: com a pergunta final, a apresentação ou uma frase do acordo desativadas, a mensagem não sai mais com espaço sobrando nem balão vazio.',
      ],
    },
    {
      versao: '1.84.0', data: '06/10/2026',
      mudancas: [
        'Alt+X: novo botão "Editar por texto" em cada texto. Junta todas as frases numa caixa só, uma por linha (linha vazia é ignorada, e a partir da 13ª frase as linhas são cortadas com aviso). "Voltar para as caixas" devolve as caixas de sempre.',
        'A prévia ganhou a opção "Pior caso (frase mais longa)" no seletor: cada texto usa a sua frase mais longa, para você ver o maior tamanho que um cliente pode receber.',
        'A tela Publicar agora mede o tamanho (5 balões, 320 por balão, 600 no total, 750 com acordo) nesse pior caso. É só um lembrete: nunca impede de publicar.',
      ],
    },
    {
      versao: '1.83.0', data: '06/10/2026',
      mudancas: [
        'Alt+X: todo texto agora aceita até 12 frases, não só as perguntas finais. Em "Editar", qualquer texto mostra "Adicionar variante" e "Remover". Com mais de uma frase, o Alt+A escolhe por cliente e dia (o mesmo cliente recebe a mesma frase no dia; clientes diferentes recebem frases diferentes). Com uma frase só, a mensagem é a mesma de antes.',
      ],
    },
    {
      versao: '1.82.0', data: '06/10/2026',
      mudancas: [
        'Alt+X agora publica: na prévia, o botão "Publicar…" abre uma tela com o que muda ("Em uso" e "Novo"), os erros que impedem a publicação, os avisos de tamanho (que não impedem) e uma nota opcional. Depois de publicado, o texto passa a valer no Alt+A, neste navegador.',
        'Novo botão "Histórico": lista as últimas 20 publicações, mostra o que cada uma mudou e deixa voltar a uma versão (isso cria uma publicação nova; nada é apagado). "Restaurar o padrão", em cada texto, põe o texto padrão como rascunho: você ainda precisa publicar.',
        'Com acordo, a mensagem pode ter até 750 caracteres: de 601 a 750 é só aviso. O backup (exportar e importar) vem na próxima versão.',
      ],
    },
    {
      versao: '1.81.0', data: '06/10/2026',
      mudancas: [
        'Alt+X agora tem o botão "Ver prévia": mostra a mensagem COMPLETA que o Alt+A montaria com os seus rascunhos, balão por balão, em situações inventadas (atraso comum, último dia, cartório, SCPC, promessa, acordo, primeiro contato...). Compara "Antes (em uso)" com "Depois (rascunho)" e mostra só as situações que o seu rascunho muda; "Ver todas as situações" mostra todas, cada uma com o grupo ao lado do título.',
        'O balão novo (azul) e o que saiu (vermelho) ficam em destaque. Cada lado mostra quantos balões, quantos caracteres e o tamanho do maior balão. Se a mensagem passa de 5 balões, de 320 caracteres num balão ou de 600 no total, aparece o aviso (nos casos com acordo, passar de 600 é só aviso). O seletor "Variante da frase" compara a mesma variante em todos os textos com sorteio de frases.',
        'Nada muda no Alt+A: a prévia só lê, não grava nada e não usa dados de cliente. Publicar, o histórico e o backup vêm nas próximas versões.',
      ],
    },
    {
      versao: '1.80.1', data: '05/10/2026',
      mudancas: [
        'Ajustes internos na biblioteca de situações de exemplo que a prévia da mensagem vai usar (ainda sem tela): os casos de tamanho máximo agora são os piores de verdade, medidos em mais de 100 mil combinações. Nada muda no Alt+A.',
      ],
    },
    {
      versao: '1.80.0', data: '05/10/2026',
      mudancas: [
        'Alt+X agora permite EDITAR os textos da mensagem do Alt+A, como rascunho. Em cada texto, o botão "Editar" abre uma caixa por variante (nos textos com sorteio de frases, dá para adicionar e remover variantes), com botões para inserir as variáveis permitidas ({{nome}}, {{titulos}}...) no ponto onde está o cursor.',
        'Enquanto você digita, a janela mostra os problemas ao lado: erros em vermelho (texto vazio, variável que não vale naquele texto, pergunta que falta, frase proibida, endereço de internet ou e-mail) e avisos em âmbar. O rascunho é guardado sozinho, mesmo incompleto, e a forma ganha o selo "rascunho". "Descartar rascunho" volta ao texto em uso.',
        'Nada muda no Alt+A: o rascunho fica só neste navegador e não é usado nas mensagens. Publicar, a prévia da mensagem completa e o backup vêm nas próximas versões.',
      ],
    },
    {
      versao: '1.79.0', data: '05/10/2026',
      mudancas: [
        'Novo atalho Alt+X: abre "Mensagens do Alt+A", uma janela no centro da tela com todos os textos que o Alt+A usa para montar a mensagem, separados em 5 grupos (perguntas finais, linhas fixas, contexto da conversa, situação dos títulos, acordo e legenda do relatório). Cada texto mostra quando ele aparece e o que está sendo usado agora.',
        'Se um texto foi alterado no catálogo, ele aparece com o selo "editado" e o texto padrão ao lado; os demais aparecem com o selo "padrão". Há um campo de busca que procura no título e no texto, sem diferenciar acento nem maiúscula. Esc, Fechar, o X ou um clique fora fecham a janela, e Alt+X de novo também.',
        'Por enquanto a janela é só para ler: nada é gravado e o Alt+A monta a mensagem exatamente como antes. A edição, com rascunho, prévia e publicar, vem nas próximas versões.',
      ],
    },
    {
      versao: '1.78.0', data: '05/10/2026',
      mudancas: [
        'Interno, sem mudança nas mensagens: os textos do Alt+A (saudação, perguntas finais, linhas de situação, acordo e legenda do relatório) saíram do código e agora ficam num catálogo (novo Módulo 30), com o texto de sempre como padrão. Conferido em mais de 22 mil situações diferentes: a mensagem sai idêntica à da versão anterior.',
        'Prepara a próxima etapa: editar os textos pelo próprio CRM, com rascunho, prévia e histórico. Nesta versão nada muda para quem usa. Se um dia o catálogo salvo estiver ilegível ou algum texto dele for inválido, o Alt+A usa o texto padrão e avisa na tela.',
      ],
    },
    {
      versao: '1.77.0', data: '05/10/2026',
      mudancas: [
        'Novo no Alt+A: a saudação agora usa o primeiro nome do Responsável financeiro do cliente, quando ele está cadastrado e parece nome de pessoa. Exemplo: "Bom dia, Maria, tudo bem?" (e "Boa tarde" / "Boa noite" no horário certo). O relatório e o resto da mensagem não mudam. Só vale o primeiro nome: "Maria Silva", "MARIA SILVA" e "maria silva" viram "Maria".',
        'Sem nome cadastrado, ou com um texto que não serve (cargo ou setor como "Financeiro", dois nomes, título como "Dona" ou "Dr.", número, o próprio nome da empresa), a saudação é a de sempre, sem aviso e sem atraso. O primeiro contato (cliente sem nenhum contato registrado) continua SEM nome, porque ali o Alt+A ainda pergunta quem é o responsável. Com "Números diferentes" ativo para o cliente a saudação também sai sem nome, porque aquela mesma mensagem é enviada para outros números do grupo, que podem ser outras pessoas.',
      ],
    },
    {
      versao: '1.76.0', data: '05/10/2026',
      mudancas: [
        'Novo na lista "Contatos do Google": os botões que mexem no NOME ("Adicionar nome", "Trocar nome", "Adicionar ambos" e "Trocar ambos") agora abrem um campo na própria linha, com o nome do Google já preenchido, para você alterar antes de gravar. Uma linha embaixo mostra o que vai para o CRM ("nome ... → ..."), e "Gravar" (ou Enter) grava; "Cancelar" (ou Esc) fecha sem gravar. O "Gravar" já é a confirmação do "Trocar": não precisa mais do segundo clique.',
        'O nome que você escreve vale só para aquela gravação: o contato do Google e o que foi importado não mudam. Nome vazio não grava, o limite é de 150 caracteres (o do CRM), e se o nome digitado já é o que o CRM tem, o botão avisa que não há o que gravar. Se a gravação falhar, o texto que você digitou fica para a próxima tentativa.',
        'Sem mudança: "Adicionar número" e "Trocar número" continuam como eram (o "Trocar número" ainda pede o segundo clique), e continuam valendo as proteções de reler o CRM antes de gravar, conferir depois e o "Desfazer".',
      ],
    },
    {
      versao: '1.75.2', data: '02/10/2026',
      mudancas: [
        'Corrigido nos botões da lista "Contatos do Google": se você fecha o painel e abre de novo enquanto uma gravação está em andamento, o resultado ("Gravado..." ou "abra o cliente e confira") agora aparece num aviso, em vez de se perder no painel antigo.',
        'Corrigido: o relógio de uma confirmação antiga não derruba mais uma confirmação nova (antes, depois de uma gravação recusada, uma segunda confirmação podia sumir antes do tempo), e o "Desfazer" agora cancela a confirmação armada em outra linha, que mostraria um "de → para" defasado.',
        'Textos: quando a resposta do CRM não é JSON (login, erro 502...) o aviso agora diz "o CRM não respondeu como esperado (sessão expirada ou CRM instável)", sem afirmar que a sessão expirou; a frase "A página mostra..." sai com a maiúscula certa; e, se o valor novo só difere do antigo em maiúsculas, acento ou formato, o SmartTable diz que não dá para saber se gravou, em vez de afirmar.',
      ],
    },
    {
      versao: '1.75.1', data: '02/10/2026',
      mudancas: [
        'Corrigido nos botões da lista "Contatos do Google": com mais de um celular no contato, o "Confirmar" agora grava o MESMO número que a confirmação mostrou (antes a lista era redesenhada e o seletor voltava ao primeiro número). Mudar o número depois de armar a confirmação cancela a confirmação.',
        'Corrigido: a confirmação agora vale para cada contato, não para o cliente inteiro. Se a mesma empresa tem dois contatos, clicar no segundo não grava direto com a confirmação do primeiro. A confirmação "celular sob outro nome" agora mostra também o celular antigo que será trocado, e qualquer outro clique cancela a confirmação armada (sem deixar o texto "clique de novo" sobrando).',
        'Corrigido: se a resposta do CRM ao gravar falhar (rede cortada, sem resposta em 30 segundos, sessão expirada), o SmartTable não diz mais "nada foi alterado": ele lê a página de novo e informa o que de fato ficou (gravou, não gravou, ou "abra o cliente e confira"). Fechar o painel no meio de uma gravação não corta mais a conferência: o resultado aparece num aviso. A conferência também tolera o CRM normalizar o nome (maiúsculas) ou guardar o celular só com dígitos.',
      ],
    },
    {
      versao: '1.75.0', data: '02/10/2026',
      mudancas: [
        'Novo na lista "Contatos do Google": botões "Adicionar nome", "Adicionar número" e "Adicionar ambos" em cada linha. Eles gravam o responsável financeiro direto no CRM, sem abrir o cliente, um cliente por vez. Onde o campo do CRM já tem outro valor o botão diz "Trocar" e pede um segundo clique, mostrando de → para (a confirmação some sozinha em 6 segundos).',
        'Proteções: antes de gravar o SmartTable lê a página do cliente de novo e RECUSA se o CRM mudou desde a leitura; colocar só o celular sob um nome diferente também pede confirmação (o celular é o número do WhatsApp); depois de gravar ele lê de novo para conferir e só então mostra "Gravado" (se o CRM respondeu ok mas a página não mostra o valor, avisa); o campo que você não escolheu vai com o valor atual do CRM, sem mudar; e só uma gravação acontece por vez.',
        'Cada gravação entra em "Gravados nesta abertura" com "Desfazer", que devolve o que havia antes (se o CRM ainda estiver como ficou). Se o contato tiver mais de um celular, você escolhe qual gravar. Falhas (o CRM recusou o valor, sessão expirada, sem rede) aparecem na própria linha, com "Nada foi alterado". Não existe gravação em lote.',
      ],
    },
    {
      versao: '1.74.0', data: '02/10/2026',
      mudancas: [
        'Novo: botão "Contatos do Google" na lista de clientes (ao lado dos outros botões da barra). Ele abre um painel com os clientes da lista cujo contato do Google é DIFERENTE do "Responsável financeiro" do CRM, sem você entrar cliente por cliente: o SmartTable lê o responsável de cada cliente que tem contato (só desses, sem abrir aba) e mostra "No CRM" e "No Google" lado a lado, com "Abrir cliente" em cada linha.',
        'O casamento agora também confere a razão social: o contato é comparado com a razão social e o nome fantasia do cliente, e cada linha diz "CNPJ e razão conferem", "Razão diferente: conferir" ou "Só o CNPJ". A comparação ignora LTDA, LTA, ME e "de/da/do" e perdoa um erro de digitação (junihno = juninho). Para isso importe o CSV de novo no Alt+J (a razão do contato passa a ser guardada).',
        'Novo: interruptores "Nome do responsável" e "Celular" (no Alt+J e no painel da lista) para escolher o que comparar e preencher: só nomes, só celulares ou os dois (sempre pelo menos um ligado). Valem também para o aviso ao abrir o cliente. O celular de 10 dígitos do CRM (sem o 9 da frente) agora é reconhecido como o mesmo número do contato com 11 dígitos. Módulo novo: o 29 (Contatos do Google: Lista).',
      ],
    },
    {
      versao: '1.73.1', data: '02/10/2026',
      mudancas: [
        'Corrigido nos Contatos do Google (Alt+J): "Preencher" agora trata nome e celular juntos. Se o CRM já tem OUTRO nome e você não marcou "Substituir o que já está no CRM", nada é digitado (antes só o celular era preenchido e o número de uma pessoa ficava sob o nome de outra, com o selo WHATS apontando para ele). O aviso diz qual nome está no CRM.',
        'Corrigido: se a página do cliente define o responsável um instante depois do SmartTable, ele espera antes de decidir (antes podia mostrar um aviso para quem já estava igual ao contato). O "Responsável conferido no CRM" só aparece quando o CRM de fato passou a ter o valor: se já era igual antes do Salvar, o aviso diz "nada mudou". Fechar o modal sem salvar não deixa a conferência presa.',
        'Corrigido: escolher o mesmo arquivo CSV de novo agora importa (o seletor é limpo); sem IndexedDB a data da importação não sobrevive ao recarregar (como os contatos); uma palavra de 8 letras da razão social (ex.: COMERCIO) não é mais confundida com a raiz do CNPJ; "Clique de novo para apagar" volta ao normal depois de 4 segundos; falha ao ler os contatos guardados passa a avisar.',
      ],
    },
    {
      versao: '1.73.0', data: '02/10/2026',
      mudancas: [
        'Novo: Alt+J abre "Contatos do Google". Você escolhe o CSV exportado do Google Contatos ("Google CSV"); o arquivo é lido no próprio navegador e os contatos no padrão RAZÃO - RAIZ DO CNPJ - UF - GP n - nome ficam guardados só neste navegador. O painel mostra só contagens (lidos, no padrão, fora do padrão e por quê). Importar de novo substitui tudo, e há um botão para apagar.',
        'Ao abrir um cliente, o SmartTable procura os contatos pela raiz do CNPJ e, se houver nome ou celular a oferecer, mostra um aviso: "Preencher" abre o "Responsável financeiro" do CRM, digita o nome e o celular e deixa você CONFERIR e clicar em Salvar (quem grava é o CRM). Com vários contatos na mesma raiz, todos aparecem e você escolhe.',
        'Só preenche o que está vazio no modal; para trocar o que já está lá, marque "Substituir o que já está no CRM". O celular só entra se for celular de verdade (DDD + 9 dígitos), porque ele é o número que o CRM usa para abrir o WhatsApp. Depois do Salvar o SmartTable confere se o CRM guardou. Módulo novo: o 28 (Contatos do Google).',
      ],
    },
    {
      versao: '1.72.0', data: '02/10/2026',
      mudancas: [
        'Novo: Alt+T copia os títulos do cliente um por um para a área de transferência (e para o Win+V), no lugar de copiar número por número à mão. Alt+T abre uma lista com os títulos da tabela, na ordem em que aparecem; escolha "Todos", "Vencidos" ou "Selecionar" (marque um a um) e clique em Começar.',
        'O número do título e a parcela vão separados. "Começar" já copia o número do primeiro título; cada Alt+T seguinte copia o próximo valor: parcela, depois o número do título seguinte, e assim por diante. Um aviso mostra qual valor foi copiado e qual vem depois. Acabando a lista, o Alt+T volta a abrir a escolha.',
        'Shift+Alt+T reabre a escolha no meio da lista, para recomeçar ou recopiar o último valor sem avançar. Se a cópia falhar (a aba sem foco), o Alt+T não pula o valor: aperte de novo. A lista em andamento fica só na memória da página (recarregar a página a zera). Módulo novo: o 27 (Copiar Títulos).',
      ],
    },
    {
      versao: '1.71.1', data: '02/10/2026',
      mudancas: [
        'Corrigido na Meta da semana (Alt+D): o Enter do teclado numérico agora salva a meta (antes só o Enter principal salvava), e depois de salvar ou apagar o foco volta ao campo, para continuar pelo teclado.',
        'Corrigido: a soma do recebido podia sair com uma diferença minúscula de arredondamento (por exemplo, R$ 99.999,99999999999 contra uma meta de R$ 100.000), e a meta não aparecia como batida. Agora o recebido é arredondado ao centavo antes da comparação. O mesmo cuidado vale para o ritmo: faltando R$ 1,10 em um dia, o ritmo é R$ 1,10, e não R$ 1,11.',
        'O percentual só chega a 100% quando a meta foi batida: recebido de 99,6% da meta aparece como 99% (antes aparecia 100%, com R$ 400 ainda faltando). Se você abre o Alt+D perto da meia-noite, o dia usado na conta é o da abertura.',
      ],
    },
    {
      versao: '1.71.0', data: '02/10/2026',
      mudancas: [
        'Novo: "Meta da semana" dentro do Alt+D (Entrou na semana), logo depois do Total recuperado. Você digita a meta da semana (o valor dos dois, Isaac e Bianca) e o painel mostra quanto já foi recebido (o "Os dois" do Total recuperado), quanto falta, quantos dias úteis restam (contando hoje, sem fim de semana nem feriado) e o ritmo por dia útil para chegar lá.',
        'O ritmo se ajusta sozinho: se hoje entra menos, amanhã ele sobe. Se hoje não é dia útil, ele vale para o próximo dia útil. Batida a meta, o bloco mostra quanto passou, e sem dia útil restante mostra só o que falta.',
        'Atenção: as promessas pagas hoje só aparecem amanhã (a verificação é de madrugada), então o ritmo usa o que o painel já enxerga naquele momento. O aviso está na própria tela. Se o total não puder ser lido, a meta fica indisponível, sem número parcial.',
        'A meta é um valor só, que vale até você mudar (deixe o campo vazio e salve para apagar), e o bloco só aparece na semana atual. Fica guardada neste navegador: cada um (você e a Bianca) digita a sua. Módulo novo: o 26 (Meta Semanal).',
      ],
    },
    {
      versao: '1.70.1', data: '02/10/2026',
      mudancas: [
        'Corrigido nos lembretes de bloqueio (Alt+E): se o SmartTable não conseguisse ler uma linha da tabela de títulos, ou lesse a tabela antes de ela terminar de carregar, um cliente que já estava bloqueado recebia o aviso "Liberar do bloqueio" por engano. Agora, com leitura incompleta, ele não avalia nem grava nada e avisa por mensagem que não conseguiu ler. Cliente que quitou tudo continua recebendo o aviso de liberar normalmente.',
        'Também não avalia quando algum acordo do cliente não pôde ser lido (o título em acordo sai da conta) e não avalia nas abas de fundo que o Alt+U abre: espera a aba ficar à vista, para uma aba de fundo não regravar o que você acabou de confirmar em outra.',
        'O aviso de "Liberar" passa a citar o bloqueio em que o cliente foi inserido, mesmo que você tenha renomeado a regra depois. O aviso agora rola em tela baixa em vez de cortar os botões, e sobe para o topo se o aviso do Alerta ocupar quase a tela. Falhas de gravação (cluster, estado, regras) e erros inesperados agora aparecem por mensagem, não só no console.',
      ],
    },
    {
      versao: '1.70.0', data: '02/10/2026',
      mudancas: [
        'Novo: Alt+E abre as "Regras de lembrete". Cada regra junta um cluster (Novo ou Carteira), uma situação de título (por ora, em cartório) e o nome de um bloqueio. Exemplo: todo cliente Novo com título em cartório, ao entrar nele, o SmartTable avisa para inserir no bloqueio que você nomeou.',
        'O lembrete só AVISA: não bloqueia nada no CRM, não trava o Alt+A nem o Alt+S. "Em cartório" é a mesma situação que o relatório pinta de amarelo, e vale qualquer título do cliente nessa situação.',
        'O aviso tem "Já bloqueei" e "Lembrar depois". Quando o cliente deixa de cair na regra (o título saiu do cartório, por exemplo), vem o aviso inverso, "Liberar do bloqueio", com "Já liberei". Se ele voltar a cair na regra depois de liberado, o aviso de bloquear volta. O aviso aparece só quando você ENTRA no cliente.',
        'O cluster do cliente só aparece na lista de clientes, não na página dele. Por isso, a cada vez que a lista abre, o SmartTable guarda o cluster de cada cliente neste navegador (sem nome nem CNPJ, só um código). Se a regra casa e o cluster do cliente não é conhecido ou tem mais de 7 dias, o aviso diz que não conseguiu conferir, em vez de ficar quieto: abra a lista para atualizar.',
        'Tudo fica só neste navegador (as regras, o estado de cada cliente e o cluster). Módulo novo: o 25 (Lembretes de Bloqueio). Se o Tampermonkey não carregar o Alt+E, é cache do script: atualize o SmartTable.',
      ],
    },
    {
      versao: '1.69.1', data: '01/10/2026',
      mudancas: [
        'Corrigido: os popups do SmartTable passavam POR BAIXO do menu dos atalhos do módulo do CRM (a faixa com Dashboard, Clientes, Promessas...). O painel da Carteira, por exemplo, ficava coberto pelo menu. Agora os painéis (Configurações, Recebido na semana, Carteira, Progresso da fila, Console de diagnóstico, Alertas gerais, novidades), o aviso e o painel de Observação do cliente e a tela da Promessa rápida abrem por cima dele.',
        'Os popups ficam acima do menu, do cabeçalho e dos modais comuns do CRM, mas ainda abaixo dos modais de confirmação, do aviso de grupo e da senha do CRM. Os botões fixos (a barra do Progresso na borda direita e o botão Alerta) não mudaram de camada.',
      ],
    },
    {
      versao: '1.69.0', data: '01/10/2026',
      mudancas: [
        'Mensagem de cobrança (Alt+A): cliente SCPC com algum título negativado, de qualquer dia de atraso, não recebe mais nenhuma menção ao título de último dia. Saem a frase "Em vermelho, o título no prazo final antes do SCPC" da legenda do relatório e a linha do título de último dia no texto sem imagem. A mensagem fica com o aviso do negativado e a pergunta final que segue o negativado.',
        'O título de último dia continua grifado em vermelho na imagem do relatório; só a explicação por escrito saiu. Se o cliente também tem título em cartório, a legenda continua explicando o amarelo.',
        'Antes, só valia para negativado de até 19 dias. Agora vale para qualquer negativado, e a pergunta final também segue o negativado (nos de mais de 19 dias, a mesma de quem só tem negativado). No 19º dia, sem a explicação das cores, o aviso sai por inteiro, igual ao de quem só tem negativado.',
      ],
    },
    {
      versao: '1.68.0', data: '01/10/2026',
      mudancas: [
        'Fila por prioridade (Alt+U): a faixa "Sem contato ou movimentação há 14 dias ou mais" subiu para logo depois do Cluster Novo, ACIMA de "Segundo dia". O resto da ordem não mudou. Nova ordem do topo: Cartório último dia, Cluster Novo, Sem contato ou movimentação há 14 dias ou mais, Segundo dia, Sem nenhum contato, Dia da promessa, Promessa não cumprida, Aviso final antes da suspensão, Antes do aviso final.',
        'Atenção: como vale a primeira faixa que se aplica, quem está há 14 dias ou mais sem contato ou movimentação passa na frente das faixas que ficaram abaixo dela, inclusive promessa do dia, promessa não cumprida e aviso final de suspensão. O Cartório último dia e o Cluster Novo continuam na frente.',
        'Como a numeração das faixas mudou (3 a 9), a fila e a classificação de hoje feitas antes da atualização são refeitas: aperte Shift+Alt+U para montar de novo. O painel de progresso do dia continua mostrando as faixas com os nomes e as cores de antes.',
      ],
    },
    {
      versao: '1.67.0', data: '01/10/2026',
      mudancas: [
        'Progresso da fila: cada faixa agora é clicável. O clique leva ao primeiro cliente ainda não cobrado da faixa; se todos já foram cobrados, leva ao primeiro cliente dela. Se o cliente está na fila de hoje, o "Próximo" continua a partir dele. Ao passar o mouse, a faixa ganha um fundo leve, e o texto do título diz para onde o clique vai.',
        'A referência do progresso passa a guardar o endereço de cada cliente. A referência de hoje, gravada antes desta versão, não tem esse dado: para quem já saiu da fila, o aviso pede "Usar a fila atual", que grava a referência de novo.',
      ],
    },
    {
      versao: '1.66.0', data: '30/09/2026',
      mudancas: [
        'Alt+B (busca rápida): ao apertar Enter, o SmartTable conta quantos clientes a busca acha antes de sair da página. Nenhum: a caixa continua aberta e avisa "Nenhum cliente com dívida encontrado com esses dados." (a lista do CRM só tem quem deve). Um: entra direto na página do cliente. De 2 a 5: abre uma lista no centro da tela com razão social, CNPJ, dias de atraso e valor vencido; as setas ↑ ↓ trocam o cliente, Enter abre, Esc volta ao campo e o clique num item também abre. Mais de 5: abre a lista nativa do CRM, como antes.',
        'Se a contagem não puder ser feita (o CRM não respondeu em 8 segundos, sessão expirada, resposta diferente do esperado), a busca cai na lista nativa do CRM: nunca fica pior que antes. A caixa agora fica no centro da tela, e o texto digitado não vai para o console.',
        'Organização interna: a busca rápida saiu do Módulo 4 para um módulo novo, o 24 (Busca Rápida). Se o Tampermonkey atualizar o script pela metade e ele faltar, o aviso vermelho diz qual módulo falta.',
      ],
    },
    {
      versao: '1.65.0', data: '30/09/2026',
      mudancas: [
        'Relatório (Alt+A e Alt+R): o arquivo .png não é mais baixado quando a imagem foi copiada para a área de transferência (a cópia já basta para colar no WhatsApp). O aviso passa a dizer só "Imagem copiada.".',
        'Plano B: se a cópia falhar (a aba ficou sem foco até o tempo limite, por exemplo), o arquivo ainda é baixado, para você nunca ficar sem a imagem, e o aviso fica vermelho dizendo que a imagem NÃO foi copiada e que o arquivo foi baixado no lugar. Nesse caso o Ctrl+V não cola o relatório.',
      ],
    },
    {
      versao: '1.64.0', data: '30/09/2026',
      mudancas: [
        'Organização interna, sem mudança no que você vê: o painel da Carteira (Alt+M) foi dividido em três módulos. O Módulo 14 ficou só com o desenho do painel e a carga inicial; o Módulo 22 (Carteira: Dados) guarda as regras, o escopo e o armazenamento (IndexedDB); o Módulo 23 (Carteira: Histórico) cuida da fotografia do dia, da cura, da ponte, da régua, do resultado do período, do CSV e do backup. O código foi movido como estava; os testes da Carteira e os E2E (F5, backup, restauração, duas abas) passam sem alteração.',
        'Se o Tampermonkey atualizar o script pela metade e faltar o Módulo 22 ou o 23, o Alt+M não abre pela metade: aparece um aviso vermelho dizendo qual falta e pedindo para atualizar o script.',
      ],
    },
    {
      versao: '1.63.1', data: '30/09/2026',
      mudancas: [
        'Organização interna, sem mudança no que você vê: a cópia da mensagem para a área de transferência (Win+V, imagem no Ctrl+V), o Alt+S, o envio para "números diferentes" e o aviso do clique manual em "Registrar e Enviar" saíram do Módulo 4 para um módulo novo, o 21 (Envio e Cópia). As ferramentas de DOM dos atalhos (achar botão por texto, clicar como o React espera, esperar condição em outra aba) foram para o Módulo 20. O código foi movido como estava e os testes de cópia, Alt+S e números diferentes passam sem alteração.',
        'Se o Tampermonkey atualizar o script pela metade e faltar qualquer um dos módulos novos (19, 20 ou 21), o aviso vermelho diz quais faltam e pede para atualizar o script.',
      ],
    },
    {
      versao: '1.63.0', data: '30/09/2026',
      mudancas: [
        'Organização interna, sem mudança no que você vê: o texto da mensagem do Alt+A (frases, promessa, acordo, grupo, pergunta final, variáveis) saiu do Módulo 4 para um módulo novo, o 19 (Mensagens de Cobrança). O código foi movido como estava; os testes de mensagens continuam os mesmos e passam.',
        'Se o Tampermonkey atualizar o script pela metade e o módulo de mensagens faltar, aparece um aviso vermelho na tela e no console dizendo para atualizar o script (antes, um erro solto no meio do Alt+A).',
        'Comentários enxutos em quase todos os módulos: o porquê fica no código, a história das mudanças fica no histórico do git.',
      ],
    },
    {
      versao: '1.62.1', data: '29/09/2026',
      mudancas: [
        'Registrar e Enviar: se o WhatsApp não abrir (a página recusou o telefone ou a mensagem), não aparece mais "Contato registrado" em verde. Aparece um aviso vermelho dizendo que o contato FOI registrado no CRM e a mensagem não saiu; o contato fica aberto com a mensagem na caixa e o botão fica travado, para não registrar duas vezes.',
        'Relatório (Alt+R e Alt+A): se a leitura dos acordos (aba Negociações) ainda não terminou, o relatório não é gerado e pede para tentar de novo em alguns segundos. Antes ele saía com os títulos do acordo como vencidos comuns.',
        'Relatório: o aviso depois de gerar diz o que ficou de fora: linhas da tabela com vencimento ilegível, saldos que não entraram no "Valor total" e acordos que não puderam ser lidos. Nesses casos o aviso é vermelho, não verde. A imagem do relatório não mudou.',
        'Tabela de títulos: as cores de "Último dia", "Em cartório" e "SCPC" acompanham o título certo depois de ordenar ou filtrar a tabela (antes podiam cair em outra linha).',
        'Aviso "NÃO COBRAR": se o SmartTable não conseguir conferir a tabela (por exemplo, o CRM mudou as colunas), aparece um aviso vermelho pedindo para conferir antes de cobrar. Antes o banner simplesmente não aparecia.',
        'Privacidade: os avisos do console sobre dias divergentes e linhas ignoradas não mostram mais o número do título, o vencimento nem o texto da célula.',
      ],
    },
    {
      versao: '1.62.0', data: '29/09/2026',
      mudancas: [
        'Fila do Alt+U (régua v6): cliente no último dia do SCPC que também tem um título negativado no 19º dia (a mensagem do Alt+A já fala da suspensão de hoje) sobe para a faixa 7, "Aviso final antes da suspensão". Antes ficava na 12, "SCPC — último dia". A classificação do dia feita antes desta versão é refeita no próximo Alt+U.',
        'Alt+N: se o contato do CRM abrir com outro título já marcado, o SmartTable desmarca antes de salvar (antes ele entrava na promessa). Se não conseguir desmarcar, não salva e diz qual título ficou marcado.',
        'Alt+N: o "✓ Promessa registrada" só aparece quando surge uma promessa NOVA na aba Promessas. Uma promessa antiga com a mesma data e os mesmos títulos (quebrada ou cumprida) não confirma mais o registro antes de o CRM responder.',
        'Alt+U: apertar Alt+U de novo enquanto a rodada anterior termina a comparação do modo sombra não abre mais uma segunda rodada de abas; aparece "já tem uma classificação em andamento".',
        'Progresso (Usar a fila atual): a referência trocada leva a versão da régua, e os clientes já cobrados que vinham de uma referência de outra régua vão para a faixa de mesmo nome na régua atual.',
      ],
    },
    {
      versao: '1.61.1', data: '29/09/2026',
      mudancas: [
        'Alt+A: não agradece mais a "baixa" de um título que saiu da cobrança sem ser pago. Título que entrou em acordo, virou CARTEIRA/NÃO COBRAR ou foi marcado "fora do relatório" no Alerta sumia da lista e era tratado como pago ("Recebemos a baixa do título X, obrigado!").',
        'Alt+M (Resultado): "promessas cumpridas" e o "Recuperado" agora usam o mesmo critério do Alt+D (a semana ou o mês do dia estimado do pagamento). Antes o Alt+M agrupava pela data da promessa e mostrava outro número com o mesmo nome. A taxa de cumprimento continua por promessa. Se a leitura das promessas falhar, aparece "indisponível" em vez de um total parcial.',
        'Alt+U: uma fila montada com filtro do CRM ligado não vira mais a referência do progresso do dia quando é retomada no Alt+U seguinte (antes o progresso passava a medir só os clientes do filtro até a meia-noite).',
        'Alerta (não cobrar): mudar só a observação não prorroga mais o prazo do "não cobrar" (2,1 dias restantes viravam 3). Se o navegador recusar a gravação, o painel continua aberto e avisa, em vez de fechar como se tivesse salvo.',
        'Alt+D: se o CRM devolver menos promessas por página do que o pedido, as outras páginas continuam sendo lidas (antes a soma podia ficar menor, sem aviso).',
        'Mensagem do Alt+A: quando o cálculo do contexto falha, ela se apresenta com o nome de quem está logado, e não com o nome fixo da configuração.',
        'Privacidade: o log "[Contexto Adicional] Calculado" do console mostra só tipos, sim/não e contagens (antes, com promessa ativa, mostrava os números dos títulos e a data prometida). O Alt+L tinha três versões com a data de amanhã; corrigido.',
      ],
    },
    {
      versao: '1.61.0', data: '29/09/2026',
      mudancas: [
        'Alt+D: as promessas cumpridas agora contam pela semana em que o cliente PAGOU, e não pela semana da verificação. O CRM não guarda o dia do pagamento; a verificação é automática, de madrugada, no dia útil seguinte, então o dia do pagamento é estimado como o dia útil ANTERIOR à verificação (fim de semana e feriado pulados). Paga na sexta e verificada na segunda conta na semana da sexta.',
        'Alt+D: novo botão "◀ semana anterior" (e "semana atual ▶" para voltar). Na semana anterior o painel mostra os mesmos blocos daquela semana; o bloco "Promessas feitas hoje" só aparece na semana atual. O Alt+D sempre abre na semana atual. Na segunda de manhã o total da semana atual é menor do que era antes desta versão, porque o que foi pago na sexta agora pertence à semana passada.',
        'Alt+D: o texto do bloco de promessas passou a dizer como o pagamento é estimado ("dia útil anterior à verificação"). Pagamento de sábado ou domingo (raro) é contado como de sexta.',
      ],
    },
    {
      versao: '1.60.0', data: '29/09/2026',
      mudancas: [
        'Alt+D: novo bloco "Promessas feitas hoje", depois do Total recuperado: quantas promessas foram criadas hoje (de qualquer status e para qualquer data prometida) e o valor prometido, por pessoa e nos dois. É valor prometido, pode incluir juros e multa, e NÃO entra no Total recuperado.',
        'Alt+D: a busca de promessas agora olha também até 90 dias depois da sexta. Uma promessa agendada para a semana que vem e verificada (paga) esta semana passa a entrar na soma desta semana; antes ela nem era lida.',
      ],
    },
    {
      versao: '1.59.1', data: '29/09/2026',
      mudancas: [
        'Alt+D (Entrou na semana): "Promessas cumpridas" agora conta pela semana em que a promessa foi VERIFICADA (o CRM não guarda o dia do pagamento; o pagamento consta no sistema no dia útil seguinte) e não mais pela semana em que foi criada. Uma promessa criada na semana passada e verificada esta semana entra nesta semana. Entram as cumpridas, as cumpridas parciais e as parciais (o valor efetivamente pago), no nome de quem CRIOU a promessa.',
        'Alt+D: o valor vem da lista de promessas do CRM (a mesma da tela Promessas). Se essa leitura falhar, o painel diz o erro no lugar do número e não mostra o Total recuperado (antes ele mostraria um total incompleto). Os depósitos continuam como estavam.',
      ],
    },
    {
      versao: '1.59.0', data: '29/09/2026',
      mudancas: [
        'Alt+N (promessa rápida): a tela agora abre no CENTRO, com o fundo escurecido abaixo do cabeçalho do CRM, e ficou mais clara: uma linha por título com o código, os dias de atraso, a situação (Cobrança, Último dia, Em cartório, Negativado ou Não protestar) e o valor sem quebrar de linha; o nome do cliente no topo; as teclas H, A, D, T, Enter e Esc aparecem como teclas; e o rodapé mostra o total marcado (valor em aberto, sem juros e multa: o CRM calcula o valor final ao salvar).',
        'Alt+N: cada título mostra em que dia vai a cartório ("cartório: não checado" quando o sistema não lê o título), e os botões de data que já cairiam em cartório ficam marcados em vermelho. Clique fora da janela, X, Esc e Cancelar fecham. O Tab não sai mais da janela e, se o foco for parar na página, as teclas 1, A e Enter continuam funcionando. A sequência Alt+N, 1, A, Enter não mudou.',
      ],
    },
    {
      versao: '1.58.0', data: '29/09/2026',
      mudancas: [
        'Alt+N (promessa rápida): não deixa mais registrar promessa para um título que, na data escolhida, já estará em cartório (a partir do dia seguinte ao último dia para pagamento) nem para título que já está em cartório. Aparece um aviso em vermelho no painel, dizendo o dia do cartório e até quando escolher ("Título 90001/1 estará em cartório em 01/10/2026; escolha até 30/09/2026."), e o botão de registrar fica travado até você trocar a data ou desmarcar o título.',
        'A regra não vale para cliente SCPC nem para título com posição "NAO PROTESTAR". Ela só cobre o painel do Alt+N: o campo de data do próprio CRM e os botões "Agendar pagamento" do Registrar e Enviar não foram alterados.',
      ],
    },
    {
      versao: '1.57.0', data: '29/09/2026',
      mudancas: [
        'Título com posição "NAO PROTESTAR" agora é cobrado: a partir do 6º dia de atraso (sem SCPC) ele vira "Vencido", em vez de "em cartório". Antes, no Itaú, o cliente com só títulos "não protestar" era tratado como "tudo em cartório" e sumia da fila do Alt+U e do Alt+A.',
        'Alt+A para esses títulos: a mensagem não fala de cartório, prazo final nem encaminhamento; é a mensagem de um título vencido comum ("Segue o relatório atualizado...", ou "O título vencido em 10/09 está em aberto." quando o relatório é omitido) com a pergunta "Consegue regularizar hoje?" e afins. No relatório a linha aparece como "Vencido", com a cor do atraso comum.',
        'Fila do Alt+U: esses clientes seguem a régua normal (sem contato há 14 dias ou mais vai para a 9; sem outra regra, "Demais dias"). Quem passa de 19 dias de atraso continua fora da lista, como antes. Com SCPC nada muda.',
      ],
    },
    {
      versao: '1.56.0', data: '29/09/2026',
      mudancas: [
        'Régua do Alt+U (v5): "Sem contato ou movimentação" passou de mais de um mês para 14 dias ou mais (vale para o último contato de qualquer pessoa e para a última movimentação da conta). A Carteira continua com o limite dela, de 30 dias.',
        'Régua do Alt+U (v5): o atraso inicial (3º e 4º dia) agora vem ANTES dos dois SCPC, que ficaram logo abaixo dele: faixa 10 atraso inicial, 11 SCPC antes do aviso de suspensão, 12 SCPC último dia. As faixas 13 a 15 não mudaram e as cores acompanham o nome de cada faixa. A fila e a classificação de hoje montadas com a régua anterior são descartadas: use Shift+Alt+U para refazer.',
      ],
    },
    {
      versao: '1.55.0', data: '29/09/2026',
      mudancas: [
        'Alt+A: cliente SCPC com um título no último dia para pagar e outro negativado (até o 19º dia de atraso) agora tem a pergunta final e a ordem da legenda seguindo o título negativado: o aviso do SCPC vem antes da frase do vermelho, e a pergunta pede a regularização hoje conforme o dia da suspensão. A frase do vermelho continua na mensagem. Acima do 19º dia nada muda. A fila do Alt+U e a nota do CRM não mudam.',
      ],
    },
    {
      versao: '1.54.2', data: '29/09/2026',
      mudancas: [
        'Alt+K: nova seção "Ritmo do operador" com os três diagnósticos (Qualidade do diário, Ritmo e Fila defasada). Cada botão mostra uma linha de leitura e o resultado em números, com o botão "Copiar (só números)" para colar no chat. Antes, só existiam como comandos no console do navegador.',
      ],
    },
    {
      versao: '1.54.1', data: '28/09/2026',
      mudancas: [
        'Alt+S e Alt+A: se você apertar Alt+A de novo e Alt+S em seguida enquanto a cópia anterior ainda termina, o fim da espera antiga não derruba mais a espera nova (antes, um terceiro Alt+S podia registrar o contato em dobro).',
        'A imagem do Ctrl+V só é deixada se o último relatório gerado na página for o do cliente da tela. Se não for (por exemplo, você gerou o relatório de outro cliente e voltou), aparece o aviso para colar pelo Win+V.',
        'Alt+D/Alt+K (autoconferência): uma fila montada com a régua anterior deixa de acusar erro de desempate falso e mostra um aviso pedindo o Shift+Alt+U.',
        'Diagnósticos de ritmo: um dia só conta como válido com 30 contatos de clientes da fila; o filtro de privacidade rejeita números enormes; avisos de leitura do diário mostram só o nome do erro; contagens de outros negociadores saem em faixas; filaDefasada avisa quando o formato do CNPJ na fila e na lista parece diferente.',
      ],
    },
    {
      versao: '1.54.0', data: '28/09/2026',
      mudancas: [
        'Diagnósticos do ritmo de cobrança (console, só números, prontos para colar): window.__diag.qualidade() diz se o diário é confiável, window.__diag.ritmo() mostra cobertura da fila (por terço), intervalos entre contatos, pausas e horários, e window.__diag.filaDefasada() (na página da lista) conta quem saiu da lista de vencidos. Não muda nada no seu fluxo.',
      ],
    },
    {
      versao: '1.53.0', data: '28/09/2026',
      mudancas: [
        'Régua do Alt+U: "SCPC antes do aviso de suspensão" passou a vir ANTES de "SCPC — último dia" (nova faixa 10; o último dia SCPC é a 11, e as faixas 12 a 14 seguem: atraso inicial, cartório e outro vencido, 5º dia).',
        'Por isso, um cliente SCPC com menos de 16 dias que também tem título em cartório agora entra na faixa 10 (antes ia para "Título em cartório e outro vencido").',
        'A numeração das faixas mudou: a fila e a classificação de hoje são refeitas no próximo Alt+U (leva alguns minutos). As cores das faixas seguiram o nome de cada uma.',
      ],
    },
    {
      versao: '1.52.0', data: '28/09/2026',
      mudancas: [
        'Relatório no cliente certo: ao apertar Alt+S, a imagem do relatório DESTE cliente fica como último item copiado. No WhatsApp, cole a imagem com Ctrl+V, sem procurar no Win+V (onde ficam as imagens dos clientes anteriores). A legenda e a pergunta continuam pelo Win+V.',
        'Se a imagem não ficar no Ctrl+V (aba sem foco ou falha na cópia), aparece o aviso "A imagem não ficou no Ctrl+V -- no WhatsApp, cole a imagem pelo Win+V." e o envio segue.',
      ],
    },
    {
      versao: '1.51.0', data: '28/09/2026',
      mudancas: [
        'Alt+A no primeiro dia útil depois de fim de semana ou feriado: se o título mais atrasado do cliente está no 2º, 3º ou 4º dia, a frase final ganha "Caso já tenha pago no fim de semana, por gentileza nos encaminhar o comprovante para sinalizar em nosso sistema." (ou "no feriado", ou "no fim de semana ou no feriado", conforme o caso).',
        'Não entra quando a promessa de pagamento é para hoje: a frase final dela já pede o comprovante.',
      ],
    },
    {
      versao: '1.50.1', data: '28/09/2026',
      mudancas: [
        'Ajuda (Alt+H): a linha do Alt+S explica que, logo depois do Alt+A, ele espera a cópia para a área de transferência e envia sozinho, e que não envia se a cópia falhar.',
      ],
    },
    {
      versao: '1.50.0', data: '28/09/2026',
      mudancas: [
        'Grupo de controle removido: a fila do Alt+U sai sempre na ordem da régua. O mecanismo (1 em cada 5 clientes com posição sorteada) estava desligado e saiu do código.',
        'Diário (Alt+D): o relatório deixa de mostrar a comparação régua x controle. Os registros antigos continuam contando na tabela por faixa.',
      ],
    },
    {
      versao: '1.49.2', data: '28/09/2026',
      mudancas: [
        'Diário (Alt+D): a autoconferência da fila usa a ordem da régua nova. Antes, ela acusava como erro uma fila correta (faixa 14 por dias de atraso, empate decidido pelo valor vencido).',
      ],
    },
    {
      versao: '1.49.1', data: '28/09/2026',
      mudancas: [
        'Alt+S que esperou a cópia: só envia sozinho enquanto o navegador ainda permite abrir o WhatsApp. Se a espera passou disso (por exemplo, você foi para outra janela), aparece "Cópia confirmada. Aperte Alt+S para enviar." em vez de registrar o contato sem abrir a conversa.',
        'Privacidade: a informação da cópia exposta para diagnóstico não guarda mais CNPJ nem o texto da mensagem.',
      ],
    },
    {
      versao: '1.49.0', data: '28/09/2026',
      mudancas: [
        'Alt+A: cada parte da mensagem e a imagem do relatório têm até 3 tentativas de ir para a área de transferência, e só contam como copiadas quando o navegador confirma.',
        'Alt+S apertado enquanto a cópia ainda está em andamento: espera, mostra "Aguardando o relatório ir para a área de transferência (k de N)" e envia sozinho quando tudo foi confirmado. Antes, ele cancelava o que faltava copiar, inclusive a imagem.',
        'Se a cópia falhar nas 3 tentativas, o Alt+S não envia e aparece o aviso "Relatório não foi para a área de transferência", com o botão "Copiar de novo".',
      ],
    },
    {
      versao: '1.48.1', data: '28/09/2026',
      mudancas: [
        'Progresso da fila: as faixas voltam a aparecer coloridas no dia da troca da régua. Na 1.48.0, a fila montada antes da atualização aparecia toda em cinza.',
        'Cores das faixas refeitas por critério: nenhuma cor repetida (Cartório e SCPC no último dia agora se diferenciam), contraste mínimo de acessibilidade em todas e distinção mantida para quem tem daltonismo vermelho-verde.',
      ],
    },
    {
      versao: '1.48.0', data: '28/09/2026',
      mudancas: [
        'Alt+U, régua de prioridade com 15 faixas: o antigo "Demais dias" foi separado em 12 Título em cartório e outro vencido, 13 5º dia de atraso, 14 SCPC antes do aviso de suspensão (quem está mais perto do 16º dia primeiro) e 15 Demais dias.',
        'Dentro de cada faixa, com o mesmo último contato, o cliente com maior valor vencido vem primeiro.',
        'A classificação do dia feita antes da atualização é refeita automaticamente no próximo Alt+U, para não misturar a numeração antiga com a nova.',
      ],
    },
    {
      versao: '1.47.1', data: '28/09/2026',
      mudancas: [
        'Alt+U, prioridade "Segundo dia": só entra quem tem o título mais atrasado no 2º dia. Antes, um cliente com título de 2 dias e outro já em cartório entrava nessa faixa. A fila do dia já montada só muda depois de um Shift+Alt+U.',
      ],
    },
    {
      versao: '1.47.0', data: '28/09/2026',
      mudancas: [
        'Painel "⚠ Alerta" do cliente: nova seção "Títulos em cartório fora do relatório", com uma caixinha por título em cartório. Marcado e confirmado, o título sai do relatório, da mensagem do Alt+A, da nota do Alt+S e da fila do Alt+U. Se todos os títulos que sobraram estiverem marcados, o Alt+S também não envia para os números das outras razões do grupo.',
        'A marcação fica salva neste computador até o título constar como pago no CRM -- aí ela some sozinha ao abrir a página do cliente. Se o título só sair da lista de abertos e voltar depois, continua marcado.',
      ],
    },
    {
      versao: '1.46.4', data: '28/09/2026',
      mudancas: [
        'Alt+A: no primeiro contato seu com um cliente que outro negociador já contatou, sem título novo desde então, a mensagem passa a levar o relatório. Antes saía só "Sou Isaac, do financeiro..." e a pergunta, sem dizer de qual débito se tratava. O recontato de um cliente que você mesmo já contatou continua sem relatório, como antes.',
      ],
    },
    {
      versao: '1.46.3', data: '25/09/2026',
      mudancas: [
        'Painel Alt+K: nome, CNPJ e número de título também ficam escondidos quando aparecem dentro de um aviso detalhado (antes só o CNPJ e o telefone escritos por extenso eram escondidos).',
        'O apelido de um cliente (cli.xxxx) passa a ser o mesmo com ou sem a pontuação do CNPJ, então dá pra acompanhar o mesmo cliente de um aviso para outro.',
      ],
    },
    {
      versao: '1.46.2', data: '25/09/2026',
      mudancas: [
        'Privacidade: os avisos que o SmartTable escreve no console não trazem mais nome de cliente, CNPJ, número de título nem saldo -- no lugar aparece um apelido (cli.xxxx). Vale também para o relatório do modo sombra do Alt+U. (Dois avisos do cálculo de títulos ainda mostram o número do título no console do navegador; o painel Alt+K já esconde, ver 1.46.3.)',
      ],
    },
    {
      versao: '1.46.1', data: '25/09/2026',
      mudancas: [
        'O SmartTable passa a ser baixado de um endereço novo (repositório SmartTable-publico, só com os módulos). A troca é automática nesta atualização: nada muda no uso.',
      ],
    },
    {
      versao: '1.46.0', data: '25/09/2026',
      mudancas: [
        'Alt+U, modo sombra: a comparação com a página baixada roda uma vez por dia (a primeira classificação do dia). Os Alt+U seguintes não baixam as páginas de novo, e o histórico guarda um resultado por dia.',
        'Lista de clientes: se o SmartTable não conseguir conferir os filtros da lista, ele age como se ela estivesse filtrada -- a fila é montada, mas não vira a classificação do dia, o progresso nem a fotografia da Carteira.',
        'Segurança: a biblioteca que desenha a imagem do relatório (Alt+R/Alt+A) só roda se for exatamente a versão conferida; o canal estável também confere cada módulo antes de carregar. Removida uma cópia antiga do componente de tabela que o SmartTable carregava sem usar.',
      ],
    },
    {
      versao: '1.45.0', data: '25/09/2026',
      mudancas: [
        'Alt+U, modo sombra (primeiro passo para classificar sem abrir abas): na classificação do dia, além das abas de sempre, o SmartTable baixa a página de cada cliente em segundo plano -- sem abrir aba nem pop-up -- e classifica também por ela. No fim aparece "Modo sombra: N clientes comparados, nenhuma diferença" (ou quantas houve). A fila continua vindo das abas, como sempre; a troca só acontece depois de dias seguidos sem diferença.',
      ],
    },
    {
      versao: '1.44.0', data: '25/09/2026',
      mudancas: [
        'Carteira (Alt+M): novo botão "Tirar nova fotografia de hoje", no bloco "Saúde do histórico". Substitui a fotografia de hoje pela lista atual (depois de confirmar), mesmo que ela tenha menos clientes -- pra quando a primeira saiu errada. Só funciona na lista de clientes, sem filtro, e o painel mostra quando a fotografia foi refeita.',
        'Progresso da fila: novo botão "Usar a fila atual". O progresso conta a PRIMEIRA fila do dia; se ela saiu errada (lista filtrada, por exemplo), o botão troca pela fila por prioridade que está valendo agora, sem perder quem você já cobrou.',
        'Alt+U com a lista filtrada (Dias de atraso, Buscar, SCPC...): a fila é montada só com os clientes do filtro, mas não vira mais a classificação do dia nem a referência do progresso -- antes, os próximos Alt+U, já sem filtro, reaproveitavam essa classificação parcial.',
      ],
    },
    {
      versao: '1.43.0', data: '25/09/2026',
      mudancas: [
        'Carteira (Alt+M): a fotografia do dia só é tirada da lista COMPLETA da sua carteira. Com qualquer filtro do CRM ligado (o novo "Dias de atraso", Buscar, SCPC, Apenas novos, Bloqueio 97, Com fiador, ou o negociador de outra pessoa), ela não é tirada -- antes, a lista filtrada era gravada como se fosse a carteira inteira, e quem ficou de fora do filtro contava como quitado.',
        'Enquanto o dia não tiver fotografia, abrir a lista filtrada mostra um aviso dizendo qual filtro está ligado, e o painel do Alt+M também avisa. Abrindo a lista sem filtro uma vez, a fotografia sai normalmente e os avisos somem.',
      ],
    },
    {
      versao: '1.42.0', data: '25/09/2026',
      mudancas: [
        'Novo: Alt+N registra uma promessa de pagamento sem passar pelo modal na mão. Na página do cliente, aparece a lista dos títulos vencidos, numerados: aperte 1 a 9 pra marcar os que o cliente prometeu (se ele tem um só vencido, já vem marcado), escolha a data (H hoje, A amanhã, D outra) e Enter. O SmartTable abre o contato do CRM, escolhe "Promessa de Pagamento", marca os mesmos títulos, põe a data e a observação "Cliente agendou o pagamento." e clica em Salvar Contato -- o CRM continua calculando juros e multa.',
        'Depois de salvar, ele confere se a promessa apareceu na aba Promessas com a data e os títulos: aviso verde se apareceu, vermelho se não (ou se o CRM disser "Promessa não criada").',
        'Onde o CRM pede decisão, o Alt+N para e deixa o contato aberto pra você: título que já está em outra promessa, títulos de mais de uma razão do grupo (uma promessa por razão) e qualquer "Confirmar ação". Ele nunca encerra uma promessa anterior sozinho.',
      ],
    },
    {
      versao: '1.41.4', data: '25/09/2026',
      mudancas: [
        'Acordos, mensagem mais curta: quando o cliente tem títulos fora e dentro de acordo, a frase do acordo ficou menor e vem num balão só. "O acordo segue em dia: próxima parcela de R$ X em dd/mm." / "A parcela N do acordo (R$ X) venceu em dd/mm." / "O acordo feito em dd/mm não foi cumprido, e os títulos voltaram para a cobrança." Com isso, nenhuma mensagem passa de 5 balões.',
      ],
    },
    {
      versao: '1.41.3', data: '24/09/2026',
      mudancas: [
        'Win+V na ordem em que o cliente recebe: com frase de contexto (promessa, contato recente, acordo), a imagem do relatório aparecia ANTES dela no Win+V. Agora, de cima pra baixo: a frase de contexto, a imagem, a legenda ("Segue o relatório...") e a pergunta final. A imagem não fica mais como o último item copiado -- ela fica no lugar dela na lista.',
        'Com "Números diferentes" marcado, clicar em "Registrar e Enviar" com o mouse manda só pro número do cliente. Agora aparece um aviso dizendo que os outros números não foram abertos (inclusive depois que a página recarrega). Pra enviar pra todos, continue usando o Alt+S.',
        'Acordo não cumprido: a frase agora diz "Como o acordo feito em dd/mm não foi cumprido..." (antes, "firmado"). O CRM não informa a data do aceite, só a de criação do acordo.',
      ],
    },
    {
      versao: '1.41.2', data: '24/09/2026',
      mudancas: [
        'Acordos: parcela paga voltou a ser reconhecida como paga (o CRM manda "PAGO"). Na 1.41.1, cliente com parcela de acordo já paga mostrava um aviso de "situação que não conheço" e o Alt+A perguntava se queria seguir sem motivo.',
      ],
    },
    {
      versao: '1.41.1', data: '24/09/2026',
      mudancas: [
        'Acordos: a frase "o acordo não foi cumprido, os títulos voltaram para a cobrança" só aparece quando os títulos desse acordo estão sendo cobrados agora. Antes, qualquer acordo quebrado do histórico (até um antigo, já pago) fazia a frase aparecer.',
        'Renegociação (título num acordo quebrado e num acordo novo): o selo mostra o acordo que vale ("🤝 Acordo #N · ativa") e a mensagem não diz mais que o título voltou pra cobrança.',
        'Parcela do acordo com vencimento no passado é tratada como atrasada mesmo que o CRM ainda não a marque como vencida -- a mensagem nunca mais pergunta "posso contar com o pagamento na data?" sobre uma data que já passou.',
        'Se algum acordo não pôde ser lido (ou tem parcela numa situação que o SmartTable não conhece), o Alt+A agora pergunta se você quer seguir mesmo assim, em vez de só um aviso na abertura da página.',
      ],
    },
    {
      versao: '1.41.0', data: '24/09/2026',
      mudancas: [
        'Títulos negociados: o SmartTable lê a aba Negociações do cliente. Título de acordo ativo ou quitado (aguardando a baixa) ganha o selo "🤝 Acordo #N" na tabela e sai do relatório e da mensagem de cobrança. Acordo em proposta (ainda não aceito) não muda nada: cobrança normal.',
        'Tudo em acordo ativo: o Alt+A não gera relatório; a mensagem só lembra a parcela do acordo (valor e vencimento) ou, se ela venceu, pede a regularização. A nota do CRM diz qual parcela de qual acordo. Tudo em acordo quitado: nada a cobrar, só um aviso na tela.',
        'Cliente com títulos dentro e fora de acordo: relatório e cobrança normais só dos de fora, mais uma linha sobre o acordo em andamento. Acordo não cumprido (inadimplente): os títulos voltam para a cobrança, com o selo "⚠ Acordo #N · inadimplente" e uma linha avisando que o acordo não foi cumprido.',
        'Fila por prioridade (Alt+U): cliente com tudo em acordo e parcelas em dia fica fora da fila; com parcela do acordo atrasada, entra na faixa 6 (a de promessa não cumprida). Se a leitura de um acordo falhar, aparece um aviso pedindo pra conferir a aba Negociações antes de cobrar.',
      ],
    },
    {
      versao: '1.40.0', data: '24/09/2026',
      mudancas: [
        'Novo: "🔔 Alertas gerais", na lista de clientes (ao lado de "Iniciar Fila"). Lembretes seus, sem cliente: descrição, data e Confirmar. Dá pra acumular vários (um pra quarta, outro pra segunda); aparecem em cards, do mais próximo pro mais distante, cada um com um X pra excluir.',
        'No dia do alerta, ao abrir a lista de clientes aparece um aviso com a descrição (e o botão mostra "· N hoje"). No dia seguinte o alerta some sozinho. O "⚠ Alerta" da tela do cliente continua como estava.',
      ],
    },
    {
      versao: '1.39.0', data: '23/09/2026',
      mudancas: [
        'Fila por prioridade (Alt+U): a faixa 9 virou "Sem contato ou movimentação há mais de um mês". Antes só contava a última movimentação da conta, e um cliente sem contato havia mais de um mês caía em "Demais dias" (12) se a conta tivesse qualquer movimentação recente. Agora entra na 9 se o último contato (de qualquer pessoa) OU a última movimentação passar de 30 dias. A ordem das faixas não mudou; vale a partir do próximo Shift+Alt+U (a fila de hoje já montada continua como está).',
      ],
    },
    {
      versao: '1.38.0', data: '23/09/2026',
      mudancas: [
        'Avisos não ficam mais um em cima do outro: todos os avisos do SmartTable saem numa pilha no canto inferior direito (o mais novo embaixo, no máximo 3), acima do aviso verde do relatório -- inclusive o progresso e os avisos do Alt+U.',
        'Painéis (Alt+M, Alt+D, Alt+O, Alt+K, Alt+L, Alt+H e o do Alerta) abrem à direita do menu lateral do CRM, em vez de por baixo dele. Recolher ou expandir o menu com um painel aberto faz o painel acompanhar na hora.',
        'O selo "SmartTable vX ✓" aparece abaixo do cabeçalho do CRM e fora do menu, em vez de por cima dos dois.',
      ],
    },
    {
      versao: '1.37.1', data: '23/09/2026',
      mudancas: [
        'Corrigido: o aviso depois do Alt+A mandava colar a imagem com Ctrl+V. Depois do Alt+S, o Ctrl+V cola o texto da primeira parte (é a segurança para o WhatsApp que abre sem texto). A imagem e a legenda ("Segue o relatório...") são coladas pelo Win+V -- o aviso agora diz isso.',
      ],
    },
    {
      versao: '1.37.0', data: '23/09/2026',
      mudancas: [
        'Mensagens do Alt+A mais curtas: antes chegavam a 7 balões e 814 caracteres; agora no máximo 4 balões e 600 caracteres, em qualquer combinação de situação (um teste confere todas).',
        'O "Segue o relatório..." virou a LEGENDA da imagem, e a situação dos títulos entra nela, resumida: uma frase só para as cores (vermelho e amarelo) e o aviso SCPC numa linha própria. No WhatsApp: a imagem e, na tela de prévia, a legenda, as duas pelo Win+V.',
        'A saudação vai no mesmo balão da primeira frase; a promessa parcial diz só quantos títulos faltam (os números já estão no relatório); "Segue o relatório atualizado da razão social X."; quando o 19º dia do SCPC se soma a outras situações, o aviso vai na versão curta.',
      ],
    },
    {
      versao: '1.36.1', data: '23/09/2026',
      mudancas: [
        'Mensagem do Alt+A no SCPC (regra de negócio nova): depois do 19º dia o cadastro continua sendo suspenso, mas o cancelamento dos faturamentos é só uma possibilidade. Do 16º ao 18º dia a frase passa a ser "após o 19º dia de atraso, o cadastro é suspenso e os faturamentos podem ser cancelados" (antes dizia que os pedidos deixavam de ser faturados). No 19º dia, a frase do último dia ganha "Após essa data, os faturamentos podem ser cancelados."',
      ],
    },
    {
      versao: '1.36.0', data: '23/09/2026',
      mudancas: [
        'Novo: "Números diferentes", ao lado do aviso "CNPJ do grupo vencido" na página do cliente. Marque quando outra razão do grupo atende num WhatsApp diferente e informe o número de cada uma (com DDD). Os números ficam salvos pra esse cliente até você desmarcar ou remover.',
        'Com números informados, o Alt+S passa a enviar em sequência: o 1º Alt+S registra o contato e abre o WhatsApp do cliente (como sempre); cada Alt+S seguinte abre o próximo número, na ordem em que você inseriu, sem registrar de novo. Um contato registrado só, no 1º envio. A página mostra qual é o próximo, com opção de cancelar os restantes.',
        'Cliente com NÃO COBRAR / CARTEIRA (ou "Não cobrar" no Alerta) não recebe nenhum envio. Sem números, ou desmarcado, o Alt+S funciona exatamente como antes.',
      ],
    },
    {
      versao: '1.35.0', data: '23/09/2026',
      mudancas: [
        'Lembrete de backup da Carteira: o histórico mora só neste navegador (limpar os dados do site ou trocar de computador leva tudo junto). Se passar 7 dias sem baixar um backup, aparece um aviso ao abrir a lista de clientes (no máximo uma vez por dia), e o painel do Alt+M mostra, em "Saúde do histórico", quando foi o último backup e pede um novo. Baixar o backup ("Baixar backup", no rodapé do painel) zera o lembrete.',
      ],
    },
    {
      versao: '1.34.1', data: '23/09/2026',
      mudancas: [
        'Sem mudança visual: o painel da Carteira (Alt+M) e os avisos que aparecem no canto da tela passam a ser anunciados corretamente por leitores de tela (painel, abas e avisos identificados como tal). Isso também permitiu testar o painel num navegador de verdade, clicando como um usuário clicaria.',
      ],
    },
    {
      versao: '1.34.0', data: '23/09/2026',
      mudancas: [
        'Carteira (Alt+M): a fotografia do dia agora grava os dados da lista EXATAMENTE como o CRM mandou, e todos os números do painel são calculados na hora de abrir. Mudar uma regra (escopo, faixas) ou corrigir um erro de conta passa a valer pra todo o histórico, sem precisar apagar nenhuma fotografia.',
        'Nenhum erro passa em silêncio: se a gravação da fotografia falhar, aparece um aviso na tela e o motivo fica no painel ("Saúde do histórico"). Dado estranho na lista (campo que sumiu ou mudou de nome, número vindo como texto, CNPJ repetido, cliente sem vencido) não impede a gravação do dia: vira um alerta visível. Dias úteis sem fotografia aparecem como lacuna.',
        'Corrigido: um único cliente com dias de atraso fracionados fazia a fotografia do dia inteiro não ser gravada; valores vindos como texto ("1.234,56") eram contados como zero; abrir o painel duas vezes seguidas empilhava dois painéis; erro ao ler o histórico aparecia como "ainda não há fotografia".',
        'Novos botões "Baixar backup" e "Restaurar backup" no rodapé do painel: guardam e trazem de volta o histórico inteiro. Restaurar nunca apaga nada e nunca troca um dia por uma versão menos completa.',
      ],
    },
    {
      versao: '1.33.1', data: '23/09/2026',
      mudancas: [
        'Carteira (Alt+M): a lista de clientes só mostra quem está devendo, então cliente que SOME da lista quitou. Na cura e na ponte, ele agora conta como "quitaram" (antes caía numa coluna "saíram", que deixava a taxa de cura perto de zero).',
        'Corrigido: na aba Régua, quem pagou tudo e sumiu da lista contava como "não pagou". Agora conta como pagou.',
        'O cartão "% da carteira em cobrança" virou "% da dívida em cobrança": a soma é do que os clientes EM ATRASO devem (quem está em dia não aparece na lista), e o cartão diz isso.',
      ],
    },
    {
      versao: '1.33.0', data: '23/09/2026',
      mudancas: [
        'Painel da Carteira (Alt+M) agora tem quatro abas: Hoje, Evolução, Resultado e Régua.',
        'Evolução: a PONTE da carteira explica por que o vencido mudou na semana (quanto entrou na cobrança, quanto pagou, quanto foi pro analista, pagamentos parciais) e fecha centavo a centavo. A cura passa a ficar gravada todo dia, com a janela real em dias, e aparece semana a semana (também no CSV).',
        'Resultado: previsão de entrada das promessas para 7 e 30 dias, usando a sua taxa real de cumprimento (por valor) dos últimos 90 dias. Promessas com data já passada ficam fora da previsão.',
        'Régua: cruza a faixa do Alt+U e a hora do primeiro contato com quem pagou em até 7 dias, separando contatados de não contatados.',
        'A fotografia do dia passa a ser a da ABERTURA (a primeira leitura completa da lista), pra comparar sempre o mesmo momento. Vencido com dia 0 saiu do painel (vai para "Fora do painel", junto com o 1º dia).',
        'O histórico da Carteira saiu do armazenamento que a fila do Alt+U usa e foi para um banco próprio do navegador (IndexedDB), com espaço pra 1 ano. Passa a guardar também os dados pra um score de pagamento no futuro (score do CRM, atraso médio, último pagamento, caução/fiador), sem CNPJ nem nome. O histórico que já existia é trazido automaticamente.',
      ],
    },
    {
      versao: '1.32.0', data: '23/09/2026',
      mudancas: [
        'Painel da Carteira (Alt+M) agora mede só o vencido que está com a cobrança: do 2º ao 20º dia de atraso. O 1º dia e quem já passou do 20º (com o analista) saíram do aging e de todos os indicadores (vencido, SCPC, cobertura, promessas, concentração) e aparecem numa linha à parte, "Fora do painel", pra que as contas continuem fechando com o CRM.',
        'Aging com as faixas 2º dia, 3–5, 6–15, 16–19 e 20º dia. A cura ganhou a coluna "Analista": dos clientes que estavam em cobrança na semana passada, quantos passaram do 20º dia sem pagar.',
        'O histórico gravado pela versão anterior (com a definição antiga) é apagado, pra tendência e setas não darem um salto falso. A primeira fotografia nova sai na próxima vez que a lista abrir.',
      ],
    },
    {
      versao: '1.31.1', data: '23/09/2026',
      mudancas: [
        'Painel da Carteira (Alt+M) ocupa menos espaço no navegador (um ano de histórico caiu de ~690 KB pra ~530 KB) e tem um teto: se passar dele, o detalhe mais antigo por cliente sai primeiro. O espaço é dividido com a fila do Alt+U, que assim nunca fica sem lugar pra gravar por causa do painel.',
      ],
    },
    {
      versao: '1.31.0', data: '23/09/2026',
      mudancas: [
        'Novo: Alt+M abre o painel da Carteira -- quanto está vencido (e que % da carteira isso é), quanto está no SCPC, promessas pendentes, cobertura (quem teve movimentação nos últimos 7 dias), concentração nos 10 maiores devedores e o aging do vencido por faixa de dias, com setas comparando com a semana passada.',
        'A fotografia da carteira é tirada sozinha uma vez por dia, quando a lista de clientes abre, e fica guardada neste navegador (sem CNPJ nem nome -- só números). Com 7 dias de histórico o painel passa a mostrar a CURA: dos clientes que estavam vencidos na semana passada, quantos pagaram, por faixa de atraso.',
        'O painel também traz o resultado da semana e do mês pela API do CRM (a mesma do Alt+D): recuperado, promessas feitas, taxa de cumprimento por valor, promessas quebradas, acordos e clientes contatados. Botão "Exportar CSV" baixa o histórico diário pra abrir no Excel ou Power BI.',
      ],
    },
    {
      versao: '1.30.0', data: '23/09/2026',
      mudancas: [
        'Régua de prioridade do Alt+U reorganizada (12 faixas): 1 Cartório último dia, 2 Cluster Novo, 3 Segundo dia, 4 Sem nenhum contato (NOVA -- cliente que ninguém nunca contatou), 5 Dia da promessa, 6 Promessa não cumprida, 7 Aviso final antes da suspensão (dia 19), 8 Antes do aviso final (NOVA -- SCPC dias 16 a 18), 9 Última movimentação há mais de um mês, 10 SCPC último dia (desceu), 11 Atraso inicial (dias 3-4), 12 Demais dias.',
        'Atraso inicial (faixa 11) agora só vale se NENHUM título do cliente tiver mais dias de atraso -- inclusive os que já estão em cartório. Quem tem um título de 3 dias e outro mais velho vai pra "Demais dias".',
        'Dentro de cada faixa a ordem agora é do contato mais ANTIGO pro mais recente (quem nunca teve contato vem primeiro). Empate no dia do último contato: mais dias de atraso primeiro.',
        'No dia da atualização, a fila por prioridade montada com a régua antiga não é retomada: o primeiro Alt+U classifica de novo com a régua nova (a barra de progresso também recomeça).',
      ],
    },
    {
      versao: '1.29.17', data: '23/09/2026',
      mudancas: [
        'Corrigido: no relatório do Alt+A/Alt+R, com razão social longa, o badge "Negativado (SCPC)" (e às vezes o saldo) quebrava em duas linhas e o texto vazava da caixa. Agora badge, saldo, datas e atraso ficam sempre numa linha só -- quem quebra é o nome do cliente.',
      ],
    },
    {
      versao: '1.29.16', data: '22/09/2026',
      mudancas: [
        'Corrigido (revisão completa do projeto): Alt+S apertado de novo enquanto o primeiro registro ainda estava sendo enviado podia registrar o MESMO contato duas vezes no CRM. Agora, com o registro em andamento, o segundo Alt+S é ignorado (aviso "Registro em andamento").',
        'Corrigido: Alt+A apertado de novo com o primeiro ainda rodando fazia tudo em dobro (clicava duas vezes em "Entrar em contato" e, com grupo econômico, abria as abas das outras razões duas vezes). Agora o segundo aperto é ignorado até o primeiro terminar.',
        'Corrigido: Alt+A apertado logo depois de abrir um cliente com grupo econômico (nos ~2 primeiros segundos) não gerava o relatório das outras razões e escrevia "razão social X" em vez de "cada razão social" -- a leitura da aba Grupo ainda não tinha terminado. Agora o Alt+A espera essa leitura (no máximo 3s).',
        'Corrigido: a mensagem do Alt+A nunca mais agradece a baixa ("Recebemos a baixa do título X, obrigado!") de um título que continua em aberto no próprio relatório -- só agradece os que sumiram de verdade.',
        'Corrigido: a fila por prioridade remontada a partir da classificação do dia (Alt+U sem refazer) trazia de volta clientes marcados "não cobrar" no botão Alerta depois da classificação, e clientes que já tiveram movimentação hoje por fora do SmartTable. Agora os dois ficam de fora, igual à fila montada do zero.',
        'Corrigido: um erro inesperado durante a classificação do Alt+U deixava o indicador "Classificando..." preso na tela e todo Alt+U seguinte respondia "já tem uma classificação em andamento" até recarregar a página.',
        'Aviso novo no console: quando não dá pra ler o usuário logado no cabeçalho do CRM, a mensagem se apresentaria com o nome padrão sem ninguém saber -- agora isso aparece no console (e no Alt+K).',
      ],
    },
    {
      versao: '1.29.15', data: '22/09/2026',
      mudancas: [
        'Corrigido no Módulo 1 (relatado pelo usuário: badge continuava torto mesmo na v1.29.14). Diagnosticado no console do operador: o CRM já carrega um html2canvas 1.x PRÓPRIO na página, e o carregador do SmartTable reaproveitava esse global em silêncio ("se já existe html2canvas, usa ele") -- por isso a versão 2.4.4 fixada na v1.29.14 nunca chegou a ser usada em produção. Agora a nossa versão é carregada DENTRO do iframe de captura (janela própria): o relatório sempre usa a 2.4.4, e o html2canvas do CRM fica intocado (não quebra o botão de Print nativo). Se o CDN estiver bloqueado, cai no html2canvas da página como plano B (relatório sai, com o visual antigo) e avisa no console. Pra conferir qual lib gerou o último relatório: __avisoCobranca.origemHtml2Canvas() no console. Validado rodando o Módulo 1 real num Chromium com um html2canvas antigo pré-carregado na página, igual ao CRM.',
      ],
    },
    {
      versao: '1.29.14', data: '22/09/2026',
      mudancas: [
        'Corrigido no Módulo 1, causa raiz de verdade (relatado pelo usuário: "continua a mesma coisa" mesmo depois de seis rodadas de ajuste de CSS no badge -- flexbox, remover inline-block, iframe, chip com span+padding, fundo no td, NBSP+line-height). Nenhuma das seis era o problema: reproduzido com Playwright + Chromium real que o defeito é um bug de renderização confirmado na lib html2canvas-pro@1.5.8 (o próprio pacote marca a série 1.5.x como deprecated, "Known rendering bugs exist") -- comparado lado a lado com o layout nativo do navegador, a 1.5.8 desenha bordas de elementos inline tortas/cortando texto, a 2.4.4 desenha igual ao navegador. Atualizada a versão da lib (HTML2CANVAS_URL) pra 2.4.4 e revertido o badge pro design original com contorno arredondado -- confirmado renderizando limpo na 2.4.4 antes de publicar.',
      ],
    },
    {
      versao: '1.29.13', data: '22/09/2026',
      mudancas: [
        'Corrigido no Módulo 1 (relatado pelo usuário: na v1.29.12 a borda do badge aparecia descolada pra cima do texto, cortando as letras no meio): causado pelo line-height:2.1 usado pra dar respiro vertical -- line-height alto infla a linha, mas a borda de um elemento inline não acompanha isso direito no html2canvas. Removido o line-height -- a borda volta a abraçar o texto rente (só o respiro horizontal dos NBSPs continua).',
      ],
    },
    {
      versao: '1.29.12', data: '22/09/2026',
      mudancas: [
        'Melhorado no Módulo 1 (relatado pelo usuário: o fundo direto no <td> da v1.29.11 corrigiu o desalinhamento, mas ficou "grudado"/sem graça, cobrindo a célula inteira): volta o badge com contorno arredondado (visual original, antes de toda a investigação), mas o respiro ao redor do texto agora é feito com espaços (NBSP) e line-height, nunca com a propriedade padding -- que se provou, em cinco rodadas de teste, ser a real causa do defeito no html2canvas (não o border-radius).',
      ],
    },
    {
      versao: '1.29.11', data: '22/09/2026',
      mudancas: [
        'Corrigido no Módulo 1, de vez (relatado pelo usuário: o chip da v1.29.10 continuava torto/cortado): o fio condutor de TODAS as tentativas com defeito (flexbox, remover inline-block, iframe, chip com span+padding) era padding num elemento <span> inline -- com ou sem border-radius, com ou sem border, sempre saía errado no html2canvas. A única versão que renderizou limpo foi texto puro sem padding (v1.29.9), e o cabeçalho da tabela (fundo colorido direto no <th>, sem span) nunca teve problema em nenhum print. O fundo do chip agora vai direto no <td> da Situação -- mesmo padrão comprovado do cabeçalho, sem span, sem padding extra.',
      ],
    },
    {
      versao: '1.29.10', data: '22/09/2026',
      mudancas: [
        'Melhorado no Módulo 1 (relatado pelo usuário, confirmando que o corte/deslocamento da v1.29.9 sumiu, mas achando o texto puro sem graça): badge da coluna "Situação" agora é um chip sólido -- fundo cheio na cor da situação, texto branco em negrito, cantos retos (sem border/border-radius, continua imune ao bug do html2canvas descrito na v1.29.9).',
      ],
    },
    {
      versao: '1.29.9', data: '22/09/2026',
      mudancas: [
        'Corrigido no Módulo 1, resolvido do zero (relatado pelo usuário: badge da coluna "Situação" continuava cortado/deslocado mesmo depois de isolar o relatório num iframe na v1.29.8): border-radius combinado com border num elemento inline é um bug conhecido e recorrente do html2canvas (várias issues abertas no projeto, em versões diferentes, nunca totalmente corrigido) -- as três correções anteriores (flexbox, remover inline-block, isolar em iframe) nunca tocavam nisso, por isso nenhuma resolvia. Trocado o badge com caixa arredondada por texto simples, negrito, na cor do rail da situação -- sem border nem border-radius, centralizado via text-align:center no <td> (texto puro é o caminho mais confiável do html2canvas).',
      ],
    },
    {
      versao: '1.29.8', data: '22/09/2026',
      mudancas: [
        'Corrigido no Módulo 1 (relatado pelo usuário, com print: badge "Em atraso" cortado e deslocado no canto direito da tabela -- piorou depois da correção da v1.29.7): a causa real nunca foi o CSS do próprio badge (nem v1.29.5 com flexbox, nem v1.29.7 removendo inline-block resolveram porque o problema não estava ali). capturarEExportar anexava o relatório direto em document.body, ou seja, DENTRO do mesmo documento da página do CRM -- como o HTML do relatório usa tags soltas (table/tr/td/span) sem classe, qualquer CSS do CRM que mire essas tags genericamente (ex.: table-layout:fixed da grade de títulos, encolhendo a coluna Situação abaixo da largura do badge) valia também pro relatório. Agora o relatório é montado dentro de um <iframe> isolado (documento separado, sem herdar CSS nenhum da página) antes de ser capturado pelo html2canvas -- fica imune a qualquer estilo do CRM, atual ou futuro.',
      ],
    },
    {
      versao: '1.29.7', data: '22/09/2026',
      mudancas: [
        'Corrigido no Módulo 1 (relatado pelo usuário: badge da coluna "Situação" continuava desalinhado à esquerda mesmo depois da correção da v1.29.5 com flexbox): a causa real não era a falta de centralização do container, era o display:inline-block do badge -- o html2canvas calcula a largura de um inline-block como se fosse a da célula inteira (em vez de abraçar só o texto), então o badge "nascia gordo" e o texto dentro dele caía à esquerda, com ou sem flexbox em volta. Removido o inline-block -- um <span> comum (inline, o padrão) sempre abraça só o conteúdo em qualquer motor de renderização, e continua aceitando padding/border/border-radius normalmente.',
      ],
    },
    {
      versao: '1.29.6', data: '22/09/2026',
      mudancas: [
        'Corrigido, PRIORIDADE TOTAL (relatado pelo usuário: "no Alt+R sempre copia na área de transferência, mas no Alt+A a maioria das vezes não vai"): o Alt+A copia a imagem do relatório e, logo em seguida, escreve a mensagem -- o que dispara um laço em segundo plano copiando cada PARTE DE TEXTO pra área de transferência (pro histórico do Win+V). Cada escrita de texto substitui o conteúdo atual, então a última parte sobrescrevia a imagem poucos segundos depois dela ter sido copiada com sucesso -- um Ctrl+V logo após o Alt+A colava texto, não a imagem. Alt+R sozinho nunca aciona esse laço, por isso nunca sofria disso. Agora, assim que o laço de texto termina, a imagem do relatório é recolocada como conteúdo atual da área de transferência (Módulo 1: recopiarUltimaImagem) -- ela continua no histórico do Win+V também, só a ordem final muda.',
      ],
    },
    {
      versao: '1.29.5', data: '22/09/2026',
      mudancas: [
        'Corrigido no Módulo 1 (relatado pelo usuário: badge da coluna "Situação" saindo desalinhado à esquerda na imagem do relatório): text-align:center na célula + display:inline-block no badge centraliza certinho em qualquer navegador normal, mas o html2canvas (a lib que captura o relatório em imagem) não respeita essa combinação de forma confiável. Centralizado com flexbox num <div> em volta do badge, que o html2canvas trata de forma mais previsível.',
        'Corrigido no Módulo 1 (relatado pelo usuário: "o relatório baixa mas às vezes não vai pra área de transferência"): navigator.clipboard.write() exige que o documento esteja em foco -- se o operador já foi pro WhatsApp Desktop (ou qualquer outra janela) enquanto o html2canvas ainda estava capturando a tela, a cópia falhava em silêncio e só o download (que não depende de foco) acontecia. Agora espera o foco voltar antes de tentar copiar, com um teto de segurança pra não travar o Alt+A/Alt+R pra sempre.',
      ],
    },
    {
      versao: '1.29.4', data: '22/09/2026',
      mudancas: [
        'Corrigido (relatado pelo usuário: "tem horas que tenho que apertar Alt+A de novo pra pegar as frases"): depois de abrir a tela de contato, o Alt+A esperava um tempo FIXO (150ms) antes de escrever a mensagem -- o mesmo problema que já tinha sido corrigido no passo do relatório (espera por sinal real, não tempo fixo), só que a correção nunca chegou até este passo. Se o modal de contato demorasse mais que 150ms pra montar a caixa de observações, a escrita rodava cedo demais, não encontrava a caixa e desistia em silêncio -- nenhuma mensagem, nenhum aviso na tela. Na segunda tentativa funcionava porque o modal já estava aberto. Agora espera a caixa aparecer de verdade antes de escrever, e avisa com um toast (não só no console) se mesmo assim não conseguir a tempo -- tanto aqui quanto no passo do relatório, que também ficava silencioso quando o teto de segurança era atingido.',
      ],
    },
    {
      versao: '1.29.3', data: '22/09/2026',
      mudancas: [
        'Revertido (pedido do usuário): a tentativa de gerar o relatório pelo botão NATIVO do CRM ("Print dos títulos vencidos", versões 1.29.0 a 1.29.2) esbarrou num erro dentro do próprio código do CRM ("Cannot read properties of null (reading \'cabecalho\')" em print-cobranca.js) que não foi possível contornar por aqui -- confirmado que acontecia de forma consistente, não só por timing. Alt+R/Alt+A voltam a gerar o relatório do jeito que já funcionava antes: botão próprio do SmartTable, captura via html2canvas. Se o CRM corrigir o problema do lado dele no futuro, dá pra reavaliar a integração nativa de novo.',
      ],
    },
    {
      versao: '1.28.2', data: '22/09/2026',
      mudancas: [
        'Corrigido (causa raiz de "mensagens intervaladas embaralhadas/duplicadas/não geradas" quando o Alt+S vinha rápido demais depois do Alt+A): a escrita de segurança do Alt+S na área de transferência rodava sem NENHUMA coordenação com o laço de cópia de partes do Alt+A, que continua em segundo plano por até ~2s. Se o Alt+S chegasse com o laço ainda no meio, as duas escritas competiam pela mesma área de transferência -- uma cópia de parte que ainda estava em voo podia sobrescrever a correção do Alt+S DEPOIS dela. Agora toda escrita passa por uma fila única, e o Alt+S cancela qualquer cópia do laço ainda pendente antes de escrever a sua, garantindo que a mensagem certa sempre fique por último.',
      ],
    },
    {
      versao: '1.28.1', data: '22/09/2026',
      mudancas: [
        'Corrigido (causa raiz do progresso não contar mesmo com o contato sendo gerado -- Alt+A + Alt+S): a marcação de "atendido hoje" usava a MESMA trava que Alt+S seta no instante do clique, antes de qualquer sucesso -- então, quase sempre, o sucesso de verdade chegava com essa trava já ocupada e era ignorado. Acontecia em praticamente todo Alt+S, não só em algum caso raro. Agora são duas travas separadas.',
        'Reforço (ainda não confirmado em produção, achado em revisão): se alguma tela do CRM tornar window.abrirWhatsAppCliente totalmente congelada (nem configurável, nem gravável), a detecção agora degrada com um aviso no console em vez de quebrar o restante da automação do Módulo 3.',
      ],
    },
    {
      versao: '1.28.0', data: '22/09/2026',
      mudancas: [
        'Novo: Console de Diagnóstico (Alt+K) -- uma janela só com módulos carregados/faltando, a posição na fila e o progresso do dia, e os avisos/erros recentes do próprio SmartTable, sem precisar abrir o DevTools. Um botão dentro dela roda a autoconferência completa (window.__conferir()) e mostra o resultado na tela.',
      ],
    },
    {
      versao: '1.27.4', data: '22/09/2026',
      mudancas: [
        'Corrigido: window.__conferir() (Módulo 8) nunca detectava módulo faltando de verdade -- ele lia uma variável (FLAGS_DOS_MODULOS) que tinha sido removida do Módulo 6 numa limpeza anterior, então sempre caía num aviso genérico ("Módulo 6 não carregou") em vez de checar a lista real. Agora usa o mesmo registro central que todo o resto do sistema já usa.',
      ],
    },
    {
      versao: '1.27.3', data: '21/09/2026',
      mudancas: [
        'Corrigido: em pelo menos uma tela do CRM, a detecção de sucesso do registro não conseguia se proteger contra a página redefinir a função do WhatsApp depois (erro real no console: "Cannot redefine property"). Agora, além de tentar reagir na hora, o SmartTable confere periodicamente (a cada fração de segundo, sem custo perceptível) se a função continua sob vigilância, e reinstala sozinho se a página trocar -- funciona mesmo quando o outro método não é possível.',
      ],
    },
    {
      versao: '1.27.2', data: '21/09/2026',
      mudancas: [
        'Corrigido: as mensagens em partes (Alt+A) às vezes vinham com frase faltando ou duplicada no histórico do Win+V. Causa: copiar pra área de transferência exige a aba em foco, e o operador com frequência já tinha ido pro WhatsApp nesse meio tempo -- as últimas cópias falhavam em silêncio. Agora, se o foco se perder no meio da cópia, ela pausa e retoma sozinha quando você volta pra aba, sem perder nem repetir nenhuma parte.',
      ],
    },
    {
      versao: '1.27.1', data: '21/09/2026',
      mudancas: [
        'Corrigido: mesmo com a correção anterior, alguns registros continuavam sem marcar "atendido hoje" -- a tela do CRM provavelmente redefine a função que abre o WhatsApp em algum momento (ex.: reabrir o modal), o que apagava nossa detecção em silêncio. Agora a detecção sobrevive a quantas vezes a página quiser redefinir essa função. Também aparece um aviso "✓ Sucesso do registro detectado" no console (F12) na hora do registro, pra dar pra conferir na hora em vez de precisar rodar diagnóstico depois.',
      ],
    },
    {
      versao: '1.27.0', data: '21/09/2026',
      mudancas: [
        'Alt+A não escreve mais a mensagem inteira num bloco só -- ela sai em partes (uma por assunto: saudação, contexto, relatório, situação, pergunta final).',
        'A caixa de observações (e o que o Alt+S manda pro WhatsApp) agora tem só a primeira parte (a saudação); as demais são copiadas em sequência pra área de transferência -- use o histórico do Windows (Win+V) pra colar cada uma como seu próprio balão.',
        'A imagem do relatório continua exatamente como antes (Alt+R, cópia automática) -- ela também fica disponível no histórico do Win+V junto com as partes de texto.',
      ],
    },
    {
      versao: '1.26.0', data: '21/09/2026',
      mudancas: [
        'Corrigido (causa raiz da série de bugs no progresso da fila): por padrão, "Registrar e Enviar" abre o WhatsApp Desktop sem abrir nenhuma aba nova -- a detecção de sucesso só sabia observar aba nova, então nunca disparava nesse caminho (o mais comum), e o cliente nunca era marcado como atendido. Agora a detecção observa o instante certo, funciona nos dois modos (Desktop e WhatsApp Web) e não depende mais de como o botão foi clicado.',
      ],
    },
    {
      versao: '1.25.1', data: '21/09/2026',
      mudancas: [
        'Corrigido: o painel de progresso ficava travado em "indisponível" o dia inteiro se a primeira coisa que o Alt+U fizesse no dia fosse RETOMAR uma fila já em andamento (em vez de montar uma nova) -- agora retomar também garante que existe um retrato do dia pra contar em cima.',
      ],
    },
    {
      versao: '1.25.0', data: '21/09/2026',
      mudancas: [
        'O painel de progresso da fila (borda direita) agora mostra "Cobrando agora: <faixa>" quando você está num cliente que faz parte da fila de hoje, e destaca a barra da faixa correspondente.',
        'O "total" de cada faixa no painel de progresso fica travado no resultado da PRIMEIRA fila por prioridade do dia -- Shift+Alt+U (reclassificar) ou retomar a fila mais tarde não mudam mais os números já mostrados. Só o "cobrados" continua ao vivo. Reseta sozinho na primeira fila do dia seguinte.',
      ],
    },
    {
      versao: '1.24.2', data: '21/09/2026',
      mudancas: [
        'Corrigido: a barra de progresso da fila (painel discreto na borda direita) não contava um cliente que você tinha acabado de mandar WhatsApp -- se você chegou nele por qualquer caminho fora do "Próximo"/"Voltar" do SmartTable (ex.: o Fluxo de Cobrança nativo do CRM), o sistema estava creditando o cliente ONDE A FILA TINHA PARADO, não o que você realmente atendeu.',
      ],
    },
    {
      versao: '1.24.1', data: '21/09/2026',
      mudancas: [
        'Corrigido: depois de ancorar os botões da fila dentro da tela do CRM (versão anterior), "Continuar fila anterior" e os outros botões da fila pararam de navegar pra qualquer cliente -- só davam reload na página. O clique estava sendo "roubado" por um formulário do CRM que fica por trás desses botões.',
      ],
    },
    {
      versao: '1.24.0', data: '21/09/2026',
      mudancas: [
        'Corrigido: a posição da fila (Fila: X/Y) mudava sozinha sempre que você abria um cliente que já estava na fila só pra conferir algo -- agora só muda de verdade quando você usa "Próximo"/"Voltar".',
        'Alt+U (retomar a fila de hoje) agora também tira, na hora, quem já teve movimentação hoje no CRM -- dá pra "atualizar" a fila a qualquer momento sem precisar de um Shift+Alt+U completo (que reabre todas as abas).',
        'Gerar Relatório, Iniciar Fila de Atendimento, o painel de Voltar/Próximo/Encerrar e Continuar fila anterior deixaram de flutuar por cima da tela -- agora tentam se encaixar em pontos naturais do layout do CRM (cai pro botão flutuante de antes se não encontrar onde encaixar).',
      ],
    },
    {
      versao: '1.22.1', data: '18/09/2026',
      mudancas: [
        'Bastidores: a lista de "quais módulos existem" (usada só no diagnóstico do console) deixou de ser copiada à mão -- cada módulo se anuncia sozinho agora. Sem mudança visível pra quem usa.',
      ],
    },
    {
      versao: '1.22.0', data: '18/09/2026',
      mudancas: [
        'O botão "Alerta" agora entra dentro do card do cliente, logo depois do botão "Responsável financeiro" -- some o problema de posição de vez. Sem essa referência na página, ainda cai pro botão flutuante de antes.',
        'Corrigido: entrar num cliente marcado "não cobrar" não mostrava aviso nenhum. Agora o aviso aparece sempre que houver "não cobrar" e/ou observação ativos -- antes só avisava com observação sozinha.',
      ],
    },
    {
      versao: '1.21.1', data: '18/09/2026',
      mudancas: [
        'Corrigido: o botão "Alerta" nascia invisível -- o cabeçalho do CRM cobre a tela inteira até 80px do topo, no mesmo z-index dos modais, e escondia o botão por completo. Movido pra baixo do cabeçalho.',
      ],
    },
    {
      versao: '1.21.0', data: '18/09/2026',
      mudancas: [
        'Novo: botão "Alerta" na página do cliente -- marca "não cobrar" por um número de dias (padrão 1, esse cliente some da fila por prioridade enquanto durar) e/ou uma observação livre.',
        'Cliente com observação mas sem "não cobrar" marcado recebe um aviso automático, um pouco acima do centro da tela, toda vez que a página dele é aberta.',
      ],
    },
    {
      versao: '1.20.0', data: '18/09/2026',
      mudancas: [
        'Corrigido: Cluster Novo com título já em cartório era excluído da fila por prioridade por causa do teto de dias de atraso -- agora aparece sempre, porque é a cobrança quem bloqueia o faturamento desse cliente.',
      ],
    },
    {
      versao: '1.19.0', data: '18/09/2026',
      mudancas: [
        'Novo: um botão discreto na borda direita da tela mostra o progresso da fila de hoje, uma barra por prioridade (ex.: 23/56 cobrados).',
        'Não é atalho de teclado de propósito -- é um botão, sempre no mesmo lugar, quase invisível até passar o mouse.',
      ],
    },
    {
      versao: '1.18.1', data: '18/09/2026',
      mudancas: [
        'Corrigido: depois de terminar a fila, o Alt+U remontava a MESMA lista do dia -- incluindo todo mundo que você já tinha cobrado.',
        'Corrigido: remontar a fila gravava uma segunda atribuição do dia no diário, o que fazia o alarme de repetição disparar à toa.',
      ],
    },
    {
      versao: '1.18.0', data: '18/09/2026',
      mudancas: [
        'As frases da cobrança passam a variar: cada papel tem 2 a 4 versões, escolhidas por cliente e por dia.',
        'O mesmo cliente não lê mais a mesma pergunta final todo dia -- antes 83% das mensagens terminavam igual.',
        'Dentro do mesmo dia a frase NÃO muda: apertar Alt+A duas vezes no mesmo cliente dá o mesmo texto.',
      ],
    },
    {
      versao: '1.17.0', data: '18/09/2026',
      mudancas: [
        'A classificação da fila passa a abrir 4 abas de fundo ao mesmo tempo, em vez de uma por vez: de ~4 minutos para ~1.',
        'O resultado fica guardado no dia. Alt+U monta a fila do que já foi classificado, sem revisitar ninguém.',
        'Shift+Alt+U continua refazendo tudo do zero quando você quiser.',
      ],
    },
    {
      versao: '1.16.0', data: '18/09/2026',
      mudancas: [
        'Alt+U agora CONTINUA a fila de hoje em vez de refazer tudo -- ele volta direto pro cliente onde você parou.',
        'Shift+Alt+U refaz a fila do zero, quando você quiser mesmo. Refazer já tira quem foi contatado hoje.',
        'Antes, apertar Alt+U às 14h revisitava ~140 clientes e ainda apagava a fila da manhã com a sua posição nela.',
      ],
    },
    {
      versao: '1.15.1', data: '18/09/2026',
      mudancas: [
        'Corrigido: os painéis de Ajuda, Novidades, Configurações e Entrou na semana abriam todos no mesmo canto, um por cima do outro.',
        'Agora abrir um fecha os outros -- só um painel flutuante na tela por vez.',
      ],
    },
    {
      versao: '1.15.0', data: '18/09/2026',
      mudancas: [
        'O Alt+D passa a mostrar o Total recuperado: depósitos + promessas cumpridas, por pessoa e somando os dois.',
        'As duas parcelas continuam na tela separadas, pra dar pra conferir o total contra as origens dele.',
      ],
    },
    {
      versao: '1.14.0', data: '18/09/2026',
      mudancas: [
        'O banner de grupo econômico saiu: o próprio CRM passou a avisar ("1 CNPJ do grupo vencido", na página do cliente).',
        'A detecção continua igual -- o Alt+G, a frase do relatório e a fila por prioridade não mudam em nada.',
        'O que o aviso do CRM não diz (quem e quanto) continua a uma tecla: Alt+G abre todas as razões com vencido.',
      ],
    },
    {
      versao: '1.13.0', data: '18/09/2026',
      mudancas: [
        'Novo atalho Alt+D: quanto entrou na semana vigente (sábado a sexta), seu e da Bianca, sem sair da página.',
        'Sai do dashboard consolidado do próprio CRM -- é o primeiro número financeiro que o SmartTable mostra sem inferir nada.',
        'São DOIS números: Depósitos (recuperado por negociações) e Promessas cumpridas (recuperado por promessas da cobrança). Eles não se somam.',
      ],
    },
    {
      versao: '1.12.0', data: '17/09/2026',
      mudancas: [
        'Novo atalho Alt+O: painel de configurações com interruptores, que valem na hora e ficam salvos neste navegador.',
        'Primeiro interruptor: "Enviar pelo WhatsApp Web" -- a mensagem abre em web.whatsapp.com numa aba fixa, em vez do app Desktop.',
        'Serve pra atender pela conta de outra pessoa sem desvincular a sua do app. Desligado por padrão: nada muda pra quem não mexer.',
      ],
    },
    {
      versao: '1.11.2', data: '17/09/2026',
      mudancas: [
        'Corrigido: ao FECHAR a barra de navegação rápida, o alerta de grupo não subia junto e ficava com um vão.',
      ],
    },
    {
      versao: '1.11.1', data: '17/09/2026',
      mudancas: [
        'Corrigido: o alerta de grupo econômico existia mas ficava escondido atrás da barra de navegação rápida do CRM.',
        'Ele agora se posiciona abaixo da área fixa inteira do topo, e acompanha quando você abre ou fecha essa barra.',
      ],
    },
    {
      versao: '1.11.0', data: '17/09/2026',
      mudancas: [
        'Novos window.__diag.fila() e window.__diag.grupo(): diagnósticos que já saem CENSURADOS, sem CNPJ, razão social nem valor.',
        'A exportação do diário passa a ser censurada por padrão -- o arquivo é justamente o que vira anexo de e-mail.',
      ],
    },
    {
      versao: '1.10.0', data: '17/09/2026',
      mudancas: [
        'Novo window.__conferir() no console: checa a fila, o diário e o contexto contra dado REAL e aponta o que estiver inconsistente.',
        'É a resposta aos bugs que a suíte não pegava -- eles viviam em código que abre aba de fundo e só quebra com dado de verdade.',
      ],
    },
    {
      versao: '1.9.2', data: '17/09/2026',
      mudancas: [
        'Corrigido: cada Alt+U gravava a fila DUAS vezes no diário, o que dobrava "na fila" e derrubava a taxa de contato pela metade.',
        'A análise passa a agrupar atribuições repetidas do mesmo dia -- rodar o Alt+U mais de uma vez por dia não distorce mais os números.',
      ],
    },
    {
      versao: '1.9.1', data: '17/09/2026',
      mudancas: [
        'Registrado que o 5º dia de atraso cai em "Demais dias" DE PROPÓSITO -- é a régua como foi desenhada, não uma faixa esquecida.',
      ],
    },
    {
      versao: '1.9.0', data: '17/09/2026',
      mudancas: [
        'Novo atalho Alt+L: mostra este log de atualização, com o que chegou desde a sua última leitura marcado como NOVO.',
      ],
    },
    {
      versao: '1.8.0', data: '17/09/2026',
      mudancas: [
        'A fila do Alt+U volta a sair 100% na ordem da régua -- o sorteio de posição que reordenava 1 em cada 5 clientes foi desligado.',
        'O diário continua gravando tudo; só a comparação "a ordem da régua ajuda?" fica em suspenso.',
      ],
    },
    {
      versao: '1.7.0', data: '17/09/2026',
      mudancas: [
        'Corrigido: o sorteio de posição nunca alcançava o fim da fila, o que enviesava a medição a favor da régua.',
      ],
    },
    {
      versao: '1.6.0', data: '17/09/2026',
      mudancas: [
        'Cliente que prometeu pagar HOJE não recebe mais "Podemos agendar para hoje?" -- agora pede o comprovante.',
        'Pagamento parcial passa a pedir "Consegue quitar o restante hoje?" em vez de falar do débito como se nada tivesse sido pago.',
      ],
    },
    {
      versao: '1.5.1', data: '17/09/2026',
      mudancas: [
        'Corrigido: o Alt+A às vezes não gerava o relatório. Agora ele espera a geração TERMINAR antes de abrir a tela de contato.',
        'Efeito colateral: a tela de contato abre alguns segundos depois no primeiro Alt+A do dia. É o preço de não perder o relatório.',
      ],
    },
    {
      versao: '1.5.0', data: '17/09/2026',
      mudancas: [
        'Novo diário de cobrança: registra a fila, a cobrança enviada e a baixa detectada.',
        'Veja a análise com window.__diario.relatorio() no console.',
      ],
    },
    {
      versao: '1.4.0', data: '17/09/2026',
      mudancas: [
        'Corrigido: o relatório era omitido por engano quando um título vencia no mesmo dia do último contato.',
        'Corrigido: o agradecimento de pagamento sumia se você recarregasse a página antes do Alt+A.',
        'Corrigido: um saldo ilegível virava R$ 0,00 em silêncio na mensagem. Agora a variável fica visível e avisa.',
        'Alt+B passa a fechar a própria busca rápida.',
      ],
    },
    {
      versao: '1.3.0', data: '16/09/2026',
      mudancas: [
        'As mensagens passam a se apresentar com o nome de quem está logado no CRM, não com um nome fixo no código.',
        'A régua de "nunca contatado por mim" também segue o usuário logado.',
      ],
    },
    {
      versao: '1.1.0', data: '16/09/2026',
      mudancas: [
        'Cliente já contatado por outro negociador, mas nunca por você, recebe a linha de apresentação.',
      ],
    },
  ];

  // Congelado: o painel só lê; ninguém reescreve o histórico em tempo de execução.
  window.__logAtualizacoes = Object.freeze(LOG_ATUALIZACOES.map((e) => Object.freeze({ ...e, mudancas: Object.freeze([...e.mudancas]) })));
})();
