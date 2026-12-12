/* EMBER LEDGER — tiny WebAudio synth for clicks, hits, blocks and coins.
   No audio files, no network: every sound is an oscillator blip. */
(function () {
  'use strict';

  var ctx = null;
  var muted = false;

  function ensureContext() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    var ac = ensureContext();
    if (!ac) return;
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(gain); gain.connect(ac.destination);
    osc.start(); osc.stop(ac.currentTime + dur);
  }

  var sounds = {
    click: function () { tone(660, 0.07, 'triangle', 0.08); },
    card: function () { tone(420, 0.12, 'triangle', 0.1, 720); },
    hit: function () { tone(180, 0.16, 'sawtooth', 0.14, 70); },
    bigHit: function () { tone(120, 0.3, 'sawtooth', 0.18, 45); },
    block: function () { tone(300, 0.14, 'square', 0.07, 240); },
    coin: function () { tone(990, 0.09, 'sine', 0.1); setTimeout(function () { tone(1320, 0.14, 'sine', 0.1); }, 70); },
    heal: function () { tone(523, 0.18, 'sine', 0.1, 784); },
    hurt: function () { tone(220, 0.22, 'sawtooth', 0.13, 110); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.28, 'triangle', 0.12); }, i * 130); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { tone(f, 0.34, 'triangle', 0.12); }, i * 170); }); },
    turn: function () { tone(880, 0.1, 'triangle', 0.08, 1174); }
  };

  function play(name) {
    try { if (sounds[name]) sounds[name](); } catch (e) { /* audio is decoration */ }
  }

  window.EL = window.EL || {};
  window.EL.audio = {
    play: play,
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; }
  };
})();
