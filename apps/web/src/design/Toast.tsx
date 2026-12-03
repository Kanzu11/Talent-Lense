import clsx from "clsx";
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
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {items.map((item) => (
          <div
            key={item.id}
            className={clsx(
              "liquid-glass pointer-events-auto rounded-xl px-4 py-2.5 text-[13px] font-medium shadow-lg border",
              item.tone === "error"
                ? "text-[var(--band-low-fg)] border-[var(--band-low-border)]"
                : item.tone === "success"
                  ? "text-[var(--band-high-fg)] border-[var(--band-high-border)]"
                  : "text-[var(--ink-primary)]"
            )}
          >
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

