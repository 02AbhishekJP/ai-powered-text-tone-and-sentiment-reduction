import { describe, expect, it } from "vitest";
import { ECOMMERCE_SAMPLE_FEEDBACK } from "./sampleData";
import { countWords, validateTextBox } from "./wordCounter";
import { parseAnalysisSections } from "./analysisParser";

describe("wordCounter and sample dataset", () => {
  it("counts whitespace-separated non-empty tokens accurately", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   \n\t  ")).toBe(0);
    expect(countWords("  hello   world \n test  ")).toBe(3);
  });

  it("validates text boundaries at 0, 149, 150, 250, and 251 words", () => {
    expect(validateTextBox("").status).toBe("empty");
    expect(validateTextBox("   ").status).toBe("empty");

    const words149 = Array.from({ length: 149 }, () => "word").join(" ");
    const state149 = validateTextBox(words149);
    expect(state149.status).toBe("below_min");
    expect(state149.message).toBe("1 more word required");

    const words150 = Array.from({ length: 150 }, () => "word").join(" ");
    const state150 = validateTextBox(words150);
    expect(state150.status).toBe("valid");
    expect(state150.isValid).toBe(true);

    const words250 = Array.from({ length: 250 }, () => "word").join(" ");
    expect(validateTextBox(words250).isValid).toBe(true);

    const words251 = Array.from({ length: 251 }, () => "word").join(" ");
    const state251 = validateTextBox(words251);
    expect(state251.status).toBe("exceeded");
    expect(state251.message).toBe("Word limit exceeded by 1 word");
  });

  it("provides exactly 10 realistic sample texts each between 150 and 250 words", () => {
    expect(ECOMMERCE_SAMPLE_FEEDBACK).toHaveLength(10);
    for (const item of ECOMMERCE_SAMPLE_FEEDBACK) {
      const words = countWords(item.content);
      expect(words, `${item.topic} has ${words} words`).toBeGreaterThanOrEqual(150);
      expect(words, `${item.topic} has ${words} words`).toBeLessThanOrEqual(250);
    }
  });

  it("parses structured sections from a single combined analysis", () => {
    const sample =
      "Themes: Shipping delays and fragile packaging contrast with durable hardware.\nTone: Mixed yet constructive overall.\nTakeaways: Improve transit dividers and speed up refunds.";
    const parsed = parseAnalysisSections(sample);
    expect(parsed.isStructured).toBe(true);
    expect(parsed.themes).toContain("Shipping delays");
    expect(parsed.tone).toContain("Mixed yet constructive");
    expect(parsed.takeaways).toContain("Improve transit dividers");
  });
});
