import { useEffect, useRef, useState } from "react";
import { Bot } from "lucide-react";

const ORB_SIZE = 52;
const MARGIN = 10;

function getDefaultPosition() {
  if (typeof window === "undefined") return { x: 360, y: 560 };
  const w = window.innerWidth;
  const h = window.innerHeight;
  const rightInsideFrame = w > 520 ? Math.floor(w / 2) + 156 : w - ORB_SIZE - 14;
  return {
    x: Math.max(MARGIN, Math.min(w - ORB_SIZE - MARGIN, rightInsideFrame)),
    y: Math.max(70, h - ORB_SIZE - 20),
  };
}

function clampPosition(x, y) {
  if (typeof window === "undefined") return { x, y };
  const maxX = Math.max(MARGIN, window.innerWidth - ORB_SIZE - MARGIN);
  const maxY = Math.max(66, window.innerHeight - ORB_SIZE - MARGIN);
  return {
    x: Math.max(MARGIN, Math.min(maxX, x)),
    y: Math.max(66, Math.min(maxY, y)),
  };
}

export default function FloatingGeminiOrb({
  onClick,
  theme,
  title = "Open MeltOra AI",
  isOpen = false,
  badgeText = "",
}) {
  const [pos, setPos] = useState(getDefaultPosition);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
  });

  useEffect(() => {
    const handleResize = () => {
      setPos((prev) => clampPosition(prev.x, prev.y));
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: pos.x,
      originY: pos.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startClientX;
    const dy = e.clientY - d.startClientY;
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true;
    }
    if (d.moved) {
      setPos(clampPosition(d.originX + dx, d.originY + dy));
    }
  };

  const handlePointerUp = (e) => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }
    if (!d.moved) {
      onClick?.();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick?.();
    }
  };

  return (
    <button
      type="button"
      className={`floating-gemini-orb ${isDragging ? "dragging" : ""} ${isOpen ? "active" : ""}`}
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        background: `linear-gradient(135deg, ${theme?.headerBgStart || "#0B2217"} 0%, ${
          theme?.headerBgEnd || "#040E09"
        } 100%)`,
        borderColor: theme?.accentGold || "#F8CA49",
        color: theme?.accentGold || "#F8CA49",
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      title={title}
      aria-label={title}
    >
      <Bot size={22} />
      {badgeText && (
        <span
          className="floating-orb-badge"
          style={{
            background: theme?.accentGold || "#F8CA49",
            color: theme?.headerBgEnd || "#040E09",
          }}
        >
          {badgeText}
        </span>
      )}
    </button>
  );
}
