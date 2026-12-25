// Main application bootstrap, top toolbar, roster management, dice drawer, and render orchestration.
window.CP2020 = window.CP2020 || {};

(function () {
  const Store = window.CP2020.Store;
  const Rules = window.CP2020.Rules;
  const Dice = window.CP2020.Dice;
  const UI = window.CP2020.UI;
  const UISections = window.CP2020.UISections;
  const UINetrun = window.CP2020.UINetrun;
  const UILife = window.CP2020.UILife;

  function renderRosterSelect(activeChar) {
    const sel = document.getElementById("roster-select");
    if (!sel) return;
    const roster = Store.listCharacters();
    sel.innerHTML = roster.map((r) => `
      <option value="${UI.esc(r.id)}" ${r.id === activeChar.id ? "selected" : ""}>
        ${UI.esc(r.handle || "Безымянный")} (${UI.esc(r.roleName)})
      </option>
    `).join("");
  }

  function applyThemeUI(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const btn = document.getElementById("btn-theme");
    if (btn) {
      btn.textContent = theme === "light" ? "🌙 Тёмная" : "☀ Светлая";
    }
  }

  function applyVisibility(char) {
    const vis = (char.settings && char.settings.visibleSections) || {};
    document.querySelectorAll("[data-section]").forEach((el) => {
      const key = el.dataset.section;
      el.hidden = vis[key] === false;
    });
    document.querySelectorAll("[data-nav]").forEach((el) => {
      const key = el.dataset.nav;
      el.hidden = vis[key] === false;
    });
  }

  function renderDiceLog(log, latest) {
    const badge = document.getElementById("dice-count-badge");
    const listEl = document.getElementById("dice-log-list");
    if (badge) badge.textContent = String(log.length);

    if (listEl) {
      if (!log.length) {
        listEl.innerHTML = `<div class="muted small" style="padding:12px;">Журнал бросков пуст. Нажмите на любой кубик 🎲 в листе.</div>`;
      } else {
        listEl.innerHTML = log.map((item) => `
          <div class="dice-entry ${UI.esc(item.badge || "")}">
            <div class="inline-row" style="justify-content:space-between;">
              <b class="small">${UI.esc(item.label)}</b>
              <span class="small muted mono">${UI.esc(item.time)}</span>
            </div>
            <div class="inline-row" style="justify-content:space-between; margin-top:4px;">
              <span class="small mono">${UI.esc(item.breakdown)}</span>
              <b class="mono" style="font-size:1.1rem;">${item.total}</b>
            </div>
            ${item.outcome !== null && item.outcome !== undefined
              ? `<div style="margin-top:4px;"><span class="badge ${item.outcome ? "badge-green" : "badge-danger"}">${item.outcome ? "УСПЕХ" : "ПРОВАЛ"}</span></div>`
              : ""}
            ${item.note ? `<div class="small text-amber" style="margin-top:4px;">${UI.esc(item.note)}</div>` : ""}
          </div>
        `).join("");
      }
    }

    if (latest) {
      const stack = document.getElementById("toast-stack");
      if (stack) {
        const toast = document.createElement("div");
        toast.className = `toast ${latest.badge || ""}`;
        toast.innerHTML = `
          <div class="inline-row" style="justify-content:space-between;">
            <b>${UI.esc(latest.label)}</b>
            <b class="mono text-cyan" style="font-size:1.05rem;">${latest.total}</b>
          </div>
          <div class="small mono muted">${UI.esc(latest.breakdown)}</div>
          ${latest.note ? `<div class="small text-amber" style="margin-top:2px;">${UI.esc(latest.note)}</div>` : ""}
        `;
        stack.appendChild(toast);
        while (stack.children.length > 3) stack.firstElementChild.remove();
        setTimeout(() => toast.remove(), 4200);
      }
    }
  }

  function renderApp(char) {
    if (!char) return;
    const calc = Rules.computeAll(char);
    renderRosterSelect(char);
    applyVisibility(char);

    UI.renderCore(char, calc);
    UISections.renderSkills(char, calc);
    UISections.renderWeapons(char, calc);
    UISections.renderArmor(char, calc);
    UISections.renderCybernetics(char, calc);
    UISections.renderGear(char, calc);
    UINetrun.renderNetrun(char, calc);
    UISections.renderVehicles(char, calc);
    UILife.renderLifestyle(char, calc);
    UILife.renderLifepath(char);
    UILife.renderContacts(char);
    UILife.renderNotes(char);
  }

  function bindGlobalEvents() {
    const dlg = document.getElementById("app-dialog");
    document.getElementById("dialog-close")?.addEventListener("click", UI.closeDialog);
    dlg?.addEventListener("click", (e) => {
      if (e.target === dlg) UI.closeDialog();
    });

    // Roster actions
    document.getElementById("roster-select").addEventListener("change", (e) => {
      Store.loadCharacter(e.target.value);
    });

    document.getElementById("btn-new-char").addEventListener("click", () => {
      UI.openDialog({
        title: "Создать нового персонажа",
        bodyHtml: `
          <div class="field">
            <label class="field-label" for="new-char-handle">Кличка персонажа</label>
            <input id="new-char-handle" class="input" type="text" value="Новый Бегущий" autofocus />
          </div>
        `,
        footHtml: `<button type="button" class="btn btn-sm" id="nc-cancel">Отмена</button><button type="button" class="btn btn-sm btn-primary" id="nc-ok">Создать</button>`,
        onMount(body, foot, close) {
          foot.querySelector("#nc-cancel").addEventListener("click", close);
          foot.querySelector("#nc-ok").addEventListener("click", () => {
            const name = body.querySelector("#new-char-handle").value.trim() || "Новый Бегущий";
            Store.createCharacter(name);
            close();
          });
        },
      });
    });

    document.getElementById("btn-dup-char").addEventListener("click", () => {
      const ch = Store.getActive();
      if (ch) Store.duplicateCharacter(ch.id);
    });

    document.getElementById("btn-del-char").addEventListener("click", () => {
      const ch = Store.getActive();
      if (!ch) return;
      UI.openDialog({
        title: "Удалить персонажа?",
        bodyHtml: `<p>Вы уверены, что хотите удалить лист <b>${UI.esc(ch.identity.handle)}</b> из локального хранилища?</p>`,
        footHtml: `<button type="button" class="btn btn-sm" id="dc-cancel">Отмена</button><button type="button" class="btn btn-sm btn-danger" id="dc-ok">Удалить</button>`,
        onMount(_, foot, close) {
          foot.querySelector("#dc-cancel").addEventListener("click", close);
          foot.querySelector("#dc-ok").addEventListener("click", () => {
            Store.deleteCharacter(ch.id);
            close();
          });
        },
      });
    });

    // Export / Import / Print / Theme / Settings / Help
    document.getElementById("btn-export-json").addEventListener("click", () => Store.exportJSON());
    document.getElementById("file-import-json").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          Store.importJSON(reader.result);
        } catch (err) {
          UI.openDialog({
            title: "Ошибка импорта",
            bodyHtml: `<p class="text-danger">${UI.esc(err.message)}</p>`,
          });
        }
        e.target.value = "";
      };
      reader.readAsText(file, "utf-8");
    });

    document.getElementById("btn-print").addEventListener("click", () => window.print());

    document.getElementById("btn-theme").addEventListener("click", () => {
      const next = Store.getTheme() === "dark" ? "light" : "dark";
      Store.setTheme(next);
      applyThemeUI(next);
    });

    document.getElementById("btn-settings").addEventListener("click", () => {
      UI.openSettingsModal(Store.getActive());
    });

    document.getElementById("btn-help").addEventListener("click", () => {
      UI.openHelpModal();
    });

    // Dice drawer
    const drawer = document.getElementById("dice-drawer");
    document.getElementById("btn-toggle-dice").addEventListener("click", () => drawer.classList.toggle("open"));
    document.getElementById("btn-close-dice").addEventListener("click", () => drawer.classList.remove("open"));
    document.getElementById("btn-quick-d10").addEventListener("click", () => {
      Dice.rollD10Check({ label: "Быстрый 1D10", explode: true });
    });
    document.getElementById("btn-clear-dice").addEventListener("click", () => Dice.clearLog());

    const customInp = document.getElementById("custom-dice-input");
    function rollCustom() {
      const expr = customInp.value.trim();
      if (!expr) return;
      Dice.rollFormula({ label: `Бросок (${expr})`, expr });
    }
    document.getElementById("btn-roll-custom").addEventListener("click", rollCustom);
    customInp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") rollCustom();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawer.classList.contains("open")) {
        drawer.classList.remove("open");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindGlobalEvents();

    const silentReasons = new Set(["identity_text", "notes_text", "skills_silent", "silent", "theme"]);
    Store.subscribe((char, reason) => {
      if (reason === "theme") {
        applyThemeUI(Store.getTheme());
        return;
      }
      if (silentReasons.has(reason)) return;
      renderApp(char);
    });

    Dice.subscribe(renderDiceLog);
    renderDiceLog(Dice.getLog(), null);

    const char = Store.init();
    applyThemeUI(Store.getTheme());
    renderApp(char);
  });
})();
