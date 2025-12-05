/**
 * Represents a single card/image in the tier list
 */
export interface Card {
  /** Unique identifier for the card */
  id: string;
  /** Base64 encoded image data (cropped to square) */
  imageData: string;
  /** Optional text overlay on the card */
  text?: string;
  /** Text position configuration */
  textPosition?: {
    x: number;
    y: number;
  };
  /** Text styling */
  textStyle?: {
    fontSize: number;
    color: string;
    fontFamily: string;
  };
  /** Drawing overlay as base64 PNG with transparency */
  drawingOverlay?: string;
}

/**
 * Represents a tier row in the tier list
 */
export interface Tier {
  /** Unique identifier for the tier */
  id: string;
  /** Display name of the tier (e.g., "S", "A", "Custom") */
  name: string;
  /** Background color for the tier label */
  color: string;
  /** Cards currently in this tier */
  cardIds: string[];
  /** Sort order (lower = higher on list) */
  order: number;
}

/**
 * Complete state of a tier list that can be saved/loaded
 */
export interface TierListState {
  /** Version for future compatibility */
  version: number;
  /** All tiers in the list */
  tiers: Tier[];
  /** All cards (including unassigned ones in the pool) */
  cards: Record<string, Card>;
  /** Card IDs that are in the unassigned pool */
  poolCardIds: string[];
  /** Metadata */
  name: string;
  createdAt: string;
  modifiedAt: string;
}

/**
 * Default tier configuration
 */
export const DEFAULT_TIERS: Omit<Tier, "id">[] = [
  { name: "S", color: "#ff7f7f", cardIds: [], order: 0 },
  { name: "A", color: "#ffbf7f", cardIds: [], order: 1 },
  { name: "B", color: "#ffdf7f", cardIds: [], order: 2 },
  { name: "C", color: "#ffff7f", cardIds: [], order: 3 },
  { name: "D", color: "#bfff7f", cardIds: [], order: 4 },
  { name: "F", color: "#7fbfff", cardIds: [], order: 5 },
];

/**
 * Drawing tool types available in the editor
 */
export type DrawingTool = "pen" | "eraser" | "text";

/**
 * Editor state for the card editor modal
 */
export interface EditorState {
  tool: DrawingTool;
  color: string;
  brushSize: number;
  fontSize: number;
  fontFamily: string;
}
