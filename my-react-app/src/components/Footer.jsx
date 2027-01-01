import { Candy, Droplets, Home, MessageCircle, Phone, QrCode } from "lucide-react";
import { useMeltoraTheme } from "../context/themePresets";

export default function Footer({ state, actions }) {
  const { theme } = useMeltoraTheme();
  if (theme.footerVisible === false && !state.isAdmin) {
    return null;
  }

  return (
    <footer
      className="site-footer"
      style={{
        background: `linear-gradient(180deg, ${theme.footerBgStart} 0%, ${theme.footerBgEnd} 100%)`,
        color: theme.footerText,
        borderTopColor: theme.accentWarm,
        opacity: theme.footerVisible === false ? 0.55 : 1,
      }}
    >
      <svg className="footer-wave-bg" viewBox="0 0 430 50" preserveAspectRatio="none">
        <path d="M0 30 Q110 5 220 28 T430 22 L430 50 L0 50 Z" fill={theme.footerWaveColor} />
        <path d="M0 38 Q140 18 280 38 T430 32 L430 50 L0 50 Z" fill={theme.accentWarm} />
      </svg>

      <div className="footer-columns">
        <div className="footer-brand-col">
          <svg width="18" height="11" viewBox="0 0 32 20" fill="none" style={{ marginBottom: "-2px" }}>
            <path d="M15 15C13 8 7 5 3 6C4 11 9 15 15 15Z" fill={theme.accentWarm} />
            <path d="M16 14C19 7 25 3 30 4C28 10 22 14 16 14Z" fill={theme.accentGold} />
          </svg>
          <div className="f-logo" style={{ color: theme.headerText }}>
            {theme.brandName || "Meltora"}
          </div>
          <div className="f-tag" style={{ color: theme.accentGold }}>
            <i />
            <span>{theme.brandTagline || "Taste the Purity"}</span>
            <i />
          </div>
        </div>

        <div className="footer-col">
          <h5>Quick Links</h5>
          <ul className="footer-list">
            <li>
              <a
                href="#home"
                onClick={(e) => {
                  e.preventDefault();
                  actions.navigateTo("home");
                }}
              >
                <Home size={12} />
                <span>Home</span>
              </a>
            </li>
            <li>
              <a
                href="#explore-choco"
                onClick={(e) => {
                  e.preventDefault();
                  actions.navigateTo("explore", { category: "chocolate" });
                }}
              >
                <Candy size={12} />
                <span>Chocolates</span>
              </a>
            </li>
            <li>
              <a
                href="#explore-ghee"
                onClick={(e) => {
                  e.preventDefault();
                  actions.navigateTo("explore", { category: "ghee" });
                }}
              >
                <Droplets size={12} />
                <span>Desi Ghee</span>
              </a>
            </li>
            <li>
              <a
                href="#scan-qr"
                onClick={(e) => {
                  e.preventDefault();
                  actions.navigateTo("scan");
                }}
              >
                <QrCode size={12} />
                <span>Scan QR Hub</span>
              </a>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h5>Direct Connect</h5>
          <ul className="footer-list">
            <li>
              <a href={`tel:${state.callNumber}`}>
                <Phone size={12} />
                <span>Call {state.callDisplay}</span>
              </a>
            </li>
            <li>
              <a
                href="#wa-choco"
                onClick={(e) => {
                  e.preventDefault();
                  actions.redirectToWhatsApp({ category: "chocolate" });
                }}
              >
                <MessageCircle size={12} />
                <span>Chocolate WhatsApp</span>
              </a>
            </li>
            <li>
              <a
                href="#wa-ghee"
                onClick={(e) => {
                  e.preventDefault();
                  actions.redirectToWhatsApp({ category: "ghee" });
                }}
              >
                <MessageCircle size={12} />
                <span>Desi Ghee WhatsApp</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom-bar" style={{ color: theme.footerText }}>
        <span>{theme.footerNote || `© 2026 ${theme.brandName || "Meltora"}. All Rights Reserved.`}</span>
        <span>{theme.footerSubNote || "Scan • Explore • WhatsApp"}</span>
      </div>
    </footer>
  );
}
