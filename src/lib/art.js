let GID = 0;
// The AVRIX mark: a bold letter A with a barbell as its crossbar, glowing purple (brand/avrix-icon.png and
// brand/avrix-banner.png). The logo keeps its own colors (not the app's food and sport colors).
export const LOGO = { purple: '#A46CFF', glow: '#8F5BFF', light: '#F4EEFF', tile: '#0E0C13', tileHi: '#1D1530' };

// Traced from brand/avrix-icon.png on a 64 × 64 grid. The A's legs are cut around the bar.
const A_PATH = 'M30.3 9.8H33.7L48.4 51.9H40.9L32 26.5L23.1 51.9H15.6Z';
const BARBELL = '<rect x="8.3" y="36.4" width="47.4" height="2.9" rx="1.45"/><rect x="10.1" y="34.1" width="2.3" height="7.5" rx=".7"/><rect x="13.25" y="32" width="3.5" height="11.8" rx=".8"/><rect x="47.25" y="32" width="3.5" height="11.8" rx=".8"/><rect x="51.6" y="34.1" width="2.3" height="7.5" rx=".7"/>';

// The mark itself with its glow. glow = 0 draws it flat (for faint background art).
export function avrixMark(id, fill = LOGO.light, glow = 1.5) {
  const filter = glow ? `<filter id="${id}f" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${glow}" result="b"/><feFlood flood-color="${LOGO.glow}"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` : '';
  return `<defs><mask id="${id}c" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/><rect y="35" width="64" height="5.7" fill="#000"/></mask>${filter}</defs><g fill="${fill}"${glow ? ` filter="url(#${id}f)"` : ''}><path d="${A_PATH}" mask="url(#${id}c)" stroke="${fill}" stroke-width=".9" stroke-linejoin="round"/>${BARBELL}</g>`;
}

// The app icon tile: near-black with a faint purple light behind the glowing A.
export function avrixTile(id) {
  return `<defs><radialGradient id="${id}t" cx=".5" cy=".52" r=".62"><stop offset="0" stop-color="${LOGO.tileHi}"/><stop offset="1" stop-color="${LOGO.tile}"/></radialGradient></defs>`;
}

export function appIcon(size = 56) {
  const id = 'av' + (GID++);
  return `<svg class="app-icon" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${avrixTile(id)}<rect width="64" height="64" rx="14" fill="url(#${id}t)"/><rect x=".5" y=".5" width="63" height="63" rx="13.5" fill="none" stroke="#fff" stroke-opacity=".08"/>${avrixMark(id)}</svg>`;
}

// The name as in the banner: the purple glowing A, then VRIX in the display font.
export function wordmark() {
  const id = 'wm' + (GID++);
  return `<span class="wordmark"><svg class="wm-a" viewBox="8 9.3 48 43.1" aria-hidden="true">${avrixMark(id, LOGO.purple, 1.2)}</svg><span class="wm-t" aria-hidden="true">VRIX</span></span>`;
}

// Login background: a soft purple light behind the name, and the mark drawn very large and faint at the
// right edge, cropped like the banner. It fades out toward the bottom of the screen.
export function avrixArt() {
  const id = 'aa' + (GID++);
  return `<svg class="auth-art" viewBox="0 0 390 470" aria-hidden="true"><defs><radialGradient id="${id}l" cx=".5" cy=".42" r=".55"><stop offset="0" stop-color="${LOGO.glow}" stop-opacity=".22"/><stop offset="1" stop-color="${LOGO.glow}" stop-opacity="0"/></radialGradient><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="390" height="470"><rect width="390" height="470" fill="url(#${id}f)"/></mask></defs><ellipse cx="195" cy="196" rx="230" ry="150" fill="url(#${id}l)"/><g mask="url(#${id}m)" opacity=".06"><svg x="232" y="-6" width="320" height="320" viewBox="0 0 64 64" class="aa-mark">${avrixMark(id, 'currentColor', 0)}</svg></g></svg>`;
}
