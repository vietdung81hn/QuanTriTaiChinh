import { useEffect, useMemo, useState } from "react";
import { Database, X } from "lucide-react";
import type { AppPortfolio, InventoryCategory, InventoryItemOption } from "../../../types/marketing";
import { createApp, fetchInventoryCategories, fetchInventoryItems } from "../api";

type Category = AppPortfolio["category"];

const CATEGORY_OPTIONS: { value: Category; label: string }[] = [
  { value: "iap_pure", label: "IAP Pure" },
  { value: "hybrid", label: "Hybrid" },
  { value: "old", label: "Old" },
  { value: "new", label: "New" },
  { value: "discontinued", label: "Bỏ" },
];

type Props = {
  existingApps: AppPortfolio[];
  tenantId?: string;
  onClose: () => void;
  onSaved: (result: { created: number; updated: number; failed: number }) => void;
};

export function SyncFromAccountingDialog({ existingApps, tenantId, onClose, onSaved }: Props) {
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [items, setItems] = useState<InventoryItemOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(new Set());
  const [defaultCategory, setDefaultCategory] = useState<Category>("iap_pure");
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Map existing apps by inventory_item_code và code → để biết app nào đã có và bỏ qua / update
  const existingByInventory = useMemo(() => {
    const m = new Map<string, AppPortfolio>();
    for (const a of existingApps) {
      if (a.inventory_item_code) m.set(a.inventory_item_code, a);
    }
    return m;
  }, [existingApps]);
  const existingCodes = useMemo(() => new Set(existingApps.map((a) => a.code)), [existingApps]);

  useEffect(() => {
    fetchInventoryCategories(tenantId)
      .then((cats) => {
        setCategories(cats);
        // Default: chọn nhóm "App" nếu có
        const appCat = cats.find((c) => c.code.toUpperCase() === "APP");
        if (appCat) setSelectedCategoryId(appCat.id);
      })
      .catch(() => setCategories([]));
  }, [tenantId]);

  useEffect(() => {
    if (!selectedCategoryId) {
      setItems([]);
      return;
    }
    setLoading(true);
    fetchInventoryItems(selectedCategoryId, tenantId)
      .then((list) => {
        setItems(list);
        // Mặc định tick tất cả items CHƯA có app tương ứng
        const preselect = new Set(list.filter((it) => !existingByInventory.has(it.code)).map((it) => it.code));
        setSelectedCodes(preselect);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [selectedCategoryId, tenantId, existingByInventory]);

  function toggle(code: string) {
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  function toggleAll() {
    if (selectedCodes.size === items.length) {
      setSelectedCodes(new Set());
    } else {
      setSelectedCodes(new Set(items.map((it) => it.code)));
    }
  }

  async function handleSubmit() {
    if (selectedCodes.size === 0) {
      setErr("Hãy chọn ít nhất 1 vật tư.");
      return;
    }
    setSaving(true);
    setErr(null);
    setProgress({ done: 0, total: selectedCodes.size });

    let created = 0;
    let updated = 0;
    let failed = 0;
    const codes = items.filter((it) => selectedCodes.has(it.code));

    for (const item of codes) {
      const existingApp = existingByInventory.get(item.code);
      try {
        if (existingApp) {
          // App đã tồn tại với mã vật tư này — bỏ qua (không re-update để tránh đè category)
          // Nếu muốn force update có thể đổi logic ở đây
          updated += 0; // no-op, tính như skipped
        } else {
          // Code mới: kiểm tra xem có app khác đã dùng code này chưa
          let appCode = item.code;
          if (existingCodes.has(appCode)) {
            // Conflict mã app — append suffix để tránh trùng
            appCode = `${item.code}_${Date.now().toString().slice(-4)}`;
          }
          await createApp(
            {
              code: appCode,
              name: item.name || item.code,
              category: defaultCategory,
              monetization_model: "iap",
              inventory_item_code: item.code,
            },
            tenantId,
          );
          created += 1;
        }
      } catch {
        failed += 1;
      }
      setProgress((p) => (p ? { ...p, done: p.done + 1 } : null));
    }

    setSaving(false);
    onSaved({ created, updated, failed });
  }

  const allSelected = items.length > 0 && selectedCodes.size === items.length;
  const noneSelected = selectedCodes.size === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-gray-100 flex items-baseline justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
              <Database size={18} /> Đồng bộ App từ Kế toán
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              Lấy danh sách vật tư từ SQL Server kế toán, chọn các mã muốn tạo thành app marketing.
              Mã đã có app sẽ tự đánh dấu và bỏ qua.
            </p>
          </div>
          <button onClick={onClose} style={{ background: "transparent", color: "#6b7280", height: "auto" }}>
            <X size={16} />
          </button>
        </div>

        <div className="px-6 py-4 border-b border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
            Nhóm vật tư
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full h-9 rounded-lg border border-gray-300 px-3 text-sm"
            >
              <option value="">— Chọn nhóm —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
            Loại app mặc định (cho các app mới tạo)
            <select
              value={defaultCategory}
              onChange={(e) => setDefaultCategory(e.target.value as Category)}
              className="w-full h-9 rounded-lg border border-gray-300 px-3 text-sm"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-3">
          {loading && <div className="text-sm text-gray-400 py-4">Đang tải danh sách vật tư...</div>}
          {!loading && items.length === 0 && selectedCategoryId && (
            <div className="text-sm text-gray-400 py-4">Nhóm này không có vật tư nào.</div>
          )}
          {items.length > 0 && (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left w-10">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} className="rounded" />
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase">Mã</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase">Tên vật tư</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500 uppercase">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((it) => {
                  const existing = existingByInventory.get(it.code);
                  return (
                    <tr key={it.id} className={existing ? "bg-gray-50/50 text-gray-400" : "hover:bg-gray-50"}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={selectedCodes.has(it.code)}
                          onChange={() => toggle(it.code)}
                          disabled={!!existing}
                          className="rounded"
                        />
                      </td>
                      <td className="px-3 py-2 font-semibold">{it.code}</td>
                      <td className="px-3 py-2">{it.name || "—"}</td>
                      <td className="px-3 py-2 text-xs">
                        {existing ? (
                          <span className="text-amber-700">✓ Đã có app: <strong>{existing.code}</strong></span>
                        ) : (
                          <span className="text-emerald-700">+ Sẽ tạo mới</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100">
          {err && <div className="mb-2 text-sm text-red-700">{err}</div>}
          {progress && (
            <div className="mb-3 text-xs text-blue-700">
              Đang tạo: {progress.done} / {progress.total}...
            </div>
          )}
          <div className="flex justify-between items-center">
            <span className="text-xs text-gray-500">
              Đã chọn: <strong>{selectedCodes.size}</strong> / {items.length} vật tư
            </span>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                style={{ background: "#fff", color: "#374151", border: "1px solid #d1d5db", height: "auto" }}
                className="px-4 py-2 text-sm font-medium rounded-lg"
              >
                Hủy
              </button>
              <button
                onClick={handleSubmit}
                disabled={saving || noneSelected}
                style={{
                  background: saving || noneSelected ? "#9ca3af" : "#2563eb",
                  color: "#fff",
                  height: "auto",
                }}
                className="px-4 py-2 text-sm font-semibold rounded-lg flex items-center gap-1.5"
              >
                <Database size={13} />
                {saving ? `Đang tạo ${progress?.done ?? 0}/${progress?.total ?? 0}...` : `Tạo ${selectedCodes.size} App`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

