import { useEffect, useState } from 'react';
import { Check, Star, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Testimonial } from '../../types';

export function AdminTestimonialsTab() {
  const [reviews, setReviews] = useState<Testimonial[]>([]);

  const loadReviews = async () => {
    const data = await apiRequest<Testimonial[]>('/api/admin/testimonials');
    setReviews(data);
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const updateStatus = async (id: number, status: 'approved' | 'rejected' | 'pending') => {
    await apiRequest(`/api/admin/testimonials/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadReviews();
  };

  const deleteReview = async (id: number) => {
    await apiRequest(`/api/admin/testimonials/${id}`, { method: 'DELETE' });
    await loadReviews();
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-[var(--purple)]">
          Testimonials &amp; Review Moderation
        </h3>
        <p className="text-xs text-[var(--muted)]">
          Only approved reviews with candidate permission are published on the public website.
        </p>
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center text-xs text-[var(--muted)]">
          No candidate reviews submitted yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-white p-5 text-xs"
            >
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} size={14} fill="currentColor" />
                    ))}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      r.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : r.status === 'rejected'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>

                <p className="mb-3 text-sm text-[var(--text)]">&ldquo;{r.review_text}&rdquo;</p>
                <div className="font-bold text-[var(--purple)]">{r.candidate_name}</div>
                <div className="text-[var(--muted)]">
                  {r.role_or_education || 'Candidate'} · Permission:{' '}
                  {r.permission_granted ? 'Yes' : 'No'}
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-[var(--border)] pt-3">
                {r.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => updateStatus(r.id, 'approved')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                  >
                    <Check size={13} /> Approve &amp; Publish
                  </button>
                )}
                {r.status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => updateStatus(r.id, 'rejected')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-100 px-3 py-1.5 font-bold text-amber-900"
                  >
                    <X size={13} /> Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteReview(r.id)}
                  className="ml-auto cursor-pointer rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
