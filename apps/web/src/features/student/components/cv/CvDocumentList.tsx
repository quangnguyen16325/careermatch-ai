import { ArrowLeft, ArrowRight, FileStack, RefreshCw, SearchX, ShieldCheck, Upload } from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import type { CvListResponse, CvMetadata } from "../../api";
import { CvDocumentCard } from "./CvDocumentCard";

type CvDocumentListProps = {
  list: CvListResponse | null;
  loading: boolean;
  error: string;
  page: number;
  busy: boolean;
  analyzing: boolean;
  onRefresh: () => void;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onDownload: (cv: CvMetadata) => void;
  onAnalyze: (cv: CvMetadata) => void;
  onViewAnalysis?: (cv: CvMetadata) => void;
  onDelete: (cv: CvMetadata) => void;
  onUploadFirst: () => void;
};

export function CvDocumentList({
  list,
  loading,
  error,
  page,
  busy,
  analyzing,
  onRefresh,
  onRetry,
  onPageChange,
  onDownload,
  onAnalyze,
  onViewAnalysis,
  onDelete,
  onUploadFirst,
}: CvDocumentListProps) {
  const total = list?.total ?? 0;
  const firstItem = total === 0 ? 0 : (page - 1) * (list?.pageSize ?? 10) + 1;
  const lastItem = Math.min(page * (list?.pageSize ?? 10), total);

  return (
    <section className="cm-cv-library" aria-labelledby="cv-library-heading">
      <header className="cm-cv-library__header">
        <div className="cm-cv-library__title-wrap">
          <span className="cm-cv-library__icon"><FileStack size={19} aria-hidden="true" /></span>
          <div><p className="cm-cv-eyebrow">Your documents</p><h2 id="cv-library-heading">Uploaded CVs <span className="cm-cv-total-count">{list ? total : "—"}</span></h2></div>
        </div>
        <Button variant="secondary" size="sm" disabled={busy || loading} onClick={onRefresh}><RefreshCw size={15} aria-hidden="true" /> Refresh CV list</Button>
      </header>

      <div className="cm-cv-library__body" aria-busy={loading}>
        {loading ? (
          <div className="cm-cv-skeleton-list" role="status" aria-label="Loading CV documents">
            {[0, 1].map((item) => <div className="cm-cv-skeleton-card" key={item}><span /><div><i /><i /><i /></div><span /></div>)}
            <span className="cm-cv-skeleton-label">Loading your documents…</span>
          </div>
        ) : error ? (
          <div className="cm-cv-list-error" role="alert">
            <span><SearchX size={20} aria-hidden="true" /></span>
            <div><h3>We couldn’t load your CVs</h3><p>{error}</p></div>
            <Button size="sm" variant="secondary" onClick={onRetry}><RefreshCw size={15} aria-hidden="true" /> Try again</Button>
          </div>
        ) : list?.items.length ? (
          <>
            <div className="cm-cv-list-summary"><span>{firstItem}–{lastItem} of {total} documents</span><span><ShieldCheck size={14} aria-hidden="true" /> Private to your account</span></div>
            <ul className="cm-cv-document-list">
              {list.items.map((cv) => (
                <CvDocumentCard
                  key={cv.id}
                  cv={cv}
                  busy={busy}
                  analyzing={analyzing}
                  onDownload={() => onDownload(cv)}
                  onAnalyze={() => onAnalyze(cv)}
                  onViewAnalysis={cv.latestAnalysis && onViewAnalysis ? () => onViewAnalysis(cv) : undefined}
                  onDelete={() => onDelete(cv)}
                />
              ))}
            </ul>
            {total > list.pageSize && (
              <nav aria-label="CV pages" className="cm-cv-pagination">
                <span>Page {page} of {Math.ceil(total / list.pageSize)}</span>
                <div>
                  <Button size="sm" variant="secondary" aria-label="Previous CV page" disabled={page <= 1 || busy} onClick={() => onPageChange(page - 1)}><ArrowLeft size={15} aria-hidden="true" /><span>Previous</span></Button>
                  <Button size="sm" variant="secondary" aria-label="Next CV page" disabled={page * list.pageSize >= total || busy} onClick={() => onPageChange(page + 1)}><span>Next</span><ArrowRight size={15} aria-hidden="true" /></Button>
                </div>
              </nav>
            )}
          </>
        ) : list ? (
          <div className="cm-cv-empty-state">
            <span className="cm-cv-empty-state__illustration"><FileStack size={26} aria-hidden="true" /></span>
            <p className="cm-cv-eyebrow">A fresh start</p>
            <h3>No CVs yet.</h3>
            <p>Your documents will appear here once uploaded. They stay private, and you choose if a CV is sent to an external AI provider for analysis.</p>
            <Button variant="secondary" onClick={onUploadFirst}><Upload size={16} aria-hidden="true" /> Upload your first CV</Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
