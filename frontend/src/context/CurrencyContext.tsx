// Global currency display: USD figures from the engine, rendered in USD or INR
// (Indian lakh/crore grouping) at a user-editable rate. Default ₹92.2/USD (RBI, 15 Dec 2026).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

type Currency = "USD" | "INR";

interface CurrencyCtx {
  currency: Currency;
  rate: number;
  setCurrency: (c: Currency) => void;
  setRate: (r: number) => void;
  fmt: (usd: number) => string;
  fmtCompact: (usd: number) => string;
}

const Ctx = createContext<CurrencyCtx | null>(null);
const DEFAULT_RATE = 92.2;

function readStored(): { currency: Currency; rate: number } {
  try {
    const raw = localStorage.getItem("degreeos.currency");
    if (raw) {
      const parsed = JSON.parse(raw) as { currency: Currency; rate: number };
      if ((parsed.currency === "USD" || parsed.currency === "INR") && parsed.rate > 0) return parsed;
    }
  } catch {
    /* ignore */
  }
  return { currency: "INR", rate: DEFAULT_RATE };
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(readStored);

  useEffect(() => {
    localStorage.setItem("degreeos.currency", JSON.stringify(state));
  }, [state]);

  const setCurrency = useCallback((currency: Currency) => setState((s) => ({ ...s, currency })), []);
  const setRate = useCallback(
    (rate: number) => setState((s) => ({ ...s, rate: rate > 0 ? rate : s.rate })),
    [],
  );

  const fmt = useCallback(
    (usd: number) => {
      if (!Number.isFinite(usd)) return "—";
      if (state.currency === "USD") {
        return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(usd);
      }
      const inr = usd * state.rate;
      return `${inr < 0 ? "-" : ""}₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.abs(inr))}`;
    },
    [state.currency, state.rate],
  );

  const fmtCompact = useCallback(
    (usd: number) => {
      if (!Number.isFinite(usd)) return "—";
      if (state.currency === "USD") return fmt(usd);
      const inr = usd * state.rate;
      const sign = inr < 0 ? "-" : "";
      if (Math.abs(inr) >= 1e7) return `${sign}₹${(Math.abs(inr) / 1e7).toFixed(2)} Cr`;
      if (Math.abs(inr) >= 1e5) return `${sign}₹${(Math.abs(inr) / 1e5).toFixed(1)} L`;
      return `${inr < 0 ? "-" : ""}₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.abs(inr))}`;
    },
    [fmt, state.currency, state.rate],
  );

  const value = useMemo(
    () => ({ currency: state.currency, rate: state.rate, setCurrency, setRate, fmt, fmtCompact }),
    [state.currency, state.rate, setCurrency, setRate, fmt, fmtCompact],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCurrency(): CurrencyCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCurrency must be used inside CurrencyProvider");
  return ctx;
}
