import { useReducer, useCallback, useMemo, useRef } from "react";
import {
  DEFAULT_SITE_CONFIG,
  SEASONAL_THEME_PRESETS,
} from "../context/themePresets";
import {
  buildProductWhatsAppMessage,
  getWhatsAppRedirectUrl,
} from "../utils/whatsapp";
import { isAdminPath, readRouteFromUrl, syncUrlWithRoute } from "../utils/qr";
import { removeBackgroundOffline } from "../utils/offlineBgRemover";

const ADMIN_TOKEN_KEY = "meltora_admin_token";
const CART_STORAGE_KEY = "meltora_cart_v1";
const SYNC_CHANNEL_NAME = "meltora_live_sync";

function loadStoredCart() {
  try {
    if (typeof window === "undefined") return [];
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredCart(items) {
  try {
    if (typeof window !== "undefined") {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // ignore storage errors
  }
}
const SYNC_STORAGE_KEY = "meltora_store_version";
const PRELOADED_URLS = new Set();

export function optimizeCloudinaryUrl(url) {
  const clean = String(url || "").trim();
  if (!clean) return "";
  if (clean.includes("res.cloudinary.com") && clean.includes("/image/upload/")) {
    const [prefix, rest] = clean.split("/image/upload/", 2);
    if (rest && !rest.startsWith("f_auto") && !rest.startsWith("q_auto")) {
      return `${prefix}/image/upload/f_auto,q_auto/${rest}`;
    }
  }
  return clean;
}

function preloadImageUrl(url) {
  const target = optimizeCloudinaryUrl(url);
  if (!target || PRELOADED_URLS.has(target) || typeof window === "undefined") {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const img = new window.Image();
    img.decoding = "async";
    const done = () => {
      PRELOADED_URLS.add(target);
      resolve();
    };
    img.onload = done;
    img.onerror = resolve;
    img.src = target;
    setTimeout(resolve, 450);
  });
}

async function preloadPayloadImages(payload) {
  if (!payload || typeof window === "undefined") return;
  const urls = [];
  (payload.heroSlides || []).forEach((s) => {
    if (s?.customImageUrl) urls.push(s.customImageUrl);
  });
  (payload.products || []).forEach((p) => {
    const u = p?.imageUrl || p?.image_url;
    if (u) urls.push(u);
  });
  (payload.chocolates || []).forEach((p) => {
    const u = p?.imageUrl || p?.image_url;
    if (u) urls.push(u);
  });
  (payload.ghees || []).forEach((p) => {
    const u = p?.imageUrl || p?.image_url;
    if (u) urls.push(u);
  });
  await Promise.all(urls.slice(0, 12).map(preloadImageUrl));
}

function broadcastStoreSync(version) {
  if (typeof window === "undefined") return;
  const verStr = String(version || Date.now());
  try {
    localStorage.setItem(SYNC_STORAGE_KEY, verStr);
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ version: verStr });
      ch.close();
    }
  } catch {
    // ignore BroadcastChannel errors
  }
}

export const ActionTypes = {
  NAVIGATE: "NAVIGATE",
  SET_EXPLORE_CATEGORY: "SET_EXPLORE_CATEGORY",

  ADMIN_AUTH_CHECKING: "ADMIN_AUTH_CHECKING",
  ADMIN_LOGIN_SUCCESS: "ADMIN_LOGIN_SUCCESS",
  ADMIN_LOGIN_ERROR: "ADMIN_LOGIN_ERROR",
  ADMIN_LOGOUT: "ADMIN_LOGOUT",

  SET_HERO_SLIDE: "SET_HERO_SLIDE",
  NEXT_HERO_SLIDE: "NEXT_HERO_SLIDE",
  PREV_HERO_SLIDE: "PREV_HERO_SLIDE",
  SET_HERO_ANIMATION: "SET_HERO_ANIMATION",
  SET_HERO_SPEED: "SET_HERO_SPEED",
  SET_HERO_FONT: "SET_HERO_FONT",
  SET_HERO_TRANSITION_BLUR: "SET_HERO_TRANSITION_BLUR",
  SET_HERO_DIMENSIONS: "SET_HERO_DIMENSIONS",
  TOGGLE_HERO_AUTOPLAY: "TOGGLE_HERO_AUTOPLAY",
  UPDATE_HERO_SLIDE: "UPDATE_HERO_SLIDE",
  ADD_HERO_SLIDE: "ADD_HERO_SLIDE",
  DELETE_HERO_SLIDE: "DELETE_HERO_SLIDE",

  OPEN_DRAWER: "OPEN_DRAWER",
  OPEN_ORDER_SHEET: "OPEN_ORDER_SHEET",
  CLOSE_ALL_OVERLAYS: "CLOSE_ALL_OVERLAYS",

  OPEN_ORDERS_MODAL: "OPEN_ORDERS_MODAL",
  CLOSE_ORDERS_MODAL: "CLOSE_ORDERS_MODAL",
  ORDERS_LOADED: "ORDERS_LOADED",
  ORDER_STATUS_UPDATED: "ORDER_STATUS_UPDATED",
  ORDER_DELETED: "ORDER_DELETED",
  ORDERS_CLEARED: "ORDERS_CLEARED",

  CUSTOMER_AI_START: "CUSTOMER_AI_START",
  CUSTOMER_AI_DONE: "CUSTOMER_AI_DONE",
  CUSTOMER_AI_ERROR: "CUSTOMER_AI_ERROR",
  CUSTOMER_AI_CLEAR: "CUSTOMER_AI_CLEAR",

  ADD_TO_CART: "ADD_TO_CART",
  UPDATE_CART_QTY: "UPDATE_CART_QTY",
  REMOVE_FROM_CART: "REMOVE_FROM_CART",
  CLEAR_CART: "CLEAR_CART",

  AI_TRAINING_LOADED: "AI_TRAINING_LOADED",
  AI_TRAINING_SAVING: "AI_TRAINING_SAVING",
  AI_IMAGE_BUSY: "AI_IMAGE_BUSY",

  OPEN_CUSTOMIZER: "OPEN_CUSTOMIZER",
  CLOSE_CUSTOMIZER: "CLOSE_CUSTOMIZER",
  SET_CUSTOMIZER_TAB: "SET_CUSTOMIZER_TAB",

  HOME_DATA_LOADING: "HOME_DATA_LOADING",
  HOME_DATA_SUCCESS: "HOME_DATA_SUCCESS",
  HOME_DATA_ERROR: "HOME_DATA_ERROR",

  PRODUCT_ADDED: "PRODUCT_ADDED",
  PRODUCT_UPDATED: "PRODUCT_UPDATED",
  PRODUCT_DELETED: "PRODUCT_DELETED",
  SETTINGS_UPDATED: "SETTINGS_UPDATED",
  SECTION_SETTINGS_UPDATED: "SECTION_SETTINGS_UPDATED",
  SITE_CONFIG_UPDATED: "SITE_CONFIG_UPDATED",

  AI_STATUS_SET: "AI_STATUS_SET",
  AI_RUN_START: "AI_RUN_START",
  AI_RUN_DONE: "AI_RUN_DONE",
  AI_RUN_ERROR: "AI_RUN_ERROR",
  BACKEND_METRICS_LOADED: "BACKEND_METRICS_LOADED",

  ORDER_SUBMITTING: "ORDER_SUBMITTING",
  ORDER_CREATED: "ORDER_CREATED",
  SHOW_TOAST: "SHOW_TOAST",
  HIDE_TOAST: "HIDE_TOAST",
};

export const defaultSectionSettings = {
  chocolate: {
    visible: true,
    sortOrder: 0,
    emoji: "🍫",
    title: "Our Chocolate Collection",
    subtitle: "Velvety artisanal cocoa & handcrafted indulgence",
    cardTitle: "Chocolate",
    cardSubtitle: "Explore Rich Taste",
    imageUrl: "/images/choco-bars-real.jpg",
    theme: "custom",
    cardStyle: "custom",
    cardBg: "#FFFFFF",
    cardText: "#23170E",
    cardBorder: "#D4AF37",
    textAlign: "center",
    layout: "scroll",
    customBg: "#FFFFFF",
    customBgEnd: "#FAF1DC",
    customAccent: "#B88214",
    customText: "#23170E",
  },
  ghee: {
    visible: true,
    sortOrder: 1,
    emoji: "🍯",
    title: "Our Desi Ghee Collection",
    subtitle: "Traditional Bilona purity & golden nutrition",
    cardTitle: "দেশি ঘি",
    cardSubtitle: "শুদ্ধতার আসল স্বাদ",
    imageUrl: "/images/desi-ghee-real.jpg",
    theme: "custom",
    cardStyle: "custom",
    cardBg: "#FFFDF7",
    cardText: "#23170E",
    cardBorder: "#D4AF37",
    textAlign: "center",
    layout: "scroll",
    customBg: "#FFFEFA",
    customBgEnd: "#F8ECD0",
    customAccent: "#B88214",
    customText: "#23170E",
  },
};

export function normalizeCategorySlug(raw, fallback = "chocolate") {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

export function mergeDynamicSectionSettings(rawSections) {
  const next = {
    chocolate: { ...defaultSectionSettings.chocolate },
    ghee: { ...defaultSectionSettings.ghee },
  };
  if (rawSections && typeof rawSections === "object") {
    Object.entries(rawSections).forEach(([rawKey, val]) => {
      const key = normalizeCategorySlug(rawKey, "");
      if (!key || !val || typeof val !== "object") return;
      if (next[key]) {
        next[key] = { ...next[key], ...val };
      } else {
        const pretty = key.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
        next[key] = {
          visible: true,
          sortOrder: Object.keys(next).length,
          emoji: "✨",
          title: `Our ${pretty} Collection`,
          subtitle: `Handcrafted ${pretty.toLowerCase()} selection`,
          cardTitle: pretty,
          cardSubtitle: "Explore Collection",
          imageUrl: "",
          theme: "emerald-gold",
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
          ...val,
        };
      }
    });
  }
  return next;
}

export function getOrderedSectionEntries(sectionSettings) {
  const merged = mergeDynamicSectionSettings(sectionSettings);
  return Object.entries(merged).sort((a, b) => {
    const oa = Number(a[1]?.sortOrder ?? 999);
    const ob = Number(b[1]?.sortOrder ?? 999);
    if (oa !== ob) return oa - ob;
    return a[0].localeCompare(b[0]);
  });
}

export const defaultHeroSlideDefaults = {
  imageLayout: "showcase",
  imageBlur: 0,
  imageOpacity: 1,
  imageBrightness: 1.05,
  imageContrast: 1.05,
  imageFit: "contain",
  imagePosition: "center",
  imagePosX: 50,
  imagePosY: 50,
  imageScale: 1,
  overlayOpacity: 0.35,
  fontFamily: "fraunces",
  textAlign: "left",
  bgColor: "",
  bgColorEnd: "",
};

export const defaultHeroSlides = [
  {
    id: 0,
    theme: "chocolate",
    brand: "Meltora",
    titleWhite: "Richness",
    titleGold: "in Every Bite",
    line1: "Artisanal Crafted Chocolates",
    line2: "Indulgent & Velvety Smooth",
    customImageUrl: "",
    ...defaultHeroSlideDefaults,
  },
  {
    id: 1,
    theme: "ghee",
    brand: "Meltora",
    titleWhite: "Purity",
    titleGold: "in Every Drop",
    line1: "Traditional Bilona Desi Ghee",
    line2: "Pure Aroma & Golden Nutrition",
    customImageUrl: "",
    ...defaultHeroSlideDefaults,
  },
  {
    id: 2,
    theme: "combo",
    brand: "Meltora",
    titleWhite: "Scan &",
    titleGold: "Explore Brand",
    line1: "Chocolates & Pure Desi Ghee",
    line2: "Direct WhatsApp Chat & Call",
    customImageUrl: "",
    ...defaultHeroSlideDefaults,
  },
];

const defaultChocolates = [
  {
    id: "cadbury",
    category: "chocolate",
    line1: "Cadbury",
    line2: "Dairy Milk",
    full_name: "Cadbury Dairy Milk",
    fullName: "Cadbury Dairy Milk",
    price: 80,
    weight: "150g Pack",
    description: "Smooth & creamy milk chocolate crafted for everyday celebrations and gifting.",
    image_url: "/images/choco-bars-real.jpg",
    imageUrl: "/images/choco-bars-real.jpg",
  },
  {
    id: "amul-choco",
    category: "chocolate",
    line1: "Amul",
    line2: "Dark Chocolate",
    full_name: "Amul Dark Chocolate",
    fullName: "Amul Dark Chocolate",
    price: 110,
    weight: "150g Bar",
    description: "Rich 55% dark cocoa bar made from finest roasted cocoa beans with velvety finish.",
    image_url: "/images/choco-truffles-real.jpg",
    imageUrl: "/images/choco-truffles-real.jpg",
  },
  {
    id: "nestle",
    category: "chocolate",
    line1: "Nestlé",
    line2: "Classic",
    full_name: "Nestlé Classic",
    fullName: "Nestlé Classic",
    price: 50,
    weight: "120g Bar",
    description: "Classic melt-in-mouth milk chocolate bar loved across generations.",
    image_url: "/images/choco-bars-real.jpg",
    imageUrl: "/images/choco-bars-real.jpg",
  },
  {
    id: "hersheys",
    category: "chocolate",
    line1: "Hershey's",
    line2: "Milk Chocolate",
    full_name: "Hershey's Milk Chocolate",
    fullName: "Hershey's Milk Chocolate",
    price: 120,
    weight: "100g Bar",
    description: "Signature creamy milk chocolate with rich caramelized cocoa notes.",
    image_url: "/images/choco-truffles-real.jpg",
    imageUrl: "/images/choco-truffles-real.jpg",
  },
];

const defaultGhees = [
  {
    id: "meltora-ghee",
    category: "ghee",
    line1: "Meltora",
    line2: "Desi Ghee",
    full_name: "Meltora Desi Ghee",
    fullName: "Meltora Desi Ghee",
    price: 650,
    weight: "500ml Glass Jar",
    description: "100% pure traditional Bilona cow desi ghee with rich golden aroma & granular texture.",
    image_url: "/images/desi-ghee-real.jpg",
    imageUrl: "/images/desi-ghee-real.jpg",
  },
  {
    id: "patanjali-ghee",
    category: "ghee",
    line1: "Patanjali",
    line2: "Desi Ghee",
    full_name: "Patanjali Desi Ghee",
    fullName: "Patanjali Desi Ghee",
    price: 610,
    weight: "500ml Jar",
    description: "Pure cow desi ghee prepared for daily nutrition, cooking, and festive sweets.",
    image_url: "/images/desi-ghee-real.jpg",
    imageUrl: "/images/desi-ghee-real.jpg",
  },
  {
    id: "amul-ghee",
    category: "ghee",
    line1: "Amul",
    line2: "Pure Ghee",
    full_name: "Amul Pure Ghee",
    fullName: "Amul Pure Ghee",
    price: 620,
    weight: "500ml Tin",
    description: "Trusted pure dairy ghee rich in natural aroma and golden richness.",
    image_url: "/images/desi-ghee-real.jpg",
    imageUrl: "/images/desi-ghee-real.jpg",
  },
  {
    id: "gowardhan-ghee",
    category: "ghee",
    line1: "Gowardhan",
    line2: "Desi Ghee",
    full_name: "Gowardhan Desi Ghee",
    fullName: "Gowardhan Desi Ghee",
    price: 640,
    weight: "500ml Jar",
    description: "Traditional cow milk ghee crafted for authentic home-style taste.",
    image_url: "/images/desi-ghee-real.jpg",
    imageUrl: "/images/desi-ghee-real.jpg",
  },
];

function getStoredToken() {
  try {
    return typeof window !== "undefined" ? localStorage.getItem(ADMIN_TOKEN_KEY) || "" : "";
  } catch {
    return "";
  }
}

function setStoredToken(token) {
  try {
    if (typeof window === "undefined") return;
    if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
    else localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

const initialRoute = readRouteFromUrl();
const initialIsAdmin = isAdminPath();
const initialToken = initialIsAdmin ? getStoredToken() : "";

export const initialStoreState = {
  isAdmin: initialIsAdmin,
  adminToken: initialToken,
  adminAuthenticated: false,
  adminAuthChecking: Boolean(initialIsAdmin && initialToken),
  adminLoginError: "",
  adminUsername: "",

  backendConnected: false,
  isLoading: false,
  backendError: "",

  currentPage: initialRoute.page,
  previousPage: "home",
  selectedProductId: initialRoute.productId,
  scannedProductId: initialRoute.scanId,
  exploreCategory: initialRoute.category || "all",
  cartItems: loadStoredCart(),

  chocolateWhatsappNumber: "919876543210",
  gheeWhatsappNumber: "919876543211",
  whatsappRoutingMode: "category",
  whatsappGroupLink: "https://chat.whatsapp.com/YOUR_GROUP_INVITE_CODE",
  callNumber: "+919876543210",
  callDisplay: "+91 98765 43210",
  cloudinaryCloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "",
  cloudinaryUploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "",

  activeSlide: 0,
  heroAnimation: "slide",
  isHeroAutoPlay: true,
  heroAutoPlaySpeed: 4500,
  heroFont: "fraunces",
  heroTransitionBlur: false,
  heroHeight: 220,
  heroFullBleed: true,
  storeVersion: 1,
  heroSlides: defaultHeroSlides,
  sectionSettings: defaultSectionSettings,
  siteConfig: DEFAULT_SITE_CONFIG,

  geminiConfigured: false,
  aiBusy: false,
  aiError: "",
  aiHistory: [],
  backendMetrics: null,
  customerAiBusy: false,
  customerAiError: "",
  customerAiMessages: [],
  aiTrainingData: {
    brandStory:
      "MeltOra is an artisanal luxury D2C food brand offering handcrafted chocolates, 100% pure traditional Bilona cow desi ghee, and seasonal curated treats designed for festive gifting and daily purity.",
    aiTone: "warm, luxurious, honest, concise, design-smart",
    customRules:
      "Coordinate theme colors cohesively across Header, Promo Bar, Hero Banner, Category Cards, Collection Sections, Product Cards, WhatsApp Banner & Footer with crisp readability, unified alignment, and seasonal section ordering.",
    lessons: [
      {
        id: "purity-promise",
        topic: "Purity & Bilona Process",
        content:
          "Our Desi Ghee is prepared using traditional Bilona churning from pure cow milk without preservatives, and our chocolates use rich cocoa with artisanal craft.",
      },
      {
        id: "color-architecture",
        topic: "Where Every Color Goes (Site & Card Map)",
        content:
          "Header/Footer carry signature brand tones; Page Canvas & Cards keep high readability contrast; Promo Bar & Section Themes coordinate top-to-bottom.",
      },
      {
        id: "seasonal-festival-calendar",
        topic: "When & Which Colors / Arrangement Apply",
        content:
          "Adapt colors, promo ribbon, and section sortOrder for Winter/New Year, Makar Sankranti, Valentine's Week, Holi, Summer, Monsoon, Durga Puja, Diwali, and Christmas.",
      },
      {
        id: "layout-alignment-rules",
        topic: "Arrangement & Alignment Rules",
        content:
          "Keep section headings centered/uniform, horizontal scroll product cards aligned, and update every section together cleanly.",
      },
    ],
  },
  aiTrainingSaving: false,
  aiImageBusy: false,

  isDrawerOpen: false,
  isOrderSheetOpen: false,
  isOrdersModalOpen: false,
  isCustomizerOpen: false,
  customizerTab: "addProduct",
  customizerDefaultCategory: "chocolate",

  selectedProduct: null,
  selectedPrice: null,
  selectedCategory: "chocolate",

  isSubmittingOrder: false,
  lastCreatedOrder: null,
  toastMessage: "",
  savedOrders: [],

  products: [...defaultChocolates, ...defaultGhees],
  chocolates: defaultChocolates,
  ghees: defaultGhees,
};

const DEFAULT_PROD_API = "https://meltora-br-server.vercel.app";

function isLocalDevHost() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

function isTunnelOrDevOrigin() {
  if (import.meta.env.DEV) return true;
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".devtunnels.ms") ||
    host.endsWith(".github.dev") ||
    host.endsWith(".app.github.dev") ||
    host.endsWith(".ngrok-free.app") ||
    host.endsWith(".ngrok.io") ||
    host.startsWith("192.168.") ||
    host.startsWith("10.")
  );
}

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window !== "undefined" && !isTunnelOrDevOrigin() ? DEFAULT_PROD_API : "")
).replace(/\/+$/, "");

async function apiFetch(path, options = {}, token = "") {
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const finalOptions = { ...options, headers };
  const resolvedPath =
    !path.startsWith("http") && API_BASE_URL ? `${API_BASE_URL}${path}` : path;
  const canFallbackLocal = !path.startsWith("http") && !API_BASE_URL && isLocalDevHost();

  try {
    const res = await fetch(resolvedPath, finalOptions);
    if (res.ok || res.status === 401 || !canFallbackLocal) return res;
    const directRes = await fetch(`http://127.0.0.1:5000${path}`, finalOptions);
    if (directRes.ok || directRes.status === 401) return directRes;
    return res;
  } catch (err) {
    if (canFallbackLocal) {
      return await fetch(`http://127.0.0.1:5000${path}`, finalOptions);
    }
    throw err;
  }
}

function meltoraReducer(state, action) {
  switch (action.type) {
    case ActionTypes.ADMIN_AUTH_CHECKING:
      return { ...state, adminAuthChecking: action.payload, adminLoginError: "" };

    case ActionTypes.ADMIN_LOGIN_SUCCESS:
      return {
        ...state,
        adminToken: action.payload.token,
        adminUsername: action.payload.username || "biman",
        adminAuthenticated: true,
        adminAuthChecking: false,
        adminLoginError: "",
        geminiConfigured:
          typeof action.payload.geminiConfigured === "boolean"
            ? action.payload.geminiConfigured
            : state.geminiConfigured,
      };

    case ActionTypes.ADMIN_LOGIN_ERROR:
      return {
        ...state,
        adminAuthChecking: false,
        adminLoginError: action.payload || "Invalid User ID or Password.",
      };

    case ActionTypes.ADMIN_LOGOUT:
      return {
        ...state,
        adminToken: "",
        adminUsername: "",
        adminAuthenticated: false,
        adminAuthChecking: false,
        isDrawerOpen: false,
        isOrdersModalOpen: false,
        isCustomizerOpen: false,
      };

    case ActionTypes.NAVIGATE: {
      const {
        page,
        productId = null,
        scanId = null,
        category = state.exploreCategory,
      } = action.payload;
      const nextPrev =
        page === "product" && state.currentPage !== "product"
          ? state.currentPage
          : state.previousPage || "home";
      return {
        ...state,
        previousPage: nextPrev,
        currentPage: page,
        selectedProductId: productId,
        scannedProductId: scanId,
        exploreCategory: category || "all",
        isDrawerOpen: false,
        isOrderSheetOpen: false,
      };
    }

    case ActionTypes.SET_EXPLORE_CATEGORY:
      return { ...state, exploreCategory: action.payload };

    case ActionTypes.HOME_DATA_LOADING:
      return { ...state, isLoading: true, backendError: "" };

    case ActionTypes.HOME_DATA_SUCCESS: {
      const payload = action.payload || {};
      const cfg = payload.config || {};
      const rawSlides = payload.heroSlides?.length ? payload.heroSlides : state.heroSlides;
      const newSlides = rawSlides.map((s, idx) => ({
        ...defaultHeroSlideDefaults,
        id: idx,
        ...s,
      }));
      const mergedSections = mergeDynamicSectionSettings(payload.sectionSettings);
      const mergedSiteConfig = payload.siteConfig
        ? { ...DEFAULT_SITE_CONFIG, ...state.siteConfig, ...payload.siteConfig }
        : state.siteConfig;
      const incomingProducts = Array.isArray(payload.products) && payload.products.length
        ? payload.products
        : [
            ...(payload.chocolates || state.chocolates),
            ...(payload.ghees || state.ghees),
          ];
      const nextChocolates = incomingProducts.filter((p) => (p.category || "chocolate") === "chocolate");
      const nextGhees = incomingProducts.filter((p) => p.category === "ghee");
      return {
        ...state,
        isLoading: false,
        backendConnected: true,
        backendError: "",
        storeVersion: payload.storeVersion || state.storeVersion,
        products: incomingProducts,
        chocolates: nextChocolates,
        ghees: nextGhees,
        heroSlides: newSlides,
        heroAnimation: payload.heroAnimation || state.heroAnimation,
        heroAutoPlaySpeed: payload.heroAutoPlaySpeed || state.heroAutoPlaySpeed,
        heroFont: payload.heroFont || state.heroFont,
        heroTransitionBlur:
          typeof payload.heroTransitionBlur === "boolean"
            ? payload.heroTransitionBlur
            : state.heroTransitionBlur,
        heroHeight: payload.heroHeight || state.heroHeight,
        heroFullBleed:
          typeof payload.heroFullBleed === "boolean"
            ? payload.heroFullBleed
            : state.heroFullBleed,
        sectionSettings: mergedSections,
        siteConfig: mergedSiteConfig,
        chocolateWhatsappNumber: cfg.chocolateWhatsappNumber || state.chocolateWhatsappNumber,
        gheeWhatsappNumber: cfg.gheeWhatsappNumber || state.gheeWhatsappNumber,
        whatsappRoutingMode: cfg.whatsappRoutingMode || state.whatsappRoutingMode,
        whatsappGroupLink: cfg.whatsappGroupLink || state.whatsappGroupLink,
        callNumber: cfg.callNumber || state.callNumber,
        callDisplay: cfg.callDisplay || state.callDisplay,
        cloudinaryCloudName:
          payload.cloudinaryCloudName ?? cfg.cloudinaryCloudName ?? state.cloudinaryCloudName,
        cloudinaryUploadPreset:
          payload.cloudinaryUploadPreset ?? cfg.cloudinaryUploadPreset ?? state.cloudinaryUploadPreset,
      };
    }

    case ActionTypes.HOME_DATA_ERROR:
      return {
        ...state,
        isLoading: false,
        backendConnected: false,
        backendError: action.payload,
      };

    case ActionTypes.SET_HERO_SLIDE:
      return { ...state, activeSlide: action.payload };

    case ActionTypes.NEXT_HERO_SLIDE:
      return { ...state, activeSlide: (state.activeSlide + 1) % state.heroSlides.length };

    case ActionTypes.PREV_HERO_SLIDE:
      return {
        ...state,
        activeSlide: (state.activeSlide - 1 + state.heroSlides.length) % state.heroSlides.length,
      };

    case ActionTypes.SET_HERO_ANIMATION:
      return { ...state, heroAnimation: action.payload };

    case ActionTypes.SET_HERO_SPEED:
      return { ...state, heroAutoPlaySpeed: action.payload };

    case ActionTypes.SET_HERO_FONT:
      return { ...state, heroFont: action.payload };

    case ActionTypes.SET_HERO_TRANSITION_BLUR:
      return { ...state, heroTransitionBlur: action.payload };

    case ActionTypes.SET_HERO_DIMENSIONS:
      return {
        ...state,
        heroHeight: action.payload.heroHeight ?? state.heroHeight,
        heroFullBleed:
          typeof action.payload.heroFullBleed === "boolean"
            ? action.payload.heroFullBleed
            : state.heroFullBleed,
      };

    case ActionTypes.TOGGLE_HERO_AUTOPLAY:
      return { ...state, isHeroAutoPlay: !state.isHeroAutoPlay };

    case ActionTypes.UPDATE_HERO_SLIDE: {
      const { index, updatedFields } = action.payload;
      return {
        ...state,
        heroSlides: state.heroSlides.map((slide, i) =>
          i === index ? { ...slide, ...updatedFields } : slide
        ),
      };
    }

    case ActionTypes.ADD_HERO_SLIDE: {
      const nextSlides = [...state.heroSlides, action.payload];
      return {
        ...state,
        heroSlides: nextSlides,
        activeSlide: nextSlides.length - 1,
      };
    }

    case ActionTypes.DELETE_HERO_SLIDE: {
      if (state.heroSlides.length <= 1) return state;
      const idxToRemove = action.payload;
      const nextSlides = state.heroSlides.filter((_, i) => i !== idxToRemove);
      return {
        ...state,
        heroSlides: nextSlides,
        activeSlide: Math.min(state.activeSlide, nextSlides.length - 1),
      };
    }

    case ActionTypes.OPEN_DRAWER:
      return { ...state, isDrawerOpen: true, isOrderSheetOpen: false, isOrdersModalOpen: false, isCustomizerOpen: false };

    case ActionTypes.OPEN_ORDER_SHEET:
      return {
        ...state,
        isDrawerOpen: false,
        isOrderSheetOpen: true,
        isOrdersModalOpen: false,
        isCustomizerOpen: false,
        selectedProduct: action.payload?.name || (typeof action.payload === "string" ? action.payload : null),
        selectedPrice: action.payload?.price || null,
        selectedCategory: action.payload?.category || "chocolate",
        lastCreatedOrder: null,
      };

    case ActionTypes.OPEN_ORDERS_MODAL:
      if (!state.isAdmin || !state.adminAuthenticated) return state;
      return { ...state, isOrdersModalOpen: true, isDrawerOpen: false, isOrderSheetOpen: false, isCustomizerOpen: false };

    case ActionTypes.CLOSE_ORDERS_MODAL:
      return { ...state, isOrdersModalOpen: false };

    case ActionTypes.OPEN_CUSTOMIZER:
      if (!state.isAdmin || !state.adminAuthenticated) return state;
      return {
        ...state,
        isCustomizerOpen: true,
        isDrawerOpen: false,
        isOrderSheetOpen: false,
        isOrdersModalOpen: false,
        customizerTab: action.payload?.tab || "addProduct",
        customizerDefaultCategory: action.payload?.defaultCategory || "chocolate",
      };

    case ActionTypes.CLOSE_CUSTOMIZER:
      return { ...state, isCustomizerOpen: false };

    case ActionTypes.SET_CUSTOMIZER_TAB:
      return { ...state, customizerTab: action.payload };

    case ActionTypes.ORDERS_LOADED:
      return { ...state, savedOrders: action.payload || [] };

    case ActionTypes.ORDER_DELETED:
      return {
        ...state,
        savedOrders: state.savedOrders.filter((ord) => ord.id !== action.payload),
      };

    case ActionTypes.ORDERS_CLEARED:
      return { ...state, savedOrders: [] };

    case ActionTypes.PRODUCT_ADDED: {
      const p = action.payload;
      const nextProducts = [...(state.products || []), p];
      return {
        ...state,
        products: nextProducts,
        chocolates: nextProducts.filter((x) => (x.category || "chocolate") === "chocolate"),
        ghees: nextProducts.filter((x) => x.category === "ghee"),
      };
    }

    case ActionTypes.PRODUCT_UPDATED: {
      const p = action.payload;
      const existing = (state.products || []).some((item) => item.id === p.id);
      const nextProducts = existing
        ? (state.products || []).map((item) => (item.id === p.id ? p : item))
        : [...(state.products || []), p];
      return {
        ...state,
        products: nextProducts,
        chocolates: nextProducts.filter((x) => (x.category || "chocolate") === "chocolate"),
        ghees: nextProducts.filter((x) => x.category === "ghee"),
      };
    }

    case ActionTypes.PRODUCT_DELETED: {
      const { id } = action.payload;
      const nextProducts = (state.products || []).filter((p) => p.id !== id);
      return {
        ...state,
        products: nextProducts,
        chocolates: nextProducts.filter((x) => (x.category || "chocolate") === "chocolate"),
        ghees: nextProducts.filter((x) => x.category === "ghee"),
      };
    }

    case ActionTypes.SETTINGS_UPDATED:
      return { ...state, ...action.payload };

    case ActionTypes.SECTION_SETTINGS_UPDATED:
      return {
        ...state,
        sectionSettings: mergeDynamicSectionSettings(action.payload),
      };

    case ActionTypes.SITE_CONFIG_UPDATED:
      return {
        ...state,
        siteConfig: {
          ...DEFAULT_SITE_CONFIG,
          ...state.siteConfig,
          ...(action.payload || {}),
        },
      };

    case ActionTypes.AI_STATUS_SET:
      return { ...state, geminiConfigured: Boolean(action.payload) };

    case ActionTypes.AI_RUN_START:
      return { ...state, aiBusy: true, aiError: "" };

    case ActionTypes.AI_RUN_DONE:
      return {
        ...state,
        aiBusy: false,
        aiError: "",
        geminiConfigured: true,
        aiHistory: [action.payload, ...state.aiHistory].slice(0, 12),
      };

    case ActionTypes.AI_RUN_ERROR:
      return { ...state, aiBusy: false, aiError: action.payload || "AI error" };

    case ActionTypes.BACKEND_METRICS_LOADED:
      return { ...state, backendMetrics: action.payload };

    case ActionTypes.ORDER_STATUS_UPDATED:
      return {
        ...state,
        savedOrders: state.savedOrders.map((o) =>
          o.id === action.payload.id ? { ...o, status: action.payload.status } : o
        ),
      };

    case ActionTypes.CUSTOMER_AI_START:
      return { ...state, customerAiBusy: true, customerAiError: "" };

    case ActionTypes.CUSTOMER_AI_DONE:
      return {
        ...state,
        customerAiBusy: false,
        customerAiError: "",
        customerAiMessages: [action.payload, ...state.customerAiMessages].slice(0, 8),
      };

    case ActionTypes.CUSTOMER_AI_ERROR:
      return {
        ...state,
        customerAiBusy: false,
        customerAiError: action.payload || "Assistant unavailable.",
      };

    case ActionTypes.CUSTOMER_AI_CLEAR:
      return { ...state, customerAiMessages: [], customerAiError: "" };

    case ActionTypes.AI_TRAINING_LOADED:
      return {
        ...state,
        aiTrainingData: action.payload || state.aiTrainingData,
        aiTrainingSaving: false,
      };

    case ActionTypes.AI_TRAINING_SAVING:
      return { ...state, aiTrainingSaving: Boolean(action.payload) };

    case ActionTypes.AI_IMAGE_BUSY:
      return { ...state, aiImageBusy: Boolean(action.payload) };

    case ActionTypes.ADD_TO_CART: {
      const { product, quantity = 1 } = action.payload;
      if (!product?.id) return state;
      const qty = Math.max(1, Number(quantity) || 1);
      const exists = state.cartItems.some((item) => item.id === product.id);
      const nextCart = exists
        ? state.cartItems.map((item) =>
            item.id === product.id ? { ...item, quantity: qty } : item
          )
        : [
            ...state.cartItems,
            {
              id: product.id,
              category: product.category || "chocolate",
              fullName: product.fullName || product.full_name || "MeltOra Item",
              price: Number(product.price || 0),
              weight: product.weight || "",
              quantity: qty,
            },
          ];
      saveStoredCart(nextCart);
      return { ...state, cartItems: nextCart };
    }

    case ActionTypes.UPDATE_CART_QTY: {
      const { id, quantity } = action.payload;
      const nextCart =
        quantity <= 0
          ? state.cartItems.filter((item) => item.id !== id)
          : state.cartItems.map((item) =>
              item.id === id ? { ...item, quantity: Math.min(50, quantity) } : item
            );
      saveStoredCart(nextCart);
      return { ...state, cartItems: nextCart };
    }

    case ActionTypes.REMOVE_FROM_CART: {
      const nextCart = state.cartItems.filter((item) => item.id !== action.payload);
      saveStoredCart(nextCart);
      return { ...state, cartItems: nextCart };
    }

    case ActionTypes.CLEAR_CART:
      saveStoredCart([]);
      return { ...state, cartItems: [] };

    case ActionTypes.CLOSE_ALL_OVERLAYS:
      return { ...state, isDrawerOpen: false, isOrderSheetOpen: false, isOrdersModalOpen: false, isCustomizerOpen: false };

    case ActionTypes.ORDER_SUBMITTING:
      return { ...state, isSubmittingOrder: true };

    case ActionTypes.ORDER_CREATED:
      return {
        ...state,
        isSubmittingOrder: false,
        lastCreatedOrder: action.payload,
      };

    case ActionTypes.SHOW_TOAST:
      return { ...state, toastMessage: action.payload };

    case ActionTypes.HIDE_TOAST:
      return { ...state, toastMessage: "" };

    default:
      return state;
  }
}

export function useMeltoraFlux() {
  const [state, dispatch] = useReducer(meltoraReducer, initialStoreState);
  const lastSyncedVersionRef = useRef(0);
  const syncInFlightRef = useRef(false);

  const triggerToast = useCallback((msg) => {
    dispatch({ type: ActionTypes.SHOW_TOAST, payload: msg });
    setTimeout(() => {
      dispatch({ type: ActionTypes.HIDE_TOAST });
    }, 3200);
  }, []);

  const logoutAdmin = useCallback(() => {
    setStoredToken("");
    dispatch({ type: ActionTypes.ADMIN_LOGOUT });
  }, []);

  const verifyAdminSession = useCallback(async () => {
    if (!state.isAdmin) return;
    const token = getStoredToken();
    if (!token) {
      dispatch({ type: ActionTypes.ADMIN_AUTH_CHECKING, payload: false });
      return;
    }

    dispatch({ type: ActionTypes.ADMIN_AUTH_CHECKING, payload: true });
    try {
      const res = await apiFetch("/api/admin/verify", { method: "GET" }, token);
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated) {
          dispatch({
            type: ActionTypes.ADMIN_LOGIN_SUCCESS,
            payload: {
              token,
              username: data.username,
              geminiConfigured: Boolean(data.geminiConfigured),
            },
          });
          return;
        }
      }
    } catch {
      // ignore and clear invalid session
    }
    setStoredToken("");
    dispatch({ type: ActionTypes.ADMIN_LOGOUT });
  }, [state.isAdmin]);

  const loginAdmin = useCallback(
    async ({ username, password }) => {
      dispatch({ type: ActionTypes.ADMIN_AUTH_CHECKING, payload: true });
      try {
        const res = await apiFetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json();
        if (res.ok && data.success && data.token) {
          setStoredToken(data.token);
          dispatch({
            type: ActionTypes.ADMIN_LOGIN_SUCCESS,
            payload: { token: data.token, username: data.username },
          });
          triggerToast("Welcome to MeltOra - Admin!");
          return true;
        }
        dispatch({
          type: ActionTypes.ADMIN_LOGIN_ERROR,
          payload: data.error || "Invalid User ID or Password.",
        });
        return false;
      } catch {
        dispatch({
          type: ActionTypes.ADMIN_LOGIN_ERROR,
          payload: isLocalDevHost()
            ? "Backend server unreachable. Start Flask on port 5000."
            : "Cannot reach backend API. Check VITE_API_BASE_URL and server status.",
        });
        return false;
      }
    },
    [triggerToast]
  );

  const navigateTo = useCallback(
    (page, options = {}) => {
      const next = {
        page,
        productId: options.productId || null,
        scanId: options.scanId || null,
        category: options.category || "all",
      };
      dispatch({ type: ActionTypes.NAVIGATE, payload: next });
      syncUrlWithRoute({ ...next, isAdmin: state.isAdmin });
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [state.isAdmin]
  );

  const openProductDetail = useCallback(
    (productOrId, { fromScan = false } = {}) => {
      const pid = typeof productOrId === "string" ? productOrId : productOrId?.id;
      if (!pid) return;
      navigateTo("product", {
        productId: pid,
        scanId: fromScan ? pid : null,
      });
    },
    [navigateTo]
  );

  const goBackFromProduct = useCallback(() => {
    const dest = state.previousPage && state.previousPage !== "product" ? state.previousPage : "home";
    navigateTo(dest, dest === "explore" ? { category: state.exploreCategory } : {});
  }, [state.previousPage, state.exploreCategory, navigateTo]);

  const setExploreCategory = useCallback((category) => {
    dispatch({ type: ActionTypes.SET_EXPLORE_CATEGORY, payload: category });
  }, []);

  const loadHomeData = useCallback(async () => {
    dispatch({ type: ActionTypes.HOME_DATA_LOADING });
    try {
      const res = await apiFetch("/api/home-data", { cache: "no-store" });
      if (!res.ok) throw new Error("Status: " + res.status);
      const data = await res.json();
      if (data.storeVersion) {
        lastSyncedVersionRef.current = Number(data.storeVersion);
      }
      preloadPayloadImages(data);
      dispatch({ type: ActionTypes.HOME_DATA_SUCCESS, payload: data });
    } catch {
      dispatch({
        type: ActionTypes.HOME_DATA_ERROR,
        payload: isLocalDevHost()
          ? "Flask backend disconnected. Start 'python app.py' in backend/."
          : "Backend API disconnected. Check VITE_API_BASE_URL and server status.",
      });
    }
  }, []);

  const silentRefreshHomeData = useCallback(async (force = false) => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    try {
      if (!force) {
        const verRes = await apiFetch("/api/sync-version", { cache: "no-store" });
        if (!verRes.ok) return;
        const verData = await verRes.json();
        const remoteVer = Number(verData?.version || 0);
        if (!remoteVer || remoteVer === lastSyncedVersionRef.current) {
          return;
        }
      }

      const res = await apiFetch("/api/home-data", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.storeVersion) {
        lastSyncedVersionRef.current = Number(data.storeVersion);
      }
      await preloadPayloadImages(data);
      dispatch({ type: ActionTypes.HOME_DATA_SUCCESS, payload: data });
    } catch {
      // silent sync stays completely invisible on transient network blips
    } finally {
      syncInFlightRef.current = false;
    }
  }, []);

  const loadSavedOrders = useCallback(async () => {
    try {
      const res = await apiFetch("/api/orders", {}, state.adminToken);
      if (res.status === 401) {
        logoutAdmin();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        dispatch({ type: ActionTypes.ORDERS_LOADED, payload: data.orders || [] });
      }
    } catch (err) {
      console.warn("Failed to load orders from backend", err);
    }
  }, [state.adminToken, logoutAdmin]);

  const deleteOrder = useCallback(
    async (orderId) => {
      try {
        const res = await apiFetch(`/api/orders/${orderId}`, { method: "DELETE" }, state.adminToken);
        if (res.status === 401) {
          logoutAdmin();
          return;
        }
        const data = await res.json();
        if (data.success) {
          dispatch({ type: ActionTypes.ORDER_DELETED, payload: orderId });
          triggerToast("Order deleted.");
        }
      } catch {
        triggerToast("Could not delete order.");
      }
    },
    [state.adminToken, logoutAdmin, triggerToast]
  );

  const clearAllOrders = useCallback(async () => {
    try {
      const res = await apiFetch("/api/orders", { method: "DELETE" }, state.adminToken);
      if (res.status === 401) {
        logoutAdmin();
        return;
      }
      const data = await res.json();
      if (data.success) {
        dispatch({ type: ActionTypes.ORDERS_CLEARED });
        triggerToast("All saved orders cleared.");
      }
    } catch {
      triggerToast("Could not clear orders.");
    }
  }, [state.adminToken, logoutAdmin, triggerToast]);

  const selectHeroSlide = useCallback((index) => {
    dispatch({ type: ActionTypes.SET_HERO_SLIDE, payload: index });
  }, []);

  const nextHeroSlide = useCallback(() => {
    dispatch({ type: ActionTypes.NEXT_HERO_SLIDE });
  }, []);

  const prevHeroSlide = useCallback(() => {
    dispatch({ type: ActionTypes.PREV_HERO_SLIDE });
  }, []);

  const setHeroAnimation = useCallback(
    async (animType) => {
      dispatch({ type: ActionTypes.SET_HERO_ANIMATION, payload: animType });
      try {
        const res = await apiFetch(
          "/api/hero-slides",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ animation: animType }),
          },
          state.adminToken
        );
        if (res.status === 401) logoutAdmin();
        else if (res.ok) {
          const d = await res.json().catch(() => ({}));
          if (d.storeVersion) lastSyncedVersionRef.current = Number(d.storeVersion);
          broadcastStoreSync(d.storeVersion);
        }
      } catch (e) {
        console.warn("Failed to persist animation preference", e);
      }
    },
    [state.adminToken, logoutAdmin]
  );

  const setHeroAutoPlaySpeed = useCallback(
    async (speedMs) => {
      const cleanSpeed = Math.max(1500, Math.min(15000, Number(speedMs) || 4500));
      dispatch({ type: ActionTypes.SET_HERO_SPEED, payload: cleanSpeed });
      try {
        const res = await apiFetch(
          "/api/hero-slides",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ autoPlaySpeed: cleanSpeed }),
          },
          state.adminToken
        );
        if (res.status === 401) logoutAdmin();
        else if (res.ok) {
          const d = await res.json().catch(() => ({}));
          if (d.storeVersion) lastSyncedVersionRef.current = Number(d.storeVersion);
          broadcastStoreSync(d.storeVersion);
        }
      } catch (e) {
        console.warn("Failed to persist hero autoplay speed", e);
      }
    },
    [state.adminToken, logoutAdmin]
  );

  const setHeroFont = useCallback(
    async (fontKey) => {
      dispatch({ type: ActionTypes.SET_HERO_FONT, payload: fontKey });
      try {
        const res = await apiFetch(
          "/api/hero-slides",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ font: fontKey }),
          },
          state.adminToken
        );
        if (res.status === 401) logoutAdmin();
        else if (res.ok) {
          const d = await res.json().catch(() => ({}));
          if (d.storeVersion) lastSyncedVersionRef.current = Number(d.storeVersion);
          broadcastStoreSync(d.storeVersion);
        }
      } catch (e) {
        console.warn("Failed to persist hero font", e);
      }
    },
    [state.adminToken, logoutAdmin]
  );

  const setHeroTransitionBlur = useCallback(
    async (enabled) => {
      const val = Boolean(enabled);
      dispatch({ type: ActionTypes.SET_HERO_TRANSITION_BLUR, payload: val });
      try {
        const res = await apiFetch(
          "/api/hero-slides",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ transitionBlur: val }),
          },
          state.adminToken
        );
        if (res.status === 401) logoutAdmin();
        else if (res.ok) {
          const d = await res.json().catch(() => ({}));
          if (d.storeVersion) lastSyncedVersionRef.current = Number(d.storeVersion);
          broadcastStoreSync(d.storeVersion);
        }
      } catch (e) {
        console.warn("Failed to persist hero transition blur", e);
      }
    },
    [state.adminToken, logoutAdmin]
  );

  const setHeroDimensions = useCallback(
    async ({ heroHeight, heroFullBleed }) => {
      dispatch({
        type: ActionTypes.SET_HERO_DIMENSIONS,
        payload: { heroHeight, heroFullBleed },
      });
      try {
        const res = await apiFetch(
          "/api/hero-slides",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ heroHeight, heroFullBleed }),
          },
          state.adminToken
        );
        if (res.status === 401) logoutAdmin();
        else if (res.ok) {
          const d = await res.json().catch(() => ({}));
          if (d.storeVersion) lastSyncedVersionRef.current = Number(d.storeVersion);
          broadcastStoreSync(d.storeVersion);
        }
      } catch (e) {
        console.warn("Failed to persist hero dimensions", e);
      }
    },
    [state.adminToken, logoutAdmin]
  );

  const toggleHeroAutoPlay = useCallback(() => {
    dispatch({ type: ActionTypes.TOGGLE_HERO_AUTOPLAY });
  }, []);

  const updateHeroSlide = useCallback(
    async (index, updatedFields) => {
      const optimizedFields = {
        ...updatedFields,
        customImageUrl: optimizeCloudinaryUrl(updatedFields.customImageUrl || ""),
      };
      if (optimizedFields.customImageUrl) {
        preloadImageUrl(optimizedFields.customImageUrl);
      }
      dispatch({
        type: ActionTypes.UPDATE_HERO_SLIDE,
        payload: { index, updatedFields: optimizedFields },
      });
      const updatedSlides = state.heroSlides.map((s, i) =>
        i === index ? { ...s, ...optimizedFields } : s
      );
      try {
        const res = await apiFetch(
          "/api/hero-slides",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slides: updatedSlides }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return;
        }
        const d = await res.json().catch(() => ({}));
        if (d.storeVersion) lastSyncedVersionRef.current = Number(d.storeVersion);
        broadcastStoreSync(d.storeVersion);
        triggerToast("Hero slide & image settings saved!");
      } catch (e) {
        console.warn("Failed to persist hero slides", e);
      }
    },
    [state.heroSlides, state.adminToken, logoutAdmin, triggerToast]
  );

  const addHeroSlide = useCallback(
    async (theme = "chocolate") => {
      const newSlide = {
        ...defaultHeroSlideDefaults,
        id: Date.now(),
        theme,
        brand: "Meltora",
        titleWhite: theme === "ghee" ? "Golden" : "Velvet",
        titleGold: theme === "ghee" ? "Desi Ghee" : "Chocolate",
        line1: theme === "ghee" ? "Pure Bilona Goodness" : "Rich Artisanal Cocoa",
        line2: "Handcrafted Luxury",
        customImageUrl: "",
      };
      dispatch({ type: ActionTypes.ADD_HERO_SLIDE, payload: newSlide });
      const nextSlides = [...state.heroSlides, newSlide];
      try {
        const res = await apiFetch(
          "/api/hero-slides",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slides: nextSlides }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return -1;
        }
        const d = await res.json().catch(() => ({}));
        if (d.storeVersion) lastSyncedVersionRef.current = Number(d.storeVersion);
        broadcastStoreSync(d.storeVersion);
        triggerToast("New hero slide added!");
        return nextSlides.length - 1;
      } catch (e) {
        console.warn("Failed to add hero slide", e);
        return nextSlides.length - 1;
      }
    },
    [state.heroSlides, state.adminToken, logoutAdmin, triggerToast]
  );

  const deleteHeroSlide = useCallback(
    async (index) => {
      if (state.heroSlides.length <= 1) {
        triggerToast("At least one hero slide is required.");
        return;
      }
      dispatch({ type: ActionTypes.DELETE_HERO_SLIDE, payload: index });
      const nextSlides = state.heroSlides.filter((_, i) => i !== index);
      try {
        const res = await apiFetch(
          "/api/hero-slides",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slides: nextSlides }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return;
        }
        const d = await res.json().catch(() => ({}));
        if (d.storeVersion) lastSyncedVersionRef.current = Number(d.storeVersion);
        broadcastStoreSync(d.storeVersion);
        triggerToast("Hero slide removed.");
      } catch (e) {
        console.warn("Failed to delete hero slide", e);
      }
    },
    [state.heroSlides, state.adminToken, logoutAdmin, triggerToast]
  );

  const openDrawer = useCallback(() => dispatch({ type: ActionTypes.OPEN_DRAWER }), []);
  const openOrderSheet = useCallback(
    (productInfo = null) => dispatch({ type: ActionTypes.OPEN_ORDER_SHEET, payload: productInfo }),
    []
  );
  const openOrdersModal = useCallback(() => {
    dispatch({ type: ActionTypes.OPEN_ORDERS_MODAL });
    loadSavedOrders();
  }, [loadSavedOrders]);
  const closeOrdersModal = useCallback(() => dispatch({ type: ActionTypes.CLOSE_ORDERS_MODAL }), []);

  const openCustomizer = useCallback((tab = "addProduct", defaultCategory = "chocolate") => {
    dispatch({ type: ActionTypes.OPEN_CUSTOMIZER, payload: { tab, defaultCategory } });
  }, []);
  const closeCustomizer = useCallback(() => dispatch({ type: ActionTypes.CLOSE_CUSTOMIZER }), []);
  const setCustomizerTab = useCallback((tab) => dispatch({ type: ActionTypes.SET_CUSTOMIZER_TAB, payload: tab }), []);
  const closeOverlays = useCallback(() => dispatch({ type: ActionTypes.CLOSE_ALL_OVERLAYS }), []);

  const addProduct = useCallback(
    async ({ category, line1, line2, fullName, price, imageUrl, weight, description }) => {
      try {
        const res = await apiFetch(
          "/api/products",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ category, line1, line2, fullName, price, imageUrl, weight, description }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (data.success && data.product) {
          if (data.product.imageUrl) preloadImageUrl(data.product.imageUrl);
          if (data.storeVersion) lastSyncedVersionRef.current = Number(data.storeVersion);
          broadcastStoreSync(data.storeVersion);
          dispatch({ type: ActionTypes.PRODUCT_ADDED, payload: data.product });
          triggerToast(`Added ${data.product.fullName} to ${category === "ghee" ? "Desi Ghee" : "Chocolates"}!`);
          return true;
        }
        triggerToast("Failed to add product. Please check values.");
        return false;
      } catch {
        triggerToast("Backend error. Check if Python server is running.");
        return false;
      }
    },
    [state.adminToken, logoutAdmin, triggerToast]
  );

  const updateProduct = useCallback(
    async (productId, updates) => {
      try {
        const res = await apiFetch(
          `/api/products/${productId}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updates),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (data.success && data.product) {
          if (data.product.imageUrl) preloadImageUrl(data.product.imageUrl);
          if (data.storeVersion) lastSyncedVersionRef.current = Number(data.storeVersion);
          broadcastStoreSync(data.storeVersion);
          dispatch({ type: ActionTypes.PRODUCT_UPDATED, payload: data.product });
          triggerToast(`Updated ${data.product.fullName}!`);
          return true;
        }
        triggerToast("Failed to update product.");
        return false;
      } catch {
        triggerToast("Backend error while updating product.");
        return false;
      }
    },
    [state.adminToken, logoutAdmin, triggerToast]
  );

  const deleteProduct = useCallback(
    async (productId, category) => {
      try {
        const res = await apiFetch(`/api/products/${productId}`, { method: "DELETE" }, state.adminToken);
        if (res.status === 401) {
          logoutAdmin();
          return;
        }
        const data = await res.json();
        if (data.success) {
          if (data.storeVersion) lastSyncedVersionRef.current = Number(data.storeVersion);
          broadcastStoreSync(data.storeVersion);
          dispatch({ type: ActionTypes.PRODUCT_DELETED, payload: { id: productId, category } });
          triggerToast("Product removed successfully.");
        }
      } catch {
        triggerToast("Failed to delete product.");
      }
    },
    [state.adminToken, logoutAdmin, triggerToast]
  );

  const saveStoreSettings = useCallback(
    async (newSettings) => {
      const statePatch = { ...newSettings };
      delete statePatch.geminiApiKey;
      if (Object.keys(statePatch).length > 0) {
        dispatch({ type: ActionTypes.SETTINGS_UPDATED, payload: statePatch });
      }
      try {
        const res = await apiFetch(
          "/api/settings",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newSettings),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (data.success) {
          if (typeof data.config?.geminiConfigured === "boolean") {
            dispatch({ type: ActionTypes.AI_STATUS_SET, payload: data.config.geminiConfigured });
          }
          if (data.storeVersion) lastSyncedVersionRef.current = Number(data.storeVersion);
          broadcastStoreSync(data.storeVersion);
          triggerToast("Settings saved!");
          return true;
        }
      } catch {
        triggerToast("Saved locally (backend offline).");
      }
      return false;
    },
    [state.adminToken, logoutAdmin, triggerToast]
  );

  const previewSiteConfig = useCallback((patch) => {
    dispatch({ type: ActionTypes.SITE_CONFIG_UPDATED, payload: patch });
  }, []);

  const saveSiteConfig = useCallback(
    async (nextSiteConfig, customToast = "Full-site theme saved!") => {
      const merged = { ...DEFAULT_SITE_CONFIG, ...state.siteConfig, ...(nextSiteConfig || {}) };
      dispatch({ type: ActionTypes.SITE_CONFIG_UPDATED, payload: merged });
      try {
        const res = await apiFetch(
          "/api/settings",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ siteConfig: merged }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (data.success) {
          if (data.storeVersion) lastSyncedVersionRef.current = Number(data.storeVersion);
          broadcastStoreSync(data.storeVersion);
          triggerToast(customToast);
          return true;
        }
      } catch {
        triggerToast("Theme applied locally (backend offline).");
      }
      return false;
    },
    [state.siteConfig, state.adminToken, logoutAdmin, triggerToast]
  );

  const applySeasonPreset = useCallback(
    async (presetId) => {
      const preset = SEASONAL_THEME_PRESETS.find((p) => p.id === presetId);
      if (!preset) return false;

      const nextSiteConfig = {
        ...DEFAULT_SITE_CONFIG,
        ...state.siteConfig,
        ...preset.sitePatch,
      };
      const nextSections = {};
      Object.entries(state.sectionSettings || {}).forEach(([k, sec]) => {
        const override =
          preset.sectionOverrides?.[k] ||
          preset.sectionOverrides?.chocolate ||
          {};
        nextSections[k] = { ...sec, ...override };
      });

      const nextSlides = (state.heroSlides || []).map((s) => ({
        ...s,
        bgColor: preset.sitePatch?.headerBgStart || s.bgColor || "",
        bgColorEnd: preset.sitePatch?.headerBgEnd || s.bgColorEnd || "",
        fontFamily: preset.sitePatch?.fontFamily || s.fontFamily || state.heroFont,
      }));

      dispatch({ type: ActionTypes.SITE_CONFIG_UPDATED, payload: nextSiteConfig });
      dispatch({ type: ActionTypes.SECTION_SETTINGS_UPDATED, payload: nextSections });
      dispatch({ type: ActionTypes.HERO_SLIDES_REPLACED, payload: nextSlides });

      try {
        const [res] = await Promise.all([
          apiFetch(
            "/api/settings",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                siteConfig: nextSiteConfig,
                sectionSettings: nextSections,
              }),
            },
            state.adminToken
          ),
          apiFetch(
            "/api/hero-slides",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ slides: nextSlides }),
            },
            state.adminToken
          ),
        ]);
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (data.success) {
          if (data.storeVersion) lastSyncedVersionRef.current = Number(data.storeVersion);
          broadcastStoreSync(data.storeVersion);
          triggerToast(`${preset.name} theme activated everywhere!`);
          return true;
        }
      } catch {
        triggerToast(`${preset.name} applied locally (backend offline).`);
      }
      return false;
    },
    [state.siteConfig, state.sectionSettings, state.heroSlides, state.heroFont, state.adminToken, logoutAdmin, triggerToast]
  );

  const applyLuxuryTheme = useCallback(
    async (luxTheme) => {
      if (!luxTheme?.sitePatch) return false;
      const nextSiteConfig = {
        ...DEFAULT_SITE_CONFIG,
        ...state.siteConfig,
        ...luxTheme.sitePatch,
      };
      const nextSections = {};
      getOrderedSectionEntries(state.sectionSettings).forEach(([k, sec], idx) => {
        const styleBlock =
          k === "ghee" || idx % 2 === 1
            ? luxTheme.sectionStyle?.secondary
            : luxTheme.sectionStyle?.primary;
        nextSections[k] = {
          ...sec,
          ...(styleBlock || {}),
        };
      });
      const nextSlides = (state.heroSlides || []).map((s) => ({
        ...s,
        bgColor: luxTheme.heroPatch?.bgColor || s.bgColor || "",
        bgColorEnd: luxTheme.heroPatch?.bgColorEnd || s.bgColorEnd || "",
        fontFamily: luxTheme.heroPatch?.fontFamily || s.fontFamily || state.heroFont,
      }));

      dispatch({ type: ActionTypes.SITE_CONFIG_UPDATED, payload: nextSiteConfig });
      dispatch({ type: ActionTypes.SECTION_SETTINGS_UPDATED, payload: nextSections });
      dispatch({ type: ActionTypes.HERO_SLIDES_REPLACED, payload: nextSlides });

      try {
        const [res] = await Promise.all([
          apiFetch(
            "/api/settings",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                siteConfig: nextSiteConfig,
                sectionSettings: nextSections,
              }),
            },
            state.adminToken
          ),
          apiFetch(
            "/api/hero-slides",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ slides: nextSlides }),
            },
            state.adminToken
          ),
        ]);
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (data.success) {
          if (data.storeVersion) lastSyncedVersionRef.current = Number(data.storeVersion);
          broadcastStoreSync(data.storeVersion);
          triggerToast(`${luxTheme.name} (${luxTheme.code}) activated!`);
          return true;
        }
      } catch {
        triggerToast(`${luxTheme.name} applied locally.`);
      }
      return false;
    },
    [state.siteConfig, state.sectionSettings, state.heroSlides, state.heroFont, state.adminToken, logoutAdmin, triggerToast]
  );

  const saveGeminiApiKey = useCallback(
    async (geminiApiKey) => {
      if (!state.adminToken) return false;
      try {
        const res = await apiFetch(
          "/api/settings",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ geminiApiKey: String(geminiApiKey || "").trim() }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (data.success) {
          const ready = Boolean(data.config?.geminiConfigured);
          dispatch({ type: ActionTypes.AI_STATUS_SET, payload: ready });
          triggerToast(ready ? "Gemini API Key saved securely!" : "Gemini key cleared.");
          return true;
        }
      } catch {
        triggerToast("Could not save Gemini API key.");
      }
      return false;
    },
    [state.adminToken, logoutAdmin, triggerToast]
  );

  const fetchBackendMetrics = useCallback(async () => {
    if (!state.adminToken) return null;
    try {
      const res = await apiFetch("/api/admin/health-metrics", { method: "GET" }, state.adminToken);
      if (res.status === 401) {
        logoutAdmin();
        return null;
      }
      if (res.ok) {
        const data = await res.json();
        dispatch({ type: ActionTypes.BACKEND_METRICS_LOADED, payload: data });
        if (typeof data.geminiConfigured === "boolean") {
          dispatch({ type: ActionTypes.AI_STATUS_SET, payload: data.geminiConfigured });
        }
        return data;
      }
    } catch {
      // ignore metrics blip
    }
    return null;
  }, [state.adminToken, logoutAdmin]);

  const runAdminAiCommand = useCallback(
    async (promptText, language = "hi-IN") => {
      const cleanPrompt = String(promptText || "").trim();
      if (!cleanPrompt) return { success: false, error: "Please enter or speak a command." };
      dispatch({ type: ActionTypes.AI_RUN_START });
      try {
        const res = await apiFetch(
          "/api/admin/ai-customize",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: cleanPrompt, language, applyNow: true }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return { success: false, error: "Session expired." };
        }
        const data = await res.json();
        if (!res.ok || !data.success) {
          const errMsg = data.error || "MeltOra AI request failed.";
          dispatch({ type: ActionTypes.AI_RUN_ERROR, payload: errMsg });
          triggerToast(errMsg);
          return { success: false, needsApiKey: Boolean(data.needsApiKey), error: errMsg };
        }

        if (data.siteConfig) {
          dispatch({ type: ActionTypes.SITE_CONFIG_UPDATED, payload: data.siteConfig });
        }
        if (data.sectionSettings) {
          dispatch({ type: ActionTypes.SECTION_SETTINGS_UPDATED, payload: data.sectionSettings });
        }
        if (data.heroSettings) {
          const hs = data.heroSettings;
          if (hs.heroAnimation) dispatch({ type: ActionTypes.SET_HERO_ANIMATION, payload: hs.heroAnimation });
          if (hs.heroFont) dispatch({ type: ActionTypes.SET_HERO_FONT, payload: hs.heroFont });
          if (hs.heroHeight || typeof hs.heroFullBleed === "boolean") {
            dispatch({ type: ActionTypes.SET_HERO_DIMENSIONS, payload: hs });
          }
          if (typeof hs.heroTransitionBlur === "boolean") {
            dispatch({ type: ActionTypes.SET_HERO_TRANSITION_BLUR, payload: hs.heroTransitionBlur });
          }
        }
        if (data.storeVersion) {
          lastSyncedVersionRef.current = Number(data.storeVersion);
          broadcastStoreSync(data.storeVersion);
        }
        await silentRefreshHomeData(true);
        if (data.ordersChanged) {
          await loadSavedOrders();
        }
        await fetchBackendMetrics();

        const entry = {
          id: Date.now(),
          prompt: cleanPrompt,
          summary: data.summary,
          appliedChanges: data.appliedChanges || [],
          latencyMs: data.latencyMs,
        };
        dispatch({ type: ActionTypes.AI_RUN_DONE, payload: entry });
        triggerToast(data.summary || "MeltOra AI applied changes!");
        return { success: true, entry };
      } catch {
        const msg = "MeltOra AI connection failed. Check backend server.";
        dispatch({ type: ActionTypes.AI_RUN_ERROR, payload: msg });
        triggerToast(msg);
        return { success: false, error: msg };
      }
    },
    [
      state.adminToken,
      logoutAdmin,
      triggerToast,
      silentRefreshHomeData,
      loadSavedOrders,
      fetchBackendMetrics,
    ]
  );

  const updateOrderStatus = useCallback(
    async (orderId, nextStatus) => {
      if (!state.adminToken) return false;
      try {
        const res = await apiFetch(
          `/api/orders/${orderId}/status`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: nextStatus }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (res.ok && data.success) {
          dispatch({
            type: ActionTypes.ORDER_STATUS_UPDATED,
            payload: { id: orderId, status: data.status },
          });
          fetchBackendMetrics();
          triggerToast(`Order status updated to ${data.status}!`);
          return true;
        }
        triggerToast(data.error || "Could not update status.");
      } catch {
        triggerToast("Error updating order status.");
      }
      return false;
    },
    [state.adminToken, logoutAdmin, fetchBackendMetrics, triggerToast]
  );

  const askCustomerGemini = useCallback(async (promptText, language = "hi-IN") => {
    const cleanPrompt = String(promptText || "").trim();
    if (!cleanPrompt) return { success: false, error: "Please ask a question." };
    dispatch({ type: ActionTypes.CUSTOMER_AI_START });
    try {
      const res = await apiFetch("/api/customer/ai-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: cleanPrompt, language }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const errMsg = data.error || "Assistant is currently busy.";
        dispatch({ type: ActionTypes.CUSTOMER_AI_ERROR, payload: errMsg });
        return { success: false, error: errMsg };
      }
      const msgObj = {
        id: Date.now(),
        question: cleanPrompt,
        reply: data.reply,
        recommendedProductIds: data.recommendedProductIds || [],
        suggestedAction: data.suggestedAction || "none",
      };
      dispatch({ type: ActionTypes.CUSTOMER_AI_DONE, payload: msgObj });
      return { success: true, ...msgObj };
    } catch {
      const msg = "Could not connect to store assistant. Try WhatsApp chat below.";
      dispatch({ type: ActionTypes.CUSTOMER_AI_ERROR, payload: msg });
      return { success: false, error: msg };
    }
  }, []);

  const loadAiTraining = useCallback(async () => {
    if (!state.adminToken) return null;
    try {
      const res = await apiFetch("/api/admin/ai-training", { method: "GET" }, state.adminToken);
      if (res.status === 401) {
        logoutAdmin();
        return null;
      }
      const data = await res.json();
      if (res.ok && data.success && data.training) {
        dispatch({ type: ActionTypes.AI_TRAINING_LOADED, payload: data.training });
        return data.training;
      }
    } catch {
      // ignore offline training blip
    }
    return null;
  }, [state.adminToken, logoutAdmin]);

  const saveAiTraining = useCallback(
    async (trainingPayload) => {
      if (!state.adminToken) return false;
      dispatch({ type: ActionTypes.AI_TRAINING_SAVING, payload: true });
      try {
        const res = await apiFetch(
          "/api/admin/ai-training",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ training: trainingPayload }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (res.ok && data.success) {
          dispatch({ type: ActionTypes.AI_TRAINING_LOADED, payload: data.training });
          if (data.storeVersion) lastSyncedVersionRef.current = Number(data.storeVersion);
          triggerToast("AI Training knowledge saved!");
          return true;
        }
        dispatch({ type: ActionTypes.AI_TRAINING_SAVING, payload: false });
        triggerToast(data.error || "Failed to save AI training.");
      } catch {
        dispatch({ type: ActionTypes.AI_TRAINING_SAVING, payload: false });
        triggerToast("Backend offline while saving training.");
      }
      return false;
    },
    [state.adminToken, logoutAdmin, triggerToast]
  );

  const runAiImageAction = useCallback(
    async ({ mode = "remove-bg", prompt = "", sourceImageUrl = "", targetType = "none", targetId = "" }) => {
      if (!state.adminToken) return { url: "", error: "Admin auth required." };
      dispatch({ type: ActionTypes.AI_IMAGE_BUSY, payload: true });
      try {
        if (mode === "remove-bg") {
          const cleanFile = await removeBackgroundOffline(sourceImageUrl, (target) =>
            apiFetch(`/api/admin/proxy-image?url=${encodeURIComponent(target)}`, { method: "GET" }, state.adminToken)
          );
          const fd = new FormData();
          fd.append("file", cleanFile);
          const upRes = await apiFetch("/api/upload-image", { method: "POST", body: fd }, state.adminToken);
          if (upRes.status === 401) {
            logoutAdmin();
            return { url: "", error: "Session expired." };
          }
          const upData = await upRes.json();
          if (upRes.ok && upData.success && upData.url) {
            await preloadImageUrl(upData.url);
            triggerToast("Background removed offline!");
            return { url: upData.url, error: "" };
          }
          throw new Error(upData.error || "Could not save background-removed image.");
        }

        const res = await apiFetch(
          "/api/admin/ai-image",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode,
              prompt,
              sourceImageUrl,
              targetType,
              targetId,
            }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return { url: "", error: "Session expired." };
        }
        const data = await res.json();
        if (res.ok && data.success && data.imageUrl) {
          await preloadImageUrl(data.imageUrl);
          if (data.storeVersion) {
            lastSyncedVersionRef.current = Number(data.storeVersion);
            broadcastStoreSync(data.storeVersion);
            await silentRefreshHomeData(true);
          }
          triggerToast("AI image generated!");
          return { url: data.imageUrl, error: "" };
        }
        const msg = data.error || "AI image tool failed.";
        triggerToast(msg);
        return { url: "", error: msg };
      } catch (err) {
        const msg = err?.message || "Offline background removal failed.";
        triggerToast(msg);
        return { url: "", error: msg };
      } finally {
        dispatch({ type: ActionTypes.AI_IMAGE_BUSY, payload: false });
      }
    },
    [state.adminToken, logoutAdmin, silentRefreshHomeData, triggerToast]
  );

  const uploadImageToCloudinary = useCallback(
    async (file) => {
      if (!file) return { url: "", error: "No file selected" };

      // 1. Try backend Cloudinary upload proxy (supports signed .env credentials or saved preset)
      try {
        const formData = new FormData();
        formData.append("file", file);
        const res = await apiFetch(
          "/api/upload-image",
          {
            method: "POST",
            body: formData,
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return { url: "", error: "Session expired" };
        }
        const data = await res.json();
        if (res.ok && data.success && data.url) {
          triggerToast(
            data.storage === "local"
              ? "Image saved directly to store!"
              : "Uploaded to Cloudinary!"
          );
          return { url: data.url, error: "" };
        }
        if (!(state.cloudinaryCloudName && state.cloudinaryUploadPreset)) {
          const msg = data.error || "Cloudinary upload failed";
          triggerToast(msg);
          return { url: "", error: msg };
        }
      } catch {
        if (!(state.cloudinaryCloudName && state.cloudinaryUploadPreset)) {
          const msg = "Upload failed. Paste Cloudinary URL or configure Studio -> Setup.";
          triggerToast(msg);
          return { url: "", error: msg };
        }
      }

      // 2. Direct unsigned browser upload to Cloudinary if cloudName & uploadPreset are configured
      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("upload_preset", state.cloudinaryUploadPreset);
        fd.append("folder", "meltora");
        const directRes = await fetch(
          `https://api.cloudinary.com/v1_1/${state.cloudinaryCloudName}/image/upload`,
          { method: "POST", body: fd }
        );
        const directData = await directRes.json();
        if (directRes.ok && (directData.secure_url || directData.url)) {
          const url = directData.secure_url || directData.url;
          triggerToast("Uploaded to Cloudinary!");
          return { url, error: "" };
        }
        const errMsg = directData?.error?.message || "Cloudinary upload failed";
        triggerToast(errMsg);
        return { url: "", error: errMsg };
      } catch {
        triggerToast("Cloudinary upload failed.");
        return { url: "", error: "Cloudinary upload failed" };
      }
    },
    [
      state.adminToken,
      state.cloudinaryCloudName,
      state.cloudinaryUploadPreset,
      logoutAdmin,
      triggerToast,
    ]
  );

  const saveSectionSettings = useCallback(
    async (newSectionSettings, customToast = "Sections updated live!") => {
      const merged = mergeDynamicSectionSettings(newSectionSettings);
      dispatch({ type: ActionTypes.SECTION_SETTINGS_UPDATED, payload: merged });
      try {
        const res = await apiFetch(
          "/api/settings",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sectionSettings: merged }),
          },
          state.adminToken
        );
        if (res.status === 401) {
          logoutAdmin();
          return false;
        }
        const data = await res.json();
        if (data.success) {
          if (data.storeVersion) lastSyncedVersionRef.current = Number(data.storeVersion);
          broadcastStoreSync(data.storeVersion);
          triggerToast(customToast);
          return true;
        }
      } catch {
        triggerToast("Section settings saved locally (backend offline).");
      }
      return false;
    },
    [state.adminToken, logoutAdmin, triggerToast]
  );

  const moveSection = useCallback(
    async (sectionKey, direction = "up") => {
      const ordered = getOrderedSectionEntries(state.sectionSettings);
      const idx = ordered.findIndex(([k]) => k === sectionKey);
      if (idx < 0) return false;
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= ordered.length) return false;

      const reordered = [...ordered];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(swapIdx, 0, moved);

      const nextSections = {};
      reordered.forEach(([k, sec], i) => {
        nextSections[k] = { ...sec, sortOrder: i };
      });
      return saveSectionSettings(nextSections, "Section order updated!");
    },
    [state.sectionSettings, saveSectionSettings]
  );

  const redirectToWhatsApp = useCallback(
    ({
      product = null,
      category = "chocolate",
      quantity = 1,
      customerName = "",
      forceMode = null,
      fromScan = false,
    } = {}) => {
      const resolvedCategory = product?.category || category || "chocolate";
      const message = product
        ? buildProductWhatsAppMessage({ product, quantity, customerName, fromScan })
        : `Hello MeltOra! I'd like to explore & order your ${
            resolvedCategory === "ghee" ? "Pure Desi Ghee" : "Artisanal Chocolates"
          }.`;

      const url = getWhatsAppRedirectUrl({
        category: resolvedCategory,
        routingMode: state.whatsappRoutingMode,
        chocolateWhatsappNumber: state.chocolateWhatsappNumber,
        gheeWhatsappNumber: state.gheeWhatsappNumber,
        whatsappGroupLink: state.whatsappGroupLink,
        message,
        forceMode,
      });

      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(message).catch(() => {});
      }

      window.open(url, "_blank", "noopener,noreferrer");

      const prodName =
        product?.fullName ||
        product?.full_name ||
        `MeltOra ${resolvedCategory === "ghee" ? "Desi Ghee" : "Chocolate"} Inquiry`;

      apiFetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName?.trim() || (fromScan ? "QR Scan Visitor" : "Direct WhatsApp Visitor"),
          productName: prodName,
          category: resolvedCategory,
          quantity,
        }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res?.success) {
            dispatch({ type: ActionTypes.ORDER_CREATED, payload: res });
            triggerToast(`Opening WhatsApp • Ref ${res.orderCode}`);
            if (state.isAdmin && state.adminAuthenticated) loadSavedOrders();
          }
        })
        .catch(() => {
          triggerToast("Redirecting to WhatsApp...");
        });
    },
    [
      state.isAdmin,
      state.adminAuthenticated,
      state.whatsappRoutingMode,
      state.chocolateWhatsappNumber,
      state.gheeWhatsappNumber,
      state.whatsappGroupLink,
      triggerToast,
      loadSavedOrders,
    ]
  );

  const addToCart = useCallback(
    (product, quantity = 1) => {
      if (!product?.id) return;
      dispatch({ type: ActionTypes.ADD_TO_CART, payload: { product, quantity } });
      triggerToast(`Added ${product.fullName || product.full_name} to Cart!`);
    },
    [triggerToast]
  );

  const updateCartQty = useCallback((id, quantity) => {
    dispatch({ type: ActionTypes.UPDATE_CART_QTY, payload: { id, quantity } });
  }, []);

  const removeFromCart = useCallback((id) => {
    dispatch({ type: ActionTypes.REMOVE_FROM_CART, payload: id });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: ActionTypes.CLEAR_CART });
  }, []);

  const placeCartWhatsAppOrder = useCallback(
    (customerName = "") => {
      const items = state.cartItems || [];
      if (!items.length) return;
      const lines = items.map(
        (it, i) => `${i + 1}. ${it.fullName} × ${it.quantity} (₹${(it.price || 0) * (it.quantity || 1)})`
      );
      const total = items.reduce(
        (sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1),
        0
      );
      const totalQty = items.reduce((sum, it) => sum + Number(it.quantity || 1), 0);
      const hasGhee = items.some((it) => it.category === "ghee");
      const hasChoco = items.some((it) => it.category !== "ghee");
      const primaryCategory = hasChoco ? "chocolate" : "ghee";

      const msg = [
        "Hello MeltOra! I would like to place a Cart Order:",
        ...lines,
        `Total Amount: ₹${total}`,
        customerName?.trim() ? `Name / Note: ${customerName.trim()}` : null,
      ]
        .filter(Boolean)
        .join("\n");

      const url = getWhatsAppRedirectUrl({
        category: primaryCategory,
        routingMode: state.whatsappRoutingMode,
        chocolateWhatsappNumber: state.chocolateWhatsappNumber,
        gheeWhatsappNumber: state.gheeWhatsappNumber,
        whatsappGroupLink: state.whatsappGroupLink,
        message: msg,
        forceMode: hasGhee && hasChoco ? "group" : null,
      });

      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(msg).catch(() => {});
      }
      window.open(url, "_blank", "noopener,noreferrer");

      const summaryProduct =
        items.length === 1
          ? items[0].fullName
          : `${items[0].fullName} + ${items.length - 1} more item(s)`;

      apiFetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName?.trim() || "Cart Order Customer",
          productName: summaryProduct,
          category: primaryCategory,
          quantity: totalQty,
        }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res?.success) {
            dispatch({ type: ActionTypes.ORDER_CREATED, payload: res });
            dispatch({ type: ActionTypes.CLEAR_CART });
            triggerToast(`Cart Order sent • Ref ${res.orderCode}`);
            if (state.isAdmin && state.adminAuthenticated) loadSavedOrders();
          }
        })
        .catch(() => {
          triggerToast("Opening WhatsApp for Cart Order...");
        });
    },
    [
      state.cartItems,
      state.isAdmin,
      state.adminAuthenticated,
      state.whatsappRoutingMode,
      state.chocolateWhatsappNumber,
      state.gheeWhatsappNumber,
      state.whatsappGroupLink,
      triggerToast,
      loadSavedOrders,
    ]
  );

  const actions = useMemo(
    () => ({
      verifyAdminSession,
      loginAdmin,
      logoutAdmin,
      navigateTo,
      openProductDetail,
      goBackFromProduct,
      setExploreCategory,
      loadHomeData,
      silentRefreshHomeData,
      loadSavedOrders,
      updateOrderStatus,
      deleteOrder,
      clearAllOrders,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      placeCartWhatsAppOrder,
      selectHeroSlide,
      nextHeroSlide,
      prevHeroSlide,
      setHeroAnimation,
      setHeroAutoPlaySpeed,
      setHeroFont,
      setHeroTransitionBlur,
      setHeroDimensions,
      toggleHeroAutoPlay,
      updateHeroSlide,
      addHeroSlide,
      deleteHeroSlide,
      openDrawer,
      openOrderSheet,
      openOrdersModal,
      closeOrdersModal,
      openCustomizer,
      closeCustomizer,
      setCustomizerTab,
      closeOverlays,
      addProduct,
      updateProduct,
      deleteProduct,
      saveStoreSettings,
      saveSectionSettings,
      moveSection,
      previewSiteConfig,
      saveSiteConfig,
      applySeasonPreset,
      applyLuxuryTheme,
      saveGeminiApiKey,
      fetchBackendMetrics,
      runAdminAiCommand,
      askCustomerGemini,
      loadAiTraining,
      saveAiTraining,
      runAiImageAction,
      uploadImageToCloudinary,
      redirectToWhatsApp,
    }),
    [
      verifyAdminSession,
      loginAdmin,
      logoutAdmin,
      navigateTo,
      openProductDetail,
      goBackFromProduct,
      setExploreCategory,
      loadHomeData,
      silentRefreshHomeData,
      loadSavedOrders,
      updateOrderStatus,
      deleteOrder,
      clearAllOrders,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      placeCartWhatsAppOrder,
      selectHeroSlide,
      nextHeroSlide,
      prevHeroSlide,
      setHeroAnimation,
      setHeroAutoPlaySpeed,
      setHeroFont,
      setHeroTransitionBlur,
      setHeroDimensions,
      toggleHeroAutoPlay,
      updateHeroSlide,
      addHeroSlide,
      deleteHeroSlide,
      openDrawer,
      openOrderSheet,
      openOrdersModal,
      closeOrdersModal,
      openCustomizer,
      closeCustomizer,
      setCustomizerTab,
      closeOverlays,
      addProduct,
      updateProduct,
      deleteProduct,
      saveStoreSettings,
      saveSectionSettings,
      moveSection,
      previewSiteConfig,
      saveSiteConfig,
      applySeasonPreset,
      applyLuxuryTheme,
      saveGeminiApiKey,
      fetchBackendMetrics,
      runAdminAiCommand,
      askCustomerGemini,
      loadAiTraining,
      saveAiTraining,
      runAiImageAction,
      uploadImageToCloudinary,
      redirectToWhatsApp,
    ]
  );

  return { state, actions };
}
