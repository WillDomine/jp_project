# API Reference for Frontend

Base URL: `/api`. All routes below are relative to it, so `/auth/login` means `POST /api/auth/login`.

## Dev setup

On every dev start the API wipes and rebuilds the database, so you always start from the same data:

- The five JLPT curriculums (N5 to N1). Any that contain lessons are **published**; the rest are drafts and hidden from learners.
- N5 contains the first lesson(s) imported from `apps/api/lessons/`.
- Two accounts, both with password `password123`:
  - `admin@example.com` (role `admin`)
  - `user@example.com` (role `user`)

Because the database resets on each start, anything you create locally disappears on restart. Register extra accounts or create content as needed. This seeding never runs in production.

- Five flashcard decks, so browse, search, copy, and the private-deck rules can be tested right away:

  | Deck | Owner | Visibility | Cards |
  |---|---|---|---|
  | Common Verbs | `admin` | public | 10 |
  | Numbers 1-10 | `admin` | public | 10 |
  | Colors | `user` | public | 6 |
  | My Study List | `user` | private | 3 |
  | Admin Private Notes | `admin` | private | 2 |

  Logged in as `user@example.com`, you see two decks under "my decks" and all three public decks in browse. Common Verbs and Numbers 1-10 show `is_owner: false` and are copyable but not editable. "Admin Private Notes" returns `404` for the `user` account, which is how to test the private-deck rule. Log in as `admin@example.com` to see the mirror image.

## Conventions

**Auth.** Sessions are an HttpOnly cookie (`__Host-session`), set by the server on login, register, and credentials change. The frontend never sees the token. The client must send cookies on every request: `hc<AppType>(url, { init: { credentials: 'include' } })`, or `credentials: 'include'` with `fetch`.

**Session lifetime.** A session lasts 30 days from login (it does not extend with activity). The cookie expires at the same moment. After that, requests return 401 and the user must log in again.

**`__Host-` cookie note.** The cookie is `Secure` and `Path=/`, so browsers only store it over HTTPS (Chrome and Firefox make an exception for `localhost`; Safari does not). If login "works" but `/auth/me` returns 401 in dev, this is the first thing to check.

**Errors.** Every error body is `{ "error": string }`. Validation errors (400) also include `issues`:

```json
{ "error": "Validation failed", "issues": [{ "path": "email", "message": "Invalid email address" }] }
```

`path` is dot-separated, e.g. `lessons.0.items.1.reading`. Use it to mark form fields.

**Common statuses.**

| Status | Meaning |
|---|---|
| 400 | Validation failed (see `issues`) |
| 401 | No session or expired session. Also wrong password on password-confirm routes (see below). |
| 403 | Logged in but not an admin |
| 404 | Not found (includes draft content for learners) |
| 409 | Conflict (already exists) |
| 413 | Import file over 1 MB |
| 429 | Rate limited. Has a `Retry-After` header (seconds). |
| 500 | `{ "error": "Internal Server Error" }` |

**Heads up: wrong password returns 401**, the same as an expired session. On `DELETE /auth/me`, `PATCH /auth/credentials`, and `DELETE /admin/pathway/curriculums/:id`, do not treat a 401 as "log the user out". Show "incorrect password" instead.

**Request IDs.** Every response has an `X-Request-Id` header. Include it when reporting bugs.

**Text normalization.** The server trims all text and applies Unicode NFKC (full-width digits and Latin letters become ASCII). Emails and usernames are lowercased. Passwords are never altered. The shared zod schemas apply the same rules, so you can reuse them for form validation.

**Shared types.** `@jp_project/shared` exports schemas and types (`Register`, `Login`, `UpdateUser`, `CurriculumDetail`, `Lesson`, etc.). Prefer those over hand-written types.

---

## Health

### `GET /health`
No auth. Returns `200 { "status": "healthy" }`.

---

## Auth (`/auth`)

### `POST /auth/register`
Body: `{ username, email, password, first_name?, last_name? }`
- Username: 3 to 32 chars, restricted character set, lowercased. Password: 8+ chars.
- `201` with body `null`, and the session cookie is set (user is logged in).
- `409` email or username taken. `429` limit 5 per hour per IP.

### `POST /auth/login`
Body: `{ email, password }`
- `200` with body `null`, cookie set.
- `401` invalid credentials (same response for unknown email and wrong password). `429` limit 10 per 15 min per IP.

### `GET /auth/me`
Returns the current user: `{ id, username, email, first_name, last_name, role }`. `role` is `"user"` or `"admin"`; use it to show or hide admin UI (the server enforces it regardless). `401` if not logged in. **Call this on app load to check login state.**

### `PATCH /auth/me`
Update profile. Body, any of: `{ username?, first_name?, last_name? }` (at least one).
- Send `null` (not `""`) to clear a name.
- Unknown keys, including `email` and `role`, return `400`. Only send the fields being changed.
- `200` returns the updated user. `409` username taken.

### `PATCH /auth/credentials`
Change email and/or password. Body: `{ current_password, email?, new_password? }` (at least one of the last two).
- `200` body `null`. **All other sessions are revoked** and a fresh cookie is set, so this device stays logged in; other devices are logged out.
- `401` wrong current password (not a session expiry). `409` email taken. `429` limit 10 per 15 min.

### `DELETE /auth/me`
Delete the account. Body: `{ password }`.
- `204`, cookie cleared. Everything the user owns, including progress, is deleted. Redirect to a logged-out page.
- `401` wrong password. `429` limit 5 per hour.

### `DELETE /auth/signout`
`204`, cookie cleared, this session ends.

### `DELETE /auth/sessions`
Sign out everywhere. `204`, all of the user's sessions are deleted and the cookie is cleared, so redirect to login.

---

## Learner pathway (`/pathway`)

All require a session (`401` otherwise). Only **published** curriculums are visible; drafts return 404 everywhere. There is **no lesson locking**: any lesson can be opened and completed in any order. "Completed" is only a flag the frontend sets.

### `GET /pathway/curriculums`
Published curriculums ordered by `position`:
```json
[{ "id": "...", "slug": "n5", "title": "JLPT N5", "description": "...", "level": "N5",
   "color": "#22C55E", "status": "published", "position": 0 }]
```
- `level` is `"N5"` to `"N1"` or `null` (custom curriculums). The main path is the ones with a level; sort by `position`, not level.
- `color` is a hex string for theming.

### `GET /pathway/curriculums/:slug`
The curriculum plus its lessons in order, with the user's completion state:
```json
{ "id": "...", "slug": "n5", "title": "...", "color": "#22C55E", "...": "...",
  "lessons": [{ "id": "...", "slug": "introducing-yourself", "title": "Introducing Yourself",
                "unit_title": "Unit 1: Greetings and Self-Introduction",
                "goal": "...", "position": 0, "completed": false }] }
```
- Group lessons into units in the UI by `unit_title` (nullable). There is no units table.
- Lesson summaries do not include items. `404` if the slug is unknown or the curriculum is a draft.

### `GET /pathway/lessons/:id`
One lesson with its items in order:
```json
{ "id": "...", "curriculum_id": "...", "slug": "...", "title": "...", "unit_title": null,
  "goal": null, "position": 0, "completed": false,
  "items": [{ "id": "...", "position": 0, "type": "word", "text": "猫", "reading": "ねこ",
              "meaning": "cat", "notes": null }] }
```
- `type` is `"word"` or `"sentence"`. `reading` is kana/romaji only, never kanji.
- Words come first in a lesson, followed by sentences that use them.
- **Exercises are built in the frontend** from items (meaning from word, reading, sentence quizzes, etc.). The server doesn't check answers.
- `404` if missing or the curriculum is a draft.

### `POST /pathway/lessons/:id/complete`
Mark done. Idempotent. `204`. Call when the user finishes the exercises.

### `DELETE /pathway/lessons/:id/complete`
Mark not done. `204`. `404` for an unknown or draft lesson on both.

---

## Admin (`/admin/pathway`)

Every route requires an admin (`401` no session, `403` not admin). IDs are UUIDs in the path. Admin routes see drafts and use ids, not slugs.

**Slugs** are auto-generated from the title on create and **cannot be changed** afterward (sending `slug` to a PATCH is a 400). On create you may pass an explicit `slug` (lowercase letters, numbers, hyphens).

**Positions.** New lessons, items, and imported content append at the end. To move things use the reorder endpoints. Sending `position` in a PATCH onto an occupied slot returns 409, so prefer reorder.

### Curriculums

- `GET /curriculums` returns all curriculums with `lesson_count`, including drafts, ordered by position.
- `GET /curriculums/:id` returns the curriculum with `lessons: [{ id, slug, title, unit_title, goal, position, item_count }]`.
- `PATCH /curriculums/:id` body, any of: `{ title?, description?, level?, color?, status?, position? }`. `status` is `"draft"` or `"published"`; **this is how you publish**. `level: null` clears it. `409` if another curriculum already has that level.
- `DELETE /curriculums/:id` body `{ password }` (the admin's own password). `204`, and **everything underneath and all users' progress on it is permanently deleted**. `401` wrong password, `404` unknown. Rate limited to 5 per hour. Show a confirmation dialog.
- `PUT /curriculums/order` body `{ ids: [...] }` must list **every** curriculum id exactly once in the new order. `204`; `400` if the list doesn't match exactly.

### Lessons

- `POST /curriculums/:id/lessons` body `{ title, slug?, unit_title?, goal? }`. `201` returns the lesson. `404` unknown curriculum, `409` explicit slug taken.
- `GET /lessons/:id` returns the lesson with all items.
- `PATCH /lessons/:id` body, any of: `{ title?, unit_title?, goal?, position? }`.
- `DELETE /lessons/:id` returns `204`; its items and progress are deleted.
- `PUT /curriculums/:id/lessons/order` body `{ ids: [...] }` must be all of that curriculum's lesson ids. `204` or `400`.

### Items

- `POST /lessons/:id/items` body `{ type: "word" | "sentence", text, reading, meaning, notes? }`. `201` returns the item. `400` if `reading` contains kanji. `409` if that **word** (same text and reading) already exists anywhere in the same curriculum. Sentences may repeat.
- `PATCH /items/:id` body, any of the above plus `position`. `409` on a word conflict.
- `DELETE /items/:id` returns `204`.
- `PUT /lessons/:id/items/order` body `{ ids: [...] }` must be all of the lesson's item ids. `204` or `400`.

All PATCH bodies reject unknown keys and empty bodies with `400`. Send `null` to clear nullable fields (`notes`, `unit_title`, `goal`, `description`).

### Import (AI-generated content)

`POST /import`, body up to 1 MB, JSON:
```json
{
  "schema_version": 1,
  "curriculum": { "slug": "n5", "title": "JLPT N5", "level": "N5", "color": "#22C55E", "description": "..." },
  "lessons": [
    { "title": "Greetings", "unit_title": "Basics", "goal": "Say hello", "slug": "optional",
      "items": [{ "type": "word", "text": "こんにちは", "reading": "こんにちは", "meaning": "hello", "notes": "optional" }] }
  ]
}
```
- `level` must be uppercase (`"N5"`), and the curriculum `slug` is lowercase letters, numbers, and hyphens.
- Limits: up to 100 lessons per file, up to 100 items per lesson.
- If the curriculum slug **doesn't exist**, it is created as a **draft**. If it **exists**, lessons are **appended** to the end and the curriculum's own fields in the file are ignored.
- The whole file is validated first. Any problem returns `400` with `issues` paths (e.g. `lessons.0.items.2.reading`) and **nothing is saved**. Display these so the admin can fix the file.
- `409 { error, constraint }` when something collides with existing content (a word already in the curriculum, a lesson slug already used, a level already taken). Nothing is saved.
- `413` over 1 MB.
- `201` returns `{ curriculum_id, created_curriculum, lessons, items }`.
- Imports never publish. Review in the admin pane, then `PATCH` the status to `"published"`.

---

## Flashcards (`/flashcards`)

All require a session (`401` otherwise). A flashcard is just `front` and `back` text. **No study progress is stored**, so build quizzes, matching games, and so on in the frontend from the cards. Cards come back in **no guaranteed order** (shuffle or sort on the client).

**Limits.** 100 decks per user and 200 cards per deck (`409` when exceeded). Creating decks, copying, and adding cards are rate limited (`429`). Text is trimmed and NFKC-normalized; `front`/`back` up to 500 characters, deck `title` up to 255, `description` up to 500.

**Visibility.** A deck is private by default. A public deck can be read and copied by any logged-in user but only edited or deleted by its owner. Someone else's **private** deck returns `404`, the same as a deck that doesn't exist. Responses never include the owner's id or email, only their `username`.

### Decks

- `GET /decks` returns my decks: `[{ id, title, description, is_public, created_at, updated_at, card_count }]`.
- `POST /decks` body `{ title, description?, is_public? }`. `201` returns the deck. `409` at 100 decks.
- `GET /decks/:id` returns the deck with its cards if I own it or it is public:
  ```json
  { "id": "...", "title": "Verbs", "description": null, "is_public": true,
    "owner": "alice", "is_owner": false,
    "cards": [{ "id": "...", "front": "猫", "back": "cat", "created_at": "..." }] }
  ```
  Use `is_owner` to show or hide edit controls. `404` for a private deck that isn't mine.
- `PATCH /decks/:id` owner only. Body, any of `{ title?, description?, is_public? }` (at least one; unknown keys are `400`). Send `null` to clear `description`. Setting `is_public: false` removes it from browse immediately. `404` if not mine.
- `DELETE /decks/:id` owner only. `204`, and its cards are deleted. `404` if not mine.
- `POST /decks/:id/copy` copies a public deck (or my own) into my account as a **new private deck** with all its cards. `201` returns the new deck. `404` if I can't see the source, `409` at the 100-deck limit. The copy is independent of the original.

### Browse public decks

`GET /public?q=&page=&limit=`
- `q` is an optional, case-insensitive title search. `page` starts at 1 (default 1); `limit` defaults to 20, max 100.
- Newest first:
  ```json
  { "items": [{ "id": "...", "title": "Verbs", "description": null,
                "created_at": "...", "owner": "alice", "card_count": 12 }],
    "page": 1, "limit": 20, "total": 57 }
  ```
- Open a result with `GET /decks/:id`.

### Cards

All owner only; anyone else gets `404`, even on a public deck.

- `POST /decks/:id/cards` body `{ front, back }`. `201` returns `{ id, front, back, created_at }`. `409` if the deck already has 200 cards.
- `POST /decks/:id/cards/bulk` body `{ "cards": [{ front, back }, ...] }`, 1 to 200 cards, request up to 1 MB. `201` returns `{ added, cards }`. **All or nothing**: any invalid card returns `400` with the path in `issues` (e.g. `cards.3.front`) and nothing is saved, and a request that would push the deck past 200 cards returns `409` and adds nothing. Use this for pasting or importing lists.
- `PATCH /cards/:id` body, any of `{ front?, back? }`. `200` returns the card.
- `DELETE /cards/:id` returns `204`.

---

## Typical flows

- **App load:** `GET /auth/me` → 200 show app, 401 show login.
- **Login:** `POST /auth/login` → `GET /auth/me`.
- **Learning:** `GET /pathway/curriculums` → `GET /pathway/curriculums/:slug` → `GET /pathway/lessons/:id` → build exercises → `POST /pathway/lessons/:id/complete`.
- **Admin content:** import JSON (or create by hand) → review as drafts → `PATCH` curriculum `status: "published"`.
- **Flashcards:** `GET /flashcards/decks` or `GET /flashcards/public?q=` → `GET /flashcards/decks/:id` → build a quiz from `cards`. Create with `POST /flashcards/decks` then `POST /flashcards/decks/:id/cards/bulk`.