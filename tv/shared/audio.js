/* Yousfipoly — musique de fond (en boucle avec fondu) et bruitages */
var YF = YF || {};
YF.Audio = (function () {
  var base = 'assets/snd/', vol = { music: 0.65, sfx: 0.85 }, muted = false;
  var track = null, cur = null, other = null, duck = 1, duckTimer = null, watch = null;
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function target() { return muted ? 0 : clamp(vol.music * duck); }
  function fade(a, to, ms, done) {
    if (!a) return; clearInterval(a._f); var steps = 15, i = 0, from = a.volume;
    a._f = setInterval(function () { i++; a.volume = clamp(from + (to - from) * i / steps); if (i >= steps) { clearInterval(a._f); done && done(); } }, Math.max(10, ms / steps));
  }
  // Sur les télés Samsung, un changement de volume pendant la lecture peut être ignoré :
  // la musique démarre donc directement à son volume, en boucle native.
  function start(name) {
    var a = new Audio(base + name + '.mp3'); a.preload = 'auto'; a.loop = true; a.volume = target();
    var p = a.play(); if (p && p.catch) p.catch(function () { a._blocked = true; });
    return a;
  }
  // Sécurité : si la musique s'est arrêtée (bloquée, coupée par la télé), on la relance
  function tick() {
    if (!cur || !track || muted || vol.music <= 0.01) return;
    if (cur.paused || cur.ended) { try { cur.loop = true; if (cur.ended) cur.currentTime = 0; var p = cur.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  }
  function music(name) {
    if (track === name) return;
    track = name; var old = cur; cur = null;
    if (old) { try { old.pause(); } catch (e) {} }
    if (name) cur = start(name);
    if (!watch) watch = setInterval(tick, 2000);
  }
  function sfx(name, v, opt) {
    try {
      var a = new Audio(base + name + '.mp3'); a.volume = clamp(vol.sfx * (v == null ? 1 : v));
      var p = a.play(); if (p && p.catch) p.catch(function () {});
      if (opt && opt.duck) { // baisse la musique le temps du bruitage
        duck = opt.level || 0.3; if (cur) fade(cur, target(), 200);
        clearTimeout(duckTimer); duckTimer = setTimeout(function () { duck = 1; if (cur) fade(cur, target(), 900); }, opt.duck);
      }
    } catch (e) {}
  }
  function seq(list) { // [[nom, délai ms, volume], …]
    list.forEach(function (s) { setTimeout(function () { sfx(s[0], s[2], s[3]); }, s[1] || 0); });
  }
  return {
    sfx: sfx, seq: seq, music: music,
    setVol: function (m, s) { if (m != null) vol.music = m; if (s != null) vol.sfx = s; if (cur) { cur.volume = target(); if (vol.music <= 0.01) { try { cur.pause(); } catch (e) {} } } },
    vol: function () { return vol; },
    mute: function (on) { muted = on == null ? !muted : on; if (cur) { cur.volume = target(); try { if (muted) cur.pause(); else cur.play(); } catch (e) {} } return muted; },
    muted: function () { return muted; }
  };
})();
