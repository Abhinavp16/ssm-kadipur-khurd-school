// Applies the saved theme before first paint (avoids a white flash in dark mode).
(function () {
  var t = localStorage.getItem('ssm_theme') || 'system';
  var dark = t === 'dark' || (t === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.documentElement.lang = localStorage.getItem('ssm_lang') === 'hi' ? 'hi' : 'en';
})();
