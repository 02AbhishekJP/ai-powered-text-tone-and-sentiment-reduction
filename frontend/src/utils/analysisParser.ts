export interface ParsedAnalysisSections {
  themes: string | null;
  tone: string | null;
  takeaways: string | null;
  isStructured: boolean;
}

/**
 * Parse Themes, Tone, and Takeaways from the single <=100-word combined analysis.
 * Does not generate additional text; strictly extracts segments already present.
 */
export function parseAnalysisSections(analysis: string): ParsedAnalysisSections {
  const normalized = analysis.replace(/\r\n/g, "\n").trim();

  const extractSection = (label: string, nextLabels: string[]): string | null => {
    const nextGroup = nextLabels.map((item) => `${item}\\s*:`).join("|");
    const pattern = new RegExp(
      `(?:^|\\n|\\s)${label}\\s*:\\s*([\\s\\S]*?)(?=(?:\\n|\\s)(?:${nextGroup})|$)`,
      "i"
    );
    const match = normalized.match(pattern);
    if (!match || !match[1]) {
      return null;
    }
    const cleaned = match[1].trim();
    return cleaned || null;
  };

  const themes = extractSection("Themes?", ["Tone", "Sentiment", "Takeaways?", "Key Takeaways?"]);
  const tone = extractSection("(?:Overall\\s+)?(?:Tone|Sentiment)", [
    "Takeaways?",
    "Key Takeaways?",
    "Themes?",
  ]);
  const takeaways = extractSection("(?:Key\\s+)?Takeaways?", [
    "Themes?",
    "Tone",
    "Sentiment",
  ]);

  return {
    themes,
    tone,
    takeaways,
    isStructured: Boolean(themes || tone || takeaways),
  };
}
