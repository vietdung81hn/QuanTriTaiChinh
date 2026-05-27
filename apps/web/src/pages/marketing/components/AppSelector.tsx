import { useMemo } from "react";
import type { AppPortfolio } from "../../../types/marketing";

const CATEGORY_LABEL: Record<string, string> = {
  iap_pure: "IAP",
  hybrid: "Hybrid",
  old: "Old",
  new: "New",
  discontinued: "Bỏ",
};

type Props = {
  apps: AppPortfolio[];
  value: string;
  onChange: (id: string) => void;
};

export function AppSelector({ apps, value, onChange }: Props) {
  // Discontinued apps drop to the bottom of the list.
  const { active, discontinued } = useMemo(() => {
    const a: AppPortfolio[] = [];
    const d: AppPortfolio[] = [];
    for (const app of apps) {
      if (app.category === "discontinued") d.push(app);
      else a.push(app);
    }
    return { active: a, discontinued: d };
  }, [apps]);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 min-w-[200px]"
    >
      {active.length > 0 && (
        <optgroup label="Đang hoạt động">
          {active.map((a) => (
            <option key={a.id} value={a.id}>
              {a.code} — {CATEGORY_LABEL[a.category] ?? a.category}
            </option>
          ))}
        </optgroup>
      )}
      {discontinued.length > 0 && (
        <optgroup label="Đã ngừng (Bỏ)">
          {discontinued.map((a) => (
            <option key={a.id} value={a.id} style={{ color: "#94a3b8" }}>
              {a.code} — Bỏ
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}
