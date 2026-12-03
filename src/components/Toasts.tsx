import { IconAlert, IconCheck, IconInfo, IconX } from "./Icons";

export interface ToastItem {
  id: string;
  tone: "success" | "error" | "info";
  title: string;
  message?: string;
}

export function Toasts({
  items,
  onDismiss,
}: {
  items: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className={`toast toast-${item.tone}`}>
          <span className="toast-icon">
            {item.tone === "success" ? (
              <IconCheck size={18} />
            ) : item.tone === "error" ? (
              <IconAlert size={18} />
            ) : (
              <IconInfo size={18} />
            )}
          </span>
          <div className="toast-copy">
            <strong>{item.title}</strong>
            {item.message ? <span>{item.message}</span> : null}
          </div>
          <button
            type="button"
            className="icon-btn subtle"
            onClick={() => onDismiss(item.id)}
            aria-label="بستن"
          >
            <IconX size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
