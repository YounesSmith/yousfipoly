/* Yousfido — communication télé <-> téléphones (MQTT 3.1.1 sur WebSocket, sans dépendance) */
var YF = YF || {};
YF.Net = (function () {
  var BROKERS = (YF.CONFIG && YF.CONFIG.brokers) || [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt',
    'wss://test.mosquitto.org:8081/mqtt'
  ];
  var enc = new TextEncoder(), dec = new TextDecoder();

  function utf(s) { var b = enc.encode(s); return [b.length >> 8, b.length & 255].concat(Array.prototype.slice.call(b)); }
  function remLen(n) { var out = []; do { var d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0); return out; }
  function packet(type, body) { return new Uint8Array([type].concat(remLen(body.length), body)); }

  function Client(opts) {
    this.opts = opts; this.subs = []; this.queue = []; this.ws = null; this.ok = false;
    this.bi = 0; this.buf = new Uint8Array(0); this.pid = 1; this.retry = 0; this.closed = false;
    this.connect();
  }
  Client.prototype.connect = function () {
    var self = this, url = BROKERS[this.bi % BROKERS.length];
    var ws;
    try { ws = new WebSocket(url, ['mqtt']); } catch (e) { return this.later(); }
    ws.binaryType = 'arraybuffer'; this.ws = ws; this.ok = false;
    var timer = setTimeout(function () { if (!self.ok) { try { ws.close(); } catch (e) {} } }, 6000);
    ws.onopen = function () {
      var id = 'yf' + Math.random().toString(36).slice(2, 12);
      var body = utf('MQTT').concat([4, 2, 0, 45], utf(id));
      ws.send(packet(0x10, body));
    };
    ws.onmessage = function (ev) { self.feed(new Uint8Array(ev.data)); };
    ws.onclose = function () {
      clearTimeout(timer); clearInterval(self.ping);
      var was = self.ok; self.ok = false;
      if (self.opts.onStatus) self.opts.onStatus(false);
      if (self.closed) return;
      if (!was) self.bi++;
      self.later();
    };
    ws.onerror = function () {};
  };
  Client.prototype.url = function () { return BROKERS[this.bi % BROKERS.length]; };
  // passer au serveur suivant (utilisé si la télé n'est pas sur le même serveur)
  Client.prototype.next = function () { if (!this.ok) return; this.bi++; try { this.ws.close(); } catch (e) {} };
  Client.prototype.later = function () {
    var self = this; this.retry = Math.min(this.retry + 1, 6);
    setTimeout(function () { self.connect(); }, 500 * this.retry);
  };
  Client.prototype.feed = function (chunk) {
    var b = new Uint8Array(this.buf.length + chunk.length); b.set(this.buf); b.set(chunk, this.buf.length); this.buf = b;
    while (this.buf.length >= 2) {
      var mult = 1, len = 0, i = 1, d;
      do { if (i >= this.buf.length) return; d = this.buf[i++]; len += (d & 127) * mult; mult *= 128; } while (d & 128);
      if (this.buf.length < i + len) return;
      var type = this.buf[0], body = this.buf.subarray(i, i + len);
      this.buf = this.buf.slice(i + len);
      this.handle(type, body);
    }
  };
  Client.prototype.handle = function (type, body) {
    var self = this, t = type >> 4;
    if (t === 2) { // CONNACK
      if (body[1] !== 0) { try { this.ws.close(); } catch (e) {} return; }
      this.ok = true; this.retry = 0;
      for (var i = 0; i < this.subs.length; i++) this.rawSub(this.subs[i]);
      var q = this.queue; this.queue = [];
      for (i = 0; i < q.length; i++) this.rawPub(q[i][0], q[i][1]);
      this.ping = setInterval(function () { try { self.ws.send(new Uint8Array([0xC0, 0])); } catch (e) {} }, 25000);
      if (this.opts.onStatus) this.opts.onStatus(true);
    } else if (t === 3) { // PUBLISH
      var tl = (body[0] << 8) | body[1], topic = dec.decode(body.subarray(2, 2 + tl)), p = 2 + tl;
      if ((type >> 1) & 3) p += 2;
      var msg = null;
      try { msg = JSON.parse(dec.decode(body.subarray(p))); } catch (e) {}
      if (msg && this.opts.onMessage) this.opts.onMessage(topic, msg);
    }
  };
  Client.prototype.rawSub = function (topic) {
    var id = this.pid = (this.pid % 60000) + 1;
    this.ws.send(packet(0x82, [id >> 8, id & 255].concat(utf(topic), [0])));
  };
  Client.prototype.rawPub = function (topic, str) {
    var body = utf(topic).concat(Array.prototype.slice.call(enc.encode(str)));
    this.ws.send(packet(0x30, body));
  };
  Client.prototype.subscribe = function (topic) { this.subs.push(topic); if (this.ok) this.rawSub(topic); };
  Client.prototype.publish = function (topic, obj) {
    var s = JSON.stringify(obj);
    if (this.ok) { try { this.rawPub(topic, s); return; } catch (e) {} }
    this.queue.push([topic, s]); if (this.queue.length > 50) this.queue.shift();
  };
  Client.prototype.close = function () { this.closed = true; try { this.ws.close(); } catch (e) {} };

  return { Client: Client };
})();
