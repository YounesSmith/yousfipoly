/* Yousfipoly — musique de fond (en boucle) et bruitages
   Sur les télés Samsung, le nombre de lecteurs audio est limité : on garde UN SEUL lecteur
   pour la musique, et les bruitages passent par Web Audio (chargés une fois, rejoués à volonté).
   Si Web Audio n'est pas disponible, on réutilise un petit groupe de lecteurs par bruitage. */
var YF = YF || {};
YF.Audio = (function () {
  var base = 'assets/snd/', vol = { music: 0.65, sfx: 0.85 }, muted = false;
  var track = null, duck = 1, duckTimer = null, watch = null;
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function target() { return muted ? 0 : clamp(vol.music * duck); }

  /* ---------- musique : un seul lecteur ---------- */
  var mus = null;
  function musEl() {
    if (!mus) { mus = new Audio(); mus.loop = true; mus.preload = 'auto'; }
    return mus;
  }
  function playMus() {
    if (!mus || !track || muted || vol.music <= 0.01) return;
    try { mus.loop = true; mus.volume = target(); var p = mus.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }
  function fade(to, ms) {
    if (!mus) return; clearInterval(mus._f); var steps = 12, i = 0, from = mus.volume;
    mus._f = setInterval(function () { i++; try { mus.volume = clamp(from + (to - from) * i / steps); } catch (e) {} if (i >= steps) clearInterval(mus._f); }, Math.max(10, ms / steps));
  }
  function music(name) {
    if (track === name) return;
    track = name;
    var a = musEl();
    try { a.pause(); } catch (e) {}
    if (!name) return;
    a.src = base + name + '.mp3';
    try { a.load(); } catch (e) {}
    a.volume = target();
    playMus();
    // sécurité : si la musique s'est arrêtée (bloquée ou coupée par la télé), on la relance
    if (!watch) watch = setInterval(function () { if (mus && track && (mus.paused || mus.ended)) { if (mus.ended) try { mus.currentTime = 0; } catch (e) {} playMus(); } }, 2000);
  }

  /* ---------- bruitages ---------- */
  var ctx = null, gain = null, buf = {}, loading = {}, pool = {};
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC) { ctx = new AC(); gain = ctx.createGain(); gain.connect(ctx.destination); }
  } catch (e) { ctx = null; }
  function load(name, cb) {
    if (buf[name]) return cb && cb(buf[name]);
    if (loading[name]) { if (cb) loading[name].push(cb); return; }
    loading[name] = cb ? [cb] : [];
    var x = new XMLHttpRequest(); x.open('GET', base + name + '.mp3', true); x.responseType = 'arraybuffer';
    x.onload = function () {
      var done = function (b) { buf[name] = b; var l = loading[name]; delete loading[name]; l.forEach(function (f) { f(b); }); };
      try {
        var r = ctx.decodeAudioData(x.response, done, function () { delete loading[name]; });
        if (r && r.then) r.then(function () {}, function () {});
      } catch (e) { delete loading[name]; }
    };
    x.onerror = function () { delete loading[name]; };
    x.send();
  }
  function sfxWeb(name, v) {
    if (ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e) {} }
    load(name, function (b) {
      try {
        var s = ctx.createBufferSource(), g = ctx.createGain();
        s.buffer = b; g.gain.value = muted ? 0 : clamp(vol.sfx * (v == null ? 1 : v));
        s.connect(g); g.connect(gain); s.start(0);
      } catch (e) {}
    });
  }
  function sfxEl(name, v) {
    var L = pool[name] || (pool[name] = []), a = null;
    for (var i = 0; i < L.length; i++) if (L[i].paused || L[i].ended) { a = L[i]; break; }
    if (!a) { if (L.length >= 2) a = L[0]; else { a = new Audio(base + name + '.mp3'); a.preload = 'auto'; L.push(a); } }
    try { a.currentTime = 0; } catch (e) {}
    a.volume = muted ? 0 : clamp(vol.sfx * (v == null ? 1 : v));
    var p = a.play(); if (p && p.catch) p.catch(function () {});
  }
  function sfx(name, v, opt) {
    try { if (ctx) sfxWeb(name, v); else sfxEl(name, v); } catch (e) {}
    if (opt && opt.duck) { // baisse la musique le temps du bruitage
      duck = opt.level || 0.3; fade(target(), 200);
      clearTimeout(duckTimer); duckTimer = setTimeout(function () { duck = 1; fade(target(), 900); }, opt.duck);
    }
  }
  function seq(list) { // [[nom, délai ms, volume, options], …]
    list.forEach(function (s) { setTimeout(function () { sfx(s[0], s[2], s[3]); }, s[1] || 0); });
  }
  function preload(names) { if (ctx) names.forEach(function (n) { load(n); }); }

  return {
    sfx: sfx, seq: seq, music: music, preload: preload,
    setVol: function (m, s) {
      if (m != null) vol.music = m; if (s != null) vol.sfx = s;
      if (mus) { mus.volume = target(); if (vol.music <= 0.01) { try { mus.pause(); } catch (e) {} } else playMus(); }
    },
    vol: function () { return vol; },
    mute: function (on) {
      muted = on == null ? !muted : on;
      if (mus) { mus.volume = target(); try { if (muted) mus.pause(); else playMus(); } catch (e) {} }
      return muted;
    },
    muted: function () { return muted; },
    etat: function () { return mus ? { morceau: track, enPause: mus.paused, temps: Math.round(mus.currentTime) } : null; }
  };
})();
