'use client';

import { useEffect, useRef } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { Project } from '@/data/projects';
import { FormSvg } from '@/components/drawing/FormSvg';
import { useDialogKeys } from '@/components/motion/useDialogKeys';
import { InDevelopmentBadge } from '@/components/sections/InDevelopmentBadge';
import { projectForms } from '@/lib/drawing/projectForms';

interface CaseStudyProps {
  project: Project;
  open: boolean;
  /** The picture has landed, so the text may show. */
  visible: boolean;
  /** How much of the screen the picture keeps before the text starts. */
  pictureHeight: number;
  onClose: () => void;
  onNext: () => void;
}

/**
 * The case study's text: a sheet that scrolls up over the full-screen
 * picture. It holds no copy of the picture and no copy of the scene's text is
 * on screen with it, so there is nothing to ghost or overlap.
 */
export function CaseStudy({ project, open, visible, pictureHeight, onClose, onNext }: CaseStudyProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) dialog.current?.scrollTo(0, 0);
  }, [open, onClose]);
  useDialogKeys(dialog, closeButton, open, onClose);

  if (!open) return null;
  const drawing = projectForms[project.id]!.wide;

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`study-${project.id}`}
      data-lenis-prevent
      className="fixed inset-0 z-20 overflow-y-auto overscroll-contain"
    >
      {/* There from the first moment, so opening can be called off halfway. */}
      <button
        ref={closeButton}
        type="button"
        onClick={onClose}
        aria-label="Close case study"
        className="press fixed right-4 top-4 z-10 inline-flex h-12 w-12 items-center justify-center rounded border border-line-strong bg-surface text-ink hover:text-accent md:right-[2vw]"
      >
        <X size={20} aria-hidden="true" />
      </button>

      <div style={{ height: pictureHeight }} />
      <div className="study-text min-h-full bg-paper px-6 pb-24 pt-10 md:px-[4vw] lg:pt-16" data-visible={visible}>
        <div className="grid gap-x-[4vw] gap-y-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h3 id={`study-${project.id}`} className="font-display text-title font-bold text-ink [overflow-wrap:anywhere]">
              {project.title}
            </h3>
            {project.result && <p className="mt-4 font-display text-3xl font-bold text-signal">{project.result}</p>}
          </div>
          <div className="lg:col-span-5 lg:pt-3">
            <p className="label text-ink-muted">{project.category}</p>
            <p className="mt-4 max-w-[68ch] text-xl text-ink">{project.description}</p>
            <div className="label sep-row mt-6 text-ink-muted">
              {project.tags.map((tag) => (
                <span key={tag}>{tag} </span>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-6">
              {project.githubUrl && (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="press inline-flex min-h-11 items-center rounded border border-line-strong px-5 text-base font-medium text-ink hover:border-accent hover:text-accent"
                >
                  View on GitHub
                  <span className="sr-only">: {project.title} (opens in a new tab)</span>
                  <span aria-hidden="true">&nbsp;↗</span>
                </a>
              )}
              {project.status === 'in-development' && <InDevelopmentBadge />}
              <span className="label text-ink-muted">{project.footerNote}</span>
            </div>
          </div>
        </div>

        {project.diagram && (
          <figure className="mt-20 lg:mt-28">
            <figcaption>
              <span className="label text-ink-muted">How it works</span>
              <span className="mt-2 block font-display text-3xl font-semibold text-ink">{project.diagram.title}</span>
            </figcaption>
            <div className="mt-12 hidden aspect-[16/2.35] md:block">
              <FormSvg form={drawing} still />
            </div>
            <ol className="mt-10">
              {project.diagram.steps.map((step, i) => (
                <li key={step.label} className="grid gap-x-[4vw] gap-y-2 border-t border-line py-7 lg:grid-cols-12">
                  <p className="font-display text-2xl font-semibold text-ink lg:col-span-5">
                    <span className="mr-4 tabular-nums text-accent">{i + 1}</span>
                    {step.label}
                  </p>
                  <div className="lg:col-span-7">
                    <p className="max-w-[60ch] text-xl text-ink-muted">{step.detail}</p>
                    {step.branch && <p className="mt-3 max-w-[60ch] text-base text-signal">↳ {step.branch}</p>}
                    {step.tech && <p className="label mt-3 text-ink">{step.tech.join(' · ')}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </figure>
        )}
        {/* No steps to tell: only what the drawing itself says. */}
        {!project.diagram && (
          <div className="mt-20 lg:mt-28">
            <div className="hidden aspect-[16/2.35] md:block">
              <FormSvg form={drawing} still />
            </div>
            {project.treatment === 'redacted' && <p className="label mt-6 text-ink-muted">confidential / no client data</p>}
          </div>
        )}

        <div className="mt-16 flex justify-end border-t border-line pt-8">
          <button type="button" onClick={onNext} className="press inline-flex min-h-11 items-center gap-3 font-display text-2xl font-semibold text-ink hover:text-accent">
            Next case study
            <ArrowRight size={22} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
