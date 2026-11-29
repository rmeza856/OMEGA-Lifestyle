# 05 · Fonts inside the app

**What it adds:** Inter and Archivo now ship inside the app (npm `@fontsource-variable/inter` and
`@fontsource-variable/archivo`, same variable ranges as before) instead of loading from Google Fonts. Google no
longer receives each user's IP address (Google Fonts has led to privacy complaints in Europe), the fonts work
offline from the first launch, and there's one less outside service to list in the privacy policy. Only the
Latin font files are stored for offline use; others load only if needed.

Changes: `index.html` (Google Fonts links removed), `src/main.js` (two font imports), `src/styles.css` (font names
`"Inter Variable"`, `"Archivo Variable"` first), `vite.config.js` (Google Fonts caching removed, non-Latin font
files left out of the offline cache), `package.json`. Checked: both fonts load and the page makes no requests
to other hosts.

## Apply
```bash
git apply --3way ready/05-self-host-fonts/self-host-fonts.patch
npm install        # adds the two font packages and updates package-lock.json
```
No new smoke steps. If 01 (legal) is applied, remove the Google Fonts row in `public/legal/privacy.html` and the
Google Fonts sentence in `public/legal/cookies.html`.
