import clsx from "clsx";
import { X } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

interface ToastItem {
  id: number;
  message: string;
  tone: "default" | "error" | "success";
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastItem["tone"]) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastItem["tone"] = "default") => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="fixed inset-x-4 bottom-4 sm:inset-x-auto sm:right-5 sm:bottom-5 z-50 flex flex-col gap-2 sm:max-w-sm pointer-events-none"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={clsx(
              "liquid-glass toast-enter pointer-events-auto rounded-xl pl-4 pr-2.5 py-2.5 text-[13px] font-medium shadow-lg border flex items-center justify-between gap-3",
              item.tone === "error"
                ? "text-[var(--band-low-fg)] border-[var(--band-low-border)]"
                : item.tone === "success"
                  ? "text-[var(--band-high-fg)] border-[var(--band-high-border)]"
                  : "text-[var(--ink-primary)]"
            )}
          >
            <span className="leading-[1.4]">{item.message}</span>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="h-6 w-6 rounded-lg inline-flex items-center justify-center text-[var(--ink-tertiary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors shrink-0 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
