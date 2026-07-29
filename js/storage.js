/**
 * Wordland save / load — localStorage persistence
 */

const Storage = {
  defaultState() {
    return {
      playerName: "",
      blocks: 0,
      pets: [],
      badges: [],
      unlockedColors: ["gold"],
      activeColor: "gold",
      adjectivesUnlocked: [],
      wordsLearned: {}, // word -> { attempts, correct, stars, lastAt, type, levelId }
      levelsComplete: {}, // levelId -> { bestScore, perfect, timesPlayed, lastAt }
      unlockedLevels: ["forest"],
      placedBuildings: [],
      placedDecor: [],
      pronounceCount: 0,
      sessionWords: 0,
      sessionBlocks: 0,
      history: [], // { type, message, at }
      improveLog: [], // { at, correct, attempts } daily-ish snapshots
      totalCorrect: 0,
      totalAttempts: 0,
      hasSeenIntro: false,
      createdAt: Date.now(),
    };
  },

  load() {
    try {
      const raw = localStorage.getItem(WORDLAND.storageKey);
      if (!raw) return this.defaultState();
      const parsed = JSON.parse(raw);
      return { ...this.defaultState(), ...parsed };
    } catch {
      return this.defaultState();
    }
  },

  save(state) {
    try {
      localStorage.setItem(WORDLAND.storageKey, JSON.stringify(state));
    } catch (e) {
      console.warn("Could not save progress", e);
    }
  },

  reset() {
    localStorage.removeItem(WORDLAND.storageKey);
    return this.defaultState();
  },

  export(state) {
    return JSON.stringify(state, null, 2);
  },
};
