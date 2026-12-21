import { useEffect, useRef, useState, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import { RiArrowRightUpLine, RiCheckLine, RiCloseLine } from "react-icons/ri";
import { trackEvent } from "../../utils/clarity";

const FREE_CALL_URL = "https://koalendar.com/e/free-30-minute-strategy-call";
const STORAGE_KEY = "deezaina_free_call_modal_seen";
const SUPPRESSED_PATHS = ["/book-a-call", "/contact", "/privacy", "/terms"];
const ELIGIBLE_PREFIXES = ["/about", "/works", "/journal", "/blog"];

const DWELL_SCROLL_MS = 18000;
const EXIT_INTENT_MS = 12000;
const SCROLL_RATIO_THRESHOLD = 0.45;

function isEligiblePath(pathname) {
  if (!pathname) return false;
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (SUPPRESSED_PATHS.includes(normalized)) return false;
  if (normalized === "/") return true;
  return ELIGIBLE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}

function hasSeenModal() {
  if (typeof window === "undefined") return true;
  try {
    return Boolean(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

function markModalSeen() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(STORAGE_KEY, "1");
  } catch {
    /* storage restricted */
  }
}

const HIGHLIGHTS = [
  "30-minute focused call with a senior strategist",
  "Candid guidance on goals, scope, and starting point",
  "Zero obligation or sales pressure",
];

const FreeCallModal = () => {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const mountedAtRef = useRef(0);
  const openedRef = useRef(false);

  const openModal = useCallback(() => {
    if (openedRef.current || hasSeenModal()) return;
    openedRef.current = true;
    markModalSeen();
    setIsOpen(true);
    trackEvent("free_call_modal_shown");
  }, []);

  const handleDismiss = useCallback(() => {
    setIsOpen(false);
    trackEvent("free_call_modal_dismissed");
  }, []);

  const isVisible = isOpen && isEligiblePath(location.pathname);

  // Attach scroll + dwell + desktop exit-intent listeners on eligible pages
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isEligiblePath(location.pathname) || hasSeenModal() || openedRef.current) {
      return;
    }

    if (!mountedAtRef.current) {
      mountedAtRef.current = Date.now();
    }

    const checkScrollAndDwell = () => {
      if (openedRef.current || hasSeenModal()) return;
      const elapsed = Date.now() - mountedAtRef.current;
      if (elapsed < DWELL_SCROLL_MS) return;

      const docHeight = document.documentElement.scrollHeight;
      if (docHeight <= 0) return;
      const scrollBottom = window.scrollY + window.innerHeight;
      if (scrollBottom >= docHeight * SCROLL_RATIO_THRESHOLD) {
        openModal();
      }
    };

    const handleMouseOut = (e) => {
      if (openedRef.current || hasSeenModal()) return;
      const elapsed = Date.now() - mountedAtRef.current;
      if (elapsed < EXIT_INTENT_MS) return;
      if (e.relatedTarget == null && e.clientY <= 4) {
        openModal();
      }
    };

    const remainingMs = Math.max(0, DWELL_SCROLL_MS - (Date.now() - mountedAtRef.current));
    const timer = window.setTimeout(checkScrollAndDwell, remainingMs);

    window.addEventListener("scroll", checkScrollAndDwell, { passive: true });
    document.addEventListener("mouseout", handleMouseOut);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", checkScrollAndDwell);
      document.removeEventListener("mouseout", handleMouseOut);
    };
  }, [location.pathname, openModal]);

  // Escape key dismissal while modal is open
  useEffect(() => {
    if (!isVisible || typeof window === "undefined") return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        handleDismiss();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isVisible, handleDismiss]);

  if (!isVisible) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-ink/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-4 sm:p-6"
      onClick={handleDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="free-call-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-paper text-ink border-2 border-ink shadow-2xl relative overflow-hidden"
      >
        <div className="h-1.5 w-full bg-signal-red" aria-hidden="true" />

        <div className="p-6 sm:p-8 space-y-5">
          {/* Header strip */}
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-line">
            <span className="label text-slate text-[10px] sm:text-[11px] font-bold tracking-[0.14em]">
              § FREE 30-MIN STRATEGY CALL
            </span>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close modal"
              className="w-8 h-8 inline-flex items-center justify-center border border-line bg-white hover:bg-ink hover:text-paper hover:border-ink text-ink transition-colors cursor-pointer"
            >
              <RiCloseLine className="w-4 h-4" />
            </button>
          </div>

          {/* Copy */}
          <div className="space-y-3">
            <h2
              id="free-call-modal-title"
              className="font-display font-extrabold text-[clamp(24px,4vw,34px)] leading-[0.98] tracking-tight uppercase m-0 text-ink"
            >
              NOT SURE WHERE TO START?{" "}
              <span className="text-deep-red block mt-1">
                LET&apos;S TALK IT THROUGH.
              </span>
            </h2>
            <p className="text-slate text-sm leading-relaxed m-0">
              Skip the guesswork. Book a free 30-minute strategy call and get a
              clear, honest recommendation on whether you need strategy,
              identity, web, or ongoing creative support.
            </p>
          </div>

          {/* Highlights */}
          <ul className="space-y-2 list-none p-0 m-0 pt-1">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-ink">
                <RiCheckLine className="w-4 h-4 text-signal-red shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {/* Actions */}
          <div className="pt-4 border-t border-line space-y-3">
            <a
              href={FREE_CALL_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackEvent("free_call_modal_cta_clicked");
                setIsOpen(false);
              }}
              className="w-full inline-flex items-center justify-between gap-4 px-6 py-3.5 bg-ink text-paper font-display text-xs font-extrabold uppercase tracking-wider hover:bg-signal-red hover:text-ink transition-all duration-200 no-underline cursor-pointer"
            >
              <span>Book Free 30-Min Call</span>
              <RiArrowRightUpLine className="w-4 h-4 shrink-0" />
            </a>

            <div className="flex items-center justify-between gap-4 text-[11px] font-bold uppercase tracking-[0.1em]">
              <Link
                to="/book-a-call"
                onClick={() => setIsOpen(false)}
                className="text-ink hover:text-signal-red no-underline transition-colors"
              >
                Compare call formats →
              </Link>
              <button
                type="button"
                onClick={handleDismiss}
                className="text-slate hover:text-ink bg-transparent border-none p-0 cursor-pointer uppercase tracking-[0.1em] font-bold text-[11px] transition-colors"
              >
                Maybe later
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FreeCallModal;
