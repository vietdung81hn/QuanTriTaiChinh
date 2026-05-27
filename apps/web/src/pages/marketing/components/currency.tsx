export type CurrencyMode = "vnd" | "oc";

export function fmtMoney(val: number): string {
  if (!val) return "0";
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    const v = abs / 1_000_000_000;
    return sign + v.toFixed(v >= 100 ? 1 : 2) + " tỷ";
  }
  if (abs >= 1_000_000) {
    const v = abs / 1_000_000;
    return sign + v.toFixed(v >= 100 ? 0 : 1) + " tr";
  }
  if (abs >= 1_000) return sign + (abs / 1_000).toFixed(0) + " N";
  return sign + abs.toFixed(0);
}

export function currencyLabel(mode: CurrencyMode): string {
  return mode === "oc" ? "Nguyên tệ" : "VND";
}

type ToggleProps = {
  value: CurrencyMode;
  onChange: (m: CurrencyMode) => void;
  disabled?: boolean;
};

export function CurrencyToggle({ value, onChange, disabled }: ToggleProps) {
  const base = "px-3 py-1.5 text-xs font-semibold rounded-md transition-colors";
  return (
    <div
      className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-1"
      title="Đơn vị tiền tệ áp dụng cho tất cả tab Marketing Analytics"
    >
      <button
        type="button"
        onClick={() => onChange("vnd")}
        disabled={disabled}
        style={value === "vnd"
          ? { background: "#2563eb", color: "#fff", height: "auto" }
          : { background: "transparent", color: "#64748b", height: "auto" }}
        className={base}
      >
        VND
      </button>
      <button
        type="button"
        onClick={() => onChange("oc")}
        disabled={disabled}
        style={value === "oc"
          ? { background: "#2563eb", color: "#fff", height: "auto" }
          : { background: "transparent", color: "#64748b", height: "auto" }}
        className={base}
      >
        Nguyên tệ
      </button>
    </div>
  );
}
