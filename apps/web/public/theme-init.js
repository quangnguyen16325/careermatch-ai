(function () {
  var scheme = "light dark";
  var locale = null;
  try {
    var storedScheme = window.localStorage.getItem("color-scheme");
    if (storedScheme === "light" || storedScheme === "dark") {
      scheme = storedScheme;
    }
    var storedLocale = window.localStorage.getItem("cm-locale");
    if (storedLocale === "en" || storedLocale === "vi") {
      locale = storedLocale;
    }
  } catch {
    // Ignore storage access failures in restricted contexts.
  }

  var meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", scheme);
  } else {
    meta = document.createElement("meta");
    meta.name = "color-scheme";
    meta.content = scheme;
    document.head.appendChild(meta);
  }

  var root = document.documentElement;
  if (scheme === "light" || scheme === "dark") {
    root.dataset.theme = scheme;
  } else {
    delete root.dataset.theme;
  }

  var prefersDark =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  var resolvedDark = scheme === "dark" || (scheme === "light dark" && prefersDark);
  var themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute("content", resolvedDark ? "#0b1120" : "#f4f6fb");
  }

  if (locale) {
    root.lang = locale;
  }
})();
