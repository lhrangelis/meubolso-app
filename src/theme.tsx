import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Platform, StyleSheet } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { accentFor, palettes, readMode, type Mode } from './domain/theme';

function styles(color: typeof palettes.light) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: color.canvas },
    wrap: {
      width: '100%',
      maxWidth: 580,
      alignSelf: 'center',
      paddingHorizontal: 20,
      paddingTop: 24,
      paddingBottom: 36,
      gap: 20,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    spread: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      flexWrap: 'wrap',
    },
    title: {
      fontSize: 21,
      fontWeight: '700',
      letterSpacing: -0.65,
      color: color.ink,
    },
    body: {
      fontSize: 16,
      fontWeight: '600',
      color: color.ink,
      letterSpacing: -0.2,
    },
    muted: { fontSize: 14, color: color.soft, lineHeight: 20 },
    badge: {
      fontSize: 12,
      fontWeight: '600',
      color: color.dark,
      backgroundColor: color.mint,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
      overflow: 'hidden',
    },
    card: {
      backgroundColor: color.paper,
      borderRadius: 16,
      borderColor: color.line,
      borderWidth: 1,
      overflow: 'hidden',
    },
    square: {
      height: 42,
      width: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color.mint,
    },
    amount: {
      fontVariant: ['tabular-nums'],
      fontWeight: '700',
      letterSpacing: -0.4,
      color: color.ink,
      fontSize: 16,
    },
    action: {
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 8,
      minHeight: 54,
      padding: 14,
      backgroundColor: color.brand,
      borderRadius: 12,
    },
    field: {
      backgroundColor: color.paper,
      color: color.ink,
      padding: 16,
      fontSize: 16,
      borderRadius: 12,
      borderColor: color.fieldBorder,
      borderWidth: 1,
    },
    line: { borderTopWidth: 1, borderColor: color.line },
    label: { fontSize: 14, fontWeight: '600', color: color.ink },
  });
}

const variants = {
  light: {
    accent: (value: string) => accentFor(value, 'light'),
    color: palettes.light,
    s: styles(palettes.light),
  },
  dark: {
    accent: (value: string) => accentFor(value, 'dark'),
    color: palettes.dark,
    s: styles(palettes.dark),
  },
};
const key = 'meubolso.theme';
const web = Platform.OS === 'web';
const ThemeContext = createContext<{ mode: Mode; toggle: () => void } | null>(
  null,
);
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw Error('ThemeProvider ausente');
  const { mode } = context;
  return {
    ...variants[mode],
    ...context,
  };
}
function browserMode() {
  try {
    return readMode(localStorage.getItem(key));
  } catch {
    return 'light' as const;
  }
}
let pendingWrite = Promise.resolve();
function saveMode(mode: Mode) {
  if (web) {
    try {
      localStorage.setItem(key, mode);
    } catch {
      /* Navegação com armazenamento bloqueado. */
    }
    return;
  }
  pendingWrite = pendingWrite
    .then(() => SecureStore.setItemAsync(key, mode))
    .catch(() => {});
}
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, change] = useState<Mode | null>(() =>
    web ? browserMode() : null,
  );
  useEffect(() => {
    if (web) return;
    let active = true;
    SecureStore.getItemAsync(key)
      .then(readMode)
      .catch(() => 'light' as const)
      .then((value) => {
        if (active) change(value);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!web || !mode || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.style.colorScheme = mode;
    root.style.backgroundColor = palettes[mode].canvas;
  }, [mode]);
  const value = useMemo(
    () => ({
      mode: mode ?? 'light',
      toggle: () => {
        const next = mode === 'dark' ? 'light' : 'dark';
        change(next);
        saveMode(next);
      },
    }),
    [mode],
  );
  if (!mode) return null;
  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}
