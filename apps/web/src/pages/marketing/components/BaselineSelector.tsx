import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import type { MarketingScenario } from "../../../types/marketing";
import { fetchScenarios } from "../api";

type Props = {
  year: number;
  tenantId?: string;
  value: string;   // "" = không so sánh
  onChange: (baselineId: string, baseline: MarketingScenario | null) => void;
  refreshKey?: number;
  onOpenSnapshot?: () => void;  // mở dialog chốt baseline mới
};

export function BaselineSelector({ year, tenantId, value, onChange, refreshKey = 0, onOpenSnapshot }: Props) {
  const [baselines, setBaselines] = useState<MarketingScenario[]>([]);

  useEffect(() => {
    fetchScenarios(tenantId, { is_baseline: true, year })
      .then(setBaselines)
      .catch(() => setBaselines([]));
  }, [tenantId, year, refreshKey]);

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = e.target.value;
    const sc = baselines.find((b) => b.id === id) ?? null;
    onChange(id, sc);
  }

  return (
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
        So với baseline:
        <select
          value={value}
          onChange={handleChange}
          className="h-8 px-2 text-xs border border-gray-300 rounded min-w-[180px]"
        >
          <option value="">— Không so sánh —</option>
          {baselines.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
              {b.baseline_locked_at ? ` (${b.baseline_locked_at.slice(0, 10)})` : ""}
            </option>
          ))}
        </select>
      </label>
      {onOpenSnapshot && (
        <button
          type="button"
          onClick={onOpenSnapshot}
          title={`Chốt Baseline mới cho năm ${year}`}
          style={{ background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", height: "auto" }}
          className="flex items-center gap-1 text-xs font-semibold px-2 py-1.5 rounded-lg hover:bg-blue-50"
        >
          <Camera size={12} /> Chốt mới
        </button>
      )}
    </div>
  );
}
