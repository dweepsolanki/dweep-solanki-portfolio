'use client';

import { useEffect, type RefObject } from 'react';

/** A full-screen dialog: focus starts on its close button and stays inside, and Escape closes it. */
export function useDialogKeys(dialog: RefObject<HTMLElement>, closeButton: RefObject<HTMLElement>, open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus({ preventScroll: true });
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab' || !dialog.current) return;
      const items = [...dialog.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
      const first = items[0], last = items[items.length - 1], inside = dialog.current.contains(document.activeElement);
      if (e.shiftKey ? document.activeElement === first || !inside : document.activeElement === last || !inside) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dialog, closeButton, open, onClose]);
}
