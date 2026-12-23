'use client';

import { useRef } from 'react';
import { Linkedin, X } from 'lucide-react';
import { useDialogKeys } from '@/components/motion/useDialogKeys';
import { hasDistinctTopic, type ThinkingPost } from '@/data/thinkingPosts';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// "2026-03-19" → "MAR 19, 2026". Parsed by hand rather than via Date so the
// output never shifts with the viewer's timezone or locale.
function formatPostDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

interface PostSheetProps {
  post: ThinkingPost | null;
  open: boolean;
  /** The photo has landed, so the words may show. */
  visible: boolean;
  /** Where the photo ends, on a phone (px). */
  below: number;
  onClose: () => void;
}

/**
 * The words beside an opened photo (below it on a phone). The photo itself is
 * not in here: it is the one from the mobile, brought forward.
 */
export function PostSheet({ post, open, visible, below, onClose }: PostSheetProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useDialogKeys(dialog, closeButton, open, onClose);

  if (!open || !post) return null;
  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-title"
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 overflow-y-auto overscroll-contain"
    >
      {/* There from the first moment, so opening can be called off halfway. */}
      <button
        ref={closeButton}
        type="button"
        onClick={onClose}
        aria-label="Close post"
        className="press fixed right-4 top-4 z-10 inline-flex h-12 w-12 items-center justify-center rounded border border-line-strong bg-surface text-ink hover:text-accent md:right-[2vw]"
      >
        <X size={20} aria-hidden="true" />
      </button>
      <div data-visible={visible} style={{ '--below': `${below}px` } as React.CSSProperties} className="study-text mt-[var(--below)] bg-paper px-6 pb-16 pt-6 lg:ml-[56vw] lg:mt-0 lg:flex lg:min-h-full lg:flex-col lg:justify-center lg:bg-transparent lg:px-0 lg:pb-0 lg:pr-[6vw]">
        <p className="label text-accent">LinkedIn Post</p>
        <h3 id="post-title" className="mt-3 font-display text-3xl font-bold text-ink lg:text-thought">{post.title}</h3>
        <div className="label sep-row mt-4 text-ink-muted">
          {hasDistinctTopic(post) && <span>{post.topic} </span>}
          {post.date && <time dateTime={post.date}>{formatPostDate(post.date)}</time>}
        </div>
        <p className="mt-6 max-w-[60ch] text-base leading-relaxed text-ink-muted lg:text-xl">{post.excerpt}</p>
        <p className="mt-8">
          <a
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
            className="press inline-flex min-h-11 items-center gap-2 rounded border border-line-strong px-5 py-2.5 text-base font-medium text-ink hover:border-accent hover:text-accent"
          >
            <Linkedin size={16} aria-hidden="true" />
            Read Original Post on LinkedIn
            <span className="sr-only"> (opens in a new tab)</span>
            <span aria-hidden="true">↗</span>
          </a>
        </p>
      </div>
    </div>
  );
}
