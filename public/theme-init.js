/* Applique le thème et la taille du texte avant le premier affichage (évite un flash). */
(function () {
  try {
    var t = localStorage.getItem('capes-nsi:theme');
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    var f = parseFloat(localStorage.getItem('capes-nsi:font-scale') || '');
    if (f >= 0.8 && f <= 1.6) document.documentElement.style.setProperty('--font-scale', String(f));
  } catch (e) {
    /* stockage indisponible : valeurs par défaut */
  }
})();
