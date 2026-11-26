# kaampi Codex — shared creative assets and recovery roadmap

Status: proposal for review, 2026-11-26. Documentation only; no runtime or contract changes.

## Existing foundation and constraints

Codex already provides a local SQLite service with workspaces, grants, revisions, media and encrypted/scheduled backups. The repository root is the versioned @ocedo-apps/storycore schema package; packages/service is the runtime. See [README](../README.md) and [existing architecture](https://github.com/kaampi/Write/blob/main/docs/core-architecture.md). Preserve their ownership and isolation rules: Write owns Story Bible canon; only locked visible facts are shared in manuscript projections; incoming canon changes require human review. Every app owns its own records; a read grant never grants writes. Private checkpoints are never grantable. Shared IDs are references, not shared mutable rows. Codex remains optional and local; no cloud dependency.

This plan extends sharing to creative assets authored by Comic and Explore in both directions, not direct writes into another app's records. Inventory actual Comic/Explore types and Codex media endpoints before freezing a contract. The models below are proposed, not claims about implemented schemas.

## Common data model

| Entity | Purpose |
| --- | --- |
| Character | Stable identity, scoped to a world/project where appropriate; links to canon and independent derivatives |
| Anatomy | Physical construction, independent of appearance: body plan, symmetry, limbs with roles/attachment points, joints, digits, wings, tails, organs, proportions; support non-humanoid and custom structures |
| Species / Anatomy template | Optional reusable body plans with explicit individual overrides |
| Appearance | Visual identity: face, skin, hair, eyes, distinguishing features; separate from attire and rendering style |
| Physical capabilities | Movement, manipulation and limitations; not inferred solely from limb counts |
| Reference sheet | Typed visual reference: subject, pinned revisions, image assets, viewpoints, poses, expressions and detail coverage |
| Outfit | Independent reusable costume, not owned by a character; genre, materials, colors, components, accessories, anatomical requirements and own reference sheets |
| Character Look | Composition referencing character, anatomy, appearance, outfit, equipment and visual style revisions; optional dressed reference sheet |
| Visual Style | Reusable rendering instructions and examples |
| Location / Spatial Model | Environment description, visual reference and optional spatial representation; Explore uses affordances, Comic uses framing and visual consistency; Write does not require 3D |
| Object / Equipment | Reusable props and their visual references |
| World / Manuscript | Context and existing versioned manuscript projection |
| Asset | Immutable binary content and descriptive metadata |
| Project Snapshot | Complete app-owned recovery manifest and dependencies |

Character reference sheets should be genre-neutral, with minimally distracting, body-fitting base clothing appropriate to the anatomy. Include front, side, rear, three-quarter views, expressions and relevant details; multiple sheets and versions per character are supported. Outfit reference sheets may depict the costume on a neutral mannequin or independently; separate reference images from character identity. A dressed reference is derived from a specific combination, never a replacement for the base sheet. Example: Kaelyn Drake's anatomy and appearance can be used with an independent fantasy costume or starship uniform. Both apps can publish and import either costume or reference sheet. Outfit compatibility should distinguish compatible, adaptation required, incompatible and unknown; an adaptation is a new derivative, not a mutation of the original. Individual reusable garments are a later extension, not an MVP prerequisite.

## Contract and ownership

Use globally unique IDs for new shared entities, preserving legacy scoped IDs through explicit mappings. Envelopes carry kind, schema version, ownerApp (verified by server), workspaceId, id, revision, timestamps and provenance. Links identify source workspace/entity and immutable revision; asset references identify immutable content. Use validated, additive contracts with migration fixtures, explicit unknown-version handling, and no dependency on sibling apps' internal project schemas. Preserve existing ManuscriptExport compatibility.

Comic and Explore can each publish their own reference sheets, anatomy definitions, outfits and derived looks to explicitly grantable workspaces. Consumers import a pinned version or create local derivatives; proposals to change an owner's record go through owner acceptance. For canon-related anatomy or appearance changes, Write's review remains authoritative. Standalone creative assets need not become manuscript canon. Define whether an optional library workspace is per-world or per-user during design; no unrestricted global sharing. Do not overwrite consumer projects when a source changes; show available updates and let users choose. Revocation blocks future service reads but cannot retract already imported copies.

## Assets and storage

Separate project metadata, project structure and binary assets. Use existing Codex media facilities where suitable; investigate content-addressed storage (SHA-256 of actual bytes), immutable originals, validated MIME/size, thumbnails and deduplication. Logical asset IDs and metadata remain distinct from content hashes. Deduplication must not expose private asset existence or bypass workspace grants. Keep references and retention accounting for historical revisions and snapshots; garbage collect only provably unreachable content after retention checks. Use bounded streaming/transfers, integrity verification and transactional manifest publication only after all dependencies are available.

Comic's local IndexedDB redesign should save per album, load only catalog metadata/thumbnails initially, store binary Blobs separately, save only changed records and avoid reserializing image data on drag. Introduce a storage interface and optional Codex adapter. Debounced autosave must not rely on shutdown events alone. Migrate legacy data resumably, verify counts, hashes, references and restore tests before retiring old data; preserve old backup imports. Codex integration must not become a prerequisite for migration or editing.

## Local-first synchronization and recovery

Complete local saves first; queue opted-in publication/checkpoints in a durable outbox, retry on startup/reconnection/timer. Use idempotent operations, base revision checks and explicit conflicts rather than silent last-write-wins. Prevent late acknowledgments from clearing newer queued edits; surface pending/failed changes and reconcile failed queue writes. Retain deletion markers and historical revisions; no cross-app cascade delete. Separate local saved, Codex acknowledged, and backup status. Use native authenticated loopback transport and existing credential handling; never expose credentials in frontend persistence.

Distinguish (1) local autosave, (2) shared projections/assets, (3) private app project checkpoints and (4) encrypted service backup to an independent destination. A complete Comic album snapshot includes layout, panels, text, image history and pinned reference dependencies, not merely shared assets. Explore snapshots likewise contain sufficient app-owned state. Include manifest, schema version, integrity hashes and all required media; restore must work without a live source workspace. Validate before replacement, checkpoint current data and allow restore as a new project. Shared projections are not complete backup sources. A Codex copy on the same disk is not protection from disk failure; pending changes are not backed up until acknowledged. Keep portable app backups and test service archive recovery separately.

## Implementation phases

- [ ] 0 — Inventory existing StoryCore contracts, service media/grants, Comic storage/backup and Explore anatomy/reference types; map ownership, IDs, gaps and privacy boundaries. Agree on minimal shared contracts and acceptance criteria before code changes.
- [ ] 1 — Add backwards-compatible Zod contracts and fixtures for anatomy, appearance, typed reference sheets, outfits, asset references and pinned links. Test custom anatomy (eight arms, avian, serpentine), version compatibility and malformed input. Keep existing manuscript tests green.
- [ ] 2 — Extend/reuse service publication, grants, immutable revisions and media handling. Test cross-app denial, private checkpoint isolation, revocation, proposals, atomic failure, content integrity and retention. No changes to canon ownership.
- [ ] 3 — Pilot explicit publish/import between Explore and Comic: neutral character sheet plus anatomy/appearance, then standalone outfit. Demonstrate round trip in both directions with pinned versions, local copies and no silent source mutation. Add composition/Character Look and dressed references once basic sharing works.
- [ ] 4 — In parallel with Comic storage modernization, add complete private project checkpoint adapters, durable outboxes and recovery UI; stress-test large albums, offline edits, interrupted transfers, migration and restore without source access.
- [ ] 5 — Extend to location/object reference sheets, spatial models, styles and optional garments; only after real app use validates the first contracts. Evaluate automatic publication and additional platforms without weakening explicit sharing consent.

## Acceptance scenarios

1. Explore publishes an anatomy and neutral reference sheet; Comic imports the exact version and can work offline. Comic publishes a new sheet; Explore imports it without changing the original or Write canon.
2. One outfit can dress multiple compatible characters; a four/eight-armed or serpentine character requires an explicit adaptation where applicable. A new outfit revision does not change old panels.
3. Unauthorized readers cannot discover or download private media, including via hash lookup. Revocation removes future reads; historical local imports are independent.
4. Offline edits remain saved locally; reconnect resumes queued transfers without duplicates; conflicting edits are surfaced.
5. A complete Comic project restores with every required image and pinned reference after loss of its local database and removal of the shared source, provided a confirmed snapshot or independent backup exists.
6. Existing manuscript formats, private checkpoints, backup imports and service restore remain compatible.

## Decisions still open

Exact schema granularity, existing media storage reuse, asset size limits and transfer protocol, library workspace scope, anatomy representation and compatibility algorithm, retention policy, per-app UI and migration sequence need review against implementation. Do not introduce a shared mutable master database or implement full wardrobe/3D tooling as part of this documentation change.
