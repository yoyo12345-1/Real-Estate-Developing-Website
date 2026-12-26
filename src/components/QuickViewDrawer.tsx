import { useEffect, useState } from 'react';
import { ArrowRight, Check, Heart, Scale, X } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useCompare } from '../context/CompareContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { SafeImage } from './SafeImage.tsx';
import { formatArea, formatPrice, getStatusTextClass } from '../lib/format.ts';

export function QuickViewDrawer() {
  const { navigate } = useRouter();
  const { appUser, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const {
    quickViewProperty: property,
    closeQuickView,
    isCompared,
    toggleCompare,
    updatePropertyFavoriteState,
  } = useCompare();

  const [activeIdx, setActiveIdx] = useState(0);
  const [busyFav, setBusyFav] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
  }, [property?.id]);

  useEffect(() => {
    if (!property) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeQuickView();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [property, closeQuickView]);

  if (!property) return null;

  const images =
    property.images && property.images.length > 0
      ? property.images
      : [{ id: 0, propertyId: property.id, imageUrl: property.primaryImage, caption: property.title, isPrimary: true, sortOrder: 0 }];
  const currentImg = images[activeIdx] || images[0];
  const compared = isCompared(property.id);
  const pricePerSqm =
    property.areaSqm > 0 && property.status !== 'For Rent' && property.status !== 'Rented'
      ? Math.round(property.price / property.areaSqm)
      : null;

  const handleToggleFavorite = async () => {
    if (!appUser) {
      closeQuickView();
      navigate('/login');
      return;
    }
    setBusyFav(true);
    try {
      const method = property.isFavorited ? 'DELETE' : 'POST';
      const res = await authFetch(`/api/favorites/${property.id}`, { method });
      if (!res.ok) throw new Error('Could not update shortlist.');
      const next = !property.isFavorited;
      updatePropertyFavoriteState(property.id, next);
      await refreshProfile();
      showToast(next ? 'Saved to your shortlist.' : 'Removed from shortlist.', next ? 'success' : 'info');
    } catch {
      showToast('Unable to update shortlist right now.', 'error');
    } finally {
      setBusyFav(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-[#223437]/55 backdrop-blur-[2px]"
      onClick={closeQuickView}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={property.title}
        onClick={(e) => e.stopPropagation()}
        className="animate-drawer-in w-full max-w-xl h-full bg-[#F5EEDC] text-[#223437] border-l border-[#314E52]/20 overflow-y-auto flex flex-col"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[#F5EEDC]/95 backdrop-blur border-b border-[#314E52]/12">
          <div className="text-xs font-medium text-[#526568]">
            Quick Preview · <span className={getStatusTextClass(property.status)}>{property.status}</span>
          </div>
          <button
            type="button"
            aria-label="Close quick preview"
            onClick={closeQuickView}
            className="p-2 text-[#314E52] hover:text-[#9B5715] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          <div className="space-y-2.5">
            <div className="aspect-[16/10] overflow-hidden rounded-sm border border-[#314E52]/15 bg-[#E7E6E1]">
              <SafeImage
                src={currentImg.imageUrl}
                alt={currentImg.caption || property.title}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={img.id || i}
                    type="button"
                    onClick={() => setActiveIdx(i)}
                    className={`w-20 aspect-[4/3] shrink-0 overflow-hidden rounded-sm border-2 transition-all ${
                      i === activeIdx ? 'border-[#F2A154] opacity-100' : 'border-transparent opacity-65 hover:opacity-100'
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

          <div className="space-y-2">
            <div className="text-xs text-[#526568]">
              {property.propertyTypeName} · {property.location}
            </div>
            <h2 className="font-display text-3xl font-semibold text-[#223437] leading-tight">
              {property.title}
            </h2>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 pt-1">
              <span className="font-display text-3xl font-semibold text-[#314E52] tabular-nums">
                {formatPrice(property.price, property.status)}
              </span>
              {pricePerSqm !== null && (
                <span className="text-xs text-[#526568] tabular-nums">
                  {formatPrice(pricePerSqm)} / m²
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 py-4 border-y border-[#314E52]/15 text-center">
            <div>
              <div className="text-xs text-[#526568]">Area</div>
              <div className="text-sm font-semibold tabular-nums mt-0.5">{formatArea(property.areaSqm)}</div>
            </div>
            <div>
              <div className="text-xs text-[#526568]">Bedrooms</div>
              <div className="text-sm font-semibold tabular-nums mt-0.5">{property.bedrooms || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-[#526568]">Bathrooms</div>
              <div className="text-sm font-semibold tabular-nums mt-0.5">{property.bathrooms || '—'}</div>
            </div>
          </div>

          <p className="text-sm text-[#526568] leading-relaxed">
            {property.description}
          </p>

          <p className="text-xs text-[#526568]">
            Address: <span className="text-[#223437] font-medium">{property.address}, {property.location}</span>
          </p>
        </div>

        <div className="sticky bottom-0 p-5 bg-[#E7E6E1] border-t border-[#314E52]/15 flex flex-col gap-2.5">
          <Link
            to={`/properties/${property.slug}`}
            onClick={closeQuickView}
            className="w-full h-11 inline-flex items-center justify-center gap-2 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] transition-colors"
          >
            Open Full Listing & Inquiry
            <ArrowRight className="w-4 h-4" />
          </Link>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busyFav}
              onClick={handleToggleFavorite}
              className="h-10 inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-sm border border-[#314E52]/25 bg-[#F5EEDC] text-[#223437] hover:border-[#314E52] transition-colors"
            >
              <Heart
                className="w-4 h-4"
                fill={property.isFavorited ? '#C85A17' : 'none'}
                color={property.isFavorited ? '#C85A17' : 'currentColor'}
              />
              {property.isFavorited ? 'Saved' : 'Save Property'}
            </button>
            <button
              type="button"
              onClick={() => toggleCompare(property)}
              className={`h-10 inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-sm border transition-colors ${
                compared
                  ? 'bg-[#F2A154] text-[#223437] border-[#F2A154]'
                  : 'bg-[#F5EEDC] text-[#223437] border-[#314E52]/25 hover:border-[#314E52]'
              }`}
            >
              {compared ? <Check className="w-4 h-4" /> : <Scale className="w-4 h-4" />}
              {compared ? 'Comparing' : 'Compare'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
