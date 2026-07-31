/**
 * Wordland Spelling Adventure — Game Data
 * Five themed levels with nouns, verbs, adjectives + challenge types
 */

const WORDLAND = {
  storageKey: "wordland_save_v1",

  adventureHook: [
    "Once upon a glowing alphabet sky… the Mischief Mobs snuck into Wordland!",
    "They stole the Treasure Words — nouns that name, verbs that move, and adjectives that shine.",
    "Without words, the Whispering Forest went quiet… the Crystal Cave dimmed… and the Sky Castle floated empty.",
    "But YOU are the Spelling Hero! Drag letter blocks, listen carefully, and spell each treasure free.",
    "Restore Wordland — one brave word at a time. The kingdom is counting on you!",
  ],

  sessionEnd: [
    "What a brave spelling adventure!",
    "You freed treasure words, earned shiny rewards, and made Wordland brighter.",
    "Come back soon — new words wait on every path. Heroes never stop learning!",
  ],

  levels: [
    {
      id: "forest",
      name: "Whispering Forest",
      emoji: "🌲",
      theme: "forest",
      difficulty: 1,
      difficultyLabel: "★ Easy",
      wordTypes: "Nouns · Verbs · Adjectives",
      description:
        "Sunlight dances between the trees. Spell nature words and counting words to wake the sleepy forest spirits!",
      unlockReward: { blocks: 5, badge: "forest_explorer" },
      wordsPerPlay: 6,
      words: [
        { word: "tree", type: "noun", emoji: "🌳", clue: "A tall plant with leaves", challenge: "picture" },
        { word: "bird", type: "noun", emoji: "🐦", clue: "It flies and sings", challenge: "picture" },
        { word: "leaf", type: "noun", emoji: "🍃", clue: "It grows on a tree", challenge: "scramble" },
        { word: "frog", type: "noun", emoji: "🐸", clue: "A green jumper by the pond", challenge: "fill" },
        { word: "run", type: "verb", emoji: "🏃", clue: "Move fast with your feet", challenge: "scramble" },
        { word: "jump", type: "verb", emoji: "🦘", clue: "Spring up into the air", challenge: "fill" },
        { word: "walk", type: "verb", emoji: "🚶", clue: "Move with slow steps", challenge: "picture" },
        { word: "sit", type: "verb", emoji: "🪑", clue: "Rest on a chair or log", challenge: "scramble" },
        { word: "green", type: "adjective", emoji: "🟢", clue: "The color of leaves", challenge: "picture" },
        { word: "soft", type: "adjective", emoji: "☁️", clue: "Not hard or rough", challenge: "scramble" },
        { word: "big", type: "adjective", emoji: "🐘", clue: "Very large in size", challenge: "fill" },
        { word: "small", type: "adjective", emoji: "🐭", clue: "Little, not big", challenge: "picture" },
        // Counting words 1–10
        { word: "one", type: "noun", emoji: "1️⃣", clue: "The number 1", challenge: "picture" },
        { word: "two", type: "noun", emoji: "2️⃣", clue: "The number 2", challenge: "scramble" },
        { word: "three", type: "noun", emoji: "3️⃣", clue: "The number 3", challenge: "fill" },
        { word: "four", type: "noun", emoji: "4️⃣", clue: "The number 4", challenge: "picture" },
        { word: "five", type: "noun", emoji: "5️⃣", clue: "The number 5", challenge: "scramble" },
        { word: "six", type: "noun", emoji: "6️⃣", clue: "The number 6", challenge: "timed" },
        { word: "seven", type: "noun", emoji: "7️⃣", clue: "The number 7", challenge: "fill" },
        { word: "eight", type: "noun", emoji: "8️⃣", clue: "The number 8", challenge: "picture" },
        { word: "nine", type: "noun", emoji: "9️⃣", clue: "The number 9", challenge: "scramble" },
        { word: "ten", type: "noun", emoji: "🔟", clue: "The number 10", challenge: "fill" },
      ],
    },
    {
      id: "cave",
      name: "Crystal Cave",
      emoji: "🦇",
      theme: "cave",
      difficulty: 2,
      difficultyLabel: "★★ Medium",
      wordTypes: "Nouns · Verbs · Adjectives",
      description:
        "Sparkly crystals hum with stolen letters. Spell carefully to light the cavern path!",
      unlockReward: { blocks: 8, badge: "cave_delver", pet: "bat" },
      wordsPerPlay: 6,
      words: [
        { word: "rock", type: "noun", emoji: "🪨", clue: "Hard stone under your feet", challenge: "picture" },
        { word: "gem", type: "noun", emoji: "💎", clue: "A shiny precious stone", challenge: "scramble" },
        { word: "cave", type: "noun", emoji: "🕳️", clue: "A hollow place in rock", challenge: "fill" },
        { word: "gold", type: "noun", emoji: "🥇", clue: "A shiny yellow metal", challenge: "picture" },
        { word: "dig", type: "verb", emoji: "⛏️", clue: "Make a hole in the ground", challenge: "fill" },
        { word: "shine", type: "verb", emoji: "✨", clue: "Give off bright light", challenge: "timed" },
        { word: "hide", type: "verb", emoji: "🙈", clue: "Go where no one can see you", challenge: "scramble" },
        { word: "find", type: "verb", emoji: "🔍", clue: "Discover something lost", challenge: "picture" },
        { word: "dark", type: "adjective", emoji: "🌑", clue: "Without much light", challenge: "picture" },
        { word: "shiny", type: "adjective", emoji: "🌟", clue: "Bright and sparkling", challenge: "adjective" },
        { word: "cold", type: "adjective", emoji: "🧊", clue: "Not warm at all", challenge: "scramble" },
        { word: "deep", type: "adjective", emoji: "📉", clue: "Going far down", challenge: "fill" },
      ],
    },
    {
      id: "mountain",
      name: "Echo Mountain",
      emoji: "⛰️",
      theme: "mountain",
      difficulty: 3,
      difficultyLabel: "★★★ Challenging",
      wordTypes: "Nouns · Verbs · Adjectives",
      description:
        "Winds howl across the peaks. Spell strong words to open the mountain gate!",
      unlockReward: { blocks: 10, badge: "mountain_climber", pet: "goat" },
      wordsPerPlay: 6,
      words: [
        { word: "peak", type: "noun", emoji: "🏔️", clue: "The very top of a mountain", challenge: "picture" },
        { word: "path", type: "noun", emoji: "🥾", clue: "A trail you walk on", challenge: "scramble" },
        { word: "hill", type: "noun", emoji: "🌄", clue: "A small mountain", challenge: "fill" },
        { word: "wind", type: "noun", emoji: "💨", clue: "Moving air you can feel", challenge: "picture" },
        { word: "climb", type: "verb", emoji: "🧗", clue: "Go up using hands and feet", challenge: "timed" },
        { word: "echo", type: "verb", emoji: "🔊", clue: "Sound that bounces back", challenge: "fill" },
        { word: "hike", type: "verb", emoji: "🎒", clue: "Walk a long trail", challenge: "scramble" },
        { word: "rest", type: "verb", emoji: "😌", clue: "Stop and take a break", challenge: "picture" },
        { word: "tall", type: "adjective", emoji: "📏", clue: "Very high up", challenge: "picture" },
        { word: "brave", type: "adjective", emoji: "🦁", clue: "Full of courage", challenge: "adjective" },
        { word: "steep", type: "adjective", emoji: "📐", clue: "Sloping up sharply", challenge: "scramble" },
        { word: "high", type: "adjective", emoji: "⬆️", clue: "Far above the ground", challenge: "fill" },
      ],
    },
    {
      id: "sky",
      name: "Sky Castle",
      emoji: "☁️",
      theme: "sky",
      difficulty: 4,
      difficultyLabel: "★★★★ Hard",
      wordTypes: "Nouns · Verbs · Adjectives",
      description:
        "Floating towers need word magic! Spell sky treasures to raise the drawbridge.",
      unlockReward: { blocks: 12, badge: "sky_rider", pet: "dragon" },
      wordsPerPlay: 6,
      words: [
        { word: "cloud", type: "noun", emoji: "☁️", clue: "Fluffy white in the sky", challenge: "picture" },
        { word: "star", type: "noun", emoji: "⭐", clue: "Twinkles at night", challenge: "scramble" },
        { word: "moon", type: "noun", emoji: "🌙", clue: "Shines in the night sky", challenge: "fill" },
        { word: "sun", type: "noun", emoji: "☀️", clue: "The bright star of daytime", challenge: "picture" },
        { word: "float", type: "verb", emoji: "🎈", clue: "Stay up in the air", challenge: "timed" },
        { word: "fly", type: "verb", emoji: "🦋", clue: "Travel through the air", challenge: "fill" },
        { word: "glow", type: "verb", emoji: "🌟", clue: "Shine with soft light", challenge: "scramble" },
        { word: "soar", type: "verb", emoji: "🦅", clue: "Fly high in the sky", challenge: "picture" },
        { word: "bright", type: "adjective", emoji: "☀️", clue: "Full of light", challenge: "picture" },
        { word: "magical", type: "adjective", emoji: "🪄", clue: "Full of wonder and spells", challenge: "adjective" },
        { word: "light", type: "adjective", emoji: "🪶", clue: "Not heavy", challenge: "scramble" },
        { word: "clear", type: "adjective", emoji: "🪟", clue: "Easy to see through", challenge: "fill" },
      ],
    },
    {
      id: "kingdom",
      name: "Wordland Kingdom",
      emoji: "👑",
      theme: "kingdom",
      difficulty: 5,
      difficultyLabel: "★★★★★ Epic",
      wordTypes: "Nouns · Verbs · Adjectives",
      description:
        "The final stand against the Mischief Mobs! Spell royal words to restore the crown.",
      unlockReward: { blocks: 15, badge: "word_champion", pet: "unicorn" },
      wordsPerPlay: 6,
      words: [
        { word: "crown", type: "noun", emoji: "👑", clue: "A king or queen wears this", challenge: "picture" },
        { word: "castle", type: "noun", emoji: "🏰", clue: "A grand royal home", challenge: "scramble" },
        { word: "king", type: "noun", emoji: "🤴", clue: "A royal man who rules", challenge: "fill" },
        { word: "queen", type: "noun", emoji: "👸", clue: "A royal woman who rules", challenge: "picture" },
        { word: "protect", type: "verb", emoji: "🛡️", clue: "Keep safe from harm", challenge: "timed" },
        { word: "cheer", type: "verb", emoji: "📣", clue: "Shout with joy", challenge: "fill" },
        { word: "rule", type: "verb", emoji: "📜", clue: "Lead a kingdom", challenge: "scramble" },
        { word: "help", type: "verb", emoji: "🤝", clue: "Give someone a hand", challenge: "picture" },
        { word: "royal", type: "adjective", emoji: "💜", clue: "Fit for a king or queen", challenge: "picture" },
        { word: "heroic", type: "adjective", emoji: "🦸", clue: "Brave like a true hero", challenge: "adjective" },
        { word: "kind", type: "adjective", emoji: "💛", clue: "Nice and caring", challenge: "scramble" },
        { word: "proud", type: "adjective", emoji: "🦚", clue: "Feeling happy about yourself", challenge: "fill" },
      ],
    },
  ],

  challengeMeta: {
    picture: { label: "🖼️ Picture Prompt", hint: "Look at the picture and spell the word!" },
    scramble: { label: "🔀 Scrambled Letters", hint: "Unscramble the letters to spell the word!" },
    timed: { label: "⏱️ Timed Spelling", hint: "Spell quickly before time runs out!" },
    fill: { label: "📝 Fill-in-the-Blank", hint: "Fill the missing letters!" },
    adjective: { label: "✨ Adjective Unlock", hint: "Spell the describing word to unlock décor!" },
  },

  badges: [
    { id: "first_word", name: "First Treasure", emoji: "🥇", desc: "Spell your first word" },
    { id: "forest_explorer", name: "Forest Explorer", emoji: "🌲", desc: "Complete Whispering Forest" },
    { id: "cave_delver", name: "Cave Delver", emoji: "💎", desc: "Complete Crystal Cave" },
    { id: "mountain_climber", name: "Mountain Climber", emoji: "⛰️", desc: "Complete Echo Mountain" },
    { id: "sky_rider", name: "Sky Rider", emoji: "☁️", desc: "Complete Sky Castle" },
    { id: "word_champion", name: "Word Champion", emoji: "👑", desc: "Restore the Kingdom" },
    { id: "perfect_level", name: "Perfect Path", emoji: "💯", desc: "Finish a level with no mistakes" },
    { id: "speed_speller", name: "Speed Speller", emoji: "⚡", desc: "Win a timed challenge" },
    { id: "pet_collector", name: "Pet Friend", emoji: "🐾", desc: "Collect 2 pets" },
    { id: "builder", name: "Master Builder", emoji: "🏗️", desc: "Place 3 buildings" },
    { id: "listener", name: "Keen Listener", emoji: "👂", desc: "Use Hear Word 10 times" },
    { id: "replay_hero", name: "Replay Hero", emoji: "🔄", desc: "Replay any level" },
  ],

  pets: {
    bat: { emoji: "🦇", name: "Crystal Bat" },
    goat: { emoji: "🐐", name: "Echo Goat" },
    dragon: { emoji: "🐉", name: "Sky Dragon" },
    unicorn: { emoji: "🦄", name: "Royal Unicorn" },
  },

  buildings: [
    { id: "house", emoji: "🏠", name: "Cozy House", cost: 8 },
    { id: "farm", emoji: "🌾", name: "Sunny Farm", cost: 10 },
    { id: "tower", emoji: "🗼", name: "Spell Tower", cost: 12 },
    { id: "castle", emoji: "🏰", name: "Word Castle", cost: 20 },
    { id: "garden", emoji: "🌻", name: "Word Garden", cost: 6 },
  ],

  decorations: [
    { id: "flag", emoji: "🚩", name: "Brave Flag", cost: 3, requiresAdjective: "brave" },
    { id: "lantern", emoji: "🏮", name: "Shiny Lantern", cost: 4, requiresAdjective: "shiny" },
    { id: "rainbow", emoji: "🌈", name: "Bright Rainbow", cost: 5, requiresAdjective: "bright" },
    { id: "fountain", emoji: "⛲", name: "Magical Fountain", cost: 7, requiresAdjective: "magical" },
    { id: "banner", emoji: "🎀", name: "Royal Banner", cost: 6, requiresAdjective: "royal" },
    { id: "statue", emoji: "🗿", name: "Heroic Statue", cost: 8, requiresAdjective: "heroic" },
    { id: "tree_deco", emoji: "🎄", name: "Green Tree", cost: 3, requiresAdjective: "green" },
    { id: "pillow", emoji: "🛋️", name: "Soft Seat", cost: 3, requiresAdjective: "soft" },
  ],

  blockColors: [
    { id: "gold", label: "Sunny Gold", className: "", cost: 0 },
    { id: "mint", label: "Forest Mint", className: "color-mint", cost: 5 },
    { id: "sky", label: "Sky Blue", className: "color-sky", cost: 5 },
    { id: "coral", label: "Coral Pink", className: "color-coral", cost: 5 },
    { id: "lavender", label: "Royal Lavender", className: "color-lavender", cost: 8 },
  ],

  praise: [
    "Spell-tacular!",
    "Word wizard!",
    "Treasure freed!",
    "Brilliant spelling!",
    "The forest cheers!",
    "Mischief Mobs flee!",
    "Glowing letters dance!",
    "Hero status rising!",
  ],

  encouragement: [
    "Almost! Listen again and try once more.",
    "Brave try! Rearrange those letter blocks.",
    "The letters are dancing — catch them!",
    "You've got this, Spelling Hero!",
  ],
};

/** Fisher-Yates shuffle (returns new array) */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Scramble word so it is never identical to original when length > 1 */
function scrambleWord(word) {
  if (word.length <= 1) return word;
  let scrambled = word;
  let tries = 0;
  while (scrambled === word && tries < 20) {
    scrambled = shuffle(word.split("")).join("");
    tries++;
  }
  return scrambled;
}

/** Extra decoy letters for the tray */
function decoyLetters(word, count = 3) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  const used = new Set(word.split(""));
  const pool = alphabet.split("").filter((c) => !used.has(c));
  return shuffle(pool).slice(0, count);
}
