import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { Card } from "../types";
import CardItem from "./CardItem";

interface CardPoolProps {
  cards: Card[];
  selectedCardIds: Set<string>;
  onEditCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onSelectCard: (cardId: string, event: React.MouseEvent) => void;
  onContextMenu: (cardId: string, event: React.MouseEvent) => void;
}

/**
 * Pool area for unassigned cards at the bottom of the screen
 */
function CardPool({ 
  cards, 
  selectedCardIds,
  onEditCard, 
  onDeleteCard,
  onSelectCard,
  onContextMenu,
}: CardPoolProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: "pool",
  });

  return (
    <div
      className={`
        rounded-lg border-2 border-dashed transition-colors
        ${isOver ? "border-purple-500 bg-gray-700" : "border-gray-600 bg-gray-800"}
      `}
    >
      <div className="px-4 py-2 border-b border-gray-700">
        <h3 className="text-sm font-medium text-gray-400">
          Unassigned Cards ({cards.length})
        </h3>
      </div>
      <div
        ref={setNodeRef}
        className={`
          p-4 min-h-32 flex flex-wrap gap-2 items-start content-start
          transition-colors
          ${isOver ? "ring-2 ring-purple-500 ring-inset" : ""}
        `}
      >
        <SortableContext
          items={cards.map((card) => card.id)}
          strategy={horizontalListSortingStrategy}
        >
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
        </SortableContext>

        {cards.length === 0 && (
          <div className="flex-1 w-full h-24 flex items-center justify-center text-gray-500 text-sm pointer-events-none">
            Import images to create cards, then drag them to tiers
          </div>
        )}
      </div>
    </div>
  );
}

export default CardPool;
