'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { REDUCED_FADE, useReducedMotionSafe } from '@/components/motion/useReducedMotionSafe';
import { DialogBackdrop } from '@/components/motion/DialogBackdrop';
import { X } from 'lucide-react';
import { useTerminalCommands, type TerminalOutputLine } from './useTerminalCommands';
import { TerminalLine } from './TerminalLine';
import { useLockBodyScroll } from '@/lib/useLockBodyScroll';

const MOBILE_CHIPS = ['whoami', 'ls', 'cat philosophy.txt', 'contact', 'clear'];

interface TerminalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Interactive terminal easter egg (spec §6). role="dialog" + focus trap +
 * aria-live output region so screen readers get the boot content as a
 * single readable block rather than character-by-character (spec §10).
 */
export function Terminal({ open, onClose }: TerminalProps) {
  const { lines, setLines, submit, autocomplete, navigateHistory, BOOT_SEQUENCE } = useTerminalCommands(onClose);
  const [bootedLines, setBootedLines] = useState<TerminalOutputLine[]>([]);
  const [bootComplete, setBootComplete] = useState(false);
  const [input, setInput] = useState('');
  const reduceMotion = useReducedMotionSafe();

  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerElRef = useRef<Element | null>(null);
  useLockBodyScroll(open);

  // Boot sequence: types commands in, reveals output instantly (spec §6.2).
  // Skipped entirely under reduced-motion — content appears immediately.
  useEffect(() => {
    if (!open) {
      setBootedLines([]);
      setBootComplete(false);
      setLines([]);
      return;
    }

    triggerElRef.current = document.activeElement;

    if (reduceMotion) {
      setBootedLines(BOOT_SEQUENCE);
      setBootComplete(true);
      return;
    }

    let cancelled = false;
    let idx = 0;

    async function run() {
      for (const line of BOOT_SEQUENCE) {
        if (cancelled) return;
        if (line.type === 'command' && line.text) {
          for (let i = 1; i <= line.text.length; i++) {
            if (cancelled) return;
            setBootedLines((prev) => {
              const withoutLast = prev.slice(0, idx);
              return [...withoutLast, { type: 'command', text: line.text!.slice(0, i) }];
            });
            await new Promise((r) => setTimeout(r, 25));
          }
          idx += 1;
        } else {
          setBootedLines((prev) => [...prev, line]);
          idx += 1;
          await new Promise((r) => setTimeout(r, 300));
        }
      }
      if (!cancelled) setBootComplete(true);
    }

    run();
    return () => {
      cancelled = true;
    };
    // BOOT_SEQUENCE is a stable module-level constant and setLines is a
    // stable state setter — omitted intentionally so this effect only
    // reruns on open/reduceMotion, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reduceMotion]);

  // Focus moves into the dialog the moment it opens (the close button), and
  // on to the input once the boot sequence has typed out. Before, focus
  // stayed on the page for ~1.7s and Tab reached the content behind.
  useEffect(() => {
    if (open) closeButtonRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (bootComplete && inputRef.current) inputRef.current.focus();
  }, [bootComplete]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [bootedLines, lines]);

  // Escape-to-close + focus trap
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      // Tab already handled by the input (autocomplete) — don't also move focus.
      if (e.key === 'Tab' && panelRef.current && !e.defaultPrevented) {
        // Only controls actually rendered at this breakpoint: the desktop
        // input and the mobile chips are display:none on the other, and a
        // hidden "last" element would let Tab escape the dialog.
        const focusable = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>('a[href], button, input')
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) return;
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (!panelRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      if (triggerElRef.current instanceof HTMLElement) triggerElRef.current.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      submit(input);
      setInput('');
    } else if (e.key === 'Tab' && !e.shiftKey) {
      // Tab autocompletes; Shift+Tab is left alone so keyboard users can
      // still move focus back to the close button and any output links.
      e.preventDefault();
      setInput((prev) => autocomplete(prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = navigateHistory('up');
      if (prev !== null) setInput(prev);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = navigateHistory('down');
      if (next !== null) setInput(next);
    }
  }

  function handleChip(cmd: string) {
    submit(cmd);
  }

  return (
    <AnimatePresence>
      {open && (
        <DialogBackdrop
          className="fixed inset-0 z-[60] flex items-start overscroll-contain justify-center bg-scrim p-0 backdrop-blur-sm md:items-center md:p-6"
          onClose={onClose}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Interactive terminal"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 12, scale: reduceMotion ? 1 : 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : 12, scale: reduceMotion ? 1 : 0.98 }}
            transition={reduceMotion ? REDUCED_FADE : { duration: 0.25 }}
            className="dark flex h-[100svh] w-full flex-col overflow-hidden border border-line bg-surface font-mono text-sm md:h-[70vh] md:max-w-2xl md:rounded"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-ink-muted">~/dweep</span>
              <button
                type="button"
                onClick={onClose}
                ref={closeButtonRef}
                aria-label="Close terminal"
                className="-m-2.5 inline-flex h-11 w-11 items-center justify-center rounded text-ink-muted hover:text-accent"
              >
                <X size={16} />
              </button>
            </div>

            <div ref={scrollRef} data-lenis-prevent className="flex-1 space-y-1 overflow-y-auto px-4 py-4" aria-live="polite">
              {bootedLines.map((line, i) => (
                <TerminalLine key={i} line={line} />
              ))}
              {lines.map((line, i) => (
                <TerminalLine key={`post-${i}`} line={line} />
              ))}
              {bootComplete && (
                <div className="flex items-center text-ink">
                  <span className="mr-2 text-ink-muted">$</span>
                  <span>{input}</span>
                  <span className="terminal-caret ml-0.5 inline-block h-4 w-2 bg-accent" />
                </div>
              )}
            </div>

            {bootComplete && (
              <div className="border-t border-line p-3">
                {/* Real input on desktop */}
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  aria-label="Terminal command input"
                  className="hidden w-full bg-transparent text-transparent caret-transparent outline-none md:block"
                  autoComplete="off"
                  spellCheck={false}
                />
                {/* Tappable command chips on mobile instead of a fake keyboard (spec §6.4) */}
                <div className="flex flex-wrap gap-2 md:hidden">
                  {MOBILE_CHIPS.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => handleChip(cmd)}
                      className="rounded border border-ink/15 px-3 py-2 text-xs text-ink-muted active:border-accent/50 active:text-accent"
                      style={{ minHeight: 44 }}
                    >
                      {cmd}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </DialogBackdrop>
      )}
    </AnimatePresence>
  );
}
