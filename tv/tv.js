/* Yousfipoly — application télé */
(function () {
  var C = YF.CASES, IMG = 'assets/img/', SZ = 1000 / 1254;
  var BL = [0, 156, 260, 365, 470, 574, 679, 783, 887, 992, 1097, 1253];
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function col(p) { var c = YF.char(p.char); return c ? c.couleur : '#888'; }
  var fmt = YF.fmt;

  /* ---------- mise à l'échelle ---------- */
  function fit() { var s = Math.min(innerWidth / 1920, innerHeight / 1080); var st = $('stage'); st.style.transform = 'scale(' + s + ')'; st.style.left = (innerWidth - 1920 * s) / 2 + 'px'; st.style.top = (innerHeight - 1080 * s) / 2 + 'px'; }
  addEventListener('resize', fit); fit();

  /* ---------- code de partie et QR ---------- */
  var ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', room = '';
  for (var i = 0; i < 5; i++) room += ALPH[Math.floor(Math.random() * ALPH.length)];
  try { var q = new URLSearchParams(location.search); if (q.get('room')) room = q.get('room').toUpperCase(); } catch (e) {}
  var phoneUrl = '', qrBroker = null;
  function makeQr(broker) {
    if (broker === qrBroker && phoneUrl) return; qrBroker = broker;
    phoneUrl = YF.CONFIG.phoneUrl + (YF.CONFIG.phoneUrl.indexOf('?') < 0 ? '?' : '&') + 'r=' + room;
    if (broker) phoneUrl += '&broker=' + encodeURIComponent(broker);
    var qr = qrcode(0, 'M'); qr.addData(phoneUrl); qr.make(); $('qr').innerHTML = $('qr2').innerHTML = qr.createImgTag(8, 0);
    if (window.YF_TV) window.YF_TV.phoneUrl = phoneUrl;
  }
  $('roomCode').textContent = $('roomCode2').textContent = room;
  $('urlTxt').textContent = YF.CONFIG.phoneUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  makeQr(null);

  /* ---------- réseau ---------- */
  var T = YF.CONFIG.topic + room + '/', lastSeen = {}, botLevel = 'detective', notices = {}, noticeId = 0;
  var net = new YF.Net.Client({
    onStatus: function (ok) { $('netStatus').textContent = ok ? '● connecté' : '○ connexion…'; if (ok) { makeQr(net.url()); broadcast(); } },
    onMessage: function (topic, m) { if (topic === T + 'tv' && m && m.pid) onMsg(m); }
  });
  net.subscribe(T + 'tv');
  function isOn(pid) { if (String(pid).indexOf('bot-') === 0) return true; return lastSeen[pid] && Date.now() - lastSeen[pid] < 45000; }
  function notify(pid, n) { n.id = ++noticeId; notices[pid] = n; }

  /* ---------- file d'animations ---------- */
  var anim = [], busy = false, dispPos = {}, quiet = 0, STEP = 340;
  function hop(pid, last) {
    var e = pawnEls[pid]; if (!e) return;
    e.classList.add('moving'); e.classList.remove('hop', 'land'); void e.offsetWidth;
    e.classList.add(last ? 'land' : 'hop');
  }
  function queue(fn) { anim.push(fn); if (!busy) run(); }
  function run() {
    if (!anim.length) { busy = false; syncAll(); return; }
    busy = true; var fn = anim.shift(); fn(function () { setTimeout(run, 30); });
  }
  function wait(ms) { queue(function (d) { setTimeout(d, ms); }); }
  var logs = [];
  function log(t) { queue(function (d) { logs.push(t); if (logs.length > 30) logs.shift(); renderLog(); d(); }); }

  /* ---------- moteur ---------- */
  var E = new YF.Engine({
    turn: function (p) {
      log('Au tour de <b>' + esc(p.name) + '</b>');
      queue(function (d) { YF.Audio.sfx('tour', 0.7); $('d1').style.visibility = $('d2').style.visibility = 'hidden'; renderSide(); renderPlayers(); d(); });
    },
    roll: function (p, a, b) {
      queue(function (d) {
        YF.Audio.seq([['des_secoue', 0, 0.9], ['des_lance', 520, 1]]); var x = $('d1'), y = $('d2'); x.src = IMG + 'de_' + a + '.png'; y.src = IMG + 'de_' + b + '.png';
        [x, y].forEach(function (z) { z.style.visibility = 'visible'; z.classList.remove('roll'); void z.offsetWidth; z.classList.add('roll'); });
        setTimeout(function () { sideTxt(esc(p.name) + ' fait <b>' + (a + b) + '</b>' + (a === b ? ' — double !' : '')); if (a === b) YF.Audio.sfx('gain', 0.5); }, 600); setTimeout(d, 1250);
      });
      log(esc(p.name) + ' fait <b>' + (a + b) + '</b>' + (a === b ? ' (double)' : ''));
    },
    move: function (p, path, passed) {
      queue(function (d) {
        var k = 0; sideTxt(esc(p.name) + ' avance de ' + path.length + ' case' + (path.length > 1 ? 's' : '') + '…');
        (function step() {
          if (k >= path.length) { return; }
          var last = k === path.length - 1;
          dispPos[p.pid] = path[k]; layoutPawns(); hop(p.pid, last);
          if (path[k] === 0 && passed) { YF.Audio.sfx('gain', 0.9); moneyFx(p, YF.SALAIRE); }
          else YF.Audio.sfx('pion_saut' + (1 + k % 3), 1);
          k++;
          if (last) setTimeout(function () { YF.Audio.sfx('pion_arrivee', 1); }, 260);
          if (last) setTimeout(function () { var e = pawnEls[p.pid]; if (e) e.classList.remove('moving', 'land'); d(); }, 900);
          else setTimeout(step, STEP);
        })();
      });
      if (passed) log(esc(p.name) + ' passe par le Départ : <b>+' + fmt(YF.SALAIRE) + '</b>');
    },
    land: function (p, c) {
      if (c.t === 'rue' || c.t === 'gare' || c.t === 'cie' || c.t === 'chance' || c.t === 'pot' || c.t === 'allerprison') return; // affichés par leurs propres événements
      if (c.t === 'taxe') return;
      queue(function (d) { showLand(p, c, c.t === 'depart' ? 'Recevez <b>' + fmt(YF.SALAIRE) + '</b> en passant' : c.t === 'parc' ? 'Un peu de repos… et des frites !' : 'Simple visite de la prison'); setTimeout(function () { hidePop(); d(); }, 2200); });
    },
    offer: function (p, c) { log(esc(p.name) + ' tombe sur <b>' + esc(c.nom) + '</b> — libre !'); notifyAll(); },
    rent: function (p, owner, r, c) {
      log(esc(p.name) + ' paie <b>' + fmt(r) + '</b> à ' + esc(owner.name));
      notify(p.pid, { kind: 'rent', sq: c.i, amt: r, to: owner.pid }); quiet++;
      queue(function (d) { showLand(p, c, '', { owner: owner, rent: r }); YF.Audio.sfx('paie'); setTimeout(function () { YF.Audio.sfx('gain', 0.5); }, 900); setTimeout(function () { hidePop(); d(); }, 2800); });
    },
    tax: function (p, amt, c) {
      log(esc(p.name) + ' paie <b>' + fmt(amt) + '</b> (' + esc(c.nom.toLowerCase()) + ')'); quiet++;
      queue(function (d) { showLand(p, c, 'Payez <b>' + fmt(amt) + '</b>'); YF.Audio.sfx('paie'); setTimeout(function () { hidePop(); d(); }, 2400); });
    },
    money: function (p, amt, other) { var q = quiet > 0; if (q) quiet--; queue(function (d) { if (!q) YF.Audio.sfx(amt > 0 ? 'gain' : 'paie', 0.9); moneyFx(p, amt); if (other) moneyFx(other, -amt); renderPlayers(); d(); }); },
    card: function (p, deck, card) { log(esc(p.name) + ' pioche une carte <b>' + (deck === 'chance' ? 'Chance' : 'Pot commun') + '</b>'); notify(p.pid, { kind: 'card', deck: deck, txt: card.txt }); },
    jail: function (p) {
      log('<b>' + esc(p.name) + '</b> va en prison !');
      queue(function (d) {
        showLand(p, C[30], 'Direction la prison ! 🚔'.replace(' 🚔', ''));
        YF.Audio.seq([['sirene', 0, 0.8, { duck: 3200, level: 0.2 }], ['prison_porte', 1300, 1]]);
        setTimeout(function () { var b = $('pop'); if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); } }, 1300);
        setTimeout(function () { hidePop(); var e = pawnEls[p.pid]; dispPos[p.pid] = 10; if (e) { e.classList.add('moving', 'fly'); } layoutPawns(); setTimeout(function () { if (e) { e.classList.remove('fly'); hop(p.pid, true); YF.Audio.sfx('prison_porte', 0.5); } setTimeout(function () { if (e) e.classList.remove('moving', 'land'); d(); }, 700); }, 1000); }, 2600);
      });
    },
    jailFree: function (p, how) { log(esc(p.name) + ' sort de prison' + (how === 'card' ? ' grâce à sa carte' : how === 'pay' ? ' en payant ' + fmt(YF.AMENDE) : ' avec un double')); },
    stay: function (p) { log(esc(p.name) + ' reste en prison'); queue(function (d) { sideTxt(esc(p.name) + ' reste en prison'); setTimeout(d, 800); }); },
    again: function (p) { log(esc(p.name) + ' a fait un double : il rejoue !'); },
    bought: function (p, c, prix) {
      log('<b>' + esc(p.name) + '</b> achète ' + esc(c.nom) + ' pour ' + fmt(prix));
      queue(function (d) { showLand(p, c, '', { bought: p }); YF.Audio.sfx('achat'); moneyFx(p, -prix); setTimeout(function () { hidePop(); d(); }, 2000); });
    },
    auction: function (a) { log('Enchères pour <b>' + esc(C[a.sq].nom) + '</b> !'); queue(function (d) { YF.Audio.sfx('marteau', 0.7); d(); }); },
    bid: function (a, p) { YF.Audio.sfx(p ? 'mise' : 'clic', p ? 1 : 0.5); refreshPop(true); },
    auctionEnd: function (a, w) {
      if (w) log('<b>' + esc(w.name) + '</b> remporte ' + esc(C[a.sq].nom) + ' pour ' + fmt(a.bid));
      else log('Personne n\'a voulu de ' + esc(C[a.sq].nom));
      queue(function (d) { if (w) { showLand(w, C[a.sq], '', { bought: w, enchere: a.bid }); YF.Audio.seq([['adjuge', 0, 1, { duck: 1500 }], ['achat', 900, 0.8]]); setTimeout(function () { hidePop(); d(); }, 2200); } else d(); });
    },
    debt: function (p, amt) { log(esc(p.name) + ' doit trouver <b>' + fmt(amt) + '</b> !'); },
    bankrupt: function (p, cr) { log('<b>' + esc(p.name) + '</b> fait faillite' + (cr ? ' au profit de ' + esc(cr.name) : '') + ' !'); queue(function (d) { YF.Audio.sfx('faillite', 1, { duck: 3600, level: 0.15 }); setTimeout(d, 1500); }); },
    build: function (p, i, delta) { log(esc(p.name) + (delta < 0 ? (E.props[i].houses === 5 ? ' construit un hôtel' : ' construit une maison') : ' vend une maison') + ' à ' + esc(C[i].nom)); queue(function (d) { renderCells(); moneyFx(p, delta); if (delta < 0) YF.Audio.seq([['pieces', 0, 0.8], ['marteau', 350, 0.9], ['marteau', 650, 0.7]]); else YF.Audio.sfx('gain', 0.8); d(); }); },
    mortgage: function (p, i, on) { queue(function (d) { YF.Audio.sfx(on ? 'gain' : 'paie', 0.8); d(); }); log(esc(p.name) + (on ? ' hypothèque ' : ' lève l\'hypothèque de ') + esc(C[i].nom)); },
    trade: function (t) { log(esc(E.player(t.from).name) + ' propose un échange à ' + esc(E.player(t.to).name)); },
    tradeEnd: function (t, ok) { log(ok ? 'Échange conclu entre ' + esc(E.player(t.from).name) + ' et ' + esc(E.player(t.to).name) + ' 🤝'.replace(' 🤝', '') : 'Échange refusé'); if (ok) queue(function (d) { YF.Audio.seq([['pieces', 0, 0.9], ['achat', 400, 0.8]]); d(); }); },
    over: function (w, why) { queue(function (d) { setTimeout(function () { finalScreen(why); YF.Audio.sfx('victoire', 1, { duck: 11000, level: 0 }); d(); }, 900); }); }
  });
  function notifyAll() { }

  /* ---------- géométrie du plateau ---------- */
  function rect(i) {
    var x0, x1, y0, y1, side;
    if (i === 0) { x0 = 1097; x1 = 1253; y0 = 1097; y1 = 1253; side = 'c'; }
    else if (i < 10) { x0 = BL[10 - i]; x1 = BL[11 - i]; y0 = 1097; y1 = 1253; side = 'b'; }
    else if (i === 10) { x0 = 0; x1 = 156; y0 = 1097; y1 = 1253; side = 'c'; }
    else if (i < 20) { var j = i - 10; y0 = BL[10 - j]; y1 = BL[11 - j]; x0 = 0; x1 = 156; side = 'l'; }
    else if (i === 20) { x0 = 0; x1 = 156; y0 = 0; y1 = 156; side = 'c'; }
    else if (i < 30) { var k = i - 20; x0 = BL[k]; x1 = BL[k + 1]; y0 = 0; y1 = 156; side = 't'; }
    else if (i === 30) { x0 = 1097; x1 = 1253; y0 = 0; y1 = 156; side = 'c'; }
    else { var m = i - 30; y0 = BL[m]; y1 = BL[m + 1]; x0 = 1097; x1 = 1253; side = 'r'; }
    return { x: x0 * SZ, y: y0 * SZ, w: (x1 - x0) * SZ, h: (y1 - y0) * SZ, side: side };
  }
  // zone du bandeau de couleur (côté intérieur)
  function band(i) {
    var r = rect(i), t = 22 * SZ;
    if (r.side === 'b') return { x: r.x, y: r.y, w: r.w, h: t };
    if (r.side === 't') return { x: r.x, y: r.y + r.h - t, w: r.w, h: t };
    if (r.side === 'l') return { x: r.x + r.w - t, y: r.y, w: t, h: r.h };
    return { x: r.x, y: r.y, w: t, h: r.h };
  }

  /* ---------- affichage du plateau ---------- */
  var cellEls = [];
  (function () { var box = $('cells'); for (var i = 0; i < 40; i++) { var r = rect(i), e = el('div', 'cell'); e.style.cssText = 'left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px'; box.appendChild(e); cellEls.push(e); } })();
  function renderCells() {
    for (var i = 0; i < 40; i++) {
      var e = cellEls[i], pr = E.props[i], c = C[i];
      e.className = 'cell'; e.innerHTML = ''; e.style.removeProperty('--oc');
      if (!pr) continue;
      var o = E.player(pr.owner); if (!o) continue;
      var oc = col(o); e.classList.add('own'); e.style.setProperty('--oc', oc); e.style.setProperty('--ot', rgba(oc, 0.14));
      if (pr.mort) e.classList.add('mort');
      var r = rect(i), bd = document.createElement('div'); bd.className = 'badge'; bd.style.backgroundImage = 'url(' + IMG + 'visage_' + o.char + '.jpg)'; bd.style.borderColor = oc;
      // badge du propriétaire, côté extérieur
      // posé à cheval sur le bord extérieur du plateau, pour ne pas cacher le nom
      if (r.side === 'b') { bd.style.left = (r.w / 2 - 20) + 'px'; bd.style.bottom = '-26px'; }
      else if (r.side === 't') { bd.style.left = (r.w / 2 - 20) + 'px'; bd.style.top = '-26px'; }
      else if (r.side === 'l') { bd.style.left = '-26px'; bd.style.top = (r.h / 2 - 20) + 'px'; }
      else if (r.side === 'r') { bd.style.right = '-26px'; bd.style.top = (r.h / 2 - 20) + 'px'; }
      e.appendChild(bd);
      if (pr.mort) { var lk = el('img', 'lock'); lk.src = IMG + 'ico_hypotheque.png'; lk.style.cssText = 'width:44px;left:' + (r.w / 2 - 27) + 'px;top:' + (r.h / 2 - 27) + 'px'; e.appendChild(lk); }
      if (pr.houses) {
        var b = band(i), hb = el('div', 'houses'); hb.style.cssText = 'left:' + (b.x - r.x - 5) + 'px;top:' + (b.y - r.y - 5) + 'px;width:' + b.w + 'px;height:' + b.h + 'px;' + ((r.side === 'l' || r.side === 'r') ? 'flex-direction:column' : '');
        if (pr.houses === 5) hb.innerHTML = '<img class="h" src="' + IMG + 'hotel.png">';
        else for (var h = 0; h < pr.houses; h++) hb.innerHTML += '<img src="' + IMG + 'maison.png">';
        e.appendChild(hb);
      }
    }
  }
  var pawnEls = {};
  function layoutPawns() {
    var box = $('pawns'), groups = {};
    E.players.forEach(function (p) {
      if (p.out) { if (pawnEls[p.pid]) { pawnEls[p.pid].remove(); delete pawnEls[p.pid]; } return; }
      var pos = dispPos[p.pid] != null ? dispPos[p.pid] : p.pos;
      var key = pos + (pos === 10 && p.jail && dispPos[p.pid] === 10 ? 'j' : '');
      (groups[key] = groups[key] || []).push(p);
    });
    Object.keys(groups).forEach(function (key) {
      var list = groups[key], pos = parseInt(key, 10), r = rect(pos), jailed = key.indexOf('j') > 0;
      var cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      if (r.side === 'b') cy += 8; if (r.side === 't') cy -= 8; if (r.side === 'l') cx -= 8; if (r.side === 'r') cx += 8;
      if (pos === 10) { if (jailed) { cx = r.x + r.w * 0.55; cy = r.y + r.h * 0.42; } else { cx = r.x + r.w * 0.5; cy = r.y + r.h * 0.86; } }
      list.forEach(function (p, k) {
        var e = pawnEls[p.pid];
        if (!e) { e = el('div', 'pawn', '<div class="sh"></div><div class="pb"><img src="' + IMG + 'pion_' + p.char + '.png" alt=""></div>'); box.appendChild(e); pawnEls[p.pid] = e; }
        var n = list.length, dx = 0, dy = 0;
        if (n > 1) { var colsN = n > 4 ? 3 : 2, cx2 = k % colsN, cy2 = Math.floor(k / colsN); dx = (cx2 - (colsN - 1) / 2) * 24; dy = (cy2 - (Math.ceil(n / colsN) - 1) / 2) * 22; }
        e.style.left = (cx + dx - 30) + 'px'; e.style.top = (cy + dy - 70) + 'px';
        e.classList.toggle('cur', E.phase === 'play' && E.turn && E.turn.pid === p.pid);
        e.style.zIndex = 2 + Math.round(cy + dy);
      });
    });
  }

  /* ---------- panneaux ---------- */
  function sideTxt(h) { $('turnTxt').innerHTML = h; }
  function renderSide() {
    var p = E.phase === 'play' ? E.curPlayer() : null; if (!p) return;
    $('turnTitle').textContent = 'Au tour de ' + p.name;
    var img = $('turnImg'); if (img.dataset.c !== p.char) { img.src = IMG + 'pion_' + p.char + '.png'; img.dataset.c = p.char; img.classList.remove('hop'); void img.offsetWidth; img.classList.add('hop'); }
    var t = E.turn, d = E.debts && E.debts[0], txt = '';
    if (d) { var dp = E.player(d.pid); txt = esc(dp.name) + ' doit trouver <b>' + fmt(d.amt) + '</b>…'; }
    else if (E.auction) txt = 'Enchères en cours !';
    else if (E.trade) txt = 'Échange en négociation…';
    else if (t.stage === 'jail') txt = esc(p.name) + ' est en prison (tour ' + p.jail + ' sur 3)';
    else if (t.stage === 'start') txt = p.bot ? esc(p.name) + ' réfléchit…' : 'Lance les dés sur ton téléphone !';
    else if (t.stage === 'buy') txt = esc(p.name) + ' hésite à acheter…';
    else if (t.stage === 'card') txt = esc(p.name) + ' lit sa carte…';
    else if (t.stage === 'after') txt = t.again ? esc(p.name) + ' a fait un double : il rejoue !' : p.bot ? esc(p.name) + ' termine son tour…' : esc(p.name) + ' peut construire, échanger ou terminer son tour';
    sideTxt(txt);
  }
  function renderLog() { $('log').innerHTML = logs.slice(-7).map(function (l) { return '<div>' + l + '</div>'; }).join(''); }
  function renderPlayers() {
    var box = $('players'); box.innerHTML = '';
    E.players.forEach(function (p) {
      var e = el('div', 'pl' + (E.turn && E.turn.pid === p.pid && E.phase === 'play' ? ' cur' : '') + (p.out ? ' out' : '')); e.id = 'pl-' + p.pid; e.style.setProperty('--oc', col(p));
      var dots = E.owned(p.pid).map(function (i) { var c = C[i]; return '<i class="' + (E.props[i].mort ? 'm' : '') + '" style="background:' + (c.couleur || (c.t === 'gare' ? '#333' : '#9AA3BF')) + '"></i>'; }).join('');
      e.innerHTML = '<img class="av" src="' + IMG + 'visage_' + p.char + '.jpg"><div><div class="nm">' + esc(p.name) + (p.bot ? '<small>virtuel</small>' : '') + '</div><div class="dots">' + dots + '</div></div><div class="cash">' + (p.out ? 'Faillite' : fmt(p.cash)) + '</div>' + (p.jail ? '<div class="tag">en prison</div>' : '');
      box.appendChild(e);
    });
  }
  function moneyFx(p, amt) {
    if (!amt) return; var row = $('pl-' + p.pid); if (!row) return;
    var m = el('div', 'money ' + (amt > 0 ? 'p' : 'n'), (amt > 0 ? '+' : '') + fmt(amt)); row.appendChild(m); setTimeout(function () { m.remove(); }, 1700);
  }
  function renderTimer() {
    if (!E.endsAt || E.phase !== 'play') { $('timer').hidden = true; return; }
    var s = Math.max(0, Math.round((E.endsAt - Date.now()) / 1000)); $('timer').hidden = false;
    $('timer').innerHTML = '⏱ Temps restant : <b>' + Math.floor(s / 60) + ' min ' + ('0' + s % 60).slice(-2) + '</b>';
  }

  /* ---------- fenêtres au milieu du plateau ---------- */
  var popKey = null;
  function hidePop() { var p = $('pop'); if (p.hidden) return; p.classList.add('out'); setTimeout(function () { p.hidden = true; p.classList.remove('out'); }, 280); popKey = null; }
  function setPop(html, cls, key) { var p = $('pop'); p.className = cls || ''; p.innerHTML = html; p.hidden = false; popKey = key || null; }
  function caseIll(c) { var png = /\.png$/.test(c.img); return '<img class="ill' + (png ? ' ico' : '') + '" src="' + IMG + c.img + '">'; }
  function showLand(p, c, info, o) {
    o = o || {};
    var html = caseIll(c);
    if (c.couleur) html += '<div class="bandeau" style="background:' + c.couleur + '"></div>';
    html += '<div class="nm">' + esc(c.nom) + '</div>' + (c.ville ? '<div class="vi">' + esc(c.ville) + '</div>' : '');
    if (o.owner) html += '<div class="inf">Propriété de <b>' + esc(o.owner.name) + '</b> — ' + esc(p.name) + ' paie <b>' + fmt(o.rent) + '</b></div>';
    else if (o.bought) html += '<div class="who" style="--oc:' + col(o.bought) + '"><img src="' + IMG + 'visage_' + o.bought.char + '.jpg">' + esc(o.bought.name) + (o.enchere ? ' l\'emporte pour ' : ' achète pour ') + '<b>&nbsp;' + fmt(o.enchere || c.prix) + '</b></div>';
    else if (info) html += '<div class="inf">' + info + '</div>';
    setPop(html, '', 'land');
    var e = cellEls[c.i]; e.classList.add('hl'); setTimeout(function () { e.classList.remove('hl'); }, 2600);
  }
  // fenêtres qui restent tant que la situation dure (achat, carte, enchères, échange)
  function refreshPop(soft) {
    if (busy && !soft) return;
    var t = E.turn, p = E.phase === 'play' ? E.curPlayer() : null, key = null;
    if (E.phase !== 'play') { if (popKey && popKey !== 'land') hidePop(); return; }
    if (E.auction) key = 'auc' + E.auction.sq;
    else if (E.trade) key = 'trade' + E.trade.at;
    else if (t && t.stage === 'card' && t.card) key = 'card' + t.card.deck + t.card.idx + t.pid;
    else if (t && t.stage === 'buy') key = 'buy' + t.buy + t.pid;
    if (!key) { if (popKey && popKey !== 'land') hidePop(); return; }
    if (popKey === key) { if (E.auction) updAuction(); return; }
    if (key.indexOf('auc') === 0) {
      var c = C[E.auction.sq];
      setPop(caseIll(c).replace('class="ill', 'style="height:250px" class="ill') + (c.couleur ? '<div class="bandeau" style="background:' + c.couleur + '"></div>' : '') + '<div class="nm">Enchères : ' + esc(c.nom) + '</div><div class="inf" id="aucWho">Enchérissez sur vos téléphones !</div><div class="big" id="aucBid"></div><div class="bar"><i id="aucBar"></i></div>', '', key);
      updAuction();
    } else if (key.indexOf('trade') === 0) {
      var tr = E.trade, a = E.player(tr.from), b = E.player(tr.to);
      function list(ids, cash) { return ids.map(function (i) { var cc = C[i]; return '<span class="chip" style="background:' + (cc.couleur || '#555') + '">' + esc(cc.nom) + '</span>'; }).join('') + (cash ? '<span class="chip" style="background:#14883A">' + fmt(cash) + '</span>' : '') || '<i>rien</i>'; }
      setPop('<img src="' + IMG + 'ico_echange.png" style="width:120px"><div class="nm">Échange</div><div class="inf"><b>' + esc(a.name) + '</b> propose à <b>' + esc(b.name) + '</b></div><div class="row"><div class="tcol"><h4>' + esc(a.name) + ' donne</h4>' + list(tr.give, tr.gcash) + '</div><div class="tcol"><h4>' + esc(a.name) + ' reçoit</h4>' + list(tr.get, tr.rcash) + '</div></div><div class="inf" style="font-size:22px">' + esc(b.name) + ' doit répondre sur son téléphone…</div>', '', key);
    } else if (key.indexOf('card') === 0) {
      var cd = t.card, dos = cd.deck === 'chance' ? 'dos_chance.png' : 'dos_pot.png', ico = cd.deck === 'chance' ? 'case_chance.png' : 'case_potcommun.png';
      setPop('<div class="flip" id="flip"><div class="b"><img src="' + IMG + dos + '"></div><div class="f"><img src="' + IMG + 'modele_carte.png"><div class="ctn"><img src="' + IMG + ico + '"><div class="t1" style="color:' + (cd.deck === 'chance' ? '#E86A00' : '#1D4FD8') + '">' + (cd.deck === 'chance' ? 'CHANCE' : 'POT COMMUN') + '</div><div class="t2">' + esc(cd.txt) + '</div></div></div></div>', 'carte', key);
      YF.Audio.seq([['carte_sort', 0, 1], ['carte_pose', 520, 1]]); setTimeout(function () { var f = $('flip'); if (f) f.classList.add('on'); }, 500);
    } else if (key.indexOf('buy') === 0) {
      var c2 = C[t.buy];
      setPop(caseIll(c2) + (c2.couleur ? '<div class="bandeau" style="background:' + c2.couleur + '"></div>' : '') + '<div class="nm">' + esc(c2.nom) + '</div>' + (c2.ville ? '<div class="vi">' + esc(c2.ville) + '</div>' : '') + '<div class="inf">Libre ! Prix : <b>' + fmt(c2.prix) + '</b><br>' + esc(p.name) + (p.bot ? ' réfléchit…' : ' choisit sur son téléphone…') + '</div>', '', key);
      var ce = cellEls[c2.i]; ce.classList.add('hl'); setTimeout(function () { ce.classList.remove('hl'); }, 3000);
    }
  }
  function updAuction() {
    var a = E.auction; if (!a || !$('aucBid')) return;
    $('aucBid').textContent = a.bid ? fmt(a.bid) : 'Mise de départ : 10 €';
    var w = a.bidder ? E.player(a.bidder) : null;
    $('aucWho').innerHTML = w ? 'Meilleure offre : <b>' + esc(w.name) + '</b>' : 'Enchérissez sur vos téléphones !';
    var left = Math.max(0, a.ends - Date.now()); $('aucBar').style.width = Math.min(100, left / 150) + '%';
  }

  /* ---------- synchronisation générale ---------- */
  function syncAll() {
    if (E.phase === 'lobby') { showScreen('lobby'); renderLobby(); broadcast(); return; }
    if (E.phase === 'over') { broadcast(); return; }
    showScreen('game');
    // pendant une animation, les pions restent là où on les voit : ils ne sautent pas à l'arrivée en avance
    if (!busy && !anim.length) E.players.forEach(function (p) { dispPos[p.pid] = p.pos; });
    else E.players.forEach(function (p) { if (dispPos[p.pid] == null) dispPos[p.pid] = p.pos; });
    renderCells(); layoutPawns(); renderSide(); renderPlayers(); renderLog(); renderTimer(); refreshPop();
    broadcast();
  }
  YF.Audio.preload(['achat','adjuge','carte_pose','carte_sort','clic','des_lance','des_secoue','faillite','gain','marteau','mise','paie','pieces','pion_saut1','pion_saut2','pion_saut3','pion_arrivee','prison_porte','sirene','tour','victoire']);
  function showScreen(id) { ['lobby', 'game', 'final'].forEach(function (s) { $(s).hidden = s !== id; }); YF.Audio.music(id === 'game' ? 'musique_jeu' : 'musique_accueil'); }

  /* ---------- accueil ---------- */
  var DUREES = [0, 30, 45, 60, 90];
  function dureeTxt(d) { return d ? d + ' minutes' : 'Illimitée'; }
  function renderLobby() {
    var box = $('lobbyChars'); box.innerHTML = '';
    YF.CHARS.forEach(function (ch) {
      var p = E.byChar(ch.id), e = el('div', 'lc ' + (p ? (p.bot ? 'bot' : 'pris') : 'libre'));
      e.innerHTML = '<div class="ph" style="background:radial-gradient(circle at 50% 40%,' + rgba(ch.couleur === '#2B2B2B' ? '#8E8EA8' : ch.couleur, 0.18) + ',' + rgba(ch.couleur === '#2B2B2B' ? '#8E8EA8' : ch.couleur, 0.35) + ')"><img src="' + IMG + 'pion_' + ch.id + '.png"></div><div class="st">' + (p ? (p.bot ? 'virtuel' : esc(p.name)) : 'Libre') + '</div>';
      box.appendChild(e);
    });
    var n = E.players.length, nh = E.humans().length;
    $('lobbyHelp').textContent = !nh ? 'En attente des joueurs… scanne le QR code' : n < 2 ? 'Ajoute un joueur ou un joueur virtuel (2 minimum)' : n + ' joueurs prêts — lance la partie depuis un téléphone ou avec OK';
    $('dureeTxt').textContent = dureeTxt(E.settings.duree);
  }
  function botCmd(op, level) {
    if (E.phase !== 'lobby') return;
    if (op === 'add') { if (E.addBot(botLevel)) YF.Audio.sfx('clic', 0.9); }
    else if (op === 'remove') { if (E.removeBot() !== false) YF.Audio.sfx('clic', 0.7); }
    else if (op === 'level' && (level === 'novice' || level === 'detective')) { botLevel = level; E.setBotLevel(level); }
    syncAll();
  }
  function setDuree(d) { if (E.phase !== 'lobby') return; if (DUREES.indexOf(d) >= 0) { E.settings.duree = d; YF.Audio.sfx('clic', 0.7); } syncAll(); }

  function startGame() {
    if (E.phase === 'over') { E.phase = 'lobby'; E.players = E.players.filter(function (p) { return p.bot || isOn(p.pid); }); E.players.forEach(function (p) { p.out = false; }); }
    if (!E.start()) { syncAll(); return; }
    logs = []; dispPos = {}; for (var k in pawnEls) { pawnEls[k].remove(); } pawnEls = {}; notices = {};
    showScreen('game'); hidePop();
    log('La partie commence ! Chacun reçoit <b>' + fmt(YF.START_CASH) + '</b>');
    syncAll();
  }

  function finalScreen(why) {
    showScreen('final');
    var w = E.player(E.winner);
    $('finalImg').src = IMG + 'pion_' + w.char + '.png';
    $('finalTitle').textContent = 'Victoire de ' + w.name + ' !';
    $('finalSub').textContent = why === 'time' ? 'Le temps est écoulé : ' + w.name + ' est le plus riche' : why === 'last' ? 'Tous les autres ont fait faillite' : 'Les joueurs humains ont tous fait faillite';
    var rk = E.players.slice().sort(function (a, b) { if (a.out !== b.out) return a.out ? 1 : -1; return E.worth(b) - E.worth(a); });
    $('ranking').innerHTML = rk.map(function (p, i) { return '<div class="rk"><span class="n">' + (i + 1) + '</span><img src="' + IMG + 'visage_' + p.char + '.jpg"><span>' + esc(p.name) + '</span><span class="w">' + (p.out ? 'Faillite' : fmt(E.worth(p))) + '</span></div>'; }).join('');
    broadcast();
  }

  /* ---------- messages des téléphones ---------- */
  function onMsg(m) {
    var pid = m.pid, first = !lastSeen[pid]; lastSeen[pid] = Date.now();
    var before = JSON.stringify([E.phase, E.turn && E.turn.stage]);
    switch (m.t) {
      case 'hello': case 'ping': net.publish(T + 'p/' + pid, view(pid)); if (first) syncAll(); return;
      case 'join': {
        var r = E.join(pid, String(m.name || 'Joueur').slice(0, 14), m.char);
        if (r === 'ok') YF.Audio.sfx('clic', 0.9); net.publish(T + 'p/' + pid, { t: 'joinres', r: r }); break;
      }
      case 'leave': E.leave(pid); break;
      case 'bot': botCmd(m.op, m.level); return;
      case 'duree': setDuree(+m.v); return;
      case 'start': if (E.phase === 'lobby' && E.player(pid)) { startGame(); return; } break;
      case 'replay': if (E.phase === 'over') { startGame(); return; } break;
      case 'quit': if (E.phase === 'over') { quitApp(); return; } break;
      case 'vol': YF.Audio.setVol(m.music, m.sfx); return;
      default: act(pid, m);
    }
    syncAll();
  }
  function act(pid, m) {
    var ok = false;
    switch (m.t) {
      case 'roll': ok = E.roll(pid); break;
      case 'payjail': ok = E.payJail(pid); break;
      case 'usecard': ok = E.useCard(pid); break;
      case 'buy': ok = E.buy(pid); break;
      case 'decline': ok = E.decline(pid); break;
      case 'cardok': ok = E.cardOk(pid); break;
      case 'end': ok = E.endTurn(pid); break;
      case 'build': ok = E.build(pid, m.sq); break;
      case 'sell': ok = E.sellHouse(pid, m.sq); break;
      case 'mortgage': ok = E.mortgage(pid, m.sq); break;
      case 'unmortgage': ok = E.unmortgage(pid, m.sq); break;
      case 'paydebt': ok = E.payDebt(pid); break;
      case 'bankrupt': ok = E.bankrupt(pid); break;
      case 'bid': ok = E.bid(pid, m.amount); break;
      case 'pass': ok = E.passAuction(pid); break;
      case 'trade': ok = E.proposeTrade(pid, m.to, m.give, m.get, m.gcash, m.rcash); break;
      case 'tradeanswer': ok = E.answerTrade(pid, !!m.ok); break;
    }
    if (!ok) net.publish(T + 'p/' + pid, view(pid));
    if (m.t === 'build' || m.t === 'sell' || m.t === 'mortgage' || m.t === 'unmortgage') renderCells();
    syncSoon();
    return ok;
  }
  var syncT = null;
  function syncSoon() { if (busy) { broadcast(); return; } clearTimeout(syncT); syncT = setTimeout(syncAll, 20); }

  /* ---------- vues envoyées aux téléphones ---------- */
  function pub(p) { return { pid: p.pid, name: p.name, char: p.char, cash: p.cash, pos: p.pos, out: p.out, bot: p.bot, jail: p.jail, jailCards: p.jailCards, on: !!isOn(p.pid), worth: E.phase === 'play' || E.phase === 'over' ? E.worth(p) : 0 }; }
  function view(pid) {
    var me = E.player(pid), t = E.turn;
    var v = { t: 'state', room: room, phase: E.phase, me: pid, players: E.players.map(pub), settings: E.settings, botLevel: botLevel, taken: E.players.map(function (p) { return p.char; }) };
    if (E.phase === 'lobby') return v;
    v.props = E.props; v.cur = t ? t.pid : null; v.anim = busy;
    v.turn = t ? { stage: t.stage, dice: t.dice, again: t.again, buy: t.buy, card: t.card && t.pid === pid ? t.card : null } : null;
    if (E.auction) v.auction = { sq: E.auction.sq, bid: E.auction.bid, bidder: E.auction.bidder, passed: Object.keys(E.auction.passed), left: Math.max(0, E.auction.ends - Date.now()) };
    if (E.trade) v.trade = E.trade;
    var d = E.debtOf(pid); if (d) v.debt = { amt: d.amt, to: d.to };
    if (me) { v.rents = {}; E.owned(pid).forEach(function (i) { v.rents[i] = E.rent(i); }); v.liq = E.liquidity(me); }
    v.endsIn = E.endsAt ? Math.max(0, E.endsAt - Date.now()) : 0;
    if (notices[pid]) v.notice = notices[pid];
    if (E.phase === 'over') { v.winner = E.winner; }
    return v;
  }
  var lastSent = {};
  function broadcast() {
    if (E.phase === 'lobby') net.publish(T + 'all', view(null));
    E.players.forEach(function (p) {
      if (p.bot) return;
      var v = view(p.pid), s = JSON.stringify(v);
      if (lastSent[p.pid] !== s) { lastSent[p.pid] = s; net.publish(T + 'p/' + p.pid, v); }
    });
  }
  setInterval(function () { lastSent = {}; broadcast(); }, 6000);

  /* ---------- horloge : enchères, temps, joueurs virtuels ---------- */
  var botTimer = null, botAuctionAt = {};
  setInterval(function () {
    if (E.phase !== 'play') return;
    if (E.auction) { E.checkAuction(); updAuction(); if (!E.auction) syncSoon(); }
    renderTimer();
    botTick();
  }, 250);
  function botTick() {
    // enchères : chaque joueur virtuel réagit avec un petit délai
    if (E.auction) {
      E.active().forEach(function (p) {
        if (!p.bot) return; var now = Date.now();
        if (!botAuctionAt[p.pid] || botAuctionAt[p.pid] < now - 6000) botAuctionAt[p.pid] = now + 900 + Math.random() * 1600;
        if (now < botAuctionAt[p.pid]) return;
        botAuctionAt[p.pid] = now + 1200 + Math.random() * 1800;
        var b = YF.Bot.auction(E, p); if (b === 'pass') E.passAuction(p.pid); else if (b != null) E.bid(p.pid, b);
        syncSoon();
      });
      return;
    }
    if (botTimer || busy) return;
    // dettes d'un joueur virtuel
    var d = E.debts && E.debts[0], who = null, m = null, delay = 900;
    if (d) { var dp = E.player(d.pid); if (!dp.bot) return; who = dp; m = YF.Bot.decide(E, dp); }
    else if (E.trade) { var tp = E.player(E.trade.to); if (!tp.bot) return; who = tp; m = { t: 'tradeanswer', ok: YF.Bot.answer(E, tp, E.trade) }; delay = 2500; }
    else { var cp = E.curPlayer(); if (!cp.bot) return; who = cp; m = YF.Bot.decide(E, cp); delay = { jail: 1300, start: 1200, buy: 1800, card: 3200, after: 1200 }[E.turn.stage] || 1200; }
    if (!m) return;
    botTimer = setTimeout(function () { botTimer = null; if (E.phase === 'play') act(who.pid, m); }, delay);
  }

  /* ---------- télécommande ---------- */
  // Quitter = fermer vraiment l'application (sinon la télé la met en pause et la reprend mal)
  function quitApp() { try { tizen.application.getCurrentApplication().exit(); } catch (x) {} }
  document.addEventListener('visibilitychange', function () { if (document.hidden) quitApp(); });
  document.addEventListener('webkitvisibilitychange', function () { if (document.webkitHidden) quitApp(); });
  addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (k === 13) { if ((E.phase === 'lobby' && E.players.length >= 2) || E.phase === 'over') startGame(); }
    if (E.phase === 'lobby') {
      if (k === 38) botCmd('add'); else if (k === 40) botCmd('remove');
      else if (k === 37 || k === 39) { var i = DUREES.indexOf(E.settings.duree); i = (i + (k === 39 ? 1 : DUREES.length - 1)) % DUREES.length; setDuree(DUREES[i]); }
    }
    if (k === 10252 || k === 415 || k === 19 || k === 77) { var mu = YF.Audio.mute(); toast(mu ? 'Musique coupée' : 'Musique remise'); }
    if (k === 10009 || k === 8) quitApp();
  });
  try { ['MediaPlayPause', 'MediaPlay', 'MediaPause'].forEach(function (n) { tizen.tvinputdevice.registerKey(n); }); } catch (x) {}
  function toast(t) { var e = $('toast'); if (!e) { e = el('div', ''); e.id = 'toast'; document.body.appendChild(e); } e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }

  syncAll();
  window.YF_TV = { E: E, room: room, phoneUrl: phoneUrl, act: act };
})();
