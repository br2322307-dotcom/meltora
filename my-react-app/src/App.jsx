import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import ThemeProvider from "./context/ThemeContext";
import { useMeltoraFlux } from "./flux/meltoraFlux";
import Header from "./components/Header";
import Footer from "./components/Footer";
import SideDrawer from "./components/SideDrawer";
import QuickOrderSheet from "./components/QuickOrderSheet";
import OrdersModal from "./components/OrdersModal";
import StudioModal from "./components/StudioModal";
import CustomerAssistant from "./components/CustomerAssistant";
import FloatingGeminiOrb from "./components/FloatingGeminiOrb";
import HomePage from "./pages/HomePage";
import ExplorePage from "./pages/ExplorePage";
import ProductDetailPage from "./pages/ProductDetailPage";
import ScanPage from "./pages/ScanPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import "./style/meltora.css";

function ActivePage({ state, actions }) {
  switch (state.currentPage) {
    case "explore":
      return <ExplorePage state={state} actions={actions} />;
    case "product":
      return <ProductDetailPage state={state} actions={actions} />;
    case "scan":
      return <ScanPage state={state} actions={actions} />;
    case "home":
    default:
      return <HomePage state={state} actions={actions} />;
  }
}

export default function App() {
  const { state, actions } = useMeltoraFlux();
  const { loadHomeData, silentRefreshHomeData, verifyAdminSession, fetchBackendMetrics } = actions;

  useEffect(() => {
    loadHomeData();
    verifyAdminSession();
  }, [loadHomeData, verifyAdminSession]);

  // Real-time admin orders & backend monitor polling
  useEffect(() => {
    if (!state.isAdmin || !state.adminAuthenticated) return undefined;
    fetchBackendMetrics();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchBackendMetrics();
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [state.isAdmin, state.adminAuthenticated, fetchBackendMetrics]);

  // Silent real-time sync (no visible sync UI on customer page)
  useEffect(() => {
    let channel = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel("meltora_live_sync");
        channel.onmessage = () => {
          silentRefreshHomeData(true);
        };
      }
    } catch {
      // ignore if BroadcastChannel unsupported
    }

    const handleStorage = (e) => {
      if (e.key === "meltora_store_version") {
        silentRefreshHomeData(true);
      }
    };
    const handleFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        silentRefreshHomeData(false);
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", handleFocusOrVisible);
    document.addEventListener("visibilitychange", handleFocusOrVisible);

    const pollTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        silentRefreshHomeData(false);
      }
    }, 2500);

    return () => {
      if (channel) channel.close();
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", handleFocusOrVisible);
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
      clearInterval(pollTimer);
    };
  }, [silentRefreshHomeData]);

  useEffect(() => {
    const brand = state.siteConfig?.brandName || "Meltora";
    const tagline = state.siteConfig?.brandTagline || "Taste the Purity";
    document.title = state.isAdmin
      ? `${brand} - Admin`
      : `${brand} - ${tagline}`;
  }, [state.isAdmin, state.siteConfig?.brandName, state.siteConfig?.brandTagline]);

  const showAdminGate = state.isAdmin && !state.adminAuthenticated;

  const hasOverlayOpen =
    state.isDrawerOpen ||
    state.isOrderSheetOpen ||
    (state.isAdmin &&
      state.adminAuthenticated &&
      (state.isOrdersModalOpen || state.isCustomizerOpen));

  return (
    <ThemeProvider siteConfig={state.siteConfig}>
      {state.toastMessage && (
        <div className="toast-banner">{state.toastMessage}</div>
      )}

      {showAdminGate ? (
        <main className="app-container">
          <AdminLoginPage state={state} actions={actions} />
        </main>
      ) : (
        <>
          <div
            className={`overlay-backdrop ${hasOverlayOpen ? "show" : ""}`}
            onClick={actions.closeOverlays}
          />

          <SideDrawer state={state} actions={actions} />
          {!state.isAdmin && <QuickOrderSheet state={state} actions={actions} />}
          {state.isAdmin && state.adminAuthenticated && (
            <OrdersModal state={state} actions={actions} />
          )}
          {state.isAdmin && state.adminAuthenticated && (
            <StudioModal state={state} actions={actions} />
          )}

          {state.isAdmin && state.adminAuthenticated && state.backendError && (
            <div className="backend-alert-bar">
              <span className="icon-inline">
                <AlertTriangle size={14} />
                <span>{state.backendError}</span>
              </span>
              <button onClick={actions.loadHomeData}>Retry</button>
            </div>
          )}

          <main className="app-container">
            <Header state={state} actions={actions} />
            <ActivePage state={state} actions={actions} />
            {!state.isAdmin && <CustomerAssistant state={state} actions={actions} />}
            {state.isAdmin && state.adminAuthenticated && !hasOverlayOpen && (
              <FloatingGeminiOrb
                theme={state.siteConfig}
                onClick={() => actions.openCustomizer("aiStudio")}
                title="Open Admin MeltOra AI Studio (Drag anywhere)"
                badgeText="AI"
              />
            )}
            <Footer state={state} actions={actions} />
          </main>
        </>
      )}
    </ThemeProvider>
  );
}
