const http = require("http");
const https = require("https");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

// ── 1. Load Configuration (Easy to edit in config.json) ──
const CONFIG_PATH = path.join(__dirname, "config.json");
const CHAIN_PATH = path.join(__dirname, "chain.json");

let config = {
  nodeName: "Laptop-1",
  port: 5001,
  difficulty: 2,
  peers: [],
};

if (fs.existsSync(CONFIG_PATH)) {
  try {
    const fileCfg = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    config = { ...config, ...fileCfg };
  } catch (err) {
    console.error("Failed to parse config.json, using defaults:", err.message);
  }
}

const PORT = Number(process.env.PORT || config.port || 5001);
const NODE_NAME = process.env.NODE_NAME || config.nodeName || `Node-${PORT}`;
const DIFFICULTY = Number(config.difficulty || 2);
const PEERS = Array.isArray(config.peers)
  ? config.peers.map((p) => String(p).trim().replace(/\/+$/, "")).filter(Boolean)
  : [];

// ── 2. Core Blockchain Functions ──
function calculateHash(index, timestamp, data, previousHash, nonce) {
  const raw = `${index}|${timestamp}|${JSON.stringify(data)}|${previousHash}|${nonce}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function createGenesisBlock() {
  const timestamp = "2026-01-01T00:00:00.000Z";
  const data = { action: "GENESIS", message: "Smart Attendance Blockchain Initialized" };
  const previousHash = "0".repeat(64);
  const nonce = 0;
  const hash = calculateHash(0, timestamp, data, previousHash, nonce);
  return { index: 0, timestamp, data, previousHash, nonce, hash };
}

function loadChain() {
  if (fs.existsSync(CHAIN_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(CHAIN_PATH, "utf8"));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch (err) {
      console.error("Error reading chain.json:", err.message);
    }
  }
  const genesis = [createGenesisBlock()];
  saveChain(genesis);
  return genesis;
}

function saveChain(chain) {
  fs.writeFileSync(CHAIN_PATH, JSON.stringify(chain, null, 2), "utf8");
}

function mineBlock(index, data, previousHash) {
  const timestamp = new Date().toISOString();
  const targetPrefix = "0".repeat(DIFFICULTY);
  let nonce = 0;
  let hash = "";

  while (true) {
    hash = calculateHash(index, timestamp, data, previousHash, nonce);
    if (hash.startsWith(targetPrefix)) {
      break;
    }
    nonce++;
  }

  return { index, timestamp, data, previousHash, nonce, hash };
}

function validateChain(chain) {
  if (!Array.isArray(chain) || chain.length === 0) {
    return { valid: false, brokenBlockIndex: 0, reason: "Empty chain" };
  }

  for (let i = 0; i < chain.length; i++) {
    const current = chain[i];
    const recalculated = calculateHash(
      current.index,
      current.timestamp,
      current.data,
      current.previousHash,
      current.nonce
    );

    if (current.hash !== recalculated) {
      return {
        valid: false,
        brokenBlockIndex: i,
        reason: `Block #${i} hash mismatch (data was modified!)`,
      };
    }

    if (i > 0) {
      const prev = chain[i - 1];
      if (current.previousHash !== prev.hash) {
        return {
          valid: false,
          brokenBlockIndex: i,
          reason: `Block #${i} previousHash does not match Block #${i - 1} hash`,
        };
      }
    }
  }

  return { valid: true, brokenBlockIndex: null, reason: "All blocks are valid and intact." };
}

// ── 3. HTTP Helper for Talking to Peer Laptops ──
function httpRequestJson(targetUrl, method = "GET", bodyObj = null, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    try {
      const parsed = new URL(targetUrl);
      const lib = parsed.protocol === "https:" ? https : http;
      const payload = bodyObj ? JSON.stringify(bodyObj) : null;

      const req = lib.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === "https:" ? 443 : 80),
          path: parsed.pathname + parsed.search,
          method,
          timeout: timeoutMs,
          headers: payload
            ? {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
              }
            : {},
        },
        (res) => {
          let raw = "";
          res.on("data", (chunk) => (raw += chunk));
          res.on("end", () => {
            try {
              resolve({ status: res.statusCode, data: JSON.parse(raw) });
            } catch {
              resolve({ status: res.statusCode, data: raw });
            }
          });
        }
      );

      req.on("timeout", () => {
        req.destroy(new Error("Request timeout"));
      });
      req.on("error", reject);
      if (payload) req.write(payload);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

async function broadcastBlockToPeers(block) {
  const results = await Promise.allSettled(
    PEERS.map((peer) => httpRequestJson(`${peer}/receive-block`, "POST", block))
  );
  return PEERS.map((peer, idx) => ({
    peer,
    synced: results[idx].status === "fulfilled" && results[idx].value.status === 200,
  }));
}

async function syncWithPeers() {
  let chain = loadChain();
  const localCheck = validateChain(chain);
  let replaced = false;
  let bestLength = localCheck.valid ? chain.length : 0;

  for (const peer of PEERS) {
    try {
      const res = await httpRequestJson(`${peer}/chain`, "GET");
      if (res.status === 200 && res.data && Array.isArray(res.data.chain)) {
        const peerChain = res.data.chain;
        const peerCheck = validateChain(peerChain);
        if (peerCheck.valid && peerChain.length > bestLength) {
          chain = peerChain;
          bestLength = peerChain.length;
          replaced = true;
        }
      }
    } catch {
      // Peer offline — ignore
    }
  }

  if (replaced) {
    saveChain(chain);
  }
  return { replaced, length: chain.length };
}

// ── 4. Live Web Explorer HTML (for Teachers / FYP Viva Demo) ──
function renderExplorerHtml(chain, check) {
  const blocksHtml = [...chain]
    .reverse()
    .map((b) => {
      const dataStr = escapeHtml(JSON.stringify(b.data, null, 2));
      return `
        <div class="card">
          <div class="card-head">
            <span class="badge">#${b.index}</span>
            <span class="time">${escapeHtml(b.timestamp)}</span>
            <span class="nonce">Nonce: ${b.nonce}</span>
          </div>
          <div class="hash-row"><strong>Hash:</strong> <code>${escapeHtml(b.hash)}</code></div>
          <div class="hash-row"><strong>Prev:</strong> <code>${escapeHtml(b.previousHash)}</code></div>
          <pre>${dataStr}</pre>
        </div>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Attendance Blockchain Explorer - ${escapeHtml(NODE_NAME)}</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f3f7f4; margin: 0; padding: 20px; color: #111827; }
    .top { background: #176734; color: #fff; padding: 18px 22px; border-radius: 12px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
    .status { padding: 8px 14px; border-radius: 20px; font-weight: bold; background: ${check.valid ? "#dcfce7" : "#fee2e2"}; color: ${check.valid ? "#166534" : "#991b1b"}; }
    .actions { margin: 16px 0; display: flex; gap: 10px; }
    button { background: #176734; color: #fff; border: none; padding: 10px 16px; border-radius: 8px; cursor: pointer; font-weight: bold; }
    button.sec { background: #0e7245; }
    .card { background: #fff; border: 1px solid #d1fae5; border-left: 5px solid #176734; border-radius: 10px; padding: 14px; margin-bottom: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.04); }
    .card-head { display: flex; gap: 12px; align-items: center; margin-bottom: 8px; flex-wrap: wrap; }
    .badge { background: #176734; color: #fff; padding: 3px 10px; border-radius: 12px; font-weight: bold; font-size: 13px; }
    .time { color: #6b7280; font-size: 13px; }
    .nonce { color: #047857; font-size: 12px; font-weight: bold; }
    .hash-row { font-size: 12px; margin: 3px 0; word-break: break-all; }
    code { background: #f3f4f6; padding: 2px 6px; border-radius: 4px; }
    pre { background: #f9fafb; padding: 10px; border-radius: 8px; overflow-x: auto; font-size: 12px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="top">
    <div>
      <h2 style="margin:0;">Smart Attendance Blockchain Explorer</h2>
      <div style="font-size:13px; opacity:0.9; margin-top:4px;">Node: ${escapeHtml(NODE_NAME)} | Port: ${PORT} | Blocks: ${chain.length} | Peers: ${PEERS.length}</div>
    </div>
    <div class="status">${check.valid ? "CHAIN VALID" : "TAMPERING DETECTED: " + escapeHtml(check.reason)}</div>
  </div>
  <div class="actions">
    <button onclick="location.reload()">Refresh</button>
    <button class="sec" onclick="fetch('/sync',{method:'POST'}).then(()=>location.reload())">Sync With Peers</button>
  </div>
  ${blocksHtml}
</body>
</html>`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(body);
}

// ── 5. HTTP Server Routes ──
const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }

  const reqPath = (req.url || "/").split("?")[0];

  try {
    if (req.method === "GET" && reqPath === "/") {
      const chain = loadChain();
      const check = validateChain(chain);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(renderExplorerHtml(chain, check));
    }

    if (req.method === "GET" && reqPath === "/health") {
      const chain = loadChain();
      return sendJson(res, 200, {
        ok: true,
        nodeName: NODE_NAME,
        port: PORT,
        length: chain.length,
        lastHash: chain[chain.length - 1].hash,
        peers: PEERS,
      });
    }

    if (req.method === "GET" && reqPath === "/chain") {
      const chain = loadChain();
      const check = validateChain(chain);
      return sendJson(res, 200, {
        nodeName: NODE_NAME,
        length: chain.length,
        valid: check.valid,
        reason: check.reason,
        chain,
      });
    }

    if (req.method === "GET" && reqPath === "/verify") {
      const chain = loadChain();
      const localCheck = validateChain(chain);

      const peerResults = await Promise.all(
        PEERS.map(async (peer) => {
          try {
            const pRes = await httpRequestJson(`${peer}/chain`, "GET");
            if (pRes.status === 200 && pRes.data) {
              const pValid = validateChain(pRes.data.chain).valid;
              const matchesLocal =
                pRes.data.length === chain.length &&
                pRes.data.chain[pRes.data.chain.length - 1]?.hash === chain[chain.length - 1]?.hash;
              return { peer, online: true, valid: pValid, length: pRes.data.length, matchesLocal };
            }
            return { peer, online: false };
          } catch {
            return { peer, online: false };
          }
        })
      );

      return sendJson(res, 200, {
        nodeName: NODE_NAME,
        valid: localCheck.valid,
        brokenBlockIndex: localCheck.brokenBlockIndex,
        reason: localCheck.reason,
        totalBlocks: chain.length,
        lastHash: chain[chain.length - 1].hash,
        peerResults,
      });
    }

    if (req.method === "POST" && reqPath === "/add-block") {
      const body = await readJsonBody(req);
      const data = body.data !== undefined ? body.data : body;

      const chain = loadChain();
      const lastBlock = chain[chain.length - 1];
      const newBlock = mineBlock(lastBlock.index + 1, data, lastBlock.hash);

      chain.push(newBlock);
      saveChain(chain);

      const peerSync = await broadcastBlockToPeers(newBlock);
      return sendJson(res, 200, {
        message: "Block mined and broadcast to peers",
        block: newBlock,
        peerSync,
      });
    }

    if (req.method === "POST" && reqPath === "/receive-block") {
      const incoming = await readJsonBody(req);
      const chain = loadChain();
      const lastBlock = chain[chain.length - 1];

      // Already have this block
      if (incoming.index <= lastBlock.index) {
        return sendJson(res, 200, { message: "Block already present", ignored: true });
      }

      // Missed earlier blocks while offline -> auto-sync
      if (incoming.index > lastBlock.index + 1) {
        const synced = await syncWithPeers();
        return sendJson(res, 200, { message: "Synced missing blocks from peers", synced });
      }

      const expectedHash = calculateHash(
        incoming.index,
        incoming.timestamp,
        incoming.data,
        incoming.previousHash,
        incoming.nonce
      );

      if (incoming.previousHash !== lastBlock.hash || incoming.hash !== expectedHash) {
        return sendJson(res, 400, { error: "Invalid block hash or previousHash" });
      }

      chain.push(incoming);
      saveChain(chain);
      return sendJson(res, 200, { message: "Block accepted", index: incoming.index });
    }

    if (req.method === "POST" && reqPath === "/sync") {
      const result = await syncWithPeers();
      return sendJson(res, 200, result);
    }

    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }
});

// Initialize chain & auto-sync with peers on startup
loadChain();
server.listen(PORT, "0.0.0.0", () => {
  console.log(`[Blockchain Node] "${NODE_NAME}" listening on http://0.0.0.0:${PORT}`);
  console.log(`[Blockchain Node] Explorer: http://localhost:${PORT}`);
  console.log(`[Blockchain Node] Peers configured: ${PEERS.length}`);
  if (PEERS.length > 0) {
    syncWithPeers().then((r) => {
      if (r.replaced) console.log(`[Blockchain Node] Auto-synced ${r.length} blocks from peers.`);
    });
  }
});

