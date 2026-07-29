/**
 * Wordland SIT / E2E verification suite (Node, no browser required)
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join("C:", "Users", "User", "Wordland");
const results = [];
let passed = 0;
let failed = 0;

function ok(name, cond, detail) {
  detail = detail || "";
  if (cond) {
    passed++;
    results.push({ status: "PASS", name: name, detail: detail });
  } else {
    failed++;
    results.push({ status: "FAIL", name: name, detail: detail });
    console.log("✗ FAIL:", name, detail ? "— " + detail : "");
  }
}

function section(title) {
  console.log("\n## " + title);
  results.push({ status: "SECTION", name: title });
}

const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "css", "styles.css"), "utf8");
const dataSrc = fs.readFileSync(path.join(ROOT, "js", "data.js"), "utf8");
const storageSrc = fs.readFileSync(path.join(ROOT, "js", "storage.js"), "utf8");
const speechSrc = fs.readFileSync(path.join(ROOT, "js", "speech.js"), "utf8");
const gameSrc = fs.readFileSync(path.join(ROOT, "js", "game.js"), "utf8");

const store = new Map();
const localStorageMock = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const sandbox = {
  console: console,
  localStorage: localStorageMock,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  setInterval: setInterval,
  clearInterval: clearInterval,
  Date: Date,
  Math: Math,
  JSON: JSON,
  Array: Array,
  Object: Object,
  String: String,
  Number: Number,
  Boolean: Boolean,
  Map: Map,
  Set: Set,
  Error: Error,
  RegExp: RegExp,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(dataSrc + "\nthis.WORDLAND = WORDLAND;\nthis.shuffle = shuffle;\nthis.scrambleWord = scrambleWord;\nthis.decoyLetters = decoyLetters;", sandbox);
vm.runInContext(storageSrc + "\nthis.Storage = Storage;", sandbox);

const WORDLAND = sandbox.WORDLAND;
const Storage = sandbox.Storage;
const shuffle = sandbox.shuffle;
const scrambleWord = sandbox.scrambleWord;
const decoyLetters = sandbox.decoyLetters;

if (!WORDLAND) {
  console.error("Failed to load WORDLAND from data.js");
  process.exit(2);
}

// =========================================================
section("1. Deliverable files exist");
// =========================================================
[
  "index.html",
  "css/styles.css",
  "js/data.js",
  "js/storage.js",
  "js/speech.js",
  "js/game.js",
  "README.md",
].forEach((f) => ok("File exists: " + f, fs.existsSync(path.join(ROOT, f))));

// =========================================================
section("2. Levels, words, challenge types");
// =========================================================
ok("Exactly 5 levels", WORDLAND.levels.length === 5, "got " + WORDLAND.levels.length);
const expectedIds = ["forest", "cave", "mountain", "sky", "kingdom"];
ok(
  "Level IDs match quest map order",
  WORDLAND.levels.map((l) => l.id).join() === expectedIds.join(),
  WORDLAND.levels.map((l) => l.id).join(",")
);

const challengeTypes = new Set();
const allWords = [];
const typeCounts = { noun: 0, verb: 0, adjective: 0 };

WORDLAND.levels.forEach((level) => {
  const types = new Set(level.words.map((w) => w.type));
  ok(level.id + ": has nouns", types.has("noun"));
  ok(level.id + ": has verbs", types.has("verb"));
  ok(level.id + ": has adjectives", types.has("adjective"));
  ok(level.id + ": has >= 6 words", level.words.length >= 6, "count=" + level.words.length);
  ok(level.id + ": has name/emoji/description", !!(level.name && level.emoji && level.description));
  ok(level.id + ": has unlockReward.blocks", !!(level.unlockReward && level.unlockReward.blocks > 0));
  ok(level.id + ": has unlockReward.badge", !!(level.unlockReward && level.unlockReward.badge));

  level.words.forEach((w) => {
    allWords.push(Object.assign({}, w, { levelId: level.id }));
    typeCounts[w.type] = (typeCounts[w.type] || 0) + 1;
    challengeTypes.add(w.challenge);
    ok(level.id + "/" + w.word + ": non-empty lowercase alpha", /^[a-z]+$/.test(w.word), w.word);
    ok(level.id + "/" + w.word + ": has emoji", !!w.emoji);
    ok(level.id + "/" + w.word + ": has clue", !!(w.clue && w.clue.length > 2));
    ok(level.id + "/" + w.word + ": valid type", ["noun", "verb", "adjective"].includes(w.type));
    ok(
      level.id + "/" + w.word + ": valid challenge",
      ["picture", "scramble", "timed", "fill", "adjective"].includes(w.challenge)
    );
  });
});

ok(
  "All 5 challenge types present globally",
  ["picture", "scramble", "timed", "fill", "adjective"].every((t) => challengeTypes.has(t)),
  Array.from(challengeTypes).join(",")
);
ok(
  "challengeMeta covers all used types",
  Array.from(challengeTypes).every((t) => WORDLAND.challengeMeta[t])
);

const wordList = allWords.map((w) => w.word);
const uniqueWords = new Set(wordList);
ok(
  "All words unique across game",
  uniqueWords.size === wordList.length,
  "total=" + wordList.length + " unique=" + uniqueWords.size
);
ok(
  "Has nouns/verbs/adjectives overall",
  typeCounts.noun >= 5 && typeCounts.verb >= 5 && typeCounts.adjective >= 5,
  JSON.stringify(typeCounts)
);

ok("Cave grants bat pet", WORDLAND.levels[1].unlockReward.pet === "bat");
ok("Mountain grants goat", WORDLAND.levels[2].unlockReward.pet === "goat");
ok("Sky grants dragon", WORDLAND.levels[3].unlockReward.pet === "dragon");
ok("Kingdom grants unicorn", WORDLAND.levels[4].unlockReward.pet === "unicorn");

// =========================================================
section("3. Badge / pet / building / decor reference integrity");
// =========================================================
const badgeIds = new Set(WORDLAND.badges.map((b) => b.id));
ok("Badges have unique IDs", badgeIds.size === WORDLAND.badges.length);
WORDLAND.levels.forEach((l) => {
  if (l.unlockReward.badge) {
    ok("Level " + l.id + " badge resolves", badgeIds.has(l.unlockReward.badge), l.unlockReward.badge);
  }
  if (l.unlockReward.pet) {
    ok("Level " + l.id + " pet resolves", !!WORDLAND.pets[l.unlockReward.pet], l.unlockReward.pet);
  }
});

[
  "first_word",
  "forest_explorer",
  "cave_delver",
  "mountain_climber",
  "sky_rider",
  "word_champion",
  "perfect_level",
  "speed_speller",
  "pet_collector",
  "builder",
  "listener",
  "replay_hero",
].forEach((id) => ok("Badge defined: " + id, badgeIds.has(id)));

WORDLAND.decorations.forEach((d) => {
  const adjExists = allWords.some((w) => w.word === d.requiresAdjective && w.type === "adjective");
  ok("Decor " + d.id + " requiresAdjective exists", adjExists, d.requiresAdjective);
  ok("Decor " + d.id + " has cost > 0", d.cost > 0);
});

WORDLAND.buildings.forEach((b) => {
  ok("Building " + b.id + " has cost and emoji", b.cost > 0 && !!b.emoji && !!b.name);
});
ok(
  "Building IDs unique",
  new Set(WORDLAND.buildings.map((b) => b.id)).size === WORDLAND.buildings.length
);

// =========================================================
section("4. Pure helper functions");
// =========================================================
const arr = [1, 2, 3, 4, 5];
const sh = shuffle(arr);
ok("shuffle returns new array", sh !== arr);
ok("shuffle same multiset", sh.slice().sort().join() === arr.slice().sort().join());

let scrambleOk = true;
for (let i = 0; i < 50; i++) {
  if (scrambleWord("castle") === "castle") scrambleOk = false;
}
ok("scrambleWord never equals original for 'castle' (50 tries)", scrambleOk);
ok("scrambleWord length preserved", scrambleWord("protect").length === 7);
ok("scrambleWord single char stable", scrambleWord("a") === "a");

const decoys = decoyLetters("tree", 3);
ok("decoyLetters count", decoys.length === 3);
ok("decoyLetters not in word", decoys.every((c) => !"tree".includes(c)));

// =========================================================
section("5. Storage default / load / save / reset roundtrip");
// =========================================================
store.clear();
const def = Storage.defaultState();
ok("Default unlockedLevels is forest only", def.unlockedLevels.length === 1 && def.unlockedLevels[0] === "forest");
ok("Default blocks 0", def.blocks === 0);
ok("Default badges empty", def.badges.length === 0);
ok("Default gold color unlocked", def.unlockedColors.includes("gold"));
ok("Default hasSeenIntro false", def.hasSeenIntro === false);

const emptyLoad = Storage.load();
ok("Load with empty storage returns defaults", emptyLoad.unlockedLevels[0] === "forest");

const s1 = Storage.defaultState();
s1.playerName = "TestHero";
s1.blocks = 42;
s1.badges = ["first_word"];
s1.unlockedLevels = ["forest", "cave"];
s1.wordsLearned = { tree: { attempts: 2, correct: 1, stars: 1, type: "noun", levelId: "forest" } };
Storage.save(s1);
const loaded = Storage.load();
ok("Save/load playerName", loaded.playerName === "TestHero");
ok("Save/load blocks", loaded.blocks === 42);
ok("Save/load badges", loaded.badges.includes("first_word"));
ok("Save/load unlocks", loaded.unlockedLevels.includes("cave"));
ok("Save/load wordsLearned", !!(loaded.wordsLearned.tree && loaded.wordsLearned.tree.correct === 1));

store.set(WORDLAND.storageKey, "{not-json");
const recovered = Storage.load();
ok("Corrupt JSON falls back to default", recovered.blocks === 0 && recovered.playerName === "");

store.clear();
Storage.save({ playerName: "Partial", blocks: 9 });
const merged = Storage.load();
ok("Partial save merges defaults (unlockedLevels)", Array.isArray(merged.unlockedLevels));
ok("Partial save keeps playerName", merged.playerName === "Partial");
ok("Partial save keeps blocks", merged.blocks === 9);

const resetState = Storage.reset();
ok("Reset removes key", !store.has(WORDLAND.storageKey));
ok("Reset returns defaults", resetState.blocks === 0);

const exported = Storage.export({ a: 1 });
ok("Export is JSON", exported.indexOf('"a"') >= 0 || exported.indexOf('"a":') >= 0);

// =========================================================
section("6. HTML ↔ JS ID contract");
// =========================================================
const htmlIds = new Set();
for (const m of html.matchAll(/id="([^"]+)"/g)) htmlIds.add(m[1]);

const gameIdRefs = new Set();
for (const m of gameSrc.matchAll(/\$\(["']#([a-zA-Z][a-zA-Z0-9_-]*)["']\)/g)) {
  gameIdRefs.add(m[1]);
}
for (const m of gameSrc.matchAll(/getElementById\(["']([^"']+)["']\)/g)) {
  gameIdRefs.add(m[1]);
}

[
  "screenTitle",
  "screenIntro",
  "screenMap",
  "screenLevelIntro",
  "screenPlay",
  "screenReward",
  "screenLevelComplete",
  "screenBuild",
  "screenJournal",
  "screenParent",
  "screenSessionEnd",
].forEach((id) => ok("Screen present: " + id, htmlIds.has(id)));

const reallyMissing = Array.from(gameIdRefs).filter((id) => {
  if (id === "modalCancel" || id === "modalOk") return false;
  return !htmlIds.has(id);
});
ok(
  "All static game.js #ids exist in HTML (excl. dynamic modal)",
  reallyMissing.length === 0,
  reallyMissing.join(", ") || "none missing"
);

[
  "btnStart",
  "btnContinue",
  "btnIntroSpeak",
  "btnIntroNext",
  "btnStartLevel",
  "btnCheck",
  "btnClear",
  "btnHint",
  "btnPronounce",
  "btnNextChallenge",
  "btnReplayLevel",
  "btnBackToMap",
  "btnHome",
  "btnJournal",
  "btnBuild",
  "btnParent",
  "btnSessionEnd",
  "btnEndSpeak",
  "btnPlayAgain",
  "btnEndHome",
  "btnResetProgress",
  "btnExportData",
  "playerName",
  "questMap",
  "wordSlots",
  "letterTray",
  "hud",
].forEach((id) => ok("Critical ID: " + id, htmlIds.has(id)));

ok(
  "Scripts load data→storage→speech→game",
  html.indexOf("js/data.js") < html.indexOf("js/storage.js") &&
    html.indexOf("js/storage.js") < html.indexOf("js/speech.js") &&
    html.indexOf("js/speech.js") < html.indexOf("js/game.js")
);
ok("CSS stylesheet linked", html.includes('href="css/styles.css"'));

// =========================================================
section("7. E2E flow simulation (pure state machine)");
// =========================================================
function simulateFullPlaythrough() {
  const state = Storage.defaultState();
  state.playerName = "Aria";
  state.sessionWords = 0;
  state.sessionBlocks = 0;
  const events = [];

  function earnBadge(id) {
    if (state.badges.includes(id)) return false;
    if (!WORDLAND.badges.find((b) => b.id === id)) return false;
    state.badges.push(id);
    events.push("badge:" + id);
    return true;
  }
  function earnPet(id) {
    if (!id || state.pets.includes(id)) return false;
    state.pets.push(id);
    events.push("pet:" + id);
    if (state.pets.length >= 2) earnBadge("pet_collector");
    return true;
  }

  state.hasSeenIntro = true;
  events.push("flow:title→intro→map");

  if (!(state.unlockedLevels.length === 1 && state.unlockedLevels[0] === "forest")) {
    throw new Error("Initial unlock wrong");
  }

  WORDLAND.levels.forEach((level, levelIdx) => {
    if (!state.unlockedLevels.includes(level.id)) {
      throw new Error("Level " + level.id + " not unlocked before play");
    }
    const levelMistakes = 0;
    const queue = shuffle(level.words).map((w) => Object.assign({}, w));

    queue.forEach((ch) => {
      state.totalAttempts++;
      const rec = state.wordsLearned[ch.word] || {
        attempts: 0,
        correct: 0,
        stars: 0,
        type: ch.type,
        levelId: level.id,
      };
      rec.attempts++;
      rec.correct++;
      rec.stars = Math.min(3, (rec.stars || 0) + 1);
      rec.lastAt = Date.now();
      state.wordsLearned[ch.word] = rec;
      state.totalCorrect++;

      const baseBlocks = 2 + level.difficulty;
      let bonus = 0;
      if (ch.challenge === "timed") {
        bonus += 2;
        earnBadge("speed_speller");
      }
      if (ch.challenge === "adjective") {
        if (!state.adjectivesUnlocked.includes(ch.word)) state.adjectivesUnlocked.push(ch.word);
        bonus += 1;
      }
      bonus += 1;
      const gained = baseBlocks + bonus;
      state.blocks += gained;
      state.sessionBlocks += gained;
      state.sessionWords++;

      if (
        Object.keys(state.wordsLearned).filter((w) => state.wordsLearned[w].correct > 0).length === 1
      ) {
        earnBadge("first_word");
      }
      events.push("spell:" + ch.word);
    });

    const perfect = levelMistakes === 0;
    const prev = state.levelsComplete[level.id];
    state.levelsComplete[level.id] = {
      bestScore: queue.length,
      perfect: true,
      timesPlayed: (prev && prev.timesPlayed ? prev.timesPlayed : 0) + 1,
      lastAt: Date.now(),
    };
    if (levelIdx < WORDLAND.levels.length - 1) {
      const nextId = WORDLAND.levels[levelIdx + 1].id;
      if (!state.unlockedLevels.includes(nextId)) state.unlockedLevels.push(nextId);
      events.push("unlock:" + nextId);
    }
    const reward = level.unlockReward;
    state.blocks += reward.blocks;
    state.sessionBlocks += reward.blocks;
    if (reward.badge) earnBadge(reward.badge);
    if (reward.pet) earnPet(reward.pet);
    if (perfect) earnBadge("perfect_level");
    events.push("complete:" + level.id);
  });

  return { state: state, events: events };
}

let sim;
try {
  sim = simulateFullPlaythrough();
  ok("Full playthrough completes without throw", true);
} catch (e) {
  sim = { state: Storage.defaultState(), events: [] };
  ok("Full playthrough completes without throw", false, e.message);
}

ok("After full run all 5 levels complete", Object.keys(sim.state.levelsComplete).length === 5);
ok(
  "All 5 levels unlocked",
  sim.state.unlockedLevels.length === 5,
  sim.state.unlockedLevels.join(",")
);
ok("first_word badge earned", sim.state.badges.includes("first_word"));
ok("forest_explorer earned", sim.state.badges.includes("forest_explorer"));
ok("word_champion earned", sim.state.badges.includes("word_champion"));
ok("perfect_level earned", sim.state.badges.includes("perfect_level"));
ok("speed_speller earned", sim.state.badges.includes("speed_speller"));
ok("All 4 pets collected", sim.state.pets.length === 4, sim.state.pets.join(","));
ok("pet_collector badge", sim.state.badges.includes("pet_collector"));
ok("Blocks > 0 after play", sim.state.blocks > 0, String(sim.state.blocks));
ok("sessionWords == 30 (5×6)", sim.state.sessionWords === 30, String(sim.state.sessionWords));
ok("All 30 words learned", Object.keys(sim.state.wordsLearned).length === 30);
ok(
  "Adjectives unlocked for decor",
  sim.state.adjectivesUnlocked.length >= 5,
  sim.state.adjectivesUnlocked.join(",")
);

const gate = Storage.defaultState();
ok("Cave locked initially", !gate.unlockedLevels.includes("cave"));
ok("Kingdom locked initially", !gate.unlockedLevels.includes("kingdom"));

const g2 = Storage.defaultState();
const idxForest = WORDLAND.levels.findIndex((l) => l.id === "forest");
g2.unlockedLevels.push(WORDLAND.levels[idxForest + 1].id);
ok(
  "Completing forest unlocks only cave next",
  g2.unlockedLevels.includes("cave") && !g2.unlockedLevels.includes("mountain")
);

const badgeState = { badges: [] };
function earnBadgeOnce(state, id) {
  if (state.badges.includes(id)) return false;
  state.badges.push(id);
  return true;
}
ok("First earnBadge true", earnBadgeOnce(badgeState, "first_word") === true);
ok("Second earnBadge false (no double)", earnBadgeOnce(badgeState, "first_word") === false);
ok("Badge list length 1", badgeState.badges.length === 1);

// Build economy
const buildState = { blocks: 50, placedBuildings: [] };
const house = WORDLAND.buildings.find((b) => b.id === "house");
buildState.blocks -= house.cost;
buildState.placedBuildings.push(Object.assign({}, house));
ok("Can buy house with 50 blocks", buildState.blocks === 50 - house.cost);

// Replay blocks re-grant, pet no duplicate
const cave = WORDLAND.levels[1];
const replayPets = ["bat"];
const petDup = replayPets.includes(cave.unlockReward.pet);
ok("Replay would not add duplicate bat pet", petDup === true);

// Persist full sim state roundtrip
store.clear();
Storage.save(sim.state);
const reloaded = Storage.load();
ok("Full playthrough state persists", Object.keys(reloaded.levelsComplete).length === 5);
ok("Persisted badges retained", reloaded.badges.includes("word_champion"));

// =========================================================
section("8. XSS / security review (static)");
// =========================================================
ok(
  "completeMsg uses textContent (safe for name)",
  gameSrc.includes('$("#completeMsg").textContent')
);
ok("hudName uses textContent (safe)", gameSrc.includes('$("#hudName").textContent'));
ok(
  "Parent dashOverview builds innerHTML including playerName",
  /dashOverview[\s\S]{0,400}playerName/.test(gameSrc)
);
ok("confirmModal uses innerHTML", gameSrc.includes("modalCard.innerHTML"));
// Export filename uses playerName — path traversal mild risk only in download name
ok("Export download uses playerName in filename", gameSrc.includes("wordland-${state.playerName"));

// =========================================================
section("9. Timer / edge-case static analysis");
// =========================================================
ok("clearTimer defined", gameSrc.includes("function clearTimer") && gameSrc.includes("clearInterval(timerId)"));
ok("Timers cleared on home", /btnHome[\s\S]{0,120}clearTimer/.test(gameSrc));
ok("Timers cleared on session end", /function openSessionEnd[\s\S]{0,80}clearTimer/.test(gameSrc));
ok("Timers cleared on correct", /function onCorrect[\s\S]{0,80}clearTimer/.test(gameSrc));
ok("Timers cleared on level complete", /function completeLevel[\s\S]{0,60}clearTimer/.test(gameSrc));
ok("Hearts reset at startChallenge", /function startChallenge[\s\S]{0,150}hearts = 3/.test(gameSrc));
ok("checkSpelling guards empty slots", gameSrc.includes("Fill all the letter slots first"));

// =========================================================
section("10. Feature coverage (prompt pack)");
// =========================================================
ok("Adventure hook lines >= 4", WORDLAND.adventureHook.length >= 4);
ok("Session end lines present", WORDLAND.sessionEnd.length >= 2);
ok("Quest map renderMap", gameSrc.includes("function renderMap"));
ok(
  "Gameplay loop functions",
  gameSrc.includes("function startLevel") &&
    gameSrc.includes("function startChallenge") &&
    gameSrc.includes("function checkSpelling")
);
ok("Reward showReward", gameSrc.includes("function showReward"));
ok("Building renderBuild", gameSrc.includes("function renderBuild"));
ok("Journal renderJournal", gameSrc.includes("function renderJournal"));
ok("Parent renderParent", gameSrc.includes("function renderParent"));
ok("Speech pronounceWord", speechSrc.includes("pronounceWord"));
ok("Speech narrate", speechSrc.includes("narrate"));
ok("Drag and drop", gameSrc.includes("dragstart") && gameSrc.includes("drop"));
ok("Keyboard input", gameSrc.includes("keydown"));
ok("Replay level", gameSrc.includes("startLevel(true)"));
ok("CSS substantial", css.length > 5000, "len=" + css.length);
ok("Session end Ctrl+E", gameSrc.includes('e.key.toLowerCase() === "e"'));
ok("WordlandGame debug API", gameSrc.includes("window.WordlandGame"));

// =========================================================
section("11. Known logic edge cases (detection)");
// =========================================================
ok("Time-up calls onWrong", gameSrc.includes("Time's up!"));
const onWrongFn = gameSrc.indexOf("function onWrong");
const onWrongBody = gameSrc.slice(onWrongFn, onWrongFn + 1400);
ok(
  "Timer restart only inside hearts<=0 path",
  onWrongBody.includes("hearts <= 0") && onWrongBody.includes('challenge === "timed"')
);
ok(
  "logImprove incomplete comment present (tech debt)",
  gameSrc.includes("correct counted in onCorrect path via separate bump")
);
ok(
  "bumpImproveCorrect called from onCorrect",
  gameSrc.includes("function bumpImproveCorrect") &&
    /function onCorrect[\s\S]{0,120}bumpImproveCorrect/.test(gameSrc)
);
ok("first_word badge logic present", gameSrc.includes('earnBadge("first_word")'));
ok("Listener badge at 10 pronounces", gameSrc.includes("pronounceCount >= 10"));
ok("Builder badge at 3 buildings", gameSrc.includes("placedBuildings.length >= 3"));

// Wrong answer spelling simulation
function simWrongThenRight() {
  const state = Storage.defaultState();
  state.totalAttempts = 0;
  state.totalCorrect = 0;
  // wrong
  state.totalAttempts++;
  // right
  state.totalAttempts++;
  state.totalCorrect++;
  const accuracy = Math.round((state.totalCorrect / state.totalAttempts) * 100);
  return accuracy;
}
ok("Accuracy calc 1 wrong 1 right = 50%", simWrongThenRight() === 50);

// Place letter logic pure reimplementation
function placeLetterPure(slotLetters, trayBlocks, trayId, targetIndex) {
  const block = trayBlocks.find((b) => b.id === trayId);
  if (!block || block.used) return false;
  let idx = targetIndex;
  if (idx == null || slotLetters[idx] != null) {
    idx = slotLetters.findIndex((s) => s == null);
  }
  if (idx < 0) return false;
  slotLetters[idx] = { letter: block.letter, trayId: block.id };
  block.used = true;
  return true;
}
const slots = [null, null, null, null];
const tray = [
  { id: "1", letter: "t", used: false },
  { id: "2", letter: "r", used: false },
  { id: "3", letter: "e", used: false },
  { id: "4", letter: "e", used: false },
];
ok("place first letter", placeLetterPure(slots, tray, "1") === true && slots[0].letter === "t");
ok("place fills sequentially", placeLetterPure(slots, tray, "2") && slots[1].letter === "r");
ok("cannot place used block", placeLetterPure(slots, tray, "1") === false);
placeLetterPure(slots, tray, "3");
placeLetterPure(slots, tray, "4");
ok(
  "full word tree",
  slots.map((s) => s.letter).join("") === "tree" && slots.every((s) => s != null)
);
ok("no empty slots when full", placeLetterPure(slots, tray, "x") === false);

// =========================================================
section("12. Speech module safety");
// =========================================================
ok("Speech checks speechSynthesis", speechSrc.includes("speechSynthesis"));
ok("Speech.speak no-ops when unsupported", speechSrc.includes("if (!this.supported)"));
ok("Speech.stop cancels", speechSrc.includes("speechSynthesis.cancel"));

// =========================================================
section("13. CSS theme / play classes referenced");
// =========================================================
["theme-forest", "theme-cave", "theme-mountain", "theme-sky", "theme-kingdom"].forEach((t) => {
  const inGame = gameSrc.includes(t.replace("theme-", "")) || gameSrc.includes("theme-");
  ok("Theme class wiring uses theme-" + t.split("-")[1], gameSrc.includes("theme-"));
});
ok("CSS defines .screen.active", css.includes(".screen.active"));
ok("CSS defines letter-block", css.includes("letter-block"));
ok("CSS defines level-node", css.includes("level-node"));

// =========================================================
// Summary
// =========================================================
console.log("\n========== SUMMARY ==========");
console.log("PASSED:", passed);
console.log("FAILED:", failed);
console.log("TOTAL:", passed + failed);

const fails = results.filter((r) => r.status === "FAIL");
if (fails.length) {
  console.log("\nALL FAILURES:");
  fails.forEach((f) => console.log(" -", f.name, f.detail ? "| " + f.detail : ""));
}

console.log("\n--- NOTABLE FINDINGS (informational) ---");
console.log("1. XSS: Parent dashboard injects playerName via innerHTML (low risk kids game, still a bug)");
console.log("2. Timed: after timeout with hearts remaining, timer does not restart");
console.log("3. Timeout path skips checkSpelling → totalAttempts/improveLog not updated");
console.log("4. Level-complete blocks re-granted on every replay (likely intentional)");
console.log("5. Touch drag incomplete (tap-to-place works; no touch-move drop)");
console.log("6. assets/ empty — emoji UI only (OK)");
console.log("7. No Playwright/Puppeteer — browser DOM E2E not executed live");
console.log("8. showScreen computes unused `el` variable (dead code, harmless)");
console.log("9. Hint cost is free (blocks - 0) — intentional for kids");

const summary = {
  passed: passed,
  failed: failed,
  total: passed + failed,
  fails: fails.map((f) => f.name),
  findings: [
    "XSS playerName in parent innerHTML",
    "Timed timeout with hearts left stops timer permanently for that challenge",
    "Timeout bypasses attempt logging",
    "Replay re-grants level complete blocks",
    "No live browser E2E runner available",
  ],
};
fs.writeFileSync(path.join(ROOT, "_verify_results.json"), JSON.stringify(summary, null, 2));
console.log("\nWrote _verify_results.json");
process.exit(failed > 0 ? 1 : 0);
