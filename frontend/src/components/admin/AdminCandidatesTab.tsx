import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Plus, Search, Trash2, Video, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Booking, Candidate, Payment } from '../../types';

interface CandidateDetailResponse {
  candidate: Candidate;
  enquiries: {
    id: number;
    service_interest: string;
    education: string;
    career_problem: string;
    source: string;
    created_at: string;
  }[];
  bookings: Booking[];
  payments: Payment[];
}

const STATUSES = ['New', 'Contacted', 'Interested', 'Booked', 'Not Interested'];

const LEAD_SOURCES = [
  { value: 'admin_manual', label: 'Manual Entry' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'instagram_dm', label: 'Instagram DM' },
  { value: 'phone_call', label: 'Phone Call' },
  { value: 'referral', label: 'Referral' },
];

const EMPTY_ADD_FORM = {
  full_name: '',
  phone: '',
  email: '',
  education: '',
  career_problem: '',
  service_interest: 'One-to-One Live Career Guidance',
  source: 'admin_manual',
  status: 'New',
  follow_up_at: '',
  follow_up_done: false,
  session_notes: '',
};

export function AdminCandidatesTab({ globalSearch }: { globalSearch: string }) {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedDetail, setSelectedDetail] = useState<CandidateDetailResponse | null>(null);
  const [editStatus, setEditStatus] = useState('New');
  const [editNotes, setEditNotes] = useState('');
  const [editFollowUpAt, setEditFollowUpAt] = useState('');
  const [editFollowUpDone, setEditFollowUpDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState(EMPTY_ADD_FORM);
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const effectiveQuery = search || globalSearch;

  const loadCandidates = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (effectiveQuery.trim()) qs.set('q', effectiveQuery.trim());
      if (statusFilter) qs.set('status', statusFilter);
      const data = await apiRequest<Candidate[]>(`/api/admin/candidates?${qs.toString()}`);
      setCandidates(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCandidates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveQuery, statusFilter]);

  const openProfile = async (candidateId: number) => {
    const detail = await apiRequest<CandidateDetailResponse>(
      `/api/admin/candidates/${candidateId}`
    );
    setSelectedDetail(detail);
    setEditStatus(detail.candidate.status);
    setEditNotes(detail.candidate.session_notes || '');
    setEditFollowUpDone(detail.candidate.follow_up_done);
    setEditFollowUpAt(
      detail.candidate.follow_up_at ? detail.candidate.follow_up_at.slice(0, 16) : ''
    );
  };

  const saveCandidate = async () => {
    if (!selectedDetail) return;
    setSaving(true);
    try {
      await apiRequest(`/api/admin/candidates/${selectedDetail.candidate.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editStatus,
          session_notes: editNotes,
          follow_up_at: editFollowUpAt ? new Date(editFollowUpAt).toISOString() : null,
          follow_up_done: editFollowUpDone,
        }),
      });
      await openProfile(selectedDetail.candidate.id);
      await loadCandidates();
    } finally {
      setSaving(false);
    }
  };

  const deleteCandidate = async (candidate: Candidate) => {
    const confirmed = window.confirm(
      `Delete lead "${candidate.full_name}"?\n\nThis will permanently remove this candidate along with their linked enquiries, bookings, and payment records, and free any booked time slots.`
    );
    if (!confirmed) return;

    setDeletingId(candidate.id);
    try {
      await apiRequest(`/api/admin/candidates/${candidate.id}`, {
        method: 'DELETE',
      });
      if (selectedDetail?.candidate.id === candidate.id) {
        setSelectedDetail(null);
      }
      await loadCandidates();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Unable to delete lead.');
    } finally {
      setDeletingId(null);
    }
  };

  const openAddModal = () => {
    setAddForm(EMPTY_ADD_FORM);
    setAddError('');
    setShowAddModal(true);
  };

  const closeAddModal = () => {
    if (addSaving) return;
    setShowAddModal(false);
    setAddError('');
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');

    const fullName = addForm.full_name.trim();
    const phone = addForm.phone.trim();
    const email = addForm.email.trim();
    const education = addForm.education.trim();
    const careerProblem = addForm.career_problem.trim();

    if (fullName.length < 2) {
      setAddError('Full name must be at least 2 characters.');
      return;
    }
    if (phone.length < 8) {
      setAddError('Phone number must be at least 8 characters.');
      return;
    }
    if (!email || !email.includes('@')) {
      setAddError('Please enter a valid email address.');
      return;
    }
    if (education.length < 2) {
      setAddError('Qualification must be at least 2 characters.');
      return;
    }
    if (careerProblem.length < 10) {
      setAddError('Career concern must be at least 10 characters.');
      return;
    }

    setAddSaving(true);
    try {
      const created = await apiRequest<Candidate>('/api/admin/candidates', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName,
          phone,
          email,
          education,
          career_problem: careerProblem,
          service_interest: addForm.service_interest.trim() || 'One-to-One Live Career Guidance',
          source: addForm.source,
          status: addForm.status,
          follow_up_at: addForm.follow_up_at
            ? new Date(addForm.follow_up_at).toISOString()
            : null,
          follow_up_done: addForm.follow_up_done,
          session_notes: addForm.session_notes.trim(),
        }),
      });
      setShowAddModal(false);
      setAddForm(EMPTY_ADD_FORM);
      setSuccessMsg(
        `Lead "${created.full_name}" added successfully and recorded as an enquiry.`
      );
      await loadCandidates();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Unable to add lead.');
    } finally {
      setAddSaving(false);
    }
  };

  const buildWhatsappHref = (c: Candidate) => {
    const digits = c.phone.replace(/\D/g, '');
    const formatted = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${formatted}?text=${encodeURIComponent(
      `Hi ${c.full_name}, this is Chanchal from 9to5withChanchal regarding your career guidance enquiry.`
    )}`;
  };

  return (
    <div className="space-y-5">
      {/* Success Feedback */}
      {successMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="cursor-pointer rounded-full p-1 text-emerald-700 hover:bg-emerald-100"
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, email, qualification or problem..."
            className="w-full rounded-xl border border-[#e8ddec] bg-[var(--cream)] py-2.5 pl-9 pr-3 text-xs outline-none focus:border-[var(--purple-light)]"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#e8ddec] bg-[var(--cream)] px-3.5 py-2.5 text-xs font-semibold text-[var(--purple)] outline-none"
          >
            <option value="">All Lead Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--purple)] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[var(--purple-light)]"
          >
            <Plus size={15} /> Add Lead
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--cream)] text-[11px] font-bold uppercase tracking-wider text-[var(--purple)]">
              <tr>
                <th className="px-4 py-3.5">Candidate</th>
                <th className="px-4 py-3.5">Qualification</th>
                <th className="px-4 py-3.5">Career Concern</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Follow-up</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--muted)]">
                    Loading candidates...
                  </td>
                </tr>
              ) : candidates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--muted)]">
                    No matching candidates found.
                  </td>
                </tr>
              ) : (
                candidates.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--cream)]/60">
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[var(--purple)]">{c.full_name}</div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {c.phone} · {c.email}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[var(--text)]">{c.education}</td>
                    <td className="max-w-xs truncate px-4 py-3.5 text-[var(--muted)]">
                      {c.career_problem}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full bg-[var(--lavender-light)] px-2.5 py-1 text-[11px] font-bold text-[var(--purple)]">
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[11px]">
                      {c.follow_up_done ? (
                        <span className="font-semibold text-emerald-700">Done</span>
                      ) : c.follow_up_at ? (
                        <span className="font-semibold text-amber-700">
                          {new Date(c.follow_up_at).toLocaleDateString('en-IN')}
                        </span>
                      ) : (
                        <span className="text-[var(--muted)]">Pending</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={buildWhatsappHref(c)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                        >
                          <MessageCircle size={13} /> WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => openProfile(c.id)}
                          className="cursor-pointer rounded-lg bg-[var(--purple)] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[var(--purple-light)]"
                        >
                          Manage
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCandidate(c)}
                          disabled={deletingId === c.id}
                          title="Delete lead"
                          aria-label={`Delete ${c.full_name}`}
                          className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100 disabled:opacity-60"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Lead Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between border-b border-[var(--border)] pb-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-[var(--purple-light)]">
                  CANDIDATE CRM
                </div>
                <h3 className="font-display text-2xl font-bold text-[var(--purple)]">
                  Add New Lead
                </h3>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Creates a CRM lead and enquiry record. Automated booking reminder email is sent
                  unless status is Booked or Not Interested.
                </p>
              </div>
              <button
                type="button"
                onClick={closeAddModal}
                disabled={addSaving}
                className="cursor-pointer rounded-full p-2 text-[var(--muted)] hover:bg-[var(--cream)]"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddLead} className="space-y-4 text-xs">
              {addError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 font-semibold text-red-700">
                  {addError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[var(--purple)]">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    value={addForm.full_name}
                    onChange={(e) => setAddForm({ ...addForm, full_name: e.target.value })}
                    placeholder="e.g. Riya Sharma"
                    className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none focus:border-[var(--purple-light)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[var(--purple)]">
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={8}
                    maxLength={30}
                    value={addForm.phone}
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                    placeholder="e.g. 9876543210"
                    className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none focus:border-[var(--purple-light)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[var(--purple)]">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                    placeholder="e.g. riya@example.com"
                    className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none focus:border-[var(--purple-light)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[var(--purple)]">
                    Qualification / Education <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={addForm.education}
                    onChange={(e) => setAddForm({ ...addForm, education: e.target.value })}
                    placeholder="e.g. Graduate, Working Professional"
                    className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none focus:border-[var(--purple-light)]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[var(--purple)]">
                  Career Concern <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  maxLength={3000}
                  value={addForm.career_problem}
                  onChange={(e) => setAddForm({ ...addForm, career_problem: e.target.value })}
                  placeholder="Describe the candidate's career goal or problem (min 10 characters)..."
                  className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-3 outline-none focus:border-[var(--purple-light)]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[var(--purple)]">
                    Service Interest
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={addForm.service_interest}
                    onChange={(e) => setAddForm({ ...addForm, service_interest: e.target.value })}
                    placeholder="One-to-One Live Career Guidance"
                    className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none focus:border-[var(--purple-light)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[var(--purple)]">Lead Source</label>
                  <select
                    value={addForm.source}
                    onChange={(e) => setAddForm({ ...addForm, source: e.target.value })}
                    className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none"
                  >
                    {LEAD_SOURCES.map((src) => (
                      <option key={src.value} value={src.value}>
                        {src.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-[var(--purple)]">Lead Status</label>
                  <select
                    value={addForm.status}
                    onChange={(e) => setAddForm({ ...addForm, status: e.target.value })}
                    className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-[var(--purple)]">
                    Follow-up Reminder
                  </label>
                  <input
                    type="datetime-local"
                    value={addForm.follow_up_at}
                    onChange={(e) => setAddForm({ ...addForm, follow_up_at: e.target.value })}
                    className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--purple)]">
                <input
                  type="checkbox"
                  checked={addForm.follow_up_done}
                  onChange={(e) => setAddForm({ ...addForm, follow_up_done: e.target.checked })}
                  className="accent-[var(--purple)]"
                />
                Mark Follow-up Completed
              </label>

              <div>
                <label className="mb-1 block font-bold text-[var(--purple)]">
                  Internal Session Notes
                </label>
                <textarea
                  rows={2}
                  maxLength={5000}
                  value={addForm.session_notes}
                  onChange={(e) => setAddForm({ ...addForm, session_notes: e.target.value })}
                  placeholder="Optional notes from call, DM, or referral..."
                  className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-3 outline-none focus:border-[var(--purple-light)]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  onClick={closeAddModal}
                  disabled={addSaving}
                  className="cursor-pointer rounded-full border border-[var(--border)] px-5 py-2.5 font-bold text-[var(--purple)] hover:bg-[var(--cream)] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addSaving}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--purple)] px-5 py-2.5 font-bold text-white hover:bg-[var(--purple-light)] disabled:opacity-60"
                >
                  <Plus size={14} /> {addSaving ? 'Adding...' : 'Add Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Candidate Profile Drawer/Modal */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between border-b border-[var(--border)] pb-4">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-widest text-[var(--purple-light)]">
                  CANDIDATE PROFILE
                </div>
                <h3 className="font-display text-2xl font-bold text-[var(--purple)]">
                  {selectedDetail.candidate.full_name}
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  {selectedDetail.candidate.phone} · {selectedDetail.candidate.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="cursor-pointer rounded-full p-2 text-[var(--muted)] hover:bg-[var(--cream)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5 text-xs">
              <div className="rounded-xl bg-[var(--cream)] p-4">
                <div className="font-bold text-[var(--purple)]">
                  Education: {selectedDetail.candidate.education}
                </div>
                <div className="mt-2 font-bold text-[var(--purple)]">Career Concern:</div>
                <p className="mt-1 text-[var(--text)]">{selectedDetail.candidate.career_problem}</p>
              </div>

              <div className="grid gap-3 rounded-xl border border-[var(--border)] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-bold text-[var(--purple)]">Lead Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[var(--purple)]">
                      Follow-up Reminder
                    </label>
                    <input
                      type="datetime-local"
                      value={editFollowUpAt}
                      onChange={(e) => setEditFollowUpAt(e.target.value)}
                      className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 outline-none"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--purple)]">
                  <input
                    type="checkbox"
                    checked={editFollowUpDone}
                    onChange={(e) => setEditFollowUpDone(e.target.checked)}
                    className="accent-[var(--purple)]"
                  />
                  Mark Follow-up Completed
                </label>

                <div>
                  <label className="mb-1 block font-bold text-[var(--purple)]">
                    Internal Session Notes
                  </label>
                  <textarea
                    rows={4}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Add session notes, action items, or call outcomes..."
                    className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-3 outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={saveCandidate}
                    className="cursor-pointer rounded-full bg-[var(--purple)] px-5 py-2.5 font-bold text-white hover:bg-[var(--purple-light)]"
                  >
                    {saving ? 'Saving...' : 'Save CRM Updates'}
                  </button>
                  <a
                    href={buildWhatsappHref(selectedDetail.candidate)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2.5 font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle size={14} /> Message on WhatsApp
                  </a>
                  <button
                    type="button"
                    disabled={deletingId === selectedDetail.candidate.id}
                    onClick={() => deleteCandidate(selectedDetail.candidate)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2.5 font-bold text-red-600 hover:bg-red-100 disabled:opacity-60 sm:ml-auto"
                  >
                    <Trash2 size={14} />
                    {deletingId === selectedDetail.candidate.id ? 'Deleting...' : 'Delete Lead'}
                  </button>
                </div>
              </div>

              {/* Booking History */}
              <div>
                <h4 className="mb-2 font-bold text-[var(--purple)]">
                  Booking History ({selectedDetail.bookings.length})
                </h4>
                {selectedDetail.bookings.length === 0 ? (
                  <p className="text-[var(--muted)]">No bookings yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedDetail.bookings.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3"
                      >
                        <div>
                          <div className="font-bold text-[var(--purple)]">{b.service_name}</div>
                          <div className="text-[var(--muted)]">
                            {b.slot?.slot_date} · {b.slot?.start_time}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {b.meet_room_code && b.status !== 'Cancelled' && (
                            <Link
                              to={`/meet/${b.meet_room_code}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                            >
                              <Video size={12} /> Meet
                            </Link>
                          )}
                          <span className="rounded-full bg-[var(--lavender-light)] px-2.5 py-1 font-bold text-[var(--purple)]">
                            {b.status} · ₹{b.amount_inr}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Payment History */}
              <div>
                <h4 className="mb-2 font-bold text-[var(--purple)]">
                  Payment History ({selectedDetail.payments.length})
                </h4>
                {selectedDetail.payments.length === 0 ? (
                  <p className="text-[var(--muted)]">No payment attempts yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedDetail.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3"
                      >
                        <div>
                          <div className="font-bold text-[var(--purple)]">
                            {p.razorpay_payment_id || p.razorpay_order_id}
                          </div>
                          <div className="text-[var(--muted)]">
                            {new Date(p.created_at).toLocaleString('en-IN')}
                          </div>
                        </div>
                        <span className="font-bold text-[var(--purple)]">
                          ₹{p.amount_inr} ({p.status})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
