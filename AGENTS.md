<!-- postman-cli:installation:start -->
Postman CLI is installed on this device, and can be used for API Engineering work.
<!-- postman-cli:installation:end -->

## BD Economics database policy

- Keep exactly one persistent, writable BD Economics application database: the Neon Production branch (`br-withered-heart-bissj7bl`, database `neondb`) until an explicitly approved migration changes the authority.
- Pooled and direct Neon connection URLs may both be configured, but must target that same database. They are connection modes, not separate databases.
- Do not create persistent Preview, Development, QA, experimental, or VPS-test database branches or services. Vercel Preview and Development must not receive Production credentials or alternate persistent database credentials.
- Prefer unit tests, mocks, and fixtures. When PostgreSQL integration tests are necessary, use an isolated local database clearly named for `test`, `qa`, or `restore`, guard all operations with `lib/runtime-safety.ts`, and remove the temporary database and cluster after verification.
- Never point local development, Preview, or a destructive test at Production. Never reseed, reset, truncate, or run migrations against Production as part of ordinary validation.
- Before any database migration, consolidation, or deletion, create an encrypted backup and verify an isolated restore. Preserve legitimate records, foreign-key relationships, stored object assets, and the current Production environment configuration.
- PostgreSQL backups do not include Neon Object Storage bytes or Neon Realtime configuration. Treat these as separate services and never delete them as if they were database branches.
- Do not automatically provision, migrate, or delete a database. Confirm branch purpose and Vercel references, verify recovery, then document any authorized cleanup.
