import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowRight, ArrowUp, Pause, Pencil, Play, Plus } from "lucide-react";
import { HeroSlideArtwork } from "../components/ProductArtwork";
import ProductCard from "../components/ProductCard";
import { useMeltoraTheme } from "../context/themePresets";
import { getOrderedSectionEntries } from "../flux/meltoraFlux";

const ALL_SECTION_THEMES = new Set([
  "emerald-gold",
  "rich-cocoa",
  "velvet-truffle",
  "royal-caramel",
  "white-gold",
  "golden-bilona",
  "royal-amber",
  "heritage-bronze",
  "warm-cream",
  "custom",
]);
const CARD_STYLES = new Set([
  "match",
  "dark-luxury",
  "warm-ivory",
  "crisp-white",
  "custom",
]);

function getSectionCustomStyle(sec) {
  if (!sec) return undefined;
  const vars = {};
  if (sec.theme === "custom") {
    vars["--sec-bg"] = sec.customBg || "#040C07";
    vars["--sec-bg-end"] = sec.customBgEnd || sec.customBg || "#0E2F1E";
    vars["--sec-accent"] = sec.customAccent || "#F8CA49";
    vars["--sec-text"] = sec.customText || "#FFFFFF";
  }
  if (sec.cardStyle === "custom") {
    vars["--card-bg"] = sec.cardBg || "#0B2217";
    vars["--card-text"] = sec.cardText || "#FFFFFF";
    vars["--card-border"] = sec.cardBorder || "#EAB543";
  }
  return Object.keys(vars).length ? vars : undefined;
}

function SlideBadgeLabel({ theme }) {
  if (theme === "ghee") {
    return <span className="hero-badge-tag">100% Pure Desi Ghee</span>;
  }
  if (theme === "combo") {
    return <span className="hero-badge-tag">Scan &amp; Explore</span>;
  }
  return <span className="hero-badge-tag">Handcrafted Chocolate</span>;
}

export default function HomePage({ state, actions }) {
  const { theme } = useMeltoraTheme();
  const touchStartX = useRef(null);
  const currentSlide = state.heroSlides[state.activeSlide] || state.heroSlides[0];
  const slideTheme = currentSlide.theme || "chocolate";
  const fontKey = currentSlide.fontFamily || state.heroFont || "fraunces";
  const isTrackSlide = state.heroAnimation === "slide";
  const heroHeight = Number(state.heroHeight || 220);
  const isFullBleed = state.heroFullBleed !== false;

  const heroBannerStyle = {
    minHeight: `${heroHeight}px`,
    background: currentSlide.bgColor
      ? `linear-gradient(135deg, ${currentSlide.bgColor} 0%, ${
          currentSlide.bgColorEnd || currentSlide.bgColor
        } 100%)`
      : `linear-gradient(135deg, ${theme.headerBgStart} 0%, ${theme.headerBgEnd} 100%)`,
  };

  const orderedSections = getOrderedSectionEntries(state.sectionSettings);
  const visibleExploreSections = orderedSections.filter(
    ([, sec]) => sec.visible !== false || state.isAdmin
  );
  const allProducts =
    state.products?.length > 0
      ? state.products
      : [
          ...(state.chocolates || []).map((p) => ({ ...p, category: "chocolate" })),
          ...(state.ghees || []).map((p) => ({ ...p, category: "ghee" })),
        ];

  useEffect(() => {
    if (!state.isHeroAutoPlay) return;
    const interval = setInterval(() => {
      actions.nextHeroSlide();
    }, state.heroAutoPlaySpeed || 4500);
    return () => clearInterval(interval);
  }, [state.isHeroAutoPlay, state.heroAutoPlaySpeed, actions]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(diff) > 36) {
      if (diff > 0) actions.nextHeroSlide();
      else actions.prevHeroSlide();
    }
  };

  const renderSlidePane = (slide, idx) => {
    const sTheme = slide.theme || "chocolate";
    const sFont = slide.fontFamily || state.heroFont || "fraunces";
    const sHasCustomImage = Boolean(slide.customImageUrl);
    const sImageLayout = sHasCustomImage ? slide.imageLayout || "showcase" : "svg";
    const sHasText = Boolean(
      slide.titleWhite || slide.titleGold || slide.line1 || slide.line2
    );
    const sTextAlign = slide.textAlign || "left";
    const isFullBannerPane = sImageLayout === "full-banner";

    return (
      <div
        key={slide.id ?? idx}
        className={`hero-slide-pane hero-font-${sFont} hero-layout-${sImageLayout} ${
          isFullBannerPane ? "hero-pane-full-bleed" : ""
        } ${!sHasText && sHasCustomImage ? "hero-image-only" : ""} ${
          !isTrackSlide ? `hero-anim-${state.heroAnimation}` : ""
        } ${state.heroTransitionBlur ? "hero-with-blur" : "hero-no-blur"}`}
        style={{ minHeight: `${heroHeight}px` }}
      >
        <div
          className="hero-inner-stage"
          style={{ minHeight: `${Math.max(150, heroHeight - 28)}px` }}
        >
          {(sHasText || !sHasCustomImage) && (
            <motion.div
              className={`hero-text-box hero-align-${sTextAlign}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <SlideBadgeLabel theme={sTheme} />
              {slide.brand && <div className="hero-logo-text">{slide.brand}</div>}
              {(slide.titleWhite || slide.titleGold) && (
                <div className="hero-headline">
                  {slide.titleWhite}{" "}
                  {slide.titleGold && <span className="gold">{slide.titleGold}</span>}
                </div>
              )}
              {(slide.line1 || slide.line2) && (
                <p className="hero-subtext">
                  {slide.line1}
                  {slide.line1 && slide.line2 && <br />}
                  {slide.line2}
                </p>
              )}
            </motion.div>
          )}

          {!sHasText && sHasCustomImage && !isFullBannerPane && (
            <div className="hero-floating-pill">
              <SlideBadgeLabel theme={sTheme} />
              {slide.brand && <span className="hero-floating-brand">{slide.brand}</span>}
            </div>
          )}

          <HeroSlideArtwork slide={slide} />
        </div>
      </div>
    );
  };

  return (
    <>
      {/* 1. DYNAMIC ANIMATED HERO BANNER */}
      {(theme.heroBannerVisible !== false || state.isAdmin) && (
      <section
        className={`hero-wrap ${isFullBleed ? "hero-wrap-full" : ""} ${
          theme.heroBannerVisible === false ? "is-section-hidden" : ""
        }`}
        style={{
          background: `linear-gradient(180deg, ${theme.headerBgEnd} 0%, rgba(246, 250, 247, 0) 68%)`,
        }}
      >
        <div className="hero-banner-outer">
          <div
            className={`hero-banner hero-theme-${slideTheme} hero-font-${fontKey} ${
              isFullBleed ? "hero-banner-full-bleed" : ""
            }`}
            style={heroBannerStyle}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className="hero-viewport">
              {isTrackSlide ? (
                <div
                  className="hero-slides-track"
                  style={{ transform: `translateX(-${state.activeSlide * 100}%)` }}
                >
                  {state.heroSlides.map((slide, idx) => renderSlidePane(slide, idx))}
                </div>
              ) : (
                renderSlidePane(currentSlide, state.activeSlide)
              )}
            </div>

            <div className="hero-dots">
              {state.heroSlides.map((slide, idx) => (
                <button
                  key={slide.id ?? idx}
                  className={`hero-dot ${state.activeSlide === idx ? "active" : ""}`}
                  onClick={() => actions.selectHeroSlide(idx)}
                  aria-label={`Slide ${idx + 1}`}
                />
              ))}
            </div>
          </div>

          {/* Admin-only Hero Animation & Customize Controls */}
          {state.isAdmin && (
            <div className="hero-controls-bar">
              <div className="anim-selector-group">
                <span className="anim-label">Effect:</span>
                {[
                  { id: "popup", label: "Pop-Up" },
                  { id: "slide", label: "Slide" },
                  { id: "fade", label: "Fade" },
                  { id: "zoom", label: "Zoom" },
                ].map((anim) => (
                  <button
                    key={anim.id}
                    className={`anim-pill ${state.heroAnimation === anim.id ? "active" : ""}`}
                    onClick={() => actions.setHeroAnimation(anim.id)}
                  >
                    {anim.label}
                  </button>
                ))}
                <button
                  className="anim-pill-toggle icon-inline"
                  onClick={actions.toggleHeroAutoPlay}
                  title={state.isHeroAutoPlay ? "Pause Auto-Slide" : "Start Auto-Slide"}
                >
                  {state.isHeroAutoPlay ? <Pause size={12} /> : <Play size={12} />}
                </button>
              </div>
              <button
                className="hero-customize-btn"
                onClick={() => actions.openCustomizer("heroBanner")}
              >
                <Pencil size={11} />
                <span>Customize</span>
              </button>
            </div>
          )}
        </div>
      </section>
      )}

      {/* 2. CATEGORY EXPLORER CARDS */}
      {(theme.categoryGridVisible !== false || state.isAdmin) && (
      <section className={theme.categoryGridVisible === false ? "is-section-hidden" : ""}>
        {state.isAdmin && (
          <div className="cat-admin-strip">
            <span>Categories (Horizontal Scroll)</span>
            <button
              type="button"
              className="section-customize-pill icon-inline"
              onClick={() => actions.openCustomizer("sections", "__new__")}
            >
              <Plus size={11} />
              <span>Add Category / Section</span>
            </button>
          </div>
        )}
        <div
          className={`category-grid ${
            visibleExploreSections.length > 2 ? "is-horizontal" : ""
          }`}
        >
          {visibleExploreSections.map(([catKey, sec]) => {
            const isGhee = catKey === "ghee";
            const isChoco = catKey === "chocolate";
            const cardVariantClass = isGhee
              ? "cat-card-ghee"
              : isChoco
                ? "cat-card-choco"
                : "cat-card-custom";
            const fallbackPhoto = isGhee
              ? "/images/desi-ghee-real.jpg"
              : isChoco
                ? "/images/choco-bars-real.jpg"
                : "/images/choco-truffles-real.jpg";
            const photoSrc = sec.imageUrl || fallbackPhoto;
            const catInlineStyle =
              sec.theme === "custom"
                ? {
                    "--cat-bg": sec.customBg || undefined,
                    "--cat-bg-end": sec.customBgEnd || sec.customBg || undefined,
                    "--cat-text": sec.customText || undefined,
                    "--cat-border": sec.customAccent || theme.accentWarm || undefined,
                  }
                : undefined;
            return (
              <button
                key={catKey}
                type="button"
                className={`cat-card ${cardVariantClass} ${
                  sec.visible === false ? "is-section-hidden" : ""
                }`}
                style={catInlineStyle}
                onClick={() => actions.navigateTo("explore", { category: catKey })}
              >
                <div className="cat-visual">
                  <img
                    src={photoSrc}
                    alt={sec.cardTitle || sec.title || catKey}
                    className="cat-real-photo"
                    loading="eager"
                    decoding="async"
                  />
                </div>
                <div className="cat-copy">
                  <h3>{sec.cardTitle || sec.title || catKey}</h3>
                  <p>{sec.cardSubtitle || "Explore Collection"}</p>
                </div>
                <div className="cat-circle-arrow">
                  <ArrowRight size={12} strokeWidth={3} color="#06110B" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
      )}

      {/* 3+. DYNAMIC ORDERED COLLECTION SECTIONS */}
      {orderedSections.map(([catKey, sec], secIdx) => {
        if (sec.visible === false && !state.isAdmin) return null;
        const isGhee = catKey === "ghee";
        const defaultTheme = isGhee ? "white-gold" : "emerald-gold";
        const themeClass = ALL_SECTION_THEMES.has(sec.theme)
          ? sec.theme
          : defaultTheme;
        const cardStyle = CARD_STYLES.has(sec.cardStyle)
          ? sec.cardStyle
          : "match";
        const sectionItems = allProducts.filter(
          (p) => (p.category || "chocolate") === catKey
        );
        const categoryDisplay =
          sec.cardTitle ||
          (isGhee ? "Pure Ghee" : catKey === "chocolate" ? "Craft Choco" : catKey);

        return (
          <section
            key={catKey}
            id={`${catKey}-section`}
            className={`collection-section ${
              isGhee ? "collection-ghee" : "collection-choco"
            } theme-${themeClass} card-style-${cardStyle} text-align-${
              sec.textAlign || "center"
            } ${sec.visible === false ? "is-section-hidden" : ""}`}
            style={getSectionCustomStyle(sec)}
          >
            <div className="collection-head">
              <div className="section-divider">
                <span className="rule" />
                <h2 className="section-heading">
                  <span>{sec.title || `Our ${categoryDisplay} Collection`}</span>
                </h2>
                <span className="rule right" />
              </div>
              {sec.subtitle && <p className="collection-subtitle">{sec.subtitle}</p>}
              {state.isAdmin && (
                <div className="section-admin-bar">
                  {sec.visible === false && (
                    <span className="section-hidden-tag">Hidden from customers</span>
                  )}
                  <button
                    type="button"
                    className="section-move-btn"
                    disabled={secIdx === 0}
                    onClick={() => actions.moveSection(catKey, "up")}
                    title="Move Section Up"
                    aria-label="Move Section Up"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    className="section-move-btn"
                    disabled={secIdx === orderedSections.length - 1}
                    onClick={() => actions.moveSection(catKey, "down")}
                    title="Move Section Down"
                    aria-label="Move Section Down"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    className="section-customize-pill icon-inline"
                    onClick={() => actions.openCustomizer("sections", catKey)}
                  >
                    <Pencil size={11} />
                    <span>Customize</span>
                  </button>
                </div>
              )}
            </div>

            <div className={sec.layout === "grid" ? "products-grid" : "products-row"}>
              {sectionItems.map((item) => (
                <ProductCard
                  key={item.id}
                  item={item}
                  categoryLabel={categoryDisplay}
                  className={sec.layout === "grid" ? "explore-grid-card" : ""}
                  onSelect={(p) => actions.openProductDetail(p)}
                />
              ))}
              {state.isAdmin && (
                <div
                  className={`item-card item-card-add ${
                    sec.layout === "grid" ? "explore-grid-card" : ""
                  }`}
                  onClick={() => actions.openCustomizer("addProduct", catKey)}
                  title={`Add ${categoryDisplay}`}
                >
                  <div className={`item-add-icon ${isGhee ? "ghee" : "choco"}`}>
                    <Plus size={22} strokeWidth={2.5} />
                  </div>
                  <div className="item-add-text">Add {categoryDisplay}</div>
                </div>
              )}
            </div>
          </section>
        );
      })}

      {/* 5. BRAND QR & WHATSAPP DISCOVERY BANNER */}
      {(theme.waBannerVisible !== false || state.isAdmin) && (
      <section
        id="qr-whatsapp-box"
        className={`wa-order-banner ${theme.waBannerVisible === false ? "is-section-hidden" : ""}`}
        style={{
          background: `linear-gradient(135deg, ${theme.waBannerBgStart} 0%, ${theme.waBannerBgEnd} 100%)`,
          borderColor: theme.waBannerBorder,
        }}
      >
        <svg className="wa-qr-art" viewBox="0 0 76 74">
          <path d="M18 46 C4 42 2 28 12 24 C18 30 20 38 18 46 Z" fill="#23B83E" />
          <path d="M16 54 C2 55 1 44 10 40 C15 44 17 49 16 54 Z" fill="#6BD425" />
          <path d="M58 34 C70 28 73 16 64 13 C58 19 56 26 58 34 Z" fill="#D99B26" opacity="0.85" />
          <path d="M14 58 Q36 68 62 56 Q52 70 24 68 Z" fill="#F8CA49" />
          <g transform="rotate(-14 38 37)">
            <rect x="20" y="6" width="36" height="60" rx="6" fill="#07130D" stroke="#2D5740" strokeWidth="1.2" />
            <rect x="23" y="11" width="30" height="50" rx="3" fill="#FFFFFF" />
            <path d="M26 22 V18 H30 M46 18 H50 V22 M50 44 V48 H46 M30 48 H26 V44" fill="none" stroke="#F5B81C" strokeWidth="2" strokeLinecap="round" />
            <rect x="29" y="21" width="7" height="7" fill="#07130D" />
            <rect x="31" y="23" width="3" height="3" fill="#FFF" />
            <rect x="40" y="21" width="7" height="7" fill="#07130D" />
            <rect x="42" y="23" width="3" height="3" fill="#FFF" />
            <rect x="29" y="34" width="7" height="7" fill="#07130D" />
            <rect x="31" y="36" width="3" height="3" fill="#FFF" />
          </g>
        </svg>

        <div className="wa-banner-copy">
          <h4>
            {theme.waBannerHeading || "Scan Pack. Explore Brand."}{" "}
            <span className="wa-green">{theme.waBannerHighlight || "Chat on WhatsApp!"}</span>
          </h4>
          <p>{theme.waBannerSubtext}</p>
        </div>

        <div className="wa-cta-dual">
          <button
            type="button"
            className="wa-pill-btn"
            onClick={() =>
              state.isAdmin
                ? actions.openCustomizer("whatsappSettings")
                : actions.openOrderSheet(null)
            }
          >
            <div className="wa-pill-labels">
              <strong>Chat on WhatsApp</strong>
              <span>Chocolate • Ghee • Group</span>
            </div>
          </button>
          <button
            type="button"
            className="scan-hub-btn"
            onClick={() => actions.navigateTo("scan")}
          >
            Website QR Code
          </button>
        </div>
      </section>
      )}
    </>
  );
}
