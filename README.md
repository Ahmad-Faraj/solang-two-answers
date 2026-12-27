# Two answers

A short script that finds wrong code from [Solang](https://github.com/hyperledger-solang/solang), the Solidity compiler for Soroban.

It writes random Solidity functions, builds them two times (with and without Solang's own optimizer), runs both builds and compares the answers. The two builds should always agree. On the commit below, 29 of 100 functions do not.

Video (English, 12 minutes): https://youtu.be/Qfp_-ZlzwY4

## Setup

Tested on Linux x86-64 with Python 3.12 and Node 22. Rust 1.90 or newer builds Solang. The commands are in [setup.sh](setup.sh). Open a terminal in the folder that contains this one and paste them there, do not run it as a script. At the end you are back in `two-answers`. The video uses Solang commit `d75ab51a`, the main branch on December 24, 2026.

## Run it

```
python3 hunt.py 20261228 100
```

The first number is the seed, the second is how many functions to write. The same seed always writes the same functions.

One contract, one call, both builds:

```
python3 call.py sq.sol area 5
area(5)   optimized      0
area(5)   not optimized  25
```

The same call on the EVM:

```
python3 evm.py sq.sol area 5
```

`call.py` knows `uint64` and `bool` inputs.

## Files

| file | what it does |
|---|---|
| `hunt.py` | writes random functions, builds, runs and compares |
| `run.js` | runs a contract that only uses `uint64` |
| `call.py` | one call on one contract, with and without the optimizer |
| `host.js`, `env.json` | a bigger stand-in for the Soroban host, used by `call.py`. `env.json` is the list of host functions from [rs-soroban-env](https://github.com/stellar/rs-soroban-env) |
| `evm.py` | the same call on a local EVM |
| `sq.sol`, `ops.sol` | `x * x` and the other operators |
| `net.sol` | the second bug, the same calculation inside an `if` and after it |
| `addr.sol` | both builds agree here and both are wrong |

`run.js` and `host.js` are not the real host. Before you report a bug, write a test in Solang's `tests/soroban_testcases`, those run on the real one.

## The bugs

- `x * x` saved in a variable returns 0: [issue #2210](https://github.com/hyperledger-solang/solang/issues/2210), fix in [#2212](https://github.com/hyperledger-solang/solang/pull/2212)
- `owners[id] == who` is false for the same address when the mapping read is on the left: [issue #2211](https://github.com/hyperledger-solang/solang/issues/2211), fix in [#2213](https://github.com/hyperledger-solang/solang/pull/2213)
- the same calculation inside an `if` and after it: https://github.com/hyperledger-solang/solang/issues/2271

Until the first one is merged, `--no-cse` turns off the part with the bug.

To build the fixed compiler that the video calls `solang-fixed`:

```
cd ../solang
git fetch origin pull/2212/head
git checkout FETCH_HEAD
cargo build --release --target-dir target-fixed
cp target-fixed/release/solang ../solang-fixed
cd ../two-answers
```

The other commands from the video:

```
python3 hunt.py 20261228 100 ../solang-fixed    # 0 of 100
python3 hunt.py 1 1000 ../solang-fixed          # 6 of 1000, the second bug
python3 call.py net.sol net 100 10 false --with ../solang-fixed
solang compile --target soroban --emit cfg sq.sol
solang compile --target soroban --no-cse -o build sq.sol
```

The test on the real host is part of #2212. In `../solang`, this runs it without the fix, so it fails:

```
git checkout d75ab51a
git checkout FETCH_HEAD -- tests/soroban_testcases/math.rs
cargo test --all-features --test soroban commutative_op_on_same_operand
```

## What 29 of 100 means

These are random functions that use the same variable many times. It does not mean that 29% of real contracts are wrong.

## More

- [Solang docs](https://solang.readthedocs.io/en/latest/)
- [Solang x Soroban hackathon](https://github.com/salaheldinsoliman/solang-hackathon)
