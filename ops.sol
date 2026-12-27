contract C {
    function add(uint64 x) public pure returns (uint64) { uint64 a = x + x; return a; }
    function mul(uint64 x) public pure returns (uint64) { uint64 a = x * x; return a; }
    function or(uint64 x) public pure returns (uint64) { uint64 a = x | x; return a; }
    function and(uint64 x) public pure returns (uint64) { uint64 a = x & x; return a; }
    function xor(uint64 x) public pure returns (uint64) { uint64 a = x ^ x; return a; }
    function sub(uint64 x) public pure returns (uint64) { uint64 a = x - x; return a; }
}
