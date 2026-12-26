import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRouter } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { useCompare } from '../context/CompareContext.tsx';
import { authFetch, optionalAuthFetch } from '../lib/firebase.ts';
import { PropertyCard } from '../components/PropertyCard.tsx';
import {
  EMPTY_FILTERS,
  SearchFilterBar,
  filtersToSearchParams,
  parseSearchParamsToFilters,
  type SearchFilterState,
} from '../components/SearchFilterBar.tsx';
import type { PropertyItem, PropertyType } from '../types.ts';

export function PropertiesPage({ mode = 'catalog' }: { mode?: 'catalog' | 'search' }) {
  const { search, navigate } = useRouter();
  const { appUser, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const { updatePropertyFavoriteState } = useCompare();
  const basePath = mode === 'search' ? '/search' : '/properties';

  const parsed = parseSearchParamsToFilters(search);
  const [filters, setFilters] = useState<SearchFilterState>(parsed.filters);
  const [propertyTypes, setPropertyTypes] = useState<PropertyType[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(parsed.page);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favBusyId, setFavBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const next = parseSearchParamsToFilters(search);
    setFilters(next.filters);
    setPage(next.page);
  }, [search]);

  useEffect(() => {
    fetch('/api/property-types')
      .then((r) => r.json())
      .then((j) => setPropertyTypes(j.propertyTypes || []))
      .catch(() => {});
  }, []);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = search ? `${search}&limit=9` : '?limit=9';
      const res = await optionalAuthFetch(`/api/properties${qs}`);
      if (!res.ok) throw new Error('Unable to load properties.');
      const data = await res.json();
      setProperties(data.properties || []);
      setTotal(Number(data.total || 0));
      setPage(Number(data.page || 1));
      setTotalPages(Number(data.totalPages || 1));
      if (Array.isArray(data.locations)) {
        setLocations(data.locations);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load properties.');
    } finally {
      setLoading(false);
    }
  }, [search, appUser?.id]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`${basePath}${filtersToSearchParams(filters, 1)}`);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    navigate(basePath);
  };

  const goToPage = (targetPage: number) => {
    navigate(`${basePath}${filtersToSearchParams(filters, targetPage)}`);
  };

  const handleToggleFavorite = async (property: PropertyItem) => {
    if (!appUser) {
      navigate('/login');
      return;
    }
    setFavBusyId(property.id);
    setNotice('');
    try {
      const method = property.isFavorited ? 'DELETE' : 'POST';
      const res = await authFetch(`/api/favorites/${property.id}`, { method });
      if (!res.ok) throw new Error('Could not update saved properties.');
      const nextFav = !property.isFavorited;
      setProperties((prev) =>
        prev.map((p) => (p.id === property.id ? { ...p, isFavorited: nextFav } : p)),
      );
      updatePropertyFavoriteState(property.id, nextFav);
      await refreshProfile();
      setNotice('');
      showToast(nextFav ? 'Saved to your shortlist.' : 'Removed from saved properties.', nextFav ? 'success' : 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save property.', 'error');
    } finally {
      setFavBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
      <div className="pb-6 border-b border-[#314E52]/15">
        <p className="text-xs font-medium text-[#9B5715] mb-1">
          {mode === 'search' ? 'Filtered Portfolio Search' : 'Full Development Catalog'}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#223437]">
          {mode === 'search' ? 'Search Results' : 'Properties'}
        </h1>
        <p className="mt-2 text-sm text-[#526568] max-w-2xl">
          Combine location, property type, listing status, price range, rooms, and floor area filters against the live relational database.
        </p>
      </div>

      <SearchFilterBar
        filters={filters}
        onChange={setFilters}
        onSubmit={handleSubmit}
        onReset={handleReset}
        propertyTypes={propertyTypes}
        locations={locations}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-[#526568]">
        <div className="tabular-nums">
          {loading ? 'Searching listings…' : `Showing ${properties.length} of ${total} ${total === 1 ? 'property' : 'properties'}`}
        </div>
        {notice && <span className="text-[#314E52] font-medium">{notice}</span>}
      </div>

      {error && (
        <div className="p-4 bg-[#E7E6E1] border border-[#7A2E2E]/30 text-[#7A2E2E] text-sm rounded-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-96 bg-[#E7E6E1] animate-pulse rounded-sm" />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <div className="py-16 px-6 text-center bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm space-y-4">
          <h2 className="font-display text-3xl font-semibold text-[#223437]">
            No matching properties found
          </h2>
          <p className="text-sm text-[#526568] max-w-md mx-auto">
            Try clearing one or more filters or broadening your price and area range to view more listings.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] transition-colors"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {properties.map((prop) => (
            <PropertyCard
              key={prop.id}
              property={prop}
              onToggleFavorite={handleToggleFavorite}
              favoriteBusy={favBusyId === prop.id}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="Pagination"
          className="pt-6 border-t border-[#314E52]/12 flex items-center justify-between gap-4"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => goToPage(page - 1)}
            className="inline-flex items-center gap-1.5 px-4 h-10 text-sm font-medium rounded-sm border border-[#314E52]/25 text-[#314E52] hover:bg-[#E7E6E1] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <span className="text-sm text-[#526568] tabular-nums">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => goToPage(page + 1)}
            className="inline-flex items-center gap-1.5 px-4 h-10 text-sm font-medium rounded-sm border border-[#314E52]/25 text-[#314E52] hover:bg-[#E7E6E1] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      )}
    </div>
  );
}
