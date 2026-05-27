import { useEffect, useState } from "react";

import { listReports, Report } from "../../lib/api";

export function ReportNavigation({ tenantId }: { tenantId: string }) {
  const [reports, setReports] = useState<Report[]>([]);
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");

  useEffect(() => {
    setStatus("loading");
    listReports()
      .then((items) => {
        setReports(items);
        setStatus("success");
      })
      .catch(() => setStatus("error"));
  }, [tenantId]);

  return (
    <section className="panel">
      <h2>Report Navigation</h2>
      {status === "loading" ? (
        <div className="empty">Loading authorized reports.</div>
      ) : status === "error" ? (
        <div className="error">Unable to load authorized reports.</div>
      ) : reports.length === 0 ? (
        <div className="empty">No authorized reports available.</div>
      ) : (
        <ul className="list">
          {reports.map((report) => (
            <li key={report.name}>
              <span>{report.name}</span>
              <small>{report.scope}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
