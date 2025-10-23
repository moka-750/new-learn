import { atom } from 'jotai';
import type { User } from './lib/api';

export const userAtom = atom<User | null>(null);
export const themeAtom = atom<'light' | 'dark'>(
  (localStorage.getItem('theme') as 'light' | 'dark') || 'light'
);
