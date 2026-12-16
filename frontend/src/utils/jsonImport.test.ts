import { describe, expect, it } from "vitest";
import { parseCommentsJson } from "./jsonImport";
import { ECOMMERCE_SAMPLE_FEEDBACK } from "./sampleData";

describe("jsonImport", () => {
  it("parses { comments: [{ comment }] } JSON cleanly", () => {
    const json = JSON.stringify({
      comments: ECOMMERCE_SAMPLE_FEEDBACK.map((item, idx) => ({
        id: idx + 1,
        comment: item.content,
      })),
    });
    const parsed = parseCommentsJson(json);
    expect(parsed.texts).toHaveLength(10);
    expect(parsed.importedCount).toBe(10);
    expect(parsed.notice).toBeNull();
    expect(parsed.texts[0].trim().split(/\s+/).length).toBeGreaterThanOrEqual(150);
  });

  it("supports top-level string arrays and { texts: [...] }", () => {
    const arr = Array.from({ length: 10 }, (_, i) => `Comment ${i + 1}`);
    expect(parseCommentsJson(JSON.stringify(arr)).texts).toEqual(arr);
    expect(parseCommentsJson(JSON.stringify({ texts: arr })).texts).toEqual(arr);
  });

  it("supports fewer or more than 10 entries with a clear notice", () => {
    const fewer = parseCommentsJson(JSON.stringify({ reviews: [{ text: "One" }, { text: "Two" }] }));
    expect(fewer.texts).toHaveLength(10);
    expect(fewer.texts[0]).toBe("One");
    expect(fewer.texts[2]).toBe("");
    expect(fewer.notice).toContain("Imported 2 of 10");

    const more = parseCommentsJson(
      JSON.stringify(Array.from({ length: 12 }, (_, i) => `Entry ${i + 1}`))
    );
    expect(more.texts).toHaveLength(10);
    expect(more.texts[9]).toBe("Entry 10");
    expect(more.notice).toContain("imported the first 10");
  });

  it("rejects invalid JSON or unsupported shapes", () => {
    expect(() => parseCommentsJson("{bad json")).toThrow(/invalid json/i);
    expect(() => parseCommentsJson("{}")).toThrow(/unsupported json structure/i);
    expect(() => parseCommentsJson("[]")).toThrow(/empty list/i);
    expect(() => parseCommentsJson(JSON.stringify([{ foo: 123 }]))).toThrow(/item #1/i);
  });
});
