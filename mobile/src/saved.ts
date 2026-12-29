import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

// Saved homes live on the phone, so guests can save before signing in.
const KEY = 'gomzo.saved';
let memory: string[] | null = null;
const listeners = new Set<(ids: string[]) => void>();

async function load() {
  if (memory) return memory;
  try {
    memory = JSON.parse((await AsyncStorage.getItem(KEY)) || '[]');
  } catch {
    memory = [];
  }
  return memory!;
}

export function useSaved() {
  const [ids, setIds] = useState<string[]>(memory || []);
  useEffect(() => {
    load().then(setIds);
    listeners.add(setIds);
    return () => {
      listeners.delete(setIds);
    };
  }, []);
  const toggle = useCallback(async (id: string) => {
    const now = await load();
    memory = now.includes(id) ? now.filter((x) => x !== id) : [id, ...now];
    listeners.forEach((l) => l(memory!));
    AsyncStorage.setItem(KEY, JSON.stringify(memory)).catch(() => {});
  }, []);
  return { ids, isSaved: (id: string) => ids.includes(id), toggle };
}

const SEEN = 'gomzo.welcomed';
export const welcomed = () => AsyncStorage.getItem(SEEN).then((v) => v === '1').catch(() => false);
export const markWelcomed = () => AsyncStorage.setItem(SEEN, '1').catch(() => {});

// Recent searches (areas), newest first, kept on the phone.
const RECENT = 'gomzo.recent';
export const recentSearches = () =>
  AsyncStorage.getItem(RECENT)
    .then((v) => (JSON.parse(v || '[]') as string[]).slice(0, 6))
    .catch(() => [] as string[]);
export async function addRecent(area: string) {
  if (!area) return;
  const list = [area, ...(await recentSearches()).filter((a) => a !== area)].slice(0, 6);
  AsyncStorage.setItem(RECENT, JSON.stringify(list)).catch(() => {});
}
