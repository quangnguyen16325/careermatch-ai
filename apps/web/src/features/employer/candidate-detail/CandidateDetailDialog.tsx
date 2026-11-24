import { useRef, useState } from "react";
import {
  BriefcaseBusiness,
  BookmarkPlus,
  FileText,
  GraduationCap,
  MapPin,
  X,
} from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Modal } from "../../../components/ui/Modal";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { ApplicationHistoryTimeline } from "./ApplicationHistoryTimeline";
import { getAuthorizedCvHref } from "./candidateDetailView";
import { MatchExplanationCard } from "./MatchExplanationCard";
import { ShortlistActionGate } from "./shortlistActionGate";
import type { CandidateDetailRecord, ShortlistMutationResult } from "./types";

type CandidateDetailDialogProps = {
  candidate: CandidateDetailRecord;
  onClose: () => void;
  shortlistEnabled?: boolean;
  onShortlistChange?: (
    applicationId: string,
    shortlisted: boolean,
  ) => Promise<ShortlistMutationResult>;
};

function CandidateDetailDialog({
  candidate,
  onClose,
  shortlistEnabled = false,
  onShortlistChange,
}: CandidateDetailDialogProps) {
  const [shortlisted, setShortlisted] = useState(
    candidate.shortlist.shortlisted,
  );
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shortlistMessage, setShortlistMessage] = useState("");
  const gate = useRef(new ShortlistActionGate());
  const cvHref = getAuthorizedCvHref(
    candidate.cv?.authorizedUrl ?? null,
    window.location.origin,
  );

  const confirmShortlistChange = async () => {
    if (!onShortlistChange || saving) return;
    setSaving(true);
    setShortlistMessage("");
    try {
      const nextValue = !shortlisted;
      const result = await gate.current.run(candidate.applicationId, () =>
        onShortlistChange(candidate.applicationId, nextValue),
      );
      if (!result) return;
      if (!result.ok) {
        setShortlistMessage(result.message);
        return;
      }
      setShortlisted(result.shortlisted);
      setConfirming(false);
      setShortlistMessage(
        result.persisted
          ? "Shortlist updated."
          : "Preview updated in memory only; this change is not saved to the server.",
      );
    } catch {
      setShortlistMessage(
        "The shortlist outcome could not be confirmed. Reload before retrying.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      aria-labelledby="candidate-detail-heading"
      aria-modal="true"
      className="max-h-[92vh] w-[calc(100%-1rem)] max-w-4xl overflow-y-auto rounded-2xl bg-slate-50 p-0 shadow-2xl sm:w-full"
      onClose={onClose}
      role="dialog"
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white p-5 sm:p-7">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
            Candidate profile
          </p>
          <h2
            className="mt-1 break-words text-xl font-semibold text-slate-950"
            id="candidate-detail-heading"
          >
            {candidate.profile.displayName}
          </h2>
          <p className="mt-1 break-all text-sm text-slate-600">
            {candidate.profile.email}
          </p>
        </div>
        <Button
          aria-label="Close candidate details"
          className="shrink-0"
          onClick={onClose}
          variant="ghost"
          icon={<X size={18} />}
        />
      </header>
      <div className="grid gap-4 p-4 sm:p-7 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
          <Card>
            <h3 className="font-semibold">Application</h3>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-slate-500">Job</dt>
                <dd className="mt-1 break-words font-medium text-slate-900">
                  {candidate.jobTitle || "Job title unavailable"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Status</dt>
                <dd className="mt-1">
                  <StatusBadge>{candidate.applicationStatus?.replaceAll("_", " ") ?? "Unknown"}</StatusBadge>
                </dd>
              </div>
              {candidate.submittedAt && Number.isFinite(Date.parse(candidate.submittedAt)) ? (
                <div>
                  <dt className="text-slate-500">Submitted</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {new Date(candidate.submittedAt).toLocaleDateString()}
                  </dd>
                </div>
              ) : null}
            </dl>
          </Card>
          <MatchExplanationCard match={candidate.match} />
          <ApplicationHistoryTimeline entries={candidate.history} />
          <Card>
            <h3 className="font-semibold">Career profile</h3>
            <p className="mt-3 text-sm leading-6 text-slate-700">
              {candidate.profile.summary ?? "Profile summary is not available."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {candidate.profile.skills.length ? (
                candidate.profile.skills.map((skill) => (
                  <span
                    className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900"
                    key={skill}
                  >
                    {skill}
                  </span>
                ))
              ) : (
                <p className="text-sm text-slate-500">No skills provided.</p>
              )}
            </div>
            {candidate.profile.location ? (
              <p className="mt-4 flex items-center gap-2 text-sm text-slate-600">
                <MapPin aria-hidden="true" size={16} />
                {candidate.profile.location}
              </p>
            ) : null}
          </Card>
          <Card>
            <h3 className="font-semibold">Shortlist</h3>
            {shortlistEnabled && onShortlistChange ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-slate-700">
                  Current shortlist status:{" "}
                  {shortlisted ? "Shortlisted" : "Not shortlisted"}
                </p>
                {confirming ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                    <p className="text-sm text-amber-950">
                      {shortlisted
                        ? "Remove this application from the shortlist?"
                        : "Shortlist this candidate after reviewing the profile and match evidence?"}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        disabled={saving}
                        onClick={() => void confirmShortlistChange()}
                      >
                        {saving ? "Updating…" : "Confirm"}
                      </Button>
                      <Button
                        disabled={saving}
                        onClick={() => setConfirming(false)}
                        variant="secondary"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    aria-label={
                      shortlisted
                        ? "Remove from shortlist"
                        : "Add to shortlist"
                    }
                    disabled={saving}
                    onClick={() => setConfirming(true)}
                    variant={shortlisted ? "secondary" : "primary"}
                    icon={<BookmarkPlus aria-hidden="true" size={17} />}
                  >
                    {shortlisted ? "Remove from shortlist" : "Add to shortlist"}
                  </Button>
                )}
                <p
                  aria-live="polite"
                  className="text-xs leading-5 text-slate-600"
                  role="status"
                >
                  {shortlistMessage ||
                    "This action saves a human shortlist decision to the server."}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                This application cannot be shortlisted in its current state. Submitted and Reviewing applications are eligible.
              </p>
            )}
          </Card>
          <Card>
            <h3 className="flex items-center gap-2 font-semibold">
              <BriefcaseBusiness aria-hidden="true" size={17} />
              Experience
            </h3>
            {candidate.profile.experience.length ? (
              <ul className="mt-4 space-y-4">
                {candidate.profile.experience.map((item, index) => (
                  <li
                    className="border-l-2 border-emerald-200 pl-4"
                    key={`${item.employer}-${index}`}
                  >
                    <h4 className="font-medium">{item.title}</h4>
                    <p className="text-sm text-slate-600">
                      {item.employer} · {item.period}
                    </p>
                    <p className="mt-1 text-sm leading-5 text-slate-600">
                      {item.summary}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                Experience is not available.
              </p>
            )}
          </Card>
          <Card>
            <h3 className="flex items-center gap-2 font-semibold">
              <GraduationCap aria-hidden="true" size={18} />
              Education
            </h3>
            {candidate.profile.education.length ? (
              <ul className="mt-4 space-y-3">
                {candidate.profile.education.map((item, index) => (
                  <li key={`${item.institution}-${index}`}>
                    <p className="font-medium">{item.qualification}</p>
                    <p className="text-sm text-slate-600">
                      {item.institution} · {item.period}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                Education is not available.
              </p>
            )}
          </Card>
        </div>
        <aside className="min-w-0 space-y-4">
          <Card>
            <h3 className="flex items-center gap-2 font-semibold">
              <FileText aria-hidden="true" size={18} />
              CV
            </h3>
            {candidate.cv ? (
              <>
                <p className="mt-3 break-all text-sm text-slate-700">
                  {candidate.cv.fileName}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {candidate.cv.contentType ?? "File type unavailable"}
                  {candidate.cv.uploadedAt
                    ? ` · Uploaded ${new Date(candidate.cv.uploadedAt).toLocaleDateString()}`
                    : ""}
                </p>
                {cvHref ? (
                  <a
                    className="mt-4 inline-flex min-h-11 items-center rounded-lg font-medium text-emerald-800 underline focus-visible:outline-2 focus-visible:outline-emerald-700"
                    href={cvHref}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Open authorized CV
                  </a>
                ) : (
                  <p className="mt-3 text-xs leading-5 text-slate-600">
                    CV preview/download is unavailable because this data source
                    has not provided an authorized URL.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                No CV metadata is available.
              </p>
            )}
          </Card>
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
            {candidate.source === "backend" ? <>Authorized application data. Match evidence supports human review; no hiring decision is made automatically. A CV is not exposed without a dedicated authorized attachment contract.</> : <><strong>Development preview.</strong> This profile and CV metadata are synthetic fixtures and do not represent a real applicant.</>}
          </p>
        </aside>
      </div>
      <footer className="flex justify-end border-t border-slate-200 bg-white p-4 sm:px-7">
        <Button onClick={onClose} variant="secondary">
          Close
        </Button>
      </footer>
    </Modal>
  );
}

export { CandidateDetailDialog };
