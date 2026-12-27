// run.js FILE.wasm calls.json
// Call a contract that only uses uint64, and print one answer per line.
const fs = require("fs");
const [wasm, calls] = process.argv.slice(2);

// A value has 64 bits: 56 for the number and 8 for its type.
// A bigger number stays outside, in this list, and the contract gets its index.
const big = [];
const store = n => { big.push(BigInt.asUintN(64, n)); return (BigInt(big.length - 1) << 32n) | 64n; };
const load = v => BigInt.asIntN(64, big[Number(v >> 32n)]);

const encode = n => (BigInt(n) << 8n) | 6n;
const decode = v => (v & 255n) === 6n ? BigInt.asUintN(64, v) >> 8n : BigInt.asUintN(64, load(v));

// The only three host functions these contracts ask for. The last one is the log.
const imports = { i: { "_": store, "0": load }, x: { "_": () => 2n } };

const contract = new WebAssembly.Module(fs.readFileSync(wasm));
for (const [name, args] of JSON.parse(fs.readFileSync(calls))) {
  const instance = new WebAssembly.Instance(contract, imports);
  let answer;
  try { answer = decode(instance.exports[name](...args.map(a => encode(a[1])))); }
  catch { answer = "REVERT"; }
  console.log(JSON.stringify({ r: String(answer) }));
}
