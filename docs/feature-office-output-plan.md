# Feature Plan: Generate PPT/Word/Excel from Chat

## Spec-driven work items

- [x] WI-01 Domain foundation
  - [x] Shared schemas/types for office document jobs and plans
  - [x] Planner baseline that uses latest user message as primary intent
  - [x] Job store with async lifecycle states (`queued -> planning -> generating -> ready/failed/canceled`)
  - [x] Unit tests for planner/store regression protection
- [x] WI-02 Chat UI trigger entry
  - [x] Add `Word/PPT/Excel` actions near send button
  - [x] Responsive overflow dropdown when width is limited
- [x] WI-03 Planning experience
  - [x] Planning modal with editable outline and options
  - [x] Word image-generation confirmation gate
- [ ] WI-04 Job execution runtime
  - [ ] Async non-blocking orchestration and progress/cancel/retry
  - [ ] Attach results into session history for reopen/download
- [ ] WI-05 Format generators
  - [ ] Word generator (`docx`)
  - [ ] PPT generator (`pptxgenjs`)
  - [ ] Excel generator (`exceljs`)
- [ ] WI-06 Platform persistence
  - [ ] Desktop save-as via main IPC
  - [ ] Web/mobile download flow
- [ ] WI-07 Validation and hardening
  - [ ] Build + tests + UX smoke checks
  - [ ] Additional UT for error/citation/offline policies

## 1) Locked requirements

- Entry: chat sessions only.
- Trigger: 3 actions (`PPT`, `Word`, `Excel`) near send button.
  - Always visible when space allows; collapse to dropdown on small width.
- Input scope: current session; latest user message is primary intent.
- Context sources: session history + attachments + knowledge base + web search (when enabled).
- Planning step required before generation (editable outline/spec).
- Async, non-blocking job execution with progress and cancel.
- Save/open behavior:
  - Desktop: local filesystem (Save As).
  - Web/mobile: browser download.
  - Result also attached to session history for re-open/download.
- Output formats: `.pptx`, `.docx`, `.xlsx`.
- Images: include if available; Word planning must ask user confirmation before AI image generation.
- Citation policy: include citation + timestamp + confidence level/ranking.
- Offline policy: supported; if web data required but unavailable, fail with clear reason.
- Templates: default template per format, with template abstraction for future extension.
- MVP order: Word -> PPT -> Excel.

## 2) Architecture decision

## 2.1 Execution model

- Orchestration in renderer (existing session/tool context already there).
- File generation implementation split by platform capability:
  - Desktop: generation request from renderer; binary/file write handled in main via IPC to avoid UI blocking and keep FS in main.
  - Web/mobile: renderer generation with blob download.
- Use async job queue in renderer store with lifecycle states:
  - `queued -> planning -> generating -> ready -> failed|canceled`

## 2.2 Data model (new)

Add document-generation domain models:
- `DocumentType`: `word | ppt | excel`
- `DocumentJob`
  - `id`, `sessionId`, `type`, `status`, `createdAt`, `updatedAt`
  - `plan` (editable planning payload)
  - `sources` (session refs, kb/web toggles used)
  - `result` (filename, mime, storageKey/path, citation summary)
  - `error` (typed code + message)

## 2.3 Core pipeline

1. Build planning input from current session (latest user message as main objective).
2. Resolve source packs:
   - message context
   - files/images
   - KB/web retrieval if enabled
3. Generate planning spec (outline + sections + data requirements + citation list + confidence ranking schema).
4. User reviews/edits plan and confirms.
5. Generate target file using format-specific generator.
6. Persist output and attach file card in chat history.

---

## 3) Implementation phases

## Phase A — Foundation (shared and job engine)

1. Shared types and schemas
- Extend shared typing for document jobs and planning structures.

2. Job store/actions
- Add `document generation` store and action layer.
- Queue, cancel, retry, progress updates.
- Ensure chat remains interactive while jobs run.

3. Message attachment integration
- Add generated-file message part representation and reopen/download actions.

## Phase B — UI and planning flow

1. Trigger UI in input area
- Add 3 action buttons near send area.
- Add responsive overflow dropdown for narrow screens.

2. Planning modal
- Show generated outline/spec.
- Editable sections and options:
  - language/locale
  - include images toggle
  - citation mode (required)
  - for Word: confirm AI image generation when endpoint available

3. Job status UI
- Inline status chip in session (progress, cancel, retry, open file).

## Phase C — Word generator (MVP-1)

- Library: `docx`.
- Default style template abstraction.
- Structural output: title, subtitle, section headings, paragraphs, lists, optional images, references section.
- Citation block with timestamp and confidence rank.

## Phase D — PPT generator (MVP-2)

- Library: `pptxgenjs`.
- Default deck template abstraction (future extensible).
- Slides: title, agenda, core sections, summary, references.
- Optional presenter script export (notes/text) in MVP.
- TTS dry-run is stretch goal (post-MVP).

## Phase E — Excel generator (MVP-3)

- Library: `exceljs`.
- Support multi-sheet, formulas, charts-compatible data layout, styling, summary sheet.
- Include external data table provenance/citation sheet with confidence ranking.

## Phase F — Platform persistence and IPC

Desktop:
- Add IPC for save-dialog + binary write + reopen file.

Web/mobile:
- Blob download/share flow.

## Phase G — Quality, reliability, and tests

- Unit tests for planner transform and citation formatter.
- Integration tests for job lifecycle and cancel/retry.
- Provider fallback tests for offline/no-web failure paths.
- Error taxonomy and user-facing messages.

---

## 4) File-level change map

Likely touch points:
- [src/renderer/components/InputBox/InputBox.tsx](src/renderer/components/InputBox/InputBox.tsx)
- [src/renderer/stores/sessionActions.ts](src/renderer/stores/sessionActions.ts)
- [src/renderer/stores/uiStore.ts](src/renderer/stores/uiStore.ts)
- [src/shared/types.ts](src/shared/types.ts)
- [src/main/preload.ts](src/main/preload.ts)
- [src/main/main.ts](src/main/main.ts)

Likely new modules:
- `src/renderer/packages/document-generation/*`
- `src/renderer/stores/documentJobStore.ts`
- `src/renderer/components/document-generation/*`
- `src/main/document-generation/*`
- settings/template registry module for future custom templates

---

## 5) Acceptance criteria (MVP)

Word:
- From current chat, produce structured `.docx` with good typography and references section.
- If AI image generation is available and requested, planning stage asks confirmation first.

PPT:
- From current chat/context, produce `.pptx` deck with coherent section flow and references.
- Include presenter script text export (slide notes or companion text file).

Excel:
- Produce `.xlsx` with multi-sheet model, formulas, and chart-ready outputs.
- For web-derived data: include source URLs, retrieval timestamps, and confidence ranking.

Cross-cutting:
- Async non-blocking execution.
- Job status and cancellation.
- Output attached in session history and reopenable.
- Offline + web-required request fails with explicit reason.

---

## 6) Risks and mitigations

1. Large content memory pressure
- Streamed generation and bounded in-memory transforms.

2. Chart generation differences across viewers
- Generate robust chart-ready sheets and basic chart objects; add compatibility tests.

3. Citation quality inconsistency
- Central citation formatter and mandatory source metadata schema.

4. Cross-platform binary handling complexity
- Keep platform adapter boundary strict and test desktop/web separately.

---

## 7) Delivery plan

- Sprint 1: Phase A + B + C (Word MVP)
- Sprint 2: Phase D (PPT MVP)
- Sprint 3: Phase E + F + G (Excel MVP + hardening)
