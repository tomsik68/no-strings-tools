// No Strings Tools: peer-to-peer session setup on top of PeerJS. Plain script, works from file:///.
// Load after PeerJS and before app.js:
//   <script src="https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js"></script>
//   <script src="../shared/p2p.js"></script>
// Only session setup lives here (codes, invite links, host/join, errors). Each app keeps
// its own message protocol and UI.
(() => {
  "use strict";

  const ICE_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "turn:openrelay.metered.ca:80", username: "openrelayproject", credential: "openrelayproject" },
      { urls: "turn:openrelay.metered.ca:443", username: "openrelayproject", credential: "openrelayproject" },
      { urls: "turn:openrelay.metered.ca:443?transport=tcp", username: "openrelayproject", credential: "openrelayproject" },
    ],
  };
  const CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O, 1/I/L lookalikes
  const CODE_LENGTH = 6;
  const HOST_ATTEMPTS = 3;

  // True when PeerJS loaded (it comes from a CDN, so it is missing offline).
  const available = () => typeof Peer !== "undefined";

  function code() {
    let c = "";
    for (let i = 0; i < CODE_LENGTH; i++) c += CHARS[Math.floor(Math.random() * CHARS.length)];
    return c;
  }

  // Tidy what a user typed or pasted: uppercase, spaces and dashes removed.
  function normalize(input) {
    return String(input ?? "").toUpperCase().replace(/[\s-]/g, "");
  }

  // Room code from an invite link (#ABC234), or "" when there is none.
  function linkCode() {
    const c = normalize(decodeURIComponent(location.hash.slice(1)));
    return c.length >= 4 && [...c].every((ch) => CHARS.includes(ch)) ? c : "";
  }

  function inviteUrl(c) {
    return location.href.split("#")[0] + "#" + c;
  }

  // One friendly line for a PeerJS error.
  function message(err, c) {
    switch (err?.type) {
      case "peer-unavailable": return `Code "${c}" not found — check it and try again`;
      case "negotiation-failed": return "Couldn't connect to the other device — try again, or put both on the same Wi-Fi";
      case "unavailable-id": return "That code is taken — try again";
      case "network": case "server-error": case "socket-error": case "socket-closed": case "disconnected":
        return "Can't reach the connection server — check your internet and try again";
      case "browser-incompatible": case "webrtc":
        return "This browser can't make peer-to-peer connections";
      default: return "Connection failed" + (err?.type ? ` (${err.type})` : "") + " — try again";
    }
  }

  // Wrap a PeerJS Peer so apps can hold one object across retries and call destroy().
  function session() {
    let peer = null, id = null, done = false;
    return {
      set(p) { peer = p; id = null; },
      // This device's PeerJS id, once ready. Kept after a server drop, when PeerJS clears its own.
      get id() { return (id ??= peer?.id ?? null); },
      get peer() { return peer; },
      get destroyed() { return done; },
      destroy() { done = true; try { peer?.destroy(); } catch { /* already gone */ } },
    };
  }

  // Host a session under prefix + a fresh code.
  //   onCode(code)        the code to show (called again if a taken code forced a retry)
  //   onReady(code)       registered with the server; guests can join now
  //   onConnection(conn)  a guest connected; attach your conn.on(...) handlers
  //   onError(msg, err)   friendly one-line message. Before onReady the session is closed;
  //                       after it (e.g. the signalling server dropped) the session and
  //                       existing connections are kept and the app decides what to do.
  function host(prefix, { onCode, onReady, onConnection, onError } = {}) {
    const s = session();
    let attempt = 0, live = false;
    const start = () => {
      attempt++;
      const c = code();
      onCode?.(c);
      const peer = new Peer(prefix + c, { config: ICE_CONFIG });
      s.set(peer);
      peer.on("open", () => { live = true; void s.id; onReady?.(c); });
      peer.on("connection", (conn) => onConnection?.(conn));
      peer.on("error", (err) => {
        if (s.destroyed) return;
        if (live) { onError?.(message(err, c), err); return; }
        if (err.type === "unavailable-id" && attempt < HOST_ATTEMPTS) {
          try { peer.destroy(); } catch { /* ignore */ }
          start();
          return;
        }
        s.destroy();
        onError?.(message(err, c), err);
      });
    };
    start();
    return s;
  }

  // Join prefix + code.
  //   onConnect(conn)     connection object created; attach conn.on("open"/"data"/...) here
  //   onError(msg, err)   the join failed; friendly one-line message, session closed.
  // Once the connection is open, a lost connection shows up as conn.on("close") instead.
  // (Signalling-server errors after that do not affect the open connection and are ignored.)
  function join(prefix, c, { onConnect, onError } = {}) {
    const s = session();
    const peer = new Peer({ config: ICE_CONFIG });
    s.set(peer);
    let live = false;
    const fail = (err) => {
      if (s.destroyed || live) return;
      s.destroy();
      onError?.(message(err, c), err);
    };
    peer.on("open", () => {
      void s.id; // remember it
      const conn = peer.connect(prefix + c, { reliable: true });
      conn.on("open", () => { live = true; });
      conn.on("error", fail); // e.g. no network route to the other device
      onConnect?.(conn);
    });
    peer.on("error", fail);
    return s;
  }

  window.p2p = Object.freeze({ available, code, normalize, linkCode, inviteUrl, message, host, join });
})();
