// UI Sections: Skills, Weapons & FNFF Combat Calculator, Armor, Cybernetics, Gear, and Vehicles.
window.CP2020 = window.CP2020 || {};

window.CP2020.UISections = (function () {
  const DATA = window.CP2020.RULES_DATA;
  const CAT = window.CP2020.CATALOG;
  const Rules = window.CP2020.Rules;
  const Dice = window.CP2020.Dice;
  const Store = window.CP2020.Store;
  const UI = window.CP2020.UI;

  let skillSearchQuery = "";

  // -------------------- 1. SKILLS --------------------
  function openCustomSkillModal(char) {
    const bodyHtml = `
      <div class="grid-2">
        <div class="field"><label class="field-label">Название (RU)</label><input id="sk-ru" class="input input-sm" type="text" placeholder="Например: Пилотирование дрона" /></div>
        <div class="field"><label class="field-label">Подпись (EN / доп.)</label><input id="sk-en" class="input input-sm" type="text" placeholder="Drone Pilot" /></div>
        <div class="field">
          <label class="field-label">Характеристика</label>
          <select id="sk-stat" class="select select-sm">
            ${DATA.STATS.map((s) => `<option value="${s.key}">${s.short} (${s.name})</option>`).join("")}
            <option value="SA">Особая способность</option>
          </select>
        </div>
        <div class="field"><label class="field-label">Множитель ОУ (IP)</label><input id="sk-mult" class="input input-sm mono" type="number" min="1" max="5" value="1" /></div>
      </div>
      <div class="inline-row small" style="margin-top:10px;">
        <label><input id="sk-role" type="checkbox" /> Считать ролевым умением</label>
      </div>
    `;
    UI.openDialog({
      title: "Добавить своё умение",
      bodyHtml,
      footHtml: `<button type="button" class="btn btn-sm" id="sk-cancel">Отмена</button><button type="button" class="btn btn-sm btn-primary" id="sk-add">Добавить</button>`,
      onMount(body, foot, close) {
        foot.querySelector("#sk-cancel").addEventListener("click", close);
        foot.querySelector("#sk-add").addEventListener("click", () => {
          const ru = body.querySelector("#sk-ru").value.trim();
          if (!ru) return;
          const en = body.querySelector("#sk-en").value.trim();
          const stat = body.querySelector("#sk-stat").value;
          const ipMult = Math.max(1, parseInt(body.querySelector("#sk-mult").value, 10) || 1);
          const isRole = body.querySelector("#sk-role").checked;
          char.skills.push({
            id: Store.uid("sk"),
            ru,
            en,
            stat,
            governStat: stat === "SA" ? "INT" : stat,
            ipMult,
            isSpecial: stat === "SA",
            rank: 0,
            ip: 0,
            chipped: false,
            isRole,
            custom: true,
          });
          Store.save("skills");
          close();
        });
      },
    });
  }

  function renderSkills(char, calc) {
    const container = document.getElementById("sec-skills");
    if (!container) return;

    const sp = calc.skillPoints;
    const onlyRanked = Boolean(char.settings && char.settings.showOnlyRankedSkills);
    const categories = [
      { key: "SA", title: "Особые способности" },
      { key: "INT", title: "Интеллект (ИНТ)" },
      { key: "REF", title: "Рефлексы (РЕФ)" },
      { key: "TECH", title: "Техника (ТЕХ)" },
      { key: "COOL", title: "Хладнокровие (ХЛАД)" },
      { key: "EMP", title: "Эмпатия (ЭМП)" },
      { key: "BODY", title: "Тип тела (ТЕЛ)" },
      { key: "ATTR", title: "Привлекательность (ПРИВ)" },
    ];

    const roleOver = sp.roleUsed > sp.roleCap;
    const pickOver = sp.pickupUsed > sp.pickupCap;

    const toolsHtml = `
      <span class="badge ${roleOver ? "badge-danger" : "badge-cyan"} mono">Ролевые: ${sp.roleUsed} / ${sp.roleCap}</span>
      <span class="badge ${pickOver ? "badge-danger" : "badge-green"} mono">Свободные: ${sp.pickupUsed} / ${sp.pickupCap}</span>
      <button type="button" class="btn btn-xs btn-cyan" id="btn-add-skill">+ Свой навык</button>
    `;

    const catCardsHtml = categories.map((cat) => {
      const sks = (char.skills || []).filter((s) => s.stat === cat.key);
      if (!sks.length) return "";
      const rowsHtml = sks.map((sk) => {
        const isRoleSk = sk.isRole || sp.roleSkillIds.has(sk.id);
        const govKey = sk.governStat || sk.stat;
        const statVal = calc.statsInfo.stats[govKey] ? calc.statsInfo.stats[govKey].total : 0;
        const total = statVal + (Number(sk.rank) || 0);
        const hiddenByRank = onlyRanked && (Number(sk.rank) || 0) <= 0;
        const hiddenBySearch = skillSearchQuery && !(`${sk.ru} ${sk.en}`.toLowerCase().includes(skillSearchQuery.toLowerCase()));
        return `
          <div class="skill-row ${isRoleSk ? "role-skill" : ""} ${(Number(sk.rank) || 0) > 0 ? "ranked" : ""}" data-sk-row="${UI.esc(sk.id)}" ${hiddenByRank || hiddenBySearch ? "hidden" : ""}>
            <button type="button" class="btn btn-xs" data-roll-sk="${UI.esc(sk.id)}" title="Бросок: 1D10 + ${govKey}(${statVal}) + Навык(${sk.rank}) = ${total}">🎲</button>
            <div class="skill-name-wrap">
              <span class="skill-name" title="${UI.esc(sk.ru)} (${UI.esc(sk.en)})">
                ${isRoleSk ? "★ " : ""}${UI.esc(sk.ru)}${sk.ipMult > 1 ? ` <span class="muted small">(×${sk.ipMult})</span>` : ""}
              </span>
              <span class="skill-sub">${UI.esc(sk.en)} · [${govKey} ${statVal} + ${sk.rank} = <b>${total}</b>]</span>
            </div>
            <input type="number" class="input input-sm input-num" style="width:52px;" min="0" max="15" value="${sk.rank}" data-sk-rank="${UI.esc(sk.id)}" title="Ранг навыка" />
            <input type="number" class="input input-sm input-num" style="width:52px;" min="0" value="${sk.ip || 0}" data-sk-ip="${UI.esc(sk.id)}" title="Очки улучшения (IP)" />
            <label class="center small" title="Установлен чип навыка"><input type="checkbox" data-sk-chip="${UI.esc(sk.id)}" ${sk.chipped ? "checked" : ""} /> Ч</label>
          </div>
        `;
      }).join("");

      return `
        <div class="skill-cat-card">
          <div class="skill-cat-head"><span>${UI.esc(cat.title)}</span><span class="small muted">Бросок / Навык / Ранг / ОУ / Чип</span></div>
          <div>${rowsHtml}</div>
        </div>
      `;
    }).join("");

    container.innerHTML = `
      ${UI.renderSectionHeader("skills", "Умения и Особые способности", toolsHtml, char)}
      <div class="section-body">
        <div class="inline-row" style="margin-bottom:12px; justify-content:space-between;">
          <div class="inline-row" style="flex:1 1 280px;">
            <input id="sk-search" class="input input-sm" style="max-width:300px;" type="search" placeholder="Поиск умения (RU / EN)..." value="${UI.esc(skillSearchQuery)}" />
            <label class="small inline-row"><input id="sk-only-ranked" type="checkbox" ${onlyRanked ? "checked" : ""} /> Только изученные (&gt; 0)</label>
          </div>
          <div class="inline-row">
            <label class="small muted" for="inp-gen-ip">Общие ОУ (IP):</label>
            <input id="inp-gen-ip" class="input input-sm input-num" type="number" min="0" value="${Number(char.generalIP) || 0}" />
          </div>
        </div>
        <div class="skill-cat-grid">${catCardsHtml}</div>
      </div>
    `;

    UI.bindSectionCollapse(container, "skills", char);

    container.querySelector("#btn-add-skill").addEventListener("click", () => openCustomSkillModal(char));

    const searchInp = container.querySelector("#sk-search");
    searchInp.addEventListener("input", (e) => {
      skillSearchQuery = e.target.value;
      const q = skillSearchQuery.trim().toLowerCase();
      container.querySelectorAll("[data-sk-row]").forEach((row) => {
        const sk = char.skills.find((s) => s.id === row.dataset.skRow);
        if (!sk) return;
        const hideRank = onlyRanked && (Number(sk.rank) || 0) <= 0;
        const hideSearch = q && !(`${sk.ru} ${sk.en}`.toLowerCase().includes(q));
        row.hidden = Boolean(hideRank || hideSearch);
      });
    });

    container.querySelector("#sk-only-ranked").addEventListener("change", (e) => {
      char.settings.showOnlyRankedSkills = e.target.checked;
      Store.save("skills");
    });

    container.querySelector("#inp-gen-ip").addEventListener("change", (e) => {
      char.generalIP = Math.max(0, parseInt(e.target.value, 10) || 0);
      Store.save("skills_silent");
    });

    container.querySelectorAll("[data-roll-sk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sk = char.skills.find((s) => s.id === btn.dataset.rollSk);
        if (!sk) return;
        const govKey = sk.governStat || sk.stat;
        const statVal = calc.statsInfo.stats[govKey] ? calc.statsInfo.stats[govKey].total : 0;
        Dice.rollD10Check({
          label: `Навык: ${sk.ru}`,
          stat: statVal,
          skill: Number(sk.rank) || 0,
          fumbleTable: (govKey === "TECH") ? "netrun" : "combat",
        });
      });
    });

    container.querySelectorAll("[data-sk-rank]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const sk = char.skills.find((s) => s.id === inp.dataset.skRank);
        if (!sk) return;
        sk.rank = Math.max(0, Math.min(15, parseInt(inp.value, 10) || 0));
        Store.save("skills");
      });
    });

    container.querySelectorAll("[data-sk-ip]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const sk = char.skills.find((s) => s.id === inp.dataset.skIp);
        if (!sk) return;
        sk.ip = Math.max(0, parseInt(inp.value, 10) || 0);
        Store.save("skills");
      });
    });

    container.querySelectorAll("[data-sk-chip]").forEach((chk) => {
      chk.addEventListener("change", () => {
        const sk = char.skills.find((s) => s.id === chk.dataset.skChip);
        if (!sk) return;
        sk.chipped = chk.checked;
        Store.save("skills");
      });
    });
  }

  // -------------------- 2. WEAPONS & COMBAT CALCULATOR --------------------
  function addWeaponToChar(char, w) {
    const shots = Math.max(0, parseInt(w.shots, 10) || 0);
    char.weapons.push({
      id: Store.uid("wpn"),
      name: w.name || "Оружие",
      type: w.type || "P",
      wa: w.wa || "+0",
      conc: w.conc || "Кур",
      avail: w.avail || "О",
      damage: w.damage || "2d6",
      ammo: w.ammo || "9mm",
      shots,
      roundsLeft: shots,
      rof: w.rof || "2",
      rel: w.rel || "ОБ",
      range: w.range || "50m",
      cost: Number(w.cost) || 0,
      wt: Number(w.wt) || 1,
      notes: w.notes || (w.source ? `Источник: ${w.source}` : ""),
    });
    Store.save("weapons");
  }

  function openWeaponEditor(char, existing = null) {
    const w = existing || {
      name: "", type: "P", wa: "+0", conc: "Кур", avail: "О",
      damage: "2d6+1", ammo: "9mm", shots: 12, rof: "2", rel: "ОБ", range: "50m", cost: 300, wt: 1, notes: "",
    };
    const bodyHtml = `
      <div class="grid-3">
        <div class="field" style="grid-column:span 2;"><label class="field-label">Название</label><input id="we-name" class="input input-sm" value="${UI.esc(w.name)}" /></div>
        <div class="field"><label class="field-label">Тип (P/SMG/RIF/SHT/HVY/MEL)</label><input id="we-type" class="input input-sm" value="${UI.esc(w.type)}" /></div>
        <div class="field"><label class="field-label">Точность (WA)</label><input id="we-wa" class="input input-sm mono" value="${UI.esc(w.wa)}" /></div>
        <div class="field"><label class="field-label">Скрытность</label><input id="we-conc" class="input input-sm" value="${UI.esc(w.conc)}" /></div>
        <div class="field"><label class="field-label">Доступность</label><input id="we-avail" class="input input-sm" value="${UI.esc(w.avail)}" /></div>
        <div class="field"><label class="field-label">Урон</label><input id="we-dmg" class="input input-sm mono" value="${UI.esc(w.damage)}" /></div>
        <div class="field"><label class="field-label">Калибр / Патрон</label><input id="we-ammo" class="input input-sm" value="${UI.esc(w.ammo)}" /></div>
        <div class="field"><label class="field-label">Обойма (#Патр)</label><input id="we-shots" class="input input-sm mono" type="number" min="0" value="${Number(w.shots) || 0}" /></div>
        <div class="field"><label class="field-label">Темп (ROF)</label><input id="we-rof" class="input input-sm mono" value="${UI.esc(w.rof)}" /></div>
        <div class="field"><label class="field-label">Надёжность</label><input id="we-rel" class="input input-sm" value="${UI.esc(w.rel)}" /></div>
        <div class="field"><label class="field-label">Дистанция</label><input id="we-range" class="input input-sm" value="${UI.esc(w.range)}" /></div>
        <div class="field"><label class="field-label">Цена (eb)</label><input id="we-cost" class="input input-sm mono" type="number" min="0" value="${Number(w.cost) || 0}" /></div>
        <div class="field"><label class="field-label">Вес (кг)</label><input id="we-wt" class="input input-sm mono" type="number" step="0.1" min="0" value="${Number(w.wt) || 0}" /></div>
        <div class="field" style="grid-column:span 3;"><label class="field-label">Примечания</label><input id="we-notes" class="input input-sm" value="${UI.esc(w.notes)}" /></div>
      </div>
    `;
    UI.openDialog({
      title: existing ? `Редактировать: ${w.name}` : "Новое оружие",
      bodyHtml,
      footHtml: `<button type="button" class="btn btn-sm" id="we-cancel">Отмена</button><button type="button" class="btn btn-sm btn-primary" id="we-save">Сохранить</button>`,
      onMount(body, foot, close) {
        foot.querySelector("#we-cancel").addEventListener("click", close);
        foot.querySelector("#we-save").addEventListener("click", () => {
          const obj = {
            name: body.querySelector("#we-name").value.trim() || "Оружие",
            type: body.querySelector("#we-type").value.trim() || "P",
            wa: body.querySelector("#we-wa").value.trim() || "+0",
            conc: body.querySelector("#we-conc").value.trim() || "-",
            avail: body.querySelector("#we-avail").value.trim() || "О",
            damage: body.querySelector("#we-dmg").value.trim() || "1d6",
            ammo: body.querySelector("#we-ammo").value.trim() || "-",
            shots: Math.max(0, parseInt(body.querySelector("#we-shots").value, 10) || 0),
            rof: body.querySelector("#we-rof").value.trim() || "1",
            rel: body.querySelector("#we-rel").value.trim() || "ОБ",
            range: body.querySelector("#we-range").value.trim() || "50m",
            cost: Math.max(0, parseInt(body.querySelector("#we-cost").value, 10) || 0),
            wt: Math.max(0, parseFloat(body.querySelector("#we-wt").value) || 0),
            notes: body.querySelector("#we-notes").value.trim(),
          };
          if (existing) {
            Object.assign(existing, obj);
            existing.roundsLeft = Math.min(existing.roundsLeft ?? obj.shots, obj.shots);
            Store.save("weapons");
          } else {
            addWeaponToChar(char, obj);
          }
          close();
        });
      },
    });
  }

  function guessWeaponSkillId(wpn) {
    const t = String(wpn.type || "").toUpperCase();
    if (t.includes("SMG")) return "ref_smg";
    if (t.includes("RIF") || t.includes("SHT") || t.includes("SG")) return "ref_rifle";
    if (t.includes("HVY")) return "ref_heavy";
    if (t.includes("BOW")) return "ref_archery";
    if (t.includes("MEL") || t.includes("SWD") || t.includes("KN")) return "ref_melee";
    return "ref_handgun";
  }

  function openCombatCalculatorModal(char, calc) {
    const wpns = char.weapons || [];
    const refVal = calc.statsInfo.stats.REF.total;
    const combatSkills = (char.skills || []).filter((s) => ["ref_handgun", "ref_smg", "ref_rifle", "ref_heavy", "ref_archery", "ref_melee", "ref_brawling", "ref_fencing", "ref_ma1", "ref_ma2", "ref_ma3"].includes(s.id));

    const bodyHtml = `
      <div class="grid-2" style="margin-bottom:10px;">
        <div class="field">
          <label class="field-label">Оружие персонажа</label>
          <select id="cc-wpn" class="select select-sm">
            ${wpns.length ? wpns.map((w, i) => `<option value="${i}">${UI.esc(w.name)} (${UI.esc(w.damage)}, WA ${UI.esc(w.wa)}, патр: ${w.roundsLeft}/${w.shots})</option>`).join("") : `<option value="-1">— Нет оружия (ручной расчёт) —</option>`}
          </select>
        </div>
        <div class="field">
          <label class="field-label">Навык боя (РЕФ = ${refVal})</label>
          <select id="cc-skill" class="select select-sm">
            ${combatSkills.map((s) => `<option value="${s.id}">${UI.esc(s.ru)} (${s.rank})</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="grid-3" style="margin-bottom:10px;">
        <div class="field">
          <label class="field-label">Дистанция (сложность)</label>
          <select id="cc-range" class="select select-sm">
            ${DATA.RANGES.map((r) => `<option value="${r.diff}">${UI.esc(r.label)} — DIFF ${r.diff}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label class="field-label">Режим огня</label>
          <select id="cc-firemode" class="select select-sm">
            <option value="single">Одиночный выстрел (1 патр.)</option>
            <option value="burst">Очередь 3 выстрела (+3 на близкой/средней)</option>
            <option value="full">Автоогонь (Полная очередь, +1 за каждые 10 патр.)</option>
            <option value="supp">Подавляющий огонь</option>
          </select>
        </div>
        <div class="field">
          <label class="field-label">Выстрелов в очереди / Доп. мод</label>
          <div class="inline-row">
            <input id="cc-rounds" class="input input-sm input-num" type="number" min="1" max="50" value="1" title="Число патронов за атаку" />
            <input id="cc-mod" class="input input-sm input-num" type="number" value="0" title="Прочие модификаторы (+прицел, -укрытие/бег)" />
          </div>
        </div>
      </div>

      <div id="cc-summary" class="subcard" style="margin-bottom:10px;"></div>
      <div id="cc-result" class="subcard" style="background:var(--bg-input); min-height:74px;">Нажмите «Выстрел» для броска атаки, локации и урона.</div>
    `;

    UI.openDialog({
      title: "Боевой калькулятор (FNFF 2020)",
      bodyHtml,
      wide: true,
      footHtml: `<button type="button" class="btn btn-sm" id="cc-close">Закрыть</button><button type="button" class="btn btn-sm btn-primary" id="cc-fire">🎯 Выстрел / Атака</button>`,
      onMount(body, foot, close) {
        const wSel = body.querySelector("#cc-wpn");
        const sSel = body.querySelector("#cc-skill");
        const rSel = body.querySelector("#cc-range");
        const fSel = body.querySelector("#cc-firemode");
        const rInp = body.querySelector("#cc-rounds");
        const mInp = body.querySelector("#cc-mod");
        const sumEl = body.querySelector("#cc-summary");
        const resEl = body.querySelector("#cc-result");

        function syncSkillFromWeapon() {
          const wi = parseInt(wSel.value, 10);
          if (wi >= 0 && wpns[wi]) {
            sSel.value = guessWeaponSkillId(wpns[wi]);
          }
        }

        function refreshSummary() {
          const wi = parseInt(wSel.value, 10);
          const w = wi >= 0 ? wpns[wi] : null;
          const sk = char.skills.find((s) => s.id === sSel.value);
          const skRank = sk ? (Number(sk.rank) || 0) : 0;
          const waNum = w ? (parseInt(String(w.wa).replace(/[^\d+\-]/g, ""), 10) || 0) : 0;
          const diff = parseInt(rSel.value, 10) || 15;
          const mode = fSel.value;
          const rds = Math.max(1, parseInt(rInp.value, 10) || 1);
          let modeMod = 0;
          if (mode === "burst" && diff <= 20) modeMod = 3;
          else if (mode === "full") modeMod = diff <= 15 ? Math.floor(rds / 10) : -Math.floor(rds / 10);
          const customMod = parseInt(mInp.value, 10) || 0;
          const totalBonus = refVal + skRank + waNum + modeMod + customMod;

          sumEl.innerHTML = `
            <div class="inline-row" style="justify-content:space-between;">
              <span>Формула: <b class="mono">РЕФ(${refVal}) + ${UI.esc(sk ? sk.ru : "Навык")}(${skRank}) + WA(${waNum >= 0 ? "+" + waNum : waNum})${modeMod ? ` + Режим(${modeMod >= 0 ? "+" + modeMod : modeMod})` : ""}${customMod ? ` + Мод(${customMod >= 0 ? "+" + customMod : customMod})` : ""} + 1D10</b></span>
              <span>Итоговый бонус: <b class="mono text-cyan">${totalBonus >= 0 ? "+" + totalBonus : totalBonus}</b> против <b>DIFF ${diff}</b></span>
            </div>
          `;
        }

        wSel.addEventListener("change", () => { syncSkillFromWeapon(); refreshSummary(); });
        [sSel, rSel, fSel, rInp, mInp].forEach((el) => el.addEventListener("change", refreshSummary));
        fSel.addEventListener("change", () => {
          if (fSel.value === "single") rInp.value = 1;
          else if (fSel.value === "burst") rInp.value = 3;
          else if (fSel.value === "full") rInp.value = 10;
        });

        syncSkillFromWeapon();
        refreshSummary();

        foot.querySelector("#cc-close").addEventListener("click", close);
        foot.querySelector("#cc-fire").addEventListener("click", () => {
          const wi = parseInt(wSel.value, 10);
          const w = wi >= 0 ? wpns[wi] : null;
          const sk = char.skills.find((s) => s.id === sSel.value);
          const skRank = sk ? (Number(sk.rank) || 0) : 0;
          const waNum = w ? (parseInt(String(w.wa).replace(/[^\d+\-]/g, ""), 10) || 0) : 0;
          const diff = parseInt(rSel.value, 10) || 15;
          const mode = fSel.value;
          const rds = Math.max(1, parseInt(rInp.value, 10) || 1);
          let modeMod = 0;
          if (mode === "burst" && diff <= 20) modeMod = 3;
          else if (mode === "full") modeMod = diff <= 15 ? Math.floor(rds / 10) : -Math.floor(rds / 10);
          const customMod = parseInt(mInp.value, 10) || 0;

          if (w && w.shots > 0) {
            w.roundsLeft = Math.max(0, (Number(w.roundsLeft) || 0) - rds);
            Store.save("weapons");
          }

          const hitRes = Dice.rollD10Check({
            label: `Выстрел: ${w ? w.name : "Атака"}`,
            stat: refVal,
            skill: skRank,
            mod: waNum + modeMod + customMod,
            target: diff,
            fumbleTable: "combat",
          });

          const hit = hitRes.outcome;
          let hitsCount = hit ? 1 : 0;
          if (hit && mode === "burst") hitsCount = Math.min(3, Dice.randInt(1, 3));
          else if (hit && mode === "full") hitsCount = Math.min(rds, Math.max(1, hitRes.total - diff + 1));

          const dmgLines = [];
          const dmgExpr = (w && w.damage) ? w.damage.replace(/[*]/g, "") : "2d6";
          if (hit) {
            for (let hi = 0; hi < Math.min(hitsCount, 6); hi++) {
              const locRes = Dice.rollHitLocation();
              const dmg = Dice.evalExpression(dmgExpr);
              dmgLines.push(`Попадание #${hi + 1}: <b>${locRes.loc.label}</b> (${locRes.roll}) — урон <b class="mono text-amber">${dmg.total}</b> <span class="small muted">(${dmg.detail})</span>`);
            }
          }

          resEl.innerHTML = `
            <div style="margin-bottom:6px;">
              <span class="badge ${hit ? "badge-green" : "badge-danger"}">${hit ? `ПОПАДАНИЕ (${hitsCount} пул.)` : "ПРОМАХ"}</span>
              <span class="mono small" style="margin-left:6px;">${UI.esc(hitRes.breakdown)} против ${diff}</span>
            </div>
            ${hitRes.note ? `<div class="badge badge-danger" style="margin-bottom:6px;">${UI.esc(hitRes.note)}</div>` : ""}
            <div class="small">${dmgLines.join("<br>") || "Цель не поражена."}</div>
          `;
        });
      },
    });
  }

  function renderWeapons(char, calc) {
    const container = document.getElementById("sec-weapons");
    if (!container) return;

    const totalCost = (char.weapons || []).reduce((s, w) => s + (Number(w.cost) || 0), 0)
      + (char.ammoStash || []).reduce((s, a) => s + (Number(a.cost) || 0), 0);

    const toolsHtml = `
      <span class="badge mono">Итого: ${UI.formatMoney(totalCost)}</span>
      <button type="button" class="btn btn-xs btn-primary" id="btn-combat-calc">🎯 Боевой калькулятор</button>
      <button type="button" class="btn btn-xs btn-cyan" id="btn-wpn-catalog">+ Из каталога (${CAT.weapons.weapons.length})</button>
      <button type="button" class="btn btn-xs" id="btn-wpn-add">+ Своё</button>
    `;

    const rowsHtml = (char.weapons || []).map((w, idx) => {
      const shots = Math.max(0, Number(w.shots) || 0);
      const left = Math.max(0, Math.min(shots, Number(w.roundsLeft) ?? shots));
      let pipsHtml = `<span class="small muted">—</span>`;
      if (shots > 0 && shots <= 36) {
        pipsHtml = `<div class="ammo-pips">${Array.from({ length: shots }, (_, i) =>
          `<input type="checkbox" class="ammo-pip" data-pip-wpn="${idx}" data-pip-i="${i}" ${i < left ? "checked" : ""} title="Патрон ${i + 1}" />`
        ).join("")}</div>`;
      } else if (shots > 36) {
        pipsHtml = `<input type="number" class="input input-sm input-num" min="0" max="${shots}" value="${left}" data-wpn-rds="${idx}" />`;
      }

      return `
        <tr>
          <td><b>${UI.esc(w.name)}</b><div class="small muted">${UI.esc(w.notes)}</div></td>
          <td class="center mono">${UI.esc(w.type)}</td>
          <td class="center mono">${UI.esc(w.wa)}</td>
          <td class="center">${UI.esc(w.conc)}</td>
          <td class="mono">${UI.esc(w.damage)} <span class="small muted">(${UI.esc(w.ammo)})</span></td>
          <td class="center mono">${UI.esc(w.rof)}</td>
          <td class="center">${UI.esc(w.rel)}</td>
          <td class="center mono">${UI.esc(w.range)}</td>
          <td>
            <div class="inline-row" style="gap:4px;">
              <span class="mono small">${left}/${shots}</span>
              ${shots > 0 ? `<button type="button" class="btn btn-xs" data-wpn-reload="${idx}" title="Перезарядить">↻</button>` : ""}
            </div>
            ${pipsHtml}
          </td>
          <td class="right mono">${UI.formatMoney(w.cost)}</td>
          <td class="right">
            <button type="button" class="btn btn-xs" data-wpn-edit="${idx}" title="Редактировать">✏</button>
            <button type="button" class="btn btn-xs btn-danger" data-wpn-del="${idx}" title="Удалить">✕</button>
          </td>
        </tr>
      `;
    }).join("") || `<tr><td colspan="11" class="center muted">Оружие не добавлено. Откройте каталог или добавьте вручную.</td></tr>`;

    const ammoRowsHtml = (char.ammoStash || []).map((a, idx) => `
      <tr>
        <td>${UI.esc(a.type)}</td>
        <td class="center"><input type="number" class="input input-sm input-num" min="0" value="${a.rounds}" data-ammo-rds="${idx}" /></td>
        <td class="center"><input type="number" class="input input-sm input-num" min="0" value="${a.cost}" data-ammo-cost="${idx}" /></td>
        <td class="right"><button type="button" class="btn btn-xs btn-danger" data-ammo-del="${idx}">✕</button></td>
      </tr>
    `).join("");

    container.innerHTML = `
      ${UI.renderSectionHeader("weapons", "Оружие и Боеприпасы", toolsHtml, char)}
      <div class="section-body">
        <div class="table-wrap">
          <table class="cp-table">
            <thead>
              <tr>
                <th>Название</th><th class="center">Тип</th><th class="center">WA</th><th class="center">Скрыт</th>
                <th>Урон (Патрон)</th><th class="center">ROF</th><th class="center">Надёж.</th><th class="center">Дист.</th>
                <th>Магазин</th><th class="right">Цена</th><th></th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>

        <div class="subcard" style="margin-top:12px;">
          <div class="subcard-title">
            <span>Запас боеприпасов</span>
            <div class="inline-row">
              <select id="ammo-preset-sel" class="select select-sm" style="width:auto;">
                ${CAT.weapons.ammoReloads.map((r) => `<option value="${UI.esc(r.name)}" data-cost="${r.costPer100}">${UI.esc(r.name)} (${UI.esc(r.costText)})</option>`).join("")}
              </select>
              <button type="button" class="btn btn-xs btn-cyan" id="btn-add-ammo">+ Патроны</button>
            </div>
          </div>
          ${ammoRowsHtml ? `
            <table class="cp-table">
              <thead><tr><th>Тип боеприпасов</th><th class="center">Кол-во</th><th class="center">Цена (eb)</th><th></th></tr></thead>
              <tbody>${ammoRowsHtml}</tbody>
            </table>
          ` : `<div class="small muted">Запас патронов пуст.</div>`}
        </div>
      </div>
    `;

    UI.bindSectionCollapse(container, "weapons", char);

    container.querySelector("#btn-combat-calc").addEventListener("click", () => openCombatCalculatorModal(char, calc));
    container.querySelector("#btn-wpn-add").addEventListener("click", () => openWeaponEditor(char));
    container.querySelector("#btn-wpn-catalog").addEventListener("click", () => {
      UI.openCatalogModal({
        title: `Каталог оружия (${CAT.weapons.weapons.length})`,
        items: CAT.weapons.weapons,
        searchFields: ["name", "category", "type", "damageFull", "source"],
        columns: [
          { label: "Название", render: (w) => `<b>${UI.esc(w.name)}</b><div class="small muted">${UI.esc(w.category)}</div>` },
          { label: "Тип", key: "type" },
          { label: "WA", key: "wa" },
          { label: "Урон (Патрон)", key: "damageFull" },
          { label: "#Патр", key: "shotsText" },
          { label: "ROF", key: "rof" },
          { label: "Дист.", key: "range" },
          { label: "Цена", render: (w) => `<span class="mono">${UI.esc(w.costText)}</span>` },
        ],
        onPick(item) {
          addWeaponToChar(char, item);
          Dice.pushLog({ type: "info", label: `Добавлено оружие: ${item.name}`, total: item.cost || 0, breakdown: item.damageFull, badge: "normal", note: "" });
        },
      });
    });

    container.querySelectorAll("[data-pip-wpn]").forEach((chk) => {
      chk.addEventListener("change", () => {
        const w = char.weapons[Number(chk.dataset.pipWpn)];
        if (!w) return;
        const i = Number(chk.dataset.pipI);
        w.roundsLeft = chk.checked ? i + 1 : i;
        Store.save("weapons");
      });
    });
    container.querySelectorAll("[data-wpn-rds]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const w = char.weapons[Number(inp.dataset.wpnRds)];
        if (w) { w.roundsLeft = Math.max(0, parseInt(inp.value, 10) || 0); Store.save("weapons"); }
      });
    });
    container.querySelectorAll("[data-wpn-reload]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const w = char.weapons[Number(btn.dataset.wpnReload)];
        if (w) { w.roundsLeft = w.shots; Store.save("weapons"); }
      });
    });
    container.querySelectorAll("[data-wpn-edit]").forEach((btn) => {
      btn.addEventListener("click", () => openWeaponEditor(char, char.weapons[Number(btn.dataset.wpnEdit)]));
    });
    container.querySelectorAll("[data-wpn-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        char.weapons.splice(Number(btn.dataset.wpnDel), 1);
        Store.save("weapons");
      });
    });

    container.querySelector("#btn-add-ammo").addEventListener("click", () => {
      const sel = container.querySelector("#ammo-preset-sel");
      const opt = sel.options[sel.selectedIndex];
      char.ammoStash.push({
        id: Store.uid("am"),
        type: sel.value,
        rounds: 100,
        cost: Number(opt.dataset.cost) || 0,
      });
      Store.save("weapons");
    });
    container.querySelectorAll("[data-ammo-rds]").forEach((inp) => {
      inp.addEventListener("change", () => {
        char.ammoStash[Number(inp.dataset.ammoRds)].rounds = Math.max(0, parseInt(inp.value, 10) || 0);
        Store.save("weapons");
      });
    });
    container.querySelectorAll("[data-ammo-cost]").forEach((inp) => {
      inp.addEventListener("change", () => {
        char.ammoStash[Number(inp.dataset.ammoCost)].cost = Math.max(0, parseInt(inp.value, 10) || 0);
        Store.save("weapons");
      });
    });
    container.querySelectorAll("[data-ammo-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        char.ammoStash.splice(Number(btn.dataset.ammoDel), 1);
        Store.save("weapons");
      });
    });
  }

  // -------------------- 3. ARMOR --------------------
  function addArmorToChar(char, a) {
    const covers = Array.isArray(a.covers) && a.covers.length ? a.covers : ["torso"];
    const sp = Math.max(0, parseInt(a.sp, 10) || 0);
    const curMap = {};
    covers.forEach((z) => { curMap[z] = sp; });
    char.armor.push({
      id: Store.uid("arm"),
      name: a.name || "Броня",
      worn: true,
      covers,
      sp,
      currentSP: curMap,
      ev: Math.abs(parseInt(a.ev, 10) || 0),
      hard: Boolean(a.hard),
      isSkinweave: Boolean(a.isSkinweave || /skinweave|подкож/i.test(a.name || "")),
      cost: Number(a.cost) || 0,
      wt: Number(a.wt) || 0,
      notes: a.notes || (a.source ? `Источник: ${a.source}` : ""),
    });
    Store.save("armor");
  }

  function openArmorEditor(char, existing = null) {
    const a = existing || {
      name: "", worn: true, covers: ["torso", "rarm", "larm"], sp: 14, ev: 0, hard: false, isSkinweave: false, cost: 150, wt: 2, notes: "",
    };
    const bodyHtml = `
      <div class="grid-2">
        <div class="field"><label class="field-label">Название</label><input id="ae-name" class="input input-sm" value="${UI.esc(a.name)}" /></div>
        <div class="field"><label class="field-label">SP (Броня)</label><input id="ae-sp" class="input input-sm mono" type="number" min="0" max="50" value="${Number(a.sp) || 0}" /></div>
        <div class="field"><label class="field-label">Штраф EV</label><input id="ae-ev" class="input input-sm mono" type="number" min="0" max="10" value="${Number(a.ev) || 0}" /></div>
        <div class="field"><label class="field-label">Цена (eb)</label><input id="ae-cost" class="input input-sm mono" type="number" min="0" value="${Number(a.cost) || 0}" /></div>
        <div class="field"><label class="field-label">Вес (кг)</label><input id="ae-wt" class="input input-sm mono" type="number" step="0.1" min="0" value="${Number(a.wt) || 0}" /></div>
        <div class="field"><label class="field-label">Свойства</label>
          <div class="inline-row small" style="padding-top:4px;">
            <label><input id="ae-hard" type="checkbox" ${a.hard ? "checked" : ""} /> Жёсткая броня</label>
            <label><input id="ae-skin" type="checkbox" ${a.isSkinweave ? "checked" : ""} /> Подкожная / Skinweave</label>
          </div>
        </div>
      </div>
      <div class="field" style="margin-top:8px;">
        <span class="field-label">Зоны покрытия</span>
        <div class="inline-row" style="margin-top:4px;">
          ${DATA.HIT_LOCATIONS.map((l) => `
            <label class="small"><input type="checkbox" data-ae-loc="${l.key}" ${a.covers.includes(l.key) ? "checked" : ""} /> ${UI.esc(l.label)}</label>
          `).join("")}
        </div>
      </div>
      <div class="field" style="margin-top:8px;"><label class="field-label">Примечания</label><input id="ae-notes" class="input input-sm" value="${UI.esc(a.notes)}" /></div>
    `;
    UI.openDialog({
      title: existing ? `Редактировать броню: ${a.name}` : "Новая броня / одежда",
      bodyHtml,
      footHtml: `<button type="button" class="btn btn-sm" id="ae-cancel">Отмена</button><button type="button" class="btn btn-sm btn-primary" id="ae-save">Сохранить</button>`,
      onMount(body, foot, close) {
        foot.querySelector("#ae-cancel").addEventListener("click", close);
        foot.querySelector("#ae-save").addEventListener("click", () => {
          const covers = Array.from(body.querySelectorAll("[data-ae-loc]:checked")).map((c) => c.dataset.aeLoc);
          const sp = Math.max(0, parseInt(body.querySelector("#ae-sp").value, 10) || 0);
          const obj = {
            name: body.querySelector("#ae-name").value.trim() || "Броня",
            covers: covers.length ? covers : ["torso"],
            sp,
            ev: Math.max(0, parseInt(body.querySelector("#ae-ev").value, 10) || 0),
            hard: body.querySelector("#ae-hard").checked,
            isSkinweave: body.querySelector("#ae-skin").checked,
            cost: Math.max(0, parseInt(body.querySelector("#ae-cost").value, 10) || 0),
            wt: Math.max(0, parseFloat(body.querySelector("#ae-wt").value) || 0),
            notes: body.querySelector("#ae-notes").value.trim(),
          };
          if (existing) {
            Object.assign(existing, obj);
            existing.currentSP = existing.currentSP || {};
            obj.covers.forEach((z) => { if (existing.currentSP[z] === undefined) existing.currentSP[z] = sp; });
            Store.save("armor");
          } else {
            addArmorToChar(char, obj);
          }
          close();
        });
      },
    });
  }

  function renderArmor(char, calc) {
    const container = document.getElementById("sec-armor");
    if (!container) return;

    const totalCost = (char.armor || []).reduce((s, a) => s + (Number(a.cost) || 0), 0);
    const toolsHtml = `
      <span class="badge mono">Итого: ${UI.formatMoney(totalCost)}</span>
      <button type="button" class="btn btn-xs" id="btn-armor-repair-all">🔧 Починить всё</button>
      <button type="button" class="btn btn-xs btn-cyan" id="btn-armor-catalog">+ Из каталога (${CAT.armor.length})</button>
      <button type="button" class="btn btn-xs" id="btn-armor-add">+ Своя</button>
    `;

    const rowsHtml = (char.armor || []).map((a, idx) => {
      const locText = DATA.HIT_LOCATIONS.filter((l) => a.covers.includes(l.key)).map((l) => {
        const cur = a.currentSP && a.currentSP[l.key] !== undefined ? a.currentSP[l.key] : a.sp;
        return cur < a.sp ? `<span class="text-amber">${l.label}:${cur}/${a.sp}</span>` : `${l.label}:${cur}`;
      }).join(", ");
      return `
        <tr>
          <td class="center"><input type="checkbox" data-arm-wear="${idx}" ${a.worn ? "checked" : ""} title="Надето" /></td>
          <td><b>${UI.esc(a.name)}</b> ${a.hard ? '<span class="badge badge-amber">Жёсткая</span>' : ""} ${a.isSkinweave ? '<span class="badge badge-cyan">Skinweave</span>' : ""}
            <div class="small muted">${UI.esc(a.notes)}</div>
          </td>
          <td class="small mono">${locText}</td>
          <td class="center mono">${a.sp}</td>
          <td class="center mono">−${a.ev}</td>
          <td class="right mono">${UI.formatMoney(a.cost)}</td>
          <td class="right">
            <button type="button" class="btn btn-xs" data-arm-fix="${idx}" title="Восстановить SP">🔧</button>
            <button type="button" class="btn btn-xs" data-arm-edit="${idx}" title="Редактировать">✏</button>
            <button type="button" class="btn btn-xs btn-danger" data-arm-del="${idx}" title="Удалить">✕</button>
          </td>
        </tr>
      `;
    }).join("") || `<tr><td colspan="7" class="center muted">Броня и одежда не добавлены.</td></tr>`;

    container.innerHTML = `
      ${UI.renderSectionHeader("armor", "Броня и Одежда", toolsHtml, char)}
      <div class="section-body">
        <div class="table-wrap">
          <table class="cp-table">
            <thead><tr><th class="center">Надето</th><th>Название</th><th>Покрытие и текущ. SP</th><th class="center">База SP</th><th class="center">EV</th><th class="right">Цена</th><th></th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;

    UI.bindSectionCollapse(container, "armor", char);

    container.querySelector("#btn-armor-add").addEventListener("click", () => openArmorEditor(char));
    container.querySelector("#btn-armor-repair-all").addEventListener("click", () => {
      (char.armor || []).forEach((a) => {
        a.currentSP = {};
        a.covers.forEach((z) => { a.currentSP[z] = a.sp; });
      });
      Store.save("armor");
    });
    container.querySelector("#btn-armor-catalog").addEventListener("click", () => {
      UI.openCatalogModal({
        title: `Каталог брони и одежды (${CAT.armor.length})`,
        items: CAT.armor,
        searchFields: ["name", "category", "coversText", "notes", "source"],
        columns: [
          { label: "Название", render: (a) => `<b>${UI.esc(a.name)}</b><div class="small muted">${UI.esc(a.category)}</div>` },
          { label: "Покрытие", key: "coversText" },
          { label: "SP", key: "spText" },
          { label: "EV", key: "evText" },
          { label: "Тип", render: (a) => a.hard ? '<span class="badge badge-amber">Жёсткая</span>' : '<span class="badge">Мягкая</span>' },
          { label: "Цена", key: "costText" },
        ],
        onPick(item) {
          addArmorToChar(char, item);
          Dice.pushLog({ type: "info", label: `Добавлена броня: ${item.name}`, total: item.sp || 0, breakdown: `SP ${item.sp}, EV ${item.ev}`, badge: "normal", note: "" });
        },
      });
    });

    container.querySelectorAll("[data-arm-wear]").forEach((chk) => {
      chk.addEventListener("change", () => {
        char.armor[Number(chk.dataset.armWear)].worn = chk.checked;
        Store.save("armor");
      });
    });
    container.querySelectorAll("[data-arm-fix]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = char.armor[Number(btn.dataset.armFix)];
        if (!a) return;
        a.currentSP = {};
        a.covers.forEach((z) => { a.currentSP[z] = a.sp; });
        Store.save("armor");
      });
    });
    container.querySelectorAll("[data-arm-edit]").forEach((btn) => {
      btn.addEventListener("click", () => openArmorEditor(char, char.armor[Number(btn.dataset.armEdit)]));
    });
    container.querySelectorAll("[data-arm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        char.armor.splice(Number(btn.dataset.armDel), 1);
        Store.save("armor");
      });
    });
  }

  // -------------------- 4. CYBERNETICS --------------------
  function addCyberToChar(char, item) {
    const hlExpr = String(item.hl || "0");
    const rolled = Dice.evalExpression(hlExpr).total;
    char.cybernetics.push({
      id: Store.uid("cyb"),
      name: item.name || "Имплант",
      zone: item.zone || item.defaultZone || "body",
      surgery: item.surgery || "М",
      busMode: item.busMode || (item.defaultZone === "bioware" ? "auto" : "bus"),
      hlFormula: hlExpr,
      hlRolled: rolled,
      cost: Number(item.cost) || 0,
      desc: item.desc || "",
      source: item.source || "",
    });
    Store.save("cybernetics");
  }

  function openCyberEditor(char, existing = null) {
    const c = existing || { name: "", zone: "neural", surgery: "М", busMode: "bus", hlFormula: "2к6", hlRolled: 7, cost: 500, desc: "" };
    const bodyHtml = `
      <div class="grid-2">
        <div class="field"><label class="field-label">Название импланта</label><input id="ce-name" class="input input-sm" value="${UI.esc(c.name)}" /></div>
        <div class="field">
          <label class="field-label">Анатомическая зона</label>
          <select id="ce-zone" class="select select-sm">
            ${DATA.CYBER_ZONES.map((z) => `<option value="${z.key}" ${c.zone === z.key ? "selected" : ""}>${UI.esc(z.label)}</option>`).join("")}
          </select>
        </div>
        <div class="field"><label class="field-label">Операция (Н/М/ЗН/КР)</label><input id="ce-surg" class="input input-sm" value="${UI.esc(c.surgery)}" /></div>
        <div class="field">
          <label class="field-label">Подключение (Слой 06 microNet)</label>
          <select id="ce-bus" class="select select-sm">
            <option value="radio" ${c.busMode === "radio" ? "selected" : ""}>С радио (внешний линк)</option>
            <option value="bus" ${c.busMode === "bus" ? "selected" : ""}>На шине тела (через нейропроцессор)</option>
            <option value="auto" ${c.busMode === "auto" ? "selected" : ""}>Автономный (нет нейроинтерфейса)</option>
          </select>
        </div>
        <div class="field"><label class="field-label">Формула HL (Потеря чел.)</label><input id="ce-hlf" class="input input-sm mono" value="${UI.esc(c.hlFormula)}" /></div>
        <div class="field"><label class="field-label">Выпало HL</label>
          <div class="inline-row">
            <input id="ce-hlr" class="input input-sm input-num" type="number" min="0" value="${Number(c.hlRolled) || 0}" />
            <button type="button" class="btn btn-sm btn-cyan" id="ce-roll-hl">🎲 Бросить HL</button>
          </div>
        </div>
        <div class="field"><label class="field-label">Стоимость (eb)</label><input id="ce-cost" class="input input-sm mono" type="number" min="0" value="${Number(c.cost) || 0}" /></div>
        <div class="field" style="grid-column:span 2;"><label class="field-label">Описание / Эффект</label><textarea id="ce-desc" class="textarea">${UI.esc(c.desc)}</textarea></div>
      </div>
    `;
    UI.openDialog({
      title: existing ? `Имплант: ${c.name}` : "Новый киберимплант",
      bodyHtml,
      footHtml: `<button type="button" class="btn btn-sm" id="ce-cancel">Отмена</button><button type="button" class="btn btn-sm btn-primary" id="ce-save">Сохранить</button>`,
      onMount(body, foot, close) {
        body.querySelector("#ce-roll-hl").addEventListener("click", () => {
          const expr = body.querySelector("#ce-hlf").value;
          const r = Dice.rollFormula({ label: `HL: ${body.querySelector("#ce-name").value || "Имплант"}`, expr });
          body.querySelector("#ce-hlr").value = r.total;
        });
        foot.querySelector("#ce-cancel").addEventListener("click", close);
        foot.querySelector("#ce-save").addEventListener("click", () => {
          const obj = {
            name: body.querySelector("#ce-name").value.trim() || "Имплант",
            zone: body.querySelector("#ce-zone").value,
            surgery: body.querySelector("#ce-surg").value.trim() || "М",
            busMode: body.querySelector("#ce-bus").value,
            hlFormula: body.querySelector("#ce-hlf").value.trim() || "0",
            hlRolled: Math.max(0, parseInt(body.querySelector("#ce-hlr").value, 10) || 0),
            cost: Math.max(0, parseInt(body.querySelector("#ce-cost").value, 10) || 0),
            desc: body.querySelector("#ce-desc").value.trim(),
          };
          if (existing) {
            Object.assign(existing, obj);
            Store.save("cybernetics");
          } else {
            addCyberToChar(char, obj);
          }
          close();
        });
      },
    });
  }

  function renderCybernetics(char, calc) {
    const container = document.getElementById("sec-cyber");
    if (!container) return;

    const cy = calc.cyber;
    const busLabels = { radio: "С радио", bus: "На шине", auto: "Автономный" };
    const toolsHtml = `
      <span class="badge badge-amber mono">HL: ${cy.totalHL}</span>
      <span class="badge mono">Цена: ${UI.formatMoney(cy.totalCost)}</span>
      <select id="cyber-bus-mode" class="select select-sm" style="width:auto;" title="Состояние шины тела (Нетран § 3.5.2)">
        <option value="open" ${char.cyberBusMode === "open" ? "selected" : ""}>Шина тела: Открытая</option>
        <option value="split" ${char.cyberBusMode === "split" ? "selected" : ""}>Шина тела: Разделённая</option>
        <option value="closed" ${char.cyberBusMode === "closed" ? "selected" : ""}>Шина тела: Закрытая</option>
      </select>
      <button type="button" class="btn btn-xs btn-cyan" id="btn-cyb-catalog">+ Из каталога (${CAT.cyberware.length})</button>
      <button type="button" class="btn btn-xs" id="btn-cyb-add">+ Свой</button>
    `;

    const zonesHtml = DATA.CYBER_ZONES.map((z) => {
      const list = cy.byZone[z.key] || [];
      if (!list.length) return "";
      const rows = list.map((item) => `
        <tr>
          <td><b>${UI.esc(item.name)}</b><div class="small muted">${UI.esc(item.desc)}</div></td>
          <td class="center">${UI.esc(item.surgery)}</td>
          <td class="center"><span class="badge small">${busLabels[item.busMode] || "На шине"}</span></td>
          <td class="center mono">${UI.esc(item.hlFormula)} <button type="button" class="btn btn-xs" data-cyb-roll="${UI.esc(item.id)}" title="Бросить потерю человечности">🎲</button></td>
          <td class="center"><input type="number" class="input input-sm input-num" style="width:56px;" min="0" value="${item.hlRolled}" data-cyb-hl="${UI.esc(item.id)}" /></td>
          <td class="right mono">${UI.formatMoney(item.cost)}</td>
          <td class="right">
            <button type="button" class="btn btn-xs" data-cyb-edit="${UI.esc(item.id)}">✏</button>
            <button type="button" class="btn btn-xs btn-danger" data-cyb-del="${UI.esc(item.id)}">✕</button>
          </td>
        </tr>
      `).join("");

      return `
        <div class="subcard" style="margin-bottom:10px;">
          <div class="subcard-title">${UI.esc(z.label)} (${list.length})</div>
          <div class="table-wrap">
            <table class="cp-table">
              <thead><tr><th>Имплант</th><th class="center">Опер.</th><th class="center">Слой 06</th><th class="center">Формула HL</th><th class="center">HL</th><th class="right">Цена</th><th></th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      `;
    }).join("") || `<div class="muted small">Киберимпланты не установлены. Выберите из каталога (713 позиций) или добавьте вручную.</div>`;

    container.innerHTML = `
      ${UI.renderSectionHeader("cybernetics", "Кибернетика и Бионика", toolsHtml, char)}
      <div class="section-body">${zonesHtml}</div>
    `;

    UI.bindSectionCollapse(container, "cybernetics", char);

    container.querySelector("#cyber-bus-mode").addEventListener("change", (e) => {
      char.cyberBusMode = e.target.value;
      Store.save("cybernetics");
    });
    container.querySelector("#btn-cyb-add").addEventListener("click", () => openCyberEditor(char));
    container.querySelector("#btn-cyb-catalog").addEventListener("click", () => {
      UI.openCatalogModal({
        title: `Каталог киберимплантов (${CAT.cyberware.length})`,
        items: CAT.cyberware,
        searchFields: ["name", "category", "desc", "source"],
        columns: [
          { label: "Имплант", render: (c) => `<b>${UI.esc(c.name)}</b><div class="small muted">${UI.esc(c.category)}</div>` },
          { label: "Опер.", key: "surgery" },
          { label: "Описание", render: (c) => `<span class="small">${UI.esc(c.desc)}</span>` },
          { label: "HL", key: "hl" },
          { label: "Цена", key: "costText" },
        ],
        onPick(item) {
          addCyberToChar(char, item);
          Dice.pushLog({ type: "info", label: `Установлен хром: ${item.name}`, total: item.cost || 0, breakdown: `HL: ${item.hl}, Цена: ${item.costText}`, badge: "normal", note: "" });
        },
      });
    });

    container.querySelectorAll("[data-cyb-roll]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = char.cybernetics.find((x) => x.id === btn.dataset.cybRoll);
        if (!item) return;
        const r = Dice.rollFormula({ label: `HL: ${item.name}`, expr: item.hlFormula });
        item.hlRolled = r.total;
        Store.save("cybernetics");
      });
    });
    container.querySelectorAll("[data-cyb-hl]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const item = char.cybernetics.find((x) => x.id === inp.dataset.cybHl);
        if (item) { item.hlRolled = Math.max(0, parseInt(inp.value, 10) || 0); Store.save("cybernetics"); }
      });
    });
    container.querySelectorAll("[data-cyb-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = char.cybernetics.find((x) => x.id === btn.dataset.cybEdit);
        if (item) openCyberEditor(char, item);
      });
    });
    container.querySelectorAll("[data-cyb-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        char.cybernetics = char.cybernetics.filter((x) => x.id !== btn.dataset.cybDel);
        Store.save("cybernetics");
      });
    });
  }

  // -------------------- 5. GEAR --------------------
  function renderGear(char, calc) {
    const container = document.getElementById("sec-gear");
    if (!container) return;

    const totalCost = (char.gear || []).reduce((s, g) => s + ((Number(g.cost) || 0) * (Number(g.qty) || 1)), 0);
    const enc = calc.encumbrance;
    const encPct = enc.carry > 0 ? Math.min(100, Math.round((enc.totalWeight / enc.carry) * 100)) : 0;
    const encCls = enc.totalWeight > enc.lift ? "danger" : enc.totalWeight > enc.carry ? "warn" : "";

    const toolsHtml = `
      <span class="badge mono">Вес: ${enc.totalWeight} / ${enc.carry} кг</span>
      <span class="badge mono">Итого: ${UI.formatMoney(totalCost)}</span>
      <button type="button" class="btn btn-xs btn-cyan" id="btn-gear-catalog">+ Из каталога (${CAT.gear.length})</button>
      <button type="button" class="btn btn-xs" id="btn-gear-add">+ Своё</button>
    `;

    const rowsHtml = (char.gear || []).map((g, idx) => `
      <tr>
        <td><input class="input input-sm" value="${UI.esc(g.name)}" data-gr-name="${idx}" /></td>
        <td><input class="input input-sm" style="width:110px;" value="${UI.esc(g.location || "Рюкзак")}" data-gr-loc="${idx}" /></td>
        <td class="center"><input type="number" class="input input-sm input-num" style="width:52px;" min="1" value="${Number(g.qty) || 1}" data-gr-qty="${idx}" /></td>
        <td class="center"><input type="number" class="input input-sm input-num" style="width:76px;" min="0" value="${Number(g.cost) || 0}" data-gr-cost="${idx}" /></td>
        <td class="center"><input type="number" class="input input-sm input-num" style="width:64px;" step="0.1" min="0" value="${Number(g.wt) || 0}" data-gr-wt="${idx}" /></td>
        <td><input class="input input-sm" value="${UI.esc(g.notes || "")}" data-gr-notes="${idx}" placeholder="Примечание" /></td>
        <td class="right"><button type="button" class="btn btn-xs btn-danger" data-gr-del="${idx}">✕</button></td>
      </tr>
    `).join("") || `<tr><td colspan="7" class="center muted">Снаряжение пусто.</td></tr>`;

    container.innerHTML = `
      ${UI.renderSectionHeader("gear", "Снаряжение и Инвентарь", toolsHtml, char)}
      <div class="section-body">
        <div style="margin-bottom:10px;">
          <div class="inline-row small" style="justify-content:space-between; margin-bottom:4px;">
            <span>Общий вес (оружие + броня + вещи): <b class="mono">${enc.totalWeight} кг</b> · Переноска: ${enc.carry} кг · Подъём: ${enc.lift} кг</span>
            <span class="badge ${encCls === "danger" ? "badge-danger" : encCls === "warn" ? "badge-amber" : "badge-green"}">${UI.esc(enc.status)}</span>
          </div>
          <div class="meter-bar"><div class="meter-fill ${encCls}" style="width:${encPct}%;"></div></div>
        </div>
        <div class="table-wrap">
          <table class="cp-table">
            <thead><tr><th>Предмет</th><th>Место</th><th class="center">Кол-во</th><th class="center">Цена (eb)</th><th class="center">Вес (кг)</th><th>Примечание</th><th></th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;

    UI.bindSectionCollapse(container, "gear", char);

    container.querySelector("#btn-gear-add").addEventListener("click", () => {
      char.gear.push({ id: Store.uid("gr"), name: "Новый предмет", location: "Рюкзак", qty: 1, cost: 0, wt: 0.5, notes: "" });
      Store.save("gear");
    });
    container.querySelector("#btn-gear-catalog").addEventListener("click", () => {
      UI.openCatalogModal({
        title: `Каталог снаряжения (${CAT.gear.length})`,
        items: CAT.gear,
        searchFields: ["name", "category", "notes"],
        columns: [
          { label: "Предмет", render: (g) => `<b>${UI.esc(g.name)}</b><div class="small muted">${UI.esc(g.category)}</div>` },
          { label: "Цена", key: "costText" },
          { label: "Вес (кг)", key: "weight" },
        ],
        onPick(item) {
          char.gear.push({ id: Store.uid("gr"), name: item.name, location: "Рюкзак", qty: 1, cost: item.cost || 0, wt: item.weight || 0, notes: item.category });
          Store.save("gear");
        },
      });
    });

    const bindArr = (attr, field, isNum = false, isFloat = false) => {
      container.querySelectorAll(`[${attr}]`).forEach((inp) => {
        inp.addEventListener("change", () => {
          const item = char.gear[Number(inp.getAttribute(attr))];
          if (!item) return;
          item[field] = isNum ? (isFloat ? Math.max(0, parseFloat(inp.value) || 0) : Math.max(0, parseInt(inp.value, 10) || 0)) : inp.value;
          Store.save("gear");
        });
      });
    };
    bindArr("data-gr-name", "name");
    bindArr("data-gr-loc", "location");
    bindArr("data-gr-qty", "qty", true);
    bindArr("data-gr-cost", "cost", true);
    bindArr("data-gr-wt", "wt", true, true);
    bindArr("data-gr-notes", "notes");

    container.querySelectorAll("[data-gr-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        char.gear.splice(Number(btn.dataset.grDel), 1);
        Store.save("gear");
      });
    });
  }

  // -------------------- 6. VEHICLES --------------------
  function addVehicleToChar(char, v) {
    const sdpMax = Math.max(1, parseInt(v.sdp, 10) || 40);
    char.vehicles.push({
      id: Store.uid("veh"),
      name: v.name || "Транспорт",
      category: v.category || "Автомобили",
      speed: v.speed || "100",
      accDec: v.accDec || "15/30",
      crew: v.crew || "1",
      passengers: v.passengers || "3",
      cargo: v.cargo || "200 кг",
      maneuver: v.maneuver || "+0",
      sdpMax,
      sdpCur: sdpMax,
      sp: parseInt(v.sp, 10) || 10,
      cost: Number(v.cost) || 0,
      weapons: "",
      options: "",
      notes: v.notes || (v.source ? `Источник: ${v.source}` : ""),
    });
    Store.save("vehicles");
  }

  function renderVehicles(char, calc) {
    const container = document.getElementById("sec-vehicles");
    if (!container) return;

    const totalCost = (char.vehicles || []).reduce((s, v) => s + (Number(v.cost) || 0), 0);
    const toolsHtml = `
      <span class="badge mono">Итого: ${UI.formatMoney(totalCost)}</span>
      <button type="button" class="btn btn-xs" id="btn-veh-mods">⚙ Модификации (${CAT.vehicles.vehicleMods.length})</button>
      <button type="button" class="btn btn-xs btn-cyan" id="btn-veh-catalog">+ Из каталога (${CAT.vehicles.vehicles.length})</button>
      <button type="button" class="btn btn-xs" id="btn-veh-add">+ Свой</button>
    `;

    const cardsHtml = (char.vehicles || []).map((v, idx) => `
      <div class="subcard" style="margin-bottom:10px;">
        <div class="inline-row" style="justify-content:space-between; margin-bottom:8px;">
          <div class="inline-row" style="flex:1 1 260px;">
            <input class="input input-sm" style="font-weight:700; max-width:260px;" value="${UI.esc(v.name)}" data-vh-field="name" data-vh-i="${idx}" />
            <span class="badge">${UI.esc(v.category)}</span>
          </div>
          <div class="inline-row">
            <span class="badge badge-cyan mono">SDP: ${v.sdpCur}/${v.sdpMax}</span>
            <button type="button" class="btn btn-xs" data-vh-dmg="${idx}">−5 SDP</button>
            <button type="button" class="btn btn-xs" data-vh-fix="${idx}">🔧</button>
            <button type="button" class="btn btn-xs btn-danger" data-vh-del="${idx}">✕</button>
          </div>
        </div>
        <div class="grid-3 small" style="gap:8px;">
          <div>Скорость: <input class="input input-sm mono" style="width:70px; display:inline;" value="${UI.esc(v.speed)}" data-vh-field="speed" data-vh-i="${idx}" /></div>
          <div>Ускор/Торм: <input class="input input-sm mono" style="width:76px; display:inline;" value="${UI.esc(v.accDec)}" data-vh-field="accDec" data-vh-i="${idx}" /></div>
          <div>Манёвр.: <input class="input input-sm mono" style="width:58px; display:inline;" value="${UI.esc(v.maneuver)}" data-vh-field="maneuver" data-vh-i="${idx}" /></div>
          <div>SP Броня: <input type="number" class="input input-sm mono" style="width:60px; display:inline;" value="${v.sp}" data-vh-field="sp" data-vh-i="${idx}" /></div>
          <div>Текущ. SDP: <input type="number" class="input input-sm mono" style="width:64px; display:inline;" value="${v.sdpCur}" data-vh-field="sdpCur" data-vh-i="${idx}" /></div>
          <div>Цена (eb): <input type="number" class="input input-sm mono" style="width:88px; display:inline;" value="${v.cost}" data-vh-field="cost" data-vh-i="${idx}" /></div>
        </div>
        <div class="grid-2" style="margin-top:8px;">
          <input class="input input-sm" placeholder="Вооружение..." value="${UI.esc(v.weapons || "")}" data-vh-field="weapons" data-vh-i="${idx}" />
          <input class="input input-sm" placeholder="Модификации / Примечания..." value="${UI.esc(v.options || v.notes || "")}" data-vh-field="options" data-vh-i="${idx}" />
        </div>
      </div>
    `).join("") || `<div class="small muted">Транспорт не добавлен.</div>`;

    container.innerHTML = `
      ${UI.renderSectionHeader("vehicles", "Транспорт и Дроны", toolsHtml, char)}
      <div class="section-body">${cardsHtml}</div>
    `;

    UI.bindSectionCollapse(container, "vehicles", char);

    container.querySelector("#btn-veh-add").addEventListener("click", () => addVehicleToChar(char, { name: "Новый транспорт", sdp: 40, sp: 10 }));
    container.querySelector("#btn-veh-catalog").addEventListener("click", () => {
      UI.openCatalogModal({
        title: `Каталог транспорта (${CAT.vehicles.vehicles.length})`,
        items: CAT.vehicles.vehicles,
        searchFields: ["name", "category", "source"],
        columns: [
          { label: "Модель", render: (v) => `<b>${UI.esc(v.name)}</b><div class="small muted">${UI.esc(v.category)}</div>` },
          { label: "Скор.", key: "speed" },
          { label: "Ман.", key: "maneuver" },
          { label: "SDP", key: "sdpText" },
          { label: "SP", key: "sp" },
          { label: "Цена", key: "costText" },
        ],
        onPick(item) { addVehicleToChar(char, item); },
      });
    });
    container.querySelector("#btn-veh-mods").addEventListener("click", () => {
      UI.openCatalogModal({
        title: `Справочник модификаций транспорта (${CAT.vehicles.vehicleMods.length})`,
        items: CAT.vehicles.vehicleMods,
        searchFields: ["name", "category", "desc"],
        actionLabel: "В заметки ТС",
        columns: [
          { label: "Модификация", render: (m) => `<b>${UI.esc(m.name)}</b><div class="small muted">${UI.esc(m.category)}</div>` },
          { label: "Описание", render: (m) => `<span class="small">${UI.esc(m.desc)}</span>` },
          { label: "Мест", key: "spaces" },
          { label: "Цена", key: "costText" },
        ],
        onPick(m) {
          if (char.vehicles.length > 0) {
            const v = char.vehicles[0];
            v.options = (v.options ? v.options + "; " : "") + `${m.name} (${m.costText})`;
            Store.save("vehicles");
          }
        },
      });
    });

    container.querySelectorAll("[data-vh-field]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const v = char.vehicles[Number(inp.dataset.vhI)];
        if (!v) return;
        const f = inp.dataset.vhField;
        v[f] = ["sp", "sdpCur", "cost"].includes(f) ? (parseInt(inp.value, 10) || 0) : inp.value;
        Store.save("vehicles");
      });
    });
    container.querySelectorAll("[data-vh-dmg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const v = char.vehicles[Number(btn.dataset.vhDmg)];
        if (v) { v.sdpCur = Math.max(0, v.sdpCur - 5); Store.save("vehicles"); }
      });
    });
    container.querySelectorAll("[data-vh-fix]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const v = char.vehicles[Number(btn.dataset.vhFix)];
        if (v) { v.sdpCur = v.sdpMax; Store.save("vehicles"); }
      });
    });
    container.querySelectorAll("[data-vh-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        char.vehicles.splice(Number(btn.dataset.vhDel), 1);
        Store.save("vehicles");
      });
    });
  }

  return {
    renderSkills,
    renderWeapons,
    renderArmor,
    renderCybernetics,
    renderGear,
    renderVehicles,
  };
})();
