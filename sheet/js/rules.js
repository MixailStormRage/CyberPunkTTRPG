// Pure deterministic rules & auto-calculation engine for Cyberpunk 2020 + Нетран v0.35.
window.CP2020 = window.CP2020 || {};

window.CP2020.Rules = (function () {
  const DATA = window.CP2020.RULES_DATA;

  function getBTM(body) {
    const b = Number(body) || 0;
    if (b <= 2) return 0;
    if (b <= 4) return -1;
    if (b <= 7) return -2;
    if (b <= 9) return -3;
    if (b <= 10) return -4;
    return -5;
  }

  function getBDM(body) {
    const b = Number(body) || 0;
    if (b <= 2) return -2;
    if (b <= 4) return -1;
    if (b <= 7) return 0;
    if (b <= 9) return 1;
    if (b <= 10) return 2;
    if (b <= 12) return 4;
    if (b <= 14) return 6;
    return 8;
  }

  function getArmorLayerBonus(diff) {
    const d = Math.abs(Number(diff) || 0);
    if (d <= 4) return 5;
    if (d <= 8) return 4;
    if (d <= 14) return 3;
    if (d <= 20) return 2;
    if (d <= 26) return 1;
    return 0;
  }

  function computeArmorZones(armorItems, enableLayerEV = true) {
    const zones = {};
    const warnings = [];
    const worn = (armorItems || []).filter((a) => a.worn);

    // Track total clothing layers worn (excluding skinweave/cyberware subdermal if flagged)
    let maxClothingLayers = 0;

    for (const loc of DATA.HIT_LOCATIONS) {
      const zKey = loc.key;
      const itemsCovering = worn.filter((a) => Array.isArray(a.covers) && a.covers.includes(zKey));
      const hardItems = itemsCovering.filter((a) => a.hard);
      if (hardItems.length > 1) {
        warnings.push(`${loc.label}: более 1 жёсткого слоя брони (${hardItems.map((h) => h.name).join(", ")})`);
      }
      if (itemsCovering.length > 3) {
        warnings.push(`${loc.label}: надето ${itemsCovering.length} слоёв (максимум по правилам — 3)`);
      }

      const clothingLayers = itemsCovering.filter((a) => !a.isSkinweave).length;
      if (clothingLayers > maxClothingLayers) maxClothingLayers = clothingLayers;

      const activeSorted = itemsCovering
        .map((a) => {
          const cur = a.currentSP && a.currentSP[zKey] !== undefined ? Number(a.currentSP[zKey]) : Number(a.sp) || 0;
          return Math.max(0, cur);
        })
        .sort((a, b) => b - a)
        .slice(0, 3);

      let combined = 0;
      if (activeSorted.length > 0) {
        combined = activeSorted[0];
        for (let i = 1; i < activeSorted.length; i++) {
          const next = activeSorted[i];
          if (next <= 0) continue;
          const diff = Math.abs(combined - next);
          combined = Math.max(combined, next) + getArmorLayerBonus(diff);
        }
      }

      zones[zKey] = {
        sp: combined,
        layersCount: itemsCovering.length,
        hardCount: hardItems.length,
        items: itemsCovering,
      };
    }

    const baseEV = worn.reduce((acc, a) => acc + (Math.abs(Number(a.ev) || 0)), 0);
    let layerEVPenalty = 0;
    if (enableLayerEV) {
      if (maxClothingLayers === 2) layerEVPenalty = 1;
      else if (maxClothingLayers >= 3) layerEVPenalty = 2;
    }

    return {
      zones,
      baseEV,
      layerEVPenalty,
      totalEV: baseEV + layerEVPenalty,
      warnings,
    };
  }

  function computeCybernetics(cyberItems) {
    const items = cyberItems || [];
    let totalHL = 0;
    let totalCost = 0;
    const byZone = {};
    for (const z of DATA.CYBER_ZONES) byZone[z.key] = [];

    for (const item of items) {
      const hl = Math.max(0, Number(item.hlRolled) || 0);
      const cost = Math.max(0, Number(item.cost) || 0);
      totalHL += hl;
      totalCost += cost;
      const zKey = byZone[item.zone] ? item.zone : "body";
      byZone[zKey].push(item);
    }

    return { totalHL, totalCost, count: items.length, byZone };
  }

  function getHighestWoundTier(woundsState) {
    const boxes = (woundsState && woundsState.boxes) || {};
    let highest = -1;
    DATA.WOUND_TIERS.forEach((tier, idx) => {
      const arr = boxes[tier.key];
      if (Array.isArray(arr) && arr.some(Boolean)) {
        highest = idx;
      }
    });
    return highest;
  }

  function computeStats(char, armorResult, cyberResult) {
    const statsOut = {};
    const woundTierIdx = getHighestWoundTier(char.wounds);
    const woundTier = woundTierIdx >= 0 ? DATA.WOUND_TIERS[woundTierIdx] : null;
    const ignoreStats = Boolean(char.wounds && char.wounds.ignoreStatMods);
    const ignoreSaves = Boolean(char.wounds && char.wounds.ignoreSaveMods);

    const empLoss = Math.floor((cyberResult ? cyberResult.totalHL : 0) / 10);

    let cpUsed = 0;
    for (const meta of DATA.STATS) {
      const k = meta.key;
      const base = Math.max(0, Number(char.stats && char.stats[k]) || 0);
      cpUsed += base;
      const mods = (char.statMods && Array.isArray(char.statMods[k])) ? char.statMods[k] : [];
      const modSum = mods.reduce((s, m) => s + (Number(m.value) || 0), 0);

      let current = base + modSum;
      let autoNote = [];

      if (k === "REF" && armorResult && armorResult.totalEV > 0) {
        current -= armorResult.totalEV;
        autoNote.push(`Броня EV −${armorResult.totalEV}`);
      }

      if (k === "EMP" && empLoss > 0) {
        current -= empLoss;
        autoNote.push(`Киберпсихоз −${empLoss}`);
      }

      if (!ignoreStats && woundTier) {
        if (woundTier.statRule === "ref-2" && k === "REF") {
          current -= 2;
          autoNote.push("Серьёзная рана −2");
        } else if (woundTier.statRule === "half" && (k === "REF" || k === "INT" || k === "COOL")) {
          current = Math.ceil(Math.max(0, current) / 2);
          autoNote.push("Крит. рана ÷2");
        } else if (woundTier.statRule === "third" && (k === "REF" || k === "INT" || k === "COOL")) {
          current = Math.ceil(Math.max(0, current) / 3);
          autoNote.push("Смерт. рана ÷3");
        }
      }

      statsOut[k] = {
        key: k,
        short: meta.short,
        name: meta.name,
        base,
        modSum,
        total: Math.max(0, current),
        autoNote,
      };
    }

    const empBaseWithMods = (Number(char.stats && char.stats.EMP) || 0) +
      ((char.statMods && Array.isArray(char.statMods.EMP)) ? char.statMods.EMP.reduce((s, m) => s + (Number(m.value) || 0), 0) : 0);
    const maxHumanity = Math.max(0, empBaseWithMods * 10);
    const lostHL = cyberResult ? cyberResult.totalHL : 0;
    const currentHumanity = Math.max(0, maxHumanity - lostHL);

    const stunPenalty = (!ignoreSaves && woundTier) ? woundTier.stunMod : 0;

    return {
      stats: statsOut,
      cpUsed,
      woundTierIdx,
      woundTier,
      stunPenalty,
      humanity: {
        current: currentHumanity,
        max: maxHumanity,
        lost: lostHL,
        empLoss,
        isCyberpsycho: currentHumanity <= 0 && maxHumanity > 0,
      },
    };
  }

  function getSkillRank(char, skillId) {
    const s = (char.skills || []).find((sk) => sk.id === skillId);
    return s ? (Number(s.rank) || 0) : 0;
  }

  function computeDerived(char, statsInfo, netrunInfo) {
    const s = statsInfo.stats;
    const ma = s.MA.total;
    const body = s.BODY.total;
    const ref = s.REF.total;

    const run = ma * 3;
    const leap = +(run / 4).toFixed(2);
    const lift = body * 40;
    const carry = body * 10;

    const stunSave = Math.max(0, body + statsInfo.stunPenalty);
    const deathSave = Math.max(0, body + statsInfo.stunPenalty);
    const btm = getBTM(body);
    const bdm = getBDM(body);

    const combatSense = (char.roleId === "solo" || char.secondaryRoleId === "solo")
      ? getSkillRank(char, "sa_combat_sense")
      : 0;
    const initMod = Number(char.initMod) || 0;
    const initiativeBonus = ref + combatSense + initMod;

    const netActionsPerTurn = netrunInfo ? netrunInfo.actionsPerTurn : 2;
    const netInitiativeBonus = netrunInfo ? (ref + netrunInfo.effSpeed) : ref;

    return {
      run,
      leap,
      lift,
      carry,
      stunSave,
      deathSave,
      btm,
      bdm,
      combatSense,
      initiativeBonus,
      netActionsPerTurn,
      netInitiativeBonus,
    };
  }

  function getActionsForDeckSpeed(speed, mode = "v035") {
    if (mode === "classic") return 1;
    if (speed <= 0) return 2;
    if (speed <= 2) return 3;
    if (speed <= 4) return 4;
    return 5;
  }

  function computeNetrun(char, statsInfo) {
    const nr = char.netrun || {};
    const deck = nr.deck || {};
    const mode = (char.settings && char.settings.netrunMode) || "v035";

    const ifaceRank = getSkillRank(char, "sa_interface");
    const ifaceHalf = Math.floor(ifaceRank / 2);

    const upg = deck.upgrades || {};
    const upgMem = (Number(upg.mem) || 0) * 10;
    const upgSpeed = Number(upg.speed) || 0;
    const upgDw = Number(upg.dw) || 0;
    const upgCg = Number(upg.cg) || 0;

    const loadedDemonPrograms = (nr.programs || [])
      .filter((p) => p.isDemon && p.loaded !== false)
      .reduce((sum, p) => sum + ((p.subprograms && p.subprograms.length) || 0), 0);

    const optIds = deck.options || [];
    const hasTrodes = optIds.includes("dopt_1"); // 'Trode-набор: -2 REF, -2 Interface
    const hasLowImp = optIds.includes("dopt_10"); // Low Impedance Cables: +1 Interface
    const hasAutoPunch = optIds.includes("dopt_15"); // Auto Punchout: -5 Init
    const hasDeadMan = optIds.includes("dopt_20"); // Dead Man's Handle: -3 actions

    const optionInterfaceMod = (hasTrodes ? -2 : 0) + (hasLowImp ? 1 : 0);
    const effectiveInterface = Math.max(0, ifaceRank + optionInterfaceMod);
    const effectiveInterfaceHalf = Math.floor(effectiveInterface / 2);

    const baseSpeed = Number(deck.speed) || 0;
    const effSpeed = baseSpeed + upgSpeed - (mode === "v035" ? loadedDemonPrograms : 0);
    const actionsPerTurn = getActionsForDeckSpeed(effSpeed, mode);

    const muMax = (Number(deck.mu) || 10) + upgMem;
    const dwTotal = (Number(deck.dw) || 2) + upgDw;

    let muUsed = 0;
    for (const p of nr.programs || []) {
      if (p.loaded === false) continue;
      muUsed += Number(p.mu) || 0;
    }
    for (const n of nr.nanocodes || []) {
      if (n.loaded === false) continue;
      muUsed += Number(n.mu) || 0;
    }

    const degObj = DATA.DEGRADATION_TIERS.find((d) => d.id === nr.degradationTier) || DATA.DEGRADATION_TIERS[0];
    const degPenalty = mode === "v035" ? degObj.penalty : 0;

    const alarmLevel = Math.max(0, Math.min(3, Number(nr.alarmLevel) || 0));
    const alarmRollPenalty = (mode === "v035" && alarmLevel >= 1) ? -1 : 0;

    const tempoObj = DATA.NET_TEMPOS.find((t) => t.id === nr.targetTempo) || DATA.NET_TEMPOS[0];

    return {
      mode,
      ifaceRank,
      ifaceHalf,
      effectiveInterface,
      effectiveInterfaceHalf,
      optionInterfaceMod,
      hasTrodes,
      hasAutoPunch,
      hasDeadMan,
      baseSpeed,
      effSpeed,
      actionsPerTurn,
      loadedDemonPrograms,
      muMax,
      muUsed,
      muFree: muMax - muUsed,
      dwTotal,
      codeGate: upgCg,
      degPenalty,
      alarmLevel,
      alarmRollPenalty,
      tempoPenalty: tempoObj.penalty,
    };
  }

  function calcCustomProgram({ functions = [], options = [], str = 3, isSelfDev = false }) {
    const fnDiff = functions.reduce((s, f) => s + (Number(f.diff) || 0), 0);
    const optDiff = options.reduce((s, o) => s + (Number(o.diff) || 0), 0);
    const strength = Math.max(1, Math.min(10, Number(str) || 1));
    const totalDiff = fnDiff + optDiff + strength;

    let mu = 1;
    if (totalDiff >= 41) mu = 7;
    else if (totalDiff >= 36) mu = 6;
    else if (totalDiff >= 31) mu = 5;
    else if (totalDiff >= 26) mu = 4;
    else if (totalDiff >= 21) mu = 3;
    else if (totalDiff >= 16) mu = 2;

    const maxMult = functions.length ? Math.max(...functions.map((f) => Number(f.mult) || 1)) : 1;
    const marketCost = totalDiff * 10 * maxMult;
    const selfCost = Math.round(marketCost / 2);
    const hours = totalDiff * 6;

    return {
      totalDiff,
      mu,
      maxMult,
      marketCost,
      selfCost,
      effectiveCost: isSelfDev ? selfCost : marketCost,
      hours,
    };
  }

  function computeSkillPoints(char, statsInfo) {
    const roleId = char.roleId;
    const role = DATA.ROLES.find((r) => r.id === roleId);
    const secRole = DATA.ROLES.find((r) => r.id === char.secondaryRoleId);
    const roleCap = Number(char.settings && char.settings.rolePointsCap) || 40;
    const useRefInt = !char.settings || char.settings.pickupUseRefInt !== false;
    const pickupCap = useRefInt
      ? ((Number(char.stats && char.stats.INT) || 0) + (Number(char.stats && char.stats.REF) || 0))
      : (Number(char.settings && char.settings.pickupPointsCap) || 15);

    const roleSkillIds = new Set();
    if (role) {
      roleSkillIds.add(role.specialAbilityId);
      role.skills.forEach((id) => roleSkillIds.add(id));
    }
    if (secRole) {
      roleSkillIds.add(secRole.specialAbilityId);
      secRole.skills.forEach((id) => roleSkillIds.add(id));
    }

    let roleUsed = 0;
    let pickupUsed = 0;
    for (const sk of char.skills || []) {
      const rank = Number(sk.rank) || 0;
      if (rank <= 0) continue;
      if (sk.isRole || roleSkillIds.has(sk.id)) {
        roleUsed += rank;
      } else {
        pickupUsed += rank;
      }
    }

    return { roleUsed, roleCap, pickupUsed, pickupCap, roleSkillIds };
  }

  function computeEncumbrance(char, derived) {
    const gearWt = (char.gear || []).reduce((s, g) => s + ((Number(g.wt) || 0) * (Number(g.qty) || 1)), 0);
    const armorWt = (char.armor || []).filter((a) => a.worn).reduce((s, a) => s + (Number(a.wt) || 0), 0);
    const wpnWt = (char.weapons || []).reduce((s, w) => s + (Number(w.wt) || 0), 0);
    const totalWeight = +(gearWt + armorWt + wpnWt).toFixed(2);
    const carry = derived ? derived.carry : 0;
    const lift = derived ? derived.lift : 0;
    let status = "Норма";
    if (lift > 0 && totalWeight > lift) status = "Невозможно нести (> Подъёма)";
    else if (carry > 0 && totalWeight > carry) status = "Перегруз (> Переноски)";

    return { totalWeight, carry, lift, status };
  }

  function computeAll(char) {
    const enableLayerEV = !char.settings || char.settings.enableLayerEV !== false;
    const armor = computeArmorZones(char.armor, enableLayerEV);
    const cyber = computeCybernetics(char.cybernetics);
    const statsInfo = computeStats(char, armor, cyber);
    const netrun = computeNetrun(char, statsInfo);
    const derived = computeDerived(char, statsInfo, netrun);
    const skillPoints = computeSkillPoints(char, statsInfo);
    const encumbrance = computeEncumbrance(char, derived);
    return { armor, cyber, statsInfo, netrun, derived, skillPoints, encumbrance };
  }

  return {
    getBTM,
    getBDM,
    getArmorLayerBonus,
    computeArmorZones,
    computeCybernetics,
    getHighestWoundTier,
    computeStats,
    computeDerived,
    getActionsForDeckSpeed,
    computeNetrun,
    calcCustomProgram,
    computeSkillPoints,
    computeEncumbrance,
    computeAll,
  };
})();
