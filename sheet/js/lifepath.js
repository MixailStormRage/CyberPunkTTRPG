// Russian Lifepath generator for Cyberpunk 2020.
window.CP2020 = window.CP2020 || {};

window.CP2020.Lifepath = (function () {
  const LP = window.CP2020.RULES_DATA.LIFEPATH;
  const Dice = window.CP2020.Dice;

  function pick(arr) {
    return arr[Dice.randInt(0, arr.length - 1)];
  }

  function generateStyle() {
    const eth = pick(LP.ethnicity);
    return {
      clothes: pick(LP.clothes),
      hair: pick(LP.hair),
      affectations: pick(LP.affectations),
      ethnicity: eth.name,
      language: eth.lang,
    };
  }

  function generateMotivations() {
    return {
      traits: pick(LP.traits),
      valuedPerson: pick(LP.valuedPerson),
      valueMost: pick(LP.valueMost),
      feelAboutPeople: pick(LP.feelAboutPeople),
      valuedPossession: pick(LP.valuedPossession),
    };
  }

  function generateSiblings(countOverride = null) {
    const roll = Dice.d(10);
    const count = countOverride !== null ? countOverride : (roll >= 8 ? 0 : roll);
    const list = [];
    for (let i = 0; i < count; i++) {
      const g = Dice.d(2) === 1 ? "Брат" : "Сестра";
      const ageRoll = Dice.d(10);
      const ageRel = ageRoll <= 5 ? "Старше" : ageRoll <= 9 ? "Младше" : "Близнец";
      list.push({
        id: "sib_" + i + "_" + Math.random().toString(36).slice(2, 5),
        name: "",
        gender: g,
        ageRel,
        attitude: pick(LP.siblingAttitudes),
      });
    }
    return list;
  }

  function generateFamily() {
    return {
      ranking: pick(LP.familyRanking),
      parentsStatus: pick(LP.parentsStatus),
      tragedy: pick(LP.familyTragedy),
      childhood: pick(LP.childhoodEnv),
      siblings: generateSiblings(),
    };
  }

  function generateSingleEvent(yearNum, alwaysEvent = false) {
    const roll = Dice.d(10);
    let text = "";
    let kind = "Обычный год";

    if (!alwaysEvent && roll >= 8) {
      kind = "Затишье";
      text = pick(LP.events.nothing);
    } else if (roll <= 3) {
      const sub = Dice.d(10);
      if (sub <= 5) {
        kind = "Проблема";
        text = pick(LP.events.bigProblems);
      } else {
        kind = "Удача";
        text = pick(LP.events.bigWins);
      }
    } else if (roll <= 6) {
      const sub = Dice.d(10);
      if (sub <= 5) {
        kind = "Друг";
        text = "Новый союзник: " + pick(LP.events.friends);
      } else {
        kind = "Враг";
        text = "Новый враг: " + pick(LP.events.enemies);
      }
    } else {
      kind = "Роман";
      text = pick(LP.events.romantic);
    }

    return {
      id: "evt_" + yearNum + "_" + Math.random().toString(36).slice(2, 5),
      age: 16 + yearNum,
      kind,
      text,
    };
  }

  function generateAllEvents(yearsInput = 0, alwaysEvent = false) {
    let years = Number(yearsInput) || 0;
    if (years <= 0) {
      years = Dice.d(6) + Dice.d(6); // 2d6 -> 2..12 years past 16
    }
    const events = [];
    for (let y = 1; y <= years; y++) {
      events.push(generateSingleEvent(y, alwaysEvent));
    }
    return { years, events };
  }

  function generateFull(yearsInput = 0, alwaysEvent = false) {
    const evRes = generateAllEvents(yearsInput, alwaysEvent);
    return {
      years: evRes.years,
      alwaysEvent,
      style: generateStyle(),
      motivations: generateMotivations(),
      family: generateFamily(),
      events: evRes.events,
    };
  }

  return {
    pick,
    generateStyle,
    generateMotivations,
    generateFamily,
    generateSiblings,
    generateSingleEvent,
    generateAllEvents,
    generateFull,
  };
})();
