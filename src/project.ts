import type { Card, Tier, TierListState } from "./types";

const DATA_IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
const COLOR = /^#[0-9a-f]{6}$/i;
export const PROJECT_VERSION = 1;

export function parseProject(data: string): TierListState {
  if (data.length > 100 * 1024 * 1024) throw new Error("Project exceeds 100 MiB");
  const value: unknown = JSON.parse(data);
  if (!value || typeof value !== "object") throw new Error("Project is not an object");
  const p = value as Partial<TierListState>;
  if (p.version !== PROJECT_VERSION) throw new Error(`Unsupported project version: ${String(p.version)}`);
  if (!Array.isArray(p.tiers) || !p.cards || typeof p.cards !== "object" || !Array.isArray(p.poolCardIds))
    throw new Error("Project is missing tiers, cards, or the card pool");
  if (typeof p.name !== "string" || p.name.length > 200 || Object.keys(p.cards).length > 2_000)
    throw new Error("Project metadata exceeds supported limits");

  const cards = p.cards as Record<string, Card>;
  for (const [id, card] of Object.entries(cards)) {
    if (!card || card.id !== id || !DATA_IMAGE.test(card.imageData) || card.imageData.length > 2_000_000)
      throw new Error(`Card ${id} contains invalid or oversized image data`);
    if (card.drawingOverlay && (!DATA_IMAGE.test(card.drawingOverlay) || card.drawingOverlay.length > 2_000_000))
      throw new Error(`Card ${id} contains an invalid overlay`);
  }
  const seen = new Set<string>();
  const validateIds = (ids: string[]) => ids.forEach((id) => {
    if (!cards[id] || seen.has(id)) throw new Error(`Card reference ${id} is missing or duplicated`);
    seen.add(id);
  });
  validateIds(p.poolCardIds);
  p.tiers.forEach((tier: Tier, index) => {
    if (!tier || typeof tier.id !== "string" || typeof tier.name !== "string" || tier.name.length > 80 || !COLOR.test(tier.color) || !Array.isArray(tier.cardIds))
      throw new Error(`Tier ${index + 1} is invalid`);
    validateIds(tier.cardIds);
  });
  return p as TierListState;
}

