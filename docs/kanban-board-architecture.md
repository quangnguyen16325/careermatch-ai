# CareerMatch AI — Kanban Board Architecture

## Trạng thái tài liệu

Tài liệu này ghi lại phương án frontend Kanban dựa trên Prisma schema, controllers, DTO, services và các luồng frontend đang có tại thời điểm khảo sát. API prefix được cấu hình là `/api/v1`. GitHub Issue của Kanban chưa được xác minh; các yêu cầu trong tài liệu đến từ phạm vi đã thống nhất trong nhóm. Docker Engine bị sandbox từ chối quyền truy cập, vì vậy chưa thể đối chiếu image đang chạy với source hoặc xác minh trạng thái container. Không dùng dữ liệu giả trong production để thay thế API.

## 1. Mục tiêu và phạm vi

Kanban cung cấp cách nhìn trực quan về vòng đời hồ sơ ứng tuyển cho Student và Employer. Đây là một cách trình bày dữ liệu `Application` hiện có, không phải một workflow lưu trữ mới. Thao tác trên board phải gọi các API nghiệp vụ hiện có; backend tiếp tục là nguồn quyết định cuối cùng cho quyền, trạng thái hợp lệ, lịch sử, thông báo và kết quả tuyển dụng.

Trong phạm vi này không tạo bảng Kanban, không thay đổi Prisma/migration, không thêm `ApplicationStatus`, không thêm API PATCH trạng thái dùng chung, không thay thế các API hiện hữu, không mở rộng quyền Admin và không xem Saved Jobs là một trạng thái ứng tuyển. Không giả định có socket/realtime event chuyên biệt cho board. Bộ lọc toàn dataset chỉ được cung cấp khi endpoint có contract tương ứng.

## 2. Vai trò và quyền hạn

| Vai trò | Khả năng trong luồng Kanban | Ràng buộc |
| --- | --- | --- |
| Student | Xem các đơn của chính mình, lịch sử, lịch phỏng vấn; rút đơn khi trạng thái cho phép; phản hồi lời mời phỏng vấn qua API hiện có. | API suy ra Student từ session. Không được tự chuyển đơn sang REVIEWING, SHORTLISTED, INTERVIEW, ACCEPTED hoặc REJECTED. Không rút đơn đang ở INTERVIEW; API từ chối trường hợp này. |
| Employer | Xem applications của job thuộc company mình; tìm/lọc/phân trang; dùng các hành động review, shortlist, interview scheduling, accept/reject khi transition hợp lệ. | Employer identity và company ownership được kiểm tra backend. Không gửi owner ID như một cách xác định quyền. |
| Admin | Backend có một số route nghiệp vụ cho phép role ADMIN. | Kanban này không mở rộng hoặc quảng bá quyền Admin; giao diện Employer không cung cấp quyền hay hành động Admin. |

Các quyền ở giao diện chỉ hỗ trợ UX. Backend authorization và kiểm tra ownership vẫn là ranh giới bảo mật.

## 3. Kiến trúc và phần có thể tái sử dụng

### Frontend hiện có

- Student application tracking: `features/student/applications/studentApplicationApi.ts`, data/provider và `StudentApplicationsPage`; dữ liệu có status, history và interviews, tải theo trang.
- Student Saved Jobs: `features/jobs/savedJobsApi.ts` và `SavedJobsPage`; là workflow riêng.
- Employer Applicant Ranking: `features/employer/applicants/ApplicantRankingPage.tsx`, `applicantDataSource.ts`, `recruitmentApi.ts`, query/types và các component chi tiết. Các entry `/applicants` và `/candidates` hiện dùng trang API-backed này.
- Candidate detail: `candidateDetailDataSource.ts`, `CandidateDetailPreviewPage.tsx`, `CandidateDetailDialog.tsx` và `candidateWorkflowActions.ts`.
- Interview workspace: `InterviewWorkspacePage.tsx`, `interviewDataSource.ts` với `BackendInterviewWorkspace`.
- `CandidateManagementPage.tsx` cùng `mockCandidates.ts` là luồng legacy cô lập; không phải nguồn dữ liệu cho các entry production hiện tại. Không cần xóa trong đợt đầu nếu còn tham chiếu/import.

Kanban nên gọi qua API/data-source abstractions hiện có hoặc mở rộng chúng có mục tiêu. Tránh tạo một bộ API client/DTO thứ hai cho cùng tài nguyên. Candidate detail và Interview Workspace tiếp tục là các màn hình/workflow đích, không nhúng lại toàn bộ nghiệp vụ của chúng vào board.

### Backend

`ApplicationsController` và `ApplicationsService` quản lý danh sách, chi tiết và các mutation ứng tuyển. `ApplicationStatusHistory` ghi trạng thái; services dùng kiểm tra chuyển trạng thái có điều kiện và thực hiện side effects trong transaction phù hợp. `InterviewsController`/`InterviewsService` quản lý lịch mời và phản hồi phỏng vấn. Notifications được lưu trong database; tài liệu hiện tại không xác nhận một event realtime Kanban riêng.

## 4. API contract đã xác nhận

Tất cả đường dẫn dưới đây được tính sau prefix `/api/v1`. Các list API trả `{ data, meta: { total, page, pageSize, totalPages } }` theo contract/response implementation hiện tại.

| Method và route | Vai trò | Query/body và mục đích |
| --- | --- | --- |
| `GET /applications/my` | STUDENT | Query `page` (mặc định 1, min 1), `pageSize` (mặc định 10, 1–50), `status` (ApplicationStatus). Trả applications của session Student cùng status, history và interviews. |
| `GET /applications` | EMPLOYER hoặc ADMIN theo controller; Employer service giới hạn theo company | Query `jobId`, `status`, `page`, `pageSize`, `search`. `pageSize` tối đa 50; `search` được xử lý theo DTO/service hiện có. Employer list có thứ tự `submittedAt` giảm dần. UI Employer phải gắn với job/company đã được tải và được backend cho phép. |
| `GET /jobs/:jobId/applications` | Employer job-scoped route nếu được cấu hình trong JobsController | Query tương ứng với employer applications. Dùng khi cần ranh giới query theo job; xác nhận DTO/controller hiện tại trước khi gọi từ UI mới. |
| `GET /applications/:id` | Student/Employer/Admin theo controller/service ownership checks | Chi tiết application. Dùng cho Candidate Detail; chỉ hiển thị trường response thực sự có. |
| `POST /applications/:id/withdraw` | STUDENT | Body `WithdrawApplicationDto`; rút application của chính Student nếu transition cho phép. `INTERVIEW` active bị từ chối. |
| `POST /applications/:id/review` | EMPLOYER/ADMIN theo controller | `ReviewCandidateDto`; chuyển sang REVIEWING nếu transition hợp lệ. |
| `POST /applications/:id/shortlist` | EMPLOYER/ADMIN theo controller | `ShortlistCandidateDto`; chuyển sang SHORTLISTED nếu transition hợp lệ. |
| `POST /applications/:id/accept` | EMPLOYER/ADMIN theo controller | `AcceptApplicationDto`; kết quả ACCEPTED theo transition hợp lệ, hiện chỉ từ INTERVIEW. |
| `POST /applications/:id/reject` | EMPLOYER/ADMIN theo controller | `RejectApplicationDto`; chuyển REJECTED theo transition hợp lệ. |
| `POST /applications/:id/outcome` | EMPLOYER/ADMIN theo controller | `HiringOutcomeDto`; kết quả cuối ACCEPTED/REJECTED, phải tuân theo trạng thái backend hiện tại. |
| `POST /applications/:applicationId/interviews` | EMPLOYER/ADMIN theo controller | `ScheduleInterviewDto`; tạo lời mời. Hỗ trợ application SHORTLISTED hoặc INTERVIEW; khi tạo từ SHORTLISTED, service chuyển application sang INTERVIEW. |
| `GET /applications/:applicationId/interviews` | STUDENT/EMPLOYER/ADMIN theo service ownership | Danh sách lịch của application. |
| `POST /interviews/:id/accept`, `/decline` | STUDENT | Phản hồi lời mời PROPOSED của chính mình; decline có DTO riêng. |
| `POST /interviews/:id/cancel` | EMPLOYER/ADMIN theo controller | Hủy lịch theo trạng thái và ownership hợp lệ. |
| `GET /saved-jobs?page&pageSize` | STUDENT | Danh sách Saved Jobs phân trang; pageSize DTO tối đa 100. Đây không phải application lane. |
| `POST /saved-jobs/:jobId`, `DELETE /saved-jobs/:jobId` | STUDENT | Lưu/gỡ một job; API xác định Student từ session. |

Các route mutation trên là route nghiệp vụ riêng. Không thay bằng `PATCH /applications/:id/status` hoặc tự tạo endpoint mới. Backend là chuẩn cho response/error; client không tự cập nhật trạng thái như thể mutation đã lưu trước khi nhận xác nhận.

## 5. Trạng thái và mapping sang lane

Prisma `ApplicationStatus` gồm `SUBMITTED`, `REVIEWING`, `SHORTLISTED`, `INTERVIEW`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`. Lane là projection UI, không được persist thành trạng thái riêng.

| ApplicationStatus | Employer board | Student board | Ghi chú |
| --- | --- | --- | --- |
| `SUBMITTED` | New / Submitted | Submitted | Đơn mới. |
| `REVIEWING` | Reviewing | Reviewing | Nhà tuyển dụng đang xem xét. |
| `SHORTLISTED` | Shortlisted | Shortlisted | Có thể tạo lịch phỏng vấn qua API. |
| `INTERVIEW` | Interview | Interview | Được đưa vào trạng thái này bởi luồng tạo interview; không phải thao tác kéo thả tùy ý. |
| `ACCEPTED` | Decision / Accepted | Completed / Accepted | Trạng thái cuối. |
| `REJECTED` | Decision / Rejected | Completed / Rejected | Trạng thái cuối. |
| `WITHDRAWN` | Không hiển thị trong active lanes; có thể được lọc/xem ở closed history nếu API/UI hỗ trợ | Withdrawn | Trạng thái cuối do Student rút. Employer list không nên giả định có lane query toàn cục cho trạng thái này. |

Board có thể nhóm ACCEPTED/REJECTED trong một decision lane nhưng phải giữ badge và dữ liệu status riêng. Không gộp các trạng thái cuối thành status giả. Saved Jobs hiển thị ở Saved Jobs riêng và không tạo lane/`ApplicationStatus` mới.

## 6. Ma trận chuyển trạng thái

| Từ | Hành động hợp lệ theo backend | Vai trò và cách gọi |
| --- | --- | --- |
| `SUBMITTED` | `REVIEWING`, `SHORTLISTED`, `REJECTED`; Student có thể `WITHDRAWN` | Employer dùng `/review`, `/shortlist`, `/reject`; Student dùng `/withdraw`. |
| `REVIEWING` | `SHORTLISTED`, `REJECTED`; Student có thể `WITHDRAWN` | Employer dùng `/shortlist`, `/reject`; Student dùng `/withdraw`. |
| `SHORTLISTED` | `INTERVIEW` qua tạo lịch; `REJECTED`; Student có thể `WITHDRAWN` | Employer tạo `POST /applications/:applicationId/interviews` để vào INTERVIEW; reject qua route riêng. Student withdraw chỉ khi backend cho phép. |
| `INTERVIEW` | `ACCEPTED`, `REJECTED` | Employer dùng action/hiring-outcome endpoint đúng DTO. Student không có transition withdraw trực tiếp ở trạng thái này. |
| `ACCEPTED`, `REJECTED`, `WITHDRAWN` | Không có transition ứng tuyển tiếp theo trong ma trận hiện tại | Terminal. Không render action không được backend hỗ trợ. |

Conditional status checks ở backend ngăn quyết định dựa trên trạng thái cũ; lỗi transition cần giữ dữ liệu server làm chuẩn và cho phép tải lại. Có mismatch cần lưu ý: một số UI/workspace hiện tại có thể trình bày hiring outcome tại SHORTLISTED, trong khi backend transition ACCEPTED hiện yêu cầu INTERVIEW. Không mở rộng khả năng ACCEPTED trên UI Kanban trước khi contract/backend xác nhận.

## 7. Luồng theo vai trò

### Student — theo dõi và rút đơn

1. Tải `GET /applications/my` theo `page`, `pageSize` và tùy chọn `status`.
2. Hiển thị status hiện tại, lịch sử trạng thái và interview liên quan nếu response cung cấp.
3. Cho phép rút đơn bằng `POST /applications/:id/withdraw` chỉ cho status đang hoạt động được backend chấp nhận; không cho withdraw khi có interview active/đang ở INTERVIEW.
4. Phản hồi lời mời qua interview routes hiện có. Thành công chỉ hiển thị sau response xác nhận.

### Employer — quản lý ứng viên

1. Chọn job thuộc company hiện tại; tải từng status lane bằng `GET /applications` với `jobId`, `status`, `page`, `pageSize` và `search` theo nhu cầu.
2. Mở Candidate Detail từ application; không thay thế trang/đối thoại chi tiết hiện có.
3. Thực hiện review, shortlist, reject, schedule interview và final outcome qua endpoint tương ứng, sau đó refresh lane/list từ API.
4. Khi từ SHORTLISTED, tạo interview để chuyển sang INTERVIEW; đây không phải một lệnh chuyển trạng thái tổng quát.

### Saved Jobs

Saved Jobs là quan hệ `SavedJob` độc lập giữa Student và Job. Lưu/gỡ job không tạo application và không thay đổi `ApplicationStatus`. UI tiếp tục dùng saved-jobs API/workspace.

## 8. Tải dữ liệu theo lane và giới hạn lọc

Employer list API hỗ trợ `jobId`, `status`, `page`, `pageSize`, `search`; một query mỗi lane tạo tải độc lập, phù hợp với pagination server-side. Student list hỗ trợ pagination và một `status` cụ thể. Không tải một page nhỏ rồi trình bày như thể đó là toàn bộ dataset. Không áp dụng score filter hoặc lọc tổng dataset phía client trên page hiện tại khi server không cung cấp contract tương ứng.

Lane cần trạng thái riêng cho loading/empty/error/retry, query/page và request generation. Khi filter/status/job thay đổi, hủy request cũ nếu transport hỗ trợ hoặc bỏ qua stale response; chỉ dữ liệu query mới nhất được render. Khi mutation thành công, tải lại các lane cần thiết; nếu refresh thất bại, phân biệt mutation đã được server xác nhận với list chưa refresh. Clamp/điều chỉnh page khi total thay đổi và giữ search/filter hiện tại khi retry.

Do chưa có Kanban-specific realtime contract, dữ liệu được đồng bộ bằng fetch/refetch theo thao tác và các cơ chế refresh hiện có. Có thể xem xét notification đã lưu/socket subsystem trong phạm vi phù hợp, nhưng không coi notification là đồng bộ board tức thời và không khẳng định WebSocket hỗ trợ application lane updates.

## 9. Ownership, audit, history và notification

- Request phải dùng authentication client/session hiện có; không gửi token/owner identity tự định nghĩa.
- Student list/detail/mutation phải giới hạn theo student của session.
- Employer service kiểm tra company profile và job thuộc company của Employer. Không cho client tự chọn application để vượt qua ownership.
- Admin không được nhận thêm UI/actions bởi tài liệu hoặc board này.
- Chỉ mutation backend hợp lệ được ghi `ApplicationStatusHistory`/audit theo service. UI không tự ghi history hoặc dựng lịch sử giả.
- Các luồng review, shortlist, withdraw, interview và outcome có side effects notification theo implementation. Chỉ thông báo thành công sau khi API xác nhận; lỗi hoặc transition conflict cần thông báo rõ và cung cấp reload/retry phù hợp.

## 10. Loading, empty, lỗi và concurrent update

- Loading: skeleton/indicator theo board hoặc lane, không che toàn màn hình khi một lane đang tải lại.
- Empty: thông báo riêng cho chưa có application, lane không có kết quả với filter hiện hành và Saved Jobs rỗng.
- Error: hiển thị lỗi API có thể hành động và nút Retry; không thay bằng mock fixtures.
- Mutation: disable hành động đang gửi, ngăn double-submit, không optimistic-confirm trạng thái. Có thể giữ card ở lane nguồn cho đến response.
- Concurrent update: backend transition có điều kiện là thẩm quyền cuối. Khi conflict/invalid state, báo dữ liệu đã thay đổi và tải lại từ server; không ghi đè response mới bằng request cũ.
- Retry: giữ job, status, search và page. Không tự retry mutation có kết quả không chắc chắn.

## 11. Drag-and-drop và accessibility

Employer board hỗ trợ kéo thẻ bằng HTML Drag and Drop API, không thêm dependency. Drop chỉ được nhận trong cùng job và chỉ khi `getEmployerTransition` cho phép. Thả hợp lệ không tự cập nhật status: các hành động Review/Shortlist/Accept/Reject mở Candidate Detail với action đã chọn để Employer xem, nhập ghi chú/lý do và xác nhận qua mutation nghiệp vụ hiện có. SHORTLISTED → INTERVIEW mở Interview Workspace để tạo lịch. Card chỉ đổi lane sau khi response backend được tải lại; drop cùng lane, khác job hoặc chuyển trạng thái không hợp lệ không gọi mutation.

Phương án không dùng chuột là mở Candidate Detail từ card bằng keyboard và dùng các nút hành động hiện có. Board region có thể nhận focus; Arrow Left/Right di chuyển focus giữa các lane. Thẻ terminal không draggable. Drag status không có hiệu lực cho Student. Trên mobile, dùng action link/button, không phụ thuộc touch drag. Các lane cuộn ngang trong vùng có accessible name riêng.

## 12. Responsive

Desktop có thể hiển thị nhiều lane song song; tablet/mobile cần giới hạn scroll trong vùng board hoặc chuyển sang từng lane, không tạo horizontal overflow toàn ứng dụng. Cards cho phép wrap/truncate nội dung dài, controls dùng được bằng touch, detail/action dialogs vừa viewport và không che nội dung. Responsive behavior phải được đo bằng browser ở các viewport đại diện; không tuyên bố đã xác minh trực quan nếu chưa chạy.

## 13. Kế hoạch kiểm thử

- **Unit:** status-to-lane mapping; transition/action matrix; query serialization; paging boundaries; stale-response suppression; mutation payload/state handling.
- **Integration/component:** Student API loading/status/history/withdraw constraints; Employer per-job/per-lane server query; action success/failure and refresh; Saved Jobs separation; permissions and error/retry states.
- **E2E:** Student tracks applications and withdraws only where allowed; Employer navigates from job to applicant lanes/detail; valid actions and interview scheduling; refresh persistence; empty/error/retry and responsive/keyboard paths. E2E phải dùng backend disposable/fixtures hợp lệ, không giả lập “đã lưu” bằng frontend mock.
- Theo test harness thật của repo; không tuyên bố browser/E2E đã chạy nếu chưa thực thi.

## 14. Kế hoạch triển khai 13 commit

1. `docs(kanban): document architecture and backend contracts` — tài liệu hiện tại; không sửa source/schema.
2. `feat(web): define kanban status mapping` — mapping thuần và unit tests.
3. `feat(web): add accessible kanban board primitives` — lane/card/toolbar primitives dùng shared design system.
4. `feat(web): build student application tracking board` — trình bày application tracking API hiện có.
5. `feat(web): keep saved jobs separate from applications` — bảo toàn Saved Jobs như workflow độc lập, chỉ sửa nếu UI consolidation cần thiết.
6. `feat(web): add student application board filters` — status/query controls theo API thực có.
7. `feat(web): load employer applications by status lane` — per-job/per-status paging qua API hiện có.
8. `feat(web): build employer application kanban` — board theo job và server data.
9. `feat(web): connect kanban cards to candidate workflows` — tái sử dụng detail/interview navigation.
10. `feat(web): enforce valid employer application actions` — gọi route nghiệp vụ theo transition; không API status chung.
11. `feat(web): add accessible application lane interactions` — keyboard/touch trước; DnD chỉ sau khi xác minh dependency và có kiểm thử.
12. `fix(web): handle kanban refresh and concurrent updates` — stale requests, retries, mutation confirmation và page bounds.
13. `test(web): verify kanban workflows and document QA` — regression/E2E phù hợp và cập nhật giới hạn/hướng dẫn.

Mỗi commit chỉ được tạo khi có thay đổi thực chất, độc lập và kiểm tra phù hợp; có thể gộp/bỏ mục nếu code hiện tại đã đáp ứng để tránh commit hình thức.

## 15. Rủi ro và giới hạn hiện tại

1. GitHub Issue chưa được truy cập/xác minh; cần đối chiếu acceptance criteria chính thức trước khi triển khai hành vi chưa được nêu trong phạm vi đã duyệt.
2. Docker Engine bị sandbox chặn quyền truy cập; chưa thể kiểm tra container/image đang chạy hoặc so sánh với source hiện tại.
3. Không có API status PATCH tổng quát; các thao tác phải giữ từng endpoint và DTO nghiệp vụ riêng.
4. Hiring outcome UI hiện có dấu hiệu cho phép thao tác trước trạng thái mà backend chấp nhận; phải kiểm thử/đối chiếu và không mở rộng hành động cho đến khi thống nhất.
5. Match score/evidence có thể cần job-scoped employer query; không tự tính score ở frontend và không lọc score toàn dataset khi API chưa hỗ trợ.
6. API list phân trang nên lane count chỉ chính xác theo `meta`, không suy từ cards đã tải.
7. Không có xác nhận realtime cho ApplicationStatus; cần refresh/refetch có kiểm soát.
8. Candidate legacy mock module còn trong source nhưng hiện không phải entry production; xóa chỉ sau khi rà soát toàn bộ import/dependency.
9. Native HTML drag-and-drop hỗ trợ desktop pointer; touch users dùng keyboard-accessible detail/action links. Browser-level DnD/mobile QA vẫn cần xác minh trong môi trường E2E.

## 16. Triển khai hiện tại và hướng dẫn QA

- Student Applications có List/Kanban toggle trên cùng trang và cùng dữ liệu `StudentApplicationsProvider`; có tìm kiếm cục bộ theo title/company/location trên danh sách đã tải đầy đủ, lọc nhóm trạng thái hiện có và sắp xếp activity mới nhất. Đây không phải server search.
- Saved Jobs được tải riêng bằng `GET /saved-jobs` với pagination, retry/error/empty states; chúng không thuộc application lanes. Trang Saved Jobs độc lập vẫn được giữ nguyên.
- Employer Applicant Ranking có List/Kanban toggle. Board scope theo job đã chọn, gửi status/search/page/pageSize qua `GET /applications`, dùng `meta.total` và phân trang độc lập từng lane. Match score/evidence chỉ lấy từ backend.
- Candidate cards liên kết tới Candidate Detail và Interview Workspace hiện có. Drop workflows chỉ chọn flow/action; confirmation và lưu vẫn do form hiện tại và API backend thực hiện.
- Unit checks: `pnpm --filter web exec vitest run src/features/kanban src/features/student/applications/studentApplicationBoard.test.ts src/features/employer/applicants/employerKanbanData.test.ts`.
- Chạy toàn frontend: đặt `VITE_API_URL=/api/v1` chỉ trong process PowerShell khi local `.env` khiến API client tests nhận sai base URL, rồi chạy `pnpm --filter web test`, `pnpm --filter web typecheck`, `pnpm --filter web lint`, `pnpm --filter web build`.
- Playwright yêu cầu `E2E_DISPOSABLE=1` và localhost stack disposable. Không chạy E2E trên database local không xác minh được là disposable. Docker Engine hiện bị sandbox chặn; E2E/full-stack và kiểm thử trực quan chưa xác minh trong sandbox.
- Không có thay đổi API/backend, Prisma, migration hoặc database. Không có realtime application-status event được giả định.

### Commit delivery record

1. `docs(kanban): document architecture and backend contracts`
2. `feat(kanban): define application lane mapping`
3. `feat(kanban): add accessible shared board primitives`
4. `feat(student): add application tracking kanban view`
5. `feat(student): show saved jobs separately on tracking board`
6. `feat(student): add tracking board search and filters`
7. `feat(employer): load applications by pipeline lane`
8. `feat(employer): add job-scoped applicant kanban`
9. `feat(employer): link pipeline cards to candidate workflows`
10. `feat(employer): enforce valid application pipeline actions`
11. `feat(kanban): add keyboard-accessible lane interactions`
12. `fix(kanban): reconcile failed and concurrent lane updates`
13. `test(kanban): verify workflows and document limitations`

The official Kanban GitHub Issue was not verified in this environment. This document describes only the backend contracts and frontend behavior confirmed from the repository; E2E and visual QA must be completed in a disposable browser stack before claiming full Definition of Done.

## Tham chiếu source chính

- `apps/api/prisma/schema.prisma`
- `apps/api/src/applications/applications.controller.ts`, `applications.service.ts`, `dto/query-applications.dto.ts`, `dto/query-job-applications.dto.ts`
- `apps/api/src/interviews/interviews.controller.ts`, `interviews.service.ts`, `dto/schedule-interview.dto.ts`
- `apps/api/src/jobs/saved-jobs.controller.ts`, `dto/query-saved-jobs.dto.ts`
- `docs/recruitment-api.md`, `docs/recruitment-state-transitions.md`, `docs/testing/recruitment-state-matrix.md`
- `apps/web/src/features/student/applications/`, `features/jobs/savedJobsApi.ts`
- `apps/web/src/features/employer/applicants/`, `features/employer/candidate-detail/`, `features/employer/interviews/`
- `apps/web/src/features/employer/candidates/pages/CandidateManagementPage.tsx` and `mockCandidates.ts` (legacy-only reference)
