# evm.py FILE FUNCTION [VALUES...]
# Make the same call on the EVM. Needs: eth-tester[py-evm] web3 py-solc-x
import sys
import warnings
import solcx
from web3 import EthereumTesterProvider, Web3

file, name, values = sys.argv[1], sys.argv[2], sys.argv[3:]
solcx.install_solc("0.8.28")
built = solcx.compile_files([file], output_values=["abi", "bin"], solc_version="0.8.28")
code = next(iter(built.values()))
chain = Web3(EthereumTesterProvider())
sent = chain.eth.contract(abi=code["abi"], bytecode=code["bin"]).constructor().transact()
address = chain.eth.get_transaction_receipt(sent).contractAddress
contract = chain.eth.contract(address=address, abi=code["abi"])
answer = contract.functions[name](*[v == "true" if v in ("true", "false") else int(v) for v in values]).call()
warnings.simplefilter("ignore")
print(f"{name}({', '.join(values)})   {'EVM':<14} {str(answer).lower()}")
