/**
 * Pronounce function — Web Speech API
 * Friendly villager voice for narration & word pronunciation
 */

const Speech = {
  supported: false,
  preferredVoice: null,

  init() {
    const synth =
      typeof window !== "undefined" && window.speechSynthesis
        ? window.speechSynthesis
        : typeof speechSynthesis !== "undefined"
          ? speechSynthesis
          : null;
    this.supported = !!(synth && typeof synth.getVoices === "function" && typeof synth.speak === "function");
    if (!this.supported) return;

    const pick = () => {
      try {
        const voices = synth.getVoices() || [];
        // Prefer cheerful English voices
        this.preferredVoice =
          voices.find((v) => /Google US English|Samantha|Karen|Moira|Female/i.test(v.name)) ||
          voices.find((v) => v.lang && v.lang.startsWith("en") && /female|woman|girl/i.test(v.name)) ||
          voices.find((v) => v.lang && v.lang.startsWith("en")) ||
          voices[0] ||
          null;
      } catch {
        this.preferredVoice = null;
      }
    };
    pick();
    try {
      if (synth.onvoiceschanged !== undefined) {
        synth.onvoiceschanged = pick;
      }
    } catch {
      /* ignore */
    }
  },

  _synth() {
    if (typeof window !== "undefined" && window.speechSynthesis) return window.speechSynthesis;
    if (typeof speechSynthesis !== "undefined") return speechSynthesis;
    return null;
  },

  stop() {
    const synth = this._synth();
    if (this.supported && synth) {
      try {
        synth.cancel();
      } catch {
        /* ignore */
      }
    }
  },

  /**
   * Speak text with optional rate/pitch for kid-friendly tone
   */
  speak(text, { rate = 0.95, pitch = 1.15, onend } = {}) {
    const synth = this._synth();
    if (!this.supported || !synth) {
      if (onend) onend();
      return false;
    }
    this.stop();
    try {
      const Utterance =
        typeof SpeechSynthesisUtterance !== "undefined"
          ? SpeechSynthesisUtterance
          : window.SpeechSynthesisUtterance;
      const u = new Utterance(text);
      u.rate = rate;
      u.pitch = pitch;
      u.volume = 1;
      if (this.preferredVoice) u.voice = this.preferredVoice;
      if (onend) u.onend = onend;
      synth.speak(u);
      return true;
    } catch {
      if (onend) onend();
      return false;
    }
  },

  /** Spell letter-by-letter then say whole word */
  pronounceWord(word, onend) {
    const letters = word.split("").join("… ");
    const script = `${letters}. That spells ${word}!`;
    return this.speak(script, { rate: 0.85, pitch: 1.2, onend });
  },

  /** Narration passages sequentially */
  narrate(lines, { onProgress, onComplete } = {}) {
    if (!lines.length) {
      if (onComplete) onComplete();
      return;
    }
    let i = 0;
    const next = () => {
      if (i >= lines.length) {
        if (onComplete) onComplete();
        return;
      }
      if (onProgress) onProgress(i, lines.length);
      this.speak(lines[i], {
        rate: 0.92,
        pitch: 1.1,
        onend: () => {
          i++;
          setTimeout(next, 280);
        },
      });
    };
    next();
  },
};

Speech.init();
