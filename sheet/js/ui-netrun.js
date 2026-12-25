// Netrunning UI Module (Cyberdeck, 234 Programs, Custom Builder § 5, microNet Layer 06, Jump Hosts, Run Panel v0.35).
window.CP2020 = window.CP2020 || {};

window.CP2020.UINetrun = (function () {
  const DATA = window.CP2020.RULES_DATA;
  const NETCAT = window.CP2020.CATALOG.netrun;
  const Rules = window.CP2020.Rules;
  const Dice = window.CP2020.Dice;
  const Store = window.CP2020.Store;
  const UI = window.CP2020.UI;

  let activeTab = "deck"; // 'deck' | 'layer06' | 'run'
  let showOptionsDrawer = false;
  let lastRunReport = "";

  function openProgramBuilderModal(char) {
    const fns = NETCAT.programBuilder.functions;
    const opts = NETCAT.programBuilder.options;

    const bodyHtml = `
      <div class="grid-2" style="margin-bottom:10px;">
        <div class="field"><label class="field-label">Название программы</label><input id="pb-name" class="input input-sm" type="text" placeholder="Например: Hellhound Mk.II" /></div>
        <div class="field"><label class="field-label">Сила (STR 1–10)</label>
          <div class="inline-row">
            <input id="pb-str" class="input input-sm input-num" type="number" min="1" max="10" value="4" />
            <label class="small"><input id="pb-self" type="checkbox" checked /> Пишу сам (½ цены)</label>
          </div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:10px;">
        <div class="subcard" style="max-height:240px; overflow-y:auto;">
          <div class="subcard-title">Функции (§ 5.2)</div>
          ${fns.map((f) => `
            <label class="small" style="display:flex; gap:6px; margin-bottom:4px;">
              <input type="checkbox" data-pb-fn="${f.id}" />
              <span><b>${UI.esc(f.name)}</b> (DIFF ${f.diff}, ×${f.mult}) — <span class="muted">${UI.esc(f.desc)}</span></span>
            </label>
          `).join("")}
        </div>
        <div class="subcard" style="max-height:240px; overflow-y:auto;">
          <div class="subcard-title">Опции (§ 5.3)</div>
          ${opts.map((o) => `
            <label class="small" style="display:flex; gap:6px; margin-bottom:4px;">
              <input type="checkbox" data-pb-opt="${o.id}" />
              <span><b>${UI.esc(o.name)}</b> (DIFF +${o.diff}) — <span class="muted">${UI.esc(o.desc)}</span></span>
            </label>
          `).join("")}
        </div>
      </div>

      <div id="pb-preview" class="subcard" style="background:var(--bg-input);"></div>
    `;

    UI.openDialog({
      title: "Конструктор своей программы (Нетран § 5)",
      bodyHtml,
      wide: true,
      footHtml: `
        <button type="button" class="btn btn-sm" id="pb-roll">🎲 Бросок написания (ИНТ + Прогр.)</button>
        <button type="button" class="btn btn-sm" id="pb-cancel">Отмена</button>
        <button type="button" class="btn btn-sm btn-primary" id="pb-add">+ Добавить в деку</button>
      `,
      onMount(body, foot, close) {
        function getSelection() {
          const selFns = Array.from(body.querySelectorAll("[data-pb-fn]:checked")).map((c) => fns.find((x) => x.id === c.dataset.pbFn)).filter(Boolean);
          const selOpts = Array.from(body.querySelectorAll("[data-pb-opt]:checked")).map((c) => opts.find((x) => x.id === c.dataset.pbOpt)).filter(Boolean);
          const str = Math.max(1, Math.min(10, parseInt(body.querySelector("#pb-str").value, 10) || 1));
          const isSelfDev = body.querySelector("#pb-self").checked;
          return { selFns, selOpts, str, isSelfDev };
        }

        function refreshPreview() {
          const { selFns, selOpts, str, isSelfDev } = getSelection();
          const res = Rules.calcCustomProgram({ functions: selFns, options: selOpts, str, isSelfDev });
          body.querySelector("#pb-preview").innerHTML = `
            <div class="inline-row" style="justify-content:space-between;">
              <span>Сложность (DIFF): <b class="mono text-cyan" style="font-size:1.1rem;">${res.totalDiff}</b></span>
              <span>Размер: <b class="mono">${res.mu} MU</b></span>
              <span>Множитель класса: <b class="mono">×${res.maxMult}</b></span>
              <span>Рыночная цена: <b class="mono">${UI.formatMoney(res.marketCost)}</b></span>
              <span>Своя разработка: <b class="mono text-green">${UI.formatMoney(res.selfCost)}</b> (${res.hours} ч)</span>
            </div>
          `;
          return res;
        }

        body.querySelectorAll("input").forEach((inp) => inp.addEventListener("change", refreshPreview));
        refreshPreview();

        foot.querySelector("#pb-roll").addEventListener("click", () => {
          const res = refreshPreview();
          const calc = Rules.computeAll(char);
          const intVal = calc.statsInfo.stats.INT.total;
          const progSkill = (char.skills.find((s) => s.id === "int_programming") || {}).rank || 0;
          Dice.rollD10Check({
            label: `Написание программы (DIFF ${res.totalDiff})`,
            stat: intVal,
            skill: progSkill,
            target: res.totalDiff,
            fumbleTable: "netrun",
          });
        });

        foot.querySelector("#pb-cancel").addEventListener("click", close);
        foot.querySelector("#pb-add").addEventListener("click", () => {
          const { selFns, selOpts, str, isSelfDev } = getSelection();
          const res = refreshPreview();
          const name = body.querySelector("#pb-name").value.trim() || "Авторская программа";
          const mainFn = selFns[0] ? selFns[0].name : "Utility";
          const clsMap = {
            "Evasion": "Evasion / Stealth",
            "Stealth": "Evasion / Stealth",
            "Detection": "Detection / Alarm",
            "Alarm": "Detection / Alarm",
            "Controller": "Controllers",
            "Utility": "Utilities",
            "Compiler (Demon)": "Demon / Daemon",
          };
          const cls = clsMap[mainFn] || mainFn;
          const isDemon = cls === "Demon / Daemon";
          const degrades = !["Utilities", "Controllers", "Systemware", "Demon / Daemon"].includes(cls);
          char.netrun.programs.push({
            id: Store.uid("prg"),
            name,
            cls,
            str,
            strText: String(str),
            mu: res.mu,
            cost: res.effectiveCost,
            source: "Своя",
            desc: `${selFns.map((f) => f.name).join(" + ")}${selOpts.length ? " | Опции: " + selOpts.map((o) => o.name).join(", ") : ""} (DIFF ${res.totalDiff})`,
            loaded: true,
            degrades,
            isDemon,
            subprograms: [],
          });
          Store.save("netrun");
          close();
        });
      },
    });
  }

  function addProgramToChar(char, p) {
    const isDemon = p.cls === "Demon / Daemon" && /imp|afreet|succubus|balron|eavesdropper|cream pie/i.test(p.name);
    char.netrun.programs.push({
      id: Store.uid("prg"),
      name: p.name,
      cls: p.cls,
      str: Number(p.str) || 0,
      strText: p.strText || String(p.str || 0),
      mu: Number(p.mu) || 0,
      cost: Number(p.cost) || 0,
      source: p.source || "",
      desc: p.desc || "",
      loaded: true,
      degrades: p.degrades !== false,
      isDemon,
      subprograms: [],
    });
    Store.save("netrun");
  }

  function getEffectiveProgStr(p, nrCalc) {
    let base = Number(p.str) || 0;
    if (p.isDemon && p.subprograms && p.subprograms.length > 2) {
      base = Math.max(0, base - (p.subprograms.length - 2));
    }
    if (p.degrades !== false && nrCalc.degPenalty < 0) {
      base = Math.max(0, base + nrCalc.degPenalty);
    }
    return base;
  }

  function renderDeckTab(char, calc) {
    const nr = char.netrun;
    const nrCalc = calc.netrun;
    const deck = nr.deck;
    const upg = deck.upgrades || { mem: 0, speed: 0, dw: 0, cg: 0 };

    const muPct = nrCalc.muMax > 0 ? Math.min(100, Math.round((nrCalc.muUsed / nrCalc.muMax) * 100)) : 0;
    const muOver = nrCalc.muUsed > nrCalc.muMax;

    const progsRows = (nr.programs || []).map((p, idx) => {
      const effStr = getEffectiveProgStr(p, nrCalc);
      const strDiff = effStr !== (Number(p.str) || 0);
      const demonBlock = p.isDemon ? `
        <div style="margin-top:4px; padding:4px 6px; background:var(--bg-input); border:1px solid var(--border); border-radius:var(--radius-sm);">
          <div class="inline-row small" style="justify-content:space-between;">
            <span>Подпрограммы (${(p.subprograms || []).length}):</span>
            <button type="button" class="btn btn-xs btn-cyan" data-demon-add="${idx}">+ Подпрограмма</button>
          </div>
          ${(p.subprograms || []).map((sp, si) => `
            <div class="inline-row small" style="justify-content:space-between; margin-top:2px;">
              <span>↳ ${UI.esc(sp.name)} <span class="muted">(${UI.esc(sp.cls)}, бой на STR демона ${effStr})</span></span>
              <button type="button" class="btn btn-xs btn-danger" data-demon-del="${idx}" data-sub-i="${si}">✕</button>
            </div>
          `).join("")}
        </div>
      ` : "";

      return `
        <tr>
          <td class="center"><input type="checkbox" data-prg-load="${idx}" ${p.loaded !== false ? "checked" : ""} title="Загружена в память деки" /></td>
          <td><span class="badge ${p.degrades === false ? "badge-green" : ""}">${UI.esc(p.cls)}</span></td>
          <td>
            <b>${UI.esc(p.name)}</b> ${p.source ? `<span class="small muted">[${UI.esc(p.source)}]</span>` : ""}
            <div class="small muted">${UI.esc(p.desc)}</div>
            ${demonBlock}
          </td>
          <td class="center mono">
            <span title="Базовая сила">${UI.esc(p.strText || p.str)}</span>
            ${strDiff ? ` → <b class="text-amber">${effStr}</b>` : ""}
          </td>
          <td class="center mono">${p.mu}</td>
          <td class="right mono">${UI.formatMoney(p.cost)}</td>
          <td class="right"><button type="button" class="btn btn-xs btn-danger" data-prg-del="${idx}">✕</button></td>
        </tr>
      `;
    }).join("") || `<tr><td colspan="7" class="center muted">В деке нет программ. Добавьте из каталога (234 программы) или соберите в конструкторе.</td></tr>`;

    const optsHtml = showOptionsDrawer ? `
      <div class="subcard" style="margin-top:8px;">
        <div class="subcard-title">Опции кибердеки (Нетран В.3–В.4)</div>
        <div class="grid-2" style="max-height:220px; overflow-y:auto;">
          ${NETCAT.deckOptions.map((o) => `
            <label class="small" style="display:flex; gap:6px; align-items:flex-start;">
              <input type="checkbox" data-dopt-id="${o.id}" ${(deck.options || []).includes(o.id) ? "checked" : ""} />
              <span><b>${UI.esc(o.name)}</b> (${UI.esc(o.costText)} eb) — <span class="muted">${UI.esc(o.desc)}</span></span>
            </label>
          `).join("")}
        </div>
      </div>
    ` : "";

    return `
      <div class="grid-2" style="margin-bottom:12px;">
        <div class="subcard">
          <div class="subcard-title">
            <span>Кибердека</span>
            <div class="inline-row">
              <button type="button" class="btn btn-xs btn-cyan" id="btn-pick-deck">Каталог дек (${NETCAT.decks.length})</button>
              <button type="button" class="btn btn-xs" id="btn-toggle-dopt">Опции (${(deck.options || []).length})</button>
            </div>
          </div>
          <div class="grid-2" style="gap:8px;">
            <div class="field"><label class="field-label">Модель</label><input id="dk-name" class="input input-sm" value="${UI.esc(deck.name)}" /></div>
            <div class="field"><label class="field-label">Формат</label>
              <select id="dk-form" class="select select-sm">
                <option value="Стационарная" ${deck.form === "Стационарная" ? "selected" : ""}>Стационарная</option>
                <option value="Портативная/Носимая" ${deck.form === "Портативная/Носимая" ? "selected" : ""}>Портативная / Носимая</option>
                <option value="Сотовая" ${deck.form === "Сотовая" ? "selected" : ""}>Сотовая</option>
                <option value="В киберконечности" ${deck.form === "В киберконечности" ? "selected" : ""}>В киберконечности</option>
              </select>
            </div>
          </div>
          <div class="grid-3" style="gap:8px; margin-top:8px;">
            <div class="field"><label class="field-label">Баз. Speed</label><input id="dk-spd" class="input input-sm mono" type="number" min="-5" max="10" value="${Number(deck.speed) || 0}" /></div>
            <div class="field"><label class="field-label">Баз. MU</label><input id="dk-mu" class="input input-sm mono" type="number" min="1" max="100" value="${Number(deck.mu) || 10}" /></div>
            <div class="field"><label class="field-label">Баз. Data Wall</label><input id="dk-dw" class="input input-sm mono" type="number" min="0" max="20" value="${Number(deck.dw) || 2}" /></div>
          </div>
          <div class="grid-2" style="gap:8px; margin-top:8px;">
            <div class="field"><label class="field-label">Апгрейды (Нетран В.2)</label>
              <div class="inline-row small">
                <label>+10 MU: <input id="upg-mem" type="number" class="input input-sm input-num" style="width:44px;" min="0" max="3" value="${upg.mem || 0}" /></label>
                <label>Spd: <input id="upg-spd" type="number" class="input input-sm input-num" style="width:44px;" min="0" max="5" value="${upg.speed || 0}" /></label>
                <label>DW: <input id="upg-dw" type="number" class="input input-sm input-num" style="width:44px;" min="0" max="10" value="${upg.dw || 0}" /></label>
                <label>CG: <input id="upg-cg" type="number" class="input input-sm input-num" style="width:44px;" min="0" max="10" value="${upg.cg || 0}" /></label>
              </div>
            </div>
            <div class="field"><label class="field-label">Память деки (${nrCalc.muUsed} / ${nrCalc.muMax} MU)</label>
              <div class="meter-bar" style="margin-top:6px;"><div class="meter-fill ${muOver ? "danger" : ""}" style="width:${muPct}%;"></div></div>
              ${nrCalc.loadedDemonPrograms > 0 ? `<div class="small text-amber" style="margin-top:3px;">Демоны замедляют деку: −${nrCalc.loadedDemonPrograms} Speed</div>` : ""}
            </div>
          </div>
          ${optsHtml}
        </div>

        <div class="subcard">
          <div class="subcard-title">Свежесть и Деградация комплекта (§ 4.1)</div>
          <div class="grid-2" style="gap:8px;">
            <div class="field">
              <label class="field-label">Ступень устаревания софта</label>
              <select id="nr-deg-tier" class="select select-sm">
                ${DATA.DEGRADATION_TIERS.map((d) => `<option value="${d.id}" ${nr.degradationTier === d.id ? "selected" : ""}>${UI.esc(d.label)}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label class="field-label">Дата последнего обновления</label>
              <input id="nr-deg-date" class="input input-sm" type="text" placeholder="Например: 2020-08-15" value="${UI.esc(nr.lastUpdatedDate || "")}" />
            </div>
          </div>
          <p class="small muted" style="margin:8px 0 0;">
            В системе «Нетран v0.35» учёт свежести ведётся на весь комплект сразу. Классы <b>Utilities</b>, <b>Controllers</b>, <b>Systemware</b> и <b>Demon</b> не деградируют.
            ${nrCalc.hasTrodes ? `<br><span class="text-amber">Активен 'Trode-набор: −2 к Interface в сети.</span>` : ""}
          </p>
        </div>
      </div>

      <div class="inline-row" style="justify-content:space-between; margin-bottom:8px;">
        <h4 style="margin:0;">Установленные программы (${(nr.programs || []).length})</h4>
        <div class="inline-row">
          <button type="button" class="btn btn-xs btn-cyan" id="btn-prog-catalog">+ Из каталога (${NETCAT.programs.length})</button>
          <button type="button" class="btn btn-xs btn-primary" id="btn-prog-builder">🛠 Конструктор (§ 5)</button>
        </div>
      </div>

      <div class="table-wrap">
        <table class="cp-table">
          <thead><tr><th class="center">Вкл</th><th>Класс</th><th>Программа и описание</th><th class="center">STR (Эфф.)</th><th class="center">MU</th><th class="right">Цена</th><th></th></tr></thead>
          <tbody>${progsRows}</tbody>
        </table>
      </div>
    `;
  }

  function renderLayer06Tab(char, calc) {
    const nr = char.netrun;
    const nrCalc = calc.netrun;

    const nanoRows = (nr.nanocodes || []).map((n, idx) => `
      <tr>
        <td class="center"><input type="checkbox" data-nano-load="${idx}" ${n.loaded !== false ? "checked" : ""} /></td>
        <td><span class="badge ${n.isKey ? "badge-cyan" : "badge-amber"}">${n.isKey ? "Ключ-заготовка" : "Боевой нанокод"}</span></td>
        <td><b>${UI.esc(n.name)}</b><div class="small muted">${UI.esc(n.desc)}</div></td>
        <td class="center mono">${n.str}</td>
        <td class="center mono">${n.mu}</td>
        <td class="right">
          ${!n.isKey ? `<button type="button" class="btn btn-xs btn-cyan" data-nano-run="${idx}" title="1D10 ≤ STR − Темп (на 10 сгорает)">🎲 Запуск</button>` : ""}
          <button type="button" class="btn btn-xs btn-danger" data-nano-del="${idx}">✕</button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="6" class="center muted">Нет нанокодов. Добавьте боевой нанокод или ключ под конкретный класс железа.</td></tr>`;

    const jhRows = (nr.jumpHosts || []).map((j, idx) => `
      <tr>
        <td><input class="input input-sm" value="${UI.esc(j.name)}" data-jh-field="name" data-jh-i="${idx}" /></td>
        <td>
          <select class="select select-sm" data-jh-field="watchdogStr" data-jh-i="${idx}">
            <option value="3" ${Number(j.watchdogStr) === 3 ? "selected" : ""}>Спальный (Bloodhound 3)</option>
            <option value="5" ${Number(j.watchdogStr) === 5 ? "selected" : ""}>Деловой центр (5)</option>
            <option value="6" ${Number(j.watchdogStr) === 6 ? "selected" : ""}>Корпорация/Цель (Hellhound 6)</option>
          </select>
        </td>
        <td>
          <select class="select select-sm" data-jh-field="legality" data-jh-i="${idx}">
            <option value="-2" ${Number(j.legality) === -2 ? "selected" : ""}>Подрядчик/Учётка (−2)</option>
            <option value="0" ${Number(j.legality) === 0 ? "selected" : ""}>Шкаф/Машина (+0)</option>
            <option value="1" ${Number(j.legality) === 1 ? "selected" : ""}>Захваченный узел (+1)</option>
            <option value="2" ${Number(j.legality) === 2 ? "selected" : ""}>Диспетчерская (+2)</option>
            <option value="3" ${Number(j.legality) === 3 ? "selected" : ""}>Полиция / NetWatch (+3)</option>
          </select>
        </td>
        <td>
          <select class="select select-sm" data-jh-field="noise" data-jh-i="${idx}">
            <option value="0" ${Number(j.noise) === 0 ? "selected" : ""}>Чтение (+0)</option>
            <option value="1" ${Number(j.noise) === 1 ? "selected" : ""}>Переключение (+1)</option>
            <option value="3" ${Number(j.noise) === 3 ? "selected" : ""}>Авария/Блэкаут (+3)</option>
          </select>
        </td>
        <td><input class="input input-sm" style="width:110px;" value="${UI.esc(j.status || "Активен")}" data-jh-field="status" data-jh-i="${idx}" /></td>
        <td class="right">
          <button type="button" class="btn btn-xs btn-cyan" data-jh-burn="${idx}" title="STR + 1D10 + шум + законность ≥ 15">🎲 Сгорание</button>
          <button type="button" class="btn btn-xs btn-danger" data-jh-del="${idx}">✕</button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="6" class="center muted">Jump host'ы пока не добавлены.</td></tr>`;

    return `
      <div class="subcard" style="margin-bottom:12px;">
        <div class="subcard-title">
          <span>Слой 06 (microNet): Нанокод и Ключи-заготовки (§ 3.5.7)</span>
          <div class="inline-row">
            <button type="button" class="btn btn-xs btn-cyan" id="btn-add-nano">+ Боевой нанокод (${NETCAT.nanocodes.length})</button>
            <button type="button" class="btn btn-xs" id="btn-add-key">+ Ключ под железо</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="cp-table">
            <thead><tr><th class="center">Вкл</th><th>Вид</th><th>Название и эффект</th><th class="center">STR</th><th class="center">MU</th><th></th></tr></thead>
            <tbody>${nanoRows}</tbody>
          </table>
        </div>
      </div>

      <div class="subcard">
        <div class="subcard-title">
          <span>Jump Host'ы — мосты в закрытые сети (§ 3.10)</span>
          <button type="button" class="btn btn-xs btn-cyan" id="btn-add-jh">+ Добавить Jump Host</button>
        </div>
        <div class="table-wrap">
          <table class="cp-table">
            <thead><tr><th>Объект / Учётная запись</th><th>Расположение (STR)</th><th>Законность</th><th>Шум сессии</th><th>Статус</th><th></th></tr></thead>
            <tbody>${jhRows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderRunTab(char, calc) {
    const nr = char.netrun;
    const nrCalc = calc.netrun;

    const alarmHtml = DATA.ALARM_LADDER.map((step) => `
      <button type="button" class="alarm-step ${nrCalc.alarmLevel === step.level ? "active" : ""}" data-lvl="${step.level}" data-set-alarm="${step.level}">
        <div class="alarm-step-title">${UI.esc(step.name)}</div>
        <div class="alarm-step-desc">${UI.esc(step.desc)}</div>
      </button>
    `).join("");

    const controllers = (nr.programs || []).filter((p) => p.cls === "Controllers");
    const breakers = (nr.programs || []).filter((p) => p.cls === "Intrusion" || p.cls === "Decryption");

    return `
      <div class="subcard" style="margin-bottom:12px;">
        <div class="subcard-title">
          <span>Шкала Тревоги (§ 2.6)</span>
          <button type="button" class="btn btn-xs btn-danger" id="btn-roll-trace-loc">🎲 Бросок локализации (Ступень 3)</button>
        </div>
        <div class="alarm-ladder">${alarmHtml}</div>
      </div>

      <div class="grid-3" style="margin-bottom:12px;">
        <div class="subcard">
          <div class="subcard-title">Ход и Действия (§ 1.2)</div>
          <div class="inline-row" style="justify-content:space-between; margin-bottom:8px;">
            <span>Потрачено: <b class="mono text-cyan">${nr.actionsSpent || 0} / ${nrCalc.actionsPerTurn}</b></span>
            <div class="inline-row">
              <button type="button" class="btn btn-xs btn-cyan" id="btn-act-plus">+1 Действие</button>
              <button type="button" class="btn btn-xs" id="btn-act-reset">Новый ход</button>
            </div>
          </div>
          <div class="field">
            <label class="field-label">Темп цели (§ 4.2)</label>
            <select id="run-tempo" class="select select-sm">
              ${DATA.NET_TEMPOS.map((t) => `<option value="${t.id}" ${nr.targetTempo === t.id ? "selected" : ""}>${UI.esc(t.label)}</option>`).join("")}
            </select>
          </div>
          <div class="field" style="margin-top:6px;">
            <label class="field-label">Тип подключения</label>
            <select id="run-conn" class="select select-sm">
              <option value="0">Беспроводное / Радио (+0 к скану)</option>
              <option value="5">Проводное / В порт (+5 к скану)</option>
            </select>
          </div>
        </div>

        <div class="subcard">
          <div class="subcard-title">Сетка, Контроллеры и Взлом</div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            <button type="button" class="btn btn-sm btn-cyan" id="btn-run-scan">📡 Скан сети (NetMap: +${4 + nrCalc.effectiveInterfaceHalf + nrCalc.alarmRollPenalty})</button>
            <div class="inline-row">
              <select id="run-ctrl-sel" class="select select-sm" style="flex:1;">
                ${controllers.length
                  ? controllers.map((c) => `<option value="${c.str}">${UI.esc(c.name)} (STR ${c.str})</option>`).join("")
                  : `<option value="5">Специалист (STR 5)</option><option value="3">Genie (STR 3)</option>`}
              </select>
              <button type="button" class="btn btn-sm btn-primary" id="btn-run-ctrl">Захват узла</button>
            </div>
            <div class="inline-row">
              <select id="run-brk-sel" class="select select-sm" style="flex:1;">
                ${breakers.length
                  ? breakers.map((b) => `<option value="${getEffectiveProgStr(b, nrCalc)}">${UI.esc(b.name)} (STR ${getEffectiveProgStr(b, nrCalc)})</option>`).join("")
                  : `<option value="4">Базовая (STR 4)</option>`}
              </select>
              <input id="run-wall-str" class="input input-sm input-num" style="width:52px;" type="number" min="1" max="15" value="4" title="STR стены или ворот цели" />
              <button type="button" class="btn btn-sm" id="btn-run-wall">Взлом</button>
            </div>
            <button type="button" class="btn btn-sm btn-danger" id="btn-run-jackout">🔌 Jack Out (1D10 ≤ 8)</button>
          </div>
        </div>

        <div class="subcard">
          <div class="subcard-title">Слой 06: Фазы microNet (§ 3.5.4)</div>
          <div class="field" style="margin-bottom:6px;">
            <label class="field-label">Сложность объекта</label>
            <select id="run-mnet-obj" class="select select-sm">
              ${NETCAT.micronetObjects.map((o) => `<option value="${o.diff}">${UI.esc(o.name)} (${o.diff})</option>`).join("")}
            </select>
          </div>
          <div class="inline-row small" style="margin-bottom:6px;">
            <label><input id="run-mnet-closed" type="checkbox" /> Закрытое (+5, Elect.)</label>
            <label><input id="run-mnet-scram" type="checkbox" /> Скремблер (+10)</label>
            <label><input id="run-mnet-resist" type="checkbox" /> Сопротивляется (+10)</label>
          </div>
          <div class="inline-row small" style="margin-bottom:8px;">
            <label>Бонус ключа: <input id="run-mnet-key" class="input input-sm input-num" style="width:46px;" type="number" min="0" max="4" value="0" /></label>
          </div>
          <div class="grid-2" style="gap:4px;">
            <button type="button" class="btn btn-xs btn-cyan" data-mnet-phase="1">Фаза 1 (Линк)</button>
            <button type="button" class="btn btn-xs btn-cyan" data-mnet-phase="2">Фаза 2 (Карта)</button>
            <button type="button" class="btn btn-xs btn-cyan" data-mnet-phase="3">Фаза 3 (CPU)</button>
            <button type="button" class="btn btn-xs btn-primary" data-mnet-phase="4">Фаза 4 (Код +5)</button>
          </div>
        </div>
      </div>

      <div id="run-last-report" class="subcard" style="background:var(--bg-input);">${lastRunReport || "Выберите действие забега выше — результат и эффекты правил отразятся здесь и в журнале бросков."}</div>
    `;
  }

  function renderNetrun(char, calc) {
    const container = document.getElementById("sec-netrun");
    if (!container) return;

    const nr = char.netrun;
    const nrCalc = calc.netrun;

    const toolsHtml = `
      <span class="badge ${nrCalc.mode === "v035" ? "badge-cyan" : ""} mono">${nrCalc.mode === "v035" ? "Нетран v0.35" : "Классика CP2020"}</span>
      <span class="badge badge-green mono">Действий: ${nrCalc.actionsPerTurn} (Spd ${nrCalc.effSpeed >= 0 ? "+" + nrCalc.effSpeed : nrCalc.effSpeed})</span>
      <span class="badge mono">DW: ${nrCalc.dwTotal}</span>
      <span class="badge ${nrCalc.muFree < 0 ? "badge-danger" : "badge-cyan"} mono">MU: ${nrCalc.muUsed}/${nrCalc.muMax}</span>
      <span class="badge mono">Interface/2: +${nrCalc.effectiveInterfaceHalf} (${nrCalc.effectiveInterface})</span>
      <button type="button" class="btn btn-xs btn-primary" id="btn-net-init">🎲 Сет. Иниц (+${calc.derived.netInitiativeBonus})</button>
    `;

    let tabBody = "";
    if (activeTab === "deck") tabBody = renderDeckTab(char, calc);
    else if (activeTab === "layer06") tabBody = renderLayer06Tab(char, calc);
    else tabBody = renderRunTab(char, calc);

    container.innerHTML = `
      ${UI.renderSectionHeader("netrun", "Кибердека, Программы и Нетраннинг", toolsHtml, char)}
      <div class="section-body">
        <div class="tab-bar">
          <button type="button" class="tab-btn ${activeTab === "deck" ? "active" : ""}" data-nr-tab="deck">💻 Кибердека и Софт</button>
          <button type="button" class="tab-btn ${activeTab === "layer06" ? "active" : ""}" data-nr-tab="layer06">🔌 Слой 06 (microNet) и Jump Host'ы</button>
          <button type="button" class="tab-btn ${activeTab === "run" ? "active" : ""}" data-nr-tab="run">⚡ Панель забега (Тревога и Броски)</button>
        </div>
        ${tabBody}
      </div>
    `;

    UI.bindSectionCollapse(container, "netrun", char);

    container.querySelector("#btn-net-init").addEventListener("click", () => {
      Dice.rollD10Check({
        label: "Сетевая инициатива (РЕФ + Speed деки)",
        stat: calc.statsInfo.stats.REF.total,
        skill: nrCalc.effSpeed,
        explode: false,
      });
    });

    container.querySelectorAll("[data-nr-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.nrTab;
        renderNetrun(char, calc);
      });
    });

    // Bind Tab 1: Deck & Programs
    if (activeTab === "deck") {
      container.querySelector("#btn-pick-deck").addEventListener("click", () => {
        UI.openCatalogModal({
          title: `Каталог кибердек (${NETCAT.decks.length} моделей)`,
          items: NETCAT.decks,
          searchFields: ["name", "form", "notes"],
          actionLabel: "Выбрать",
          columns: [
            { label: "Модель", render: (d) => `<b>${UI.esc(d.name)}</b><div class="small muted">${UI.esc(d.form)}</div>` },
            { label: "Speed", key: "speed" },
            { label: "MU", key: "mu" },
            { label: "DW", key: "dw" },
            { label: "Цена", key: "costText" },
            { label: "Особенности", render: (d) => `<span class="small">${UI.esc(d.notes)}</span>` },
          ],
          onPick(d) {
            nr.deck.name = d.name;
            nr.deck.form = d.form;
            nr.deck.speed = d.speed;
            nr.deck.mu = d.mu;
            nr.deck.dw = d.dw;
            nr.deck.cost = d.cost;
            nr.deck.notes = d.notes;
            Store.save("netrun");
            UI.closeDialog();
          },
        });
      });

      container.querySelector("#btn-toggle-dopt").addEventListener("click", () => {
        showOptionsDrawer = !showOptionsDrawer;
        renderNetrun(char, calc);
      });

      container.querySelectorAll("[data-dopt-id]").forEach((chk) => {
        chk.addEventListener("change", () => {
          nr.deck.options = nr.deck.options || [];
          const id = chk.dataset.doptId;
          if (chk.checked && !nr.deck.options.includes(id)) nr.deck.options.push(id);
          else if (!chk.checked) nr.deck.options = nr.deck.options.filter((x) => x !== id);
          Store.save("netrun");
        });
      });

      container.querySelector("#dk-name").addEventListener("change", (e) => { nr.deck.name = e.target.value; Store.save("netrun"); });
      container.querySelector("#dk-form").addEventListener("change", (e) => { nr.deck.form = e.target.value; Store.save("netrun"); });
      container.querySelector("#dk-spd").addEventListener("change", (e) => { nr.deck.speed = parseInt(e.target.value, 10) || 0; Store.save("netrun"); });
      container.querySelector("#dk-mu").addEventListener("change", (e) => { nr.deck.mu = Math.max(1, parseInt(e.target.value, 10) || 10); Store.save("netrun"); });
      container.querySelector("#dk-dw").addEventListener("change", (e) => { nr.deck.dw = Math.max(0, parseInt(e.target.value, 10) || 0); Store.save("netrun"); });

      nr.deck.upgrades = nr.deck.upgrades || { mem: 0, speed: 0, dw: 0, cg: 0 };
      container.querySelector("#upg-mem").addEventListener("change", (e) => { nr.deck.upgrades.mem = Math.max(0, parseInt(e.target.value, 10) || 0); Store.save("netrun"); });
      container.querySelector("#upg-spd").addEventListener("change", (e) => { nr.deck.upgrades.speed = Math.max(0, Math.min(5, parseInt(e.target.value, 10) || 0)); Store.save("netrun"); });
      container.querySelector("#upg-dw").addEventListener("change", (e) => { nr.deck.upgrades.dw = Math.max(0, Math.min(10, parseInt(e.target.value, 10) || 0)); Store.save("netrun"); });
      container.querySelector("#upg-cg").addEventListener("change", (e) => { nr.deck.upgrades.cg = Math.max(0, Math.min(10, parseInt(e.target.value, 10) || 0)); Store.save("netrun"); });

      container.querySelector("#nr-deg-tier").addEventListener("change", (e) => { nr.degradationTier = e.target.value; Store.save("netrun"); });
      container.querySelector("#nr-deg-date").addEventListener("change", (e) => { nr.lastUpdatedDate = e.target.value; Store.save("netrun"); });

      container.querySelector("#btn-prog-catalog").addEventListener("click", () => {
        UI.openCatalogModal({
          title: `Каталог программ Нетран v0.35 (${NETCAT.programs.length})`,
          items: NETCAT.programs,
          searchFields: ["name", "cls", "desc", "source"],
          columns: [
            { label: "Программа", render: (p) => `<b>${UI.esc(p.name)}</b> <span class="small muted">${p.source ? `[${UI.esc(p.source)}]` : ""}</span>` },
            { label: "Класс", key: "cls" },
            { label: "STR", key: "strText" },
            { label: "MU", key: "muText" },
            { label: "Цена", key: "costText" },
            { label: "Эффект", render: (p) => `<span class="small">${UI.esc(p.desc)}</span>` },
          ],
          onPick(p) { addProgramToChar(char, p); },
        });
      });

      container.querySelector("#btn-prog-builder").addEventListener("click", () => openProgramBuilderModal(char));

      container.querySelectorAll("[data-prg-load]").forEach((chk) => {
        chk.addEventListener("change", () => {
          nr.programs[Number(chk.dataset.prgLoad)].loaded = chk.checked;
          Store.save("netrun");
        });
      });
      container.querySelectorAll("[data-prg-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          nr.programs.splice(Number(btn.dataset.prgDel), 1);
          Store.save("netrun");
        });
      });
      container.querySelectorAll("[data-demon-add]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const dIdx = Number(btn.dataset.demonAdd);
          UI.openCatalogModal({
            title: "Загрузить подпрограмму в Демона",
            items: NETCAT.programs.filter((p) => p.cls !== "Demon / Daemon" && p.cls !== "Systemware"),
            searchFields: ["name", "cls", "desc"],
            columns: [
              { label: "Программа", key: "name" },
              { label: "Класс", key: "cls" },
              { label: "Эффект", render: (p) => `<span class="small">${UI.esc(p.desc)}</span>` },
            ],
            onPick(p) {
              const demon = nr.programs[dIdx];
              demon.subprograms = demon.subprograms || [];
              demon.subprograms.push({ name: p.name, cls: p.cls });
              Store.save("netrun");
              UI.closeDialog();
            },
          });
        });
      });
      container.querySelectorAll("[data-demon-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const demon = nr.programs[Number(btn.dataset.demonDel)];
          if (demon && demon.subprograms) {
            demon.subprograms.splice(Number(btn.dataset.subI), 1);
            Store.save("netrun");
          }
        });
      });
    }

    // Bind Tab 2: Layer 06 & Jump Hosts
    if (activeTab === "layer06") {
      container.querySelector("#btn-add-nano").addEventListener("click", () => {
        UI.openCatalogModal({
          title: "Боевой нанокод (§ 3.5.7)",
          items: NETCAT.nanocodes,
          searchFields: ["name", "desc"],
          columns: [
            { label: "Нанокод", key: "name" },
            { label: "STR", key: "str" },
            { label: "MU", key: "mu" },
            { label: "Цена", key: "cost" },
            { label: "Эффект", render: (n) => `<span class="small">${UI.esc(n.desc)}</span>` },
          ],
          onPick(n) {
            nr.nanocodes.push({ ...n, id: Store.uid("nano"), isKey: false, loaded: true });
            Store.save("netrun");
          },
        });
      });
      container.querySelector("#btn-add-key").addEventListener("click", () => {
        nr.nanocodes.push({
          id: Store.uid("key"),
          name: "Ключ под класс железа (+4)",
          str: 4,
          mu: 1,
          cost: 140,
          desc: "Бонус +4 к броскам фаз 2–4 в microNet этого класса железа (§ 3.5.7).",
          isKey: true,
          loaded: true,
        });
        Store.save("netrun");
      });
      container.querySelectorAll("[data-nano-load]").forEach((chk) => {
        chk.addEventListener("change", () => { nr.nanocodes[Number(chk.dataset.nanoLoad)].loaded = chk.checked; Store.save("netrun"); });
      });
      container.querySelectorAll("[data-nano-run]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const n = nr.nanocodes[Number(btn.dataset.nanoRun)];
          if (!n) return;
          const res = Dice.rollUnder({
            label: `Нанокод ${n.name} (STR ${n.str} − темп ${Math.abs(nrCalc.tempoPenalty)})`,
            target: n.str + nrCalc.tempoPenalty,
          });
          if (res.total === 10) {
            res.note = "Натуральная «10»! Нанокод уничтожается и списывается из памяти (§ 3.5.7)!";
          }
        });
      });
      container.querySelectorAll("[data-nano-del]").forEach((btn) => {
        btn.addEventListener("click", () => { nr.nanocodes.splice(Number(btn.dataset.nanoDel), 1); Store.save("netrun"); });
      });

      container.querySelector("#btn-add-jh").addEventListener("click", () => {
        nr.jumpHosts.push({ id: Store.uid("jh"), name: "Сервер подрядчика", watchdogStr: 5, legality: -2, noise: 0, status: "Активен" });
        Store.save("netrun");
      });
      container.querySelectorAll("[data-jh-field]").forEach((el) => {
        el.addEventListener("change", () => {
          const j = nr.jumpHosts[Number(el.dataset.jhI)];
          if (!j) return;
          const f = el.dataset.jhField;
          j[f] = ["watchdogStr", "legality", "noise"].includes(f) ? parseInt(el.value, 10) : el.value;
          Store.save("netrun");
        });
      });
      container.querySelectorAll("[data-jh-burn]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const j = nr.jumpHosts[Number(btn.dataset.jhBurn)];
          if (!j) return;
          const res = Dice.rollD10Check({
            label: `Трассировка Jump Host: ${j.name}`,
            stat: Number(j.watchdogStr) || 5,
            skill: Number(j.legality) || 0,
            mod: Number(j.noise) || 0,
            target: 15,
            explode: false,
            fumbleTable: "netrun",
          });
          if (res.outcome) {
            const days = Dice.d(6) + 1;
            j.status = `Сгорает (${days} дн.)`;
            Store.save("netrun");
          }
        });
      });
      container.querySelectorAll("[data-jh-del]").forEach((btn) => {
        btn.addEventListener("click", () => { nr.jumpHosts.splice(Number(btn.dataset.jhDel), 1); Store.save("netrun"); });
      });
    }

    // Bind Tab 3: Run Panel
    if (activeTab === "run") {
      const reportEl = container.querySelector("#run-last-report");
      function showReport(html) {
        lastRunReport = html;
        if (reportEl) reportEl.innerHTML = html;
      }

      container.querySelectorAll("[data-set-alarm]").forEach((btn) => {
        btn.addEventListener("click", () => {
          nr.alarmLevel = Number(btn.dataset.setAlarm);
          Store.save("netrun");
        });
      });
      container.querySelector("#btn-roll-trace-loc").addEventListener("click", () => {
        const r = Dice.d(10);
        let msg = "Точка подключения: конкретная розетка / стол!";
        if (r === 1) msg = "Ничего. Всплеск списан на помехи.";
        else if (r <= 4) msg = "В сети чужой. Откуда — неизвестно.";
        else if (r <= 7) msg = "Сектор: этаж, крыло здания или соседний квартал.";
        else if (r <= 9) msg = "Помещение (предел для радиосвязи!).";
        const entry = Dice.pushLog({ type: "info", label: "Локализация (Ступень 3)", total: r, badge: r >= 8 ? "fumble" : "normal", breakdown: `1D10 = ${r}`, note: msg });
        showReport(`<b>Локализация (${entry.total}):</b> ${UI.esc(msg)}`);
      });

      container.querySelector("#btn-act-plus").addEventListener("click", () => {
        nr.actionsSpent = (Number(nr.actionsSpent) || 0) + 1;
        Store.save("netrun");
      });
      container.querySelector("#btn-act-reset").addEventListener("click", () => {
        nr.actionsSpent = 0;
        Store.save("netrun");
      });
      container.querySelector("#run-tempo").addEventListener("change", (e) => { nr.targetTempo = e.target.value; Store.save("netrun"); });

      container.querySelector("#btn-run-scan").addEventListener("click", () => {
        const connBonus = parseInt(container.querySelector("#run-conn").value, 10) || 0;
        const netmap = (nr.programs || []).find((p) => /netmap/i.test(p.name));
        const str = netmap ? (Number(netmap.str) || 4) : 4;
        const res = Dice.rollD10Check({
          label: "Скан сети (NetMap)",
          stat: str,
          skill: nrCalc.effectiveInterfaceHalf,
          mod: connBonus + nrCalc.tempoPenalty + nrCalc.alarmRollPenalty,
          fumbleTable: "netrun",
        });
        let tier = "15+: Всё, включая скрытое!";
        if (res.total <= 4) tier = "≤4: Только факт существования сети.";
        else if (res.total <= 9) tier = "5–9: Заметное (камера у входа, терминал).";
        else if (res.total <= 14) tier = "10–14: Половина устройств (на выбор мастера).";
        showReport(`<b>Скан NetMap = ${res.total}</b> <span class="small muted">(${UI.esc(res.breakdown)})</span><br>${UI.esc(tier)}`);
      });

      container.querySelector("#btn-run-ctrl").addEventListener("click", () => {
        const str = parseInt(container.querySelector("#run-ctrl-sel").value, 10) || 4;
        const res = Dice.rollUnder({
          label: `Захват узла контроллером (STR ${str})`,
          target: str,
          mod: nrCalc.tempoPenalty + nrCalc.alarmRollPenalty,
        });
        showReport(`<b>Захват узла:</b> <span class="badge ${res.outcome ? "badge-green" : "badge-danger"}">${res.outcome ? "УСПЕХ" : "ПРОВАЛ (Тревога +1)"}</span> ${UI.esc(res.breakdown)}`);
      });

      container.querySelector("#btn-run-wall").addEventListener("click", () => {
        const progStr = parseInt(container.querySelector("#run-brk-sel").value, 10) || 4;
        const targetStr = parseInt(container.querySelector("#run-wall-str").value, 10) || 4;
        const opp = targetStr + Dice.d(10);
        const res = Dice.rollD10Check({
          label: `Взлом преграды (STR ${targetStr})`,
          stat: progStr,
          skill: nrCalc.effectiveInterfaceHalf,
          mod: nrCalc.alarmRollPenalty,
          target: opp,
          isOpposed: true,
          fumbleTable: "netrun",
        });
        showReport(`<b>Взлом преграды:</b> Вы <b>${res.total}</b> vs Система <b>${opp}</b> → <span class="badge ${res.outcome ? "badge-green" : "badge-danger"}">${res.outcome ? "ПРОБИТО" : "ДЕРЖИТ (Тревога +1)"}</span>`);
      });

      container.querySelector("#btn-run-jackout").addEventListener("click", () => {
        const res = Dice.rollUnder({ label: "Jack Out (Выход из сети)", target: 8 });
        showReport(`<b>Jack Out:</b> <span class="badge ${res.outcome ? "badge-green" : "badge-danger"}">${res.outcome ? "БЕЗОПАСНЫЙ ВЫХОД" : "НЕУДАЧА (остался в сети)"}</span> ${UI.esc(res.breakdown)}`);
      });

      container.querySelectorAll("[data-mnet-phase]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const phase = Number(btn.dataset.mnetPhase);
          const objDiff = parseInt(container.querySelector("#run-mnet-obj").value, 10) || 15;
          const closed = container.querySelector("#run-mnet-closed").checked;
          const scram = container.querySelector("#run-mnet-scram").checked;
          const resist = container.querySelector("#run-mnet-resist").checked;
          const keyBonus = parseInt(container.querySelector("#run-mnet-key").value, 10) || 0;

          const intVal = calc.statsInfo.stats.INT.total;
          const getRank = (id) => (char.skills.find((s) => s.id === id) || {}).rank || 0;

          let diff = 15;
          let skVal = nrCalc.effectiveInterface;
          let skName = "Interface";
          let mod = nrCalc.alarmRollPenalty;

          if (phase === 1) {
            diff = 15 + (closed ? 5 : 0) + (scram ? 10 : 0);
            if (closed) { skVal = getRank("tech_electronics"); skName = "Electronics"; }
            else { mod += (nrCalc.effSpeed * 2); }
          } else if (phase === 2) {
            diff = objDiff;
            skVal = Math.max(getRank("int_sysknow"), getRank("tech_cybertech"));
            skName = "SysKnow/CyberTech";
            mod += keyBonus;
          } else if (phase === 3) {
            diff = objDiff + (resist ? 10 : 0);
            skVal = getRank("int_programming");
            skName = "Programming";
            mod += keyBonus;
          } else if (phase === 4) {
            diff = objDiff + 5;
            skVal = getRank("int_programming");
            skName = "Programming";
            mod += keyBonus;
          }

          const res = Dice.rollD10Check({
            label: `microNet Фаза ${phase} (${skName}, DIFF ${diff})`,
            stat: intVal,
            skill: skVal,
            mod,
            target: diff,
            fumbleTable: "micronet",
          });

          let failInfo = "";
          if (!res.outcome) {
            const fRoll = Dice.d(10);
            failInfo = `<br><span class="text-danger"><b>Таблица сбоев microNet (1D10=${fRoll}):</b> ${UI.esc(Dice.lookupFumble("micronet", fRoll))}</span>`;
          }
          showReport(`<b>microNet Фаза ${phase}:</b> ${res.total} vs DIFF ${diff} → <span class="badge ${res.outcome ? "badge-green" : "badge-danger"}">${res.outcome ? "ПРОЙДЕНА" : "ПРОВАЛ"}</span>${failInfo}`);
        });
      });
    }
  }

  return { renderNetrun };
})();
