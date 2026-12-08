/* Yousfipoly — moteur de jeu (la télé est l'arbitre) */
var YF = YF || {};
YF.Engine = function (ev) {
  var C = YF.CASES, self = this;
  ev = ev || {};
  function emit(name) { var a = Array.prototype.slice.call(arguments, 1); if (ev[name]) ev[name].apply(null, a); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function d6() { return 1 + Math.floor(Math.random() * 6); }

  this.reset = function () {
    this.phase = 'lobby'; this.players = []; this.props = {}; this.turn = null; this.cur = 0;
    this.auction = null; this.trade = null; this.winner = null; this.log = [];
    this.settings = this.settings || { duree: 0 };
    this.startedAt = 0; this.endsAt = 0;
  };
  this.reset();

  /* ---------- joueurs ---------- */
  this.player = function (pid) { for (var i = 0; i < this.players.length; i++) if (this.players[i].pid === pid) return this.players[i]; return null; };
  this.byChar = function (ch) { for (var i = 0; i < this.players.length; i++) if (this.players[i].char === ch) return this.players[i]; return null; };
  this.curPlayer = function () { return this.players[this.cur]; };
  this.active = function () { return this.players.filter(function (p) { return !p.out; }); };
  this.humans = function () { return this.players.filter(function (p) { return !p.bot; }); };
  function newPlayer(pid, name, ch, bot, level) {
    return { pid: pid, name: name, char: ch, bot: !!bot, level: level || 'detective', cash: YF.START_CASH, pos: 0, jail: 0, jailCards: 0, out: false, doubles: 0 };
  }
  this.join = function (pid, name, ch) {
    var p = this.player(pid);
    if (this.phase !== 'lobby') return p ? 'ok' : 'started';
    var other = this.byChar(ch);
    if (other && other.pid !== pid) return 'taken';
    if (!YF.char(ch)) return 'bad';
    if (p) { p.name = name; p.char = ch; return 'ok'; }
    if (this.players.length >= 6) return 'full';
    this.players.push(newPlayer(pid, name, ch)); return 'ok';
  };
  this.leave = function (pid) { if (this.phase !== 'lobby') return; this.players = this.players.filter(function (p) { return p.pid !== pid; }); };
  this.addBot = function (level) {
    if (this.phase !== 'lobby' || this.players.length >= 6) return null;
    var free = YF.CHARS.filter(function (c) { return !self.byChar(c.id); });
    if (!free.length) return null;
    var ch = shuffle(free.slice())[0];
    var p = newPlayer('bot-' + ch.id, ch.nom, ch.id, true, level); this.players.push(p); return p;
  };
  this.removeBot = function () { if (this.phase !== 'lobby') return null; for (var i = this.players.length - 1; i >= 0; i--) if (this.players[i].bot) return this.players.splice(i, 1)[0]; return null; };
  this.setBotLevel = function (l) { this.players.forEach(function (p) { if (p.bot) p.level = l; }); };

  this.start = function () {
    if (this.players.length < 2 || !this.humans().length) return false;
    this.props = {}; this.log = []; this.winner = null; this.auction = null; this.trade = null;
    this.players.forEach(function (p) { var n = newPlayer(p.pid, p.name, p.char, p.bot, p.level); for (var k in n) p[k] = n[k]; });
    shuffle(this.players);
    this.decks = { chance: shuffle(YF.CHANCE.map(function (c, i) { return i; })), pot: shuffle(YF.POT.map(function (c, i) { return i; })) };
    this.phase = 'play'; this.cur = 0; this.startedAt = Date.now();
    this.endsAt = this.settings.duree ? this.startedAt + this.settings.duree * 60000 : 0;
    this.beginTurn(); return true;
  };

  /* ---------- propriétés ---------- */
  this.prop = function (i) { return this.props[i] || null; };
  this.owned = function (pid) { var r = []; for (var k in this.props) if (this.props[k].owner === pid) r.push(+k); return r.sort(function (a, b) { return a - b; }); };
  this.hasGroup = function (pid, g) { return YF.groupe(g).every(function (c) { var p = self.props[c.i]; return p && p.owner === pid; }); };
  this.countType = function (pid, t) { return C.filter(function (c) { var p = self.props[c.i]; return c.t === t && p && p.owner === pid; }).length; };
  this.groupHasBuildings = function (g) { return YF.groupe(g).some(function (c) { var p = self.props[c.i]; return p && p.houses > 0; }); };
  this.rent = function (i, dice) {
    var c = C[i], p = this.props[i]; if (!p || p.mort) return 0;
    if (c.t === 'rue') { if (p.houses) return c.loyers[p.houses]; return this.hasGroup(p.owner, c.g) && !YF.groupe(c.g).some(function (x) { var q = self.props[x.i]; return q && q.mort; }) ? c.loyers[0] * 2 : c.loyers[0]; }
    if (c.t === 'gare') return YF.GARE_LOYERS[this.countType(p.owner, 'gare') - 1];
    if (c.t === 'cie') return (dice || 7) * (this.countType(p.owner, 'cie') === 2 ? 10 : 4);
    return 0;
  };
  this.worth = function (p) {
    var w = p.cash;
    this.owned(p.pid).forEach(function (i) { var c = C[i], pr = self.props[i]; w += pr.mort ? c.prix / 2 : c.prix; if (pr.houses) w += pr.houses * YF.GROUPES[c.g].maison; });
    return w;
  };
  this.liquidity = function (p) {
    var v = p.cash;
    this.owned(p.pid).forEach(function (i) { var c = C[i], pr = self.props[i]; if (pr.houses) v += pr.houses * YF.GROUPES[c.g].maison / 2; if (!pr.mort) v += c.prix / 2; });
    return v;
  };

  /* ---------- tour ---------- */
  this.beginTurn = function () {
    var p = this.curPlayer();
    this.turn = { pid: p.pid, stage: p.jail ? 'jail' : 'start', dice: null, doubles: false, again: false };
    p.doubles = 0;
    emit('turn', p);
  };
  this.nextTurn = function () {
    if (this.phase !== 'play') return;
    if (this.endsAt && Date.now() >= this.endsAt) return this.finishByTime();
    var n = this.players.length, i = this.cur;
    for (var k = 0; k < n; k++) { i = (i + 1) % n; if (!this.players[i].out) break; }
    this.cur = i; this.beginTurn();
  };
  this.isCur = function (pid) { return this.phase === 'play' && this.turn && this.turn.pid === pid; };
  this.options = function (pid) {
    var p = this.player(pid), t = this.turn; if (!p || !this.isCur(pid)) return null;
    return { stage: t.stage, canPay: p.cash >= YF.AMENDE, card: p.jailCards > 0 };
  };

  this.roll = function (pid) {
    var t = this.turn, p = this.player(pid);
    if (!this.isCur(pid) || (t.stage !== 'start' && t.stage !== 'jail')) return false;
    var a = d6(), b = d6(); t.dice = [a, b]; t.doubles = a === b;
    emit('roll', p, a, b);
    if (t.stage === 'jail') {
      if (t.doubles) { p.jail = 0; this.log.push(p.name + ' fait un double et sort de prison !'); emit('jailFree', p, 'double'); t.again = false; this.moveBy(p, a + b); }
      else {
        p.jail++;
        if (p.jail > 3) { p.jail = 0; this.log.push(p.name + ' paie ' + YF.fmt(YF.AMENDE) + ' et sort de prison'); emit('jailFree', p, 'pay'); this.charge(p, YF.AMENDE, null, function () { self.moveBy(p, a + b); }); }
        else { this.log.push(p.name + ' reste en prison'); t.stage = 'after'; emit('stay', p); }
      }
      return true;
    }
    if (t.doubles) { p.doubles++; if (p.doubles >= 3) { this.log.push(p.name + ' fait 3 doubles : prison !'); this.sendJail(p); return true; } }
    t.again = t.doubles;
    this.moveBy(p, a + b);
    return true;
  };
  this.payJail = function (pid) {
    var p = this.player(pid); if (!this.isCur(pid) || this.turn.stage !== 'jail' || p.cash < YF.AMENDE) return false;
    p.cash -= YF.AMENDE; p.jail = 0; this.turn.stage = 'start'; this.log.push(p.name + ' paie ' + YF.fmt(YF.AMENDE) + ' pour sortir de prison');
    emit('money', p, -YF.AMENDE, null); emit('jailFree', p, 'pay'); return true;
  };
  this.useCard = function (pid) {
    var p = this.player(pid); if (!this.isCur(pid) || this.turn.stage !== 'jail' || !p.jailCards) return false;
    p.jailCards--; p.jail = 0; this.turn.stage = 'start'; this.log.push(p.name + ' utilise sa carte Libéré de prison');
    emit('jailFree', p, 'card'); return true;
  };
  this.moveBy = function (p, n) {
    var path = [], pos = p.pos, passed = false;
    for (var i = 0; i < Math.abs(n); i++) { pos = (pos + (n > 0 ? 1 : 39)) % 40; path.push(pos); if (n > 0 && pos === 0) passed = true; }
    p.pos = pos; this.turn.stage = 'moving';
    if (passed) { p.cash += YF.SALAIRE; this.log.push(p.name + ' passe par le Départ : +' + YF.fmt(YF.SALAIRE)); }
    emit('move', p, path, passed);
    this.land(p);
  };
  this.moveTo = function (p, dest, collect) {
    var path = [], pos = p.pos, passed = false;
    while (pos !== dest) { pos = (pos + 1) % 40; path.push(pos); if (pos === 0) passed = true; }
    p.pos = dest;
    if (passed && collect) { p.cash += YF.SALAIRE; this.log.push(p.name + ' passe par le Départ : +' + YF.fmt(YF.SALAIRE)); }
    emit('move', p, path, passed && collect);
  };
  this.sendJail = function (p) {
    p.pos = 10; p.jail = 1; p.doubles = 0; this.turn.again = false; this.turn.stage = 'after';
    emit('jail', p);
  };

  this.land = function (p, opts) {
    opts = opts || {};
    var c = C[p.pos], t = this.turn, pr = this.props[p.pos];
    t.stage = 'after';
    emit('land', p, c);
    if (c.t === 'rue' || c.t === 'gare' || c.t === 'cie') {
      if (!pr) { t.stage = 'buy'; t.buy = p.pos; this.log.push(p.name + ' tombe sur ' + c.nom + ' (libre, ' + YF.fmt(c.prix) + ')'); emit('offer', p, c); return; }
      if (pr.owner === p.pid) { this.log.push(p.name + ' est chez lui à ' + c.nom); return; }
      if (pr.mort) { this.log.push(c.nom + ' est hypothéquée : pas de loyer'); return; }
      var dice = t.dice ? t.dice[0] + t.dice[1] : 7, r;
      if (opts.cie10) r = dice * 10;
      else { r = this.rent(p.pos, dice); if (opts.double) r *= 2; }
      var owner = this.player(pr.owner);
      this.log.push(p.name + ' paie ' + YF.fmt(r) + ' de loyer à ' + owner.name);
      emit('rent', p, owner, r, c);
      this.charge(p, r, owner);
      return;
    }
    if (c.t === 'taxe') { this.log.push(p.name + ' paie ' + c.nom.toLowerCase() + ' : ' + YF.fmt(c.montant)); emit('tax', p, c.montant, c); this.charge(p, c.montant, null); return; }
    if (c.t === 'chance' || c.t === 'pot') { this.draw(p, c.t); return; }
    if (c.t === 'allerprison') { this.log.push(p.name + ' va en prison !'); this.sendJail(p); return; }
  };

  /* ---------- cartes ---------- */
  this.draw = function (p, deck) {
    var d = this.decks[deck];
    if (!d.length) this.decks[deck] = d = shuffle((deck === 'chance' ? YF.CHANCE : YF.POT).map(function (c, i) { return i; }));
    var idx = d.shift(), card = (deck === 'chance' ? YF.CHANCE : YF.POT)[idx];
    if (!card.free) d.push(idx); // la carte prison revient quand elle est jouée (simplifié : on ne la remet pas)
    this.turn.stage = 'card'; this.turn.card = { deck: deck, txt: card.txt, idx: idx };
    this.log.push(p.name + ' pioche une carte ' + (deck === 'chance' ? 'Chance' : 'Pot commun'));
    emit('card', p, deck, card);
    this.turn.pendingCard = card;
  };
  this.cardOk = function (pid) {
    var p = this.player(pid), t = this.turn; if (!this.isCur(pid) || t.stage !== 'card') return false;
    var card = t.pendingCard; t.pendingCard = null; t.card = null; t.stage = 'after';
    this.applyCard(p, card); return true;
  };
  this.applyCard = function (p, k) {
    var others = this.active().filter(function (q) { return q.pid !== p.pid; });
    if (k.m > 0) { p.cash += k.m; emit('money', p, k.m, null); }
    else if (k.m < 0) { this.charge(p, -k.m, null); }
    else if (k.free) { p.jailCards++; }
    else if (k.jail) { this.sendJail(p); }
    else if (k.each > 0) { others.forEach(function (q) { self.queueCharge(q, k.each, p); }); this.flushCharges(); }
    else if (k.each < 0) { var tot = -k.each * others.length; this.charge(p, tot, null, function () { others.forEach(function (q) { q.cash += -k.each; emit('money', q, -k.each, p); }); }); }
    else if (k.rep) {
      var tot2 = 0; this.owned(p.pid).forEach(function (i) { var h = self.props[i].houses; if (h === 5) tot2 += k.rep[1]; else tot2 += h * k.rep[0]; });
      if (tot2) { this.log.push(p.name + ' paie ' + YF.fmt(tot2) + ' de réparations'); this.charge(p, tot2, null); } else this.log.push(p.name + ' n\'a rien à réparer !');
    }
    else if (k.go != null) { this.moveTo(p, k.go, true); this.land(p); }
    else if (k.back) { this.moveBy(p, -k.back); }
    else if (k.gare || k.cie) {
      var pos = p.pos, t = k.gare ? 'gare' : 'cie';
      do { pos = (pos + 1) % 40; } while (C[pos].t !== t);
      this.moveTo(p, pos, true);
      if (k.cie) { var a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6); this.turn.dice = [a, b]; }
      this.land(p, k.gare ? { double: true } : { cie10: true });
    }
  };

  /* ---------- argent et dettes ---------- */
  // fait payer p ; s'il n'a pas assez, il passe en « dette » et doit vendre / hypothéquer / déclarer faillite
  this.charge = function (p, amt, creditor, then) {
    if (amt <= 0) { then && then(); return; }
    if (p.cash >= amt) {
      p.cash -= amt; if (creditor) creditor.cash += amt;
      emit('money', p, -amt, creditor);
      then && then(); return;
    }
    this.debts = this.debts || [];
    this.debts.push({ pid: p.pid, amt: amt, to: creditor ? creditor.pid : null, then: then });
    this.syncDebt();
  };
  this.queueCharge = function (p, amt, creditor) { this._q = this._q || []; this._q.push([p, amt, creditor]); };
  this.flushCharges = function () { var q = this._q || []; this._q = []; q.forEach(function (x) { self.charge(x[0], x[1], x[2]); }); };
  this.debtOf = function (pid) { var d = this.debts || []; for (var i = 0; i < d.length; i++) if (d[i].pid === pid) return d[i]; return null; };
  this.syncDebt = function () { var d = (this.debts || [])[0]; if (d) emit('debt', this.player(d.pid), d.amt, d.to ? this.player(d.to) : null); };
  this.payDebt = function (pid) {
    var d = this.debtOf(pid), p = this.player(pid); if (!d || p.cash < d.amt) return false;
    p.cash -= d.amt; var cr = d.to ? this.player(d.to) : null; if (cr) cr.cash += d.amt;
    this.debts = this.debts.filter(function (x) { return x !== d; });
    emit('money', p, -d.amt, cr); this.log.push(p.name + ' règle sa dette de ' + YF.fmt(d.amt));
    d.then && d.then(); this.syncDebt(); return true;
  };
  this.bankrupt = function (pid) {
    var p = this.player(pid); if (!p || p.out) return false;
    var d = this.debtOf(pid), cr = d && d.to ? this.player(d.to) : null;
    this.debts = (this.debts || []).filter(function (x) { return x.pid !== pid; });
    // tout part au créancier, ou retourne à la banque
    this.owned(pid).forEach(function (i) {
      var pr = self.props[i];
      if (pr.houses) { p.cash += pr.houses * YF.GROUPES[C[i].g].maison / 2; pr.houses = 0; }
      if (cr) pr.owner = cr.pid; else delete self.props[i];
    });
    if (cr) { cr.cash += Math.max(0, p.cash); cr.jailCards += p.jailCards; }
    p.cash = 0; p.out = true; p.jailCards = 0;
    if (this.auction && this.auction.bidder === pid) this.auction.bidder = null;
    this.log.push(p.name + ' fait faillite' + (cr ? ' au profit de ' + cr.name : '') + ' !');
    emit('bankrupt', p, cr);
    var act = this.active();
    if (act.length <= 1 || !act.some(function (x) { return !x.bot; })) {
      this.phase = 'over'; this.winner = act.length === 1 ? act[0].pid : this.richest().pid; emit('over', this.player(this.winner), act.length === 1 ? 'last' : 'humans'); return true;
    }
    if (this.turn && this.turn.pid === pid) { this.turn.again = false; this.syncDebt(); this.nextTurn(); return true; }
    this.syncDebt(); return true;
  };
  this.richest = function () { var b = null, bw = -1; this.active().forEach(function (p) { var w = self.worth(p); if (w > bw) { bw = w; b = p; } }); return b; };
  this.finishByTime = function () {
    this.phase = 'over'; var w = this.richest(); this.winner = w.pid; this.log.push('Fin du temps ! ' + w.name + ' est le plus riche.');
    emit('over', w, 'time');
  };

  /* ---------- achat et enchères ---------- */
  this.buy = function (pid) {
    var p = this.player(pid), t = this.turn; if (!this.isCur(pid) || t.stage !== 'buy') return false;
    var c = C[t.buy]; if (p.cash < c.prix) return false;
    p.cash -= c.prix; this.props[t.buy] = { owner: pid, houses: 0, mort: false };
    this.log.push(p.name + ' achète ' + c.nom + ' pour ' + YF.fmt(c.prix));
    emit('bought', p, c, c.prix); t.stage = 'after'; t.buy = null; return true;
  };
  this.decline = function (pid) {
    var t = this.turn; if (!this.isCur(pid) || t.stage !== 'buy') return false;
    var i = t.buy; t.buy = null; t.stage = 'auction'; this.startAuction(i); return true;
  };
  this.startAuction = function (i) {
    this.auction = { sq: i, bid: 0, bidder: null, passed: {}, ends: Date.now() + 15000 };
    this.log.push('Enchères pour ' + C[i].nom + ' !');
    emit('auction', this.auction);
  };
  this.bid = function (pid, amount) {
    var a = this.auction, p = this.player(pid); if (!a || !p || p.out || a.passed[pid]) return false;
    amount = Math.round(amount); if (amount <= a.bid || amount > p.cash) return false;
    a.bid = amount; a.bidder = pid; a.ends = Math.max(a.ends, Date.now() + 7000);
    emit('bid', a, p); this.checkAuction(); return true;
  };
  this.passAuction = function (pid) { var a = this.auction; if (!a || a.passed[pid] || a.bidder === pid) return false; a.passed[pid] = true; emit('bid', a, null); this.checkAuction(); return true; };
  this.checkAuction = function (force) {
    var a = this.auction; if (!a) return;
    var left = this.active().filter(function (p) { return !a.passed[p.pid]; });
    var done = force || Date.now() >= a.ends || left.length === 0 || (a.bidder && left.length === 1 && left[0].pid === a.bidder);
    if (!done) return;
    this.auction = null;
    if (a.bidder) {
      var w = this.player(a.bidder); w.cash -= a.bid; this.props[a.sq] = { owner: w.pid, houses: 0, mort: false };
      this.log.push(w.name + ' remporte ' + C[a.sq].nom + ' aux enchères pour ' + YF.fmt(a.bid));
      emit('auctionEnd', a, w);
    } else { this.log.push('Personne n\'a enchéri pour ' + C[a.sq].nom); emit('auctionEnd', a, null); }
    if (this.turn && this.turn.stage === 'auction') this.turn.stage = 'after';
  };

  /* ---------- fin de tour ---------- */
  this.endTurn = function (pid) {
    var t = this.turn; if (!this.isCur(pid) || t.stage !== 'after' || this.debtOf(pid) || this.auction) return false;
    if (t.again && !this.player(pid).jail) { t.again = false; t.stage = 'start'; t.dice = null; emit('again', this.player(pid)); return true; }
    this.nextTurn(); return true;
  };

  /* ---------- construction et hypothèques ---------- */
  this.canBuild = function (pid, i) {
    var c = C[i], pr = this.props[i], p = this.player(pid);
    if (!pr || pr.owner !== pid || c.t !== 'rue' || pr.houses >= 5 || pr.mort) return false;
    if (!this.hasGroup(pid, c.g)) return false;
    var grp = YF.groupe(c.g); if (grp.some(function (x) { return self.props[x.i].mort; })) return false;
    var min = Math.min.apply(null, grp.map(function (x) { return self.props[x.i].houses; }));
    return pr.houses === min && p.cash >= YF.GROUPES[c.g].maison;
  };
  this.canSell = function (pid, i) {
    var c = C[i], pr = this.props[i]; if (!pr || pr.owner !== pid || !pr.houses) return false;
    var max = Math.max.apply(null, YF.groupe(c.g).map(function (x) { return self.props[x.i].houses; }));
    return pr.houses === max;
  };
  this.build = function (pid, i) {
    if (!this.canBuild(pid, i) || this.auction) return false;
    var p = this.player(pid), c = C[i], cost = YF.GROUPES[c.g].maison;
    p.cash -= cost; this.props[i].houses++;
    this.log.push(p.name + (this.props[i].houses === 5 ? ' construit un hôtel' : ' construit une maison') + ' à ' + c.nom);
    emit('build', p, i, -cost); return true;
  };
  this.sellHouse = function (pid, i) {
    if (!this.canSell(pid, i)) return false;
    var p = this.player(pid), c = C[i], v = YF.GROUPES[c.g].maison / 2;
    p.cash += v; this.props[i].houses--;
    this.log.push(p.name + ' vend une maison à ' + c.nom + ' (+' + YF.fmt(v) + ')');
    emit('build', p, i, v); return true;
  };
  this.mortgage = function (pid, i) {
    var pr = this.props[i], c = C[i], p = this.player(pid);
    if (!pr || pr.owner !== pid || pr.mort || pr.houses) return false;
    if (c.g && this.groupHasBuildings(c.g)) return false;
    pr.mort = true; p.cash += c.prix / 2;
    this.log.push(p.name + ' hypothèque ' + c.nom + ' (+' + YF.fmt(c.prix / 2) + ')');
    emit('mortgage', p, i, true); return true;
  };
  this.unmortgage = function (pid, i) {
    var pr = this.props[i], c = C[i], p = this.player(pid), cost = Math.ceil(c.prix * 0.55);
    if (!pr || pr.owner !== pid || !pr.mort || p.cash < cost) return false;
    pr.mort = false; p.cash -= cost;
    this.log.push(p.name + ' lève l\'hypothèque de ' + c.nom + ' (−' + YF.fmt(cost) + ')');
    emit('mortgage', p, i, false); return true;
  };

  /* ---------- échanges ---------- */
  this.tradable = function (pid, i) { var pr = this.props[i]; if (!pr || pr.owner !== pid) return false; var c = C[i]; return !(c.g && this.groupHasBuildings(c.g)); };
  this.proposeTrade = function (from, to, give, get, gcash, rcash) {
    var a = this.player(from), b = this.player(to);
    if (!a || !b || a.out || b.out || from === to || this.trade || this.phase !== 'play') return false;
    give = (give || []).filter(function (i) { return self.tradable(from, i); });
    get = (get || []).filter(function (i) { return self.tradable(to, i); });
    gcash = Math.max(0, Math.min(a.cash, Math.round(gcash || 0))); rcash = Math.max(0, Math.min(b.cash, Math.round(rcash || 0)));
    if (!give.length && !get.length && !gcash && !rcash) return false;
    this.trade = { from: from, to: to, give: give, get: get, gcash: gcash, rcash: rcash, at: Date.now() };
    this.log.push(a.name + ' propose un échange à ' + b.name);
    emit('trade', this.trade); return true;
  };
  this.answerTrade = function (pid, ok) {
    var t = this.trade; if (!t || (t.to !== pid && !(t.from === pid && !ok))) return false;
    this.trade = null;
    var a = this.player(t.from), b = this.player(t.to);
    if (!ok) { this.log.push(b.name + ' refuse l\'échange'); emit('tradeEnd', t, false); return true; }
    var valid = t.give.every(function (i) { return self.tradable(t.from, i); }) && t.get.every(function (i) { return self.tradable(t.to, i); }) && a.cash >= t.gcash && b.cash >= t.rcash;
    if (!valid) { this.log.push('Échange impossible : la situation a changé'); emit('tradeEnd', t, false); return true; }
    t.give.forEach(function (i) { self.props[i].owner = t.to; });
    t.get.forEach(function (i) { self.props[i].owner = t.from; });
    a.cash += t.rcash - t.gcash; b.cash += t.gcash - t.rcash;
    this.log.push(b.name + ' accepte l\'échange avec ' + a.name);
    emit('tradeEnd', t, true); return true;
  };
};
