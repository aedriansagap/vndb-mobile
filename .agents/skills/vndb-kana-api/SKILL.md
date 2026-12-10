---
name: vndb-kana-api
description: >-
  Work with the VNDB Kana API v2 client in src/api/vndb.ts. Use when adding or
  modifying VNDB endpoints, filters, field projections, pagination, user list
  mutations, or debugging VNDB API errors in vndb-mobile.
---

# VNDB Kana API v2 Guide (`vndb-mobile`)

All VNDB API access lives in `src/api/vndb.ts` against `https://api.vndb.org/kana`.
Human-readable enum/date/playtime formatters live in `src/utils/vndbFormatters.ts`.

## Core Client Patterns

- **Query endpoints** (`POST /kana/<endpoint>`): Use `fetchVndb<T>({ endpoint, filters, fields, sort, reverse, results, page })`.
  Supported endpoints: `vn`, `release`, `producer`, `character`, `staff`, `tag`, `trait`, `quote`.
- **Non-POST / Auth endpoints**:
  - `GET /kana/stats` -> `fetchVndbStats()`
  - `GET /kana/user?q=<id>&fields=...` -> `fetchUserInfo(userId)`
  - `GET /kana/authinfo` -> `fetchAuthInfo(token)`
  - `GET /kana/ulist_labels?user=<id>&fields=count` -> `fetchUserLabels(token, userId)`
  - `POST /kana/ulist` -> `fetchUserList(...)`, `fetchUserListEntry(...)`
  - `PATCH /kana/ulist/<vnId>` -> `updateUserList(token, vnId, options)`
  - `DELETE /kana/ulist/<vnId>` -> `deleteUserListEntry(token, vnId)`
- **Auth Header**: Always trim tokens and send `Authorization: Token ${token.trim()}`. Never log, hardcode, or commit real VNDB API tokens.

## Field Projection Rules

- Always request explicit fields using nested brace syntax, e.g. `image{id,url,thumbnail,dims,sexual,violence}`.
- Reuse or extend the shared presets in `src/api/vndb.ts` (`VN_SUMMARY_FIELDS`, `VN_DETAIL_FIELDS`, `CHARACTER_FIELDS`, `CHARACTER_DETAIL_FIELDS`, `RELEASE_FIELDS`) instead of duplicating field strings across screens.
- **Always include `sexual,violence` on every `image{...}` or `screenshots{...}` projection** so `SafeImage` can enforce Safe Mode blurring.
- Keep `VN_SUMMARY_FIELDS` minimal for list/grid screens (`HomeScreen`, `SearchScreen`, `ProfileScreen`) and reserve heavy nested fields (`screenshots`, `relations`, `staff`, `va`, `tags`) for `VN_DETAIL_FIELDS`.

## Filter & Sort Pitfalls

1. **Predicate nesting**: A single predicate is `['field', '=', value]`. Multiple predicates MUST be wrapped in `['and', ...predicates]` or `['or', ...predicates]`. Never send `['and', singlePredicate]` without checking necessity or empty arrays `[]`.
2. **`searchrank` sort**: Only valid when `filters` contains a `['search', '=', query]` predicate. Fall back to `rating` (for VNs), `id` (for characters), or `vn_count` (for tags) when the query is empty.
3. **Relation filters**: Filter characters/releases/quotes by VN using nested filter arrays: `['vn', '=', ['id', '=', vnId]]`.
4. **Tag filter tuple**: `['tag', '=', [tagId, maxSpoiler, minRating]]` (e.g., `['tag', '=', [tagId, 0, 1.0]]`).
5. **Random quote**: `endpoint: 'quote'`, `filters: ['random', '=', 1]`, `results: 1`.
6. **Pagination**: Check `response.more` (boolean) to decide whether to load `page + 1`; do not guess from `results.length` alone.
7. **User list votes**: VNDB Kana API stores votes on a `10–100` integer scale (representing `1.0–10.0`), or `null` to clear a vote.

## Verifying Queries Live

Use the bundled helper script instead of editing `test-api.js` in the repo root:

```bash
# Query a VN by ID
node .agents/skills/vndb-kana-api/scripts/query-vndb.mjs vn \
  --filters '["id","=","v11"]' \
  --fields 'id,title,rating,image{url,sexual,violence}' \
  --results 1

# Fetch global stats (GET endpoint)
node .agents/skills/vndb-kana-api/scripts/query-vndb.mjs stats --get
```

After updating types or queries in `src/api/vndb.ts`:
1. Verify the live response shape with `scripts/query-vndb.mjs` (if network to `api.vndb.org` is available).
2. Ensure TypeScript interfaces in `src/api/vndb.ts` match nullable fields (`| null`) accurately.
3. Run `npx tsc --noEmit` to confirm zero type errors across all screens.
