/**
 * Pronounce function — Web Speech API
 * Friendlier voice pick + paced letter spelling for kids
 */

const Speech = {
  supported: false,
  preferredVoice: null,
  _speakingToken: 0,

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
        if (!voices.length) return;
        this.preferredVoice = this._pickBestVoice(voices);
      } catch {
        this.preferredVoice = null;
      }
    };
    pick();
    // Voices often load asynchronously (Chrome / Edge)
    try {
      if (synth.onvoiceschanged !== undefined) {
        synth.onvoiceschanged = pick;
      }
    } catch {
      /* ignore */
    }
    // Retry a few times in case voices arrive late
    let tries = 0;
    const retry = setInterval(() => {
      tries++;
      pick();
      if (this.preferredVoice || tries >= 8) clearInterval(retry);
    }, 250);
  },

  /**
   * Prefer natural / neural English voices; avoid compact/desktop robots when possible.
   */
  _pickBestVoice(voices) {
    const scored = voices
      .map((v) => ({ v, score: this._scoreVoice(v) }))
      .filter((x) => x.score > -50)
      .sort((a, b) => b.score - a.score);
    return scored[0]?.v || voices.find((v) => (v.lang || "").startsWith("en")) || voices[0] || null;
  },

  _scoreVoice(v) {
    const name = v.name || "";
    const lang = (v.lang || "").toLowerCase().replace("_", "-");
    if (!lang.startsWith("en")) return -100;

    let score = 10;
    if (lang === "en-us") score += 8;
    else if (lang === "en-gb" || lang === "en-au") score += 5;

    // High-quality modern voices
    if (/neural|natural|online \(natural\)|premium|enhanced|wavenet|studio/i.test(name)) score += 55;
    if (/google us english/i.test(name)) score += 45;
    if (/google uk english female/i.test(name)) score += 42;
    if (/microsoft (aria|jenny|guy|sonia|sara|ryan|jane)/i.test(name)) score += 48;
    if (/samantha|karen|moira|victoria|zira|fiona|tessa/i.test(name)) score += 35;
    if (/female|woman|girl/i.test(name)) score += 8;

    // Lower-quality local compact voices
    if (/desktop|compact|espeak|microsoft david|microsoft mark/i.test(name)) score -= 25;
    if (/male|man|boy|david|mark|daniel/i.test(name) && !/female/i.test(name)) score -= 3;

    return score;
  },

  _synth() {
    if (typeof window !== "undefined" && window.speechSynthesis) return window.speechSynthesis;
    if (typeof speechSynthesis !== "undefined") return speechSynthesis;
    return null;
  },

  _utteranceClass() {
    if (typeof SpeechSynthesisUtterance !== "undefined") return SpeechSynthesisUtterance;
    if (typeof window !== "undefined") return window.SpeechSynthesisUtterance;
    return null;
  },

  stop() {
    this._speakingToken++;
    const synth = this._synth();
    if (this.supported && synth) {
      try {
        if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
        else synth.cancel();
      } catch {
        /* ignore */
      }
    }
  },

  /**
   * Queue one utterance without cancelling the queue (for paced spelling).
   */
  _utter(text, { rate = 0.95, pitch = 1.05, onend, token } = {}) {
    const synth = this._synth();
    const Utterance = this._utteranceClass();
    if (!this.supported || !synth || !Utterance) {
      if (onend) onend();
      return false;
    }
    try {
      const u = new Utterance(text);
      u.lang = this.preferredVoice?.lang || "en-US";
      u.rate = rate;
      u.pitch = pitch;
      u.volume = 1;
      if (this.preferredVoice) u.voice = this.preferredVoice;
      u.onend = () => {
        if (token != null && token !== this._speakingToken) return;
        if (onend) onend();
      };
      u.onerror = () => {
        if (token != null && token !== this._speakingToken) return;
        if (onend) onend();
      };
      synth.speak(u);
      return true;
    } catch {
      if (onend) onend();
      return false;
    }
  },

  /**
   * Speak text with optional rate/pitch for kid-friendly tone
   */
  speak(text, { rate = 0.95, pitch = 1.05, onend } = {}) {
    this.stop();
    const token = this._speakingToken;
    return this._utter(text, { rate, pitch, onend, token });
  },

  /** Spell letter-by-letter with pauses, then say the whole word */
  pronounceWord(word, onend) {
    if (!word) {
      if (onend) onend();
      return false;
    }
    this.stop();
    const token = this._speakingToken;
    const letters = word.split("");
    let i = 0;

    const next = () => {
      if (token !== this._speakingToken) return;
      if (i < letters.length) {
        const letter = letters[i].toUpperCase();
        i++;
        // Faster letters + short gap so kids still hear each one
        this._utter(letter, {
          rate: 1.15,
          pitch: 1.06,
          token,
          onend: () => setTimeout(next, 100),
        });
        return;
      }
      this._utter(`That spells ${word}!`, {
        rate: 1.05,
        pitch: 1.04,
        token,
        onend: () => {
          if (token !== this._speakingToken) return;
          if (onend) onend();
        },
      });
    };

    next();
    return this.supported;
  },

  /** Narration passages sequentially */
  narrate(lines, { onProgress, onComplete } = {}) {
    if (!lines.length) {
      if (onComplete) onComplete();
      return;
    }
    this.stop();
    const token = this._speakingToken;
    let i = 0;
    const next = () => {
      if (token !== this._speakingToken) return;
      if (i >= lines.length) {
        if (onComplete) onComplete();
        return;
      }
      if (onProgress) onProgress(i, lines.length);
      const line = lines[i];
      i++;
      this._utter(line, {
        rate: 0.93,
        pitch: 1.04,
        token,
        onend: () => setTimeout(next, 320),
      });
    };
    next();
  },
};

Speech.init();
