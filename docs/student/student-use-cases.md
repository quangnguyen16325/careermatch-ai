# Student Use Cases – CareerMatch AI

## 1. Document Information

- Project: CareerMatch AI
- Module: Student
- Issue: CM-049 – Specify Student use cases and exception flows
- Document Type: Use Case Specification
- Version: 1.1 — required journey coverage completed 2026-11-22

## 2. Actors

| Actor | Description |
|---|---|
| Student | Owns a career profile, explores jobs and manages applications |
| System | CareerMatch AI application |
| AI Service | Advisory CV and skill-analysis service |

## 3. Use Case Specifications

### UC-ST-09: Upload CV

**Actor:** Student

**Description:** Student uploads a CV to the CareerMatch AI platform for storage and future analysis.

**Preconditions:**
- Student has an authenticated and active account.
- Student has access to the CV management feature.
- Student has a CV file available on their device.

**Trigger:**

Student selects the Upload CV action.

**Main Flow:**

1. Student opens the CV Management page.
2. System displays the CV management interface.
3. Student selects the Upload CV button.
4. System opens the file selection dialog.
5. Student selects a CV file.
6. System validates the file format and file size.
7. System sends the file to the Backend.
8. Backend validates the file and Student ownership.
9. Backend stores the CV securely.
10. Backend returns CV metadata.
11. System displays the uploaded CV in the CV list.

**Alternative Flows:**

- A1: Student cancels the file selection. The system returns to the CV Management page without uploading.
- A2: Student uploads another valid CV. The system processes the new file independently.

**Postconditions:**
- The CV is stored securely.
- CV metadata is available to the Student.
- The CV can be selected for analysis.

**Related Issues:** CM-056, CM-057

---

### UC-ST-11: Analyze CV

**Actor:** Student, System, AI Service

**Description:** Student requests the system to analyze an uploaded CV and extract relevant skills.

**Preconditions:**
- Student is authenticated and active.
- Student owns the selected CV.
- The CV has been uploaded successfully.

**Trigger:**

Student selects the Analyze CV action.

**Main Flow:**

1. Student opens the CV Management page.
2. Student selects an uploaded CV.
3. Student selects Analyze CV.
4. System sends an analysis request to Backend.
5. Backend verifies CV ownership and analysis eligibility.
6. Backend creates an analysis job.
7. AI Service processes the CV content.
8. Backend validates and stores the analysis result.
9. System retrieves the analysis status.
10. System displays the extracted skills and analysis result.

**Alternative Flows:**

- A1: Analysis is still processing. System displays the processing status.
- A2: Analysis fails. System displays an error and allows retry when eligible.
- A3: Analysis is already processing. System informs Student that another analysis cannot be started concurrently.

**Postconditions:**
- The analysis result is stored when successful.
- Student can view the extracted skills.

**Related Issues:** CM-057
## 4. Scope and implementation traceability

Revision: 2026-11-22. This is a requirements specification, not proof that every Student screen or API has been implemented. CM-049 covers profile completion, CV upload, job search, saved jobs, application and withdrawal. CV analysis is a supporting use case. Existing recruitment contracts are documented in [recruitment-api.md](../recruitment-api.md); state rules are implemented in `apps/api/src/recruitment/recruitment-transitions.ts`. Profile/CV/analysis user journeys below remain target behavior until their corresponding APIs and Student UI pass integration tests. A wireframe is a design artifact, not an implemented screen.

Common preconditions for protected actions: an authenticated, active STUDENT account; the server derives Student identity from the session, never a submitted owner ID. Anonymous requests return 401; wrong-role or cross-owner requests fail with 403 or a non-disclosing 404. A failed request must not display a saved result. An uncertain mutation outcome requires reading server state before retrying.

### UC-ST-01: Complete and maintain a career profile

**Actor/trigger:** Student opens Profile and chooses Edit profile. **Preconditions:** active Student session and an owned profile, or an explicit first-profile creation flow.

**Main flow:**

1. Load the current owned profile and skill catalog; show loading rather than an empty editable form.
2. Student reviews name, headline, biography, location, graduation year and career goal. Fields unavailable in the API must not appear as saved data.
3. Student selects standardized skills, removes duplicates and reviews the resulting skill list. AI suggestions require explicit confirmation.
4. Validate required fields, supported lengths and year bounds against the eventual profile DTO. Proposed limits are not treated as existing server guarantees.
5. Submit only editable fields and show a pending state that prevents duplicate saves.
6. Server authorizes ownership, validates and persists the update atomically. Reload the response and show the saved profile.

**Alternatives/exceptions:** Cancel discards the draft after a dirty-form confirmation. Invalid fields retain input with inline errors and focus the first error. Catalog failure permits retry without silently clearing existing skills. Expired session preserves only non-sensitive unsaved text in memory. Network failure retains the draft and marks saving unconfirmed. Concurrent edits require reloading server values before resubmission; do not silently overwrite another update.

**Postconditions:** server profile reflects the confirmed edit, no other Student changes, and an unsuccessful save never reports completion. **Acceptance:** reload preserves valid fields; another Student's ID cannot change ownership; repeated selections do not duplicate skills; failed saves retain input. Delivery trace: CM-051–CM-055; wireframes ST-07–ST-09.

### UC-ST-02: Search and inspect published jobs

**Actor/trigger:** Student enters Job search. **Preconditions:** browsing access according to the public Jobs API; protected actions still require a Student session.

**Main flow:**

1. Load published jobs with pagination through `GET /api/v1/jobs`.
2. Student enters supported text/category/location/work-mode filters and submits or changes filters.
3. Reset pagination when filters change; ignore responses from superseded searches.
4. Render job title, company, location and publication details from the response, preserving query/filter values.
5. Student opens `GET /api/v1/jobs/:id` to review description and required skills. A match score is displayed only when supplied with evidence; absence is “Not available”, never zero.
6. Offer Save and Apply only when the job's current state and Student role permit them.

**Alternatives/exceptions:** no results gives a clear-filters action; failed fetch retains the search and offers Retry; an unpublished/deleted job gives an unavailable detail state. Recheck availability at mutation time even if the list was loaded earlier. Do not show private drafts from Employer endpoints. **Postconditions:** no business state changed by browsing. **Acceptance:** filters and pagination produce server results; no-result and unavailable states are distinct; reopening a result uses the correct job ID. Trace: ST-14–ST-17, Jobs controller and CM-058–CM-060.

### UC-ST-06: Review ranked job recommendations

**Actor/trigger:** Authenticated Student opens Recommended jobs. **Preconditions:** active Student session; recommendations use only confirmed profile skills and published jobs.

**Main flow:**

1. Load `GET /api/v1/students/me/recommendations` with bounded pagination.
2. The API derives the Student identity, loads confirmed skills, and requests a validated advisory match for each unique published job.
3. Rank all eligible jobs by score descending; break ties by publication time descending and job ID ascending before paginating.
4. Display rank, the 0–100 advisory score, matched skills, missing required skills, and a plain-language match explanation.
5. Student may open job details or save a job using the existing job workflows.

**Alternatives/exceptions:** no profile prompts profile completion; no confirmed skills prompts skill completion; no published jobs shows a distinct empty state. Loading is explicit. API/AI failure shows an error and retry, never a partial success list. Invalid/duplicate results are rejected by the client contract validation. Scores are references only: they do not predict employment, guarantee an outcome, automatically reject a candidate, or make hiring decisions. **Postconditions:** browsing does not persist or mutate match data. **Acceptance:** only published jobs appear; ranking is deterministic; match evidence is consistent with the returned score; each job appears at most once. Trace: `GET /api/v1/students/me/recommendations`, CM-060.

### UC-ST-03: Save and remove a job

**Actor/trigger:** Student selects Save on a job, opens Saved jobs, or removes a saved job. **Preconditions:** Student session; saving requires an available published job.

**Main flow:**

1. Read `GET /api/v1/saved-jobs/:jobId/status` to present the current saved state.
2. Submit `POST /api/v1/saved-jobs/:jobId` with duplicate-click protection.
3. Mark the job saved only after confirmation; `GET /api/v1/saved-jobs` supplies the paginated personal list.
4. Removing a saved job uses `DELETE /api/v1/saved-jobs/:jobId` and updates the list after server confirmation.

**Alternatives/exceptions:** already saved (409) reconciles by reading status; 404 while removing reconciles the list rather than claiming an unrelated deletion. A closed job already saved remains inspectable only as permitted by the list contract, with Apply disabled. Empty saved list links back to search. API failure preserves the prior saved state; unknown outcome triggers a status reload. **Postconditions:** only the current Student's saved record changes. **Acceptance:** saved state survives reload, another Student sees their own list, repeated clicks do not create duplicates, removing does not withdraw an application. Trace: `SavedJobsController`; Saved jobs is a ST-14 view variant in CM-050.

### UC-ST-04: Submit a job application

**Actor/trigger:** Student chooses Apply from job detail. **Preconditions:** authenticated Student profile; published job; no existing application for that Student/job pair.

**Main flow:**

1. Show a confirmation with the exact job/company and optional cover letter (maximum 5,000 characters).
2. Explain which profile data is shared. The current Application API has no application-bound CV field: do not imply a selected CV will be attached or expose the latest unrelated CV.
3. Student confirms; disable duplicate submits while `POST /api/v1/applications` sends `jobId` and the optional cover letter.
4. Server derives the Student identity, rechecks job availability and uniqueness, then stores the SUBMITTED application, history and notification/audit effects in the domain transaction.
5. Show the returned application ID/status and a link to personal application tracking.

**Alternatives/exceptions:** cancel returns to detail without mutation. Existing application (409) links to the original application. Invalid cover letter (400) retains text. Job closure/deletion during confirmation prevents submission. A timeout must not be blindly retried: read `GET /api/v1/applications/my` for this job first. **Postconditions:** one application exists with SUBMITTED status and visible history; failure does not fabricate an ID. **Acceptance:** double submit cannot duplicate, reload shows the same ID, wrong-role/cross-owner requests fail, no storage key appears in responses. Trace: CM-061, CM-088; ST-16 application confirmation variant and ST-18.

### UC-ST-05: Track and withdraw an application

**Actor/trigger:** Student opens Applications and chooses Withdraw on an eligible application. **Preconditions:** active Student session and an owned application in a state permitted by the backend transition policy.

**Main flow:**

1. Load `GET /api/v1/applications/my`, then the owned detail/history for the selected ID.
2. Show SUBMITTED, REVIEWING, SHORTLISTED, INTERVIEW, ACCEPTED, REJECTED or WITHDRAWN as supplied by the server.
3. Where permitted, show Withdraw; open a confirmation explaining that this changes the current application and does not remove a saved job.
4. Student confirms an optional reason; submit `POST /api/v1/applications/:id/withdraw` once.
5. Refresh status/history after success and remove unavailable actions.

**Alternatives/exceptions:** cancel performs no mutation. Terminal applications cannot be withdrawn. An active interview may produce `CANNOT_WITHDRAW_ACTIVE_INTERVIEW`; explain that the Student must resolve the invitation through the supported flow first. If an Employer action wins a race, show the server's transition error and refresh. Network uncertainty retains the last confirmed state until a read reconciles it. Reapplication after withdrawal is not promised: the existing unique application remains unless a separate contract defines otherwise.

**Postconditions:** confirmed withdrawal is WITHDRAWN with history; no account or other application is deleted. **Acceptance:** ownership enforced, terminal/active-interview restrictions tested, failed withdrawal does not alter the visible confirmed status, reload reflects a successful withdrawal. Trace: CM-062, CM-088; ST-18 confirmation variant.

### UC-ST-06: Respond to an interview invitation

**Actor/trigger:** Student opens an invitation from Applications or Notifications. **Preconditions:** owned application and PROPOSED interview; response must satisfy server state rules.

**Main flow:** review job, local date/time/time zone, duration, location/meeting URL and instructions; explicitly accept or decline with an optional reason; confirm; submit `POST /api/v1/interviews/:id/accept` or `/decline`; reload the persisted response and remove incompatible actions. The Employer is notified by the domain workflow.

**Alternatives/exceptions:** cancelled/answered/stale invitations show current state and cannot be answered again; invalid or cross-owner IDs fail without disclosure; uncertain responses require a read before retry. An interview acceptance does not mean a job offer or hiring acceptance. **Acceptance:** duplicate/stale responses fail safely and only the owning Student may respond. Trace: CM-063, CM-090; ST-19.

## 5. CM-049 coverage and verification checklist

- Profile completion and skill confirmation: UC-ST-01; invalid fields, ownership, lost network and concurrent edits.
- CV upload: UC-ST-09; file validation, cancellation, ownership and private storage in the companion exception/rule documents.
- Job search/detail: UC-ST-02; filters, pagination, empty/unavailable/error states.
- Save/unsave: UC-ST-03; duplicates, unavailable jobs, persistence and personal scope.
- Apply: UC-ST-04; job state, duplicate application, input retention and CV privacy.
- Tracking/withdrawal: UC-ST-05; final states, active interview and concurrent Employer decision.
- Interview response: UC-ST-06; ownership and stale invitation.
- AI analysis/review: UC-ST-11; processing, failure and advisory results.

Documentation review verifies every required journey has actors, preconditions, steps, alternatives, postconditions and acceptance checks. This does not replace the implementation tests owned by the related delivery tasks. No plan date in this specification is a claim of an earlier execution date.
