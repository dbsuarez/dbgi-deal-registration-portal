# Handoff

Read this first in a new session, then do the task you were given. Keep it to one page. Update it at the end of every
finished task (state, next steps, pitfalls). Use roles, never people's names.

Last updated: 2026-12-04

## Current state

- Code: GitHub `main` is current and the server runs it (deployed 2026-12-01, migration 0048). The former fixed
  rule values are now Portal settings with the same defaults. Rollback copy: image `dbgi-portal-web:previous` and
  `backups/predeploy-2026-12-01/` (removed by the backup job after 14 days).
- Live at **https://deals.dbgi.ph** (also `http://187.127.124.78:8081`), Hostinger KVM4 VPS, folder `/opt/dbgi-portal`,
  compose file `docker-compose.test-server.yml`. This server is the permanent home.
- Slow admin (2026-12-02): the route from the office PC to the server is slow (about 4 KB/s), not Django (pages build
  in under 1 s). nginx now gzips `/admin/` pages and caches `/admin/jsi18n/` for a day (commits 1eb458b, 2016d2f,
  95994ed, deployed; only `nginx.conf` changed). Server CPU steal was 20 to 38%; ask Hostinger if it persists.
- Loading screens (2026-12-02, commit dc2e08c, deployed): pages show skeleton placeholders instead of spinners
  (`frontend/src/components/LoadingSkeletons.tsx`: TableSkeleton, PageSkeleton, DetailSkeleton). Use them for new pages.
- Notifications (2026-12-03, commit f161e70, deployed): the top-bar bell shows the unread count, checks every minute and
  on focus, pops a message when the count rises, and puts the count in the tab title
  (`frontend/src/components/NotificationBell.tsx`). Notifications, Help and Log out are icon buttons with tooltips.
- Needs-action marker (2026-12-03, renewal part deployed in 838f491): on a deal, a DBGI admin sees a red dot, a label and
  a highlighted row (auto-scrolled to the first) for a pending price renewal, a pending price (the owner also for a price
  sent up), a pending outcome report, a repeat order to decide, and certificates to issue
  (`components/NeedsAttention.tsx`). The price, report, repeat-order and certificate marks are built and tested but not
  committed or deployed yet.
- Account menu (2026-12-03): the top bar has a bell and an initials avatar; Help, Administration and Log out live in
  the avatar menu (`components/AccountMenu.tsx`). Roles: superadmin = Django superuser, owner = `is_owner`, normal
  admin = neither. Owner approvals (icon and `/review/owner-approvals`) is for the owner and superadmins only; Rankings
  is an icon too. Server accounts: `admin-preview` (DBGI Admin) is the one superadmin; `carlos.fule` is the owner (not a
  superadmin, by choice); `dbgi-practice` is for testing only (hide or delete at go-live); `owner-practice` is a test owner,
  switched off and back on 2026-12-03 (it reviewed two practice prices, so it cannot be deleted; hide it at go-live). Permanent normal admins `kyla.aquino` and `melvin.espino` created 2026-12-03 (staff, DBGI admin role, same 136
  permissions as `dbgi-practice`; they use the usual test password while the debug login is on; set real passwords at go-live). Patched into the server snapshot 2026-12-04 (a copy of the old data is `data.before-admins.json` beside it), so a restore keeps them. Practice sheets sign in as Owner Practice.
- Deal list (2026-12-03): DBGI admins get `pages/AdminDealsPage.tsx`: every project is a block
  (`components/DealProjectBlock.tsx`) with its own fixed-layout table of deals (so columns line up), a header with the
  end-user, deal count, bid total, project status, "Won by" and "N need action", a fold arrow, and unlinked deals in a
  last block. The server pages by project (`group_by_project=true` on `/registrations`, `_grouped_registration_page`),
  never splitting a project. Needs action icons plus a legend (`components/needsActionReasons.ts`; rules in
  `_attention_rules` in `registrations/api.py`: Review registration first; a deal whose project another company won only ever shows "Close this deal", the winning company's deals keep price, renewal and repeat order; the owner's queue (`owner_price_queue` in `registrations/owner.py`) lists a losing company's waiting price under "No decision needed" with a note and leaves it out of the count; the deal page shows one "Cancel deal" prompt via `lost_to_winner`), a "Needs action (N)" filter, and
  the shared `BlockViewToolbar` (Expand all, Collapse all, Density with icons, Text size, Export CSV; saved per person).
  Companies keep the data-grid table (`PartnerDealsPage` in `RegistrationListPage.tsx`).
- Rankings (2026-12-03): each project is its own block (`components/RankingBlock.tsx`, fixed layout): leader or "Your
  rank: N of M", Merge, and a fold-away table. Same toolbar, saved under `dbgi-rankings-grid:<username>`.
- Deal numbers (DBGI-000027 and so on) are the database ids. Restoring a snapshot now restarts the counters
  (`TRUNCATE ... RESTART IDENTITY` in `restore_snapshot`), so restoring "Before practice" (no deals) makes the next
  deal DBGI-000001. Before this fix the counter kept its old value. Also restart counters when cleaning data at go-live.
- Wording (2026-12-03): the DBGI review action is "Return for changes" everywhere (matches the status "Returned for
  changes"), including the Activity entry (migration 0049 renames existing entries and `upgrade_records` handles old
  snapshots). Rebuilt with the new wording: both practice sheets, the 2026-11 guide (Word and deck, built by
  `build_guide2.py`) and the presenter notes Word files. Their screenshots of the decision form still show the old radio
  label until recaptured. The older October guide folder (`Portal User Guide`) and the presenter "(before rebuild)"
  backup keep the old wording on purpose.
- Returned or rejected deals (2026-12-03): the company's "What happens next?" box now shows DBGI's own words (the
  latest Request changes or Reject entry) with an Edit registration button, so nobody has to hunt for them under Activity.
- Clear edits (2026-12-04): Activity change rows are specific (`registrations/audit.py`: one row per changed field of a
  product, competitor item or attachment, e.g. "Requested product M1820W: Quantity: 5 to 10", unchanged fields are not
  listed; the version line is left out). Old values are crossed out and new ones highlighted (`components/ChangeDisplay.tsx`).
  A deal back for review shows a "Why this needs another review" box to DBGI admins (who, when, what changed, and
  what DBGI asked for after a return), the list has its own "Review after edit" reason, the email to DBGI names what
  changed, and Company edit, Administrative correction and Admin update entries name the changed fields.
- Match score (2026-12-04): it compares a deal with the existing projects (end-user name up to 45, address up to 30, a
  shared product 25) and the best project is named next to it. When several projects tie, none is named, so the
  reasons are listed with the tied project names (`matching.py`); press Refresh suggestion to regenerate an old one. Each tied project is named with its status. A deal under re-review
  shows "Currently linked to". Practice case 2 tells the tester that the main sheet's project is already Won and to ignore it.
- Practice Guide (2026-12-04): `docs/guides/Portal User Guide 2026-11/Practice Guide - Three Parts.docx` (7 pages, 49
  steps, built by `docs/guides/_source/build_practice_guide.py`) joins the two sheets in a new file, in three parts: 1
  Register and price, 2 Before the win (cases 1 to 9 and the projector case), 3 The win and after. The project is won
  only in Part 3. The old "Practice Sheet" and "More Cases" are unchanged. The new order has not been walked through
  on the portal yet; do a dry run before printing. A tie in the match suggestion now lists each project on its own line
  with its status (`components/MatchFactor.tsx`).
- Debug login page groups accounts as Company users, practice pairs, DBGI Super administrators (superusers and owners,
  even without the superuser flag) and DBGI administrators. `DBGI Practice` and `Owner Practice` show "(Use this for
  testing)" (`DEBUG_ACCOUNT_HINTS` in `devtools/views.py`).
- Still **test mode** (`DJANGO_DEBUG=true`: one-click login list, practice data) while employees test.
- Real email is on (SMTP, sent as support@dbgi.ph). Practice sends real emails to accounts with real addresses.
- Backups: daily 05:30 Manila to `/opt/dbgi-portal/backups` (14 days) and, encrypted, to the backup Google Drive
  (30 days). See `docs/TECHNICAL_INFRASTRUCTURE_PROPOSAL_2026-10-21.md`.
- Nine practice pairs (pair 9, added 2026-12-17 for a third normal admin: `reimar.fortuna` admin account, `rf_test` + `rf_partner` (Butuan), snapshot patched, original kept as `data.before-rf.json`; pairs 1 to 8: pair 6: Dante's IT Avenue account and `partner.test` of Test Partner Co, end-user Baguio; pairs 7 and 8, added 2026-12-11 for the two normal admins' own test cases: `ka_test` + `ka_partner` (Tarlac), `me_test` + `me_partner` (Ormoc), test password, `@example.com` emails; the snapshot was patched, original kept as `data.before-kame.json`).
  Two snapshots named **"Before practice"** on the server: restore the newest (2026-12-01 15:10, patched to have all
  nine pairs) before each practice session.
- Practice sheets refreshed 2026-12-03: new within-limit discount step (9500), unlisted-product cases 5 and 6 now meet
  the 1,000,000 minimum, and the email note is corrected. Reprint both sheets.
- Employee practice (2026-12-04, deployed, commit 0bdebed, migration 0050): the three-part guide was walked through
  and is final (55 steps, 8 pages; reprint). New: the "Add product to catalog" needs-action mark, red dot on the product
  row and an email to DBGI admins when a deal has a product not in the catalog (`notify_dbgi_unlisted_product`); the
  cancel reason "The company was disqualified"; "Issue certificates" shows only while that company still holds the win
  (a Won project set back to Active clears it); a failed review action shows inside the review box, not as a whole page;
  the owner's decision note says it appears in Activity. Guide step 3.6 covers a disqualified winner. The server
  data still holds the finished practice run: restore "Before practice" before the next session.
- Sent emails (2026-12-11): DBGI admins open avatar menu, Sent emails (`pages/SentEmailsPage.tsx`, `GET /review/sent-emails`) to read every email the portal prepared, including those to made-up addresses (@example.com), shown as "Shown here only". Only emails that were prepared appear (event type switched on; a company deal emails only its submitter). `ka_test` and `me_test` use the two admins' real addresses.
- Tests: backend 196 (4 skipped), Playwright 39 (not rerun 2026-12-04), Vitest 20. Ruff, tsc, lint clean.

## Next

1. Employee practice sessions with the reprinted guide, then fix what confuses people. Recapture the decision-form
   screenshots (they still show the old radio label).
2. Go-live when testing ends: debug off, remove `DJANGO_ALLOW_HTTP_COOKIES`, new secret key and passwords, clean data,
   decide on a separate practice copy. The server is shared and its root user can read everything; DBGI must accept
   that before real data goes in.
3. Get DBGI's answers on `docs/guides/Decision Questions/Portal Settings to Confirm.docx` (one page; built by
   `build_settings_sheet.py`), then set changed values in Django Admin, Portal settings.

## How to work here

- Rules: `AGENTS.md`, then the standards files it lists. No en or em dashes anywhere. Dates `YYYY-MM-DD`.
- Run locally: `run-backend.cmd` and `run-frontend.cmd`, each in its own terminal. Do not run `start-backend.ps1`
  (real SMTP).
- Commit and deploy only when the user asks. Commit on a branch, fast-forward `main`, push, delete the branch.
- Deploy: build `frontend` locally, upload `registrations config templates devtools deploy frontend/dist
  frontend/nginx.conf`, `docker build -t dbgi-portal-web .`, `docker compose -f docker-compose.test-server.yml up -d`,
  `migrate`, then **restart nginx** (after replacing `frontend/dist` the site returns 403 until nginx restarts).

## Pitfalls

- The server's `.dockerignore` does not exclude `backups`, `logs`, or `test-accounts.txt`, so `docker build` copies
  them into the web image. Fix before real data goes in.
- Vitest: run from `D:\` (uppercase) in PowerShell. A lowercase `d:` working folder breaks it.
- The server also runs another person's services (Pterodactyl, game servers, Traefik). Touch only `/opt/dbgi-portal`
  and the portal's containers. Never edit Traefik's config.
- If the HTTPS certificate fails, stop the portal's nginx for about 12 seconds and start it again; Traefik retries.
- Server clock is UTC; the portal uses Asia/Manila.
- Never commit colleagues' names, filled forms, passwords, or keys.
