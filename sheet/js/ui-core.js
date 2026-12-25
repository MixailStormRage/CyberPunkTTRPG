// Core UI utilities, modals, catalog picker, and Core section (Identity, Stats, Derived, Wounds, SP Chart).
window.CP2020 = window.CP2020 || {};

window.CP2020.UI = (function () {
  const DATA = window.CP2020.RULES_DATA;
  const Rules = window.CP2020.Rules;
  const Dice = window.CP2020.Dice;
  const Store = window.CP2020.Store;

  const collapsedMap = {};

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMoney(n) {
    return (Number(n) || 0).toLocaleString("ru-RU") + " eb";
  }

  function closeDialog() {
    const dlg = document.getElementById("app-dialog");
    if (dlg && dlg.open) dlg.close();
  }

  function openDialog({ title = "Окно", bodyHtml = "", footHtml = "", onMount = null, wide = false }) {
    const dlg = document.getElementById("app-dialog");
    if (!dlg) return;
    dlg.style.maxWidth = wide ? "1040px" : "760px";
    document.getElementById("dialog-title").textContent = title;
    const bodyEl = document.getElementById("dialog-body");
    const footEl = document.getElementById("dialog-foot");
    bodyEl.innerHTML = bodyHtml;
    footEl.innerHTML = footHtml || `<button type="button" class="btn btn-sm" id="dlg-default-close">Закрыть</button>`;
    const defClose = footEl.querySelector("#dlg-default-close");
    if (defClose) defClose.addEventListener("click", closeDialog);
    if (!dlg.open) dlg.showModal();
    if (typeof onMount === "function") onMount(bodyEl, footEl, closeDialog);
  }

  /**
   * Reusable searchable, category-filtered catalog picker modal (renders up to 120 rows at once for instant responsiveness)
   */
  function openCatalogModal({
    title,
    items,
    categories = null,
    columns,
    searchFields = ["name"],
    onPick,
    actionLabel = "+ Добавить",
  }) {
    const cats = categories || Array.from(new Set(items.map((x) => x.category || x.cls || "Прочее").filter(Boolean)));
    const bodyHtml = `
      <div class="inline-row" style="margin-bottom:10px;">
        <input id="cat-search" class="input input-sm" style="flex:1 1 220px;" type="search" placeholder="Поиск по названию, описанию, источнику..." autofocus />
        <select id="cat-filter" class="select select-sm" style="width:auto; max-width:260px;">
          <option value="">Все категории (${items.length})</option>
          ${cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
        </select>
        <span id="cat-count" class="badge mono">0</span>
      </div>
      <div class="table-wrap" style="max-height:58vh; border:1px solid var(--border); border-radius:var(--radius-sm);">
        <table class="cp-table">
          <thead>
            <tr>
              ${columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}
              <th style="width:96px;"></th>
            </tr>
          </thead>
          <tbody id="cat-tbody"></tbody>
        </table>
      </div>
    `;

    openDialog({
      title,
      bodyHtml,
      wide: true,
      onMount(body) {
        const searchEl = body.querySelector("#cat-search");
        const filterEl = body.querySelector("#cat-filter");
        const countEl = body.querySelector("#cat-count");
        const tbody = body.querySelector("#cat-tbody");
        let showLimit = 100;

        function renderRows() {
          const q = searchEl.value.trim().toLowerCase();
          const cat = filterEl.value;
          const filtered = items.filter((item) => {
            if (cat && (item.category || item.cls || "Прочее") !== cat) return false;
            if (!q) return true;
            return searchFields.some((f) => String(item[f] || "").toLowerCase().includes(q));
          });

          countEl.textContent = `Найдено: ${filtered.length}`;
          const slice = filtered.slice(0, showLimit);
          let html = slice.map((item, idx) => `
            <tr>
              ${columns.map((c) => `<td>${c.render ? c.render(item) : esc(item[c.key] ?? "")}</td>`).join("")}
              <td class="right">
                <button type="button" class="btn btn-xs btn-cyan" data-pick-idx="${idx}">${esc(actionLabel)}</button>
              </td>
            </tr>
          `).join("");

          if (filtered.length > showLimit) {
            html += `<tr><td colspan="${columns.length + 1}" class="center">
              <button type="button" class="btn btn-sm" id="cat-load-more">Показать ещё (показано ${showLimit} из ${filtered.length})</button>
            </td></tr>`;
          } else if (filtered.length === 0) {
            html = `<tr><td colspan="${columns.length + 1}" class="center muted">Ничего не найдено</td></tr>`;
          }
          tbody.innerHTML = html;

          tbody.querySelectorAll("[data-pick-idx]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const item = slice[Number(btn.dataset.pickIdx)];
              if (item && onPick) onPick(item);
            });
          });
          const moreBtn = tbody.querySelector("#cat-load-more");
          if (moreBtn) {
            moreBtn.addEventListener("click", () => {
              showLimit += 150;
              renderRows();
            });
          }
        }

        searchEl.addEventListener("input", () => { showLimit = 100; renderRows(); });
        filterEl.addEventListener("change", () => { showLimit = 100; renderRows(); });
        renderRows();
      },
    });
  }

  function isCollapsed(secKey, char) {
    if (collapsedMap[secKey] === undefined) {
      collapsedMap[secKey] = Boolean(char.settings && char.settings.collapseOnStart && secKey !== "core");
    }
    return collapsedMap[secKey];
  }

  function toggleSectionCollapse(secKey) {
    collapsedMap[secKey] = !collapsedMap[secKey];
    const sec = document.querySelector(`[data-sec-key="${secKey}"]`)?.closest(".sheet-section");
    if (sec) sec.classList.toggle("collapsed", collapsedMap[secKey]);
  }

  function renderSectionHeader(secKey, title, toolsHtml = "", char = null) {
    const collapsed = char ? isCollapsed(secKey, char) : false;
    return `
      <div class="section-header" data-sec-key="${esc(secKey)}">
        <button type="button" class="section-title-btn" data-toggle-sec="${esc(secKey)}">
          <span class="chevron">▼</span>
          <span>${esc(title)}</span>
        </button>
        <div class="section-tools">${toolsHtml}</div>
      </div>
    `;
  }

  function bindSectionCollapse(root, secKey, char) {
    const sec = root.closest(".sheet-section") || root;
    sec.classList.toggle("collapsed", isCollapsed(secKey, char));
    const btn = root.querySelector(`[data-toggle-sec="${secKey}"]`);
    if (btn) btn.addEventListener("click", () => toggleSectionCollapse(secKey));
  }

  // -------------------- CORE SECTION --------------------
  function openRoleModal(char) {
    const roleOptions = DATA.ROLES.map((r) => `<option value="${r.id}">${esc(r.name)} (${esc(r.en)})</option>`).join("");
    const bodyHtml = `
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="dlg-role-primary">Основная роль</label>
          <select id="dlg-role-primary" class="select">${roleOptions}</select>
          <div id="dlg-role-primary-info" class="small muted" style="margin-top:6px;"></div>
        </div>
        <div class="field">
          <label class="field-label" for="dlg-role-secondary">Вторичная роль (опционально)</label>
          <select id="dlg-role-secondary" class="select">
            <option value="">— Нет —</option>
            ${roleOptions}
          </select>
          <div id="dlg-role-secondary-info" class="small muted" style="margin-top:6px;"></div>
        </div>
      </div>
      <div class="subcard" style="margin-top:12px;">
        <div class="subcard-title">Быстрая зарплата по уровню Особой способности</div>
        <div id="dlg-salary-hint" class="inline-row"></div>
      </div>
    `;

    openDialog({
      title: "Выбор ролей персонажа",
      bodyHtml,
      footHtml: `
        <button type="button" class="btn btn-sm" id="dlg-role-cancel">Отмена</button>
        <button type="button" class="btn btn-sm btn-primary" id="dlg-role-save">Применить</button>
      `,
      onMount(body, foot, close) {
        const pSel = body.querySelector("#dlg-role-primary");
        const sSel = body.querySelector("#dlg-role-secondary");
        const pInfo = body.querySelector("#dlg-role-primary-info");
        const sInfo = body.querySelector("#dlg-role-secondary-info");
        const salHint = body.querySelector("#dlg-salary-hint");

        pSel.value = char.roleId || "netrunner";
        sSel.value = char.secondaryRoleId || "";

        function describeRole(rid) {
          const r = DATA.ROLES.find((x) => x.id === rid);
          if (!r) return "Не выбрана";
          const skNames = r.skills.map((sid) => {
            const sk = DATA.SKILLS.find((x) => x.id === sid);
            return sk ? sk.ru : sid;
          });
          return `<b>Особая способность:</b> ${esc(r.specialAbilityName)} [${r.specialStat}]<br><b>Ролевые умения (9):</b> ${esc(skNames.join(", "))}`;
        }

        function refreshInfo() {
          pInfo.innerHTML = describeRole(pSel.value);
          sInfo.innerHTML = sSel.value ? describeRole(sSel.value) : "Вторичная роль не выбрана.";
          const r = DATA.ROLES.find((x) => x.id === pSel.value);
          if (r) {
            salHint.innerHTML = r.salaries.map((amt, i) => `
              <button type="button" class="btn btn-xs" data-set-sal="${amt}" title="Установить месячную зарплату">${i + 1}: ${amt} eb</button>
            `).join("");
            salHint.querySelectorAll("[data-set-sal]").forEach((b) => {
              b.addEventListener("click", () => {
                char.lifestyle.salary.amount = Number(b.dataset.setSal);
                Store.save("salary");
                Dice.pushLog({ type: "info", label: "Зарплата установлена", total: char.lifestyle.salary.amount, breakdown: `${char.lifestyle.salary.amount} eb/мес`, badge: "normal", note: "" });
              });
            });
          }
        }

        pSel.addEventListener("change", refreshInfo);
        sSel.addEventListener("change", refreshInfo);
        refreshInfo();

        foot.querySelector("#dlg-role-cancel").addEventListener("click", close);
        foot.querySelector("#dlg-role-save").addEventListener("click", () => {
          char.roleId = pSel.value;
          char.secondaryRoleId = sSel.value === pSel.value ? "" : sSel.value;
          Store.save("role");
          close();
        });
      },
    });
  }

  function openStatModsModal(char, statMeta, statCalc) {
    const k = statMeta.key;
    const mods = char.statMods[k] || [];

    function renderBody(body) {
      const listHtml = (char.statMods[k] || []).map((m, idx) => `
        <tr>
          <td>${esc(m.name)}</td>
          <td class="mono center">${m.value >= 0 ? "+" + m.value : m.value}</td>
          <td class="right"><button type="button" class="btn btn-xs btn-danger" data-del-mod="${idx}">✕</button></td>
        </tr>
      `).join("") || `<tr><td colspan="3" class="muted center">Нет пользовательских модификаторов</td></tr>`;

      const freshCalc = Rules.computeAll(char).statsInfo.stats[k];

      body.innerHTML = `
        <div class="inline-row" style="justify-content:space-between; margin-bottom:10px;">
          <span>Базовое значение: <b class="mono">${freshCalc.base}</b></span>
          <span>Итого с модификаторами: <b class="mono text-cyan" style="font-size:1.15rem;">${freshCalc.total}</b></span>
        </div>
        ${freshCalc.autoNote.length ? `<div class="badge badge-danger" style="margin-bottom:10px;">Авто-штрафы: ${esc(freshCalc.autoNote.join("; "))}</div>` : ""}
        <table class="cp-table" style="margin-bottom:12px;">
          <thead><tr><th>Модификатор (хром / препарат / эффект)</th><th class="center">Значение</th><th></th></tr></thead>
          <tbody>${listHtml}</tbody>
        </table>
        <div class="inline-row">
          <input id="mod-name" class="input input-sm" style="flex:1 1 200px;" type="text" placeholder="Например: Линейный каркас Сигма" />
          <input id="mod-val" class="input input-sm input-num" type="number" value="1" />
          <button type="button" id="btn-add-mod" class="btn btn-sm btn-cyan">+ Добавить</button>
        </div>
      `;

      body.querySelectorAll("[data-del-mod]").forEach((btn) => {
        btn.addEventListener("click", () => {
          char.statMods[k].splice(Number(btn.dataset.delMod), 1);
          Store.save("statmods");
          renderBody(body);
        });
      });

      body.querySelector("#btn-add-mod").addEventListener("click", () => {
        const name = body.querySelector("#mod-name").value.trim() || "Модификатор";
        const value = parseInt(body.querySelector("#mod-val").value, 10) || 0;
        char.statMods[k] = char.statMods[k] || [];
        char.statMods[k].push({ id: Store.uid("mod"), name, value });
        Store.save("statmods");
        renderBody(body);
      });
    }

    openDialog({
      title: `Модификаторы: ${statMeta.name} (${statMeta.short})`,
      bodyHtml: "",
      onMount: renderBody,
    });
  }

  function openSDPModal(char) {
    function renderBody(body) {
      const rows = DATA.HIT_LOCATIONS.map((loc) => {
        const s = char.sdp[loc.key] || { current: 25, impaired: 15, destroyed: 25 };
        return `
          <tr>
            <td><b>${esc(loc.label)}</b> <span class="muted small">(${loc.roll})</span></td>
            <td><input type="number" class="input input-sm input-num" data-sdp-field="current" data-loc="${loc.key}" value="${s.current}" /></td>
            <td><input type="number" class="input input-sm input-num" data-sdp-field="impaired" data-loc="${loc.key}" value="${s.impaired}" /></td>
            <td><input type="number" class="input input-sm input-num" data-sdp-field="destroyed" data-loc="${loc.key}" value="${s.destroyed}" /></td>
          </tr>
        `;
      }).join("");
      body.innerHTML = `
        <p class="small muted" style="margin-top:0;">Структурная прочность конечностей / киберконечностей (SDP). Порог потери функциональности (Impaired) и полного разрушения (Destroyed).</p>
        <table class="cp-table">
          <thead><tr><th>Зона</th><th class="center">Текущее SDP</th><th class="center">Повреждение (Impaired)</th><th class="center">Разрушение (Destroyed)</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
      body.querySelectorAll("[data-sdp-field]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const loc = inp.dataset.loc;
          const f = inp.dataset.sdpField;
          char.sdp[loc][f] = Math.max(0, parseInt(inp.value, 10) || 0);
          Store.save("sdp");
        });
      });
    }
    openDialog({ title: "Управление прочностью (SDP) по зонам", bodyHtml: "", onMount: renderBody });
  }

  function openAblationModal(char, loc, zoneCalc) {
    function renderBody(body) {
      const items = zoneCalc.items || [];
      if (!items.length) {
        body.innerHTML = `<p class="muted">В зоне «${esc(loc.label)}» сейчас нет надетой брони.</p>`;
        return;
      }
      const rows = items.map((a) => {
        const cur = a.currentSP && a.currentSP[loc.key] !== undefined ? a.currentSP[loc.key] : a.sp;
        return `
          <tr>
            <td>${esc(a.name)} ${a.hard ? '<span class="badge badge-amber">Жёсткая</span>' : ""}</td>
            <td class="mono center">${a.sp}</td>
            <td class="center"><input type="number" class="input input-sm input-num" min="0" max="99" value="${cur}" data-abl-id="${esc(a.id)}" /></td>
            <td class="right">
              <button type="button" class="btn btn-xs" data-abl-hit="${esc(a.id)}">−1 SP</button>
              <button type="button" class="btn btn-xs btn-cyan" data-abl-fix="${esc(a.id)}">Починить</button>
            </td>
          </tr>
        `;
      }).join("");

      body.innerHTML = `
        <p class="small muted" style="margin-top:0;">Абляция брони в зоне <b>${esc(loc.label)}</b>. Итоговый SP с учётом наложения слоёв: <b class="mono text-cyan">${Rules.computeArmorZones(char.armor, char.settings?.enableLayerEV !== false).zones[loc.key].sp}</b></p>
        <table class="cp-table">
          <thead><tr><th>Броня</th><th class="center">Макс SP</th><th class="center">Текущ. SP</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
      body.querySelectorAll("[data-abl-id]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const item = char.armor.find((x) => x.id === inp.dataset.ablId);
          if (!item) return;
          item.currentSP = item.currentSP || {};
          item.currentSP[loc.key] = Math.max(0, parseInt(inp.value, 10) || 0);
          Store.save("armor");
          renderBody(body);
        });
      });
      body.querySelectorAll("[data-abl-hit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = char.armor.find((x) => x.id === btn.dataset.ablHit);
          if (!item) return;
          item.currentSP = item.currentSP || {};
          const cur = item.currentSP[loc.key] !== undefined ? item.currentSP[loc.key] : item.sp;
          item.currentSP[loc.key] = Math.max(0, cur - 1);
          Store.save("armor");
          renderBody(body);
        });
      });
      body.querySelectorAll("[data-abl-fix]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = char.armor.find((x) => x.id === btn.dataset.ablFix);
          if (!item) return;
          item.currentSP = item.currentSP || {};
          item.currentSP[loc.key] = item.sp;
          Store.save("armor");
          renderBody(body);
        });
      });
    }
    openDialog({ title: `Броня зоны: ${loc.label}`, bodyHtml: "", onMount: renderBody });
  }

  function renderCore(char, calc) {
    const container = document.getElementById("sec-core");
    if (!container) return;

    const primaryRole = DATA.ROLES.find((r) => r.id === char.roleId);
    const secRole = DATA.ROLES.find((r) => r.id === char.secondaryRoleId);
    const totalCredchips = (char.lifestyle.credchips || []).reduce((s, c) => s + (Number(c.balance) || 0), 0);
    const totalMoney = (Number(char.lifestyle.cash) || 0) + totalCredchips;

    const cpOver = calc.statsInfo.cpUsed > (Number(char.cpBudget) || 0);
    const hum = calc.statsInfo.humanity;
    const humPct = hum.max > 0 ? Math.min(100, Math.round((hum.current / hum.max) * 100)) : 0;
    const humClass = humPct <= 15 ? "danger" : humPct <= 35 ? "warn" : "";

    const statsHtml = DATA.STATS.map((meta) => {
      const st = calc.statsInfo.stats[meta.key];
      const pen = st.total < st.base || st.autoNote.length > 0;
      const tip = st.autoNote.length ? st.autoNote.join(", ") : "Нажмите для настройки модификаторов";
      return `
        <div class="stat-tile ${pen ? "penalized" : ""}" title="${esc(tip)}">
          <div class="stat-tile-head">
            <span>${esc(meta.short)}</span>
            <span class="small muted">${esc(meta.key)}</span>
          </div>
          <div class="stat-tile-vals">
            <input type="number" class="input input-sm input-num" style="width:52px;" min="1" max="20" value="${st.base}" data-stat-base="${meta.key}" aria-label="${esc(meta.name)} база" />
            <button type="button" class="stat-cur-btn" data-stat-mod-btn="${meta.key}">${st.total}/${st.base}</button>
          </div>
        </div>
      `;
    }).join("");

    const woundsHtml = DATA.WOUND_TIERS.map((tier, idx) => {
      const boxes = (char.wounds.boxes && char.wounds.boxes[tier.key]) || [false, false, false, false];
      const active = boxes.some(Boolean);
      return `
        <div class="wound-tier ${active ? "active" : ""}">
          <div class="wound-tier-name">${esc(tier.name)}</div>
          <div class="wound-boxes">
            ${[0, 1, 2, 3].map((bi) => `
              <input type="checkbox" class="wound-box" data-wound-tier="${tier.key}" data-wound-idx="${bi}" ${boxes[bi] ? "checked" : ""} aria-label="${esc(tier.name)} клетка ${bi + 1}" />
            `).join("")}
          </div>
          <div class="wound-stun">Оглуш: ${tier.stunMod}</div>
        </div>
      `;
    }).join("");

    const spHeaders = DATA.HIT_LOCATIONS.map((l) => `<th class="center">${esc(l.label)}<div class="small muted mono">${l.roll}</div></th>`).join("");
    const spCells = DATA.HIT_LOCATIONS.map((l) => {
      const z = calc.armor.zones[l.key];
      return `<td class="center"><button type="button" class="sp-cell-btn" data-sp-loc="${l.key}" title="Клик для абляции/осмотра брони">${z.sp}</button></td>`;
    }).join("");
    const layerCells = DATA.HIT_LOCATIONS.map((l) => {
      const z = calc.armor.zones[l.key];
      const bad = z.layersCount > 3 || z.hardCount > 1;
      return `<td class="center small mono ${bad ? "text-danger" : "muted"}">${z.layersCount}/3${z.hardCount > 0 ? " Ж" : ""}</td>`;
    }).join("");
    const sdpCells = DATA.HIT_LOCATIONS.map((l) => {
      const s = char.sdp[l.key] || { current: 25, destroyed: 25 };
      return `<td class="center small mono">${s.current}/${s.destroyed}</td>`;
    }).join("");

    const headerHtml = renderSectionHeader("core", "Профиль, Характеристики, Ранения и Броня по зонам", `
      <span class="badge badge-cyan mono">€$ ${totalMoney.toLocaleString("ru-RU")}</span>
      <span class="badge ${hum.isCyberpsycho ? "badge-danger" : "badge-amber"} mono">Человечность: ${hum.current}/${hum.max}</span>
    `, char);

    container.innerHTML = `
      ${headerHtml}
      <div class="section-body">
        <div class="core-grid">
          <!-- Identity -->
          <div class="subcard">
            <div class="subcard-title"><span>Досье</span><button type="button" class="btn btn-xs" id="btn-rand-handle" title="Случайная кличка">🎲 Кличка</button></div>
            <div class="avatar-box">
              ${char.identity.avatarDataUrl
                ? `<img src="${char.identity.avatarDataUrl}" alt="Портрет персонажа" />`
                : `<span class="muted small">Портрет не загружен</span>`}
              <div class="avatar-actions">
                <label for="avatar-file-input" class="btn btn-xs" title="Загрузить изображение">📷 Фото</label>
                <input id="avatar-file-input" type="file" accept="image/*" hidden />
                ${char.identity.avatarDataUrl ? `<button type="button" id="btn-clear-avatar" class="btn btn-xs btn-danger">✕</button>` : ""}
              </div>
            </div>

            <div class="field" style="margin-bottom:8px;">
              <label class="field-label" for="inp-handle">Кличка (Handle)</label>
              <input id="inp-handle" class="input input-sm" type="text" value="${esc(char.identity.handle)}" />
            </div>

            <div class="subcard" style="padding:8px; margin-bottom:8px; background:var(--bg-input);">
              <div class="inline-row" style="justify-content:space-between;">
                <span class="field-label">Роли</span>
                <button type="button" class="btn btn-xs btn-cyan" id="btn-edit-roles">✏ Выбрать</button>
              </div>
              <div style="margin-top:4px; font-weight:700;">${esc(primaryRole ? primaryRole.name : "Не выбрана")}</div>
              ${secRole ? `<div class="small muted">Вторичная: ${esc(secRole.name)}</div>` : ""}
            </div>

            <div class="grid-2">
              <div class="field">
                <label class="field-label" for="inp-age">Возраст</label>
                <input id="inp-age" class="input input-sm mono" type="number" min="12" max="150" value="${Number(char.identity.age) || 22}" />
              </div>
              <div class="field">
                <label class="field-label" for="inp-rep">Репутация</label>
                <input id="inp-rep" class="input input-sm mono" type="number" min="0" max="10" value="${Number(char.identity.rep) || 0}" />
              </div>
            </div>
          </div>

          <!-- Stats & Derived -->
          <div class="subcard">
            <div class="subcard-title">
              <span>Характеристики (Статы)</span>
              <span class="badge ${cpOver ? "badge-danger" : "badge-green"} mono">Очки: ${calc.statsInfo.cpUsed} / ${char.cpBudget}</span>
            </div>

            <div class="inline-row" style="margin-bottom:10px; justify-content:space-between;">
              <div class="inline-row">
                <label class="small muted" for="inp-cp-budget">Лимит CP:</label>
                <input id="inp-cp-budget" class="input input-sm input-num" type="number" min="20" max="200" value="${Number(char.cpBudget) || 60}" />
                <button type="button" class="btn btn-xs btn-cyan" id="btn-roll-cp" title="Бросить 9D10 с перебросом 1–2">🎲 9D10</button>
                <button type="button" class="btn btn-xs" id="btn-rand-stats" title="Случайно распределить очки по 9 статам">🎲 Статы</button>
              </div>
              <div class="inline-row">
                <button type="button" class="btn btn-xs btn-primary" id="btn-roll-init">🎲 Иниц. (+${calc.derived.initiativeBonus})</button>
                <label class="small muted" for="inp-init-mod">Мод:</label>
                <input id="inp-init-mod" class="input input-sm input-num" style="width:50px;" type="number" value="${Number(char.initMod) || 0}" />
              </div>
            </div>

            ${char.cpRolls && char.cpRolls.length ? `<div class="small muted mono" style="margin-bottom:8px;">Броски 9D10: [${char.cpRolls.join(", ")}]</div>` : ""}

            <div class="stats-grid">${statsHtml}</div>

            <div class="derived-strip">
              <div class="derived-cell"><div class="lbl">Бег</div><div class="val">${calc.derived.run} м</div></div>
              <div class="derived-cell"><div class="lbl">Прыжок</div><div class="val">${calc.derived.leap} м</div></div>
              <div class="derived-cell"><div class="lbl">Подъём</div><div class="val">${calc.derived.lift} кг</div></div>
              <div class="derived-cell"><div class="lbl">Переноска</div><div class="val">${calc.derived.carry} кг</div></div>
            </div>

            <div style="margin-top:10px;">
              <div class="inline-row" style="justify-content:space-between; margin-bottom:4px;">
                <span class="small"><b>Человечность:</b> <span class="mono">${hum.current} / ${hum.max}</span> <span class="muted">(Потеря HL: ${hum.lost}, −${hum.empLoss} ЭМП)</span></span>
                ${hum.isCyberpsycho ? `<span class="badge badge-danger">КИБЕРПСИХОЗ</span>` : ""}
              </div>
              <div class="meter-bar"><div class="meter-fill ${humClass}" style="width:${humPct}%;"></div></div>
            </div>
          </div>

          <!-- Wounds & SP Chart -->
          <div class="subcard wounds-panel">
            <div class="subcard-title">
              <span>Ранения, Спасброски и Броня</span>
              <button type="button" class="btn btn-xs" id="btn-reset-wounds">Сбросить раны</button>
            </div>

            <div class="grid-3" style="margin-bottom:8px; gap:6px;">
              <div class="derived-cell">
                <div class="lbl">СПБ (Оглуш/Смерть)</div>
                <div class="val">${calc.derived.stunSave} / ${calc.derived.deathSave}</div>
                <button type="button" class="btn btn-xs btn-cyan" id="btn-roll-save" style="margin-top:4px; width:100%;">🎲 Спасбросок</button>
              </div>
              <div class="derived-cell">
                <div class="lbl">МТТ (BTM)</div>
                <div class="val">${calc.derived.btm}</div>
                <div class="small muted">Сниж. урона</div>
              </div>
              <div class="derived-cell">
                <div class="lbl">МБУ (BDM)</div>
                <div class="val">${calc.derived.bdm >= 0 ? "+" + calc.derived.bdm : calc.derived.bdm}</div>
                <div class="small muted">Ближ. бой</div>
              </div>
            </div>

            <div class="inline-row small" style="margin-bottom:8px;">
              <label><input type="checkbox" id="chk-stunned" ${char.wounds.isStunned ? "checked" : ""} /> Оглушён</label>
              <label><input type="checkbox" id="chk-ign-stats" ${char.wounds.ignoreStatMods ? "checked" : ""} /> Игнор. стат-штрафы</label>
              <label><input type="checkbox" id="chk-ign-saves" ${char.wounds.ignoreSaveMods ? "checked" : ""} /> Игнор. спас-штрафы</label>
            </div>

            <div class="wounds-grid" style="margin-bottom:10px;">${woundsHtml}</div>

            ${calc.armor.warnings.length ? `<div class="badge badge-danger" style="margin-bottom:6px; white-space:normal;">⚠ ${esc(calc.armor.warnings[0])}</div>` : ""}

            <div class="table-wrap">
              <table class="cp-table">
                <thead>
                  <tr><th>Зона</th>${spHeaders}<th class="center">EV</th></tr>
                </thead>
                <tbody>
                  <tr>
                    <td><b>SP</b></td>
                    ${spCells}
                    <td class="center mono ${calc.armor.totalEV > 0 ? "text-amber" : ""}">−${calc.armor.totalEV}</td>
                  </tr>
                  <tr>
                    <td class="small muted">Слои</td>
                    ${layerCells}
                    <td class="center small muted">+${calc.armor.layerEVPenalty}</td>
                  </tr>
                  <tr>
                    <td class="small">SDP <button type="button" class="btn btn-xs" id="btn-sdp-mgr" title="Настроить SDP">⚙</button></td>
                    ${sdpCells}
                    <td></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    bindSectionCollapse(container, "core", char);

    // Event bindings
    container.querySelector("#inp-handle").addEventListener("input", (e) => {
      char.identity.handle = e.target.value;
      Store.save("identity_text", false);
      // update roster option text lightly without full DOM re-render
      const opt = document.querySelector(`#roster-select option[value="${char.id}"]`);
      if (opt) opt.textContent = char.identity.handle || "Безымянный";
    });

    container.querySelector("#btn-rand-handle").addEventListener("click", () => {
      const list = DATA.HANDLES;
      char.identity.handle = list[Dice.randInt(0, list.length - 1)];
      Store.save("identity");
    });

    container.querySelector("#btn-edit-roles").addEventListener("click", () => openRoleModal(char));

    container.querySelector("#inp-age").addEventListener("change", (e) => {
      char.identity.age = Math.max(12, parseInt(e.target.value, 10) || 22);
      Store.save("identity");
    });
    container.querySelector("#inp-rep").addEventListener("change", (e) => {
      char.identity.rep = Math.max(0, Math.min(10, parseInt(e.target.value, 10) || 0));
      Store.save("identity");
    });

    // Avatar upload with canvas downscale
    container.querySelector("#avatar-file-input").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 256;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          char.identity.avatarDataUrl = canvas.toDataURL("image/jpeg", 0.8);
          Store.save("avatar");
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
    const clearAv = container.querySelector("#btn-clear-avatar");
    if (clearAv) {
      clearAv.addEventListener("click", () => {
        char.identity.avatarDataUrl = "";
        Store.save("avatar");
      });
    }

    // CP & Stats
    container.querySelector("#inp-cp-budget").addEventListener("change", (e) => {
      char.cpBudget = Math.max(10, parseInt(e.target.value, 10) || 60);
      Store.save("stats");
    });
    container.querySelector("#btn-roll-cp").addEventListener("click", () => {
      const res = Dice.rollCP9d10();
      char.cpBudget = res.total;
      char.cpRolls = res.rolls;
      Store.save("stats");
    });
    container.querySelector("#btn-rand-stats").addEventListener("click", () => {
      const budget = Math.max(18, Number(char.cpBudget) || 60);
      const keys = DATA.STATS.map((s) => s.key);
      const vals = keys.map(() => 2);
      let rem = budget - keys.length * 2;
      let guard = 0;
      while (rem > 0 && guard < 1000) {
        const i = Dice.randInt(0, keys.length - 1);
        if (vals[i] < 10) {
          vals[i]++;
          rem--;
        }
        guard++;
      }
      keys.forEach((k, i) => { char.stats[k] = vals[i]; });
      Store.save("stats");
    });
    container.querySelector("#inp-init-mod").addEventListener("change", (e) => {
      char.initMod = parseInt(e.target.value, 10) || 0;
      Store.save("stats");
    });
    container.querySelector("#btn-roll-init").addEventListener("click", () => {
      Dice.rollD10Check({
        label: "Инициатива (бой)",
        stat: calc.statsInfo.stats.REF.total,
        skill: calc.derived.combatSense,
        mod: Number(char.initMod) || 0,
        explode: false,
      });
    });

    container.querySelectorAll("[data-stat-base]").forEach((inp) => {
      inp.addEventListener("change", () => {
        char.stats[inp.dataset.statBase] = Math.max(1, Math.min(20, parseInt(inp.value, 10) || 1));
        Store.save("stats");
      });
    });
    container.querySelectorAll("[data-stat-mod-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const meta = DATA.STATS.find((m) => m.key === btn.dataset.statModBtn);
        if (meta) openStatModsModal(char, meta, calc.statsInfo.stats[meta.key]);
      });
    });

    // Wounds & Saves
    container.querySelector("#btn-roll-save").addEventListener("click", () => {
      Dice.rollUnder({
        label: `Спасбросок Оглушение/Смерть (СПБ ${calc.derived.stunSave})`,
        target: calc.derived.stunSave,
      });
    });
    container.querySelector("#btn-reset-wounds").addEventListener("click", () => {
      DATA.WOUND_TIERS.forEach((t) => { char.wounds.boxes[t.key] = [false, false, false, false]; });
      char.wounds.isStunned = false;
      Store.save("wounds");
    });
    container.querySelector("#chk-stunned").addEventListener("change", (e) => {
      char.wounds.isStunned = e.target.checked;
      Store.save("wounds");
    });
    container.querySelector("#chk-ign-stats").addEventListener("change", (e) => {
      char.wounds.ignoreStatMods = e.target.checked;
      Store.save("wounds");
    });
    container.querySelector("#chk-ign-saves").addEventListener("change", (e) => {
      char.wounds.ignoreSaveMods = e.target.checked;
      Store.save("wounds");
    });
    container.querySelectorAll("[data-wound-tier]").forEach((chk) => {
      chk.addEventListener("change", () => {
        const t = chk.dataset.woundTier;
        const i = Number(chk.dataset.woundIdx);
        char.wounds.boxes[t] = char.wounds.boxes[t] || [false, false, false, false];
        char.wounds.boxes[t][i] = chk.checked;
        Store.save("wounds");
      });
    });
    container.querySelector("#btn-sdp-mgr").addEventListener("click", () => openSDPModal(char));
    container.querySelectorAll("[data-sp-loc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const loc = DATA.HIT_LOCATIONS.find((l) => l.key === btn.dataset.spLoc);
        if (loc) openAblationModal(char, loc, calc.armor.zones[loc.key]);
      });
    });
  }

  function openSettingsModal(char) {
    const s = char.settings;
    const secLabels = {
      skills: "Умения",
      weapons: "Оружие и Боеприпасы",
      armor: "Броня и Одежда",
      cybernetics: "Кибернетика",
      gear: "Снаряжение",
      netrun: "Кибердека и Нетраннинг",
      vehicles: "Транспорт",
      lifestyle: "Финансы и Быт",
      lifepath: "Жизненный путь",
      contacts: "Контакты",
      notes: "Заметки",
    };

    const bodyHtml = `
      <div class="grid-2">
        <div class="subcard">
          <div class="subcard-title">Правила и расчёты</div>
          <div class="field" style="margin-bottom:8px;">
            <label class="field-label" for="set-netrun-mode">Система нетраннинга</label>
            <select id="set-netrun-mode" class="select select-sm">
              <option value="v035" ${s.netrunMode === "v035" ? "selected" : ""}>Нетран v0.35 (Свод правил — 2–5 действий, деградация, microNet)</option>
              <option value="classic" ${s.netrunMode === "classic" ? "selected" : ""}>Классический CP2020 (Корбук — 1 действие/ход)</option>
            </select>
          </div>
          <label class="inline-row small" style="margin-bottom:6px;">
            <input type="checkbox" id="set-layer-ev" ${s.enableLayerEV !== false ? "checked" : ""} /> Штраф EV за многослойную броню (+1 за 2-й, +2 за 3-й слой)
          </label>
          <label class="inline-row small" style="margin-bottom:6px;">
            <input type="checkbox" id="set-pickup-refint" ${s.pickupUseRefInt !== false ? "checked" : ""} /> Свободные очки умений = ИНТ + РЕФ
          </label>
          <div class="grid-2" style="margin-top:8px;">
            <div class="field">
              <label class="field-label" for="set-role-cap">Очки роли</label>
              <input id="set-role-cap" class="input input-sm mono" type="number" min="1" max="200" value="${Number(s.rolePointsCap) || 40}" />
            </div>
            <div class="field">
              <label class="field-label" for="set-pickup-cap">Свободные (если вручную)</label>
              <input id="set-pickup-cap" class="input input-sm mono" type="number" min="0" max="200" value="${Number(s.pickupPointsCap) || 15}" />
            </div>
          </div>
          <label class="inline-row small" style="margin-top:8px;">
            <input type="checkbox" id="set-collapse" ${s.collapseOnStart ? "checked" : ""} /> Сворачивать нижние разделы при запуске
          </label>
        </div>

        <div class="subcard">
          <div class="subcard-title">Видимые разделы листа</div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${Object.entries(secLabels).map(([k, lbl]) => `
              <label class="inline-row small">
                <input type="checkbox" data-vis-sec="${k}" ${s.visibleSections[k] !== false ? "checked" : ""} /> ${esc(lbl)}
              </label>
            `).join("")}
          </div>
        </div>
      </div>
    `;

    openDialog({
      title: "Настройки листа персонажа",
      bodyHtml,
      onMount(body) {
        body.querySelector("#set-netrun-mode").addEventListener("change", (e) => {
          s.netrunMode = e.target.value;
          Store.save("settings");
        });
        body.querySelector("#set-layer-ev").addEventListener("change", (e) => {
          s.enableLayerEV = e.target.checked;
          Store.save("settings");
        });
        body.querySelector("#set-pickup-refint").addEventListener("change", (e) => {
          s.pickupUseRefInt = e.target.checked;
          Store.save("settings");
        });
        body.querySelector("#set-role-cap").addEventListener("change", (e) => {
          s.rolePointsCap = Math.max(1, parseInt(e.target.value, 10) || 40);
          Store.save("settings");
        });
        body.querySelector("#set-pickup-cap").addEventListener("change", (e) => {
          s.pickupPointsCap = Math.max(0, parseInt(e.target.value, 10) || 15);
          Store.save("settings");
        });
        body.querySelector("#set-collapse").addEventListener("change", (e) => {
          s.collapseOnStart = e.target.checked;
          Store.save("settings");
        });
        body.querySelectorAll("[data-vis-sec]").forEach((chk) => {
          chk.addEventListener("change", () => {
            s.visibleSections[chk.dataset.visSec] = chk.checked;
            Store.save("settings");
          });
        });
      },
    });
  }

  function openHelpModal() {
    const bodyHtml = `
      <div class="grid-2">
        <div class="subcard">
          <div class="subcard-title">Формулы Cyberpunk 2020</div>
          <ul class="small" style="padding-left:18px; margin:0; display:flex; flex-direction:column; gap:6px;">
            <li><b>Производные:</b> Бег = СКР×3 м; Прыжок = Бег/4 м; Подъём = ТЕЛ×40 кг; Переноска = ТЕЛ×10 кг.</li>
            <li><b>Человечность и ЭМП:</b> Макс = ЭМП×10. Каждые полные 10 ед. потери человечности (HL) снижают текущую ЭМП на 1.</li>
            <li><b>Ранения:</b> Серьёзная (−2 РЕФ, −1 СПБ), Критическая (ИНТ/РЕФ/ХЛАД ÷ 2, −2 СПБ), Смертельная 0–6 (÷ 3, −3..−9 СПБ).</li>
            <li><b>Многослойная броня:</b> до 3 слоёв на зону (макс 1 жёсткий). Разница SP даёт бонус +5/+4/+3/+2/+1/0 к наибольшему слою; 2-й и 3-й слои одежды дают +1 и +2 EV.</li>
            <li><b>Клик по ячейке SP</b> открывает окно абляции (повреждения брони) и быстрого ремонта.</li>
          </ul>
        </div>
        <div class="subcard">
          <div class="subcard-title">Свод правил «Нетран v0.35»</div>
          <ul class="small" style="padding-left:18px; margin:0; display:flex; flex-direction:column; gap:6px;">
            <li><b>Действия в ход от Speed деки:</b> −1..0 → 2; +1..+2 → 3; +3..+4 → 4; +5+ → 5. Сетевая инициатива: РЕФ + Speed + 1D10.</li>
            <li><b>Половина Interface (⌊Interface/2⌋)</b> прибавляется ко всем встречным броскам в сети и к скану (кроме захвата узла контроллером 1D10 ≤ STR − Темп).</li>
            <li><b>Броски «не выше» (1D10 ≤ N):</b> контроллеры, утилиты, Jack Out (≤8) — натуральная «1» всегда успех без фамбла (§ 2.5).</li>
            <li><b>Деградация (§ 4.1):</b> Old −1, Outdated −2, Obsolete −3, Antiquated −4 к STR (не затрагивает Utilities и Controllers).</li>
            <li><b>Тревога (§ 2.6):</b> 0 Спокойно; 1 Насторожена (−1 ко всем броскам); 2 Тревога (весь ICE + трассировка); 3 Локализация.</li>
            <li><b>Слой 06 (microNet):</b> 4 фазы (2 фазы за 1 действие), на провал срабатывает своя таблица сбоев § 3.5.4.</li>
          </ul>
        </div>
      </div>
      <div class="subcard" style="margin-top:12px;">
        <div class="subcard-title">Хранение и печать</div>
        <p class="small" style="margin:0;">Все персонажи автоматически сохраняются в <code>localStorage</code> вашего браузера. Кнопка <b>💾 JSON</b> выгружает резервную копию персонажа в файл, а <b>🖨 PDF / Печать</b> формирует компактный печатный лист формата A4.</p>
      </div>
    `;
    openDialog({ title: "Справка по листу персонажа", bodyHtml, wide: true });
  }

  return {
    esc,
    formatMoney,
    openDialog,
    closeDialog,
    openCatalogModal,
    renderSectionHeader,
    bindSectionCollapse,
    renderCore,
    openSettingsModal,
    openHelpModal,
  };
})();
