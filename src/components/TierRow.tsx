import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Edit3, Trash2, Check, X, ChevronUp, ChevronDown } from "lucide-react";
import type { Card, Tier } from "../types";
import CardItem from "./CardItem";

interface TierRowProps {
  tier: Tier;
  cards: Card[];
  selectedCardIds: Set<string>;
  isFirst: boolean;
  isLast: boolean;
  onEditTier: (tierId: string, name: string, color: string) => void;
  onDeleteTier: (tierId: string) => void;
  onMoveTier: (tierId: string, direction: "up" | "down") => void;
  onEditCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onSelectCard: (cardId: string, event: React.MouseEvent) => void;
  onContextMenu: (cardId: string, event: React.MouseEvent) => void;
}

/**
 * A single tier row containing the tier label and cards
 */
function TierRow({
  tier,
  cards,
  selectedCardIds,
  isFirst,
  isLast,
  onEditTier,
  onDeleteTier,
  onMoveTier,
  onEditCard,
  onDeleteCard,
  onSelectCard,
  onContextMenu,
}: TierRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(tier.name);
  const [editColor, setEditColor] = useState(tier.color);

  const { setNodeRef, isOver } = useDroppable({
    id: tier.id,
  });

  const handleSaveEdit = () => {
    onEditTier(tier.id, editName, editColor);
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setEditName(tier.name);
    setEditColor(tier.color);
    setIsEditing(false);
  };

  return (
    <div className="flex bg-gray-800 rounded-lg overflow-hidden min-h-28">
      {/* Tier Label */}
      <div
        className="w-28 min-w-28 flex flex-col items-center justify-center p-2 relative group"
        style={{ backgroundColor: tier.color }}
      >
        {isEditing ? (
          <div className="flex flex-col gap-2 w-full">
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-1 py-0.5 text-center text-black font-bold text-sm bg-white/80 rounded"
              autoFocus
            />
            <input
              type="color"
              value={editColor}
              onChange={(e) => setEditColor(e.target.value)}
              className="w-full h-6 cursor-pointer rounded"
            />
            <div className="flex justify-center gap-1">
              <button
                onClick={handleSaveEdit}
                className="p-1 bg-green-600 hover:bg-green-700 rounded"
                title="Save"
              >
                <Check size={12} />
              </button>
              <button
                onClick={handleCancelEdit}
                className="p-1 bg-red-600 hover:bg-red-700 rounded"
                title="Cancel"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        ) : (
          <>
            <span 
              className="text-lg font-bold text-black drop-shadow-sm text-center w-full px-1 line-clamp-2 leading-tight"
              title={tier.name}
            >
              {tier.name}
            </span>
            {/* Move buttons on left */}
            <div className="absolute left-1 top-1/2 -translate-y-1/2 flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => onMoveTier(tier.id, "up")}
                className="p-0.5 bg-black/30 hover:bg-black/50 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                title="Move up"
                disabled={isFirst}
              >
                <ChevronUp size={12} className="text-white" />
              </button>
              <button
                onClick={() => onMoveTier(tier.id, "down")}
                className="p-0.5 bg-black/30 hover:bg-black/50 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                title="Move down"
                disabled={isLast}
              >
                <ChevronDown size={12} className="text-white" />
              </button>
            </div>
            {/* Edit/Delete buttons on right */}
            <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => setIsEditing(true)}
                className="p-1 bg-black/30 hover:bg-black/50 rounded"
                title="Edit tier"
              >
                <Edit3 size={12} className="text-white" />
              </button>
              <button
                onClick={() => onDeleteTier(tier.id)}
                className="p-1 bg-black/30 hover:bg-black/50 rounded"
                title="Delete tier"
              >
                <Trash2 size={12} className="text-white" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Cards Area - Wrapping drop zone */}
      <div
        ref={setNodeRef}
        className={`
          flex-1 px-3 py-2 transition-all duration-150 ease-out cursor-default
          ${isOver ? "bg-gray-700" : "bg-gray-800"}
        `}
      >
        <SortableContext
          items={cards.map((card) => card.id)}
          strategy={horizontalListSortingStrategy}
        >
          <div className="flex flex-wrap gap-2 items-center content-center min-h-20">
            {cards.map((card) => (
              <CardItem
                key={card.id}
                card={card}
                isSelected={selectedCardIds.has(card.id)}
                onEdit={onEditCard}
                onDelete={onDeleteCard}
                onSelect={onSelectCard}
                onContextMenu={onContextMenu}
              />
            ))}
            {/* Spacer to fill remaining width for drop target */}
            <div className="flex-1 min-w-8 min-h-20" />
          </div>
        </SortableContext>

        {/* Empty state */}
        {cards.length === 0 && (
          <div className="h-full flex items-center justify-center text-gray-500 text-sm pointer-events-none">
            Drop cards here
          </div>
        )}
      </div>
    </div>
  );
}

export default TierRow;
