import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FaqItem, SiteSettings } from '../../types';
import { Reveal } from './Reveal';

interface FaqSectionProps {
  faqs: FaqItem[];
  settings: SiteSettings;
}

export function FaqSection({ faqs, settings }: FaqSectionProps) {
  const [activeId, setActiveId] = useState<number | null>(faqs[0]?.id ?? null);

  return (
    <section id="faq" className="bg-[var(--ivory)] py-16 lg:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <Reveal className="mb-10">
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--gold)]">
            FREQUENTLY ASKED QUESTIONS
          </p>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[var(--navy)] sm:text-4xl">
            Clear answers before you book
          </h2>
        </Reveal>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = activeId === faq.id;
            return (
              <Reveal key={faq.id} delayMs={idx * 40}>
                <div className="editorial-shadow overflow-hidden rounded-2xl border border-[var(--border)] bg-white transition hover:border-[var(--gold)]/70">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setActiveId(isOpen ? null : faq.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-4 text-left"
                  >
                    <span className="text-sm font-bold text-[var(--navy)] sm:text-base">
                      {faq.question}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 transition-transform duration-300 ${
                        isOpen ? 'rotate-180 text-[var(--gold)]' : 'text-[var(--muted)]'
                      }`}
                    />
                  </button>
                  <div
                    className={`grid transition-all duration-300 ease-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="border-t border-[var(--border)] px-6 pb-5 pt-3 text-sm leading-relaxed text-[var(--muted)]">
                        {faq.answer}
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        <div className="mt-8 rounded-2xl border border-[var(--lavender-mid)] bg-[var(--lavender)] p-5 text-xs text-[var(--charcoal)] sm:text-sm">
          <strong className="text-[var(--navy)]">Important Transparency Note:</strong> Career
          guidance sessions with {settings.brand_name} provide personalized clarity, resume
          preparation, and interview coaching. Career guidance does not guarantee a job or
          placement.
        </div>
      </div>
    </section>
  );
}
