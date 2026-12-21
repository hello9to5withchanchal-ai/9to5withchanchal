import { useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { FaqItem, SiteSettings } from '../../types';
import { buildWhatsAppUrl } from '../../lib/formatters';
import { Reveal } from './Reveal';

interface FaqSectionProps {
  faqs: FaqItem[];
  settings: SiteSettings;
}

export function FaqSection({ faqs, settings }: FaqSectionProps) {
  const [activeId, setActiveId] = useState<number | null>(faqs[0]?.id ?? null);
  const whatsappHref = buildWhatsAppUrl(
    settings.whatsapp_number,
    'Hello Chanchal! I have a question before booking my career guidance session.'
  );

  return (
    <section id="faq" className="bg-[var(--ivory)] py-16 lg:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <Reveal className="mb-10">
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--gold-text)]">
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
                        isOpen ? 'rotate-180 text-[var(--gold-text)]' : 'text-[var(--muted)]'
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

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[var(--lavender-mid)] bg-[var(--lavender)] p-5 text-xs text-[var(--charcoal)] sm:text-sm">
            <strong className="text-[var(--navy)]">Important Transparency Note:</strong> Career
            guidance sessions with {settings.brand_name} provide personalized clarity, resume
            preparation, and interview coaching. Career guidance does not guarantee a job or
            placement.
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs">
            <div>
              <div className="text-sm font-bold text-[var(--navy)]">
                Still have a quick question?
              </div>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Message directly before picking a slot — we&apos;re happy to help you choose the right pack.
              </p>
            </div>
            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-fit items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-800"
              >
                <MessageCircle size={15} />
                Ask on WhatsApp
              </a>
            ) : (
              <a
                href="#schedule"
                className="inline-flex w-fit items-center gap-2 rounded-xl bg-[var(--navy)] px-4 py-2 text-xs font-bold text-white transition hover:bg-[var(--navy-light)]"
              >
                Send an Enquiry →
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
