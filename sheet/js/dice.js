// Dice engine (supports EN 'd' & RU 'к', CP2020 exploding 1d10, Netrun v0.35 roll-under) & Roll Log.
window.CP2020 = window.CP2020 || {};

window.CP2020.Dice = (function () {
  const DATA = window.CP2020.RULES_DATA;
  const LOG_LIMIT = 60;
  let log = [];
  const listeners = new Set();

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function d(sides) {
    return randInt(1, sides);
  }

  function notify(latestEntry) {
    listeners.forEach((cb) => {
      try {
        cb(log, latestEntry);
      } catch (e) {
        console.error(e);
      }
    });
  }

  function pushLog(entry) {
    const item = {
      id: Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      time: new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      ...entry,
    };
    log = [item, ...log].slice(0, LOG_LIMIT);
    notify(item);
    return item;
  }

  function lookupFumble(tableKey, roll10) {
    const tbl = (DATA.FUMBLES && DATA.FUMBLES[tableKey]) || DATA.FUMBLES.combat;
    const found = tbl.find((row) => roll10 >= row.min && roll10 <= row.max);
    return found ? found.text : "Критическая ошибка";
  }

  /**
   * Evaluates simple dice expressions like "2d6+1", "2к6", "(1к6/2)-1", "1d6/2", "3d6*10"
   */
  function evalExpression(exprRaw) {
    const expr = String(exprRaw || "0").trim();
    if (!expr || expr === "-" || expr === "—") {
      return { total: 0, detail: "0", rolls: [] };
    }
    const pureNum = Number(expr.replace(",", "."));
    if (!Number.isNaN(pureNum)) {
      return { total: pureNum, detail: String(pureNum), rolls: [] };
    }

    const rolls = [];
    // Normalize Russian 'к'/'К' to 'd', comma to dot, 'х'/'×' to '*'
    let norm = expr
      .replace(/[кКdD]/g, "d")
      .replace(/[х×]/g, "*")
      .replace(/,/g, ".")
      .replace(/[^0-9d+\-*/().\s]/g, "");

    norm = norm.replace(/(\d*)d(\d+)/gi, (_, cntS, sidesS) => {
      const cnt = Math.min(50, Math.max(1, parseInt(cntS || "1", 10)));
      const sides = Math.min(1000, Math.max(2, parseInt(sidesS, 10)));
      const parts = [];
      let sum = 0;
      for (let i = 0; i < cnt; i++) {
        const v = d(sides);
        parts.push(v);
        sum += v;
      }
      rolls.push(`${cnt}d${sides}[${parts.join("+")}]`);
      return String(sum);
    });

    try {
      // Safe arithmetic evaluation of strictly numeric expression
      if (!/^[0-9+\-*/().\s]+$/.test(norm)) {
        return { total: 0, detail: expr, rolls };
      }
      const val = Function(`"use strict"; return (${norm});`)();
      const rounded = Math.max(0, Math.round(Number(val) || 0));
      return {
        total: rounded,
        detail: rolls.length ? `${expr} → ${rolls.join(", ")} = ${rounded}` : `${expr} = ${rounded}`,
        rolls,
      };
    } catch (_) {
      return { total: 0, detail: expr, rolls };
    }
  }

  /**
   * CP2020 1D10 check with open-ended 10s and optional fumble on 1
   */
  function rollD10Check({
    label = "Проверка",
    stat = 0,
    skill = 0,
    mod = 0,
    target = null,
    explode = true,
    fumbleTable = "netrun",
    isOpposed = false,
  }) {
    const first = d(10);
    const diceParts = [first];
    let diceTotal = first;
    let badge = "normal";
    let extraNote = "";

    if (first === 10 && explode) {
      badge = "crit";
      let next = d(10);
      diceParts.push(next);
      diceTotal += next;
      while (next === 10 && diceParts.length < 6) {
        next = d(10);
        diceParts.push(next);
        diceTotal += next;
      }
      extraNote = "КРИТИЧЕСКИЙ УСПЕХ (взрыв на 10)!";
    } else if (first === 1) {
      badge = "fumble";
      const fRoll = d(10);
      if (fumbleTable === "netrun" || fumbleTable === "micronet") {
        extraNote = `ФАМБЛ (${fRoll}): ${lookupFumble(fumbleTable, fRoll)}`;
      } else {
        diceTotal = 1 - fRoll;
        diceParts.push(-fRoll);
        extraNote = `ФАМБЛ (${fRoll}): ${lookupFumble(fumbleTable, fRoll)}`;
      }
    }

    const total = Number(stat) + Number(skill) + Number(mod) + diceTotal;
    let outcome = null;
    if (target !== null && target !== undefined && target !== "") {
      const tgt = Number(target);
      outcome = isOpposed ? total > tgt : total >= tgt;
    }

    const modSign = Number(mod) >= 0 ? `+${Number(mod)}` : `${Number(mod)}`;
    const breakdown = `1D10(${diceParts.join("+")}) + Стат(${stat}) + Навык(${skill})${mod !== 0 ? ` ${modSign}` : ""} = ${total}`;

    return pushLog({
      type: "check",
      label,
      total,
      target,
      outcome,
      badge,
      breakdown,
      note: extraNote,
    });
  }

  /**
   * Нетран v0.35 § 2.5: Roll-under check (1D10 <= target). Natural 1 is ALWAYS success (no fumble). Natural 10 is normal failure.
   */
  function rollUnder({ label = "Бросок 1D10 ≤ N", target = 5, mod = 0 }) {
    const r = d(10);
    const effTarget = Number(target) + Number(mod);
    const success = r <= effTarget;
    const badge = success ? (r === 1 ? "crit" : "success") : "fail";
    const note = r === 1
      ? "Натуральная «1» на броске «не выше» — успех (фамбла нет, § 2.5)."
      : r === 10
        ? "Натуральная «10» на броске «не выше» — обычный провал (§ 2.5)."
        : "";

    return pushLog({
      type: "under",
      label,
      total: r,
      target: effTarget,
      outcome: success,
      badge,
      breakdown: `1D10(${r}) ≤ Порог(${target}${mod !== 0 ? (mod >= 0 ? `+${mod}` : mod) : ""} = ${effTarget})`,
      note,
    });
  }

  function rollFormula({ label = "Бросок", expr = "1d6" }) {
    const res = evalExpression(expr);
    return pushLog({
      type: "formula",
      label,
      total: res.total,
      badge: "normal",
      breakdown: res.detail,
      note: "",
    });
  }

  function rollHitLocation() {
    const r = d(10);
    const loc = DATA.HIT_LOCATIONS.find((h) => h.rolls.includes(r)) || DATA.HIT_LOCATIONS[1];
    return { roll: r, loc };
  }

  function rollCP9d10() {
    const rolls = [];
    for (let i = 0; i < 9; i++) {
      let v = d(10);
      while (v <= 2) v = d(10);
      rolls.push(v);
    }
    const total = rolls.reduce((a, b) => a + b, 0);
    pushLog({
      type: "cp",
      label: "Очки характеристик (9D10, переброс 1–2)",
      total,
      badge: "normal",
      breakdown: `[${rolls.join(", ")}] = ${total}`,
      note: "",
    });
    return { total, rolls };
  }

  function getLog() {
    return log;
  }

  function clearLog() {
    log = [];
    notify(null);
  }

  function subscribe(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  return {
    d,
    randInt,
    evalExpression,
    rollD10Check,
    rollUnder,
    rollFormula,
    rollHitLocation,
    rollCP9d10,
    lookupFumble,
    pushLog,
    getLog,
    clearLog,
    subscribe,
  };
})();
