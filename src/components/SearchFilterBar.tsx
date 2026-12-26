import React from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type { PropertyType } from '../types.ts';

export interface SearchFilterState {
  q: string;
  location: string;
  type: string;
  status: string;
  minPrice: string;
  maxPrice: string;
  bedrooms: string;
  bathrooms: string;
  minArea: string;
  maxArea: string;
  featured: boolean;
  sort: string;
}

export const EMPTY_FILTERS: SearchFilterState = {
  q: '',
  location: '',
  type: '',
  status: '',
  minPrice: '',
  maxPrice: '',
  bedrooms: '',
  bathrooms: '',
  minArea: '',
  maxArea: '',
  featured: false,
  sort: 'newest',
};

export function filtersToSearchParams(filters: SearchFilterState, page = 1): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.location.trim()) params.set('location', filters.location.trim());
  if (filters.type) params.set('type', filters.type);
  if (filters.status) params.set('status', filters.status);
  if (filters.minPrice) params.set('minPrice', filters.minPrice);
  if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
  if (filters.bedrooms) params.set('bedrooms', filters.bedrooms);
  if (filters.bathrooms) params.set('bathrooms', filters.bathrooms);
  if (filters.minArea) params.set('minArea', filters.minArea);
  if (filters.maxArea) params.set('maxArea', filters.maxArea);
  if (filters.featured) params.set('featured', 'true');
  if (filters.sort && filters.sort !== 'newest') params.set('sort', filters.sort);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function parseSearchParamsToFilters(search: string): {
  filters: SearchFilterState;
  page: number;
} {
  const params = new URLSearchParams(search);
  return {
    filters: {
      q: params.get('q') || '',
      location: params.get('location') || '',
      type: params.get('type') || '',
      status: params.get('status') || '',
      minPrice: params.get('minPrice') || '',
      maxPrice: params.get('maxPrice') || '',
      bedrooms: params.get('bedrooms') || '',
      bathrooms: params.get('bathrooms') || '',
      minArea: params.get('minArea') || '',
      maxArea: params.get('maxArea') || '',
      featured: params.get('featured') === 'true',
      sort: params.get('sort') || 'newest',
    },
    page: Math.max(1, Number(params.get('page')) || 1),
  };
}

export function SearchFilterBar({
  filters,
  onChange,
  onSubmit,
  onReset,
  propertyTypes,
  locations,
  compact = false,
}: {
  filters: SearchFilterState;
  onChange: (next: SearchFilterState) => void;
  onSubmit: (e: React.FormEvent) => void;
  onReset: () => void;
  propertyTypes: PropertyType[];
  locations: string[];
  compact?: boolean;
}) {
  const inputClass =
    'w-full h-11 px-3 text-sm bg-[#F5EEDC] text-[#223437] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none';
  const labelClass = 'block text-xs font-medium text-[#526568] mb-1.5';

  return (
    <form
      onSubmit={onSubmit}
      className={`bg-[#E7E6E1] border border-[#314E52]/14 rounded-sm ${compact ? 'p-4' : 'p-6'}`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label htmlFor="filter-q" className={labelClass}>
            Keyword
          </label>
          <input
            id="filter-q"
            type="text"
            placeholder="Title, street, feature..."
            value={filters.q}
            onChange={(e) => onChange({ ...filters, q: e.target.value })}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="filter-location" className={labelClass}>
            Location
          </label>
          <select
            id="filter-location"
            value={filters.location}
            onChange={(e) => onChange({ ...filters, location: e.target.value })}
            className={inputClass}
          >
            <option value="">All locations</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-type" className={labelClass}>
            Property Type
          </label>
          <select
            id="filter-type"
            value={filters.type}
            onChange={(e) => onChange({ ...filters, type: e.target.value })}
            className={inputClass}
          >
            <option value="">All categories</option>
            {propertyTypes.map((pt) => (
              <option key={pt.id} value={pt.slug}>
                {pt.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-status" className={labelClass}>
            Listing Status
          </label>
          <select
            id="filter-status"
            value={filters.status}
            onChange={(e) => onChange({ ...filters, status: e.target.value })}
            className={inputClass}
          >
            <option value="">All statuses</option>
            <option value="For Sale">For Sale</option>
            <option value="For Rent">For Rent</option>
            <option value="Sold">Sold</option>
            <option value="Rented">Rented</option>
          </select>
        </div>

        {!compact && (
          <>
            <div>
              <label htmlFor="filter-min-price" className={labelClass}>
                Min Price (£)
              </label>
              <input
                id="filter-min-price"
                type="number"
                min={0}
                placeholder="No minimum"
                value={filters.minPrice}
                onChange={(e) => onChange({ ...filters, minPrice: e.target.value })}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="filter-max-price" className={labelClass}>
                Max Price (£)
              </label>
              <input
                id="filter-max-price"
                type="number"
                min={0}
                placeholder="No maximum"
                value={filters.maxPrice}
                onChange={(e) => onChange({ ...filters, maxPrice: e.target.value })}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="filter-beds" className={labelClass}>
                  Bedrooms
                </label>
                <select
                  id="filter-beds"
                  value={filters.bedrooms}
                  onChange={(e) => onChange({ ...filters, bedrooms: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Any</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}+
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-baths" className={labelClass}>
                  Bathrooms
                </label>
                <select
                  id="filter-baths"
                  value={filters.bathrooms}
                  onChange={(e) => onChange({ ...filters, bathrooms: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Any</option>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}+
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="filter-min-area" className={labelClass}>
                  Min m²
                </label>
                <input
                  id="filter-min-area"
                  type="number"
                  min={0}
                  placeholder="Min"
                  value={filters.minArea}
                  onChange={(e) => onChange({ ...filters, minArea: e.target.value })}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="filter-max-area" className={labelClass}>
                  Max m²
                </label>
                <input
                  id="filter-max-area"
                  type="number"
                  min={0}
                  placeholder="Max"
                  value={filters.maxArea}
                  onChange={(e) => onChange({ ...filters, maxArea: e.target.value })}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-[#314E52]/12 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          {!compact && (
            <label className="inline-flex items-center gap-2 text-sm text-[#223437] cursor-pointer">
              <input
                type="checkbox"
                checked={filters.featured}
                onChange={(e) => onChange({ ...filters, featured: e.target.checked })}
                className="w-4 h-4 accent-[#314E52]"
              />
              Featured properties only
            </label>
          )}
          <div className="flex items-center gap-2">
            <label htmlFor="filter-sort" className="text-xs font-medium text-[#526568]">
              Sort by
            </label>
            <select
              id="filter-sort"
              value={filters.sort}
              onChange={(e) => onChange({ ...filters, sort: e.target.value })}
              className="h-9 px-2.5 text-xs bg-[#F5EEDC] text-[#223437] border border-[#314E52]/20 rounded-sm"
            >
              <option value="newest">Newest listed</option>
              <option value="oldest">Oldest listed</option>
              <option value="price_asc">Price: Low to high</option>
              <option value="price_desc">Price: High to low</option>
              <option value="area_desc">Largest area</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-4 h-10 text-sm font-medium text-[#314E52] border border-[#314E52]/25 rounded-sm hover:bg-[#F5EEDC] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 h-10 text-sm font-semibold text-[#223437] bg-[#F2A154] rounded-sm hover:bg-[#DE8E40] transition-colors whitespace-nowrap shrink-0"
          >
            <Search className="w-4 h-4" />
            Search Properties
          </button>
        </div>
      </div>
    </form>
  );
}
