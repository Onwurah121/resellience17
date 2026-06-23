# Creator Cards Microservice API

A REST API microservice for managing shareable Creator Cards with links, service rates, and access controls. Built on the R17 Node.js backend template architecture.

## Quick Start

```bash
cp .env.example .env
# Edit .env with your MongoDB Atlas URI and desired PORT
npm install
node bootstrap.js
```

Server starts on `http://localhost:3000` by default.

## API Endpoints

### `POST /creator-cards` — Create a Creator Card

Creates a new card. Slug is auto-generated from the title if omitted. `access_type` defaults to `public`.

**Success (200):**
```json
{
  "status": "success",
  "message": "Creator Card Created Successfully.",
  "data": {
    "id": "01JG8XYZA2B3C4D5E6F7G8H9J0",
    "title": "George Cooks",
    "slug": "george-cooks",
    "access_type": "public",
    "access_code": null,
    "created": 1767052800000,
    "updated": 1767052800000,
    "deleted": null
  }
}
```

### `GET /creator-cards/:slug` — Retrieve a Creator Card

Public retrieval by slug. Draft and deleted cards return 404. Private cards require `?access_code=A1B2C3`.

**Success (200):**
```json
{
  "status": "success",
  "message": "Creator Card Retrieved Successfully.",
  "data": {
    "id": "01JG8XYZA2B3C4D5E6F7G8H9J0",
    "title": "George Cooks",
    "slug": "george-cooks",
    "access_type": "public",
    "created": 1767052800000,
    "deleted": null
  }
}
```

> `access_code` is **never** exposed in GET responses.

### `DELETE /creator-cards/:slug` — Delete a Creator Card

Soft-deletes the card. Requires `creator_reference` in the body.

**Request:**
```json
{ "creator_reference": "crt_8f2k1m9x4p7w3q5z" }
```

**Success (200):** Returns the deleted card with `deleted` timestamp set.

## Error Codes

| Code | HTTP | Message |
|------|------|---------|
| `SL02` | 400 | Slug is already taken |
| `AC01` | 400 | access_code is required when access_type is private |
| `AC05` | 400 | access_code can only be set on private cards |
| `NF01` | 404 | Creator card not found |
| `NF02` | 404 | Creator card is a draft and cannot be retrieved |
| `AC03` | 403 | This card is private. An access code is required |
| `AC04` | 403 | Invalid access code |

Field-level validation failures (types, lengths, enums) return HTTP 400 via VSL.

## Access Rules (GET)

Applied in order:

1. Card does not exist → 404 `NF01`
2. Card is a draft → 404 `NF02`
3. Card is private, no `access_code` → 403 `AC03`
4. Card is private, wrong `access_code` → 403 `AC04`
5. Otherwise → 200

## Slug Auto-Generation

When `slug` is omitted:

1. Lowercase the title
2. Replace whitespace with hyphens
3. Strip non `[a-z0-9_-]` characters
4. If result < 5 chars or already taken, append `-` + 6-char random suffix

Client-provided slugs that are taken return `SL02` — never silently modified.

## Architecture

```
Request → Endpoint → Service → Repository → MongoDB
```

| Layer | Location | Purpose |
|-------|----------|---------|
| Endpoints | `endpoints/creator-cards/` | HTTP routing, request/response mapping |
| Services | `services/creator-cards/` | Business logic, VSL validation, errors |
| Messages | `messages/creator-cards.js` | Error and success message strings |
| Repository | `repository/creator-card/` | MongoDB with paranoid soft-delete |
| Model | `models/creator-card.js` | Mongoose schema (ULID _id, unique slug) |

### Conventions

- **`_id` → `id`**: MongoDB stores `_id`; API always exposes `id`
- **Soft delete**: `deleted` timestamp; paranoid queries filter `deleted: 0`
- **VSL validation first**: All services validate before business logic
- **Single exit point**: One `return` per service function
- **Message files**: No hardcoded strings in services

## Project Structure

```
├── app.js                          # Entry point
├── bootstrap.js                    # Init + secrets
├── endpoints/creator-cards/        # create.js, get.js, delete.js
├── services/creator-cards/         # create/get/delete services
├── messages/creator-cards.js       # All message strings
├── models/creator-card.js          # Mongoose paranoid schema
├── repository/creator-card/        # Repository factory
└── core/                           # @app-core utilities
```

## Environment

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default: 3000) |
| `MONGODB_URI` | MongoDB Atlas connection string |

## Tech Stack

Node.js · Express.js · MongoDB (Mongoose) · VSL Validator · ULID · Pino
