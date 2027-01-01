import { useState } from "react";
import {
  Candy,
  Droplets,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShoppingCart,
  Trash2,
  Users,
  X,
} from "lucide-react";

export default function QuickOrderSheet({ state, actions }) {
  const [customerName, setCustomerName] = useState("");
  const cartItems = state.cartItems || [];
  const totalCount = cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const cartTotal = cartItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
    0
  );

  return (
    <div className={`bottom-sheet ${state.isOrderSheetOpen ? "open" : ""}`}>
      <div className="sheet-header">
        <div className="sheet-handle" />
        <button
          className="sheet-close-btn"
          onClick={actions.closeOverlays}
          aria-label="Close cart and order sheet"
        >
          <X size={20} />
        </button>
      </div>

      {cartItems.length > 0 ? (
        <>
          <div className="cart-sheet-head">
            <h4 className="sheet-title icon-inline" style={{ marginBottom: 0 }}>
              <ShoppingCart size={17} />
              <span>Your Cart ({totalCount} items)</span>
            </h4>
            <button
              type="button"
              className="chip-btn chip-danger"
              onClick={actions.clearCart}
            >
              Clear Cart
            </button>
          </div>

          <div className="cart-items-list">
            {cartItems.map((item) => (
              <div key={item.id} className="cart-item-row">
                <div className="cart-item-info">
                  <strong>{item.fullName || item.full_name}</strong>
                  <span>
                    ₹{item.price} each {item.weight ? `• ${item.weight}` : ""}
                  </span>
                </div>
                <div className="cart-item-controls">
                  <button
                    type="button"
                    className="qty-step-btn"
                    onClick={() => actions.updateCartQty(item.id, (item.quantity || 1) - 1)}
                    aria-label="Decrease"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="cart-qty-num">{item.quantity || 1}</span>
                  <button
                    type="button"
                    className="qty-step-btn"
                    onClick={() => actions.updateCartQty(item.id, (item.quantity || 1) + 1)}
                    aria-label="Increase"
                  >
                    <Plus size={12} />
                  </button>
                  <button
                    type="button"
                    className="cart-remove-btn"
                    onClick={() => actions.removeFromCart(item.id)}
                    aria-label="Remove item"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="cart-total-bar">
            <span>Total Payable</span>
            <strong>₹{cartTotal}</strong>
          </div>

          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Your Name / Address Note (Optional)"
            className="sheet-input"
            style={{ marginBottom: 10 }}
          />

          <div className="sheet-actions">
            <button
              type="button"
              className="sheet-btn-wa"
              onClick={() => {
                actions.placeCartWhatsAppOrder(customerName);
                setCustomerName("");
                actions.closeOverlays();
              }}
            >
              <MessageCircle size={15} />
              <span>Order Cart on WhatsApp (₹{cartTotal})</span>
            </button>

            <a
              href={`tel:${state.callNumber}`}
              className="sheet-btn-call detail-call-banner icon-inline"
              style={{ justifyContent: "center" }}
            >
              <Phone size={14} />
              <span>Call &amp; Order ({state.callDisplay})</span>
            </a>
          </div>
        </>
      ) : (
        <>
          <h4 className="sheet-title">
            {state.selectedProduct
              ? state.selectedProduct
              : "Cart, Call & WhatsApp Order"}
          </h4>
          <p className="sheet-desc">
            Your cart is empty right now. Add chocolates or desi ghee from any card, or call &amp; connect directly below.
          </p>

          <div className="sheet-actions">
            <a
              href={`tel:${state.callNumber}`}
              className="sheet-btn-call detail-call-banner icon-inline"
              style={{ justifyContent: "center" }}
            >
              <Phone size={14} />
              <span>Call &amp; Order ({state.callDisplay})</span>
            </a>

            <button
              type="button"
              className="sheet-btn-wa"
              onClick={() => {
                actions.redirectToWhatsApp({
                  category: "chocolate",
                  forceMode: "category",
                });
                actions.closeOverlays();
              }}
            >
              <Candy size={15} />
              <span>Chocolate WhatsApp Desk</span>
            </button>

            <button
              type="button"
              className="sheet-btn-wa sheet-btn-ghee"
              onClick={() => {
                actions.redirectToWhatsApp({
                  category: "ghee",
                  forceMode: "category",
                });
                actions.closeOverlays();
              }}
            >
              <Droplets size={15} />
              <span>Desi Ghee WhatsApp Desk</span>
            </button>

            <button
              type="button"
              className="sheet-btn-group icon-inline"
              style={{ justifyContent: "center" }}
              onClick={() => {
                actions.redirectToWhatsApp({ forceMode: "group" });
                actions.closeOverlays();
              }}
            >
              <Users size={15} />
              <span>Join MeltOra Combined WhatsApp Group</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
