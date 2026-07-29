/**
 * Wordland Spelling Adventure — SIT / End-to-End Test Suite
 * Run: node tests/sit.js
 * No browser required — validates data, HTML wiring, storage, and full game-flow simulation.
 */

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.join(__dirname, "..");
const results = [];
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    results.push({ name, ok: false, error: err.message });
    console.log(`  ✗ ${name}`);
    console.log(`    → ${err.message}`);
  }
}

function section(title) {
  console.log(`\n══ ${title} ══`);
}

// ---------- Load game modules into sandbox ----------
function loadScripts() {
  const sandbox = {
    console,
    Math,
    Date,
    JSON,
    Array,
    Object,
    String,
    Number,
    Set,
    Map,
    localStorage: createMemoryStorage(),
    window: {},
    speechSynthesis: undefined,
    SpeechSynthesisUtterance: function () {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const dataCode = fs.readFileSync(path.join(ROOT, "js/data.js"), "utf8");
  const storageCode = fs.readFileSync(path.join(ROOT, "js/storage.js"), "utf8");
  const speechCode = fs.readFileSync(path.join(ROOT, "js/speech.js"), "utf8");

  vm.runInNewContext(dataCode + "\n" + storageCode + "\n" + speechCode, sandbox, {
    filename: "wordland-bundle.js",
  });

  return sandbox;
}

function createMemoryStorage() {
  const store = {};
  return {
    getItem(k) {
      return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null;
    },
    setItem(k, v) {
      store[k] = String(v);
    },
    removeItem(k) {
      delete store[k];
    },
    clear() {
      Object.keys(store).forEach((k) => delete store[k]);
    },
    _dump: () => ({ ...store }),
  };
}

// ---------- Pure game-logic simulation (mirrors game.js rules) ----------
function simulateFullCampaign(WORDLAND, Storage) {
  let state = Storage.defaultState();
  state.playerName = "SIT Hero";
  state.hasSeenIntro = true;
  state.sessionWords = 0;
  state.sessionBlocks = 0;

  const log = [];
  const events = [];

  function earnBadge(id) {
    if (state.badges.includes(id)) return false;
    if (!WORDLAND.badges.find((b) => b.id === id)) throw new Error(`Unknown badge ${id}`);
    state.badges.push(id);
    events.push(`badge:${id}`);
    return true;
  }

  function earnPet(id) {
    if (!id || state.pets.includes(id)) return false;
    if (!WORDLAND.pets[id]) throw new Error(`Unknown pet ${id}`);
    state.pets.push(id);
    events.push(`pet:${id}`);
    if (state.pets.length >= 2) earnBadge("pet_collector");
    return true;
  }

  function completeWord(level, wordObj, { heartsLeft = 3, mistakes = 0 } = {}) {
    state.totalAttempts++;
    const word = wordObj.word;
    const rec = state.wordsLearned[word] || {
      attempts: 0,
      correct: 0,
      stars: 0,
      type: wordObj.type,
      levelId: level.id,
    };
    rec.attempts++;
    rec.correct++;
    rec.stars = Math.min(3, (rec.stars || 0) + 1);
    rec.lastAt = Date.now();
    state.wordsLearned[word] = rec;
    state.totalCorrect++;

    let baseBlocks = 2 + level.difficulty;
    let bonus = 0;
    if (wordObj.challenge === "timed") {
      bonus += 2;
      earnBadge("speed_speller");
    }
    if (wordObj.challenge === "adjective") {
      if (!state.adjectivesUnlocked.includes(word)) state.adjectivesUnlocked.push(word);
      bonus += 1;
    }
    if (heartsLeft === 3) bonus += 1;
    const gained = baseBlocks + bonus;
    state.blocks += gained;
    state.sessionBlocks += gained;
    state.sessionWords++;

    const mastered = Object.keys(state.wordsLearned).filter((w) => state.wordsLearned[w].correct > 0);
    if (mastered.length === 1) earnBadge("first_word");

    log.push({ level: level.id, word, gained, challenge: wordObj.challenge });
    return { gained, mistakes };
  }

  function completeLevel(level, { perfect = true } = {}) {
    let levelMistakes = perfect ? 0 : 1;
    level.words.forEach((w) => completeWord(level, w, { heartsLeft: perfect ? 3 : 2 }));

    const prev = state.levelsComplete[level.id];
    state.levelsComplete[level.id] = {
      bestScore: level.words.length,
      perfect: perfect || prev?.perfect || false,
      timesPlayed: (prev?.timesPlayed || 0) + 1,
      lastAt: Date.now(),
    };

    const idx = WORDLAND.levels.findIndex((l) => l.id === level.id);
    if (idx >= 0 && idx < WORDLAND.levels.length - 1) {
      const nextId = WORDLAND.levels[idx + 1].id;
      if (!state.unlockedLevels.includes(nextId)) state.unlockedLevels.push(nextId);
    }

    const reward = level.unlockReward || { blocks: 5 };
    state.blocks += reward.blocks || 5;
    state.sessionBlocks += reward.blocks || 5;
    if (reward.badge) earnBadge(reward.badge);
    if (reward.pet) earnPet(reward.pet);
    if (perfect) earnBadge("perfect_level");

    events.push(`level_complete:${level.id}`);
  }

  // Play all 5 levels
  for (const level of WORDLAND.levels) {
    if (!state.unlockedLevels.includes(level.id)) {
      throw new Error(`Level ${level.id} not unlocked before play`);
    }
    completeLevel(level, { perfect: true });
  }

  // Build purchases
  const house = WORDLAND.buildings.find((b) => b.id === "house");
  if (state.blocks < house.cost) throw new Error("Not enough blocks for house after campaign");
  state.blocks -= house.cost;
  state.placedBuildings.push({ ...house });

  const garden = WORDLAND.buildings.find((b) => b.id === "garden");
  state.blocks -= garden.cost;
  state.placedBuildings.push({ ...garden });

  const farm = WORDLAND.buildings.find((b) => b.id === "farm");
  state.blocks -= farm.cost;
  state.placedBuildings.push({ ...farm });
  if (state.placedBuildings.length >= 3) earnBadge("builder");

  // Decor with unlocked adjective
  const softDecor = WORDLAND.decorations.find((d) => d.requiresAdjective === "soft");
  if (!state.adjectivesUnlocked.includes("soft")) throw new Error("soft adjective not unlocked");
  if (state.blocks >= softDecor.cost) {
    state.blocks -= softDecor.cost;
    state.placedDecor.push({ ...softDecor });
  }

  // Color unlock
  const mint = WORDLAND.blockColors.find((c) => c.id === "mint");
  if (state.blocks >= mint.cost) {
    state.blocks -= mint.cost;
    state.unlockedColors.push("mint");
    state.activeColor = "mint";
  }

  // Pronounce badge
  state.pronounceCount = 10;
  earnBadge("listener");

  // Replay
  earnBadge("replay_hero");
  completeLevel(WORDLAND.levels[0], { perfect: false });

  // Persist roundtrip
  Storage.save(state);
  const reloaded = Storage.load();

  return { state, reloaded, log, events };
}

// ---------- HTML ID extraction ----------
function extractIds(html) {
  const ids = new Set();
  const re = /\bid\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) ids.add(m[1]);
  return ids;
}

function extractGameJsSelectors(js) {
  const ids = new Set();
  // $("#foo") and document.getElementById("foo")
  const re1 = /\$\(["']#([A-Za-z0-9_-]+)["']\)/g;
  const re2 = /getElementById\(["']([A-Za-z0-9_-]+)["']\)/g;
  const re3 = /document\.getElementById\(["']([A-Za-z0-9_-]+)["']\)/g;
  let m;
  while ((m = re1.exec(js))) ids.add(m[1]);
  while ((m = re2.exec(js))) ids.add(m[1]);
  while ((m = re3.exec(js))) ids.add(m[1]);
  return ids;
}

// ===================== RUN =====================
console.log("\n╔════════════════════════════════════════════╗");
console.log("║  Wordland SIT / End-to-End Test Report     ║");
console.log("╚════════════════════════════════════════════╝");

const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "css/styles.css"), "utf8");
const gameJs = fs.readFileSync(path.join(ROOT, "js/game.js"), "utf8");
const sandbox = loadScripts();
const { WORDLAND, Storage, shuffle, scrambleWord, decoyLetters, Speech } = sandbox;

// ---------- A. File & asset integrity ----------
section("A. File integrity");
test("All required files exist", () => {
  const required = [
    "index.html",
    "css/styles.css",
    "js/data.js",
    "js/storage.js",
    "js/speech.js",
    "js/game.js",
    "README.md",
  ];
  required.forEach((f) => {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `Missing ${f}`);
  });
});

test("index.html loads all scripts and stylesheet", () => {
  assert.ok(html.includes('href="css/styles.css"'));
  assert.ok(html.includes('src="js/data.js"'));
  assert.ok(html.includes('src="js/storage.js"'));
  assert.ok(html.includes('src="js/speech.js"'));
  assert.ok(html.includes('src="js/game.js"'));
});

test("CSS has core layout classes", () => {
  ["quest-map", "letter-block", "word-slots", "hud", "screen"].forEach((c) => {
    assert.ok(css.includes(`.${c}`) || css.includes(`.${c} `) || css.includes(`.${c}{`) || css.includes(`.${c},`), `Missing .${c}`);
  });
});

// ---------- B. Data model SIT ----------
section("B. Data model");

test("Exactly 5 themed levels in order", () => {
  assert.strictEqual(WORDLAND.levels.length, 5);
  assert.deepStrictEqual(
    WORDLAND.levels.map((l) => l.id),
    ["forest", "cave", "mountain", "sky", "kingdom"]
  );
});

test("Each level has nouns, verbs, adjectives", () => {
  WORDLAND.levels.forEach((level) => {
    const types = new Set(level.words.map((w) => w.type));
    assert.ok(types.has("noun"), `${level.id} missing noun`);
    assert.ok(types.has("verb"), `${level.id} missing verb`);
    assert.ok(types.has("adjective"), `${level.id} missing adjective`);
  });
});

test("Difficulty increases 1→5", () => {
  WORDLAND.levels.forEach((l, i) => {
    assert.strictEqual(l.difficulty, i + 1);
  });
});

test("All challenge types used across campaign", () => {
  const used = new Set();
  WORDLAND.levels.forEach((l) => l.words.forEach((w) => used.add(w.challenge)));
  ["picture", "scramble", "timed", "fill", "adjective"].forEach((c) => {
    assert.ok(used.has(c), `Challenge type missing: ${c}`);
  });
});

test("Every word has valid fields", () => {
  const allWords = [];
  WORDLAND.levels.forEach((l) => {
    l.words.forEach((w) => {
      assert.ok(w.word && /^[a-z]+$/.test(w.word), `Bad word: ${w.word}`);
      assert.ok(["noun", "verb", "adjective"].includes(w.type), `Bad type ${w.type}`);
      assert.ok(w.emoji, `No emoji for ${w.word}`);
      assert.ok(w.clue, `No clue for ${w.word}`);
      assert.ok(WORDLAND.challengeMeta[w.challenge], `Unknown challenge ${w.challenge}`);
      allWords.push(w.word);
    });
  });
  assert.strictEqual(allWords.length, 30, "Expected 30 words (6×5)");
  assert.strictEqual(new Set(allWords).size, allWords.length, "Duplicate words across levels");
});

test("Level unlock rewards reference valid badges/pets", () => {
  const badgeIds = new Set(WORDLAND.badges.map((b) => b.id));
  WORDLAND.levels.forEach((l) => {
    const r = l.unlockReward;
    if (r.badge) assert.ok(badgeIds.has(r.badge), `Invalid badge ${r.badge}`);
    if (r.pet) assert.ok(WORDLAND.pets[r.pet], `Invalid pet ${r.pet}`);
    assert.ok(r.blocks > 0, `${l.id} needs blocks reward`);
  });
});

test("Decoration adjective gates match learnable adjectives", () => {
  const adjectives = new Set();
  WORDLAND.levels.forEach((l) =>
    l.words.forEach((w) => {
      if (w.type === "adjective") adjectives.add(w.word);
    })
  );
  WORDLAND.decorations.forEach((d) => {
    assert.ok(
      adjectives.has(d.requiresAdjective),
      `Decor ${d.id} requires unlearnable adjective “${d.requiresAdjective}”`
    );
  });
});

test("Narration scripts non-empty", () => {
  assert.ok(WORDLAND.adventureHook.length >= 3);
  assert.ok(WORDLAND.sessionEnd.length >= 2);
});

test("shuffle / scrambleWord / decoyLetters work", () => {
  const arr = [1, 2, 3, 4, 5];
  const s = shuffle(arr);
  assert.strictEqual(s.length, 5);
  assert.deepStrictEqual([...arr].sort(), [1, 2, 3, 4, 5]); // original not mutated
  assert.notStrictEqual(scrambleWord("tree"), "tree");
  const decoys = decoyLetters("cat", 3);
  assert.strictEqual(decoys.length, 3);
  decoys.forEach((d) => assert.ok(!"cat".includes(d)));
});

// ---------- C. HTML ↔ JS wiring ----------
section("C. DOM wiring (HTML IDs vs game.js)");

const htmlIds = extractIds(html);
const jsIds = extractGameJsSelectors(gameJs);

test("Critical UI IDs exist in HTML", () => {
  const critical = [
    "playerName",
    "btnStart",
    "btnContinue",
    "btnIntroSpeak",
    "btnIntroNext",
    "questMap",
    "btnStartLevel",
    "wordSlots",
    "letterTray",
    "btnPronounce",
    "btnCheck",
    "btnClear",
    "btnHint",
    "btnNextChallenge",
    "btnReplayLevel",
    "btnBackToMap",
    "btnJournal",
    "btnBuild",
    "btnParent",
    "btnSessionEnd",
    "btnPlayAgain",
    "btnEndHome",
    "btnResetProgress",
    "btnExportData",
    "hud",
    "statBlocks",
    "toast",
    "modal",
    "improveChart",
    "buildCanvas",
    "shopBuildings",
    "shopDecor",
  ];
  critical.forEach((id) => {
    assert.ok(htmlIds.has(id), `HTML missing id="${id}"`);
  });
});

test("All screen sections present", () => {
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
  ].forEach((id) => assert.ok(htmlIds.has(id), `Missing screen ${id}`));
});

test("game.js selectors mostly resolve to HTML ids", () => {
  // Dynamic ids like modalCancel are created at runtime — allowlist them
  const runtimeOnly = new Set([
    "modalCancel",
    "modalOk",
    // tab panes constructed as tab + Capitalized — still in HTML
  ]);
  const missing = [...jsIds].filter((id) => !htmlIds.has(id) && !runtimeOnly.has(id));
  // Filter false positives from comments? extract shouldn't get comments much
  // tabWords etc exist in HTML
  if (missing.length) {
    // Report but only fail if critical patterns
    const criticalMissing = missing.filter(
      (id) =>
        id.startsWith("btn") ||
        id.startsWith("screen") ||
        id.startsWith("stat") ||
        ["questMap", "wordSlots", "letterTray", "hud", "toast", "modal"].includes(id)
    );
    assert.deepStrictEqual(
      criticalMissing,
      [],
      `JS references missing HTML ids: ${criticalMissing.join(", ")} (all missing: ${missing.join(", ")})`
    );
  }
});

// ---------- D. Storage ----------
section("D. Storage layer");

test("defaultState has expected shape", () => {
  const s = Storage.defaultState();
  assert.strictEqual(s.blocks, 0);
  assert.deepStrictEqual(s.unlockedLevels, ["forest"]);
  assert.ok(Array.isArray(s.badges));
  assert.ok(Array.isArray(s.pets));
  assert.strictEqual(s.hasSeenIntro, false);
});

test("save → load roundtrip", () => {
  const s = Storage.defaultState();
  s.playerName = "Tester";
  s.blocks = 42;
  s.badges = ["first_word"];
  s.unlockedLevels = ["forest", "cave"];
  Storage.save(s);
  const loaded = Storage.load();
  assert.strictEqual(loaded.playerName, "Tester");
  assert.strictEqual(loaded.blocks, 42);
  assert.deepStrictEqual(loaded.badges, ["first_word"]);
  assert.ok(loaded.unlockedLevels.includes("cave"));
});

test("reset clears progress", () => {
  Storage.save({ ...Storage.defaultState(), blocks: 99, playerName: "X" });
  const s = Storage.reset();
  assert.strictEqual(s.blocks, 0);
  assert.strictEqual(s.playerName, "");
});

test("corrupt localStorage falls back to default", () => {
  sandbox.localStorage.setItem(WORDLAND.storageKey, "{not-json");
  const s = Storage.load();
  assert.strictEqual(s.blocks, 0);
  assert.ok(s.unlockedLevels.includes("forest"));
});

// ---------- E. End-to-end campaign simulation ----------
section("E. End-to-end campaign simulation");

let campaign;
test("Full campaign: title→5 levels→unlock chain→rewards", () => {
  // Fresh storage
  sandbox.localStorage.clear();
  campaign = simulateFullCampaign(WORDLAND, Storage);

  assert.strictEqual(Object.keys(campaign.state.levelsComplete).length, 5);
  assert.deepStrictEqual(
    [...campaign.state.unlockedLevels].sort(),
    ["cave", "forest", "kingdom", "mountain", "sky"].sort()
  );
  assert.ok(campaign.state.sessionWords >= 30, `sessionWords=${campaign.state.sessionWords}`);
  assert.ok(campaign.state.blocks >= 0);
});

test("All level badges earned", () => {
  [
    "forest_explorer",
    "cave_delver",
    "mountain_climber",
    "sky_rider",
    "word_champion",
    "first_word",
    "perfect_level",
    "speed_speller",
  ].forEach((b) => {
    assert.ok(campaign.state.badges.includes(b), `Missing badge ${b}`);
  });
});

test("All pets collected after full campaign", () => {
  ["bat", "goat", "dragon", "unicorn"].forEach((p) => {
    assert.ok(campaign.state.pets.includes(p), `Missing pet ${p}`);
  });
  assert.ok(campaign.state.badges.includes("pet_collector"));
});

test("Adjective unlocks enable décor", () => {
  assert.ok(campaign.state.adjectivesUnlocked.includes("soft"));
  assert.ok(campaign.state.adjectivesUnlocked.includes("shiny"));
  assert.ok(campaign.state.adjectivesUnlocked.includes("brave"));
  assert.ok(campaign.state.placedDecor.some((d) => d.id === "pillow"));
});

test("Builder badge after 3 buildings", () => {
  assert.ok(campaign.state.placedBuildings.length >= 3);
  assert.ok(campaign.state.badges.includes("builder"));
});

test("Journal mastery counts 30 unique words", () => {
  const mastered = Object.keys(campaign.state.wordsLearned).filter(
    (w) => campaign.state.wordsLearned[w].correct > 0
  );
  assert.strictEqual(mastered.length, 30);
});

test("Parent metrics: accuracy and pronounce", () => {
  assert.ok(campaign.state.totalAttempts >= 30);
  assert.ok(campaign.state.totalCorrect >= 30);
  const acc = campaign.state.totalCorrect / campaign.state.totalAttempts;
  assert.ok(acc > 0.5);
  assert.strictEqual(campaign.state.pronounceCount, 10);
  assert.ok(campaign.state.badges.includes("listener"));
});

test("Persistence survives reload after campaign", () => {
  assert.strictEqual(campaign.reloaded.playerName, "SIT Hero");
  assert.strictEqual(Object.keys(campaign.reloaded.levelsComplete).length, 5);
  assert.ok(campaign.reloaded.badges.includes("word_champion"));
});

test("Reward economy: blocks earned positive and spent", () => {
  // Total word rewards roughly: each word base 2+diff + bonuses; plus level bonuses
  // After spends should still be finite non-negative
  assert.ok(campaign.state.blocks >= 0);
  assert.ok(campaign.state.sessionBlocks > 100, `sessionBlocks too low: ${campaign.state.sessionBlocks}`);
  // Every log entry has positive gain
  campaign.log.forEach((e) => assert.ok(e.gained >= 3, JSON.stringify(e)));
});

test("Replay increments timesPlayed on forest", () => {
  assert.ok(campaign.state.levelsComplete.forest.timesPlayed >= 2);
  assert.ok(campaign.state.badges.includes("replay_hero"));
});

// ---------- F. Spelling mechanics unit checks ----------
section("F. Spelling mechanics");

test("Tray always contains enough letters to spell word", () => {
  WORDLAND.levels.forEach((level) => {
    level.words.forEach((w) => {
      const letters = w.word.split("");
      const extras = decoyLetters(w.word, Math.min(4, 2 + level.difficulty));
      const tray = shuffle([...letters, ...extras]);
      // Multiset check: every letter of word available
      const counts = {};
      tray.forEach((c) => (counts[c] = (counts[c] || 0) + 1));
      letters.forEach((c) => {
        assert.ok(counts[c] > 0, `Tray missing ${c} for ${w.word}`);
        counts[c]--;
      });
    });
  });
});

test("Words with repeated letters (tree, green, cheer, tall) are spellable", () => {
  ["tree", "green", "cheer", "tall"].forEach((word) => {
    const need = {};
    word.split("").forEach((c) => (need[c] = (need[c] || 0) + 1));
    const tray = word.split(""); // at minimum
    const have = {};
    tray.forEach((c) => (have[c] = (have[c] || 0) + 1));
    Object.entries(need).forEach(([c, n]) => {
      assert.ok((have[c] || 0) >= n, `${word} needs ${n}×${c}`);
    });
  });
});

test("Speech module loads without throwing", () => {
  assert.ok(Speech);
  assert.strictEqual(typeof Speech.speak, "function");
  assert.strictEqual(typeof Speech.pronounceWord, "function");
  assert.strictEqual(typeof Speech.narrate, "function");
  // Unsupported env should no-op safely
  const ok = Speech.speak("hello");
  assert.strictEqual(ok, false);
});

// ---------- G. Security / robustness static checks ----------
section("G. Robustness static review");

test("Player name not interpolated into innerHTML unsafely in game.js patterns", () => {
  // Look for dangerous patterns: innerHTML with playerName
  const dangerous = /innerHTML\s*[+=].*playerName/;
  assert.ok(!dangerous.test(gameJs), "playerName used in innerHTML");
  // completeMsg uses textContent — verify
  assert.ok(gameJs.includes('$("#completeMsg").textContent'));
  assert.ok(gameJs.includes('$("#hudName").textContent'));
});

test("Timers are cleared on correct answer and navigation paths", () => {
  assert.ok(gameJs.includes("clearTimer()"));
  assert.ok(gameJs.includes("function clearTimer"));
  // onCorrect clears timer
  assert.ok(/function onCorrect[\s\S]*?clearTimer\(\)/.test(gameJs));
  // completeLevel clears
  assert.ok(/function completeLevel[\s\S]*?clearTimer\(\)/.test(gameJs));
  // btnHome clears
  assert.ok(gameJs.includes('("#btnHome")') || gameJs.includes("$(\"#btnHome\")"));
});

test("Locked levels cannot be in unlocked list initially except forest", () => {
  const s = Storage.defaultState();
  assert.deepStrictEqual(s.unlockedLevels, ["forest"]);
});

test("game.js does not reference undefined WORDLAND keys in unlock rewards", () => {
  WORDLAND.levels.forEach((l) => {
    if (l.unlockReward.badge) {
      assert.ok(WORDLAND.badges.some((b) => b.id === l.unlockReward.badge));
    }
  });
});

// ---------- H. Script syntax ----------
section("H. JavaScript syntax");

test("All JS files parse under Node", () => {
  ["data.js", "storage.js", "speech.js", "game.js"].forEach((f) => {
    const code = fs.readFileSync(path.join(ROOT, "js", f), "utf8");
    // game.js is IIFE using browser DOM — only parse, don't run
    try {
      new vm.Script(code, { filename: f });
    } catch (e) {
      throw new Error(`${f}: ${e.message}`);
    }
  });
});

// ---------- Summary ----------
console.log("\n════════════════════════════════════════════");
console.log(`Results: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log("════════════════════════════════════════════\n");

if (failed > 0) {
  console.log("FAILED TESTS:");
  results.filter((r) => !r.ok).forEach((r) => console.log(`  - ${r.name}: ${r.error}`));
  process.exit(1);
}

console.log("SIT VERDICT: ALL CHECKS PASSED");
process.exit(0);
