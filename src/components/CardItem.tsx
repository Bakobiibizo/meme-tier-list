import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card } from "../types";

interface CardItemProps {
  card: Card;
  isDragging?: boolean;
  isSelected?: boolean;
  onEdit: (cardId: string) => void;
  onDelete: (cardId: string) => void;
  onSelect?: (cardId: string, event: React.MouseEvent) => void;
  onContextMenu?: (cardId: string, event: React.MouseEvent) => void;
}

/**
 * Individual card component that displays an image with optional overlays
 * Supports drag and drop via @dnd-kit
 * Double-click to edit, click to select, right-click for context menu
 */
function CardItem({ 
  card, 
  isDragging = false, 
  isSelected = false,
  onEdit,
  onSelect,
  onContextMenu,
}: CardItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({ id: card.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: transition || "transform 150ms ease, opacity 150ms ease",
    opacity: isSortableDragging ? 0.5 : 1,
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onEdit(card.id);
  };

  const handleClick = (e: React.MouseEvent) => {
    if (onSelect && (e.ctrlKey || e.metaKey || e.shiftKey)) {
      e.stopPropagation();
      e.preventDefault();
      onSelect(card.id, e);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (onContextMenu) {
      onContextMenu(card.id, e);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`
        relative w-20 h-20 rounded-lg overflow-hidden cursor-grab
        bg-gray-700 border-2 transition-all duration-150
        ${isSelected ? "border-purple-500 ring-2 ring-purple-500/50" : "border-gray-600 hover:border-purple-500"}
        ${isDragging ? "shadow-xl scale-105 z-50" : ""}
      `}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onContextMenu={handleContextMenu}
      aria-label={`Card${card.text ? `: ${card.text}` : ""}. Drag to rank; press Enter to edit.`}
      onKeyDown={(event) => { if (event.key === "Enter") onEdit(card.id); }}
      {...attributes}
      {...listeners}
    >
      {/* Base Image */}
      <img
        src={card.imageData}
        alt={card.text || "Tier-list card"}
        className="w-full h-full object-cover"
        draggable={false}
      />

      {/* Drawing Overlay */}
      {card.drawingOverlay && (
        <img
          src={card.drawingOverlay}
          alt=""
          className="absolute inset-0 w-full h-full pointer-events-none"
          draggable={false}
        />
      )}

      {/* Text Overlay */}
      {card.text && (
        <div
          className="absolute pointer-events-none overflow-hidden"
          style={{
            left: Math.min(card.textPosition?.x ?? 2, 70),
            top: Math.min(card.textPosition?.y ?? 2, 60),
            fontSize: Math.min(card.textStyle?.fontSize ?? 10, 14),
            color: card.textStyle?.color ?? "#ffffff",
            fontFamily: card.textStyle?.fontFamily ?? "Impact",
            textShadow: "1px 1px 1px rgba(0,0,0,0.9)",
            lineHeight: 1.1,
            maxWidth: "76px",
            maxHeight: "76px",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            overflowWrap: "break-word",
          }}
        >
          {card.text.split(/\s+/).join('\n')}
        </div>
      )}
    </div>
  );
}

export default CardItem;
