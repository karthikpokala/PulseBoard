import { X } from 'lucide-react';

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="banner banner-error" role="alert">
      <span>{message}</span>
      {onDismiss ? (
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={onDismiss}
          aria-label="Dismiss error"
          style={{ padding: 2, color: 'inherit' }}
        >
          <X size={15} />
        </button>
      ) : null}
    </div>
  );
}
