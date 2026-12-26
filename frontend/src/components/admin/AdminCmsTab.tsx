import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { apiRequest, resolveAssetUrl } from '../../api/client';
import { DEFAULT_CHANCHAL_PORTRAIT } from '../../data/plans';
import { FaqItem, ServiceItem, SiteSettings } from '../../types';

interface CmsResponse {
  settings: SiteSettings;
  services: ServiceItem[];
  faqs: FaqItem[];
}

export function AdminCmsTab() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // New Service
  const [newSvcIcon, setNewSvcIcon] = useState('✨');
  const [newSvcTitle, setNewSvcTitle] = useState('');
  const [newSvcDesc, setNewSvcDesc] = useState('');

  // New FAQ
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  const loadCms = async () => {
    const res = await apiRequest<CmsResponse>('/api/admin/cms');
    setSettings(res.settings);
    setServices(res.services);
    setFaqs(res.faqs);
  };

  useEffect(() => {
    loadCms();
  }, []);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const updated = await apiRequest<SiteSettings>('/api/admin/cms/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      setSettings(updated);
      setFeedback('Website content & settings saved!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save website settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    field: 'profile_photo_url' | 'logo_url'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !settings) return;
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiRequest<{ url: string }>('/api/admin/cms/upload', {
      method: 'POST',
      body: formData,
    });
    const updated = { ...settings, [field]: res.url };
    setSettings(updated);
    await apiRequest('/api/admin/cms/settings', {
      method: 'PATCH',
      body: JSON.stringify({ [field]: res.url }),
    });
    setFeedback('Image uploaded and published!');
  };

  const addService = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/cms/services', {
      method: 'POST',
      body: JSON.stringify({
        icon: newSvcIcon,
        title: newSvcTitle,
        description: newSvcDesc,
        sort_order: services.length,
        is_active: true,
      }),
    });
    setNewSvcTitle('');
    setNewSvcDesc('');
    await loadCms();
  };

  const toggleService = async (s: ServiceItem) => {
    await apiRequest(`/api/admin/cms/services/${s.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        icon: s.icon,
        title: s.title,
        description: s.description,
        sort_order: s.sort_order,
        is_active: !s.is_active,
      }),
    });
    await loadCms();
  };

  const deleteService = async (id: number) => {
    await apiRequest(`/api/admin/cms/services/${id}`, { method: 'DELETE' });
    await loadCms();
  };

  const addFaq = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/cms/faqs', {
      method: 'POST',
      body: JSON.stringify({
        question: newFaqQ,
        answer: newFaqA,
        sort_order: faqs.length,
        is_active: true,
      }),
    });
    setNewFaqQ('');
    setNewFaqA('');
    await loadCms();
  };

  const deleteFaq = async (id: number) => {
    await apiRequest(`/api/admin/cms/faqs/${id}`, { method: 'DELETE' });
    await loadCms();
  };

  if (!settings) {
    return <div className="py-8 text-center text-sm text-[var(--muted)]">Loading CMS...</div>;
  }

  return (
    <div className="space-y-6 text-xs">
      {feedback && (
        <div className="rounded-xl bg-emerald-50 px-4 py-3 font-semibold text-emerald-800">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Brand Photos & General Content */}
      <form
        onSubmit={handleSaveSettings}
        className="space-y-5 rounded-2xl border border-[var(--border)] bg-white p-5"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div>
            <h3 className="text-base font-bold text-[var(--purple)]">
              Website Content, Pricing &amp; Media
            </h3>
            <p className="text-[var(--muted)]">
              Update homepage text, Chanchal&apos;s portrait, session fees, WhatsApp &amp; policies.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer rounded-full bg-[var(--purple)] px-6 py-2.5 font-bold text-white"
          >
            {saving ? 'Saving...' : 'Save Content'}
          </button>
        </div>

        {/* Image Uploads */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex items-center gap-4 rounded-xl bg-[var(--cream)] p-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-[var(--lavender)]">
              <img
                src={
                  settings.profile_photo_url
                    ? resolveAssetUrl(settings.profile_photo_url)
                    : DEFAULT_CHANCHAL_PORTRAIT
                }
                alt="Chanchal"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div>
              <div className="font-bold text-[var(--purple)]">Chanchal&apos;s Profile Photo</div>
              <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-bold text-[var(--purple)] shadow-xs">
                <Upload size={13} /> Upload Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleUpload(e, 'profile_photo_url')}
                />
              </label>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-xl bg-[var(--cream)] p-4">
            <div className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#261935] p-2 text-white">
              {settings.logo_url ? (
                <img
                  src={resolveAssetUrl(settings.logo_url)}
                  alt="Logo"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-[11px] font-bold">Default Logo</span>
              )}
            </div>
            <div>
              <div className="font-bold text-[var(--purple)]">Navbar Logo (Optional)</div>
              <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-bold text-[var(--purple)] shadow-xs">
                <Upload size={13} /> Upload Logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleUpload(e, 'logo_url')}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Text & Pricing Fields */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block font-bold">Hero Tag</label>
            <input
              value={settings.hero_tag}
              onChange={(e) => setSettings({ ...settings, hero_tag: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Hero Main Heading</label>
            <input
              value={settings.hero_heading}
              onChange={(e) => setSettings({ ...settings, hero_heading: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-bold">Hero Description</label>
            <textarea
              rows={2}
              value={settings.hero_description}
              onChange={(e) => setSettings({ ...settings, hero_description: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-3"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold">Standard Pack Charge (INR ₹)</label>
            <input
              type="number"
              min={1}
              value={settings.session_charge_inr}
              onChange={(e) =>
                setSettings({ ...settings, session_charge_inr: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Session Duration (Minutes)</label>
            <input
              type="number"
              min={15}
              value={settings.session_duration_minutes}
              onChange={(e) =>
                setSettings({ ...settings, session_duration_minutes: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold">WhatsApp Number (with 91 country code)</label>
            <input
              value={settings.whatsapp_number}
              onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
              placeholder="9198XXXXXXXX"
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Contact Email</label>
            <input
              type="email"
              value={settings.contact_email}
              onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold">UPI ID (for QR Code Payments)</label>
            <input
              value={settings.upi_id || ''}
              onChange={(e) => setSettings({ ...settings, upi_id: e.target.value })}
              placeholder="e.g. chanchal@okicici"
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">UPI Payee Display Name</label>
            <input
              value={settings.upi_payee_name || ''}
              onChange={(e) => setSettings({ ...settings, upi_payee_name: e.target.value })}
              placeholder="9to5withChanchal"
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold">Instagram URL</label>
            <input
              value={settings.instagram_url}
              onChange={(e) => setSettings({ ...settings, instagram_url: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-bold">Motivation Banner Heading</label>
            <input
              value={settings.motivation_heading}
              onChange={(e) => setSettings({ ...settings, motivation_heading: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block font-bold">Default Live Video Session Instructions</label>
            <textarea
              rows={2}
              value={settings.default_meet_instructions}
              onChange={(e) =>
                setSettings({ ...settings, default_meet_instructions: e.target.value })
              }
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-3"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-bold">Cancellation &amp; Rescheduling Policy</label>
            <textarea
              rows={2}
              value={settings.cancellation_policy}
              onChange={(e) => setSettings({ ...settings, cancellation_policy: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-3"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-bold">Privacy Policy</label>
            <textarea
              rows={3}
              value={settings.privacy_policy}
              onChange={(e) => setSettings({ ...settings, privacy_policy: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-3"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block font-bold">Terms of Service</label>
            <textarea
              rows={3}
              value={settings.terms_of_service}
              onChange={(e) => setSettings({ ...settings, terms_of_service: e.target.value })}
              className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] p-3"
            />
          </div>
        </div>
      </form>

      {/* Services Management */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-4">
        <h3 className="text-sm font-bold text-[var(--purple)]">Services ({services.length})</h3>
        <div className="space-y-2">
          {services.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-[var(--cream)] px-4 py-3"
            >
              <div>
                <div className="font-bold text-[var(--purple)]">
                  {s.icon} {s.title}
                </div>
                <div className="text-[var(--muted)]">{s.description}</div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleService(s)}
                  className="cursor-pointer rounded-lg bg-white px-2.5 py-1 font-bold text-[var(--purple)]"
                >
                  {s.is_active ? 'Active' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteService(s.id)}
                  className="cursor-pointer rounded-lg p-1 text-red-600"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={addService} className="grid gap-2 border-t border-[var(--border)] pt-4 sm:grid-cols-[80px_1fr_2fr_auto]">
          <input
            value={newSvcIcon}
            onChange={(e) => setNewSvcIcon(e.target.value)}
            placeholder="Icon"
            className="rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2 text-center"
          />
          <input
            required
            value={newSvcTitle}
            onChange={(e) => setNewSvcTitle(e.target.value)}
            placeholder="Service title"
            className="rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
          />
          <input
            required
            value={newSvcDesc}
            onChange={(e) => setNewSvcDesc(e.target.value)}
            placeholder="Short description"
            className="rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
          />
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--purple)] px-4 py-2 font-bold text-white"
          >
            <Plus size={13} /> Add
          </button>
        </form>
      </div>

      {/* FAQs Management */}
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5 space-y-4">
        <h3 className="text-sm font-bold text-[var(--purple)]">FAQs ({faqs.length})</h3>
        <div className="space-y-2">
          {faqs.map((f) => (
            <div
              key={f.id}
              className="flex items-start justify-between gap-3 rounded-xl bg-[var(--cream)] px-4 py-3"
            >
              <div>
                <div className="font-bold text-[var(--purple)]">{f.question}</div>
                <div className="text-[var(--muted)]">{f.answer}</div>
              </div>
              <button
                type="button"
                onClick={() => deleteFaq(f.id)}
                className="cursor-pointer rounded-lg p-1 text-red-600"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={addFaq} className="grid gap-2 border-t border-[var(--border)] pt-4 sm:grid-cols-[1fr_2fr_auto]">
          <input
            required
            value={newFaqQ}
            onChange={(e) => setNewFaqQ(e.target.value)}
            placeholder="Question"
            className="rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
          />
          <input
            required
            value={newFaqA}
            onChange={(e) => setNewFaqA(e.target.value)}
            placeholder="Answer"
            className="rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
          />
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--purple)] px-4 py-2 font-bold text-white"
          >
            <Plus size={13} /> Add FAQ
          </button>
        </form>
      </div>
    </div>
  );
}
