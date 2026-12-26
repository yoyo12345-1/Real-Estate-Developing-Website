import React, { useCallback, useEffect, useState } from 'react';
import { Image as ImageIcon, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { SafeImage } from '../../components/SafeImage.tsx';
import { formatArea, formatPrice, getStatusTextClass } from '../../lib/format.ts';
import type { PropertyItem, PropertyType } from '../../types.ts';

interface PropertyFormState {
  title: string;
  description: string;
  price: string;
  location: string;
  address: string;
  propertyTypeId: string;
  bedrooms: string;
  bathrooms: string;
  areaSqm: string;
  status: string;
  isFeatured: boolean;
  yearBuilt: string;
  parkingSpaces: string;
  primaryImageUrl: string;
}

const EMPTY_FORM: PropertyFormState = {
  title: '',
  description: '',
  price: '',
  location: '',
  address: '',
  propertyTypeId: '',
  bedrooms: '0',
  bathrooms: '0',
  areaSqm: '',
  status: 'For Sale',
  isFeatured: false,
  yearBuilt: '',
  parkingSpaces: '0',
  primaryImageUrl: '',
};

export function AdminPropertiesTab({ onChanged }: { onChanged?: () => void }) {
  const [items, setItems] = useState<PropertyItem[]>([]);
  const [types, setTypes] = useState<PropertyType[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<PropertyItem | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<PropertyFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Image manager modal
  const [mediaTarget, setMediaTarget] = useState<PropertyItem | null>(null);
  const [uploadFiles, setUploadFiles] = useState<FileList | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [propRes, typeRes] = await Promise.all([
        authFetch('/api/admin/properties'),
        fetch('/api/property-types'),
      ]);
      const [propData, typeData] = await Promise.all([propRes.json(), typeRes.json()]);
      if (!propRes.ok) throw new Error(propData.error || 'Failed to load properties.');
      const list: PropertyItem[] = propData.properties || [];
      setItems(list);
      setTypes(typeData.propertyTypes || []);
      if (mediaTarget) {
        const refreshed = list.find((p) => p.id === mediaTarget.id);
        if (refreshed) setMediaTarget(refreshed);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load properties.');
    } finally {
      setLoading(false);
    }
  }, [mediaTarget?.id]);

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      propertyTypeId: types[0] ? String(types[0].id) : '',
    });
    setError('');
    setShowForm(true);
  };

  const openEdit = (prop: PropertyItem) => {
    setEditing(prop);
    setForm({
      title: prop.title,
      description: prop.description,
      price: String(prop.price),
      location: prop.location,
      address: prop.address,
      propertyTypeId: String(prop.propertyTypeId),
      bedrooms: String(prop.bedrooms),
      bathrooms: String(prop.bathrooms),
      areaSqm: String(prop.areaSqm),
      status: prop.status,
      isFeatured: prop.isFeatured,
      yearBuilt: prop.yearBuilt ? String(prop.yearBuilt) : '',
      parkingSpaces: String(prop.parkingSpaces),
      primaryImageUrl: '',
    });
    setError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        propertyTypeId: Number(form.propertyTypeId),
        bedrooms: Number(form.bedrooms || 0),
        bathrooms: Number(form.bathrooms || 0),
        areaSqm: Number(form.areaSqm),
        parkingSpaces: Number(form.parkingSpaces || 0),
        yearBuilt: form.yearBuilt ? Number(form.yearBuilt) : null,
      };
      const url = editing ? `/api/admin/properties/${editing.id}` : '/api/admin/properties';
      const method = editing ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save property.');
      setShowForm(false);
      setNotice(editing ? 'Property updated.' : 'Property created.');
      await loadData();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save property.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setError('');
    const res = await authFetch(`/api/admin/properties/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setConfirmDeleteId(null);
      setNotice('Property deleted.');
      await loadData();
      onChanged?.();
    } else {
      const j = await res.json().catch(() => ({}));
      setError(j.error || 'Delete failed.');
    }
  };

  const handleQuickToggle = async (prop: PropertyItem, patch: Partial<PropertyItem>) => {
    const res = await authFetch(`/api/admin/properties/${prop.id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadData();
      onChanged?.();
    }
  };

  const handleUploadMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaTarget) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      if (uploadFiles) {
        Array.from(uploadFiles).forEach((f) => fd.append('images', f));
      }
      if (imageUrlInput.trim()) fd.append('imageUrl', imageUrlInput.trim());
      if (imageCaption.trim()) fd.append('caption', imageCaption.trim());

      const res = await authFetch(`/api/admin/properties/${mediaTarget.id}/images`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Image upload failed.');
      setUploadFiles(null);
      setImageUrlInput('');
      setImageCaption('');
      const refreshedRes = await authFetch('/api/admin/properties');
      const refreshedData = await refreshedRes.json();
      const refreshedList: PropertyItem[] = refreshedData.properties || [];
      setItems(refreshedList);
      const updatedTarget = refreshedList.find((p) => p.id === mediaTarget.id);
      if (updatedTarget) setMediaTarget(updatedTarget);
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload images.');
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (imageId: number) => {
    if (!mediaTarget) return;
    const res = await authFetch(`/api/admin/images/${imageId}/primary`, { method: 'PATCH' });
    if (res.ok) {
      const refreshedRes = await authFetch('/api/admin/properties');
      const refreshedData = await refreshedRes.json();
      const refreshedList: PropertyItem[] = refreshedData.properties || [];
      setItems(refreshedList);
      const updatedTarget = refreshedList.find((p) => p.id === mediaTarget.id);
      if (updatedTarget) setMediaTarget(updatedTarget);
    }
  };

  const handleDeleteImage = async (imageId: number) => {
    if (!mediaTarget) return;
    const res = await authFetch(`/api/admin/images/${imageId}`, { method: 'DELETE' });
    if (res.ok) {
      const refreshedRes = await authFetch('/api/admin/properties');
      const refreshedData = await refreshedRes.json();
      const refreshedList: PropertyItem[] = refreshedData.properties || [];
      setItems(refreshedList);
      const updatedTarget = refreshedList.find((p) => p.id === mediaTarget.id);
      if (updatedTarget) setMediaTarget(updatedTarget);
    }
  };

  const filtered = items.filter((p) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      p.location.toLowerCase().includes(q) ||
      (p.propertyTypeName || '').toLowerCase().includes(q)
    );
  });

  const inputClass =
    'w-full h-10 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <input
          type="text"
          placeholder="Filter properties by title, city, or type..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-10 px-3 w-full sm:w-80 text-sm bg-[#E7E6E1] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
        />
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 h-10 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Property
        </button>
      </div>

      {notice && (
        <div className="p-3 text-sm bg-[#314E52] text-[#F5EEDC] rounded-sm">{notice}</div>
      )}
      {error && (
        <div className="p-3 text-sm bg-[#E7E6E1] border border-[#7A2E2E]/40 text-[#7A2E2E] rounded-sm">
          {error}
        </div>
      )}

      {/* Create / Edit Form Panel */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-[#E7E6E1] border border-[#314E52]/20 rounded-sm p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl font-semibold text-[#223437]">
              {editing ? `Edit Property: ${editing.title}` : 'New Property Listing'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 text-[#526568] hover:text-[#223437]"
              aria-label="Close form"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#526568] mb-1">Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526568] mb-1">Category</label>
              <select
                required
                value={form.propertyTypeId}
                onChange={(e) => setForm({ ...form, propertyTypeId: e.target.value })}
                className={inputClass}
              >
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526568] mb-1">Price (£)</label>
              <input
                required
                type="number"
                min={1}
                step="any"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526568] mb-1">Location / City</label>
              <input
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526568] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={inputClass}
              >
                <option value="For Sale">For Sale</option>
                <option value="For Rent">For Rent</option>
                <option value="Sold">Sold</option>
                <option value="Rented">Rented</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#526568] mb-1">Street Address</label>
              <input
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526568] mb-1">Area (m²)</label>
              <input
                required
                type="number"
                min={1}
                value={form.areaSqm}
                onChange={(e) => setForm({ ...form, areaSqm: e.target.value })}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526568] mb-1">Bedrooms</label>
              <input
                type="number"
                min={0}
                value={form.bedrooms}
                onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#526568] mb-1">Bathrooms</label>
              <input
                type="number"
                min={0}
                value={form.bathrooms}
                onChange={(e) => setForm({ ...form, bathrooms: e.target.value })}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#526568] mb-1">Parking</label>
                <input
                  type="number"
                  min={0}
                  value={form.parkingSpaces}
                  onChange={(e) => setForm({ ...form, parkingSpaces: e.target.value })}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#526568] mb-1">Year Built</label>
                <input
                  type="number"
                  min={1800}
                  max={2035}
                  value={form.yearBuilt}
                  onChange={(e) => setForm({ ...form, yearBuilt: e.target.value })}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
            {!editing && (
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-[#526568] mb-1">
                  Initial Cover Image URL (Optional — you can upload files right after saving)
                </label>
                <input
                  placeholder="https://... or /src/assets/images/..."
                  value={form.primaryImageUrl}
                  onChange={(e) => setForm({ ...form, primaryImageUrl: e.target.value })}
                  className={inputClass}
                />
              </div>
            )}
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#526568] mb-1">Description</label>
              <textarea
                required
                minLength={20}
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full p-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#314E52]/12">
            <label className="inline-flex items-center gap-2 text-sm text-[#223437] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                className="w-4 h-4 accent-[#314E52]"
              />
              Mark as Featured Property
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 h-10 text-sm font-medium text-[#314E52] border border-[#314E52]/25 rounded-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 h-10 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] disabled:opacity-50"
              >
                {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Property'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Media Management Modal / Drawer */}
      {mediaTarget && (
        <div className="bg-[#E7E6E1] border border-[#314E52]/25 rounded-sm p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#223437]">
                Image Gallery: {mediaTarget.title}
              </h3>
              <p className="text-xs text-[#526568]">
                Upload JPEG, PNG, or WebP files (max 5 MB each) or add an image URL. Click the star to set the cover image.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMediaTarget(null)}
              className="p-1.5 text-[#526568] hover:text-[#223437]"
              aria-label="Close image manager"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleUploadMedia} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-[#526568] mb-1">Upload Files</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => setUploadFiles(e.target.files)}
                className="w-full text-xs text-[#223437] file:mr-3 file:py-2 file:px-3 file:border-0 file:bg-[#314E52] file:text-[#F5EEDC] file:rounded-sm file:text-xs file:font-medium"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#526568] mb-1">Or Image URL</label>
              <input
                placeholder="https://..."
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#526568] mb-1">Caption</label>
              <input
                placeholder="Garden terrace"
                value={imageCaption}
                onChange={(e) => setImageCaption(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={uploading}
                className="w-full h-10 inline-flex items-center justify-center gap-1.5 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Uploading…' : 'Add'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {(mediaTarget.images || []).map((img) => (
              <div
                key={img.id}
                className="bg-[#F5EEDC] border border-[#314E52]/15 rounded-sm overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] relative">
                  <SafeImage
                    src={img.imageUrl}
                    alt={img.caption || mediaTarget.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-[#526568]">
                    {img.isPrimary ? 'Cover image' : img.caption || 'Gallery image'}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {!img.isPrimary && (
                      <button
                        type="button"
                        title="Set as cover image"
                        onClick={() => handleSetPrimary(img.id)}
                        className="p-1 text-[#314E52] hover:text-[#9B5715]"
                      >
                        <Star className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Delete image"
                      onClick={() => handleDeleteImage(img.id)}
                      className="p-1 text-[#7A2E2E] hover:opacity-75"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {(mediaTarget.images || []).length === 0 && (
              <p className="col-span-full text-sm text-[#526568]">No gallery images uploaded yet.</p>
            )}
          </div>
        </div>
      )}

      {/* Properties Data Table */}
      <div className="overflow-x-auto border border-[#314E52]/15 bg-[#E7E6E1] rounded-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#314E52] text-[#F5EEDC] text-xs font-medium">
            <tr>
              <th className="py-3 px-4">Property</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4 text-right">Price</th>
              <th className="py-3 px-4 text-right">Area</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Featured</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#314E52]/12">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-8 px-4 text-center text-[#526568]">
                  Loading properties…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 px-4 text-center text-[#526568]">
                  No properties match your filter.
                </td>
              </tr>
            ) : (
              filtered.map((prop) => (
                <tr key={prop.id} className="hover:bg-[#F5EEDC]/60">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <SafeImage
                        src={prop.primaryImage}
                        alt={prop.title}
                        className="w-12 h-9 object-cover rounded-sm shrink-0"
                      />
                      <span className="font-medium text-[#223437] line-clamp-1">{prop.title}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#526568] whitespace-nowrap">{prop.propertyTypeName}</td>
                  <td className="py-3 px-4 text-[#526568] whitespace-nowrap">{prop.location}</td>
                  <td className="py-3 px-4 text-right tabular-nums font-medium whitespace-nowrap">
                    {formatPrice(prop.price, prop.status)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#526568] whitespace-nowrap">
                    {formatArea(prop.areaSqm)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <select
                      aria-label={`Status for ${prop.title}`}
                      value={prop.status}
                      onChange={(e) =>
                        handleQuickToggle(prop, { status: e.target.value as PropertyItem['status'] })
                      }
                      className={`h-8 px-2 text-xs font-medium bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm ${getStatusTextClass(prop.status)}`}
                    >
                      <option value="For Sale">For Sale</option>
                      <option value="For Rent">For Rent</option>
                      <option value="Sold">Sold</option>
                      <option value="Rented">Rented</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleQuickToggle(prop, { isFeatured: !prop.isFeatured })}
                      className={`text-xs font-medium ${
                        prop.isFeatured ? 'text-[#9B5715]' : 'text-[#526568]'
                      }`}
                    >
                      {prop.isFeatured ? 'Featured' : 'Standard'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMediaTarget(prop)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#314E52] hover:text-[#9B5715] transition-colors"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        Images ({prop.images?.length ?? 0})
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(prop)}
                        className="text-xs font-medium text-[#314E52] hover:text-[#9B5715] transition-colors"
                      >
                        Edit
                      </button>
                      {confirmDeleteId === prop.id ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(prop.id)}
                          className="text-xs font-semibold text-[#7A2E2E] hover:text-[#D90429] transition-colors"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(prop.id)}
                          className="text-xs font-medium text-[#7A2E2E] hover:text-[#D90429] transition-colors"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
