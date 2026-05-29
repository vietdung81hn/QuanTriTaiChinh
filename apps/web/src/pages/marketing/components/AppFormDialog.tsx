import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ApiError } from "../../../lib/api";
import type { AppPortfolio, InventoryCategory, InventoryItemOption } from "../../../types/marketing";
import {
  createApp,
  fetchInventoryCategories,
  fetchInventoryItems,
  updateApp,
} from "../api";

type Category = AppPortfolio["category"];
type MonetizationModel = "iap" | "ads" | "hybrid";

const CATEGORY_OPTIONS: { value: Category; label: string }[] = [
  { value: "iap_pure", label: "IAP Pure — chỉ mua trong app" },
  { value: "hybrid", label: "Hybrid — IAP + quảng cáo" },
  { value: "old", label: "Old — đã phát hành lâu" },
  { value: "new", label: "New — mới phát hành" },
  { value: "discontinued", label: "Bỏ — đã ngưng phát triển" },
];

const MODEL_OPTIONS: { value: MonetizationModel; label: string }[] = [
  { value: "iap", label: "IAP" },
  { value: "ads", label: "Ads" },
  { value: "hybrid", label: "Hybrid" },
];

type Props = {
  initial: AppPortfolio | null;  // null = create mode
  tenantId?: string;
  onClose: () => void;
  onSaved: (app: AppPortfolio) => void;
};

export function AppFormDialog({ initial, tenantId, onClose, onSaved }: Props) {
  const isEdit = !!initial;
  const [code, setCode] = useState(initial?.code ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<Category>(initial?.category ?? "iap_pure");
  const [monetizationModel, setMonetizationModel] = useState<MonetizationModel>(
    (initial?.monetization_model as MonetizationModel) ?? "iap"
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [inventoryItemCode, setInventoryItemCode] = useState(initial?.inventory_item_code ?? "");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Inventory category + items (để chọn từ kế toán)
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [items, setItems] = useState<InventoryItemOption[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [accountingDisabled, setAccountingDisabled] = useState(false);

  useEffect(() => {
    setLoadingCategories(true);
    fetchInventoryCategories(tenantId)
      .then(setCategories)
      .catch((e) => {
        // Nếu chưa có datasource → disable phần chọn từ kế toán, user gõ tay vẫn được
        if (e instanceof ApiError && e.code === "datasource_not_configured") {
          setAccountingDisabled(true);
        }
      })
      .finally(() => setLoadingCategories(false));
  }, [tenantId]);

  useEffect(() => {
    if (!selectedCategoryId) {
      setItems([]);
      return;
    }
    setLoadingItems(true);
    fetchInventoryItems(selectedCategoryId, tenantId)
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoadingItems(false));
  }, [selectedCategoryId, tenantId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setErr("Mã và Tên không được để trống.");
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      const trimmedInventory = inventoryItemCode.trim() || null;
      if (isEdit && initial) {
        const updated = await updateApp(
          initial.id,
          {
            name: name.trim(),
            category,
            monetization_model: monetizationModel,
            notes: notes.trim() || null,
            inventory_item_code: trimmedInventory,
          },
          tenantId,
        );
        onSaved(updated);
      } else {
        const created = await createApp(
          {
            code: code.trim().toUpperCase(),
            name: name.trim(),
            category,
            monetization_model: monetizationModel,
            notes: notes.trim() || null,
            inventory_item_code: trimmedInventory,
          },
          tenantId,
        );
        onSaved(created);
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "conflict") {
        setErr(`Mã app "${code}" đã tồn tại. Chọn mã khác.`);
      } else if (e instanceof ApiError) {
        setErr(`Lưu thất bại: ${e.message}`);
      } else {
        setErr("Lưu thất bại.");
      }
    } finally {
      setSaving(false);
    }
  }

  const inputCls = "w-full h-9 rounded-lg border border-gray-300 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-800">
            {isEdit ? `Sửa app "${initial?.code}"` : "Thêm App mới"}
          </h3>
          <button type="button" onClick={onClose} style={{ background: "transparent", color: "#6b7280", height: "auto" }}>
            <X size={16} />
          </button>
        </div>

        {err && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">{err}</div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
            Mã app * <span className="font-normal text-gray-400">(VD: AUTH, ABS)</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className={inputCls}
              placeholder="ABS"
              disabled={isEdit}
              required
              maxLength={20}
            />
            {isEdit && <span className="text-[10px] text-gray-400 mt-0.5">Không đổi được mã sau khi tạo</span>}
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
            Tên app *
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
              placeholder="VD: ABS — Anti Bus Simulator"
              required
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
            Loại app *
            <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className={inputCls}>
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
            Mô hình kiếm tiền
            <select value={monetizationModel} onChange={(e) => setMonetizationModel(e.target.value as MonetizationModel)} className={inputCls}>
              {MODEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600 mb-4">
          Ghi chú
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
            rows={2}
            placeholder="Mô tả ngắn về app (tùy chọn)"
          />
        </label>

        <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 mb-4">
          <p className="text-xs font-semibold text-blue-900 mb-2">
            🔗 Liên kết với vật tư kế toán (inventory_item_code)
          </p>
          <p className="text-[11px] text-blue-700 mb-3">
            Mã vật tư trong SQL Server kế toán dùng để tự động fetch doanh thu / chi phí ở tab Nhập Liệu.
            Có thể chọn từ danh mục bên dưới hoặc tự gõ.
          </p>

          {accountingDisabled ? (
            <p className="text-[11px] text-amber-700 mb-2">
              ⚠ Chưa cấu hình SQL Server. Bạn vẫn có thể gõ mã trực tiếp, sau khi cấu hình datasource sẽ liên kết được.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-3">
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-gray-600">
                Nhóm vật tư
                <select
                  value={selectedCategoryId}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  className={inputCls}
                  disabled={loadingCategories}
                >
                  <option value="">— Chọn nhóm —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-gray-600">
                Vật tư
                <select
                  value={inventoryItemCode}
                  onChange={(e) => setInventoryItemCode(e.target.value)}
                  className={inputCls}
                  disabled={loadingItems || !selectedCategoryId}
                >
                  <option value="">— Chọn vật tư —</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.code}>{it.code} — {it.name}</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <label className="flex flex-col gap-1 text-[11px] font-semibold text-gray-600">
            Hoặc gõ mã vật tư trực tiếp
            <input
              value={inventoryItemCode}
              onChange={(e) => setInventoryItemCode(e.target.value)}
              className={inputCls}
              placeholder="VD: ABS"
              maxLength={25}
            />
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            style={{ background: "#fff", color: "#374151", border: "1px solid #d1d5db", height: "auto" }}
            className="px-4 py-2 text-sm font-medium rounded-lg"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            style={{ background: saving ? "#9ca3af" : "#2563eb", color: "#fff", height: "auto" }}
            className="px-4 py-2 text-sm font-semibold rounded-lg"
          >
            {saving ? "Đang lưu..." : isEdit ? "Cập nhật" : "Tạo App"}
          </button>
        </div>
      </form>
    </div>
  );
}
