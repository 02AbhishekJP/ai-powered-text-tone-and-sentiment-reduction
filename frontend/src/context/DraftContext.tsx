import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import { ECOMMERCE_SAMPLE_FEEDBACK } from "../utils/sampleData";
import { REQUIRED_TEXT_COUNT } from "../utils/wordCounter";

function createEmptyTexts(): string[] {
  return Array.from({ length: REQUIRED_TEXT_COUNT }, () => "");
}

interface DraftContextValue {
  texts: string[];
  updateText: (index: number, value: string) => void;
  setAllTexts: (nextTexts: string[]) => void;
  clearAll: () => void;
  loadSampleData: () => void;
}

const DraftContext = createContext<DraftContextValue | undefined>(undefined);

export function DraftProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [texts, setTexts] = useState<string[]>(createEmptyTexts);

  // Reset in-memory draft whenever the signed-in user logs out or switches accounts
  useEffect(() => {
    if (!user) {
      setTexts(createEmptyTexts());
    }
  }, [user]);

  const updateText = useCallback((index: number, value: string) => {
    setTexts((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }, []);

  const setAllTexts = useCallback((nextTexts: string[]) => {
    setTexts(
      Array.from({ length: REQUIRED_TEXT_COUNT }, (_, idx) => nextTexts[idx] ?? "")
    );
  }, []);

  const clearAll = useCallback(() => {
    setTexts(createEmptyTexts());
  }, []);

  const loadSampleData = useCallback(() => {
    setTexts(ECOMMERCE_SAMPLE_FEEDBACK.map((item) => item.content));
  }, []);

  const value = useMemo(
    () => ({
      texts,
      updateText,
      setAllTexts,
      clearAll,
      loadSampleData,
    }),
    [texts, updateText, setAllTexts, clearAll, loadSampleData]
  );

  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraftTexts(): DraftContextValue {
  const context = useContext(DraftContext);
  if (!context) {
    throw new Error("useDraftTexts must be used within a DraftProvider");
  }
  return context;
}
