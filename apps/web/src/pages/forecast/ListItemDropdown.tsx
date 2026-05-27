import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ListItemInfo } from "../../types/forecast";

type Props = {
  value: string;
  items: ListItemInfo[];
  onChange: (id: string, name: string) => void;
};

const SEARCH_HEIGHT = 40;
const LIST_MAX = 220;
const VIEWPORT_MARGIN = 8;

export function ListItemDropdown({ value, items, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const [listMaxHeight, setListMaxHeight] = useState<number>(LIST_MAX);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = items.find((i) => i.list_item_id === value);
  const label = selected
    ? `${selected.list_item_code} – ${selected.list_item_name}`
    : "-- Chọn mã --";

  const filtered = search
    ? items.filter(
        (i) =>
          i.list_item_code.toLowerCase().includes(search.toLowerCase()) ||
          i.list_item_name.toLowerCase().includes(search.toLowerCase()),
      )
    : items;

  useEffect(() => { setHighlightedIndex(-1); }, [search]);

  useEffect(() => {
    if (highlightedIndex < 0 || !listRef.current) return;
    const options = listRef.current.querySelectorAll<HTMLElement>(".list-item-dropdown-option");
    options[highlightedIndex]?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex]);

  function openMenu() {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - rect.bottom - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - VIEWPORT_MARGIN;
    const desiredMenu = SEARCH_HEIGHT + LIST_MAX;
    const openUp = spaceBelow < desiredMenu && spaceAbove > spaceBelow;
    const available = openUp ? spaceAbove : spaceBelow;
    const listMax = Math.max(80, Math.min(LIST_MAX, available - SEARCH_HEIGHT));

    const style: React.CSSProperties = {
      position: "fixed",
      left: rect.left,
      width: Math.max(rect.width, 280),
      zIndex: 9999,
    };
    if (openUp) {
      style.bottom = viewportHeight - rect.top + 2;
    } else {
      style.top = rect.bottom + 2;
    }
    setMenuStyle(style);
    setListMaxHeight(listMax);
    setOpen(true);
  }

  function close() { setOpen(false); setSearch(""); setHighlightedIndex(-1); }

  function selectItem(item: ListItemInfo) {
    onChange(item.list_item_id, `${item.list_item_code} – ${item.list_item_name}`);
    close();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIndex >= 0 && filtered[highlightedIndex]) selectItem(filtered[highlightedIndex]);
    } else if (e.key === "Escape") {
      close();
    }
  }

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    }
    function handleScroll(e: Event) {
      if (menuRef.current?.contains(e.target as Node)) return;
      close();
    }
    document.addEventListener("mousedown", handleClick);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open]);

  const menu = open
    ? createPortal(
        <div ref={menuRef} className="list-item-dropdown-menu" style={menuStyle}>
          <input
            autoFocus
            type="text"
            placeholder="Tìm kiếm..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            className="list-item-dropdown-search"
          />
          <div ref={listRef} className="list-item-dropdown-list" style={{ maxHeight: listMaxHeight }}>
            {filtered.length === 0 ? (
              <div className="list-item-dropdown-empty">Không tìm thấy</div>
            ) : (
              filtered.map((item, idx) => (
                <button
                  key={item.list_item_id}
                  type="button"
                  className={[
                    "list-item-dropdown-option",
                    item.list_item_id === value ? "selected" : "",
                    idx === highlightedIndex ? "highlighted" : "",
                  ].filter(Boolean).join(" ")}
                  onClick={() => selectItem(item)}
                >
                  <span className="list-item-code">{item.list_item_code}</span>
                  <span className="list-item-name">{item.list_item_name}</span>
                </button>
              ))
            )}
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <div style={{ position: "relative", minWidth: 200 }}>
      <button
        ref={triggerRef}
        type="button"
        className="list-item-dropdown-trigger"
        onClick={() => (open ? close() : openMenu())}
        title={label}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {label}
        </span>
        <span style={{ marginLeft: 4, flexShrink: 0 }}>▾</span>
      </button>
      {menu}
    </div>
  );
}
