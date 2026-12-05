(function () {
  const DB_NAME = "JehovaCatchingDB_v9";
  const DB_STORE = "kv";
  const NICK_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
  const ADMIN_PW = "jebacpierwszakow";

  const DEFAULT_SETTINGS = {
    mapStyle: "dark",
    showRadius: true,
    liveGps: true,
    defaultSortNewest: false,
    soundFx: true,
    haptics: true,
    reducedMotion: false,
    showCity: true,
    showInRanking: true
  };

  const LOCAL_CITIES = [
    { name: "Poznań", region: "Wielkopolskie" },
    { name: "Warszawa", region: "Mazowieckie" },
    { name: "Kraków", region: "Małopolskie" },
    { name: "Wrocław", region: "Dolnośląskie" },
    { name: "Gdańsk", region: "Pomorskie" },
    { name: "Gdynia", region: "Pomorskie" },
    { name: "Sopot", region: "Pomorskie" },
    { name: "Łódź", region: "Łódzkie" },
    { name: "Szczecin", region: "Zachodniopomorskie" },
    { name: "Katowice", region: "Śląskie" },
    { name: "Gliwice", region: "Śląskie" },
    { name: "Bydgoszcz", region: "Kujawsko-pomorskie" },
    { name: "Toruń", region: "Kujawsko-pomorskie" },
    { name: "Lublin", region: "Lubelskie" },
    { name: "Białystok", region: "Podlaskie" },
    { name: "Rzeszów", region: "Podkarpackie" },
    { name: "Olsztyn", region: "Warmińsko-mazurskie" },
    { name: "Opole", region: "Opolskie" },
    { name: "Kielce", region: "Świętokrzyskie" },
    { name: "Zielona Góra", region: "Lubuskie" },
    { name: "Gorzów Wielkopolski", region: "Lubuskie" },
    { name: "Częstochowa", region: "Śląskie" },
    { name: "Radom", region: "Mazowieckie" },
    { name: "Kalisz", region: "Wielkopolskie" },
    { name: "Konin", region: "Wielkopolskie" },
    { name: "Piła", region: "Wielkopolskie" },
    { name: "Leszno", region: "Wielkopolskie" },
    { name: "Gniezno", region: "Wielkopolskie" },
    { name: "Swarzędz", region: "Wielkopolskie" },
    { name: "Luboń", region: "Wielkopolskie" },
    { name: "Ostrów Wielkopolski", region: "Wielkopolskie" },
    { name: "Bielsko-Biała", region: "Śląskie" },
    { name: "Zakopane", region: "Małopolskie" },
    { name: "Elbląg", region: "Warmińsko-mazurskie" },
    { name: "Koszalin", region: "Zachodniopomorskie" },
    { name: "Słupsk", region: "Pomorskie" },
    { name: "Płock", region: "Mazowieckie" },
    { name: "Tarnów", region: "Małopolskie" },
    { name: "Nowy Sącz", region: "Małopolskie" },
    { name: "Legnica", region: "Dolnośląskie" },
    { name: "Wałbrzych", region: "Dolnośląskie" },
    { name: "Jelenia Góra", region: "Dolnośląskie" }
  ];

  const RANKS = [
    {
      name: "Srebrny Łowca",
      minElo: 0,
      cls: "rank-silver",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"></path><path d="M9 12l2 2 4-4"></path></svg>`
    },
    {
      name: "Złoty Łowca",
      minElo: 300,
      cls: "rank-gold",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15 8.5 22 9.5 17 14.2 18.2 21 12 17.6 5.8 21 7 14.2 2 9.5 9 8.5 12 2"></polygon></svg>`
    },
    {
      name: "Platynowy Łowca",
      minElo: 750,
      cls: "rank-platinum",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l4 7 6 1-4.5 5 1 7-6.5-3.5L5.5 22l1-7L2 10l6-1 4-7z"></path><circle cx="12" cy="12" r="2.5"></circle></svg>`
    },
    {
      name: "Diamentowy Łowca",
      minElo: 1500,
      cls: "rank-diamond",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="6 3 18 3 22 9 12 21 2 9 6 3"></polygon><line x1="2" y1="9" x2="22" y2="9"></line><polyline points="12 21 8.5 9 12 3 15.5 9 12 21"></polyline></svg>`
    },
    {
      name: "Mistrzowski Łowca",
      minElo: 3000,
      cls: "rank-master",
      icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18z"></path><line x1="5" y1="21" x2="19" y2="21"></line></svg>`
    }
  ];

  function sanitizeKey(str) {
    return String(str || "")
      .trim()
      .toLowerCase()
      .replace(/[.#$\[\]\/]/g, "_");
  }

  function escapeAttr(str) {
    return String(str || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }

  function fbEnabled() {
    return Boolean(window.JCFirebase && window.JCFirebase.isEnabled());
  }

  function openIDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(DB_STORE)) {
          req.result.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function dbGet(key, fallback) {
    try {
      const db = await openIDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, "readonly");
        const req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = () => resolve(req.result !== undefined ? req.result : fallback);
        req.onerror = () => resolve(fallback);
      });
    } catch {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    }
  }

  async function dbSet(key, value) {
    try {
      const db = await openIDB();
      await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    }
  }

  const blobUrlMap = new WeakMap();
  function mediaToUrl(item) {
    if (!item) return "";
    if (typeof item === "string") return item;
    if (item instanceof Blob) {
      if (!blobUrlMap.has(item)) {
        blobUrlMap.set(item, URL.createObjectURL(item));
      }
      return blobUrlMap.get(item);
    }
    return "";
  }

  function createDemoWavDataUrl() {
    const sampleRate = 8000;
    const duration = 1.6;
    const numSamples = Math.floor(sampleRate * duration);
    const buffer = new ArrayBuffer(44 + numSamples);
    const view = new DataView(buffer);
    const writeStr = (off, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    writeStr(36, "data");
    view.setUint32(40, numSamples, true);
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const freq = t < 0.5 ? 440 : t < 1.0 ? 554 : 659;
      const env = Math.max(0, 1 - (t % 0.5) * 1.8);
      const val = 128 + Math.round(Math.sin(2 * Math.PI * freq * t) * 45 * env);
      view.setUint8(44 + i, val);
    }
    let bin = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return "data:audio/wav;base64," + btoa(bin);
  }

  function makeMockPhoto(title, accent) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="240">
      <rect width="100%" height="100%" fill="#08080c"/>
      <g stroke="rgba(255,255,255,0.06)" stroke-width="1">
        <line x1="0" y1="60" x2="420" y2="60"/><line x1="0" y1="120" x2="420" y2="120"/><line x1="0" y1="180" x2="420" y2="180"/>
        <line x1="105" y1="0" x2="105" y2="240"/><line x1="210" y1="0" x2="210" y2="240"/><line x1="315" y1="0" x2="315" y2="240"/>
      </g>
      <circle cx="210" cy="100" r="30" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="5,5"/>
      <circle cx="210" cy="100" r="6" fill="${accent}"/>
      <text x="210" y="164" fill="#f8fafc" font-family="sans-serif" font-size="13" font-weight="700" text-anchor="middle">${title}</text>
      <text x="210" y="186" fill="#71717a" font-family="sans-serif" font-size="10" text-anchor="middle">JEHOWA SPOTTING</text>
    </svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  }

  const nowTs = Date.now();
  const minMs = 60 * 1000;

  const DEFAULT_USERS = {
    admin: {
      username: "admin",
      email: "admin@jehowaspotting.pl",
      password: ADMIN_PW,
      role: "admin",
      elo: 3420,
      reports: 14,
      missions: 8,
      confirms: 42,
      bio: "Administrator systemu.",
      avatar: "",
      homeCity: "Poznań",
      lastNickChangeAt: 0,
      showCity: true,
      showInRanking: true
    },
    krkradar: {
      username: "KrkRadar",
      email: "krk@radar.pl",
      password: "123",
      role: "player",
      elo: 1840,
      reports: 11,
      missions: 6,
      confirms: 19,
      bio: "Kraków Główny.",
      avatar: "",
      homeCity: "Kraków",
      lastNickChangeAt: 0,
      showCity: true,
      showInRanking: true
    },
    wawapatrol: {
      username: "WawaPatrol",
      email: "wawa@patrol.pl",
      password: "123",
      role: "player",
      elo: 1120,
      reports: 8,
      missions: 4,
      confirms: 15,
      bio: "Metro Centrum.",
      avatar: "",
      homeCity: "Warszawa",
      lastNickChangeAt: 0,
      showCity: true,
      showInRanking: true
    },
    mati_pzn: {
      username: "Mati_PZN",
      email: "mati@pzn.pl",
      password: "123",
      role: "player",
      elo: 540,
      reports: 4,
      missions: 2,
      confirms: 7,
      bio: "Centrum Poznania.",
      avatar: "",
      homeCity: "Poznań",
      lastNickChangeAt: 0,
      showCity: true,
      showInRanking: true
    },
    wrospot: {
      username: "WroSpot",
      email: "wro@spot.pl",
      password: "123",
      role: "player",
      elo: 215,
      reports: 2,
      missions: 1,
      confirms: 4,
      bio: "Rynek i okolice.",
      avatar: "",
      homeCity: "Wrocław",
      lastNickChangeAt: 0,
      showCity: true,
      showInRanking: true
    }
  };

  const DEFAULT_SPOTS = [
    {
      id: 101,
      city: "Poznań — ul. Półwiejska (Stary Browar)",
      lat: 52.4018,
      lng: 16.9275,
      createdAtTs: nowTs - 12 * minMs,
      lastSeen: "12 min temu",
      status: "verified",
      reporter: "Mati_PZN",
      missionsCount: 4,
      confirmations: 9,
      confirmationsLog: [
        { user: "WawaPatrol", time: "12 min temu", photo: makeMockPhoto("POTW. PÓŁWIEJSKA", "#22c55e") },
        { user: "Mati_PZN", time: "40 min temu", photo: makeMockPhoto("PÓŁWIEJSKA 1", "#3b82f6") }
      ],
      desc: "Dwie osoby ze stojakiem przy wejściu od strony parku.",
      photos: [makeMockPhoto("PÓŁWIEJSKA 1", "#22c55e"), makeMockPhoto("PÓŁWIEJSKA 2", "#3b82f6")]
    },
    {
      id: 102,
      city: "Poznań — Rondo Kaponiera",
      lat: 52.4079,
      lng: 16.9124,
      createdAtTs: nowTs - 24 * minMs,
      lastSeen: "24 min temu",
      status: "verified",
      reporter: "Mati_PZN",
      missionsCount: 3,
      confirmations: 6,
      confirmationsLog: [
        { user: "KrkRadar", time: "24 min temu", photo: makeMockPhoto("POTW. KAPONIERA", "#22c55e") }
      ],
      desc: "Dwa stojaki przy zejściu na przystanek PST.",
      photos: [makeMockPhoto("KAPONIERA 1", "#22c55e"), makeMockPhoto("KAPONIERA 2", "#a855f7")]
    },
    {
      id: 103,
      city: "Poznań — Stary Rynek (ul. Paderewskiego)",
      lat: 52.4083,
      lng: 16.9304,
      createdAtTs: nowTs - 31 * minMs,
      lastSeen: "31 min temu",
      status: "verified",
      reporter: "Mati_PZN",
      missionsCount: 1,
      confirmations: 4,
      confirmationsLog: [],
      desc: "Stoisko przy zejściu w stronę Starego Rynku.",
      photos: [makeMockPhoto("STARY RYNEK 1", "#22c55e"), makeMockPhoto("STARY RYNEK 2", "#3b82f6")]
    },
    {
      id: 104,
      city: "Poznań — Dworzec Główny (Avenida)",
      lat: 52.4013,
      lng: 16.9129,
      createdAtTs: nowTs - 46 * minMs,
      lastSeen: "46 min temu",
      status: "verified",
      reporter: "Mati_PZN",
      missionsCount: 5,
      confirmations: 11,
      confirmationsLog: [],
      desc: "Dwie osoby przed głównym wejściem od strony peronów.",
      photos: [makeMockPhoto("AVENIDA 1", "#22c55e"), makeMockPhoto("AVENIDA 2", "#3b82f6")]
    },
    {
      id: 105,
      city: "Warszawa — Metro Centrum",
      lat: 52.2302,
      lng: 21.0108,
      createdAtTs: nowTs - 19 * minMs,
      lastSeen: "19 min temu",
      status: "verified",
      reporter: "WawaPatrol",
      missionsCount: 7,
      confirmations: 17,
      confirmationsLog: [
        { user: "WawaPatrol", time: "19 min temu", photo: makeMockPhoto("PATELNIA LIVE", "#22c55e") }
      ],
      desc: "Trzy stojaki przy wyjściu z metra.",
      photos: [makeMockPhoto("PATELNIA 1", "#22c55e"), makeMockPhoto("PATELNIA 2", "#3b82f6")]
    },
    {
      id: 106,
      city: "Kraków — Dworzec Główny",
      lat: 50.0672,
      lng: 19.9465,
      createdAtTs: nowTs - 58 * minMs,
      lastSeen: "58 min temu",
      status: "verified",
      reporter: "KrkRadar",
      missionsCount: 2,
      confirmations: 8,
      confirmationsLog: [],
      desc: "Stojak przed wejściem do Galerii Krakowskiej.",
      photos: [makeMockPhoto("KRAKÓW 1", "#22c55e"), makeMockPhoto("KRAKÓW 2", "#3b82f6")]
    },
    {
      id: 107,
      city: "Wrocław — Plac Solny",
      lat: 51.1098,
      lng: 17.0306,
      createdAtTs: nowTs - 85 * minMs,
      lastSeen: "1 godz. temu",
      status: "verified",
      reporter: "WroSpot",
      missionsCount: 1,
      confirmations: 5,
      confirmationsLog: [],
      desc: "Para ze stojakiem obok przejścia przy Rynku.",
      photos: [makeMockPhoto("WROCŁAW 1", "#22c55e"), makeMockPhoto("WROCŁAW 2", "#3b82f6")]
    },
    {
      id: 108,
      city: "Gdańsk — Wrzeszcz PKP",
      lat: 54.3771,
      lng: 18.6061,
      createdAtTs: nowTs - 110 * minMs,
      lastSeen: "2 godz. temu",
      status: "verified",
      reporter: "WroSpot",
      missionsCount: 0,
      confirmations: 3,
      confirmationsLog: [],
      desc: "Stoisko przy wejściu do przejścia podziemnego.",
      photos: [makeMockPhoto("GDAŃSK 1", "#22c55e"), makeMockPhoto("GDAŃSK 2", "#3b82f6")]
    },
    {
      id: 109,
      city: "Poznań — Plac Wolności",
      lat: 52.4085,
      lng: 16.9288,
      createdAtTs: nowTs - 5 * minMs,
      lastSeen: "5 min temu",
      status: "pending",
      reporter: "Mati_PZN",
      missionsCount: 0,
      confirmations: 1,
      confirmationsLog: [],
      desc: "Zgłoszenie oczekujące w panelu admina.",
      photos: [makeMockPhoto("PLAC WOLNOŚCI 1", "#f59e0b"), makeMockPhoto("PLAC WOLNOŚCI 2", "#f59e0b")]
    }
  ];

  const DEFAULT_CHALLENGES = [
    {
      id: 501,
      anonCode: "#7319",
      authorUsername: "Mati_PZN",
      spotId: 102,
      spotCity: "Poznań — Rondo Kaponiera",
      taskNumber: 2,
      taskText: window.JCBounty ? window.JCBounty.MISSION_TASKS[1] : "",
      rewardElo: 145,
      audio: createDemoWavDataUrl(),
      video: "",
      photo: makeMockPhoto("DOWÓD #2", "#3b82f6"),
      status: "voting",
      yesCount: 8,
      noCount: 2,
      voters: {},
      createdAt: "18 min temu"
    },
    {
      id: 502,
      anonCode: "#2044",
      authorUsername: "WawaPatrol",
      spotId: 101,
      spotCity: "Poznań — ul. Półwiejska (Stary Browar)",
      taskNumber: 6,
      taskText: window.JCBounty ? window.JCBounty.MISSION_TASKS[5] : "",
      rewardElo: 168,
      audio: createDemoWavDataUrl(),
      video: "",
      photo: makeMockPhoto("DOWÓD #6", "#22c55e"),
      status: "voting",
      yesCount: 3,
      noCount: 0,
      voters: {},
      createdAt: "42 min temu"
    }
  ];

  let usersDB = DEFAULT_USERS;
  let currentUser = null;
  let spots = DEFAULT_SPOTS;
  let challenges = DEFAULT_CHALLENGES;
  let activeMission = null;
  let appSettings = { ...DEFAULT_SETTINGS };
  let unsubMission = null;
  let gpsWatchId = null;
  let userLocation = { lat: 52.4082, lng: 16.9335 };
  let localSpotAdded = false;

  let homeVisibleLimit = 5;
  let listSortMode = "nearest";
  let currentDetailSpotId = null;

  let activeAudioEl = null;
  let activeAudioStopFn = null;

  function triggerHaptic(ms = 12) {
    if (appSettings.haptics && navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch {}
    }
  }

  function getUserElo(user) {
    if (!user) return 0;
    return Number(user.elo !== undefined ? user.elo : user.xp || 0);
  }

  function setUserElo(user, val) {
    user.elo = Math.max(0, Math.round(val));
    delete user.xp;
  }

  function arrayToIdMap(arr) {
    const out = {};
    arr.forEach((item) => {
      out[String(item.id)] = item;
    });
    return out;
  }

  function mapToSortedArray(obj) {
    if (!obj) return [];
    return Object.values(obj).sort((a, b) => (b.id || 0) - (a.id || 0));
  }

  async function saveUserRecord(key, record) {
    const safeKey = sanitizeKey(key);
    usersDB[safeKey] = { ...record };
    await dbSet("users", usersDB);
    if (fbEnabled()) {
      await window.JCFirebase.set(`users/${safeKey}`, usersDB[safeKey]);
    }
  }

  async function removeUserRecord(key) {
    const safeKey = sanitizeKey(key);
    delete usersDB[safeKey];
    await dbSet("users", usersDB);
    if (fbEnabled()) {
      await window.JCFirebase.remove(`users/${safeKey}`);
    }
  }

  async function saveSpotRecord(spot) {
    const idx = spots.findIndex((s) => s.id === spot.id);
    if (idx >= 0) spots[idx] = spot;
    else spots.unshift(spot);
    await dbSet("spots", spots);
    if (fbEnabled()) {
      await window.JCFirebase.set(`spots/${spot.id}`, spot);
    }
  }

  async function removeSpotRecord(spotId) {
    spots = spots.filter((s) => s.id !== spotId);
    await dbSet("spots", spots);
    if (fbEnabled()) {
      await window.JCFirebase.remove(`spots/${spotId}`);
    }
  }

  async function saveChallengeRecord(ch) {
    const idx = challenges.findIndex((c) => c.id === ch.id);
    if (idx >= 0) challenges[idx] = ch;
    else challenges.unshift(ch);
    await dbSet("challenges", challenges);
    if (fbEnabled()) {
      await window.JCFirebase.set(`challenges/${ch.id}`, ch);
    }
  }

  async function saveActiveMissionRecord(mission) {
    activeMission = mission;
    await dbSet("activeMission", activeMission);
    if (fbEnabled() && currentUser) {
      const safeKey = sanitizeKey(currentUser.username);
      if (mission) {
        await window.JCFirebase.set(`activeMissions/${safeKey}`, mission);
      } else {
        await window.JCFirebase.remove(`activeMissions/${safeKey}`);
      }
    }
  }

  function subscribeUserActiveMission() {
    if (unsubMission) {
      unsubMission();
      unsubMission = null;
    }
    if (!fbEnabled() || !currentUser) return;
    const safeKey = sanitizeKey(currentUser.username);
    unsubMission = window.JCFirebase.subscribe(`activeMissions/${safeKey}`, (val) => {
      activeMission = val || null;
      dbSet("activeMission", activeMission);
      if (window.JCBounty) window.JCBounty.updateActiveMissionBar();
    });
  }

  async function persistSession() {
    await dbSet("session", currentUser);
  }

  async function ensureAdminPasswordMigrated() {
    if (!usersDB.admin) {
      await saveUserRecord("admin", DEFAULT_USERS.admin);
      return;
    }
    if (usersDB.admin.password === "admin") {
      usersDB.admin.password = ADMIN_PW;
      await saveUserRecord("admin", usersDB.admin);
    }
  }

  function getRankInfo(elo) {
    const val = Math.max(0, Number(elo) || 0);
    let current = RANKS[0];
    let next = RANKS[1];
    for (let i = 0; i < RANKS.length; i++) {
      if (val >= RANKS[i].minElo) {
        current = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    let pct = 100;
    let progressText = `${val} ELO — Maksymalna ranga`;
    if (next) {
      const span = next.minElo - current.minElo;
      pct = Math.max(0, Math.min(100, Math.round(((val - current.minElo) / span) * 100)));
      progressText = `${val} / ${next.minElo} ELO`;
    }
    return { current, next, pct, progressText };
  }

  function getDistanceMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const rad = (d) => (d * Math.PI) / 180;
    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function formatDist(m) {
    return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(2)} km`;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("global-toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3300);
  }

  function compressImageFile(file, maxW = 640) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const scale = Math.min(1, maxW / img.width);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.72));
        };
        img.onerror = () => resolve(ev.target.result);
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function formatAudioTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function buildAudioPlayerHtml(src, uid) {
    const seedStr = String(uid || "audio");
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) {
      seed = (seed * 31 + seedStr.charCodeAt(i)) % 9973;
    }
    const barsCount = 26;
    let barsHtml = "";
    for (let i = 0; i < barsCount; i++) {
      seed = (seed * 16807) % 2147483647;
      const pct = 24 + (seed % 72);
      barsHtml += `<span class="cap-bar" style="height:${pct}%"></span>`;
    }

    return `
      <div class="custom-audio-player" data-audio-src="${src}">
        <button type="button" class="cap-play-btn" aria-label="Odtwórz">
          <svg viewBox="0 0 24 24"><polygon points="7 5 20 12 7 19 7 5"></polygon></svg>
        </button>
        <div class="cap-body">
          <div class="cap-wave">${barsHtml}</div>
          <div class="cap-meta">
            <span class="cap-cur">0:00</span>
            <span class="cap-dur">--:--</span>
          </div>
        </div>
        <button type="button" class="cap-speed-btn">1x</button>
      </div>
    `;
  }

  function mountAudioPlayers(rootEl) {
    if (!rootEl) return;
    const playSvg = `<svg viewBox="0 0 24 24"><polygon points="7 5 20 12 7 19 7 5"></polygon></svg>`;
    const pauseSvg = `<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"></rect><rect x="14" y="5" width="4" height="14" rx="1"></rect></svg>`;
    const speeds = [1, 1.5, 2];

    rootEl.querySelectorAll(".custom-audio-player").forEach((box) => {
      if (box.dataset.mounted === "1") return;
      box.dataset.mounted = "1";

      const src = box.dataset.audioSrc;
      const audio = new Audio(src);
      audio.preload = "metadata";

      const playBtn = box.querySelector(".cap-play-btn");
      const waveEl = box.querySelector(".cap-wave");
      const bars = Array.from(box.querySelectorAll(".cap-bar"));
      const curEl = box.querySelector(".cap-cur");
      const durEl = box.querySelector(".cap-dur");
      const speedBtn = box.querySelector(".cap-speed-btn");
      let speedIdx = 0;

      function updateProgress() {
        const dur = audio.duration;
        const cur = audio.currentTime || 0;
        curEl.textContent = formatAudioTime(cur);
        if (Number.isFinite(dur) && dur > 0) {
          durEl.textContent = formatAudioTime(dur);
          const ratio = cur / dur;
          const lit = Math.round(ratio * bars.length);
          bars.forEach((b, idx) => b.classList.toggle("played", idx < lit));
        }
      }

      function stopSelf() {
        audio.pause();
        playBtn.innerHTML = playSvg;
      }

      audio.addEventListener("loadedmetadata", () => {
        if (Number.isFinite(audio.duration)) {
          durEl.textContent = formatAudioTime(audio.duration);
        }
      });

      audio.addEventListener("timeupdate", updateProgress);

      audio.addEventListener("ended", () => {
        playBtn.innerHTML = playSvg;
        audio.currentTime = 0;
        bars.forEach((b) => b.classList.remove("played"));
        curEl.textContent = "0:00";
        if (activeAudioEl === audio) {
          activeAudioEl = null;
          activeAudioStopFn = null;
        }
      });

      playBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        triggerHaptic(10);
        if (audio.paused) {
          if (activeAudioEl && activeAudioEl !== audio && activeAudioStopFn) {
            activeAudioStopFn();
          }
          audio.play().catch(() => {});
          playBtn.innerHTML = pauseSvg;
          activeAudioEl = audio;
          activeAudioStopFn = stopSelf;
        } else {
          stopSelf();
          if (activeAudioEl === audio) {
            activeAudioEl = null;
            activeAudioStopFn = null;
          }
        }
      });

      function seekFromPointer(clientX) {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
        const rect = waveEl.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        audio.currentTime = ratio * audio.duration;
        updateProgress();
      }

      waveEl.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        seekFromPointer(e.clientX);
      });

      speedBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        speedIdx = (speedIdx + 1) % speeds.length;
        const nextSpeed = speeds[speedIdx];
        audio.playbackRate = nextSpeed;
        speedBtn.textContent = `${nextSpeed}x`;
      });
    });
  }

  function animateCounter(el, target) {
    const duration = appSettings.reducedMotion ? 0 : 750;
    const goal = Number(target) || 0;
    if (duration === 0) {
      el.textContent = goal;
      return;
    }
    const start = performance.now();
    function frame(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(goal * eased);
      if (p < 1) requestAnimationFrame(frame);
      else el.textContent = goal;
    }
    requestAnimationFrame(frame);
  }

  function animateProfileStats() {
    if (!currentUser) return;
    const rec = usersDB[sanitizeKey(currentUser.username)] || currentUser;
    animateCounter(document.getElementById("pstat-elo"), getUserElo(rec));
    animateCounter(document.getElementById("pstat-reports"), rec.reports || 0);
    animateCounter(document.getElementById("pstat-missions"), rec.missions || 0);
    animateCounter(document.getElementById("pstat-confirms"), rec.confirms || 0);
  }

  function switchTab(screenId) {
    document.querySelectorAll(".view-screen").forEach((s) => s.classList.toggle("active", s.id === screenId));
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.target === screenId));
    if (screenId === "screen-map") {
      setTimeout(() => polandMap.invalidateSize(), 120);
    }
    if (screenId === "screen-profile" && currentUser) {
      animateProfileStats();
    }
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(8);
      if (isPickingPin && btn.dataset.target !== "screen-map") {
        cancelPinPicking();
      }
      switchTab(btn.dataset.target);
    });
  });

  document.getElementById("home-goto-ranking-btn").addEventListener("click", () => switchTab("screen-ranking"));
  document.getElementById("home-goto-challenges-btn").addEventListener("click", () => switchTab("screen-challenges"));

  document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const target = document.getElementById(btn.dataset.openModal);
      if (target) target.classList.add("open");
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.closeModal);
      if (target) target.classList.remove("open");
    });
  });

  ["help-modal", "privacy-modal", "spot-details-modal", "public-profile-modal"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("click", (e) => {
        if (e.target === el) el.classList.remove("open");
      });
    }
  });

  const pwaInstallBtn = document.getElementById("pwa-install-btn");
  let deferredInstallPrompt = null;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (pwaInstallBtn) pwaInstallBtn.style.display = "inline-flex";
  });

  if (pwaInstallBtn) {
    pwaInstallBtn.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      pwaInstallBtn.style.display = "none";
    });
  }

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.protocol === "http:")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  const polandMap = L.map("poland-map", {
    center: [userLocation.lat, userLocation.lng],
    zoom: 15,
    maxZoom: 20,
    zoomControl: false
  });

  const mapLayers = {
    street: L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      { maxNativeZoom: 19, maxZoom: 20, detectRetina: true, attribution: "&copy; Esri" }
    ),
    satelliteBase: L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { maxNativeZoom: 19, maxZoom: 20, detectRetina: true, attribution: "&copy; Esri" }
    ),
    satelliteLabels: L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      { maxNativeZoom: 19, maxZoom: 20, detectRetina: true }
    )
  };

  function applyMapStyle(styleName) {
    const mapEl = document.getElementById("poland-map");
    mapEl.classList.remove("map-style-dark", "map-style-classic", "map-style-satellite");
    mapEl.classList.add(`map-style-${styleName}`);

    if (polandMap.hasLayer(mapLayers.street)) polandMap.removeLayer(mapLayers.street);
    if (polandMap.hasLayer(mapLayers.satelliteBase)) polandMap.removeLayer(mapLayers.satelliteBase);
    if (polandMap.hasLayer(mapLayers.satelliteLabels)) polandMap.removeLayer(mapLayers.satelliteLabels);

    if (styleName === "satellite") {
      mapLayers.satelliteBase.addTo(polandMap);
      mapLayers.satelliteLabels.addTo(polandMap);
    } else {
      mapLayers.street.addTo(polandMap);
    }
  }

  function applyLiveGpsTracking() {
    if (gpsWatchId !== null && "geolocation" in navigator) {
      navigator.geolocation.clearWatch(gpsWatchId);
      gpsWatchId = null;
    }
    if (!appSettings.liveGps || !("geolocation" in navigator)) return;

    gpsWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        renderUserPin();
        if (isPickingPin) updatePickingPanel();
        if (confirmModal.classList.contains("open")) updateConfirmUI();
        if (window.JCBounty && document.getElementById("bounty-confirm-modal").classList.contains("open")) {
          window.JCBounty.updateBountyConfirmDistance();
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  }

  function applyAllSettings() {
    applyMapStyle(appSettings.mapStyle || "dark");
    document.body.classList.toggle("reduced-motion", Boolean(appSettings.reducedMotion));
    renderUserPin();
    applyLiveGpsTracking();
  }

  let markersById = {};
  let userPinMarker = null;
  let userRadiusCircle = null;

  let isPickingPin = false;
  let draftPinCoords = null;
  let draftPinMarker = null;

  const pickingPanel = document.getElementById("picking-panel");
  const pickingDistBadge = document.getElementById("picking-dist-badge");
  const pickingCoordsText = document.getElementById("picking-coords-text");
  const confirmPinBtn = document.getElementById("confirm-pin-btn");
  const mapFabGroup = document.getElementById("map-fab-group");

  function ensureNearbyDemoSpot(lat, lng) {
    if (localSpotAdded || fbEnabled()) return;
    localSpotAdded = true;
    const existsClose = spots.some(
      (s) => s.status === "verified" && getDistanceMeters(lat, lng, s.lat, s.lng) <= 200
    );
    if (!existsClose) {
      saveSpotRecord({
        id: 8888,
        city: "Twoja okolica — Punkt pod obserwacją",
        lat: Number((lat + 0.00075).toFixed(5)),
        lng: Number((lng + 0.00075).toFixed(5)),
        createdAtTs: Date.now() - 4 * 60 * 1000,
        lastSeen: "4 min temu",
        status: "verified",
        reporter: "Mati_PZN",
        missionsCount: 1,
        confirmations: 3,
        confirmationsLog: [
          { user: "Mati_PZN", time: "4 min temu", photo: makeMockPhoto("TWOJA OKOLICA 1", "#22c55e") }
        ],
        desc: "Widziani blisko Twojej pozycji.",
        photos: [
          makeMockPhoto("TWOJA OKOLICA 1", "#22c55e"),
          makeMockPhoto("TWOJA OKOLICA 2", "#3b82f6")
        ]
      });
    }
  }

  function renderUserPin() {
    if (userPinMarker) polandMap.removeLayer(userPinMarker);
    if (userRadiusCircle) {
      polandMap.removeLayer(userRadiusCircle);
      userRadiusCircle = null;
    }

    if (appSettings.showRadius) {
      userRadiusCircle = L.circle([userLocation.lat, userLocation.lng], {
        radius: 200,
        color: "#3b82f6",
        weight: 1.5,
        fillColor: "#3b82f6",
        fillOpacity: 0.08,
        dashArray: "5, 6"
      }).addTo(polandMap);
    }

    let innerHtml = "TY";
    if (currentUser) {
      if (currentUser.avatar) {
        innerHtml = `<img src="${currentUser.avatar}" alt="${currentUser.username}" />`;
      } else {
        innerHtml = currentUser.username.charAt(0).toUpperCase();
      }
    }

    const icon = L.divIcon({
      className: "",
      html: `<div class="user-avatar-pin">${innerHtml}</div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      popupAnchor: [0, -22]
    });

    userPinMarker = L.marker([userLocation.lat, userLocation.lng], {
      icon,
      zIndexOffset: 900
    }).addTo(polandMap);

    userPinMarker.bindPopup(`
      <div class="popup-box">
        <strong style="color:#60a5fa;">${currentUser ? currentUser.username : "Twoja pozycja GPS"}</strong>
      </div>
    `);
  }

  document.getElementById("center-gps-btn").addEventListener("click", () => {
    triggerHaptic(10);
    polandMap.flyTo([userLocation.lat, userLocation.lng], 17, { duration: 0.7 });
  });

  window.addEventListener("jc:location-ready", (e) => {
    if (!e.detail) return;
    userLocation = { lat: e.detail.lat, lng: e.detail.lng };
    ensureNearbyDemoSpot(userLocation.lat, userLocation.lng);
    renderUserPin();
    renderAllUI();
  });

  window.addEventListener("jc:globe-complete", (e) => {
    if (e.detail) {
      userLocation = { lat: e.detail.lat, lng: e.detail.lng };
    }
    setTimeout(() => {
      polandMap.invalidateSize();
      renderUserPin();
      renderAllUI();
      polandMap.setView([userLocation.lat, userLocation.lng], 16, { animate: true });
    }, 90);
  });

  function updatePickingPanel() {
    if (!draftPinCoords) {
      pickingDistBadge.className = "tag tag-amber";
      pickingDistBadge.textContent = "Dotknij mapę";
      pickingCoordsText.textContent = "--";
      confirmPinBtn.disabled = true;
      return;
    }

    const dist = getDistanceMeters(userLocation.lat, userLocation.lng, draftPinCoords.lat, draftPinCoords.lng);
    const inRange = dist <= 200;
    pickingDistBadge.className = `tag ${inRange ? "tag-green" : "tag-red"}`;
    pickingDistBadge.textContent = inRange ? `${dist} m` : `${formatDist(dist)} (>200 m)`;
    pickingCoordsText.textContent = `${draftPinCoords.lat.toFixed(5)} N, ${draftPinCoords.lng.toFixed(5)} E`;
    confirmPinBtn.disabled = !inRange;
  }

  function startPinPicking() {
    if (!requireLogin("zgłosić punkt")) return;
    switchTab("screen-map");
    isPickingPin = true;
    draftPinCoords = null;
    if (draftPinMarker) {
      polandMap.removeLayer(draftPinMarker);
      draftPinMarker = null;
    }
    document.getElementById("poland-map").classList.add("picking-mode");
    mapFabGroup.style.display = "none";
    pickingPanel.classList.add("open");
    updatePickingPanel();
    polandMap.flyTo([userLocation.lat, userLocation.lng], 17, { duration: 0.65 });
  }

  function cancelPinPicking() {
    isPickingPin = false;
    draftPinCoords = null;
    if (draftPinMarker) {
      polandMap.removeLayer(draftPinMarker);
      draftPinMarker = null;
    }
    document.getElementById("poland-map").classList.remove("picking-mode");
    pickingPanel.classList.remove("open");
    mapFabGroup.style.display = "flex";
  }

  polandMap.on("click", (e) => {
    if (!isPickingPin) return;
    triggerHaptic(10);
    draftPinCoords = {
      lat: Number(e.latlng.lat.toFixed(5)),
      lng: Number(e.latlng.lng.toFixed(5))
    };
    if (draftPinMarker) polandMap.removeLayer(draftPinMarker);
    const pinIcon = L.divIcon({
      className: "",
      html: `<div class="custom-pin draft-pin"></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
    draftPinMarker = L.marker([draftPinCoords.lat, draftPinCoords.lng], { icon: pinIcon }).addTo(polandMap);
    updatePickingPanel();
  });

  document.getElementById("cancel-pick-btn").addEventListener("click", cancelPinPicking);

  confirmPinBtn.addEventListener("click", () => {
    if (!draftPinCoords) return;
    const confirmedCoords = { ...draftPinCoords };
    cancelPinPicking();
    openReportWizard(confirmedCoords);
  });

  const gmapsModal = document.getElementById("gmaps-modal");
  let gmapsTarget = null;

  window.askGoogleMapsNavigation = function (spotId) {
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;
    gmapsTarget = spot;
    document.getElementById("gmaps-modal-text").innerHTML =
      `Otworzyć trasę w Google Maps do <strong>${spot.city}</strong> (${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)})?`;
    gmapsModal.classList.add("open");
  };

  document.getElementById("gmaps-cancel-btn").addEventListener("click", () => {
    gmapsModal.classList.remove("open");
  });

  document.getElementById("gmaps-confirm-btn").addEventListener("click", () => {
    if (!gmapsTarget) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${gmapsTarget.lat},${gmapsTarget.lng}`;
    window.open(url, "_blank", "noopener,noreferrer");
    gmapsModal.classList.remove("open");
  });

  const publicProfileModal = document.getElementById("public-profile-modal");

  window.openPublicProfile = function (username) {
    if (!username) return;
    const key = sanitizeKey(username);
    const user =
      usersDB[key] ||
      Object.values(usersDB).find((u) => sanitizeKey(u.username) === key);

    if (!user) {
      showToast("Nie znaleziono profilu tego gracza");
      return;
    }

    if (currentUser && sanitizeKey(currentUser.username) === sanitizeKey(user.username)) {
      publicProfileModal.classList.remove("open");
      spotDetailsModal.classList.remove("open");
      switchTab("screen-profile");
      return;
    }

    const eloVal = getUserElo(user);
    const rankInfo = getRankInfo(eloVal);

    document.getElementById("pp-username").textContent = user.username;
    document.getElementById("pp-role-tag").textContent = user.role === "admin" ? "ADMIN" : "ŁOWCA";

    const cityWrap = document.getElementById("pp-city-wrap");
    if (user.showCity === false) {
      cityWrap.style.display = "none";
    } else {
      cityWrap.style.display = "inline-flex";
      document.getElementById("pp-city").textContent = user.homeCity || "Polska";
    }

    const avImg = document.getElementById("pp-avatar-img");
    const avLetter = document.getElementById("pp-avatar-letter");
    if (user.avatar) {
      avImg.src = user.avatar;
      avImg.style.display = "block";
      avLetter.style.display = "none";
    } else {
      avImg.style.display = "none";
      avLetter.style.display = "block";
      avLetter.textContent = user.username.charAt(0).toUpperCase();
    }

    const rankBadgeEl = document.getElementById("pp-rank-badge");
    rankBadgeEl.className = `rank-badge-wrap ${rankInfo.current.cls}`;
    rankBadgeEl.innerHTML = `<div class="rank-icon-box">${rankInfo.current.icon}</div><span>${rankInfo.current.name}</span>`;
    document.getElementById("pp-rank-progress-text").textContent = rankInfo.progressText;
    document.getElementById("pp-rank-bar").style.width = `${rankInfo.pct}%`;
    document.getElementById("pp-bio").textContent = user.bio || "Brak bio.";

    publicProfileModal.classList.add("open");
    animateCounter(document.getElementById("pp-elo"), eloVal);
    animateCounter(document.getElementById("pp-reports"), user.reports || 0);
    animateCounter(document.getElementById("pp-missions"), user.missions || 0);
    animateCounter(document.getElementById("pp-confirms"), user.confirms || 0);
  };

  document.getElementById("pp-close-btn").addEventListener("click", () => {
    publicProfileModal.classList.remove("open");
  });

  const spotDetailsModal = document.getElementById("spot-details-modal");

  function renderSpotDetailsModal(spotId) {
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;
    currentDetailSpotId = spotId;

    const dist = getDistanceMeters(userLocation.lat, userLocation.lng, spot.lat, spot.lng);
    const challengeCount = challenges.filter(
      (c) => c.spotId === spot.id || c.spotCity === spot.city
    ).length;
    const missionsTotal = Math.max(spot.missionsCount || 0, challengeCount);
    const photos = spot.photos || [];
    const logs = Array.isArray(spot.confirmationsLog) ? spot.confirmationsLog : [];

    document.getElementById("sd-title").textContent = spot.city;
    document.getElementById("sd-meta").innerHTML =
      `Zgłosił: <span class="user-link" onclick="openPublicProfile('${escapeAttr(spot.reporter)}')">${spot.reporter}</span> • Ostatnio: ${spot.lastSeen} • ${spot.lat.toFixed(4)} N, ${spot.lng.toFixed(4)} E`;
    document.getElementById("sd-stat-missions").textContent = missionsTotal;
    document.getElementById("sd-stat-confirms").textContent = spot.confirmations || 0;
    document.getElementById("sd-stat-dist").textContent = formatDist(dist);
    document.getElementById("sd-desc").textContent = spot.desc || "Brak dodatkowego opisu.";

    document.getElementById("sd-photos-count").textContent = photos.length;
    document.getElementById("sd-gallery").innerHTML = photos.length
      ? photos.map((p) => `<img src="${mediaToUrl(p)}" alt="Zdjęcie punktu" />`).join("")
      : `<div style="font-size:0.78rem;color:var(--muted);">Brak zdjęć.</div>`;

    document.getElementById("sd-confirmations-list").innerHTML = logs.length
      ? logs
          .map(
            (entry) => `
          <div class="sd-confirm-row">
            ${entry.photo ? `<img class="sd-confirm-thumb" src="${mediaToUrl(entry.photo)}" alt="Dowód" />` : ""}
            <div style="flex:1;min-width:0;">
              <div style="font-size:0.82rem;font-weight:700;">
                <span class="user-link" onclick="openPublicProfile('${escapeAttr(entry.user)}')">${entry.user}</span>
              </div>
              <div style="font-size:0.73rem;color:var(--muted);">Potwierdzono obecność • ${entry.time}</div>
            </div>
            <span class="tag tag-green">OK</span>
          </div>
        `
          )
          .join("")
      : `<div style="font-size:0.78rem;color:var(--muted);padding:6px 0;">Brak szczegółowej historii potwierdzeń dla tego punktu.</div>`;
  }

  window.openSpotDetails = function (spotId) {
    renderSpotDetailsModal(spotId);
    spotDetailsModal.classList.add("open");
  };

  document.getElementById("sd-close-btn").addEventListener("click", () => {
    spotDetailsModal.classList.remove("open");
  });

  document.getElementById("sd-nav-btn").addEventListener("click", () => {
    if (!currentDetailSpotId) return;
    spotDetailsModal.classList.remove("open");
    window.askGoogleMapsNavigation(currentDetailSpotId);
  });

  document.getElementById("sd-confirm-btn").addEventListener("click", () => {
    if (!currentDetailSpotId) return;
    spotDetailsModal.classList.remove("open");
    window.openConfirmModal(currentDetailSpotId);
  });

  document.getElementById("sd-bounty-btn").addEventListener("click", () => {
    if (!currentDetailSpotId) return;
    spotDetailsModal.classList.remove("open");
    window.JCBounty.openBountyFlow(currentDetailSpotId);
  });

  document.querySelectorAll(".sort-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      listSortMode = btn.dataset.sort;
      document.querySelectorAll(".sort-btn").forEach((b) => b.classList.toggle("active", b === btn));
      renderAllUI();
    });
  });

  document.getElementById("home-load-more-btn").addEventListener("click", () => {
    homeVisibleLimit += 10;
    renderAllUI();
  });

  function getRankedPlayers() {
    return Object.values(usersDB)
      .filter((u) => u.showInRanking !== false)
      .sort((a, b) => getUserElo(b) - getUserElo(a));
  }

  function renderHomeWidgets(sortedByNearest, votingChallenges) {
    const nearestEl = document.getElementById("home-nearest-widget");
    const nearestBadge = document.getElementById("home-nearest-badge");
    const nearest = sortedByNearest[0];

    if (nearest) {
      const dist = getDistanceMeters(userLocation.lat, userLocation.lng, nearest.lat, nearest.lng);
      const inRange = dist <= 200;
      nearestBadge.className = `tag ${inRange ? "tag-green" : "tag-blue"}`;
      nearestBadge.textContent = formatDist(dist);
      nearestEl.innerHTML = `
        <div style="font-size:0.86rem;font-weight:700;margin-bottom:4px;">${nearest.city}</div>
        <div style="font-size:0.75rem;color:var(--muted);margin-bottom:10px;">Ostatnio: ${nearest.lastSeen} • Zleceń: ${nearest.missionsCount || 0}</div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-ghost btn-xs" style="flex:1;" onclick="openSpotDetails(${nearest.id})">Szczegóły</button>
          <button class="btn btn-amber btn-xs" style="flex:1;" onclick="window.JCBounty.openBountyFlow(${nearest.id})">Zlecenie</button>
        </div>
      `;
    } else {
      nearestBadge.textContent = "--";
      nearestEl.innerHTML = `<div style="font-size:0.78rem;color:var(--muted);">Brak aktywnych punktów.</div>`;
    }

    const topPlayers = getRankedPlayers().slice(0, 3);

    document.getElementById("home-top-ranking").innerHTML = topPlayers
      .map(
        (u, i) => `
        <div class="mini-rank-row clickable-profile" onclick="openPublicProfile('${escapeAttr(u.username)}')">
          <div class="mini-rank-left">
            <span class="mini-rank-pos">#${i + 1}</span>
            <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${u.username}</span>
          </div>
          <span class="mini-rank-elo">${getUserElo(u)} ELO</span>
        </div>
      `
      )
      .join("");

    const chPreviewEl = document.getElementById("home-challenges-preview");
    if (votingChallenges.length === 0) {
      chPreviewEl.innerHTML = `<div style="font-size:0.78rem;color:var(--muted);">Brak wyzwań w głosowaniu.</div>`;
    } else {
      chPreviewEl.innerHTML = votingChallenges
        .slice(0, 2)
        .map((ch) => {
          const total = (ch.yesCount || 0) + (ch.noCount || 0);
          return `
            <div class="mini-challenge-item" onclick="window.JCApp.switchTab('screen-challenges')">
              <div style="min-width:0;">
                <div style="font-size:0.82rem;font-weight:700;">Anonimowy Łowca ${ch.anonCode} • Zadanie #${ch.taskNumber}</div>
                <div style="font-size:0.73rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ch.spotCity}</div>
              </div>
              <span class="tag tag-amber">${total} gł.</span>
            </div>
          `;
        })
        .join("");
    }
  }

  function renderAllUI() {
    const verifiedSpots = spots.filter((s) => s.status === "verified");
    const pendingSpots = spots.filter((s) => s.status === "pending");
    const votingChallenges = challenges.filter((c) => c.status === "voting");

    Object.values(markersById).forEach((m) => polandMap.removeLayer(m));
    markersById = {};

    verifiedSpots.forEach((spot) => {
      const dist = getDistanceMeters(userLocation.lat, userLocation.lng, spot.lat, spot.lng);
      const inRange = dist <= 200;
      const icon = L.divIcon({
        className: "",
        html: `<div class="custom-pin verified"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
        popupAnchor: [0, -12]
      });
      const marker = L.marker([spot.lat, spot.lng], { icon }).addTo(polandMap);

      const spotPhotos = spot.photos || [];
      const photosHtml = spotPhotos
        .slice(0, 2)
        .map((src) => `<img class="popup-img" src="${mediaToUrl(src)}" alt="Zdjęcie" />`)
        .join("");

      const popupHtml = `
        <div class="popup-box">
          <strong style="font-size:0.92rem;display:block;margin-bottom:4px;">${spot.city}</strong>
          <div class="popup-gallery ${spotPhotos.length < 2 ? "single" : ""}">${photosHtml}</div>
          <div class="popup-meta">
            <strong>Ostatnio:</strong> <span style="color:#60a5fa;">${spot.lastSeen}</span><br/>
            <strong>Dystans:</strong> <span style="color:${inRange ? "#4ade80" : "#f8fafc"};font-weight:700;">${formatDist(dist)}</span><br/>
            <strong>Zlecenia:</strong> ${spot.missionsCount || 0} • <strong>Potwierdzenia:</strong> ${spot.confirmations}<br/>
            <strong>Zgłosił:</strong> <span class="user-link" onclick="openPublicProfile('${escapeAttr(spot.reporter)}')">${spot.reporter}</span><br/>
            ${spot.desc}
          </div>
          <div class="popup-btn-grid">
            <button class="btn btn-green btn-xs" onclick="openConfirmModal(${spot.id})">Potwierdź</button>
            <button class="btn btn-ghost btn-xs" onclick="askGoogleMapsNavigation(${spot.id})">Nawiguj</button>
          </div>
          <button class="btn btn-amber btn-full btn-sm" onclick="window.JCBounty.openBountyFlow(${spot.id})">
            Przyjmij zlecenie
          </button>
        </div>
      `;
      marker.bindPopup(popupHtml);
      markersById[spot.id] = marker;
    });

    document.getElementById("map-status-chip").textContent = `Na mapie: ${verifiedSpots.length}`;
    document.getElementById("stat-verified-count").textContent = verifiedSpots.length;
    document.getElementById("stat-challenges-count").textContent = votingChallenges.length;

    const chBadge = document.getElementById("challenges-nav-badge");
    if (votingChallenges.length > 0) {
      chBadge.textContent = votingChallenges.length;
      chBadge.classList.add("show");
    } else {
      chBadge.classList.remove("show");
    }

    if (verifiedSpots.length > 0) {
      const minDist = Math.min(
        ...verifiedSpots.map((s) => getDistanceMeters(userLocation.lat, userLocation.lng, s.lat, s.lng))
      );
      document.getElementById("stat-nearest-dist").textContent = formatDist(minDist);
    } else {
      document.getElementById("stat-nearest-dist").textContent = "--";
    }

    const buildSpotCard = (spot) => {
      const dist = getDistanceMeters(userLocation.lat, userLocation.lng, spot.lat, spot.lng);
      const inRange = dist <= 200;
      const thumbs = (spot.photos || []).map((p) => `<img src="${mediaToUrl(p)}" alt="Zdjęcie" />`).join("");
      return `
        <div class="spot-card clickable-spot" onclick="openSpotDetails(${spot.id})">
          <div class="spot-top">
            <div>
              <div class="spot-name">${spot.city}</div>
              <div style="font-size:0.75rem;color:var(--muted);margin-top:2px;">
                <span class="user-link" onclick="event.stopPropagation();openPublicProfile('${escapeAttr(spot.reporter)}')">${spot.reporter}</span> • ${spot.lastSeen}
              </div>
            </div>
            <span class="tag ${inRange ? "tag-green" : "tag-blue"}">${formatDist(dist)}</span>
          </div>
          <div style="font-size:0.83rem;color:#d4d4d8;line-height:1.45;">${spot.desc}</div>
          <div class="spot-photos-row">${thumbs}</div>
          <div class="spot-footer">
            <span>Zlecenia: <strong style="color:var(--text);">${spot.missionsCount || 0}</strong> • Potw.: <strong style="color:var(--text);">${spot.confirmations}</strong></span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;" onclick="event.stopPropagation()">
              <button class="btn btn-ghost btn-xs" onclick="askGoogleMapsNavigation(${spot.id})">Nawiguj</button>
              <button class="btn btn-green btn-xs" onclick="openConfirmModal(${spot.id})">Potwierdź</button>
              <button class="btn btn-amber btn-xs" onclick="window.JCBounty.openBountyFlow(${spot.id})">Zlecenie</button>
            </div>
          </div>
        </div>
      `;
    };

    const sortedByNewest = [...verifiedSpots].sort((a, b) => (b.createdAtTs || b.id) - (a.createdAtTs || a.id));
    const sortedByNearest = [...verifiedSpots].sort(
      (a, b) =>
        getDistanceMeters(userLocation.lat, userLocation.lng, a.lat, a.lng) -
        getDistanceMeters(userLocation.lat, userLocation.lng, b.lat, b.lng)
    );

    renderHomeWidgets(sortedByNearest, votingChallenges);

    const listSpots = listSortMode === "newest" ? sortedByNewest : sortedByNearest;
    document.getElementById("spots-list-container").innerHTML = listSpots.length
      ? listSpots.map(buildSpotCard).join("")
      : `<div class="stat-box" style="text-align:center;color:var(--muted);">Brak punktów.</div>`;

    const homeSlice = sortedByNewest.slice(0, homeVisibleLimit);
    document.getElementById("home-feed-count").textContent = `${homeSlice.length} / ${sortedByNewest.length}`;
    document.getElementById("home-recent-feed").innerHTML = homeSlice.length
      ? homeSlice.map(buildSpotCard).join("")
      : `<div class="stat-box" style="text-align:center;color:var(--muted);">Brak punktów.</div>`;

    const loadMoreWrap = document.getElementById("home-load-more-wrap");
    if (sortedByNewest.length > homeVisibleLimit) {
      const remaining = Math.min(10, sortedByNewest.length - homeVisibleLimit);
      document.getElementById("home-load-more-btn").textContent = `Więcej (+${remaining})`;
      loadMoreWrap.style.display = "flex";
    } else {
      loadMoreWrap.style.display = "none";
    }

    if (spotDetailsModal.classList.contains("open") && currentDetailSpotId) {
      renderSpotDetailsModal(currentDetailSpotId);
    }

    renderChallengesUI();
    renderRankingUI();
    renderProfileAndAdmin(pendingSpots);
  }

  function renderRankingUI() {
    const players = getRankedPlayers();
    document.getElementById("ranking-total-players").textContent = `${players.length} graczy`;

    const podiumEl = document.getElementById("ranking-podium");
    const listEl = document.getElementById("ranking-list-container");

    const buildAvatarHtml = (u, cls) => {
      if (u.avatar) return `<div class="${cls}"><img src="${u.avatar}" alt="${u.username}" /></div>`;
      return `<div class="${cls}">${u.username.charAt(0).toUpperCase()}</div>`;
    };

    const podiumOrder = [
      { idx: 1, place: 2 },
      { idx: 0, place: 1 },
      { idx: 2, place: 3 }
    ];

    podiumEl.innerHTML = podiumOrder
      .map(({ idx, place }) => {
        const u = players[idx];
        if (!u) return `<div></div>`;
        const elo = getUserElo(u);
        const rank = getRankInfo(elo).current;
        return `
          <div class="podium-card place-${place} clickable-profile" onclick="openPublicProfile('${escapeAttr(u.username)}')">
            <div class="podium-pos">#${place}</div>
            ${buildAvatarHtml(u, "podium-avatar")}
            <div class="podium-name">${u.username}</div>
            <div class="podium-elo">${elo} ELO</div>
            <div style="font-size:0.64rem;color:var(--muted);">${rank.name}</div>
          </div>
        `;
      })
      .join("");

    const myKey = currentUser ? sanitizeKey(currentUser.username) : "";
    listEl.innerHTML = players
      .map((u, idx) => {
        const elo = getUserElo(u);
        const rank = getRankInfo(elo).current;
        const isMe = sanitizeKey(u.username) === myKey;
        const cityStr = u.showCity === false ? "" : `<span>• ${u.homeCity || "Polska"}</span>`;
        return `
          <div class="ranking-row clickable-profile ${isMe ? "is-me" : ""}" onclick="openPublicProfile('${escapeAttr(u.username)}')">
            <div class="ranking-pos">#${idx + 1}</div>
            ${buildAvatarHtml(u, "ranking-avatar")}
            <div class="ranking-info">
              <div class="ranking-name">
                <span>${u.username}</span>
                ${isMe ? `<span class="tag tag-blue">TY</span>` : ""}
              </div>
              <div class="ranking-meta">
                <span class="${rank.cls}" style="font-weight:600;">${rank.name}</span>
                ${cityStr}
                <span>• Zadania: ${u.missions || 0}</span>
              </div>
            </div>
            <div class="ranking-elo-col">
              <div class="ranking-elo-val">${elo}</div>
              <div class="ranking-elo-lbl">ELO</div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  const votingLock = new Set();

  function renderChallengesUI() {
    const container = document.getElementById("challenges-list-container");
    if (challenges.length === 0) {
      container.innerHTML = `<div class="stat-box" style="text-align:center;color:var(--muted);">Brak wyzwań.</div>`;
      return;
    }

    container.innerHTML = challenges
      .map((ch) => {
        const total = (ch.yesCount || 0) + (ch.noCount || 0);
        const pct = total > 0 ? Math.round(((ch.yesCount || 0) / total) * 100) : 0;
        const reward = ch.rewardElo || 150;
        const userKey = currentUser ? sanitizeKey(currentUser.username) : null;
        const myVote = userKey && ch.voters ? ch.voters[userKey] : null;
        const isAdmin = currentUser && currentUser.role === "admin";

        let statusTag = `<span class="tag tag-amber">+${reward} ELO</span>`;
        if (ch.status === "approved") statusTag = `<span class="tag tag-green">Zaliczone</span>`;
        if (ch.status === "rejected") statusTag = `<span class="tag tag-red">Odrzucone</span>`;

        let mediaHtml = "";
        if (ch.video) mediaHtml += `<video controls playsinline src="${mediaToUrl(ch.video)}"></video>`;
        if (ch.audio) mediaHtml += buildAudioPlayerHtml(mediaToUrl(ch.audio), `ch-${ch.id}`);
        if (ch.photo) mediaHtml += `<img src="${mediaToUrl(ch.photo)}" alt="Dowód" />`;

        const yesCls = myVote === "yes" ? "voted-yes" : myVote === "no" ? "btn-ghost vote-dimmed" : "btn-ghost";
        const noCls = myVote === "no" ? "voted-no" : myVote === "yes" ? "btn-ghost vote-dimmed" : "btn-ghost";

        const votingControls =
          ch.status === "voting"
            ? `
          <div class="vote-controls-row" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">
            <button type="button" class="btn vote-btn vote-yes ${yesCls} btn-sm" onclick="voteChallenge(${ch.id}, 'yes', this)" ${myVote ? "disabled" : ""}>
              <span class="vote-btn-bg"></span>
              <span class="vote-btn-text">Tak (${ch.yesCount || 0})</span>
            </button>
            <button type="button" class="btn vote-btn vote-no ${noCls} btn-sm" onclick="voteChallenge(${ch.id}, 'no', this)" ${myVote ? "disabled" : ""}>
              <span class="vote-btn-bg"></span>
              <span class="vote-btn-text">Nie (${ch.noCount || 0})</span>
            </button>
          </div>
        `
            : "";

        const adminControls =
          ch.status === "voting" && isAdmin
            ? `
          <div style="display:flex;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border);">
            <button class="btn btn-green btn-xs" style="flex:1;" onclick="adminApproveChallenge(${ch.id})">Zatwierdź (+${reward})</button>
            <button class="btn btn-danger btn-xs" style="flex:1;" onclick="adminRejectChallenge(${ch.id})">Odrzuć</button>
          </div>
        `
            : "";

        return `
          <div class="challenge-card" data-challenge-id="${ch.id}">
            <div class="spot-top">
              <div>
                <div class="spot-name">Anonimowy Łowca ${ch.anonCode}</div>
                <div style="font-size:0.75rem;color:var(--muted);margin-top:2px;">${ch.spotCity} • ${ch.createdAt}</div>
              </div>
              ${statusTag}
            </div>

            <div class="challenge-task-box">
              <div style="font-size:0.7rem;font-weight:700;color:#60a5fa;text-transform:uppercase;margin-bottom:4px;">Zadanie #${ch.taskNumber}</div>
              ${ch.taskText}
            </div>

            <div class="challenge-media-wrap">${mediaHtml}</div>

            <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:#a1a1aa;margin-top:6px;">
              <span>Głosów: <strong class="ch-total-val" style="color:var(--text);">${total}</strong></span>
              <span>Tak: <strong class="ch-pct-val" style="color:${pct >= 70 ? "#4ade80" : "var(--text)"};">${pct}%</strong></span>
            </div>
            <div class="vote-bar-bg">
              <div class="vote-bar-fill" style="width:${pct}%"></div>
            </div>

            ${votingControls}
            ${adminControls}
          </div>
        `;
      })
      .join("");

    mountAudioPlayers(container);
  }

  async function awardChallengeAuthor(ch) {
    const reward = ch.rewardElo || 150;
    const key = sanitizeKey(ch.authorUsername);
    if (usersDB[key]) {
      setUserElo(usersDB[key], getUserElo(usersDB[key]) + reward);
      usersDB[key].missions = (usersDB[key].missions || 0) + 1;
      await saveUserRecord(key, usersDB[key]);
      if (currentUser && sanitizeKey(currentUser.username) === key) {
        currentUser = { ...usersDB[key] };
        await persistSession();
      }
    }
  }

  window.voteChallenge = async function (challengeId, choice, btnEl) {
    if (!requireLogin("głosować")) return;
    if (votingLock.has(challengeId)) return;

    const ch = challenges.find((c) => c.id === challengeId);
    if (!ch || ch.status !== "voting") return;
    const key = sanitizeKey(currentUser.username);
    if (!ch.voters) ch.voters = {};
    if (ch.voters[key]) {
      showToast("Już zagłosowano");
      return;
    }

    votingLock.add(challengeId);
    triggerHaptic(14);

    const nextYes = (ch.yesCount || 0) + (choice === "yes" ? 1 : 0);
    const nextNo = (ch.noCount || 0) + (choice === "no" ? 1 : 0);
    const nextTotal = nextYes + nextNo;
    const nextPct = nextTotal > 0 ? Math.round((nextYes / nextTotal) * 100) : 0;

    if (btnEl) {
      const card = btnEl.closest(".challenge-card");
      const row = btnEl.closest(".vote-controls-row");
      if (row) {
        row.querySelectorAll(".vote-btn").forEach((b) => {
          b.disabled = true;
          if (b !== btnEl) b.classList.add("vote-dimmed");
        });
      }
      const txtEl = btnEl.querySelector(".vote-btn-text");
      if (txtEl) {
        txtEl.textContent = choice === "yes" ? `Tak (${nextYes})` : `Nie (${nextNo})`;
      }
      btnEl.classList.remove("btn-ghost");
      btnEl.classList.add(choice === "yes" ? "animating-yes" : "animating-no");

      if (card) {
        const barFill = card.querySelector(".vote-bar-fill");
        const totalEl = card.querySelector(".ch-total-val");
        const pctEl = card.querySelector(".ch-pct-val");
        if (barFill) barFill.style.width = `${nextPct}%`;
        if (totalEl) totalEl.textContent = String(nextTotal);
        if (pctEl) {
          pctEl.textContent = `${nextPct}%`;
          pctEl.style.color = nextPct >= 70 ? "#4ade80" : "var(--text)";
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 560));
    }

    ch.voters[key] = choice;
    ch.yesCount = nextYes;
    ch.noCount = nextNo;

    const ratio = nextTotal > 0 ? nextYes / nextTotal : 0;

    if (nextTotal > 10 && ratio >= 0.7) {
      const reward = ch.rewardElo || 150;
      ch.status = "approved";
      await saveChallengeRecord(ch);
      await awardChallengeAuthor(ch);
      showToast(`Zaliczone (+${reward} ELO)`);
    } else {
      await saveChallengeRecord(ch);
      showToast("Głos zapisany");
    }

    votingLock.delete(challengeId);
    renderAllUI();
  };

  async function awardChallengeAuthor(ch) {
    const reward = ch.rewardElo || 150;
    const key = sanitizeKey(ch.authorUsername);
    if (usersDB[key]) {
      setUserElo(usersDB[key], getUserElo(usersDB[key]) + reward);
      usersDB[key].missions = (usersDB[key].missions || 0) + 1;
      await saveUserRecord(key, usersDB[key]);
      if (currentUser && sanitizeKey(currentUser.username) === key) {
        currentUser = { ...usersDB[key] };
        await persistSession();
      }
    }
  }

  

  window.adminApproveChallenge = async function (challengeId) {
    if (!currentUser || currentUser.role !== "admin") return;
    const ch = challenges.find((c) => c.id === challengeId);
    if (!ch || ch.status !== "voting") return;
    const reward = ch.rewardElo || 150;
    ch.status = "approved";
    await saveChallengeRecord(ch);
    await awardChallengeAuthor(ch);
    renderAllUI();
    showToast(`Zatwierdzono (+${reward} ELO)`);
  };

  window.adminRejectChallenge = async function (challengeId) {
    if (!currentUser || currentUser.role !== "admin") return;
    const ch = challenges.find((c) => c.id === challengeId);
    if (!ch || ch.status !== "voting") return;
    ch.status = "rejected";
    await saveChallengeRecord(ch);
    renderAllUI();
    showToast("Odrzucono");
  };

  async function applyMissionPenalty(username, penaltyAmount = 150) {
    const key = sanitizeKey(username || (currentUser && currentUser.username));
    if (key && usersDB[key]) {
      const oldRank = getRankInfo(getUserElo(usersDB[key])).current.name;
      setUserElo(usersDB[key], getUserElo(usersDB[key]) - penaltyAmount);
      const newRank = getRankInfo(getUserElo(usersDB[key])).current.name;
      await saveUserRecord(key, usersDB[key]);
      if (currentUser && sanitizeKey(currentUser.username) === key) {
        currentUser = { ...usersDB[key] };
        await persistSession();
      }
      renderAllUI();
      if (oldRank !== newRank) {
        showToast(`Czas minął: -${penaltyAmount} ELO (${newRank})`);
      } else {
        showToast(`Czas minął: -${penaltyAmount} ELO`);
      }
    }
  }

  async function incrementSpotMissions(spotId) {
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;
    spot.missionsCount = (spot.missionsCount || 0) + 1;
    await saveSpotRecord(spot);
    renderAllUI();
  }

  function setupCitySearch(inputEl, resultsEl, onSelect) {
    let debounceTimer = null;
    let activeReqId = 0;

    function renderList(items, loadingText) {
      let html = items
        .map(
          (c, idx) => `
        <div class="city-option" data-idx="${idx}">
          <strong>${c.name}</strong>
          <span>${c.region || "Polska"}</span>
        </div>
      `
        )
        .join("");

      if (loadingText) {
        html += `<div class="city-option" style="color:var(--muted);cursor:default;">${loadingText}</div>`;
      } else if (items.length === 0) {
        html = `<div class="city-option" style="color:var(--muted);cursor:default;">Brak wyników</div>`;
      }

      resultsEl.innerHTML = html;
      resultsEl.querySelectorAll(".city-option[data-idx]").forEach((opt) => {
        opt.addEventListener("click", () => {
          const chosen = items[Number(opt.dataset.idx)];
          if (!chosen) return;
          inputEl.value = chosen.name;
          resultsEl.classList.remove("open");
          onSelect(chosen);
        });
      });
      resultsEl.classList.add("open");
    }

    function getLocalMatches(q) {
      const low = q.toLowerCase();
      return LOCAL_CITIES.filter(
        (c) => c.name.toLowerCase().includes(low) || c.region.toLowerCase().includes(low)
      ).slice(0, 8);
    }

    async function fetchNominatimCities(query, reqId, baseLocal) {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=pl&limit=12&accept-language=pl&q=${encodeURIComponent(query)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("net");
        const data = await res.json();
        if (reqId !== activeReqId) return;

        const seen = new Set();
        const combined = [];

        const pushUnique = (name, region) => {
          if (!name) return;
          const cleanName = name.trim();
          const cleanReg = (region || "Polska").replace(/^województwo\s+/i, "").trim();
          const k = `${cleanName.toLowerCase()}|${cleanReg.toLowerCase()}`;
          if (seen.has(k)) return;
          seen.add(k);
          combined.push({ name: cleanName, region: cleanReg });
        };

        data.forEach((item) => {
          const addr = item.address || {};
          const placeName =
            addr.city ||
            addr.town ||
            addr.village ||
            addr.hamlet ||
            addr.suburb ||
            addr.municipality ||
            item.name;
          const state = addr.state || "";
          const county = addr.county || "";
          const regionStr =
            state && county && !county.toLowerCase().includes(placeName.toLowerCase())
              ? `${county}, ${state}`
              : state || county || "Polska";
          pushUnique(placeName, regionStr);
        });

        baseLocal.forEach((c) => pushUnique(c.name, c.region));
        renderList(combined.slice(0, 10), null);
      } catch {
        if (reqId !== activeReqId) return;
        renderList(baseLocal, null);
      }
    }

    function triggerSearch() {
      const q = (inputEl.value || "").trim();
      const localMatches = getLocalMatches(q);

      if (q.length < 2) {
        renderList(localMatches, null);
        return;
      }

      renderList(localMatches, "Szukanie...");
      clearTimeout(debounceTimer);
      const reqId = ++activeReqId;
      debounceTimer = setTimeout(() => {
        fetchNominatimCities(q, reqId, localMatches);
      }, 320);
    }

    inputEl.addEventListener("focus", triggerSearch);
    inputEl.addEventListener("input", triggerSearch);
    document.addEventListener("click", (e) => {
      if (!inputEl.contains(e.target) && !resultsEl.contains(e.target)) {
        resultsEl.classList.remove("open");
      }
    });
  }

  function evalPasswordStrength(pw) {
    let score = 0;
    if (pw.length >= 6) score += 1;
    if (pw.length >= 10) score += 1;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
    if (/\d/.test(pw)) score += 1;
    if (/[^A-Za-z0-9]/.test(pw)) score += 1;
    return score;
  }

  function updateStrengthMeter(pw, barEl, lblEl) {
    const score = evalPasswordStrength(pw);
    const widths = ["0%", "25%", "45%", "68%", "86%", "100%"];
    const colors = ["transparent", "#ef4444", "#f59e0b", "#eab308", "#22c55e", "#3b82f6"];
    const labels = ["brak", "bardzo słabe", "słabe", "średnie", "dobre", "bardzo silne"];
    barEl.style.width = widths[score];
    barEl.style.backgroundColor = colors[score];
    lblEl.textContent = `Siła hasła: ${labels[score]}`;
  }

  const tabLoginBtn = document.getElementById("tab-login-btn");
  const tabRegisterBtn = document.getElementById("tab-register-btn");
  const loginForm = document.getElementById("login-form");
  const regWizard = document.getElementById("register-wizard");

  tabLoginBtn.addEventListener("click", () => {
    tabLoginBtn.classList.add("active");
    tabRegisterBtn.classList.remove("active");
    loginForm.style.display = "block";
    regWizard.style.display = "none";
  });

  tabRegisterBtn.addEventListener("click", () => {
    tabRegisterBtn.classList.add("active");
    tabLoginBtn.classList.remove("active");
    loginForm.style.display = "none";
    regWizard.style.display = "block";
    updateRegWizardUI();
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const rawId = document.getElementById("login-identifier").value.trim().toLowerCase();
    const pw = document.getElementById("login-password").value.trim();
    if (!rawId || !pw) return;

    let record = usersDB[sanitizeKey(rawId)];
    if (!record) {
      record = Object.values(usersDB).find((u) => (u.email || "").toLowerCase() === rawId);
    }
    if (!record || record.password !== pw) {
      showToast("Błędne dane logowania");
      return;
    }

    currentUser = { ...record };
    await persistSession();
    subscribeUserActiveMission();
    document.getElementById("login-identifier").value = "";
    document.getElementById("login-password").value = "";
    showToast(`Zalogowano: ${record.username}`);
    renderUserPin();
    renderAllUI();
    animateProfileStats();
  });

  let regStep = 1;
  let regSelectedCity = null;
  const regEmail = document.getElementById("reg-email");
  const regUsername = document.getElementById("reg-username");
  const regPassword = document.getElementById("reg-password");
  const regPasswordConfirm = document.getElementById("reg-password-confirm");
  const regAcceptPrivacy = document.getElementById("reg-accept-privacy");
  const regPrevBtn = document.getElementById("reg-prev-btn");
  const regNextBtn = document.getElementById("reg-next-btn");

  function updateRegWizardUI() {
    document.getElementById("reg-step-label").textContent = `Krok ${regStep} z 3`;
    for (let i = 1; i <= 3; i++) {
      document.getElementById(`rstep-${i}`).classList.toggle("active", i === regStep);
      const bar = document.getElementById(`rbar-${i}`);
      bar.classList.toggle("done", i < regStep);
      bar.classList.toggle("current", i === regStep);
    }

    regPrevBtn.style.visibility = regStep === 1 ? "hidden" : "visible";
    regNextBtn.textContent = regStep === 3 ? "Załóż konto" : "Dalej";

    if (regStep === 1) {
      const emailVal = regEmail.value.trim();
      const nickVal = regUsername.value;
      const errEl = document.getElementById("reg-step1-error");
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);
      const hasSpaces = /\s/.test(nickVal);
      const nickOk = !hasSpaces && nickVal.length >= 3 && /^[a-zA-Z0-9_-]+$/.test(nickVal);
      const nickTaken = Boolean(usersDB[sanitizeKey(nickVal)]);
      const emailTaken = Object.values(usersDB).some(
        (u) => (u.email || "").toLowerCase() === emailVal.toLowerCase()
      );

      let err = "";
      if (emailVal && !emailOk) err = "Niepoprawny adres e-mail.";
      else if (emailTaken) err = "E-mail jest już zajęty.";
      else if (hasSpaces) err = "Nick nie może zawierać spacji.";
      else if (nickVal && !nickOk) err = "Nick: min. 3 znaki (litery, cyfry, _ -).";
      else if (nickTaken) err = "Nick jest już zajęty.";
      errEl.textContent = err;

      regNextBtn.disabled = !(emailOk && nickOk && !nickTaken && !emailTaken);
    }

    if (regStep === 2) {
      const pw = regPassword.value;
      const pw2 = regPasswordConfirm.value;
      updateStrengthMeter(
        pw,
        document.getElementById("pw-strength-bar"),
        document.getElementById("pw-strength-label")
      );
      const errEl = document.getElementById("reg-step2-error");

      let err = "";
      if (pw && pw.length < 6) err = "Minimum 6 znaków.";
      else if (pw2 && pw !== pw2) err = "Hasła nie są identyczne.";
      errEl.textContent = err;

      regNextBtn.disabled = !(pw.length >= 6 && pw === pw2);
    }

    if (regStep === 3) {
      const pill = document.getElementById("reg-selected-city");
      if (regSelectedCity) {
        pill.textContent = `${regSelectedCity.name} (${regSelectedCity.region})`;
        pill.style.display = "block";
      } else {
        pill.style.display = "none";
      }
      regNextBtn.disabled = !(regSelectedCity && regAcceptPrivacy.checked);
    }
  }

  [regEmail, regUsername, regPassword, regPasswordConfirm].forEach((el) => {
    el.addEventListener("input", updateRegWizardUI);
  });
  regAcceptPrivacy.addEventListener("change", updateRegWizardUI);

  setupCitySearch(
    document.getElementById("reg-city-search"),
    document.getElementById("reg-city-results"),
    (chosen) => {
      regSelectedCity = chosen;
      updateRegWizardUI();
    }
  );

  regPrevBtn.addEventListener("click", () => {
    if (regStep > 1) {
      regStep -= 1;
      updateRegWizardUI();
    }
  });

  regNextBtn.addEventListener("click", async () => {
    if (regStep < 3) {
      regStep += 1;
      updateRegWizardUI();
      return;
    }

    const username = regUsername.value.trim();
    const email = regEmail.value.trim();
    const password = regPassword.value;
    const key = sanitizeKey(username);

    const newUser = {
      username,
      email,
      password,
      role: "player",
      elo: 100,
      reports: 0,
      missions: 0,
      confirms: 0,
      bio: "",
      avatar: "",
      homeCity: regSelectedCity ? regSelectedCity.name : "Poznań",
      lastNickChangeAt: 0,
      showCity: true,
      showInRanking: true
    };

    await saveUserRecord(key, newUser);
    currentUser = { ...newUser };
    await persistSession();
    subscribeUserActiveMission();

    regStep = 1;
    regSelectedCity = null;
    regEmail.value = "";
    regUsername.value = "";
    regPassword.value = "";
    regPasswordConfirm.value = "";
    regAcceptPrivacy.checked = false;
    document.getElementById("reg-city-search").value = "";

    showToast(`Witaj, ${username} (+100 ELO)`);
    renderUserPin();
    renderAllUI();
    animateProfileStats();
  });

  document.getElementById("logout-btn").addEventListener("click", async () => {
    currentUser = null;
    if (unsubMission) {
      unsubMission();
      unsubMission = null;
    }
    await persistSession();
    showToast("Wylogowano");
    renderUserPin();
    renderAllUI();
  });

  const editProfileModal = document.getElementById("edit-profile-modal");
  const editNickInput = document.getElementById("edit-nick-input");
  const editNickStatus = document.getElementById("edit-nick-status");
  const editNickError = document.getElementById("edit-nick-error");
  const editBioInput = document.getElementById("edit-bio-input");
  const editCitySearch = document.getElementById("edit-city-search");
  const saveEditProfileBtn = document.getElementById("save-edit-profile-btn");
  let editSelectedCityName = "";

  function updateEditAvatarPreview() {
    if (!currentUser) return;
    const img = document.getElementById("edit-avatar-img");
    const letter = document.getElementById("edit-avatar-letter");
    if (currentUser.avatar) {
      img.src = currentUser.avatar;
      img.style.display = "block";
      letter.style.display = "none";
    } else {
      img.style.display = "none";
      letter.style.display = "block";
      letter.textContent = currentUser.username.charAt(0).toUpperCase();
    }
  }

  function canChangeNickNow(user) {
    if (!user || !user.lastNickChangeAt) return { allowed: true, daysLeft: 0 };
    const elapsed = Date.now() - user.lastNickChangeAt;
    if (elapsed >= NICK_COOLDOWN_MS) return { allowed: true, daysLeft: 0 };
    const daysLeft = Math.ceil((NICK_COOLDOWN_MS - elapsed) / (24 * 60 * 60 * 1000));
    return { allowed: false, daysLeft };
  }

  function validateEditProfile() {
    if (!currentUser) return false;
    const rawNick = editNickInput.value;
    const unchanged = rawNick === currentUser.username;
    const cool = canChangeNickNow(currentUser);
    let err = "";

    if (!unchanged) {
      if (!cool.allowed) {
        err = `Kolejna zmiana nicku możliwa za ${cool.daysLeft} dni.`;
      } else if (/\s/.test(rawNick)) {
        err = "Nick nie może zawierać spacji.";
      } else if (rawNick.length < 3 || !/^[a-zA-Z0-9_-]+$/.test(rawNick)) {
        err = "Nick: min. 3 znaki (litery, cyfry, _ -).";
      } else if (sanitizeKey(rawNick) !== sanitizeKey(currentUser.username) && usersDB[sanitizeKey(rawNick)]) {
        err = "Ten nick jest już zajęty.";
      }
    }

    editNickError.textContent = err;
    saveEditProfileBtn.disabled = Boolean(err);
    return !err;
  }

  document.getElementById("open-edit-profile-btn").addEventListener("click", () => {
    if (!currentUser) return;
    editNickInput.value = currentUser.username;
    editBioInput.value = currentUser.bio || "";
    editSelectedCityName = currentUser.homeCity || "";
    editCitySearch.value = editSelectedCityName;

    const cool = canChangeNickNow(currentUser);
    if (currentUser.role === "admin") {
      editNickInput.disabled = true;
      editNickStatus.textContent = "Login konta administracji jest stały.";
    } else if (!cool.allowed) {
      editNickInput.disabled = true;
      editNickStatus.textContent = `Zmiana nicku zablokowana — dostępna za ${cool.daysLeft} dni.`;
    } else {
      editNickInput.disabled = false;
      editNickStatus.textContent = "Możesz zmienić nick (kolejna zmiana po 14 dniach).";
    }

    updateEditAvatarPreview();
    validateEditProfile();
    editProfileModal.classList.add("open");
  });

  editNickInput.addEventListener("input", validateEditProfile);

  setupCitySearch(
    editCitySearch,
    document.getElementById("edit-city-results"),
    (chosen) => {
      editSelectedCityName = chosen.name;
    }
  );

  const closeEditProfile = () => editProfileModal.classList.remove("open");
  document.getElementById("cancel-edit-profile-btn").addEventListener("click", closeEditProfile);
  document.getElementById("cancel-edit-profile-btn-2").addEventListener("click", closeEditProfile);

  saveEditProfileBtn.addEventListener("click", async () => {
    if (!currentUser || !validateEditProfile()) return;

    const oldUsername = currentUser.username;
    const oldKey = sanitizeKey(oldUsername);
    const newNick = editNickInput.value.trim();
    const newKey = sanitizeKey(newNick);
    const nickChanged = newNick !== oldUsername && currentUser.role !== "admin";

    const updatedRecord = {
      ...(usersDB[oldKey] || currentUser),
      bio: editBioInput.value.trim(),
      homeCity: editSelectedCityName || editCitySearch.value.trim() || currentUser.homeCity || "Poznań"
    };

    if (nickChanged) {
      updatedRecord.username = newNick;
      updatedRecord.lastNickChangeAt = Date.now();
      await saveUserRecord(newKey, updatedRecord);
      if (newKey !== oldKey) {
        await removeUserRecord(oldKey);
      }
      for (const s of spots) {
        let changed = false;
        if (s.reporter === oldUsername) {
          s.reporter = newNick;
          changed = true;
        }
        if (Array.isArray(s.confirmationsLog)) {
          s.confirmationsLog.forEach((entry) => {
            if (entry.user === oldUsername) {
              entry.user = newNick;
              changed = true;
            }
          });
        }
        if (changed) await saveSpotRecord(s);
      }
      if (activeMission && activeMission.authorUsername === oldUsername) {
        activeMission.authorUsername = newNick;
        if (fbEnabled()) {
          await window.JCFirebase.remove(`activeMissions/${oldKey}`);
        }
        currentUser = { ...updatedRecord };
        await saveActiveMissionRecord(activeMission);
      } else {
        currentUser = { ...updatedRecord };
      }
      subscribeUserActiveMission();
    } else {
      await saveUserRecord(oldKey, updatedRecord);
      currentUser = { ...updatedRecord };
    }

    await persistSession();
    closeEditProfile();
    renderUserPin();
    renderAllUI();
    showToast("Profil zaktualizowany");
  });

  const settingsModal = document.getElementById("settings-modal");
  const settingsNewEmail = document.getElementById("settings-new-email");
  const settingsEmailPw = document.getElementById("settings-email-pw");
  const settingsEmailErr = document.getElementById("settings-email-error");

  const settingsOldPw = document.getElementById("settings-old-pw");
  const settingsNewPw = document.getElementById("settings-new-pw");
  const settingsNewPwConfirm = document.getElementById("settings-new-pw-confirm");
  const settingsPwErr = document.getElementById("settings-pw-error");

  const setShowRadius = document.getElementById("set-show-radius");
  const setLiveGps = document.getElementById("set-live-gps");
  const setSortNewest = document.getElementById("set-sort-newest");
  const setSoundFx = document.getElementById("set-sound-fx");
  const setHaptics = document.getElementById("set-haptics");
  const setReducedMotion = document.getElementById("set-reduced-motion");
  const setShowCity = document.getElementById("set-show-city");
  const setShowRanking = document.getElementById("set-show-ranking");

  document.querySelectorAll(".settings-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(8);
      const targetId = btn.dataset.stab;
      document.querySelectorAll(".settings-tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".settings-pane").forEach((p) => p.classList.toggle("active", p.id === targetId));
    });
  });

  function syncSettingsControls() {
    document.querySelectorAll(".style-opt-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mapstyle === appSettings.mapStyle);
    });
    setShowRadius.checked = Boolean(appSettings.showRadius);
    setLiveGps.checked = Boolean(appSettings.liveGps);
    setSortNewest.checked = Boolean(appSettings.defaultSortNewest);
    setSoundFx.checked = Boolean(appSettings.soundFx);
    setHaptics.checked = Boolean(appSettings.haptics);
    setReducedMotion.checked = Boolean(appSettings.reducedMotion);

    const userRec = currentUser ? usersDB[sanitizeKey(currentUser.username)] || currentUser : null;
    setShowCity.checked = userRec ? userRec.showCity !== false : Boolean(appSettings.showCity);
    setShowRanking.checked = userRec ? userRec.showInRanking !== false : Boolean(appSettings.showInRanking);
  }

  async function saveAppSettings() {
    await dbSet("settings", appSettings);
    applyAllSettings();
  }

  document.querySelectorAll(".style-opt-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      appSettings.mapStyle = btn.dataset.mapstyle;
      syncSettingsControls();
      await saveAppSettings();
      showToast("Zmieniono styl mapy");
    });
  });

  setShowRadius.addEventListener("change", async () => {
    appSettings.showRadius = setShowRadius.checked;
    await saveAppSettings();
  });

  setLiveGps.addEventListener("change", async () => {
    appSettings.liveGps = setLiveGps.checked;
    await saveAppSettings();
  });

  setSortNewest.addEventListener("change", async () => {
    appSettings.defaultSortNewest = setSortNewest.checked;
    listSortMode = appSettings.defaultSortNewest ? "newest" : "nearest";
    document.getElementById("sort-nearest-btn").classList.toggle("active", listSortMode === "nearest");
    document.getElementById("sort-newest-btn").classList.toggle("active", listSortMode === "newest");
    await saveAppSettings();
    renderAllUI();
  });

  setSoundFx.addEventListener("change", async () => {
    appSettings.soundFx = setSoundFx.checked;
    await saveAppSettings();
  });

  setHaptics.addEventListener("change", async () => {
    appSettings.haptics = setHaptics.checked;
    await saveAppSettings();
  });

  setReducedMotion.addEventListener("change", async () => {
    appSettings.reducedMotion = setReducedMotion.checked;
    await saveAppSettings();
  });

  setShowCity.addEventListener("change", async () => {
    appSettings.showCity = setShowCity.checked;
    await dbSet("settings", appSettings);
    if (currentUser) {
      const key = sanitizeKey(currentUser.username);
      const rec = { ...(usersDB[key] || currentUser), showCity: setShowCity.checked };
      await saveUserRecord(key, rec);
      currentUser = { ...rec };
      await persistSession();
      renderAllUI();
    }
  });

  setShowRanking.addEventListener("change", async () => {
    appSettings.showInRanking = setShowRanking.checked;
    await dbSet("settings", appSettings);
    if (currentUser) {
      const key = sanitizeKey(currentUser.username);
      const rec = { ...(usersDB[key] || currentUser), showInRanking: setShowRanking.checked };
      await saveUserRecord(key, rec);
      currentUser = { ...rec };
      await persistSession();
      renderAllUI();
    }
  });

  document.getElementById("set-clear-cache-btn").addEventListener("click", async () => {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      showToast("Pamięć podręczna wyczyszczona");
    } catch {
      showToast("Nie udało się wyczyścić cache");
    }
  });

  document.getElementById("open-settings-btn").addEventListener("click", () => {
    if (!currentUser) return;
    document.getElementById("settings-current-email").textContent = `Aktualny e-mail: ${currentUser.email || "brak"}`;
    settingsNewEmail.value = "";
    settingsEmailPw.value = "";
    settingsEmailErr.textContent = "";
    settingsOldPw.value = "";
    settingsNewPw.value = "";
    settingsNewPwConfirm.value = "";
    settingsPwErr.textContent = "";
    updateStrengthMeter(
      "",
      document.getElementById("settings-pw-bar"),
      document.getElementById("settings-pw-label")
    );
    syncSettingsControls();
    settingsModal.classList.add("open");
  });

  document.getElementById("close-settings-btn").addEventListener("click", () => {
    settingsModal.classList.remove("open");
  });

  settingsNewPw.addEventListener("input", () => {
    updateStrengthMeter(
      settingsNewPw.value,
      document.getElementById("settings-pw-bar"),
      document.getElementById("settings-pw-label")
    );
  });

  document.getElementById("settings-email-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const newEmail = settingsNewEmail.value.trim();
    const pw = settingsEmailPw.value;
    const key = sanitizeKey(currentUser.username);
    const record = usersDB[key] || currentUser;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      settingsEmailErr.textContent = "Podaj poprawny adres e-mail.";
      return;
    }
    if (pw !== record.password) {
      settingsEmailErr.textContent = "Nieprawidłowe obecne hasło.";
      return;
    }
    const emailTaken = Object.values(usersDB).some(
      (u) => sanitizeKey(u.username) !== key && (u.email || "").toLowerCase() === newEmail.toLowerCase()
    );
    if (emailTaken) {
      settingsEmailErr.textContent = "Ten adres e-mail jest już używany.";
      return;
    }

    settingsEmailErr.textContent = "";
    record.email = newEmail;
    await saveUserRecord(key, record);
    currentUser = { ...record };
    await persistSession();
    document.getElementById("settings-current-email").textContent = `Aktualny e-mail: ${newEmail}`;
    settingsNewEmail.value = "";
    settingsEmailPw.value = "";
    showToast("Adres e-mail został zmieniony");
  });

  document.getElementById("settings-pw-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const oldPw = settingsOldPw.value;
    const newPw = settingsNewPw.value;
    const confirmPw = settingsNewPwConfirm.value;
    const key = sanitizeKey(currentUser.username);
    const record = usersDB[key] || currentUser;

    if (oldPw !== record.password) {
      settingsPwErr.textContent = "Obecne hasło jest nieprawidłowe.";
      return;
    }
    if (newPw.length < 6) {
      settingsPwErr.textContent = "Nowe hasło musi mieć minimum 6 znaków.";
      return;
    }
    if (newPw !== confirmPw) {
      settingsPwErr.textContent = "Nowe hasła nie są identyczne.";
      return;
    }

    settingsPwErr.textContent = "";
    record.password = newPw;
    await saveUserRecord(key, record);
    currentUser = { ...record };
    await persistSession();
    settingsOldPw.value = "";
    settingsNewPw.value = "";
    settingsNewPwConfirm.value = "";
    updateStrengthMeter(
      "",
      document.getElementById("settings-pw-bar"),
      document.getElementById("settings-pw-label")
    );
    showToast("Hasło zostało zmienione");
  });

  const avatarInput = document.getElementById("avatar-file-input");
  const cropModal = document.getElementById("crop-modal");
  const cropStage = document.getElementById("crop-stage");
  const cropCanvas = document.getElementById("crop-canvas");
  const cropCtx = cropCanvas.getContext("2d");
  const cropZoom = document.getElementById("crop-zoom");

  let cropImage = null;
  let cropScale = 1;
  let cropBaseScale = 1;
  let cropOffsetX = 0;
  let cropOffsetY = 0;
  let isDraggingCrop = false;
  let cropDragStart = { x: 0, y: 0, ratio: 1 };

  function clampCropOffsets() {
    if (!cropImage) return;
    const drawW = cropImage.width * cropBaseScale * cropScale;
    const drawH = cropImage.height * cropBaseScale * cropScale;
    const maxX = Math.max(0, (drawW - 280) / 2);
    const maxY = Math.max(0, (drawH - 280) / 2);
    cropOffsetX = Math.max(-maxX, Math.min(maxX, cropOffsetX));
    cropOffsetY = Math.max(-maxY, Math.min(maxY, cropOffsetY));
  }

  function drawCropCanvas() {
    if (!cropImage) return;
    clampCropOffsets();
    const drawW = cropImage.width * cropBaseScale * cropScale;
    const drawH = cropImage.height * cropBaseScale * cropScale;
    const x = 140 - drawW / 2 + cropOffsetX;
    const y = 140 - drawH / 2 + cropOffsetY;

    cropCtx.clearRect(0, 0, 280, 280);
    cropCtx.fillStyle = "#000000";
    cropCtx.fillRect(0, 0, 280, 280);
    cropCtx.drawImage(cropImage, x, y, drawW, drawH);
  }

  document.getElementById("edit-avatar-trigger").addEventListener("click", () => avatarInput.click());
  document.getElementById("edit-change-avatar-btn").addEventListener("click", () => avatarInput.click());

  avatarInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file || !currentUser) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        cropImage = img;
        cropBaseScale = Math.max(280 / img.width, 280 / img.height);
        cropScale = 1;
        cropOffsetX = 0;
        cropOffsetY = 0;
        cropZoom.value = "1";
        drawCropCanvas();
        cropModal.classList.add("open");
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    avatarInput.value = "";
  });

  cropStage.addEventListener("pointerdown", (e) => {
    isDraggingCrop = true;
    const rect = cropStage.getBoundingClientRect();
    const ratio = 280 / rect.width;
    cropDragStart = {
      x: e.clientX * ratio - cropOffsetX,
      y: e.clientY * ratio - cropOffsetY,
      ratio
    };
    cropStage.setPointerCapture(e.pointerId);
  });

  cropStage.addEventListener("pointermove", (e) => {
    if (!isDraggingCrop) return;
    cropOffsetX = e.clientX * cropDragStart.ratio - cropDragStart.x;
    cropOffsetY = e.clientY * cropDragStart.ratio - cropDragStart.y;
    drawCropCanvas();
  });

  cropStage.addEventListener("pointerup", () => {
    isDraggingCrop = false;
  });

  cropZoom.addEventListener("input", () => {
    cropScale = parseFloat(cropZoom.value) || 1;
    drawCropCanvas();
  });

  document.getElementById("crop-cancel-btn").addEventListener("click", () => {
    cropModal.classList.remove("open");
  });

  document.getElementById("crop-save-btn").addEventListener("click", async () => {
    if (!cropImage || !currentUser) return;
    const out = document.createElement("canvas");
    out.width = 256;
    out.height = 256;
    out.getContext("2d").drawImage(cropCanvas, 0, 0, 280, 280, 0, 0, 256, 256);
    const dataUrl = out.toDataURL("image/jpeg", 0.84);

    const key = sanitizeKey(currentUser.username);
    currentUser.avatar = dataUrl;
    await saveUserRecord(key, { ...(usersDB[key] || currentUser), avatar: dataUrl });
    await persistSession();
    cropModal.classList.remove("open");
    updateEditAvatarPreview();
    renderUserPin();
    renderAllUI();
    showToast("Zapisano avatar");
  });

  function renderProfileAndAdmin(pendingSpots) {
    const authSec = document.getElementById("auth-section");
    const loggedSec = document.getElementById("logged-profile-section");
    const logoutBtn = document.getElementById("logout-btn");
    const adminSec = document.getElementById("admin-section");
    const homePill = document.getElementById("home-user-pill");
    const navBadge = document.getElementById("profile-nav-badge");

    if (!currentUser) {
      authSec.style.display = "block";
      loggedSec.style.display = "none";
      logoutBtn.style.display = "none";
      homePill.textContent = "Gość";
      navBadge.classList.remove("show");
      return;
    }

    const key = sanitizeKey(currentUser.username);
    if (usersDB[key]) currentUser = { ...usersDB[key] };

    authSec.style.display = "none";
    loggedSec.style.display = "block";
    logoutBtn.style.display = "inline-flex";
    homePill.textContent = currentUser.username;

    document.getElementById("profile-username").textContent = currentUser.username;
    document.getElementById("profile-role-tag").textContent = currentUser.role === "admin" ? "ADMIN" : "ŁOWCA";
    document.getElementById("profile-home-city").textContent = currentUser.homeCity || "Nie wybrano";
    document.getElementById("profile-bio-display").textContent = currentUser.bio || "Brak bio.";

    const eloVal = getUserElo(currentUser);
    const rankInfo = getRankInfo(eloVal);
    const rankBadgeEl = document.getElementById("profile-rank-badge");
    rankBadgeEl.className = `rank-badge-wrap ${rankInfo.current.cls}`;
    rankBadgeEl.innerHTML = `<div class="rank-icon-box">${rankInfo.current.icon}</div><span>${rankInfo.current.name}</span>`;
    document.getElementById("rank-progress-text").textContent = rankInfo.progressText;
    document.getElementById("rank-progress-bar").style.width = `${rankInfo.pct}%`;

    const avImg = document.getElementById("profile-avatar-img");
    const avLetter = document.getElementById("profile-avatar-letter");
    if (currentUser.avatar) {
      avImg.src = currentUser.avatar;
      avImg.style.display = "block";
      avLetter.style.display = "none";
    } else {
      avImg.style.display = "none";
      avLetter.style.display = "block";
      avLetter.textContent = currentUser.username.charAt(0).toUpperCase();
    }

    document.getElementById("pstat-elo").textContent = eloVal;
    document.getElementById("pstat-reports").textContent = currentUser.reports || 0;
    document.getElementById("pstat-missions").textContent = currentUser.missions || 0;
    document.getElementById("pstat-confirms").textContent = currentUser.confirms || 0;

    if (currentUser.role === "admin") {
      adminSec.style.display = "block";
      document.getElementById("admin-queue-badge").textContent = `${pendingSpots.length} oczekuje`;
      if (pendingSpots.length > 0) {
        navBadge.textContent = pendingSpots.length;
        navBadge.classList.add("show");
      } else {
        navBadge.classList.remove("show");
      }

      const queueEl = document.getElementById("admin-queue-list");
      if (pendingSpots.length === 0) {
        queueEl.innerHTML = `<div style="font-size:0.84rem;color:var(--muted);padding:10px 0;">Kolejka pusta.</div>`;
      } else {
        queueEl.innerHTML = pendingSpots
          .map((spot) => {
            const pics = (spot.photos || []).map((p) => `<img src="${mediaToUrl(p)}" alt="Dowód" />`).join("");
            return `
              <div class="spot-card" style="background:var(--oled);">
                <div class="spot-top">
                  <div>
                    <div class="spot-name">${spot.city}</div>
                    <div style="font-size:0.75rem;color:var(--muted);">
                      <span class="user-link" onclick="openPublicProfile('${escapeAttr(spot.reporter)}')">${spot.reporter}</span> • ${spot.lat}, ${spot.lng}
                    </div>
                  </div>
                  <span class="tag tag-amber">${(spot.photos || []).length} zdj.</span>
                </div>
                <div style="font-size:0.82rem;color:#d4d4d8;margin-bottom:6px;">${spot.desc}</div>
                <div class="spot-photos-row">${pics}</div>
                <div style="display:flex;gap:8px;margin-top:12px;">
                  <button class="btn btn-green btn-sm" style="flex:1;" onclick="adminApproveSpot(${spot.id})">Zatwierdź (+100)</button>
                  <button class="btn btn-danger btn-sm" style="flex:1;" onclick="adminRejectSpot(${spot.id})">Odrzuć</button>
                </div>
              </div>
            `;
          })
          .join("");
      }
    } else {
      adminSec.style.display = "none";
      navBadge.classList.remove("show");
    }
  }

  window.adminApproveSpot = async function (id) {
    if (!currentUser || currentUser.role !== "admin") return;
    const spot = spots.find((s) => s.id === id);
    if (!spot) return;
    spot.status = "verified";
    spot.lastSeen = "Przed chwilą";
    spot.createdAtTs = Date.now();
    await saveSpotRecord(spot);

    const authorKey = sanitizeKey(spot.reporter);
    if (usersDB[authorKey]) {
      setUserElo(usersDB[authorKey], getUserElo(usersDB[authorKey]) + 100);
      usersDB[authorKey].reports = (usersDB[authorKey].reports || 0) + 1;
      await saveUserRecord(authorKey, usersDB[authorKey]);
      if (sanitizeKey(currentUser.username) === authorKey) {
        currentUser = { ...usersDB[authorKey] };
        await persistSession();
      }
    }

    renderAllUI();
    showToast(`Zatwierdzono (+100 ELO dla ${spot.reporter})`);
  };

  window.adminRejectSpot = async function (id) {
    if (!currentUser || currentUser.role !== "admin") return;
    await removeSpotRecord(id);
    renderAllUI();
    showToast("Odrzucono");
  };

  function requireLogin(actionText) {
    if (!currentUser) {
      showToast(`Zaloguj się, aby ${actionText}`);
      switchTab("screen-profile");
      return false;
    }
    return true;
  }

  const wizardModal = document.getElementById("wizard-modal");
  const wizPrevBtn = document.getElementById("wiz-prev-btn");
  const wizNextBtn = document.getElementById("wiz-next-btn");
  const wizPhotoInput = document.getElementById("wiz-photo-input");

  let wizardStep = 1;
  let draftReport = { lat: userLocation.lat, lng: userLocation.lng, city: "", desc: "", photos: [] };

  function openReportWizard(coords) {
    wizardStep = 1;
    draftReport = {
      lat: coords.lat,
      lng: coords.lng,
      city: "",
      desc: "",
      photos: []
    };
    document.getElementById("wiz-city").value = "";
    document.getElementById("wiz-desc").value = "";
    document.getElementById("wiz-coords-pill").textContent =
      `${coords.lat.toFixed(5)} N, ${coords.lng.toFixed(5)} E`;
    updateWizardUI();
    wizardModal.classList.add("open");
  }

  document.getElementById("map-add-wizard-btn").addEventListener("click", startPinPicking);
  document.getElementById("list-report-btn").addEventListener("click", startPinPicking);

  function updateWizardUI() {
    document.getElementById("wizard-step-label").textContent = `${wizardStep} / 3`;
    for (let i = 1; i <= 3; i++) {
      document.getElementById(`wstep-${i}`).classList.toggle("active", i === wizardStep);
      const bar = document.getElementById(`wbar-${i}`);
      bar.classList.toggle("done", i < wizardStep);
      bar.classList.toggle("current", i === wizardStep);
    }

    wizPrevBtn.textContent = wizardStep === 1 ? "Anuluj" : "Wstecz";
    wizNextBtn.textContent = wizardStep === 3 ? "Wyślij" : "Dalej";

    if (wizardStep === 1) {
      const valid =
        document.getElementById("wiz-city").value.trim().length >= 3 &&
        document.getElementById("wiz-desc").value.trim().length >= 4;
      wizNextBtn.disabled = !valid;
    }

    if (wizardStep === 2) {
      const count = draftReport.photos.length;
      document.getElementById("wiz-photo-counter").textContent = `${count} / 2`;
      document.getElementById("wiz-photo-preview").innerHTML = draftReport.photos
        .map(
          (src, idx) => `
          <div class="photo-thumb">
            <img src="${src}" alt="Podgląd" />
            <button type="button" class="photo-remove" onclick="removeWizardPhoto(${idx})">x</button>
          </div>
        `
        )
        .join("");
      wizNextBtn.disabled = count < 2;
    }

    if (wizardStep === 3) {
      draftReport.city = document.getElementById("wiz-city").value.trim();
      draftReport.desc = document.getElementById("wiz-desc").value.trim();
      document.getElementById("wiz-summary-box").innerHTML = `
        <div style="font-weight:700;margin-bottom:4px;">${draftReport.city}</div>
        <div style="font-size:0.8rem;color:#d4d4d8;margin-bottom:6px;">${draftReport.desc}</div>
        <div style="font-size:0.74rem;color:var(--muted);">${draftReport.lat.toFixed(5)}, ${draftReport.lng.toFixed(5)} • ${draftReport.photos.length} zdj.</div>
      `;
      document.getElementById("wiz-summary-photos").innerHTML = draftReport.photos
        .map((src) => `<div class="photo-thumb"><img src="${src}" alt="Podsumowanie" /></div>`)
        .join("");
      wizNextBtn.disabled = false;
    }
  }

  document.getElementById("wiz-city").addEventListener("input", () => {
    if (wizardStep === 1) updateWizardUI();
  });
  document.getElementById("wiz-desc").addEventListener("input", () => {
    if (wizardStep === 1) updateWizardUI();
  });

  document.getElementById("wiz-photo-drop").addEventListener("click", () => wizPhotoInput.click());

  wizPhotoInput.addEventListener("change", async (e) => {
    for (const f of Array.from(e.target.files || [])) {
      draftReport.photos.push(await compressImageFile(f));
    }
    wizPhotoInput.value = "";
    updateWizardUI();
  });

  window.removeWizardPhoto = function (idx) {
    draftReport.photos.splice(idx, 1);
    updateWizardUI();
  };

  wizPrevBtn.addEventListener("click", () => {
    if (wizardStep === 1) wizardModal.classList.remove("open");
    else {
      wizardStep -= 1;
      updateWizardUI();
    }
  });

  wizNextBtn.addEventListener("click", async () => {
    if (wizardStep < 3) {
      wizardStep += 1;
      updateWizardUI();
    } else {
      await saveSpotRecord({
        id: Date.now(),
        city: draftReport.city,
        lat: draftReport.lat,
        lng: draftReport.lng,
        createdAtTs: Date.now(),
        lastSeen: "Przed chwilą",
        status: "pending",
        reporter: currentUser.username,
        missionsCount: 0,
        confirmations: 1,
        confirmationsLog: [],
        desc: draftReport.desc,
        photos: [...draftReport.photos]
      });
      wizardModal.classList.remove("open");
      renderAllUI();
      showToast("Wysłano do weryfikacji");
    }
  });

  const confirmModal = document.getElementById("confirm-modal");
  const confirmDistBox = document.getElementById("confirm-dist-box");
  const confirmCircleBtn = document.getElementById("confirm-circle-btn");
  const confirmCircleLabel = document.getElementById("confirm-circle-label");
  const confirmPhotoInput = document.getElementById("confirm-photo-input");
  const confirmSubmitBtn = document.getElementById("confirm-submit-btn");

  let confirmTargetId = null;
  let confirmChecked = false;
  let confirmPhotoData = null;

  function updateConfirmUI() {
    const spot = spots.find((s) => s.id === confirmTargetId);
    if (!spot) return;

    const dist = getDistanceMeters(userLocation.lat, userLocation.lng, spot.lat, spot.lng);
    const inRange = dist <= 200;

    confirmDistBox.className = `distance-alert ${inRange ? "ok" : "bad"}`;
    confirmDistBox.innerHTML = inRange
      ? `<strong>W zasięgu: ${dist} m</strong>`
      : `<strong>Za daleko: ${formatDist(dist)}</strong><br/>Musisz znajdować się maksymalnie 200 m od punktu.`;

    confirmCircleBtn.classList.toggle("checked", confirmChecked);
    confirmCircleLabel.style.color = confirmChecked ? "#4ade80" : "var(--muted)";
    confirmCircleLabel.textContent = confirmChecked ? "Potwierdzono" : "Potwierdź";

    confirmSubmitBtn.disabled = !(inRange && confirmChecked && confirmPhotoData);
  }

  window.openConfirmModal = function (spotId) {
    if (!requireLogin("potwierdzić punkt")) return;
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;

    confirmTargetId = spotId;
    confirmChecked = false;
    confirmPhotoData = null;
    document.getElementById("confirm-spot-name").textContent = spot.city;
    document.getElementById("confirm-photo-status").textContent = "Brak zdjęcia";
    document.getElementById("confirm-photo-preview-wrap").style.display = "none";
    confirmPhotoInput.value = "";
    updateConfirmUI();
    confirmModal.classList.add("open");
  };

  confirmCircleBtn.addEventListener("click", () => {
    triggerHaptic(12);
    confirmChecked = !confirmChecked;
    updateConfirmUI();
  });

  document.getElementById("confirm-photo-drop").addEventListener("click", () => confirmPhotoInput.click());

  confirmPhotoInput.addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    confirmPhotoData = await compressImageFile(file);
    document.getElementById("confirm-photo-status").textContent = "Dodano";
    document.getElementById("confirm-photo-preview").src = confirmPhotoData;
    document.getElementById("confirm-photo-preview-wrap").style.display = "block";
    updateConfirmUI();
  });

  document.getElementById("confirm-close-btn").addEventListener("click", () => {
    confirmModal.classList.remove("open");
  });

  confirmSubmitBtn.addEventListener("click", async () => {
    const spot = spots.find((s) => s.id === confirmTargetId);
    if (!spot || !confirmChecked || !confirmPhotoData) return;

    const dist = getDistanceMeters(userLocation.lat, userLocation.lng, spot.lat, spot.lng);
    if (dist > 200) {
      updateConfirmUI();
      return;
    }

    spot.lastSeen = "Przed chwilą";
    spot.createdAtTs = Date.now();
    spot.confirmations = (spot.confirmations || 0) + 1;
    spot.photos = spot.photos || [];
    spot.photos.unshift(confirmPhotoData);
    if (spot.photos.length > 6) spot.photos.pop();

    spot.confirmationsLog = Array.isArray(spot.confirmationsLog) ? spot.confirmationsLog : [];
    spot.confirmationsLog.unshift({
      user: currentUser.username,
      time: new Date().toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }),
      photo: confirmPhotoData
    });
    if (spot.confirmationsLog.length > 15) spot.confirmationsLog.pop();

    await saveSpotRecord(spot);

    const key = sanitizeKey(currentUser.username);
    if (usersDB[key]) {
      usersDB[key].confirms = (usersDB[key].confirms || 0) + 1;
      setUserElo(usersDB[key], getUserElo(usersDB[key]) + 25);
      await saveUserRecord(key, usersDB[key]);
      currentUser = { ...usersDB[key] };
      await persistSession();
    }

    confirmModal.classList.remove("open");
    renderAllUI();
    if (markersById[spot.id]) markersById[spot.id].openPopup();
    showToast("Potwierdzono (+25 ELO)");
  });

  window.JCApp = {
    getCurrentUser: () => currentUser,
    getSpots: () => spots,
    getChallenges: () => challenges,
    getActiveMission: () => activeMission,
    getSettings: () => appSettings,
    getUserLocation: () => userLocation,
    getDistanceMeters,
    formatDist,
    triggerHaptic,
    buildAudioPlayerHtml,
    mountAudioPlayers,
    incrementSpotMissions,
    setActiveMission: saveActiveMissionRecord,
    addChallenge: saveChallengeRecord,
    applyMissionPenalty,
    renderAllUI,
    switchTab,
    showToast,
    requireLogin,
    mediaToUrl,
    compressImageFile,
    makeMockPhoto
  };

  async function initFirebaseSync() {
    const remoteUsers = await window.JCFirebase.get("users");
    if (!remoteUsers) {
      await window.JCFirebase.set("users", DEFAULT_USERS);
      await window.JCFirebase.set("spots", arrayToIdMap(DEFAULT_SPOTS));
      await window.JCFirebase.set("challenges", arrayToIdMap(DEFAULT_CHALLENGES));
    }

    window.JCFirebase.subscribe("users", async (val) => {
      if (!val) return;
      usersDB = val;
      await ensureAdminPasswordMigrated();
      dbSet("users", usersDB);
      if (currentUser) {
        const k = sanitizeKey(currentUser.username);
        if (usersDB[k]) currentUser = { ...usersDB[k] };
      }
      renderUserPin();
      renderAllUI();
    });

    window.JCFirebase.subscribe("spots", (val) => {
      spots = mapToSortedArray(val).map((s) => ({
        ...s,
        photos: s.photos || [],
        confirmationsLog: Array.isArray(s.confirmationsLog) ? s.confirmationsLog : [],
        missionsCount: s.missionsCount || 0
      }));
      dbSet("spots", spots);
      renderAllUI();
    });

    window.JCFirebase.subscribe("challenges", (val) => {
      challenges = mapToSortedArray(val).map((c) => ({
        ...c,
        voters: c.voters || {}
      }));
      dbSet("challenges", challenges);
      renderAllUI();
    });

    subscribeUserActiveMission();
  }

  async function initApp() {
    usersDB = await dbGet("users", DEFAULT_USERS);
    await ensureAdminPasswordMigrated();
    currentUser = await dbGet("session", null);
    spots = await dbGet("spots", DEFAULT_SPOTS);
    challenges = await dbGet("challenges", DEFAULT_CHALLENGES);
    activeMission = await dbGet("activeMission", null);

    const savedSettings = await dbGet("settings", DEFAULT_SETTINGS);
    appSettings = { ...DEFAULT_SETTINGS, ...(savedSettings || {}) };
    listSortMode = appSettings.defaultSortNewest ? "newest" : "nearest";
    document.getElementById("sort-nearest-btn").classList.toggle("active", listSortMode === "nearest");
    document.getElementById("sort-newest-btn").classList.toggle("active", listSortMode === "newest");

    if (window.JCDetectedLocation) {
      userLocation = { ...window.JCDetectedLocation };
      ensureNearbyDemoSpot(userLocation.lat, userLocation.lng);
    }

    applyAllSettings();
    renderAllUI();
    if (window.JCBounty) window.JCBounty.init();

    if (fbEnabled()) {
      await initFirebaseSync();
    }
  }

  initApp();
})();