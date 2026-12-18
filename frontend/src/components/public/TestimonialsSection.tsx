import { FormEvent, useState } from 'react';
import { Star, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Testimonial } from '../../types';
import { Reveal } from './Reveal';

interface TestimonialsSectionProps {
  reviews: Testimonial[];
}

export function TestimonialsSection({ reviews }: TestimonialsSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [permission, setPermission] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/public/testimonials', {
        method: 'POST',
        body: JSON.stringify({
          candidate_name: name,
          role_or_education: role,
          rating,
          review_text: text,
          permission_granted: permission,
        }),
      });
      setFeedbackMsg(
        'Thank you! Your experience has been submitted and will appear publicly once approved by Chanchal.'
      );
      setName('');
      setRole('');
      setRating(5);
      setText('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="reviews" className="border-y border-[var(--border)] bg-white py-16 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--gold)]">
              VERIFIED CANDIDATE REVIEWS
            </p>
            <h2
              className="font-display text-3xl font-semibold tracking-tight text-[var(--navy)] sm:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Honest feedback from real guidance sessions
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setFeedbackMsg(null);
              setErrorMsg(null);
              setModalOpen(true);
            }}
            className="self-start whitespace-nowrap rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-5 py-2.5 text-sm font-bold text-[var(--navy)] transition hover:border-[var(--gold)] hover:bg-[var(--gold-soft)]/40 md:self-auto cursor-pointer"
          >
            Share Your Experience
          </button>
        </Reveal>

        {reviews.length === 0 ? (
          <Reveal className="mx-auto max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--ivory)] px-6 py-10 text-center">
            <div className="mb-3 text-3xl">✨</div>
            <h3 className="font-display mb-2 text-lg font-semibold text-[var(--navy)]">
              Candidate experiences will appear here
            </h3>
            <p className="mb-5 text-sm text-[var(--muted)]">
              Only admin-verified reviews submitted with candidate permission are published here.
            </p>
            <button
              type="button"
              onClick={() => {
                setFeedbackMsg(null);
                setErrorMsg(null);
                setModalOpen(true);
              }}
              className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-[var(--navy)] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[var(--navy-light)]"
            >
              Share Your Experience
            </button>
          </Reveal>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review, idx) => (
              <Reveal key={review.id} delayMs={idx * 50}>
                <article className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-6 transition hover:-translate-y-0.5 hover:border-[var(--gold)]">
                  <div>
                    <div className="mb-3 flex items-center gap-1 text-[var(--gold)]">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={15}
                          fill={i < review.rating ? 'currentColor' : 'none'}
                          className={i < review.rating ? 'text-[var(--gold)]' : 'text-gray-300'}
                        />
                      ))}
                    </div>
                    <p className="mb-5 text-sm leading-relaxed text-[var(--charcoal)]">
                      &ldquo;{review.review_text}&rdquo;
                    </p>
                  </div>

                  <div className="flex items-center gap-3 border-t border-[var(--border)] pt-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--lavender)] text-xs font-bold text-[var(--navy)]">
                      {review.candidate_name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[var(--navy)]">
                        {review.candidate_name}
                      </div>
                      {review.role_or_education && (
                        <div className="text-xs text-[var(--muted)]">
                          {review.role_or_education}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--navy)]/50 p-4 backdrop-blur-xs">
          <div className="animate-modal-in relative w-full max-w-lg rounded-2xl border border-[var(--border)] bg-white p-6 shadow-2xl md:p-8">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 cursor-pointer rounded-full p-2 text-[var(--muted)] hover:bg-[var(--ivory)]"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            <div className="mb-1 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--gold)]">
              SHARE FEEDBACK
            </div>
            <h3 className="font-display mb-4 text-2xl font-semibold text-[var(--navy)]">
              Share Your Experience
            </h3>

            {feedbackMsg ? (
              <div className="rounded-2xl bg-[var(--lavender)] p-5 text-sm text-[var(--navy)]">
                <p className="font-semibold">{feedbackMsg}</p>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="mt-4 cursor-pointer rounded-xl bg-[var(--navy)] px-5 py-2 text-xs font-bold text-white"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="grid gap-4">
                {errorMsg && (
                  <div className="rounded-xl bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[var(--navy)]">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rutuja Deshmukh"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--navy)]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[var(--navy)]">
                    Education / Role (Optional)
                  </label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Final Year B.E. / Fresher"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--navy)]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[var(--navy)]">
                    Rating *
                  </label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setRating(num)}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-bold transition ${
                          rating >= num
                            ? 'border-[var(--gold)] bg-[var(--gold-soft)] text-[var(--navy)]'
                            : 'border-[var(--border)] bg-white text-gray-400'
                        }`}
                      >
                        ★ {num}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[var(--navy)]">
                    Your Feedback *
                  </label>
                  <textarea
                    required
                    minLength={10}
                    rows={4}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="How did the session help you?"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--navy)]"
                  />
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--muted)]">
                  <input
                    type="checkbox"
                    checked={permission}
                    onChange={(e) => setPermission(e.target.checked)}
                    required
                    className="mt-0.5 accent-[var(--navy)]"
                  />
                  <span>
                    I give permission to display my name and feedback on the 9to5withChanchal website
                    after admin review.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-1 inline-flex cursor-pointer items-center justify-center rounded-xl bg-[var(--navy)] px-6 py-3 text-sm font-bold text-white transition hover:bg-[var(--navy-light)] disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Feedback'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
