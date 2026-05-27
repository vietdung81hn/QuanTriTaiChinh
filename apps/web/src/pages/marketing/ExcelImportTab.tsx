import { useRef, useState } from "react";
import { Upload, CheckCircle, AlertCircle, Download } from "lucide-react";
import { useTenant } from "../../lib/TenantContext";
import type { ImportPreviewOut, PerformanceUpsertPayload } from "../../types/marketing";
import { bulkUpsertPerformance, importExcelPreview } from "./api";
import { fmtMoney, type CurrencyMode } from "./components/currency";

const MONTH_LABELS = ["","T1","T2","T3","T4","T5","T6","T7","T8","T9","T10","T11","T12"];

function downloadTemplate() {
  const header = "App Code,Năm,Tháng,DT KH,DT Thực,Chi KH,Chi Thực,DT KH OC,DT Thực OC,Chi KH OC,Chi Thực OC,KPI Target Days,KPI Actual Days,Ghi chú";
  const examples = [
    "AUTH,2024,1,5000000,4800000,500000,480000,,,,,,,",
    "AUTH,2024,2,5000000,5200000,500000,510000,200,210,20,21,,,",
    "CPK,2024,1,3000000,2800000,300000,290000,,,,,,,",
  ].join("\n");
  const csv = `${header}\n${examples}`;
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(blob),
    download: "marketing_import_template.csv",
  });
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function ExcelImportTab({ onDataSaved, currency }: { onDataSaved?: () => void; currency: CurrencyMode }) {
  const tenantId = useTenant() || undefined;
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreviewOut | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleUpload() {
    if (!selectedFile) return;
    setUploading(true);
    setUploadError(null);
    setPreview(null);
    setConfirmed(false);
    try {
      const result = await importExcelPreview(selectedFile, tenantId);
      setPreview(result);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Upload thất bại";
      setUploadError(msg);
    } finally {
      setUploading(false);
    }
  }

  async function handleConfirm() {
    if (!preview?.valid.length) return;
    setConfirming(true);
    try {
      await bulkUpsertPerformance(preview.valid as PerformanceUpsertPayload[], tenantId);
      setConfirmed(true);
      setPreview(null);
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = "";
      onDataSaved?.();
    } catch {
      setUploadError("Import thất bại. Kiểm tra quyền marketing.edit.");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <p className="text-sm font-semibold text-blue-800 mb-2">Định dạng file (CSV hoặc XLSX) — 14 cột</p>
        <div className="overflow-x-auto">
          <table className="text-xs text-blue-700 border-collapse">
            <thead>
              <tr className="border-b border-blue-200">
                {["A: App Code","B: Năm","C: Tháng","D: DT KH","E: DT Thực","F: Chi KH","G: Chi Thực","H: DT KH OC","I: DT Thực OC","J: Chi KH OC","K: Chi Thực OC","L: KPI Target","M: KPI Actual","N: Ghi chú"].map((h) => (
                  <th key={h} className={`px-3 py-1 font-semibold text-left whitespace-nowrap ${h.includes("OC") ? "text-emerald-700" : ""}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {["AUTH","2024","2","5000000","4800000","500000","480000","200","210","20","21","","",""].map((v, i) => (
                  <td key={i} className="px-3 py-1 text-blue-600">{v || <span className="text-blue-300">—</span>}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-blue-600 mt-2">
          Row 1 = header (bỏ qua). App Code phải khớp danh mục app. Cột <strong>OC</strong> (H–K) cho nguyên tệ — bỏ trống nếu không dùng.
          File template cũ (10 cột, không có OC) vẫn import được — chỉ ghi vào cột VND.
        </p>
      </div>

      {/* Upload area */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-center gap-4 flex-wrap">
          <button
            onClick={downloadTemplate}
            className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-800 border border-blue-200 rounded-lg px-3 py-2 hover:bg-blue-50 transition-colors"
          >
            <Download size={13} />
            Tải template CSV
          </button>

          <div className="flex items-center gap-3 flex-1">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] ?? null);
                setPreview(null);
                setConfirmed(false);
              }}
              className="text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-gray-300 file:text-xs file:font-medium file:bg-white file:text-gray-700 hover:file:bg-gray-50 cursor-pointer"
            />
            <button
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
              className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-900 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
            >
              <Upload size={13} />
              {uploading ? "Đang phân tích..." : "Upload & Preview"}
            </button>
          </div>
        </div>
      </div>

      {uploadError && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
          <AlertCircle size={15} />
          {uploadError}
        </div>
      )}

      {confirmed && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm">
          <CheckCircle size={15} />
          Import thành công! Dữ liệu đã được cập nhật vào database.
        </div>
      )}

      {/* Preview */}
      {preview && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <p className="text-xs text-gray-400 uppercase font-medium">Tổng dòng đọc được</p>
              <p className="text-2xl font-bold text-gray-900">{preview.total_rows}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-emerald-100 shadow-sm">
              <p className="text-xs text-emerald-600 uppercase font-medium">Hợp lệ</p>
              <p className="text-2xl font-bold text-emerald-700">{preview.valid.length}</p>
            </div>
            <div className={`p-4 rounded-xl border shadow-sm ${preview.errors.length > 0 ? "border-red-200 bg-red-50" : "border-gray-200 bg-white"}`}>
              <p className={`text-xs uppercase font-medium ${preview.errors.length > 0 ? "text-red-600" : "text-gray-400"}`}>Lỗi</p>
              <p className={`text-2xl font-bold ${preview.errors.length > 0 ? "text-red-700" : "text-gray-900"}`}>{preview.errors.length}</p>
            </div>
          </div>

          {/* Error list */}
          {preview.errors.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <p className="text-xs font-semibold text-red-700 mb-2 uppercase">Chi tiết lỗi</p>
              <ul className="space-y-1">
                {preview.errors.map((e, i) => (
                  <li key={i} className="text-xs text-red-600 flex items-start gap-1.5">
                    <AlertCircle size={12} className="mt-0.5 shrink-0" />
                    {e}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Preview table */}
          {preview.valid.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Preview — {preview.valid.length} dòng sẽ được import
                </p>
                <button
                  onClick={handleConfirm}
                  disabled={confirming}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-medium px-5 py-1.5 rounded-lg transition-colors"
                >
                  <CheckCircle size={13} />
                  {confirming ? "Đang import..." : "Xác nhận Import"}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold text-gray-500 uppercase whitespace-nowrap">App ID</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-500 uppercase whitespace-nowrap">Năm</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-500 uppercase whitespace-nowrap">Tháng</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-500 uppercase whitespace-nowrap">DT KH</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-500 uppercase whitespace-nowrap">DT Thực</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-500 uppercase whitespace-nowrap">Chi KH</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-500 uppercase whitespace-nowrap">Chi Thực</th>
                      <th className="px-3 py-2 text-left font-semibold text-emerald-600 uppercase whitespace-nowrap">DT KH OC</th>
                      <th className="px-3 py-2 text-left font-semibold text-emerald-600 uppercase whitespace-nowrap">DT Thực OC</th>
                      <th className="px-3 py-2 text-left font-semibold text-emerald-600 uppercase whitespace-nowrap">Chi KH OC</th>
                      <th className="px-3 py-2 text-left font-semibold text-emerald-600 uppercase whitespace-nowrap">Chi Thực OC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {preview.valid.slice(0, 50).map((item, i) => {
                      const ocCell = (v: string | null) =>
                        v == null ? <span className="text-gray-300">—</span> : fmtMoney(Number(v));
                      return (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-3 py-1.5 font-mono text-gray-500 text-[10px]">{String(item.app_id).slice(0, 8)}…</td>
                          <td className="px-3 py-1.5">{item.year}</td>
                          <td className="px-3 py-1.5">{MONTH_LABELS[item.month]}</td>
                          <td className="px-3 py-1.5 tabular-nums">{fmtMoney(Number(item.revenue_plan))}</td>
                          <td className="px-3 py-1.5 tabular-nums">{fmtMoney(Number(item.revenue_actual))}</td>
                          <td className="px-3 py-1.5 tabular-nums">{fmtMoney(Number(item.spend_plan))}</td>
                          <td className="px-3 py-1.5 tabular-nums">{fmtMoney(Number(item.spend_actual))}</td>
                          <td className="px-3 py-1.5 tabular-nums text-emerald-700">{ocCell(item.revenue_plan_oc)}</td>
                          <td className="px-3 py-1.5 tabular-nums text-emerald-700">{ocCell(item.revenue_actual_oc)}</td>
                          <td className="px-3 py-1.5 tabular-nums text-emerald-700">{ocCell(item.spend_plan_oc)}</td>
                          <td className="px-3 py-1.5 tabular-nums text-emerald-700">{ocCell(item.spend_actual_oc)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {preview.valid.length > 50 && (
                  <p className="text-xs text-gray-400 px-4 py-2 border-t border-gray-100">
                    … và {preview.valid.length - 50} dòng khác
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
