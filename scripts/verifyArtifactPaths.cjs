const fs = require("node:fs");
const path = require("node:path");

// Generated JS and map sources contain the Wasm as base64. A text-only scan
// can therefore pass even when native diagnostics still embed the build path.
const localPath = /(?:\/(?:Users|home)\/[^/\0\s]+\/|\/private\/(?:tmp|var\/folders)\/|\/tmp\/|[A-Za-z]:[\\/]Users[\\/][^\0\s\\/]+[\\/])/i;
const wasm = new Set();
function scan(source, name) {
  if (localPath.test(source)) throw new Error(`Local build path in ${name}`);
  for (const [encoded] of source.matchAll(/AGFzbQ[A-Za-z0-9+/=]{16,}/g)) {
    if (wasm.has(encoded)) continue;
    const module = Buffer.from(encoded, "base64");
    if (!WebAssembly.validate(module)) throw new Error(`Invalid embedded Wasm in ${name}`);
    if (localPath.test(module.toString("latin1"))) throw new Error(`Local path in embedded Wasm in ${name}`);
    wasm.add(encoded);
  }
}
function inspect(directory) {
  for (const file of fs.readdirSync(directory, { withFileTypes: true })) {
    const name = path.join(directory, file.name);
    if (file.isDirectory()) inspect(name);
    else if (file.isFile()) scan(fs.readFileSync(name, "utf8"), name);
  }
}
inspect("lib");
if (wasm.size !== 1) throw new Error(`Expected one consistent Wasm payload; found ${wasm.size}`);
