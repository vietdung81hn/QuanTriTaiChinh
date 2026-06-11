import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ErrorLogFilter, listErrorLogs, resolveErrorLog } from "../../lib/api";
import { fmtDateTime } from "./labels";

const PAGE_SIZE = 50;
const LEVELS = ["error", "warning", "critical"];
const SOURCES = ["http", "datasource", "task", "ai"];

export function ErrorLogTab() {
  const qc = useQueryClient();
  const [level, setLevel] = useState("");
  const [source, setSource] = useState("");
  const [resolved, setResolved] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const filter: ErrorLogFilter = {
    level: level || undefined,
    source: source || undefined,
    resolved: resolved === "" ? undefined : resolved === "true",
    date_from: dateFrom ? new Date(dateFrom).toISOString() : undefined,
    date_to: dateTo ? new Date(dateTo).toISOString() : undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  };

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ["admin-error-logs", level, source, resolved, dateFrom, dateTo, page],
    queryFn: () => listErrorLogs(filter),
  });

  const resolveMut = useMutation({
    mutationFn: ({ id, value }: { id: string; value: boolean }) =>
      resolveErrorLog(id, { resolved: value, resolution_note: value ? note.trim() || undefined : undefined }),
    onSuccess: () => {
      setNote("");
      qc.invalidateQueries({ queryKey: ["admin-error-logs"] });
    },
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const maxPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);

  function changeAndReset(fn: () => void) {
    setPage(0);
    fn();
  }

  return (
    <div className="admin-errors">
      <div className="admin-filter-bar">
        <label>
          Mức độ
          <select value={level} onChange={(e) => changeAndReset(() => setLevel(e.target.value))}>
            <option value="">Tất cả</option>
            {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>
        <label>
          Nguồn
          <select value={source} onChange={(e) => changeAndReset(() => setSource(e.target.value))}>
            <option value="">Tất cả</option>
            {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label>
          Trạng thái
          <select value={resolved} onChange={(e) => changeAndReset(() => setResolved(e.target.value))}>
            <option value="">Tất cả</option>
            <option value="false">Chưa xử lý</option>
            <option value="true">Đã xử lý</option>
          </select>
        </label>
        <label>
          Từ ngày
          <input type="date" value={dateFrom} onChange={(e) => changeAndReset(() => setDateFrom(e.target.value))} />
        </label>
        <label>
          Đến ngày
          <input type="date" value={dateTo} onChange={(e) => changeAndReset(() => setDateTo(e.target.value))} />
        </label>
        {isFetching && <span className="admin-filter-status">Đang tải...</span>}
      </div>

      {isError ? (
        <div className="error">Không tải được log lỗi.</div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Mức độ</th>
                <th>Nguồn</th>
                <th>Loại</th>
                <th>Thông điệp</th>
                <th>Đường dẫn</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={7} className="table-empty">Đang tải...</td></tr>}
              {!isLoading && items.length === 0 && (
                <tr><td colSpan={7} className="table-empty">Không có lỗi nào phù hợp.</td></tr>
              )}
              {items.map((log) => (
                <Fragment key={log.id}>
                  <tr
                    className="admin-error-row"
                    onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                  >
                    <td>{fmtDateTime(log.created_at)}</td>
                    <td><span className={`admin-level-badge admin-level--${log.level}`}>{log.level}</span></td>
                    <td>{log.source}</td>
                    <td>{log.error_type ?? "—"}</td>
                    <td className="admin-error-msg">{log.message}</td>
                    <td>{log.path ?? "—"}</td>
                    <td>{log.resolved ? "Đã xử lý" : "Chưa xử lý"}</td>
                  </tr>
                  {expanded === log.id && (
                    <tr className="admin-error-detail">
                      <td colSpan={7}>
                        {log.traceback && <pre className="admin-traceback">{log.traceback}</pre>}
                        {Object.keys(log.context).length > 0 && (
                          <pre className="admin-traceback">{JSON.stringify(log.context, null, 2)}</pre>
                        )}
                        <div className="admin-resolve-row">
                          {log.resolved ? (
                            <>
                              <span className="admin-resolved-note">{log.resolution_note || "Đã đánh dấu xử lý"}</span>
                              <button
                                type="button"
                                disabled={resolveMut.isPending}
                                onClick={() => resolveMut.mutate({ id: log.id, value: false })}
                              >
                                Mở lại
                              </button>
                            </>
                          ) : (
                            <>
                              <input
                                placeholder="Ghi chú xử lý (tuỳ chọn)"
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                disabled={resolveMut.isPending}
                              />
                              <button
                                type="button"
                                className="admin-resolve-btn"
                                disabled={resolveMut.isPending}
                                onClick={() => resolveMut.mutate({ id: log.id, value: true })}
                              >
                                Đánh dấu đã xử lý
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="admin-pager">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>Trước</button>
          <span>Trang {page + 1} / {maxPage + 1} · {total} lỗi</span>
          <button type="button" disabled={page >= maxPage} onClick={() => setPage((p) => Math.min(maxPage, p + 1))}>Sau</button>
        </div>
      )}
    </div>
  );
}
