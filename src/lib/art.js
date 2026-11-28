let GID = 0;
// The OMEGA mark ("Rounded Segments"): an omega made of three thick rounded strokes with gaps,
// orange arc on top, blue left leg, green right leg. The logo keeps its own colors (not the app's).
export const LOGO = { orange: '#F97316', blue: '#3B82F6', green: '#22C55E', tile: '#161B22' };

// The mark itself, drawn on a 64 × 64 grid. Each leg is clipped at the center line so the two
// legs meet in a clean point, like the brand artwork in brand/omega-mark-rounded.png.
export function omegaMark(id, c = LOGO) {
  return `<defs><clipPath id="${id}l"><rect width="32" height="48.35"/></clipPath><clipPath id="${id}r"><rect x="32" width="32" height="48.35"/></clipPath></defs><g fill="none" stroke-width="3.9" stroke-linecap="round"><path d="M19.2 24.5A14.33 14.33 0 0 1 44.8 24.5" stroke="${c.orange}"/><g clip-path="url(#${id}l)" stroke="${c.blue}"><path d="M17.6 30.2C17.6 37 20.5 41 25 44.4L33 51"/><path d="M15.2 46.45H26.5"/></g><g clip-path="url(#${id}r)" stroke="${c.green}"><path d="M46.4 30.2C46.4 37 43.5 41 39 44.4L31 51"/><path d="M48.8 46.45H37.5"/></g></g>`;
}

export function appIcon(size = 56) {
  const id = 'om' + (GID++);
  return `<svg class="app-icon" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B2029"/><stop offset="1" stop-color="#11151B"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#${id}g)"/><rect x=".5" y=".5" width="63" height="63" rx="13.5" fill="none" stroke="#fff" stroke-opacity=".08"/>${omegaMark(id)}</svg>`;
}

// Login background: the same three segments drawn very large and faint, fanning out behind the
// logo like a stadium seen from above. Each one fades out toward the bottom of the screen.
export function omegaArt() {
  const id = 'oa' + (GID++);
  return `<svg class="auth-art" viewBox="0 0 390 470" aria-hidden="true"><defs><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${id}m"><rect width="390" height="470" fill="url(#${id}f)"/></mask></defs><g mask="url(#${id}m)" fill="none" stroke-linecap="round" stroke-width="22"><path d="M53 166A158 158 0 0 1 337 166" stroke="${LOGO.orange}" stroke-opacity=".2"/><path d="M36 214C36 300 70 352 146 402" stroke="${LOGO.blue}" stroke-opacity=".17"/><path d="M354 214C354 300 320 352 244 402" stroke="${LOGO.green}" stroke-opacity=".17"/><path d="M95 166A110 110 0 0 1 295 166" stroke="${LOGO.orange}" stroke-opacity=".09" stroke-width="12"/></g></svg>`;
}
