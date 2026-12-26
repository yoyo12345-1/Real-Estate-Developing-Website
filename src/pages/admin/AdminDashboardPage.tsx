import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Building2,
  HelpCircle,
  LayoutDashboard,
  Mail,
  MessageSquare,
  Settings,
  Star,
  Users,
} from 'lucide-react';
import { Link } from '../../context/RouterContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { authFetch } from '../../lib/firebase.ts';
import { formatDate, formatPrice, getStatusTextClass } from '../../lib/format.ts';
import { AdminPropertiesTab } from './AdminPropertiesTab.tsx';
import {
  AdminFaqsTab,
  AdminInquiriesTab,
  AdminMessagesTab,
  AdminReviewsTab,
  AdminSettingsTab,
  AdminUsersTab,
} from './AdminContentTabs.tsx';
import type { AdminOverview } from '../../types.ts';

type AdminTab =
  | 'overview'
  | 'properties'
  | 'users'
  | 'inquiries'
  | 'reviews'
  | 'faqs'
  | 'messages'
  | 'settings';

export function AdminDashboardPage() {
  const { appUser, loading } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/overview');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load dashboard.');
      setOverview(data.overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load overview.');
    }
  }, []);

  useEffect(() => {
    if (appUser?.role === 'admin') {
      loadOverview();
    }
  }, [appUser?.role, loadOverview]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16">
        <div className="h-64 bg-[#E7E6E1] animate-pulse rounded-sm" />
      </div>
    );
  }

  if (!appUser) {
    return (
      <div className="max-w-xl mx-auto px-5 py-24 text-center space-y-5">
        <h1 className="font-display text-4xl font-semibold text-[#223437]">
          Administrator Sign-In Required
        </h1>
        <p className="text-sm text-[#526568]">
          Please sign in with an administrator account to access property, user, and inquiry management.
        </p>
        <Link
          to="/login"
          className="inline-flex px-6 py-3 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437]"
        >
          Sign In
        </Link>
      </div>
    );
  }

  if (appUser.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-5 py-24 text-center space-y-5">
        <h1 className="font-display text-4xl font-semibold text-[#223437]">
          Access Restricted
        </h1>
        <p className="text-sm text-[#526568]">
          Your account ({appUser.email}) is registered as a customer. Administrator permissions are required to view this panel.
        </p>
        <Link
          to="/profile"
          className="inline-flex px-6 py-3 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC]"
        >
          Return to Customer Dashboard
        </Link>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'properties', label: 'Properties', icon: Building2 },
    { id: 'inquiries', label: 'Inquiries', icon: MessageSquare },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'faqs', label: 'FAQs', icon: HelpCircle },
    { id: 'messages', label: 'Messages', icon: Mail },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-10">
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar Navigation */}
        <aside className="lg:w-60 shrink-0">
          <div className="bg-[#314E52] text-[#F5EEDC] rounded-sm p-4 space-y-1 lg:sticky lg:top-24">
            <div className="px-3 pb-3 mb-2 border-b border-[#F5EEDC]/15">
              <div className="font-display text-xl font-semibold">Administration</div>
              <div className="text-xs text-[#F5EEDC]/70 truncate">{appUser.email}</div>
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-sm transition-colors text-left ${
                    active
                      ? 'bg-[#F2A154] text-[#223437]'
                      : 'text-[#F5EEDC]/82 hover:bg-[#243B3E] hover:text-[#F5EEDC]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="flex-1 min-w-0 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#314E52]/15">
            <div>
              <p className="text-xs text-[#526568]">Admin Dashboard / {navItems.find((n) => n.id === tab)?.label}</p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#223437]">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
            </div>
            <Link
              to="/properties"
              className="text-sm font-medium text-[#314E52] hover:text-[#9B5715] transition-colors"
            >
              View public catalog
            </Link>
          </div>

          {error && (
            <div className="p-3.5 text-sm bg-[#E7E6E1] border border-[#7A2E2E]/40 text-[#7A2E2E] rounded-sm">
              {error}
            </div>
          )}

          {tab === 'overview' && overview && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                {[
                  { label: 'Total Properties', value: overview.totalProperties },
                  { label: 'Active Listings', value: overview.activeProperties },
                  { label: 'Sold / Rented', value: overview.soldOrRentedProperties },
                  { label: 'Customers', value: overview.totalCustomers },
                  { label: 'Total Inquiries', value: overview.totalInquiries },
                  { label: 'Unread Messages', value: overview.unreadMessages },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm p-4"
                  >
                    <div className="text-xs text-[#526568]">{kpi.label}</div>
                    <div className="mt-1 font-display text-3xl font-semibold text-[#314E52] tabular-nums">
                      {kpi.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm p-5">
                  <h2 className="font-display text-2xl font-semibold text-[#223437] mb-4">
                    Listings by Category
                  </h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.typeBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(49,78,82,0.12)" />
                        <XAxis dataKey="name" tick={{ fill: '#526568', fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fill: '#526568', fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#314E52" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm p-5">
                  <h2 className="font-display text-2xl font-semibold text-[#223437] mb-4">
                    Listings by Status
                  </h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.statusBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(49,78,82,0.12)" />
                        <XAxis dataKey="status" tick={{ fill: '#526568', fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fill: '#526568', fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#F2A154" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl font-semibold text-[#223437]">
                      Recent Inquiries
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('inquiries')}
                      className="text-xs font-medium text-[#314E52] hover:text-[#9B5715] transition-colors"
                    >
                      Manage all
                    </button>
                  </div>
                  {overview.recentInquiries.length === 0 ? (
                    <p className="text-sm text-[#526568]">No inquiries yet.</p>
                  ) : (
                    <div className="divide-y divide-[#314E52]/12">
                      {overview.recentInquiries.map((inq) => (
                        <div key={inq.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#223437] truncate">
                              {inq.propertyTitle}
                            </div>
                            <div className="text-xs text-[#526568]">
                              {inq.fullName} · {formatDate(inq.createdAt)}
                            </div>
                          </div>
                          <span className={`text-xs font-semibold shrink-0 ${getStatusTextClass(inq.status)}`}>
                            {inq.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl font-semibold text-[#223437]">
                      Recent Properties
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('properties')}
                      className="text-xs font-medium text-[#314E52] hover:text-[#9B5715] transition-colors"
                    >
                      Manage all
                    </button>
                  </div>
                  <div className="divide-y divide-[#314E52]/12">
                    {overview.recentProperties.map((p) => (
                      <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#223437] truncate">
                            {p.title}
                          </div>
                          <div className="text-xs text-[#526568]">
                            {p.location} · {p.propertyTypeName}
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-[#314E52] tabular-nums shrink-0">
                          {formatPrice(p.price, p.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'properties' && <AdminPropertiesTab onChanged={loadOverview} />}
          {tab === 'users' && <AdminUsersTab onChanged={loadOverview} />}
          {tab === 'inquiries' && <AdminInquiriesTab onChanged={loadOverview} />}
          {tab === 'reviews' && <AdminReviewsTab />}
          {tab === 'faqs' && <AdminFaqsTab />}
          {tab === 'messages' && <AdminMessagesTab onChanged={loadOverview} />}
          {tab === 'settings' && <AdminSettingsTab />}
        </div>
      </div>
    </div>
  );
}
