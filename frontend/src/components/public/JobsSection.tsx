import { useEffect, useMemo, useState } from 'react';
import { Briefcase, ExternalLink, Film, GraduationCap, MapPin, Play, Search, X } from 'lucide-react';
import { JobVacancy, SiteSettings } from '../../types';
import { DEFAULT_REEL_COVERS } from '../../data/plans';
import { formatDateDisplay, getInstagramEmbedUrl, isSafeHttpUrl } from '../../lib/formatters';
import { Reveal } from './Reveal';

interface JobsSectionProps {
  jobs: JobVacancy[];
  settings: SiteSettings;
}

export function JobsSection({ jobs, settings }: JobsSectionProps) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<string>('all');
  const [activeReelJob, setActiveReelJob] = useState<JobVacancy | null>(null);

  useEffect(() => {
    if (!activeReelJob) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveReelJob(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [activeReelJob]);

  const topLocations = useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of jobs) {
      const loc = (job.job_location || '').trim();
      if (!loc) continue;
      counts.set(loc, (counts.get(loc) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([loc]) => loc);
  }, [jobs]);

  const hasAnyReel = useMemo(
    () => jobs.some((job) => isSafeHttpUrl(job.instagram_reel_link)),
    [jobs]
  );

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (filterMode === 'reel' && !isSafeHttpUrl(job.instagram_reel_link)) return false;
      if (
        filterMode !== 'all' &&
        filterMode !== 'reel' &&
        job.job_location.trim().toLowerCase() !== filterMode.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return [job.job_title, job.company_name, job.job_location, job.eligibility, job.job_description]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [jobs, search, filterMode]);

  const instagramHref = isSafeHttpUrl(settings.instagram_url)
    ? settings.instagram_url
    : 'https://www.instagram.com/9to5withchanchal/';

  const openReelForJob = (job: JobVacancy) => {
    const embedUrl = getInstagramEmbedUrl(job.instagram_reel_link);
    if (embedUrl) {
      setActiveReelJob(job);
    } else if (isSafeHttpUrl(job.instagram_reel_link)) {
      window.open(job.instagram_reel_link, '_blank', 'noopener,noreferrer');
    }
  };

  const activeEmbedUrl = activeReelJob ? getInstagramEmbedUrl(activeReelJob.instagram_reel_link) : null;

  return (
    <section id="jobs" className="bg-[var(--ivory)] py-16 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--gold-text)]">
              CAREER OPPORTUNITIES
            </p>
            <h2
              className="font-display text-3xl font-semibold tracking-tight text-[var(--navy)] sm:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Latest Job Updates &amp; Instagram Reels
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[var(--muted)]">
              Genuine fresher openings, walk-ins, and hiring reels curated by {settings.brand_name}.
            </p>
          </div>

          {jobs.length > 0 && (
            <div className="relative w-full md:w-72">
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search role, company, city..."
                aria-label="Search job updates"
                className="w-full rounded-xl border border-[var(--border)] bg-white py-2.5 pl-10 pr-9 text-sm text-[var(--navy)] outline-none transition focus:border-[var(--gold)]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-[var(--muted)] hover:bg-[var(--ivory)] hover:text-[var(--navy)]"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}
        </Reveal>

        {/* Quick Filter Chips */}
        {jobs.length > 1 && (hasAnyReel || topLocations.length > 1) && (
          <div className="no-scrollbar mb-7 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                filterMode === 'all'
                  ? 'border-[var(--navy)] bg-[var(--navy)] text-white'
                  : 'border-[var(--border)] bg-white text-[var(--charcoal)] hover:border-[var(--gold)]'
              }`}
            >
              All ({jobs.length})
            </button>
            {hasAnyReel && (
              <button
                type="button"
                onClick={() => setFilterMode('reel')}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  filterMode === 'reel'
                    ? 'border-[var(--navy)] bg-[var(--navy)] text-white'
                    : 'border-[var(--border)] bg-white text-[var(--charcoal)] hover:border-[var(--gold)]'
                }`}
              >
                <Film size={12} />
                With Reel
              </button>
            )}
            {topLocations.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setFilterMode(loc)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  filterMode === loc
                    ? 'border-[var(--navy)] bg-[var(--navy)] text-white'
                    : 'border-[var(--border)] bg-white text-[var(--charcoal)] hover:border-[var(--gold)]'
                }`}
              >
                <MapPin size={11} />
                {loc}
              </button>
            ))}
          </div>
        )}

        {jobs.length === 0 && (
          <div className="editorial-shadow rounded-2xl border border-[var(--border)] bg-white p-8 text-center text-sm text-[var(--muted)]">
            New verified fresher &amp; graduate job updates are added regularly. Follow{' '}
            <strong className="text-[var(--navy)]">@9to5withChanchal</strong> on Instagram below for
            daily hiring reels.
          </div>
        )}

        {jobs.length > 0 && filteredJobs.length === 0 && (
          <div className="editorial-shadow rounded-2xl border border-[var(--border)] bg-white p-10 text-center text-sm text-[var(--muted)]">
            No published vacancies match your current search or filter.{' '}
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilterMode('all');
              }}
              className="ml-1 cursor-pointer font-bold text-[var(--navy)] underline decoration-[var(--gold)] underline-offset-2"
            >
              Reset filters
            </button>
          </div>
        )}

        {filteredJobs.length > 0 && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredJobs.map((job, idx) => {
              const coverImg = DEFAULT_REEL_COVERS[idx % DEFAULT_REEL_COVERS.length];
              const hasReel = isSafeHttpUrl(job.instagram_reel_link);
              return (
                <Reveal key={job.id} delayMs={idx * 50}>
                  <article className="editorial-shadow group flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border)] bg-white transition duration-300 hover:-translate-y-1 hover:border-[var(--gold)]">
                    <div>
                      <div className="relative h-48 overflow-hidden bg-[var(--navy)]">
                        <img
                          src={coverImg}
                          alt={`${job.job_title} at ${job.company_name}`}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[var(--navy)]/95 via-[var(--navy)]/45 to-transparent" />
                        <div className="absolute left-4 right-4 top-4 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[var(--navy)] shadow-xs">
                            <Briefcase size={12} className="text-[var(--gold-text)]" />
                            {job.company_name}
                          </span>
                          {hasReel && (
                            <button
                              type="button"
                              onClick={() => openReelForJob(job)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--gold)] px-3 py-1 text-[11px] font-extrabold text-[var(--navy)] shadow-sm transition hover:brightness-105"
                            >
                              <Play size={11} className="fill-current" />
                              Job Reel
                            </button>
                          )}
                        </div>
                        <div className="absolute bottom-4 left-4 right-4 text-white">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--gold)]">
                            <MapPin size={12} />
                            {job.job_location}
                          </div>
                          <h3 className="font-display mt-1 text-lg font-semibold leading-snug text-white">
                            {job.job_title}
                          </h3>
                        </div>
                      </div>

                      <div className="space-y-2.5 p-5 text-xs text-[var(--muted)]">
                        <div className="flex items-start gap-2">
                          <GraduationCap size={15} className="mt-0.5 shrink-0 text-[var(--navy)]" />
                          <span>
                            <strong className="text-[var(--navy)]">Eligibility:</strong>{' '}
                            {job.eligibility}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          {job.experience_required && (
                            <span>
                              <strong className="text-[var(--navy)]">Experience:</strong>{' '}
                              {job.experience_required}
                            </span>
                          )}
                          {job.salary && (
                            <span className="font-mono-num rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                              {job.salary}
                            </span>
                          )}
                        </div>
                        {job.job_description && (
                          <p className="pt-1 text-xs leading-relaxed text-[var(--muted)]">
                            {job.job_description}
                          </p>
                        )}
                        {job.expiry_date && (
                          <div className="tabular-nums pt-1 text-[11px] font-medium text-[var(--muted)]">
                            Apply before {formatDateDisplay(job.expiry_date)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 border-t border-[var(--border)] px-5 pb-5 pt-3.5">
                      {isSafeHttpUrl(job.application_link) && (
                        <a
                          href={job.application_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--navy)] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[var(--navy-light)]"
                        >
                          Apply Now <ExternalLink size={13} />
                        </a>
                      )}
                      {hasReel && (
                        <button
                          type="button"
                          onClick={() => openReelForJob(job)}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--lavender-mid)] bg-[var(--lavender)] px-4 py-2.5 text-xs font-bold text-[var(--navy)] transition hover:border-[var(--gold)]"
                        >
                          <Film size={13} className="text-[var(--navy)]" />
                          Watch Reel
                        </button>
                      )}
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        )}

        <Reveal className="mt-9">
          <div className="editorial-shadow flex flex-col items-stretch justify-between gap-5 rounded-2xl border border-[var(--border)] bg-white p-6 md:flex-row md:items-center md:p-8">
            <div>
              <h3 className="font-display mb-1.5 text-lg font-semibold text-[var(--navy)]">
                Follow @9to5withChanchal for Daily Job Reels
              </h3>
              <p className="text-xs text-[var(--muted)] md:text-sm">
                Stay updated on fresher openings, walk-ins, eligibility details, and direct apply
                links.
              </p>
            </div>

            <a
              href={instagramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--navy)] px-6 py-3 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:bg-[var(--navy-light)]"
            >
              View Instagram →
            </a>
          </div>
        </Reveal>
      </div>

      {/* Embedded Instagram Reel Modal */}
      {activeReelJob && activeEmbedUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--navy)]/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeReelJob.job_title} Instagram Reel`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveReelJob(null);
          }}
        >
          <div className="animate-modal-in relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--ivory)] px-5 py-3.5">
              <div className="min-w-0 pr-3">
                <div className="truncate text-[11px] font-bold uppercase tracking-wider text-[var(--gold-text)]">
                  {activeReelJob.company_name} · Job Reel
                </div>
                <h3 className="font-display truncate text-base font-semibold text-[var(--navy)]">
                  {activeReelJob.job_title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveReelJob(null)}
                aria-label="Close reel"
                className="shrink-0 cursor-pointer rounded-xl border border-[var(--border)] bg-white p-2 text-[var(--muted)] hover:text-[var(--navy)]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-[var(--ivory)] p-3">
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white">
                <iframe
                  src={activeEmbedUrl}
                  title={`${activeReelJob.job_title} Reel`}
                  className="h-[460px] w-full border-0"
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--border)] bg-white px-5 py-3.5">
              {isSafeHttpUrl(activeReelJob.application_link) && (
                <a
                  href={activeReelJob.application_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--navy-light)]"
                >
                  Apply Now <ExternalLink size={13} />
                </a>
              )}
              <a
                href={activeReelJob.instagram_reel_link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-4 py-2.5 text-xs font-bold text-[var(--navy)] hover:border-[var(--gold)]"
              >
                Open on Instagram <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
