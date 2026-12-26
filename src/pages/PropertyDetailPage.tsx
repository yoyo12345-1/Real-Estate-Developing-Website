import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Heart, MapPin, Scale } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useCompare } from '../context/CompareContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { authFetch, optionalAuthFetch } from '../lib/firebase.ts';
import { SafeImage } from '../components/SafeImage.tsx';
import { PropertyCard } from '../components/PropertyCard.tsx';
import { MortgageCalculator } from '../components/MortgageCalculator.tsx';
import { formatArea, formatDate, formatPrice, getStatusTextClass } from '../lib/format.ts';
import type { PropertyItem, ReviewItem } from '../types.ts';

export function PropertyDetailPage({ identifier }: { identifier: string }) {
  const { navigate } = useRouter();
  const { appUser, refreshProfile } = useAuth();
  const { isCompared, toggleCompare, updatePropertyFavoriteState } = useCompare();
  const { showToast } = useToast();
  const [property, setProperty] = useState<PropertyItem | null>(null);
  const [related, setRelated] = useState<PropertyItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [selectedImage, setSelectedImage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favBusy, setFavBusy] = useState(false);

  // Inquiry form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (appUser) {
      setFullName((prev) => prev || appUser.fullName || '');
      setEmail((prev) => prev || appUser.email || '');
      setPhone((prev) => prev || appUser.phone || '');
    }
  }, [appUser]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSelectedImage(0);
    optionalAuthFetch(`/api/properties/${encodeURIComponent(identifier)}`)
      .then(async (res) => {
        if (res.status === 404) throw new Error('NOT_FOUND');
        if (!res.ok) throw new Error('Unable to load property details.');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setProperty(data.property);
        setRelated(data.related || []);
        setReviews(data.reviews || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load property.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [identifier, appUser?.id]);

  const handleToggleFavorite = async (target: PropertyItem) => {
    if (!appUser) {
      navigate('/login');
      return;
    }
    setFavBusy(true);
    try {
      const method = target.isFavorited ? 'DELETE' : 'POST';
      const res = await authFetch(`/api/favorites/${target.id}`, { method });
      if (!res.ok) throw new Error('Could not update saved list.');
      const nextFav = !target.isFavorited;
      if (property && property.id === target.id) {
        setProperty({ ...property, isFavorited: nextFav });
      }
      setRelated((prev) =>
        prev.map((p) => (p.id === target.id ? { ...p, isFavorited: nextFav } : p)),
      );
      updatePropertyFavoriteState(target.id, nextFav);
      await refreshProfile();
      showToast(nextFav ? 'Saved to your shortlist.' : 'Removed from shortlist.', nextFav ? 'success' : 'info');
    } finally {
      setFavBusy(false);
    }
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;
    setSubmitting(true);
    setInquiryFeedback(null);
    try {
      const res = await optionalAuthFetch('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: property.id,
          fullName,
          email,
          phone,
          preferredDate,
          message,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setInquiryFeedback({ type: 'err', text: json.error || 'Unable to submit inquiry.' });
        return;
      }
      setInquiryFeedback({
        type: 'ok',
        text: json.message || 'Your inquiry has been submitted.',
      });
      setMessage('');
      setPreferredDate('');
      if (appUser) await refreshProfile();
    } catch {
      setInquiryFeedback({ type: 'err', text: 'Network error while submitting inquiry.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 space-y-6">
        <div className="h-8 w-40 bg-[#E7E6E1] animate-pulse rounded-sm" />
        <div className="aspect-[16/9] bg-[#E7E6E1] animate-pulse rounded-sm" />
      </div>
    );
  }

  if (error === 'NOT_FOUND' || !property) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-24 text-center space-y-5">
        <h1 className="font-display text-4xl font-semibold text-[#223437]">Property not found</h1>
        <p className="text-sm text-[#526568]">
          The requested listing may have been removed or the URL may be incorrect.
        </p>
        <Link
          to="/properties"
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC]"
        >
          Back to properties
        </Link>
      </div>
    );
  }

  const gallery =
    property.images && property.images.length > 0
      ? property.images
      : [{ id: 0, propertyId: property.id, imageUrl: property.primaryImage, caption: property.title, isPrimary: true, sortOrder: 0 }];
  const activeImg = gallery[selectedImage] || gallery[0];

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-12">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/properties"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#314E52] hover:text-[#9B5715] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          All properties
        </Link>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => toggleCompare(property)}
            className={`inline-flex items-center gap-2 px-4 h-10 text-sm font-medium rounded-sm border transition-colors ${
              isCompared(property.id)
                ? 'bg-[#F2A154] text-[#223437] border-[#F2A154]'
                : 'border-[#314E52]/25 text-[#314E52] hover:bg-[#E7E6E1]'
            }`}
          >
            {isCompared(property.id) ? <Check className="w-4 h-4" /> : <Scale className="w-4 h-4" />}
            {isCompared(property.id) ? 'Comparing' : 'Compare'}
          </button>
          <button
            type="button"
            disabled={favBusy}
            onClick={() => handleToggleFavorite(property)}
            className="inline-flex items-center gap-2 px-4 h-10 text-sm font-medium rounded-sm border border-[#314E52]/25 text-[#314E52] hover:bg-[#E7E6E1] transition-colors"
          >
            <Heart
              className="w-4 h-4"
              fill={property.isFavorited ? '#C85A17' : 'none'}
              color={property.isFavorited ? '#C85A17' : 'currentColor'}
            />
            {property.isFavorited ? 'Saved' : 'Save property'}
          </button>
        </div>
      </div>

      {/* Main Headline + Price Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#314E52]/15">
        <div className="space-y-2">
          <div className="flex items-center flex-wrap gap-2 text-xs font-medium text-[#526568]">
            <span className={getStatusTextClass(property.status)}>{property.status}</span>
            <span aria-hidden="true">·</span>
            <span>{property.propertyTypeName}</span>
            {property.isFeatured && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#9B5715]">Featured</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Listed {formatDate(property.createdAt)}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#223437] text-balance">
            {property.title}
          </h1>
          <p className="inline-flex items-center gap-1.5 text-sm text-[#526568]">
            <MapPin className="w-4 h-4 text-[#314E52]" />
            {property.address}, {property.location}
          </p>
        </div>

        <div className="lg:text-right shrink-0">
          <div className="text-xs text-[#526568] mb-0.5">
            {property.status === 'For Rent' || property.status === 'Rented' ? 'Guide Rent' : 'Guide Price'}
          </div>
          <div className="font-display text-4xl font-semibold text-[#314E52] tabular-nums">
            {formatPrice(property.price, property.status)}
          </div>
        </div>
      </div>

      {/* Gallery + Details + Inquiry Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 space-y-8">
          {/* Interactive Multi-Image Gallery */}
          <div className="space-y-3">
            <div className="aspect-[16/10] overflow-hidden rounded-sm border border-[#314E52]/12 bg-[#E7E6E1]">
              <SafeImage
                src={activeImg.imageUrl}
                alt={activeImg.caption || property.title}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
            {activeImg.caption && (
              <p className="text-xs text-[#526568]">{activeImg.caption}</p>
            )}
            {gallery.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 pt-1">
                {gallery.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    aria-label={`View image ${idx + 1}: ${img.caption || property.title}`}
                    className={`aspect-[4/3] overflow-hidden rounded-sm border-2 transition-colors ${
                      idx === selectedImage
                        ? 'border-[#F2A154]'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={img.imageUrl}
                      alt={img.caption || property.title}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Specification Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-y border-[#314E52]/15">
            <div>
              <div className="text-xs text-[#526568]">Floor / Land Area</div>
              <div className="mt-1 text-lg font-semibold text-[#223437] tabular-nums">
                {formatArea(property.areaSqm)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#526568]">Bedrooms</div>
              <div className="mt-1 text-lg font-semibold text-[#223437] tabular-nums">
                {property.bedrooms > 0 ? property.bedrooms : '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#526568]">Bathrooms</div>
              <div className="mt-1 text-lg font-semibold text-[#223437] tabular-nums">
                {property.bathrooms > 0 ? property.bathrooms : '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#526568]">Parking / Year</div>
              <div className="mt-1 text-lg font-semibold text-[#223437] tabular-nums">
                {property.parkingSpaces} · {property.yearBuilt || 'Land'}
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-4">
            <h2 className="font-display text-3xl font-semibold text-[#223437]">
              Overview
            </h2>
            <p className="text-[15px] leading-relaxed text-[#223437]/88 whitespace-pre-line max-w-prose">
              {property.description}
            </p>
          </div>

          {/* Location Summary */}
          <div className="bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm p-6 space-y-2">
            <h2 className="font-display text-2xl font-semibold text-[#223437]">
              Location Details
            </h2>
            <p className="text-sm text-[#526568]">
              {property.address}, {property.location}
            </p>
            <p className="text-xs text-[#526568]">
              Exact parcel plans, viewing access notes, and transport briefings are shared upon inquiry.
            </p>
          </div>

          {property.status === 'For Sale' && (
            <MortgageCalculator initialPrice={property.price} compact />
          )}

          {reviews.length > 0 && (
            <div className="space-y-4 pt-4">
              <h2 className="font-display text-2xl font-semibold text-[#223437]">
                Related Notes
              </h2>
              {reviews.map((r) => (
                <div key={r.id} className="p-5 bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm">
                  <p className="text-sm text-[#223437]">“{r.comment}”</p>
                  <p className="text-xs text-[#526568] mt-2">
                    {r.authorName} · {r.authorRole}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Inquiry Form Column */}
        <aside className="lg:col-span-4">
          <div className="bg-[#E7E6E1] border border-[#314E52]/15 rounded-sm p-6 sticky top-24 space-y-5">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#223437]">
                Request Details or Viewing
              </h2>
              <p className="text-xs text-[#526568] mt-1">
                Submit an inquiry directly against this listing.
              </p>
            </div>

            {inquiryFeedback && (
              <div
                className={`p-3 text-sm rounded-sm border ${
                  inquiryFeedback.type === 'ok'
                    ? 'bg-[#314E52] text-[#F5EEDC] border-[#314E52]'
                    : 'bg-[#F5EEDC] text-[#7A2E2E] border-[#7A2E2E]/40'
                }`}
              >
                {inquiryFeedback.text}
              </div>
            )}

            <form onSubmit={handleInquirySubmit} className="space-y-4">
              <div>
                <label htmlFor="inq-name" className="block text-xs font-medium text-[#526568] mb-1">
                  Full Name
                </label>
                <input
                  id="inq-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="inq-email" className="block text-xs font-medium text-[#526568] mb-1">
                  Email Address
                </label>
                <input
                  id="inq-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="inq-phone" className="block text-xs font-medium text-[#526568] mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  id="inq-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="inq-date" className="block text-xs font-medium text-[#526568] mb-1">
                  Preferred Viewing Date
                </label>
                <input
                  id="inq-date"
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="inq-msg" className="block text-xs font-medium text-[#526568] mb-1">
                  Message
                </label>
                <textarea
                  id="inq-msg"
                  required
                  rows={4}
                  minLength={10}
                  placeholder={`I would like to arrange a viewing or request floor plans for ${property.title}.`}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full p-3 text-sm bg-[#F5EEDC] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-colors disabled:opacity-50"
              >
                {submitting ? 'Submitting…' : 'Send Property Inquiry'}
              </button>
            </form>
            {!appUser && (
              <p className="text-xs text-[#526568]">
                <Link to="/login" className="text-[#314E52] font-medium hover:text-[#9B5715] transition-colors">
                  Sign in
                </Link>{' '}
                to track this inquiry inside your dashboard.
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* Related Properties */}
      {related.length > 0 && (
        <section className="pt-12 border-t border-[#314E52]/15 space-y-6">
          <h2 className="font-display text-3xl font-semibold text-[#223437]">
            Similar Properties
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {related.map((item) => (
              <PropertyCard
                key={item.id}
                property={item}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
