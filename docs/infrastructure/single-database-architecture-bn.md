# BD Economics — একক Production Database নীতি ও যাচাইকরণ

**যাচাইয়ের তারিখ:** ১৪ ডিসেম্বর ২০২৬
**Production database:** Neon project `Economics Studies`, Singapore (`aws-ap-southeast-1`), PostgreSQL 18, Production branch `br-withered-heart-bissj7bl`, database `neondb`।

## সিদ্ধান্ত

BD Economics-এর একমাত্র স্থায়ী ও authoritative application database হলো Neon Production-এর `neondb`। `DATABASE_URL` (pooled) এবং `DATABASE_URL_UNPOOLED` (direct/migration) একই branch ও database-এ যায়; এগুলো দুইটি database নয়। Production schema-তে ৩০টি public table এবং Prisma migration `0001`–`0017` আছে। কোনো schema migration চালানো হয়নি।

Vercel Production-এর database variables অক্ষত রাখা হয়েছে। দুইটি branch-scoped Preview database configuration সরিয়ে সংশ্লিষ্ট Neon preview branch মুছে ফেলা হয়েছে। Preview ও Development environment-এ এখন কোনো database URL নেই; সেগুলো production content-এর বিকল্প নয় এবং database-নির্ভর test-এর জন্য ব্যবহার করা যাবে না।

## আবিষ্কৃত database ও environment inventory

| স্থান | যাচাইকৃত অবস্থা | সিদ্ধান্ত |
|---|---|---|
| Neon `Economics Studies` project | ১টি project, PostgreSQL 18; `neondb` | Production-এর authoritative source হিসেবে রাখা |
| Neon Production branch `br-withered-heart-bissj7bl` | সক্রিয়; ৩০ table, ১৮৯ row; ১৭টি migration | একমাত্র persistent BD Economics database হিসেবে রাখা |
| Neon `codex-preview-full-data-20261213` (`br-fancy-surf-biyqlxow`) | মুছবার আগে encrypted snapshot নেওয়া ও restore করা হয়েছে: ২৬ table, ১৭০ row, migration ১৬ | Vercel Preview bindings সরানোর পর branch মুছে ফেলা হয়েছে |
| Neon `codex-preview-release-closure` (`br-summer-wave-bi0q9brv`) | মুছবার আগে read-only গণনায় ২৫ table, ০ row | Vercel Preview bindings সরানোর পর branch মুছে ফেলা হয়েছে |
| Vercel Production | Production `DATABASE_URL` ও `DATABASE_URL_UNPOOLED` এখনও আছে; মান গোপন রাখা হয়েছে | অক্ষত, Production deployment-ই authoritative database ব্যবহার করে |
| Vercel Preview | দুই release branch-এর `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `DATABASE_TARGET` সরানো হয়েছে | Preview-তে স্থায়ী DB নেই; branch deploy/build চললেও DB-নির্ভর কাজের জন্য এটি ব্যবহার করা যাবে না |
| Vercel Development | database variable ছিল না | কোনো persistent Development database নেই |
| Windows PostgreSQL 18 service | service `postgresql-x64-18` চালু; data directory `C:\Program Files\PostgreSQL\18\data`; SQL credentials ছাড়া database তালিকা যাচাই করা যায়নি | service, files ও অজানা database অক্ষত রাখা হয়েছে; কোনো BD Economics database আছে কি না এই সীমাবদ্ধতার কারণে নিশ্চিত নয় |
| WSL/Docker | `Ubuntu-24.04` distro আছে কিন্তু বন্ধ; Windows-এ Docker service/CLI নেই | কোনো Docker container/volume মুছিনি; Docker volume inventory করা সম্ভব হয়নি |
| স্থানীয় `.env` ফাইল | মূল worktree-এর `.env.local` authoritative Neon Production endpoint-এ যায়; `.env.vps`/`.env.migration` Docker-এর test/QA hostname উল্লেখ করে; একটি অন্য worktree-তে `127.0.0.1:55432` QA URL আছে, সেখানে connection refused | এগুলো config/reference; স্বয়ংক্রিয়ভাবে live database হিসেবে গণনা করা হয়নি; VPS প্রস্তুতির ফাইল অক্ষত |
| Supabase/SQLite/অন্য provider | project/config scan-এ Supabase বা SQLite database connection পাওয়া যায়নি | কোনো অন্য BD Economics cloud DB নিশ্চিত হয়নি |

### Preview branch data পার্থক্য

Preview snapshot-এ Production-এর চেয়ে ২টি কম course ID ছিল, ১৭-এর বদলে ১৬টি migration, এবং General Notice-এর চারটি table ছিল না। সব Preview row-এর primary-key পরিচয় Production-এও আছে; কোনো Preview-only row key পাওয়া যায়নি। তবে ২টি course-এর JSON content পুরোনো/ভিন্ন ছিল, এবং settings/session/rate-limit-এর কিছু মানও আলাদা ছিল। এই পুরোনো snapshot encrypted অবস্থায় রাখা হয়েছে; Production-এর বর্তমান data দিয়ে সেটি overwrite বা merge করা হয়নি।

## Production data ও restore যাচাই

Production থেকে read-only inventory এবং encrypted custom-format PostgreSQL backup নেওয়া হয়েছে। backup file:

- `D:\VPS-Testing\Backups\bde-neon-production-20261214-160757.pgdump.aesgcm`
- DPAPI-protected recovery key: `D:\VPS-Testing\Recovery\bde-neon-production-20261214-160757.key.dpapi`
- SHA-256: `FAD046AEF458EDC1246F33F33E25F5E77369B7C609267B9F709D3E49F1894848`

মুছে ফেলা Preview full-data branch-এর ঐতিহাসিক snapshot আলাদা encrypted file-এ রাখা হয়েছে: `D:\VPS-Testing\Backups\bde-neon-preview-branch-20261214.pgdump.aesgcm`; এর DPAPI key `D:\VPS-Testing\Recovery\bde-neon-preview-branch-20261214.key.dpapi`। Snapshot restore-এ ২৬ table/১৭০ row ও ১৬ migration পাওয়া গেছে। এটি Production নয় এবং Production-এ import করা হয়নি।

Recovery key Windows-এর বর্তমান user profile-এ DPAPI দিয়ে সুরক্ষিত। একই Windows profile/machine থেকে recover করা যাবে; অন্য machine বা profile-এ স্বয়ংক্রিয়ভাবে খুলবে না। তাই VPS বা hardware failure-এর আগে encrypted backup এবং recovery key নিরাপদ, আলাদা off-site জায়গায় কপি/রাখা owner-এর বাধ্যতামূলক কাজ। key বা database URL GitHub-এ রাখা যাবে না।

Restore একটি সাময়িক, loopback-only PostgreSQL 18.6 cluster-এ করা হয়েছে—Production PostgreSQL 18.7-এ read-only inventory করা হয়েছিল। restore-এ ৩০ table, ১৮৯ row, সব ১৭ migration; column layout, ২৩৫ constraint, ৭৯ index definition এবং ২৪ foreign key মিলে গেছে। restored foreign key-গুলোর সবগুলো validated ছিল। গুরুত্বপূর্ণ row counts:

| Table | Row |
|---|---:|
| `users` | ৪ |
| `courses` | ৬ |
| `enrollments` | ৬ |
| `payment_requests` | ৫ |
| `book_orders` | ২ |
| `quiz_attempts` | ২ |
| `assignments` | ৪ |
| `stored_assets` | ৪১ |

Prisma migration status `up to date`; `scripts/check-database.mjs`-এর temporary transactional insert/read/delete সফল এবং transaction-এর বাইরে কোনো test row রাখা হয়নি। Neon dump-এ থাকা ২৪০টি `pg_attver` platform metadata option স্থানীয় PostgreSQL 18.6-এ নেই; isolated restore-এ শুধু এই vendor-specific catalog options বাদ দেওয়া হয়েছে। application columns, values, constraints, indexes বা migration history বদলানো হয়নি।

## Object Storage, Realtime ও database-এর বাইরের জিনিস

`stored_assets`-এর ৪১টি row object reference metadata। PDF, cover, thumbnail, QR বা uploaded media-এর actual bytes `pg_dump`-এ নেই; সেগুলো configured S3-compatible Neon Object Storage-এ থাকে। Storage bucket, credentials, asset bytes বা CORS এই consolidation-এ বদলানো/মোছা হয়নি। Object Storage-কে দ্বিতীয় database হিসেবে ধরা যাবে না, তবে আলাদা asset backup/restore plan প্রয়োজন।

`@neon/realtime` এবং Production-এর `NEON_REALTIME_*` configuration-ও database branch নয়। Production functionality রক্ষায় এগুলো অক্ষত রাখা হয়েছে। ভবিষ্যতে Neon ছেড়ে self-hosted PostgreSQL-এ গেলে Realtime ও Object Storage migration আলাদাভাবে পরিকল্পনা করতে হবে।

## Backup script ও restore ব্যবহার

`scripts/secure-pg-backup.mjs` AES-256-GCM authenticated encryption ব্যবহার করে। restore tool:

1. Production host-এ restore প্রত্যাখ্যান করে; target `localhost`, `127.0.0.1` বা `::1` হতে হবে।
2. target database name-এ `test`, `qa`, বা `restore` থাকতে হবে এবং database খালি হতে হবে।
3. authenticated archive-টি সাময়িকভাবে backup volume-এ decrypt করে, `pg_restore` থেকে `psql`-এ stream করে, Neon-only `pg_attver` option বাদ দেয়।
4. normal completion/error-এ temporary plaintext archive overwrite করে সরায়। SSD wear-levelling থাকলে overwrite-কে forensic secure erase-এর নিশ্চয়তা বলা যায় না; তাই disk encryption এবং সীমিত ACL চালু রাখুন।

PowerShell-এ key ফাইলের plaintext না দেখিয়ে বর্তমান Windows user দিয়ে key load করে `BACKUP_KEY_BASE64` process environment-এ দিতে হয়। এরপর `BACKUP_PATH`, `PG_RESTORE_PATH`, `PSQL_PATH`, `PGHOST=127.0.0.1`, `PGPORT`, `PGUSER`, `PGDATABASE=bde_restore_check` সেট করে চালান:

```powershell
node scripts/secure-pg-backup.mjs verify
node scripts/secure-pg-backup.mjs restore
```

backup তৈরিতে `BACKUP_PATH`, নিরাপদভাবে memory-তে পাওয়া `DATABASE_URL`, `PG_DUMP_PATH` এবং ৩২-byte key `BACKUP_KEY_BASE64` দরকার। key terminal, log বা source file-এ লিখবেন না। restore-এর আগে নতুন empty local database তৈরি করুন; tool populated database overwrite করতে দেবে না।

## Migration, rollback ও ভবিষ্যৎ test নীতি

1. schema change আগে migration file code review করুন; test কেবল temporary local PostgreSQL-এ চালান।
2. production cutover-এর আগে maintenance/read-only mode দিয়ে writes থামান, final encrypted `pg_dump` নিন, isolated target-এ restore ও row-count/constraint/migration যাচাই করুন।
3. object bytes এবং Realtime আলাদা যাচাই না করে PostgreSQL migration-কে সম্পূর্ণ hosting migration বলবেন না।
4. সব checks পাস হলে একবারে Production connection config authoritative target-এ বদলান; পুরোনো database মুছবেন না যতক্ষণ rollback window এবং new writes reconcile করার পরিকল্পনা না থাকে।
5. cutover-এর পরে rollback করলে নতুন writes পুরোনো database-এ নেই—তাই maintenance চালু রেখে reverse copy/reconciliation না করে পুরোনো endpoint-এ ফিরে গেলে data হারাতে পারে।
6. load/test data-এর জন্য persistent cloud branch বানাবেন না। unit tests/mocks আগে; integration-এর জন্য temporary local `*_test`/`*_restore` DB ব্যবহার করে শেষে মুছে দিন।
7. Production migration বা database deletion কখনো CI, preview deployment, seed script বা normal developer command থেকে চালাবেন না।

## পরিচিত অসম্পূর্ণতা

- Windows PostgreSQL 18 service-এ database list জানার credentials পাওয়া যায়নি। Service বা তার files স্পর্শ করা হয়নি; সেখানে BD Economics test DB থাকলে তা শনাক্ত/পরিষ্কার হয়নি। Owner/admin credentials দিয়ে শুধু `pg_database`-এর নাম inventory করে, প্রতিটি DB-এর মালিকানা যাচাই করে পরে সিদ্ধান্ত নিতে হবে।
- Docker/WSL stopped থাকায় Docker volume inventory করা যায়নি। কোনো Docker volume মুছিনি।
- DPAPI recovery key একই Windows profile-এ বাঁধা; portable/off-site recovery এখনও owner-এর আলাদা নিরাপদ key-custody action চায়।
- Object Storage-এর actual object count/byte backup, Neon Realtime history, payment gateway, SMTP, Gemini, YouTube provider service-গুলো database backup দ্বারা যাচাই হয় না। কোনো production setting বা record পরিবর্তন করা হয়নি।
- Commercially BD Economics চালালে Vercel Hobby-এর non-commercial restriction আলাদাভাবে যাচাই করে compliant hosting plan বেছে নিতে হবে; এই database consolidation plan upgrade বা paid service কেনেনি।

## স্থায়ী নিয়ম

BD Economics-এর জন্য একটিই persistent, writable Production DB থাকবে। Preview/Development/QA DB branch থাকবে না। Temporary PostgreSQL integration DB কেবল isolated, named, guarded এবং test শেষে cleanup-সহ চলবে। Production connection URL-গুলো শুধু Production scope-এ থাকবে। Neon Object Storage ও Realtime database নয়; database branch cleanup-এর সময় এগুলো অক্ষত রাখতে হবে।
