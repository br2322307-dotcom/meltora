import { useState } from "react";
import { ClipboardList, RefreshCw, Trash2, User, X } from "lucide-react";

const ORDER_STATUS_OPTIONS = [
  "Pending",
  "Confirmed",
  "Packed",
  "Shipped",
  "Delivered",
  "Cancelled",
];

export default function OrdersModal({ state, actions }) {
  const [confirmClear, setConfirmClear] = useState(false);

  if (!state.isAdmin || !state.isOrdersModalOpen) return null;

  const handleClearAll = async () => {
    await actions.clearAllOrders();
    setConfirmClear(false);
  };

  return (
    <div className="orders-modal-dialog">
      <div className="orders-modal-header">
        <div>
          <h3 className="icon-inline">
            <ClipboardList size={16} />
            <span>Saved Orders (MeltOra - Admin)</span>
          </h3>
          <p className="orders-sub">
            {state.savedOrders.length} record(s) in MongoDB collection <code>orders</code>
          </p>
        </div>
        <button
          className="close-x"
          onClick={actions.closeOrdersModal}
          aria-label="Close orders"
        >
          <X size={20} />
        </button>
      </div>

      <div className="orders-modal-body">
        {state.savedOrders.length === 0 ? (
          <div className="empty-orders-state">
            <p>No orders or inquiries saved yet.</p>
            <span>Customer WhatsApp taps will appear here automatically.</span>
          </div>
        ) : (
          <div className="orders-list">
            {state.savedOrders.map((ord) => (
              <div key={ord.id} className="order-record-card">
                <div className="ord-top">
                  <span className="ord-code">{ord.orderCode || ord.order_code}</span>
                  <div className="ord-top-right">
                    <span className="ord-date">{ord.createdAt || ord.created_at}</span>
                    <button
                      type="button"
                      className="ord-del-btn icon-inline"
                      onClick={() => actions.deleteOrder(ord.id)}
                      title="Delete this order"
                      aria-label="Delete order"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <div className="ord-main">
                  <strong>{ord.productName || ord.product_name}</strong>
                  <span className="ord-qty">Qty: {ord.quantity}</span>
                </div>
                <div className="ord-footer-row">
                  <div className="ord-customer icon-inline">
                    <User size={12} />
                    <span>{ord.customerName || ord.customer_name}</span>
                  </div>
                  <select
                    className={`ord-status-select status-${(ord.status || "Pending").toLowerCase()}`}
                    value={ord.status || "Pending"}
                    onChange={(e) => actions.updateOrderStatus(ord.id, e.target.value)}
                    aria-label="Order Status"
                  >
                    {ORDER_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="orders-modal-footer">
        <button type="button" className="refresh-btn icon-inline" onClick={actions.loadSavedOrders}>
          <RefreshCw size={12} />
          <span>Refresh</span>
        </button>

        {state.savedOrders.length > 0 && (
          !confirmClear ? (
            <button
              type="button"
              className="clear-all-orders-btn icon-inline"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={12} />
              <span>Delete All</span>
            </button>
          ) : (
            <div className="confirm-clear-wrap">
              <button
                type="button"
                className="clear-all-confirm-btn"
                onClick={handleClearAll}
              >
                Confirm Clear
              </button>
              <button
                type="button"
                className="refresh-btn"
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </button>
            </div>
          )
        )}

        <button type="button" className="close-modal-btn" onClick={actions.closeOrdersModal}>
          Done
        </button>
      </div>
    </div>
  );
}
