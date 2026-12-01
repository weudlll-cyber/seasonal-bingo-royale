# Tags

Every release tag of Seasonal Bingo Royale, oldest first: the tag, its day, the commit it names and what it is. A tag is never moved or deleted; a release adds its line (docs/spec/08-devops-architecture.md §2, the kit's docs/RELEASING.md).

| Tag    | Date       | Commit    | What                                                                                                                                                                                                                                                                                             |
| ------ | ---------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| v1.0.0 | 2026-12-01 | `c0c9ca9` | the first release: the signed image `ghcr.io/weudlll-cyber/seasonal-bingo-royale:1.0.0` (`sha256:94620241501bfa90496907554c05169616a0d7f405b1aa2597d8c4639f0c62bc`) and the GitHub release with its SBOM. **Not for production:** `engine.io` 6.6.11 (GHSA-v775-f652-7rv6), superseded by v1.0.1 |
| v1.0.1 | 2026-12-01 | `587d18e` | the release for the move: the signed image `ghcr.io/weudlll-cyber/seasonal-bingo-royale:1.0.1` (`sha256:2591f7098c6ef1d12c050103ad025ec51fbbd207a00d3d54ffacd2ee48f57229`) and the GitHub release with its SBOM; `engine.io` 6.6.13, `ws` 8.23.0 and 8.23.1, `cross-spawn` 7.1.2                 |
