import { describe, expect, it } from "vitest";
import { parseProject } from "./project";

const card = { id: "c", imageData: "data:image/png;base64,AA==" };
const valid = { version: 1, tiers: [{ id: "t", name: "S", color: "#ff0000", cardIds: ["c"], order: 0 }], cards: { c: card }, poolCardIds: [], name: "List", createdAt: "x", modifiedAt: "x" };

describe("parseProject", () => {
  it("accepts the durable v1 format", () => expect(parseProject(JSON.stringify(valid)).name).toBe("List"));
  it("rejects unknown versions", () => expect(() => parseProject(JSON.stringify({ ...valid, version: 2 }))).toThrow(/version/));
  it("rejects duplicate card placement", () => expect(() => parseProject(JSON.stringify({ ...valid, poolCardIds: ["c"] }))).toThrow(/duplicated/));
  it("rejects external image URLs", () => expect(() => parseProject(JSON.stringify({ ...valid, cards: { c: { ...card, imageData: "https://example.com/x.png" } } }))).toThrow(/image data/));
});
