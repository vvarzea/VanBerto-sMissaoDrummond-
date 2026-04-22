/*************************************************
 * VanBerto's — A Missão Drummond
 * Professora: Vanda Várzea
 *
 * Jogo educativo sobre Francisco Ferreira Drummond
 * (1796-1858), primeiro historiador científico dos Açores.
 *
 * Baseado na estrutura do VanBerto's Computador.
 * 10 níveis · 3 opções por pergunta · Segunda tentativa
 *************************************************/

window.addEventListener("DOMContentLoaded", () => {

  // ===== DOM =====
  const startOverlay   = document.getElementById("startOverlay");
  const howOverlay     = document.getElementById("howOverlay");
  const quizOverlay    = document.getElementById("quizOverlay");
  const historyOverlay = document.getElementById("historyOverlay");
  const historyText    = document.getElementById("historyText");
  const btnHistory     = document.getElementById("btnHistory");
  const quizQuestion   = document.getElementById("quizQuestion");
  const quizAnswers    = document.getElementById("quizAnswers");
  const quizFeedback   = document.getElementById("quizFeedback");
  const quizExplanation= document.getElementById("quizExplanation");
  const btnCloseQuiz   = document.getElementById("btnCloseQuiz");
  const btnStart       = document.getElementById("btnStart");
  const btnHow         = document.getElementById("btnHow");
  const btnCloseHow    = document.getElementById("btnCloseHow");
  const btnMute        = document.getElementById("btnMute");
  const btnPause       = document.getElementById("btnPause");
  const btnRestart     = document.getElementById("btnRestartLevel");
  const btnRestartGame = document.getElementById("btnRestartGame");
  const btnPresent     = document.getElementById("btnPresent");
  const playerNameInput= document.getElementById("playerName");
  const gameOverOverlay= document.getElementById("gameOverOverlay");
  const winOverlay     = document.getElementById("winOverlay");

  const hitFlash   = document.createElement("div"); hitFlash.id = "hitFlash";   document.body.appendChild(hitFlash);
  const bonusStars = document.createElement("div"); bonusStars.id = "bonusStars"; document.body.appendChild(bonusStars);

  let playerName = "";
  let presentationMode = false;

  // ===== Áudio =====
  let audioCtx = null, muted = false, highContrast = false;

  function ensureAudio() {
    if (muted) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function beep({ freq=440, dur=0.08, type="square", vol=0.06, slideTo=null }) {
    if (muted || !audioCtx) return;
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  const SFX = {
    jump()    { beep({ freq:520, dur:0.08, type:"square",   vol:0.06,  slideTo:660  }); },
    coin()    { beep({ freq:900, dur:0.06, type:"square",   vol:0.055, slideTo:1400 }); },
    hit()     { beep({ freq:220, dur:0.10, type:"sawtooth", vol:0.055, slideTo:160  }); setTimeout(() => beep({ freq:140, dur:0.14, type:"square", vol:0.05, slideTo:110 }), 120); },
    door()    { beep({ freq:660, dur:0.10, type:"triangle", vol:0.055, slideTo:990  }); },
    power()   { beep({ freq:330, dur:0.10, type:"square",   vol:0.055, slideTo:880  }); },
    life()    { beep({ freq:740, dur:0.07, type:"triangle", vol:0.055, slideTo:1040 }); },
    win() {
      beep({ freq:523, dur:0.07, type:"square", vol:0.055, slideTo:659 });
      setTimeout(() => beep({ freq:659, dur:0.07, type:"square", vol:0.055, slideTo:784  }), 90);
      setTimeout(() => beep({ freq:784, dur:0.10, type:"square", vol:0.055, slideTo:1046 }), 180);
    },
    gameOver() {
      [330,262,196].forEach((n,i) => setTimeout(() => beep({ freq:n, dur:0.18, type:"square", vol:0.055, slideTo:n*0.75 }), i*220));
    },
    finalWin() {
      [523,659,784,1046,988,784,1046,1318].forEach((n,i) => setTimeout(() =>
        beep({ freq:n, dur:i<3?0.08:0.10, type:"square", vol:0.055, slideTo:n*1.12 }), i*95));
      setTimeout(() => beep({ freq:1568, dur:0.14, type:"triangle", vol:0.055, slideTo:1760 }), 8*95+80);
    }
  };

  // ===== Guardar =====
  const SAVE_KEY = "vanbertos_drummond_v1";
  function saveGame() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ muted, highContrast, currentLevel, score, lives })); } catch {}
  }
  function loadGame() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
      if (typeof d.muted === "boolean") muted = d.muted;
      if (typeof d.highContrast === "boolean") { highContrast = d.highContrast; document.body.classList.toggle("high-contrast", highContrast); }
    } catch {}
  }

  // ===== Elogios =====
  const PRAISE = ["📜 Excelente!", "🪶 Muito bem!", "📖 Boa resposta!", "🏛️ Fantástico!", "⭐ Brilhante!", "🗺️ Continua assim!"];
  function pickPraise() { return PRAISE[Math.floor(Math.random() * PRAISE.length)]; }

  function showFloat(scene, x, y, msg, color="#5c3a1e") {
    const t = scene.add.text(x, y, msg, { fontSize:"24px", fontStyle:"900", color, stroke:"#fdf6e3", strokeThickness:5 }).setOrigin(0.5).setDepth(999);
    scene.tweens.add({ targets:t, y:y-44, alpha:0, duration:640, ease:"Sine.easeOut", onComplete:()=>t.destroy() });
  }

  // ===== Quiz stats =====
  const quizStats = { total:0, correct:0, everWrong:false, errors:[] };
  const usedQuizByLevel = {};
  let lastQuizTheme = "nascimento";

  function resetQuizStats() { quizStats.total=0; quizStats.correct=0; quizStats.everWrong=false; quizStats.errors=[]; }

  function pickQuizForLevel(levelIdx, theme) {
    const pool = QUIZ_BY_THEME[theme] || QUIZ_BY_THEME["nascimento"];
    if (!usedQuizByLevel[levelIdx]) usedQuizByLevel[levelIdx] = new Set();
    const used = usedQuizByLevel[levelIdx];
    if (used.size >= pool.length) used.clear();
    let pick = Math.floor(Math.random() * pool.length), g = 0;
    while (used.has(pick) && g < 50) { pick = Math.floor(Math.random() * pool.length); g++; }
    used.add(pick);
    return pool[pick];
  }

  // ===== "Sabias que…?" — 10 curiosidades sobre Drummond =====
  const HISTORY = [
    {
      title: "🏡 O Nascimento — Vila de São Sebastião, 1796",
      text: "Francisco Ferreira Drummond nasceu a 21 de janeiro de 1796 na Vila de São Sebastião, na ilha Terceira dos Açores. O seu pai chamava-se Tomé Ferreira Drummond e a sua mãe Rita de Cássia. Desde pequenino, Francisco adorava as letras, a música e as línguas — e o seu tio Francisco Machado Drummond, que era mestre-régio, ajudou muito a desenvolver esses talentos."
    },
    {
      title: "🎵 O Músico — Organista da Matriz da Praia",
      text: "Com apenas 15 anos, em 1811, Drummond foi nomeado organista da Igreja Matriz da Praia da Vitória — e ficou nesse cargo até ao fim da vida, mais de 47 anos! Além de tocar, aprendeu também a construir e a reparar órgãos, sendo chamado para afinar estes instrumentos em toda a ilha Terceira. Era um verdadeiro mestre da música."
    },
    {
      title: "⚔️ O Exílio — Perseguição Política",
      text: "Em 1823, depois da chamada 'Vilafrancada' em Portugal, os absolutistas perseguiram os liberais — e Drummond era um deles. Fugiu de barco para Santa Maria, depois para Ponta Delgada, passou pela Madeira e chegou a Lisboa. Cerca de um ano depois regressou à Terceira e participou nas lutas liberais que mais tarde descreveria nos seus Anais."
    },
    {
      title: "🏛️ O Político — Presidente da Câmara",
      text: "Em 1836, Drummond foi eleito Presidente da Câmara Municipal de São Sebastião, cargo que exerceu durante três anos. Lutou pela autonomia do município e mandou construir a canalização de água potável das nascentes do Cabrito — a maior obra hidráulica da Terceira na época! Em 1839, foi eleito Procurador à Junta Geral dos Açores."
    },
    {
      title: "📜 O Historiador — Os Anais da Ilha Terceira",
      text: "A grande obra de Drummond são os 'Anais da Ilha Terceira', que ofereceu à Câmara Municipal de Angra do Heroísmo em 1845. São 1420 páginas de texto e mais 510 páginas de documentos, cobrindo a história da ilha desde o seu descobrimento até 1832. A Câmara publicou-os em 4 volumes: 1850, 1856, 1859 e o último, póstumo, em 1864."
    },
    {
      title: "🔍 O Paleógrafo — Leitor de Documentos Antigos",
      text: "Drummond dominava a paleografia — a arte de ler e interpretar manuscritos antigos escritos em letra gótica. Em 1845, a Câmara de Angra do Heroísmo contratou-o para transcrever os seus livros góticos mais antigos. Era um dos poucos especialistas em toda a ilha capazes de decifrar esses documentos preciosos. O seu rigor era único para a época."
    },
    {
      title: "📚 As Outras Obras — Muito Mais do que os Anais",
      text: "Além dos Anais, Drummond escreveu a 'Memória Histórica da Capitania da Praia da Vitória' (1846, 56 páginas) e os 'Apontamentos Topográficos, Políticos, Civis e Eclesiásticos para a História das Nove Ilhas dos Açores' — obra inacabada, deixada em manuscrito e só publicada em 1990. Colaborou também com muitos jornais da época."
    },
    {
      title: "🌊 A Terceira e os Açores — O Contexto Histórico",
      text: "Drummond viveu numa época agitada: guerras liberais, o terramoto de 15 de junho de 1841 na Praia da Vitória (sobre o qual também escreveu!), e lutas pela autonomia dos municípios. Combateu durante anos a extinção do município de São Sebastião — batalha que acabou por se perder em 1870, já depois da sua morte."
    },
    {
      title: "🏆 O Legado — Primeiro Historiador Científico dos Açores",
      text: "O historiador José Guilherme Reis Leite chamou a Drummond o 'primeiro historiador científico dos Açores'. Drummond verificava sempre as fontes, citava documentos e questionava os factos — como faziam em Portugal Alexandre Herculano e o Visconde de Santarém. Os seus Anais são ainda hoje obra de consulta obrigatória para quem estuda a história da Terceira."
    },
    {
      title: "🗿 A Memória — Do Rossio ao Museu",
      text: "Drummond faleceu a 11 de setembro de 1858, com 62 anos, na Vila de São Sebastião, onde nascera. Em 14 de outubro de 1951, foi homenageado com um monumento no Largo do Rossio da sua vila natal, da autoria do escultor Maduro Dias. A casa onde viveu foi adquirida pela Santa Casa da Misericórdia e transformada num museu dedicado à sua memória."
    }
  ];

  let pausedByTeacher = false;

  function showHistory(levelIndex, onDone) {
    const entry = HISTORY[levelIndex] || null;
    if (!entry) { onDone?.(); return; }
    awaitingStory = true;
    historyText.innerHTML = `<strong class="history-title">${entry.title}</strong>\n${entry.text}`;
    historyOverlay.classList.remove("hidden");
    if (sceneRef) sceneRef.physics.pause();
    btnHistory.onclick = () => {
      historyOverlay.classList.add("hidden");
      awaitingStory = false;
      if (sceneRef && !pausedByTeacher && !awaitingQuiz && startOverlay.classList.contains("hidden"))
        sceneRef.physics.resume();
      onDone?.();
    };
  }

  // ===== Dicas =====
  const QUIZ_TIPS = {
    nascimento:    "Drummond nasceu a 21 de janeiro de 1796 na Vila de São Sebastião, ilha Terceira.",
    musica:        "Drummond foi nomeado organista com 15 anos, em 1811, e ficou no cargo toda a vida!",
    exilio:        "Drummond fugiu da Terceira em 1823 porque era liberal e os absolutistas perseguiam-no.",
    politica:      "Drummond foi Presidente da Câmara de São Sebastião a partir de 1836 e fez a canalização do Cabrito.",
    anais:         "Os Anais da Ilha Terceira têm 1420 páginas de texto e foram publicados em 4 volumes entre 1850 e 1864.",
    paleografia:   "Paleografia é a arte de ler manuscritos antigos. Drummond era especialista em letra gótica.",
    obras:         "Além dos Anais, Drummond escreveu sobre a Praia da Vitória (1846) e as nove ilhas dos Açores.",
    contexto:      "Drummond viveu no século XIX, época das guerras liberais e do terramoto de 1841 na Praia da Vitória.",
    legado:        "Drummond é o 'primeiro historiador científico dos Açores', segundo o historiador Reis Leite.",
    memoria:       "Drummond morreu a 11 de setembro de 1858. O seu monumento no Rossio foi inaugurado em 1951."
  };

  // ===== Perguntas — 3 opções, 1 certa + explicação =====
  const QUIZ_BY_THEME = {
    nascimento: [
      { q:"Quando nasceu Francisco Ferreira Drummond?", a:[{t:"21 de janeiro de 1796",ok:true},{t:"9 de março de 1810",ok:false},{t:"15 de agosto de 1782",ok:false}], exp:"Drummond nasceu a 21 de janeiro de 1796, na Vila de São Sebastião, ilha Terceira." },
      { q:"Em que ilha dos Açores nasceu Drummond?", a:[{t:"Ilha Terceira",ok:true},{t:"Ilha de São Miguel",ok:false},{t:"Ilha do Faial",ok:false}], exp:"Drummond nasceu, viveu e morreu na Ilha Terceira, na Vila de São Sebastião." },
      { q:"Em que localidade da ilha Terceira nasceu Drummond?", a:[{t:"Vila de São Sebastião",ok:true},{t:"Angra do Heroísmo",ok:false},{t:"Praia da Vitória",ok:false}], exp:"Drummond nasceu na Vila de São Sebastião e aí passou toda a sua vida." },
      { q:"Como se chamava o pai de Drummond?", a:[{t:"Tomé Ferreira Drummond",ok:true},{t:"José Ferreira Drummond",ok:false},{t:"Manuel Ferreira Drummond",ok:false}], exp:"O pai de Drummond chamava-se Tomé Ferreira Drummond, lavrador abastado e presidente da Câmara em 1821." },
      { q:"Quem inspirou Drummond a amar a música desde criança?", a:[{t:"O seu tio Francisco Machado Drummond",ok:true},{t:"O seu pai Tomé Ferreira Drummond",ok:false},{t:"O pároco da sua aldeia",ok:false}], exp:"Drummond cresceu sob a influência do seu tio paterno, Francisco Machado Drummond, que era mestre-régio." },
    ],
    musica: [
      { q:"Que instrumento musical tocava Drummond na Igreja Matriz da Praia da Vitória?", a:[{t:"Órgão",ok:true},{t:"Violino",ok:false},{t:"Flauta",ok:false}], exp:"Drummond foi organista da Igreja Matriz da Praia da Vitória desde os 15 anos até ao fim da sua vida." },
      { q:"Com quantos anos foi Drummond nomeado organista?", a:[{t:"15 anos",ok:true},{t:"20 anos",ok:false},{t:"25 anos",ok:false}], exp:"Em 1811, com apenas 15 anos, Drummond foi nomeado organista — cargo que guardou durante mais de 47 anos." },
      { q:"Além de tocar órgão, Drummond também sabia…", a:[{t:"Construir e reparar órgãos",ok:true},{t:"Fabricar violinos",ok:false},{t:"Compor óperas",ok:false}], exp:"Drummond era também organeiro: aprendia a construir e reparar órgãos, sendo chamado para os afinar em toda a ilha." },
      { q:"Durante quanto tempo Drummond foi organista da Matriz da Praia da Vitória?", a:[{t:"Mais de 47 anos, até morrer",ok:true},{t:"Apenas 5 anos",ok:false},{t:"Até aos 30 anos",ok:false}], exp:"Drummond serviu como organista desde 1811 até à sua morte em 1858, mais de 47 anos ao serviço da música." },
    ],
    exilio: [
      { q:"Por que razão Drummond foi obrigado a fugir da ilha Terceira em 1823?", a:[{t:"Era liberal e os absolutistas perseguiam-no",ok:true},{t:"Tinha dívidas ao governo",ok:false},{t:"Tinha escrito um livro proibido",ok:false}], exp:"Depois da Vilafrancada de 1823, os absolutistas perseguiram os liberais. Como Drummond era liberal, teve de fugir." },
      { q:"Para que ilha foi Drummond logo a seguir a sair da Terceira?", a:[{t:"Santa Maria",ok:true},{t:"São Miguel",ok:false},{t:"Faial",ok:false}], exp:"Drummond fugiu de barco para Santa Maria, depois foi para Ponta Delgada, passou pela Madeira e chegou a Lisboa." },
      { q:"Quanto tempo esteve Drummond no exílio?", a:[{t:"Cerca de um ano",ok:true},{t:"Cinco anos",ok:false},{t:"Dez anos",ok:false}], exp:"Após cerca de um ano de exílio, Drummond regressou à Terceira e participou nas lutas liberais." },
      { q:"O que fez Drummond quando voltou à Terceira depois do exílio?", a:[{t:"Participou ativamente nas lutas liberais",ok:true},{t:"Abandonou a política",ok:false},{t:"Emigrou para o Brasil",ok:false}], exp:"Drummond voltou e participou em toda a guerra civil da ilha, que depois descreveu com rigor nos seus Anais." },
    ],
    politica: [
      { q:"Em que ano foi Drummond eleito Presidente da Câmara de São Sebastião?", a:[{t:"1836",ok:true},{t:"1822",ok:false},{t:"1845",ok:false}], exp:"Em 1836, Drummond foi eleito Presidente da Câmara Municipal de São Sebastião, cargo que exerceu três anos." },
      { q:"Qual foi a grande obra que Drummond construiu como presidente?", a:[{t:"A canalização de água das nascentes do Cabrito",ok:true},{t:"Uma ponte sobre o mar",ok:false},{t:"Um porto de pesca",ok:false}], exp:"Drummond mandou construir a canalização de água potável do Cabrito — a maior obra hidráulica da Terceira na época." },
      { q:"Para que cargo foi Drummond eleito em 1839?", a:[{t:"Procurador à Junta Geral dos Açores",ok:true},{t:"Governador Civil",ok:false},{t:"Deputado à Assembleia em Lisboa",ok:false}], exp:"Em 1839, Drummond foi eleito Procurador à Junta Geral — o órgão de governo regional dos Açores." },
      { q:"Drummond lutou durante anos para evitar o quê?", a:[{t:"A extinção do município de São Sebastião",ok:true},{t:"A construção de uma estrada",ok:false},{t:"O encerramento da igreja da vila",ok:false}], exp:"Drummond bateu-se pela sobrevivência do seu município, mas a extinção acabou por acontecer em 1870, após a sua morte." },
    ],
    anais: [
      { q:"Como se chama a obra mais importante de Drummond?", a:[{t:"Anais da Ilha Terceira",ok:true},{t:"Crónica dos Açores",ok:false},{t:"História da Ilha Terceira",ok:false}], exp:"Os 'Anais da Ilha Terceira' são a obra principal de Drummond: 1420 páginas de texto sobre a história da ilha." },
      { q:"Em quantos volumes foram publicados os Anais da Ilha Terceira?", a:[{t:"4 volumes",ok:true},{t:"2 volumes",ok:false},{t:"6 volumes",ok:false}], exp:"Os Anais foram publicados em 4 volumes: 1850, 1856, 1859 e o último, depois da morte de Drummond, em 1864." },
      { q:"A quem ofereceu Drummond o manuscrito dos Anais?", a:[{t:"À Câmara Municipal de Angra do Heroísmo",ok:true},{t:"Ao Rei de Portugal",ok:false},{t:"À Igreja Católica",ok:false}], exp:"Em 1845, Drummond ofereceu o manuscrito à Câmara de Angra do Heroísmo, que o publicou." },
      { q:"Até que ano narra a história contada nos Anais da Ilha Terceira?", a:[{t:"1832",ok:true},{t:"1858",ok:false},{t:"1800",ok:false}], exp:"Os Anais cobrem a história da Terceira desde o seu descobrimento e povoamento até ao ano de 1832." },
    ],
    paleografia: [
      { q:"O que é a paleografia?", a:[{t:"A arte de ler e interpretar documentos escritos antigos",ok:true},{t:"O estudo das rochas e fósseis",ok:false},{t:"A ciência dos mapas antigos",ok:false}], exp:"Paleografia é a ciência que estuda e decifra textos escritos antigos, como os manuscritos em letra gótica." },
      { q:"Para que trabalho a Câmara de Angra contratou Drummond em 1845?", a:[{t:"Transcrever os livros góticos dos arquivos",ok:true},{t:"Fazer retratos dos vereadores",ok:false},{t:"Construir a biblioteca municipal",ok:false}], exp:"Em 1845, Drummond foi contratado para ler e transcrever os livros mais antigos do arquivo, escritos em letra gótica." },
      { q:"Que tipo de escrita antiga Drummond sabia ler com grande habilidade?", a:[{t:"Letra gótica",ok:true},{t:"Hieróglifos egípcios",ok:false},{t:"Escrita árabe",ok:false}], exp:"Drummond dominava a letra gótica — uma forma de escrita medieval muito difícil de ler, usada nos documentos antigos." },
      { q:"Qual a importância do trabalho de paleógrafo de Drummond?", a:[{t:"Salvou informação histórica que quase ninguém sabia ler",ok:true},{t:"Ajudou a escrever leis novas",ok:false},{t:"Ensinou as crianças a escrever",ok:false}], exp:"Drummond foi um dos poucos especialistas capazes de decifrar os documentos mais antigos da ilha — um serviço inestimável." },
    ],
    obras: [
      { q:"Qual obra de Drummond fala especificamente da Praia da Vitória?", a:[{t:"Memória Histórica da Capitania da Praia da Vitória",ok:true},{t:"Anais da Praia da Vitória",ok:false},{t:"Crónica da Capitania da Terceira",ok:false}], exp:"Em 1846, Drummond publicou a 'Memória Histórica da Capitania da Praia da Vitória', com 56 páginas." },
      { q:"A obra 'Apontamentos Topográficos…' de Drummond pretendia cobrir quantas ilhas?", a:[{t:"As nove ilhas dos Açores",ok:true},{t:"Apenas a ilha Terceira",ok:false},{t:"As três ilhas do grupo central",ok:false}], exp:"Esta obra abrangeria a história das nove ilhas dos Açores, mas ficou inacabada e só foi publicada em 1990." },
      { q:"Em que ano foi publicada a obra 'Apontamentos…' que Drummond deixou por acabar?", a:[{t:"1990",ok:true},{t:"1864",ok:false},{t:"1920",ok:false}], exp:"A obra ficou manuscrita e só foi publicada em 1990 pelo Instituto Histórico da Ilha Terceira, com 648 páginas." },
      { q:"Além de livros, onde publicou Drummond muitos dos seus textos?", a:[{t:"Nos jornais e publicações periódicas da época",ok:true},{t:"Em revistas científicas de Lisboa",ok:false},{t:"Em enciclopédias brasileiras",ok:false}], exp:"Drummond colaborou regularmente com a imprensa da sua época, deixando muitos artigos em jornais e periódicos." },
    ],
    contexto: [
      { q:"Em que século viveu Francisco Ferreira Drummond?", a:[{t:"Século XIX (1800-1900)",ok:true},{t:"Século XVIII (1700-1800)",ok:false},{t:"Século XX (1900-2000)",ok:false}], exp:"Drummond viveu entre 1796 e 1858, quase todo o tempo dentro do século XIX." },
      { q:"Que grande catástrofe natural afetou a Praia da Vitória em 15 de junho de 1841?", a:[{t:"Um terramoto muito destruidor",ok:true},{t:"Uma erupção vulcânica",ok:false},{t:"Uma enorme tempestade",ok:false}], exp:"O terramoto de 15 de junho de 1841 destruiu grande parte da Vila da Praia da Vitória. Drummond escreveu sobre ele." },
      { q:"Que conflito histórico marcou a vida de Drummond?", a:[{t:"As guerras liberais (entre liberais e absolutistas)",ok:true},{t:"As Guerras Napoleónicas",ok:false},{t:"A Primeira Guerra Mundial",ok:false}], exp:"As guerras liberais, que opuseram liberais a absolutistas em Portugal, marcaram profundamente a vida de Drummond." },
      { q:"A que corrente política pertencia Drummond?", a:[{t:"Liberal",ok:true},{t:"Absolutista",ok:false},{t:"Republicano",ok:false}], exp:"Drummond era liberal — por isso foi perseguido em 1823 e teve de fugir da ilha Terceira." },
    ],
    legado: [
      { q:"Como é conhecido Drummond na história dos Açores?", a:[{t:"O primeiro historiador científico dos Açores",ok:true},{t:"O maior escritor açoriano",ok:false},{t:"O fundador da Universidade dos Açores",ok:false}], exp:"O historiador José Guilherme Reis Leite chamou-lhe o 'primeiro historiador científico dos Açores'." },
      { q:"O que tornava o trabalho de Drummond diferente dos historiadores anteriores?", a:[{t:"Verificava sempre os documentos e as fontes históricas",ok:true},{t:"Escrevia em verso",ok:false},{t:"Baseava-se apenas em histórias que as pessoas contavam",ok:false}], exp:"Drummond verificava, citava e questionava as fontes — um método rigoroso e pioneiro nos Açores." },
      { q:"Os Anais da Ilha Terceira são hoje considerados…", a:[{t:"Uma obra de referência obrigatória da história açoriana",ok:true},{t:"Um romance de ficção histórica",ok:false},{t:"Um diário pessoal de Drummond",ok:false}], exp:"Os Anais são ainda hoje consultados por todos os que estudam a história da Terceira e dos Açores." },
      { q:"Com que historiadores portugueses se comparava o método de Drummond?", a:[{t:"Alexandre Herculano e o Visconde de Santarém",ok:true},{t:"Fernão Lopes e Camões",ok:false},{t:"Eça de Queirós e Almeida Garrett",ok:false}], exp:"Drummond seguia o método crítico de Alexandre Herculano e do Visconde de Santarém — os maiores historiadores portugueses do século XIX." },
    ],
    memoria: [
      { q:"Em que dia morreu Francisco Ferreira Drummond?", a:[{t:"11 de setembro de 1858",ok:true},{t:"21 de janeiro de 1858",ok:false},{t:"9 de novembro de 1870",ok:false}], exp:"Drummond faleceu a 11 de setembro de 1858, na Vila de São Sebastião, onde tinha nascido 62 anos antes." },
      { q:"Quando foi inaugurado o monumento a Drummond no Rossio de São Sebastião?", a:[{t:"14 de outubro de 1951",ok:true},{t:"21 de janeiro de 1896",ok:false},{t:"11 de setembro de 1958",ok:false}], exp:"Em 1951, nas comemorações dos cinco séculos da chegada dos primeiros povoadores à Terceira, foi inaugurado o monumento." },
      { q:"O que se pode visitar hoje na casa onde Drummond viveu?", a:[{t:"Um museu dedicado à sua memória",ok:true},{t:"Uma biblioteca escolar",ok:false},{t:"A casa foi demolida",ok:false}], exp:"A casa foi adquirida pela Santa Casa da Misericórdia de São Sebastião e transformada num museu." },
      { q:"Com quantos anos morreu Drummond?", a:[{t:"62 anos",ok:true},{t:"75 anos",ok:false},{t:"50 anos",ok:false}], exp:"Drummond nasceu a 21 de janeiro de 1796 e morreu a 11 de setembro de 1858, com 62 anos." },
      { q:"Quem foi o escultor do monumento a Drummond no Rossio?", a:[{t:"Maduro Dias",ok:true},{t:"José Rodrigues",ok:false},{t:"António Soares",ok:false}], exp:"O monumento no Largo do Rossio de São Sebastião foi criado pelo escultor Francisco Coelho Maduro Dias." },
    ],
  };

    // ===== TEMAS visuais (10 níveis — cores quentes/açorianas) =====
  const THEMES = [
    { skyTop:0x87ceeb, skyBot:0xc8e6f0, ground:0x5c3a1e, accent:0xc8a46e, doorTint:0x8b4513, hillColor:0x4a7c59, grassTop:0x5c8a4a },
    { skyTop:0xfde68a, skyBot:0xfff3d0, ground:0x5c3a1e, accent:0xe8c87a, doorTint:0x6b3a2a, hillColor:0x5a7a40, grassTop:0x6a9a50 },
    { skyTop:0xa8d8ea, skyBot:0xd4edf7, ground:0x3b2008, accent:0x7bafc8, doorTint:0x5c3a1e, hillColor:0x4a7060, grassTop:0x5a8070 },
    { skyTop:0xfed7aa, skyBot:0xfff0e0, ground:0x5c3a1e, accent:0xd4956a, doorTint:0x7c3a1e, hillColor:0x5a7040, grassTop:0x6a8050 },
    { skyTop:0xb8e0c0, skyBot:0xdcf0e4, ground:0x2d4a1e, accent:0x5a9a6a, doorTint:0x3a6a2a, hillColor:0x3a6a44, grassTop:0x4a7a54 },
    { skyTop:0xe8d5f5, skyBot:0xf3e8fa, ground:0x3a1a5c, accent:0xb08ad8, doorTint:0x5c2a8a, hillColor:0x4a4a7a, grassTop:0x5a5a8a },
    { skyTop:0xfce4d6, skyBot:0xfff0e8, ground:0x5c2a1e, accent:0xe8956a, doorTint:0x8b3a1e, hillColor:0x6a5a40, grassTop:0x7a6a50 },
    { skyTop:0xc8e8f8, skyBot:0xe8f4fc, ground:0x1e3a5c, accent:0x5a9ac8, doorTint:0x1e4a7c, hillColor:0x3a5a7a, grassTop:0x4a6a8a },
    { skyTop:0xfdf0c0, skyBot:0xfdf8e0, ground:0x5c4a10, accent:0xe8c83a, doorTint:0x8b7a10, hillColor:0x5a6a30, grassTop:0x6a7a40 },
    { skyTop:0x1a2a4a, skyBot:0x2a3a5a, ground:0x0a1020, accent:0xc8a46e, doorTint:0xe8c87a, hillColor:0x1a2a3a, grassTop:0x2a3a4a },
  ];

  // ===== Níveis (10) =====
  const LEVELS = [
    {
      name: "Nível 1 — O Nascimento",
      theme:0, quizTheme:"nascimento", worldW:2600,
      spawn:{x:120,y:460}, doorX:2100,
      platforms:[
        {x:450,y:520,w:900,h:28},{x:1040,y:450,w:300,h:22},{x:1380,y:380,w:270,h:22},
        {x:1700,y:310,w:240,h:22},{x:2050,y:520,w:900,h:28}
      ],
      items:[{x:1040,y:400,kind:"scroll"},{x:1380,y:330,kind:"quill"},{x:1700,y:260,kind:"book"}],
      malwares:[{x:1240,y:480,vx:130},{x:1960,y:480,vx:-150}]
    },
    {
      name: "Nível 2 — O Músico",
      theme:1, quizTheme:"musica", worldW:2800,
      spawn:{x:120,y:460}, doorX:2350,
      platforms:[
        {x:520,y:520,w:980,h:28},{x:900,y:450,w:240,h:22},{x:1180,y:380,w:240,h:22},
        {x:1460,y:310,w:240,h:22},{x:1740,y:380,w:240,h:22},{x:2020,y:450,w:240,h:22},
        {x:2380,y:520,w:980,h:28}
      ],
      items:[{x:900,y:400,kind:"quill"},{x:1460,y:260,kind:"scroll_gold"},{x:2020,y:400,kind:"scroll"}],
      malwares:[{x:1320,y:480,vx:145},{x:2140,y:480,vx:-155}]
    },
    {
      name: "Nível 3 — O Exílio",
      theme:2, quizTheme:"exilio", worldW:2900,
      spawn:{x:120,y:460}, doorX:2500,
      platforms:[
        {x:520,y:520,w:1040,h:28},{x:840,y:460,w:240,h:22},{x:1180,y:390,w:240,h:22},
        {x:1520,y:320,w:240,h:22},{x:1860,y:390,w:240,h:22},{x:2200,y:460,w:240,h:22},
        {x:2480,y:520,w:1040,h:28}
      ],
      items:[{x:840,y:410,kind:"book"},{x:1520,y:270,kind:"quill"},{x:2200,y:410,kind:"scroll"}],
      malwares:[{x:1000,y:480,vx:150},{x:1700,y:480,vx:-160},{x:2350,y:480,vx:155}]
    },
    {
      name: "Nível 4 — O Político",
      theme:3, quizTheme:"politica", worldW:3000,
      spawn:{x:120,y:460}, doorX:2600,
      platforms:[
        {x:520,y:520,w:1000,h:28},{x:860,y:455,w:230,h:22},{x:1160,y:385,w:230,h:22},
        {x:1460,y:315,w:230,h:22},{x:1760,y:385,w:230,h:22},{x:2060,y:455,w:230,h:22},
        {x:2360,y:385,w:230,h:22},{x:2640,y:520,w:1000,h:28}
      ],
      items:[{x:860,y:405,kind:"scroll"},{x:1460,y:265,kind:"scroll_gold"},{x:2060,y:405,kind:"book"},{x:560,y:470,kind:"heart"}],
      malwares:[{x:1010,y:480,vx:160},{x:1610,y:480,vx:-165},{x:2210,y:480,vx:160}]
    },
    {
      name: "Nível 5 — Os Anais",
      theme:4, quizTheme:"anais", worldW:3100,
      spawn:{x:120,y:460}, doorX:2700,
      platforms:[
        {x:520,y:520,w:1000,h:28},{x:880,y:450,w:220,h:22},{x:1160,y:380,w:220,h:22},
        {x:1460,y:310,w:220,h:22},{x:1760,y:380,w:220,h:22},{x:2060,y:450,w:220,h:22},
        {x:2360,y:380,w:220,h:22},{x:2660,y:520,w:1000,h:28}
      ],
      items:[{x:880,y:400,kind:"book"},{x:1460,y:260,kind:"scroll"},{x:2060,y:400,kind:"quill"},{x:2360,y:330,kind:"scroll_gold"}],
      malwares:[{x:1020,y:480,vx:165},{x:1620,y:480,vx:-170},{x:2220,y:480,vx:165},{x:2820,y:480,vx:-160}]
    },
    {
      name: "Nível 6 — A Paleografia",
      theme:5, quizTheme:"paleografia", worldW:3100,
      spawn:{x:120,y:460}, doorX:2700,
      platforms:[
        {x:520,y:520,w:1000,h:28},{x:860,y:450,w:210,h:22},{x:1140,y:375,w:210,h:22},
        {x:1420,y:305,w:210,h:22},{x:1700,y:375,w:210,h:22},{x:1980,y:450,w:210,h:22},
        {x:2260,y:375,w:210,h:22},{x:2680,y:520,w:1000,h:28}
      ],
      items:[{x:860,y:400,kind:"scroll"},{x:1420,y:255,kind:"book"},{x:1980,y:400,kind:"quill"},{x:560,y:470,kind:"heart"}],
      malwares:[{x:1010,y:480,vx:170},{x:1610,y:480,vx:-175},{x:2210,y:480,vx:170},{x:2760,y:480,vx:-165}]
    },
    {
      name: "Nível 7 — As Outras Obras",
      theme:6, quizTheme:"obras", worldW:3200,
      spawn:{x:120,y:460}, doorX:2800,
      platforms:[
        {x:520,y:520,w:1000,h:28},{x:880,y:448,w:200,h:22},{x:1160,y:374,w:200,h:22},
        {x:1440,y:304,w:200,h:22},{x:1720,y:374,w:200,h:22},{x:2000,y:448,w:200,h:22},
        {x:2280,y:374,w:200,h:22},{x:2560,y:448,w:200,h:22},{x:2840,y:520,w:1000,h:28}
      ],
      items:[{x:880,y:398,kind:"quill"},{x:1440,y:254,kind:"scroll_gold"},{x:2000,y:398,kind:"book"},{x:2560,y:398,kind:"scroll"}],
      malwares:[{x:1020,y:480,vx:175},{x:1620,y:480,vx:-180},{x:2220,y:480,vx:175},{x:2820,y:480,vx:-170}]
    },
    {
      name: "Nível 8 — O Contexto Histórico",
      theme:7, quizTheme:"contexto", worldW:3300,
      spawn:{x:120,y:460}, doorX:2900,
      platforms:[
        {x:520,y:520,w:1000,h:28},{x:880,y:446,w:195,h:22},{x:1160,y:372,w:195,h:22},
        {x:1440,y:302,w:195,h:22},{x:1720,y:372,w:195,h:22},{x:2000,y:446,w:195,h:22},
        {x:2280,y:372,w:195,h:22},{x:2560,y:446,w:195,h:22},{x:2900,y:520,w:1000,h:28}
      ],
      items:[{x:880,y:396,kind:"scroll"},{x:1440,y:252,kind:"book"},{x:2000,y:396,kind:"quill"},{x:560,y:470,kind:"heart"},{x:2560,y:396,kind:"scroll_gold"}],
      malwares:[{x:1020,y:480,vx:180},{x:1620,y:480,vx:-185},{x:2220,y:480,vx:180},{x:2820,y:480,vx:-175}]
    },
    {
      name: "Nível 9 — O Legado",
      theme:8, quizTheme:"legado", worldW:3400,
      spawn:{x:120,y:460}, doorX:3000,
      platforms:[
        {x:520,y:520,w:1000,h:28},{x:900,y:444,w:190,h:22},{x:1180,y:370,w:190,h:22},
        {x:1460,y:300,w:190,h:22},{x:1740,y:370,w:190,h:22},{x:2020,y:444,w:190,h:22},
        {x:2300,y:370,w:190,h:22},{x:2580,y:444,w:190,h:22},{x:2860,y:370,w:190,h:22},
        {x:3000,y:520,w:1100,h:28}
      ],
      items:[{x:900,y:394,kind:"scroll"},{x:1460,y:250,kind:"book"},{x:2020,y:394,kind:"quill"},{x:2580,y:394,kind:"scroll_gold"}],
      malwares:[{x:1050,y:480,vx:185},{x:1650,y:480,vx:-190},{x:2250,y:480,vx:185},{x:2850,y:480,vx:-180}]
    },
    {
      name: "Nível 10 — A Memória Eterna",
      theme:9, quizTheme:"memoria", worldW:3500,
      spawn:{x:120,y:460}, doorX:3100,
      platforms:[
        {x:520,y:520,w:1000,h:28},{x:920,y:442,w:185,h:22},{x:1200,y:368,w:185,h:22},
        {x:1480,y:298,w:185,h:22},{x:1760,y:368,w:185,h:22},{x:2040,y:442,w:185,h:22},
        {x:2320,y:368,w:185,h:22},{x:2600,y:442,w:185,h:22},{x:2880,y:368,w:185,h:22},
        {x:3150,y:520,w:1100,h:28}
      ],
      items:[{x:920,y:392,kind:"book"},{x:1480,y:248,kind:"scroll_gold"},{x:2040,y:392,kind:"quill"},{x:2600,y:392,kind:"scroll"},{x:560,y:470,kind:"heart"}],
      malwares:[{x:1060,y:480,vx:190},{x:1660,y:480,vx:-195},{x:2260,y:480,vx:190},{x:2860,y:480,vx:-185},{x:3200,y:480,vx:188}]
    },
  ];

  // ===== Phaser =====
  let sceneRef=null, currentLevel=0;
  let bgGraphics, starsGraphics, hillsGraphics, groundGraphics, decorGraphics, shadowGfx;
  let clouds=[], starData=[], butterflies=[], petalEmitter=null;
  let player, platforms, itemsGroup, malwareGroup, door;
  let cursors, keySpace;
  let hudText, scoreText, heartsGfx, tipText, itemCountText;
  let progressBg, progressFill, powerIndicator;
  let pauseOverlayGfx, pauseVanImg, pauseLabel;
  let transitionGfx, transitionLabel;
  let score=0, lives=3, livesLostThisLevel=0;
  const MAX_LIVES=5;
  let itemsCollected=0, itemsTotal=0;
  let touch={left:false,right:false,jump:false};
  let awaitingQuiz=false, awaitingStory=false;
  let powered=false, poweredTimer=null, invuln=false;
  const GRAVITY=1100;

  const config = {
    type: Phaser.AUTO,
    resolution: window.devicePixelRatio || 1,
    width: 960, height: 540,
    parent: "game",
    backgroundColor: "#87ceeb",
    physics: { default:"arcade", arcade:{ gravity:{y:GRAVITY}, debug:false, overlapBias:12, tileBias:32 } },
    scale: { mode:Phaser.Scale.ENVELOP, autoCenter:Phaser.Scale.CENTER_BOTH },
    scene: { create, update }
  };

  const game = new Phaser.Game(config);
  window.__drummond_game = game;

  function create() {
    sceneRef = this;
    cursors  = this.input.keyboard.createCursorKeys();
    keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.physics.world.setBounds(0, 0, 2600, 514);
    this.cameras.main.setBounds(0, 0, 2600, 540);

    makeTextures(this);
    initBackground(this);

    shadowGfx = this.add.graphics().setDepth(1);

    // HUD
    hudText      = this.add.text(14, 10, "", { fontSize:"16px", fontStyle:"900", color:"#3b1f08", stroke:"#fdf6e3", strokeThickness:4 }).setScrollFactor(0).setDepth(100);
    scoreText    = this.add.text(14, 32, "", { fontSize:"14px", fontStyle:"900", color:"#3b1f08", stroke:"#fdf6e3", strokeThickness:3 }).setScrollFactor(0).setDepth(100);
    heartsGfx    = this.add.graphics().setScrollFactor(0).setDepth(100);
    tipText      = this.add.text(14, 74, "", { fontSize:"13px", fontStyle:"800", color:"#5c3a1e", stroke:"#fdf6e3", strokeThickness:3 }).setScrollFactor(0).setDepth(100);
    itemCountText= this.add.text(14, 92, "", { fontSize:"12px", fontStyle:"800", color:"#3b2008", stroke:"#fdf6e3", strokeThickness:2 }).setScrollFactor(0).setDepth(100);

    // Barra de progresso
    progressBg   = this.add.graphics().setScrollFactor(0).setDepth(100);
    progressFill = this.add.graphics().setScrollFactor(0).setDepth(100);
    progressBg.fillStyle(0x000000, 0.20);
    progressBg.fillRoundedRect(8, 110, 230, 10, 5);

    // Indicador de poder
    powerIndicator = this.add.text(960-14, 10, "", { fontSize:"14px", fontStyle:"900", color:"#c8a46e", stroke:"#1a0e05", strokeThickness:4 }).setScrollFactor(0).setDepth(102).setOrigin(1,0);

    // Pausa
    pauseOverlayGfx = this.add.graphics().setScrollFactor(0).setDepth(500);
    pauseVanImg  = this.add.image(480, 240, "vanberto_open").setScrollFactor(0).setDepth(501).setScale(3).setAlpha(0);
    pauseLabel   = this.add.text(480, 370, "⏸ PAUSA", { fontSize:"44px", fontStyle:"900", color:"#c8a46e", stroke:"#1a0e05", strokeThickness:7 }).setOrigin(0.5).setScrollFactor(0).setDepth(501).setAlpha(0);

    // Transição
    transitionGfx   = this.add.graphics().setScrollFactor(0).setDepth(800).setAlpha(0);
    transitionLabel = this.add.text(480, 270, "", { fontSize:"32px", fontStyle:"900", color:"#e8c87a", stroke:"#1a0e05", strokeThickness:8, align:"center" }).setOrigin(0.5).setScrollFactor(0).setDepth(801).setAlpha(0);

    platforms    = this.physics.add.staticGroup();
    itemsGroup   = this.physics.add.group({ allowGravity:false });
    malwareGroup = this.physics.add.group();

    player = this.physics.add.sprite(120, 460, "vanberto_open");
    player.setCollideWorldBounds(true);
    player.body.setSize(44, 48);
    player.body.setOffset(26, 40);

    this.physics.add.collider(player, platforms);
    this.physics.add.overlap(player, itemsGroup, onCollectItem, null, this);
    this.physics.add.collider(malwareGroup, platforms);
    this.physics.add.collider(player, malwareGroup, onHitMalware, null, this);

    this.cameras.main.startFollow(player, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(140, 90);

    createTouchInput(this);
    loadGame();
    btnMute.textContent = muted ? "🔇 Som: OFF" : "🔊 Som: ON";
    loadLevel(this, currentLevel || 0);
    scheduleBlink(this);

    // Controlos professor
    if (btnPause && btnRestart) {
      btnPause.onclick = () => {
        if (!sceneRef) return;
        pausedByTeacher = !pausedByTeacher;
        if (pausedByTeacher) {
          sceneRef.physics.pause(); btnPause.textContent = "▶ Continuar"; showPauseScreen(true);
        } else {
          if (!awaitingQuiz && startOverlay.classList.contains("hidden") && historyOverlay.classList.contains("hidden"))
            sceneRef.physics.resume();
          btnPause.textContent = "⏸ Pausa"; showPauseScreen(false);
        }
      };
      btnRestart.onclick = () => {
        if (!sceneRef) return;
        const lvlName = LEVELS[currentLevel]?.name || `Nível ${currentLevel+1}`;
        if (!confirm(`⚠️ Reiniciar o ${lvlName}?\nO progresso neste nível perde-se.`)) return;
        pausedByTeacher=false; btnPause.textContent="⏸ Pausa"; showPauseScreen(false);
        quizOverlay.classList.add("hidden"); btnCloseQuiz.classList.add("hidden");
        awaitingQuiz=false; historyOverlay.classList.add("hidden");
        touch.left=touch.right=touch.jump=false;
        sceneRef.physics.resume(); loadLevel(sceneRef,currentLevel); saveGame();
      };
    }

    if (btnRestartGame) {
      btnRestartGame.onclick = () => {
        if (!sceneRef) return;
        pausedByTeacher=false; btnPause.textContent="⏸ Pausa"; showPauseScreen(false);
        quizOverlay.classList.add("hidden"); btnCloseQuiz.classList.add("hidden");
        historyOverlay.classList.add("hidden"); awaitingQuiz=false;
        touch.left=touch.right=touch.jump=false;
        score=0; lives=3; livesLostThisLevel=0;
        resetQuizStats(); Object.keys(usedQuizByLevel).forEach(k=>usedQuizByLevel[k].clear());
        scoreText.setText(`📜 Pontos: ${score}`); updateHearts();
        sceneRef.physics.resume(); loadLevel(sceneRef,0); saveGame();
      };
    }

    function toggleHighContrast() {
      highContrast=!highContrast;
      document.body.classList.toggle("high-contrast",highContrast);
      const btnC=document.getElementById("btnContrast");
      if (btnC) { btnC.textContent=highContrast?"🌗 Contraste: ON":"🌗 Contraste"; btnC.setAttribute("aria-pressed",highContrast?"true":"false"); }
      if (tipText) tipText.setText(highContrast?"🌗 Alto contraste: ON":"🌗 Alto contraste: OFF");
      saveGame();
    }
    const btnContrastEl=document.getElementById("btnContrast");
    if (btnContrastEl) btnContrastEl.onclick=toggleHighContrast;
    window.addEventListener("keydown",e=>{ if(e.key?.toLowerCase()==="h") toggleHighContrast(); });

    if (btnPresent) {
      btnPresent.onclick=()=>{
        presentationMode=!presentationMode;
        document.body.classList.toggle("presentation-mode",presentationMode);
        btnPresent.textContent=presentationMode?"📽️ Normal":"📽️ Apresentação";
      };
    }
  }

  function showPauseScreen(on) {
    if (!pauseOverlayGfx) return;
    if (on) {
      pauseOverlayGfx.clear(); pauseOverlayGfx.fillStyle(0x000000,0.6); pauseOverlayGfx.fillRect(0,0,960,540);
      pauseVanImg.setAlpha(1);
      sceneRef.tweens.add({targets:pauseVanImg,angle:{from:-6,to:6},duration:900,yoyo:true,repeat:-1,ease:"Sine.easeInOut"});
      pauseLabel.setAlpha(1);
    } else {
      pauseOverlayGfx.clear(); pauseVanImg.setAlpha(0); pauseLabel.setAlpha(0);
      sceneRef.tweens.killTweensOf(pauseVanImg); pauseVanImg.setAngle(0);
    }
  }

  // ===== UPDATE =====
  function update() {
    if (awaitingQuiz||!startOverlay.classList.contains("hidden")||!historyOverlay.classList.contains("hidden")) {
      player.setVelocityX(0); applyVanBertoTexture(sceneRef); updateShadow(); return;
    }
    const speed=powered?320:280;
    const leftDown=cursors.left.isDown||touch.left;
    const rightDown=cursors.right.isDown||touch.right;
    const jumpDown=cursors.up.isDown||keySpace.isDown||touch.jump;

    if (leftDown&&!rightDown) { player.setVelocityX(-speed); player.setFlipX(true);  player.setAngle(-2); }
    else if (rightDown&&!leftDown) { player.setVelocityX(speed); player.setFlipX(false); player.setAngle(2); }
    else { player.setVelocityX(0); player.setAngle(0); }
    player.setScale(powered?1.18:1.0);

    if (jumpDown&&player.body.blocked.down) {
      player.setVelocityY(powered?-680:-650); ensureAudio(); SFX.jump(); touch.jump=false;
      sceneRef.tweens.add({targets:player,scaleY:powered?1.26:1.11,scaleX:powered?1.11:0.95,duration:120,yoyo:true});
    }

    applyVanBertoTexture(sceneRef); updateShadow();

    if (starsGraphics&&starData.length) {
      starsGraphics.clear();
      const t=sceneRef.time.now*0.001;
      starData.forEach(s=>{
        const alpha=0.25+0.65*(0.5+0.5*Math.sin(t*s.speed+s.phase));
        starsGraphics.fillStyle(0xffffff,alpha); starsGraphics.fillCircle(s.x,s.y,s.r);
      });
    }

    if (progressFill&&LEVELS[currentLevel]) updateHUD(LEVELS[currentLevel]);

    butterflies.forEach(b=>{
      b.x+=b.vx; b.y+=Math.sin(b.x*0.012+b.phase)*0.65; b.t+=0.1;
      drawButterfly(b.gfx,b.x,b.y,b.c1,b.c2,b.t);
      const L=LEVELS[currentLevel];
      if(b.x>L.worldW+80)b.x=-60; if(b.x<-80)b.x=L.worldW+60;
    });

    malwareGroup.getChildren().forEach(m=>{
      if(m.body.blocked.left)  m.setVelocityX( Math.abs(m.body.velocity.x));
      if(m.body.blocked.right) m.setVelocityX(-Math.abs(m.body.velocity.x));
      m.rotation+=0.022;
    });
  }

  function updateShadow() {
    if (!shadowGfx||!player) return;
    shadowGfx.clear();
    const px=player.x,py=player.y; let groundY=520;
    platforms.getChildren().forEach(p=>{
      if(!p.body) return;
      if(px>=p.body.left&&px<=p.body.right&&p.body.top>py&&p.body.top<groundY) groundY=p.body.top;
    });
    const dist=Math.max(0,groundY-py), alpha=Math.max(0,0.28-dist*0.001), sc=Math.max(0.3,1-dist*0.003);
    shadowGfx.fillStyle(0x000000,alpha); shadowGfx.fillEllipse(player.x,groundY+2,44*sc,10*sc);
  }

  // ===== Borboletas =====
  function spawnButterflies(scene,worldW) {
    butterflies.forEach(b=>b.gfx.destroy()); butterflies=[];
    const cols=[0xe8c87a,0xc8a46e,0xf5deb3,0xd4a56a,0xffe8a1];
    const count=3+(currentLevel%3);
    for(let i=0;i<count;i++){
      const gfx=scene.add.graphics().setDepth(-5);
      butterflies.push({gfx,x:Math.random()*worldW,y:80+Math.random()*280,vx:(Math.random()<0.5?1:-1)*(0.4+Math.random()*0.5),c1:cols[i%cols.length],c2:cols[(i+2)%cols.length],phase:Math.random()*Math.PI*2,t:0});
    }
  }
  function drawButterfly(gfx,x,y,c1,c2,t) {
    gfx.clear(); const f=Math.abs(Math.sin(t*3));
    gfx.fillStyle(c1,0.68); gfx.fillEllipse(x-9*f,y-3,16*f+2,11); gfx.fillEllipse(x-7*f,y+4,11*f+2,8);
    gfx.fillStyle(c2,0.68); gfx.fillEllipse(x+9*f,y-3,16*f+2,11); gfx.fillEllipse(x+7*f,y+4,11*f+2,8);
    gfx.fillStyle(0x3b1f08,0.7); gfx.fillEllipse(x,y,3,14);
  }

  // ===== Pétalas (flores açorianas) =====
  function startPetals(scene,worldW) {
    if(petalEmitter){petalEmitter.stop();petalEmitter.destroy();}
    petalEmitter=scene.add.particles(0,0,"petal",{
      x:{min:0,max:worldW},y:-10,
      speedX:{min:-10,max:10},speedY:{min:15,max:35},
      rotate:{min:0,max:360},lifespan:{min:5000,max:9000},
      frequency:400,quantity:1,alpha:{start:0.65,end:0},
      scale:{min:0.5,max:1.1},gravityY:0
    }).setDepth(-3);
  }

  // ===== Dificuldade =====
  function difficultyFactor(idx) {
    // Fator suave: começa em 1.0, sobe gradualmente até ~1.35 no nível 10
    let f = 1 + idx * 0.025;
    if (idx >= 6) f += (idx - 6) * 0.015;
    return Math.min(1.35, f);
  }

  // ===== Carregar nível =====
  function loadLevel(scene,idx) {
    currentLevel=idx;
    const L=LEVELS[currentLevel];
    const T=THEMES[L.theme%THEMES.length];

    scene.physics.world.setBounds(0,0,L.worldW,514);
    scene.cameras.main.setBounds(0,0,L.worldW,540);

    platforms.clear(true,true); itemsGroup.clear(true,true); malwareGroup.clear(true,true);
    if(door) door.destroy();

    awaitingQuiz=false; invuln=false; clearPower(scene); livesLostThisLevel=0;
    itemsCollected=0; itemsTotal=L.items.filter(it=>it.kind!=="heart").length;
    updateHUD(L); applyBackground(scene,L.theme%THEMES.length,L.worldW);

    // Plataformas
    L.platforms.forEach(p=>{
      const plat=platforms.create(p.x,p.y,"platform_stone");
      plat.displayWidth=p.w; plat.displayHeight=p.h; plat.refreshBody();
      if(plat.body){plat.body.checkCollision.left=false;plat.body.checkCollision.right=false;}
    });

    // Porta (livro antigo)
    door=scene.physics.add.staticSprite(L.doorX,430,"door_book");
    door.setTint(T.doorTint);
    scene.physics.add.overlap(player,door,()=>tryOpenDoor(scene),null,scene);
    scene.tweens.add({targets:door,alpha:{from:1,to:0.8},duration:800,yoyo:true,repeat:-1});

    // Itens
    const keyMap={scroll:"item_scroll",quill:"item_quill",book:"item_book",scroll_gold:"item_scroll_gold",heart:"item_heart"};
    L.items.forEach(it=>{
      const shadow=scene.add.ellipse(it.x,it.y+22,32,8,0x000000,0.15).setDepth(1);
      scene.tweens.add({targets:shadow,scaleX:{from:1,to:0.7},alpha:{from:0.15,to:0.06},duration:940,yoyo:true,repeat:-1,ease:"Sine.easeInOut"});
      const obj=itemsGroup.create(it.x,it.y,keyMap[it.kind]||"item_scroll");
      obj.setDepth(2);
      scene.tweens.add({targets:obj,y:obj.y-8,duration:940,yoyo:true,repeat:-1,ease:"Sine.easeInOut"});
      obj.setData("kind",it.kind); obj.setData("shadow",shadow);
    });

    // Vírus
    const df=difficultyFactor(currentLevel);
    L.malwares.forEach(m=>spawnVirus(scene,m.x,480,m.vx,df));
    if(L.platforms.length>=5) {
      const mid=L.platforms[Math.floor(L.platforms.length/2)];
      spawnVirus(scene,mid.x,480,(currentLevel%2===0)?170:-170,df);
      if(currentLevel>=6){const q=L.platforms[Math.floor(L.platforms.length/4)];spawnVirus(scene,q.x,480,(currentLevel%2===0)?-185:185,df);}
    }

    spawnButterflies(scene,L.worldW); startPetals(scene,L.worldW);

    // Animação de entrada
    player.setPosition(-60,L.spawn.y); player.setVelocity(400,0);
    touch.left=touch.right=touch.jump=false;
    scene.time.delayedCall(580,()=>{
      player.setPosition(L.spawn.x,L.spawn.y); player.setVelocity(0,0); snapPlayerToGround();
      player.setVelocityY(-300);
      scene.tweens.add({targets:player,scaleX:{from:0.85,to:1},scaleY:{from:1.15,to:1},duration:220,ease:"Bounce.easeOut"});
    });

    tipText.setText(currentLevel>=6?"⚠️ Vírus mais rápidos — cuidado!":"📜 Apanha pergaminhos e chega à 📖 porta!");
    ensureAudio(); SFX.door(); saveGame();
  }

  function spawnVirus(scene,x,y,vx,df){
    const keys=["virus_round","virus_spike","virus_bug"];
    const v=malwareGroup.create(x,y,keys[Math.floor(Math.random()*keys.length)]);
    v.setCollideWorldBounds(true); v.setBounce(1);
    v.setVelocityX(Math.round(vx*df));
    v.body.setSize(52,52,true); v.setDepth(2);
    scene.tweens.add({targets:v,scaleX:{from:1.05,to:1.22},scaleY:{from:1.0,to:1.14},duration:430,yoyo:true,repeat:-1});
  }

  function updateHUD(L) {
    hudText.setText(`${L.name}  (${currentLevel+1}/${LEVELS.length})`);
    scoreText.setText(`📜 Pontos: ${score}`);
    updateHearts();
    itemCountText.setText(`🪶 Ícones: ${itemsCollected}/${itemsTotal}`);
    if(powerIndicator&&!powered) powerIndicator.setText("");

    if(progressFill){
      progressFill.clear();
      const BAR_X=8,BAR_Y=110,BAR_W=230,BAR_H=10;
      const levelPct=currentLevel/LEVELS.length;
      const levelNextPct=(currentLevel+1)/LEVELS.length;
      progressFill.fillStyle(0x5c3a1e,0.55);
      progressFill.fillRoundedRect(BAR_X,BAR_Y,Math.max(4,Math.round(BAR_W*levelPct)),BAR_H,5);
      if(player&&L){
        const worldW=L.worldW||2600,doorX=L.doorX||worldW-200,spawnX=L.spawn?.x||120;
        const px=Math.max(spawnX,Math.min(player.x,doorX));
        const inLevelPct=(px-spawnX)/Math.max(1,doorX-spawnX);
        const segStart=BAR_X+Math.round(BAR_W*levelPct);
        const segEnd=BAR_X+Math.round(BAR_W*levelNextPct);
        const segW=segEnd-segStart;
        progressFill.fillStyle(0xc8a46e,0.9);
        progressFill.fillRoundedRect(segStart,BAR_Y,Math.max(3,Math.round(segW*inLevelPct)),BAR_H,5);
        const markerX=segStart+Math.round(segW*inLevelPct);
        progressFill.fillStyle(0x3b1f08,1); progressFill.fillCircle(markerX,BAR_Y+BAR_H/2,6);
        progressFill.fillStyle(0xfdf6e3,1); progressFill.fillCircle(markerX,BAR_Y+BAR_H/2,3);
        progressFill.fillStyle(0xe8c87a,1); progressFill.fillRect(segEnd-5,BAR_Y+1,8,BAR_H-2);
      }
    }
  }

  function updateHearts(){
    if(!heartsGfx) return;
    heartsGfx.clear();
    const startX=14,y=56,size=12,gap=17;
    for(let i=0;i<MAX_LIVES;i++){
      const x=startX+i*gap, full=i<lives;
      const r=size*0.52;
      heartsGfx.fillStyle(full?0xc0392b:0xfca5a5,full?1:0.4);
      heartsGfx.fillCircle(x-r*0.55,y-r*0.18,r); heartsGfx.fillCircle(x+r*0.55,y-r*0.18,r);
      heartsGfx.fillTriangle(x-size,y-r*0.1,x+size,y-r*0.1,x,y+size*1.05);
      if(full){heartsGfx.fillStyle(0xffffff,0.3);heartsGfx.fillCircle(x-r*0.3,y-r*0.5,r*0.3);}
    }
  }

  function snapPlayerToGround(){
    if(!player?.body||!platforms) return;
    player.body.updateFromGameObject();
    const pb=player.body; let best=null,bestTop=Infinity;
    platforms.getChildren().forEach(p=>{
      if(!p.body) return;
      if(pb.right>p.body.left&&pb.left<p.body.right){
        const top=p.body.top;
        if(top>=pb.bottom-2&&top<bestTop){bestTop=top;best=p;}
      }
    });
    if(best){const dy=pb.bottom-(best.body.top-1);player.setVelocity(0,0);player.y-=dy;player.body.updateFromGameObject();}
  }

  // ===== Porta + Quiz =====
  function tryOpenDoor(scene){
    if(awaitingQuiz) return;
    awaitingQuiz=true; snapPlayerToGround();
    scene.physics.pause(); ensureAudio(); SFX.door();
    lastQuizTheme=LEVELS[currentLevel].quizTheme;
    showQuiz(pickQuizForLevel(currentLevel,LEVELS[currentLevel].quizTheme),(ok)=>{
      if(ok){ensureAudio();if(currentLevel===LEVELS.length-1)SFX.finalWin();else SFX.win();nextLevel(scene);}
      else{scene.physics.resume();awaitingQuiz=false;}
    });
  }

  function playLevelTransition(scene,nextIdx,onMidpoint){
    if(!transitionGfx||!transitionLabel){onMidpoint?.();return;}
    const nextL=LEVELS[nextIdx];
    const label=nextL?`📜 ${nextIdx+1}/${LEVELS.length}\n${nextL.name.replace(/^Nível \d+ — /,"")}` : "🏆 Missão Concluída!";
    transitionGfx.clear(); transitionGfx.fillStyle(0x0a0500,1); transitionGfx.fillRect(0,0,960,540);
    transitionLabel.setText(label);
    scene.tweens.add({targets:[transitionGfx,transitionLabel],alpha:1,duration:320,ease:"Sine.easeIn",onComplete:()=>{
      onMidpoint?.();
      scene.time.delayedCall(520,()=>{
        scene.tweens.add({targets:[transitionGfx,transitionLabel],alpha:0,duration:380,ease:"Sine.easeOut"});
      });
    }});
  }

  function nextLevel(scene){
    const next=currentLevel+1;
    quizOverlay.classList.add("hidden"); btnCloseQuiz.classList.add("hidden"); awaitingQuiz=false;
    scene.physics.pause(); player.setVelocity(0,0);

    if(door){
      door.setOrigin(0,0.5);
      scene.tweens.add({targets:door,scaleX:0,duration:340,ease:"Sine.easeIn",onComplete:()=>{if(door)door.setAlpha(0);}});
    }
    const doorX=LEVELS[currentLevel].doorX;
    scene.tweens.add({targets:player,x:doorX,duration:320,ease:"Sine.easeIn",onComplete:()=>{
      scene.tweens.add({targets:player,scaleX:0,scaleY:0.6,alpha:0,duration:220,ease:"Sine.easeIn",onComplete:()=>{player.setAlpha(1);player.setScale(1);}});
    }});
    player.setFlipX(false);

    const burst=scene.add.particles(0,0,"spark_item",{x:doorX,y:player.y-20,speed:{min:100,max:280},lifespan:600,quantity:30,scale:{start:1.1,end:0},gravityY:400,angle:{min:0,max:360}});
    scene.time.delayedCall(400,()=>burst.destroy());

    if(livesLostThisLevel===0){
      score+=50; bonusStars.textContent="⭐⭐⭐\n+50 Nível Perfeito!";
      bonusStars.classList.add("show"); setTimeout(()=>bonusStars.classList.remove("show"),2000);
    }
    livesLostThisLevel=0;

    setTimeout(()=>{
      if(next>=LEVELS.length){scene.physics.resume();showVictoryScreen(scene);return;}
      score+=100; scoreText.setText(`📜 Pontos: ${score}`);
      showFloat(scene,player.x,player.y-80,"+100 📜","#c8a46e");
      playLevelTransition(scene,next,()=>{
        loadLevel(scene,next);
        scene.physics.resume();
      });
      saveGame();
    },750);
  }

  function showGameOver(){
    try{sceneRef.physics.pause();}catch{}
    awaitingQuiz=true; touch.left=touch.right=touch.jump=false;
    try{player.setVelocity(0,0);}catch{}
    ensureAudio(); SFX.gameOver();
    document.getElementById("gameOverOverlay").classList.remove("hidden");
  }

  function robotDance(scene,done){
    if(!player||!scene){done?.();return;}
    // Coloca o robot numa posição visível no centro do ecrã da câmara
    const camX=scene.cameras.main.scrollX;
    player.setPosition(camX+480, 455);
    player.setVelocity(0,0);
    player.setFlipX(false); player.setAngle(0); player.setScale(1);
    const t1=scene.tweens.add({targets:player,angle:{from:-14,to:14},duration:120,yoyo:true,repeat:24});
    const t2=scene.tweens.add({targets:player,y:{from:455,to:435},duration:200,yoyo:true,repeat:12});
    scene.time.delayedCall(4400,()=>{try{t1.stop();t2.stop();}catch{}player.setAngle(0);player.y=455;done?.();});
  }

  function startConfetti(durationMs=5000){
    const el=document.getElementById("confetti"); if(!el) return;
    el.classList.remove("hidden"); el.innerHTML="";
    const emojis=["📜","✨","⭐","🪶","📖","🏛️","🎉"];
    const vw=Math.max(320,window.innerWidth||800);
    for(let i=0;i<90;i++){
      const s=document.createElement("span");
      s.textContent=emojis[i%emojis.length];
      s.style.left=(Math.random()*vw)+"px";
      s.style.animationDuration=(3.2+Math.random()*2.2)+"s";
      s.style.animationDelay=(Math.random()*1.0)+"s";
      s.style.opacity=(0.75+Math.random()*0.25).toFixed(2);
      el.appendChild(s);
    }
    setTimeout(()=>{el.classList.add("hidden");el.innerHTML="";},durationMs);
  }

  function showVictoryScreen(scene){
    try{scene.physics.pause();}catch{}
    awaitingQuiz=true; // bloqueia qualquer interação de jogo
    touch.left=touch.right=touch.jump=false;
    ensureAudio(); SFX.finalWin(); startConfetti(8000);
    robotDance(scene,()=>{
      const pct=quizStats.total?Math.round((quizStats.correct/quizStats.total)*100):0;
      let medal="🥉 Bronze — missão concluída!";
      if(pct>=70) medal="🥈 Prata — muito bem!";
      if(pct>=90) medal="🥇 Ouro — excelente!";
      const master=(!quizStats.everWrong&&quizStats.total>0)?" 🏛️ Historiador Perfeito!":"";
      document.getElementById("winPlayerName").textContent=playerName||"Historiador Digital";
      document.getElementById("winScore").textContent=score;
      document.getElementById("winPct").textContent=`${quizStats.correct}/${quizStats.total} (${pct}%)`;
      document.getElementById("winMedal").textContent=medal+master;

      const winErrors=document.getElementById("winErrors");
      const winErrorList=document.getElementById("winErrorList");
      if(winErrors&&winErrorList){
        if(quizStats.errors&&quizStats.errors.length>0){
          winErrors.style.display="block"; winErrorList.innerHTML="";
          quizStats.errors.forEach(e=>{
            const li=document.createElement("li");
            li.innerHTML=`<strong>${e.level}:</strong> ${e.q} <span style="color:#ef4444">→ "${e.wrong}"</span>`;
            winErrorList.appendChild(li);
          });
        } else { winErrors.style.display="none"; }
      }
      document.getElementById("winOverlay").classList.remove("hidden");
    });
  }

  function showQuiz(quiz,done,isRetry){
    quizOverlay.classList.remove("hidden");
    quizQuestion.textContent=(isRetry?"🔄 Segunda tentativa! ":"")+quiz.q;
    quizAnswers.innerHTML=""; quizFeedback.textContent=""; quizFeedback.style.color="#3b1f08";
    quizExplanation.textContent=""; quizExplanation.classList.add("hidden");
    btnCloseQuiz.classList.add("hidden");

    const correct=quiz.a.filter(x=>x.ok), wrong=quiz.a.filter(x=>!x.ok);
    for(let i=wrong.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[wrong[i],wrong[j]]=[wrong[j],wrong[i]];}
    const opts=[...correct.slice(0,1),...wrong.slice(0,2)];
    for(let i=opts.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[opts[i],opts[j]]=[opts[j],opts[i]];}

    let answered=false;
    opts.forEach(ans=>{
      const b=document.createElement("button");
      b.className="btn"; b.textContent=ans.t;
      b.setAttribute("aria-label",`Resposta: ${ans.t}`);
      b.onclick=()=>{
        if(answered) return; answered=true;
        ensureAudio(); quizStats.total+=1;

        quizAnswers.querySelectorAll(".btn").forEach(btn=>{
          btn.disabled=true;
          if(btn.textContent===correct[0].t){btn.style.background="#d4edbc";btn.style.borderColor="#3a6a2a";}
          else if(btn===b&&!ans.ok){btn.style.background="#f5c0b8";btn.style.borderColor="#8b2a1e";}
          else{btn.style.opacity="0.45";}
        });

        if(ans.ok){
          quizStats.correct+=1;
          quizFeedback.textContent=isRetry?"✅ Conseguiste na segunda tentativa! 💪":"✅ Muito bem!";
          quizFeedback.style.color="#2d5a1e";
          if(quiz.exp){quizExplanation.textContent="💡 "+quiz.exp;quizExplanation.classList.remove("hidden");}
          if(sceneRef&&player) showFloat(sceneRef,player.x,player.y-90,pickPraise(),"#8b4513");
          SFX.coin();
          setTimeout(()=>{quizOverlay.classList.add("hidden");done(true);},quiz.exp?1800:900);
        } else {
          quizStats.everWrong=true; SFX.hit();
          if(sceneRef&&player){sceneRef.tweens.add({targets:player,angle:{from:-10,to:10},duration:80,yoyo:true,repeat:4,ease:"Sine.easeInOut",onComplete:()=>{if(player)player.setAngle(0);}});}

          // Errar não perde vidas — nova pergunta até acertar
          quizStats.errors=quizStats.errors||[];
          if(!isRetry) quizStats.errors.push({level:LEVELS[currentLevel]?.name||`Nível ${currentLevel+1}`,q:quiz.q,wrong:ans.t,correct:correct[0].t});
          if(quiz.exp){quizExplanation.textContent="💡 "+quiz.exp;quizExplanation.classList.remove("hidden");}
          const tip=QUIZ_TIPS[LEVELS[currentLevel]?.quizTheme]||"";
          quizFeedback.textContent="❌ Quase! A resposta certa era: "+correct[0].t+"\nTenta outra pergunta!";
          if(tip) quizFeedback.textContent+=`\n📜 Lembra-te: ${tip}`;
          quizFeedback.style.color="#8b2a1e";
          btnCloseQuiz.classList.remove("hidden"); btnCloseQuiz.textContent="🔄 Tentar outra pergunta";
          btnCloseQuiz.onclick=()=>{
            btnCloseQuiz.classList.add("hidden");
            showQuiz(pickQuizForLevel(currentLevel,LEVELS[currentLevel].quizTheme),done,true);
          };
        }
      };
      quizAnswers.appendChild(b);
    });
  }

  // ===== Itens =====
  const ITEM_LABELS={
    scroll:      {label:"📜 Pergaminho +10", color:"#8b4513"},
    quill:       {label:"🪶 Pena +10",       color:"#5c3a1e"},
    book:        {label:"📖 Livro +10",       color:"#3b1f08"},
    scroll_gold: {label:"⭐ Pena Dourada! SUPER", color:"#b8860b"},
    heart:       {label:"❤️ +1 Vida!",       color:"#c0392b"}
  };

  function onCollectItem(playerObj,itemObj){
    const kind=itemObj.getData("kind"), shadow=itemObj.getData("shadow");
    if(shadow) shadow.destroy(); itemObj.destroy();
    score+=10; scoreText.setText(`📜 Pontos: ${score}`);
    if(kind!=="heart"&&kind!=="scroll_gold"){ itemsCollected=Math.min(itemsCollected+1,itemsTotal); itemCountText.setText(`🪶 Ícones: ${itemsCollected}/${itemsTotal}`); }
    const lbl=ITEM_LABELS[kind]||{label:"+10 📜",color:"#8b4513"};
    showFloat(sceneRef,playerObj.x,playerObj.y-68,lbl.label,lbl.color);
    if(Math.random()<0.35) showFloat(sceneRef,playerObj.x,playerObj.y-100,pickPraise(),"#8b4513");
    ensureAudio(); SFX.coin();
    const p=sceneRef.add.particles(0,0,"spark_item",{x:playerObj.x,y:playerObj.y,speed:{min:50,max:170},lifespan:370,quantity:14,scale:{start:0.9,end:0},gravityY:400});
    sceneRef.time.delayedCall(260,()=>p.destroy());
    if(kind==="scroll_gold"){givePower(sceneRef);tipText.setText("⭐ SUPER MODO: VanBerto's ficou maior e protegido!");}
    if(kind==="heart"){
      if(lives<MAX_LIVES){
        lives+=1; updateHearts(); ensureAudio(); SFX.life();
        tipText.setText("❤️ Ganhaste uma vida extra!");
        if(heartsGfx&&sceneRef) sceneRef.tweens.add({targets:heartsGfx,scaleX:{from:1,to:1.25},scaleY:{from:1,to:1.25},duration:140,yoyo:true,repeat:1,ease:"Back.easeOut"});
      } else { showFloat(sceneRef,playerObj.x,playerObj.y-100,"❤️ MÁXIMO!","#c0392b"); }
    }
    saveGame();
  }

  function onHitMalware(){
    if(invuln) return;
    ensureAudio(); SFX.hit();
    hitFlash.classList.add("active"); setTimeout(()=>hitFlash.classList.remove("active"),200);
    if(powered){clearPower(sceneRef);setInvuln(sceneRef,800);tipText.setText("🛡️ Super modo usado! Cuidado.");return;}
    lives-=1; updateHearts(); livesLostThisLevel++;
    sceneRef.cameras.main.shake(120,0.006);
    if(heartsGfx&&sceneRef) sceneRef.tweens.add({targets:heartsGfx,x:{from:-4,to:4},duration:60,yoyo:true,repeat:3,ease:"Sine.easeInOut",onComplete:()=>{if(heartsGfx)heartsGfx.x=0;}});
    setInvuln(sceneRef,1200);
    const L=LEVELS[currentLevel];
    touch.left=touch.right=touch.jump=false;
    player.setVelocity(0,0); player.setPosition(L.spawn.x,L.spawn.y); snapPlayerToGround();
    if(lives<=0) showGameOver();
    saveGame();
  }

  function setInvuln(scene,ms){
    invuln=true;
    const tw=scene.tweens.add({targets:player,alpha:{from:1,to:0.35},duration:80,yoyo:true,repeat:Math.floor(ms/160)});
    scene.time.delayedCall(ms,()=>{invuln=false;player.setAlpha(1);tw.stop();});
  }

  function givePower(scene){
    powered=true; ensureAudio(); SFX.power();
    scene.tweens.add({targets:player,scaleX:1.35,scaleY:1.35,duration:140,yoyo:true,repeat:1});
    if(poweredTimer) poweredTimer.remove(false);
    const base=currentLevel>=6?5200:7000;
    if(powerIndicator) powerIndicator.setText(`⭐ SUPER: ${Math.ceil(base/1000)}s`);
    poweredTimer=scene.time.delayedCall(base,()=>{clearPower(scene);tipText.setText("📜 Apanha pergaminhos e chega à porta!");});
  }
  function clearPower(scene){
    powered=false; if(poweredTimer){poweredTimer.remove(false);poweredTimer=null;}
    if(player) player.clearTint();
    if(powerIndicator) powerIndicator.setText("");
  }

  // ===== Touch =====
  function createTouchInput(scene){
    let downAt=0, anyTouchBtnActive=false; const TAP_MS=190;
    scene.input.on("pointerdown",(p)=>{ensureAudio();if(anyTouchBtnActive)return;downAt=scene.time.now;touch.left=p.x<scene.scale.width/2;touch.right=!touch.left;});
    scene.input.on("pointerup",()=>{if(anyTouchBtnActive)return;const held=scene.time.now-downAt;touch.left=false;touch.right=false;if(held<=TAP_MS)touch.jump=true;});
    scene.input.on("pointerout",()=>{touch.left=false;touch.right=false;touch.jump=false;});
    const btnL=document.getElementById("btnLeft"),btnR=document.getElementById("btnRight"),btnJ=document.getElementById("btnJump");
    if(btnL&&btnR&&btnJ){
      const activeBtns=new Set(), updateActive=()=>{anyTouchBtnActive=activeBtns.size>0;};
      const press=(btn,action,val)=>{
        const start=(e)=>{e.preventDefault();ensureAudio();touch[action]=val;btn.classList.add("pressed");activeBtns.add(btn.id);updateActive();};
        const end=(e)=>{e.preventDefault();touch[action]=false;btn.classList.remove("pressed");activeBtns.delete(btn.id);updateActive();};
        btn.addEventListener("touchstart",start,{passive:false});btn.addEventListener("touchend",end,{passive:false});btn.addEventListener("touchcancel",end,{passive:false});
        btn.addEventListener("mousedown",start);btn.addEventListener("mouseup",end);btn.addEventListener("mouseleave",end);
      };
      press(btnL,"left",true); press(btnR,"right",true);
      const jumpStart=(e)=>{e.preventDefault();ensureAudio();touch.jump=true;btnJ.classList.add("pressed");activeBtns.add(btnJ.id);updateActive();};
      const jumpEnd=(e)=>{e.preventDefault();btnJ.classList.remove("pressed");activeBtns.delete(btnJ.id);updateActive();};
      btnJ.addEventListener("touchstart",jumpStart,{passive:false});btnJ.addEventListener("touchend",jumpEnd,{passive:false});btnJ.addEventListener("touchcancel",jumpEnd,{passive:false});
      btnJ.addEventListener("mousedown",jumpStart);btnJ.addEventListener("mouseup",jumpEnd);btnJ.addEventListener("mouseleave",jumpEnd);
    }
  }

  // ===== Animação VanBerto =====
  function scheduleBlink(scene){
    const blinkOnce=()=>{
      if(!player) return;
      player.setTexture("vanberto_blink");
      scene.time.delayedCall(120,()=>{if(player)applyVanBertoTexture(scene);});
      scene.time.delayedCall(2200+Math.floor(Math.random()*2600),blinkOnce);
    };
    scene.time.delayedCall(1800,blinkOnce);
  }

  function applyVanBertoTexture(scene){
    if(!player||!player.body) return;
    if(awaitingQuiz||!startOverlay.classList.contains("hidden")||!historyOverlay.classList.contains("hidden")){
      if(player.texture.key!=="vanberto_open") player.setTexture("vanberto_open"); return;
    }
    const onGround=!!player.body.blocked.down, moving=Math.abs(player.body.velocity.x)>5;
    if(onGround&&moving){
      const step=Math.floor(scene.time.now/140)%2;
      const tex=step===0?"vanberto_walk1":"vanberto_walk2";
      if(player.texture.key!==tex) player.setTexture(tex);
    } else { if(player.texture.key!=="vanberto_open") player.setTexture("vanberto_open"); }
  }

  // ===== TEXTURAS =====
  function makeTextures(scene){
    makePlatformTexture(scene);
    makeDoorTexture(scene);
    makeVirusTextures(scene);
    makeSparkTexture(scene);
    makePetalTexture(scene);
    makeItemTextures(scene);
    makeVanBertoTexture(scene,"vanberto_open",false,-1);
    makeVanBertoTexture(scene,"vanberto_blink",true,-1);
    makeVanBertoTexture(scene,"vanberto_walk1",false,0);
    makeVanBertoTexture(scene,"vanberto_walk2",false,1);
  }

  // Plataforma de pedra açoriana
  function makePlatformTexture(scene){
    if(scene.textures.exists("platform_stone")) return;
    const g=scene.make.graphics({x:0,y:0,add:false});
    g.fillStyle(0x000000,0.2); g.fillRoundedRect(3,22,100,6,3);
    g.fillStyle(0x5c3a1e,1);   g.fillRoundedRect(0,5,100,19,4);
    g.fillStyle(0x7a5030,1);   g.fillRoundedRect(0,0,100,9,4);
    g.lineStyle(2.5,0xfdf6e3,0.9); g.strokeRect(0,0,100,2);
    g.fillStyle(0xc8a46e,0.3);
    for(let i=0;i<5;i++) g.fillRect(6+i*18,10,12,3);
    g.fillStyle(0xe8c87a,0.4); g.fillRoundedRect(3,1,94,4,3);
    g.lineStyle(2,0x3b1f08,0.9); g.strokeRoundedRect(0,0,100,24,4);
    [14,36,58,82].forEach(fx=>{g.fillStyle(0xc8a46e,1);g.fillCircle(fx,3,2.5);g.fillStyle(0xfdf6e3,0.7);g.fillCircle(fx,3,1);});
    g.generateTexture("platform_stone",100,28); g.destroy();
  }

  // Porta — livro antigo
  function makeDoorTexture(scene){
    if(scene.textures.exists("door_book")) return;
    const w=64,h=82, tex=scene.textures.createCanvas("door_book",w,h), ctx=tex.getContext();
    // Capa
    ctx.fillStyle="#5c3a1e"; ctx.beginPath(); ctx.roundRect(4,2,56,72,6); ctx.fill();
    ctx.strokeStyle="#c8a46e"; ctx.lineWidth=2.5; ctx.beginPath(); ctx.roundRect(4,2,56,72,6); ctx.stroke();
    // Lombo
    ctx.fillStyle="#3b1f08"; ctx.fillRect(4,2,10,72);
    ctx.strokeStyle="#c8a46e"; ctx.lineWidth=1; ctx.strokeRect(4,2,10,72);
    // Páginas
    ctx.fillStyle="#fdf6e3"; ctx.beginPath(); ctx.roundRect(16,6,40,64,3); ctx.fill();
    ctx.fillStyle="#f5e6c8"; ctx.beginPath(); ctx.roundRect(18,8,36,60,2); ctx.fill();
    // Título
    ctx.font="bold 8px Georgia,serif"; ctx.fillStyle="#5c3a1e"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText("ANAIS",36,28); ctx.fillText("DA",36,38); ctx.fillText("ILHA",36,48); ctx.fillText("TERCEIRA",36,58);
    // Decoração
    ctx.font="14px Apple Color Emoji,Segoe UI Emoji,sans-serif"; ctx.fillText("📜",36,18);
    // Marca lateral
    ctx.fillStyle="#c8a46e"; ctx.fillRect(55,20,4,30);
    tex.refresh();
  }

  // ===== Vírus — texturas melhoradas (port. do Internet Segura) =====
  function makeVirusTextures(scene){
    // ── Redondo (vermelho) ──
    if(!scene.textures.exists("virus_round")){
      const tex=scene.textures.createCanvas("virus_round",60,60), ctx=tex.getContext();
      const cx=30, cy=30;
      ctx.beginPath(); ctx.arc(cx,cy,28,0,Math.PI*2); ctx.fillStyle="rgba(220,38,38,0.18)"; ctx.fill();
      const gr=ctx.createRadialGradient(cx-6,cy-6,4,cx,cy,22);
      gr.addColorStop(0,"#fca5a5"); gr.addColorStop(1,"#ef4444");
      ctx.beginPath(); ctx.arc(cx,cy,22,0,Math.PI*2); ctx.fillStyle=gr; ctx.fill();
      ctx.strokeStyle="#991b1b"; ctx.lineWidth=2.5;
      ctx.beginPath(); ctx.arc(cx,cy,22,0,Math.PI*2); ctx.stroke();
      for(let i=0;i<8;i++){
        const a=(Math.PI*2*i)/8;
        const x1=cx+Math.cos(a)*22, y1=cy+Math.sin(a)*22;
        const x2=cx+Math.cos(a)*30, y2=cy+Math.sin(a)*30;
        ctx.strokeStyle="#ef4444"; ctx.lineWidth=3;
        ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x2,y2,3,0,Math.PI*2); ctx.fillStyle="#fca5a5"; ctx.fill();
      }
      ctx.fillStyle="#7f1d1d";
      ctx.beginPath(); ctx.arc(cx-7,cy-5,3.5,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx+7,cy-5,3.5,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx-5,cy+7,1.5,0,Math.PI*2); ctx.fillStyle="#fca5a5"; ctx.fill();
      ctx.beginPath(); ctx.arc(cx,   cy+7,1.5,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx+5, cy+7,1.5,0,Math.PI*2); ctx.fill();
      tex.refresh();
    }
    // ── Estrela (laranja) ──
    if(!scene.textures.exists("virus_spike")){
      const tex=scene.textures.createCanvas("virus_spike",60,60), ctx=tex.getContext();
      const cx=30, cy=30, r1=24, r2=14;
      ctx.beginPath();
      for(let i=0;i<20;i++){
        const a=(Math.PI*2*i)/20-Math.PI/2, r=i%2===0?r1:r2;
        if(i===0) ctx.moveTo(cx+Math.cos(a)*r, cy+Math.sin(a)*r);
        else ctx.lineTo(cx+Math.cos(a)*r, cy+Math.sin(a)*r);
      }
      ctx.closePath(); ctx.fillStyle="#f97316"; ctx.fill();
      ctx.strokeStyle="#c2410c"; ctx.lineWidth=2; ctx.stroke();
      ctx.globalAlpha=0.3; ctx.beginPath(); ctx.arc(cx-5,cy-5,8,0,Math.PI*2); ctx.fillStyle="#fff7ed"; ctx.fill(); ctx.globalAlpha=1;
      ctx.fillStyle="#431407";
      ctx.beginPath(); ctx.arc(cx-6,cy-3,3,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx+6,cy-3,3,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle="#431407"; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(cx,cy+7,4,0.2,Math.PI-0.2); ctx.stroke();
      tex.refresh();
    }
    // ── Bicho (roxo) com antenas, pernas e olhos com brilho ──
    if(!scene.textures.exists("virus_bug")){
      const tex=scene.textures.createCanvas("virus_bug",60,60), ctx=tex.getContext();
      const gr=ctx.createRadialGradient(24,22,4,30,28,22);
      gr.addColorStop(0,"#d8b4fe"); gr.addColorStop(1,"#7c3aed");
      ctx.beginPath(); ctx.ellipse(30,30,22,18,0,0,Math.PI*2); ctx.fillStyle=gr; ctx.fill();
      ctx.strokeStyle="#4c1d95"; ctx.lineWidth=2.5;
      ctx.beginPath(); ctx.ellipse(30,30,22,18,0,0,Math.PI*2); ctx.stroke();
      ctx.strokeStyle="#4c1d95"; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(24,13); ctx.lineTo(18,4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(36,13); ctx.lineTo(42,4); ctx.stroke();
      ctx.beginPath(); ctx.arc(18,4,3,0,Math.PI*2); ctx.fillStyle="#7c3aed"; ctx.fill();
      ctx.beginPath(); ctx.arc(42,4,3,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle="#4c1d95"; ctx.lineWidth=2;
      for(let i=0;i<3;i++){
        const y=22+i*10;
        ctx.beginPath(); ctx.moveTo(8,y); ctx.lineTo(20,y+2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(52,y); ctx.lineTo(40,y+2); ctx.stroke();
      }
      ctx.fillStyle="#1e1b4b";
      ctx.beginPath(); ctx.arc(24,27,3.5,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(36,27,3.5,0,Math.PI*2); ctx.fill();
      ctx.fillStyle="white";
      ctx.beginPath(); ctx.arc(22.5,25.5,1.5,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(34.5,25.5,1.5,0,Math.PI*2); ctx.fill();
      tex.refresh();
    }
  }

  function makeSparkTexture(scene){
    if(scene.textures.exists("spark_item")) return;
    const g=scene.make.graphics({x:0,y:0,add:false});
    g.fillStyle(0xe8c87a,1);g.fillCircle(6,6,6);g.generateTexture("spark_item",12,12);g.destroy();
  }

  function makePetalTexture(scene){
    if(scene.textures.exists("petal")) return;
    const tex=scene.textures.createCanvas("petal",14,10),ctx=tex.getContext();
    ctx.fillStyle="#e8c87a";ctx.beginPath();ctx.ellipse(7,5,6,4,0.4,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#c8a46e";ctx.lineWidth=0.8;ctx.stroke();tex.refresh();
  }

  function makeItemTextures(scene){
    makeScrollTexture(scene,"item_scroll","#c8a46e","#8b4513");
    makeScrollGoldTexture(scene);
    makeQuillTexture(scene);
    makeBookTexture(scene);
    makeHeartTexture(scene);
  }

  function makeScrollTexture(scene,key,colorLight,colorDark){
    if(scene.textures.exists(key)) return;
    const tex=scene.textures.createCanvas(key,48,52),ctx=tex.getContext();
    // Rolo
    ctx.fillStyle=colorLight; ctx.beginPath(); ctx.roundRect(6,8,36,36,3); ctx.fill();
    ctx.strokeStyle=colorDark; ctx.lineWidth=2; ctx.stroke();
    // Partes enroladas (topo e base)
    ctx.fillStyle=colorDark; ctx.beginPath(); ctx.roundRect(4,6,40,6,3); ctx.fill();
    ctx.beginPath(); ctx.roundRect(4,40,40,6,3); ctx.fill();
    // Linhas de texto
    ctx.strokeStyle=colorDark; ctx.lineWidth=1.2; ctx.globalAlpha=0.5;
    for(let y=16;y<42;y+=5){ctx.beginPath();ctx.moveTo(10,y);ctx.lineTo(38,y);ctx.stroke();}
    ctx.globalAlpha=1;
    // Brilho
    ctx.fillStyle="rgba(255,255,255,0.3)"; ctx.fillRect(8,10,14,32);
    tex.refresh();
  }

  function makeScrollGoldTexture(scene){
    if(scene.textures.exists("item_scroll_gold")) return;
    const tex=scene.textures.createCanvas("item_scroll_gold",52,56),ctx=tex.getContext();
    const gr=ctx.createLinearGradient(4,4,48,52);
    gr.addColorStop(0,"#fef9c3"); gr.addColorStop(0.5,"#fde047"); gr.addColorStop(1,"#b45309");
    ctx.fillStyle=gr; ctx.beginPath(); ctx.roundRect(6,8,40,40,3); ctx.fill();
    ctx.strokeStyle="#92400e"; ctx.lineWidth=2.5; ctx.stroke();
    ctx.fillStyle="#92400e"; ctx.beginPath(); ctx.roundRect(4,6,44,6,3); ctx.fill();
    ctx.beginPath(); ctx.roundRect(4,42,44,6,3); ctx.fill();
    ctx.font="18px Apple Color Emoji,Segoe UI Emoji,sans-serif";
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("⭐",26,29);
    ctx.fillStyle="rgba(255,255,255,0.3)"; ctx.fillRect(8,10,16,36);
    tex.refresh();
  }

  function makeQuillTexture(scene){
    if(scene.textures.exists("item_quill")) return;
    // Pena estilo emoji 🪶 — inclinada ~40°, larga no meio, ponta cálamo em baixo-esquerda
    const W=58, H=60;
    const tex=scene.textures.createCanvas("item_quill",W,H), ctx=tex.getContext();
    ctx.clearRect(0,0,W,H);

    // Nervura: bezier de (10,52) [ponta] a (50,6) [topo]
    const SP=[10,52], SC1=[16,37], SC2=[37,18], EP=[50,6];

    function bez(t,a,b,c,d){
      return (1-t)**3*a + 3*(1-t)**2*t*b + 3*(1-t)*t**2*c + t**3*d;
    }
    function spineAt(t){
      return [bez(t,SP[0],SC1[0],SC2[0],EP[0]), bez(t,SP[1],SC1[1],SC2[1],EP[1])];
    }
    function tangentAt(t){
      const dx=3*((1-t)**2*(SC1[0]-SP[0])+2*(1-t)*t*(SC2[0]-SC1[0])+t**2*(EP[0]-SC2[0]));
      const dy=3*((1-t)**2*(SC1[1]-SP[1])+2*(1-t)*t*(SC2[1]-SC1[1])+t**2*(EP[1]-SC2[1]));
      const l=Math.sqrt(dx*dx+dy*dy)||1;
      return [dx/l, dy/l];
    }
    function perpAt(t){ const [tx,ty]=tangentAt(t); return [-ty,tx]; }
    function featherW(t){
      // 0=ponta, 1=topo — larga no meio, fecha nos extremos
      if(t<0.07) return t*55;
      if(t<0.30) return 3.8+(t-0.07)/0.23*13;
      if(t<0.65) return 16.8-(t-0.30)/0.35*4.5;
      return 12.3-(t-0.65)/0.35*12.3;
    }

    const N=60;
    const sideL=[], sideR=[];
    for(let i=0;i<=N;i++){
      const t=i/N;
      const [sx,sy]=spineAt(t);
      const [px,py]=perpAt(t);
      const w=featherW(t);
      sideL.push([sx-px*w*0.63, sy-py*w*0.63]);
      sideR.push([sx+px*w*0.37, sy+py*w*0.37]);
    }

    // ── Preenche o corpo em fatias com gradiente dourado ──
    ctx.save();
    for(let i=0;i<N;i++){
      const t=(i+0.5)/N;
      const [sx,sy]=spineAt(t);   const [px,py]=perpAt(t);   const w=featherW(t);
      const t2=(i+1)/N;
      const [sx2,sy2]=spineAt(t2); const [px2,py2]=perpAt(t2); const w2=featherW(t2);
      const wL=w*0.63, wR=w*0.37, wL2=w2*0.63, wR2=w2*0.37;

      // Metade superior (clara)
      ctx.beginPath();
      ctx.moveTo(sx,sy); ctx.lineTo(sx2,sy2);
      ctx.lineTo(sx2-px2*wL2,sy2-py2*wL2); ctx.lineTo(sx-px*wL,sy-py*wL);
      ctx.closePath();
      const li=Math.round(248-t*28), gi=Math.round(228-t*38), bi=Math.round(178-t*48);
      ctx.fillStyle=`rgb(${li},${gi},${bi})`; ctx.fill();

      // Metade inferior (mais escura/dourada)
      ctx.beginPath();
      ctx.moveTo(sx,sy); ctx.lineTo(sx2,sy2);
      ctx.lineTo(sx2+px2*wR2,sy2+py2*wR2); ctx.lineTo(sx+px*wR,sy+py*wR);
      ctx.closePath();
      const ri=Math.round(200-t*22), ggi=Math.round(162-t*28), bbi=Math.round(88-t*22);
      ctx.fillStyle=`rgb(${ri},${ggi},${bbi})`; ctx.fill();
    }
    ctx.restore();

    // ── Barbas (filamentos ao longo da nervura) ──
    ctx.save(); ctx.lineCap="round";
    const NBARBS=24;
    for(let i=1;i<NBARBS;i++){
      const t=i/NBARBS;
      if(t<0.07) continue;
      const [sx,sy]=spineAt(t);
      const [px,py]=perpAt(t);
      const [tx,ty]=tangentAt(t);
      const w=featherW(t);
      const wL=w*0.63, wR=w*0.37;
      const alpha=(0.38+t*0.35).toFixed(2);
      const alpha2=(0.22+t*0.2).toFixed(2);

      // Barba esquerda (superior, longa)
      const bx=sx-px*wL, by=sy-py*wL;
      const mx=sx-px*wL*0.5-ty*2, my=sy-py*wL*0.5+tx*2;
      ctx.strokeStyle=`rgba(155,105,35,${alpha})`; ctx.lineWidth=0.85;
      ctx.beginPath(); ctx.moveTo(sx,sy); ctx.quadraticCurveTo(mx,my,bx,by); ctx.stroke();
      // Barba secundária clara
      ctx.strokeStyle=`rgba(235,205,130,${alpha2})`; ctx.lineWidth=0.5;
      ctx.beginPath(); ctx.moveTo(sx,sy); ctx.quadraticCurveTo(mx-ty,my+tx,bx-ty,by+tx); ctx.stroke();

      // Barba direita (inferior, curta)
      const bx2=sx+px*wR, by2=sy+py*wR;
      const mx2=sx+px*wR*0.5+ty*1.5, my2=sy+py*wR*0.5-tx*1.5;
      ctx.strokeStyle=`rgba(140,92,28,${(+alpha-0.12).toFixed(2)})`; ctx.lineWidth=0.7;
      ctx.beginPath(); ctx.moveTo(sx,sy); ctx.quadraticCurveTo(mx2,my2,bx2,by2); ctx.stroke();
    }
    ctx.restore();

    // ── Contorno exterior ──
    ctx.beginPath();
    ctx.moveTo(sideL[0][0],sideL[0][1]);
    sideL.forEach(([x,y])=>ctx.lineTo(x,y));
    [...sideR].reverse().forEach(([x,y])=>ctx.lineTo(x,y));
    ctx.closePath();
    ctx.strokeStyle="rgba(100,58,10,0.8)"; ctx.lineWidth=1.1; ctx.stroke();

    // ── Nervura central ──
    ctx.save();
    ctx.strokeStyle="#5c3a0e"; ctx.lineWidth=1.5; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(SP[0],SP[1]);
    ctx.bezierCurveTo(SC1[0],SC1[1],SC2[0],SC2[1],EP[0],EP[1]);
    ctx.stroke();
    // Brilho da nervura
    ctx.strokeStyle="rgba(240,210,130,0.55)"; ctx.lineWidth=0.6;
    ctx.beginPath(); ctx.moveTo(SP[0]+0.5,SP[1]-0.5);
    ctx.bezierCurveTo(SC1[0]+0.5,SC1[1]-0.5,SC2[0]+0.5,SC2[1]-0.5,EP[0]+0.5,EP[1]-0.5);
    ctx.stroke();
    ctx.restore();

    // ── Reflexo suave no lado claro ──
    ctx.save(); ctx.globalAlpha=0.15;
    ctx.beginPath();
    const mL=sideL[Math.floor(N*0.3)], mL2=sideL[Math.floor(N*0.7)];
    const mS=spineAt(0.3), mS2=spineAt(0.7);
    ctx.moveTo(mL[0],mL[1]); ctx.lineTo(mL2[0],mL2[1]);
    ctx.lineTo(mS2[0],mS2[1]); ctx.lineTo(mS[0],mS[1]);
    ctx.closePath();
    ctx.fillStyle="#ffffff"; ctx.fill();
    ctx.restore();

    // ── Cálamo (ponta de escrita) ──
    ctx.save();
    ctx.strokeStyle="#3b1f06"; ctx.lineWidth=1.5; ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(10,52); ctx.lineTo(4,58); ctx.stroke();
    ctx.strokeStyle="rgba(200,160,70,0.55)"; ctx.lineWidth=0.7;
    ctx.beginPath(); ctx.moveTo(10,51); ctx.lineTo(5,57); ctx.stroke();
    ctx.restore();

    tex.refresh();
  }

  function makeBookTexture(scene){
    if(scene.textures.exists("item_book")) return;
    const tex=scene.textures.createCanvas("item_book",46,50),ctx=tex.getContext();
    // Capa
    ctx.fillStyle="#5c3a1e"; ctx.beginPath(); ctx.roundRect(4,2,38,44,4); ctx.fill();
    ctx.strokeStyle="#c8a46e"; ctx.lineWidth=2; ctx.stroke();
    // Lombo
    ctx.fillStyle="#3b1f08"; ctx.fillRect(4,2,8,44);
    // Interior
    ctx.fillStyle="#fdf6e3"; ctx.beginPath(); ctx.roundRect(14,5,25,38,2); ctx.fill();
    // Linhas
    ctx.strokeStyle="#c8a46e"; ctx.lineWidth=0.8; ctx.globalAlpha=0.5;
    for(let y=12;y<40;y+=5){ctx.beginPath();ctx.moveTo(16,y);ctx.lineTo(37,y);ctx.stroke();}
    ctx.globalAlpha=1;
    // Cruz decorativa na capa
    ctx.strokeStyle="#c8a46e"; ctx.lineWidth=1.5; ctx.globalAlpha=0.6;
    ctx.beginPath(); ctx.moveTo(8,14); ctx.lineTo(8,34); ctx.stroke();
    ctx.globalAlpha=1;
    tex.refresh();
  }

  function makeHeartTexture(scene){
    if(scene.textures.exists("item_heart")) return;
    const tex=scene.textures.createCanvas("item_heart",50,50),ctx=tex.getContext();
    ctx.beginPath();
    ctx.moveTo(25,42);ctx.bezierCurveTo(6,30,4,16,12,10);ctx.bezierCurveTo(17,6,22,8,25,13);
    ctx.bezierCurveTo(28,8,33,6,38,10);ctx.bezierCurveTo(46,16,44,30,25,42);ctx.closePath();
    const hgr=ctx.createRadialGradient(18,14,3,25,26,20);
    hgr.addColorStop(0,"#fecdd3");hgr.addColorStop(1,"#e11d48");
    ctx.fillStyle=hgr;ctx.fill();ctx.strokeStyle="#9f1239";ctx.lineWidth=2;ctx.stroke();
    ctx.beginPath();ctx.ellipse(18,16,5,3,-0.5,0,Math.PI*2);ctx.fillStyle="rgba(255,255,255,0.45)";ctx.fill();
    tex.refresh();
  }

  // ===== VanBerto — versão original =====
  function rrVan(ctx,x,y,w,h,r){
    const rr=Math.min(r,w/2,h/2);
    ctx.beginPath();ctx.moveTo(x+rr,y);ctx.arcTo(x+w,y,x+w,y+h,rr);ctx.arcTo(x+w,y+h,x,y+h,rr);ctx.arcTo(x,y+h,x,y,rr);ctx.arcTo(x,y,x+w,y,rr);ctx.closePath();
  }
  function cVan(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  function cfVan(ctx,x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
  function lVan(ctx,x1,y1,x2,y2){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}

  function makeVanBertoTexture(scene,key,blink,step){
    if(scene.textures.exists(key)) return;
    const w=96,h=96, tex=scene.textures.createCanvas(key,w,h), ctx=tex.getContext();
    ctx.clearRect(0,0,w,h);
    ctx.globalAlpha=0.35; ctx.beginPath(); ctx.arc(48,52,40,0,Math.PI*2); ctx.fillStyle="#93c5fd"; ctx.fill(); ctx.globalAlpha=1;
    const bodyGrad=ctx.createLinearGradient(0,38,0,88); bodyGrad.addColorStop(0,"#e5f2ff"); bodyGrad.addColorStop(1,"#bfdbfe");
    const headGrad=ctx.createLinearGradient(0,10,0,44); headGrad.addColorStop(0,"#e5f2ff"); headGrad.addColorStop(1,"#bfdbfe");
    rrVan(ctx,26,10,44,34,18); ctx.fillStyle=headGrad; ctx.fill();
    const visorGrad=ctx.createLinearGradient(30,16,66,34); visorGrad.addColorStop(0,"#22d3ee"); visorGrad.addColorStop(1,"#38bdf8");
    rrVan(ctx,32,18,32,18,10); ctx.fillStyle=visorGrad; ctx.fill();
    if(blink){ctx.globalAlpha=0.85;rrVan(ctx,32,18,32,18,10);ctx.fillStyle="#e5f2ff";ctx.fill();ctx.globalAlpha=1;}
    ctx.fillStyle="#0f172a";
    if(!blink){cVan(ctx,41,27,3);cVan(ctx,55,27,3);}
    else{ctx.lineWidth=3;ctx.strokeStyle="#0f172a";lVan(ctx,38,27,44,27);lVan(ctx,52,27,58,27);}
    ctx.lineWidth=4; ctx.strokeStyle="#38bdf8"; ctx.beginPath(); ctx.moveTo(48,10); ctx.lineTo(48,3); ctx.stroke();
    cfVan(ctx,48,3,5,"#38bdf8");
    rrVan(ctx,22,40,52,40,20); ctx.fillStyle=bodyGrad; ctx.fill();
    cfVan(ctx,48,62,8,"#9ca3af");
    rrVan(ctx,14,48,8,24,6); ctx.fillStyle="#e5e7eb"; ctx.fill();
    rrVan(ctx,74,48,8,24,6); ctx.fill();
    const baseY=74, stepAmt=3; let leftY=baseY, rightY=baseY;
    if(step===0){leftY=baseY-stepAmt;rightY=baseY+stepAmt;}
    else if(step===1){leftY=baseY+stepAmt;rightY=baseY-stepAmt;}
    rrVan(ctx,30,leftY,14,10,4); ctx.fillStyle="#1f2937"; ctx.fill();
    rrVan(ctx,52,rightY,14,10,4); ctx.fill();
    ctx.lineWidth=3; ctx.strokeStyle="#0f172a";
    rrVan(ctx,26,10,44,34,18); ctx.stroke();
    rrVan(ctx,22,40,52,40,20); ctx.stroke();
    tex.refresh();
  }

  // ===== Fundo =====
  function initBackground(scene){
    bgGraphics    =scene.add.graphics().setDepth(-60);
    starsGraphics =scene.add.graphics().setDepth(-55);
    hillsGraphics =scene.add.graphics().setDepth(-50);
    groundGraphics=scene.add.graphics().setDepth(-10);
    decorGraphics =scene.add.graphics().setDepth(-8);
    clouds=[]; for(let i=0;i<20;i++) clouds.push(scene.add.graphics().setDepth(-40));
    applyBackground(scene,0,2600);
  }

  function applyBackground(scene,themeIdx,worldW){
    const T=THEMES[themeIdx]||THEMES[0];
    bgGraphics.clear(); bgGraphics.fillGradientStyle(T.skyTop,T.skyTop,T.skyBot,T.skyBot,1); bgGraphics.fillRect(0,0,worldW,540);
    starsGraphics.clear(); starData=[];
    const starCount=30+Math.floor(worldW/100);
    for(let i=0;i<starCount;i++) starData.push({x:Math.random()*worldW,y:12+Math.random()*280,r:0.7+Math.random()*1.4,phase:Math.random()*Math.PI*2,speed:0.5+Math.random()*1.1});
    const sp=Math.max(130,Math.floor(worldW/(clouds.length+1)));
    clouds.forEach((g,i)=>{
      g.clear(); const x=100+i*sp,y=55+(i%5)*24,r=18+(i%3)*5;
      g.fillStyle(0xffffff,0.15);g.fillCircle(x+2,y+4,r);g.fillCircle(x+26,y+8,r-4);g.fillCircle(x-20,y+8,r-3);
      g.fillStyle(0xffffff,0.65);g.fillCircle(x,y,r);g.fillCircle(x+24,y+6,r-4);g.fillCircle(x-22,y+7,r-3);g.fillCircle(x+12,y-6,r-7);
    });
    hillsGraphics.clear();
    hillsGraphics.fillStyle(T.hillColor,0.3);
    for(let i=0;i<Math.ceil(worldW/320)+1;i++) hillsGraphics.fillEllipse(i*320+160,420,400,200);
    hillsGraphics.fillStyle(T.grassTop,0.2);
    for(let i=0;i<Math.ceil(worldW/240)+1;i++) hillsGraphics.fillEllipse(i*240+80+(i%2)*60,450,320,160);
    groundGraphics.clear();
    groundGraphics.fillStyle(T.grassTop,1); groundGraphics.fillRect(0,510,worldW,30);
    groundGraphics.fillStyle(0xfdf6e3,0.35); groundGraphics.fillRect(0,510,worldW,8);
    groundGraphics.fillStyle(0x000000,0.1); groundGraphics.fillRect(0,534,worldW,6);
    decorGraphics.clear();
    const dc=[0xc8a46e,0xe8c87a,0xfdf6e3,0xd4a56a,0xb8860b];
    for(let i=0;i<Math.floor(worldW/55);i++){
      const fx=18+i*55+(i%3)*8,fy=514+(i%2)*3,c=dc[i%dc.length];
      decorGraphics.fillStyle(c,0.7);decorGraphics.fillCircle(fx,fy,4);
      decorGraphics.fillStyle(0xffffff,0.6);decorGraphics.fillCircle(fx,fy,1.5);
    }
  }

  // ===== Botões UI =====
  btnMute.onclick=()=>{muted=!muted;btnMute.textContent=muted?"🔇 Som: OFF":"🔊 Som: ON";if(!muted){ensureAudio();SFX.coin();}saveGame();};
  btnHow.onclick=()=>howOverlay.classList.remove("hidden");
  btnCloseHow.onclick=()=>howOverlay.classList.add("hidden");

  btnStart.onclick=()=>{
    ensureAudio();SFX.coin();
    playerName=(playerNameInput?.value||"").trim();
    currentLevel=0;score=0;lives=3;livesLostThisLevel=0;
    quizStats.total=0;quizStats.correct=0;quizStats.everWrong=false;quizStats.errors=[];
    try{localStorage.removeItem(SAVE_KEY);}catch{}
    startOverlay.classList.add("hidden");
    document.body.classList.add("game-started");
    const legend=document.getElementById("legend");
    if(legend) legend.classList.remove("hidden");
    if(sceneRef){loadLevel(sceneRef,0);showHistory(0,()=>{});saveGame();}
  };

  const btnRetry=document.getElementById("btnRetry"), btnExit=document.getElementById("btnExit");
  if(btnRetry) btnRetry.onclick=()=>{
    gameOverOverlay.classList.add("hidden");
    lives=3;score=0;resetQuizStats();livesLostThisLevel=0;
    Object.keys(usedQuizByLevel).forEach(k=>usedQuizByLevel[k].clear());
    scoreText.setText(`📜 Pontos: ${score}`);updateHearts();
    awaitingQuiz=false;sceneRef.physics.resume();loadLevel(sceneRef,0);saveGame();
  };
  if(btnExit) btnExit.onclick=()=>{
    gameOverOverlay.classList.add("hidden");try{sceneRef.physics.pause();}catch{}
    lives=3;score=0;resetQuizStats();livesLostThisLevel=0;
    startOverlay.classList.remove("hidden");
  };

  const btnWinRestart=document.getElementById("btnWinRestart");
  if(btnWinRestart) btnWinRestart.onclick=()=>{
    winOverlay.classList.add("hidden");
    document.getElementById("confetti")?.classList.add("hidden");
    lives=3;score=0;currentLevel=0;resetQuizStats();livesLostThisLevel=0;
    Object.keys(usedQuizByLevel).forEach(k=>usedQuizByLevel[k].clear());
    awaitingQuiz=false;
    try{sceneRef.physics.pause();}catch{}
    startOverlay.classList.remove("hidden");
    document.body.classList.remove("game-started");
    document.getElementById("legend")?.classList.add("hidden");
    saveGame();
  };
});

// Resize
window.addEventListener("resize",()=>{try{if(window.__drummond_game?.scale)window.__drummond_game.scale.refresh();}catch{}});

// Pausa automática ao mudar de separador
document.addEventListener("visibilitychange",()=>{
  try{
    const game=window.__drummond_game; if(!game) return;
    const scene=game.scene.scenes[0]; if(!scene) return;
    if(document.hidden){scene.physics.pause();}
    else{
      const overlays=["startOverlay","quizOverlay","historyOverlay","gameOverOverlay","winOverlay"];
      const anyOpen=overlays.some(id=>{const el=document.getElementById(id);return el&&!el.classList.contains("hidden");});
      const isPaused=!!(document.getElementById("btnPause")?.textContent?.includes("Continuar"));
      if(!anyOpen&&!isPaused) scene.physics.resume();
    }
  }catch{}
});
