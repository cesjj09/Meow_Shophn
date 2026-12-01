// Protecciones que se ejecutan antes que cualquier otro script.
(function () {
  // 1. Forzar HTTPS (GitHub Pages ya lo ofrece; esto evita abrir el sitio por http por error)
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  if (location.protocol === "http:" && !local) {
    location.replace("https://" + location.host + location.pathname + location.search + location.hash);
    return;
  }
  // 2. Anti-clickjacking: si el sitio se carga dentro de otra página (iframe), se sale o se oculta
  if (window.top !== window.self) {
    try { window.top.location = window.self.location; } catch (e) { /* bloqueado por el navegador */ }
    document.documentElement.style.display = "none";
  }
})();
