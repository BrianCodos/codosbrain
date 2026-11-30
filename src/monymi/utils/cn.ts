import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Merges class name lists AND resolves conflicting Tailwind utilities (e.g.
// a default "text-slate-400" vs a caller-supplied "text-emerald-600") by
// keeping the last one for each conflicting utility group, regardless of
// where each class sits in the compiled stylesheet. Plain string
// concatenation lets Tailwind's generation order silently decide the
// winner instead of the caller — use this anywhere a component's default
// classes and a consumer-supplied `className` can target the same property.
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}
