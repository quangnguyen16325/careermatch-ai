# Immersive product homepage

Updated 2026-11-24. The public homepage now introduces CareerMatch through an original, lightweight CV → extracted evidence → opportunity story. It uses a bright paper/silver palette, large system-sans typography, green CareerMatch actions, and a native CSS 3D document; no Apple assets, external fonts, video or new runtime packages are required.

## Try it

Open the local demo homepage and refresh cached tabs. The prepared stack uses `http://localhost:15147/`; the configured domain remains `http://careermatch.test:8088/` after hosts setup. All public and protected links still lead to the actual sign-in, registration, Student, Employer, Admin and job-discovery pages.

- The opening scene shows a layered CV with floating skill cards.
- Choose **How it works** or scroll down. On desktop, the illustration stays beside three chapters and changes as each chapter enters the central viewport region.
- The **Your CV / Your skills / Your next role** buttons also select each scene. They support keyboard focus and native button activation, and report the selected state.
- Mobile and tablet use regular stacked content and manual scene controls. They do not force desktop scroll behavior into a small viewport.
- With reduced motion enabled, scroll-driven movement, sticky illustration and transitions are disabled. All narrative text, controls and application entry points remain available. Changing the system preference while the page is open also works.

The preview is explicitly labelled synthetic/illustrative. Selecting scenes never sends CV text, calls an AI service or changes application data. Actual analysis results and job listings continue to come from the existing workspaces, not from the decorative model.

## Implementation

The homepage styles are scoped to `product-home` and its illustration classes; workspace forms and API behavior are unchanged. `ProductScene` supplies a finite DOM illustration using perspective, layered surfaces and transform transitions. `useProductMotion` uses IntersectionObserver to choose desktop chapters and a single requestAnimationFrame only when a native scroll/resize event needs a hero update. There is no timer, continuous render loop, scroll interception or WebGL context. Observers, media-query listeners, scroll listeners and pending frames are cleaned up on unmount or motion/viewport preference changes.

The light palette uses paper `#f6f7f9`, ink `#17212c`, secondary text `#5c6672` and accent `#007c5a`. The responsible-AI section uses a dark `#131d24` surface with light text. The document preview is decorative and hidden from assistive technology; the surrounding narrative and control status supply the accessible explanation. Numbered control labels stay stable when the visible number is omitted on narrow screens.

## Verification

`apps/web/e2e/immersive-homepage.e2e.ts` covers the live route links, desktop observer-driven scene changes, keyboard selection, absence of preview API calls, reduced-motion behavior and dynamic preference changes, plus 320px/375px, tablet and landscape layouts. It captures desktop, story, mobile and mobile-story screenshots under `apps/web/test-results/product-home-*.png`. Docker CI runs it with the existing workflow suite and uploads those screenshots as `product-homepage-proof`.

For a read-only preview test against an isolated production frontend:

```bash
pnpm --filter web build
pnpm --filter web exec vite preview --host 127.0.0.1 --port 15149
# In another terminal:
E2E_DISPOSABLE=1 E2E_BASE_URL=http://localhost:15149 pnpm --filter web test:e2e immersive-homepage.e2e.ts
```

Use the normal local/demo Docker stack for authentication and API workflows; the standalone Vite preview command above serves static pages only.
