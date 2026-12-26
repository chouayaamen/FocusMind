/* FocusMind AI — pre-paint theme initialiser (external file to satisfy strict CSP). */
(function () {
  try {
    var stored = window.localStorage.getItem('focusmind:theme');
    var preference =
      stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
    var resolved = preference;
    if (preference === 'system') {
      resolved =
        window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    }
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.style.colorScheme = resolved;
  } catch (error) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
