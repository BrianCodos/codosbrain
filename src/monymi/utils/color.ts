// Oscurece un color hex un porcentaje dado (0-100) - usado para que el borde/anillo
// de un elemento use un tono más oscuro del mismo color de fondo en vez de un color
// no relacionado (ver el badge de evento en PaymentCalendarView).
export const darkenHex = (hex: string, percent: number): string => {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const r = Math.max(0, (num >> 16) - amt);
    const g = Math.max(0, ((num >> 8) & 0x00ff) - amt);
    const b = Math.max(0, (num & 0x0000ff) - amt);
    return `#${(0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1)}`;
};

/** Pick the higher-contrast foreground for user-selected solid category colors. */
export function contrastText(hex: string): '#000000' | '#ffffff' {
    const normalized = hex.replace(/^#([a-f\d])([a-f\d])([a-f\d])$/i, '#$1$1$2$2$3$3');
    if (!/^#[a-f\d]{6}$/i.test(normalized)) return '#ffffff';
    const rgb = normalized.slice(1).match(/../g)!.map(n => parseInt(n, 16) / 255);
    const luminance = rgb.map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
        .reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0);
    return (luminance + .05) / .05 >= 1.05 / (luminance + .05) ? '#000000' : '#ffffff';
}
