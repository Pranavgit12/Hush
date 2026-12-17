"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { loadAdminReports, resolveAdminReport, reviewAdminReport, type AdminReport, type ReportStatusFilter } from "./actions";

const FILTERS: Array<{ value: ReportStatusFilter; label: string }> = [
  { value: "open", label: "Open" }, { value: "reviewing", label: "Reviewing" },
  { value: "actioned", label: "Actioned" }, { value: "dismissed", label: "Dismissed" }, { value: "all", label: "All" },
];

export function AdminDashboard({ initialReports, initialStats, initialError }: {
  initialReports: AdminReport[]; initialStats: Record<string, number>; initialError?: string;
}) {
  const [reports, setReports] = useState(initialReports);
  const [filter, setFilter] = useState<ReportStatusFilter>("open");
  const [reason, setReason] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState(initialError ?? "");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function changeFilter(value: ReportStatusFilter) {
    setFilter(value);
    setNotice("");
    startTransition(async () => {
      const result = await loadAdminReports(value);
      setReports(result.reports);
      setNotice(result.error ?? "");
    });
  }

  function resolve(report: AdminReport, resolution: "dismiss" | "remove") {
    const actionReason = reason[report.report_id]?.trim() ?? "";
    if (actionReason.length < 3) {
      setNotice("Add a moderation reason before resolving this report.");
      return;
    }
    if (resolution === "remove" && !window.confirm("Remove this content and record the action?")) return;
    startTransition(async () => {
      const result = await resolveAdminReport({ reportId: report.report_id, resolution, reason: actionReason });
      setNotice(result.message);
      if (result.ok) {
        setReports((current) => current.filter((item) => item.report_id !== report.report_id));
        router.refresh();
      }
    });
  }

  function markReviewing(report: AdminReport) {
    const reviewNote = reason[report.report_id]?.trim() ?? "";
    if (reviewNote.length < 3) {
      setNotice("Add a review note before moving this report to review.");
      return;
    }
    startTransition(async () => {
      const result = await reviewAdminReport({ reportId: report.report_id, reason: reviewNote });
      setNotice(result.message);
      if (result.ok) {
        setReports((current) => current.filter((item) => item.report_id !== report.report_id));
        router.refresh();
      }
    });
  }

  return <section className="admin-main">
    <span className="live-feed-eyebrow">STAFF TOOLS</span><h1>Moderation queue</h1>
    <div className="admin-stats" aria-label="Platform statistics">
      <div><span>Students</span><strong>{initialStats.users ?? "—"}</strong></div>
      <div><span>Published posts</span><strong>{initialStats.published_posts ?? "—"}</strong></div>
      <div><span>Open reports</span><strong>{initialStats.open_reports ?? "—"}</strong></div>
      <div><span>Active communities</span><strong>{initialStats.active_communities ?? "—"}</strong></div>
    </div>
    <nav className="admin-filters" aria-label="Filter reports">{FILTERS.map((item) => <button type="button" key={item.value} aria-pressed={filter === item.value} disabled={pending} onClick={() => changeFilter(item.value)}>{item.label}</button>)}</nav>
    {notice && <p className="live-feed-notice" role="status">{notice}</p>}
    {reports.length === 0 ? <div className="live-feed-empty"><h2>No reports in this view</h2><p>New reports will appear here for staff review.</p></div> :
      <section className="admin-report-list" aria-label="Reports">
        {reports.map((report) => <article className="admin-report" key={report.report_id}>
          <div className="admin-report-heading"><div><span className="community-category">{report.target_type} · {report.reason.replaceAll("_", " ")}</span><time dateTime={report.created_at}>{new Date(report.created_at).toLocaleString()}</time></div><span>{report.status}</span></div>
          <p className="admin-target-summary">{report.target_summary || "No text summary"}</p>
          <dl><div><dt>Reporter</dt><dd>{report.reporter_label} · {report.reporter_id}</dd></div>
            <div><dt>Reported account</dt><dd>{report.target_author_label} · {report.target_author_id ?? "not applicable"}</dd></div>
            <div><dt>Target</dt><dd>{report.target_id}</dd></div>
          </dl>
          {report.details && <p className="admin-report-details">{report.details}</p>}
          {report.status === "open" || report.status === "reviewing" ? <>
            <label htmlFor={`moderation-reason-${report.report_id}`}>Decision reason</label>
            <textarea id={`moderation-reason-${report.report_id}`} value={reason[report.report_id] ?? ""} maxLength={2000} rows={2} onChange={(event) => setReason((current) => ({ ...current, [report.report_id]: event.target.value }))} />
            <div className="admin-report-actions">{report.status === "open" && <button type="button" disabled={pending} onClick={() => markReviewing(report)}>Mark reviewing</button>}<button type="button" disabled={pending} onClick={() => resolve(report, "dismiss")}>Dismiss</button>{report.target_type !== "profile" && <button type="button" disabled={pending} onClick={() => resolve(report, "remove")}>Remove content</button>}</div>
            {report.target_type === "profile" && <p className="admin-report-details">Account suspension is not connected yet; profile reports can currently be dismissed.</p>}
          </> : null}
        </article>)}
      </section>}
  </section>;
}
