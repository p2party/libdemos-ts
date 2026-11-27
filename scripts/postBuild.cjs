const fs = require("fs");
const path = require("path");
const { minify } = require("terser");

// The public declarations must resolve in an application without the build's
// TypeScript path alias or its development-only Emscripten types.
const wasmDirectory = path.join("lib", "wasm");
const wasmTypes = path.join(wasmDirectory, "libdemos.d.ts");
const emscriptenTypes = path.dirname(require.resolve("@types/emscripten/package.json"));
fs.copyFileSync(path.join(emscriptenTypes, "index.d.ts"), path.join(wasmDirectory, "emscripten.d.ts"));
fs.copyFileSync(path.join(emscriptenTypes, "LICENSE"), path.join(wasmDirectory, "emscripten.LICENSE"));
fs.writeFileSync(wasmTypes, fs.readFileSync(wasmTypes, "utf8").replace(
  'reference types="emscripten"', 'reference path="./emscripten.d.ts"'
));

function resolveDeclarationAliases(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      resolveDeclarationAliases(filename);
    } else if (entry.name.endsWith(".d.ts")) {
      const source = fs.readFileSync(filename, "utf8");
      if (source.includes('"@libdemos"')) {
        const relative = path.relative(directory, path.join(wasmDirectory, "libdemos.js")).split(path.sep).join("/");
        const specifier = relative.startsWith(".") ? relative : "./" + relative;
        fs.writeFileSync(filename, source.replaceAll('"@libdemos"', JSON.stringify(specifier)));
      }
    }
  }
}
resolveDeclarationAliases("lib");
for (const name of ["index.d.cts", "index.d.mts"]) {
  fs.copyFileSync(path.join("scripts", name), path.join("lib", name));
}

const browserPath = path.join(process.cwd(), "lib", "index.min.js");
const unminified = fs.readFileSync(browserPath, "utf8");
minify(unminified, {
  ecma: 2020,
  mangle: { toplevel: true },
  compress: {
    module: true,
    toplevel: true,
    unsafe_arrows: true,
    drop_console: true,
    drop_debugger: true,
  },
}).then((minified) => {
  fs.writeFileSync(browserPath, minified.code);
});
