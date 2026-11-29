# 02 · Password reset

**What it adds:** "Forgot password?" under the password box on the login screen. It emails a reset link
(live mode); opening the link on the phone signs the person in and shows "Set a new password". Settings ›
Account gets "Change password". In demo mode the sheets work but no email is sent (it says so).

New file `src/ui/password.js` (sheets `forgotPw`, `newPw`), `src/css/password.css`; backend `resetPassword()`,
`setPassword()` and `recovering` (demo and live); `main.js` opens "Set a new password" after a reset link
(Supabase fires `PASSWORD_RECOVERY`; the URL hash has `type=recovery`).

## Your steps (Supabase dashboard)
1. **Authentication › URL Configuration:** Site URL `https://rmeza856.github.io/OMEGA-Lifestyle/`, and add the
   same address under Redirect URLs.
2. **Emails to real users:** Supabase's built-in email only reaches your own team's addresses and sends a few an
   hour. For real users, set up custom SMTP: **Authentication › Emails › SMTP Settings** with a sender such as
   Resend, Postmark or Amazon SES (Resend's free plan: 3,000 emails a month; it needs a domain you own, about
   $10–15 a year). Then you can also turn **Confirm email** back on.
3. Optional: edit the "Reset password" email template's wording under **Authentication › Emails**.

## Apply
`git apply --3way ready/02-password-reset/password-reset.patch`. Adds 2 smoke steps (forgot password in demo,
change password in Settings). Test the real email once live: request a reset, open the link on the phone.

## After
CLAUDE.md: remove "Password reset ('Forgot password?') isn't built" from the launch checklist.
