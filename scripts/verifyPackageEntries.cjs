const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");

async function verifyEntries() {
  const name = require("../package.json").name;
  for (const api of [require(name), (await import(name)).default]) {
    const message = new TextEncoder().encode("libdemos package check");
    const digest = Buffer.from(await api.sha512(message));
    assert.deepEqual(digest, createHash("sha512").update(message).digest());
    const { publicKey, secretKey } = await api.keyPair();
    const signature = await api.sign(message, secretKey);
    assert.equal(await api.verify(message, signature, publicKey), true);
    message[0] ^= 1;
    assert.equal(await api.verify(message, signature, publicKey), false);
  }

  const consumer = fs.mkdtempSync(path.join(os.tmpdir(), "libdemos-consumer-"));
  try {
    // Copy only the package contents the consumer needs. A symlink to the
    // source tree would make development-only types visible to the compiler.
    const installed = path.join(consumer, "node_modules", name);
    fs.mkdirSync(installed, { recursive: true });
    fs.copyFileSync("package.json", path.join(installed, "package.json"));
    fs.cpSync("lib", path.join(installed, "lib"), { recursive: true });
    const usage = "const pair = await api.keyPair();\nawait api.sign(new Uint8Array(1), pair.secretKey);";
    fs.writeFileSync(path.join(consumer, "test.mts"), `import api from "${name}";\n${usage}\n`);
    fs.writeFileSync(path.join(consumer, "test.cts"), `import api = require("${name}");\nasync function use() {\n${usage}\n}\n`);
    execFileSync(process.execPath, [
      require.resolve("typescript/bin/tsc"), "--strict", "--noEmit", "--module", "nodenext",
      "--target", "esnext", "test.mts", "test.cts",
    ], { cwd: consumer, stdio: "inherit" });
  } finally {
    fs.rmSync(consumer, { recursive: true, force: true });
  }
}

verifyEntries().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
