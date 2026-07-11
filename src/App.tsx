import { useState, useCallback, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { v4 as uuidv4 } from "uuid";
import { Plus, Save, FolderOpen, Image, FileDown, Scissors } from "lucide-react";

import type { Card, Tier, TierListState } from "./types";
import { DEFAULT_TIERS } from "./types";
import { parseProject, PROJECT_VERSION } from "./project";
import TierRow from "./components/TierRow";
import CardPool from "./components/CardPool";
import CardItem from "./components/CardItem";
import CardEditorModal from "./components/CardEditorModal";
import AddTierModal from "./components/AddTierModal";
import SliceImageModal from "./components/SliceImageModal";

/**
 * Main application component for the Meme Tier List
 */
function App() {
  const [tiers, setTiers] = useState<Tier[]>(() =>
    DEFAULT_TIERS.map((tier) => ({ ...tier, id: uuidv4() }))
  );
  const [cards, setCards] = useState<Record<string, Card>>({});
  const [poolCardIds, setPoolCardIds] = useState<string[]>([]);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [editingCard, setEditingCard] = useState<Card | null>(null);
  const [showAddTierModal, setShowAddTierModal] = useState(false);
  const [showSliceModal, setShowSliceModal] = useState(false);
  const [listName, setListName] = useState("My Tier List");
  const [currentFilePath, setCurrentFilePath] = useState<string | null>(null);
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(new Set());
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [status, setStatus] = useState<{ message: string; error: boolean } | null>(null);
  const report = useCallback((message: string, error = false) => setStatus({ message, error }), []);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  /**
   * Create a blank card and open editor
   */
  const handleCreateCard = useCallback(() => {
    // Create a blank 150x150 canvas as placeholder
    const canvas = document.createElement("canvas");
    canvas.width = 150;
    canvas.height = 150;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      // Fill with a dark gray background
      ctx.fillStyle = "#374151";
      ctx.fillRect(0, 0, 150, 150);
      // Add a plus icon hint
      ctx.strokeStyle = "#6b7280";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(75, 45);
      ctx.lineTo(75, 105);
      ctx.moveTo(45, 75);
      ctx.lineTo(105, 75);
      ctx.stroke();
    }

    const newCard: Card = {
      id: uuidv4(),
      imageData: canvas.toDataURL("image/png"),
    };

    setCards((prev) => ({ ...prev, [newCard.id]: newCard }));
    setPoolCardIds((prev) => [...prev, newCard.id]);
    setEditingCard(newCard);
  }, []);

  /**
   * Handle importing images from file system
   */
  const handleImportImages = useCallback(async () => {
    try {
      const selected = await open({
        multiple: true,
        filters: [
          {
            name: "Images",
            extensions: ["png", "jpg", "jpeg", "gif", "webp", "bmp"],
          },
        ],
      });

      if (!selected) return;

      const paths = Array.isArray(selected) ? selected : [selected];

      for (const filePath of paths) {
        const croppedImageData: string = await invoke("process_image", {
          path: filePath,
        });

        const newCard: Card = {
          id: uuidv4(),
          imageData: croppedImageData,
        };

        setCards((prev) => ({ ...prev, [newCard.id]: newCard }));
        setPoolCardIds((prev) => [...prev, newCard.id]);
      }
    } catch (error) {
      report(`Import failed: ${String(error)}`, true);
    }
  }, [report]);

  /**
   * Handle sliced images from the slice modal
   */
  const handleSlicedImages = useCallback((imageDataUrls: string[]) => {
    const newCards: Record<string, Card> = {};
    const newCardIds: string[] = [];

    for (const imageData of imageDataUrls) {
      const newCard: Card = {
        id: uuidv4(),
        imageData,
      };
      newCards[newCard.id] = newCard;
      newCardIds.push(newCard.id);
    }

    setCards((prev) => ({ ...prev, ...newCards }));
    setPoolCardIds((prev) => [...prev, ...newCardIds]);
  }, []);

  /**
   * Handle saving the tier list to a file
   */
  const handleSave = useCallback(
    async (saveAs = false) => {
      try {
        let filePath = currentFilePath;

        if (!filePath || saveAs) {
          const selected = await save({
            filters: [{ name: "Tier List", extensions: ["tierlist"] }],
            defaultPath: `${listName}.tierlist`,
          });

          if (!selected) return;
          filePath = selected;
        }

        const state: TierListState = {
          version: PROJECT_VERSION,
          tiers,
          cards,
          poolCardIds,
          name: listName,
          createdAt: new Date().toISOString(),
          modifiedAt: new Date().toISOString(),
        };

        await invoke("save_tier_list", {
          path: filePath,
          data: JSON.stringify(state),
        });

        setCurrentFilePath(filePath);
        report("Project saved");
      } catch (error) {
        report(`Save failed: ${String(error)}`, true);
      }
    },
    [currentFilePath, tiers, cards, poolCardIds, listName, report]
  );

  /**
   * Handle loading a tier list from file
   */
  const handleLoad = useCallback(async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [{ name: "Tier List", extensions: ["tierlist"] }],
      });

      if (!selected || Array.isArray(selected)) return;

      const data: string = await invoke("load_tier_list", { path: selected });
      const state = parseProject(data);

      setTiers(state.tiers);
      setCards(state.cards);
      setPoolCardIds(state.poolCardIds);
      setListName(state.name);
      setCurrentFilePath(selected);
      report("Project opened");
    } catch (error) {
      report(`Open failed: ${String(error)}`, true);
    }
  }, [report]);

  /**
   * Handle exporting tier list as an image
   */
  const handleExportImage = useCallback(async () => {
    try {
      const selected = await save({
        filters: [{ name: "PNG Image", extensions: ["png"] }],
        defaultPath: `${listName}.png`,
      });

      if (!selected) return;

      await invoke("export_tier_list_image", {
        path: selected,
        tiers: tiers,
        cards: cards,
      });
      report("PNG exported");
    } catch (error) {
      report(`Export failed: ${String(error)}`, true);
    }
  }, [listName, tiers, cards, report]);

  /**
   * Handle drag start
   */
  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveCardId(event.active.id as string);
  }, []);

  /**
   * Handle drag over (for moving between containers)
   */
  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event;
      if (!over) return;

      const activeId = active.id as string;
      const overId = over.id as string;

      // Find source container
      let sourceContainer: string | null = null;
      if (poolCardIds.includes(activeId)) {
        sourceContainer = "pool";
      } else {
        for (const tier of tiers) {
          if (tier.cardIds.includes(activeId)) {
            sourceContainer = tier.id;
            break;
          }
        }
      }

      // Find destination container
      let destContainer: string | null = null;
      if (overId === "pool" || poolCardIds.includes(overId)) {
        destContainer = "pool";
      } else {
        for (const tier of tiers) {
          if (tier.id === overId || tier.cardIds.includes(overId)) {
            destContainer = tier.id;
            break;
          }
        }
      }

      if (!sourceContainer || !destContainer) return;
      if (sourceContainer === destContainer) return;

      // Move card between containers
      if (sourceContainer === "pool") {
        setPoolCardIds((prev) => prev.filter((id) => id !== activeId));
      } else {
        setTiers((prev) =>
          prev.map((tier) =>
            tier.id === sourceContainer
              ? { ...tier, cardIds: tier.cardIds.filter((id) => id !== activeId) }
              : tier
          )
        );
      }

      if (destContainer === "pool") {
        setPoolCardIds((prev) => [...prev, activeId]);
      } else {
        setTiers((prev) =>
          prev.map((tier) =>
            tier.id === destContainer
              ? { ...tier, cardIds: [...tier.cardIds, activeId] }
              : tier
          )
        );
      }
    },
    [poolCardIds, tiers]
  );

  /**
   * Handle drag end (for reordering within container)
   */
  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveCardId(null);

      if (!over || active.id === over.id) return;

      const activeId = active.id as string;
      const overId = over.id as string;

      // Check if reordering within pool
      if (poolCardIds.includes(activeId) && poolCardIds.includes(overId)) {
        setPoolCardIds((prev) => {
          const oldIndex = prev.indexOf(activeId);
          const newIndex = prev.indexOf(overId);
          const newIds = [...prev];
          newIds.splice(oldIndex, 1);
          newIds.splice(newIndex, 0, activeId);
          return newIds;
        });
        return;
      }

      // Check if reordering within a tier
      for (const tier of tiers) {
        if (tier.cardIds.includes(activeId) && tier.cardIds.includes(overId)) {
          setTiers((prev) =>
            prev.map((t) => {
              if (t.id !== tier.id) return t;
              const oldIndex = t.cardIds.indexOf(activeId);
              const newIndex = t.cardIds.indexOf(overId);
              const newIds = [...t.cardIds];
              newIds.splice(oldIndex, 1);
              newIds.splice(newIndex, 0, activeId);
              return { ...t, cardIds: newIds };
            })
          );
          return;
        }
      }
    },
    [poolCardIds, tiers]
  );

  /**
   * Handle adding a new custom tier
   */
  const handleAddTier = useCallback((name: string, color: string) => {
    const newTier: Tier = {
      id: uuidv4(),
      name,
      color,
      cardIds: [],
      order: tiers.length,
    };
    setTiers((prev) => [...prev, newTier]);
    setShowAddTierModal(false);
  }, [tiers.length]);

  /**
   * Handle deleting a tier (cards go back to pool)
   */
  const handleDeleteTier = useCallback((tierId: string) => {
    setTiers((prev) => {
      const tier = prev.find((t) => t.id === tierId);
      if (tier) {
        setPoolCardIds((pool) => [...pool, ...tier.cardIds]);
      }
      return prev.filter((t) => t.id !== tierId);
    });
  }, []);

  /**
   * Handle editing a tier's name/color
   */
  const handleEditTier = useCallback(
    (tierId: string, name: string, color: string) => {
      setTiers((prev) =>
        prev.map((t) => (t.id === tierId ? { ...t, name, color } : t))
      );
    },
    []
  );

  /**
   * Handle moving a tier up or down
   */
  const handleMoveTier = useCallback((tierId: string, direction: "up" | "down") => {
    setTiers((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const index = sorted.findIndex((t) => t.id === tierId);
      if (index === -1) return prev;
      
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= sorted.length) return prev;
      
      // Swap orders
      const currentOrder = sorted[index].order;
      const targetOrder = sorted[targetIndex].order;
      
      return prev.map((t) => {
        if (t.id === tierId) return { ...t, order: targetOrder };
        if (t.id === sorted[targetIndex].id) return { ...t, order: currentOrder };
        return t;
      });
    });
  }, []);

  /**
   * Handle deleting a card
   */
  const handleDeleteCard = useCallback((cardId: string) => {
    setCards((prev) => {
      const newCards = { ...prev };
      delete newCards[cardId];
      return newCards;
    });
    setPoolCardIds((prev) => prev.filter((id) => id !== cardId));
    setTiers((prev) =>
      prev.map((t) => ({
        ...t,
        cardIds: t.cardIds.filter((id) => id !== cardId),
      }))
    );
    setSelectedCardIds((prev) => {
      const next = new Set(prev);
      next.delete(cardId);
      return next;
    });
  }, []);

  /**
   * Handle deleting all selected cards
   */
  const handleDeleteSelected = useCallback(() => {
    if (selectedCardIds.size === 0) return;
    
    setCards((prev) => {
      const newCards = { ...prev };
      selectedCardIds.forEach((id) => delete newCards[id]);
      return newCards;
    });
    setPoolCardIds((prev) => prev.filter((id) => !selectedCardIds.has(id)));
    setTiers((prev) =>
      prev.map((t) => ({
        ...t,
        cardIds: t.cardIds.filter((id) => !selectedCardIds.has(id)),
      }))
    );
    setSelectedCardIds(new Set());
    setContextMenu(null);
  }, [selectedCardIds]);

  /**
   * Handle card selection (with ctrl/shift support)
   */
  const handleCardSelect = useCallback((cardId: string, event: React.MouseEvent) => {
    if (event.ctrlKey || event.metaKey) {
      // Toggle selection
      setSelectedCardIds((prev) => {
        const next = new Set(prev);
        if (next.has(cardId)) {
          next.delete(cardId);
        } else {
          next.add(cardId);
        }
        return next;
      });
    } else if (event.shiftKey && selectedCardIds.size > 0) {
      // Range select - for now just add to selection
      setSelectedCardIds((prev) => new Set([...prev, cardId]));
    } else {
      // Single select
      setSelectedCardIds(new Set([cardId]));
    }
  }, [selectedCardIds]);

  /**
   * Handle right-click context menu
   */
  const handleContextMenu = useCallback((cardId: string, event: React.MouseEvent) => {
    event.preventDefault();
    // If right-clicking on unselected card, select it
    if (!selectedCardIds.has(cardId)) {
      setSelectedCardIds(new Set([cardId]));
    }
    setContextMenu({ x: event.clientX, y: event.clientY });
  }, [selectedCardIds]);

  /**
   * Clear selection
   */
  const handleClearSelection = useCallback(() => {
    setSelectedCardIds(new Set());
    setContextMenu(null);
  }, []);

  /**
   * Handle opening card editor
   */
  const handleEditCard = useCallback(
    (cardId: string) => {
      const card = cards[cardId];
      if (card) {
        setEditingCard(card);
      }
    },
    [cards]
  );

  /**
   * Handle saving edited card
   */
  const handleSaveCard = useCallback((updatedCard: Card) => {
    setCards((prev) => ({ ...prev, [updatedCard.id]: updatedCard }));
    setEditingCard(null);
  }, []);

  /**
   * Create a new empty tier list
   */
  const handleNewList = useCallback(() => {
    setTiers(DEFAULT_TIERS.map((tier) => ({ ...tier, id: uuidv4() })));
    setCards({});
    setPoolCardIds([]);
    setListName("My Tier List");
    setCurrentFilePath(null);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in inputs
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (event.ctrlKey || event.metaKey) {
        if (event.key === "s") {
          event.preventDefault();
          handleSave(event.shiftKey);
        } else if (event.key === "o") {
          event.preventDefault();
          handleLoad();
        } else if (event.key === "n") {
          event.preventDefault();
          handleNewList();
        } else if (event.key === "a") {
          // Select all cards
          event.preventDefault();
          const allCardIds = new Set(Object.keys(cards));
          setSelectedCardIds(allCardIds);
        }
      } else if (event.key === "Delete" || event.key === "Backspace") {
        // Delete selected cards
        if (selectedCardIds.size > 0) {
          event.preventDefault();
          handleDeleteSelected();
        }
      } else if (event.key === "Escape") {
        // Clear selection and close context menu
        handleClearSelection();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSave, handleLoad, handleNewList, cards, selectedCardIds, handleDeleteSelected, handleClearSelection]);

  const activeCard = activeCardId ? cards[activeCardId] : null;

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-white">
      {/* Header / Toolbar */}
      <header className="flex items-center justify-between px-4 py-3 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-purple-400">Meme Tier List</h1>
          <input
            type="text"
            value={listName}
            onChange={(e) => setListName(e.target.value)}
            className="px-3 py-1 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:outline-none focus:border-purple-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleImportImages}
            className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 rounded text-sm font-medium transition-colors"
          >
            <Image size={16} />
            Import
          </button>

          <button
            onClick={() => setShowSliceModal(true)}
            className="flex items-center gap-2 px-3 py-2 bg-amber-600 hover:bg-amber-700 rounded text-sm font-medium transition-colors"
            title="Slice an image into a grid of cards"
          >
            <Scissors size={16} />
            Slice
          </button>

          <button
            onClick={handleCreateCard}
            className="flex items-center gap-2 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 rounded text-sm font-medium transition-colors"
            title="Create blank card"
          >
            <Plus size={16} />
            New Card
          </button>

          <button
            onClick={() => setShowAddTierModal(true)}
            className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded text-sm font-medium transition-colors"
          >
            <Plus size={16} />
            Add Tier
          </button>

          <div className="w-px h-6 bg-gray-600" />

          <button
            onClick={handleNewList}
            className="flex items-center gap-2 px-3 py-2 bg-gray-600 hover:bg-gray-700 rounded text-sm font-medium transition-colors"
            title="New (Ctrl+N)"
          >
            <Plus size={16} />
            New
          </button>

          <button
            onClick={handleLoad}
            className="flex items-center gap-2 px-3 py-2 bg-gray-600 hover:bg-gray-700 rounded text-sm font-medium transition-colors"
            title="Open (Ctrl+O)"
          >
            <FolderOpen size={16} />
            Open
          </button>

          <button
            onClick={() => handleSave(false)}
            className="flex items-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 rounded text-sm font-medium transition-colors"
            title="Save (Ctrl+S)"
          >
            <Save size={16} />
            Save
          </button>

          <button
            onClick={handleExportImage}
            className="flex items-center gap-2 px-3 py-2 bg-orange-600 hover:bg-orange-700 rounded text-sm font-medium transition-colors"
            title="Export as Image"
          >
            <FileDown size={16} />
            Export
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto p-4">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          {/* Tier Rows */}
          <div className="space-y-2 mb-4">
            {[...tiers]
              .sort((a, b) => a.order - b.order)
              .map((tier, index, sortedTiers) => (
                <TierRow
                  key={tier.id}
                  tier={tier}
                  cards={tier.cardIds.map((id) => cards[id]).filter(Boolean)}
                  selectedCardIds={selectedCardIds}
                  isFirst={index === 0}
                  isLast={index === sortedTiers.length - 1}
                  onEditTier={handleEditTier}
                  onDeleteTier={handleDeleteTier}
                  onMoveTier={handleMoveTier}
                  onEditCard={handleEditCard}
                  onDeleteCard={handleDeleteCard}
                  onSelectCard={handleCardSelect}
                  onContextMenu={handleContextMenu}
                />
              ))}
          </div>

          {/* Card Pool */}
          <CardPool
            cards={poolCardIds.map((id) => cards[id]).filter(Boolean)}
            selectedCardIds={selectedCardIds}
            onEditCard={handleEditCard}
            onDeleteCard={handleDeleteCard}
            onSelectCard={handleCardSelect}
            onContextMenu={handleContextMenu}
          />

          {/* Drag Overlay */}
          <DragOverlay>
            {activeCard && (
              <CardItem
                card={activeCard}
                isDragging
                onEdit={() => {}}
                onDelete={() => {}}
              />
            )}
          </DragOverlay>
        </DndContext>
      </main>

      {status && (
        <div role={status.error ? "alert" : "status"} aria-live="polite" className={`fixed bottom-4 right-4 z-50 max-w-md rounded px-4 py-3 shadow-xl ${status.error ? "bg-red-800" : "bg-emerald-800"}`}>
          <span>{status.message}</span>
          <button aria-label="Dismiss notification" className="ml-3 underline" onClick={() => setStatus(null)}>Dismiss</button>
        </div>
      )}

      {/* Modals */}
      {editingCard && (
        <CardEditorModal
          card={editingCard}
          onSave={handleSaveCard}
          onDelete={handleDeleteCard}
          onClose={() => setEditingCard(null)}
        />
      )}

      {showAddTierModal && (
        <AddTierModal
          onAdd={handleAddTier}
          onClose={() => setShowAddTierModal(false)}
        />
      )}

      {showSliceModal && (
        <SliceImageModal
          onSlice={handleSlicedImages}
          onClose={() => setShowSliceModal(false)}
        />
      )}

      {/* Context Menu */}
      {contextMenu && (
        <div
          className="fixed bg-gray-800 border border-gray-600 rounded-lg shadow-xl py-1 z-50 min-w-40"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              if (selectedCardIds.size === 1) {
                const cardId = [...selectedCardIds][0];
                handleEditCard(cardId);
              }
              setContextMenu(null);
            }}
            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-700 transition-colors disabled:opacity-50"
            disabled={selectedCardIds.size !== 1}
          >
            Edit Card
          </button>
          <button
            onClick={handleDeleteSelected}
            className="w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-gray-700 transition-colors"
          >
            Delete {selectedCardIds.size > 1 ? `${selectedCardIds.size} Cards` : "Card"}
          </button>
          <div className="border-t border-gray-600 my-1" />
          <button
            onClick={handleClearSelection}
            className="w-full px-4 py-2 text-left text-sm text-gray-400 hover:bg-gray-700 transition-colors"
          >
            Clear Selection
          </button>
        </div>
      )}

      {/* Click outside to close context menu */}
      {contextMenu && (
        <div
          className="fixed inset-0 z-40"
          onClick={handleClearSelection}
          onContextMenu={(e) => { e.preventDefault(); handleClearSelection(); }}
        />
      )}
    </div>
  );
}

export default App;
