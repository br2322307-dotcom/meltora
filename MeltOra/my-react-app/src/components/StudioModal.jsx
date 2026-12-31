import { useRef, useState } from "react";

function CloudinaryImageField({
  label = "Image URL (Cloudinary)",
  value,
  onChange,
  onUploadFile,
  placeholder = "https://res.cloudinary.com/<cloud>/image/upload/...",
}) {
  const fileInputRef = useRef(null);
  const [isUploading, setIsUploading] = useState(false);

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

  return (
    <div className="c-field">
      <div className="c-label-between">
        <label className="c-label">{label}</label>
        <button
          type="button"
          className="cloudinary-upload-btn"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
        >
          {isUploading ? "⏳ Uploading..." : "☁️ Upload to Cloudinary"}
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      <input
        type="url"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="c-input"
      />

      {value && (
        <div className="cloudinary-preview-box">
          <img src={value} alt="Preview" />
          <div className="cloudinary-preview-meta">
            <span>
              {value.includes("cloudinary.com") ? "☁️ Cloudinary Image Ready" : "🖼️ Image Preview"}
            </span>
            <button
              type="button"
              className="chip-btn chip-danger"
              onClick={() => onChange("")}
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function buildSlideDraft(slide = {}) {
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
    overlayOpacity: Number(slide.overlayOpacity ?? 0.35),
  };
}

function StudioModalContent({ state, actions }) {
  // Add Product State
  const [newCategory, setNewCategory] = useState(
    state.customizerDefaultCategory || "chocolate"
  );
  const [newLine1, setNewLine1] = useState("");
  const [newLine2, setNewLine2] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newWeight, setNewWeight] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPrice, setNewPrice] = useState(120);
  const [newImageUrl, setNewImageUrl] = useState("");

  // Edit Existing Product State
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

  // Hero Banner State
  const initialSlideIdx = Math.min(state.activeSlide || 0, Math.max(0, state.heroSlides.length - 1));
  const [editingSlideIdx, setEditingSlideIdx] = useState(initialSlideIdx);
  const [slideDraft, setSlideDraft] = useState(() =>
    buildSlideDraft(state.heroSlides[initialSlideIdx])
  );

  // Sections Customization State
  const [activeSectionKey, setActiveSectionKey] = useState(
    state.customizerDefaultCategory === "ghee" ? "ghee" : "chocolate"
  );
  const [sectionDraft, setSectionDraft] = useState(() => ({
    chocolate: { ...(state.sectionSettings?.chocolate || {}) },
    ghee: { ...(state.sectionSettings?.ghee || {}) },
  }));

  // WhatsApp, Call & Cloudinary Settings State
  const [chocoWa, setChocoWa] = useState(state.chocolateWhatsappNumber);
  const [gheeWa, setGheeWa] = useState(state.gheeWhatsappNumber);
  const [routingMode, setRoutingMode] = useState(state.whatsappRoutingMode);
  const [groupLink, setGroupLink] = useState(state.whatsappGroupLink);
  const [callNum, setCallNum] = useState(state.callNumber);
  const [callDisp, setCallDisp] = useState(state.callDisplay);
  const [cloudName, setCloudName] = useState(state.cloudinaryCloudName || "");
  const [uploadPreset, setUploadPreset] = useState(state.cloudinaryUploadPreset || "");

  const handleSelectSlide = (idx) => {
    setEditingSlideIdx(idx);
    actions.selectHeroSlide(idx);
    setSlideDraft(buildSlideDraft(state.heroSlides[idx]));
  };

  const updateDraftField = (key, value) => {
    setSlideDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleAddSlide = async () => {
    const newIdx = await actions.addHeroSlide(slideDraft.theme || "chocolate");
    if (newIdx >= 0) {
      setEditingSlideIdx(newIdx);
      setSlideDraft(
        buildSlideDraft({
          theme: slideDraft.theme || "chocolate",
          brand: "Meltora",
          titleWhite: slideDraft.theme === "ghee" ? "Golden" : "Velvet",
          titleGold: slideDraft.theme === "ghee" ? "Desi Ghee" : "Chocolate",
          line1: slideDraft.theme === "ghee" ? "Pure Bilona Goodness" : "Rich Artisanal Cocoa",
          line2: "Handcrafted Luxury",
        })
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
    setSlideDraft(buildSlideDraft(fallbackSlide));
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

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await actions.saveStoreSettings({
      chocolateWhatsappNumber: chocoWa.trim(),
      gheeWhatsappNumber: gheeWa.trim(),
      whatsappRoutingMode: routingMode,
      whatsappGroupLink: groupLink.trim(),
      callNumber: callNum.trim(),
      callDisplay: callDisp.trim() || callNum.trim(),
      cloudinaryCloudName: cloudName.trim(),
      cloudinaryUploadPreset: uploadPreset.trim(),
    });
    actions.closeCustomizer();
  };

  const currentSec = sectionDraft[activeSectionKey] || {};

  return (
    <div className="customizer-modal-dialog">
      <div className="customizer-header">
        <div>
          <h3>⚙️ MeltOra Studio</h3>
          <p className="customizer-sub">Products, Cloudinary Images &amp; Hero</p>
        </div>
        <button
          className="close-x"
          onClick={actions.closeCustomizer}
          aria-label="Close Customizer"
        >
          &times;
        </button>
      </div>

      <div className="customizer-tabs">
        <button
          className={`c-tab-btn ${state.customizerTab === "addProduct" ? "active" : ""}`}
          onClick={() => actions.setCustomizerTab("addProduct")}
        >
          ➕ Add
        </button>
        <button
          className={`c-tab-btn ${state.customizerTab === "manageProducts" ? "active" : ""}`}
          onClick={() => actions.setCustomizerTab("manageProducts")}
        >
          📦 Items
        </button>
        <button
          className={`c-tab-btn ${state.customizerTab === "heroBanner" ? "active" : ""}`}
          onClick={() => actions.setCustomizerTab("heroBanner")}
        >
          🎬 Banner
        </button>
        <button
          className={`c-tab-btn ${state.customizerTab === "sections" ? "active" : ""}`}
          onClick={() => actions.setCustomizerTab("sections")}
        >
          🍫 Sections
        </button>
        <button
          className={`c-tab-btn ${state.customizerTab === "whatsappSettings" ? "active" : ""}`}
          onClick={() => actions.setCustomizerTab("whatsappSettings")}
        >
          ☁️ Setup
        </button>
      </div>

      <div className="customizer-body">
        {/* TAB 1: ADD PRODUCT (WITH CLOUDINARY IMAGE URL & UPLOAD) */}
        {state.customizerTab === "addProduct" && (
          <form onSubmit={handleAddProductSubmit} className="c-form">
            <div className="c-field">
              <label className="c-label">Select Category</label>
              <div className="cat-toggle-row">
                <button
                  type="button"
                  className={`cat-toggle-btn ${newCategory === "chocolate" ? "active-choco" : ""}`}
                  onClick={() => setNewCategory("chocolate")}
                >
                  🍫 Chocolate
                </button>
                <button
                  type="button"
                  className={`cat-toggle-btn ${newCategory === "ghee" ? "active-ghee" : ""}`}
                  onClick={() => setNewCategory("ghee")}
                >
                  🍯 Desi Ghee
                </button>
              </div>
            </div>

            <CloudinaryImageField
              label="Product Image URL (Cloudinary)"
              value={newImageUrl}
              onChange={setNewImageUrl}
              onUploadFile={actions.uploadImageToCloudinary}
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

            <button type="submit" className="c-submit-btn">
              💾 Save Product to MongoDB
            </button>
          </form>
        )}

        {/* TAB 2: MANAGE & EDIT ITEMS */}
        {state.customizerTab === "manageProducts" && (
          <div className="c-manage-list">
            {editingProdId && (
              <form onSubmit={handleSaveEditProduct} className="c-studio-panel c-form" style={{ marginBottom: 14 }}>
                <div className="c-label-between">
                  <strong style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                    ✏️ Editing Product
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
                  onUploadFile={actions.uploadImageToCloudinary}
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
                      <option value="chocolate">Chocolate</option>
                      <option value="ghee">Desi Ghee</option>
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

                <button type="submit" className="c-submit-btn">
                  💾 Save Product Changes
                </button>
              </form>
            )}

            <h5 className="c-sec-title">🍫 Chocolates ({state.chocolates.length})</h5>
            <div className="manage-items-grid">
              {state.chocolates.map((item) => (
                <div key={item.id} className="manage-item-row">
                  <div className="manage-item-info">
                    <strong>{item.fullName || item.full_name}</strong>
                    <span>₹{item.price} • {item.weight || item.id}</span>
                  </div>
                  <div className="manage-item-btns">
                    <button
                      type="button"
                      className="manage-edit-btn"
                      onClick={() => startEditProduct(item)}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      type="button"
                      className="manage-del-btn"
                      onClick={() => actions.deleteProduct(item.id, "chocolate")}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <h5 className="c-sec-title" style={{ marginTop: 16 }}>
              🍯 Desi Ghee ({state.ghees.length})
            </h5>
            <div className="manage-items-grid">
              {state.ghees.map((item) => (
                <div key={item.id} className="manage-item-row">
                  <div className="manage-item-info">
                    <strong>{item.fullName || item.full_name}</strong>
                    <span>₹{item.price} • {item.weight || item.id}</span>
                  </div>
                  <div className="manage-item-btns">
                    <button
                      type="button"
                      className="manage-edit-btn"
                      onClick={() => startEditProduct(item)}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      type="button"
                      className="manage-del-btn"
                      onClick={() => actions.deleteProduct(item.id, "ghee")}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: STREAMLINED HERO BANNER & BLUR CLARITY */}
        {state.customizerTab === "heroBanner" && (
          <div className="c-hero-config">
            <div className="c-field">
              <label className="c-label">Slide Transition Effect</label>
              <div className="anim-choice-grid anim-choice-grid-4">
                {[
                  { id: "popup", label: "✨ Pop-Up", desc: "Smooth pop" },
                  { id: "slide", label: "↔️ Slide", desc: "Carousel" },
                  { id: "fade", label: "🌫️ Fade", desc: "Dissolve" },
                  { id: "zoom", label: "🔍 Zoom", desc: "Zoom in" },
                ].map((item) => (
                  <div
                    key={item.id}
                    className={`anim-choice-card ${state.heroAnimation === item.id ? "active" : ""}`}
                    onClick={() => actions.setHeroAnimation(item.id)}
                  >
                    <strong>{item.label}</strong>
                    <span>{item.desc}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="c-field" style={{ marginTop: 12 }}>
              <div className="c-label-between">
                <label className="c-label">Select Slide</label>
                <div className="c-mini-toggle-group">
                  <button type="button" className="chip-btn" onClick={handleAddSlide}>
                    ➕ Add Slide
                  </button>
                  {state.heroSlides.length > 1 && (
                    <button
                      type="button"
                      className="chip-btn chip-danger"
                      onClick={handleDeleteSlide}
                    >
                      🗑️ Delete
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
              <CloudinaryImageField
                label="Hero Image URL (Cloudinary)"
                value={slideDraft.customImageUrl}
                onChange={(val) => updateDraftField("customImageUrl", val)}
                onUploadFile={actions.uploadImageToCloudinary}
              />

              <div className="c-studio-panel">
                <div className="c-field">
                  <label className="c-label">Image Layout</label>
                  <div className="cat-toggle-row">
                    <button
                      type="button"
                      className={`cat-toggle-btn ${
                        slideDraft.imageLayout === "showcase" ? "active-choco" : ""
                      }`}
                      onClick={() => updateDraftField("imageLayout", "showcase")}
                    >
                      🖼️ Showcase Frame
                    </button>
                    <button
                      type="button"
                      className={`cat-toggle-btn ${
                        slideDraft.imageLayout === "background" ? "active-choco" : ""
                      }`}
                      onClick={() => updateDraftField("imageLayout", "background")}
                    >
                      🌄 Full Background
                    </button>
                  </div>
                </div>

                <div className="c-sliders-grid">
                  <div className="c-field">
                    <label className="c-label">Blur: {slideDraft.imageBlur}px</label>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      step="0.5"
                      value={slideDraft.imageBlur}
                      onChange={(e) => updateDraftField("imageBlur", Number(e.target.value))}
                      className="c-range"
                    />
                  </div>
                  <div className="c-field">
                    <label className="c-label">
                      Visibility: {Math.round(slideDraft.imageOpacity * 100)}%
                    </label>
                    <input
                      type="range"
                      min="0.3"
                      max="1"
                      step="0.05"
                      value={slideDraft.imageOpacity}
                      onChange={(e) => updateDraftField("imageOpacity", Number(e.target.value))}
                      className="c-range"
                    />
                  </div>
                </div>

                {slideDraft.imageLayout === "background" && (
                  <div className="c-field" style={{ marginTop: 8 }}>
                    <label className="c-label">
                      Overlay Darkness: {Math.round(slideDraft.overlayOpacity * 100)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="0.85"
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

              <button type="submit" className="c-submit-btn">
                💾 Save Slide {editingSlideIdx + 1}
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: CLEAN SECTIONS EDITOR */}
        {state.customizerTab === "sections" && (
          <form onSubmit={handleSaveSections} className="c-form">
            <div className="c-field">
              <label className="c-label">Select Section</label>
              <div className="cat-toggle-row">
                <button
                  type="button"
                  className={`cat-toggle-btn ${
                    activeSectionKey === "chocolate" ? "active-choco" : ""
                  }`}
                  onClick={() => setActiveSectionKey("chocolate")}
                >
                  🍫 Chocolate Section
                </button>
                <button
                  type="button"
                  className={`cat-toggle-btn ${
                    activeSectionKey === "ghee" ? "active-ghee" : ""
                  }`}
                  onClick={() => setActiveSectionKey("ghee")}
                >
                  🍯 Desi Ghee Section
                </button>
              </div>
            </div>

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

            <div className="c-field-row">
              <div className="c-field" style={{ flex: 0.35 }}>
                <label className="c-label">Emoji</label>
                <input
                  type="text"
                  value={currentSec.emoji || ""}
                  onChange={(e) => updateCurrentSection("emoji", e.target.value)}
                  className="c-input"
                  maxLength={4}
                />
              </div>
              <div className="c-field" style={{ flex: 1 }}>
                <label className="c-label">Section Heading</label>
                <input
                  type="text"
                  value={currentSec.title || ""}
                  onChange={(e) => updateCurrentSection("title", e.target.value)}
                  className="c-input"
                  required
                />
              </div>
            </div>

            <div className="c-field">
              <label className="c-label">Section Subtitle</label>
              <input
                type="text"
                value={currentSec.subtitle || ""}
                onChange={(e) => updateCurrentSection("subtitle", e.target.value)}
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

            <div className="c-field">
              <label className="c-label">Products Layout</label>
              <div className="cat-toggle-row">
                <button
                  type="button"
                  className={`cat-toggle-btn ${
                    currentSec.layout !== "grid" ? "active-choco" : ""
                  }`}
                  onClick={() => updateCurrentSection("layout", "scroll")}
                >
                  ↔️ Horizontal Scroll
                </button>
                <button
                  type="button"
                  className={`cat-toggle-btn ${
                    currentSec.layout === "grid" ? "active-choco" : ""
                  }`}
                  onClick={() => updateCurrentSection("layout", "grid")}
                >
                  ▦ 2-Column Grid
                </button>
              </div>
            </div>

            <button type="submit" className="c-submit-btn">
              💾 Save Section Settings
            </button>
          </form>
        )}

        {/* TAB 5: CLOUDINARY & WHATSAPP SETUP */}
        {state.customizerTab === "whatsappSettings" && (
          <form onSubmit={handleSaveSettings} className="c-form">
            <div className="c-studio-panel c-form">
              <strong style={{ fontSize: 12, color: "var(--choco-rich)" }}>
                ☁️ Cloudinary Upload Setup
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
                  className={`cat-toggle-btn ${routingMode === "category" ? "active-choco" : ""}`}
                  onClick={() => setRoutingMode("category")}
                >
                  📱 Separate Numbers
                </button>
                <button
                  type="button"
                  className={`cat-toggle-btn ${routingMode === "group" ? "active-ghee" : ""}`}
                  onClick={() => setRoutingMode("group")}
                >
                  👥 Combined Group
                </button>
              </div>
            </div>

            <div className="c-field">
              <label className="c-label">🍫 Chocolate WhatsApp Number</label>
              <input
                type="text"
                value={chocoWa}
                onChange={(e) => setChocoWa(e.target.value)}
                placeholder="919876543210"
                className="c-input"
              />
            </div>

            <div className="c-field">
              <label className="c-label">🍯 Desi Ghee WhatsApp Number</label>
              <input
                type="text"
                value={gheeWa}
                onChange={(e) => setGheeWa(e.target.value)}
                placeholder="919876543211"
                className="c-input"
              />
            </div>

            <div className="c-field">
              <label className="c-label">👥 Combined WhatsApp Group Link</label>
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
                <label className="c-label">📞 Direct Call Number</label>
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

            <button type="submit" className="c-submit-btn">
              💾 Save Cloudinary &amp; WhatsApp Settings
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
