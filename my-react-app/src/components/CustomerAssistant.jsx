import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  Loader2,
  Mic,
  MicOff,
  SendHorizontal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useMeltoraTheme } from "../context/themePresets";
import { createVoiceRecognizer, speakAloud, stopSpokenAudio } from "../utils/voice";
import FloatingGeminiOrb from "./FloatingGeminiOrb";

export default function CustomerAssistant({ state, actions }) {
  const { theme } = useMeltoraTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [lang, setLang] = useState("hi-IN");
  const [isListening, setIsListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const recRef = useRef(null);
  const listeningIntendedRef = useRef(false);
  const langRef = useRef(lang);
  const autoSpeakRef = useRef(autoSpeak);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
  }, [autoSpeak]);

  useEffect(() => {
    return () => {
      listeningIntendedRef.current = false;
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      stopSpokenAudio(setIsSpeaking);
    };
  }, []);

  if (state.isAdmin) return null;

  const allProducts = [...state.chocolates, ...state.ghees];
  const findProduct = (pid) => allProducts.find((p) => p.id === pid);

  const sendQuestion = async (rawText, fromVoice = false) => {
    const clean = String(rawText || "").trim();
    if (!clean) return;
    if (!fromVoice) {
      listeningIntendedRef.current = false;
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }
    const res = await actions.askCustomerGemini(clean, langRef.current);
    if (!fromVoice && res?.success) setPrompt("");
    if (res?.success && autoSpeakRef.current && res.reply) {
      speakAloud(res.reply, langRef.current, setIsSpeaking);
    }
  };

  const handleToggleMic = () => {
    if (isListening && recRef.current) {
      listeningIntendedRef.current = false;
      try {
        recRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    stopSpokenAudio(setIsSpeaking);
    const rec = createVoiceRecognizer({
      lang: langRef.current,
      continuous: true,
      onStart: () => setIsListening(true),
      onError: () => {
        listeningIntendedRef.current = false;
        setIsListening(false);
      },
      onEnd: () => {
        if (listeningIntendedRef.current) {
          try {
            rec.lang = langRef.current;
            rec.start();
            return;
          } catch {
            listeningIntendedRef.current = false;
          }
        }
        setIsListening(false);
      },
      onTranscript: (txt) => setPrompt(txt),
      onFinalChunk: (finalTxt) => {
        setPrompt(finalTxt);
        sendQuestion(finalTxt, true);
      },
    });
    if (!rec) {
      alert("Voice recognition is not supported in this browser. Write your question below.");
      return;
    }
    listeningIntendedRef.current = true;
    recRef.current = rec;
    rec.start();
  };

  const latestMsg = state.customerAiMessages[0] || null;

  return (
    <>
      <FloatingGeminiOrb
        theme={theme}
        isOpen={isOpen}
        onClick={() => setIsOpen((v) => !v)}
        title={`Ask ${theme.brandName || "MeltOra"} AI`}
        badgeText="AI"
      />

      {isOpen && (
        <section
          id="customer-ai-assistant"
          className="customer-ai-section customer-ai-floating-panel"
          style={{
            borderColor: theme.waBannerBorder || "rgba(217, 168, 62, 0.55)",
          }}
        >
          <div
            className="customer-ai-head"
            style={{
              background: `linear-gradient(135deg, ${theme.headerBgStart} 0%, ${theme.headerBgEnd} 100%)`,
              color: theme.headerText,
            }}
          >
            <div className="icon-inline">
              <Bot size={16} color={theme.accentGold} />
              <div>
                <strong className="customer-ai-title">
                  MeltOra AI
                </strong>
                <span className="customer-ai-sub">
                  Hindi, Bengali or English • Drag orb anywhere
                </span>
              </div>
            </div>
            <button
              type="button"
              className="customer-ai-toggle-pill"
              onClick={() => setIsOpen(false)}
              aria-label="Close Assistant"
              style={{ color: theme.accentGold }}
            >
              <X size={15} />
            </button>
          </div>

          <div className="customer-ai-body">
            <div className="c-label-between">
              <div className="c-mini-toggle-group">
                {[
                  { id: "hi-IN", label: "Hindi" },
                  { id: "bn-IN", label: "Bengali" },
                  { id: "en-IN", label: "English" },
                ].map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    className={`chip-btn ${lang === l.id ? "chip-active" : ""}`}
                    onClick={() => setLang(l.id)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={`chip-btn icon-inline ${autoSpeak ? "chip-active" : ""}`}
                onClick={() => {
                  if (autoSpeak) stopSpokenAudio(setIsSpeaking);
                  setAutoSpeak((v) => !v);
                }}
              >
                {autoSpeak ? <Volume2 size={11} /> : <VolumeX size={11} />}
                <span>{autoSpeak ? "Speak: ON" : "Muted"}</span>
              </button>
            </div>

            <form
              className="customer-ai-form"
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(prompt, false);
              }}
            >
              <button
                type="button"
                className={`ai-mic-icon-btn ${isListening ? "listening" : ""}`}
                onClick={handleToggleMic}
                aria-label={isListening ? "Stop Voice Mic" : "Start Voice Mic"}
                title={isListening ? "Stop Mic" : "Ask by Voice"}
              >
                {isListening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Write question... e.g. Best dark chocolate ya Bilona ghee price?"
                className="c-input customer-ai-input"
              />
              <button
                type="submit"
                className="customer-ai-send-btn icon-inline"
                disabled={state.customerAiBusy || !prompt.trim()}
              >
                {state.customerAiBusy ? (
                  <Loader2 size={14} className="spin" />
                ) : (
                  <>
                    <SendHorizontal size={13} />
                    <span>Send</span>
                  </>
                )}
              </button>
            </form>

            <div className="ai-quick-chips">
              {[
                "Best chocolate gift pack kaun sa hai?",
                "দেশি ঘি-এর দাম ও গুণমান বলুন",
                "Compare Meltora Desi Ghee & Amul Dark Chocolate",
              ].map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="chip-btn"
                  onClick={() => {
                    setPrompt(q);
                    sendQuestion(q, false);
                  }}
                >
                  {q}
                </button>
              ))}
            </div>

            {state.customerAiError && (
              <div className="admin-error-alert">{state.customerAiError}</div>
            )}

            {latestMsg && (
              <div className="customer-ai-reply-card">
                <div className="c-label-between">
                  <strong style={{ fontSize: 11, color: "#0B2217" }}>
                    Answer for: "{latestMsg.question}"
                  </strong>
                  <button
                    type="button"
                    className={`chip-btn icon-inline ${isSpeaking ? "chip-active" : ""}`}
                    onClick={() =>
                      isSpeaking
                        ? stopSpokenAudio(setIsSpeaking)
                        : speakAloud(latestMsg.reply, lang, setIsSpeaking)
                    }
                  >
                    {isSpeaking ? <VolumeX size={11} /> : <Volume2 size={11} />}
                    <span>{isSpeaking ? "Stop" : "Listen"}</span>
                  </button>
                </div>

                <p className="ai-latest-reply-text">{latestMsg.reply}</p>

                {latestMsg.recommendedProductIds?.length > 0 && (
                  <div className="customer-ai-recs">
                    {latestMsg.recommendedProductIds.map((pid) => {
                      const p = findProduct(pid);
                      if (!p) return null;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          className="customer-rec-pill"
                          onClick={() => {
                            setIsOpen(false);
                            actions.openProductDetail(p);
                          }}
                        >
                          <div className="customer-rec-meta">
                            <strong>{p.fullName || p.full_name}</strong>
                            <span>
                              ₹{p.price} {p.weight ? `• ${p.weight}` : ""}
                            </span>
                          </div>
                          <ArrowRight size={13} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
