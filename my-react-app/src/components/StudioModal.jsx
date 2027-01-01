import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Bot,
  Candy,
  Cloud,
  CloudUpload,
  Droplets,
  Eraser,
  Film,
  Image as ImageIcon,
  KeyRound,
  LayoutGrid,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  MoveHorizontal,
  Package,
  Palette,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Save,
  SendHorizontal,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from "lucide-react";
import {
  DEFAULT_SITE_CONFIG,
  SEASONAL_THEME_PRESETS,
} from "../context/themePresets";
import {
  LUXURY_MOOD_FILTERS,
  LUXURY_THEME_COUNT,
  getLuxuryThemeByIndex,
  searchLuxuryThemes,
} from "../context/luxuryThemeCatalog";
import {
  getOrderedSectionEntries,
  mergeDynamicSectionSettings,
  normalizeCategorySlug,
} from "../flux/meltoraFlux";
import { createVoiceRecognizer, speakAloud, stopSpokenAudio } from "../utils/voice";

const HERO_FONT_OPTIONS = [
  { id: "fraunces", label: "Fraunces (Artisanal)" },
  { id: "cormorant", label: "Cormorant (Editorial)" },
  { id: "cinzel", label: "Cinzel (Royal)" },
  { id: "outfit", label: "Outfit (Smooth Sans)" },
  { id: "playfair", label: "Playfair (Classic)" },
];

const HERO_BG_PRESETS = [
  { label: "Darkest Emerald", start: "#040C07", end: "#0E3120" },
  { label: "Rich Cocoa", start: "#2D0C06", end: "#5B210D" },
  { label: "Velvet Ganache", start: "#1B0704", end: "#48180D" },
  { label: "Royal Gold", start: "#5C2C06", end: "#9A520B" },
];

const CHOCO_THEME_PRESETS = [
  { id: "emerald-gold", label: "Darkest Emerald & Gold" },
  { id: "rich-cocoa", label: "Rich Dark Cocoa" },
  { id: "velvet-truffle", label: "Velvet Truffle" },
  { id: "royal-caramel", label: "Royal Caramel" },
  { id: "warm-cream", label: "Warm Cream" },
  { id: "custom", label: "Custom Colors" },
];

const GHEE_THEME_PRESETS = [
  { id: "white-gold", label: "White, Green & Gold" },
  { id: "golden-bilona", label: "Golden Bilona" },
  { id: "royal-amber", label: "Royal Amber" },
  { id: "heritage-bronze", label: "Heritage Bronze" },
  { id: "warm-cream", label: "Warm Cream" },
  { id: "custom", label: "Custom Colors" },
];

function CloudinaryImageField({
  label = "Image URL (Cloudinary)",
  value,
  onChange,
  onUploadFile,
  onAiImage,
  placeholder = "https://res.cloudinary.com/<cloud>/image/upload/...",
}) {
  const fileInputRef = useRef(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isBgRemoving, setIsBgRemoving] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onUploadFile) return;
    setIsUploading(true);
    const result = await onUploadFile(file);
    setIsUploading(false);
    if (result?.url) {
      onChange(result.url);
    }
  };

  const handleRemoveBgOffline = async () => {
    if (!onAiImage || !value) return;
    setIsBgRemoving(true);
    const res = await onAiImage({
      mode: "remove-bg",
      sourceImageUrl: value,
    });
    setIsBgRemoving(false);
    if (res?.url) {
      onChange(res.url);
    }
  };

  return (
    <div className="c-field">
      <div className="c-label-between" style={{ flexWrap: "wrap", gap: 6 }}>
        <label className="c-label" style={{ margin: 0 }}>{label}</label>
        <div className="c-mini-toggle-group">
          <button
            type="button"
            className="cloudinary-upload-btn icon-inline"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploading ? (
              <>
                <Loader2 size={12} className="spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <CloudUpload size={13} />
                <span>Upload</span>
              </>
            )}
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="c-input"
      />

      <div className="cloudinary-album-strip" aria-label="Studio Real Photo Album">
        <span className="cloudinary-album-label">Real Album:</span>
        {[
          { label: "Choco Bars", url: "/images/choco-bars-real.jpg" },
          { label: "Truffles", url: "/images/choco-truffles-real.jpg" },
          { label: "Bilona Ghee", url: "/images/desi-ghee-real.jpg" },
          { label: "Combo Banner", url: "/images/hero-combo-real.jpg" },
        ].map((preset) => (
          <button
            key={preset.url}
            type="button"
            className={`cloudinary-album-chip ${value === preset.url ? "is-active" : ""}`}
            onClick={() => onChange(preset.url)}
            title={`Use ${preset.label} photo`}
          >
            <img src={preset.url} alt={preset.label} />
            <span>{preset.label}</span>
          </button>
        ))}
      </div>

      {value && (
        <div className="cloudinary-preview-box">
          <img src={value} alt="Preview" />
          <div className="cloudinary-preview-meta">
            <span className="icon-inline">
              {value.includes("cloudinary.com") ? (
                <>
                  <Cloud size={12} />
                  <span>Cloudinary Image Ready</span>
                </>
              ) : value.startsWith("/api/media/") ? (
                <>
                  <CloudUpload size={12} />
                  <span>Uploaded Image Ready</span>
                </>
              ) : (
                <>
                  <ImageIcon size={12} />
                  <span>Image Preview</span>
                </>
              )}
            </span>
            <div className="c-mini-toggle-group">
              {onAiImage && (
                <button
                  type="button"
                  className="chip-btn chip-active icon-inline"
                  disabled={isBgRemoving}
                  onClick={handleRemoveBgOffline}
                  title="Free offline background remover — works without paid billing or quota"
                >
                  {isBgRemoving ? <Loader2 size={11} className="spin" /> : <Eraser size={11} />}
                  <span>{isBgRemoving ? "Cleaning..." : "Remove BG"}</span>
                </button>
              )}
              <button
                type="button"
                className="chip-btn chip-danger"
                onClick={() => onChange("")}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function buildSlideDraft(slide = {}, fallbackFont = "fraunces") {
  return {
    theme: slide.theme || "chocolate",
    brand: slide.brand ?? "Meltora",
    titleWhite: slide.titleWhite || "",
    titleGold: slide.titleGold || "",
    line1: slide.line1 || "",
    line2: slide.line2 || "",
    customImageUrl: slide.customImageUrl || "",
    imageLayout: slide.imageLayout || "showcase",
    imageBlur: Number(slide.imageBlur ?? 0),
    imageOpacity: Number(slide.imageOpacity ?? 1),
    imageBrightness: Number(slide.imageBrightness ?? 1.05),
    imageContrast: Number(slide.imageContrast ?? 1.05),
    imageFit: slide.imageFit || "contain",
    imagePosition: slide.imagePosition || "center",
    imagePosX: Number(slide.imagePosX ?? 50),
    imagePosY: Number(slide.imagePosY ?? 50),
    imageScale: Number(slide.imageScale ?? 1),
    overlayOpacity: Number(slide.overlayOpacity ?? 0.35),
    textAlign: slide.textAlign || "left",
    fontFamily: slide.fontFamily || fallbackFont,
    bgColor: slide.bgColor || "",
    bgColorEnd: slide.bgColorEnd || "",
  };
}

function StudioModalContent({ state, actions }) {
  const [newCategory, setNewCategory] = useState(
    state.customizerDefaultCategory && state.customizerDefaultCategory !== "__new__"
      ? state.customizerDefaultCategory
      : "chocolate"
  );
  const [newLine1, setNewLine1] = useState("");
  const [newLine2, setNewLine2] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newWeight, setNewWeight] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPrice, setNewPrice] = useState(120);
  const [newImageUrl, setNewImageUrl] = useState("");

  const [editingProdId, setEditingProdId] = useState(null);
  const [editForm, setEditForm] = useState({
    category: "chocolate",
    line1: "",
    line2: "",
    fullName: "",
    weight: "",
    price: 100,
    description: "",
    imageUrl: "",
  });

  const initialSlideIdx = Math.min(state.activeSlide || 0, Math.max(0, state.heroSlides.length - 1));
  const [editingSlideIdx, setEditingSlideIdx] = useState(initialSlideIdx);
  const [slideDraft, setSlideDraft] = useState(() =>
    buildSlideDraft(state.heroSlides[initialSlideIdx], state.heroFont)
  );

  const [activeSectionKey, setActiveSectionKey] = useState(
    state.customizerDefaultCategory || "chocolate"
  );
  const [sectionDraft, setSectionDraft] = useState(() =>
    mergeDynamicSectionSettings(state.sectionSettings)
  );
  const [newCatForm, setNewCatForm] = useState({
    name: "",
    subtitle: "",
    cardSubtitle: "Explore Collection",
    imageUrl: "",
    theme: "emerald-gold",
  });

  const [chocoWa, setChocoWa] = useState(state.chocolateWhatsappNumber);
  const [gheeWa, setGheeWa] = useState(state.gheeWhatsappNumber);
  const [routingMode, setRoutingMode] = useState(state.whatsappRoutingMode);
  const [groupLink, setGroupLink] = useState(state.whatsappGroupLink);
  const [callNum, setCallNum] = useState(state.callNumber);
  const [callDisp, setCallDisp] = useState(state.callDisplay);
  const [cloudName, setCloudName] = useState(state.cloudinaryCloudName || "");
  const [uploadPreset, setUploadPreset] = useState(state.cloudinaryUploadPreset || "");
  const [geminiKeyInput, setGeminiKeyInput] = useState("");

  const siteDraft = {
    ...DEFAULT_SITE_CONFIG,
    ...(state.siteConfig || {}),
  };
  const [aiPrompt, setAiPrompt] = useState("");
  const [voiceLang, setVoiceLang] = useState("hi-IN");
  const [isListening, setIsListening] = useState(false);
  const [autoSpeakReply, setAutoSpeakReply] = useState(true);
  const [autoSendVoice, setAutoSendVoice] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [trainingOverride, setTrainingOverride] = useState(null);
  const [newLessonTopic, setNewLessonTopic] = useState("");
  const [newLessonContent, setNewLessonContent] = useState("");
  const [luxMood, setLuxMood] = useState("all");
  const [luxQuery, setLuxQuery] = useState("");
  const [luxPage, setLuxPage] = useState(1);
  const [luxCursor, setLuxCursor] = useState(0);
  const recognitionRef = useRef(null);
  const listeningIntendedRef = useRef(false);
  const voiceLangRef = useRef(voiceLang);
  const autoSpeakRef = useRef(autoSpeakReply);
  const autoSendRef = useRef(autoSendVoice);

  const activeTraining = trainingOverride || state.aiTrainingData || {
    brandStory: "",
    aiTone: "",
    customRules: "",
    lessons: [],
  };

  useEffect(() => {
    voiceLangRef.current = voiceLang;
  }, [voiceLang]);

  useEffect(() => {
    autoSpeakRef.current = autoSpeakReply;
  }, [autoSpeakReply]);

  useEffect(() => {
    autoSendRef.current = autoSendVoice;
  }, [autoSendVoice]);

  useEffect(() => {
    if (state.customizerTab === "aiStudio") {
      actions.fetchBackendMetrics();
    } else if (state.customizerTab === "aiTrain") {
      actions.loadAiTraining();
    }
  }, [state.customizerTab, actions]);

  const stopSpeaking = () => stopSpokenAudio(setIsSpeaking);

  const speakText = (rawText, langOverride = null) =>
    speakAloud(rawText, langOverride || voiceLangRef.current, setIsSpeaking);

  useEffect(() => {
    return () => {
      listeningIntendedRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopSpokenAudio(setIsSpeaking);
    };
  }, []);

  const updateSiteField = (key, value) => {
    actions.previewSiteConfig({ [key]: value });
  };

  const handleSaveSiteConfig = async (e) => {
    e.preventDefault();
    await actions.saveSiteConfig(siteDraft);
  };

  const handleApplySeasonPreset = async (presetId) => {
    await actions.applySeasonPreset(presetId);
  };

  const executeAiCommand = async (rawCommand, fromVoice = false) => {
    const clean = String(rawCommand || "").trim();
    if (!clean) return;
    if (!fromVoice) {
      listeningIntendedRef.current = false;
      if (isListening && recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        setIsListening(false);
      }
    }
    const res = await actions.runAdminAiCommand(clean, voiceLangRef.current);
    if (res?.success) {
      if (!fromVoice) setAiPrompt("");
      if (autoSpeakRef.current && res.entry?.summary) {
        speakText(res.entry.summary, voiceLangRef.current);
      }
    }
  };

  const handleToggleVoice = () => {
    if (isListening && recognitionRef.current) {
      listeningIntendedRef.current = false;
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    stopSpeaking();
    const rec = createVoiceRecognizer({
      lang: voiceLangRef.current,
      continuous: true,
      onStart: () => setIsListening(true),
      onError: () => {
        listeningIntendedRef.current = false;
        setIsListening(false);
      },
      onEnd: () => {
        if (listeningIntendedRef.current) {
          try {
            rec.lang = voiceLangRef.current;
            rec.start();
            return;
          } catch {
            listeningIntendedRef.current = false;
          }
        }
        setIsListening(false);
      },
      onTranscript: (txt) => setAiPrompt(txt),
      onFinalChunk: (finalTxt) => {
        if (autoSendRef.current) {
          setAiPrompt(finalTxt);
          executeAiCommand(finalTxt, true);
        }
      },
    });
    if (!rec) {
      alert("Voice recognition is not supported in this browser. Write your command in the box.");
      return;
    }
    listeningIntendedRef.current = true;
    recognitionRef.current = rec;
    rec.start();
  };

  const handleRunAiSubmit = async (e, overridePrompt = null) => {
    if (e) e.preventDefault();
    const text = (overridePrompt !== null ? overridePrompt : aiPrompt).trim();
    if (!text) return;
    await executeAiCommand(text, false);
  };

  const handleSelectSlide = (idx) => {
    setEditingSlideIdx(idx);
    actions.selectHeroSlide(idx);
    setSlideDraft(buildSlideDraft(state.heroSlides[idx], state.heroFont));
  };

  const updateDraftField = (key, value) => {
    setSlideDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetClarity = () => {
    setSlideDraft((prev) => ({
      ...prev,
      imageLayout:
        !prev.titleWhite && !prev.titleGold && !prev.line1 && prev.customImageUrl
          ? "full-banner"
          : "showcase",
      imageBlur: 0,
      imageOpacity: 1,
      imageBrightness: 1.05,
      imageContrast: 1.05,
      imageFit:
        !prev.titleWhite && !prev.titleGold && !prev.line1 && prev.customImageUrl
          ? "cover"
          : "contain",
      imagePosition: "center",
      imagePosX: 50,
      imagePosY: 50,
      imageScale: 1,
      overlayOpacity: 0.25,
      textAlign: "left",
    }));
  };

  const handleAddSlide = async () => {
    const newIdx = await actions.addHeroSlide(slideDraft.theme || "chocolate");
    if (newIdx >= 0) {
      setEditingSlideIdx(newIdx);
      setSlideDraft(
        buildSlideDraft(
          {
            theme: slideDraft.theme || "chocolate",
            brand: "Meltora",
            titleWhite: slideDraft.theme === "ghee" ? "Golden" : "Velvet",
            titleGold: slideDraft.theme === "ghee" ? "Desi Ghee" : "Chocolate",
            line1: slideDraft.theme === "ghee" ? "Pure Bilona Goodness" : "Rich Artisanal Cocoa",
            line2: "Handcrafted Luxury",
          },
          state.heroFont
        )
      );
    }
  };

  const handleDeleteSlide = async () => {
    if (state.heroSlides.length <= 1) return;
    const idx = editingSlideIdx;
    await actions.deleteHeroSlide(idx);
    const nextIdx = Math.max(0, Math.min(idx, state.heroSlides.length - 2));
    const fallbackSlide = state.heroSlides.filter((_, i) => i !== idx)[nextIdx];
    setEditingSlideIdx(nextIdx);
    setSlideDraft(buildSlideDraft(fallbackSlide, state.heroFont));
  };

  const handleAddProductSubmit = async (e) => {
    e.preventDefault();
    const l1 = newLine1.trim() || "Meltora";
    const l2 = newLine2.trim() || (newCategory === "ghee" ? "Desi Ghee" : "Chocolate");
    const full = newFullName.trim() || `${l1} ${l2}`;
    const priceVal = parseInt(newPrice, 10) || (newCategory === "ghee" ? 650 : 100);

    const ok = await actions.addProduct({
      category: newCategory,
      line1: l1,
      line2: l2,
      fullName: full,
      weight: newWeight.trim(),
      description: newDescription.trim(),
      price: priceVal,
      imageUrl: newImageUrl.trim(),
    });

    if (ok) {
      setNewLine1("");
      setNewLine2("");
      setNewFullName("");
      setNewWeight("");
      setNewDescription("");
      setNewImageUrl("");
      actions.closeCustomizer();
    }
  };

  const startEditProduct = (item) => {
    setEditingProdId(item.id);
    setEditForm({
      category: item.category || "chocolate",
      line1: item.line1 || "",
      line2: item.line2 || "",
      fullName: item.fullName || item.full_name || "",
      weight: item.weight || "",
      price: item.price || 100,
      description: item.description || "",
      imageUrl: item.imageUrl || item.image_url || "",
    });
  };

  const handleSaveEditProduct = async (e) => {
    e.preventDefault();
    if (!editingProdId) return;
    const ok = await actions.updateProduct(editingProdId, {
      ...editForm,
      price: parseInt(editForm.price, 10) || 100,
    });
    if (ok) {
      setEditingProdId(null);
    }
  };

  const handleHeroSlideSave = async (e) => {
    e.preventDefault();
    await actions.updateHeroSlide(editingSlideIdx, {
      ...slideDraft,
      brand: slideDraft.brand.trim(),
      titleWhite: slideDraft.titleWhite.trim(),
      titleGold: slideDraft.titleGold.trim(),
      line1: slideDraft.line1.trim(),
      line2: slideDraft.line2.trim(),
      customImageUrl: slideDraft.customImageUrl.trim(),
    });
  };

  const updateCurrentSection = (key, value) => {
    setSectionDraft((prev) => ({
      ...prev,
      [activeSectionKey]: {
        ...prev[activeSectionKey],
        [key]: value,
      },
    }));
  };

  const handleSaveSections = async (e) => {
    e.preventDefault();
    const ok = await actions.saveSectionSettings(sectionDraft);
    if (ok) actions.closeCustomizer();
  };

  const orderedSectionList = getOrderedSectionEntries(sectionDraft);

  const handleMoveSectionDraft = async (sectionKey, direction) => {
    const idx = orderedSectionList.findIndex(([k]) => k === sectionKey);
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= orderedSectionList.length) return;
    const reordered = [...orderedSectionList];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);
    const updated = {};
    reordered.forEach(([k, sec], i) => {
      updated[k] = { ...sec, sortOrder: i };
    });
    setSectionDraft(updated);
    await actions.saveSectionSettings(updated, "Section order updated!");
  };

  const handleCreateCustomCategory = async (e) => {
    e.preventDefault();
    const rawName = newCatForm.name.trim();
    if (!rawName) return;
    const slug = normalizeCategorySlug(rawName, `cat-${orderedSectionList.length + 1}`);
    if (sectionDraft[slug]) {
      setActiveSectionKey(slug);
      return;
    }
    const pretty = rawName.replace(/\b\w/g, (m) => m.toUpperCase());
    const nextSections = {
      ...sectionDraft,
      [slug]: {
        visible: true,
        sortOrder: orderedSectionList.length,
        emoji: "✨",
        title: `Our ${pretty} Collection`,
        subtitle: newCatForm.subtitle.trim() || `Explore handcrafted ${pretty.toLowerCase()}`,
        cardTitle: pretty,
        cardSubtitle: newCatForm.cardSubtitle.trim() || "Explore Collection",
        imageUrl: newCatForm.imageUrl.trim(),
        theme: newCatForm.theme || "emerald-gold",
        cardStyle: "match",
        cardBg: "",
        cardText: "",
        cardBorder: "",
        textAlign: "center",
        layout: "scroll",
        customBg: "#040C07",
        customBgEnd: "#0E2F1E",
        customAccent: "#F8CA49",
        customText: "#FFFFFF",
      },
    };
    setSectionDraft(nextSections);
    setNewCatForm({
      name: "",
      subtitle: "",
      cardSubtitle: "Explore Collection",
      imageUrl: "",
      theme: "emerald-gold",
    });
    setActiveSectionKey(slug);
    await actions.saveSectionSettings(nextSections, `${pretty} section added!`);
  };

  const handleDeleteCustomCategory = async (catKey) => {
    if (catKey === "chocolate" || catKey === "ghee") return;
    const nextSections = { ...sectionDraft };
    delete nextSections[catKey];
    setSectionDraft(nextSections);
    setActiveSectionKey("chocolate");
    await actions.saveSectionSettings(nextSections, "Custom section removed!");
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const payload = {
      chocolateWhatsappNumber: chocoWa.trim(),
      gheeWhatsappNumber: gheeWa.trim(),
      whatsappRoutingMode: routingMode,
      whatsappGroupLink: groupLink.trim(),
      callNumber: callNum.trim(),
      callDisplay: callDisp.trim() || callNum.trim(),
      cloudinaryCloudName: cloudName.trim(),
      cloudinaryUploadPreset: uploadPreset.trim(),
    };
    if (geminiKeyInput.trim()) {
      payload.geminiApiKey = geminiKeyInput.trim();
    }
    await actions.saveStoreSettings(payload);
    setGeminiKeyInput("");
    actions.closeCustomizer();
  };

  const updateTrainingField = (key, value) => {
    setTrainingOverride({ ...activeTraining, [key]: value });
  };

  const handleAddLesson = () => {
    const topic = newLessonTopic.trim();
    const content = newLessonContent.trim();
    if (!topic && !content) return;
    const nextLessons = [
      ...(activeTraining.lessons || []),
      { id: `lesson-${Date.now()}`, topic: topic || "Custom Rule", content },
    ];
    setTrainingOverride({ ...activeTraining, lessons: nextLessons });
    setNewLessonTopic("");
    setNewLessonContent("");
  };

  const handleDeleteLesson = (lessonId) => {
    const nextLessons = (activeTraining.lessons || []).filter((l) => l.id !== lessonId);
    setTrainingOverride({ ...activeTraining, lessons: nextLessons });
  };

  const handleSaveTraining = async (e) => {
    e.preventDefault();
    const ok = await actions.saveAiTraining(activeTraining);
    if (ok) {
      setTrainingOverride(null);
    }
  };

  const currentSec = sectionDraft[activeSectionKey] || {};
  const secThemePresets =
    activeSectionKey === "ghee"
      ? GHEE_THEME_PRESETS
      : activeSectionKey === "chocolate"
        ? CHOCO_THEME_PRESETS
        : [
            ...CHOCO_THEME_PRESETS.filter((p) => p.id !== "custom"),
            ...GHEE_THEME_PRESETS.filter((p) => p.id !== "warm-cream"),
          ];
  const studioAllProducts =
    state.products?.length > 0
      ? state.products
      : [
          ...(state.chocolates || []).map((p) => ({ ...p, category: "chocolate" })),
          ...(state.ghees || []).map((p) => ({ ...p, category: "ghee" })),
        ];

  const luxuryResults = searchLuxuryThemes({
    query: luxQuery,
    mood: luxMood,
    page: luxPage,
    pageSize: 24,
  });

  const handleApplyNextLuxuryTheme = async () => {
    const nextIdx = (luxCursor + 37) % LUXURY_THEME_COUNT;
    setLuxCursor(nextIdx);
    const chosen = getLuxuryThemeByIndex(nextIdx);
    await actions.applyLuxuryTheme(chosen);
  };

  return (
    <div className="customizer-modal-dialog">
      <div className="customizer-header">
        <div>
          <h3 className="icon-inline">
            <SlidersHorizontal size={16} />
            <span>{siteDraft.brandName || "MeltOra"} Studio</span>
          </h3>
          <p className="customizer-sub">
            MeltOra AI, AI Training, Image Tools &amp; Themes
          </p>
        </div>
        <button
          className="close-x"
          onClick={actions.closeCustomizer}
          aria-label="Close Customizer"
        >
          <X size={20} />
        </button>
      </div>

      <div className="customizer-tabs">
        <button
          className={`c-tab-btn icon-inline ${state.customizerTab === "aiStudio" ? "active" : ""}`}
          style={{ justifyContent: "center" }}
          onClick={() => actions.setCustomizerTab("aiStudio")}
        >
          <Bot size={12} />
          <span>MeltOra AI</span>
        </button>
        <button
          className={`c-tab-btn icon-inline ${state.customizerTab === "aiTrain" ? "active" : ""}`}
          style={{ justifyContent: "center" }}
          onClick={() => actions.setCustomizerTab("aiTrain")}
        >
          <BookOpen size={12} />
          <span>AI Train</span>
        </button>
        <button
          className={`c-tab-btn icon-inline ${state.customizerTab === "siteTheme" ? "active" : ""}`}
          style={{ justifyContent: "center" }}
          onClick={() => actions.setCustomizerTab("siteTheme")}
        >
          <Sun size={12} />
          <span>Themes</span>
        </button>
        <button
          className={`c-tab-btn icon-inline ${state.customizerTab === "addProduct" ? "active" : ""}`}
          style={{ justifyContent: "center" }}
          onClick={() => actions.setCustomizerTab("addProduct")}
        >
          <Plus size={12} />
          <span>Add</span>
        </button>
        <button
          className={`c-tab-btn icon-inline ${state.customizerTab === "manageProducts" ? "active" : ""}`}
          style={{ justifyContent: "center" }}
          onClick={() => actions.setCustomizerTab("manageProducts")}
        >
          <Package size={12} />
          <span>Items</span>
        </button>
        <button
          className={`c-tab-btn icon-inline ${state.customizerTab === "heroBanner" ? "active" : ""}`}
          style={{ justifyContent: "center" }}
          onClick={() => actions.setCustomizerTab("heroBanner")}
        >
          <Film size={12} />
          <span>Banner</span>
        </button>
        <button
          className={`c-tab-btn icon-inline ${state.customizerTab === "sections" ? "active" : ""}`}
          style={{ justifyContent: "center" }}
          onClick={() => actions.setCustomizerTab("sections")}
        >
          <LayoutGrid size={12} />
          <span>Sections</span>
        </button>
        <button
          className={`c-tab-btn icon-inline ${state.customizerTab === "whatsappSettings" ? "active" : ""}`}
          style={{ justifyContent: "center" }}
          onClick={() => actions.setCustomizerTab("whatsappSettings")}
        >
          <Cloud size={12} />
          <span>Setup</span>
        </button>
      </div>

      <div className="customizer-body">
        {/* TAB 1: ADD PRODUCT */}
        {state.customizerTab === "addProduct" && (
          <form onSubmit={handleAddProductSubmit} className="c-form">
            <div className="c-field">
              <div className="c-label-between">
                <label className="c-label" style={{ margin: 0 }}>Select Category</label>
                <button
                  type="button"
                  className="chip-btn icon-inline"
                  onClick={() => {
                    setActiveSectionKey("__new__");
                    actions.setCustomizerTab("sections");
                  }}
                >
                  <Plus size={11} />
                  <span>New Category</span>
                </button>
              </div>
              <div className="cat-toggle-row cat-toggle-wrap">
                {orderedSectionList.map(([catKey, sec]) => (
                  <button
                    key={catKey}
                    type="button"
                    className={`cat-toggle-btn icon-inline ${
                      newCategory === catKey
                        ? catKey === "ghee"
                          ? "active-ghee"
                          : "active-choco"
                        : ""
                    }`}
                    style={{ justifyContent: "center" }}
                    onClick={() => setNewCategory(catKey)}
                  >
                    {catKey === "ghee" ? (
                      <Droplets size={14} />
                    ) : catKey === "chocolate" ? (
                      <Candy size={14} />
                    ) : (
                      <Sparkles size={14} />
                    )}
                    <span>{sec.cardTitle || catKey}</span>
                  </button>
                ))}
              </div>
            </div>

            <CloudinaryImageField
              label="Product Image URL (Cloudinary)"
              value={newImageUrl}
              onChange={setNewImageUrl}
              onUploadFile={actions.uploadImageToCloudinary} onAiImage={actions.runAiImageAction}
            />

            <div className="c-field-row">
              <div className="c-field">
                <label className="c-label">Brand / Line 1</label>
                <input
                  type="text"
                  placeholder={newCategory === "chocolate" ? "e.g. Ferrero" : "e.g. Gir Organic"}
                  value={newLine1}
                  onChange={(e) => setNewLine1(e.target.value)}
                  className="c-input"
                  required
                />
              </div>
              <div className="c-field">
                <label className="c-label">Variant / Line 2</label>
                <input
                  type="text"
                  placeholder={newCategory === "chocolate" ? "e.g. Rocher Gold" : "e.g. A2 Cow Ghee"}
                  value={newLine2}
                  onChange={(e) => setNewLine2(e.target.value)}
                  className="c-input"
                  required
                />
              </div>
            </div>

            <div className="c-field-row">
              <div className="c-field" style={{ flex: 2 }}>
                <label className="c-label">Pack Size / Weight</label>
                <input
                  type="text"
                  placeholder={newCategory === "chocolate" ? "e.g. 150g Box" : "e.g. 500ml Jar"}
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                  className="c-input"
                />
              </div>
              <div className="c-field" style={{ flex: 1 }}>
                <label className="c-label">Price (₹)</label>
                <input
                  type="number"
                  min="1"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="c-input"
                  required
                />
              </div>
            </div>

            <div className="c-field">
              <label className="c-label">Product Description</label>
              <input
                type="text"
                placeholder="Short taste, purity & origin highlights..."
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                className="c-input"
              />
            </div>

            <div className="c-field">
              <label className="c-label">Full Product Name (Optional)</label>
              <input
                type="text"
                placeholder="Auto-combined if left blank"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                className="c-input"
              />
            </div>

            <button
              type="submit"
              className="c-submit-btn icon-inline"
              style={{ justifyContent: "center" }}
            >
              <Save size={14} />
              <span>Save Product to MongoDB</span>
            </button>
          </form>
        )}

        {/* TAB 2: MANAGE & EDIT ITEMS */}
        {state.customizerTab === "manageProducts" && (
          <div className="c-manage-list">
            {editingProdId && (
              <form onSubmit={handleSaveEditProduct} className="c-studio-panel c-form" style={{ marginBottom: 14 }}>
                <div className="c-label-between">
                  <strong className="icon-inline" style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                    <Pencil size={12} />
                    <span>Editing Product</span>
                  </strong>
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() => setEditingProdId(null)}
                  >
                    Cancel
                  </button>
                </div>

                <CloudinaryImageField
                  label="Product Image URL (Cloudinary)"
                  value={editForm.imageUrl}
                  onChange={(val) => setEditForm((p) => ({ ...p, imageUrl: val }))}
                  onUploadFile={actions.uploadImageToCloudinary} onAiImage={actions.runAiImageAction}
                />

                <div className="c-field-row">
                  <div className="c-field">
                    <label className="c-label">Line 1</label>
                    <input
                      type="text"
                      value={editForm.line1}
                      onChange={(e) => setEditForm((p) => ({ ...p, line1: e.target.value }))}
                      className="c-input"
                      required
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">Line 2</label>
                    <input
                      type="text"
                      value={editForm.line2}
                      onChange={(e) => setEditForm((p) => ({ ...p, line2: e.target.value }))}
                      className="c-input"
                      required
                    />
                  </div>
                </div>

                <div className="c-field-row">
                  <div className="c-field" style={{ flex: 1.5 }}>
                    <label className="c-label">Full Name</label>
                    <input
                      type="text"
                      value={editForm.fullName}
                      onChange={(e) => setEditForm((p) => ({ ...p, fullName: e.target.value }))}
                      className="c-input"
                    />
                  </div>
                  <div className="c-field" style={{ flex: 1 }}>
                    <label className="c-label">Price (₹)</label>
                    <input
                      type="number"
                      min="1"
                      value={editForm.price}
                      onChange={(e) => setEditForm((p) => ({ ...p, price: e.target.value }))}
                      className="c-input"
                      required
                    />
                  </div>
                </div>

                <div className="c-field-row">
                  <div className="c-field">
                    <label className="c-label">Weight / Pack</label>
                    <input
                      type="text"
                      value={editForm.weight}
                      onChange={(e) => setEditForm((p) => ({ ...p, weight: e.target.value }))}
                      className="c-input"
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">Category</label>
                    <select
                      className="c-input"
                      value={editForm.category}
                      onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {orderedSectionList.map(([catKey, sec]) => (
                        <option key={catKey} value={catKey}>
                          {sec.cardTitle || catKey}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="c-field">
                  <label className="c-label">Description</label>
                  <input
                    type="text"
                    value={editForm.description}
                    onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                    className="c-input"
                  />
                </div>

                <button
                  type="submit"
                  className="c-submit-btn icon-inline"
                  style={{ justifyContent: "center" }}
                >
                  <Save size={14} />
                  <span>Save Product Changes</span>
                </button>
              </form>
            )}

            {orderedSectionList.map(([catKey, sec], sIdx) => {
              const catItems = studioAllProducts.filter(
                (p) => (p.category || "chocolate") === catKey
              );
              return (
                <div key={catKey} style={{ marginTop: sIdx === 0 ? 0 : 16 }}>
                  <h5 className="c-sec-title icon-inline">
                    {catKey === "ghee" ? (
                      <Droplets size={13} />
                    ) : catKey === "chocolate" ? (
                      <Candy size={13} />
                    ) : (
                      <Sparkles size={13} />
                    )}
                    <span>
                      {sec.cardTitle || catKey} ({catItems.length})
                    </span>
                  </h5>
                  <div className="manage-items-grid">
                    {catItems.length === 0 ? (
                      <div className="c-help-text">
                        No products yet in {sec.cardTitle || catKey}. Use Add tab to create items.
                      </div>
                    ) : (
                      catItems.map((item) => (
                        <div key={item.id} className="manage-item-row">
                          <div className="manage-item-info">
                            <strong>{item.fullName || item.full_name}</strong>
                            <span>₹{item.price} • {item.weight || item.id}</span>
                          </div>
                          <div className="manage-item-btns">
                            <button
                              type="button"
                              className="manage-edit-btn icon-inline"
                              onClick={() => startEditProduct(item)}
                            >
                              <Pencil size={11} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              className="manage-del-btn icon-inline"
                              onClick={() => actions.deleteProduct(item.id, catKey)}
                              aria-label={`Delete ${item.fullName || item.full_name}`}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: HERO BANNER STUDIO */}
        {state.customizerTab === "heroBanner" && (
          <div className="c-hero-config">
            <div className="c-studio-panel">
              <div className="c-field">
                <label className="c-label">Slide Transition Effect</label>
                <div className="anim-choice-grid anim-choice-grid-4">
                  {[
                    { id: "popup", label: "Pop-Up", desc: "Smooth spring", icon: <Sparkles size={13} /> },
                    { id: "slide", label: "Slide", desc: "Carousel", icon: <MoveHorizontal size={13} /> },
                    { id: "fade", label: "Fade", desc: "Dissolve", icon: <ImageIcon size={13} /> },
                    { id: "zoom", label: "Zoom", desc: "Cinematic", icon: <ZoomIn size={13} /> },
                  ].map((item) => (
                    <div
                      key={item.id}
                      className={`anim-choice-card ${state.heroAnimation === item.id ? "active" : ""}`}
                      onClick={() => actions.setHeroAnimation(item.id)}
                    >
                      <strong className="icon-inline" style={{ justifyContent: "center" }}>
                        {item.icon}
                        <span>{item.label}</span>
                      </strong>
                      <span>{item.desc}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="c-field-row" style={{ marginTop: 10 }}>
                <div className="c-field" style={{ flex: 1 }}>
                  <label className="c-label">Global Slide Font</label>
                  <select
                    className="c-input"
                    value={state.heroFont || "fraunces"}
                    onChange={(e) => {
                      actions.setHeroFont(e.target.value);
                      updateDraftField("fontFamily", e.target.value);
                    }}
                  >
                    {HERO_FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="c-field" style={{ flex: 1 }}>
                  <label className="c-label">
                    Slide Interval: {((state.heroAutoPlaySpeed || 4500) / 1000).toFixed(1)}s
                  </label>
                  <input
                    type="range"
                    min="2000"
                    max="10000"
                    step="500"
                    value={state.heroAutoPlaySpeed || 4500}
                    onChange={(e) => actions.setHeroAutoPlaySpeed(Number(e.target.value))}
                    className="c-range"
                  />
                </div>
              </div>

              <div className="c-switch-row" style={{ marginTop: 8 }}>
                <label className="c-label" style={{ margin: 0 }}>
                  Transition Blur Effect
                </label>
                <div className="c-mini-toggle-group">
                  <button
                    type="button"
                    className={`chip-btn ${!state.heroTransitionBlur ? "chip-active" : ""}`}
                    onClick={() => actions.setHeroTransitionBlur(false)}
                  >
                    Off (Crisp)
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${state.heroTransitionBlur ? "chip-active" : ""}`}
                    onClick={() => actions.setHeroTransitionBlur(true)}
                  >
                    Soft Blur
                  </button>
                </div>
              </div>

              <div className="c-field-row" style={{ marginTop: 10 }}>
                <div className="c-field" style={{ flex: 1 }}>
                  <label className="c-label">
                    Banner Height: {state.heroHeight || 220}px
                  </label>
                  <input
                    type="range"
                    min="170"
                    max="360"
                    step="5"
                    value={state.heroHeight || 220}
                    onChange={(e) =>
                      actions.setHeroDimensions({ heroHeight: Number(e.target.value) })
                    }
                    className="c-range"
                  />
                </div>
                <div className="c-field" style={{ flex: 1 }}>
                  <label className="c-label">Banner Container Fit</label>
                  <div className="c-mini-toggle-group">
                    <button
                      type="button"
                      className={`chip-btn ${state.heroFullBleed !== false ? "chip-active" : ""}`}
                      onClick={() => actions.setHeroDimensions({ heroFullBleed: true })}
                    >
                      Edge-to-Edge
                    </button>
                    <button
                      type="button"
                      className={`chip-btn ${state.heroFullBleed === false ? "chip-active" : ""}`}
                      onClick={() => actions.setHeroDimensions({ heroFullBleed: false })}
                    >
                      Card Inset
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="c-field" style={{ marginTop: 12 }}>
              <div className="c-label-between">
                <label className="c-label">Select Slide to Edit</label>
                <div className="c-mini-toggle-group">
                  <button type="button" className="chip-btn icon-inline" onClick={handleAddSlide}>
                    <Plus size={11} />
                    <span>Add Slide</span>
                  </button>
                  {state.heroSlides.length > 1 && (
                    <button
                      type="button"
                      className="chip-btn chip-danger icon-inline"
                      onClick={handleDeleteSlide}
                    >
                      <Trash2 size={11} />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="slide-selector-row">
                {state.heroSlides.map((s, idx) => (
                  <button
                    key={s.id ?? idx}
                    type="button"
                    className={`slide-select-btn ${editingSlideIdx === idx ? "active" : ""}`}
                    onClick={() => handleSelectSlide(idx)}
                  >
                    Slide {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleHeroSlideSave} className="c-form" style={{ marginTop: 10 }}>
              <div className="c-field">
                <label className="c-label">Slide Theme &amp; Rich Background</label>
                <div className="cat-toggle-row cat-toggle-row-3">
                  {[
                    { id: "chocolate", label: "Chocolate", icon: <Candy size={13} /> },
                    { id: "ghee", label: "Desi Ghee", icon: <Droplets size={13} /> },
                    { id: "combo", label: "Combo", icon: <Sparkles size={13} /> },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`cat-toggle-btn icon-inline ${
                        slideDraft.theme === t.id
                          ? t.id === "ghee"
                            ? "active-ghee"
                            : "active-choco"
                          : ""
                      }`}
                      style={{ justifyContent: "center" }}
                      onClick={() => updateDraftField("theme", t.id)}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
                <div className="preset-img-chips" style={{ marginTop: 6 }}>
                  <span className="preset-label">Rich BG:</span>
                  {HERO_BG_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className="chip-btn"
                      onClick={() => {
                        updateDraftField("bgColor", p.start);
                        updateDraftField("bgColorEnd", p.end);
                      }}
                    >
                      <span
                        className="color-dot-swatch"
                        style={{ background: `linear-gradient(135deg, ${p.start}, ${p.end})` }}
                      />
                      {p.label}
                    </button>
                  ))}
                  {slideDraft.bgColor && (
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => {
                        updateDraftField("bgColor", "");
                        updateDraftField("bgColorEnd", "");
                      }}
                    >
                      Reset Theme
                    </button>
                  )}
                </div>
                <div className="c-color-row" style={{ marginTop: 6 }}>
                  <label className="c-color-item">
                    <span>BG Start</span>
                    <input
                      type="color"
                      value={slideDraft.bgColor || "#040C07"}
                      onChange={(e) => updateDraftField("bgColor", e.target.value)}
                    />
                  </label>
                  <label className="c-color-item">
                    <span>BG End</span>
                    <input
                      type="color"
                      value={slideDraft.bgColorEnd || slideDraft.bgColor || "#0E3120"}
                      onChange={(e) => updateDraftField("bgColorEnd", e.target.value)}
                    />
                  </label>
                </div>
              </div>

              <div className="c-field-row">
                <div className="c-field">
                  <label className="c-label">Brand Tag</label>
                  <input
                    type="text"
                    value={slideDraft.brand}
                    onChange={(e) => updateDraftField("brand", e.target.value)}
                    placeholder="Meltora"
                    className="c-input"
                  />
                </div>
                <div className="c-field">
                  <label className="c-label">Slide Font</label>
                  <select
                    className="c-input"
                    value={slideDraft.fontFamily}
                    onChange={(e) => updateDraftField("fontFamily", e.target.value)}
                  >
                    {HERO_FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="c-field-row">
                <div className="c-field">
                  <label className="c-label">Title (White)</label>
                  <input
                    type="text"
                    value={slideDraft.titleWhite}
                    onChange={(e) => updateDraftField("titleWhite", e.target.value)}
                    placeholder="Leave blank for image-only"
                    className="c-input"
                  />
                </div>
                <div className="c-field">
                  <label className="c-label">Title (Gold)</label>
                  <input
                    type="text"
                    value={slideDraft.titleGold}
                    onChange={(e) => updateDraftField("titleGold", e.target.value)}
                    className="c-input"
                  />
                </div>
              </div>

              <div className="c-field-row">
                <div className="c-field">
                  <label className="c-label">Subtitle Line 1</label>
                  <input
                    type="text"
                    value={slideDraft.line1}
                    onChange={(e) => updateDraftField("line1", e.target.value)}
                    className="c-input"
                  />
                </div>
                <div className="c-field">
                  <label className="c-label">Subtitle Line 2</label>
                  <input
                    type="text"
                    value={slideDraft.line2}
                    onChange={(e) => updateDraftField("line2", e.target.value)}
                    className="c-input"
                  />
                </div>
              </div>

              <div className="c-field">
                <label className="c-label">Text Alignment</label>
                <div className="cat-toggle-row cat-toggle-row-3">
                  {[
                    { id: "left", label: "Left", icon: <AlignLeft size={13} /> },
                    { id: "center", label: "Center", icon: <AlignCenter size={13} /> },
                    { id: "right", label: "Right", icon: <AlignRight size={13} /> },
                  ].map((alignOpt) => (
                    <button
                      key={alignOpt.id}
                      type="button"
                      className={`cat-toggle-btn icon-inline ${
                        (slideDraft.textAlign || "left") === alignOpt.id ? "active-choco" : ""
                      }`}
                      style={{ justifyContent: "center" }}
                      onClick={() => updateDraftField("textAlign", alignOpt.id)}
                    >
                      {alignOpt.icon}
                      <span>{alignOpt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="c-studio-panel c-form">
                <div className="c-label-between">
                  <strong style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                    Hero Product Image &amp; Clarity
                  </strong>
                  <button
                    type="button"
                    className="chip-btn icon-inline"
                    onClick={handleResetClarity}
                  >
                    <Sparkles size={11} />
                    <span>Crisp Defaults</span>
                  </button>
                </div>

                <CloudinaryImageField
                  label="Slide Image URL (Cloudinary)"
                  value={slideDraft.customImageUrl}
                  onChange={(val) => updateDraftField("customImageUrl", val)}
                  onUploadFile={actions.uploadImageToCloudinary} onAiImage={actions.runAiImageAction}
                />

                <div className="c-field">
                  <label className="c-label">Image Display Layout</label>
                  <div className="cat-toggle-row cat-toggle-row-3">
                    <button
                      type="button"
                      className={`cat-toggle-btn icon-inline ${
                        slideDraft.imageLayout === "showcase" ? "active-choco" : ""
                      }`}
                      style={{ justifyContent: "center" }}
                      onClick={() => {
                        updateDraftField("imageLayout", "showcase");
                        updateDraftField("imageFit", "contain");
                      }}
                    >
                      <ImageIcon size={13} />
                      <span>Showcase</span>
                    </button>
                    <button
                      type="button"
                      className={`cat-toggle-btn icon-inline ${
                        slideDraft.imageLayout === "background" ? "active-choco" : ""
                      }`}
                      style={{ justifyContent: "center" }}
                      onClick={() => {
                        updateDraftField("imageLayout", "background");
                        updateDraftField("imageFit", "cover");
                      }}
                    >
                      <Maximize2 size={13} />
                      <span>Background</span>
                    </button>
                    <button
                      type="button"
                      className={`cat-toggle-btn icon-inline ${
                        slideDraft.imageLayout === "full-banner" ? "active-choco" : ""
                      }`}
                      style={{ justifyContent: "center" }}
                      onClick={() => {
                        updateDraftField("imageLayout", "full-banner");
                        updateDraftField("imageFit", "cover");
                      }}
                    >
                      <Maximize2 size={13} />
                      <span>Full Banner</span>
                    </button>
                  </div>
                </div>

                <div className="c-sliders-grid">
                  <div className="c-field">
                    <label className="c-label">Blur: {slideDraft.imageBlur}px</label>
                    <input
                      type="range"
                      min="0"
                      max="12"
                      step="0.5"
                      value={slideDraft.imageBlur}
                      onChange={(e) => updateDraftField("imageBlur", Number(e.target.value))}
                      className="c-range"
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">
                      Visibility / Opacity: {Math.round(slideDraft.imageOpacity * 100)}%
                    </label>
                    <input
                      type="range"
                      min="0.2"
                      max="1"
                      step="0.05"
                      value={slideDraft.imageOpacity}
                      onChange={(e) => updateDraftField("imageOpacity", Number(e.target.value))}
                      className="c-range"
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">
                      Brightness: {Math.round(slideDraft.imageBrightness * 100)}%
                    </label>
                    <input
                      type="range"
                      min="0.5"
                      max="1.5"
                      step="0.05"
                      value={slideDraft.imageBrightness}
                      onChange={(e) => updateDraftField("imageBrightness", Number(e.target.value))}
                      className="c-range"
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">
                      Contrast: {Math.round(slideDraft.imageContrast * 100)}%
                    </label>
                    <input
                      type="range"
                      min="0.7"
                      max="1.5"
                      step="0.05"
                      value={slideDraft.imageContrast}
                      onChange={(e) => updateDraftField("imageContrast", Number(e.target.value))}
                      className="c-range"
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">Zoom / Scale: {slideDraft.imageScale}x</label>
                    <input
                      type="range"
                      min="0.8"
                      max="1.5"
                      step="0.05"
                      value={slideDraft.imageScale}
                      onChange={(e) => updateDraftField("imageScale", Number(e.target.value))}
                      className="c-range"
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">Horizontal Focus: {slideDraft.imagePosX ?? 50}%</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={slideDraft.imagePosX ?? 50}
                      onChange={(e) => updateDraftField("imagePosX", Number(e.target.value))}
                      className="c-range"
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">Vertical Focus: {slideDraft.imagePosY ?? 50}%</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={slideDraft.imagePosY ?? 50}
                      onChange={(e) => updateDraftField("imagePosY", Number(e.target.value))}
                      className="c-range"
                    />
                  </div>
                  {(slideDraft.imageLayout === "background" ||
                    slideDraft.imageLayout === "full-banner") && (
                    <div className="c-field">
                      <label className="c-label">
                        Dark Overlay: {Math.round(slideDraft.overlayOpacity * 100)}%
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="0.9"
                        step="0.05"
                        value={slideDraft.overlayOpacity}
                        onChange={(e) =>
                          updateDraftField("overlayOpacity", Number(e.target.value))
                        }
                        className="c-range"
                      />
                    </div>
                  )}
                </div>

                <div className="c-field-row">
                  <div className="c-field" style={{ flex: 1 }}>
                    <label className="c-label">Image Fit</label>
                    <select
                      className="c-input"
                      value={slideDraft.imageFit}
                      onChange={(e) => updateDraftField("imageFit", e.target.value)}
                    >
                      <option value="cover">Cover (Edge-to-Edge)</option>
                      <option value="contain">Contain (Full Product)</option>
                      <option value="fill">Fill Banner Exact</option>
                    </select>
                  </div>
                  <div className="c-field" style={{ flex: 1 }}>
                    <label className="c-label">Focus Preset</label>
                    <select
                      className="c-input"
                      value={slideDraft.imagePosition}
                      onChange={(e) => updateDraftField("imagePosition", e.target.value)}
                    >
                      <option value="center">Center</option>
                      <option value="right center">Right</option>
                      <option value="left center">Left</option>
                      <option value="top center">Top</option>
                      <option value="bottom center">Bottom</option>
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="c-submit-btn icon-inline"
                style={{ justifyContent: "center" }}
              >
                <Save size={14} />
                <span>Save Slide {editingSlideIdx + 1} Settings</span>
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: SECTIONS & CATEGORIES CUSTOMIZER */}
        {state.customizerTab === "sections" && (
          <div className="c-form">
            <div className="c-field">
              <div className="c-label-between">
                <label className="c-label" style={{ margin: 0 }}>
                  Select Section or Add New Category
                </label>
                <button
                  type="button"
                  className={`chip-btn icon-inline ${
                    activeSectionKey === "__new__" ? "chip-active" : ""
                  }`}
                  onClick={() => setActiveSectionKey("__new__")}
                >
                  <Plus size={11} />
                  <span>Add Category</span>
                </button>
              </div>
              <div className="cat-toggle-row cat-toggle-wrap">
                {orderedSectionList.map(([catKey, sec], sIdx) => (
                  <div key={catKey} className="sec-pill-order-wrap">
                    <button
                      type="button"
                      className={`cat-toggle-btn icon-inline ${
                        activeSectionKey === catKey
                          ? catKey === "ghee"
                            ? "active-ghee"
                            : "active-choco"
                          : ""
                      }`}
                      style={{ justifyContent: "center", flex: 1 }}
                      onClick={() => setActiveSectionKey(catKey)}
                    >
                      {catKey === "ghee" ? (
                        <Droplets size={14} />
                      ) : catKey === "chocolate" ? (
                        <Candy size={14} />
                      ) : (
                        <Sparkles size={14} />
                      )}
                      <span>{sec.cardTitle || catKey}</span>
                    </button>
                    <button
                      type="button"
                      className="chip-btn"
                      disabled={sIdx === 0}
                      onClick={() => handleMoveSectionDraft(catKey, "up")}
                      title="Move Up"
                    >
                      <ArrowUp size={11} />
                    </button>
                    <button
                      type="button"
                      className="chip-btn"
                      disabled={sIdx === orderedSectionList.length - 1}
                      onClick={() => handleMoveSectionDraft(catKey, "down")}
                      title="Move Down"
                    >
                      <ArrowDown size={11} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {activeSectionKey === "__new__" ? (
              <form onSubmit={handleCreateCustomCategory} className="c-studio-panel c-form">
                <strong className="icon-inline" style={{ fontSize: 12.5, color: "var(--choco-rich)" }}>
                  <Plus size={14} />
                  <span>Create New Store Category (e.g. Cookies, Dry Fruits, Honey)</span>
                </strong>

                <div className="c-field-row">
                  <div className="c-field">
                    <label className="c-label">Category Name</label>
                    <input
                      type="text"
                      value={newCatForm.name}
                      onChange={(e) => setNewCatForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="e.g. Cookies"
                      className="c-input"
                      required
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">Card Tagline</label>
                    <input
                      type="text"
                      value={newCatForm.cardSubtitle}
                      onChange={(e) => setNewCatForm((p) => ({ ...p, cardSubtitle: e.target.value }))}
                      placeholder="e.g. Crisp Butter Cookies"
                      className="c-input"
                    />
                  </div>
                </div>

                <div className="c-field">
                  <label className="c-label">Section Subtitle</label>
                  <input
                    type="text"
                    value={newCatForm.subtitle}
                    onChange={(e) => setNewCatForm((p) => ({ ...p, subtitle: e.target.value }))}
                    placeholder="Freshly baked artisanal flavours..."
                    className="c-input"
                  />
                </div>

                <CloudinaryImageField
                  label="Category Card Photo (Upload / AI / Album)"
                  value={newCatForm.imageUrl}
                  onChange={(url) => setNewCatForm((p) => ({ ...p, imageUrl: url }))}
                  onUploadFile={actions.uploadImageToCloudinary}
                  onAiImage={actions.runAiImageAction}
                  defaultAiPrompt={`Appetizing luxury studio photo for ${newCatForm.name || "artisanal cookies"}`}
                />

                <button
                  type="submit"
                  className="c-submit-btn icon-inline"
                  style={{ justifyContent: "center" }}
                >
                  <Plus size={14} />
                  <span>Create Category &amp; Section Live</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleSaveSections} className="c-form">
                {activeSectionKey !== "chocolate" && activeSectionKey !== "ghee" && (
                  <div className="c-switch-row">
                    <span className="c-help-text" style={{ margin: 0 }}>
                      Custom category: <strong>{activeSectionKey}</strong>
                    </span>
                    <button
                      type="button"
                      className="chip-btn chip-danger icon-inline"
                      onClick={() => handleDeleteCustomCategory(activeSectionKey)}
                    >
                      <Trash2 size={11} />
                      <span>Delete Category</span>
                    </button>
                  </div>
                )}

                <div className="c-switch-row">
                  <label className="c-label" style={{ margin: 0 }}>
                    Show Section on Storefront
                  </label>
                  <div className="c-mini-toggle-group">
                    <button
                      type="button"
                      className={`chip-btn ${currentSec.visible !== false ? "chip-active" : ""}`}
                      onClick={() => updateCurrentSection("visible", true)}
                    >
                      Visible
                    </button>
                    <button
                      type="button"
                      className={`chip-btn ${currentSec.visible === false ? "chip-danger" : ""}`}
                      onClick={() => updateCurrentSection("visible", false)}
                    >
                      Hidden
                    </button>
                  </div>
                </div>

                <div className="c-field">
                  <label className="c-label">Section Heading</label>
                  <input
                    type="text"
                    value={currentSec.title || ""}
                    onChange={(e) => updateCurrentSection("title", e.target.value)}
                    className="c-input"
                    required
                  />
                </div>

                <div className="c-field">
                  <label className="c-label">Section Subtitle / Tagline</label>
                  <input
                    type="text"
                    value={currentSec.subtitle || ""}
                    onChange={(e) => updateCurrentSection("subtitle", e.target.value)}
                    placeholder="Short rich highlight..."
                    className="c-input"
                  />
                </div>

                <div className="c-field-row">
                  <div className="c-field">
                    <label className="c-label">Category Card Title</label>
                    <input
                      type="text"
                      value={currentSec.cardTitle || ""}
                      onChange={(e) => updateCurrentSection("cardTitle", e.target.value)}
                      className="c-input"
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">Category Card Subtitle</label>
                    <input
                      type="text"
                      value={currentSec.cardSubtitle || ""}
                      onChange={(e) => updateCurrentSection("cardSubtitle", e.target.value)}
                      className="c-input"
                    />
                  </div>
                </div>

                <CloudinaryImageField
                  label="Category Card Photo (Upload / AI / Album)"
                  value={currentSec.imageUrl || ""}
                  onChange={(url) => updateCurrentSection("imageUrl", url)}
                  onUploadFile={actions.uploadImageToCloudinary}
                  onAiImage={actions.runAiImageAction}
                  defaultAiPrompt={`Studio macro photo for ${currentSec.cardTitle || activeSectionKey}`}
                />

            <div className="c-field">
              <label className="c-label icon-inline">
                <Palette size={13} />
                <span>Rich Theme Style</span>
              </label>
              <div className="theme-preset-grid">
                {secThemePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`theme-preset-btn ${
                      currentSec.theme === preset.id ? "active" : ""
                    }`}
                    onClick={() => updateCurrentSection("theme", preset.id)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {currentSec.theme === "custom" && (
              <div className="c-studio-panel">
                <label className="c-label">Custom Section Colors</label>
                <div className="c-color-row" style={{ marginTop: 6 }}>
                  <label className="c-color-item">
                    <span>BG Start</span>
                    <input
                      type="color"
                      value={currentSec.customBg || "#040C07"}
                      onChange={(e) => updateCurrentSection("customBg", e.target.value)}
                    />
                  </label>
                  <label className="c-color-item">
                    <span>BG End</span>
                    <input
                      type="color"
                      value={currentSec.customBgEnd || "#0E2F1E"}
                      onChange={(e) => updateCurrentSection("customBgEnd", e.target.value)}
                    />
                  </label>
                  <label className="c-color-item">
                    <span>Accent</span>
                    <input
                      type="color"
                      value={currentSec.customAccent || "#F8CA49"}
                      onChange={(e) => updateCurrentSection("customAccent", e.target.value)}
                    />
                  </label>
                  <label className="c-color-item">
                    <span>Text</span>
                    <input
                      type="color"
                      value={currentSec.customText || "#FFFFFF"}
                      onChange={(e) => updateCurrentSection("customText", e.target.value)}
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="c-field">
              <label className="c-label">Item Card Theme Style</label>
              <div className="theme-preset-grid">
                {[
                  { id: "match", label: "Match Section Theme" },
                  { id: "dark-luxury", label: "Dark Obsidian Gold" },
                  { id: "warm-ivory", label: "Warm Ivory Gold" },
                  { id: "crisp-white", label: "Crisp White" },
                  { id: "custom", label: "Custom Card Colors" },
                ].map((cStyle) => (
                  <button
                    key={cStyle.id}
                    type="button"
                    className={`theme-preset-btn ${
                      (currentSec.cardStyle || "match") === cStyle.id ? "active" : ""
                    }`}
                    onClick={() => updateCurrentSection("cardStyle", cStyle.id)}
                  >
                    {cStyle.label}
                  </button>
                ))}
              </div>
            </div>

            {currentSec.cardStyle === "custom" && (
              <div className="c-studio-panel">
                <label className="c-label">Custom Card Colors</label>
                <div className="c-color-row" style={{ marginTop: 6 }}>
                  <label className="c-color-item">
                    <span>Card BG</span>
                    <input
                      type="color"
                      value={currentSec.cardBg || "#092116"}
                      onChange={(e) => updateCurrentSection("cardBg", e.target.value)}
                    />
                  </label>
                  <label className="c-color-item">
                    <span>Card Text</span>
                    <input
                      type="color"
                      value={currentSec.cardText || "#FFFFFF"}
                      onChange={(e) => updateCurrentSection("cardText", e.target.value)}
                    />
                  </label>
                  <label className="c-color-item">
                    <span>Border/Gold</span>
                    <input
                      type="color"
                      value={currentSec.cardBorder || "#F8CA49"}
                      onChange={(e) => updateCurrentSection("cardBorder", e.target.value)}
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="c-field">
              <label className="c-label">Text &amp; Title Alignment</label>
              <div className="cat-toggle-row cat-toggle-row-3">
                {[
                  { id: "left", label: "Left", icon: <AlignLeft size={13} /> },
                  { id: "center", label: "Center", icon: <AlignCenter size={13} /> },
                  { id: "right", label: "Right", icon: <AlignRight size={13} /> },
                ].map((alignOpt) => (
                  <button
                    key={alignOpt.id}
                    type="button"
                    className={`cat-toggle-btn icon-inline ${
                      (currentSec.textAlign || "center") === alignOpt.id ? "active-choco" : ""
                    }`}
                    style={{ justifyContent: "center" }}
                    onClick={() => updateCurrentSection("textAlign", alignOpt.id)}
                  >
                    {alignOpt.icon}
                    <span>{alignOpt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="c-field">
              <label className="c-label">Products Layout</label>
              <div className="cat-toggle-row">
                <button
                  type="button"
                  className={`cat-toggle-btn icon-inline ${
                    currentSec.layout !== "grid" ? "active-choco" : ""
                  }`}
                  style={{ justifyContent: "center" }}
                  onClick={() => updateCurrentSection("layout", "scroll")}
                >
                  <MoveHorizontal size={13} />
                  <span>Horizontal Scroll</span>
                </button>
                <button
                  type="button"
                  className={`cat-toggle-btn icon-inline ${
                    currentSec.layout === "grid" ? "active-choco" : ""
                  }`}
                  style={{ justifyContent: "center" }}
                  onClick={() => updateCurrentSection("layout", "grid")}
                >
                  <LayoutGrid size={13} />
                  <span>2-Column Grid</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="c-submit-btn icon-inline"
              style={{ justifyContent: "center" }}
            >
              <Save size={14} />
              <span>Save Section Changes</span>
            </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 5: CLOUDINARY & WHATSAPP SETUP */}
        {state.customizerTab === "whatsappSettings" && (
          <form onSubmit={handleSaveSettings} className="c-form">
            <div className="c-studio-panel c-form">
              <strong className="icon-inline" style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                <Cloud size={14} />
                <span>Cloudinary Upload Setup</span>
              </strong>
              <div className="c-field-row">
                <div className="c-field">
                  <label className="c-label">Cloud Name</label>
                  <input
                    type="text"
                    value={cloudName}
                    onChange={(e) => setCloudName(e.target.value)}
                    placeholder="e.g. dxyz123abc"
                    className="c-input"
                  />
                </div>
                <div className="c-field">
                  <label className="c-label">Upload Preset (Unsigned)</label>
                  <input
                    type="text"
                    value={uploadPreset}
                    onChange={(e) => setUploadPreset(e.target.value)}
                    placeholder="e.g. meltora_unsigned"
                    className="c-input"
                  />
                </div>
              </div>
            </div>

            <div className="c-field">
              <label className="c-label">WhatsApp Redirect Strategy</label>
              <div className="cat-toggle-row">
                <button
                  type="button"
                  className={`cat-toggle-btn icon-inline ${routingMode === "category" ? "active-choco" : ""}`}
                  style={{ justifyContent: "center" }}
                  onClick={() => setRoutingMode("category")}
                >
                  <Smartphone size={13} />
                  <span>Separate Numbers</span>
                </button>
                <button
                  type="button"
                  className={`cat-toggle-btn icon-inline ${routingMode === "group" ? "active-ghee" : ""}`}
                  style={{ justifyContent: "center" }}
                  onClick={() => setRoutingMode("group")}
                >
                  <Users size={13} />
                  <span>Combined Group</span>
                </button>
              </div>
            </div>

            <div className="c-field">
              <label className="c-label icon-inline">
                <Candy size={13} />
                <span>Chocolate WhatsApp Number</span>
              </label>
              <input
                type="text"
                value={chocoWa}
                onChange={(e) => setChocoWa(e.target.value)}
                placeholder="919876543210"
                className="c-input"
              />
            </div>

            <div className="c-field">
              <label className="c-label icon-inline">
                <Droplets size={13} />
                <span>Desi Ghee WhatsApp Number</span>
              </label>
              <input
                type="text"
                value={gheeWa}
                onChange={(e) => setGheeWa(e.target.value)}
                placeholder="919876543211"
                className="c-input"
              />
            </div>

            <div className="c-field">
              <label className="c-label icon-inline">
                <Users size={13} />
                <span>Combined WhatsApp Group Link</span>
              </label>
              <input
                type="url"
                value={groupLink}
                onChange={(e) => setGroupLink(e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="c-input"
              />
            </div>

            <div className="c-field-row">
              <div className="c-field">
                <label className="c-label icon-inline">
                  <Phone size={12} />
                  <span>Direct Call Number</span>
                </label>
                <input
                  type="text"
                  value={callNum}
                  onChange={(e) => setCallNum(e.target.value)}
                  placeholder="+919876543210"
                  className="c-input"
                />
              </div>
              <div className="c-field">
                <label className="c-label">Display Label</label>
                <input
                  type="text"
                  value={callDisp}
                  onChange={(e) => setCallDisp(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="c-input"
                />
              </div>
            </div>

            <div className="c-studio-panel c-form">
              <div className="c-label-between">
                <strong className="icon-inline" style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                  <KeyRound size={14} />
                  <span>Gemini AI API Key (Admin Only)</span>
                </strong>
                <span
                  className={`chip-btn ${state.geminiConfigured ? "chip-active" : ""}`}
                  style={{ fontSize: 10, cursor: "default" }}
                >
                  {state.geminiConfigured ? "Configured" : "Not Set"}
                </span>
              </div>
              <div className="c-field">
                <label className="c-label">
                  {state.geminiConfigured
                    ? "Enter a new key to replace existing Gemini key (kept private in MongoDB)"
                    : "Paste your Google Gemini API Key (or set GEMINI_API_KEY in backend/.env)"}
                </label>
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  autoComplete="off"
                  className="c-input"
                />
              </div>
            </div>

            <button
              type="submit"
              className="c-submit-btn icon-inline"
              style={{ justifyContent: "center" }}
            >
              <Save size={14} />
              <span>Save Setup, Gemini &amp; WhatsApp Settings</span>
            </button>
          </form>
        )}

        {/* TAB 6: DYNAMIC SEASONS, FESTIVALS & FULL-SITE THEME CUSTOMIZER */}
        {state.customizerTab === "siteTheme" && (
          <form onSubmit={handleSaveSiteConfig} className="c-form">
            <div className="c-studio-panel c-form">
              <div className="c-label-between">
                <strong className="icon-inline" style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                  <Sun size={14} />
                  <span>Seasons &amp; Festivals Presets (Instant Switch)</span>
                </strong>
                <span className="chip-btn chip-active" style={{ fontSize: 10, cursor: "default" }}>
                  {siteDraft.seasonLabel || "Custom"}
                </span>
              </div>

              <div className="season-preset-grid">
                {SEASONAL_THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`season-preset-card ${
                      siteDraft.themeId === preset.id ? "active" : ""
                    }`}
                    onClick={() => handleApplySeasonPreset(preset.id)}
                  >
                    <div className="season-swatches">
                      {preset.preview.map((hex, i) => (
                        <span key={i} style={{ background: hex }} />
                      ))}
                    </div>
                    <div className="season-preset-meta">
                      <strong>{preset.name}</strong>
                      <span>{preset.category}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="c-studio-panel c-form">
              <div className="c-label-between" style={{ flexWrap: "wrap", gap: 6 }}>
                <strong className="icon-inline" style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                  <Sparkles size={14} />
                  <span>{LUXURY_THEME_COUNT.toLocaleString()}+ Dynamic Luxury Themes</span>
                </strong>
                <button
                  type="button"
                  className="chip-btn chip-active icon-inline"
                  onClick={handleApplyNextLuxuryTheme}
                >
                  <RefreshCw size={11} />
                  <span>Switch Luxury Theme</span>
                </button>
              </div>

              <div className="luxury-toolbar-row">
                <input
                  type="search"
                  value={luxQuery}
                  onChange={(e) => {
                    setLuxQuery(e.target.value);
                    setLuxPage(1);
                  }}
                  placeholder={`Search ${LUXURY_THEME_COUNT}+ themes (White, Gold, Emerald, Rose, #0012...)`}
                  className="c-input"
                  style={{ flex: 1 }}
                />
              </div>

              <div className="luxury-filter-row">
                {LUXURY_MOOD_FILTERS.map((moodName) => (
                  <button
                    key={moodName}
                    type="button"
                    className={`chip-btn ${luxMood === moodName ? "chip-active" : ""}`}
                    onClick={() => {
                      setLuxMood(moodName);
                      setLuxPage(1);
                    }}
                  >
                    {moodName === "all" ? `All (${LUXURY_THEME_COUNT})` : moodName}
                  </button>
                ))}
              </div>

              <div className="luxury-grid">
                {luxuryResults.items.map((lux) => (
                  <button
                    key={lux.id}
                    type="button"
                    className={`season-preset-card ${
                      siteDraft.themeId === `lux-${lux.code.slice(1)}` ? "active" : ""
                    }`}
                    onClick={() => actions.applyLuxuryTheme(lux)}
                  >
                    <div className="season-swatches">
                      {lux.preview.map((hex, i) => (
                        <span key={i} style={{ background: hex }} />
                      ))}
                    </div>
                    <div className="season-preset-meta">
                      <strong>
                        {lux.code} {lux.name}
                      </strong>
                      <span>
                        {lux.mood} • {lux.subtitle}
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="luxury-pager-row">
                <span>
                  Showing {luxuryResults.items.length} of {luxuryResults.total} themes
                </span>
                <div className="c-mini-toggle-group">
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={luxuryResults.page <= 1}
                    onClick={() => setLuxPage((p) => Math.max(1, p - 1))}
                  >
                    Prev
                  </button>
                  <span>
                    {luxuryResults.page} / {luxuryResults.totalPages}
                  </span>
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={luxuryResults.page >= luxuryResults.totalPages}
                    onClick={() => setLuxPage((p) => Math.min(luxuryResults.totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>

            <div className="c-studio-panel c-form">
              <strong className="icon-inline" style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                <Palette size={14} />
                <span>Brand, Promo Ribbon &amp; Typography</span>
              </strong>

              <div className="c-field-row">
                <div className="c-field">
                  <label className="c-label">Brand Name</label>
                  <input
                    type="text"
                    value={siteDraft.brandName || ""}
                    onChange={(e) => updateSiteField("brandName", e.target.value)}
                    className="c-input"
                  />
                </div>
                <div className="c-field">
                  <label className="c-label">Brand Tagline</label>
                  <input
                    type="text"
                    value={siteDraft.brandTagline || ""}
                    onChange={(e) => updateSiteField("brandTagline", e.target.value)}
                    className="c-input"
                  />
                </div>
              </div>

              <div className="c-field-row">
                <div className="c-field">
                  <label className="c-label">Season / Occasion Badge</label>
                  <input
                    type="text"
                    value={siteDraft.seasonLabel || ""}
                    onChange={(e) => updateSiteField("seasonLabel", e.target.value)}
                    className="c-input"
                  />
                </div>
                <div className="c-field">
                  <label className="c-label">Site Font</label>
                  <select
                    className="c-input"
                    value={siteDraft.fontFamily || "poppins"}
                    onChange={(e) => updateSiteField("fontFamily", e.target.value)}
                  >
                    <option value="poppins">Poppins (Modern Clean)</option>
                    <option value="outfit">Outfit (Gen-Z Smooth)</option>
                    <option value="fraunces">Fraunces (Artisanal Serif)</option>
                    <option value="cormorant">Cormorant (Luxury Editorial)</option>
                    <option value="cinzel">Cinzel (Royal Display)</option>
                    <option value="playfair">Playfair (Classic Heritage)</option>
                  </select>
                </div>
              </div>

              <div className="c-switch-row">
                <label className="c-label" style={{ margin: 0 }}>
                  Festival Announcement Bar
                </label>
                <div className="c-mini-toggle-group">
                  <button
                    type="button"
                    className={`chip-btn ${siteDraft.promoBarEnabled ? "chip-active" : ""}`}
                    onClick={() => updateSiteField("promoBarEnabled", true)}
                  >
                    Shown
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${!siteDraft.promoBarEnabled ? "chip-danger" : ""}`}
                    onClick={() => updateSiteField("promoBarEnabled", false)}
                  >
                    Hidden
                  </button>
                </div>
              </div>

              {siteDraft.promoBarEnabled && (
                <div className="c-field">
                  <label className="c-label">Announcement Text</label>
                  <input
                    type="text"
                    value={siteDraft.promoBarText || ""}
                    onChange={(e) => updateSiteField("promoBarText", e.target.value)}
                    className="c-input"
                  />
                </div>
              )}

              <div className="c-field">
                <label className="c-label">
                  Card Corner Roundness: {siteDraft.cardRadius ?? 24}px
                </label>
                <input
                  type="range"
                  min="10"
                  max="32"
                  step="1"
                  value={siteDraft.cardRadius ?? 24}
                  onChange={(e) => updateSiteField("cardRadius", Number(e.target.value))}
                  className="c-range"
                />
              </div>
            </div>

            <div className="c-studio-panel c-form">
              <strong style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                Full-App Palette (Top-to-Bottom)
              </strong>
              <div className="c-color-row">
                <label className="c-color-item">
                  <span>Outer BG</span>
                  <input
                    type="color"
                    value={siteDraft.pageOuterBg || "#020604"}
                    onChange={(e) => updateSiteField("pageOuterBg", e.target.value)}
                  />
                </label>
                <label className="c-color-item">
                  <span>Page BG</span>
                  <input
                    type="color"
                    value={siteDraft.pageBg || "#F6FAF7"}
                    onChange={(e) => updateSiteField("pageBg", e.target.value)}
                  />
                </label>
                <label className="c-color-item">
                  <span>Header Top</span>
                  <input
                    type="color"
                    value={siteDraft.headerBgStart || "#0B2217"}
                    onChange={(e) => updateSiteField("headerBgStart", e.target.value)}
                  />
                </label>
                <label className="c-color-item">
                  <span>Header End</span>
                  <input
                    type="color"
                    value={siteDraft.headerBgEnd || "#040E09"}
                    onChange={(e) => updateSiteField("headerBgEnd", e.target.value)}
                  />
                </label>
                <label className="c-color-item">
                  <span>Gold Accent</span>
                  <input
                    type="color"
                    value={siteDraft.accentGold || "#F8CA49"}
                    onChange={(e) => updateSiteField("accentGold", e.target.value)}
                  />
                </label>
                <label className="c-color-item">
                  <span>Text Dark</span>
                  <input
                    type="color"
                    value={siteDraft.textPrimary || "#091B12"}
                    onChange={(e) => updateSiteField("textPrimary", e.target.value)}
                  />
                </label>
                <label className="c-color-item">
                  <span>Footer Top</span>
                  <input
                    type="color"
                    value={siteDraft.footerBgStart || "#0A2015"}
                    onChange={(e) => updateSiteField("footerBgStart", e.target.value)}
                  />
                </label>
                <label className="c-color-item">
                  <span>Footer Wave</span>
                  <input
                    type="color"
                    value={siteDraft.footerWaveColor || "#0F3D24"}
                    onChange={(e) => updateSiteField("footerWaveColor", e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="c-studio-panel c-form">
              <strong style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                Storefront Blocks Visibility &amp; Copy
              </strong>

              {[
                { key: "heroBannerVisible", label: "Hero Banner Block" },
                { key: "categoryGridVisible", label: "Category Cards Grid" },
                { key: "waBannerVisible", label: "QR & WhatsApp Banner" },
                { key: "footerVisible", label: "Website Footer" },
              ].map((blk) => (
                <div key={blk.key} className="c-switch-row">
                  <label className="c-label" style={{ margin: 0 }}>
                    {blk.label}
                  </label>
                  <div className="c-mini-toggle-group">
                    <button
                      type="button"
                      className={`chip-btn ${siteDraft[blk.key] !== false ? "chip-active" : ""}`}
                      onClick={() => updateSiteField(blk.key, true)}
                    >
                      Visible
                    </button>
                    <button
                      type="button"
                      className={`chip-btn ${siteDraft[blk.key] === false ? "chip-danger" : ""}`}
                      onClick={() => updateSiteField(blk.key, false)}
                    >
                      Hidden
                    </button>
                  </div>
                </div>
              ))}

              <div className="c-field-row">
                <div className="c-field">
                  <label className="c-label">WhatsApp Box Heading</label>
                  <input
                    type="text"
                    value={siteDraft.waBannerHeading || ""}
                    onChange={(e) => updateSiteField("waBannerHeading", e.target.value)}
                    className="c-input"
                  />
                </div>
                <div className="c-field">
                  <label className="c-label">Highlight Text</label>
                  <input
                    type="text"
                    value={siteDraft.waBannerHighlight || ""}
                    onChange={(e) => updateSiteField("waBannerHighlight", e.target.value)}
                    className="c-input"
                  />
                </div>
              </div>

              <div className="c-field-row">
                <div className="c-field">
                  <label className="c-label">Footer Copyright</label>
                  <input
                    type="text"
                    value={siteDraft.footerNote || ""}
                    onChange={(e) => updateSiteField("footerNote", e.target.value)}
                    className="c-input"
                  />
                </div>
                <div className="c-field">
                  <label className="c-label">Footer Tag Note</label>
                  <input
                    type="text"
                    value={siteDraft.footerSubNote || ""}
                    onChange={(e) => updateSiteField("footerSubNote", e.target.value)}
                    className="c-input"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="c-submit-btn icon-inline"
              style={{ justifyContent: "center" }}
            >
              <Save size={14} />
              <span>Save Full-Site Theme &amp; Sync Live</span>
            </button>
          </form>
        )}

        {/* TAB 7: EXCLUSIVE ADMIN GEMINI AI STUDIO */}
        {state.customizerTab === "aiStudio" && state.isAdmin && state.adminAuthenticated && (
          <div className="c-form">
            <div className="c-studio-panel ai-studio-card c-form">
              <div className="c-label-between">
                <strong className="icon-inline" style={{ fontSize: 12.5, color: "#0B2217" }}>
                  <Bot size={15} />
                  <span>MeltOra AI Architect (Admin Only)</span>
                </strong>
                <span
                  className={`chip-btn ${state.geminiConfigured ? "chip-active" : "chip-danger"}`}
                  style={{ fontSize: 10, cursor: "default" }}
                >
                  {state.geminiConfigured ? "MeltOra AI Ready" : "API Key Needed"}
                </span>
              </div>

              {!state.geminiConfigured && (
                <div className="ai-key-inline-box">
                  <p className="c-hint-note">
                    Paste your Gemini API key to activate real-time Hindi/English voice &amp; text AI customization:
                  </p>
                  <div className="c-field-row">
                    <input
                      type="password"
                      value={geminiKeyInput}
                      onChange={(e) => setGeminiKeyInput(e.target.value)}
                      placeholder="AIzaSy..."
                      className="c-input"
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      className="cloudinary-upload-btn"
                      onClick={async () => {
                        if (!geminiKeyInput.trim()) return;
                        const ok = await actions.saveGeminiApiKey(geminiKeyInput);
                        if (ok) setGeminiKeyInput("");
                      }}
                    >
                      Save Key
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleRunAiSubmit} className="c-form">
                <div className="c-label-between">
                  <label className="c-label" style={{ margin: 0 }}>
                    Write Command / Text Command
                  </label>
                  <div className="c-mini-toggle-group">
                    <button
                      type="button"
                      className={`chip-btn ${voiceLang === "hi-IN" ? "chip-active" : ""}`}
                      onClick={() => setVoiceLang("hi-IN")}
                    >
                      Hindi
                    </button>
                    <button
                      type="button"
                      className={`chip-btn ${voiceLang === "bn-IN" ? "chip-active" : ""}`}
                      onClick={() => setVoiceLang("bn-IN")}
                    >
                      Bengali
                    </button>
                    <button
                      type="button"
                      className={`chip-btn ${voiceLang === "en-IN" ? "chip-active" : ""}`}
                      onClick={() => setVoiceLang("en-IN")}
                    >
                      English
                    </button>
                  </div>
                </div>

                <div className="c-label-between">
                  <button
                    type="button"
                    className={`chip-btn icon-inline ${autoSpeakReply ? "chip-active" : ""}`}
                    onClick={() => {
                      if (autoSpeakReply) stopSpeaking();
                      setAutoSpeakReply((v) => !v);
                    }}
                  >
                    {autoSpeakReply ? <Volume2 size={11} /> : <VolumeX size={11} />}
                    <span>{autoSpeakReply ? "Spoken Reply: ON" : "Spoken Reply: Muted"}</span>
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${autoSendVoice ? "chip-active" : ""}`}
                    onClick={() => setAutoSendVoice((v) => !v)}
                  >
                    {autoSendVoice ? "Voice Auto-Send: ON" : "Voice Auto-Send: OFF"}
                  </button>
                </div>

                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Write or speak in Hindi, Bengali (বাংলা), or English... e.g. Diwali festival theme lagao aur Chocolate cards gold karo"
                  className="c-input ai-prompt-textarea"
                />

                <div className="ai-command-bar">
                  <button
                    type="button"
                    className={`ai-mic-icon-btn ${isListening ? "listening" : ""}`}
                    onClick={handleToggleVoice}
                    title={isListening ? "Stop Mic" : "Start Continuous Voice Mic"}
                    aria-label={isListening ? "Stop Voice Mic" : "Start Voice Mic"}
                  >
                    {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                  </button>
                  {isListening && (
                    <span className="ai-listening-pill">Listening ({voiceLang.split("-")[0].toUpperCase()})...</span>
                  )}
                  <button
                    type="submit"
                    className="c-submit-btn ai-send-btn icon-inline"
                    disabled={state.aiBusy || !aiPrompt.trim()}
                  >
                    {state.aiBusy ? (
                      <>
                        <Loader2 size={14} className="spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <SendHorizontal size={14} />
                        <span>Send</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {state.aiHistory[0] && (
                <div className="ai-latest-reply-box">
                  <div className="c-label-between">
                    <strong style={{ fontSize: 11, color: "#0B2217" }}>
                      MeltOra AI Reply (Text &amp; Spoken)
                    </strong>
                    <button
                      type="button"
                      className={`chip-btn icon-inline ${isSpeaking ? "chip-active" : ""}`}
                      onClick={() =>
                        isSpeaking
                          ? stopSpeaking()
                          : speakText(state.aiHistory[0].summary, voiceLang)
                      }
                    >
                      {isSpeaking ? <VolumeX size={11} /> : <Volume2 size={11} />}
                      <span>{isSpeaking ? "Stop" : "Listen"}</span>
                    </button>
                  </div>
                  <p className="ai-latest-reply-text">{state.aiHistory[0].summary}</p>
                  {state.aiHistory[0].appliedChanges?.length > 0 && (
                    <div className="ai-history-tags">
                      {state.aiHistory[0].appliedChanges.map((tag, idx) => (
                        <span key={idx}>{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="ai-quick-chips">
                {[
                  "Kitne orders aaye aur latest order ka status kya hai?",
                  "Classic Dark Chocolate ke liye luxury studio photo generate karke laga do",
                  "Product photo ka background remove karke saaf white studio look lagao",
                  "Diwali golden festival theme lagao aur promo banner ON karo",
                ].map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="chip-btn"
                    onClick={() => {
                      setAiPrompt(sample);
                    }}
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {state.aiError && <div className="admin-error-alert">{state.aiError}</div>}
            </div>

            {/* Live Backend & Incoming Orders Monitor */}
            <div className="c-studio-panel c-form">
              <div className="c-label-between">
                <strong className="icon-inline" style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                  <Activity size={13} />
                  <span>Live Orders &amp; Backend Monitor</span>
                </strong>
                <div className="c-mini-toggle-group">
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={actions.openOrdersModal}
                  >
                    View Orders
                  </button>
                  <button
                    type="button"
                    className="chip-btn icon-inline"
                    onClick={actions.fetchBackendMetrics}
                  >
                    <RefreshCw size={11} />
                    <span>Check</span>
                  </button>
                </div>
              </div>
              {state.backendMetrics?.latestOrder && (
                <div className="latest-order-live-pill">
                  <span>
                    Latest: <strong>{state.backendMetrics.latestOrder.orderCode}</strong> •{" "}
                    {state.backendMetrics.latestOrder.customerName} (
                    {state.backendMetrics.latestOrder.productName})
                  </span>
                  <strong>{state.backendMetrics.latestOrder.status || "Pending"}</strong>
                </div>
              )}
              <div className="backend-metrics-grid">
                <div className="metric-box">
                  <span>Orders</span>
                  <strong>
                    {state.backendMetrics?.counts?.orders ?? state.savedOrders.length} (
                    {state.backendMetrics?.counts?.pendingOrders ?? 0} pending)
                  </strong>
                </div>
                <div className="metric-box">
                  <span>DB Latency</span>
                  <strong>
                    {state.backendMetrics?.dbLatencyMs !== undefined
                      ? `${state.backendMetrics.dbLatencyMs} ms`
                      : "—"}
                  </strong>
                </div>
                <div className="metric-box">
                  <span>Cache</span>
                  <strong>{state.backendMetrics?.cacheWarm ? "Warm" : "Synced"}</strong>
                </div>
                <div className="metric-box">
                  <span>Store Ver</span>
                  <strong>{String(state.storeVersion || 1).slice(-5)}</strong>
                </div>
              </div>
            </div>

            {state.aiHistory.length > 0 && (
              <div className="c-studio-panel c-form">
                <strong style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                  Recent MeltOra AI Customizations
                </strong>
                <div className="ai-history-list">
                  {state.aiHistory.map((item) => (
                    <div key={item.id} className="ai-history-item">
                      <div className="c-label-between">
                        <div className="ai-history-prompt">"{item.prompt}"</div>
                        <button
                          type="button"
                          className="chip-btn icon-inline"
                          style={{ padding: "2px 6px", fontSize: 9.5 }}
                          onClick={() => speakText(item.summary, voiceLang)}
                          title="Listen spoken summary"
                        >
                          <Volume2 size={10} />
                          <span>Speak</span>
                        </button>
                      </div>
                      <div className="ai-history-summary">{item.summary}</div>
                      {item.appliedChanges?.length > 0 && (
                        <div className="ai-history-tags">
                          {item.appliedChanges.map((tag, idx) => (
                            <span key={idx}>{tag}</span>
                          ))}
                          {item.latencyMs && <span>{item.latencyMs}ms</span>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 8: DEDICATED AI TRAINING & KNOWLEDGE STUDIO */}
        {state.customizerTab === "aiTrain" && state.isAdmin && state.adminAuthenticated && (
          <form onSubmit={handleSaveTraining} className="c-form">
            <div className="c-studio-panel c-form">
              <strong className="icon-inline" style={{ fontSize: 12.5, color: "var(--choco-rich)" }}>
                <BookOpen size={14} />
                <span>Train Customer &amp; Admin MeltOra AI</span>
              </strong>
              <p className="c-hint-note">
                Teach your AI store policies, purity stories, pricing offers, and customer answers. Both Admin AI and Customer Assistant learn this immediately after saving.
              </p>

              <div className="c-field">
                <label className="c-label">Brand Story &amp; Core Purity Facts</label>
                <textarea
                  rows={3}
                  value={activeTraining.brandStory || ""}
                  onChange={(e) => updateTrainingField("brandStory", e.target.value)}
                  placeholder="Describe MeltOra origin, Bilona process, artisanal cocoa quality..."
                  className="c-input ai-prompt-textarea"
                />
              </div>

              <div className="c-field">
                <label className="c-label">AI Reply Style / Tone</label>
                <input
                  type="text"
                  value={activeTraining.aiTone || ""}
                  onChange={(e) => updateTrainingField("aiTone", e.target.value)}
                  placeholder="e.g. warm, luxurious, honest, concise"
                  className="c-input"
                />
              </div>

              <div className="c-field">
                <label className="c-label">Custom Behavior Rules</label>
                <textarea
                  rows={2}
                  value={activeTraining.customRules || ""}
                  onChange={(e) => updateTrainingField("customRules", e.target.value)}
                  placeholder="e.g. Mention bulk wedding hampers or free local delivery rules..."
                  className="c-input ai-prompt-textarea"
                />
              </div>
            </div>

            <div className="c-studio-panel c-form">
              <strong style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                Add Custom Knowledge / Q&amp;A Lesson
              </strong>
              <div className="c-field">
                <label className="c-label">Topic / Trigger</label>
                <input
                  type="text"
                  value={newLessonTopic}
                  onChange={(e) => setNewLessonTopic(e.target.value)}
                  placeholder="e.g. Bulk Wedding Orders / Storage Tips"
                  className="c-input"
                />
              </div>
              <div className="c-field">
                <label className="c-label">What AI Should Know &amp; Answer</label>
                <textarea
                  rows={2}
                  value={newLessonContent}
                  onChange={(e) => setNewLessonContent(e.target.value)}
                  placeholder="e.g. Orders above 10 packs get festive box packaging free via WhatsApp."
                  className="c-input ai-prompt-textarea"
                />
              </div>
              <button
                type="button"
                className="chip-btn chip-active icon-inline"
                style={{ justifyContent: "center", padding: "7px 10px" }}
                onClick={handleAddLesson}
              >
                <Plus size={12} />
                <span>Add Teaching Lesson</span>
              </button>

              {(activeTraining.lessons || []).length > 0 && (
                <div className="training-lessons-list" style={{ marginTop: 6 }}>
                  {activeTraining.lessons.map((lesson) => (
                    <div key={lesson.id} className="training-lesson-card">
                      <div className="c-label-between">
                        <strong>{lesson.topic}</strong>
                        <button
                          type="button"
                          className="chip-btn chip-danger icon-inline"
                          onClick={() => handleDeleteLesson(lesson.id)}
                        >
                          <Trash2 size={10} />
                          <span>Remove</span>
                        </button>
                      </div>
                      <p>{lesson.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="c-submit-btn icon-inline"
              style={{ justifyContent: "center" }}
              disabled={state.aiTrainingSaving}
            >
              {state.aiTrainingSaving ? (
                <>
                  <Loader2 size={14} className="spin" />
                  <span>Saving Training...</span>
                </>
              ) : (
                <>
                  <Save size={14} />
                  <span>Save AI Training Knowledge</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function StudioModal({ state, actions }) {
  if (!state.isCustomizerOpen) return null;

  return (
    <StudioModalContent
      key={`${state.isCustomizerOpen}-${state.customizerDefaultCategory}`}
      state={state}
      actions={actions}
    />
  );
}
