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
 * Só as versões de 1.100.0 em diante moram aqui. As de 1.1.0 a 1.99.0 (~100 KB de texto, que era carregado em toda página) foram para
 * docs/historico/versoes-1.1-a-1.99.md na v1.144.0, decisão do usuário (o painel Alt+L e o Guia deixam de listá-las).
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
      versao: '1.172.0', data: '17/12/2026',
      mudancas: [
        'Novo botão "📊 Ler desfecho" na barra da lista de clientes (ao lado de Exportar e Importar). Escolhe um lote já exportado, lê devagar a página de cada cliente (só leitura, nada é gravado no CRM) e baixa um arquivo só com números: em que dia (corrido e útil, a contar do dia do contato) cada pagamento aconteceu, quantos títulos, quantos seguem em aberto e o quartil do valor pago. Sem nome, CNPJ nem valor exato. Para a análise de padrões da cobrança: o arquivo é juntado à ficha no PC.',
        'Para o ensaio do dia real do pagamento: na página de UM cliente, o comando window.__retornosDesfecho.diagnosticoDaPagina() no console mostra só as datas dos pagamentos (dias atrás e dia da semana).',
      ],
    },
    {
      versao: '1.171.2', data: '17/12/2026',
      mudancas: [
        'Corrigido o agradecimento de pagamento do Alt+A (e, junto, a retomada "contato de ontem" e a omissão do relatório no recontato), que tinham parado de aparecer. O CRM passou a marcar como "não efetivo" todo contato de resultado Registro (o que o Alt+S grava), e o script só reconhecia o contato de ontem se fosse efetivo. Agora o Registro volta a contar.',
      ],
    },
    {
      versao: '1.171.1', data: '15/12/2026',
      mudancas: [
        'Corrigido o Alt+B: ele deixou de abrir o cliente direto e caía sempre na lista do CRM. O CRM passou a entregar a lista de clientes por outro caminho (/crm/clientes/dados, em vez de embutida na página), e o script procurava no lugar antigo. Agora lê do endereço novo. Pelo mesmo motivo voltam a funcionar tudo que lê a lista: fila por prioridade (Alt+U), diário, lembretes de bloqueio, aviso de suspensão, checagem de retornos, exportar e importar retornos e o plano da carteira.',
      ],
    },
    {
      versao: '1.171.0', data: '15/12/2026',
      mudancas: [
        'O botão "Continuar fila anterior" foi removido (pedido do usuário: "remover de vez"). Ele era da fila do Alt+I, que já tinha sido excluída, e agora aparecia também na barra dos títulos da tela do cliente. Nada mais mudou na fila: o chip "Minha fila X de Y" / "Fora da fila", o painel Voltar/Próximo, o Alt+P/Alt+V e o Alt+U (que retoma a fila de hoje sozinho) seguem como estavam.',
      ],
    },
    {
      versao: '1.170.2', data: '15/12/2026',
      mudancas: [
        'Corrigido o botão "Plano": ele aparecia solto no canto da lista de clientes. O script achava que estava na tela de um cliente só porque o endereço tinha "cnpj" (a busca da lista também põe isso). Agora o Plano e o atalho Shift+Alt+P só existem na tela do cliente.',
      ],
    },
    {
      versao: '1.170.1', data: '15/12/2026',
      mudancas: [
        'Corrigido o perfil do cliente depois que o CRM mudou a tela: a faixa dos sete valores (Total vencido, Vencido negociado, Vencido não negociado, Atraso atual e os demais) aparecia espremida e com texto sobreposto. O CRM colocou o novo botão "Print do resumo" junto dessa faixa e o Retorno Rápido passou a tratar os dois como se fossem a faixa. Agora ele reconhece a faixa pelos próprios cartões, e o botão do CRM fica onde o CRM o pôs.',
      ],
    },
    {
      versao: '1.170.0', data: '15/12/2026',
      mudancas: [
        'Retornos do WhatsApp (análise de padrões): ao registrar e enviar um contato, o SmartTable passa a guardar, só neste navegador, a faixa da régua do Alt+U do cliente, o valor vencido e qual variante de cada frase do catálogo de mensagens saiu (a chave e o número da variante, nunca o texto) com a revisão do catálogo. Isso vai no arquivo "Exportar contatados" que o coletor lê. Nada muda na tela, no texto das mensagens nem no que é enviado.',
      ],
    },
    {
      versao: '1.169.0', data: '15/12/2026',
      mudancas: [
        'Painel da Carteira removido (pedido do usuário: "eu não uso mais o Alt+M"): o atalho Alt+M, o painel, a fotografia diária da lista de clientes, os lembretes de backup do histórico e o botão de backup deixaram de existir. O Alt+M agora não faz nada. O histórico que o painel guardou no navegador (banco "smarttable_carteira") continua lá, parado e sem uso; se quiser apagar, use o passo descrito em docs/pendencias.md.',
        'Nada mais mudou para você: o Alt+D (recebido na semana), o Alt+U (fila), o Alt+E (lembretes de bloqueio, que mantêm as regras e os estados já gravados) e o Alt+A seguem como estavam.',
      ],
    },
    {
      versao: '1.168.0', data: '14/12/2026',
      mudancas: [
        'Clientes sem dívida: na página /crm/clientes-sem-divida, o novo botão "➕ Cadastrar vários" (ao lado de "Cadastrar exceção") cadastra muitos clientes de uma vez. Você cola os CNPJs (um por linha), o SmartTable busca cada um no CRM e mostra uma prévia (novos, já na lista, inativos, não achados) sem gravar nada; só depois da sua confirmação ele cadastra, um por vez, e no fim confere na lista do CRM. Para quando o CRM recusa três seguidos ou não confirma um cadastro. Clientes inativos não são reativados nem recadastrados.',
      ],
    },
    {
      versao: '1.167.0', data: '14/12/2026',
      mudancas: [
        'Relatório (Alt+R) no formato Celular com 11 ou mais títulos (uma linha por título): a parcela agora aparece junto do número do título, no formato "80007 / 3", na própria coluna Título (sem coluna nova). Com até 10 títulos, que saem em cards ou lista compacta, a parcela já aparecia e não mudou.',
      ],
    },
    {
      versao: '1.166.1', data: '14/12/2026',
      mudancas: [
        'Importar retornos (ajustes da revisão): a prévia agora avisa que o ensaio só prova que a página do cliente que saiu da lista abre e tem o formulário, não que é a do cliente certo, e recomenda gravar de 1 a 3 desses primeiro e conferir a aba Contatos. O número de "abertos pelo endereço guardado" conta só os que serão abertos agora. Quando o código do cliente existe mas o endereço não pôde ser montado, a mensagem diz isso (antes dizia que o lote não tinha o endereço). Lote sem a data do contato só é bloqueado se alguém for registrado, e a tabela do navegador sem essa data é trocada pela recuperada do arquivo de contatados.',
      ],
    },
    {
      versao: '1.166.0', data: '11/12/2026',
      mudancas: [
        'Relatório (Alt+R) no formato Celular: o modelo de uma linha por título (título, vencimento, saldo e atraso, com a legenda embaixo) agora só é usado com mais de 10 títulos vencidos, ou seja, a partir de 11. De 6 a 10 títulos o relatório sai em lista compacta; até 5, em cards.',
      ],
    },
    {
      versao: '1.165.0', data: '11/12/2026',
      mudancas: [
        'Relatório (Alt+R), os dois formatos: sem vão entre os títulos. Cada título tem a barra de cor contínua de ponta a ponta e só um filete fino separa um do outro (antes havia um vão e a barra era cortada); no Celular com 8 ou mais títulos nem o filete: só a mudança de cor separa as linhas. "1 dia" agora aparece no singular (antes saía "1 dias"). As cores do relatório ficaram mais fortes na barra e no fundo, com os mesmos matizes (vermelho segue vermelho, âmbar segue âmbar); o contraste é conferido por teste, e a barra do aviso de último dia acompanha. A tela do CRM não mudou de cor.',
        'Relatório no formato Celular: a data do título agora vem com "Venc."; até 5 títulos saem em cards, 6 e 7 em lista compacta e, de 8 em diante (sem limite), uma linha por título (título, vencimento, saldo e atraso, com a razão social numa segunda linha quando há mais de uma), com a legenda das cores em lista logo abaixo. Cabeçalho: com uma razão social, só o nome dela; com duas ou mais, sem cabeçalho.',
      ],
    },
    {
      versao: '1.164.0', data: '11/12/2026',
      mudancas: [
        'Importar retornos: cliente que quitou e saiu da lista do CRM antes da importação agora pode ser registrado. Na hora do contato, o SmartTable passa a guardar (só neste navegador) o código da página do cliente, e a importação abre a página por esse código quando o cliente não está mais na lista. A prévia avisa quantos serão abertos assim (rode o ensaio antes) e, para os que não têm o código guardado, mostra um bloco com os apelidos para você registrar à mão.',
      ],
    },
    {
      versao: '1.163.0', data: '11/12/2026',
      mudancas: [
        'Importar retornos: o texto gravado no CRM não começa mais com "Retorno WhatsApp:"; começa com o dia do contato em dia/mês, por exemplo "10/12: Disse que paga na sexta." (o dia do lote; o CRM carimba a data de hoje). Lote sem a data do contato na tabela de apelidos é bloqueado.',
      ],
    },
    {
      versao: '1.162.0', data: '11/12/2026',
      mudancas: [
        'Importar retornos: quem não respondeu no WhatsApp ("sem retorno") deixou de ser registrado no CRM. Só quem respondeu é gravado. A prévia mostra "Sem retorno, não vão ao CRM: N" e o motivo de cada um.',
      ],
    },
    {
      versao: '1.161.0', data: '10/12/2026',
      mudancas: [
        'Exportar contatados: o painel ganhou a escolha "Hoje" ou "Último dia útil" (na segunda-feira, a sexta; considera os feriados do aviso de cobrança). Com o último dia útil marcado, o painel mostra o dia e as contagens dele e "Gerar arquivo" baixa o lote desse dia, para o coletor ler na manhã seguinte. O painel abre sempre em "Hoje".',
      ],
    },
    {
      versao: '1.160.0', data: '10/12/2026',
      mudancas: [
        'Aviso "Verificar no banco": em vez de esperar 10 dias de atraso, avisa quando o título de cliente de cartório foge do prazo e continua em cobrança: a partir do 1º dia útil depois do último dia para pagamento, e do 2º dia útil depois dele quando o portador é o Itaú. O texto do aviso mudou para "Estes títulos passaram do prazo de encaminhamento ao cartório e continuam em cobrança."',
      ],
    },
    {
      versao: '1.159.1', data: '09/12/2026',
      mudancas: [
        'Importar retornos: o CRM real recarrega a página do cliente depois de Salvar, e o importador entendia isso como "não confirmado" e parava na primeira gravação, mesmo com o contato já registrado. Agora ele guarda a contagem de contatos de antes do clique e, depois da recarga, confere a aba Contatos do cliente (voltando à página dele, se preciso) antes de dar como gravado. Continua sem repetir nenhum clique em Salvar; sem prova na aba, a fila para e manda conferir.',
      ],
    },
    {
      versao: '1.159.0', data: '08/12/2026',
      mudancas: [
        'Novo botão "📥 Importar retornos" na barra da lista de clientes, ao lado de "📤 Exportar contatados". Você escolhe o status_<lote>.json e os resumos da IA; o SmartTable confere tudo (lote, versão, apelidos) e, se algo estiver errado, não grava nada e diz o motivo. Mostra a prévia de cada cliente com o texto que será registrado e, depois da sua confirmação, registra o retorno de cada cliente pela tela dele (formulário de contato do CRM), conferindo na aba Contatos. O ENSAIO vem ligado: percorre os clientes sem gravar nada; a gravação real pede uma segunda confirmação. Tem botão Parar, limite de 250 registros por execução e histórico para nunca gravar o mesmo cliente duas vezes. O resumo da IA vai com os marcadores como estão (ex.: [TELEFONE]). Se este navegador perdeu a tabela de apelidos, escolha também o contatados_hoje_<lote>.json para recuperá-la. Antes da primeira gravação real, valide com a TI ou o responsável pelo CRM.',
      ],
    },
    {
      versao: '1.158.1', data: '07/12/2026',
      mudancas: [
        'Exportar contatados: o arquivo saía sem a razão social e a fantasia do cliente, porque a lista de clientes do CRM não existe na tela do cliente, onde o contato é feito. Agora esses nomes são lidos da lista no momento de exportar (o botão fica na lista), e o painel avisa quantas linhas ficaram sem nome. Cliente que já quitou e saiu da lista continua sem nome.',
      ],
    },
    {
      versao: '1.158.0', data: '07/12/2026',
      mudancas: [
        'Novo botão "📤 Exportar contatados" na barra da lista de clientes, ao lado de "Alertas gerais". Abre um painel com quantos contatos de hoje têm o número capturado, quais ficam de fora e o nome do lote; "Gerar arquivo" baixa o contatados_hoje_<lote>.json para o leitor de respostas do WhatsApp (guarde o arquivo só neste computador). Para isso, a cada contato pelo WhatsApp (Alt+S ou o botão da página) o SmartTable passa a guardar, só neste navegador e por 7 dias, o número usado no link e uma impressão digital do texto da primeira parte (o texto em si não é guardado). Nada muda no envio.',
      ],
    },
    {
      versao: '1.157.0', data: '07/12/2026',
      mudancas: [
        'Busca rápida (Alt+B) vinda do WhatsApp: quando a busca pela razão social, pelo nome da conversa ou pela primeira palavra acha um só cliente, ele agora abre direto, como já acontecia com o telefone e a raiz do CNPJ. Antes aparecia uma lista pedindo conferência. Com mais de um cliente, a lista com o aviso de conferência continua igual.',
      ],
    },
    {
      versao: '1.156.1', data: '07/12/2026',
      mudancas: [
        'Busca rápida (Alt+B) vinda do WhatsApp: se a busca por telefone não terminar (tempo esgotado ou falha ao consultar a lista do CRM), ela agora segue para a raiz do CNPJ, a razão social e a primeira palavra, em vez de parar. O aviso diz "A busca pelo telefone não terminou (...)" e, se nada for achado, o aviso final lembra que o telefone não foi concluído.',
        'Botão do WhatsApp Desktop (atualize a ponte para a versão 0.5.2): se a aba do CRM aberta recebe o pedido mas o SmartTable não consegue abrir a busca, o botão passa a abrir uma aba nova em vez de dar o clique por atendido; e ele espera mais tempo pela confirmação, para a busca não rodar em duas abas.',
      ],
    },
    {
      versao: '1.156.0', data: '04/12/2026',
      mudancas: [
        'Busca rápida (Alt+B) em cascata quando ela vem do WhatsApp: se o telefone não achar ninguém, tenta a raiz do CNPJ; se ela também não achar (ou o CNPJ do nome da conversa estiver errado), tenta a razão social (ou o nome da conversa) e, por último, a primeira palavra. Cada termo só é tentado se o anterior não achou nenhum cliente. Falha de rede não pula para o próximo termo.',
        'Achado pela razão social, pelo nome ou pela primeira palavra NUNCA abre o cliente direto, nem com um só resultado: aparece a lista com o aviso "Achado pela razão social: confira se é o cliente certo antes de abrir.", porque o nome pode bater com outra empresa. Achado pelo telefone ou pela raiz do CNPJ abre direto, como antes.',
        'Sem ninguém em nenhum termo, o aviso diz quais foram tentados ("Nenhum cliente encontrado pelo telefone, pela raiz do CNPJ nem pela razão social."). Se a busca por telefone ficou incompleta (fichas não lidas), o aviso avisa que a ausência não é conclusiva.',
        'Vale para o botão da ponte do WhatsApp Web (atualize a ponte para a versão 0.4.0) e para o botão do WhatsApp Desktop em Python, que usa a mesma ponte. Digitar no campo da busca encerra a cascata.',
      ],
    },
    {
      versao: '1.155.0', data: '04/12/2026',
      mudancas: [
        'O ícone de download do "Nome padronizado" agora também funciona só com o Celular do cadastro da empresa (campo "Celular"), mesmo sem Celular Responsável ou sem responsável cadastrado.',
        'Quando o cliente tem os DOIS celulares (Responsável e Cadastro, números diferentes), o ícone abre um menu pequeno: Responsável, Cadastro ou Os dois. "Os dois" baixa um único CSV com os dois contatos, no formato do Google Contacts. O menu mostra só o DDD e os 4 últimos dígitos.',
        'O contato do Celular do cadastro leva o nome padronizado sem o nome do responsável (o número não é dele). Se o responsável não tem nome e os dois vão juntos, o do cadastro termina em "- Empresa" para os dois nomes não ficarem iguais. Os dois campos com o mesmo número valem um contato só.',
      ],
    },
    {
      versao: '1.154.0', data: '04/12/2026',
      mudancas: [
        'Novo ícone de download ao lado do ícone de copiar, no "Nome padronizado" do perfil: baixa um CSV com o nome padronizado e o Celular Responsável (como +55 DD 9XXXX-XXXX), pronto para importar no Google Contacts.',
        'O arquivo só é gerado quando está tudo certo. Se faltar a razão social ou a raiz do CNPJ, ou se o Celular Responsável estiver vazio, for fixo ou inválido, o ícone fica apagado, o motivo aparece ao passar o mouse e nada é baixado.',
        'Celular no formato antigo de 8 dígitos (6 a 9) ganha o 9 na frente, a mesma regra do WhatsApp e do Celular no Systêxtil. Fixo nunca entra.',
      ],
    },
    {
      versao: '1.153.0', data: '03/12/2026',
      mudancas: [
        'O aviso "SmartTable vX ✓" no canto da tela aparece só na primeira vez que uma versão nova carrega; nos F5 seguintes, não.',
      ],
    },
    {
      versao: '1.152.1', data: '03/12/2026',
      mudancas: [
        'As cores dos cartões de valores acompanham o valor: se o número muda sem recarregar a página, o destaque vermelho ou tracejado sai quando deixa de valer.',
        '"Atraso Atual" só fica amarelo quando há atraso; com 0 dias fica tracejado, como os outros cartões zerados.',
        'Na grade de contato, um campo novo que o CRM venha a mostrar aparece com o nome escrito como no CRM (siglas como "CPF" ficam intactas).',
        'As frases fixadas sempre recolhem quando o botão "Frases fixadas" está fechado.',
      ],
    },
    {
      versao: '1.152.0', data: '03/12/2026',
      mudancas: [
        'O botão "Preparar 2ª via" foi para a barra de filtros dos títulos, logo antes de "Desmarcar todos", no mesmo estilo dos botões vizinhos. Se o CRM redesenhar a barra, o botão volta sozinho. Sem essa barra, ele fica acima da tabela, como antes.',
        'Barra de filtros mais limpa: sumiu a palavra "Filtros", e o contador de títulos e os nomes dos filtros ficam em letra normal.',
        'A barra de filtros e a tabela de títulos passam a usar a mesma fonte (Inter) do resto do CRM; os números da tabela continuam na fonte de números.',
      ],
    },
    {
      versao: '1.151.1', data: '03/12/2026',
      mudancas: [
        'Corrigido o botão "Frases fixadas" do Registro rápido: ele aparecia azul-escuro com letra escura, quase ilegível. Voltou ao fundo branco com letra escura.',
      ],
    },
    {
      versao: '1.151.0', data: '03/12/2026',
      mudancas: [
        'A fila agora diz "Minha fila X de Y" (o número em destaque), num chip amarelo, afastado do paginador do CRM.',
        'Se você abrir um cliente que não está na sua fila, o chip não some mais: fica como "Fora da fila" (cinza, borda tracejada), com as setas e o menu apagados, e ocupa o mesmo espaço. Os botões do cabeçalho deixam de pular de lugar. "Continuar fila anterior" continua aparecendo.',
        'O chip da fila e o botão Ferramentas usam a mesma fonte do resto do CRM, e o botão agora diz "Ferramentas" com uma seta no lugar dos três pontinhos.',
      ],
    },
    {
      versao: '1.150.0', data: '03/12/2026',
      mudancas: [
        'Cartões de valores com destaque de verdade: "Vencido Não Negociado" (quando há valor) fica vermelho, "Atraso Atual" fica amarelo e "Vencido Negociado" zerado fica com borda tracejada. Antes essas cores existiam no código, mas nunca apareciam. Os nomes dos cartões ficam em letra normal e os números alinhados à esquerda.',
        'Em janelas de 1500 px ou mais, os cartões de valores ficam em duas linhas e o Registro rápido sobe para o lado direito do cartão, alinhado ao topo do resumo; o campo de observação ficou mais alto. Abaixo de 1500 px tudo continua como antes.',
        'Espaçamentos do cartão do cliente organizados numa escala só (4, 8, 12, 16 e 24 px).',
      ],
    },
    {
      versao: '1.149.0', data: '03/12/2026',
      mudancas: [
        'Cartão de contato: os campos aparecem na ordem de uso (nome padronizado, responsável financeiro, celular do responsável, celular, telefone, e-mail, cidade/estado e, no canto de baixo à esquerda, o negociador). A Região deixou de aparecer, porque repete a UF.',
        'O nome padronizado agora aparece inteiro (ocupa duas colunas, sem reticências) e o texto completo fica também ao passar o mouse.',
        'Os botões Responsável financeiro e Alerta ficam colados no título "Informações de Contato", e o "Cadastrar" fica logo depois do texto "Não cadastrado".',
        'Sumiu a faixa vazia entre o título e os campos, e os nomes dos campos ficam em letra normal (cinza mais escuro, 12 px) em vez de caixa alta.',
      ],
    },
    {
      versao: '1.148.1', data: '03/12/2026',
      mudancas: [
        'Corrigido o cartão de contato quando o CRM entrega o nome de um campo com espaço duplo ou quebra de linha: "Responsável financeiro" e "Celular responsável" voltam a receber o botão "Cadastrar" (e "Não cadastrado" é reconhecido do mesmo jeito).',
      ],
    },
    {
      versao: '1.148.0', data: '03/12/2026',
      mudancas: [
        'Registro rápido do cliente: o rótulo "Resultado do contato" fica acima da caixa de escolha, como o "Observação".',
        '"Frases fixadas" virou um botão com a quantidade e uma seta. Ele começa fechado em cada tela; um clique mostra as frases e outro esconde (também funciona com Enter e Espaço).',
        'As frases fixadas passam a vir 8 por página (antes eram 5): as setas de página só aparecem quando há mais de 8.',
        'O título "Frases fixadas" e a ajuda "será salva no histórico" ganharam o mesmo tamanho e peso de letra, sem caixa alta.',
      ],
    },
    {
      versao: '1.147.0', data: '03/12/2026',
      mudancas: [
        'Alt+D com visual novo: o Total recuperado dos dois vira o número grande do topo, com a Meta da semana colada logo abaixo dele. Depois vem uma tabela com Isaac, Bianca e Os dois nas colunas Depósitos, Promessas cumpridas e Total. Número em cinza é "sem movimento".',
        '"Promessas feitas hoje" virou a nota "Prometido hoje" no rodapé, separada do total: é o valor prometido, não é dinheiro que entrou. Nenhum número nem conta mudou.',
        'O painel ficou mais baixo (cerca de 660 px com a Meta, antes passava de 740 px). A hora da leitura ("atualizado às HH:MM") foi para a ponta direita da linha do período.',
        'O botão "↻ Atualizar" fica desativado enquanto o CRM é consultado (clique repetido não dispara outra leitura), e uma leitura que falha ao atualizar não deixa mais o número antigo no cache.',
      ],
    },
    {
      versao: '1.146.0', data: '02/12/2026',
      mudancas: [
        'Alt+D mais rápido: o painel "Entrou na semana" agora pede ao CRM só as promessas da semana (sábado a sexta), em vez de uma janela de cinco meses. Reabrir o painel ou trocar de semana em até 5 minutos mostra os números na hora, sem consultar o CRM de novo.',
        'Novo botão "↻ Atualizar" no painel: consulta o CRM de novo e mantém a semana que está na tela. O painel mostra "atualizado às HH:MM" ao lado do período. Se a leitura falhar, é o botão que tenta outra vez (antes o texto mandava apertar Alt+D, que só fechava o painel).',
        'MUDANÇA NA CONTA: as "Promessas cumpridas" do Alt+D passam a contar pela semana da DATA PROMETIDA, igual ao cartão "Cumpridas" da tela Promessas do CRM. Uma promessa prometida antes do sábado e paga dentro da semana deixa de entrar nessa semana; antes ela entrava pelo dia estimado do pagamento. O Total recuperado e a Meta da semana seguem essa conta.',
        '"Promessas feitas hoje" agora conta só as criadas hoje com data prometida dentro da semana (até sexta).',
        'O Alt+M (Carteira, aba Resultado) NÃO mudou: continua contando pelo dia estimado do pagamento, então os números dos dois painéis podem diferir para a mesma semana.',
      ],
    },
    {
      versao: '1.145.0', data: '01/12/2026',
      mudancas: [
        'Removidos os Contatos do Google, a pedido: o Alt+J (carregar o CSV exportado e sugerir o responsável financeiro), o botão "Contatos do Google" da lista de clientes (checkup e CSV de novos contatos), o corretor de CSV e a sincronização direta com a People API do Google. O Alt+J deixa de existir.',
        'Os dados que isso guardava no navegador (contatos importados, ajustes e o Client ID do Google) são apagados sozinhos, uma vez, na próxima vez que o CRM abrir. Nada é enviado para fora.',
        'A Busca rápida por celular (Alt+B), o Celular no Systêxtil e o botão "Nome padronizado" do perfil continuam funcionando; a validação de celular que eles usavam passou para o núcleo do SmartTable.',
      ],
    },
    {
      versao: '1.144.3', data: '01/12/2026',
      mudancas: [
        'Retorno rápido (perfil do cliente): o ícone do WhatsApp ao lado do "Celular" só aparece para celular de verdade. Antes um telefone fixo escrito no campo Celular também ganhava o link (e abria uma conversa que não existe). Celular antigo de 10 dígitos continua com link, com o 9 na frente.',
        'Organização interna, por segurança: as regras de celular (o que é celular, quando dois números são o mesmo) e do CNPJ da página passaram a existir uma vez só, no Módulo 0, em vez de cópias que se comportavam diferente. O CNPJ alfanumérico (com letras) deixa de perder as letras; as datas inexistentes (31/02) continuam recusadas.',
      ],
    },
    {
      versao: '1.144.2', data: '01/12/2026',
      mudancas: [
        'O SmartTable deixou de trocar a aba da página do cliente para "Grupo" (e voltar) quando a tabela de clientes do grupo já está carregada: lê direto. Se a tabela ainda não estiver preenchida, faz como antes. O resultado (outras razões com vencido) é o mesmo.',
      ],
    },
    {
      versao: '1.144.1', data: '01/12/2026',
      mudancas: [
        'Organização interna, sem mudança no uso: o texto de estilo da Central de Contatos do Google (cerca de 18 KB, que estava no meio do código do painel) passou para constantes no início do módulo, sem alterar uma letra.',
      ],
    },
    {
      versao: '1.144.0', data: '01/12/2026',
      mudancas: [
        'O painel de novidades (Alt+L) e o histórico do Guia (Shift+Alt+I) passam a listar só as versões de 1.100.0 em diante. As anteriores (1.1.0 a 1.99.0) saíram do script, para ele carregar menos texto em toda página do CRM; continuam guardadas no repositório, em docs/historico. Nada mais muda no uso.',
      ],
    },
    {
      versao: '1.143.12', data: '01/12/2026',
      mudancas: [
        'Corrigido na fila por prioridade (Alt+U): empresas do mesmo grupo econômico cuja raiz de CNPJ começa com zero não eram reconhecidas como do mesmo grupo (a tabela do grupo mostra o CNPJ sem o zero), e duas delas podiam entrar na fila em vez de só a mais urgente. Agora o zero é restaurado antes de comparar.',
      ],
    },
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
  ];

  // Congelado: o painel só lê; ninguém reescreve o histórico em tempo de execução.
  window.__logAtualizacoes = Object.freeze(LOG_ATUALIZACOES.map((e) => Object.freeze({ ...e, mudancas: Object.freeze([...e.mudancas]) })));
})();
