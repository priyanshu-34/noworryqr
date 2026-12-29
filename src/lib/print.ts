export const SIZES = [2, 3, 5, 8, 12] // cm

// A4 with 1 cm margins, and 0.4 cm between codes. The same numbers are in public/style.css.
const [WIDTH, HEIGHT, GAP] = [19, 27.7, 0.4]

/** "tall" is the height of one copy compared to its width. */
export const copiesPerPage = (size: number, tall = 1) => Math.floor(WIDTH / (size + GAP)) * Math.floor(HEIGHT / (size * tall + GAP))
