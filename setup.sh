# Paste these in the folder that has two-answers in it

# 1. LLVM 16, the build that Solang needs (Linux x86-64)
curl -LO https://github.com/hyperledger-solang/solang-llvm/releases\
/download/llvm16-0/llvm16.0-linux-x86-64.tar.xz
tar Jxf llvm16.0-linux-x86-64.tar.xz
export PATH=$(pwd)/llvm16.0/bin:$PATH

# 2. Solang from source. Needs git, a C++ compiler, make, and Rust 1.90 or newer
git clone https://github.com/hyperledger-solang/solang
cd solang
git checkout d75ab51a
cargo build --release
export PATH=$(pwd)/target/release:$PATH
cd ../two-answers

# 3. Only for the EVM check at the end
python3 -m venv .venv
. .venv/bin/activate
pip install "eth-tester[py-evm]" web3 py-solc-x
