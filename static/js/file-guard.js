(function () {
  function showWarningIfNeeded() {
    const moduleScripts = document.querySelectorAll('script[type="module"]').length;
    if ((window.__llnBootedCount || 0) >= moduleScripts) window.__llnModuleBooted = true;
    if (location.protocol !== 'file:' || window.__llnModuleBooted) return;
    const main = document.querySelector('main');
    if (!main || document.getElementById('fileModuleWarning')) return;

    const banner = document.createElement('aside');
    banner.id = 'fileModuleWarning';
    banner.className = 'card file-guard-banner';
    banner.setAttribute('role', 'alert');
    banner.innerHTML = '<strong>This page needs a local HTTP server.</strong> Your browser blocked ES modules on <code>file://</code>. Run <code>python web_app.py</code>, then open <a href="http://127.0.0.1:8001">http://127.0.0.1:8001</a>. <button type="button" class="btn ghost file-guard-dismiss" aria-label="Dismiss warning">Dismiss</button>';
    banner.querySelector('button').addEventListener('click', function () { banner.remove(); });
    main.insertBefore(banner, main.firstChild);
  }

  document.addEventListener('DOMContentLoaded', function () {
    showWarningIfNeeded();
    window.setTimeout(showWarningIfNeeded, 150);
  });
})();
