// Web-Push ohne Zusatzpakete (VAPID + aes128gcm, RFC 8291/8292), läuft im Worker und in Node 18+
const PUSH = (() => {
  const enc = new TextEncoder();
  const b64u = buf => { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
  const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); const r = atob(s + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(r, c => c.charCodeAt(0)) };
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o };
  const sub = crypto.subtle;
  const hmac = async (key, data) => new Uint8Array(await sub.sign('HMAC', await sub.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));
  const hkdf = async (salt, ikm, info, len) => (await hmac(await hmac(salt, ikm), cat(info, new Uint8Array([1])))).slice(0, len);

  // Neues VAPID-Schlüsselpaar: { pub: base64url (65 Byte, unkomprimiert), jwk }
  async function newKeys() {
    const k = await sub.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    return { pub: b64u(await sub.exportKey('raw', k.publicKey)), jwk: await sub.exportKey('jwk', k.privateKey) };
  }

  // Inhalt verschlüsseln für ein Abo (aes128gcm). eph = gemeinsamer Wegwerf-Schlüssel für einen Versand
  async function encrypt(s, body, eph) {
    const ua = unb64u(s.keys.p256dh), auth = unb64u(s.keys.auth);
    const uaKey = await sub.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const secret = new Uint8Array(await sub.deriveBits({ name: 'ECDH', public: uaKey }, eph.key.privateKey, 256));
    const ikm = await hkdf(auth, secret, cat(enc.encode('WebPush: info\0'), ua, eph.pub), 32);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
    const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
    const data = cat(enc.encode(body), new Uint8Array([2]));
    const ct = new Uint8Array(await sub.encrypt({ name: 'AES-GCM', iv: nonce }, await sub.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), data));
    const head = new Uint8Array(21); head.set(salt); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65;
    return cat(head, eph.pub, ct);
  }

  const jwtCache = new Map();
  async function vapid(aud, keys, contact) {
    const c = jwtCache.get(aud); if (c && c.exp > Date.now() / 1000 + 3600) return c.h;
    const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
    const part = o => b64u(enc.encode(JSON.stringify(o)));
    const unsigned = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud, exp, sub: contact });
    const pk = await sub.importKey('jwk', keys.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const sig = await sub.sign({ name: 'ECDSA', hash: 'SHA-256' }, pk, enc.encode(unsigned));
    const h = `vapid t=${unsigned}.${b64u(sig)}, k=${keys.pub}`;
    jwtCache.set(aud, { h, exp }); return h;
  }

  // jobs: [{ sub, msg }] -> Liste der Endpunkte, die nicht mehr gelten (löschen)
  async function send(jobs, keys, contact) {
    if (!jobs.length) return [];
    const ek = await sub.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const eph = { key: ek, pub: new Uint8Array(await sub.exportKey('raw', ek.publicKey)) };
    const gone = [];
    await Promise.all(jobs.map(async ({ sub: s, msg }) => {
      try {
        const u = new URL(s.endpoint);
        const r = await fetch(s.endpoint, { method: 'POST', body: await encrypt(s, JSON.stringify(msg), eph), headers: {
          authorization: await vapid(u.origin, keys, contact), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream',
          ttl: String(msg.ttl || 3600), urgency: 'high' } });
        if (r.status === 404 || r.status === 410) gone.push(s.endpoint);
      } catch {}
    }));
    return gone;
  }
  return { newKeys, encrypt, vapid, send, b64u, unb64u };
})();
if (typeof module !== 'undefined') module.exports = PUSH;
