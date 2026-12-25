// UI Modules: Lifestyle & Finances, Lifepath, Contacts, and Notes.
window.CP2020 = window.CP2020 || {};

window.CP2020.UILife = (function () {
  const DATA = window.CP2020.RULES_DATA;
  const Dice = window.CP2020.Dice;
  const Store = window.CP2020.Store;
  const Lifepath = window.CP2020.Lifepath;
  const UI = window.CP2020.UI;

  let haggleResult = "";

  // -------------------- 1. LIFESTYLE & FINANCES --------------------
  function renderLifestyle(char, calc) {
    const container = document.getElementById("sec-lifestyle");
    if (!container) return;

    const ls = char.lifestyle;
    const credTotal = (ls.credchips || []).reduce((s, c) => s + (Number(c.balance) || 0), 0);
    const totalMoney = (Number(ls.cash) || 0) + credTotal;
    const housingMonthly = (ls.housing || []).reduce((s, h) => s + ((Number(h.costPerRoom) || 0) * (Number(h.rooms) || 1)), 0);
    const servicesMonthly = (ls.services || []).reduce((s, srv) => s + (Number(srv.cost) || 0), 0);
    const grocType = DATA.GROCERIES_TYPES.find((g) => g.id === ls.groceries.type) || DATA.GROCERIES_TYPES[0];
    const grocWeekly = Math.round(grocType.baseCost * (Number(ls.groceries.quality) || 1));

    const toolsHtml = `
      <span class="badge badge-cyan mono">Всего средств: ${UI.formatMoney(totalMoney)}</span>
      <span class="badge mono">Расходы/мес: ${UI.formatMoney(housingMonthly + servicesMonthly + grocWeekly * 4)}</span>
    `;

    const credRows = (ls.credchips || []).map((cc, i) => `
      <div class="inline-row" style="margin-bottom:4px;">
        <input class="input input-sm" style="flex:1;" value="${UI.esc(cc.name)}" data-cc-name="${i}" />
        <input type="number" class="input input-sm input-num" style="width:90px;" value="${Number(cc.balance) || 0}" data-cc-bal="${i}" />
        <button type="button" class="btn btn-xs btn-danger" data-cc-del="${i}">✕</button>
      </div>
    `).join("");

    const housingRows = (ls.housing || []).map((h, i) => `
      <div class="inline-row small" style="margin-bottom:4px; justify-content:space-between;">
        <span><b>${UI.esc(h.name)}</b> (${h.rooms} комн. × ${h.costPerRoom} eb)</span>
        <div class="inline-row">
          <span class="mono">${UI.formatMoney(h.costPerRoom * h.rooms)}/мес</span>
          <button type="button" class="btn btn-xs btn-danger" data-hs-del="${i}">✕</button>
        </div>
      </div>
    `).join("") || `<div class="small muted">Жильё не выбрано.</div>`;

    const srvRows = (ls.services || []).map((srv, i) => `
      <div class="inline-row small" style="margin-bottom:4px; justify-content:space-between;">
        <span>${UI.esc(srv.name)}</span>
        <div class="inline-row">
          <span class="mono">${UI.formatMoney(srv.cost)}/мес</span>
          <button type="button" class="btn btn-xs btn-danger" data-srv-del="${i}">✕</button>
        </div>
      </div>
    `).join("") || `<div class="small muted">Подписки не добавлены.</div>`;

    const idRows = (ls.identities || []).map((idObj, i) => `
      <tr>
        <td><input class="input input-sm" value="${UI.esc(idObj.name)}" data-sin-field="name" data-sin-i="${i}" placeholder="Имя / Алиас" /></td>
        <td><input class="input input-sm mono" value="${UI.esc(idObj.sin)}" data-sin-field="sin" data-sin-i="${i}" placeholder="SIN номер" /></td>
        <td><input class="input input-sm" value="${UI.esc(idObj.notes)}" data-sin-field="notes" data-sin-i="${i}" placeholder="Легенда" /></td>
        <td class="right"><button type="button" class="btn btn-xs btn-danger" data-sin-del="${i}">✕</button></td>
      </tr>
    `).join("") || `<tr><td colspan="4" class="center muted small">Нет дополнительных личностей / SIN.</td></tr>`;

    container.innerHTML = `
      ${UI.renderSectionHeader("lifestyle", "Финансы, Образ жизни, Жильё и Торг", toolsHtml, char)}
      <div class="section-body">
        <div class="grid-3">
          <!-- Money & Salary -->
          <div class="subcard">
            <div class="subcard-title">Евробаксы и Кредитные чипы</div>
            <div class="field" style="margin-bottom:8px;">
              <label class="field-label">Наличные (Cash eb)</label>
              <div class="inline-row">
                <input id="ls-cash" class="input input-sm mono" style="flex:1;" type="number" value="${Number(ls.cash) || 0}" />
                <button type="button" class="btn btn-xs" id="btn-cash-minus" title="Вычесть сумму">−100</button>
                <button type="button" class="btn btn-xs btn-cyan" id="btn-cash-plus" title="Добавить сумму">+100</button>
              </div>
            </div>
            <div class="inline-row small" style="justify-content:space-between; margin-bottom:4px;">
              <b>Кредитные чипы (${UI.formatMoney(credTotal)})</b>
              <button type="button" class="btn btn-xs btn-cyan" id="btn-add-cc">+ Чип</button>
            </div>
            ${credRows}
            <hr style="border:none; border-top:1px solid var(--border); margin:10px 0;">
            <div class="field">
              <label class="field-label">Месячная зарплата (eb)</label>
              <div class="inline-row">
                <input id="ls-salary" class="input input-sm mono" style="flex:1;" type="number" min="0" value="${Number(ls.salary.amount) || 0}" />
                <button type="button" class="btn btn-xs btn-primary" id="btn-payday">💵 Получить</button>
              </div>
            </div>
          </div>

          <!-- Housing & Services & Groceries -->
          <div class="subcard">
            <div class="subcard-title"><span>Жильё и Сервисы</span><button type="button" class="btn btn-xs btn-danger" id="btn-pay-month">Оплатить месяц</button></div>
            <div class="inline-row" style="margin-bottom:6px;">
              <select id="hs-preset" class="select select-sm" style="flex:1;">
                ${DATA.HOUSING_TYPES.map((h) => `<option value="${h.id}">${UI.esc(h.label)} (${h.costPerRoom} eb/комн.)</option>`).join("")}
              </select>
              <button type="button" class="btn btn-xs btn-cyan" id="btn-add-hs">+ Жильё</button>
            </div>
            ${housingRows}
            <hr style="border:none; border-top:1px solid var(--border); margin:8px 0;">
            <div class="inline-row" style="margin-bottom:6px;">
              <select id="srv-preset" class="select select-sm" style="flex:1;">
                ${DATA.SERVICES_PRESETS.map((s, idx) => `<option value="${idx}">${UI.esc(s.name)} (${s.cost} eb)</option>`).join("")}
              </select>
              <button type="button" class="btn btn-xs btn-cyan" id="btn-add-srv">+ Сервис</button>
            </div>
            ${srvRows}
            <hr style="border:none; border-top:1px solid var(--border); margin:8px 0;">
            <div class="small"><b>Питание (${UI.formatMoney(grocWeekly)}/нед.):</b></div>
            <div class="inline-row" style="margin-top:4px;">
              <select id="groc-type" class="select select-sm" style="flex:1;">
                ${DATA.GROCERIES_TYPES.map((g) => `<option value="${g.id}" ${ls.groceries.type === g.id ? "selected" : ""}>${UI.esc(g.label)} (${g.baseCost} eb)</option>`).join("")}
              </select>
              <select id="groc-qual" class="select select-sm" style="width:110px;">
                <option value="0.5" ${ls.groceries.quality == 0.5 ? "selected" : ""}>Бедное ×0.5</option>
                <option value="1" ${ls.groceries.quality == 1 ? "selected" : ""}>Обычное ×1</option>
                <option value="2" ${ls.groceries.quality == 2 ? "selected" : ""}>Хорошее ×2</option>
                <option value="3" ${ls.groceries.quality == 3 ? "selected" : ""}>Элитное ×3</option>
              </select>
            </div>
          </div>

          <!-- Haggling Calculator -->
          <div class="subcard">
            <div class="subcard-title">Калькулятор торга (Haggling)</div>
            <div class="grid-2" style="gap:6px; margin-bottom:8px;">
              <div class="field"><label class="field-label">Баз. цена (eb)</label><input id="hg-price" class="input input-sm mono" type="number" min="1" value="1000" /></div>
              <div class="field"><label class="field-label">Сделка оппонента (ХЛАД+Навык)</label><input id="hg-opp" class="input input-sm mono" type="number" min="1" max="30" value="12" /></div>
            </div>
            <div class="inline-row" style="margin-bottom:8px;">
              <button type="button" class="btn btn-sm btn-cyan" id="btn-haggle-buy">🎲 Покупка</button>
              <button type="button" class="btn btn-sm btn-primary" id="btn-haggle-sell">🎲 Продажа</button>
            </div>
            <div id="hg-out" class="small muted">${haggleResult || "Встречный бросок (ХЛАД + Уличная сделка / Убеждение + 1D10) против торговца."}</div>
          </div>
        </div>

        <div class="subcard" style="margin-top:12px;">
          <div class="subcard-title"><span>Личности и Идентификаторы (SIN)</span><button type="button" class="btn btn-xs btn-cyan" id="btn-add-sin">+ Личность</button></div>
          <div class="table-wrap">
            <table class="cp-table">
              <thead><tr><th>Имя / Прикрытие</th><th>SIN</th><th>Описание</th><th></th></tr></thead>
              <tbody>${idRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    UI.bindSectionCollapse(container, "lifestyle", char);

    container.querySelector("#ls-cash").addEventListener("change", (e) => { ls.cash = parseInt(e.target.value, 10) || 0; Store.save("lifestyle"); });
    container.querySelector("#btn-cash-minus").addEventListener("click", () => { ls.cash = (Number(ls.cash) || 0) - 100; Store.save("lifestyle"); });
    container.querySelector("#btn-cash-plus").addEventListener("click", () => { ls.cash = (Number(ls.cash) || 0) + 100; Store.save("lifestyle"); });
    container.querySelector("#btn-add-cc").addEventListener("click", () => { ls.credchips.push({ id: Store.uid("cc"), name: "Чип", balance: 0 }); Store.save("lifestyle"); });
    container.querySelectorAll("[data-cc-name]").forEach((inp) => inp.addEventListener("change", () => { ls.credchips[Number(inp.dataset.ccName)].name = inp.value; Store.save("lifestyle"); }));
    container.querySelectorAll("[data-cc-bal]").forEach((inp) => inp.addEventListener("change", () => { ls.credchips[Number(inp.dataset.ccBal)].balance = parseInt(inp.value, 10) || 0; Store.save("lifestyle"); }));
    container.querySelectorAll("[data-cc-del]").forEach((btn) => btn.addEventListener("click", () => { ls.credchips.splice(Number(btn.dataset.ccDel), 1); Store.save("lifestyle"); }));

    container.querySelector("#ls-salary").addEventListener("change", (e) => { ls.salary.amount = Math.max(0, parseInt(e.target.value, 10) || 0); Store.save("lifestyle"); });
    container.querySelector("#btn-payday").addEventListener("click", () => {
      const amt = Number(ls.salary.amount) || 0;
      ls.cash = (Number(ls.cash) || 0) + amt;
      Store.save("lifestyle");
      Dice.pushLog({ type: "info", label: "Получена зарплата", total: amt, breakdown: `+${amt} eb наличными`, badge: "normal", note: "" });
    });

    container.querySelector("#btn-add-hs").addEventListener("click", () => {
      const id = container.querySelector("#hs-preset").value;
      const h = DATA.HOUSING_TYPES.find((x) => x.id === id);
      if (h) { ls.housing.push({ id: Store.uid("hs"), name: h.label, rooms: 1, costPerRoom: h.costPerRoom }); Store.save("lifestyle"); }
    });
    container.querySelectorAll("[data-hs-del]").forEach((btn) => btn.addEventListener("click", () => { ls.housing.splice(Number(btn.dataset.hsDel), 1); Store.save("lifestyle"); }));

    container.querySelector("#btn-add-srv").addEventListener("click", () => {
      const s = DATA.SERVICES_PRESETS[Number(container.querySelector("#srv-preset").value)];
      if (s) { ls.services.push({ id: Store.uid("srv"), name: s.name, cost: s.cost }); Store.save("lifestyle"); }
    });
    container.querySelectorAll("[data-srv-del]").forEach((btn) => btn.addEventListener("click", () => { ls.services.splice(Number(btn.dataset.srvDel), 1); Store.save("lifestyle"); }));

    container.querySelector("#btn-pay-month").addEventListener("click", () => {
      const cost = housingMonthly + servicesMonthly + grocWeekly * 4;
      ls.cash = (Number(ls.cash) || 0) - cost;
      Store.save("lifestyle");
      Dice.pushLog({ type: "info", label: "Оплачен месяц жизни", total: cost, breakdown: `−${cost} eb (жильё + сервисы + еда)`, badge: "normal", note: "" });
    });

    container.querySelector("#groc-type").addEventListener("change", (e) => { ls.groceries.type = e.target.value; Store.save("lifestyle"); });
    container.querySelector("#groc-qual").addEventListener("change", (e) => { ls.groceries.quality = parseFloat(e.target.value) || 1; Store.save("lifestyle"); });

    function doHaggle(isBuy) {
      const basePrice = Math.max(1, parseInt(container.querySelector("#hg-price").value, 10) || 1000);
      const oppBase = parseInt(container.querySelector("#hg-opp").value, 10) || 12;
      const coolVal = calc.statsInfo.stats.COOL.total;
      const sd = (char.skills.find((s) => s.id === "sa_streetdeal") || {}).rank || 0;
      const pers = (char.skills.find((s) => s.id === "emp_persuasion") || {}).rank || 0;
      const sk = Math.max(sd, pers);
      const oppRoll = oppBase + Dice.d(10);
      const res = Dice.rollD10Check({
        label: isBuy ? "Торг (Покупка)" : "Торг (Продажа)",
        stat: coolVal,
        skill: sk,
        target: oppRoll,
        isOpposed: true,
      });
      const diff = res.total - oppRoll;
      let mult = 1;
      if (isBuy) {
        if (diff >= 10) mult = 0.7;
        else if (diff >= 5) mult = 0.85;
        else if (diff > 0) mult = 0.9;
        else if (diff <= -5) mult = 1.2;
      } else {
        if (diff >= 10) mult = 1.25;
        else if (diff >= 5) mult = 1.1;
        else if (diff > 0) mult = 1.0;
        else if (diff <= -5) mult = 0.7;
        else mult = 0.85;
      }
      const finalPrice = Math.round(basePrice * mult);
      haggleResult = `Вы: <b>${res.total}</b> vs Оппонент: <b>${oppRoll}</b> → Множитель <b class="mono text-cyan">×${mult}</b> → Итого: <b class="mono">${UI.formatMoney(finalPrice)}</b>`;
      container.querySelector("#hg-out").innerHTML = haggleResult;
    }
    container.querySelector("#btn-haggle-buy").addEventListener("click", () => doHaggle(true));
    container.querySelector("#btn-haggle-sell").addEventListener("click", () => doHaggle(false));

    container.querySelector("#btn-add-sin").addEventListener("click", () => { ls.identities.push({ id: Store.uid("sin"), name: "Новое прикрытие", sin: "", notes: "" }); Store.save("lifestyle"); });
    container.querySelectorAll("[data-sin-field]").forEach((inp) => inp.addEventListener("change", () => {
      ls.identities[Number(inp.dataset.sinI)][inp.dataset.sinField] = inp.value;
      Store.save("lifestyle");
    }));
    container.querySelectorAll("[data-sin-del]").forEach((btn) => btn.addEventListener("click", () => { ls.identities.splice(Number(btn.dataset.sinDel), 1); Store.save("lifestyle"); }));
  }

  // -------------------- 2. LIFEPATH --------------------
  function renderLifepath(char) {
    const container = document.getElementById("sec-lifepath");
    if (!container) return;

    const lp = char.lifepath;
    const toolsHtml = `
      <label class="small inline-row"><input id="lp-always" type="checkbox" ${lp.alwaysEvent ? "checked" : ""} /> Всегда событие</label>
      <label class="small inline-row">Лет (0=2D6): <input id="lp-years" class="input input-sm input-num" style="width:52px;" type="number" min="0" max="30" value="${Number(lp.years) || 0}" /></label>
      <button type="button" class="btn btn-xs btn-primary" id="btn-lp-gen">🎲 Сгенерировать путь</button>
    `;

    const sibRows = (lp.family.siblings || []).map((sib, i) => `
      <div class="inline-row" style="margin-bottom:4px;">
        <input class="input input-sm" style="flex:1;" placeholder="Имя" value="${UI.esc(sib.name)}" data-sib-f="name" data-sib-i="${i}" />
        <select class="select select-sm" style="width:92px;" data-sib-f="gender" data-sib-i="${i}">
          <option value="Брат" ${sib.gender === "Брат" ? "selected" : ""}>Брат</option>
          <option value="Сестра" ${sib.gender === "Сестра" ? "selected" : ""}>Сестра</option>
        </select>
        <select class="select select-sm" style="width:98px;" data-sib-f="ageRel" data-sib-i="${i}">
          <option value="Старше" ${sib.ageRel === "Старше" ? "selected" : ""}>Старше</option>
          <option value="Младше" ${sib.ageRel === "Младше" ? "selected" : ""}>Младше</option>
          <option value="Близнец" ${sib.ageRel === "Близнец" ? "selected" : ""}>Близнец</option>
        </select>
        <input class="input input-sm" style="flex:1.2;" value="${UI.esc(sib.attitude)}" data-sib-f="attitude" data-sib-i="${i}" />
        <button type="button" class="btn btn-xs btn-danger" data-sib-del="${i}">✕</button>
      </div>
    `).join("") || `<div class="small muted">Нет братьев и сестёр.</div>`;

    const evtRows = (lp.events || []).map((ev, i) => `
      <tr>
        <td class="center mono" style="width:60px;">${ev.age}</td>
        <td style="width:110px;"><span class="badge">${UI.esc(ev.kind)}</span></td>
        <td><input class="input input-sm" value="${UI.esc(ev.text)}" data-evt-text="${i}" /></td>
        <td class="right" style="width:70px;">
          <button type="button" class="btn btn-xs" data-evt-reroll="${i}" title="Перебросить год">🎲</button>
          <button type="button" class="btn btn-xs btn-danger" data-evt-del="${i}">✕</button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="4" class="center muted">События жизни ещё не сгенерированы.</td></tr>`;

    container.innerHTML = `
      ${UI.renderSectionHeader("lifepath", "Жизненный путь (Lifepath)", toolsHtml, char)}
      <div class="section-body">
        <div class="grid-3" style="margin-bottom:12px;">
          <div class="subcard">
            <div class="subcard-title"><span>Стиль</span><button type="button" class="btn btn-xs" id="btn-lp-style">🎲</button></div>
            <div class="field"><label class="field-label">Одежда</label><input class="input input-sm" value="${UI.esc(lp.style.clothes)}" data-lp-style="clothes" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Причёска</label><input class="input input-sm" value="${UI.esc(lp.style.hair)}" data-lp-style="hair" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Фишка</label><input class="input input-sm" value="${UI.esc(lp.style.affectations)}" data-lp-style="affectations" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Происхождение</label><input class="input input-sm" value="${UI.esc(lp.style.ethnicity)}" data-lp-style="ethnicity" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Язык</label><input class="input input-sm" value="${UI.esc(lp.style.language)}" data-lp-style="language" /></div>
          </div>

          <div class="subcard">
            <div class="subcard-title"><span>Мотивы</span><button type="button" class="btn btn-xs" id="btn-lp-mot">🎲</button></div>
            <div class="field"><label class="field-label">Черта характера</label><input class="input input-sm" value="${UI.esc(lp.motivations.traits)}" data-lp-mot="traits" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Главная личность</label><input class="input input-sm" value="${UI.esc(lp.motivations.valuedPerson)}" data-lp-mot="valuedPerson" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Наивысшая ценность</label><input class="input input-sm" value="${UI.esc(lp.motivations.valueMost)}" data-lp-mot="valueMost" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Отношение к людям</label><input class="input input-sm" value="${UI.esc(lp.motivations.feelAboutPeople)}" data-lp-mot="feelAboutPeople" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Значимая вещь</label><input class="input input-sm" value="${UI.esc(lp.motivations.valuedPossession)}" data-lp-mot="valuedPossession" /></div>
          </div>

          <div class="subcard">
            <div class="subcard-title"><span>Семья</span><button type="button" class="btn btn-xs" id="btn-lp-fam">🎲</button></div>
            <div class="field"><label class="field-label">Сословие семьи</label><input class="input input-sm" value="${UI.esc(lp.family.ranking)}" data-lp-fam="ranking" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Родители</label><input class="input input-sm" value="${UI.esc(lp.family.parentsStatus)}" data-lp-fam="parentsStatus" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Семейная трагедия</label><input class="input input-sm" value="${UI.esc(lp.family.tragedy)}" data-lp-fam="tragedy" /></div>
            <div class="field" style="margin-top:6px;"><label class="field-label">Среда детства</label><input class="input input-sm" value="${UI.esc(lp.family.childhood)}" data-lp-fam="childhood" /></div>
          </div>
        </div>

        <div class="subcard" style="margin-bottom:12px;">
          <div class="subcard-title"><span>Братья и сёстры (${(lp.family.siblings || []).length})</span><button type="button" class="btn btn-xs btn-cyan" id="btn-add-sib">+ Добавить</button></div>
          ${sibRows}
        </div>

        <div class="subcard">
          <div class="subcard-title">
            <span>События жизни по годам (${(lp.events || []).length})</span>
            <button type="button" class="btn btn-xs btn-cyan" id="btn-add-evt">+ Год</button>
          </div>
          <div class="table-wrap">
            <table class="cp-table">
              <thead><tr><th class="center">Возраст</th><th>Тип</th><th>Событие</th><th></th></tr></thead>
              <tbody>${evtRows}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    UI.bindSectionCollapse(container, "lifepath", char);

    container.querySelector("#lp-always").addEventListener("change", (e) => { lp.alwaysEvent = e.target.checked; Store.save("lifepath"); });
    container.querySelector("#lp-years").addEventListener("change", (e) => { lp.years = Math.max(0, parseInt(e.target.value, 10) || 0); Store.save("lifepath"); });
    container.querySelector("#btn-lp-gen").addEventListener("click", () => {
      const gen = Lifepath.generateFull(lp.years, lp.alwaysEvent);
      char.lifepath = gen;
      Store.save("lifepath");
    });
    container.querySelector("#btn-lp-style").addEventListener("click", () => { lp.style = Lifepath.generateStyle(); Store.save("lifepath"); });
    container.querySelector("#btn-lp-mot").addEventListener("click", () => { lp.motivations = Lifepath.generateMotivations(); Store.save("lifepath"); });
    container.querySelector("#btn-lp-fam").addEventListener("click", () => { lp.family = Lifepath.generateFamily(); Store.save("lifepath"); });

    container.querySelectorAll("[data-lp-style]").forEach((i) => i.addEventListener("change", () => { lp.style[i.dataset.lpStyle] = i.value; Store.save("lifepath"); }));
    container.querySelectorAll("[data-lp-mot]").forEach((i) => i.addEventListener("change", () => { lp.motivations[i.dataset.lpMot] = i.value; Store.save("lifepath"); }));
    container.querySelectorAll("[data-lp-fam]").forEach((i) => i.addEventListener("change", () => { lp.family[i.dataset.lpFam] = i.value; Store.save("lifepath"); }));

    container.querySelector("#btn-add-sib").addEventListener("click", () => {
      lp.family.siblings = lp.family.siblings || [];
      lp.family.siblings.push({ id: Store.uid("sib"), name: "", gender: "Брат", ageRel: "Старше", attitude: "Нейтрально относится" });
      Store.save("lifepath");
    });
    container.querySelectorAll("[data-sib-f]").forEach((el) => el.addEventListener("change", () => {
      lp.family.siblings[Number(el.dataset.sibI)][el.dataset.sibF] = el.value;
      Store.save("lifepath");
    }));
    container.querySelectorAll("[data-sib-del]").forEach((b) => b.addEventListener("click", () => { lp.family.siblings.splice(Number(b.dataset.sibDel), 1); Store.save("lifepath"); }));

    container.querySelector("#btn-add-evt").addEventListener("click", () => {
      const nextYear = (lp.events || []).length + 1;
      lp.events.push(Lifepath.generateSingleEvent(nextYear, lp.alwaysEvent));
      Store.save("lifepath");
    });
    container.querySelectorAll("[data-evt-text]").forEach((i) => i.addEventListener("change", () => { lp.events[Number(i.dataset.evtText)].text = i.value; Store.save("lifepath"); }));
    container.querySelectorAll("[data-evt-reroll]").forEach((b) => b.addEventListener("click", () => {
      const idx = Number(b.dataset.evtReroll);
      const curAge = lp.events[idx].age;
      const fresh = Lifepath.generateSingleEvent(idx + 1, lp.alwaysEvent);
      fresh.age = curAge;
      lp.events[idx] = fresh;
      Store.save("lifepath");
    }));
    container.querySelectorAll("[data-evt-del]").forEach((b) => b.addEventListener("click", () => { lp.events.splice(Number(b.dataset.evtDel), 1); Store.save("lifepath"); }));
  }

  // -------------------- 3. CONTACTS --------------------
  function renderContacts(char) {
    const container = document.getElementById("sec-contacts");
    if (!container) return;

    const toolsHtml = `<button type="button" class="btn btn-xs btn-cyan" id="btn-add-contact">+ Контакт</button>`;
    const rows = (char.contacts || []).map((c, i) => `
      <tr>
        <td><input class="input input-sm" value="${UI.esc(c.name)}" data-ct-f="name" data-ct-i="${i}" placeholder="Имя / Кличка" /></td>
        <td>
          <select class="select select-sm" data-ct-f="category" data-ct-i="${i}">
            ${["Фиксер", "Союзник", "Информатор", "Семья", "Корпорация", "Враг", "Прочее"].map((cat) => `<option value="${cat}" ${c.category === cat ? "selected" : ""}>${cat}</option>`).join("")}
          </select>
        </td>
        <td><input class="input input-sm" value="${UI.esc(c.desc)}" data-ct-f="desc" data-ct-i="${i}" placeholder="Кто такой и чем полезен" /></td>
        <td><input class="input input-sm" value="${UI.esc(c.notes)}" data-ct-f="notes" data-ct-i="${i}" placeholder="Заметки / Отношения" /></td>
        <td class="right"><button type="button" class="btn btn-xs btn-danger" data-ct-del="${i}">✕</button></td>
      </tr>
    `).join("") || `<tr><td colspan="5" class="center muted small">Список контактов пуст.</td></tr>`;

    container.innerHTML = `
      ${UI.renderSectionHeader("contacts", "Контакты и Связи", toolsHtml, char)}
      <div class="section-body">
        <div class="table-wrap">
          <table class="cp-table">
            <thead><tr><th>Имя</th><th>Категория</th><th>Описание</th><th>Заметки</th><th></th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;

    UI.bindSectionCollapse(container, "contacts", char);

    container.querySelector("#btn-add-contact").addEventListener("click", () => {
      char.contacts.push({ id: Store.uid("ct"), name: "Новый контакт", category: "Союзник", desc: "", notes: "" });
      Store.save("contacts");
    });
    container.querySelectorAll("[data-ct-f]").forEach((el) => el.addEventListener("change", () => {
      char.contacts[Number(el.dataset.ctI)][el.dataset.ctF] = el.value;
      Store.save("contacts");
    }));
    container.querySelectorAll("[data-ct-del]").forEach((b) => b.addEventListener("click", () => {
      char.contacts.splice(Number(b.dataset.ctDel), 1);
      Store.save("contacts");
    }));
  }

  // -------------------- 4. NOTES --------------------
  function renderNotes(char) {
    const container = document.getElementById("sec-notes");
    if (!container) return;

    container.innerHTML = `
      ${UI.renderSectionHeader("notes", "Заметки и Биография", "", char)}
      <div class="section-body">
        <textarea id="char-notes-area" class="textarea" style="min-height:130px;" placeholder="Заметки по сессии, долги, квесты, планы забега, биография...">${UI.esc(char.notes || "")}</textarea>
      </div>
    `;

    UI.bindSectionCollapse(container, "notes", char);

    container.querySelector("#char-notes-area").addEventListener("input", (e) => {
      char.notes = e.target.value;
      Store.save("notes_text", false);
    });
  }

  return {
    renderLifestyle,
    renderLifepath,
    renderContacts,
    renderNotes,
  };
})();
