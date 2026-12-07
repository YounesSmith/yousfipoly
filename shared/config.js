/* Yousfipoly — configuration */
var YF = YF || {};
YF.CONFIG = {
  // adresse publique de la page « manette » ouverte par le QR code
  phoneUrl: 'https://younessmith.github.io/yousfipoly/',
  brokers: [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt'
  ],
  topic: 'ypoly/'
};
(function () {
  try {
    var q = new URLSearchParams(location.search);
    // le QR code de la télé indique son serveur : on l'essaie en premier, les autres restent en secours
    var b = q.get('broker');
    if (b) YF.CONFIG.brokers = [b].concat(YF.CONFIG.brokers.filter(function (x) { return x !== b; }));
    if (q.get('phone')) YF.CONFIG.phoneUrl = q.get('phone');
  } catch (e) {}
})();
