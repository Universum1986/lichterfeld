// ERZEUGT von tools/sprache.js aus js/app.js – nicht von Hand ändern
/* Wechsel zwischen Leben und Rätsel, Regel-Dialog, Start. */
(function () {
  'use strict';
  const LF = window.LF;
  const save = LF.save;
  const $ = (id) => document.getElementById(id);
  const home = $('home');
  const play = $('play');
  const help = $('helpDialog');

  LF.showHome = function () {
    LF.pauseGame();
    play.hidden = true;
    home.hidden = false;
    LF.renderHome();
    $('quitShift').hidden = !(save.board && save.phase === 'morgen');
    window.scrollTo(0, 0);
    home.scrollTop = 0; // Das Lager scrollt in sich selbst (design_iso.css, fester Knopf unten).
  };

  LF.play = function (jobId) {
    home.hidden = true;
    play.hidden = false;
    LF.setZeit('tag'); // die Arbeit selbst ist am hellen Tag (Himmel und Statusleiste blau)
    LF.startShift(jobId);
    LF.showCoins();
    window.scrollTo(0, 0);
  };

  $('backBtn').addEventListener('click', () => {
    LF.sound('tap');
    LF.showHome();
  });

  $('quitShift').addEventListener('click', () => {
    save.board = null;
    save.phase = 'abend';
    LF.persist();
    LF.showHome();
    LF.toast('Shift quit. No pay today.');
  });

  function syncSound() {
    $('soundBtn').textContent = save.sound ? 'Sound and vibration: on' : 'Sound and vibration: off';
    $('soundBtn').setAttribute('aria-pressed', String(!!save.sound));
    $('musicBtn').textContent = save.music !== false ? 'Music: on' : 'Music: off';
    $('musicBtn').setAttribute('aria-pressed', String(save.music !== false));
  }
  $('musicBtn').addEventListener('click', () => {
    save.music = save.music === false;
    LF.persist();
    syncSound();
    if (LF.music) LF.music.sync();
  });
  function openHelp() {
    syncSound();
    help.showModal();
  }
  document.querySelectorAll('.help-open').forEach((b) => b.addEventListener('click', openHelp));
  $('soundBtn').addEventListener('click', () => {
    save.sound = !save.sound;
    LF.persist();
    syncSound();
    LF.sound('tap');
  });
  $('helpClose').addEventListener('click', () => {
    help.close();
    save.seenHelp = true;
    LF.persist();
  });

  // Nach der Einleitung einmal die Regeln zeigen.
  LF.afterIntro = function () {
    if (!save.seenHelp) openHelp();
  };

  LF.showHome();
  LF.startLife();

  // Offline-Speicher (sw.js, gebaut von tools/offline_bauen.js). Browser erlauben ihn nur über https oder localhost,
  // nicht über die PC-Adresse im WLAN (http://192.168.…); dort läuft das Spiel wie bisher ohne ihn.
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* ohne Offline-Speicher weiter */ });
    });
  }
})();
