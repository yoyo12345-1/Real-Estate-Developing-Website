import React, { useState } from 'react';
import { Check, Eye, Heart, Scale } from 'lucide-react';
import { Link } from '../context/RouterContext.tsx';
import { useCompare } from '../context/CompareContext.tsx';
import { SafeImage } from './SafeImage.tsx';
import { formatArea, formatPrice, getStatusTextClass } from '../lib/format.ts';
import type { PropertyItem } from '../types.ts';

export function PropertyCard({
  property,
  onToggleFavorite,
  favoriteBusy = false,
}: {
  property: PropertyItem;
  onToggleFavorite?: (property: PropertyItem) => void;
  favoriteBusy?: boolean;
}) {
  const { isCompared, toggleCompare, openQuickView } = useCompare();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  const [heartPulse, setHeartPulse] = useState(false);
  const compared = isCompared(property.id);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - y) * 4,
      ry: (x - 0.5) * 4,
      gx: x * 100,
      gy: y * 100,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <article
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: tilt.active
          ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-3px)`
          : 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)',
      }}
      className="group relative flex flex-col bg-[#E7E6E1] border border-[#314E52]/12 hover:border-[#314E52]/30 rounded-sm overflow-hidden transition-[transform,border-color,box-shadow] duration-200 ease-out hover:shadow-[0_14px_30px_-14px_rgba(34,52,55,0.28)] will-change-transform"
    >
      {/* Subtle reactive light sheen following cursor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
        style={{
          opacity: tilt.active ? 1 : 0,
          background: `radial-gradient(320px circle at ${tilt.gx}% ${tilt.gy}%, rgba(242,161,84,0.12), transparent 65%)`,
        }}
      />

      <div className="relative aspect-[4/3] overflow-hidden bg-[#314E52]/10">
        <Link to={`/properties/${property.slug}`} className="block w-full h-full">
          <SafeImage
            src={property.primaryImage}
            alt={property.title}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          />
        </Link>

        {/* Action cluster: Quick View, Compare, Favorite */}
        <div className="absolute top-3 right-3 z-20 flex flex-col gap-2">
          {onToggleFavorite && (
            <button
              type="button"
              disabled={favoriteBusy}
              aria-label={property.isFavorited ? 'Remove from saved properties' : 'Save property'}
              onClick={(e) => {
                e.preventDefault();
                setHeartPulse(true);
                window.setTimeout(() => setHeartPulse(false), 380);
                onToggleFavorite(property);
              }}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-sm bg-[#F5EEDC]/94 border border-[#314E52]/15 transition-colors hover:bg-[#F5EEDC] ${
                property.isFavorited ? 'text-[#C85A17]' : 'text-[#314E52]'
              }`}
            >
              <Heart
                className={`w-4 h-4 ${heartPulse ? 'animate-heart-pop' : ''}`}
                fill={property.isFavorited ? 'currentColor' : 'none'}
                strokeWidth={1.75}
              />
            </button>
          )}
          <button
            type="button"
            aria-label={`Quick preview ${property.title}`}
            title="Quick preview"
            onClick={(e) => {
              e.preventDefault();
              openQuickView(property);
            }}
            className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-[#F5EEDC]/94 border border-[#314E52]/15 text-[#314E52] hover:bg-[#F5EEDC] hover:text-[#9B5715] transition-colors"
          >
            <Eye className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label={compared ? `Remove ${property.title} from compare` : `Compare ${property.title}`}
            title={compared ? 'In comparison' : 'Compare property'}
            onClick={(e) => {
              e.preventDefault();
              toggleCompare(property);
            }}
            className={`inline-flex items-center justify-center w-9 h-9 rounded-sm border transition-colors ${
              compared
                ? 'bg-[#F2A154] text-[#223437] border-[#F2A154]'
                : 'bg-[#F5EEDC]/94 text-[#314E52] border-[#314E52]/15 hover:bg-[#F5EEDC]'
            }`}
          >
            {compared ? <Check className="w-4 h-4" strokeWidth={2} /> : <Scale className="w-4 h-4" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      <div className="relative z-10 flex flex-col flex-1 p-5 gap-3">
        {/* Clean unboxed metadata row — zero pills */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs font-medium text-[#526568]">
          <span className={getStatusTextClass(property.status)}>{property.status}</span>
          <span aria-hidden="true">·</span>
          <span>{property.propertyTypeName || 'Property'}</span>
          {property.isFeatured && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#9B5715]">Featured</span>
            </>
          )}
        </div>

        <Link to={`/properties/${property.slug}`} className="block">
          <h3 className="font-display text-2xl font-semibold leading-snug text-[#223437] group-hover:text-[#314E52] transition-colors line-clamp-2">
            {property.title}
          </h3>
        </Link>

        <p className="text-sm text-[#526568] truncate">{property.location}</p>

        <div className="mt-auto pt-4 border-t border-[#314E52]/12 flex items-baseline justify-between gap-3">
          <span className="text-lg font-semibold text-[#314E52] tabular-nums">
            {formatPrice(property.price, property.status)}
          </span>
          <span className="text-xs text-[#526568] tabular-nums whitespace-nowrap">
            {property.bedrooms > 0 ? `${property.bedrooms} bd · ` : ''}
            {property.bathrooms > 0 ? `${property.bathrooms} ba · ` : ''}
            {formatArea(property.areaSqm)}
          </span>
        </div>
      </div>
    </article>
  );
}
