# hunt.py SEED COUNT [COMPILER]
# Write random functions, build them with and without the optimizer,
# run both, count the functions with two answers, and print the 4 shortest.
import json, random, subprocess, sys, time

seed, count = int(sys.argv[1]), int(sys.argv[2])
solang = sys.argv[3] if len(sys.argv) > 3 else "solang"
pick = random.Random(seed)
OFF = ["--no-cse", "--no-strength-reduce", "--no-constant-folding",
       "--no-dead-storage", "--no-vector-to-slice"]

# 1. write a random function
def expr(names):
    return f"{pick.choice(names)} {pick.choice('+*|&^')} {pick.choice(names)}"

def function(i):
    names, lines = ["a", "b"], []
    for k in range(pick.randint(2, 4)):
        if len(names) > 2 and pick.random() < 0.4:
            lines.append(f"if ({pick.choice(names)} > {pick.choice(names)}) "
                         f"{{ {pick.choice(names[2:])} = {expr(names)}; }}")
        else:
            lines.append(f"uint64 v{k} = {expr(names)};")
            names.append(f"v{k}")
    lines.append(f"return {names[-1]};")
    return lines

# 2. build it
def build(folder, flags):
    subprocess.run([solang, "compile", "--target", "soroban", *flags,
                    "-o", folder, "C.sol"], check=True, capture_output=True)

# 3. run it
def run(folder):
    out = subprocess.run(["node", "run.js", f"{folder}/C.wasm", "calls.json"],
                         check=True, capture_output=True, text=True).stdout
    return [json.loads(line)["r"] for line in out.splitlines()]

start = time.time()
functions = [function(i) for i in range(count)]
with open("C.sol", "w") as f:
    f.write("contract C {\n")
    for i, lines in enumerate(functions):
        f.write(f"  function f{i}(uint64 a, uint64 b) public pure returns (uint64) {{\n"
                f"    {' '.join(lines)}\n  }}\n")
    f.write("}\n")
calls = [(i, a, b) for i in range(count) for a, b in ((3, 5), (5, 3), (5, 5))]
with open("calls.json", "w") as f:
    json.dump([[f"f{i}", [["u64", a], ["u64", b]]] for i, a, b in calls], f)

build("on", [])
build("off", OFF)

# 4. compare
wrong = {}
for (i, a, b), on, off in zip(calls, run("on"), run("off")):
    if on != off:
        wrong.setdefault(i, (a, b, on, off))

shortest = sorted(wrong, key=lambda i: len(" ".join(functions[i])))
for i in shortest[:4]:
    a, b, on, off = wrong[i]
    print(f"{f'f{i}':<6}" + " ".join(functions[i]))
    print(f"      f{i}({a}, {b})   optimized \033[1;31m{on}\033[0m   not optimized {off}\n")
more = ", the 4 shortest are above" if len(wrong) > 4 else ""
print(f"\033[1m{len(wrong)} of {count} functions give two answers\033[0m{more}   {time.time() - start:.1f}s")
with open("wrong.json", "w") as f:
    json.dump(sorted(wrong), f)
