// Character schema, multi-character localStorage roster, autosave, and JSON import/export.
window.CP2020 = window.CP2020 || {};

window.CP2020.Store = (function () {
  const DATA = window.CP2020.RULES_DATA;
  const ROSTER_KEY = "cp2020_roster_v1";
  const CHAR_PREFIX = "cp2020_char_v1_";
  const UI_KEY = "cp2020_ui_v1";

  let activeChar = null;
  let uiPrefs = { theme: "dark", activeCharId: null };
  let saveTimer = null;
  const listeners = new Set();

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function createDefaultSkills() {
    return DATA.SKILLS.map((s) => ({
      id: s.id,
      ru: s.ru,
      en: s.en,
      stat: s.stat,
      governStat: s.governStat || s.stat,
      ipMult: s.ipMult || 1,
      isSpecial: Boolean(s.isSpecial),
      rank: 0,
      ip: 0,
      chipped: false,
      isRole: false,
      custom: false,
    }));
  }

  function createBlankCharacter(handle = "Новый Бегущий") {
    const id = uid("char");
    const boxMap = {};
    DATA.WOUND_TIERS.forEach((t) => {
      boxMap[t.key] = [false, false, false, false];
    });

    return {
      schemaVersion: 1,
      id,
      updatedAt: new Date().toISOString(),
      identity: {
        handle,
        age: 22,
        rep: 1,
        avatarDataUrl: "",
      },
      roleId: "netrunner",
      secondaryRoleId: "",
      cpBudget: 60,
      cpRolls: [],
      initMod: 0,
      stats: {
        INT: 7,
        REF: 7,
        TECH: 6,
        COOL: 6,
        ATTR: 6,
        LUCK: 6,
        MA: 6,
        BODY: 6,
        EMP: 7,
      },
      statMods: {
        INT: [], REF: [], TECH: [], COOL: [], ATTR: [], LUCK: [], MA: [], BODY: [], EMP: [],
      },
      wounds: {
        isStunned: false,
        ignoreStatMods: false,
        ignoreSaveMods: false,
        boxes: boxMap,
      },
      sdp: {
        head: { current: 20, impaired: 10, destroyed: 20 },
        torso: { current: 40, impaired: 20, destroyed: 40 },
        rarm: { current: 25, impaired: 15, destroyed: 25 },
        larm: { current: 25, impaired: 15, destroyed: 25 },
        rleg: { current: 25, impaired: 15, destroyed: 25 },
        lleg: { current: 25, impaired: 15, destroyed: 25 },
      },
      generalIP: 0,
      skills: createDefaultSkills(),
      weapons: [],
      ammoStash: [],
      armor: [],
      cybernetics: [],
      cyberBusMode: "open", // Layer 06: 'open' | 'split' | 'closed'
      gear: [],
      vehicles: [],
      netrun: {
        deck: {
          name: "EBM PNI 210 (Стоковая)",
          form: "Стационарная",
          speed: 0,
          mu: 10,
          dw: 2,
          cost: 1000,
          upgrades: { mem: 0, speed: 0, dw: 0, cg: 0 },
          options: [],
          notes: "Стартовая дека",
        },
        degradationTier: "fresh",
        lastUpdatedDate: "",
        alarmLevel: 0,
        targetTempo: "slow",
        actionsSpent: 0,
        programs: [],
        nanocodes: [],
        jumpHosts: [],
      },
      lifestyle: {
        cash: 1500,
        credchips: [{ id: uid("cc"), name: "Основной чип", balance: 0 }],
        salary: { amount: 0, paydays: 0 },
        housing: [],
        services: [],
        groceries: { type: "kibble", quality: 1, weeks: 1 },
        identities: [],
      },
      lifepath: {
        years: 0,
        alwaysEvent: false,
        style: { clothes: "", hair: "", affectations: "", ethnicity: "", language: "" },
        motivations: { traits: "", valuedPerson: "", valueMost: "", feelAboutPeople: "", valuedPossession: "" },
        family: { ranking: "", parentsStatus: "", tragedy: "", childhood: "", siblings: [] },
        events: [],
      },
      contacts: [],
      notes: "",
      settings: {
        netrunMode: "v035",
        enableLayerEV: true,
        rolePointsCap: 40,
        pickupUseRefInt: true,
        pickupPointsCap: 15,
        showOnlyRankedSkills: false,
        collapseOnStart: false,
        visibleSections: {
          skills: true,
          weapons: true,
          armor: true,
          cybernetics: true,
          gear: true,
          netrun: true,
          vehicles: true,
          lifestyle: true,
          lifepath: true,
          contacts: true,
          notes: true,
        },
      },
    };
  }

  function migrateCharacter(char) {
    const blank = createBlankCharacter(char?.identity?.handle || "Безымянный");
    const merged = {
      ...blank,
      ...char,
      identity: { ...blank.identity, ...(char.identity || {}) },
      stats: { ...blank.stats, ...(char.stats || {}) },
      statMods: { ...blank.statMods, ...(char.statMods || {}) },
      wounds: {
        ...blank.wounds,
        ...(char.wounds || {}),
        boxes: { ...blank.wounds.boxes, ...((char.wounds && char.wounds.boxes) || {}) },
      },
      sdp: { ...blank.sdp, ...(char.sdp || {}) },
      netrun: {
        ...blank.netrun,
        ...(char.netrun || {}),
        deck: { ...blank.netrun.deck, ...((char.netrun && char.netrun.deck) || {}) },
      },
      lifestyle: { ...blank.lifestyle, ...(char.lifestyle || {}) },
      lifepath: {
        ...blank.lifepath,
        ...(char.lifepath || {}),
        style: { ...blank.lifepath.style, ...((char.lifepath && char.lifepath.style) || {}) },
        motivations: { ...blank.lifepath.motivations, ...((char.lifepath && char.lifepath.motivations) || {}) },
        family: { ...blank.lifepath.family, ...((char.lifepath && char.lifepath.family) || {}) },
      },
      settings: {
        ...blank.settings,
        ...(char.settings || {}),
        visibleSections: {
          ...blank.settings.visibleSections,
          ...((char.settings && char.settings.visibleSections) || {}),
        },
      },
    };
    // Ensure all base skills exist
    const existingIds = new Set((merged.skills || []).map((s) => s.id));
    for (const def of DATA.SKILLS) {
      if (!existingIds.has(def.id)) {
        merged.skills.push({
          id: def.id, ru: def.ru, en: def.en, stat: def.stat,
          governStat: def.governStat || def.stat, ipMult: def.ipMult || 1,
          isSpecial: Boolean(def.isSpecial), rank: 0, ip: 0, chipped: false, isRole: false, custom: false,
        });
      }
    }
    return merged;
  }

  function loadUIPrefs() {
    try {
      const raw = localStorage.getItem(UI_KEY);
      if (raw) uiPrefs = { ...uiPrefs, ...JSON.parse(raw) };
    } catch (_) {}
    return uiPrefs;
  }

  function saveUIPrefs() {
    try {
      localStorage.setItem(UI_KEY, JSON.stringify(uiPrefs));
    } catch (_) {}
  }

  function listCharacters() {
    try {
      const raw = localStorage.getItem(ROSTER_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return [];
  }

  function writeRoster(roster) {
    try {
      localStorage.setItem(ROSTER_KEY, JSON.stringify(roster));
    } catch (_) {}
  }

  function updateRosterEntry(char) {
    const roster = listCharacters();
    const roleObj = DATA.ROLES.find((r) => r.id === char.roleId);
    const meta = {
      id: char.id,
      handle: (char.identity && char.identity.handle) || "Безымянный",
      roleName: roleObj ? roleObj.name : "Персонаж",
      updatedAt: char.updatedAt,
    };
    const idx = roster.findIndex((r) => r.id === char.id);
    if (idx >= 0) roster[idx] = meta;
    else roster.unshift(meta);
    writeRoster(roster);
  }

  function persistNow(char) {
    if (!char) return;
    char.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(CHAR_PREFIX + char.id, JSON.stringify(char));
      updateRosterEntry(char);
      uiPrefs.activeCharId = char.id;
      saveUIPrefs();
    } catch (e) {
      console.error("Ошибка сохранения в localStorage:", e);
    }
  }

  function notify(reason = "update") {
    listeners.forEach((cb) => {
      try {
        cb(activeChar, reason);
      } catch (e) {
        console.error(e);
      }
    });
  }

  function save(reason = "update", immediate = false) {
    if (!activeChar) return;
    if (saveTimer) clearTimeout(saveTimer);
    if (immediate) {
      persistNow(activeChar);
    } else {
      saveTimer = setTimeout(() => persistNow(activeChar), 180);
    }
    notify(reason);
  }

  function loadCharacter(id) {
    try {
      const raw = localStorage.getItem(CHAR_PREFIX + id);
      if (raw) {
        activeChar = migrateCharacter(JSON.parse(raw));
        uiPrefs.activeCharId = activeChar.id;
        saveUIPrefs();
        notify("switch");
        return activeChar;
      }
    } catch (e) {
      console.error(e);
    }
    return null;
  }

  function createCharacter(handle = "Новый Бегущий") {
    const ch = createBlankCharacter(handle);
    activeChar = ch;
    persistNow(ch);
    notify("switch");
    return ch;
  }

  function duplicateCharacter(id) {
    const srcRaw = localStorage.getItem(CHAR_PREFIX + id);
    const src = srcRaw ? JSON.parse(srcRaw) : activeChar;
    if (!src) return null;
    const copy = migrateCharacter(JSON.parse(JSON.stringify(src)));
    copy.id = uid("char");
    copy.identity.handle = `${copy.identity.handle} (Копия)`;
    activeChar = copy;
    persistNow(copy);
    notify("switch");
    return copy;
  }

  function deleteCharacter(id) {
    try {
      localStorage.removeItem(CHAR_PREFIX + id);
    } catch (_) {}
    const nextRoster = listCharacters().filter((r) => r.id !== id);
    writeRoster(nextRoster);
    if (activeChar && activeChar.id === id) {
      if (nextRoster.length > 0) {
        loadCharacter(nextRoster[0].id);
      } else {
        createCharacter("Виктор «Сигнал»");
      }
    } else {
      notify("roster");
    }
  }

  function exportJSON(char = activeChar) {
    const safeName = ((char.identity && char.identity.handle) || "cyberpunk2020")
      .replace(/[^\wа-яА-ЯёЁ\-]+/g, "_");
    const blob = new Blob([JSON.stringify(char, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CP2020_${safeName}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || !parsed.stats) {
      throw new Error("Некорректный JSON-файл листа персонажа CP2020.");
    }
    const migrated = migrateCharacter(parsed);
    migrated.id = uid("char");
    activeChar = migrated;
    persistNow(migrated);
    notify("switch");
    return migrated;
  }

  function init() {
    loadUIPrefs();
    document.documentElement.setAttribute("data-theme", getTheme());
    const roster = listCharacters();
    if (uiPrefs.activeCharId && loadCharacter(uiPrefs.activeCharId)) {
      return activeChar;
    }
    if (roster.length > 0 && loadCharacter(roster[0].id)) {
      return activeChar;
    }
    return createCharacter("Виктор «Сигнал»");
  }

  function getActive() {
    return activeChar;
  }

  function getTheme() {
    return uiPrefs.theme || "dark";
  }

  function setTheme(theme) {
    uiPrefs.theme = theme === "light" ? "light" : "dark";
    saveUIPrefs();
    document.documentElement.setAttribute("data-theme", uiPrefs.theme);
    notify("theme");
  }

  function subscribe(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  return {
    uid,
    init,
    getActive,
    save,
    persistNow,
    listCharacters,
    loadCharacter,
    createCharacter,
    duplicateCharacter,
    deleteCharacter,
    exportJSON,
    importJSON,
    getTheme,
    setTheme,
    subscribe,
  };
})();
