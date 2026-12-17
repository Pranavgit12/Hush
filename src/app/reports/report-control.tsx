"use client";

import { useState, useTransition, type FormEvent } from "react";
import { fileContentReport, type ReportReason, type ReportTargetType } from "./actions";

const REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: "spam", label: "Spam" },
  { value: "harassment", label: "Harassment" },
  { value: "threats", label: "Threats or violence" },
  { value: "personal_information", label: "Personal information" },
  { value: "sexual_content", label: "Sexual content" },
  { value: "hate", label: "Hate or discrimination" },
  { value: "misinformation", label: "Misleading information" },
  { value: "other", label: "Other" },
];

export function ReportControl({ targetType, targetId, signedIn }: {
  targetType: ReportTargetType; targetId: string; signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("spam");
  const [details, setDetails] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await fileContentReport({ targetType, targetId, reason, details });
      setNotice(result.message);
      if (result.ok) {
        setOpen(false);
        setDetails("");
      }
    });
  }

  if (!signedIn) return null;
  return <div className="report-control">
    <button type="button" className="report-control-toggle" aria-expanded={open} onClick={() => { setOpen((value) => !value); setNotice(""); }}>
      {open ? "Cancel report" : "Report"}
    </button>
    {open && <form className="report-control-form" onSubmit={submit}>
      <label htmlFor={`report-reason-${targetId}`}>Why are you reporting this?</label>
      <select id={`report-reason-${targetId}`} value={reason} onChange={(event) => setReason(event.target.value as ReportReason)}>
        {REASONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
      </select>
      <label htmlFor={`report-details-${targetId}`}>Details (optional)</label>
      <textarea id={`report-details-${targetId}`} value={details} maxLength={2000} onChange={(event) => setDetails(event.target.value)} rows={2} />
      <button type="submit" disabled={pending}>{pending ? "Sending…" : "Send report"}</button>
    </form>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}
