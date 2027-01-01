import { motion } from "framer-motion";
import { ProductVisual } from "./ProductArtwork";

export default function ProductCard({ item, onSelect, className = "", categoryLabel = "" }) {
  const catKey = item?.category || "chocolate";
  const isGhee = catKey === "ghee";
  const pillText =
    categoryLabel ||
    (isGhee ? "Pure Ghee" : catKey === "chocolate" ? "Craft Choco" : catKey.replace(/-/g, " "));

  return (
    <motion.div
      className={`item-card ${className}`.trim()}
      onClick={() => onSelect(item)}
      role="button"
      tabIndex={0}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(item);
        }
      }}
    >
      <div className="item-art">
        <ProductVisual item={item} />
        <span className={`item-cat-pill ${isGhee ? "ghee" : "choco"}`}>
          {pillText}
        </span>
        {item.weight && <span className="item-weight-badge">{item.weight}</span>}
      </div>

      <div className="item-card-body">
        <div className="item-brand-kicker">{item.line1}</div>
        <div className="item-title">{item.line2 || item.fullName || item.full_name}</div>

        <div className="item-card-footer">
          <span className="item-price">₹{item.price}</span>
          <span className="item-order-pill">View</span>
        </div>
      </div>
    </motion.div>
  );
}
