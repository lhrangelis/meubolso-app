import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import type { Topic } from '@/domain/notifications';

type Settings = {
  muted: Topic[];
  read: string[];
  minimum: number | null;
  device: boolean;
  known: string[];
};
const defaults: Settings = { muted: ['low'], read: [], minimum: null, device: false, known: [] };
export function useNoticeSettings(owner: string) {
  const key = 'notice-center.v1.' + (owner || 'demo');
  const [settings, set] = useState(defaults);
  const [ready, enable] = useState(false);
  const [error, report] = useState('');
  const pending = useRef(Promise.resolve());
  const current = useRef(defaults);
  useFocusEffect(useCallback(() => {
    let active = true;
    const initial = current.current;
    pending.current.then(() => AsyncStorage.getItem(key)).then(raw => {
      if (!active) return;
      if (current.current !== initial) return;
      current.current = raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
      set(current.current);
      enable(true);
    }).catch(() => { if (active) report('Não foi possível carregar suas preferências.'); });
    return () => { active = false; enable(false); };
  }, [key]));
  const save = useCallback((change: Partial<Settings>) => {
    const next = { ...current.current, ...change };
    current.current = next;
    set(next);
    pending.current = pending.current.then(() => AsyncStorage.setItem(key, JSON.stringify(next)))
      .then(() => report('')).catch(() => report('Não foi possível salvar neste dispositivo.'));
  }, [key]);
  return { settings, ready, save, error };
}
