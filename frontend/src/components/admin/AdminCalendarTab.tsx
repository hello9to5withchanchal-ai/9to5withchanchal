import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Copy, Plus, Trash2, Video } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Booking, TimeSlot } from '../../types';

export function AdminCalendarTab() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [rangeFilter, setRangeFilter] = useState<'all' | 'daily' | 'weekly' | 'monthly'>('all');
  const [statusFilter, setStatusFilter] = useState('');

  // Single slot form
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('12:00');
  const [duration, setDuration] = useState(30);

  // Bulk generator form
  const [bulkStart, setBulkStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [bulkEnd, setBulkEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 6);
    return d.toISOString().slice(0, 10);
  });
  const [bulkTimes, setBulkTimes] = useState(
    '12:00, 13:00, 14:00, 15:00, 16:00, 17:00, 18:00, 19:00, 20:00, 21:00'
  );

  // Booking editor modal
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [meetLink, setMeetLink] = useState('');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingStatus, setBookingStatus] = useState('Confirmed');
  const [rescheduleSlotId, setRescheduleSlotId] = useState<number | ''>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = async () => {
    const [bData, sData] = await Promise.all([
      apiRequest<Booking[]>(
        `/api/admin/bookings${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''}`
      ),
      apiRequest<TimeSlot[]>('/api/admin/slots'),
    ]);
    setBookings(bData);
    setSlots(sData);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const filteredBookings = useMemo(() => {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    return bookings.filter((b) => {
      if (!b.slot || rangeFilter === 'all') return true;
      const dStr = b.slot.slot_date;
      if (rangeFilter === 'daily') return dStr === todayStr;
      if (rangeFilter === 'weekly') {
        const diff =
          (new Date(`${dStr}T00:00:00`).getTime() - new Date(`${todayStr}T00:00:00`).getTime()) /
          (1000 * 60 * 60 * 24);
        return diff >= 0 && diff <= 7;
      }
      if (rangeFilter === 'monthly') {
        return dStr.slice(0, 7) === todayStr.slice(0, 7);
      }
      return true;
    });
  }, [bookings, rangeFilter]);

  const openSlots = useMemo(
    () => slots.filter((s) => s.is_available && !s.is_booked),
    [slots]
  );

  const handleAddSingleSlot = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const [hh, mm] = startTime.split(':').map(Number);
    const totalMins = hh * 60 + mm + duration;
    const endH = String(Math.floor(totalMins / 60) % 24).padStart(2, '0');
    const endM = String(totalMins % 60).padStart(2, '0');

    try {
      await apiRequest('/api/admin/slots', {
        method: 'POST',
        body: JSON.stringify({
          slot_date: slotDate,
          start_time: startTime,
          end_time: `${endH}:${endM}`,
          duration_minutes: duration,
          is_available: true,
        }),
      });
      setFeedback('Time slot added.');
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to add slot.');
    }
  };

  const handleBulkSlots = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const times = bulkTimes
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    try {
      const res = await apiRequest<{ created: number; skipped?: number }>('/api/admin/slots/bulk', {
        method: 'POST',
        body: JSON.stringify({
          start_date: bulkStart,
          end_date: bulkEnd,
          times,
          duration_minutes: duration,
        }),
      });
      setFeedback(
        res.skipped
          ? `Created ${res.created} time slots (${res.skipped} skipped due to existing slots or < 30-min buffer gap).`
          : `Created ${res.created} new time slots.`
      );
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Bulk slot creation failed.');
    }
  };

  const toggleSlot = async (slot: TimeSlot) => {
    await apiRequest(`/api/admin/slots/${slot.id}?is_available=${!slot.is_available}`, {
      method: 'PATCH',
    });
    await loadData();
  };

  const deleteSlot = async (slotId: number) => {
    try {
      await apiRequest(`/api/admin/slots/${slotId}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Cannot delete slot.');
    }
  };

  const saveBookingChanges = async () => {
    if (!editingBooking) return;
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/bookings/${editingBooking.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: bookingStatus,
          meet_link: meetLink,
          notes: bookingNotes,
          slot_id: rescheduleSlotId ? Number(rescheduleSlotId) : undefined,
        }),
      });
      setEditingBooking(null);
      setFeedback('Booking updated.');
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update booking.');
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-xl bg-[var(--lavender-light)] px-4 py-3 text-xs font-semibold text-[var(--purple)]">
          {feedback}
        </div>
      )}

      {/* Bookings List */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-[var(--purple)]">Session Bookings</h3>
            <p className="text-xs text-[var(--muted)]">
              Join live in-app video sessions, reschedule slots, or mark sessions completed.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['all', 'daily', 'weekly', 'monthly'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRangeFilter(r)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold capitalize ${
                  rangeFilter === r
                    ? 'bg-[var(--purple)] text-white'
                    : 'bg-[var(--cream)] text-[var(--purple)]'
                }`}
              >
                {r}
              </button>
            ))}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-full border border-[var(--border)] bg-[var(--cream)] px-3 py-1.5 text-xs font-bold text-[var(--purple)]"
            >
              <option value="">All Statuses</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Pending">Pending</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--cream)] text-[11px] font-bold uppercase text-[var(--purple)]">
              <tr>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Service &amp; Fee</th>
                <th className="px-4 py-3">Live Meet Room</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--muted)]">
                    No bookings in this view.
                  </td>
                </tr>
              ) : (
                filteredBookings.map((b) => {
                  const isPremium =
                    b.amount_inr >= 249 || b.service_name.toLowerCase().includes('premium');
                  const effDuration = b.slot
                    ? isPremium
                      ? Math.max(b.slot.duration_minutes, 60)
                      : b.slot.duration_minutes
                    : isPremium
                    ? 60
                    : 30;
                  const effEnd = b.slot
                    ? (() => {
                        const [sh, sm] = b.slot.start_time.split(':').map(Number);
                        const total = sh * 60 + sm + effDuration;
                        return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(
                          total % 60
                        ).padStart(2, '0')}`;
                      })()
                    : '';
                  return (
                  <tr key={b.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[var(--purple)]">{b.candidate?.full_name}</div>
                      <div className="text-[11px] text-[var(--muted)]">{b.candidate?.phone}</div>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <div>
                        {b.slot?.slot_date} · {b.slot?.start_time}–{effEnd}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">{effDuration} mins</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{b.service_name}</div>
                      <div className="font-bold text-[var(--purple)]">₹{b.amount_inr}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {b.meet_room_code && b.status !== 'Cancelled' && (
                          <>
                            <Link
                              to={`/meet/${b.meet_room_code}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              <Video size={12} /> Join Meet
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(
                                  `${window.location.origin}/meet/${b.meet_room_code}`
                                );
                                setFeedback(`Copied Meet link for Booking #${b.id}!`);
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--cream)] px-2 py-1 text-[11px] font-bold text-[var(--purple)]"
                              title="Copy candidate meet link"
                            >
                              <Copy size={11} /> Copy
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          b.status === 'Confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.status === 'Completed'
                            ? 'bg-indigo-100 text-indigo-800'
                            : b.status === 'Cancelled'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBooking(b);
                          setMeetLink(b.meet_link || '');
                          setBookingNotes(b.notes || '');
                          setBookingStatus(b.status);
                          setRescheduleSlotId('');
                        }}
                        className="cursor-pointer rounded-lg bg-[var(--purple)] px-3 py-1.5 text-[11px] font-bold text-white"
                      >
                        Edit / Meet
                      </button>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slot Management */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleAddSingleSlot}
          className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3 text-xs"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--purple)]">
            <Plus size={16} /> Add Single Time Slot
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-bold">Date</label>
              <input
                type="date"
                required
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-2.5 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold">Start Time</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-2.5 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold">Duration (min)</label>
              <input
                type="number"
                min={15}
                max={180}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-2.5 py-2"
              />
            </div>
          </div>
          <button
            type="submit"
            className="cursor-pointer rounded-full bg-[var(--purple)] px-5 py-2 font-bold text-white"
          >
            Add Slot
          </button>
        </form>

        <form
          onSubmit={handleBulkSlots}
          className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-3 text-xs"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--purple)]">
            <Calendar size={16} /> Bulk Generate Slots
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-bold">From Date</label>
              <input
                type="date"
                required
                value={bulkStart}
                onChange={(e) => setBulkStart(e.target.value)}
                className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-2.5 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold">To Date</label>
              <input
                type="date"
                required
                value={bulkEnd}
                onChange={(e) => setBulkEnd(e.target.value)}
                className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-2.5 py-2"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-bold">Times (24h comma-separated)</label>
            <input
              type="text"
              value={bulkTimes}
              onChange={(e) => setBulkTimes(e.target.value)}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="cursor-pointer rounded-full bg-[var(--purple)] px-5 py-2 font-bold text-white"
          >
            Generate Slots
          </button>
        </form>
      </div>

      {/* Existing Slots List */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h3 className="mb-3 text-sm font-bold text-[var(--purple)]">
          All Calendar Slots ({slots.length})
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                slot.is_booked
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : slot.is_available
                  ? 'border-[var(--border)] bg-[var(--cream)]'
                  : 'border-gray-200 bg-gray-100 opacity-70'
              }`}
            >
              <div>
                <div className="font-bold text-[var(--purple)]">{slot.slot_date}</div>
                <div className="text-[var(--muted)]">
                  {slot.start_time}–{slot.end_time}
                </div>
                <div className="mt-0.5 text-[10px] font-bold">
                  {slot.is_booked ? 'Booked' : slot.is_available ? 'Open' : 'Blocked'}
                </div>
              </div>
              {!slot.is_booked && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleSlot(slot)}
                    className="cursor-pointer rounded-lg border border-[var(--border)] bg-white px-2 py-1 text-[10px] font-bold text-[var(--purple)]"
                  >
                    {slot.is_available ? 'Block' : 'Open'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSlot(slot.id)}
                    className="cursor-pointer rounded-lg p-1 text-red-600 hover:bg-red-50"
                    title="Delete slot"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Booking Edit Modal */}
      {editingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl text-xs space-y-4">
            <h3 className="font-display text-xl font-bold text-[var(--purple)]">
              Manage Booking #{editingBooking.id}
            </h3>
            <p className="text-[var(--muted)]">
              Candidate: <strong>{editingBooking.candidate?.full_name}</strong>
            </p>

            <div>
              <label className="mb-1 block font-bold text-[var(--purple)]">Status</label>
              <select
                value={bookingStatus}
                onChange={(e) => setBookingStatus(e.target.value)}
                className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
              >
                <option value="Pending">Pending</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-[var(--purple)]">
                Reschedule to Another Open Slot (Optional)
              </label>
              <select
                value={rescheduleSlotId}
                onChange={(e) => setRescheduleSlotId(e.target.value ? Number(e.target.value) : '')}
                className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
              >
                <option value="">Keep current slot ({editingBooking.slot?.slot_date} · {editingBooking.slot?.start_time})</option>
                {openSlots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.slot_date} · {s.start_time}–{s.end_time}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-[var(--purple)]">
                Custom Meet Link (Optional — leave blank for in-app room)
              </label>
              <input
                type="url"
                value={meetLink}
                onChange={(e) => setMeetLink(e.target.value)}
                placeholder="https://meet.google.com/... (optional)"
                className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[var(--purple)]">
                Internal Booking Notes
              </label>
              <textarea
                rows={2}
                value={bookingNotes}
                onChange={(e) => setBookingNotes(e.target.value)}
                placeholder="Session notes or reschedule reason..."
                className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-2.5"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                className="cursor-pointer rounded-full border border-[var(--border)] px-4 py-2 font-bold text-[var(--purple)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveBookingChanges}
                className="cursor-pointer rounded-full bg-[var(--purple)] px-5 py-2 font-bold text-white"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
