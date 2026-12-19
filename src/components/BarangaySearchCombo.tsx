import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export type BarangayComboOption = {
  slug: string;
  name: string;
  classification: string;
  averageRating?: number | null;
  reviewCount?: number;
};

type BarangaySearchComboProps = {
  value: string;
  options: BarangayComboOption[];
  onChange: (slug: string) => void;
  label?: string;
  hint?: string;
  placeholder?: string;
  className?: string;
};

/**
 * Searchbar + Dropdown combobox for choosing any of Malaybalay's 46 barangays.
 * Displays an explicit indicator on how to search, filters live as you type,
 * and opens a crisp keyboard-navigable dropdown list cleanly below the bar.
 */
export function BarangaySearchCombo({
  value,
  options,
  onChange,
  label = "Find your barangay",
  hint = "Type a barangay name (e.g. Casisang, Brgy 1, Sumpong) or click to browse all 46",
  placeholder = "Search your barangay (e.g. Casisang, Sumpong, Brgy 1)...",
  className = "",
}: BarangaySearchComboProps) {
  const autoId = useId();
  const baseId = `brgy-combo-${autoId.replace(/:/g, "")}`;
  const listboxId = `${baseId}-listbox`;
  const hintId = `${baseId}-hint`;

  const selected = useMemo(
    () => (value ? options.find((opt) => opt.slug === value) ?? null : null),
    [options, value],
  );

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.name.toLowerCase().includes(q) ||
        opt.slug.toLowerCase().includes(q) ||
        opt.classification.toLowerCase().includes(q) ||
        `barangay ${opt.name}`.toLowerCase().includes(q) ||
        (q.startsWith("brgy") &&
          opt.name.toLowerCase().includes(q.replace(/^brgy\.?\s*/, ""))),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setIsTyping(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handlePointer);
    return () => document.removeEventListener("mousedown", handlePointer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(`${baseId}-opt-${activeIndex}`);
    el?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex, baseId, open]);

  const choose = (opt: BarangayComboOption) => {
    onChange(opt.slug);
    setQuery("");
    setIsTyping(false);
    setOpen(false);
  };

  const openList = () => {
    const currentIdx = Math.max(
      0,
      options.findIndex((opt) => opt.slug === value),
    );
    setActiveIndex(currentIdx);
    setOpen(true);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      openList();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setIsTyping(false);
      setQuery("");
      inputRef.current?.blur();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((idx) => (filtered.length === 0 ? 0 : (idx + 1) % filtered.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((idx) =>
        filtered.length === 0 ? 0 : (idx - 1 + filtered.length) % filtered.length,
      );
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      const match = filtered[activeIndex] ?? filtered[0];
      if (match) choose(match);
    }
  };

  const inputValue = isTyping ? query : selected ? `Barangay ${selected.name}` : "";

  return (
    <div
      ref={rootRef}
      className={`eval-brgy-combo${open ? " is-open" : ""} ${className}`.trim()}
    >
      <div className="eval-brgy-combo-label-row">
        <label htmlFor={baseId} className="eval-brgy-combo-label">
          {label}
        </label>
        <span id={hintId} className="eval-brgy-combo-hint">
          {hint}
        </span>
      </div>

      <div className="eval-brgy-combo-control">
        <Search size={17} aria-hidden="true" className="eval-brgy-combo-icon" />
        <input
          ref={inputRef}
          id={baseId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-describedby={hintId}
          aria-label={label}
          value={inputValue}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => {
            setIsTyping(true);
            setQuery("");
            openList();
          }}
          onChange={(e) => {
            setIsTyping(true);
            setQuery(e.target.value);
            setActiveIndex(0);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />

        {isTyping && query ? (
          <button
            type="button"
            className="eval-brgy-combo-clear"
            aria-label="Clear barangay search"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery("");
              setActiveIndex(0);
              inputRef.current?.focus();
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        ) : null}

        <button
          type="button"
          className="eval-brgy-combo-toggle"
          aria-label={open ? "Close barangay list" : "Browse all 46 barangays"}
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (open) {
              setOpen(false);
              setIsTyping(false);
              setQuery("");
            } else {
              setIsTyping(true);
              setQuery("");
              openList();
              inputRef.current?.focus();
            }
          }}
        >
          <ChevronDown size={17} aria-hidden="true" className="eval-dropdown-chevron" />
        </button>
      </div>

      {open ? (
        <div className="eval-dropdown-menu eval-brgy-combo-menu" role="presentation">
          <div className="eval-brgy-combo-count">
            {query.trim()
              ? `${filtered.length} matching ${filtered.length === 1 ? "barangay" : "barangays"}`
              : `Showing all ${options.length} Malaybalay barangays`}
          </div>
          <ul
            id={listboxId}
            role="listbox"
            aria-label={label}
            className="eval-dropdown-list"
          >
            {filtered.length === 0 ? (
              <li className="eval-dropdown-empty">
                No barangay matched “{query}”. Try Casisang, Sumpong, or Barangay 1.
              </li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.slug === value;
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={opt.slug}
                    id={`${baseId}-opt-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    className={`eval-dropdown-option${isSelected ? " is-selected" : ""}${isActive ? " is-active" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(opt);
                    }}
                  >
                    <span className="eval-dropdown-option-text">
                      <span>Barangay {opt.name}</span>
                      <span className="eval-dropdown-option-meta">{opt.classification}</span>
                    </span>
                    <span className="eval-brgy-combo-right">
                      {opt.reviewCount && opt.reviewCount > 0 && opt.averageRating !== null && opt.averageRating !== undefined ? (
                        <span className="eval-brgy-combo-rating">
                          {opt.averageRating.toFixed(1)}
                          <svg
                            width={13}
                            height={13}
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className="eval-clean-star is-filled"
                          >
                            <path d="M12 2.4c.42 0 .8.24.98.62l2.46 5.02 5.54.8c.42.06.77.36.9.76.13.4.02.84-.28 1.14l-4.01 3.91.95 5.52c.07.42-.1.84-.44 1.09-.35.25-.8.28-1.18.08L12 18.74l-4.92 2.6c-.38.2-.83.17-1.18-.08-.34-.25-.51-.67-.44-1.09l.95-5.52-4.01-3.91a1.09 1.09 0 0 1-.28-1.14c.13-.4.48-.7.9-.76l5.54-.8 2.46-5.02c.18-.38.56-.62.98-.62Z" />
                          </svg>
                        </span>
                      ) : null}
                      <span className="eval-dropdown-check" aria-hidden="true">
                        {isSelected ? <Check size={15} /> : null}
                      </span>
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
