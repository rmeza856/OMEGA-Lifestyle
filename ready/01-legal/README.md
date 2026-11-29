# 01 · Legal pages

**What it adds (plain words):** four pages anyone can open at `…/OMEGA-Lifestyle/legal/`: Privacy Policy, Terms of
Use, Consumer Health Data Notice and Cookies and storage. Settings gets a Legal section linking to them, the
login screen gets small "Privacy · Terms" links, sign-up gets a required "I agree" box (the time and version are
saved in settings as `consent`), and AI estimates say "An estimate, not medical advice."

These are carefully written drafts based on what the app really does (checked against the code), not a lawyer's
review. Have a lawyer look before launch, especially once you charge money. Read them in `files/public/legal/`.

**Why each one:**
- **Privacy Policy:** required by Apple, Google, Stripe and the law almost everywhere once you collect emails.
- **Terms of Use:** sets the rules, the health disclaimer, auto-renewal and cancellation terms, and limits your liability.
- **Consumer Health Data Notice:** food and exercise logs can be "consumer health data" under Washington's
  My Health My Data Act (and Nevada's similar law), which requires a separate notice and consent. Covering it now is easier than later.
- **Cookies and storage:** OMEGA uses no cookies, so no cookie banner is needed. The page says so and explains
  what is saved on the phone. If ads or analytics are added later, a consent banner may become necessary.

## Fill in before publishing
Replace in `public/legal/*.html` and `src/ui/auth.js` (`grep -rn "{{" public src`):
- `{{BUSINESS}}`: your full name, or your LLC's name if you form one
- `{{EMAIL}}`: a support email (a separate address like omega.support@… is better than your personal one)
- `{{STATE}}`: your US state (governing law)
- `{{DATE}}`: the date the pages take effect, e.g. December 1, 2026 (also the consent version)

If package 05 (fonts) is applied, delete the Google Fonts row in `privacy.html` and the Google Fonts sentence in
`cookies.html`. If 06 (payments) isn't live yet, the Stripe mentions can stay; they describe what happens when you subscribe.

## Apply
`git apply --3way ready/01-legal/legal.patch`. Adds 3 smoke steps (sign-up needs the box, Settings links, the page is served).

By hand, if needed: copy `files/public/legal/` to `public/legal/`; `src/css/legal.css` (in the patch);
`settings.js`: `LEGAL` list + Legal group above Account; `auth.js`: `LEGAL_VERSION`, `legalLink()`, the consent
checkbox above the submit button (sign-up only), the check in `auth-submit`, saving `consent` in `ob-done`, and
`.auth-legal` links above `.auth-foot`; `food.js`: "An estimate, not medical advice." in the meal `nf-foot`.

## After
- Link `https://rmeza856.github.io/OMEGA-Lifestyle/legal/privacy.html` in Stripe (06) and later the App Store.
- CLAUDE.md: remove "Privacy policy and terms pages, and a 'not medical advice' note" from the launch checklist.
