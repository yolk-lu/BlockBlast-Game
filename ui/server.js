const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const PORT = process.env.PORT ? Number(process.env.PORT) : 8080;
const UI_DIR = __dirname;
const PROJECT_ROOT = path.resolve(UI_DIR, "..");
const BACKEND_EXE = process.env.BLOCKBLAST_BACKEND || path.join(PROJECT_ROOT, "blockblast_backend.exe");

class CppBackendClient {
  constructor(executablePath) {
    this.executablePath = executablePath;
    this.child = null;
    this.buffer = "";
    this.pending = [];
    this.started = false;
  }

  start() {
    if (this.started) {
      return;
    }

    if (!fs.existsSync(this.executablePath)) {
      throw new Error(`C++ backend executable not found: ${this.executablePath}`);
    }

    this.child = spawn(this.executablePath, [], {
      cwd: PROJECT_ROOT,
      stdio: ["pipe", "pipe", "pipe"]
    });

    this.child.stdout.setEncoding("utf8");
    this.child.stdout.on("data", (chunk) => this.#onStdout(chunk));

    this.child.stderr.setEncoding("utf8");
    this.child.stderr.on("data", (chunk) => {
      const message = String(chunk || "").trim();
      if (message.length > 0) {
        console.error("[cpp-backend-stderr]", message);
      }
    });

    this.child.on("exit", (code) => {
      const err = new Error(`C++ backend exited unexpectedly (code=${code})`);
      while (this.pending.length > 0) {
        const waiter = this.pending.shift();
        waiter.reject(err);
      }
      this.started = false;
    });

    this.started = true;
  }

  async state() {
    const raw = await this.send("STATE");
    return this.#parseState(raw);
  }

  async newTurn() {
    const raw = await this.send("NEW_TURN");
    return this.#parseState(raw);
  }

  async place(choiceIndex, x, y) {
    const raw = await this.send(`PLACE ${choiceIndex} ${x} ${y}`);
    return this.#parseState(raw);
  }

  send(command) {
    this.start();

    return new Promise((resolve, reject) => {
      this.pending.push({ resolve, reject });
      this.child.stdin.write(`${command}\n`, "utf8", (err) => {
        if (err) {
          const waiter = this.pending.pop();
          if (waiter) {
            waiter.reject(err);
          }
        }
      });
    });
  }

  #onStdout(chunk) {
    this.buffer += chunk;
    let lineEnd = this.buffer.indexOf("\n");
    while (lineEnd !== -1) {
      const line = this.buffer.slice(0, lineEnd).trim();
      this.buffer = this.buffer.slice(lineEnd + 1);

      const waiter = this.pending.shift();
      if (waiter) {
        waiter.resolve(line);
      }
      lineEnd = this.buffer.indexOf("\n");
    }
  }

  #parseState(raw) {
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch (_err) {
      throw new Error(`Invalid JSON from C++ backend: ${raw}`);
    }

    if (payload && typeof payload === "object" && payload.error) {
      throw new Error(String(payload.error));
    }

    return payload;
  }
}

const cppBackend = new CppBackendClient(BACKEND_EXE);

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(payload));
}

function sendText(res, status, text) {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Access-Control-Allow-Origin": "*"
  });
  res.end(text);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (_err) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(req, res) {
  let target = req.url === "/" ? "/index.html" : req.url;
  target = target.split("?")[0];

  const absPath = path.resolve(UI_DIR, `.${target}`);
  if (!absPath.startsWith(path.resolve(UI_DIR))) {
    sendText(res, 403, "Forbidden");
    return;
  }

  fs.readFile(absPath, (err, data) => {
    if (err) {
      sendText(res, 404, "Not Found");
      return;
    }

    const ext = path.extname(absPath).toLowerCase();
    const mime = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "application/javascript; charset=utf-8",
      ".md": "text/markdown; charset=utf-8"
    }[ext] || "application/octet-stream";

    res.writeHead(200, { "Content-Type": mime });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      });
      res.end();
      return;
    }

    if (req.url === "/api/state" && req.method === "GET") {
      sendJson(res, 200, await cppBackend.state());
      return;
    }

    if (req.url === "/api/new-turn" && req.method === "POST") {
      await readJsonBody(req);
      sendJson(res, 200, await cppBackend.newTurn());
      return;
    }

    if (req.url === "/api/place" && req.method === "POST") {
      const body = await readJsonBody(req);
      const choiceIndex = Number(body.choiceIndex);
      const x = Number(body.x);
      const y = Number(body.y);

      try {
        const state = await cppBackend.place(choiceIndex, x, y);
        console.log(`[api/place] ok choice=${choiceIndex} x=${x} y=${y} gameOver=${Boolean(state && state.gameOver)}`);
        sendJson(res, 200, state);
      } catch (err) {
        let state = null;
        let stateFetchError = null;
        try {
          state = await cppBackend.state();
        } catch (stateErr) {
          stateFetchError = String(stateErr.message || stateErr);
        }

        const payload = {
          ok: false,
          error: String(err.message || err),
          state,
          debug: {
            sentToBackend: true,
            checkedState: state !== null,
            gameOver: state ? Boolean(state.gameOver) : null,
            stateFetchError
          }
        };

        console.warn(
          `[api/place] rejected choice=${choiceIndex} x=${x} y=${y} sentToBackend=true checkedState=${payload.debug.checkedState} gameOver=${payload.debug.gameOver}`
        );
        sendJson(res, 409, payload);
      }
      return;
    }

    serveStatic(req, res);
  } catch (err) {
    sendJson(res, 400, { error: String(err.message || err) });
  }
});

server.listen(PORT, () => {
  try {
    cppBackend.start();
  } catch (err) {
    console.error(String(err.message || err));
  }
  console.log(`BlockBlast GUI server running at http://localhost:${PORT}`);
  console.log(`API base: http://localhost:${PORT}/api`);
  console.log(`C++ backend: ${BACKEND_EXE}`);
});
