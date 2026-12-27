# call.py FILE FUNCTION [VALUES...] [--with COMPILER]
# Build one contract with and without the optimizer and make the same call on both.
# It knows two types of values: uint64 numbers, and true or false.
import json, re, shutil, subprocess, sys
from pathlib import Path

args = sys.argv[1:]
solang = "solang"
if "--with" in args:
    at = args.index("--with")
    solang = args[at + 1]
    del args[at:at + 2]
file, name, values = args[0], args[1], args[2:]
OFF = ["--no-cse", "--no-strength-reduce", "--no-constant-folding",
       "--no-dead-storage", "--no-vector-to-slice"]

inputs = re.search(rf"function\s+{name}\s*\(([^)]*)\)", Path(file).read_text())
if not inputs:
    sys.exit(f"no function {name} in {file}")
if any(i.split()[0] not in ("uint64", "bool") for i in inputs[1].split(",") if i.strip()):
    sys.exit("call.py only knows uint64 and bool inputs")

with open("call.json", "w") as f:
    json.dump([[name, [["bool", v == "true"] if v in ("true", "false") else ["u64", int(v)]
                       for v in values]]], f)

def answer(folder, flags):
    shutil.rmtree(folder, ignore_errors=True)
    built = subprocess.run([solang, "compile", "--target", "soroban", *flags, "-o", folder, file],
                           capture_output=True, text=True)
    if built.returncode:
        sys.exit(built.stderr)
    wasm = next(Path(folder).glob("*.wasm"))
    out = subprocess.run(["node", "host.js", wasm, "call.json"],
                         check=True, capture_output=True, text=True).stdout
    return str(json.loads(out)["r"]).lower()

on, off = answer("on", []), answer("off", OFF)
red, end = ("\033[1;31m", "\033[0m") if on != off else ("", "")
print(f"{name}({', '.join(values)})   optimized      {red}{on}{end}")
print(f"{name}({', '.join(values)})   not optimized  {off}")
