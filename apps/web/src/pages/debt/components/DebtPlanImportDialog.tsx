import { useState } from "react";

import { importDebtPlans } from "../api";
import type { ImportResult } from "../../../types/debt";

type Props = {
  open: boolean;
  tenantId?: string;
  onClose: () => void;
  onImported: () => void;
};

export function DebtPlanImportDialog({ open, tenantId, onClose, onImported }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function doImport() {
    if (!file) {
      setError("Vui lòng chọn file .xlsx");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const r = await importDebtPlans(file, tenantId);
      setResult(r);
      if (r.created > 0) onImported();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Import thất bại");
    } finally {
      setUploading(false);
    }
  }

  function close() {
    setFile(null);
    setResult(null);
    setError(null);
    onClose();
  }

  return (
    <div className="modal-overlay" onClick={close}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Import kế hoạch công nợ từ Excel</h2>
          <button className="modal-close" onClick={close}>×</button>
        </div>

        <div style={{ padding: 16 }}>
          <p className="text-muted">
            File Excel cần các cột: <b>Loại</b>, <b>Mã đối tượng</b>, Tên đối tượng, Mã hạng mục,
            <b>Nội dung</b>, Mã tham chiếu, Tiền tệ, <b>Số tiền nguyên tệ</b>, Tỷ giá,
            <b>Ngày phát sinh</b>, <b>Ngày đến hạn</b>, Ghi chú.
          </p>

          <input
            type="file"
            accept=".xlsx"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); }}
          />

          {error && <div className="state-error" style={{ marginTop: 12 }}>{error}</div>}

          {result && (
            <div style={{ marginTop: 12 }}>
              <div className={result.created > 0 ? "alert-success" : "alert-warning"}>
                Tạo thành công: <b>{result.created}</b> kế hoạch.
                {result.errors.length > 0 && <> Có <b>{result.errors.length}</b> dòng lỗi.</>}
              </div>
              {result.errors.length > 0 && (
                <table className="data-table" style={{ marginTop: 8 }}>
                  <thead><tr><th>Dòng</th><th>Lỗi</th></tr></thead>
                  <tbody>
                    {result.errors.map((er, i) => (
                      <tr key={i}><td>{er.row}</td><td>{er.message}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={close}>Đóng</button>
          <button className="btn btn-primary" onClick={doImport} disabled={uploading || !file}>
            {uploading ? "Đang nhập..." : "Import"}
          </button>
        </div>
      </div>
    </div>
  );
}
