import { useRef } from "react";

import type { GridRowDef } from "../reportTypes";

type Props = {
  formula: string;
  rows: GridRowDef[];
  currentIndex: number;
  onChange: (formula: string) => void;
};

const INPUT_STYLE: React.CSSProperties = {
  width: "100%",
  minHeight: 58,
  padding: "6px 8px",
  fontSize: 12,
  border: "1px solid #cfd8e3",
  borderRadius: 4,
  fontFamily: "monospace",
  resize: "vertical",
};

const BUTTON_STYLE: React.CSSProperties = {
  height: 28,
  padding: "0 8px",
  border: "1px solid #d0dae4",
  borderRadius: 5,
  background: "#fff",
  color: "#344654",
  fontSize: 12,
  cursor: "pointer",
};

export function FormulaRowEditor({ formula, rows, currentIndex, onChange }: Props) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const cursorPos = useRef<number>(formula.length);
  const refRows = rows
    .map((row, index) => ({ row, index }))
    .filter(({ index, row }) => index !== currentIndex && row.kind !== "group");

  function insert(text: string) {
    const value = formula || "=";
    const pos = Math.min(cursorPos.current, value.length);
    const next = value.slice(0, pos) + text + value.slice(pos);
    onChange(next);
    const nextPos = pos + text.length;
    cursorPos.current = nextPos;
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextPos, nextPos);
    }, 0);
  }

  function handleFormulaChange(value: string) {
    onChange(value);
    cursorPos.current = value.length;
  }

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
      <textarea
        ref={inputRef}
        style={INPUT_STYLE}
        value={formula}
        onChange={(e) => handleFormulaChange(e.target.value)}
        onBlur={(e) => { cursorPos.current = e.target.selectionStart; }}
        onSelect={(e) => { cursorPos.current = (e.target as HTMLTextAreaElement).selectionStart; }}
        placeholder="vd: =A1+A2 (A = kỳ hiện tại, số = thứ tự dòng)"
      />

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {["+", "-", "*", "/", "(", ")", "SUM(", "ROUND("].map((op) => (
          <button key={op} type="button" style={BUTTON_STYLE} onClick={() => insert(` ${op} `)}>
            {op}
          </button>
        ))}
      </div>

      {refRows.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {refRows.map(({ row, index }) => {
            const ref = `A${index + 1}`;
            return (
              <button
                key={`${row.key}-${index}`}
                type="button"
                style={BUTTON_STYLE}
                onClick={() => insert(ref)}
                title={`Chèn ${ref}`}
              >
                {ref} · {row.label || row.key}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
