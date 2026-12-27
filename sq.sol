contract C {
    function rect(uint64 w, uint64 h) public pure returns (uint64) {
        uint64 a = w * h;
        return a;
    }
    function area(uint64 side) public pure returns (uint64) {
        uint64 a = side * side;
        return a;
    }
    function copy(uint64 side) public pure returns (uint64) {
        uint64 b = side;
        uint64 a = side * b;
        return a;
    }
}
