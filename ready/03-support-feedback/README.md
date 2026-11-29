# 03 · Support and wrong-estimate reports

**What it adds:** a "Wrong estimate? Tell us" link under every meal and label result. It asks what's wrong
(Wrong food, Portion off, Numbers off, Something else) plus an optional note, then returns to the result. It sends
the AI's answer (name, items, numbers), **not the photo**. Settings gets **Help › Contact support** (a message box,
plus your email shown so people can write directly).

Reports go to a new Supabase table, `feedback`, which you read in **Table Editor › feedback** (tick `handled`
when done). People can send reports but can't read any, including their own. In demo mode the last 20 are kept on
the phone (`omega.demo.feedback`).

Files: `supabase/migrations/0005_feedback.sql` (tested on Postgres 16 with all earlier migrations: own insert
works, reading and inserting for someone else are refused), `src/ui/feedback.js`, `src/css/feedback.css`,
`backend.js` `sendFeedback()`, hooks in `food.js` (above both result buttons) and `settings.js` (Help above Your data).

## Your steps
1. Supabase **SQL Editor**: run `supabase/migrations/0005_feedback.sql`.
2. Put your support email in `src/ui/feedback.js` (`SUPPORT_EMAIL`), the same one as the legal pages.

## Apply
`git apply --3way ready/03-support-feedback/support-feedback.patch`. Adds 3 smoke steps.

## After
CLAUDE.md: remove "Support email, and a way to report a bad AI estimate" from the launch checklist; mention the
`feedback` table and migration 0005 in the backend notes.
