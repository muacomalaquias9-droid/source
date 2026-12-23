'use strict';
const Tokenizer = require('../Tokenizer');

class Knowledge {
  constructor() {
    this.entries = Knowledge.data().map(([q, a]) => ({ q, a, tokens: [...new Set(Tokenizer.tokens(Tokenizer.normalize(q)))] }));
  }

  static data() {
    return [
      ['capital de angola luanda', 'A capital de Angola é **Luanda**, a maior cidade do país e o seu principal porto e centro económico.'],
      ['quando angola foi independente independência de angola', 'Angola proclamou a independência de Portugal a **11 de novembro de 1975**.'],
      ['quantas províncias tem angola', 'Angola tem **21 províncias** (desde a reorganização administrativa de 2024, que criou novas províncias como Icolo e Bengo e Cuando).'],
      ['língua oficial de angola idioma oficial', 'A língua oficial de Angola é o **português**; além dele falam-se várias línguas nacionais, como umbundu, kimbundu e kikongo.'],
      ['moeda de angola kwanza', 'A moeda de Angola é o **kwanza** (AOA).'],
      ['maior rio de angola rio cuanza kwanza', 'O rio **Cuanza (Kwanza)** é o maior rio inteiramente angolano; nasce no planalto central e desagua no Atlântico a sul de Luanda.'],
      ['ponto mais alto de angola morro do moco', 'O ponto mais alto de Angola é o **Morro do Moco**, no Huambo, com cerca de 2620 metros.'],
      ['quedas de calandula', 'As **Quedas de Calandula**, na província de Malanje, estão entre as maiores quedas de água de África, com cerca de 105 metros de altura.'],
      ['capital de portugal lisboa', 'A capital de Portugal é **Lisboa**.'],
      ['capital do brasil brasilia', 'A capital do Brasil é **Brasília**.'],
      ['capital de franca paris', 'A capital de França é **Paris**.'],
      ['capital da alemanha berlim', 'A capital da Alemanha é **Berlim**.'],
      ['capital de espanha madrid', 'A capital de Espanha é **Madrid**.'],
      ['capital da italia roma', 'A capital de Itália é **Roma**.'],
      ['capital do japao toquio', 'A capital do Japão é **Tóquio**.'],
      ['capital da china pequim', 'A capital da China é **Pequim**.'],
      ['capital dos estados unidos washington', 'A capital dos Estados Unidos é **Washington, D.C.**'],
      ['capital de mocambique maputo', 'A capital de Moçambique é **Maputo**.'],
      ['capital da africa do sul pretoria cidade do cabo', 'A África do Sul tem três capitais: **Pretória** (executiva), **Cidade do Cabo** (legislativa) e **Bloemfontein** (judicial).'],
      ['capital da namibia windhoek', 'A capital da Namíbia é **Windhoek**.'],
      ['capital da republica democratica do congo kinshasa', 'A capital da República Democrática do Congo é **Kinshasa**.'],
      ['capital de cabo verde praia', 'A capital de Cabo Verde é a **Praia**.'],
      ['capital do egito cairo', 'A capital do Egito é o **Cairo**.'],
      ['capital da nigeria abuja', 'A capital da Nigéria é **Abuja**.'],
      ['quantos continentes existem', 'Costuma contar-se **sete continentes**: África, América do Norte, América do Sul, Antártida, Ásia, Europa e Oceânia.'],
      ['maior pais do mundo russia', 'O maior país do mundo em área é a **Rússia**, com cerca de 17 milhões de km².'],
      ['maior oceano do mundo pacifico', 'O maior oceano é o **Pacífico**, que cobre cerca de um terço da superfície do planeta.'],
      ['rio mais longo do mundo nilo amazonas', 'O **Nilo** e o **Amazonas** disputam o título de rio mais longo; tradicionalmente é atribuído ao Nilo (cerca de 6650 km).'],
      ['montanha mais alta do mundo evereste', 'A montanha mais alta do mundo acima do nível do mar é o **Evereste**, com cerca de 8849 metros.'],
      ['quantos planetas tem o sistema solar', 'O Sistema Solar tem **oito planetas**: Mercúrio, Vénus, Terra, Marte, Júpiter, Saturno, Úrano e Neptuno.'],
      ['maior planeta do sistema solar jupiter', 'O maior planeta do Sistema Solar é **Júpiter**.'],
      ['velocidade da luz', 'A luz viaja no vácuo a cerca de **299 792 km/s** (aproximadamente 300 000 km/s).'],
      ['o que e a fotossintese', 'A **fotossíntese** é o processo pelo qual as plantas, algas e algumas bactérias usam luz solar, água e dióxido de carbono para produzir glicose e libertar oxigénio.'],
      ['o que e um buraco negro', 'Um **buraco negro** é uma região do espaço onde a gravidade é tão forte que nem a luz consegue escapar. Forma-se, por exemplo, quando uma estrela muito massiva colapsa.'],
      ['o que e a gravidade', 'A **gravidade** é a força de atração entre corpos com massa. É ela que nos mantém no chão e faz a Lua orbitar a Terra.'],
      ['o que e o dna adn', 'O **ADN (DNA)** é a molécula que guarda a informação genética dos seres vivos, organizada em genes, e passa de pais para filhos.'],
      ['o que e um vulcao', 'Um **vulcão** é uma abertura na crosta terrestre por onde sai magma, cinzas e gases vindos do interior da Terra.'],
      ['o que e a inflacao', 'A **inflação** é o aumento generalizado e contínuo dos preços numa economia, o que reduz o poder de compra da moeda.'],
      ['o que e o pib produto interno bruto', 'O **PIB (Produto Interno Bruto)** é o valor de todos os bens e serviços finais produzidos num país num determinado período, normalmente um ano.'],
      ['o que e a internet', 'A **internet** é a rede mundial que liga milhões de computadores e dispositivos, permitindo trocar informação através de protocolos comuns como o TCP/IP.'],
      ['o que e inteligencia artificial', '**Inteligência artificial** é a área da informática que cria sistemas capazes de executar tarefas que normalmente exigem inteligência humana, como compreender linguagem, reconhecer padrões e tomar decisões.'],
      ['o que e um algoritmo', 'Um **algoritmo** é uma sequência finita de passos bem definidos para resolver um problema ou executar uma tarefa.'],
      ['o que e javascript', '**JavaScript** é uma linguagem de programação usada sobretudo na web, tanto no navegador como no servidor (com Node.js).'],
      ['o que e html', '**HTML** é a linguagem de marcação que define a estrutura das páginas web: títulos, parágrafos, ligações, imagens, etc.'],
      ['o que e css', '**CSS** é a linguagem que define o aspeto das páginas web: cores, tipos de letra, espaçamento e disposição.'],
      ['o que e uma base de dados', 'Uma **base de dados** é um conjunto organizado de informação guardada para ser consultada e atualizada de forma eficiente.'],
      ['o que e a vitamina c', 'A **vitamina C** (ácido ascórbico) é um nutriente essencial que ajuda o sistema imunitário e a produção de colagénio; encontra-se em citrinos, kiwi, pimentos e outros vegetais.'],
      ['quantas horas devo dormir', 'Em geral, os adultos precisam de **7 a 9 horas de sono** por noite. Crianças e adolescentes precisam de mais.'],
      ['quantos litros de agua beber por dia', 'Não há um número único: muitas orientações apontam para **cerca de 1,5 a 2 litros por dia** para adultos, variando com o clima, a atividade física e a saúde. Em caso de doença, siga o conselho do seu médico.'],
      ['quanto e pi numero pi', 'O número **π (pi)** é a razão entre o perímetro e o diâmetro de uma circunferência: aproximadamente **3,14159**.'],
      ['teorema de pitagoras', 'O **teorema de Pitágoras** diz que, num triângulo retângulo, o quadrado da hipotenusa é igual à soma dos quadrados dos catetos: **a² + b² = c²**.'],
      ['o que e um numero primo', 'Um **número primo** é um número natural maior que 1 que só é divisível por 1 e por ele próprio (2, 3, 5, 7, 11...).'],
      ['quantos dias tem um ano bissexto', 'Um ano bissexto tem **366 dias**, com o dia extra a 29 de fevereiro, e ocorre de quatro em quatro anos (com exceções seculares).'],
      ['quantos segundos tem uma hora', 'Uma hora tem **3600 segundos**.'],
      ['quem descobriu o brasil', 'O Brasil foi alcançado pela armada de **Pedro Álvares Cabral** em **1500**.'],
      ['quem foi agostinho neto', '**António Agostinho Neto** (1922–1979) foi poeta, médico e o primeiro Presidente de Angola independente, líder do MPLA.'],
      ['quem foi nelson mandela', '**Nelson Mandela** (1918–2013) foi o líder da luta contra o apartheid e o primeiro Presidente negro da África do Sul (1994–1999), Nobel da Paz em 1993.'],
      ['quem foi albert einstein', '**Albert Einstein** (1879–1955) foi o físico que formulou a teoria da relatividade e recebeu o Nobel da Física em 1921.'],
      ['quem foi isaac newton', '**Isaac Newton** (1643–1727) foi o físico e matemático que formulou as leis do movimento e a lei da gravitação universal.'],
      ['quem pintou a mona lisa', 'A **Mona Lisa** foi pintada por **Leonardo da Vinci**, no início do século XVI.'],
      ['quem escreveu os lusiadas', '**Os Lusíadas** foram escritos por **Luís de Camões** e publicados em 1572.'],
      ['quem e pele', '**Pelé** (Edson Arantes do Nascimento, 1940–2022) foi um dos maiores futebolistas de sempre e o único a ganhar três Mundiais.'],
      ['quando acabou a segunda guerra mundial', 'A Segunda Guerra Mundial terminou em **1945**: em maio na Europa e em setembro com a rendição do Japão.'],
      ['quando comecou a primeira guerra mundial', 'A Primeira Guerra Mundial começou em **1914** e terminou em **1918**.'],
      ['quando o homem chegou a lua', 'O ser humano chegou à Lua a **20 de julho de 1969**, com a missão Apollo 11; Neil Armstrong foi o primeiro a pisar o solo lunar.'],
      ['quantos paises tem africa', 'África tem **54 países** reconhecidos pelas Nações Unidas.'],
      ['o que e a uniao africana', 'A **União Africana (UA)** é a organização que reúne os países africanos para promover a cooperação, a paz e a integração; sucedeu à OUA em 2002 e tem sede em Adis Abeba.'],
      ['o que e a sadc', 'A **SADC** (Comunidade de Desenvolvimento da África Austral) é uma organização regional de que Angola faz parte, para integração económica e cooperação.'],
      ['o que e a cplp', 'A **CPLP** (Comunidade dos Países de Língua Portuguesa) reúne os países lusófonos, entre eles Angola, Brasil, Portugal, Moçambique, Cabo Verde, Guiné-Bissau, São Tomé e Príncipe, Timor-Leste e Guiné Equatorial.'],
      ['o que e o petroleo', 'O **petróleo** é um combustível fóssil formado ao longo de milhões de anos; depois de refinado dá gasolina, gasóleo, plásticos e muitos outros produtos. É a principal exportação de Angola.'],
      ['o que e o clima e o tempo diferenca', '**Tempo** é o estado da atmosfera num momento e lugar (chuva, sol, vento); **clima** é o padrão médio do tempo ao longo de muitos anos.'],
      ['como funciona um motor a combustao', 'Num **motor de combustão interna**, a mistura de combustível e ar é comprimida e inflamada dentro do cilindro; a expansão dos gases empurra o pistão, que faz rodar o virabrequim.'],
      ['como estudar melhor dicas de estudo', 'Algumas dicas que funcionam: estudar em blocos curtos de 25 a 30 minutos com pausas, **testar-se a si próprio** em vez de só reler, rever a matéria em dias diferentes, dormir bem e explicar o conteúdo por palavras suas.'],
      ['como fazer um curriculo cv', 'Um bom **CV** é curto (1 a 2 páginas), claro e adaptado à vaga: dados de contacto, resumo de 2 a 3 linhas, experiência com resultados concretos, formação e competências. Evite erros de escrita e informação desatualizada.']
    ];
  }

  find(norm) {
    const q = [...new Set(Tokenizer.tokens(norm))];
    if (q.length < 2) return null;
    let best = null;
    for (const e of this.entries) {
      const common = e.tokens.filter((t) => q.includes(t)).length;
      const score = common / Math.min(e.tokens.length, Math.max(q.length, 2));
      if (common >= 2 && score >= 0.6 && (!best || score > best.score)) best = { score, entry: e };
    }
    return best ? best.entry.a : null;
  }
}

module.exports = Knowledge;
