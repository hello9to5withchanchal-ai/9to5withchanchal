import { FormEvent, useEffect, useState } from 'react';
import { Check, Edit2, ExternalLink, Film, Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { JobVacancy } from '../../types';
import { getInstagramEmbedUrl, isSafeHttpUrl } from '../../lib/formatters';

const EMPTY_JOB = {
  company_name: '',
  job_title: '',
  job_location: '',
  eligibility: '',
  experience_required: 'Fresher / Any',
  salary: '',
  job_description: '',
  application_link: '',
  instagram_reel_link: '',
  expiry_date: '',
  status: 'published',
};

export function AdminJobsTab() {
  const [jobs, setJobs] = useState<JobVacancy[]>([]);
  const [form, setForm] = useState(EMPTY_JOB);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Quick reel link update state for existing jobs
  const [reelEditingJobId, setReelEditingJobId] = useState<number | null>(null);
  const [reelUrlDraft, setReelUrlDraft] = useState('');
  const [savingReel, setSavingReel] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadJobs = async () => {
    const data = await apiRequest<JobVacancy[]>('/api/admin/jobs');
    setJobs(data);
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const payload = {
      ...form,
      expiry_date: form.expiry_date || null,
    };
    if (editingId) {
      await apiRequest(`/api/admin/jobs/${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setFeedback('Job vacancy & reel link updated.');
    } else {
      await apiRequest('/api/admin/jobs', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setFeedback('New job vacancy saved.');
    }
    setForm(EMPTY_JOB);
    setEditingId(null);
    setShowForm(false);
    await loadJobs();
  };

  const handleEdit = (job: JobVacancy) => {
    setForm({
      company_name: job.company_name,
      job_title: job.job_title,
      job_location: job.job_location,
      eligibility: job.eligibility,
      experience_required: job.experience_required,
      salary: job.salary,
      job_description: job.job_description,
      application_link: job.application_link,
      instagram_reel_link: job.instagram_reel_link,
      expiry_date: job.expiry_date || '',
      status: job.status,
    });
    setEditingId(job.id);
    setShowForm(true);
  };

  const handleSaveQuickReel = async (e: FormEvent, jobId: number) => {
    e.preventDefault();
    setSavingReel(true);
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/jobs/${jobId}`, {
        method: 'PATCH',
        body: JSON.stringify({ instagram_reel_link: reelUrlDraft.trim() }),
      });
      setReelEditingJobId(null);
      setReelUrlDraft('');
      setFeedback('Instagram Reel link updated on the live job card.');
      await loadJobs();
    } finally {
      setSavingReel(false);
    }
  };

  const changeStatus = async (jobId: number, status: string) => {
    await apiRequest(`/api/admin/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadJobs();
  };

  const deleteJob = async (jobId: number) => {
    await apiRequest(`/api/admin/jobs/${jobId}`, { method: 'DELETE' });
    await loadJobs();
  };

  const formReelEmbed = getInstagramEmbedUrl(form.instagram_reel_link);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[var(--purple)]">Job Vacancy &amp; Reel Management</h3>
          <p className="text-xs text-[var(--muted)]">
            Upload your job reel on Instagram first, then paste the Reel URL here to link it directly to the job post.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(EMPTY_JOB);
            setEditingId(null);
            setShowForm((p) => !p);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--purple)] px-5 py-2.5 text-xs font-bold text-white"
        >
          <Plus size={14} /> {showForm ? 'Close Form' : 'Add Job Vacancy'}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="grid gap-3 rounded-2xl border border-[var(--border)] bg-white p-5 text-xs md:grid-cols-2"
        >
          <div>
            <label className="mb-1 block font-bold">Company Name *</label>
            <input
              required
              value={form.company_name}
              onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Job Title *</label>
            <input
              required
              value={form.job_title}
              onChange={(e) => setForm({ ...form, job_title: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Job Location *</label>
            <input
              required
              value={form.job_location}
              onChange={(e) => setForm({ ...form, job_location: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Eligibility *</label>
            <input
              required
              value={form.eligibility}
              onChange={(e) => setForm({ ...form, eligibility: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Experience Required</label>
            <input
              value={form.experience_required}
              onChange={(e) => setForm({ ...form, experience_required: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Salary (Optional)</label>
            <input
              value={form.salary}
              onChange={(e) => setForm({ ...form, salary: e.target.value })}
              placeholder="e.g. 4 - 6 LPA"
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Application Link</label>
            <input
              type="url"
              value={form.application_link}
              onChange={(e) => setForm({ ...form, application_link: e.target.value })}
              placeholder="https://..."
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Expiry Date</label>
            <input
              type="date"
              value={form.expiry_date}
              onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>

          <div className="rounded-xl border border-[var(--lavender-mid)] bg-[var(--lavender-light)]/60 p-3.5 md:col-span-2">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 font-bold text-[var(--purple)]">
                <Film size={14} /> Instagram Reel URL (About This Job)
              </label>
              {form.instagram_reel_link && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    formReelEmbed
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {formReelEmbed ? 'Embeddable Reel Detected ✓' : 'External Instagram Link'}
                </span>
              )}
            </div>
            <input
              type="url"
              value={form.instagram_reel_link}
              onChange={(e) => setForm({ ...form, instagram_reel_link: e.target.value })}
              placeholder="https://www.instagram.com/reel/..."
              className="w-full rounded-lg border border-[#d6cde8] bg-white px-3 py-2"
            />
            <p className="mt-1.5 text-[11px] text-[var(--muted)]">
              Step 1: Upload the reel on Instagram · Step 2: Copy &amp; paste the Reel link above. Visitors can watch it right on the website or open Instagram.
            </p>
          </div>

          <div>
            <label className="mb-1 block font-bold">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            >
              <option value="published">Published</option>
              <option value="unpublished">Unpublished</option>
              <option value="expired">Expired</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-bold">Job Description</label>
            <textarea
              rows={3}
              value={form.job_description}
              onChange={(e) => setForm({ ...form, job_description: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-3"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[var(--purple)] px-6 py-2.5 font-bold text-white"
            >
              {editingId ? 'Update Vacancy' : 'Save Vacancy'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {jobs.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center text-xs text-[var(--muted)] md:col-span-2">
            No job vacancies added yet. Click &ldquo;Add Job Vacancy&rdquo; to publish one.
          </div>
        ) : (
          jobs.map((job) => {
            const hasReel = isSafeHttpUrl(job.instagram_reel_link);
            const isEditingReel = reelEditingJobId === job.id;

            return (
              <div
                key={job.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-white p-5 text-xs"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--purple-light)]">{job.company_name}</span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          hasReel
                            ? 'bg-[var(--lavender-light)] text-[var(--purple)]'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {hasReel ? 'Reel Linked ✓' : 'No Reel Yet'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          job.status === 'published'
                            ? 'bg-emerald-100 text-emerald-800'
                            : job.status === 'expired'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>
                  </div>
                  <h4 className="text-base font-bold text-[var(--purple)]">{job.job_title}</h4>
                  <p className="mt-1 text-[var(--muted)]">
                    {job.job_location} · {job.eligibility} · {job.experience_required}
                  </p>
                  {job.expiry_date && (
                    <p className="mt-1 text-[11px] text-[var(--muted)]">Expires: {job.expiry_date}</p>
                  )}

                  {hasReel && !isEditingReel && (
                    <a
                      href={job.instagram_reel_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--purple)] hover:underline"
                    >
                      <Film size={12} /> View Linked Reel <ExternalLink size={11} />
                    </a>
                  )}

                  {isEditingReel && (
                    <form
                      onSubmit={(e) => handleSaveQuickReel(e, job.id)}
                      className="mt-3 flex flex-col gap-2 rounded-xl border border-[var(--lavender-mid)] bg-[var(--cream)] p-3"
                    >
                      <label className="text-[11px] font-bold text-[var(--purple)]">
                        Paste Instagram Reel URL for this job
                      </label>
                      <input
                        type="url"
                        value={reelUrlDraft}
                        onChange={(e) => setReelUrlDraft(e.target.value)}
                        placeholder="https://www.instagram.com/reel/..."
                        className="w-full rounded-lg border border-[#d6cde8] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={savingReel}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--purple)] px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          <Check size={12} /> {savingReel ? 'Saving...' : 'Save Reel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReelEditingJobId(null);
                            setReelUrlDraft('');
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[var(--muted)]"
                        >
                          <X size={12} /> Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={() => handleEdit(job)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--cream)] px-3 py-1.5 font-bold text-[var(--purple)]"
                  >
                    <Edit2 size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReelEditingJobId(job.id);
                      setReelUrlDraft(job.instagram_reel_link || '');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--lavender-light)] px-3 py-1.5 font-bold text-[var(--purple)]"
                  >
                    <Film size={12} /> {hasReel ? 'Update Reel' : 'Add Reel'}
                  </button>
                  {job.status !== 'published' && (
                    <button
                      type="button"
                      onClick={() => changeStatus(job.id, 'published')}
                      className="cursor-pointer rounded-lg bg-emerald-50 px-3 py-1.5 font-bold text-emerald-700"
                    >
                      Publish
                    </button>
                  )}
                  {job.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => changeStatus(job.id, 'unpublished')}
                      className="cursor-pointer rounded-lg bg-amber-50 px-3 py-1.5 font-bold text-amber-800"
                    >
                      Unpublish
                    </button>
                  )}
                  {job.status !== 'expired' && (
                    <button
                      type="button"
                      onClick={() => changeStatus(job.id, 'expired')}
                      className="cursor-pointer rounded-lg bg-gray-100 px-3 py-1.5 font-bold text-gray-700"
                    >
                      Mark Expired
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteJob(job.id)}
                    className="ml-auto cursor-pointer rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
