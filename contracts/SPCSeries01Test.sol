// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721Enumerable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";

/// Test funds only. No production network, admin, upgrade or ability to change the price.
/// Artist numbers are 1..12. The deploying account is the seller for these test sales.
contract SPCSeries01Test is ERC721Enumerable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using Strings for uint256;
    address public constant USDC = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;
    uint256 public constant PRICE = 19_870_000;
    uint256 public constant CAP = 87;
    address public seller;
    uint8[12] private counts;
    error TestnetOnly();
    error InvalidArtist();
    error SoldOut();
    error WrongToken();
    event CardMinted(address indexed buyer, uint256 indexed tokenId, uint8 indexed artist, uint8 serial);

    constructor() ERC721("SPC Legends S01 - TEST ONLY", "SPCTEST") {
        if (block.chainid != 84532) revert TestnetOnly();
        if (USDC.code.length == 0) revert WrongToken();
        seller = msg.sender;
    }

    function inventory() external view returns (uint8[12] memory) { return counts; }

    function mint(uint8 artist) external nonReentrant returns (uint256 id) {
        if (block.chainid != 84532) revert TestnetOnly();
        if (artist == 0 || artist > 12) revert InvalidArtist();
        if (counts[artist-1] >= CAP) revert SoldOut();
        uint8 serial = ++counts[artist-1];
        id = (artist-1)*CAP + serial;
        IERC20(USDC).safeTransferFrom(msg.sender, seller, PRICE);
        _safeMint(msg.sender, id);
        emit CardMinted(msg.sender, id, artist, serial);
    }

    function _pad(uint256 n) private pure returns (string memory) {
        return n < 10 ? string.concat("0", n.toString()) : n.toString();
    }

    /// Receipts are self-contained. Original cases stay in the preview.
    function tokenURI(uint256 id) public view override returns (string memory) {
        _requireOwned(id);
        uint256 artist = (id - 1) / CAP + 1;
        string[12] memory names = [ "Mr. CAP", "K-Rino", "K-Water", "Point Blank",
            "Klondike Kat", "Cl'Che'", "Murder One", "Rapper K", "Dope-E", "Ganxsta NIP", "Komodo DBX", "PSK-13" ];
        string memory label = string.concat("SPC-S01-0", _pad(artist), " / ", _pad((id-1)%CAP+1), "/87");
        string memory svg = string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 640" width="500" height="640">',
            '<rect width="500" height="640" fill="#090b17"/><rect x="20" y="20" width="460" height="600" stroke="#DDB669" fill="none"/>',
            '<g text-anchor="middle" font-family="sans-serif" fill="#F7D793"><text x="250" y="100" font-size="25">SPC LEGENDS</text>',
            '<text x="250" y="295" font-size="46" fill="white">',names[artist-1],'</text><text x="250" y="360" font-size="23">',label,
            '</text><text x="250" y="560" font-size="19">BASE SEPOLIA / TEST ONLY</text></g></svg>'
        );
        bytes memory json = abi.encodePacked('{"name":"TEST - ',names[artist-1],' - ',label,
            '","description":"SPC Legends Series 01. Testnet receipt only. No value, commercial rights or delivery.","image":"data:image/svg+xml;base64,',
            Base64.encode(bytes(svg)), '"}');
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }
}
