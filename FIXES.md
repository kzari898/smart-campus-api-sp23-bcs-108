# FIXES

Muhammad Amir Zarmaan Ullah Khan (SP23-BCS-108)

## Bug 1: App does not start (syntax error in schema)
- File: src/models/ServiceRequest.js
- Why it happened: A comma was missing after the `priority` field, so the file could not be parsed and `npm start`, `npm test` and `npm run lint` all failed.
- Fix: Added the missing comma after `priority`.

## Bug 2: Every user is treated as an administrator
- File: src/middleware/auth.js
- Why it happened: `requireAdmin` used `=` (assignment) instead of `===`, so the check was always true and it even set the student's role to `admin`.
- Fix: Changed it to `req.user.role === 'admin'`.

## Bug 3: Status can skip steps
- File: src/utils/workflow.js
- Why it happened: `canTransition` returned `next > current`, so `Submitted -> Closed` was allowed, against the README rule of one step at a time.
- Fix: Return `next === current + 1`.

## Bug 4: Unresolved stats count closed requests
- File: src/routes/requests.js
- Why it happened: The stats query matched `status != 'Resolved'`, so `Closed` (a finished status) was counted as unresolved.
- Fix: Match only the open statuses: `Submitted`, `Assigned`, `In Progress`.

## Bug 5: A student can read any other student's request
- File: src/routes/requests.js
- Why it happened: `GET /api/requests/:id` never checked who owns the request, unlike `PUT` and `DELETE`.
- Fix: Added the same `isOwnerOrAdmin` check, returning 403 for other students.

## Bug 6: Password hash sent in responses
- File: src/models/User.js
- Why it happened: Register, login and `/me` return the whole user document, which included the bcrypt `password` hash.
- Fix: Added a `toJSON` transform that removes `password`, so the response shape stays the same without the hash.

## Bug 7: Error responses leak the stack trace and bad ids give 500
- File: src/middleware/errorHandler.js
- Why it happened: The handler sent `err.stack` to the client, and an invalid id (Mongoose `CastError`) had no status, so it became a 500 with internal details.
- Fix: Removed `stack` from the response, map `CastError`/`ValidationError` to 400, and send a generic message for real 500 errors.

## Warning: Duplicate schema index on email
- File: src/models/User.js
- Why it happened: `email` had `unique: true` and a second `userSchema.index({ email: 1 }, { unique: true })`, so Mongoose printed a duplicate index warning.
- Fix: Removed the extra `schema.index` line; `unique: true` already creates the index.

## Tests
`tests/fixes.test.js` was added with a test for each bug. All tests fail on the original code and pass now.
