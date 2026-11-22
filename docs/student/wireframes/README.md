# Student wireframes and navigation prototype — CM-050

The actual design artifact is [index.html](index.html), a dependency-free, offline, interactive low-fidelity prototype. It replaces the unfilled Figma references; no Figma deliverable is claimed. Open the HTML file directly in a browser, or from the repository root run:

```bash
python3 -m http.server 8088 --directory docs/student/wireframes
```

Then open `http://localhost:8088`. Choose any ST-01–ST-20 screen from the index. On mobile the screen index scrolls horizontally. The state selector exposes Ready, Loading, Empty, Network error, Access denied and Success without requiring a backend. `?screen=16` opens Job detail directly.

## Included screens and flow variants

- ST-01–ST-05: sign-in, Student registration, email link verification, password recovery and password reset.
- ST-06–ST-09: dashboard, career profile, profile form and confirmed-skill editor.
- ST-10–ST-13: private CV list, upload, analysis progress and extracted-skill confirmation.
- ST-14–ST-17: job search, filters, job detail and explainable advisory match evidence.
- ST-18–ST-20: application tracking, interview response and notifications.
- ST-14 includes a Saved jobs view and its empty state.
- ST-16 includes an application confirmation dialog linking to ST-18.
- ST-18 includes a withdrawal confirmation variant.
- ST-19 includes accept/decline confirmations linking back to tracking.
- ST-20 links notification content to its authorized application or invitation.

Buttons link the profile, CV, search, application and notification journeys. Profile/account form submissions demonstrate navigation only. Local upload checks demonstrate extension and size feedback without transmitting a file; server-side content validation remains mandatory. The prototype uses synthetic records, never performs fetch requests and does not save real business state. A design success-state control is not evidence that a product operation exists.

## Responsive and accessibility decisions

Desktop uses a screen index and two-column detail/evidence layout. At 760 px the content becomes one column; the index stays available above it. Input controls have explicit visible labels and a minimum 44 px touch target. Keyboard focus is visible; confirmation dialogs use native modal semantics and Escape. The hierarchy uses headings, cards, labels and status text so state is not communicated only by color.

No private CV key/path is drawn. Job application text explicitly states that the current Application API has no bound CV field. AI evidence never performs an application or hiring action. Empty, unavailable and failed states are distinct; failed mutations must retain last confirmed data in the implementation.

## Verification and visual evidence

On 2026-11-22, Chromium exercised all 20 screens at 1440 px and 390 px, each through all six states: 240 screen/viewport/state combinations. No JavaScript errors or horizontal document overflow occurred. The application confirmation navigated ST-16 → ST-18; an invalid TXT upload displayed a format error. Desktop and mobile renders were visually inspected.

- [Desktop job detail](screenshots/job-detail-desktop.png)
- [Mobile job detail](screenshots/job-detail-mobile.png)

These screenshots show wireframes, not production UI. Implemented Employer/Admin screenshots and actual workflow tests are documented separately under `docs/demo` and `docs/qa`.
