/* Yousfipoly — joueurs virtuels
   Novice : achète un peu au hasard, construit tard, enchérit timidement.
   Détective (le niveau « malin ») : garde une réserve, vise les groupes complets, construit vite. */
var YF = YF || {};
YF.Bot = (function () {
  var C = YF.CASES;
  function smart(p) { return p.level !== 'novice'; }
  function reserve(E, p) { return smart(p) ? 150 + 25 * E.active().length : 60; }
  function groupGain(E, p, i) {
    var c = C[i]; if (!c.g) return 0;
    var grp = YF.groupe(c.g), mine = grp.filter(function (x) { var q = E.props[x.i]; return q && q.owner === p.pid; }).length;
    return mine === grp.length - 1 ? 2 : mine > 0 ? 1 : 0;
  }
  function maxBid(E, p, i) {
    var c = C[i], g = groupGain(E, p, i), f = smart(p) ? (g === 2 ? 1.6 : g === 1 ? 1.2 : 0.95) : (0.6 + Math.random() * 0.5);
    // empêcher un adversaire de compléter un groupe
    if (smart(p) && c.g) E.active().forEach(function (q) { if (q.pid !== p.pid && groupGain(E, q, i) === 2) f = Math.max(f, 1.3); });
    return Math.max(0, Math.min(p.cash - (smart(p) ? 50 : 0), Math.round(c.prix * f)));
  }
  // construire, lever les hypothèques
  function manage(E, p) {
    var acts = [];
    if (p.cash > reserve(E, p) + 100) {
      var best = null;
      E.owned(p.pid).forEach(function (i) { if (E.canBuild(p.pid, i)) { var cost = YF.GROUPES[C[i].g].maison; if (p.cash - cost >= reserve(E, p) && (!best || C[i].prix > C[best].prix)) best = i; } });
      if (best != null) acts.push({ t: 'build', sq: best });
      else {
        var m = E.owned(p.pid).filter(function (i) { return E.props[i].mort && p.cash - C[i].prix * 0.55 > reserve(E, p) + 200; });
        if (m.length) acts.push({ t: 'unmortgage', sq: m[0] });
      }
    }
    return acts[0] || null;
  }
  // trouver de l'argent pour payer une dette
  function raise(E, p) {
    var own = E.owned(p.pid);
    // vendre les maisons d'abord (les plus chères)
    var sell = own.filter(function (i) { return E.canSell(p.pid, i); }).sort(function (a, b) { return C[b].prix - C[a].prix; });
    if (sell.length) return { t: 'sell', sq: sell[0] };
    // hypothéquer : d'abord ce qui ne fait pas partie d'un groupe complet
    var mort = own.filter(function (i) { var pr = E.props[i]; return !pr.mort && !pr.houses && !(C[i].g && E.groupHasBuildings(C[i].g)); })
      .sort(function (a, b) { var ga = C[a].g && E.hasGroup(p.pid, C[a].g) ? 1 : 0, gb = C[b].g && E.hasGroup(p.pid, C[b].g) ? 1 : 0; return ga - gb || C[a].prix - C[b].prix; });
    if (mort.length) return { t: 'mortgage', sq: mort[0] };
    return { t: 'bankrupt' };
  }
  function tradeValue(E, pid, list) { var v = 0; list.forEach(function (i) { var pr = E.props[i]; v += pr && pr.mort ? C[i].prix / 2 : C[i].prix; }); return v; }
  function completes(E, pid, gain, lose) {
    // le joueur pid complète-t-il un groupe avec ces propriétés ?
    var g = {};
    gain.forEach(function (i) { if (C[i].g) g[C[i].g] = 1; });
    return Object.keys(g).some(function (grp) {
      return YF.groupe(grp).every(function (c) { var pr = E.props[c.i]; return (pr && pr.owner === pid && lose.indexOf(c.i) < 0) || gain.indexOf(c.i) >= 0; });
    });
  }
  // réponse à une proposition d'échange
  function answer(E, p, t) {
    var get = tradeValue(E, p.pid, t.give) + t.gcash, give = tradeValue(E, p.pid, t.get) + t.rcash;
    if (!smart(p)) return get >= give * 0.95;
    var meGroup = completes(E, p.pid, t.give, t.get), himGroup = completes(E, t.from, t.get, t.give);
    if (himGroup && !meGroup) return get >= give * 2.2;
    if (meGroup) return get + 150 >= give;
    return get >= give * 1.15;
  }

  // décision pour le joueur virtuel dont c'est le tour
  function decide(E, p) {
    var t = E.turn, d = E.debtOf(p.pid);
    if (d) { if (p.cash >= d.amt) return { t: 'paydebt' }; return raise(E, p); }
    switch (t.stage) {
      case 'jail':
        if (p.jailCards) return { t: 'usecard' };
        if (p.cash >= YF.AMENDE && (p.jail >= 3 || (smart(p) ? E.owned(p.pid).length < 6 : Math.random() < 0.4))) return { t: 'payjail' };
        return { t: 'roll' };
      case 'start': return manage(E, p) || { t: 'roll' };
      case 'buy': {
        var c = C[t.buy], g = groupGain(E, p, t.buy);
        var ok = smart(p) ? (p.cash - c.prix >= reserve(E, p) || (g === 2 && p.cash >= c.prix)) : (p.cash >= c.prix && Math.random() < 0.8);
        return ok ? { t: 'buy' } : { t: 'decline' };
      }
      case 'card': return { t: 'cardok' };
      case 'after': return manage(E, p) || { t: 'end' };
    }
    return null;
  }
  // enchère : renvoie un montant, 'pass' ou null (attendre)
  function auction(E, p) {
    var a = E.auction; if (!a || a.passed[p.pid] || a.bidder === p.pid) return null;
    var max = maxBid(E, p, a.sq), step = a.bid < 100 ? 10 : a.bid < 300 ? 20 : 50;
    if (a.bid + step <= max) return a.bid + step;
    return 'pass';
  }
  return { decide: decide, auction: auction, answer: answer, raise: raise };
})();
