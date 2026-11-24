# Spatial UI upgrade review

Reviewed the contributor's homepage, authentication surfaces, workspace styling,
clean URLs, metadata and web response headers on 2026-11-24.

## Corrections made during review

- Keep independent animation frames for both interactive scene surfaces; cancel
  pending work and remove transforms when reduced motion is enabled.
- Restore focus to the mobile menu button after Escape closes the menu.
- Preserve the complete query string and recovery fragment through legacy HTML
  redirects. A regression test failed before the query parsing correction.
- Describe implemented consent and CV deletion controls accurately. Full account
  erasure and legal compliance certification are not available in this interface.
- Clear origin storage/cache only after successful, origin-validated logout.
  Continue expiring the scoped refresh cookie explicitly. Three HTTP regression
  tests failed before this correction and pass afterwards. Avoid the wider
  registered-domain cookie clearing described in the
  [MDN header reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Clear-Site-Data).

## Validation

- Frontend unit suite: 75 files, 480 tests passed.
- API HTTP suite: 162 tests passed; API typecheck passed.
- Production frontend build passed.
- Disposable Docker stack: all 29 browser workflow tests passed, including the
  new redirect, mobile focus/FAQ and independent motion regression tests.
- Static preview: all 8 homepage and spatial upgrade browser checks passed.
- Local demo host smoke: all 10 checks passed, including the legacy redirect.

The local demo uses the configured mock AI. These checks do not establish live
provider availability or real AI extraction/recommendation quality.
