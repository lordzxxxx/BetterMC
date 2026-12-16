import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export type EvalDropdownOption = {
  value: string;
  label: string;
  meta?: string;
};

type EvalDropdownProps = {
  value: string;
  options: EvalDropdownOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  labelledBy?: string;
  id?: string;
  className?: string;
  align?: "left" | "right";
  searchable?: boolean;
  searchPlaceholder?: string;
};

/**
 * Custom accessible Liquid Glass dropdown replacing native OS <select> menus.
 * Opens cleanly below the trigger with keyboard navigation, click-outside close,
 * optional inline search for long lists (e.g. 46 barangays), and WCAG 2.2 AA focus rings.
 */
export function EvalDropdown({
  value,
  options,
  onChange,
  ariaLabel,
  labelledBy,
  id,
  className = "",
  align = "left",
  searchable,
  searchPlaceholder = "Filter options...",
}: EvalDropdownProps) {
  const autoId = useId();
  const baseId = id ?? `eval-dd-${autoId.replace(/:/g, "")}`;
  const listboxId = `${baseId}-listbox`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const enableSearch = searchable ?? options.length > 8;
  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? options[0],
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.meta ? opt.meta.toLowerCase().includes(q) : false),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open && enableSearch) {
      searchRef.current?.focus();
    }
  }, [open, enableSearch]);

  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(`${baseId}-opt-${activeIndex}`);
    el?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex, baseId, open]);

  const openMenu = () => {
    setQuery("");
    const currentIdx = Math.max(
      0,
      options.findIndex((opt) => opt.value === value),
    );
    setActiveIndex(currentIdx);
    setOpen(true);
  };

  const selectOption = (opt: EvalDropdownOption) => {
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: ReactKeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((idx) => (filtered.length === 0 ? 0 : (idx + 1) % filtered.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((idx) =>
        filtered.length === 0 ? 0 : (idx - 1 + filtered.length) % filtered.length,
      );
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(0, filtered.length - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = filtered[activeIndex];
      if (target) selectOption(target);
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div
      ref={rootRef}
      className={`eval-dropdown${open ? " is-open" : ""}${align === "right" ? " is-align-right" : ""} ${className}`.trim()}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={triggerRef}
        id={baseId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={labelledBy ? undefined : ariaLabel}
        aria-labelledby={labelledBy}
        className="eval-dropdown-trigger"
        onClick={() => (open ? setOpen(false) : openMenu())}
      >
        <span className="eval-dropdown-value">{selected?.label ?? "Select"}</span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="eval-dropdown-chevron"
        />
      </button>

      {open ? (
        <div className="eval-dropdown-menu" role="presentation">
          {enableSearch ? (
            <div className="eval-dropdown-search">
              <Search size={14} aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
              />
            </div>
          ) : null}

          <ul
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="eval-dropdown-list"
          >
            {filtered.length === 0 ? (
              <li className="eval-dropdown-empty">No matching options</li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={opt.value}
                    id={`${baseId}-opt-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    className={`eval-dropdown-option${isSelected ? " is-selected" : ""}${isActive ? " is-active" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectOption(opt);
                    }}
                  >
                    <span className="eval-dropdown-option-text">
                      <span>{opt.label}</span>
                      {opt.meta ? (
                        <span className="eval-dropdown-option-meta">{opt.meta}</span>
                      ) : null}
                    </span>
                    <span className="eval-dropdown-check" aria-hidden="true">
                      {isSelected ? <Check size={15} /> : null}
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
