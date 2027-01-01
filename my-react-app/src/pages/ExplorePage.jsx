import { useState } from "react";
import { ArrowLeft, Candy, Droplets, MessageCircle, Sparkles } from "lucide-react";
import ProductCard from "../components/ProductCard";
import { getOrderedSectionEntries } from "../flux/meltoraFlux";

export default function ExplorePage({ state, actions }) {
  const [search, setSearch] = useState("");
  const activeCat = state.exploreCategory || "all";

  const allProducts =
    state.products?.length > 0
      ? state.products
      : [
          ...state.chocolates.map((p) => ({ ...p, category: "chocolate" })),
          ...state.ghees.map((p) => ({ ...p, category: "ghee" })),
        ];

  const orderedSections = getOrderedSectionEntries(state.sectionSettings);

  const filtered = allProducts.filter((item) => {
    const matchesCat = activeCat === "all" || item.category === activeCat;
    const q = search.trim().toLowerCase();
    if (!q) return matchesCat;
    const text = `${item.fullName || item.full_name} ${item.line1} ${item.line2} ${item.description || ""} ${item.category || ""}`.toLowerCase();
    return matchesCat && text.includes(q);
  });

  const tabs = [
    { id: "all", label: `All (${allProducts.length})`, icon: null },
    ...orderedSections.map(([catKey, sec]) => {
      const count = allProducts.filter((p) => (p.category || "chocolate") === catKey).length;
      const labelName = sec.cardTitle || sec.title || catKey;
      return {
        id: catKey,
        label: `${labelName} (${count})`,
        icon:
          catKey === "ghee" ? (
            <Droplets size={12} />
          ) : catKey === "chocolate" ? (
            <Candy size={12} />
          ) : (
            <Sparkles size={12} />
          ),
      };
    }),
  ];

  return (
    <div className="page-section explore-page">
      <div className="page-top-bar">
        <button
          type="button"
          className="back-pill-btn icon-inline"
          onClick={() => actions.navigateTo("home")}
        >
          <ArrowLeft size={13} />
          <span>Home</span>
        </button>
        <span className="page-badge">Brand Explorer</span>
      </div>

      <div className="explore-hero-card">
        <h2>Explore MeltOra Purity</h2>
        <p>
          Discover handcrafted chocolates, pure Bilona desi ghee &amp; curated collections. Tap any item for full details, direct call, or instant WhatsApp chat.
        </p>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products, flavours, categories..."
          className="explore-search-input"
        />

        <div className="explore-filter-tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`explore-tab-btn icon-inline ${activeCat === tab.id ? "active" : ""}`}
              style={{ justifyContent: "center" }}
              onClick={() => actions.setExploreCategory(tab.id)}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-orders-state">
          <p>No matching products found.</p>
          <span>Try clearing your search or switching category.</span>
        </div>
      ) : (
        <div className="explore-grid">
          {filtered.map((item) => {
            const secLabel = state.sectionSettings?.[item.category]?.cardTitle || "";
            return (
              <ProductCard
                key={item.id}
                item={item}
                categoryLabel={secLabel}
                className="explore-grid-card"
                onSelect={(p) => actions.openProductDetail(p)}
              />
            );
          })}
        </div>
      )}

      <div className="explore-direct-desk">
        <h4>Want recommendations or bulk rates?</h4>
        <div className="explore-desk-btns">
          <button
            type="button"
            className="desk-btn choco icon-inline"
            style={{ justifyContent: "center" }}
            onClick={() => actions.redirectToWhatsApp({ category: "chocolate" })}
          >
            <MessageCircle size={14} />
            <span>Chocolate WhatsApp</span>
          </button>
          <button
            type="button"
            className="desk-btn ghee icon-inline"
            style={{ justifyContent: "center" }}
            onClick={() => actions.redirectToWhatsApp({ category: "ghee" })}
          >
            <MessageCircle size={14} />
            <span>Desi Ghee WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
}
