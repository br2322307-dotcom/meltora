import { useState } from "react";
import {
  ArrowLeft,
  Candy,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Home,
  Minus,
  Pencil,
  Phone,
  Plus,
  QrCode,
  ShoppingCart,
  Users,
  X,
} from "lucide-react";
import { ProductVisual } from "../components/ProductArtwork";
import ProductCard from "../components/ProductCard";
import QRCodeBox from "../components/QRCodeBox";
import { getProductScanUrl } from "../utils/qr";

export default function ProductDetailPage({ state, actions }) {
  const [quantity, setQuantity] = useState(1);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const allProducts =
    state.products?.length > 0
      ? state.products
      : [
          ...state.chocolates.map((p) => ({ ...p, category: "chocolate" })),
          ...state.ghees.map((p) => ({ ...p, category: "ghee" })),
        ];

  const product =
    allProducts.find((p) => p.id === state.selectedProductId) || allProducts[0];

  if (!product) {
    return (
      <div className="page-section">
        <p>No product selected.</p>
        <button type="button" onClick={() => actions.navigateTo("home")}>
          Go Home
        </button>
      </div>
    );
  }

  const isScanned = state.scannedProductId === product.id;
  const prodCat = product.category || "chocolate";
  const isGhee = prodCat === "ghee";
  const secMeta = state.sectionSettings?.[prodCat] || {};
  const categoryDisplayName =
    secMeta.cardTitle ||
    (isGhee ? "Pure Desi Ghee" : prodCat === "chocolate" ? "Artisanal Chocolate" : prodCat.replace(/-/g, " "));
  const cartCount = (state.cartItems || []).reduce((sum, item) => sum + (item.quantity || 1), 0);
  const isInCart = (state.cartItems || []).some((item) => item.id === product.id);

  const sameCategory = allProducts
    .filter((p) => p.category === prodCat && p.id !== product.id)
    .slice(0, 4);
  const crossCategory = allProducts
    .filter((p) => p.category !== prodCat)
    .slice(0, 4);

  const scanUrl = getProductScanUrl(product.id);
  const backLabel = state.previousPage === "explore" ? "Back to Explorer" : "Back";

  return (
    <div className="page-section product-detail-page">
      <div className="page-top-bar">
        <button
          type="button"
          className="back-pill-btn icon-inline"
          onClick={actions.goBackFromProduct}
        >
          <ArrowLeft size={13} />
          <span>{backLabel}</span>
        </button>
        <div className="c-mini-toggle-group">
          {!state.isAdmin && (
            <button
              type="button"
              className="back-pill-btn icon-inline"
              onClick={() => actions.openOrderSheet(null)}
            >
              <ShoppingCart size={13} />
              <span>Cart{cartCount > 0 ? ` (${cartCount})` : ""}</span>
            </button>
          )}
          <button
            type="button"
            className="back-pill-btn icon-inline"
            onClick={() => actions.navigateTo("home")}
          >
            <Home size={13} />
            <span>Home</span>
          </button>
        </div>
      </div>

      {isScanned && (
        <div className="scan-verified-banner">
          <span className="icon-inline">
            <CheckCircle2 size={15} />
            <span>Verified MeltOra Product Scanned</span>
          </span>
          <small>Explore details below, add to cart or order by call</small>
        </div>
      )}

      {/* Flipkart-Style Large Visual Showcase Card */}
      <div className={`detail-hero-card detail-hero-flipkart ${isGhee ? "theme-ghee" : "theme-choco"}`}>
        <div className="detail-visual-box detail-visual-box-large">
          <ProductVisual item={product} className="detail-custom-img detail-custom-img-large" />
          <span className={`item-cat-pill ${isGhee ? "ghee" : "choco"}`}>
            {categoryDisplayName}
          </span>
        </div>

        <div className="detail-info-below">
          <h1 className="detail-title">{product.fullName || product.full_name}</h1>

          <div className="detail-meta-row">
            <span className="detail-price">₹{product.price}</span>
            {product.weight && <span className="detail-weight">{product.weight}</span>}
            <span className="detail-purity">100% Authentic</span>
          </div>

          {/* Collapsible Flipkart-Style Product Details Accordion */}
          <div className="detail-accordion">
            <button
              type="button"
              className="detail-accordion-trigger"
              onClick={() => setDetailsOpen((prev) => !prev)}
            >
              <span>Product Details &amp; Purity</span>
              {detailsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {detailsOpen && (
              <div className="detail-accordion-body">
                <p className="detail-description" style={{ marginTop: 0 }}>
                  {product.description ||
                    (isGhee
                      ? "Traditional slow-churned pure cow desi ghee with rich golden aroma."
                      : "Velvety handcrafted chocolate made with rich cocoa for pure indulgence.")}
                </p>
                <div className="detail-highlights">
                  <span className="icon-inline">
                    <Check size={12} />
                    <span>Zero Login Needed</span>
                  </span>
                  <span className="icon-inline">
                    <Check size={12} />
                    <span>Direct Brand Support</span>
                  </span>
                  <span className="icon-inline">
                    <Check size={12} />
                    <span>Fresh Batch Dispatch</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add to Cart + Call & Order Panel (Customers) / Edit Studio (Admin) */}
      <div className="detail-action-panel">
        {!state.isAdmin ? (
          <>
            <div className="detail-qty-row">
              <div className="qty-label-wrap">
                <strong>Quantity</strong>
                <span>Subtotal: ₹{(product.price || 0) * quantity}</span>
              </div>
              <div className="qty-picker-row">
                <button
                  type="button"
                  className="qty-step-btn"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus size={15} />
                </button>
                <span className="detail-qty-val">{quantity}</span>
                <button
                  type="button"
                  className="qty-step-btn"
                  onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <div className="detail-cta-dual">
              <button
                type="button"
                className="detail-add-cart-btn icon-inline"
                onClick={() => {
                  actions.addToCart(product, quantity);
                  actions.openOrderSheet(null);
                }}
              >
                <ShoppingCart size={16} />
                <span>{isInCart ? "Update Cart & Order" : "Add to Cart"}</span>
              </button>

              <a
                href={`tel:${state.callNumber}`}
                className="detail-call-order-btn icon-inline"
              >
                <Phone size={15} />
                <span>Call &amp; Order</span>
              </a>
            </div>

            {cartCount > 0 && (
              <button
                type="button"
                className="sheet-btn-wa detail-wa-primary"
                onClick={() => actions.openOrderSheet(null)}
              >
                <span className="icon-inline">
                  <ShoppingCart size={15} />
                  <span>View Cart &amp; Checkout ({cartCount} items)</span>
                </span>
              </button>
            )}
          </>
        ) : (
          <div className="detail-cta-dual">
            <button
              type="button"
              className="detail-add-cart-btn icon-inline"
              onClick={() => actions.openCustomizer("manageProducts", prodCat)}
            >
              <Pencil size={15} />
              <span>Edit Product in Studio</span>
            </button>

            <a
              href={`tel:${state.callNumber}`}
              className="detail-call-order-btn icon-inline"
            >
              <Phone size={15} />
              <span>Call Desk</span>
            </a>
          </div>
        )}

        <div className="detail-secondary-actions" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <button
            type="button"
            className="sheet-btn-call icon-inline"
            style={{ justifyContent: "center" }}
            onClick={() =>
              actions.redirectToWhatsApp({
                product,
                quantity,
                forceMode: "group",
                fromScan: isScanned,
              })
            }
          >
            <Users size={12} />
            <span>WhatsApp Group</span>
          </button>
          <button
            type="button"
            className="sheet-btn-call icon-inline"
            style={{ justifyContent: "center" }}
            onClick={() => setShowQr((prev) => !prev)}
          >
            {showQr ? <X size={12} /> : <QrCode size={12} />}
            <span>{showQr ? "Hide QR" : "Pack QR"}</span>
          </button>
        </div>

        {showQr && (
          <div className="detail-qr-panel">
            <p className="detail-qr-hint">
              Print or scan this QR code to open <strong>{product.fullName || product.full_name}</strong> directly:
            </p>
            <QRCodeBox
              value={scanUrl}
              title={product.fullName || product.full_name}
              size={148}
            />
          </div>
        )}
      </div>

      {/* Related Same-Category Products */}
      {sameCategory.length > 0 && (
        <div className="detail-related-block">
          <div className="section-divider">
            <span className="rule" />
            <h2 className="section-heading">
              <span>More {isGhee ? "Desi Ghee" : "Chocolates"}</span>
            </h2>
            <span className="rule right" />
          </div>
          <div className="products-row">
            {sameCategory.map((item) => (
              <ProductCard
                key={item.id}
                item={item}
                onSelect={(p) => actions.openProductDetail(p)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Cross-Category Marketing Discovery */}
      {crossCategory.length > 0 && (
        <div className="detail-related-block">
          <div className="section-divider">
            <span className="rule" />
            <h2 className="section-heading">
              <span className="icon-inline">
                <span>Also Explore {isGhee ? "Chocolates" : "Desi Ghee"}</span>
                {isGhee ? <Candy size={15} /> : <Droplets size={15} />}
              </span>
            </h2>
            <span className="rule right" />
          </div>
          <div className="products-row">
            {crossCategory.map((item) => (
              <ProductCard
                key={item.id}
                item={item}
                onSelect={(p) => actions.openProductDetail(p)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
