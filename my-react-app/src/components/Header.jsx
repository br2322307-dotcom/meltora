import {
  Compass,
  Eye,
  LogOut,
  Menu,
  QrCode,
  Shield,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useMeltoraTheme } from "../context/themePresets";

export default function Header({ state, actions }) {
  const { theme } = useMeltoraTheme();
  const brandName = theme.brandName || "Meltora";
  const tagline = state.isAdmin ? "Admin Studio" : theme.brandTagline || "Taste the Purity";
  const cartCount = (state.cartItems || []).reduce((sum, item) => sum + (item.quantity || 1), 0);

  return (
    <>
      {state.isAdmin && state.adminAuthenticated && (
        <div className="admin-top-strip">
          <span className="icon-inline">
            <Shield size={13} />
            <span>{brandName} - Admin</span>
          </span>
          <div className="admin-strip-actions">
            <button
              type="button"
              className="admin-ai-quick-btn icon-inline"
              onClick={() => actions.openCustomizer("aiStudio")}
            >
              <Sparkles size={11} />
              <span>MeltOra AI</span>
            </button>
            <a href="/" className="admin-preview-link icon-inline">
              <Eye size={12} />
              <span>Site (/)</span>
            </a>
            <button
              type="button"
              className="admin-logout-btn icon-inline"
              onClick={actions.logoutAdmin}
            >
              <LogOut size={12} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}

      {theme.promoBarEnabled && theme.promoBarText && (
        <div
          className="site-promo-bar"
          style={{
            background: theme.promoBarBg,
            color: theme.promoBarTextColor,
            borderBottomColor: theme.accentGold,
          }}
        >
          {theme.seasonLabel && (
            <span
              className="site-promo-pill"
              style={{
                background: theme.accentGold,
                color: theme.headerBgEnd,
              }}
            >
              {theme.seasonLabel}
            </span>
          )}
          <span className="site-promo-text">{theme.promoBarText}</span>
        </div>
      )}

      <header
        className="top-header"
        style={{
          background: `linear-gradient(180deg, ${theme.headerBgStart} 0%, ${theme.headerBgEnd} 100%)`,
          color: theme.headerText,
          borderBottomColor: theme.accentWarm,
        }}
      >
        <button
          className="hamburger-btn"
          onClick={actions.openDrawer}
          aria-label="Open Navigation"
        >
          <Menu size={20} color={theme.accentGold} />
        </button>

        <div
          className="brand-center"
          onClick={() => actions.navigateTo("home")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && actions.navigateTo("home")}
          style={{ cursor: "pointer" }}
        >
          <svg className="brand-leaves" viewBox="0 0 32 20" fill="none">
            <path d="M15 15C13 8 7 5 3 6C4 11 9 15 15 15Z" fill={theme.accentWarm} />
            <path d="M16 14C19 7 25 3 30 4C28 10 22 14 16 14Z" fill={theme.accentGold} />
          </svg>
          <div className="brand-name" style={{ color: theme.headerText }}>
            {brandName}
          </div>
          <div className="brand-tagline" style={{ color: theme.accentGold }}>
            <span className="line" style={{ background: theme.accentWarm }} />
            <span>{tagline}</span>
            <span className="line" style={{ background: theme.accentWarm }} />
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className={`header-tool-btn ${state.currentPage === "explore" ? "active" : ""}`}
            onClick={() => actions.navigateTo("explore", { category: "all" })}
            title="Explore all products"
          >
            <Compass size={12} />
            <span>Explore</span>
          </button>

          {!state.isAdmin && (
            <button
              type="button"
              className="header-tool-btn"
              onClick={() => actions.openOrderSheet(null)}
              title="View Cart & Order"
            >
              <ShoppingCart size={12} />
              <span>Cart{cartCount > 0 ? ` (${cartCount})` : ""}</span>
            </button>
          )}

          {state.isAdmin && state.adminAuthenticated && (
            <>
              <button
                type="button"
                className="header-tool-btn"
                onClick={() => actions.openCustomizer("addProduct")}
                title="Customize Store & WhatsApp"
              >
                <SlidersHorizontal size={12} />
                <span>Studio</span>
              </button>
              <button
                type="button"
                className="header-orders-btn"
                onClick={actions.openOrdersModal}
                title="View & Manage Saved Orders"
              >
                <span className={`db-indicator ${state.backendConnected ? "live" : "offline"}`} />
                <span>
                  Orders
                  {state.backendMetrics?.counts?.orders > 0
                    ? ` (${state.backendMetrics.counts.pendingOrders ?? state.backendMetrics.counts.orders})`
                    : ""}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            className="scan-pill-btn"
            onClick={() => actions.navigateTo("scan")}
            title="Official Website QR Code"
          >
            <QrCode size={13} strokeWidth={2.3} />
            <span>QR</span>
          </button>
        </div>
      </header>
    </>
  );
}
