/*
 * Vigia das telas de TV (/tv/<código>).
 *
 * Uma TV fica dias com a página aberta e ninguém olhando. Dois cuidados:
 *
 * 1. Recarga completa no intervalo da tela (data-refresh-ms, padrão 1 hora).
 *    Recarregar inteiro — e não só trocar os números — zera a memória do
 *    navegador da TV, que depois de horas aberto parava de desenhar e a tela
 *    ficava sem os dados.
 * 2. Se a tela ficar sem os blocos, com os gráficos sem altura ou com o
 *    "Carregando" preso, por mais de um minuto, recarrega antes da hora.
 *
 * Antes de recarregar, confere se o servidor responde: recarregar com o
 * servidor fora do ar deixaria a TV presa numa página de erro do navegador,
 * de onde este vigia não roda mais. Sem resposta, mantém a tela e tenta de novo.
 */
(function () {
  "use strict";

  var CHECK_MS = 30 * 1000;
  var BROKEN_LIMIT = 2; // duas checagens seguidas ruins ≈ 1 minuto
  var startedAt = Date.now();
  var broken = 0;
  var reloading = false;

  function onTv() {
    return /^\/tv\/[^/]+\/?$/.test(window.location.pathname);
  }

  function visible(element) {
    return !!element && element.offsetParent !== null && element.offsetHeight > 0;
  }

  function healthy() {
    var tv = document.querySelector(".tv");
    if (!tv) {
      return false;
    }
    // Aviso "Tela indisponível" é um estado legítimo: não fica recarregando.
    if (tv.querySelector(".tv-notice")) {
      return true;
    }
    if (!tv.querySelector(".tv-kpi, .tv-card")) {
      return false;
    }
    var loading = document.querySelector(".loading-screen");
    if (visible(loading)) {
      return false;
    }
    var charts = tv.querySelectorAll("[data-chart]");
    for (var index = 0; index < charts.length; index += 1) {
      if (charts[index].clientHeight < 10) {
        return false;
      }
    }
    return true;
  }

  function reloadWhenServerAnswers() {
    if (reloading) {
      return;
    }
    reloading = true;
    window.fetch("/login", { cache: "no-store", credentials: "same-origin" })
      .then(function (response) {
        if (response.ok) {
          window.location.reload();
        } else {
          reloading = false;
        }
      })
      .catch(function () {
        reloading = false;
      });
  }

  window.setInterval(function () {
    if (!onTv()) {
      return;
    }
    var page = document.querySelector(".tv-page");
    var refreshMs = parseInt((page && page.getAttribute("data-refresh-ms")) || "3600000", 10);
    if (Date.now() - startedAt >= refreshMs) {
      reloadWhenServerAnswers();
      return;
    }
    broken = healthy() ? 0 : broken + 1;
    if (broken >= BROKEN_LIMIT) {
      reloadWhenServerAnswers();
    }
  }, CHECK_MS);
})();
