contract C {
    function net(uint64 amount, uint64 fee, bool vip) public pure returns (uint64) {
        if (vip) { return amount - fee; }
        uint64 rest = amount - fee;
        return rest;
    }
}
