/* Yousfipoly — manette téléphone */
(function () {
  var C = YF.CASES, IMG = 'assets/img/', fmt = YF.fmt;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var app = $('app');

  /* ---------- identité ---------- */
  var pid = null; try { pid = localStorage.getItem('ypoly_pid'); } catch (e) {}
  if (!pid) { pid = 'p' + Math.random().toString(36).slice(2, 10); try { localStorage.setItem('ypoly_pid', pid); } catch (e) {} }
  var room = ''; try { room = (new URLSearchParams(location.search).get('r') || '').toUpperCase(); } catch (e) {}
  var myName = ''; try { myName = localStorage.getItem('ypoly_name') || ''; } catch (e) {}
  var pickChar = null, V = null, lobby = null, net = null, T = '';
  var vibe = true; try { vibe = localStorage.getItem('ypoly_vibe') !== '0'; } catch (e) {}
  // Secousse des dés : vraie vibration sur Android ; sur iPhone (iOS 18+), petit « tap » via un interrupteur caché
  var hapt = null;
  function iosTap() {
    try {
      if (!hapt) {
        hapt = document.createElement('label'); hapt.style.cssText = 'position:fixed;left:-99px;top:-99px;width:1px;height:1px;opacity:0;overflow:hidden';
        var i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); hapt.appendChild(i); document.body.appendChild(hapt);
      }
      hapt.click();
    } catch (e) {}
  }
  function diceShake() {
    if (!vibe) return;
    if (navigator.vibrate) { try { navigator.vibrate([35, 45, 35, 45, 40, 60, 45, 110, 90]); } catch (e) {} }
    else iosTap();
  }
  function buzz(ms) { if (vibe && navigator.vibrate) try { navigator.vibrate(ms || 30); } catch (e) {} }
  function toast(t) { var e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, 2600); }

  /* ---------- connexion ---------- */
  function connect() {
    T = YF.CONFIG.topic + room + '/';
    net = new YF.Net.Client({
      onStatus: function (ok) { $('netBar').hidden = ok; if (ok) send('hello'); },
      onMessage: function (topic, m) {
        if (topic === T + 'p/' + pid) { if (m.t === 'state') { V = m; render(); } else if (m.t === 'joinres' && m.r !== 'ok') toast(m.r === 'taken' ? 'Ce personnage est déjà pris !' : m.r === 'full' ? 'La partie est complète' : 'La partie a déjà commencé'); }
        else if (topic === T + 'all' && m.t === 'state') { lobby = m; if (!V || V.phase === 'lobby' || !mine()) render(); }
      }
    });
    net.subscribe(T + 'p/' + pid); net.subscribe(T + 'all');
    setInterval(function () { send('ping'); }, 15000);
    // si la télé ne répond pas sur ce serveur, on essaie le suivant
    var tries = 0;
    setInterval(function () { if (V || lobby) { tries = 0; return; } if (net.ok && ++tries >= 3) { tries = 0; net.next(); } }, 3000);
    render();
  }
  function send(t, o) { if (!net) return; var m = o || {}; m.t = t; m.pid = pid; net.publish(T + 'tv', m); }
  function act(t, o) { buzz(); send(t, o); }

  /* ---------- outils ---------- */
  function st() { return V && V.phase !== 'lobby' ? V : (lobby || V); }
  function mine() { var s = V; if (!s) return null; for (var i = 0; i < s.players.length; i++) if (s.players[i].pid === pid) return s.players[i]; return null; }
  function player(id) { var s = st(); if (!s) return null; for (var i = 0; i < s.players.length; i++) if (s.players[i].pid === id) return s.players[i]; return null; }
  function owned(id) { var r = []; for (var k in (V.props || {})) if (V.props[k].owner === id) r.push(+k); return r.sort(function (a, b) { return a - b; }); }
  function hasGroup(id, g) { return YF.groupe(g).every(function (c) { var p = V.props[c.i]; return p && p.owner === id; }); }
  function grpBuilt(g) { return YF.groupe(g).some(function (c) { var p = V.props[c.i]; return p && p.houses > 0; }); }
  function tradable(id, i) { var p = V.props[i]; return p && p.owner === id && !(C[i].g && grpBuilt(C[i].g)); }
  function canBuild(i) {
    var c = C[i], p = V.props[i], me = mine(); if (!p || p.owner !== pid || c.t !== 'rue' || p.houses >= 5 || p.mort || !hasGroup(pid, c.g)) return false;
    var g = YF.groupe(c.g); if (g.some(function (x) { return V.props[x.i].mort; })) return false;
    return p.houses === Math.min.apply(null, g.map(function (x) { return V.props[x.i].houses; })) && me.cash >= YF.GROUPES[c.g].maison;
  }
  function canSell(i) { var c = C[i], p = V.props[i]; if (!p || p.owner !== pid || !p.houses) return false; return p.houses === Math.max.apply(null, YF.groupe(c.g).map(function (x) { return V.props[x.i].houses; })); }
  function ill(c) { var png = /\.png$/.test(c.img); return '<img class="il' + (png ? ' ico' : '') + '" src="' + IMG + c.img + '" alt="">'; }
  function titreCard(i, hl) {
    var c = C[i], p = V && V.props ? V.props[i] : null, rows = '';
    if (c.t === 'rue') {
      var labs = ['Loyer', 'Avec 1 maison', 'Avec 2 maisons', 'Avec 3 maisons', 'Avec 4 maisons', 'Avec un hôtel'];
      rows = c.loyers.map(function (r, k) { return '<tr' + (p && p.houses === k && hl ? ' class="on"' : '') + '><td>' + labs[k] + '</td><td>' + fmt(r) + '</td></tr>'; }).join('');
      rows += '<tr><td>Groupe complet (sans maison)</td><td>' + fmt(c.loyers[0] * 2) + '</td></tr><tr><td>Prix d\'une maison</td><td>' + fmt(YF.GROUPES[c.g].maison) + '</td></tr>';
    } else if (c.t === 'gare') rows = YF.GARE_LOYERS.map(function (r, k) { return '<tr><td>Avec ' + (k + 1) + ' gare' + (k ? 's' : '') + '</td><td>' + fmt(r) + '</td></tr>'; }).join('');
    else if (c.t === 'cie') rows = '<tr><td>Avec 1 compagnie</td><td>4 × les dés</td></tr><tr><td>Avec les 2 compagnies</td><td>10 × les dés</td></tr>';
    rows += '<tr><td>Valeur hypothécaire</td><td>' + fmt(c.prix / 2) + '</td></tr>';
    var bg = c.couleur || (c.t === 'gare' ? '#3A3F55' : '#5B6B8F');
    return '<div class="titre"><div class="hd" style="background:' + bg + '"><small>' + (c.t === 'rue' ? 'TITRE DE PROPRIÉTÉ' : c.t === 'gare' ? 'GARE' : 'COMPAGNIE') + '</small>' + esc(c.nom) + '</div>' + ill(c) + '<div class="px">' + fmt(c.prix) + '</div><table>' + rows + '</table></div>';
  }
  function fortune(me) { return '<div class="fortune"><img src="' + IMG + 'ico_pieces.png" alt=""><div>' + fmt(me.cash) + '<small>' + (me.jailCards ? '+ ' + me.jailCards + ' carte libéré de prison' : 'ta fortune') + '</small></div></div>'; }
  function face(p) { return IMG + 'visage_' + p.char + '.jpg'; }

  /* ---------- écrans ---------- */
  var lastNotice = 0;
  function render() {
    if (!room) return renderCode();
    var s = st();
    if (!s) { app.innerHTML = '<div class="card"><h1 class="t wait">Connexion…</h1><p class="sub">Recherche de la partie ' + esc(room) + '…</p></div>'; return; }
    var me = mine();
    if (s.phase === 'lobby' || !me) return renderLobby(s, me);
    if (V.phase === 'over') return renderOver();
    if (V.notice && V.notice.id !== lastNotice) { lastNotice = V.notice.id; if (V.notice.kind === 'rent') { showRent(V.notice); } }
    if (me.out) { app.innerHTML = '<div class="card"><h1 class="t">Faillite…</h1><p class="sub">Tu as perdu, mais tu peux suivre la fin de la partie sur la télé.</p></div>' + othersList(); return; }
    if (V.debt) return renderDebt(me);
    if (V.auction && V.auction.passed.indexOf(pid) < 0) return renderAuction(me);
    if (V.trade && V.trade.to === pid) return renderTradeIn(me);
    var my = V.cur === pid, stg = V.turn ? V.turn.stage : '';
    if (!my) return renderWait(me);
    if (V.anim && (stg === 'buy' || stg === 'card' || stg === 'after')) return renderMoving(me);
    if (stg === 'jail') return renderJail(me);
    if (stg === 'start') return renderStart(me);
    if (stg === 'buy') return renderBuy(me);
    if (stg === 'card') return renderCard(me);
    if (stg === 'auction') return renderWait(me);
    if (stg === 'moving') return renderMoving(me);
    return renderAfter(me);
  }
  function renderCode() {
    app.innerHTML = '<div class="card stack"><h1 class="t">Rejoindre une partie</h1><p class="sub">Tape le code affiché sur la télé</p><input class="nm" id="code" maxlength="5" autocapitalize="characters" placeholder="Code" style="text-align:center;font-size:2rem;letter-spacing:6px"><button class="btn" id="go">Valider</button></div>';
    $('go').onclick = function () { var c = $('code').value.trim().toUpperCase(); if (c.length === 5) { room = c; history.replaceState(null, '', '?r=' + c); connect(); } };
  }
  function renderLobby(s, me) {
    var taken = s.taken || [], my = me ? me.char : null;
    if (!me) {
      var nm = $('nm') ? $('nm').value : myName;
      app.innerHTML = '<div class="card stack"><h1 class="t">Rejoindre la partie</h1><input class="nm" id="nm" maxlength="14" placeholder="Ton prénom" value="' + esc(nm) + '"><div class="grid3" id="chars"></div><button class="btn" id="join">Rejoindre</button></div><p class="info white">Code de la partie : <b>' + esc(room) + '</b></p>';
      var g = $('chars');
      YF.CHARS.forEach(function (c) {
        var pris = taken.indexOf(c.id) >= 0, b = document.createElement('button');
        b.className = 'choix' + (pris ? ' pris' : '') + (pickChar === c.id ? ' sel' : ''); b.dataset.c = c.id;
        b.innerHTML = '<img src="' + IMG + 'pion_' + c.id + '.png" alt=""><span>' + esc(c.nom) + '</span>';
        b.onclick = function () { if (pris) return toast('Déjà pris !'); pickChar = c.id; buzz(15); renderLobby(st(), mine()); };
        g.appendChild(b);
      });
      $('join').onclick = function () {
        var n = $('nm').value.trim(); if (!n) return toast('Écris ton prénom'); if (!pickChar) return toast('Choisis ton personnage');
        myName = n; try { localStorage.setItem('ypoly_name', n); } catch (e) {} act('join', { name: n, char: pickChar });
      };
      return;
    }
    var nb = s.players.filter(function (p) { return p.bot; }).length, d = (s.settings && s.settings.duree) || 0;
    app.innerHTML = '<h1 class="t white">Tu es dans la partie !</h1><img class="pion" src="' + IMG + 'pion_' + my + '.png" alt="">' +
      '<div class="card"><h2 class="t">Joueurs (' + s.players.length + ')</h2><div class="plist">' + s.players.map(function (p) { return '<div class="l"><img src="' + face(p) + '"><span>' + esc(p.name) + (p.pid === pid ? ' <i>(toi)</i>' : '') + (p.bot ? '<span class="virt">virtuel</span>' : '') + '</span></div>'; }).join('') + '</div></div>' +
      '<div class="card stack"><h2 class="t">Joueurs virtuels' + (nb ? ' (' + nb + ')' : '') + '</h2><div class="grid2"><button class="btn vert mid" id="bAdd"' + (s.players.length >= 6 ? ' disabled' : '') + '>+ Ajouter</button><button class="btn rouge mid" id="bDel"' + (nb ? '' : ' disabled') + '>− Retirer</button></div>' +
      '<div class="chips"><button id="lvN" class="' + (s.botLevel === 'novice' ? 'on' : '') + '">Débutant</button><button id="lvD" class="' + (s.botLevel !== 'novice' ? 'on' : '') + '">Malin</button></div></div>' +
      '<div class="card stack"><h2 class="t">Durée de la partie</h2><div class="chips" id="dur">' + [0, 30, 45, 60, 90].map(function (x) { return '<button data-d="' + x + '" class="' + (x === d ? 'on' : '') + '">' + (x ? x + ' min' : 'Illimitée') + '</button>'; }).join('') + '</div><p class="info">Avec une durée, le plus riche gagne quand le temps est écoulé.</p></div>' +
      '<button class="btn huge" id="start"' + (s.players.length < 2 ? ' disabled' : '') + '>Lancer la partie</button>' + (s.players.length < 2 ? '<p class="info white">Il faut au moins 2 joueurs : attends quelqu\'un ou ajoute un joueur virtuel.</p>' : '') +
      '<button class="btn blanc mid" id="chg">Changer de personnage</button>';
    $('bAdd').onclick = function () { act('bot', { op: 'add' }); };
    $('bDel').onclick = function () { act('bot', { op: 'remove' }); };
    $('lvN').onclick = function () { act('bot', { op: 'level', level: 'novice' }); };
    $('lvD').onclick = function () { act('bot', { op: 'level', level: 'detective' }); };
    Array.prototype.forEach.call(document.querySelectorAll('#dur button'), function (b) { b.onclick = function () { act('duree', { v: +b.dataset.d }); }; });
    $('start').onclick = function () { act('start'); };
    $('chg').onclick = function () { pickChar = my; act('leave'); V = null; setTimeout(function () { renderLobby(st(), null); }, 100); };
  }
  function tools(me) {
    var props = owned(pid), build = props.some(canBuild) || props.some(canSell);
    return '<div class="stack"><button class="btn vert mid" id="tProps"><img class="ic" src="' + IMG + 'ico_cle.png">Mes propriétés (' + props.length + ')</button>' +
      '<div class="grid2"><button class="btn bleu mid" id="tBuild"' + (props.some(function (i) { return C[i].g && hasGroup(pid, C[i].g); }) ? '' : ' disabled') + '><img class="ic" src="' + IMG + 'maison.png">Construire</button>' +
      '<button class="btn violet mid" id="tTrade"' + (V.trade ? ' disabled' : '') + '><img class="ic" src="' + IMG + 'ico_echange.png">Échanger</button></div></div>';
  }
  function bindTools() {
    if ($('tProps')) $('tProps').onclick = openProps;
    if ($('tBuild')) $('tBuild').onclick = openBuild;
    if ($('tTrade')) $('tTrade').onclick = openTrade;
  }
  function posTxt(me) { var c = C[me.pos]; return '<div class="where">Tu es sur : <b>' + esc(c.nom) + '</b>' + (me.jail ? ' (en prison)' : '') + '</div>'; }
  function renderStart(me) {
    app.innerHTML = fortune(me) + '<img class="pion" src="' + IMG + 'pion_' + me.char + '.png" alt="">' + posTxt(me) +
      '<button class="btn huge" id="roll"><img src="' + IMG + 'de3d_a.png" alt="">LANCER<br>LES DÉS</button>' + tools(me);
    $('roll').onclick = function () { diceShake(); send('roll'); };
    bindTools();
  }
  function renderMoving(me) {
    app.innerHTML = fortune(me) + '<img class="pion" src="' + IMG + 'pion_' + me.char + '.png" alt=""><div class="card"><h1 class="t wait">Ton pion avance…</h1>' + (V.turn && V.turn.dice ? '<p class="sub">Tu as fait ' + (V.turn.dice[0] + V.turn.dice[1]) + (V.turn.dice[0] === V.turn.dice[1] ? ' (double !)' : '') + '</p>' : '') + '<p class="sub">Regarde la télé !</p></div>';
  }
  function renderBuy(me) {
    var i = V.turn.buy, c = C[i];
    app.innerHTML = titreCard(i) + '<h1 class="t white">Tu l\'achètes ?</h1><p class="info white">Ta fortune : <b>' + fmt(me.cash) + '</b></p>' +
      '<button class="btn vert huge" id="buy"' + (me.cash < c.prix ? ' disabled' : '') + '>Acheter ' + fmt(c.prix) + '</button>' +
      '<button class="btn rouge mid" id="dec"><img class="ic" src="' + IMG + 'ico_encheres.png">Non, aux enchères</button>' +
      (me.cash < c.prix ? '<p class="info white">Pas assez d\'argent : hypothèque une propriété ou mets-la aux enchères.</p><button class="btn blanc mid" id="tProps">Mes propriétés</button>' : '');
    $('buy').onclick = function () { act('buy'); };
    $('dec').onclick = function () { act('decline'); };
    bindTools();
  }
  function renderCard(me) {
    var cd = V.turn.card || {}, ch = cd.deck === 'chance';
    app.innerHTML = '<div class="cartePiochee ' + (ch ? 'chance' : 'pot') + '"><img src="' + IMG + (ch ? 'case_chance.png' : 'case_potcommun.png') + '" alt=""><div class="k">' + (ch ? 'CHANCE' : 'POT COMMUN') + '</div><div class="x">' + esc(cd.txt || '') + '</div></div><button class="btn huge" id="ok">OK</button>';
    $('ok').onclick = function () { act('cardok'); };
  }
  function renderAfter(me) {
    var again = V.turn.again && !me.jail;
    app.innerHTML = fortune(me) + '<img class="pion small" src="' + IMG + 'pion_' + me.char + '.png" alt="">' + posTxt(me) +
      (again ? '<button class="btn huge" id="end"><img src="' + IMG + 'de3d_a.png" alt="">Double !<br>Relance</button>' : '<button class="btn huge vert" id="end">Terminer mon tour</button>') +
      tools(me) + '<p class="info white">Tu peux construire, hypothéquer ou proposer un échange avant de finir ton tour.</p>';
    $('end').onclick = function () { act('end'); };
    bindTools();
  }
  function renderJail(me) {
    app.innerHTML = '<div class="card"><h1 class="t">Prison</h1><div class="barreaux"><img src="' + IMG + 'pion_' + me.char + '.png"></div><h2 class="t" style="text-align:center;margin-top:10px">Tu es en prison ! (tour ' + me.jail + ' sur 3)</h2></div>' +
      '<div class="stack"><button class="btn vert huge" id="jr"><img src="' + IMG + 'de3d_a.png">Tenter un double</button>' +
      '<button class="btn rouge mid" id="jp"' + (me.cash < YF.AMENDE ? ' disabled' : '') + '><img class="ic" src="' + IMG + 'ico_pieces.png">Payer ' + fmt(YF.AMENDE) + '</button>' +
      '<button class="btn violet mid" id="jc"' + (me.jailCards ? '' : ' disabled') + '><img class="ic" src="' + IMG + 'ico_libere.png">Utiliser ma carte Libéré de prison</button></div>' + tools(me);
    $('jr').onclick = function () { diceShake(); send('roll'); }; $('jp').onclick = function () { act('payjail'); }; $('jc').onclick = function () { act('usecard'); };
    bindTools();
  }
  function othersList() {
    return '<div class="card"><h2 class="t">Joueurs</h2><div class="plist">' + V.players.map(function (p) { return '<div class="l"' + (p.out ? ' style="opacity:.45"' : '') + '><img src="' + face(p) + '"><span>' + esc(p.name) + (p.pid === pid ? ' <i>(toi)</i>' : '') + (p.jail ? ' 🔒' : '') + '</span><span class="c">' + (p.out ? 'Faillite' : fmt(p.cash)) + '</span></div>'; }).join('') + '</div></div>';
  }
  function renderWait(me) {
    var cur = player(V.cur), tr = V.trade && V.trade.from === pid ? V.trade : null;
    app.innerHTML = fortune(me) + '<div class="card"><div class="who"><img src="' + face(cur) + '"><div><h2 class="t" style="margin:0">Au tour de ' + esc(cur.name) + '</h2><p class="sub" style="text-align:left;margin:0">Regarde la télé…</p></div></div></div>' +
      (tr ? '<div class="card"><h2 class="t">Échange proposé à ' + esc(player(tr.to).name) + '</h2><p class="sub wait">En attente de sa réponse…</p><button class="btn rouge mid" id="tcancel">Annuler l\'échange</button></div>' : '') +
      tools(me) + othersList() + (V.endsIn ? '<p class="info white">Temps restant : ' + Math.ceil(V.endsIn / 60000) + ' min</p>' : '');
    if ($('tcancel')) $('tcancel').onclick = function () { act('tradeanswer', { ok: false }); };
    bindTools();
  }
  function renderAuction(me) {
    var a = V.auction, c = C[a.sq], w = a.bidder ? player(a.bidder) : null, mineTop = a.bidder === pid;
    var pct = Math.min(100, a.left / 150);
    app.innerHTML = '<div class="card"><h1 class="t"><img src="' + IMG + 'ico_encheres.png" style="height:44px;vertical-align:middle"> ENCHÈRES</h1></div>' + titreCard(a.sq) +
      '<div class="card"><div class="who">' + (w ? '<img src="' + face(w) + '">' : '') + '<div style="flex:1;text-align:center"><div class="sub">Meilleure offre' + (w ? ' (' + esc(w.name) + ')' : '') + '</div><div class="big">' + (a.bid ? fmt(a.bid) : '—') + '</div></div></div>' +
      '<div class="timer" style="--p:' + pct + '%"><span>' + Math.ceil(a.left / 1000) + ' s</span></div></div>' +
      (mineTop ? '<h2 class="t white" style="text-align:center">Tu as la meilleure offre !</h2>' :
        '<div class="bids">' + [10, 50, 100].map(function (x) { var amt = a.bid + x; return '<button class="btn ' + (x === 10 ? 'bleu' : x === 50 ? '' : 'violet') + '" data-a="' + amt + '"' + (amt > me.cash ? ' disabled' : '') + '>+' + x + ' €</button>'; }).join('') + '</div><button class="btn blanc mid" id="pass">Je passe</button>') +
      '<p class="info white">Ta fortune : ' + fmt(me.cash) + '</p>';
    Array.prototype.forEach.call(document.querySelectorAll('.bids .btn'), function (b) { b.onclick = function () { act('bid', { amount: +b.dataset.a }); }; });
    if ($('pass')) $('pass').onclick = function () { act('pass'); };
  }
  function chipList(ids, cash) { var h = ids.map(function (i) { return '<span class="chip" style="background:' + (C[i].couleur || '#555') + '">' + esc(C[i].nom) + '</span>'; }).join(''); if (cash) h += '<span class="chip" style="background:#14883A">' + fmt(cash) + '</span>'; return h || '<i>rien</i>'; }
  function renderTradeIn(me) {
    var t = V.trade, a = player(t.from);
    app.innerHTML = '<div class="card"><div class="who"><img src="' + face(a) + '"><h1 class="t" style="text-align:left">Échange avec ' + esc(a.name) + '</h1></div></div>' +
      '<div class="cols"><div class="card"><h3>Tu reçois</h3>' + chipList(t.give, t.gcash) + '</div><div class="card"><h3>Tu donnes</h3>' + chipList(t.get, t.rcash) + '</div></div>' +
      '<button class="btn vert huge" id="ta">Accepter</button><button class="btn rouge mid" id="tr">Refuser</button>';
    $('ta').onclick = function () { act('tradeanswer', { ok: true }); }; $('tr').onclick = function () { act('tradeanswer', { ok: false }); };
  }
  function renderDebt(me) {
    var d = V.debt, miss = d.amt - me.cash, to = d.to ? player(d.to) : null;
    app.innerHTML = '<div class="card" style="text-align:center"><h1 class="t">Pas assez d\'argent</h1><p class="sub">Tu dois ' + fmt(d.amt) + (to ? ' à ' + esc(to.name) : ' à la banque') + '</p>' +
      (miss > 0 ? '<div class="big">Il te manque ' + fmt(miss) + ' !</div>' : '<div class="big" style="color:#14883A">Tu as assez !</div>') + '<img src="' + IMG + 'ico_billets.png" style="width:120px"></div>' +
      (miss > 0 ? '<div class="stack"><button class="btn vert mid" id="dm"><img class="ic" src="' + IMG + 'ico_hypotheque.png">Hypothéquer</button><button class="btn bleu mid" id="ds"><img class="ic" src="' + IMG + 'maison.png">Vendre des maisons</button><button class="btn violet mid" id="dt"><img class="ic" src="' + IMG + 'ico_echange.png">Échanger</button></div><p class="info white">Avec tout vendre, tu pourrais réunir ' + fmt(V.liq || 0) + '.</p><button class="btn blanc mid" id="db" style="color:#D32F2F">Déclarer faillite</button>'
        : '<button class="btn vert huge" id="dp">Payer ' + fmt(d.amt) + '</button>');
    if ($('dm')) $('dm').onclick = openProps; if ($('ds')) $('ds').onclick = openBuild; if ($('dt')) $('dt').onclick = openTrade;
    if ($('dp')) $('dp').onclick = function () { act('paydebt'); };
    if ($('db')) $('db').onclick = function () { if (confirmBox('Déclarer faillite ? Tu perds la partie.')) act('bankrupt'); };
  }
  function confirmBox(t) { try { return window.confirm(t); } catch (e) { return true; } }
  function renderOver() {
    var w = player(V.winner), rk = V.players.slice().sort(function (a, b) { if (a.out !== b.out) return a.out ? 1 : -1; return b.worth - a.worth; });
    app.innerHTML = '<div class="card" style="text-align:center"><img src="' + IMG + 'ico_couronne.png" style="width:90px;margin-bottom:-14px;position:relative"><img class="pion" src="' + IMG + 'pion_' + w.char + '.png"><h1 class="t">' + (w.pid === pid ? 'Tu as gagné !' : 'Victoire de ' + esc(w.name) + ' !') + '</h1></div>' +
      '<div class="card"><div class="plist">' + rk.map(function (p, i) { return '<div class="l"><b>' + (i + 1) + '</b><img src="' + face(p) + '"><span>' + esc(p.name) + '</span><span class="c">' + (p.out ? 'Faillite' : fmt(p.worth)) + '</span></div>'; }).join('') + '</div></div>' +
      '<button class="btn vert huge" id="rp">Rejouer</button><button class="btn" id="qt" style="margin-top:12px">Quitter le jeu sur la télé</button>';
    $('rp').onclick = function () { act('replay'); };
    $('qt').onclick = function () { if (confirmBox('Fermer Yousfipoly sur la télé ?')) act('quit'); };
  }

  /* ---------- notifications ---------- */
  function showRent(n) {
    var o = player(n.to), c = C[n.sq];
    openModal('<div class="card"><div class="who"><img src="' + face(o) + '"><h1 class="t" style="text-align:left">Tu es chez ' + esc(o.name) + ' !</h1></div></div>' + titreCard(n.sq, true) +
      '<div class="card" style="text-align:center"><div class="sub">Loyer payé</div><div class="big">' + fmt(n.amt) + '</div></div><button class="btn huge" id="mClose">OK</button>');
    buzz(80);
  }

  /* ---------- fenêtres : propriétés, construire, échanger ---------- */
  var modalRender = null;
  function openModal(html, rerender) { modalRender = rerender || null; $('modalBox').innerHTML = html; $('modal').hidden = false; $('modal').scrollTop = 0; var c = $('mClose'); if (c) c.onclick = closeModal; }
  function closeModal() { $('modal').hidden = true; modalRender = null; }
  function groupsOf(ids) {
    var out = [], seen = {};
    ids.forEach(function (i) { var k = C[i].g || C[i].t; if (!seen[k]) { seen[k] = { k: k, ids: [] }; out.push(seen[k]); } seen[k].ids.push(i); });
    return out;
  }
  function gName(k) { return YF.GROUPES[k] ? YF.GROUPES[k].nom : k === 'gare' ? 'Gares' : 'Compagnies'; }
  function openProps() { renderProps(); }
  function renderProps(sel) {
    if (!V || !mine()) return;
    var me = mine(), ids = owned(pid), html = '<div class="card"><h1 class="t">Mes propriétés</h1><p class="sub">Fortune : <b>' + fmt(me.cash) + '</b> · Patrimoine : <b>' + fmt(me.worth) + '</b></p></div>';
    if (!ids.length) html += '<div class="card"><p class="sub">Tu n\'as encore aucune propriété.</p></div>';
    groupsOf(ids).forEach(function (g) {
      html += '<div class="grpT">' + esc(gName(g.k)) + (YF.GROUPES[g.k] && hasGroup(pid, g.k) ? ' — groupe complet !' : '') + '</div>';
      g.ids.forEach(function (i) {
        var p = V.props[i], c = C[i], hs = p.houses === 5 ? '<img src="' + IMG + 'hotel.png">' : new Array(p.houses + 1).join('<img src="' + IMG + 'maison.png">');
        html += '<button class="prop' + (p.mort ? ' mort' : '') + (sel === i ? ' sel' : '') + '" data-i="' + i + '"><span class="cb" style="background:' + (c.couleur || '#555') + '"></span><span class="pn">' + esc(c.nom) + '<small>Loyer actuel : ' + fmt((V.rents || {})[i] || 0) + '</small></span><span class="hs">' + hs + '</span></button>';
        if (sel === i) {
          var b = '';
          if (!p.mort && !p.houses && !(c.g && grpBuilt(c.g))) b += '<button class="btn vert mid" data-a="mortgage">Hypothéquer (+' + fmt(c.prix / 2) + ')</button>';
          if (p.mort) b += '<button class="btn mid" data-a="unmortgage"' + (me.cash < Math.ceil(c.prix * 0.55) ? ' disabled' : '') + '>Lever l\'hypothèque (−' + fmt(Math.ceil(c.prix * 0.55)) + ')</button>';
          if (canBuild(i)) b += '<button class="btn bleu mid" data-a="build">' + (p.houses === 4 ? 'Construire un hôtel' : 'Construire une maison') + ' (−' + fmt(YF.GROUPES[c.g].maison) + ')</button>';
          if (canSell(i)) b += '<button class="btn rouge mid" data-a="sell">Vendre ' + (p.houses === 5 ? 'l\'hôtel' : 'une maison') + ' (+' + fmt(YF.GROUPES[c.g].maison / 2) + ')</button>';
          if (c.g && grpBuilt(c.g) && !p.houses && !p.mort) b += '<p class="info white">Vends d\'abord les maisons du groupe pour hypothéquer.</p>';
          html += '<div class="stack" style="margin:4px 0 8px">' + (b || '<p class="info white">Aucune action possible pour le moment.</p>') + '</div>';
        }
      });
    });
    html += '<button class="btn blanc mid" id="mClose">Fermer</button>';
    openModal(html, function () { renderProps(sel); });
    Array.prototype.forEach.call(document.querySelectorAll('#modalBox .prop'), function (b) { b.onclick = function () { var i = +b.dataset.i; renderProps(sel === i ? null : i); }; });
    Array.prototype.forEach.call(document.querySelectorAll('#modalBox [data-a]'), function (b) { b.onclick = function () { act(b.dataset.a, { sq: sel }); }; });
  }
  function openBuild() { renderBuild(); }
  function renderBuild() {
    if (!V || !mine()) return;
    var me = mine(), html = '<div class="card"><h1 class="t">Construire</h1><p class="sub">Fortune : <b>' + fmt(me.cash) + '</b></p><p class="info">Il faut posséder tout le groupe de couleur. Les maisons se construisent de façon équilibrée ; à 4 maisons, la suivante devient un hôtel.</p></div>', any = false;
    Object.keys(YF.GROUPES).forEach(function (g) {
      if (!hasGroup(pid, g)) return; any = true;
      html += '<div class="card"><h2 class="t" style="color:' + YF.GROUPES[g].c + '">✔ Groupe ' + YF.GROUPES[g].nom.toLowerCase() + ' complet !</h2><p class="sub">Prix d\'une maison : ' + fmt(YF.GROUPES[g].maison) + '</p><div class="stack">';
      YF.groupe(g).forEach(function (c) {
        var p = V.props[c.i], lab = p.houses === 5 ? 'Hôtel' : p.houses + ' maison' + (p.houses > 1 ? 's' : '');
        html += '<div class="prop" style="cursor:default"><span class="cb" style="background:' + c.couleur + '"></span><span class="pn">' + esc(c.nom) + '<small>' + lab + (p.mort ? ' · hypothéquée' : '') + '</small></span><span class="step"><button class="m" data-s="' + c.i + '"' + (canSell(c.i) ? '' : ' disabled style="opacity:.35"') + '>−</button><button class="p" data-b="' + c.i + '"' + (canBuild(c.i) ? '' : ' disabled style="opacity:.35"') + '>+</button></span></div>';
      });
      html += '</div></div>';
    });
    if (!any) html += '<div class="card"><p class="sub">Tu n\'as encore aucun groupe de couleur complet. Achète ou échange des rues pour en compléter un !</p></div>';
    html += '<button class="btn blanc mid" id="mClose">Fermer</button>';
    openModal(html, renderBuild);
    Array.prototype.forEach.call(document.querySelectorAll('#modalBox [data-b]'), function (b) { b.onclick = function () { act('build', { sq: +b.dataset.b }); }; });
    Array.prototype.forEach.call(document.querySelectorAll('#modalBox [data-s]'), function (b) { b.onclick = function () { act('sell', { sq: +b.dataset.s }); }; });
  }
  var TR = null;
  function openTrade() { TR = { to: null, give: [], get: [], gcash: 0, rcash: 0 }; renderTrade(); }
  function renderTrade() {
    if (!V || !mine() || !TR) return;
    var me = mine(), others = V.players.filter(function (p) { return p.pid !== pid && !p.out; });
    var html = '<div class="card"><h1 class="t">Échanger</h1><p class="sub">Avec qui ?</p><div class="grid3">' + others.map(function (p) { return '<button class="choix' + (TR.to === p.pid ? ' sel' : '') + '" data-to="' + p.pid + '"><img src="' + IMG + 'pion_' + p.char + '.png"><span>' + esc(p.name) + '</span></button>'; }).join('') + '</div></div>';
    if (TR.to) {
      var o = player(TR.to);
      function col(id, list, key) {
        var ids = owned(id).filter(function (i) { return tradable(id, i); }), h = '';
        ids.forEach(function (i) { h += '<button class="prop' + (list.indexOf(i) >= 0 ? ' sel' : '') + (V.props[i].mort ? ' mort' : '') + '" data-k="' + key + '" data-i="' + i + '" style="padding:6px 8px"><span class="cb" style="background:' + (C[i].couleur || '#555') + '"></span><span class="pn" style="font-size:.92rem">' + esc(C[i].nom) + '</span></button>'; });
        return h || '<p class="info">Rien à échanger</p>';
      }
      html += '<div class="cols"><div><h3>Je donne</h3><div class="stack" style="gap:6px">' + col(pid, TR.give, 'give') + '</div></div><div><h3>Je reçois</h3><div class="stack" style="gap:6px">' + col(TR.to, TR.get, 'get') + '</div></div></div>' +
        '<div class="cols"><div class="card" style="padding:10px"><div class="sub">Je donne</div><div class="step" style="justify-content:center"><button class="m" data-c="gcash" data-d="-50">−</button><b>' + TR.gcash + ' €</b><button class="p" data-c="gcash" data-d="50">+</button></div></div>' +
        '<div class="card" style="padding:10px"><div class="sub">Je reçois</div><div class="step" style="justify-content:center"><button class="m" data-c="rcash" data-d="-50">−</button><b>' + TR.rcash + ' €</b><button class="p" data-c="rcash" data-d="50">+</button></div></div></div>' +
        '<button class="btn vert huge" id="tSend">Proposer</button><p class="info white">' + esc(o.name) + ' devra accepter sur son téléphone.</p>';
    }
    html += '<button class="btn blanc mid" id="mClose">Fermer</button>';
    openModal(html, renderTrade);
    Array.prototype.forEach.call(document.querySelectorAll('#modalBox [data-to]'), function (b) { b.onclick = function () { TR = { to: b.dataset.to, give: [], get: [], gcash: 0, rcash: 0 }; renderTrade(); }; });
    Array.prototype.forEach.call(document.querySelectorAll('#modalBox [data-k]'), function (b) { b.onclick = function () { var l = TR[b.dataset.k], i = +b.dataset.i, x = l.indexOf(i); if (x >= 0) l.splice(x, 1); else l.push(i); renderTrade(); }; });
    Array.prototype.forEach.call(document.querySelectorAll('#modalBox [data-c]'), function (b) { b.onclick = function () { var k = b.dataset.c, lim = k === 'gcash' ? me.cash : (player(TR.to) || {}).cash || 0; TR[k] = Math.max(0, Math.min(lim, TR[k] + (+b.dataset.d))); renderTrade(); }; });
    if ($('tSend')) $('tSend').onclick = function () {
      if (!TR.give.length && !TR.get.length && !TR.gcash && !TR.rcash) return toast('Choisis au moins une chose à échanger');
      act('trade', { to: TR.to, give: TR.give, get: TR.get, gcash: TR.gcash, rcash: TR.rcash }); closeModal(); toast('Proposition envoyée !');
    };
  }
  // les fenêtres ouvertes se mettent à jour quand l'état change
  var _render = render;
  render = function () { _render(); if (!$('modal').hidden && modalRender && V && V.phase === 'play') modalRender(); };

  /* ---------- réglages ---------- */
  $('gear').onclick = function () {
    openModal('<div class="card stack"><h1 class="t">Réglages</h1><label>Musique de la télé<input type="range" id="vm" min="0" max="100" value="65"></label><label>Bruitages de la télé<input type="range" id="vs" min="0" max="100" value="80"></label>' +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="vb"' + (vibe ? ' checked' : '') + '> Vibrations</label></div>' +
      '<div class="card rules"><h1 class="t">Règles</h1>' +
      '<h3>But du jeu</h3><p>Être le dernier joueur à ne pas faire faillite… ou le plus riche quand le temps est écoulé.</p>' +
      '<h3>À ton tour</h3><p>Lance les dés : ton pion avance tout seul. Un double te fait rejouer, mais 3 doubles d\'affilée t\'envoient en prison.</p>' +
      '<h3>Acheter</h3><p>Sur une case libre, tu peux l\'acheter. Sinon, elle part aux enchères : tout le monde peut enchérir.</p>' +
      '<h3>Loyers</h3><p>Sur la propriété d\'un autre, tu paies un loyer. Le loyer double si le propriétaire a tout le groupe de couleur, et grimpe avec les maisons et l\'hôtel.</p>' +
      '<h3>Construire</h3><p>Avec un groupe complet, construis des maisons de façon équilibrée, puis un hôtel après 4 maisons.</p>' +
      '<h3>Prison</h3><p>Pour sortir : fais un double, paie 50 €, ou utilise une carte « Libéré de prison ». Après 3 tours, tu paies 50 € et tu sors.</p>' +
      '<h3>Pas assez d\'argent ?</h3><p>Vends des maisons (à moitié prix) ou hypothèque des propriétés. Si ça ne suffit pas, c\'est la faillite !</p>' +
      '<h3>Départ</h3><p>Chaque passage par le Départ rapporte 200 €.</p></div><button class="btn blanc mid" id="mClose">Fermer</button>');
    $('vm').onchange = $('vs').onchange = function () { send('vol', { music: $('vm').value / 100, sfx: $('vs').value / 100 }); };
    $('vb').onchange = function () { vibe = this.checked; try { localStorage.setItem('ypoly_vibe', vibe ? '1' : '0'); } catch (e) {} };
  };
  $('modal').addEventListener('click', function (e) { if (e.target.id === 'mClose') closeModal(); });

  window.YF_PHONE = { state: function () { return V; }, pid: pid };
  if (room) connect(); else render();
})();
