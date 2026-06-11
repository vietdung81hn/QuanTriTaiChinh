import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { AuditFilter, listAuditLogs } from "../../lib/api";
import { AUDIT_FILTER_EVENTS, eventLabel, fmtDateTime } from "./labels";

const PAGE_SIZE = 50;

export function AuditTab() {
  const [eventType, setEventType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(0);

  const filter: AuditFilter = {
    event_type: eventType ? [eventType] : undefined,
    date_from: dateFrom ? new Date(dateFrom).toISOString() : undefined,
    date_to: dateTo ? new Date(dateTo).toISOString() : undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  };

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ["admin-audit", eventType, dateFrom, dateTo, page],
    queryFn: () => listAuditLogs(filter),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const maxPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);

  function resetPageAnd(fn: () => void) {
    setPage(0);
    fn();
  }

  return (
    <div className="admin-audit">
      <div className="admin-filter-bar">
        <label>
          Loại sự kiện
          <select value={eventType} onChange={(e) => resetPageAnd(() => setEventType(e.target.value))}>
            <option value="">Tất cả</option>
            {AUDIT_FILTER_EVENTS.map((ev) => (
              <option key={ev} value={ev}>{eventLabel(ev)}</option>
            ))}
          </select>
        </label>
        <label>
          Từ ngày
          <input type="date" value={dateFrom} onChange={(e) => resetPageAnd(() => setDateFrom(e.target.value))} />
        </label>
        <label>
          Đến ngày
          <input type="date" value={dateTo} onChange={(e) => resetPageAnd(() => setDateTo(e.target.value))} />
        </label>
        {isFetching && <span className="admin-filter-status">Đang tải...</span>}
      </div>

      {isError ? (
        <div className="error">Không tải được nhật ký.</div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Sự kiện</th>
                <th>Người thực hiện</th>
                <th>Tenant</th>
                <th>Đối tượng</th>
                <th>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={6} className="table-empty">Đang tải...</td></tr>
              )}
              {!isLoading && items.length === 0 && (
                <tr><td colSpan={6} className="table-empty">Không có bản ghi phù hợp.</td></tr>
              )}
              {items.map((log) => (
                <tr key={log.id}>
                  <td>{fmtDateTime(log.created_at)}</td>
                  <td>{eventLabel(log.event_type)}</td>
                  <td>{log.actor_email ?? "—"}</td>
                  <td>{log.tenant_name ?? "Hệ thống"}</td>
                  <td>{log.target_type ?? "—"}</td>
                  <td>
                    {Object.keys(log.metadata).length > 0 ? (
                      <code className="admin-json">{JSON.stringify(log.metadata)}</code>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="admin-pager">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
            Trước
          </button>
          <span>Trang {page + 1} / {maxPage + 1} · {total} bản ghi</span>
          <button type="button" disabled={page >= maxPage} onClick={() => setPage((p) => Math.min(maxPage, p + 1))}>
            Sau
          </button>
        </div>
      )}
    </div>
  );
}
