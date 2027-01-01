// Small icons drawn in the game's own style (dark outline, two-tone fill), used where a system
// emoji used to sit right beside the cel-shaded dragons.

const wrap = (inner: string): string => `<svg class="kf-icon-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;

/** An ember: the game's coin. */
export const EMBER_ICON = wrap(
  '<path d="M12 1.6 C13.4 7 19 9 19 15 C19 19.2 15.9 22.4 12 22.4 C8.1 22.4 5 19.2 5 15 C5 11.6 7.4 10 8.2 7 C9.9 8.2 10.2 10 10.2 11.2 C11.6 9 12.6 5.4 12 1.6Z" fill="#ff922b" stroke="#5c1f00" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<path d="M12 12.4 C12.8 14.8 15.4 15.6 15.4 18 C15.4 19.8 13.8 21 12 21 C10.2 21 8.6 19.8 8.6 18 C8.6 16 11.2 15 12 12.4Z" fill="#ffe066"/>' +
    '<path d="M7.4 14.6 C7.4 12.8 8.4 11.8 9 10.6" stroke="#ffd0a0" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.8"/>',
);

/** A speckled egg. */
export const EGG_ICON = wrap(
  '<path d="M12 2 C16.4 2 19.6 9 19.6 14 C19.6 18.8 16.4 22 12 22 C7.6 22 4.4 18.8 4.4 14 C4.4 9 7.6 2 12 2Z" fill="#fff3d6" stroke="#5c3a12" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<path d="M5.6 16 C7 19.6 10 20.8 12 20.8 C14.6 20.8 17.4 19.4 18.6 15.4 C17 18 14.4 19 12 19 C9.4 19 7 18 5.6 16Z" fill="#e8c98a"/>' +
    '<circle cx="9" cy="10" r="1.5" fill="#ff922b"/><circle cx="14.6" cy="13.4" r="1.8" fill="#ff922b"/><circle cx="10.4" cy="15.6" r="1.1" fill="#ffb35c"/>' +
    '<path d="M8.6 6.4 C9.4 4.8 10.6 3.8 11.8 3.6" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
);

/** A little dragon head, facing right. */
export const DRAGON_ICON = wrap(
  '<path d="M6.4 8.6 L3 3.4 L9.6 6.4Z M11 6 L10.6 1.6 L14.6 5.6Z" fill="#ffd8a8" stroke="#3a1d05" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M4 13 C3.6 8.4 8 5.4 13 6 C16.4 6.4 19.4 8.4 21.6 10.4 C23 11.8 22.8 14 21.4 15 C19.6 16.4 16.4 16.8 13.6 17.4 C11 18 9.6 20.8 6.8 20.4 C5 20 4.2 16.6 4 13Z" fill="#ff6b3d" stroke="#3a1d05" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<path d="M5.2 15.4 C8.6 16 14.6 15.2 21.6 13.4 C20.8 15.6 17 16.4 13.6 17.2 C11 17.8 9.6 20.2 7 19.8 C5.8 19.4 5.4 17.4 5.2 15.4Z" fill="#c9401c"/>' +
    '<ellipse cx="12.6" cy="10.6" rx="2.2" ry="2.5" fill="#fffdf6" stroke="#3a1d05" stroke-width="1"/><ellipse cx="13.2" cy="10.9" rx="0.9" ry="1.5" fill="#120c22"/>' +
    '<circle cx="20" cy="11.6" r="0.7" fill="#3a1d05"/>',
);

/** An open book: the Codex. */
export const BOOK_ICON = wrap(
  '<path d="M12 6.4 C9.6 4.6 6 4.2 2.6 5 L2.6 18.6 C6 17.8 9.6 18.2 12 20 C14.4 18.2 18 17.8 21.4 18.6 L21.4 5 C18 4.2 14.4 4.6 12 6.4Z" fill="#fff3d6" stroke="#3a1d05" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<path d="M12 6.4 L12 20" stroke="#3a1d05" stroke-width="1.5"/>' +
    '<path d="M2.6 16 C6 15.2 9.6 15.6 12 17.4 C14.4 15.6 18 15.2 21.4 16 L21.4 18.6 C18 17.8 14.4 18.2 12 20 C9.6 18.2 6 17.8 2.6 18.6Z" fill="#e8c98a"/>' +
    '<path d="M5.2 8.6 C6.8 8.4 8.4 8.6 9.8 9.2 M5.2 11.6 C6.8 11.4 8.4 11.6 9.8 12.2 M14.2 9.2 C15.6 8.6 17.2 8.4 18.8 8.6 M14.2 12.2 C15.6 11.6 17.2 11.4 18.8 11.6" stroke="#ff922b" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
);

/** A chalk slate with a plus and a times: Math. */
export const MATH_ICON = wrap(
  '<rect x="2.4" y="3.6" width="19.2" height="16.8" rx="3" fill="#c98a4b" stroke="#3a1d05" stroke-width="1.7"/>' +
    '<rect x="5" y="6.2" width="14" height="11.6" rx="1.6" fill="#2b7a62"/>' +
    '<path d="M8.6 9 L8.6 14 M6.1 11.5 L11.1 11.5 M13.8 9.6 L17.4 13.4 M17.4 9.6 L13.8 13.4" stroke="#fff9db" stroke-width="1.7" stroke-linecap="round"/>',
);

/** A rune stone with a glowing letter: Spelling. */
export const SPELL_ICON = wrap(
  '<path d="M6 3.4 C9.4 1.8 15 1.8 18.4 3.6 C21 5 21.4 9 21 13 C20.6 17.6 18.6 21.4 12.2 21.6 C6 21.8 3.4 18.4 3 13.4 C2.6 8.8 3.4 4.6 6 3.4Z" fill="#8f86b8" stroke="#2a2045" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<path d="M4.4 15.6 C6 19.4 9 20.4 12.2 20.4 C16.4 20.4 18.8 18.6 19.8 15 C17.6 17.8 15.2 18.6 12 18.6 C8.8 18.6 6.4 17.6 4.4 15.6Z" fill="#6b6294"/>' +
    '<path d="M8.4 16 L12 6.4 L15.6 16 M9.8 12.6 L14.2 12.6" stroke="#ffe066" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
);

/** A cracked-open egg with a little dragon peeking out: Hatch. */
export const HATCH_ICON = wrap(
  '<path d="M7.6 9.6 C6.6 5.6 9 2.6 12.4 2.8 C15.8 3 17.6 6 16.4 9.4Z" fill="#ff6b3d" stroke="#3a1d05" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<ellipse cx="10.6" cy="6.4" rx="1.3" ry="1.5" fill="#fffdf6"/><ellipse cx="14.2" cy="6.4" rx="1.3" ry="1.5" fill="#fffdf6"/><circle cx="10.9" cy="6.7" r="0.7" fill="#120c22"/><circle cx="14.5" cy="6.7" r="0.7" fill="#120c22"/>' +
    '<path d="M4.4 12 L7 9.4 L9.4 11.6 L12 9 L14.6 11.6 L17 9.4 L19.6 12 C19.8 18.4 16.4 22 12 22 C7.6 22 4.2 18.4 4.4 12Z" fill="#fff3d6" stroke="#5c3a12" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<circle cx="9" cy="16" r="1.4" fill="#ff922b"/><circle cx="14.8" cy="17.6" r="1.6" fill="#ff922b"/>',
);

/** A little house: Home. */
export const HOME_ICON = wrap(
  '<path d="M5 11 L5 20.4 L19 20.4 L19 11" fill="#fff3d6" stroke="#3a1d05" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<path d="M2.4 12.2 L12 3.4 L21.6 12.2" fill="#ff6b3d" stroke="#3a1d05" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<rect x="10" y="14" width="4" height="6.4" rx="1" fill="#c98a4b" stroke="#3a1d05" stroke-width="1.2"/>',
);

/** A pencil: My test (the kid's own words). */
export const PENCIL_ICON = wrap(
  '<path d="M4.2 19.8 L5.4 14.6 L15.8 4.2 C16.8 3.2 18.4 3.2 19.4 4.2 L19.8 4.6 C20.8 5.6 20.8 7.2 19.8 8.2 L9.4 18.6Z" fill="#ffd43b" stroke="#3a1d05" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M15.8 4.2 L19.8 8.2 L18.2 9.8 L14.2 5.8Z" fill="#ff8787" stroke="#3a1d05" stroke-width="1.3" stroke-linejoin="round"/>' +
    '<path d="M5.4 14.6 L9.4 18.6 L4.2 19.8Z" fill="#ffe8cc" stroke="#3a1d05" stroke-width="1.3" stroke-linejoin="round"/><path d="M4.6 18.2 L4.2 19.8 L5.8 19.4Z" fill="#3a1d05"/>',
);

/** A rolled scroll: tricky words. */
export const SCROLL_ICON = wrap(
  '<path d="M6 4 L17.4 4 C19 4 19.6 5.2 19.6 6.4 L19.6 17.6 C19.6 19 18.6 20 17.2 20 L6.6 20 C5 20 4.4 18.8 4.4 17.6 L4.4 6.2" fill="#fff3d6" stroke="#3a1d05" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M4.4 6.2 C4.4 4.8 5.2 4 6.2 4 C7.4 4 8 4.8 8 6 L8 7.6 L4.4 7.6Z" fill="#e8c98a" stroke="#3a1d05" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M10.4 9.6 L16.6 9.6 M10.4 12.6 L16.6 12.6 M10.4 15.6 L14.6 15.6" stroke="#ff922b" stroke-width="1.5" stroke-linecap="round"/>',
);

// Word challenge topics, one small drawing each (they used to be system emoji).
const FOX = wrap(
  '<path d="M3.4 3 L9 8.4 L15 8.4 L20.6 3 L20 12.4 C19.4 17.4 15.8 20.8 12 21.2 C8.2 20.8 4.6 17.4 4 12.4Z" fill="#ff922b" stroke="#3a1d05" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M4.4 13 C6 16 8.6 17 12 21.2 C15.4 17 18 16 19.6 13 C17 14.6 14.6 14.6 12 16.4 C9.4 14.6 7 14.6 4.4 13Z" fill="#fff3d6"/>' +
    '<circle cx="9" cy="11.6" r="1.2" fill="#120c22"/><circle cx="15" cy="11.6" r="1.2" fill="#120c22"/><circle cx="12" cy="17.6" r="1.3" fill="#120c22"/>',
);
const PLANET = wrap(
  '<circle cx="12" cy="12" r="6.6" fill="#b197fc" stroke="#2a2045" stroke-width="1.6"/>' +
    '<path d="M7 10.4 C9.4 11.2 13 11 17 9.6" stroke="#845ef7" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
    '<path d="M5.4 14.4 C2 16.4 1.6 18.2 3.4 18.6 C6 19.2 12.6 16.8 17.6 13.6 C21.6 11 22.8 8.8 21 8.2 C20.2 7.9 19 8.1 18.4 8.4" stroke="#ffd43b" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
);
const FISH = wrap(
  '<path d="M3 12 C6 6.4 13 5.4 17.4 10 L21.4 6.8 L20.6 12 L21.4 17.2 L17.4 14 C13 18.6 6 17.6 3 12Z" fill="#4dabf7" stroke="#0b2a4a" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M9.6 7.6 C11 9.8 11 14.2 9.6 16.4" stroke="#a5d8ff" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
    '<circle cx="6.8" cy="11" r="1.2" fill="#0b2a4a"/>',
);
const CLOUD = wrap(
  '<circle cx="15.6" cy="8" r="4.4" fill="#ffd43b" stroke="#7a4a00" stroke-width="1.5"/>' +
    '<path d="M6.4 20 C3.6 20 2.4 18 2.6 16.2 C2.8 14.2 4.6 13 6.6 13.2 C7.2 10.6 9.4 9.2 11.8 9.6 C14.2 10 15.6 12 15.6 13.8 C18 13.6 20.2 15 20.2 17.2 C20.2 19 18.8 20 17 20Z" fill="#f1f3f5" stroke="#343a40" stroke-width="1.6" stroke-linejoin="round"/>',
);
const FLOWER = wrap(
  '<path d="M12 14 L12 22" stroke="#2f9e44" stroke-width="2" stroke-linecap="round"/><path d="M12 19 C9.6 17 7.6 17.4 6.6 18.6 C8.6 19.8 10.4 19.8 12 19Z" fill="#51cf66" stroke="#1b5e20" stroke-width="1"/>' +
    '<g fill="#ffd43b" stroke="#7a4a00" stroke-width="1.2"><ellipse cx="12" cy="4.6" rx="2.2" ry="3"/><ellipse cx="12" cy="13.4" rx="2.2" ry="3"/><ellipse cx="7.6" cy="9" rx="3" ry="2.2"/><ellipse cx="16.4" cy="9" rx="3" ry="2.2"/></g>' +
    '<circle cx="12" cy="9" r="3" fill="#8a4b1c" stroke="#3a1d05" stroke-width="1.3"/>',
);
export const PACK_ICONS: Record<string, string> = { animals: FOX, space: PLANET, ocean: FISH, weather: CLOUD, garden: FLOWER, dragons: DRAGON_ICON };
