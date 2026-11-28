/**
 * js/game.js
 * Serce gry 2D: „Kozminski Escape: Polowanie na ECTS”
 * Akademia Leona Koźmińskiego (ALK) w Warszawie
 *
 * Implementuje:
 * 1. Układ kampusu na Canvasie (Aula A, Biblioteka, Dziekanat, Lab Komputerowy, Patio ALK 🌿)
 * 2. Gracz (Student) – ruch wektorowy, sprint ze staminą, tarcza, turbo-kawa
 * 3. Przeciwnik (Egzaminator) – zbalansowany pościg, dymki z tekstami akademickimi
 * 4. SYSTEM ARTYLERII AKADEMICKIEJ (Klawisz R / Przycisk HUD / Dotyk):
 *    Odrzuca wykładowcę do najdalszego narożnika/sali kampusu i ogłusza go na 4.5s!
 * 5. Przedmioty – ECTS, Kawa z Patio, Gemini AI, Legitymacja ALK
 * 6. Pełna integracja z modułem audio SoundSystem.play(...)
 */

(() => {
  'use strict';

  // =========================================================================
  // 1. STAŁE, KONFIGURACJA I ARCHITEKTURA KAMPUSU ALK
  // =========================================================================
  const CANVAS_WIDTH = 800;
  const CANVAS_HEIGHT = 540;
  const TARGET_ECTS = 30;

  // Zbalansowane prędkości (poprawiona przystępność po zgłoszeniach graczy)
  const PLAYER_BASE_SPEED = 3.3;
  const PLAYER_SPRINT_SPEED = 5.6;
  const PROFESSOR_BASE_SPEED = 2.05; // Przyjaźniejsza prędkość bazowa
  const ASSISTANT_BASE_SPEED = 1.78; // Prędkość bazowa Asystenta (Tryb Sesji Poprawkowej)
  const ASSISTANT_SPAWN_ECTS = 15;   // Próg ECTS aktywujący Asystenta na Patio
  const MAX_STAMINA = 100;
  const STAMINA_DRAIN_RATE = 28;    // zużycie staminy na sekundę sprintu
  const STAMINA_RECOVERY_RATE = 20; // szybsza regeneracja staminy
  const COFFEE_BOOST_DURATION = 5.0; // 5 sekund turbo
  const GEMINI_FREEZE_DURATION = 3.5; // 3.5 sekundy paraliżu profesora
  const ARTILLERY_STUN_DURATION = 4.5; // 4.5 sekundy ogłuszenia po trafieniu artylerią
  const INITIAL_ARTILLERY_CHARGES = 3;
  const STORAGE_KEY_RECORDS = 'kozminski_escape_records_v1';

  // Kwestie wypowiadane przez profesora (5 bazowych + 4 kierunkowe z Wyzwania 1)
  const PROFESSOR_QUOTES = [
    '„A gdzie przypis harwardzki?!”',
    '„Ten bilans się nie zamyka!”',
    '„Widzę Pana we wrześniu!”',
    '„USOS właśnie zamknął protokół!”',
    '„Czy ten esej pisał Pan, czy ChatGPT?!”',
    '„A gdzie dyskontowanie przepływów w modelu DCF?!”',
    '„Kto uruchomił DELETE bez WHERE na bazie SQL?!”',
    '„Ten model AI ma większy overfitting niż Pana notatki!”',
    '„Audyt podatkowy właśnie wykrył manko w tym arkuszu!”'
  ];

  // Kwestie Asystenta (Tryb Sesji Poprawkowej)
  const ASSISTANT_QUOTES = [
    '„Mam świeży arkusz poprawkowy prosto z dziekanatu!”',
    '„Proszę nie biegać po Patio — termin zerowy już minął!”',
    '„Sprawdźmy teraz zapytania SQL z drugiej grupy!”'
  ];

  // Kwestie po uderzeniu artylerią
  const ARTILLERY_QUOTES = [
    '„Co to za nalot?! Moje konspekty z ekonometrii!”',
    '„Artyleria Dziekańska?! Panie Rektorze, składam sprzeciw!”',
    '„Kto wystrzelił te segregatory?! Wszystkie oceny 2.0 mi się pomieszały!”',
    '„Zaraz zwołam nadzwyczajną komisję za ten ostrzał!”'
  ];

  // Strefy kampusu z nazwami i współrzędnymi
  const CAMPUS_ZONES = [
    { id: 'aula', name: 'Aula A', x: 20, y: 20, w: 260, h: 180, color: '#091c36', label: 'AULA A' },
    { id: 'dziekanat', name: 'Dziekanat', x: 520, y: 20, w: 260, h: 180, color: '#092140', label: 'DZIEKANAT' },
    { id: 'patio', name: 'Patio ALK 🌿', x: 260, y: 170, w: 280, h: 200, color: '#063a23', label: 'PATIO ALK 🌿' },
    { id: 'biblioteka', name: 'Biblioteka', x: 20, y: 340, w: 260, h: 180, color: '#0a1a30', label: 'BIBLIOTEKA' },
    { id: 'lab', name: 'Lab Komputerowy', x: 520, y: 340, w: 260, h: 180, color: '#081d38', label: 'LAB KOMPUTEROWY' }
  ];

  // Cztery bezpieczne bazy artyleryjskie (otwarte punkty bez kolizji ze ścianami i meblami)
  const ARTILLERY_OUTPOSTS = [
    { x: 232, y: 64, name: 'Auli A' },
    { x: 562, y: 64, name: 'Dziekanatu' },
    { x: 236, y: 480, name: 'Biblioteki' },
    { x: 558, y: 480, name: 'Labu Komputerowego' }
  ];

  // Ściany budynku kampusu (zostawiają szerokie wejścia/korytarze)
  const WALLS = [
    // Aula A (lewy górny róg)
    { x: 20, y: 20, w: 260, h: 14 },
    { x: 20, y: 20, w: 14, h: 180 },
    { x: 20, y: 186, w: 170, h: 14 },
    { x: 266, y: 20, w: 14, h: 100 },

    // Dziekanat (prawy górny róg)
    { x: 520, y: 20, w: 260, h: 14 },
    { x: 766, y: 20, w: 14, h: 180 },
    { x: 610, y: 186, w: 170, h: 14 },
    { x: 520, y: 20, w: 14, h: 100 },

    // Biblioteka (lewy dolny róg)
    { x: 20, y: 340, w: 170, h: 14 },
    { x: 20, y: 340, w: 14, h: 180 },
    { x: 20, y: 506, w: 260, h: 14 },
    { x: 266, y: 420, w: 14, h: 100 },

    // Lab Komputerowy (prawy dolny róg)
    { x: 610, y: 340, w: 170, h: 14 },
    { x: 766, y: 340, w: 14, h: 180 },
    { x: 520, y: 506, w: 260, h: 14 },
    { x: 520, y: 420, w: 14, h: 100 },

    // Meble sal
    { x: 90, y: 80, w: 110, h: 22 },
    { x: 90, y: 125, w: 110, h: 22 },
    { x: 600, y: 90, w: 100, h: 40 },
    { x: 80, y: 400, w: 130, h: 24 },
    { x: 80, y: 450, w: 130, h: 24 },
    { x: 590, y: 400, w: 110, h: 26 },
    { x: 590, y: 450, w: 110, h: 26 }
  ];

  // Drzewka na Patio ALK
  const PATIO_TREES = [
    { x: 310, y: 220, r: 18 },
    { x: 490, y: 220, r: 18 },
    { x: 310, y: 320, r: 18 },
    { x: 490, y: 320, r: 18 }
  ];

  // Zimowe zaspy wokół Budynku D (aktywne przy pogodzie: Śnieg)
  const BUILDING_D_SNOWDRIFTS = [
    { x: 560, y: 312, rx: 34, ry: 18 },
    { x: 700, y: 312, rx: 38, ry: 18 },
    { x: 492, y: 392, rx: 24, ry: 32 },
    { x: 492, y: 472, rx: 24, ry: 28 },
    { x: 645, y: 528, rx: 46, ry: 10 },
    { x: 382, y: 472, rx: 44, ry: 22 }
  ];

  // Konfiguracja 5 stanów pogody sterowanych przez Gemini
  const WEATHER_MODES = {
    rain: {
      id: 'rain',
      label: 'Deszcz',
      icon: '🌧️',
      cssClass: 'weather-rain',
      defaultEffect: 'Śliskie Patio ALK (mniejsze tarcie) • Narzekający profesor',
      playerSpeedMult: 1.0,
      staminaDrainMult: 1.0,
      staminaRegenMult: 0.95,
      profSpeedMult: 0.92,
      quoteIntervalMult: 0.62,
      quotes: [
        '„Znowu leje na Patio, a mój parasol został w Katedrze!”',
        '„Mokre płyty na Patio i jeszcze student ślizga się na zakrętach!”',
        '„Ta deszczowa szaruga tylko pogarsza moje kolokwia!”',
        '„Wszystkie indeksy przemokną przez tę ulewę!”'
      ]
    },
    sunny: {
      id: 'sunny',
      label: 'Słońce',
      icon: '☀️',
      cssClass: 'weather-sunny',
      defaultEffect: 'Pewny chód studenta (+12% ruchu) • Łagodniejszy egzaminator',
      playerSpeedMult: 1.12,
      staminaDrainMult: 0.88,
      staminaRegenMult: 1.25,
      profSpeedMult: 0.85,
      quoteIntervalMult: 1.3,
      quotes: [
        '„Ładne słońce na Patio... może dziś odpuszczę pytanie dodatkowe.”',
        '„W taką pogodę nawet USOS działa jakby życzliwiej!”',
        '„Proszę się nie spieszyć, przy tym słońcu i tak Pana dogonię spacerkiem.”'
      ]
    },
    snow: {
      id: 'snow',
      label: 'Śnieg',
      icon: '❄️',
      cssClass: 'weather-snow',
      defaultEffect: 'Prószący śnieg • Zimowe zaspy wokół Budynku D',
      playerSpeedMult: 0.98,
      staminaDrainMult: 0.9,
      staminaRegenMult: 1.05,
      profSpeedMult: 0.95,
      quoteIntervalMult: 1.0,
      quotes: [
        '„Kto nie odśnieżył zasp wokół Budynku D?!”',
        '„Śnieg sypie, a sesja zimowa już dawno za nami!”',
        '„W tych zaspach przy Budynku D nawet moje buty grzęzną!”'
      ]
    },
    night: {
      id: 'night',
      label: 'Noc',
      icon: '🌙',
      cssClass: 'weather-night',
      defaultEffect: 'Nocne zakuwanie w Bibliotece (+stamina) pod gwiazdami',
      playerSpeedMult: 1.02,
      staminaDrainMult: 0.95,
      staminaRegenMult: 1.0,
      profSpeedMult: 0.92,
      quoteIntervalMult: 1.15,
      quotes: [
        '„Nocne zakuwanie w Bibliotece o tej porze?! Podziwiam, ale wpis i tak czeka!”',
        '„Pod osłoną gwiazd też sprawdzam przypisy harwardzkie!”',
        '„Lampy w Bibliotece jeszcze świecą — czas na nocny termin!”'
      ]
    },
    cloudy: {
      id: 'cloudy',
      label: 'Zachmurzenie',
      icon: '☁️',
      cssClass: 'weather-cloudy',
      defaultEffect: 'Umiarkowana aura • Standardowe warunki na kampusie',
      playerSpeedMult: 1.0,
      staminaDrainMult: 1.0,
      staminaRegenMult: 1.0,
      profSpeedMult: 1.0,
      quoteIntervalMult: 1.0,
      quotes: [
        '„Umiarkowane zachmurzenie nad ALK — idealna pogoda na rzetelne kolokwium.”',
        '„Chmury nad Patio, ale termin egzaminu pozostaje bez zmian!”'
      ]
    }
  };

  // =========================================================================
  // 2. REFERENCJE DOM
  // =========================================================================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // HUD
  const gameAppEl = document.getElementById('game-app');
  const ectsCounter = document.getElementById('ects-counter');
  const ectsProgress = document.getElementById('ects-progress');
  const staminaCounter = document.getElementById('stamina-counter');
  const staminaBar = document.getElementById('stamina-bar');
  const campusStatus = document.getElementById('campus-status');
  const btnAudioToggle = document.getElementById('btn-audio-toggle');
  const audioIcon = document.getElementById('audio-icon');
  const btnPauseToggle = document.getElementById('btn-pause-toggle');
  const pauseIcon = document.getElementById('pause-icon');

  // Dynamiczna Aura Gemini i przełącznik pogody w HUD
  const weatherIconEl = document.getElementById('weather-icon');
  const weatherLabelEl = document.getElementById('weather-label');
  const weatherEffectEl = document.getElementById('weather-effect');
  const btnWeatherGemini = document.getElementById('btn-weather-gemini');
  const weatherBtnText = document.getElementById('weather-btn-text');
  const weatherOptionButtons = Array.from(document.querySelectorAll('.weather-opt[data-weather]'));

  // Przycisk i licznik Artylerii w HUD
  const btnArtillery = document.getElementById('btn-artillery');
  const artilleryChargesBadge = document.getElementById('artillery-charges');

  // Przycisk i licznik Artylerii w kontrolkach dotykowych
  const touchArtillery = document.getElementById('touch-artillery');
  const touchArtilleryChargesBadge = document.getElementById('touch-artillery-charges');

  // Dymek profesora
  const professorBubble = document.getElementById('professor-bubble');
  const bubbleText = document.getElementById('bubble-text');

  // Ekrany modalne
  const modalStart = document.getElementById('modal-start');
  const modalGameOver = document.getElementById('modal-game-over');
  const modalVictory = document.getElementById('modal-victory');
  const btnStartGame = document.getElementById('btn-start-game');
  const btnRestartGame = document.getElementById('btn-restart-game');
  const btnPlayAgain = document.getElementById('btn-play-again');

  // Statystyki i Tabela Rekordów (localStorage)
  const failEctsCount = document.getElementById('fail-ects-count');
  const failSurvivalTime = document.getElementById('fail-survival-time');
  const failLocationName = document.getElementById('fail-location-name');
  const winTimeCount = document.getElementById('win-time-count');
  const winBestTime = document.getElementById('win-best-time');
  const winCoffeeCount = document.getElementById('win-coffee-count');
  const winRecordBadge = document.getElementById('win-record-badge');
  const bestTimeDisplay = document.getElementById('best-time-display');
  const leaderboardList = document.getElementById('leaderboard-list');

  // Kontrolki dotykowe
  const touchUp = document.getElementById('touch-up');
  const touchDown = document.getElementById('touch-down');
  const touchLeft = document.getElementById('touch-left');
  const touchRight = document.getElementById('touch-right');
  const touchSprint = document.getElementById('touch-sprint');

  // =========================================================================
  // 3. STAN ROZGRYWKI (STATE)
  // =========================================================================
  let gameState = 'START';
  let ects = 0;
  let stamina = MAX_STAMINA;
  let coffeesCollected = 0;
  let artilleryCharges = INITIAL_ARTILLERY_CHARGES;
  let startTime = 0;
  let elapsedTime = 0;
  let currentZone = 'Patio ALK 🌿';
  let quoteTimer = 3.0;
  let bubbleHideTimer = 0;

  // Stan pogody sterowany decyzjami Gemini
  let currentWeather = 'cloudy';
  let isWeatherLoading = false;
  let lastGeminiMilestoneEcts = 0;
  const weatherParticles = {
    rainDrops: [],
    rainRipples: [],
    snowFlakes: [],
    sunMotes: [],
    nightStars: [],
    cloudShadows: []
  };

  // Efekty wizualne wybuchu artylerii
  let blastEffects = [];
  let screenBannerText = '';
  let screenBannerTimer = 0;

  // Wejście klawiatury i dotyku
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false
  };

  // Gracz (Student)
  const player = {
    x: 400,
    y: 270,
    vx: 0,
    vy: 0,
    radius: 14,
    speed: PLAYER_BASE_SPEED,
    hasShield: false,
    coffeeTimer: 0,
    direction: 'down',
    walkCycle: 0
  };

  // Przeciwnik 1 (Wykładowca / Egzaminator)
  const professor = {
    x: 232,
    y: 64,
    radius: 16,
    speed: PROFESSOR_BASE_SPEED,
    freezeTimer: 0,
    direction: 'down',
    walkCycle: 0,
    quoteIndex: 0
  };

  // Przeciwnik 2 (Asystent z arkuszem poprawkowym — pojawia się na Patio przy 15 ECTS)
  const assistant = {
    active: false,
    x: 400,
    y: 270,
    radius: 15,
    speed: ASSISTANT_BASE_SPEED,
    freezeTimer: 0,
    direction: 'down',
    walkCycle: 0
  };

  let items = [];

  // =========================================================================
  // 3B. TABELA REKORDÓW W LOCALSTORAGE (WYZWANIE 3)
  // =========================================================================
  function loadRecords() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_RECORDS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((r) => r && typeof r.timeMs === 'number' && Number.isFinite(r.timeMs) && r.timeMs > 0)
        .sort((a, b) => a.timeMs - b.timeMs)
        .slice(0, 3);
    } catch {
      return [];
    }
  }

  function saveRecord(timeMs, coffees) {
    const existing = loadRecords();
    const prevBest = existing.length > 0 ? existing[0].timeMs : null;
    const isNewBest = prevBest === null || timeMs < prevBest;

    const now = new Date();
    const dateLabel = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}`;
    const updated = [...existing, { timeMs, coffees, date: dateLabel }]
      .sort((a, b) => a.timeMs - b.timeMs)
      .slice(0, 3);

    try {
      window.localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(updated));
    } catch {
      // Ignoruj brak dostępu do localStorage (np. tryb prywatny)
    }

    renderLeaderboardUI(updated);
    return {
      isNewBest,
      bestTimeMs: updated.length > 0 ? updated[0].timeMs : timeMs
    };
  }

  function renderLeaderboardUI(recordsOverride = null) {
    const records = recordsOverride || loadRecords();

    if (bestTimeDisplay) {
      bestTimeDisplay.textContent = records.length > 0
        ? formatTime(records[0].timeMs)
        : 'Brak rekordu';
    }

    if (!leaderboardList) return;
    leaderboardList.textContent = '';

    if (records.length === 0) {
      leaderboardList.classList.add('leaderboard-list--empty');
      return;
    }

    leaderboardList.classList.remove('leaderboard-list--empty');
    records.forEach((rec, idx) => {
      const li = document.createElement('li');
      li.className = idx === 0 ? 'leaderboard-entry leaderboard-entry--top' : 'leaderboard-entry';

      const rank = document.createElement('span');
      rank.className = 'leaderboard-rank';
      rank.textContent = `#${idx + 1}`;

      const time = document.createElement('span');
      time.className = 'leaderboard-time';
      time.textContent = formatTime(rec.timeMs);

      const meta = document.createElement('span');
      meta.className = 'leaderboard-meta';
      meta.textContent = `☕${rec.coffees ?? 0}`;

      li.appendChild(rank);
      li.appendChild(time);
      li.appendChild(meta);
      leaderboardList.appendChild(li);
    });
  }

  // =========================================================================
  // 4. BEZPIECZNE WYWOŁYWANIE DŹWIĘKÓW (SoundSystem)
  // =========================================================================
  function playSound(type) {
    if (window.SoundSystem && typeof window.SoundSystem.play === 'function') {
      window.SoundSystem.play(type);
    } else if (window.gameAudio) {
      if (type === 'artillery') window.gameAudio.playAlert();
      else if (type === 'ects') window.gameAudio.playCollectECTS();
      else if (type === 'coffee') window.gameAudio.playCoffee();
      else if (type === 'shield') window.gameAudio.playShield();
      else if (type === 'freeze') window.gameAudio.playAlert();
      else if (type === 'hit') window.gameAudio.playDefeat();
      else if (type === 'win') window.gameAudio.playVictory();
    }
  }

  function initAudioOnUserGesture() {
    if (window.SoundSystem && typeof window.SoundSystem.init === 'function') {
      window.SoundSystem.init();
    }
  }

  // =========================================================================
  // 4B. DYNAMICZNA POGODA GEMINI (INTERFEJS + FIZYKA + CZĄSTECZKI)
  // =========================================================================
  function isInPatio(x, y) {
    return x >= 260 && x <= 540 && y >= 170 && y <= 370;
  }

  function isInLibrary(x, y) {
    return x >= 20 && x <= 280 && y >= 340 && y <= 520;
  }

  function isInSnowdrift(x, y) {
    if (currentWeather !== 'snow') return false;
    for (let i = 0; i < BUILDING_D_SNOWDRIFTS.length; i++) {
      const s = BUILDING_D_SNOWDRIFTS[i];
      const nx = (x - s.x) / s.rx;
      const ny = (y - s.y) / s.ry;
      if (nx * nx + ny * ny <= 1.0) {
        return true;
      }
    }
    return false;
  }

  function initWeatherParticles() {
    weatherParticles.rainDrops = [];
    for (let i = 0; i < 85; i++) {
      weatherParticles.rainDrops.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        len: 10 + Math.random() * 10,
        speed: 380 + Math.random() * 160
      });
    }

    weatherParticles.rainRipples = [];
    for (let i = 0; i < 12; i++) {
      weatherParticles.rainRipples.push({
        x: 275 + Math.random() * 250,
        y: 185 + Math.random() * 170,
        r: Math.random() * 12,
        maxR: 12 + Math.random() * 8
      });
    }

    weatherParticles.snowFlakes = [];
    for (let i = 0; i < 95; i++) {
      weatherParticles.snowFlakes.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        r: 1.5 + Math.random() * 2.5,
        speedY: 32 + Math.random() * 36,
        phase: Math.random() * Math.PI * 2
      });
    }

    weatherParticles.sunMotes = [];
    for (let i = 0; i < 36; i++) {
      weatherParticles.sunMotes.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        r: 1.5 + Math.random() * 2.5,
        vx: 10 + Math.random() * 14,
        vy: -6 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2
      });
    }

    weatherParticles.nightStars = [];
    for (let i = 0; i < 55; i++) {
      weatherParticles.nightStars.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        r: 0.8 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2
      });
    }

    weatherParticles.cloudShadows = [];
    for (let i = 0; i < 5; i++) {
      weatherParticles.cloudShadows.push({
        x: Math.random() * CANVAS_WIDTH,
        y: 70 + i * 95,
        rx: 95 + Math.random() * 70,
        ry: 38 + Math.random() * 22,
        speed: 14 + Math.random() * 12
      });
    }
  }

  function applyWeatherTheme(weatherId, customEffectText = null) {
    const mode = WEATHER_MODES[weatherId] || WEATHER_MODES.cloudy;
    currentWeather = mode.id;

    const allClasses = Object.values(WEATHER_MODES).map((m) => m.cssClass);
    document.body.classList.remove(...allClasses);
    document.body.classList.add(mode.cssClass);
    if (gameAppEl) {
      gameAppEl.classList.remove(...allClasses);
      gameAppEl.classList.add(mode.cssClass);
    }

    const effectText = customEffectText || mode.defaultEffect;
    if (weatherIconEl) weatherIconEl.textContent = mode.icon;
    if (weatherLabelEl) weatherLabelEl.textContent = mode.label;
    if (weatherEffectEl) {
      weatherEffectEl.classList.remove('weather-effect--error');
      weatherEffectEl.textContent = effectText;
      weatherEffectEl.title = effectText;
    }

    // Zsynchronizuj aktywny przycisk w przełączniku 5 pogód
    weatherOptionButtons.forEach((btn) => {
      const isSelected = btn.dataset.weather === mode.id;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    // Skróć timer komentarza profesora, gdy zaczyna padać deszcz
    if (mode.id === 'rain') {
      quoteTimer = Math.min(quoteTimer, 3.0);
    }
  }

  function selectWeatherManually(weatherId) {
    const mode = WEATHER_MODES[weatherId];
    if (!mode) return;
    applyWeatherTheme(mode.id);
    if (mode.quotes.length > 0) {
      const q = mode.quotes[Math.floor(Math.random() * mode.quotes.length)];
      triggerProfessorQuote(q);
    }
    if (gameState === 'PLAYING' || gameState === 'PAUSED') {
      screenBannerText = `${mode.icon} POGODA: ${mode.label.toUpperCase()} — ${mode.defaultEffect}`;
      screenBannerTimer = 3.2;
    }
  }

  function updateWeatherParticles(delta) {
    if (currentWeather === 'rain') {
      for (let i = 0; i < weatherParticles.rainDrops.length; i++) {
        const d = weatherParticles.rainDrops[i];
        d.x -= d.speed * 0.22 * delta;
        d.y += d.speed * delta;
        if (d.y > CANVAS_HEIGHT) {
          d.y = -15;
          d.x = Math.random() * (CANVAS_WIDTH + 120);
        }
        if (d.x < -20) {
          d.x = CANVAS_WIDTH + 10;
        }
      }
      for (let i = 0; i < weatherParticles.rainRipples.length; i++) {
        const rp = weatherParticles.rainRipples[i];
        rp.r += delta * 18;
        if (rp.r >= rp.maxR) {
          rp.r = 1;
          rp.x = 275 + Math.random() * 250;
          rp.y = 185 + Math.random() * 170;
        }
      }
    } else if (currentWeather === 'snow') {
      const now = Date.now() * 0.002;
      for (let i = 0; i < weatherParticles.snowFlakes.length; i++) {
        const f = weatherParticles.snowFlakes[i];
        f.y += f.speedY * delta;
        f.x += Math.sin(now + f.phase) * 18 * delta;
        if (f.y > CANVAS_HEIGHT) {
          f.y = -6;
          f.x = Math.random() * CANVAS_WIDTH;
        }
        if (f.x < 0) f.x = CANVAS_WIDTH;
        if (f.x > CANVAS_WIDTH) f.x = 0;
      }
    } else if (currentWeather === 'sunny') {
      for (let i = 0; i < weatherParticles.sunMotes.length; i++) {
        const m = weatherParticles.sunMotes[i];
        m.x += m.vx * delta;
        m.y += m.vy * delta;
        if (m.x > CANVAS_WIDTH + 10) m.x = -10;
        if (m.y < -10) m.y = CANVAS_HEIGHT + 10;
        if (m.y > CANVAS_HEIGHT + 10) m.y = -10;
      }
    } else if (currentWeather === 'cloudy') {
      for (let i = 0; i < weatherParticles.cloudShadows.length; i++) {
        const c = weatherParticles.cloudShadows[i];
        c.x += c.speed * delta;
        if (c.x - c.rx > CANVAS_WIDTH) {
          c.x = -c.rx;
        }
      }
    }
  }

  async function requestGeminiWeather(trigger = 'manual') {
    if (isWeatherLoading) return;
    isWeatherLoading = true;

    if (btnWeatherGemini) {
      btnWeatherGemini.disabled = true;
      btnWeatherGemini.classList.add('is-loading');
    }
    if (weatherBtnText) {
      weatherBtnText.textContent = 'Gemini...';
    }

    try {
      const res = await fetch('/api/gemini/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ects,
          zone: currentZone,
          elapsedSeconds: Math.round(elapsedTime / 1000),
          previousWeather: currentWeather,
          trigger
        })
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 405 || (res.status === 404 && !data?.error)) {
        throw new Error('Hosting statyczny (np. GitHub Pages) nie uruchamia serwera Node dla Gemini — użyj przycisków pogody 1–5.');
      }
      if (!res.ok) {
        throw new Error(data?.error || `Błąd serwera Gemini (${res.status})`);
      }

      const mode = WEATHER_MODES[data.weather];
      if (!mode) {
        throw new Error('Otrzymano nieznany typ pogody z Gemini.');
      }

      const effectDisplay = data.effectSummary
        ? `${data.effectSummary} • ${mode.defaultEffect}`
        : mode.defaultEffect;

      applyWeatherTheme(mode.id, effectDisplay);

      if (data.professorComment) {
        triggerProfessorQuote(data.professorComment);
      }
      if (gameState === 'PLAYING' || gameState === 'PAUSED') {
        screenBannerText = `${mode.icon} GEMINI: ${mode.label.toUpperCase()} — ${data.effectSummary || mode.defaultEffect}`;
        screenBannerTimer = 3.8;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Nie udało się połączyć z Gemini API.';
      if (weatherEffectEl) {
        weatherEffectEl.classList.add('weather-effect--error');
        weatherEffectEl.textContent = `Błąd Gemini: ${msg}`;
        weatherEffectEl.title = `Błąd Gemini: ${msg}`;
      }
    } finally {
      isWeatherLoading = false;
      if (btnWeatherGemini) {
        btnWeatherGemini.disabled = false;
        btnWeatherGemini.classList.remove('is-loading');
      }
      if (weatherBtnText) {
        weatherBtnText.textContent = 'Gemini';
      }
    }
  }

  // =========================================================================
  // 5. OBSŁUGA KOMIKSOWEGO DYMKA PROFESORA
  // =========================================================================
  function triggerProfessorQuote(specificText = null) {
    let quote = specificText;
    if (!quote) {
      const mode = WEATHER_MODES[currentWeather] || WEATHER_MODES.cloudy;
      const useWeatherPool =
        mode.quotes.length > 0 &&
        (currentWeather === 'rain' ? Math.random() < 0.72 : Math.random() < 0.45);

      if (useWeatherPool) {
        quote = mode.quotes[Math.floor(Math.random() * mode.quotes.length)];
      } else {
        quote = PROFESSOR_QUOTES[professor.quoteIndex % PROFESSOR_QUOTES.length];
        professor.quoteIndex++;
      }
    }

    bubbleText.textContent = quote;
    professorBubble.classList.remove('bubble--hidden');
    bubbleHideTimer = 4.0;
  }

  function updateProfessorBubble(delta) {
    if (bubbleHideTimer > 0) {
      bubbleHideTimer -= delta;
      if (bubbleHideTimer <= 0) {
        professorBubble.classList.add('bubble--hidden');
      }
    }
  }

  // =========================================================================
  // 6. SYSTEM KOLIZJI ZE ŚCIANAMI
  // =========================================================================
  function isCollidingWithWalls(x, y, radius) {
    if (
      x - radius < 10 ||
      x + radius > CANVAS_WIDTH - 10 ||
      y - radius < 10 ||
      y + radius > CANVAS_HEIGHT - 10
    ) {
      return true;
    }

    for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i];
      const closestX = Math.max(w.x, Math.min(x, w.x + w.w));
      const closestY = Math.max(w.y, Math.min(y, w.y + w.h));
      const distX = x - closestX;
      const distY = y - closestY;
      if (distX * distX + distY * distY < radius * radius) {
        return true;
      }
    }

    for (let i = 0; i < PATIO_TREES.length; i++) {
      const tree = PATIO_TREES[i];
      const dist = Math.hypot(x - tree.x, y - tree.y);
      if (dist < radius + tree.r - 2) {
        return true;
      }
    }

    return false;
  }

  // =========================================================================
  // 6B. NAWIGACJA PO SIATCE (BFS FLOW-FIELD) — BRAK ZACINANIA SIĘ W ROGACH
  // =========================================================================
  const NAV_CELL = 16;
  const NAV_COLS = Math.floor(CANVAS_WIDTH / NAV_CELL);
  const NAV_ROWS = Math.floor(CANVAS_HEIGHT / NAV_CELL);
  const navWalkable = new Uint8Array(NAV_COLS * NAV_ROWS);
  const navDist = new Int16Array(NAV_COLS * NAV_ROWS);
  const navQueue = new Int16Array(NAV_COLS * NAV_ROWS);
  let lastFlowTargetCell = -1;

  function buildNavGrid() {
    for (let r = 0; r < NAV_ROWS; r++) {
      const cy = r * NAV_CELL + NAV_CELL / 2;
      for (let c = 0; c < NAV_COLS; c++) {
        const cx = c * NAV_CELL + NAV_CELL / 2;
        navWalkable[r * NAV_COLS + c] = isCollidingWithWalls(cx, cy, 16) ? 0 : 1;
      }
    }
  }

  function findNearestWalkableCell(x, y) {
    const startC = Math.max(0, Math.min(NAV_COLS - 1, Math.floor(x / NAV_CELL)));
    const startR = Math.max(0, Math.min(NAV_ROWS - 1, Math.floor(y / NAV_CELL)));
    const startIdx = startR * NAV_COLS + startC;
    if (navWalkable[startIdx]) return startIdx;

    for (let rad = 1; rad <= 6; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const r = startR + dr;
          const c = startC + dc;
          if (r >= 0 && r < NAV_ROWS && c >= 0 && c < NAV_COLS) {
            const idx = r * NAV_COLS + c;
            if (navWalkable[idx]) return idx;
          }
        }
      }
    }
    return startIdx;
  }

  function updateFlowField(targetX, targetY) {
    const targetIdx = findNearestWalkableCell(targetX, targetY);
    if (targetIdx === lastFlowTargetCell) return;
    lastFlowTargetCell = targetIdx;

    navDist.fill(-1);
    let head = 0;
    let tail = 0;
    navDist[targetIdx] = 0;
    navQueue[tail++] = targetIdx;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    while (head < tail) {
      const curr = navQueue[head++];
      const currR = Math.floor(curr / NAV_COLS);
      const currC = curr % NAV_COLS;
      const nextD = navDist[curr] + 1;

      for (let i = 0; i < 4; i++) {
        const nr = currR + dirs[i][1];
        const nc = currC + dirs[i][0];
        if (nr >= 0 && nr < NAV_ROWS && nc >= 0 && nc < NAV_COLS) {
          const nIdx = nr * NAV_COLS + nc;
          if (navWalkable[nIdx] && navDist[nIdx] === -1) {
            navDist[nIdx] = nextD;
            navQueue[tail++] = nIdx;
          }
        }
      }
    }
  }

  function hasClearLineOfSight(x1, y1, x2, y2, radius) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.ceil(dist / 10);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (isCollidingWithWalls(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, radius)) {
        return false;
      }
    }
    return true;
  }

  function getNextWaypoint(examiner) {
    const startIdx = findNearestWalkableCell(examiner.x, examiner.y);
    const startR = Math.floor(startIdx / NAV_COLS);
    const startC = startIdx % NAV_COLS;
    let bestIdx = startIdx;
    let bestD = navDist[startIdx] === -1 ? 9999 : navDist[startIdx];

    const neighbors = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1]
    ];

    for (let i = 0; i < neighbors.length; i++) {
      const dc = neighbors[i][0];
      const dr = neighbors[i][1];
      const nr = startR + dr;
      const nc = startC + dc;
      if (nr < 0 || nr >= NAV_ROWS || nc < 0 || nc >= NAV_COLS) continue;

      const nIdx = nr * NAV_COLS + nc;
      if (!navWalkable[nIdx] || navDist[nIdx] === -1) continue;

      // Nie ścinaj narożników po przekątnej, jeśli którakolwiek sąsiednia kratka to ściana
      if (dc !== 0 && dr !== 0) {
        if (!navWalkable[startR * NAV_COLS + nc] || !navWalkable[nr * NAV_COLS + startC]) {
          continue;
        }
      }

      if (navDist[nIdx] < bestD) {
        bestD = navDist[nIdx];
        bestIdx = nIdx;
      }
    }

    const targetR = Math.floor(bestIdx / NAV_COLS);
    const targetC = bestIdx % NAV_COLS;
    return {
      x: targetC * NAV_CELL + NAV_CELL / 2,
      y: targetR * NAV_CELL + NAV_CELL / 2
    };
  }

  buildNavGrid();

  // =========================================================================
  // 7. SYSTEM ARTYLERII DZIEKAŃSKIEJ (RATUNEK PRZED WYKŁADOWCĄ)
  // =========================================================================
  function fireArtillery() {
    if (gameState !== 'PLAYING') return;

    if (artilleryCharges <= 0) {
      // Brak amunicji - kliknięcie z dźwiękiem ostrzegawczym
      playSound('freeze');
      screenBannerText = '⚠️ Brak ładunków artylerii! Zbieraj ECTS-y!';
      screenBannerTimer = 2.0;
      return;
    }

    artilleryCharges--;
    updateArtilleryUI();

    // 1. Dźwięk artylerii (świst + eksplozja)
    playSound('artillery');

    // 2. Pozycja wybuchu na starym miejscu profesora (i Asystenta jeśli aktywny)
    createBlastEffect(professor.x, professor.y);
    if (assistant.active) {
      createBlastEffect(assistant.x, assistant.y, '#a855f7');
    }

    // 3. Posortuj bazy kampusu od najdalszej od studenta (maksimum przestrzeni)
    const sortedOutposts = [...ARTILLERY_OUTPOSTS].sort((a, b) => {
      const da = Math.hypot(a.x - player.x, a.y - player.y);
      const db = Math.hypot(b.x - player.x, b.y - player.y);
      return db - da;
    });
    const targetOutpost = sortedOutposts[0];
    const secondaryOutpost = sortedOutposts[1] || sortedOutposts[0];

    // 4. Teleportacja i uziemienie profesora (oraz Asystenta w trybie poprawkowym)
    professor.x = targetOutpost.x;
    professor.y = targetOutpost.y;
    professor.freezeTimer = ARTILLERY_STUN_DURATION;
    createBlastEffect(professor.x, professor.y, '#f59e0b');

    if (assistant.active) {
      assistant.x = secondaryOutpost.x;
      assistant.y = secondaryOutpost.y;
      assistant.freezeTimer = ARTILLERY_STUN_DURATION;
      createBlastEffect(assistant.x, assistant.y, '#a855f7');
    }

    // 5. Komiksowy krzyk profesora
    const randomQuote = ARTILLERY_QUOTES[Math.floor(Math.random() * ARTILLERY_QUOTES.length)];
    triggerProfessorQuote(randomQuote);

    // 6. Baner informacyjny na ekranie
    screenBannerText = assistant.active
      ? `🎯 SALWA ARTYLERII! Egzaminator i Asystent odrzuceni!`
      : `🎯 SALWA ARTYLERII! Wykładowca odrzucony do ${targetOutpost.name}!`;
    screenBannerTimer = 3.2;
  }

  // Pojawienie się Asystenta na Patio ALK przy 15 ECTS (Wyzwanie 2)
  function spawnAssistantOnPatio() {
    if (assistant.active) return;

    // Bezpieczne punkty wejścia na alejkach Patio ALK (z dala od drzewek)
    const patioCandidates = [
      { x: 400, y: 270 },
      { x: 400, y: 196 },
      { x: 400, y: 344 },
      { x: 286, y: 270 },
      { x: 514, y: 270 }
    ];

    let bestSpot = patioCandidates[0];
    let bestDist = -1;
    for (let i = 0; i < patioCandidates.length; i++) {
      const spot = patioCandidates[i];
      const d = Math.hypot(spot.x - player.x, spot.y - player.y);
      if (d > bestDist && !isCollidingWithWalls(spot.x, spot.y, assistant.radius)) {
        bestDist = d;
        bestSpot = spot;
      }
    }

    assistant.active = true;
    assistant.x = bestSpot.x;
    assistant.y = bestSpot.y;
    assistant.freezeTimer = 0.85; // Krótki moment wejścia na scenę
    assistant.walkCycle = 0;

    createBlastEffect(assistant.x, assistant.y, '#a855f7');
    playSound('freeze');
    triggerProfessorQuote('„Tryb Sesji Poprawkowej! Asystent wchodzi na Patio z arkuszem poprawkowym!”');
    screenBannerText = '⚠️ SESJA POPRAWKOWA (15 ECTS)! Asystent pojawił się na Patio ALK!';
    screenBannerTimer = 4.0;
  }

  function createBlastEffect(x, y, tintColor = '#ef4444') {
    // Fala uderzeniowa
    blastEffects.push({
      type: 'shockwave',
      x: x,
      y: y,
      radius: 5,
      maxRadius: 55,
      alpha: 1.0,
      color: tintColor
    });

    // Rozprysk kartek egzaminacyjnych i iskier
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 90;
      blastEffects.push({
        type: 'particle',
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.8 + Math.random() * 0.4,
        maxLife: 1.2,
        isPaper: Math.random() > 0.4
      });
    }
  }

  function updateBlastEffects(delta) {
    for (let i = blastEffects.length - 1; i >= 0; i--) {
      const fx = blastEffects[i];
      if (fx.type === 'shockwave') {
        fx.radius += delta * 120;
        fx.alpha = Math.max(0, 1 - fx.radius / fx.maxRadius);
        if (fx.radius >= fx.maxRadius) {
          blastEffects.splice(i, 1);
        }
      } else if (fx.type === 'particle') {
        fx.x += fx.vx * delta;
        fx.y += fx.vy * delta;
        fx.vx *= 0.94;
        fx.vy *= 0.94;
        fx.life -= delta;
        if (fx.life <= 0) {
          blastEffects.splice(i, 1);
        }
      }
    }

    if (screenBannerTimer > 0) {
      screenBannerTimer -= delta;
    }
  }

  function updateArtilleryUI() {
    if (artilleryChargesBadge) {
      artilleryChargesBadge.textContent = artilleryCharges;
    }
    if (touchArtilleryChargesBadge) {
      touchArtilleryChargesBadge.textContent = artilleryCharges;
    }

    if (btnArtillery) {
      if (artilleryCharges <= 0) {
        btnArtillery.classList.add('disabled');
        btnArtillery.title = 'Brak ładunków artylerii!';
      } else {
        btnArtillery.classList.remove('disabled');
        btnArtillery.title = `Artyleria akademicka (${artilleryCharges} ładunki, Klawisz R)`;
      }
    }

    if (touchArtillery) {
      if (artilleryCharges <= 0) {
        touchArtillery.disabled = true;
      } else {
        touchArtillery.disabled = false;
      }
    }
  }

  // =========================================================================
  // 8. GENEROWANIE PRZEDMIOTÓW (SPAWN POZA ŚCIANAMI)
  // =========================================================================
  function spawnItem(type) {
    let valid = false;
    let x = 0;
    let y = 0;
    let attempts = 0;

    while (!valid && attempts < 80) {
      attempts++;
      x = 35 + Math.random() * (CANVAS_WIDTH - 70);
      y = 35 + Math.random() * (CANVAS_HEIGHT - 70);

      if (!isCollidingWithWalls(x, y, 16)) {
        const distToPlayer = Math.hypot(x - player.x, y - player.y);
        if (distToPlayer > 45) {
          valid = true;
        }
      }
    }

    if (valid) {
      items.push({
        type: type,
        x: x,
        y: y,
        radius: 12,
        bobPhase: Math.random() * Math.PI * 2
      });
    }
  }

  function initCampusItems() {
    items = [];
    for (let i = 0; i < 8; i++) spawnItem('ects');
    spawnItem('coffee');
    spawnItem('coffee');
    spawnItem('gemini');
    spawnItem('shield');
  }

  function updateCampusZone() {
    let foundZone = 'Korytarz Kampusu';
    for (let i = 0; i < CAMPUS_ZONES.length; i++) {
      const z = CAMPUS_ZONES[i];
      if (player.x >= z.x && player.x <= z.x + z.w && player.y >= z.y && player.y <= z.y + z.h) {
        foundZone = z.label;
        break;
      }
    }

    if (currentZone !== foundZone) {
      currentZone = foundZone;
      campusStatus.textContent = foundZone;
    }
  }

  // =========================================================================
  // 9. LOGIKA STANU GRY (RESET, PORAŻKA, ZWYCIĘSTWO)
  // =========================================================================
  function formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  function resetGame() {
    ects = 0;
    stamina = MAX_STAMINA;
    coffeesCollected = 0;
    artilleryCharges = INITIAL_ARTILLERY_CHARGES;
    blastEffects = [];
    screenBannerTimer = 0;

    player.x = 400;
    player.y = 270;
    player.vx = 0;
    player.vy = 0;
    player.hasShield = false;
    player.coffeeTimer = 0;

    professor.x = 232;
    professor.y = 64;
    professor.freezeTimer = 0;
    professor.quoteIndex = 0;
    lastFlowTargetCell = -1;

    assistant.active = false;
    assistant.x = 400;
    assistant.y = 270;
    assistant.freezeTimer = 0;
    assistant.walkCycle = 0;

    startTime = Date.now();
    elapsedTime = 0;
    quoteTimer = 2.5;
    bubbleHideTimer = 0;
    lastGeminiMilestoneEcts = 0;

    initCampusItems();
    updateHUD();
    updateArtilleryUI();

    modalStart.classList.add('modal-hidden');
    modalStart.classList.remove('modal-active');
    modalGameOver.classList.add('modal-hidden');
    modalGameOver.classList.remove('modal-active');
    modalVictory.classList.add('modal-hidden');
    modalVictory.classList.remove('modal-active');

    gameState = 'PLAYING';
    triggerProfessorQuote('„Zaczynamy sesję! Egzamin potrwa do skutku!”');
    requestGeminiWeather('game_start');
  }

  function triggerGameOver() {
    gameState = 'GAMEOVER';
    playSound('hit');

    failEctsCount.textContent = `${ects} / ${TARGET_ECTS}`;
    failSurvivalTime.textContent = formatTime(elapsedTime);
    failLocationName.textContent = currentZone;

    modalGameOver.classList.remove('modal-hidden');
    modalGameOver.classList.add('modal-active');
    professorBubble.classList.add('bubble--hidden');
  }

  function triggerVictory() {
    gameState = 'VICTORY';
    playSound('win');

    const { isNewBest, bestTimeMs } = saveRecord(elapsedTime, coffeesCollected);

    winTimeCount.textContent = formatTime(elapsedTime);
    if (winBestTime) {
      winBestTime.textContent = formatTime(bestTimeMs);
    }
    winCoffeeCount.textContent = coffeesCollected;
    if (winRecordBadge) {
      winRecordBadge.classList.toggle('record-badge--hidden', !isNewBest);
    }

    modalVictory.classList.remove('modal-hidden');
    modalVictory.classList.add('modal-active');
    professorBubble.classList.add('bubble--hidden');
  }

  function updateHUD() {
    ectsCounter.textContent = ects;
    const pct = Math.min(100, Math.round((ects / TARGET_ECTS) * 100));
    ectsProgress.style.width = `${pct}%`;

    staminaCounter.textContent = `${Math.round(stamina)}%`;
    staminaBar.style.width = `${stamina}%`;
  }

  // =========================================================================
  // 10. GŁÓWNA AKTUALIZACJA FIZYKI (UPDATE)
  // =========================================================================
  function update(delta) {
    updateWeatherParticles(delta);
    if (gameState !== 'PLAYING') {
      if (screenBannerTimer > 0) screenBannerTimer -= delta;
      updateProfessorBubble(delta);
      return;
    }

    elapsedTime = Date.now() - startTime;
    updateProfessorBubble(delta);
    updateBlastEffects(delta);

    const weatherMode = WEATHER_MODES[currentWeather] || WEATHER_MODES.cloudy;

    quoteTimer -= delta;
    if (quoteTimer <= 0) {
      triggerProfessorQuote();
      quoteTimer = (8.0 + Math.random() * 5.0) * weatherMode.quoteIntervalMult;
    }

    // A. Ruch gracza, sprint oraz modyfikatory pogodowe Gemini
    let isSprinting = false;
    if (input.sprint && stamina > 0) {
      isSprinting = true;
      stamina = Math.max(0, stamina - STAMINA_DRAIN_RATE * weatherMode.staminaDrainMult * delta);
    } else {
      const libraryNightBoost = currentWeather === 'night' && isInLibrary(player.x, player.y) ? 1.55 : 1.0;
      stamina = Math.min(
        MAX_STAMINA,
        stamina + STAMINA_RECOVERY_RATE * weatherMode.staminaRegenMult * libraryNightBoost * delta
      );
    }

    let turboMultiplier = 1.0;
    if (player.coffeeTimer > 0) {
      player.coffeeTimer -= delta;
      turboMultiplier = 1.45;
      isSprinting = true;
    }

    const snowSlowPlayer = isInSnowdrift(player.x, player.y) ? 0.72 : 1.0;
    const currentSpeed =
      (isSprinting ? PLAYER_SPRINT_SPEED : PLAYER_BASE_SPEED) *
      turboMultiplier *
      weatherMode.playerSpeedMult *
      snowSlowPlayer;

    let ivx = 0;
    let ivy = 0;
    if (input.up) ivy -= 1;
    if (input.down) ivy += 1;
    if (input.left) ivx -= 1;
    if (input.right) ivx += 1;

    if (ivx !== 0 && ivy !== 0) {
      ivx *= 0.7071;
      ivy *= 0.7071;
    }

    const targetVx = ivx * currentSpeed;
    const targetVy = ivy * currentSpeed;

    // Śliska posadzka na Patio ALK w trakcie deszczu (zmniejszone tarcie = poślizg/bezwładność)
    const slipperyPatio = currentWeather === 'rain' && isInPatio(player.x, player.y);
    if (slipperyPatio) {
      const hasInput = ivx !== 0 || ivy !== 0;
      const accelBlend = hasInput ? Math.min(1, delta * 5.2) : 0;
      const frictionDecay = Math.pow(0.91, delta * 60);
      if (hasInput) {
        player.vx += (targetVx * 1.12 - player.vx) * accelBlend;
        player.vy += (targetVy * 1.12 - player.vy) * accelBlend;
      } else {
        player.vx *= frictionDecay;
        player.vy *= frictionDecay;
        if (Math.hypot(player.vx, player.vy) < 0.08) {
          player.vx = 0;
          player.vy = 0;
        }
      }
    } else {
      player.vx = targetVx;
      player.vy = targetVy;
    }

    if (Math.hypot(player.vx, player.vy) > 0.15) {
      player.walkCycle += delta * (currentWeather === 'sunny' ? 16 : 14);
      if (Math.abs(player.vx) > Math.abs(player.vy)) {
        player.direction = player.vx > 0 ? 'right' : 'left';
      } else {
        player.direction = player.vy > 0 ? 'down' : 'up';
      }
    }

    const nextPlayerX = player.x + player.vx;
    const nextPlayerY = player.y + player.vy;

    if (!isCollidingWithWalls(nextPlayerX, player.y, player.radius)) {
      player.x = nextPlayerX;
    } else {
      player.vx = 0;
    }
    if (!isCollidingWithWalls(player.x, nextPlayerY, player.radius)) {
      player.y = nextPlayerY;
    } else {
      player.vy = 0;
    }

    updateCampusZone();

    // B. Przeciwnicy (Wykładowca + Asystent w trybie sesji poprawkowej)
    updateFlowField(player.x, player.y);

    const updateExaminer = (examiner, baseCurrentSpeed, otherExaminer = null) => {
      if (examiner.freezeTimer > 0) {
        examiner.freezeTimer -= delta;
        return;
      }

      const snowSlowEnemy = isInSnowdrift(examiner.x, examiner.y) ? 0.74 : 1.0;
      const currentSpeed = baseCurrentSpeed * weatherMode.profSpeedMult * snowSlowEnemy;

      // Zabezpieczenie anty-blokadowe: jeśli postać weszła w ścianę/mebel, cofnij ją na najbliższe wolne pole
      if (isCollidingWithWalls(examiner.x, examiner.y, examiner.radius)) {
        const safeIdx = findNearestWalkableCell(examiner.x, examiner.y);
        examiner.x = (safeIdx % NAV_COLS) * NAV_CELL + NAV_CELL / 2;
        examiner.y = Math.floor(safeIdx / NAV_COLS) * NAV_CELL + NAV_CELL / 2;
      }

      // Wybór celu: bezpośredni pościg gdy widać gracza z bliska, inaczej najkrótsza trasa BFS wokół ścian
      const directDist = Math.hypot(player.x - examiner.x, player.y - examiner.y);
      let targetX = player.x;
      let targetY = player.y;
      if (directDist > 130 || !hasClearLineOfSight(examiner.x, examiner.y, player.x, player.y, examiner.radius)) {
        const wp = getNextWaypoint(examiner);
        targetX = wp.x;
        targetY = wp.y;
      }

      let dx = targetX - examiner.x;
      let dy = targetY - examiner.y;

      // Lekkie rozdzielenie, by wykładowcy nie nachodzili idealnie na siebie
      if (otherExaminer) {
        const sepX = examiner.x - otherExaminer.x;
        const sepY = examiner.y - otherExaminer.y;
        const sepDist = Math.hypot(sepX, sepY);
        if (sepDist > 0 && sepDist < 38) {
          dx += (sepX / sepDist) * 18;
          dy += (sepY / sepDist) * 18;
        }
      }

      const angle = Math.atan2(dy, dx);
      const pvx = Math.cos(angle) * currentSpeed;
      const pvy = Math.sin(angle) * currentSpeed;

      examiner.walkCycle += delta * 8;
      if (Math.abs(pvx) > Math.abs(pvy)) {
        examiner.direction = pvx > 0 ? 'right' : 'left';
      } else {
        examiner.direction = pvy > 0 ? 'down' : 'up';
      }

      const nextX = examiner.x + pvx;
      const nextY = examiner.y + pvy;

      let moved = false;
      if (!isCollidingWithWalls(nextX, examiner.y, examiner.radius)) {
        examiner.x = nextX;
        moved = true;
      }
      if (!isCollidingWithWalls(examiner.x, nextY, examiner.radius)) {
        examiner.y = nextY;
        moved = true;
      }

      // Awaryjne przesunięcie w stronę środka najbliższej wolnej kratki (gwarancja braku zacięcia)
      if (!moved) {
        const wp = getNextWaypoint(examiner);
        const wAngle = Math.atan2(wp.y - examiner.y, wp.x - examiner.x);
        const fx = examiner.x + Math.cos(wAngle) * currentSpeed;
        const fy = examiner.y + Math.sin(wAngle) * currentSpeed;
        if (!isCollidingWithWalls(fx, examiner.y, examiner.radius)) examiner.x = fx;
        if (!isCollidingWithWalls(examiner.x, fy, examiner.radius)) examiner.y = fy;
      }
    };

    const ectsSpeedBonus = (ects / TARGET_ECTS) * 1.35;
    updateExaminer(professor, PROFESSOR_BASE_SPEED + ectsSpeedBonus, assistant.active ? assistant : null);

    if (assistant.active) {
      const retakeRatio = Math.max(0, (ects - ASSISTANT_SPAWN_ECTS) / (TARGET_ECTS - ASSISTANT_SPAWN_ECTS));
      const assistantSpeed = ASSISTANT_BASE_SPEED + retakeRatio * 0.9;
      updateExaminer(assistant, assistantSpeed, professor);
    }

    // C. Przedmioty
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const dist = Math.hypot(player.x - item.x, player.y - item.y);

      if (dist < player.radius + item.radius + 3) {
        if (item.type === 'ects') {
          ects++;
          playSound('ects');

          // Bonus: co 10 ECTS zyskujesz dodatkowy ładunek Artylerii oraz zmianę aury Gemini!
          if (ects === 10 || ects === 20) {
            artilleryCharges++;
            updateArtilleryUI();
            screenBannerText = '🎉 BONUS! Otrzymałeś dodatkowy ładunek Artylerii!';
            screenBannerTimer = 3.0;
            if (lastGeminiMilestoneEcts < ects) {
              lastGeminiMilestoneEcts = ects;
              requestGeminiWeather('milestone');
            }
          }

          // Wyzwanie 2: Tryb Sesji Poprawkowej przy 15 ECTS (Asystent na Patio!)
          if (ects >= ASSISTANT_SPAWN_ECTS && !assistant.active) {
            spawnAssistantOnPatio();
          }

          if (ects >= TARGET_ECTS) {
            triggerVictory();
            return;
          }
          spawnItem('ects');
          if (Math.random() < 0.25) spawnItem('coffee');
          if (Math.random() < 0.15 && professor.freezeTimer <= 0) spawnItem('gemini');
        } else if (item.type === 'coffee') {
          coffeesCollected++;
          player.coffeeTimer = COFFEE_BOOST_DURATION;
          stamina = MAX_STAMINA;
          playSound('coffee');
          triggerProfessorQuote('„Kawa z Patio?! To nie obniży progu zaliczenia!”');
        } else if (item.type === 'gemini') {
          professor.freezeTimer = GEMINI_FREEZE_DURATION;
          if (assistant.active) {
            assistant.freezeTimer = GEMINI_FREEZE_DURATION;
          }
          playSound('freeze');
          triggerProfessorQuote('„Czy ten esej pisał Pan, czy ChatGPT?!”');
        } else if (item.type === 'shield') {
          player.hasShield = true;
          playSound('shield');
        }

        items.splice(i, 1);
      }
    }

    // D. Kolizja z wykładowcami (Egzaminator i Asystent)
    const activeExaminers = assistant.active ? [professor, assistant] : [professor];
    for (let i = 0; i < activeExaminers.length; i++) {
      const enemy = activeExaminers[i];
      const distToEnemy = Math.hypot(player.x - enemy.x, player.y - enemy.y);
      if (distToEnemy < player.radius + enemy.radius) {
        if (player.hasShield) {
          player.hasShield = false;
          playSound('shield');
          if (enemy === assistant) {
            const q = ASSISTANT_QUOTES[Math.floor(Math.random() * ASSISTANT_QUOTES.length)];
            triggerProfessorQuote(q);
          } else {
            triggerProfessorQuote('„Legitymacja podstemplowana, ale widzę Pana we wrześniu!”');
          }

          const pushAngle = Math.atan2(enemy.y - player.y, enemy.x - player.x);
          for (let step = 90; step >= 20; step -= 14) {
            const tx = Math.max(30, Math.min(CANVAS_WIDTH - 30, enemy.x + Math.cos(pushAngle) * step));
            const ty = Math.max(30, Math.min(CANVAS_HEIGHT - 30, enemy.y + Math.sin(pushAngle) * step));
            if (!isCollidingWithWalls(tx, ty, enemy.radius)) {
              enemy.x = tx;
              enemy.y = ty;
              break;
            }
          }
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 1.0);
        } else {
          triggerGameOver();
          return;
        }
      }
    }

    updateHUD();
  }

  // =========================================================================
  // 11. RYSOWANIE KAMPUSU I EFEKTÓW ARTYLERII (RENDER)
  // =========================================================================
  function render() {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Podłoże
    ctx.fillStyle = '#0a1128';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Kafelkowanie korytarzy
    ctx.strokeStyle = 'rgba(0, 75, 135, 0.15)';
    ctx.lineWidth = 1;
    for (let x = 0; x < CANVAS_WIDTH; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y < CANVAS_HEIGHT; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Sale kampusu
    for (let i = 0; i < CAMPUS_ZONES.length; i++) {
      const z = CAMPUS_ZONES[i];
      ctx.fillStyle = z.color;
      ctx.fillRect(z.x, z.y, z.w, z.h);

      ctx.strokeStyle = z.id === 'patio' ? '#10b981' : '#004b87';
      ctx.lineWidth = z.id === 'patio' ? 2 : 1;
      ctx.strokeRect(z.x, z.y, z.w, z.h);

      if (z.id === 'patio') {
        ctx.fillStyle = currentWeather === 'snow' ? '#0f3f3c' : currentWeather === 'sunny' ? '#0c5737' : '#0a422a';
        ctx.fillRect(z.x + 8, z.y + 8, z.w - 16, z.h - 16);

        ctx.fillStyle = currentWeather === 'rain' ? '#1b4152' : '#1e382b';
        ctx.fillRect(z.x + z.w / 2 - 20, z.y + 8, 40, z.h - 16);
        ctx.fillRect(z.x + 8, z.y + z.h / 2 - 20, z.w - 16, 40);

        if (currentWeather === 'rain') {
          // Połysk mokrej i śliskiej posadzki Patio ALK
          ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.fillRect(z.x + 8, z.y + 8, z.w - 16, z.h - 16);

          ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
          ctx.lineWidth = 1.2;
          for (let ri = 0; ri < weatherParticles.rainRipples.length; ri++) {
            const rp = weatherParticles.rainRipples[ri];
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        ctx.fillStyle = currentWeather === 'rain' ? 'rgba(186, 230, 253, 0.7)' : 'rgba(255, 255, 255, 0.45)';
        ctx.font = '700 15px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(currentWeather === 'rain' ? 'PATIO ALK 💧 (ŚLISKO)' : 'PATIO ALK 🌿', z.x + z.w / 2, z.y + z.h / 2 + 5);
      } else {
        ctx.fillStyle = 'rgba(242, 169, 0, 0.4)';
        ctx.font = '700 13px "Chakra Petch", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(z.label, z.x + 18, z.y + 24);
      }
    }

    // Zimowe zaspy wokół Budynku D podczas śniegu
    if (currentWeather === 'snow') {
      renderBuildingDSnowdrifts();
    }

    // Ściany
    ctx.fillStyle = '#002244';
    ctx.strokeStyle = currentWeather === 'snow' ? '#bae6fd' : currentWeather === 'rain' ? '#38bdf8' : '#f2a900';
    ctx.lineWidth = 2;

    for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i];
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      ctx.fillStyle = currentWeather === 'snow' ? '#e0f2fe' : '#ffc740';
      ctx.fillRect(w.x + 2, w.y + 2, Math.max(2, w.w - 4), Math.min(3, w.h - 4));
      ctx.fillStyle = '#002244';
    }

    // Drzewka na Patio
    for (let i = 0; i < PATIO_TREES.length; i++) {
      const t = PATIO_TREES[i];
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(t.x + 2, t.y + 4, t.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = currentWeather === 'snow' ? '#164e63' : '#065f46';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = currentWeather === 'snow' ? '#e0f2fe' : '#10b981';
      ctx.beginPath();
      ctx.arc(t.x - 3, t.y - 3, t.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Przedmioty
    const timeNow = Date.now() * 0.005;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const bob = Math.sin(timeNow + it.bobPhase) * 3;

      ctx.save();
      ctx.translate(it.x, it.y + bob);

      if (it.type === 'ects') {
        ctx.fillStyle = '#f2a900';
        ctx.shadowColor = '#ffc740';
        ctx.shadowBlur = currentWeather === 'night' ? 18 : 10;
        ctx.beginPath();
        ctx.roundRect(-9, -11, 18, 22, 4);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#002244';
        ctx.font = 'bold 8px "Chakra Petch", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ECTS', 0, 3);
      } else if (it.type === 'coffee') {
        ctx.fillStyle = '#f8fafc';
        ctx.shadowColor = '#004b87';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.roundRect(-8, -8, 16, 17, 3);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#10b981';
        ctx.fillRect(-8, -2, 16, 5);

        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('☕', 0, -10);
      } else if (it.type === 'gemini') {
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.roundRect(-10, -9, 20, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('AI', 0, 4);
      } else if (it.type === 'shield') {
        ctx.fillStyle = '#004b87';
        ctx.strokeStyle = '#f2a900';
        ctx.lineWidth = 1.5;
        ctx.shadowColor = '#f2a900';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.roundRect(-10, -8, 20, 16, 3);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 7px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ALK', 0, 2);
      }

      ctx.restore();
    }

    // Postacie
    drawProfessor(professor.x, professor.y, professor.direction, professor.walkCycle, professor.freezeTimer > 0);
    if (assistant.active) {
      drawAssistant(assistant.x, assistant.y, assistant.direction, assistant.walkCycle, assistant.freezeTimer > 0);
    }
    drawStudent(player.x, player.y, player.direction, player.walkCycle, player.hasShield, player.coffeeTimer > 0);

    // Efekty pogodowe na warstwach nad planszą
    renderWeatherOverlay();

    // Rysowanie efektów wybuchu artylerii
    renderBlastEffects();

    // Baner informacyjny na planszy
    if (screenBannerTimer > 0) {
      renderScreenBanner();
    }
  }

  function renderBuildingDSnowdrifts() {
    ctx.save();
    for (let i = 0; i < BUILDING_D_SNOWDRIFTS.length; i++) {
      const s = BUILDING_D_SNOWDRIFTS[i];
      const grad = ctx.createRadialGradient(s.x, s.y - 3, 4, s.x, s.y, s.rx);
      grad.addColorStop(0, 'rgba(248, 250, 252, 0.92)');
      grad.addColorStop(0.65, 'rgba(224, 242, 254, 0.78)');
      grad.addColorStop(1, 'rgba(186, 230, 253, 0.15)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(224, 242, 254, 0.75)';
    ctx.font = '700 10px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('❄️ ZASPY PRZY BUDYNKU D', 650, 326);
    ctx.restore();
  }

  function renderWeatherOverlay() {
    ctx.save();
    if (currentWeather === 'rain') {
      // Deszczowa szaruga + padające krople
      ctx.fillStyle = 'rgba(10, 24, 52, 0.24)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < weatherParticles.rainDrops.length; i++) {
        const d = weatherParticles.rainDrops[i];
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.22, d.y + d.len);
      }
      ctx.stroke();
    } else if (currentWeather === 'sunny') {
      // Złociste promienie słońca z lewego górnego rogu
      const rayGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH * 0.85, CANVAS_HEIGHT * 0.85);
      rayGrad.addColorStop(0, 'rgba(253, 224, 71, 0.22)');
      rayGrad.addColorStop(0.45, 'rgba(251, 191, 36, 0.09)');
      rayGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = rayGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.07)';
        ctx.beginPath();
        ctx.moveTo(b * 150, 0);
        ctx.lineTo(b * 150 + 95, 0);
        ctx.lineTo(b * 150 + 380, CANVAS_HEIGHT);
        ctx.lineTo(b * 150 + 230, CANVAS_HEIGHT);
        ctx.closePath();
        ctx.fill();
      }

      for (let i = 0; i < weatherParticles.sunMotes.length; i++) {
        const m = weatherParticles.sunMotes[i];
        ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (currentWeather === 'snow') {
      // Prószący śnieg
      ctx.fillStyle = 'rgba(186, 230, 253, 0.08)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let i = 0; i < weatherParticles.snowFlakes.length; i++) {
        const f = weatherParticles.snowFlakes[i];
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (currentWeather === 'night') {
      // Nocna poświata + ciepłe światło nocnego zakuwania w Bibliotece + gwiazdy
      ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Ciepła lampka nocna w Bibliotece
      const libGlow = ctx.createRadialGradient(150, 430, 14, 150, 430, 145);
      libGlow.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
      libGlow.addColorStop(0.55, 'rgba(245, 158, 11, 0.14)');
      libGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = libGlow;
      ctx.beginPath();
      ctx.arc(150, 430, 145, 0, Math.PI * 2);
      ctx.fill();

      // Etykieta nocnej nauki w Bibliotece
      ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.font = '700 10px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('📖 NOCNE ZAKUWANIE (+STAMINA)', 150, 364);

      // Światło latarki wokół studenta
      const playerGlow = ctx.createRadialGradient(player.x, player.y, 12, player.x, player.y, 115);
      playerGlow.addColorStop(0, 'rgba(199, 210, 254, 0.22)');
      playerGlow.addColorStop(1, 'rgba(199, 210, 254, 0)');
      ctx.fillStyle = playerGlow;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 115, 0, Math.PI * 2);
      ctx.fill();

      // Migoczące gwiazdy
      const t = Date.now() * 0.003;
      for (let i = 0; i < weatherParticles.nightStars.length; i++) {
        const st = weatherParticles.nightStars[i];
        const alpha = 0.25 + 0.55 * Math.abs(Math.sin(t + st.phase));
        ctx.fillStyle = `rgba(224, 231, 255, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (currentWeather === 'cloudy') {
      // Przesuwające się lekkie cienie chmur
      ctx.fillStyle = 'rgba(148, 163, 184, 0.07)';
      for (let i = 0; i < weatherParticles.cloudShadows.length; i++) {
        const c = weatherParticles.cloudShadows[i];
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Rysowanie efektów cząsteczkowych artylerii
  function renderBlastEffects() {
    for (let i = 0; i < blastEffects.length; i++) {
      const fx = blastEffects[i];
      if (fx.type === 'shockwave') {
        ctx.save();
        ctx.strokeStyle = fx.color || '#ef4444';
        ctx.lineWidth = 3;
        ctx.globalAlpha = fx.alpha;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.type === 'particle') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, fx.life / fx.maxLife);
        if (fx.isPaper) {
          // Rozrzucone kartki egzaminacyjne
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#f2a900';
          ctx.lineWidth = 1;
          ctx.fillRect(fx.x - 4, fx.y - 4, 8, 10);
          ctx.strokeRect(fx.x - 4, fx.y - 4, 8, 10);
        } else {
          // Iskra ognia
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(fx.x, fx.y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  // Baner powiadomienia (zawsze mieści się w ramce canvasa)
  function renderScreenBanner() {
    ctx.save();
    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';

    const maxBoxW = CANVAS_WIDTH - 36;
    const measuredW = ctx.measureText(screenBannerText).width;
    const boxW = Math.min(maxBoxW, Math.max(320, measuredW + 36));
    const boxX = (CANVAS_WIDTH - boxW) / 2;

    ctx.fillStyle = 'rgba(10, 22, 48, 0.9)';
    ctx.strokeStyle = '#f2a900';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(boxX, 14, boxW, 34, 17);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(screenBannerText, CANVAS_WIDTH / 2, 36, boxW - 24);
    ctx.restore();
  }

  // Student
  function drawStudent(x, y, dir, cycle, hasShield, isBoosted) {
    ctx.save();
    ctx.translate(x, y);

    if (hasShield) {
      ctx.strokeStyle = '#f2a900';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#ffc740';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    if (isBoosted) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 24 + Math.sin(Date.now() * 0.015) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const leg = Math.sin(cycle) * 5;
    ctx.fillStyle = '#0a1128';
    ctx.fillRect(-7, 7 + leg, 5, 8);
    ctx.fillRect(2, 7 - leg, 5, 8);

    ctx.fillStyle = '#002244';
    ctx.beginPath();
    ctx.roundRect(-9, -7, 18, 17, 4);
    ctx.fill();

    ctx.fillStyle = '#f2a900';
    ctx.fillRect(-9, 3, 18, 3);

    ctx.fillStyle = '#004b87';
    if (dir === 'down' || dir === 'up') {
      ctx.beginPath();
      ctx.roundRect(-6, -4, 12, 11, 3);
      ctx.fill();
    }

    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -11, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(0, -13, 8, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Profesor
  function drawProfessor(x, y, dir, cycle, isFrozen) {
    ctx.save();
    ctx.translate(x, y);

    if (isFrozen) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#dc2626';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Wirujące gwiazdki ogłuszenia
      const starPhase = Date.now() * 0.008;
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💫', Math.cos(starPhase) * 18, -26 + Math.sin(starPhase) * 6);
      ctx.fillText('💫', Math.cos(starPhase + Math.PI) * 18, -26 + Math.sin(starPhase + Math.PI) * 6);

      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 9px "Chakra Petch", monospace';
      ctx.fillText('OGŁUSZONY ARTYLERIĄ!', 0, -36);
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 15, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const leg = isFrozen ? 0 : Math.sin(cycle) * 5;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-8, 9 + leg, 5, 8);
    ctx.fillRect(3, 9 - leg, 5, 8);

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-11, -8, 22, 19, 4);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(2, -6);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, -2, 8, 12);
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 7px sans-serif';
    ctx.fillText('2.0', 11, 6);

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -12, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(0, -15, 9, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    ctx.fillStyle = '#000000';
    ctx.fillRect(-6, -13, 4, 3);
    ctx.fillRect(2, -13, 4, 3);
    ctx.fillRect(-2, -12, 4, 1);

    ctx.restore();
  }

  // Asystent z arkuszem poprawkowym (Wyzwanie 2: Tryb Sesji Poprawkowej)
  function drawAssistant(x, y, dir, cycle, isFrozen) {
    ctx.save();
    ctx.translate(x, y);

    if (isFrozen) {
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#9333ea';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      const starPhase = Date.now() * 0.008;
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💫', Math.cos(starPhase) * 16, -25 + Math.sin(starPhase) * 5);
      ctx.fillText('💫', Math.cos(starPhase + Math.PI) * 16, -25 + Math.sin(starPhase + Math.PI) * 5);
    }

    // Etykieta nad głową
    ctx.fillStyle = '#e9d5ff';
    ctx.font = 'bold 8px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ASYSTENT', 0, -24);

    // Cień
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nogi
    const leg = isFrozen ? 0 : Math.sin(cycle) * 5;
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(-7, 8 + leg, 5, 8);
    ctx.fillRect(2, 8 - leg, 5, 8);

    // Marynarka (purpurowo-granatowa, odróżniająca od Egzaminatora)
    ctx.fillStyle = '#581c87';
    ctx.beginPath();
    ctx.roundRect(-10, -7, 20, 18, 4);
    ctx.fill();

    // Złoty krawat
    ctx.fillStyle = '#f2a900';
    ctx.beginPath();
    ctx.moveTo(-2, -5);
    ctx.lineTo(2, -5);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();

    // Arkusz poprawkowy w dłoni
    ctx.fillStyle = '#fef2f2';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.fillRect(9, -3, 10, 13);
    ctx.strokeRect(9, -3, 10, 13);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('POPR', 14, 5);

    // Głowa i ciemne włosy
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -11, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(0, -14, 8.5, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    // Okulary
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-5, -12, 3.5, 2.5);
    ctx.fillRect(1.5, -12, 3.5, 2.5);
    ctx.fillRect(-1.5, -11, 3, 1);

    ctx.restore();
  }

  // =========================================================================
  // 12. PĘTLA GRY
  // =========================================================================
  let lastTime = performance.now();
  function gameLoop(now) {
    const delta = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    update(delta);
    render();

    requestAnimationFrame(gameLoop);
  }

  // =========================================================================
  // 13. OBSŁUGA ZDARZEŃ I STEROWANIA
  // =========================================================================
  function setupControls() {
    window.addEventListener('keydown', (e) => {
      initAudioOnUserGesture();

      if (
        gameState === 'PLAYING' &&
        (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space')
      ) {
        e.preventDefault();
      }

      if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        input.sprint = true;
      }

      // KLAWISZ 'R' LUB 'E' – WYSTRZAŁ ARTYLERII!
      if (e.code === 'KeyR' || e.code === 'KeyE') {
        fireArtillery();
      }

      // Klawisz 'P' (Pauza)
      if (e.code === 'KeyP') togglePause();

      // Klawisze 1-5: ręczna zmiana pogody, 'G': decyzja Gemini
      if (e.code === 'Digit1') selectWeatherManually('rain');
      if (e.code === 'Digit2') selectWeatherManually('sunny');
      if (e.code === 'Digit3') selectWeatherManually('snow');
      if (e.code === 'Digit4') selectWeatherManually('night');
      if (e.code === 'Digit5') selectWeatherManually('cloudy');
      if (e.code === 'KeyG') requestGeminiWeather('manual');
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') input.up = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') input.down = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        input.sprint = false;
      }
    });

    // Przyciski dotykowe D-pad
    const bindTouch = (btn, keyProp) => {
      if (!btn) return;
      const onPress = (e) => {
        e.preventDefault();
        initAudioOnUserGesture();
        input[keyProp] = true;
        btn.classList.add('active');
      };
      const onRelease = (e) => {
        e.preventDefault();
        input[keyProp] = false;
        btn.classList.remove('active');
      };

      btn.addEventListener('touchstart', onPress, { passive: false });
      btn.addEventListener('touchend', onRelease);
      btn.addEventListener('touchcancel', onRelease);
      btn.addEventListener('mousedown', onPress);
      btn.addEventListener('mouseup', onRelease);
      btn.addEventListener('mouseleave', onRelease);
    };

    bindTouch(touchUp, 'up');
    bindTouch(touchDown, 'down');
    bindTouch(touchLeft, 'left');
    bindTouch(touchRight, 'right');
    bindTouch(touchSprint, 'sprint');

    // Przycisk Artylerii w HUD
    if (btnArtillery) {
      btnArtillery.addEventListener('click', (e) => {
        e.preventDefault();
        initAudioOnUserGesture();
        fireArtillery();
      });
    }

    // Przycisk Artylerii w kontrolkach dotykowych
    if (touchArtillery) {
      const onTouchArtillery = (e) => {
        e.preventDefault();
        initAudioOnUserGesture();
        fireArtillery();
      };
      touchArtillery.addEventListener('touchstart', onTouchArtillery, { passive: false });
      touchArtillery.addEventListener('click', onTouchArtillery);
    }

    // Dźwięk & Pauza
    btnAudioToggle.addEventListener('click', () => {
      initAudioOnUserGesture();
      if (window.SoundSystem) {
        const isMuted = window.SoundSystem.toggleMute();
        audioIcon.textContent = isMuted ? '🔇' : '🔊';
      }
    });

    btnPauseToggle.addEventListener('click', () => {
      initAudioOnUserGesture();
      togglePause();
    });

    weatherOptionButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        initAudioOnUserGesture();
        const weatherId = btn.dataset.weather;
        if (weatherId) selectWeatherManually(weatherId);
      });
    });

    if (btnWeatherGemini) {
      btnWeatherGemini.addEventListener('click', () => {
        initAudioOnUserGesture();
        requestGeminiWeather('manual');
      });
    }

    // Przyciski w modalach
    btnStartGame.addEventListener('click', () => {
      initAudioOnUserGesture();
      resetGame();
    });

    btnRestartGame.addEventListener('click', () => {
      initAudioOnUserGesture();
      resetGame();
    });

    btnPlayAgain.addEventListener('click', () => {
      initAudioOnUserGesture();
      resetGame();
    });
  }

  function togglePause() {
    if (gameState === 'PLAYING') {
      gameState = 'PAUSED';
      pauseIcon.textContent = '▶️';
      triggerProfessorQuote('„Pauza w sesji?! Nie ma takiego paragrafu w regulaminie!”');
    } else if (gameState === 'PAUSED') {
      gameState = 'PLAYING';
      pauseIcon.textContent = '⏸️';
    }
  }

  // Start aplikacji
  window.addEventListener('DOMContentLoaded', () => {
    initWeatherParticles();
    applyWeatherTheme('cloudy');
    setupControls();
    initCampusItems();
    updateHUD();
    updateArtilleryUI();
    renderLeaderboardUI();
    requestAnimationFrame(gameLoop);
  });
})();
