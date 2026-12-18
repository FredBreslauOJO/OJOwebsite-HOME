// Keep one asset set throughout a session, including orientation changes.
export const mobileAssets = window.matchMedia('(pointer: coarse), (max-width: 860px)').matches;
