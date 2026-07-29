# Wordland Spelling Adventure

A magical kids’ spelling game: **spell words → free treasures → restore Wordland**.

Open `index.html` in a modern browser (Chrome, Edge, or Firefox). No install required.

## How to play

1. Enter a hero name and tap **Begin Adventure**.
2. Hear the opening story (optional **Hear Story** uses your device voice).
3. Pick a path on the **Quest Map** (Forest → Cave → Mountain → Sky Castle → Kingdom).
4. **Drag or tap letter blocks** into the slots (or type on a keyboard).
5. Use **Hear Word** to pronounce letters and the full word.
6. Earn **blocks**, **pets**, and **badges**. Spend blocks in **Build**.
7. Check **Journal** for words learned; **Parent** for progress graphs.

### Challenge types

| Type | What happens |
|------|----------------|
| Picture Prompt | Spell from the emoji + clue |
| Scrambled Letters | Unscramble the mixed letters |
| Timed Spelling | Beat the clock |
| Fill-in-the-Blank | Complete the missing letters |
| Adjective Unlock | Spell describing words to unlock décor |

### Replay loop

Finish a level, then **Replay with New Words** for a reshuffled set and more building rewards.

### Parent tools

- Word mastery by noun / verb / adjective  
- Level unlock status  
- Pronounce-function usage  
- Simple improvement graph  
- Recommendations  
- Export JSON / reset progress  

**Tip:** Press `Ctrl+E` during a session for a warm session-end wrap-up.

## Files

```
Wordland/
  index.html
  css/styles.css
  js/data.js      # levels, words, badges, buildings
  js/storage.js   # localStorage save
  js/speech.js    # Web Speech API (pronounce + narration)
  js/game.js      # game loop & UI
  README.md
```

## Inspired by the Prompt Pack

Adventure hook, quest map, game loop, reward economy, building customization, player journal, parent dashboard, and voice narration scripts are all built into this playable experience.

Have fun restoring Wordland — one brave word at a time!
