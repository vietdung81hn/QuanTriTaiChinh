import { useEffect, useState } from "react";
import { Database, Edit, Plus } from "lucide-react";
import { useTenant } from "../../lib/TenantContext";
import { useCan } from "../../lib/CurrentUserContext";
import type { AppPortfolio } from "../../types/marketing";
import { fetchApps } from "./api";
import { AppFormDialog } from "./components/AppFormDialog";
import { SyncFromAccountingDialog } from "./components/SyncFromAccountingDialog";

const CATEGORY_LABEL: Record<string, string> = {
  iap_pure: "IAP Pure",
  hybrid: "Hybrid",
  old: "Old",
  new: "New",
  discontinued: "Bỏ",
};

const CATEGORY_BADGE: Record<string, string> = {
  iap_pure: "bg-emerald-100 text-emerald-700",
  hybrid: "bg-blue-100 text-blue-700",
  old: "bg-amber-100 text-amber-700",
  new: "bg-violet-100 text-violet-700",
  discontinued: "bg-slate-200 text-slate-600",
};

export function AppManagementTab() {
  const tenantId = useTenant() || undefined;
  const canEdit = useCan("marketing.edit");
  const [apps, setApps] = useState<AppPortfolio[]>([]);
  const [loading, setLoading] = useState(false);
  const [appDialog, setAppDialog] = useState<{ open: boolean; editing: AppPortfolio | null }>({
    open: false,
    editing: null,
  });
  const [syncDialogOpen, setSyncDialogOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    setLoading(true);
    fetchApps(tenantId)
      .then(setApps)
      .catch(() => setApps([]))
      .finally(() => setLoading(false));
  }, [tenantId, refreshKey]);

  const filtered = filter
    ? apps.filter((a) =>
        a.code.toLowerCase().includes(filter.toLowerCase()) ||
        a.name.toLowerCase().includes(filter.toLowerCase()) ||
        (a.inventory_item_code ?? "").toLowerCase().includes(filter.toLowerCase()),
      )
    : apps;

  const stats = {
    total: apps.length,
    mapped: apps.filter((a) => !!a.inventory_item_code).length,
    iap_pure: apps.filter((a) => a.category === "iap_pure").length,
    hybrid: apps.filter((a) => a.category === "hybrid").length,
    new: apps.filter((a) => a.category === "new").length,
    old: apps.filter((a) => a.category === "old").length,
    discontinued: apps.filter((a) => a.category === "discontinued").length,
  };

  return (
    <div className="flex flex-col gap-5">
      {toast && (
        <div className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium">
          ✓ {toast}
        </div>
      )}

      {/* Stats strip */}
      <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
        {[
          { label: "Tổng app", value: stats.total, color: "text-gray-900" },
          { label: "Đã liên kết kế toán", value: `${stats.mapped}/${stats.total}`, color: "text-emerald-600" },
          { label: "IAP Pure", value: stats.iap_pure, color: "text-emerald-600" },
          { label: "Hybrid", value: stats.hybrid, color: "text-blue-600" },
          { label: "New", value: stats.new, color: "text-violet-600" },
          { label: "Old", value: stats.old, color: "text-amber-600" },
          { label: "Bỏ", value: stats.discontinued, color: "text-slate-500" },
        ].map((s) => (
          <div key={s.label} className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
            <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">{s.label}</p>
            <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Header + actions */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-sm font-bold text-gray-700">Quản lý App Portfolio</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Thêm/sửa app + liên kết vật tư kế toán. Mỗi app cần có <strong>Mã vật tư</strong> để fetch dữ liệu tự động ở tab Nhập Liệu.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Lọc theo mã / tên..."
              className="h-9 px-3 text-sm border border-gray-300 rounded-lg w-48 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {canEdit && (
              <>
                <button
                  onClick={() => setSyncDialogOpen(true)}
                  title="Tạo nhiều app từ danh sách vật tư bên kế toán"
                  style={{ background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", height: "auto" }}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg hover:bg-blue-50"
                >
                  <Database size={14} /> Đồng bộ từ Kế toán
                </button>
                <button
                  onClick={() => setAppDialog({ open: true, editing: null })}
                  style={{ background: "#2563eb", color: "#fff", height: "auto" }}
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg hover:opacity-90"
                >
                  <Plus size={14} /> Thêm App
                </button>
              </>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {["Mã", "Tên", "Loại", "Mô hình", "Vật tư kế toán", "Trạng thái", "Ghi chú", "Thao tác"].map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-gray-400">Đang tải...</td></tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-gray-400">
                    {apps.length === 0 ? (
                      <>Chưa có app nào. Bấm <strong>Đồng bộ từ Kế toán</strong> để tạo hàng loạt từ danh sách vật tư.</>
                    ) : (
                      <>Không có app khớp với "{filter}".</>
                    )}
                  </td>
                </tr>
              )}
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2.5 font-semibold text-gray-800">{a.code}</td>
                  <td className="px-3 py-2.5 text-gray-700">{a.name}</td>
                  <td className="px-3 py-2.5">
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${CATEGORY_BADGE[a.category] ?? "bg-gray-100 text-gray-600"}`}>
                      {CATEGORY_LABEL[a.category] ?? a.category}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600 text-xs">{a.monetization_model}</td>
                  <td className="px-3 py-2.5 text-xs">
                    {a.inventory_item_code ? (
                      <code className="bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded">{a.inventory_item_code}</code>
                    ) : (
                      <span className="text-amber-600">— chưa liên kết —</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    <span className={a.status === "active" ? "text-emerald-600" : "text-gray-400"}>{a.status}</span>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-gray-500 max-w-[200px] truncate" title={a.notes ?? ""}>
                    {a.notes || "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    {canEdit ? (
                      <button
                        onClick={() => setAppDialog({ open: true, editing: a })}
                        title="Sửa"
                        style={{ background: "#fff", color: "#2563eb", border: "1px solid #bfdbfe", height: "auto" }}
                        className="flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-blue-50"
                      >
                        <Edit size={11} /> Sửa
                      </button>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {appDialog.open && (
        <AppFormDialog
          initial={appDialog.editing}
          tenantId={tenantId}
          onClose={() => setAppDialog({ open: false, editing: null })}
          onSaved={() => {
            setAppDialog({ open: false, editing: null });
            setRefreshKey((k) => k + 1);
            setToast(appDialog.editing ? "Đã cập nhật app" : "Đã tạo app mới");
            setTimeout(() => setToast(null), 3000);
          }}
        />
      )}

      {syncDialogOpen && (
        <SyncFromAccountingDialog
          existingApps={apps}
          tenantId={tenantId}
          onClose={() => setSyncDialogOpen(false)}
          onSaved={(result) => {
            setSyncDialogOpen(false);
            setRefreshKey((k) => k + 1);
            const parts = [`tạo ${result.created} app mới`];
            if (result.failed > 0) parts.push(`${result.failed} lỗi`);
            setToast(`Đồng bộ xong: ${parts.join(", ")}.`);
            setTimeout(() => setToast(null), 5000);
          }}
        />
      )}
    </div>
  );
}
