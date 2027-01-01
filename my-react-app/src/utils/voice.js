export function detectSpeechLang(text, fallback = "hi-IN") {
  const clean = String(text || "");
  if (/[\u0980-\u09FF]/.test(clean)) return "bn-IN";
  if (/[\u0900-\u097F]/.test(clean)) return "hi-IN";
  return fallback || "en-IN";
}

export function stopSpokenAudio(onStateChange) {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  if (onStateChange) onStateChange(false);
}

export function speakAloud(rawText, langOverride = "hi-IN", onStateChange = null) {
  const clean = String(rawText || "").replace(/[*_`#]/g, "").trim();
  if (!clean || typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }
  window.speechSynthesis.cancel();

  const targetLang = detectSpeechLang(clean, langOverride);
  const utterance = new window.SpeechSynthesisUtterance(clean);
  utterance.lang = targetLang;
  utterance.rate = 1.02;

  const voices = window.speechSynthesis.getVoices?.() || [];
  const exactVoice =
    voices.find((v) => v.lang?.toLowerCase() === targetLang.toLowerCase()) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(targetLang.split("-")[0]));
  if (exactVoice) utterance.voice = exactVoice;

  utterance.onstart = () => onStateChange?.(true);
  utterance.onend = () => onStateChange?.(false);
  utterance.onerror = () => onStateChange?.(false);
  window.speechSynthesis.speak(utterance);
}

export function createVoiceRecognizer({
  lang = "hi-IN",
  continuous = true,
  onStart,
  onEnd,
  onError,
  onTranscript,
  onFinalChunk,
}) {
  const SpeechRec =
    typeof window !== "undefined" &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);
  if (!SpeechRec) return null;

  const rec = new SpeechRec();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = continuous;

  let collectedText = "";
  rec.onstart = () => onStart?.();
  rec.onerror = (e) => onError?.(e);
  rec.onend = () => onEnd?.();
  rec.onresult = (event) => {
    let interim = "";
    let latestFinal = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const txt = event.results[i][0]?.transcript || "";
      if (event.results[i].isFinal) {
        collectedText = `${collectedText} ${txt}`.trim();
        latestFinal = `${latestFinal} ${txt}`.trim();
      } else {
        interim = `${interim} ${txt}`.trim();
      }
    }
    onTranscript?.(`${collectedText} ${interim}`.trim());
    if (latestFinal) {
      collectedText = "";
      onFinalChunk?.(latestFinal);
    }
  };
  return rec;
}
