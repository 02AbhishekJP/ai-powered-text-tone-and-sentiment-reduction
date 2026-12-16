import { ECOMMERCE_SAMPLE_FEEDBACK } from "./sampleData";
import { REQUIRED_TEXT_COUNT } from "./wordCounter";

export const MAX_JSON_FILE_BYTES = 256 * 1024; // 256 KB

const ARRAY_KEYS = ["texts", "comments", "reviews", "feedback", "items", "data"] as const;
const TEXT_ITEM_KEYS = [
  "content",
  "text",
  "comment",
  "body",
  "review",
  "feedback",
  "message",
  "description",
] as const;

export interface JsonImportResult {
  texts: string[];
  importedCount: number;
  sourceCount: number;
  notice: string | null;
}

function extractEntryText(entry: unknown, index: number): string {
  if (typeof entry === "string") {
    return entry;
  }
  if (entry && typeof entry === "object" && !Array.isArray(entry)) {
    const record = entry as Record<string, unknown>;
    for (const key of TEXT_ITEM_KEYS) {
      if (typeof record[key] === "string") {
        return record[key] as string;
      }
    }
  }
  throw new Error(
    `Item #${index + 1} must be a string or an object containing a "text", "comment", or "content" string field.`
  );
}

function findRawArray(parsed: unknown): unknown[] {
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (parsed && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    for (const key of ARRAY_KEYS) {
      if (Array.isArray(record[key])) {
        return record[key] as unknown[];
      }
    }
  }
  throw new Error(
    'Unsupported JSON structure. Provide an array of strings/objects or an object with a "comments" or "texts" array.'
  );
}

/**
 * Parse an uploaded JSON comment file into an array of 10 text box values.
 */
export function parseCommentsJson(rawJson: string): JsonImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid JSON syntax. Please check the file and try again.");
  }

  const rawItems = findRawArray(parsed);
  if (rawItems.length === 0) {
    throw new Error("The JSON file contains an empty list. Include up to 10 text comments.");
  }

  const sourceCount = rawItems.length;
  const sliced = rawItems.slice(0, REQUIRED_TEXT_COUNT);
  const extracted = sliced.map((item, idx) => extractEntryText(item, idx));

  const padded = Array.from({ length: REQUIRED_TEXT_COUNT }, (_, idx) => extracted[idx] ?? "");

  let notice: string | null = null;
  if (sourceCount < REQUIRED_TEXT_COUNT) {
    notice = `Imported ${sourceCount} of ${REQUIRED_TEXT_COUNT} texts. Complete the remaining ${
      REQUIRED_TEXT_COUNT - sourceCount
    } field(s) (150–250 words each).`;
  } else if (sourceCount > REQUIRED_TEXT_COUNT) {
    notice = `JSON file had ${sourceCount} entries; imported the first ${REQUIRED_TEXT_COUNT} texts.`;
  }

  return {
    texts: padded,
    importedCount: sliced.length,
    sourceCount,
    notice,
  };
}

/**
 * Build a downloadable sample JSON payload matching the supported format.
 */
export function buildSampleCommentsJson(): string {
  return JSON.stringify(
    {
      comments: ECOMMERCE_SAMPLE_FEEDBACK.map((item, index) => ({
        id: index + 1,
        topic: item.topic,
        comment: item.content,
      })),
    },
    null,
    2
  );
}
