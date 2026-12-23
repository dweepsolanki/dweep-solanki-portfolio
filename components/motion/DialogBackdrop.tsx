'use client';

import type { ReactNode } from 'react';
import { motion, useIsPresent } from 'framer-motion';
import { REDUCED_FADE, useReducedMotionSafe } from '@/components/motion/useReducedMotionSafe';

interface DialogBackdropProps {
  className: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Fading scrim behind a modal; clicking the scrim itself (not the modal
 * inside it) closes the modal. The modal needs no click handler of its own:
 * with one, Chrome on phones moved taps in the narrow gutter onto it. Render
 * this as the direct child of <AnimatePresence>. While it fades out it stops taking
 * clicks, so the page behind works again at once.
 */
export function DialogBackdrop({ className, onClose, children }: DialogBackdropProps) {
  const isPresent = useIsPresent();
  const reduceMotion = useReducedMotionSafe();

  return (
    <motion.div
      className={className}
      style={{ pointerEvents: isPresent ? 'auto' : 'none' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={reduceMotion ? REDUCED_FADE : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {children}
    </motion.div>
  );
}
