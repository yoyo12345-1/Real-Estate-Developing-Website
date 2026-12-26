import React, { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { PropertyCard } from '../components/PropertyCard.tsx';
import { formatDate, getStatusTextClass } from '../lib/format.ts';
import type { InquiryItem, PropertyItem } from '../types.ts';

function CustomerNav({ active }: { active: 'profile' | 'saved' | 'inquiries' }) {
  const { appUser, signOutUser } = useAuth();
  const { navigate } = useRouter();
  const tabs = [
    { id: 'profile', label: 'Profile', to: '/profile' },
    { id: 'saved', label: 'Saved Properties', to: '/saved' },
    { id: 'inquiries', label: 'My Inquiries', to: '/inquiries' },
  ] as const;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#314E52]/15">
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            to={tab.to}
            className={`px-4 py-2 text-sm font-medium rounded-sm border transition-colors whitespace-nowrap shrink-0 ${
              active === tab.id
                ? 'bg-[#314E52] text-[#F5EEDC] border-[#314E52]'
                : 'bg-[#E7E6E1] text-[#223437] border-[#314E52]/15 hover:border-[#314E52]/40'
            }`}
          >
            {tab.label}
          </Link>
        ))}
        {appUser?.role === 'admin' && (
          <Link
            to="/admin"
            className="px-4 py-2 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-colors whitespace-nowrap shrink-0"
          >
            Admin Dashboard
          </Link>
        )}
      </div>

      <button
        type="button"
        onClick={async () => {
          await signOutUser();
          navigate('/');
        }}
        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#526568] hover:text-[#7A2E2E] transition-colors"
      >
        <LogOut className="w-4 h-4" />
        Sign Out
      </button>
    </div>
  );
}

function RequireCustomerGate({ children }: { children: React.ReactNode }) {
  const { appUser, loading } = useAuth();
  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16">
        <div className="h-48 bg-[#E7E6E1] animate-pulse rounded-sm" />
      </div>
    );
  }
  if (!appUser) {
    return (
      <div className="max-w-xl mx-auto px-5 py-24 text-center space-y-5">
        <h1 className="font-display text-4xl font-semibold text-[#223437]">Sign in required</h1>
        <p className="text-sm text-[#526568]">
          Please sign in to manage your profile, saved properties, and submitted inquiries.
        </p>
        <Link
          to="/login"
          className="inline-flex px-6 py-3 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437]"
        >
          Go to Sign In
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}

export function ProfilePage() {
  const { appUser, stats, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(appUser?.fullName || '');
  const [phone, setPhone] = useState(appUser?.phone || '');
  const [bio, setBio] = useState(appUser?.bio || '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (appUser) {
      setFullName(appUser.fullName || '');
      setPhone(appUser.phone || '');
      setBio(appUser.bio || '');
    }
  }, [appUser]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await authFetch('/api/me', {
        method: 'PUT',
        body: JSON.stringify({ fullName, phone, bio }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Could not update profile.' });
        return;
      }
      await refreshProfile();
      setFeedback({ type: 'ok', text: data.message || 'Profile saved.' });
    } catch {
      setFeedback({ type: 'err', text: 'Network error while updating profile.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <RequireCustomerGate>
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
        <div>
          <p className="text-xs font-medium text-[#9B5715] mb-1">Customer Dashboard</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#223437]">
            User Profile
          </h1>
        </div>

        <CustomerNav active="profile" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm p-6 space-y-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#223437]">
                  {appUser?.fullName || appUser?.email}
                </h2>
                <p className="text-sm text-[#526568] break-all">{appUser?.email}</p>
              </div>
              <div className="pt-4 border-t border-[#314E52]/12 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#526568]">Account role</span>
                  <span className="font-medium capitalize text-[#223437]">{appUser?.role}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#526568]">Saved properties</span>
                  <span className="font-semibold tabular-nums text-[#314E52]">{stats.savedCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#526568]">Inquiries sent</span>
                  <span className="font-semibold tabular-nums text-[#314E52]">{stats.inquiriesCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#526568]">Member since</span>
                  <span className="text-[#223437]">{appUser ? formatDate(appUser.createdAt) : '—'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-[#223437] mb-5">
              Edit Account Details
            </h2>

            {feedback && (
              <div
                className={`mb-5 p-3.5 text-sm rounded-sm border ${
                  feedback.type === 'ok'
                    ? 'bg-[#314E52] text-[#F5EEDC] border-[#314E52]'
                    : 'bg-[#F5EEDC] text-[#7A2E2E] border-[#7A2E2E]/40'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-5">
              <div>
                <label htmlFor="p-name" className="block text-xs font-medium text-[#526568] mb-1.5">
                  Full Name
                </label>
                <input
                  id="p-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="p-phone" className="block text-xs font-medium text-[#526568] mb-1.5">
                  Phone Number
                </label>
                <input
                  id="p-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="p-bio" className="block text-xs font-medium text-[#526568] mb-1.5">
                  Preferences / Bio
                </label>
                <textarea
                  id="p-bio"
                  rows={4}
                  placeholder="Optional notes about preferred locations or property requirements."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full p-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-6 h-11 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] transition-colors disabled:opacity-50"
              >
                {busy ? 'Saving…' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </RequireCustomerGate>
  );
}

export function SavedPropertiesPage() {
  const { appUser, refreshProfile } = useAuth();
  const [items, setItems] = useState<PropertyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (!appUser) return;
    setLoading(true);
    authFetch('/api/me/favorites')
      .then((r) => r.json())
      .then((d) => setItems(d.properties || []))
      .finally(() => setLoading(false));
  }, [appUser?.id]);

  const handleRemove = async (property: PropertyItem) => {
    setBusyId(property.id);
    try {
      const res = await authFetch(`/api/favorites/${property.id}`, { method: 'DELETE' });
      if (res.ok) {
        setItems((prev) => prev.filter((p) => p.id !== property.id));
        await refreshProfile();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <RequireCustomerGate>
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
        <div>
          <p className="text-xs font-medium text-[#9B5715] mb-1">Customer Dashboard</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#223437]">
            Saved Properties
          </h1>
        </div>

        <CustomerNav active="saved" />

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 bg-[#E7E6E1] animate-pulse rounded-sm" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm space-y-4">
            <h2 className="font-display text-3xl font-semibold text-[#223437]">
              No saved properties yet
            </h2>
            <p className="text-sm text-[#526568]">
              Use the heart icon on any listing to keep a personal shortlist here.
            </p>
            <Link
              to="/properties"
              className="inline-flex px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC]"
            >
              Browse Properties
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {items.map((prop) => (
              <PropertyCard
                key={prop.id}
                property={{ ...prop, isFavorited: true }}
                onToggleFavorite={handleRemove}
                favoriteBusy={busyId === prop.id}
              />
            ))}
          </div>
        )}
      </div>
    </RequireCustomerGate>
  );
}

export function UserInquiriesPage() {
  const { appUser } = useAuth();
  const [rows, setRows] = useState<InquiryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!appUser) return;
    setLoading(true);
    authFetch('/api/me/inquiries')
      .then((r) => r.json())
      .then((d) => setRows(d.inquiries || []))
      .finally(() => setLoading(false));
  }, [appUser?.id]);

  return (
    <RequireCustomerGate>
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
        <div>
          <p className="text-xs font-medium text-[#9B5715] mb-1">Customer Dashboard</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#223437]">
            My Inquiries
          </h1>
        </div>

        <CustomerNav active="inquiries" />

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-[#E7E6E1] animate-pulse rounded-sm" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm space-y-4">
            <h2 className="font-display text-3xl font-semibold text-[#223437]">
              No inquiries submitted yet
            </h2>
            <p className="text-sm text-[#526568]">
              Request details or schedule a viewing on any property page to track it here.
            </p>
            <Link
              to="/properties"
              className="inline-flex px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC]"
            >
              Explore Properties
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#314E52]/15 border border-[#314E52]/15 bg-[#E7E6E1] rounded-sm">
            {rows.map((inq) => (
              <div key={inq.id} className="p-6 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <Link
                      to={`/properties/${inq.propertySlug}`}
                      className="font-display text-2xl font-semibold text-[#223437] hover:text-[#314E52]"
                    >
                      {inq.propertyTitle}
                    </Link>
                    <p className="text-xs text-[#526568] mt-0.5">
                      {inq.propertyLocation} · Submitted {formatDate(inq.createdAt)}
                      {inq.preferredDate ? ` · Preferred date: ${inq.preferredDate}` : ''}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold ${getStatusTextClass(inq.status)}`}>
                    Status: {inq.status}
                  </span>
                </div>
                <p className="text-sm text-[#223437]/85 leading-relaxed">{inq.message}</p>
                {inq.adminNotes && (
                  <div className="p-3.5 bg-[#F5EEDC] border border-[#314E52]/12 rounded-sm text-sm">
                    <span className="font-semibold text-[#314E52]">Advisor update: </span>
                    <span className="text-[#526568]">{inq.adminNotes}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </RequireCustomerGate>
  );
}
