import {
  Candy,
  ClipboardList,
  Droplets,
  Globe,
  Home,
  MessageCircle,
  Phone,
  QrCode,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";

import { useMeltoraTheme } from "../context/themePresets";
import { getOrderedSectionEntries } from "../flux/meltoraFlux";

export default function SideDrawer({ state, actions }) {
  const { theme } = useMeltoraTheme();
  const brandName = theme.brandName || "Meltora";
  const orderedSections = getOrderedSectionEntries(state.sectionSettings);

  return (
    <aside
      className={`side-drawer ${state.isDrawerOpen ? "open" : ""}`}
      style={{
        background: `linear-gradient(180deg, ${theme.headerBgStart} 0%, ${theme.headerBgEnd} 100%)`,
      }}
    >
      <div className="drawer-top">
        <div className="drawer-brand">
          <span className="drawer-logo">
            {state.isAdmin ? `${brandName} - Admin` : brandName}
          </span>
          <span className="drawer-tag" style={{ color: theme.accentGold }}>
            {state.isAdmin ? "Store Management" : theme.brandTagline || "Taste the Purity"}
          </span>
        </div>
        <button
          className="close-x"
          onClick={actions.closeOverlays}
          aria-label="Close Menu"
        >
          <X size={20} />
        </button>
      </div>

      {state.isAdmin && (
        <div className="drawer-db-status">
          <span className={`db-indicator ${state.backendConnected ? "live" : "offline"}`} />
          <span>
            {state.backendConnected
              ? "Backend & MongoDB Connected"
              : "Offline Mode (Local Catalog)"}
          </span>
        </div>
      )}

      <ul className="drawer-links">
        <li>
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              actions.navigateTo("home");
            }}
          >
            <Home size={16} />
            <span>Home</span>
          </a>
        </li>
        <li>
          <a
            href="#explore"
            onClick={(e) => {
              e.preventDefault();
              actions.navigateTo("explore", { category: "all" });
            }}
          >
            <Sparkles size={16} />
            <span>Explore All Products</span>
          </a>
        </li>
        {orderedSections
          .filter(([, sec]) => sec.visible !== false || state.isAdmin)
          .map(([catKey, sec]) => (
            <li key={catKey}>
              <a
                href={`#explore-${catKey}`}
                onClick={(e) => {
                  e.preventDefault();
                  actions.navigateTo("explore", { category: catKey });
                }}
              >
                {catKey === "ghee" ? <Droplets size={16} /> : <Candy size={16} />}
                <span>{sec.title || sec.cardTitle || catKey}</span>
              </a>
            </li>
          ))}
        <li>
          <a
            href="#scan"
            onClick={(e) => {
              e.preventDefault();
              actions.navigateTo("scan");
            }}
          >
            <QrCode size={16} />
            <span>{state.isAdmin ? "Website & Pack QR Hub" : "Website QR Code"}</span>
          </a>
        </li>

        {state.isAdmin && (
          <>
            <li>
              <a
                href="#studio"
                onClick={(e) => {
                  e.preventDefault();
                  actions.openCustomizer("whatsappSettings");
                }}
              >
                <SlidersHorizontal size={16} />
                <span>Studio &amp; WhatsApp Settings</span>
              </a>
            </li>
            <li>
              <a
                href="#orders"
                onClick={(e) => {
                  e.preventDefault();
                  actions.openOrdersModal();
                }}
              >
                <ClipboardList size={16} />
                <span>Saved Orders (MongoDB)</span>
              </a>
            </li>
            <li>
              <a href="/">
                <Globe size={16} />
                <span>Open Customer Website (/)</span>
              </a>
            </li>
          </>
        )}

        <li>
          <a
            href="#whatsapp"
            onClick={(e) => {
              e.preventDefault();
              actions.openOrderSheet(null);
            }}
          >
            <MessageCircle size={16} />
            <span>Chat on WhatsApp</span>
          </a>
        </li>
        <li>
          <a href={`tel:${state.callNumber}`}>
            <Phone size={16} />
            <span>Call Direct ({state.callDisplay})</span>
          </a>
        </li>
      </ul>
    </aside>
  );
}
