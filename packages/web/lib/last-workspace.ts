'use client';

import { useSyncExternalStore } from 'react';
import { navItems } from './workspace-navigation';

type Area = (typeof navItems)[number];
const key = 'se-lab-last-workspace';
let fallback: Area | null = null;

export function rememberWorkspace(area: Area) {
  try {
    localStorage.setItem(key, JSON.stringify({ path: '/' + area.id, name: area.label }));
    fallback = null;
  } catch {
    fallback = area;
    // Keep the destination for this tab when browser storage is unavailable.
  }
  window.dispatchEvent(new Event(key));
}

function readWorkspace() {
  if (fallback) return fallback;
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const record = JSON.parse(raw);
    if (typeof record?.name !== 'string') return null;
    return navItems.find((area) => '/' + area.id === record.path) ?? null;
  } catch {
    return null;
  }
}

function subscribe(notify: () => void) {
  window.addEventListener(key, notify);
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener(key, notify);
    window.removeEventListener('storage', notify);
  };
}

export function useLastWorkspace() {
  return useSyncExternalStore(subscribe, readWorkspace, () => null);
}
