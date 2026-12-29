import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  CalendarDays,
  CreditCard,
  ExternalLink,
  FileEdit,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Search,
  Settings,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, clearAdminToken } from '../api/client';
import brandLogoImg from '../assets/images/brand_logo.webp';
import { AnalyticsData, NotificationItem } from '../types';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminCandidatesTab } from '../components/admin/AdminCandidatesTab';
import { AdminUsersTab } from '../components/admin/AdminUsersTab';
import { AdminCalendarTab } from '../components/admin/AdminCalendarTab';
import { AdminPaymentsTab } from '../components/admin/AdminPaymentsTab';
import { AdminJobsTab } from '../components/admin/AdminJobsTab';
import { AdminTestimonialsTab } from '../components/admin/AdminTestimonialsTab';
import { AdminCmsTab } from '../components/admin/AdminCmsTab';
import {
  AdminNotificationsTab,
  AdminSettingsTab,
} from '../components/admin/AdminNotificationsAndSettingsTab';

interface AdminUser {
  id: number;
  email: string;
  full_name: string;
}

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'candidates', label: 'Candidate CRM', icon: Users },
  { id: 'users', label: 'User Accounts', icon: UserCog },
  { id: 'bookings', label: 'Bookings & Calendar', icon: CalendarDays },
  { id: 'payments', label: 'Payments & Revenue', icon: CreditCard },
  { id: 'jobs', label: 'Job Vacancies', icon: Briefcase },
  { id: 'testimonials', label: 'Testimonials', icon: MessageSquareQuote },
  { id: 'cms', label: 'Website CMS', icon: FileEdit },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Admin Settings', icon: Settings },
];

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    const res = await apiRequest<{ unread_count: number; notifications: NotificationItem[] }>(
      '/api/admin/notifications'
    );
    setNotifications(res.notifications);
    setUnreadCount(res.unread_count);
  }, []);

  const loadOverview = useCallback(async () => {
    const data = await apiRequest<AnalyticsData>('/api/admin/analytics');
    setAnalytics(data);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const me = await apiRequest<AdminUser>('/api/auth/me');
        setAdmin(me);
        await Promise.all([loadOverview(), loadNotifications()]);
      } catch {
        navigate('/admin/login');
      } finally {
        setCheckingAuth(false);
      }
    })();
  }, [navigate, loadOverview, loadNotifications]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear local token and redirect even if logout request fails
    } finally {
      clearAdminToken();
      navigate('/admin/login');
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--ivory)] text-sm font-medium text-[var(--navy)]">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--navy)]" />
        <span>Verifying admin session...</span>
      </div>
    );
  }

  if (!admin) return null;

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab);

  return (
    <div className="flex min-h-screen bg-[var(--cream)]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col justify-between bg-[var(--purple)] text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
            <div className="space-y-1.5">
              <div className="inline-flex overflow-hidden rounded-xl border border-white/15 bg-[#221638] px-2.5 py-1.5">
                <img
                  src={brandLogoImg}
                  alt="9to5withChanchal"
                  className="h-10 w-auto object-contain"
                />
              </div>
              <div className="text-[11px] font-semibold text-[var(--gold)]">
                CRM &amp; Business Suite
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="cursor-pointer border-0 bg-transparent text-white lg:hidden"
            >
              <X size={20} />
            </button>
          </div>

          <nav className="space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                    if (item.id === 'overview') loadOverview();
                    if (item.id === 'notifications') loadNotifications();
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                    isActive
                      ? 'bg-white text-[var(--navy)] shadow-sm'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon size={16} />
                    {item.label}
                  </span>
                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[var(--purple)]">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 p-4 space-y-2 text-xs">
          <Link
            to="/"
            className="flex items-center justify-between rounded-xl bg-white/10 px-3.5 py-2.5 font-semibold text-white hover:bg-white/20"
          >
            <span>View Public Website</span>
            <ExternalLink size={14} />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 font-semibold text-white/80 hover:bg-white/10 hover:text-white"
          >
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--border)] bg-white/95 px-4 backdrop-blur-md md:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="cursor-pointer rounded-lg border border-[var(--border)] p-2 text-[var(--purple)] lg:hidden"
            >
              <Menu size={18} />
            </button>
            <h1 className="font-display text-xl font-bold text-[var(--purple)]">
              {activeNav?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative hidden sm:block">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (activeTab !== 'candidates' && e.target.value.trim()) {
                    setActiveTab('candidates');
                  }
                }}
                placeholder="Quick search candidate..."
                className="w-56 rounded-full border border-[var(--border)] bg-[var(--cream)] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[var(--purple-light)]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('notifications');
                loadNotifications();
              }}
              className="relative cursor-pointer rounded-full border border-[var(--border)] bg-[var(--cream)] p-2 text-[var(--purple)]"
              aria-label="Notifications"
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            <div className="hidden items-center gap-2 rounded-full bg-[var(--lavender-light)] px-3 py-1.5 text-xs md:flex">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--purple)] text-[11px] font-bold text-white">
                {admin.full_name.slice(0, 1).toUpperCase()}
              </span>
              <span className="font-bold text-[var(--purple)]">{admin.full_name}</span>
            </div>
          </div>
        </header>

        {/* Active Tab Workspace */}
        <main className="flex-1 p-4 md:p-7">
          {activeTab === 'overview' && (
            <AdminOverviewTab analytics={analytics} onNavigateTab={setActiveTab} />
          )}
          {activeTab === 'candidates' && <AdminCandidatesTab globalSearch={globalSearch} />}
          {activeTab === 'users' && <AdminUsersTab />}
          {activeTab === 'bookings' && <AdminCalendarTab />}
          {activeTab === 'payments' && <AdminPaymentsTab />}
          {activeTab === 'jobs' && <AdminJobsTab />}
          {activeTab === 'testimonials' && <AdminTestimonialsTab />}
          {activeTab === 'cms' && <AdminCmsTab />}
          {activeTab === 'notifications' && (
            <AdminNotificationsTab
              notifications={notifications}
              onRefresh={loadNotifications}
            />
          )}
          {activeTab === 'settings' && (
            <AdminSettingsTab adminEmail={admin.email} adminName={admin.full_name} />
          )}
        </main>
      </div>
    </div>
  );
}
