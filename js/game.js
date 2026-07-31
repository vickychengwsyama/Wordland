/**
 * Wordland Spelling Adventure — Main Game Engine
 * User flow: start quest → hear pronounce → drag letters → unlock path → rewards → next
 */

(() => {
  "use strict";

  // ---------- State ----------
  let state = Storage.load();
  let currentLevel = null;
  let challengeQueue = [];
  let challengeIndex = 0;
  let currentChallenge = null;
  let slotLetters = []; // array of { letter, trayId } or null
  let trayBlocks = []; // { id, letter, used }
  let hearts = 3;
  let timerId = null;
  let timerLeft = 0;
  let levelMistakes = 0;
  let sessionActive = false;
  let dragState = null;

  // ---------- DOM ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const hud = $("#hud");
  const toastEl = $("#toast");
  const modal = $("#modal");
  const modalCard = $("#modalCard");

  // ---------- Init sparkles ----------
  function makeStars() {
    const box = $("#bgStars");
    box.innerHTML = "";
    for (let i = 0; i < 48; i++) {
      const s = document.createElement("span");
      s.style.left = Math.random() * 100 + "%";
      s.style.top = Math.random() * 100 + "%";
      s.style.setProperty("--dur", 2 + Math.random() * 4 + "s");
      s.style.animationDelay = Math.random() * 3 + "s";
      s.style.width = s.style.height = 2 + Math.random() * 3 + "px";
      box.appendChild(s);
    }
  }

  // ---------- Screens ----------
  function showScreen(id) {
    $$(".screen").forEach((s) => s.classList.remove("active"));
    // Map ids: title, intro, map, levelIntro, play, reward, levelComplete, build, journal, parent, sessionEnd
    const map = {
      title: "screenTitle",
      intro: "screenIntro",
      map: "screenMap",
      levelIntro: "screenLevelIntro",
      play: "screenPlay",
      reward: "screenReward",
      levelComplete: "screenLevelComplete",
      build: "screenBuild",
      journal: "screenJournal",
      parent: "screenParent",
      sessionEnd: "screenSessionEnd",
    };
    const target = document.getElementById(map[id] || id);
    if (target) target.classList.add("active");

    const showHud = !["title", "intro", "sessionEnd"].includes(id);
    hud.hidden = !showHud;
    if (showHud) updateHud();
  }

  function toast(msg, ms = 2200) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    requestAnimationFrame(() => toastEl.classList.add("show"));
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => {
      toastEl.classList.remove("show");
      setTimeout(() => (toastEl.hidden = true), 250);
    }, ms);
  }

  function confirmModal({ title, body, confirmLabel = "Yes", cancelLabel = "Cancel", onConfirm }) {
    modalCard.innerHTML = `
      <h3>${title}</h3>
      <p>${body}</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="modalCancel">${cancelLabel}</button>
        <button class="btn btn-primary" id="modalOk">${confirmLabel}</button>
      </div>`;
    modal.hidden = false;
    $("#modalCancel").onclick = () => (modal.hidden = true);
    $("#modalOk").onclick = () => {
      modal.hidden = true;
      onConfirm();
    };
  }

  // ---------- HUD / Save ----------
  function updateHud() {
    $("#hudName").textContent = state.playerName || "Hero";
    $("#statBlocks").textContent = state.blocks;
    $("#statPets").textContent = state.pets.length;
    $("#statBadges").textContent = state.badges.length;
  }

  function persist() {
    Storage.save(state);
    updateHud();
  }

  function addHistory(type, message) {
    state.history.unshift({ type, message, at: Date.now() });
    state.history = state.history.slice(0, 40);
  }

  function earnBadge(id) {
    if (state.badges.includes(id)) return false;
    const badge = WORDLAND.badges.find((b) => b.id === id);
    if (!badge) return false;
    state.badges.push(id);
    addHistory("badge", `Badge earned: ${badge.name}`);
    toast(`${badge.emoji} Badge: ${badge.name}!`);
    return true;
  }

  function earnPet(id) {
    if (!id || state.pets.includes(id)) return false;
    state.pets.push(id);
    const pet = WORDLAND.pets[id];
    addHistory("pet", `Pet joined: ${pet?.name || id}`);
    toast(`${pet?.emoji || "🐾"} New pet: ${pet?.name || id}!`);
    if (state.pets.length >= 2) earnBadge("pet_collector");
    return true;
  }

  // ---------- Title ----------
  function setupTitle() {
    const nameInput = $("#playerName");
    nameInput.value = state.playerName || "";
    const hasProgress =
      state.totalAttempts > 0 || state.hasSeenIntro || Object.keys(state.levelsComplete).length > 0;
    $("#btnContinue").hidden = !hasProgress;

    $("#btnStart").onclick = () => {
      const name = nameInput.value.trim() || "Hero";
      state.playerName = name;
      state.sessionWords = 0;
      state.sessionBlocks = 0;
      sessionActive = true;
      persist();
      if (!state.hasSeenIntro) {
        startIntro();
      } else {
        showScreen("map");
        renderMap();
      }
    };

    $("#btnContinue").onclick = () => {
      state.playerName = nameInput.value.trim() || state.playerName || "Hero";
      state.sessionWords = 0;
      state.sessionBlocks = 0;
      sessionActive = true;
      persist();
      showScreen("map");
      renderMap();
    };
  }

  // ---------- Intro narration ----------
  function startIntro() {
    showScreen("intro");
    const lines = WORDLAND.adventureHook;
    let shown = 0;
    const textEl = $("#introText");
    const bar = $("#introBar");
    const nextBtn = $("#btnIntroNext");
    nextBtn.disabled = true;
    textEl.textContent = "";

    function revealNext() {
      if (shown >= lines.length) {
        nextBtn.disabled = false;
        bar.style.width = "100%";
        return;
      }
      textEl.textContent += (shown ? "\n\n" : "") + lines[shown];
      shown++;
      bar.style.width = (shown / lines.length) * 100 + "%";
      if (shown >= lines.length) nextBtn.disabled = false;
    }

    // Auto-reveal first line, then pace
    revealNext();
    const auto = setInterval(() => {
      if (shown >= lines.length) clearInterval(auto);
      else revealNext();
    }, 2200);

    $("#btnIntroSpeak").onclick = () => {
      clearInterval(auto);
      // Show all text while narrating
      textEl.textContent = lines.join("\n\n");
      shown = lines.length;
      bar.style.width = "100%";
      nextBtn.disabled = false;
      Speech.narrate(lines, {
        onProgress: (i, total) => {
          bar.style.width = ((i + 1) / total) * 100 + "%";
        },
      });
    };

    $("#btnIntroNext").onclick = () => {
      clearInterval(auto);
      Speech.stop();
      state.hasSeenIntro = true;
      persist();
      showScreen("map");
      renderMap();
    };
  }

  // ---------- Quest Map ----------
  function renderMap() {
    const map = $("#questMap");
    map.innerHTML = "";
    WORDLAND.levels.forEach((level, idx) => {
      const unlocked = state.unlockedLevels.includes(level.id);
      const complete = !!state.levelsComplete[level.id];
      const node = document.createElement("button");
      node.type = "button";
      node.className = "level-node" + (unlocked ? "" : " locked") + (complete ? " complete" : "");
      node.innerHTML = `
        ${!unlocked ? '<span class="lock-icon">🔒</span>' : complete ? '<span class="check-icon">✅</span>' : ""}
        <span class="node-emoji">${level.emoji}</span>
        <div class="node-name">${level.name}</div>
        <div class="node-diff">${level.difficultyLabel}</div>
      `;
      if (unlocked) {
        node.onclick = () => openLevelIntro(level);
      } else {
        node.onclick = () => toast("Complete the previous path to unlock!");
      }
      map.appendChild(node);

      // Connector visual via CSS spacing only
      if (idx < WORDLAND.levels.length - 1) {
        // optional path dots could go here
      }
    });

    const total = WORDLAND.levels.length;
    const done = Object.keys(state.levelsComplete).length;
    const pct = Math.round((done / total) * 100);
    $("#kingdomProgress").style.width = pct + "%";
    $("#kingdomPct").textContent = pct + "%";
  }

  function openLevelIntro(level) {
    currentLevel = level;
    $("#levelEmoji").textContent = level.emoji;
    $("#levelTitle").textContent = level.name;
    $("#levelDesc").textContent = level.description;
    $("#levelWordTypes").textContent = level.wordTypes;
    $("#levelDifficulty").textContent = level.difficultyLabel;
    showScreen("levelIntro");
  }

  // ---------- Gameplay ----------
  function startLevel(replay = false) {
    if (!currentLevel) return;
    if (replay) earnBadge("replay_hero");

    // Draw a fresh random set from the level pool (replay feels new)
    const pool = shuffle(currentLevel.words);
    const count = Math.min(currentLevel.wordsPerPlay || 6, pool.length);
    challengeQueue = pool.slice(0, count).map((w) => ({ ...w }));
    challengeIndex = 0;
    levelMistakes = 0;
    hearts = 3;
    showScreen("play");
    $("#screenPlay").className = "screen active theme-" + currentLevel.theme;
    startChallenge();
  }

  function startChallenge() {
    clearTimer();
    currentChallenge = challengeQueue[challengeIndex];
    hearts = 3;
    updateHearts();
    $("#playStatus").textContent = "";
    $("#playStatus").className = "play-status";

    const meta = WORDLAND.challengeMeta[currentChallenge.challenge] || WORDLAND.challengeMeta.picture;
    $("#challengeType").textContent = meta.label;
    $("#promptHint").textContent = meta.hint;
    $("#promptEmoji").textContent = currentChallenge.emoji;

    // Clue / scramble display
    let clue = currentChallenge.clue;
    if (currentChallenge.challenge === "scramble") {
      clue = `Scrambled: ${scrambleWord(currentChallenge.word).toUpperCase()}`;
    } else if (currentChallenge.challenge === "fill") {
      clue = fillBlankDisplay(currentChallenge.word);
    } else if (currentChallenge.challenge === "adjective") {
      clue = `Adjective power: ${currentChallenge.clue} → unlock décor!`;
    }
    $("#promptClue").textContent = clue;

    // Timer for timed challenges
    const timerWrap = $("#timerWrap");
    if (currentChallenge.challenge === "timed") {
      timerWrap.hidden = false;
      timerLeft = 25 + currentLevel.difficulty * 3;
      $("#timerVal").textContent = timerLeft;
      timerWrap.classList.remove("urgent");
      timerId = setInterval(() => {
        timerLeft--;
        $("#timerVal").textContent = timerLeft;
        if (timerLeft <= 8) timerWrap.classList.add("urgent");
        if (timerLeft <= 0) {
          clearTimer();
          onWrong("Time's up! The Mischief Mobs giggled away…");
        }
      }, 1000);
    } else {
      timerWrap.hidden = true;
    }

    buildSlotsAndTray();
    renderLevelDots();
  }

  function fillBlankDisplay(word) {
    // Hide ~40% of letters (at least 1)
    const chars = word.split("");
    const hideCount = Math.max(1, Math.floor(word.length * 0.4));
    const idxs = shuffle(chars.map((_, i) => i)).slice(0, hideCount);
    return (
      "Fill in: " +
      chars.map((c, i) => (idxs.includes(i) ? "_" : c.toUpperCase())).join(" ")
    );
  }

  function buildSlotsAndTray() {
    const word = currentChallenge.word;
    slotLetters = Array(word.length).fill(null);

    const slots = $("#wordSlots");
    slots.innerHTML = "";
    word.split("").forEach((_, i) => {
      const slot = document.createElement("div");
      slot.className = "slot";
      slot.dataset.index = i;
      slot.setAttribute("role", "listitem");
      slot.onclick = () => removeFromSlot(i);
      slots.appendChild(slot);
    });

    // Tray: word letters + decoys, shuffled
    const letters = word.split("");
    const extras = decoyLetters(word, Math.min(4, 2 + currentLevel.difficulty));
    const all = shuffle([...letters, ...extras]);
    const colorClass =
      WORDLAND.blockColors.find((c) => c.id === state.activeColor)?.className || "";

    trayBlocks = all.map((letter, i) => ({
      id: "t" + i + "_" + letter + "_" + Math.random().toString(36).slice(2, 6),
      letter,
      used: false,
    }));

    const tray = $("#letterTray");
    tray.innerHTML = "";
    trayBlocks.forEach((block) => {
      const el = document.createElement("div");
      el.className = "letter-block" + (colorClass ? " " + colorClass : "");
      el.textContent = block.letter.toUpperCase();
      el.dataset.id = block.id;
      el.setAttribute("draggable", "true");
      el.setAttribute("role", "listitem");
      el.setAttribute("aria-label", `Letter ${block.letter}`);

      // Click to place in next empty slot
      el.onclick = () => placeLetter(block.id);

      // Drag & drop
      el.addEventListener("dragstart", (e) => {
        if (block.used) {
          e.preventDefault();
          return;
        }
        dragState = block.id;
        el.classList.add("dragging");
        e.dataTransfer.setData("text/plain", block.id);
        e.dataTransfer.effectAllowed = "move";
      });
      el.addEventListener("dragend", () => {
        el.classList.remove("dragging");
        dragState = null;
      });

      // Touch support: tap handled by click; simple touch-drag via pointer
      el.addEventListener("touchstart", (e) => {
        if (block.used) return;
        // prevent scroll jitter slightly
        dragState = block.id;
      }, { passive: true });

      tray.appendChild(el);
    });

    // Slot drop targets
    $$(".slot").forEach((slot) => {
      slot.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      });
      slot.addEventListener("drop", (e) => {
        e.preventDefault();
        const id = e.dataTransfer.getData("text/plain") || dragState;
        if (id) placeLetter(id, Number(slot.dataset.index));
      });
    });

    renderSlots();
  }

  function placeLetter(trayId, targetIndex = null) {
    const block = trayBlocks.find((b) => b.id === trayId);
    if (!block || block.used) return;

    let idx = targetIndex;
    // Drop onto a specific empty slot, or replace if target given; else first empty
    if (idx == null || idx < 0 || idx >= slotLetters.length) {
      idx = slotLetters.findIndex((s) => s == null);
    } else if (slotLetters[idx] != null) {
      const old = slotLetters[idx];
      const oldBlock = trayBlocks.find((b) => b.id === old.trayId);
      if (oldBlock) oldBlock.used = false;
      slotLetters[idx] = null;
    }
    if (idx < 0) return;

    slotLetters[idx] = { letter: block.letter, trayId: block.id };
    block.used = true;
    renderSlots();
    renderTray();
  }

  function removeFromSlot(index) {
    const entry = slotLetters[index];
    if (!entry) return;
    const block = trayBlocks.find((b) => b.id === entry.trayId);
    if (block) block.used = false;
    slotLetters[index] = null;
    renderSlots();
    renderTray();
  }

  function renderSlots() {
    $$(".slot").forEach((slot, i) => {
      const entry = slotLetters[i];
      slot.classList.remove("filled", "correct", "wrong");
      if (entry) {
        slot.textContent = entry.letter.toUpperCase();
        slot.classList.add("filled");
      } else {
        slot.textContent = "";
      }
    });
  }

  function renderTray() {
    $$(".letter-block").forEach((el) => {
      const block = trayBlocks.find((b) => b.id === el.dataset.id);
      if (!block) return;
      el.classList.toggle("used", block.used);
    });
  }

  function clearSlots() {
    slotLetters.forEach((entry, i) => {
      if (entry) removeFromSlot(i);
    });
  }

  function getSpelledWord() {
    if (slotLetters.some((s) => s == null)) return null;
    return slotLetters.map((s) => s.letter).join("");
  }

  function updateHearts() {
    $("#hearts").textContent = "❤️".repeat(hearts) + "🖤".repeat(3 - hearts);
  }

  function renderLevelDots() {
    const box = $("#levelDots");
    box.innerHTML = "";
    challengeQueue.forEach((_, i) => {
      const d = document.createElement("div");
      d.className = "dot" + (i < challengeIndex ? " done" : i === challengeIndex ? " current" : "");
      box.appendChild(d);
    });
  }

  function clearTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function checkSpelling() {
    const spelled = getSpelledWord();
    if (!spelled) {
      toast("Fill all the letter slots first!");
      return;
    }

    state.totalAttempts++;
    logImprove(); // count attempt for parent improvement graph first

    const word = currentChallenge.word;
    const rec = state.wordsLearned[word] || {
      attempts: 0,
      correct: 0,
      stars: 0,
      type: currentChallenge.type,
      levelId: currentLevel.id,
    };
    rec.attempts++;
    rec.lastAt = Date.now();
    rec.type = currentChallenge.type;
    rec.levelId = currentLevel.id;

    if (spelled === word) {
      rec.correct++;
      rec.stars = Math.min(3, (rec.stars || 0) + 1);
      state.wordsLearned[word] = rec;
      state.totalCorrect++;
      onCorrect();
    } else {
      state.wordsLearned[word] = rec;
      onWrong();
    }
    persist();
  }

  function logImprove() {
    const today = new Date().toISOString().slice(0, 10);
    let entry = state.improveLog.find((e) => e.at === today);
    if (!entry) {
      entry = { at: today, correct: 0, attempts: 0 };
      state.improveLog.push(entry);
      state.improveLog = state.improveLog.slice(-14);
    }
    entry.attempts = (entry.attempts || 0) + 1;
    // correct counted in onCorrect path via separate bump — fix:
  }

  function bumpImproveCorrect() {
    const today = new Date().toISOString().slice(0, 10);
    let entry = state.improveLog.find((e) => e.at === today);
    if (!entry) {
      entry = { at: today, correct: 0, attempts: 0 };
      state.improveLog.push(entry);
    }
    entry.correct = (entry.correct || 0) + 1;
  }

  function onCorrect() {
    clearTimer();
    bumpImproveCorrect();
    $$(".slot").forEach((s) => s.classList.add("correct"));

    const praise = WORDLAND.praise[Math.floor(Math.random() * WORDLAND.praise.length)];
    $("#playStatus").textContent = praise;
    $("#playStatus").className = "play-status good";

    // Rewards
    const baseBlocks = 2 + currentLevel.difficulty;
    let bonus = 0;
    if (currentChallenge.challenge === "timed") {
      bonus += 2;
      earnBadge("speed_speller");
    }
    if (currentChallenge.challenge === "adjective") {
      if (!state.adjectivesUnlocked.includes(currentChallenge.word)) {
        state.adjectivesUnlocked.push(currentChallenge.word);
      }
      bonus += 1;
    }
    if (hearts === 3) bonus += 1;

    const gained = baseBlocks + bonus;
    state.blocks += gained;
    state.sessionBlocks += gained;
    state.sessionWords++;

    if (Object.keys(state.wordsLearned).filter((w) => state.wordsLearned[w].correct > 0).length === 1) {
      earnBadge("first_word");
    }

    addHistory("word", `Spelled “${currentChallenge.word}” in ${currentLevel.name} (+${gained} blocks)`);
    persist();

    // Brief pause then reward screen
    setTimeout(() => showReward(gained, bonus), 700);
  }

  function showReward(gained, bonus) {
    showScreen("reward");
    $("#rewardTitle").textContent = WORDLAND.praise[Math.floor(Math.random() * WORDLAND.praise.length)];
    $("#rewardWord").textContent = currentChallenge.word;
    const items = [
      `<div class="reward-chip">🧱 +${gained} blocks</div>`,
      `<div class="reward-chip">${currentChallenge.type === "noun" ? "📦" : currentChallenge.type === "verb" ? "⚡" : "✨"} ${currentChallenge.type}</div>`,
    ];
    if (bonus > 0) items.push(`<div class="reward-chip">⭐ Bonus +${bonus}</div>`);
    if (currentChallenge.challenge === "adjective") {
      items.push(`<div class="reward-chip">🎨 Unlocked décor for “${currentChallenge.word}”</div>`);
    }
    $("#rewardItems").innerHTML = items.join("");
    $("#rewardFlavor").textContent =
      currentChallenge.challenge === "adjective"
        ? "Adjective magic unlocked! Visit Build to decorate with it."
        : "A treasure word is free — the path glows brighter!";
  }

  function onWrong(customMsg) {
    levelMistakes++;
    hearts--;
    updateHearts();
    $$(".slot").forEach((s) => {
      if (s.classList.contains("filled")) s.classList.add("wrong");
    });
    const msg =
      customMsg ||
      WORDLAND.encouragement[Math.floor(Math.random() * WORDLAND.encouragement.length)];
    $("#playStatus").textContent = msg;
    $("#playStatus").className = "play-status bad";
    persist();

    if (hearts <= 0) {
      clearTimer();
      setTimeout(() => {
        toast("Let's try a fresh set of letter blocks!");
        // Rebuild same challenge with reshuffled tray
        hearts = 3;
        updateHearts();
        buildSlotsAndTray();
        $("#playStatus").textContent = "New letter blocks ready — you can do it!";
        $("#playStatus").className = "play-status";
        if (currentChallenge.challenge === "timed") {
          // restart shorter timer
          timerLeft = 20;
          $("#timerWrap").hidden = false;
          $("#timerVal").textContent = timerLeft;
          clearTimer();
          timerId = setInterval(() => {
            timerLeft--;
            $("#timerVal").textContent = timerLeft;
            if (timerLeft <= 0) {
              clearTimer();
              onWrong("Time's up again — keep practicing!");
            }
          }, 1000);
        }
      }, 600);
    } else {
      setTimeout(() => {
        $$(".slot").forEach((s) => s.classList.remove("wrong"));
      }, 450);
    }
  }

  function nextChallenge() {
    challengeIndex++;
    if (challengeIndex >= challengeQueue.length) {
      completeLevel();
    } else {
      showScreen("play");
      startChallenge();
    }
  }

  function completeLevel() {
    clearTimer();
    const level = currentLevel;
    const perfect = levelMistakes === 0;
    const prev = state.levelsComplete[level.id];
    state.levelsComplete[level.id] = {
      bestScore: Math.max(prev?.bestScore || 0, challengeQueue.length),
      perfect: perfect || prev?.perfect || false,
      timesPlayed: (prev?.timesPlayed || 0) + 1,
      lastAt: Date.now(),
    };

    // Unlock next level
    const idx = WORDLAND.levels.findIndex((l) => l.id === level.id);
    if (idx >= 0 && idx < WORDLAND.levels.length - 1) {
      const nextId = WORDLAND.levels[idx + 1].id;
      if (!state.unlockedLevels.includes(nextId)) {
        state.unlockedLevels.push(nextId);
      }
    }

    // Level rewards
    const reward = level.unlockReward || { blocks: 5 };
    // Only grant pet/badge once, but always some blocks on complete
    const completeBonus = reward.blocks || 5;
    state.blocks += completeBonus;
    state.sessionBlocks += completeBonus;
    if (reward.badge) earnBadge(reward.badge);
    if (reward.pet) earnPet(reward.pet);
    if (perfect) earnBadge("perfect_level");

    addHistory("level", `Completed ${level.name}${perfect ? " (perfect!)" : ""}`);
    persist();

    showScreen("levelComplete");
    $("#completeEmoji").textContent = level.emoji;
    $("#completeTitle").textContent =
      idx === WORDLAND.levels.length - 1 ? "Kingdom Restored!" : "Path Unlocked!";
    $("#completeMsg").textContent =
      idx === WORDLAND.levels.length - 1
        ? `${state.playerName}, you defeated the Mischief Mobs and restored Wordland! Replay any path for new word mixes.`
        : `Amazing work, ${state.playerName}! The road to the next realm is open. Replay for more rewards!`;

    const chips = [`<div class="reward-chip">🧱 +${completeBonus} blocks</div>`];
    if (reward.badge) {
      const b = WORDLAND.badges.find((x) => x.id === reward.badge);
      if (b) chips.push(`<div class="reward-chip">${b.emoji} ${b.name}</div>`);
    }
    if (reward.pet) {
      const p = WORDLAND.pets[reward.pet];
      if (p) chips.push(`<div class="reward-chip">${p.emoji} ${p.name}</div>`);
    }
    if (perfect) chips.push(`<div class="reward-chip">💯 Perfect run!</div>`);
    $("#levelRewards").innerHTML = chips.join("");
  }

  // ---------- Build ----------
  function renderBuild() {
    $("#shopBlocks").textContent = state.blocks;
    const placed = $("#placedItems");
    placed.innerHTML = "";
    [...state.placedBuildings, ...state.placedDecor].forEach((item, i) => {
      const el = document.createElement("div");
      el.className = "placed";
      el.textContent = item.emoji;
      el.title = item.name + " (click to remove)";
      el.onclick = () => {
        confirmModal({
          title: "Remove item?",
          body: `Remove ${item.emoji} ${item.name}? You get half the blocks back.`,
          confirmLabel: "Remove",
          onConfirm: () => {
            const isBuilding = state.placedBuildings.includes(item);
            if (isBuilding) {
              state.placedBuildings = state.placedBuildings.filter((x) => x !== item);
            } else {
              state.placedDecor = state.placedDecor.filter((x) => x !== item);
            }
            state.blocks += Math.floor((item.cost || 0) / 2);
            persist();
            renderBuild();
          },
        });
      };
      placed.appendChild(el);
    });
    // Pets wander
    state.pets.forEach((pid) => {
      const pet = WORDLAND.pets[pid];
      if (!pet) return;
      const el = document.createElement("div");
      el.className = "placed";
      el.textContent = pet.emoji;
      el.title = pet.name;
      placed.appendChild(el);
    });

    const shopB = $("#shopBuildings");
    shopB.innerHTML = "";
    WORDLAND.buildings.forEach((b) => {
      const el = document.createElement("div");
      const can = state.blocks >= b.cost;
      el.className = "shop-item" + (can ? "" : " disabled");
      el.innerHTML = `<span class="si-emoji">${b.emoji}</span>${b.name}<div class="si-cost">🧱 ${b.cost}</div>`;
      el.onclick = () => {
        if (state.blocks < b.cost) {
          toast("Need more blocks — go spell!");
          return;
        }
        state.blocks -= b.cost;
        state.placedBuildings.push({ ...b });
        if (state.placedBuildings.length >= 3) earnBadge("builder");
        addHistory("build", `Built ${b.name}`);
        persist();
        renderBuild();
        toast(`${b.emoji} Built ${b.name}!`);
      };
      shopB.appendChild(el);
    });

    const shopD = $("#shopDecor");
    shopD.innerHTML = "";
    WORDLAND.decorations.forEach((d) => {
      const unlocked = state.adjectivesUnlocked.includes(d.requiresAdjective);
      const can = unlocked && state.blocks >= d.cost;
      const el = document.createElement("div");
      el.className = "shop-item" + (can ? "" : " disabled");
      el.innerHTML = `<span class="si-emoji">${d.emoji}</span>${d.name}<div class="si-cost">${
        unlocked ? "🧱 " + d.cost : "🔒 spell “" + d.requiresAdjective + "”"
      }</div>`;
      el.onclick = () => {
        if (!unlocked) {
          toast(`Spell the adjective “${d.requiresAdjective}” to unlock!`);
          return;
        }
        if (state.blocks < d.cost) {
          toast("Need more blocks!");
          return;
        }
        state.blocks -= d.cost;
        state.placedDecor.push({ ...d });
        addHistory("build", `Decorated with ${d.name}`);
        persist();
        renderBuild();
        toast(`${d.emoji} Added ${d.name}!`);
      };
      shopD.appendChild(el);
    });

    const colorRow = $("#colorRow");
    colorRow.innerHTML = "";
    WORDLAND.blockColors.forEach((c) => {
      const owned = state.unlockedColors.includes(c.id);
      const sw = document.createElement("button");
      sw.type = "button";
      sw.className = "color-swatch" + (state.activeColor === c.id ? " active" : "");
      sw.title = owned ? c.label : `${c.label} — 🧱 ${c.cost}`;
      const bgMap = {
        gold: "linear-gradient(135deg,#ffd76a,#f0a830)",
        mint: "linear-gradient(135deg,#7dffb3,#3ecf80)",
        sky: "linear-gradient(135deg,#7ec8ff,#4a9fff)",
        coral: "linear-gradient(135deg,#ff7b9c,#e84d75)",
        lavender: "linear-gradient(135deg,#c9a7ff,#9b6fe0)",
      };
      sw.style.background = bgMap[c.id] || "#fff";
      if (!owned) sw.style.opacity = "0.4";
      sw.onclick = () => {
        if (!owned) {
          if (state.blocks < c.cost) {
            toast("Need more blocks to unlock this color!");
            return;
          }
          state.blocks -= c.cost;
          state.unlockedColors.push(c.id);
          toast(`🎨 Unlocked ${c.label}!`);
        }
        state.activeColor = c.id;
        persist();
        renderBuild();
      };
      colorRow.appendChild(sw);
    });

    const petRow = $("#petRow");
    petRow.innerHTML =
      state.pets.length === 0
        ? '<span class="tiny muted">Complete levels to befriend pets!</span>'
        : state.pets
            .map((pid) => {
              const p = WORDLAND.pets[pid];
              return `<div class="pet-chip" title="${p?.name || pid}">${p?.emoji || "🐾"}</div>`;
            })
            .join("");
  }

  // ---------- Journal ----------
  function renderJournal() {
    // Words
    const words = Object.entries(state.wordsLearned);
    const mastered = words.filter(([, v]) => v.correct > 0);
    const totalWords = WORDLAND.levels.reduce((n, l) => n + l.words.length, 0);
    const uniqueMastered = mastered.length;
    $("#masteryFill").style.width = Math.round((uniqueMastered / totalWords) * 100) + "%";
    $("#masteryText").textContent = `${uniqueMastered} / ${totalWords}`;

    const list = $("#wordList");
    if (words.length === 0) {
      list.innerHTML = '<p class="muted">No words yet — start a quest!</p>';
    } else {
      list.innerHTML = words
        .sort((a, b) => (b[1].lastAt || 0) - (a[1].lastAt || 0))
        .map(([w, v]) => {
          const stars = "★".repeat(v.stars || 0) + "☆".repeat(3 - (v.stars || 0));
          return `<div class="word-chip ${v.correct > 0 ? "mastered" : ""}">
            <span>${w}</span>
            <span class="stars">${stars}</span>
          </div>`;
        })
        .join("");
    }

    // Badges
    const grid = $("#badgeGrid");
    grid.innerHTML = WORDLAND.badges
      .map((b) => {
        const got = state.badges.includes(b.id);
        return `<div class="badge-card ${got ? "" : "locked"}">
          <span class="b-emoji">${b.emoji}</span>
          <div class="b-name">${b.name}</div>
          <div class="b-desc">${b.desc}</div>
        </div>`;
      })
      .join("");

    // Inventory
    const inv = $("#invGrid");
    const invItems = [
      { emoji: "🧱", name: `Blocks × ${state.blocks}`, desc: "Building currency" },
      ...state.pets.map((pid) => ({
        emoji: WORDLAND.pets[pid]?.emoji || "🐾",
        name: WORDLAND.pets[pid]?.name || pid,
        desc: "Loyal pet",
      })),
      ...state.placedBuildings.map((b) => ({ emoji: b.emoji, name: b.name, desc: "Building" })),
      ...state.placedDecor.map((d) => ({ emoji: d.emoji, name: d.name, desc: "Decoration" })),
      ...state.adjectivesUnlocked.map((a) => ({
        emoji: "✨",
        name: a,
        desc: "Adjective unlock",
      })),
    ];
    inv.innerHTML =
      invItems.length === 0
        ? '<p class="muted">Empty inventory — adventure awaits!</p>'
        : invItems
            .map(
              (i) => `<div class="inv-card"><span class="b-emoji">${i.emoji}</span>
            <div class="b-name">${i.name}</div><div class="b-desc">${i.desc}</div></div>`
            )
            .join("");

    // History
    const hist = $("#historyList");
    hist.innerHTML =
      state.history.length === 0
        ? '<p class="muted">No adventures logged yet.</p>'
        : state.history
            .map((h) => {
              const when = new Date(h.at).toLocaleString();
              return `<div class="history-item"><span>${h.message}</span><span class="tiny muted">${when}</span></div>`;
            })
            .join("");
  }

  // ---------- Parent Dashboard ----------
  function renderParent() {
    const words = Object.entries(state.wordsLearned);
    const mastered = words.filter(([, v]) => v.correct > 0).length;
    const totalWords = WORDLAND.levels.reduce((n, l) => n + l.words.length, 0);
    const accuracy =
      state.totalAttempts > 0 ? Math.round((state.totalCorrect / state.totalAttempts) * 100) : 0;

    // Use textContent-safe values for player-supplied name
    const safeName = String(state.playerName || "—").replace(/[<>&"']/g, "");
    $("#dashOverview").innerHTML = `
      <li><span>Hero</span><strong>${safeName}</strong></li>
      <li><span>Words mastered</span><strong>${mastered} / ${totalWords}</strong></li>
      <li><span>Spelling accuracy</span><strong>${accuracy}%</strong></li>
      <li><span>Pronounce uses</span><strong>${state.pronounceCount}</strong></li>
      <li><span>Levels complete</span><strong>${Object.keys(state.levelsComplete).length} / ${WORDLAND.levels.length}</strong></li>
      <li><span>Blocks earned (bank)</span><strong>${state.blocks}</strong></li>
      <li><span>Badges</span><strong>${state.badges.length}</strong></li>
    `;

    // Mastery by type
    const types = { noun: [0, 0], verb: [0, 0], adjective: [0, 0] };
    WORDLAND.levels.forEach((l) =>
      l.words.forEach((w) => {
        types[w.type][1]++;
        if (state.wordsLearned[w.word]?.correct > 0) types[w.type][0]++;
      })
    );
    $("#masteryChart").innerHTML = Object.entries(types)
      .map(([t, [got, tot]]) => {
        const pct = tot ? Math.round((got / tot) * 100) : 0;
        return `<div class="m-row"><span>${t}</span><div class="bar-bg"><div class="bar-fg" style="width:${pct}%"></div></div><span>${pct}%</span></div>`;
      })
      .join("");

    // Levels
    $("#dashLevels").innerHTML = WORDLAND.levels
      .map((l) => {
        const done = state.levelsComplete[l.id];
        const unlocked = state.unlockedLevels.includes(l.id);
        let status = "🔒 Locked";
        if (done) status = done.perfect ? "✅ Perfect" : "✅ Complete";
        else if (unlocked) status = "🔓 In progress";
        return `<div class="level-row"><span>${l.emoji} ${l.name}</span><strong>${status}</strong></div>`;
      })
      .join("");

    // Improvement chart
    drawImproveChart();

    // Recommendations
    const recs = [];
    if (state.pronounceCount < 5) {
      recs.push("Encourage using 🔊 Hear Word — multi-sensory practice boosts retention.");
    }
    if (accuracy < 70 && state.totalAttempts > 5) {
      recs.push("Accuracy is building — replay Forest or Cave for confidence with shorter words.");
    }
    if (accuracy >= 85 && state.totalAttempts > 8) {
      recs.push("Great accuracy! Try a harder unlocked level or timed challenges.");
    }
    const weak = words
      .filter(([, v]) => v.attempts >= 2 && v.correct / v.attempts < 0.5)
      .map(([w]) => w)
      .slice(0, 3);
    if (weak.length) {
      recs.push(`Practice these words again: ${weak.join(", ")}.`);
    }
    const adjLeft = [];
    WORDLAND.levels.forEach((l) =>
      l.words.forEach((w) => {
        if (w.type === "adjective" && !state.adjectivesUnlocked.includes(w.word)) adjLeft.push(w.word);
      })
    );
    if (adjLeft.length) {
      recs.push(`Adjective unlocks remaining for décor: ${adjLeft.slice(0, 4).join(", ")}.`);
    }
    if (!recs.length) recs.push("Wonderful progress! Keep short daily sessions (10–15 min).");
    $("#dashRecs").innerHTML = recs.map((r) => `<li>${r}</li>`).join("");
  }

  function drawImproveChart() {
    const canvas = $("#improveChart");
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const log = state.improveLog.slice(-7);
    $("#improveNote").textContent =
      log.length < 2
        ? "Play more sessions to see the improvement graph grow."
        : "Daily spelling accuracy over recent play days.";

    // axes
    ctx.strokeStyle = "rgba(201,167,255,0.3)";
    ctx.beginPath();
    ctx.moveTo(30, 10);
    ctx.lineTo(30, h - 24);
    ctx.lineTo(w - 10, h - 24);
    ctx.stroke();

    if (log.length === 0) return;

    const points = log.map((e) => {
      const acc = e.attempts ? e.correct / e.attempts : 0;
      return acc;
    });
    const stepX = (w - 50) / Math.max(points.length - 1, 1);

    ctx.strokeStyle = "#7dffb3";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    points.forEach((p, i) => {
      const x = 30 + i * stepX;
      const y = h - 24 - p * (h - 40);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    points.forEach((p, i) => {
      const x = 30 + i * stepX;
      const y = h - 24 - p * (h - 40);
      ctx.fillStyle = "#ffd76a";
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,248,231,0.7)";
      ctx.font = "10px Nunito, sans-serif";
      ctx.fillText(log[i].at.slice(5), x - 12, h - 8);
    });
  }

  // ---------- Session end ----------
  function openSessionEnd() {
    clearTimer();
    Speech.stop();
    showScreen("sessionEnd");
    const lines = WORDLAND.sessionEnd;
    $("#endText").textContent = lines.join(" ");
    $("#sessionSummary").innerHTML = `
      <div class="reward-chip">📖 ${state.sessionWords} words this session</div>
      <div class="reward-chip">🧱 +${state.sessionBlocks} blocks earned</div>
      <div class="reward-chip">🏅 ${state.badges.length} badges total</div>
    `;
  }

  // ---------- Wire controls ----------
  function bindUI() {
    $("#btnHome").onclick = () => {
      clearTimer();
      Speech.stop();
      showScreen("map");
      renderMap();
    };

    $("#btnSessionEnd").onclick = () => openSessionEnd();
    $("#btnJournal").onclick = () => {
      showScreen("journal");
      renderJournal();
    };
    $("#btnBuild").onclick = () => {
      showScreen("build");
      renderBuild();
    };
    $("#btnParent").onclick = () => {
      showScreen("parent");
      renderParent();
    };

    $$("[data-back]").forEach((btn) => {
      btn.onclick = () => {
        showScreen("map");
        renderMap();
      };
    });

    // Journal tabs
    $$(".journal-tabs .tab").forEach((tab) => {
      tab.onclick = () => {
        $$(".journal-tabs .tab").forEach((t) => t.classList.remove("active"));
        $$(".tab-pane").forEach((p) => p.classList.remove("active"));
        tab.classList.add("active");
        const pane = document.getElementById(
          "tab" + tab.dataset.tab.charAt(0).toUpperCase() + tab.dataset.tab.slice(1)
        );
        if (pane) pane.classList.add("active");
      };
    });

    $("#btnStartLevel").onclick = () => startLevel(false);
    $("#btnCheck").onclick = () => checkSpelling();
    $("#btnClear").onclick = () => clearSlots();
    $("#btnHint").onclick = () => {
      if (!currentChallenge) return;
      const w = currentChallenge.word;
      // Reveal first empty correct letter as ghost tip
      const spelled = slotLetters.map((s) => (s ? s.letter : null));
      let tip = "";
      for (let i = 0; i < w.length; i++) {
        if (spelled[i] !== w[i]) {
          tip = `Letter ${i + 1} is “${w[i].toUpperCase()}”`;
          break;
        }
      }
      if (!tip) tip = "Looking good — press Check!";
      $("#promptClue").textContent = tip;
      // Small cost
      if (state.blocks > 0) {
        state.blocks = Math.max(0, state.blocks - 0); // free hints for kids
      }
      toast("💡 " + tip);
    };

    $("#btnPronounce").onclick = () => {
      if (!currentChallenge) return;
      state.pronounceCount++;
      if (state.pronounceCount >= 10) earnBadge("listener");
      persist();
      Speech.pronounceWord(currentChallenge.word);
    };

    $("#btnNextChallenge").onclick = () => nextChallenge();
    $("#btnReplayLevel").onclick = () => startLevel(true);
    $("#btnBackToMap").onclick = () => {
      showScreen("map");
      renderMap();
    };

    $("#btnEndSpeak").onclick = () => {
      Speech.narrate(WORDLAND.sessionEnd);
    };
    $("#btnPlayAgain").onclick = () => {
      state.sessionWords = 0;
      state.sessionBlocks = 0;
      sessionActive = true;
      persist();
      showScreen("map");
      renderMap();
    };
    $("#btnEndHome").onclick = () => {
      sessionActive = false;
      showScreen("title");
      setupTitle();
    };

    $("#btnResetProgress").onclick = () => {
      confirmModal({
        title: "Reset all progress?",
        body: "This erases words, badges, buildings, and level unlocks. This cannot be undone.",
        confirmLabel: "Reset everything",
        onConfirm: () => {
          state = Storage.reset();
          persist();
          toast("Progress reset.");
          showScreen("title");
          setupTitle();
        },
      });
    };

    $("#btnExportData").onclick = () => {
      const blob = new Blob([Storage.export(state)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `wordland-${state.playerName || "hero"}-progress.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast("Progress exported!");
    };

    // Keyboard: type letters
    document.addEventListener("keydown", (e) => {
      if (!$("#screenPlay").classList.contains("active")) return;
      if (e.key === "Enter") {
        checkSpelling();
        return;
      }
      if (e.key === "Backspace") {
        // remove last filled slot
        for (let i = slotLetters.length - 1; i >= 0; i--) {
          if (slotLetters[i]) {
            removeFromSlot(i);
            break;
          }
        }
        return;
      }
      const letter = e.key.toLowerCase();
      if (!/^[a-z]$/.test(letter)) return;
      const block = trayBlocks.find((b) => !b.used && b.letter === letter);
      if (block) placeLetter(block.id);
    });

    // End session from map via double-esc or we add soft exit — long-press home already goes map
    // Add end session when leaving via title is enough; optional: click logo
  }

  // ---------- Boot ----------
  function boot() {
    makeStars();
    bindUI();
    setupTitle();
    showScreen("title");
    updateHud();

    // Soft session-end reminder: if they had a session and return later, fine.
    // Expose end adventure from map via keyboard shortcut Ctrl+E
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.key.toLowerCase() === "e" && sessionActive) {
        openSessionEnd();
      }
    });
  }

  boot();

  // Public debug helper
  window.WordlandGame = {
    getState: () => state,
    endSession: openSessionEnd,
    reset: () => {
      state = Storage.reset();
      persist();
      showScreen("title");
      setupTitle();
    },
  };
})();
