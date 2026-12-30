import { useCallback, useState } from "react";

function read<T extends string>(key: string, options: readonly T[], initial: T): T {
  try {
    const saved = window.localStorage.getItem(key);
    return options.find((option) => option === saved) ?? initial;
  } catch {
    return initial;
  }
}

/**
 * Una preferencia de esta persona, recordada en este navegador (no en la cuenta). Si el navegador no deja guardarla
 * (navegación privada, almacenamiento bloqueado), vale para esta visita.
 */
export function useStoredChoice<T extends string>(key: string, options: readonly T[], initial: T) {
  const [value, setValue] = useState<T>(() => read(key, options, initial));
  const change = useCallback(
    (next: T) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, next);
      } catch {
        // Sin almacenamiento: vale para esta visita.
      }
    },
    [key],
  );
  return [value, change] as const;
}
