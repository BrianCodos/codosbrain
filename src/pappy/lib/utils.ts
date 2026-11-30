import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { reportError } from '../local-db.ts';
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export function handleFirestoreError(error: unknown, _operation?: unknown, _path?: unknown) { reportError(error); }
