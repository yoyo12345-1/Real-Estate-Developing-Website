import React, { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { formatDate, getStatusTextClass } from '../../lib/format.ts';
import type {
  AppUser,
  ContactMessageItem,
  FaqItem,
  InquiryItem,
  ReviewItem,
  SettingItem,
} from '../../types.ts';

const inputClass =
  'w-full h-10 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none';

// =========================================================
// USERS MANAGEMENT TAB
// =========================================================
export function AdminUsersTab({ onChanged }: { onChanged?: () => void }) {
  const { appUser } = useAuth();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/users');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load users.');
      setUsers(data.users || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateUser = async (id: number, patch: { role?: string; isActive?: boolean }) => {
    setError('');
    setNotice('');
    const res = await authFetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not update user.');
      return;
    }
    await load();
    onChanged?.();
  };

  const deleteUser = async (id: number) => {
    setError('');
    setNotice('');
    try {
      const res = await authFetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not delete user.');
        return;
      }
      setConfirmDeleteId(null);
      setNotice('User account deleted.');
      await load();
      onChanged?.();
    } catch {
      setError('Network error while deleting user.');
    }
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div className="p-3 text-sm bg-[#314E52] text-[#F5EEDC] rounded-sm">{notice}</div>
      )}
      {error && (
        <div className="p-3 text-sm bg-[#E7E6E1] border border-[#7A2E2E]/40 text-[#7A2E2E] rounded-sm">
          {error}
        </div>
      )}
      <div className="overflow-x-auto border border-[#314E52]/15 bg-[#E7E6E1] rounded-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#314E52] text-[#F5EEDC] text-xs font-medium">
            <tr>
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Email</th>
              <th className="py-3 px-4">Phone</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Joined</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#314E52]/12">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 px-4 text-center text-[#526568]">
                  Loading users…
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const isSelf = appUser?.id === u.id;
                return (
                  <tr key={u.id} className="hover:bg-[#F5EEDC]/60">
                    <td className="py-3 px-4 font-medium text-[#223437]">
                      {u.fullName || '—'} {isSelf ? '(You)' : ''}
                    </td>
                    <td className="py-3 px-4 text-[#526568]">{u.email}</td>
                    <td className="py-3 px-4 text-[#526568]">{u.phone || '—'}</td>
                    <td className="py-3 px-4">
                      <select
                        disabled={isSelf}
                        value={u.role}
                        onChange={(e) => updateUser(u.id, { role: e.target.value })}
                        className="h-8 px-2 text-xs bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm disabled:opacity-60"
                      >
                        <option value="customer">Customer</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => updateUser(u.id, { isActive: !u.isActive })}
                        className={`text-xs font-medium disabled:opacity-60 ${
                          u.isActive ? 'text-[#1F6A45]' : 'text-[#7A2E2E]'
                        }`}
                      >
                        {u.isActive ? 'Active (Deactivate)' : 'Inactive (Activate)'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#526568] whitespace-nowrap">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {isSelf ? (
                        <span className="text-xs text-[#526568]">—</span>
                      ) : confirmDeleteId === u.id ? (
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => deleteUser(u.id)}
                            className="text-xs font-semibold text-[#7A2E2E] hover:text-[#D90429] transition-colors"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-xs font-medium text-[#526568] hover:text-[#223437] transition-colors"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(u.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#7A2E2E] hover:text-[#D90429] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =========================================================
// INQUIRIES MANAGEMENT TAB
// =========================================================
export function AdminInquiriesTab({ onChanged }: { onChanged?: () => void }) {
  const [rows, setRows] = useState<InquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/inquiries');
      const data = await res.json();
      const list: InquiryItem[] = data.inquiries || [];
      setRows(list);
      const map: Record<number, string> = {};
      list.forEach((r) => {
        map[r.id] = r.adminNotes || '';
      });
      setNotesDraft(map);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveInquiry = async (id: number, patch: { status?: string; adminNotes?: string }) => {
    const res = await authFetch(`/api/admin/inquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setNotice('Inquiry updated.');
      await load();
      onChanged?.();
    }
  };

  const deleteInquiry = async (id: number) => {
    const res = await authFetch(`/api/admin/inquiries/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await load();
      onChanged?.();
    }
  };

  return (
    <div className="space-y-4">
      {notice && <div className="p-3 text-sm bg-[#314E52] text-[#F5EEDC] rounded-sm">{notice}</div>}
      {loading ? (
        <div className="h-40 bg-[#E7E6E1] animate-pulse rounded-sm" />
      ) : rows.length === 0 ? (
        <div className="p-10 text-center bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm text-sm text-[#526568]">
          No property inquiries received yet.
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((inq) => (
            <div
              key={inq.id}
              className="p-5 bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-[#223437]">
                    {inq.propertyTitle}
                  </h3>
                  <p className="text-xs text-[#526568] mt-0.5">
                    {inq.fullName} · {inq.email}
                    {inq.phone ? ` · ${inq.phone}` : ''} · {formatDate(inq.createdAt)}
                    {inq.preferredDate ? ` · Preferred: ${inq.preferredDate}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={inq.status}
                    onChange={(e) => saveInquiry(inq.id, { status: e.target.value })}
                    className={`h-9 px-2.5 text-xs font-semibold bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm ${getStatusTextClass(inq.status)}`}
                  >
                    <option value="New">New</option>
                    <option value="In Review">In Review</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Closed">Closed</option>
                  </select>
                  <button
                    type="button"
                    aria-label="Delete inquiry"
                    onClick={() => deleteInquiry(inq.id)}
                    className="p-2 text-[#7A2E2E] hover:opacity-75"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-[#223437]/85">{inq.message}</p>
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#314E52]/12">
                <input
                  placeholder="Advisor note visible to the customer..."
                  value={notesDraft[inq.id] ?? ''}
                  onChange={(e) =>
                    setNotesDraft({ ...notesDraft, [inq.id]: e.target.value })
                  }
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => saveInquiry(inq.id, { adminNotes: notesDraft[inq.id] ?? '' })}
                  className="px-4 h-10 text-xs font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] whitespace-nowrap shrink-0"
                >
                  Save Note
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =========================================================
// REVIEWS MANAGEMENT TAB
// =========================================================
export function AdminReviewsTab() {
  const [rows, setRows] = useState<ReviewItem[]>([]);
  const [authorName, setAuthorName] = useState('');
  const [authorRole, setAuthorRole] = useState('');
  const [comment, setComment] = useState('');
  const [isDemo, setIsDemo] = useState(true);

  const load = useCallback(async () => {
    const res = await authFetch('/api/admin/reviews');
    const data = await res.json();
    setRows(data.reviews || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/reviews', {
      method: 'POST',
      body: JSON.stringify({ authorName, authorRole, comment, rating: 5, isDemo, isPublished: true }),
    });
    if (res.ok) {
      setAuthorName('');
      setAuthorRole('');
      setComment('');
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="p-5 bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm space-y-4"
      >
        <h3 className="font-display text-2xl font-semibold text-[#223437]">Add Review</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            required
            placeholder="Author name"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            className={inputClass}
          />
          <input
            required
            placeholder="Role or context (e.g. Demo Buyer)"
            value={authorRole}
            onChange={(e) => setAuthorRole(e.target.value)}
            className={inputClass}
          />
        </div>
        <textarea
          required
          minLength={10}
          rows={3}
          placeholder="Review comment..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="w-full p-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[#223437]">
            <input
              type="checkbox"
              checked={isDemo}
              onChange={(e) => setIsDemo(e.target.checked)}
              className="accent-[#314E52]"
            />
            Label as demonstration entry
          </label>
          <button
            type="submit"
            className="px-4 h-9 text-xs font-semibold rounded-sm bg-[#F2A154] text-[#223437]"
          >
            Add Review
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {rows.map((r) => (
          <div
            key={r.id}
            className="p-5 bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm flex flex-wrap items-start justify-between gap-4"
          >
            <div className="space-y-1 max-w-2xl">
              <div className="text-sm font-semibold text-[#223437]">
                {r.authorName} · <span className="font-normal text-[#526568]">{r.authorRole}</span>
                {r.isDemo ? ' · Demo' : ''}
              </div>
              <p className="text-sm text-[#526568]">{r.comment}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await authFetch(`/api/admin/reviews/${r.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ isPublished: !r.isPublished }),
                  });
                  await load();
                }}
                className={`text-xs font-medium ${r.isPublished ? 'text-[#1F6A45]' : 'text-[#526568]'}`}
              >
                {r.isPublished ? 'Published' : 'Hidden'}
              </button>
              <button
                type="button"
                aria-label="Delete review"
                onClick={async () => {
                  await authFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                  await load();
                }}
                className="text-[#7A2E2E]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// =========================================================
// FAQS MANAGEMENT TAB
// =========================================================
export function AdminFaqsTab() {
  const [rows, setRows] = useState<FaqItem[]>([]);
  const [category, setCategory] = useState('General');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [sortOrder, setSortOrder] = useState('0');

  const load = useCallback(async () => {
    const res = await authFetch('/api/admin/faqs');
    const data = await res.json();
    setRows(data.faqs || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/faqs', {
      method: 'POST',
      body: JSON.stringify({
        category,
        question,
        answer,
        sortOrder: Number(sortOrder || 0),
        isPublished: true,
      }),
    });
    if (res.ok) {
      setQuestion('');
      setAnswer('');
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="p-5 bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm space-y-4"
      >
        <h3 className="font-display text-2xl font-semibold text-[#223437]">Add FAQ</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            placeholder="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          />
          <input
            type="number"
            min={0}
            placeholder="Order"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className={inputClass}
          />
        </div>
        <input
          required
          placeholder="Question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className={inputClass}
        />
        <textarea
          required
          rows={3}
          placeholder="Answer"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          className="w-full p-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm"
        />
        <button
          type="submit"
          className="px-4 h-9 text-xs font-semibold rounded-sm bg-[#F2A154] text-[#223437]"
        >
          Add FAQ
        </button>
      </form>

      <div className="divide-y divide-[#314E52]/15 border border-[#314E52]/15 bg-[#E7E6E1] rounded-sm">
        {rows.map((f) => (
          <div key={f.id} className="p-5 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs text-[#526568]">
                {f.category} · Order {f.sortOrder}
              </div>
              <h4 className="font-display text-xl font-semibold text-[#223437]">{f.question}</h4>
              <p className="text-sm text-[#526568]">{f.answer}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await authFetch(`/api/admin/faqs/${f.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ isPublished: !f.isPublished }),
                  });
                  await load();
                }}
                className={`text-xs font-medium ${f.isPublished ? 'text-[#1F6A45]' : 'text-[#526568]'}`}
              >
                {f.isPublished ? 'Published' : 'Hidden'}
              </button>
              <button
                type="button"
                aria-label="Delete FAQ"
                onClick={async () => {
                  await authFetch(`/api/admin/faqs/${f.id}`, { method: 'DELETE' });
                  await load();
                }}
                className="text-[#7A2E2E]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// =========================================================
// CONTACT MESSAGES TAB
// =========================================================
export function AdminMessagesTab({ onChanged }: { onChanged?: () => void }) {
  const [rows, setRows] = useState<ContactMessageItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/contact-messages');
      const data = await res.json();
      setRows(data.messages || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="h-32 bg-[#E7E6E1] animate-pulse rounded-sm" />
      ) : rows.length === 0 ? (
        <div className="p-10 text-center bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm text-sm text-[#526568]">
          No contact messages received yet.
        </div>
      ) : (
        rows.map((m) => (
          <div key={m.id} className="p-5 bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#223437]">{m.subject}</h3>
                <p className="text-xs text-[#526568]">
                  {m.fullName} · {m.email}
                  {m.phone ? ` · ${m.phone}` : ''} · {formatDate(m.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={m.status}
                  onChange={async (e) => {
                    await authFetch(`/api/admin/contact-messages/${m.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: e.target.value }),
                    });
                    await load();
                    onChanged?.();
                  }}
                  className={`h-8 px-2 text-xs font-medium bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm ${getStatusTextClass(m.status)}`}
                >
                  <option value="Unread">Unread</option>
                  <option value="Read">Read</option>
                  <option value="Replied">Replied</option>
                </select>
                <button
                  type="button"
                  aria-label="Delete message"
                  onClick={async () => {
                    await authFetch(`/api/admin/contact-messages/${m.id}`, { method: 'DELETE' });
                    await load();
                    onChanged?.();
                  }}
                  className="text-[#7A2E2E]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            <p className="text-sm text-[#223437]/85">{m.message}</p>
          </div>
        ))
      )}
    </div>
  );
}

// =========================================================
// WEBSITE SETTINGS & HOMEPAGE CONTENT TAB
// =========================================================
export function AdminSettingsTab() {
  const { refreshSettings } = useAuth();
  const [rows, setRows] = useState<SettingItem[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    authFetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => {
        const list: SettingItem[] = d.settings || [];
        setRows(list);
        const map: Record<string, string> = {};
        list.forEach((s) => {
          map[s.key] = s.value;
        });
        setDraft(map);
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      const updates = Object.entries(draft).map(([key, value]) => ({ key, value }));
      const res = await authFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ updates }),
      });
      if (res.ok) {
        await refreshSettings();
        setNotice('Website settings and homepage copy saved.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#314E52]/12">
        <div>
          <h3 className="font-display text-2xl font-semibold text-[#223437]">
            Website Settings & Homepage Content
          </h3>
          <p className="text-xs text-[#526568]">
            Changes apply immediately across the public homepage, navigation bar, and footer.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 h-10 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Settings'}
        </button>
      </div>

      {notice && <div className="p-3 text-sm bg-[#314E52] text-[#F5EEDC] rounded-sm">{notice}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rows.map((s) => {
          const isLong = (draft[s.key] || '').length > 90 || s.key.includes('body') || s.key.includes('subtitle');
          return (
            <div key={s.key} className={isLong ? 'md:col-span-2' : ''}>
              <label className="block text-xs font-medium text-[#526568] mb-1">
                {s.label || s.key}
              </label>
              {isLong ? (
                <textarea
                  rows={3}
                  value={draft[s.key] ?? ''}
                  onChange={(e) => setDraft({ ...draft, [s.key]: e.target.value })}
                  className="w-full p-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              ) : (
                <input
                  value={draft[s.key] ?? ''}
                  onChange={(e) => setDraft({ ...draft, [s.key]: e.target.value })}
                  className={inputClass}
                />
              )}
            </div>
          );
        })}
      </div>
    </form>
  );
}
