contract C {
    mapping(uint32 => address) owners;
    function check() public returns (bool) {
        owners[1] = address(this);
        return owners[1] == address(this);
    }
}
