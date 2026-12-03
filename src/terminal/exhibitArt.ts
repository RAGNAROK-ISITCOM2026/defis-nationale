/** Five-line, 19-column drawings, one per exhibit category. */
export const ART_WIDTH = 19;

const ART: Readonly<Record<string, readonly string[]>> = {
    CONNECTION: ['        )))        ', '    ●  )))  ●      ', '   /|\\ ))) /|\\     ', '   / \\     / \\     ', '  ─────────────    '],
    INVENTION: ['     ((( • )))     ', '       ┌───┐       ', '       │ ▪ │       ', '       │   │       ', '       └───┘       '],
    DISCOVERY: ['    \\    │    /    ', "  `. \\   │   / .'  ", ' ───── ( ✦ ) ───── ', "  .' /   │   \\ `.  ", '    /    │    \\    '],
    PLANET: ["      .-'''-.      ", "    .'  .-.  '.    ", '   :   (   )   :   ', "    '.  '-'  .'    ", "      '-...-'      "],
    MEDICINE: ['   ●━━━━━━━━━●     ', '     ●━━━━━●       ', '       ●━●         ', '     ●━━━━━●       ', '   ●━━━━━━━━━●     '],
    SPACE: ['  ✦      .    *    ', '     ___.---.___   ', "  .-'  (     )  '-.", "     '--(___)--'   ", '   *       .    ✦  '],
    'SHARED FUTURE': ['       ┌─┴─┐       ', '   ────┴───┴────   ', '   │           │   ', '  ╱ ╲         ╱ ╲  ', '  ‾‾‾         ‾‾‾  '],
    'YOUR MISSION': ['      _.._    ✦    ', "    .' .-'`   .    ", '   /  /    *       ', '   |  |       ✦    ', "   \\  '.___.'  .   "],
    ENERGY: ['      \\ │ /        ', '    ── (◎) ──      ', '      / │ \\        ', '    ┌─┬─┬─┬─┐      ', '    └─┴─┴─┴─┘      '],
    RESTORATION: ['    .   ^   .      ', '   ~~~~/ \\~~~~     ', '  ~~~~/   \\~~~~    ', ' ~~~~/_____\\~~~~   ', '  ~~~~~~~~~~~~~    '],
    'THE MUSEUM': ['       /‾‾‾\\       ', '     /‾‾‾‾‾‾‾\\     ', '    ═══════════    ', '     ║ ║ ║ ║ ║     ', '    ═══════════    '],
};

export function artFor(category: string): readonly string[] {
    return ART[category] ?? ART.DISCOVERY;
}
