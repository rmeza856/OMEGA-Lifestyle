let GID = 0;
// The Ambi mark: three lanes of a running track, one per goal (food, lift, run).
export function appIcon(size = 56) {
  const id = 'aig' + (GID++);
  return `<svg class="app-icon" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E222A"/><stop offset="1" stop-color="#0C0E12"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#${id})"/><rect x=".5" y=".5" width="63" height="63" rx="14.5" fill="none" stroke="#fff" stroke-opacity=".1"/><rect x="9" y="16" width="46" height="32" rx="16" fill="none" stroke="#E76624" stroke-width="3.4"/><rect x="15" y="22" width="34" height="20" rx="10" fill="none" stroke="#9887EF" stroke-width="3.4"/><rect x="21" y="28" width="22" height="8" rx="4" fill="none" stroke="#00A888" stroke-width="3.4"/></svg>`;
}
export const laneArt = () => `<svg class="auth-art" viewBox="0 0 390 470" aria-hidden="true"><g fill="none" stroke-width="10"><rect x="9" y="112" width="372" height="262" rx="131" style="stroke:var(--food)" stroke-opacity=".2"/><rect x="27" y="130" width="336" height="226" rx="113" style="stroke:var(--gym)" stroke-opacity=".2"/><rect x="45" y="148" width="300" height="190" rx="95" style="stroke:var(--run)" stroke-opacity=".2"/></g></svg>`;
