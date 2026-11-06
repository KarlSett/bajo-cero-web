(function () {
  var guardado = null;
  try { guardado = localStorage.getItem("bajocero-tema"); } catch {}
  var oscuro = guardado === "oscuro" || (
    guardado !== "claro" && guardado !== "oscuro" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
  document.documentElement.dataset.tema = oscuro ? "oscuro" : "claro";
})();
