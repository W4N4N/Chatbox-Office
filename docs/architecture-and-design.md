# ChatBox Architecture & Design (Community Edition)

> Purpose: a practical engineering map of the current codebase so new features can be designed and implemented consistently.

## 1. Product and runtime model

ChatBox is a cross-platform AI client with:
- Multi-provider LLM chat/image generation
- Session/thread/fork conversation model
- Optional tool-use (web search, file tools, MCP tools, knowledge-base tools)
- Local-first persistence
- Knowledge Base (RAG) subsystem (desktop main-process)

Primary targets in this repo:
- **Desktop (Electron)**: main + renderer process
- **Web**: renderer only
- **Mobile support paths** via Capacitor-compatible abstractions in renderer

---

## 2. Top-level architecture

## 2.1 Process boundaries

### Electron Main Process (`src/main`)
Responsibilities:
- App/window lifecycle, tray, global shortcut, deep-link handling
- Native IPC handlers for renderer
- File/config persistence (`electron-store`, blob files)
- Desktop-only services:
  - Knowledge-base DB/vector store/worker
  - MCP stdio transport host bridge

Main entry: `src/main/main.ts`

### Renderer Process (`src/renderer`)
Responsibilities:
- UI (React + TanStack Router + Mantine + MUI)
- Session/message state and business logic
- Model orchestration and tool orchestration
- Platform abstraction usage (`platform/*`)
- Storage and migrations

Renderer entry: `src/renderer/index.tsx`

### Shared Layer (`src/shared`)
Responsibilities:
- Canonical types/schemas
- Default settings/providers
- Provider/model adapters and factory (`shared/models`)
- Request and utility primitives

---

## 3. Initialization flow

## 3.1 Desktop boot
1. Main process starts (`main.ts`)
2. Creates browser window, tray, shortcut registration, protocol/deep-link setup
3. Registers IPC endpoints (`ipcMain.handle(...)`) for storage/system/window/etc.
4. Conditionally imports knowledge-base module (non-win32 arm64)
5. Renderer loads

## 3.2 Renderer boot
In `renderer/index.tsx`:
1. Load polyfills / sentry / global handlers
2. Run migration pipeline (`stores/migration.ts`)
3. Async bootstrap tasks (storage clear, mcp bootstrap)
4. Hydrate `settingsStore` + `lastUsedModelStore`
5. Render app router

This startup sequencing avoids rendering with stale/unmigrated data.

---

## 4. UI & route architecture

Routing uses TanStack Router (`renderer/router.tsx`) and generated route tree.
Core route structure:
- `/` new-session home flow (`routes/index.tsx`)
- `/session/:sessionId` active conversation (`routes/session/$sessionId.tsx`)
- `/settings/*` settings modules (provider/chat/general/hotkeys/web-search/knowledge-base/mcp/default-models)
- `/copilots`, `/about`, etc.

Root shell (`routes/__root.tsx`) provides:
- Theme providers
- Sidebar + main outlet layout
- Global modals/dialogs (search, settings, picture preview, toasts)
- Startup checks (welcome/about/premium checks)
- Cross-platform navigation handling (including deep-link navigation events)

---

## 5. State management model

State is intentionally split by concern:

## 5.1 Persistent domain state
- **`chatStore.ts`** (React Query + storage-backed session data)
  - Session list metadata cache
  - Per-session document cache
  - Serialized updates via `UpdateQueue` to avoid concurrent write corruption
- **`settingsStore.ts`** (Zustand persist + schema migration)
  - User/global settings and provider settings

## 5.2 UI state
- **`uiStore.ts`** (Zustand persist partial)
  - Sidebar, dialogs, temporary UI modes, new-session temporary selections
  - Session ↔ knowledge-base mapping for runtime tool behavior

## 5.3 Actions layer
- **`sessionActions.ts`** implements high-level use-cases:
  - Create/switch/delete/reorder sessions
  - Thread operations
  - Message insert/update/remove
  - Generate/regenerate/fork operations
  - Prompt context construction and generation pipeline integration

Design pattern: **Store = data primitives, Actions = business workflows**.

---

## 6. Conversation domain design

Conversation entities (shared types):
- `Session` (chat or picture)
- `Message` with rich `contentParts`
- `threads` for conversation context snapshots
- `messageForksHash` for branch/regeneration tree support

Notable behaviors:
- Home page uses temporary session id `"new"` before first send
- First submit creates real session id and transfers temporary state (e.g., selected knowledge base)
- Streaming responses update cache frequently, persistence throttled for performance
- Context selection honors max context count and filters invalid/error messages

---

## 7. Model/provider architecture

## 7.1 Provider abstraction
`shared/models/index.ts` is the provider factory:
- Maps `SessionSettings.provider + modelId` to concrete model class
- Supports built-in and custom providers
- Uses shared model interface (`ModelInterface`) for chat/image/tool calls

Provider definitions and model metadata are centralized in `shared/defaults.ts`.

## 7.2 Dependency injection
Both renderer and main construct `ModelDependencies` via adapters:
- request implementation
- image storage implementation
- sentry adapter

This decouples model logic from runtime environment.

---

## 8. Generation pipeline (chat/image)

Core orchestration in `renderer/packages/model-calls/stream-text.ts`:
1. Inject system/tool instructions
2. Normalize message sequence
3. Optional OCR fallback for models without vision input
4. Decide strategy:
   - direct tool use (model supports tools)
   - prompt-engineered fallback (model lacks tool capability)
5. Compose dynamic toolset:
   - MCP tools
   - web search tools
   - knowledge-base tools
   - file tools
6. Stream results and propagate updates through `onResultChangeWithCancel`

Session-level orchestration in `sessionActions.ts` wraps this for UI/state updates and error handling.

---

## 9. Storage architecture

Storage abstraction is in renderer (`platform` + `storage`):
- `StoreStorage` over `BaseStorage`
- Key-based persistence for sessions (`session:<id>`), blobs for large content

Platform strategy (current):
- Desktop: mixed storage
  - config/settings/version in file storage (main process)
  - sessions/content in IndexedDB
- Web: IndexedDB
- Mobile: SQLite-focused path in platform storages

Migration engine (`stores/migration.ts`) handles:
- Storage backend transitions
- Config version upgrades (`CurrentVersion = 13`)
- Data shape migrations (e.g., monolithic sessions → per-session keys)

---

## 10. Knowledge Base (RAG) subsystem

Desktop-only subsystem in `src/main/knowledge-base`:

## 10.1 Components
- `db.ts`: libsql DB + vector store init, transaction helper, timeout/cleanup helpers
- `ipc-handlers.ts`: IPC API surface (`kb:*` and `kb:file:*`)
- `file-loaders.ts`:
  - Parse file by type
  - Chunking (`MDocument` recursive chunk)
  - Embedding batch upsert into vector index `kb_<id>`
  - Worker loop for pending file processing
- `model-providers.ts`:
  - Resolve embedding/rerank/vision models using app provider settings

## 10.2 Runtime behavior
- Upload registers file row as `pending`
- Background worker polls and processes pending files
- Status transitions: pending → processing → done/failed (or paused/resumed)
- Search pipeline: embed query → vector search → optional rerank
- KB tools are exposed to model runtime in renderer toolset when session binds a KB

---

## 11. MCP architecture

MCP has two layers:

1. **Renderer controller** (`renderer/packages/mcp/controller.ts`)
   - Manages configured server lifecycle
   - Builds merged MCP toolset for model calls

2. **Main stdio bridge** (`main/mcp/ipc-stdio-transport.ts`)
   - Hosts stdio process transport in main process
   - Emits transport events via IPC back to renderer

Bootstrap happens at renderer startup (`setup/mcp_bootstrap.ts`) from settings.

---

## 12. Error handling & observability

- Sentry integration in both renderer and main adapters
- Explicit try/catch around critical operations (generation, KB processing, IPC)
- IPC and KB paths add contextual tags/extras for triage
- Startup and migration paths try to degrade gracefully (avoid hard crash loops)

---

## 13. Testing strategy (current)

- Vitest test runner (`vitest.config.ts`)
- Existing focus: provider adapters, utility logic, message handling, migration/update-queue tests
- Docs already include testing guidance: `docs/testing.md`

Potential high-value expansion areas:
- Session lifecycle integration tests
- KB IPC and worker tests
- MCP connection and tool execution tests

---

## 14. Extension points for new features

Recommended integration seams:

1. **New model provider**
- `shared/types` enum + `shared/defaults` provider config
- Provider class in `shared/models`
- Factory registration in `shared/models/index.ts`
- Optional settings utility + icons in renderer

2. **New chat capability/tool**
- Add toolset in `renderer/packages/model-calls/toolsets`
- Merge into `stream-text.ts` tool composition
- If native capability needed, add main-process IPC endpoint + platform controller method

3. **New persisted domain concept**
- Define schema/type in `shared/types`
- Add storage keys and migration step (`stores/migration.ts`)
- Build actions around `chatStore`/`settingsStore` patterns

4. **Knowledge-base feature expansion**
- Main side: `knowledge-base/ipc-handlers.ts` + `file-loaders.ts` + DB schema updates
- Renderer side: platform controller + settings/route UI + session binding logic

---

## 15. Practical implementation guardrails

- Keep heavy native/file/DB operations in main process on desktop
- Preserve process boundary: renderer never directly accesses Node FS/DB
- Use existing action/store separation (avoid putting business workflows in components)
- Add migration step for any persisted schema/key changes
- Reuse provider/model abstractions rather than adding provider-specific logic in UI flows
- For long-running background logic, prefer resumable/idempotent behavior (as in KB worker)

---

## 16. Key files (quick map)

- App boot (main): `src/main/main.ts`
- Renderer boot: `src/renderer/index.tsx`
- Root shell/router: `src/renderer/routes/__root.tsx`, `src/renderer/router.tsx`
- Session route: `src/renderer/routes/session/$sessionId.tsx`
- Home new-session flow: `src/renderer/routes/index.tsx`
- Session store/actions: `src/renderer/stores/chatStore.ts`, `src/renderer/stores/sessionActions.ts`
- Settings store: `src/renderer/stores/settingsStore.ts`
- UI store: `src/renderer/stores/uiStore.ts`
- Storage migration: `src/renderer/stores/migration.ts`
- Platform abstraction: `src/renderer/platform/index.ts`, `src/renderer/platform/desktop_platform.ts`
- Model factory: `src/shared/models/index.ts`
- Defaults/providers: `src/shared/defaults.ts`
- KB main module: `src/main/knowledge-base/*`
- MCP renderer/main bridge: `src/renderer/packages/mcp/*`, `src/main/mcp/ipc-stdio-transport.ts`

---

## 17. Summary

The current ChatBox architecture is a **layered, cross-platform, local-first design**:
- Renderer owns product workflows and orchestration
- Main owns native/desktop infrastructure
- Shared layer provides stable domain/model contracts
- Storage and migration are treated as first-class concerns
- KB and MCP are modular capability subsystems injected into the core generation pipeline

This makes the codebase suitable for incremental feature work, especially when new work follows existing extension seams (provider/tool/action/storage migration patterns).