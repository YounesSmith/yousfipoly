/* Yousfipoly — données du jeu : cases, personnages, cartes */
var YF = YF || {};
(function () {
  var G = {
    marron: { nom: 'Marron', c: '#8B4A2B', maison: 50 },
    ciel: { nom: 'Bleu ciel', c: '#4FB8E6', maison: 50 },
    rose: { nom: 'Rose', c: '#E0218A', maison: 100 },
    orange: { nom: 'Orange', c: '#F7941D', maison: 100 },
    rouge: { nom: 'Rouge', c: '#E3242B', maison: 150 },
    jaune: { nom: 'Jaune', c: '#F2C80F', maison: 150 },
    vert: { nom: 'Vert', c: '#1FA55A', maison: 200 },
    bleu: { nom: 'Bleu', c: '#1D4FB8', maison: 200 }
  };
  function rue(nom, ville, g, prix, loyers, img) { return { t: 'rue', nom: nom, ville: ville, g: g, prix: prix, loyers: loyers, img: img }; }
  function gare(nom, img) { return { t: 'gare', nom: nom, prix: 200, img: img }; }
  function cie(nom, img) { return { t: 'cie', nom: nom, prix: 150, img: img }; }
  function sp(t, nom, img, x) { var o = { t: t, nom: nom, img: img }; for (var k in x || {}) o[k] = x[k]; return o; }
  var C = [
    sp('depart', 'Départ', 'case_depart.png'),
    rue('Charleroi', 'Charleroi', 'marron', 60, [2, 10, 30, 90, 160, 250], 'case_charleroi.jpg'),
    sp('pot', 'Pot commun', 'case_potcommun.png'),
    rue('Boulevard Tirou', 'Charleroi', 'marron', 60, [4, 20, 60, 180, 320, 450], 'case_tirou.jpg'),
    sp('taxe', 'Impôts', 'case_impots.jpg', { montant: 200 }),
    gare('Gare du Midi', 'case_gare_midi.jpg'),
    rue('Rue de Fer', 'Namur', 'ciel', 100, [6, 30, 90, 270, 400, 550], 'case_ruedefer.jpg'),
    sp('chance', 'Chance', 'case_chance.png'),
    rue("Place d'Armes", 'Namur', 'ciel', 100, [6, 30, 90, 270, 400, 550], 'case_placedarmes.jpg'),
    rue('Citadelle', 'Namur', 'ciel', 120, [8, 40, 100, 300, 450, 600], 'case_citadelle.jpg'),
    sp('prison', 'Prison', 'case_prison.png'),
    rue('Le Carré', 'Liège', 'rose', 140, [10, 50, 150, 450, 625, 750], 'case_carre.jpg'),
    cie('Électricité', 'case_electricite.jpg'),
    rue('Avroy', 'Liège', 'rose', 140, [10, 50, 150, 450, 625, 750], 'case_avroy.jpg'),
    rue('Saint-Lambert', 'Liège', 'rose', 160, [12, 60, 180, 500, 700, 900], 'case_lambert.jpg'),
    gare('Anvers-Central', 'case_gare_anvers.jpg'),
    rue('Rue des Pierres', 'Bruges', 'orange', 180, [14, 70, 200, 550, 750, 950], 'case_pierres.jpg'),
    sp('pot', 'Pot commun', 'case_potcommun.png'),
    rue('Quai du Rosaire', 'Bruges', 'orange', 180, [14, 70, 200, 550, 750, 950], 'case_rosaire.jpg'),
    rue('Marché de Bruges', 'Bruges', 'orange', 200, [16, 80, 220, 600, 800, 1000], 'case_marchebruges.jpg'),
    sp('parc', 'Pause frites', 'case_pause.png'),
    rue('Rue des Champs', 'Gand', 'rouge', 220, [18, 90, 250, 700, 875, 1050], 'case_champs.jpg'),
    sp('chance', 'Chance', 'case_chance.png'),
    rue('Marché aux Grains', 'Gand', 'rouge', 220, [18, 90, 250, 700, 875, 1050], 'case_grains.jpg'),
    rue('Quai aux Herbes', 'Gand', 'rouge', 240, [20, 100, 300, 750, 925, 1100], 'case_herbes.jpg'),
    gare('Liège-Guillemins', 'case_gare_liege.jpg'),
    rue('Place Verte', 'Anvers', 'jaune', 260, [22, 110, 330, 800, 975, 1150], 'case_placeverte.jpg'),
    rue("Quai de l'Escaut", 'Anvers', 'jaune', 260, [22, 110, 330, 800, 975, 1150], 'case_escaut.jpg'),
    cie('Eaux', 'case_eaux.jpg'),
    rue("Grand-Place d'Anvers", 'Anvers', 'jaune', 280, [24, 120, 360, 850, 1025, 1200], 'case_grandplaceanvers.jpg'),
    sp('allerprison', 'Allez en prison', 'case_allerprison.png'),
    rue('Rue Neuve', 'Bruxelles', 'vert', 300, [26, 130, 390, 900, 1100, 1275], 'case_rueneuve.jpg'),
    rue('Sablon', 'Bruxelles', 'vert', 300, [26, 130, 390, 900, 1100, 1275], 'case_sablon.jpg'),
    sp('pot', 'Pot commun', 'case_potcommun.png'),
    rue('Tervueren', 'Bruxelles', 'vert', 320, [28, 150, 450, 1000, 1200, 1400], 'case_tervueren.jpg'),
    gare('Gand-Saint-Pierre', 'case_gare_gand.jpg'),
    sp('chance', 'Chance', 'case_chance.png'),
    rue('Avenue Louise', 'Bruxelles', 'bleu', 350, [35, 175, 500, 1100, 1300, 1500], 'case_louise.jpg'),
    sp('taxe', 'Taxe de luxe', 'case_luxe.jpg', { montant: 100 }),
    rue('Grand-Place', 'Bruxelles', 'bleu', 400, [50, 200, 600, 1400, 1700, 2000], 'case_grandplace.jpg')
  ];
  C.forEach(function (c, i) { c.i = i; if (c.g) c.couleur = G[c.g].c; });

  var CHARS = [
    { id: 'younes', nom: 'Younes', couleur: '#E53935' },
    { id: 'halima', nom: 'Halima', couleur: '#3FA3EE' },
    { id: 'amin', nom: 'Amin', couleur: '#FB8C00' },
    { id: 'zahira', nom: 'Zahira', couleur: '#EC407A' },
    { id: 'nasr', nom: 'Nasr Edine', couleur: '#17B3A0' },
    { id: 'fayzou', nom: 'Fayzou', couleur: '#2B2B2B' }
  ];

  // effets : m = argent (+/-), go = aller à la case (avec passage au départ), back = reculer,
  // jail = prison, free = carte libéré, each = argent payé(-)/reçu(+) de chaque joueur,
  // rep = réparations [maison, hôtel], gare / cie = case la plus proche
  var CHANCE = [
    { txt: 'Avance jusqu\'au Départ et reçois 200 €.', go: 0 },
    { txt: 'Rends-toi à la Grand-Place. Si tu passes par le Départ, reçois 200 €.', go: 39 },
    { txt: 'Va faire la fête au Carré, à Liège. Si tu passes par le Départ, reçois 200 €.', go: 11 },
    { txt: 'Prends le train à la Gare du Midi. Si tu passes par le Départ, reçois 200 €.', go: 5 },
    { txt: 'Avance jusqu\'à la gare la plus proche. Si elle appartient à quelqu\'un, paie-lui le double du loyer.', gare: true },
    { txt: 'Va voir la Citadelle de Namur. Si tu passes par le Départ, reçois 200 €.', go: 9 },
    { txt: 'Avance jusqu\'à la compagnie la plus proche. Si elle appartient à quelqu\'un, paie 10 fois le résultat des dés.', cie: true },
    { txt: 'Tu as oublié ton cornet de frites : recule de 3 cases.', back: 3 },
    { txt: 'Amin t\'a fait une blague et la police n\'a pas ri : va directement en prison.', jail: true },
    { txt: 'Carte « Libéré de prison ». Garde-la, elle peut servir !', free: true },
    { txt: 'Garé sur une piste cyclable à Gand : amende de 15 €.', m: -15 },
    { txt: 'Tu gagnes le concours de la meilleure gaufre de Liège : reçois 50 €.', m: 50 },
    { txt: 'Grands travaux chez toi : paie 25 € par maison et 100 € par hôtel.', rep: [25, 100] },
    { txt: 'Élu président du comité des fêtes : offre 50 € à chaque joueur.', each: -50 },
    { txt: 'Ton investissement dans une friterie rapporte gros : reçois 150 €.', m: 150 },
    { txt: 'Excès de vitesse sur le ring de Bruxelles : amende de 20 €.', m: -20 }
  ];
  var POT = [
    { txt: 'Avance jusqu\'au Départ et reçois 200 €.', go: 0 },
    { txt: 'Younes le Banquier s\'est trompé dans ses calculs, en ta faveur : reçois 200 €.', m: 200 },
    { txt: 'Facture du dentiste après trop de pralines : paie 50 €.', m: -50 },
    { txt: 'Tu revends ta collection de pralines : reçois 50 €.', m: 50 },
    { txt: 'Carte « Libéré de prison ». Garde-la, elle peut servir !', free: true },
    { txt: 'Va directement en prison. Ne passe pas par le Départ.', jail: true },
    { txt: 'C\'est ton anniversaire ! Chaque joueur te donne 10 €.', each: 10 },
    { txt: 'Tonton Nasr Edine offre la tournée de glaces : reçois 20 €.', m: 20 },
    { txt: 'Remboursement d\'impôts : reçois 20 €.', m: 20 },
    { txt: 'Ton assurance te rembourse : reçois 100 €.', m: 100 },
    { txt: 'Tu as glissé sur une frite : frais de médecin, paie 100 €.', m: -100 },
    { txt: 'Inscription au cours de cuisine de Zahira : paie 50 €.', m: -50 },
    { txt: 'Zahira te paie pour goûter ses gaufres : reçois 25 €.', m: 25 },
    { txt: 'Réparation de la façade : paie 40 € par maison et 115 € par hôtel.', rep: [40, 115] },
    { txt: 'Deuxième prix au concours de beauté de la famille : reçois 10 €.', m: 10 },
    { txt: 'Halima t\'a trouvé un locataire en or : reçois 100 €.', m: 100 }
  ];

  YF.CASES = C; YF.GROUPES = G; YF.CHARS = CHARS; YF.CHANCE = CHANCE; YF.POT = POT;
  YF.START_CASH = 1500; YF.SALAIRE = 200; YF.AMENDE = 50;
  YF.GARE_LOYERS = [25, 50, 100, 200];
  YF.char = function (id) { for (var i = 0; i < CHARS.length; i++) if (CHARS[i].id === id) return CHARS[i]; return null; };
  YF.groupe = function (g) { return C.filter(function (c) { return c.g === g; }); };
  YF.fmt = function (n) { n = Math.round(n); var s = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return (n < 0 ? '−' : '') + s + ' €'; };
})();
