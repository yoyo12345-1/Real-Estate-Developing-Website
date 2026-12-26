import React, { useEffect, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { useCompare } from '../context/CompareContext.tsx';
import { authFetch, optionalAuthFetch } from '../lib/firebase.ts';
import { MEDIA } from '../lib/media.ts';
import { SafeImage } from '../components/SafeImage.tsx';
import { PropertyCard } from '../components/PropertyCard.tsx';
import { AnimatedCounter, Reveal } from '../components/ScrollEffects.tsx';
import { MortgageCalculator } from '../components/MortgageCalculator.tsx';
import type { PropertyItem, PropertyType, ReviewItem, SiteSettingsMap } from '../types.ts';

interface HomeData {
  featured: PropertyItem[];
  latest: PropertyItem[];
  propertyTypes: PropertyType[];
  reviews: ReviewItem[];
  locations: string[];
  settings: SiteSettingsMap;
}

const CATEGORY_IMAGES: Record<string, string> = {
  apartments: MEDIA.cityApartment,
  villas: MEDIA.coastalVilla,
  houses: MEDIA.familyHouse,
  commercial: MEDIA.commercialOffice,
  offices: MEDIA.commercialOffice,
  land: MEDIA.developmentLand,
};

export function HomePage() {
  const { navigate } = useRouter();
  const { appUser, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const { updatePropertyFavoriteState } = useCompare();

  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favBusyId, setFavBusyId] = useState<number | null>(null);

  // Interactive category filter for Latest Properties
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [filteredLatest, setFilteredLatest] = useState<PropertyItem[] | null>(null);
  const [filteringLatest, setFilteringLatest] = useState(false);

  // Cursor-reactive hero spotlight + parallax
  const [heroMouse, setHeroMouse] = useState({ x: 50, y: 40, dx: 0, dy: 0, active: false });

  // Quick hero search state
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    optionalAuthFetch('/api/public/home')
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load homepage data.');
        return res.json();
      })
      .then((json: HomeData) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load homepage.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appUser?.id]);

  const handleCategorySwitch = async (slug: string) => {
    setActiveCategory(slug);
    if (slug === 'all') {
      setFilteredLatest(null);
      return;
    }
    setFilteringLatest(true);
    try {
      const res = await optionalAuthFetch(`/api/properties?type=${encodeURIComponent(slug)}&limit=6`);
      if (res.ok) {
        const json = await res.json();
        setFilteredLatest(json.properties || []);
      }
    } catch {
      showToast('Unable to filter properties right now.', 'error');
    } finally {
      setFilteringLatest(false);
    }
  };

  const handleHeroMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * -14;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * -10;
    setHeroMouse({ x, y, dx, dy, active: true });
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (location) params.set('location', location);
    if (type) params.set('type', type);
    if (status) params.set('status', status);
    const qs = params.toString();
    navigate(`/search${qs ? `?${qs}` : ''}`);
  };

  const handleToggleFavorite = async (property: PropertyItem) => {
    if (!appUser) {
      navigate('/login');
      return;
    }
    setFavBusyId(property.id);
    try {
      const method = property.isFavorited ? 'DELETE' : 'POST';
      const res = await authFetch(`/api/favorites/${property.id}`, { method });
      if (!res.ok) throw new Error('Could not update saved properties.');
      const nextFav = !property.isFavorited;
      setData((prev) =>
        prev
          ? {
              ...prev,
              featured: prev.featured.map((p) =>
                p.id === property.id ? { ...p, isFavorited: nextFav } : p,
              ),
              latest: prev.latest.map((p) =>
                p.id === property.id ? { ...p, isFavorited: nextFav } : p,
              ),
            }
          : prev,
      );
      setFilteredLatest((prev) =>
        prev ? prev.map((p) => (p.id === property.id ? { ...p, isFavorited: nextFav } : p)) : prev,
      );
      updatePropertyFavoriteState(property.id, nextFav);
      await refreshProfile();
      showToast(nextFav ? 'Saved to your shortlist.' : 'Removed from saved properties.', nextFav ? 'success' : 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setFavBusyId(null);
    }
  };

  const s = data?.settings || {};
  const visibleLatest = activeCategory === 'all' ? data?.latest || [] : filteredLatest || [];

  return (
    <div>
      {/* 1. Interactive Hero Section with cursor-reactive lighting & micro-parallax */}
      <section
        onMouseMove={handleHeroMove}
        onMouseLeave={() => setHeroMouse((prev) => ({ ...prev, dx: 0, dy: 0, active: false }))}
        className="relative bg-[#314E52] text-[#F5EEDC] overflow-hidden"
      >
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="w-full h-full transition-transform duration-500 ease-out will-change-transform"
            style={{
              transform: `scale(1.06) translate3d(${heroMouse.dx}px, ${heroMouse.dy}px, 0)`,
            }}
          >
            <SafeImage
              src={MEDIA.heroEstate}
              alt="Contemporary limestone residence with reflecting pool at dusk"
              loading="eager"
              className="w-full h-full object-cover animate-hero-drift"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#223437]/92 via-[#223437]/58 to-[#223437]/42" />
          {/* Warm cursor-reactive twilight light wash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{
              opacity: heroMouse.active ? 1 : 0,
              background: `radial-gradient(560px circle at ${heroMouse.x}% ${heroMouse.y}%, rgba(242,161,84,0.18), transparent 60%)`,
            }}
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-20 pb-16 sm:pt-28 sm:pb-24">
          <div className="max-w-3xl space-y-5">
            <h1 className="font-display font-semibold text-4xl sm:text-5xl lg:text-[3.75rem] leading-[1.08] tracking-tight text-balance text-[#F5EEDC]">
              {s.hero_headline || 'Residences and spaces shaped for lasting calm'}
            </h1>
            <p className="text-base sm:text-lg text-[#F5EEDC]/88 leading-relaxed max-w-2xl">
              {s.hero_subtitle ||
                'Explore architectural apartments, stone villas, detached homes, boutique offices, and serviced land parcels across regional developments.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                to="/properties"
                className="group inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
              >
                Explore Portfolio
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium rounded-sm border border-[#F5EEDC]/45 text-[#F5EEDC] hover:bg-[#F5EEDC]/12 transition-all duration-200 whitespace-nowrap shrink-0"
              >
                Arrange Consultation
              </Link>
            </div>
          </div>

          {/* Integrated Hero Property Search Component */}
          <form
            onSubmit={handleHeroSearch}
            className="mt-12 bg-[#F5EEDC]/96 backdrop-blur-sm text-[#223437] p-4 sm:p-5 rounded-sm border border-[#314E52]/15 max-w-5xl shadow-[0_20px_50px_-24px_rgba(0,0,0,0.45)]"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                aria-label="Search keyword"
                placeholder="Search title or street..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="h-11 px-3 text-sm bg-white/85 text-[#223437] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
              />
              <select
                aria-label="Location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="h-11 px-3 text-sm bg-white/85 text-[#223437] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
              >
                <option value="">All locations</option>
                {(data?.locations || []).map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              <select
                aria-label="Property type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="h-11 px-3 text-sm bg-white/85 text-[#223437] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
              >
                <option value="">All types</option>
                {(data?.propertyTypes || []).map((pt) => (
                  <option key={pt.id} value={pt.slug}>
                    {pt.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Listing status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-11 px-3 text-sm bg-white/85 text-[#223437] border border-[#314E52]/20 rounded-sm focus:border-[#314E52] focus:outline-none"
              >
                <option value="">Buy or rent</option>
                <option value="For Sale">For Sale</option>
                <option value="For Rent">For Rent</option>
              </select>
              <button
                type="submit"
                className="h-11 px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] transition-colors whitespace-nowrap shrink-0"
              >
                <Search className="w-4 h-4" />
                Search
              </button>
            </div>
          </form>
        </div>
      </section>

      {error && (
        <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-8">
          <div className="p-4 bg-[#E7E6E1] border border-[#7A2E2E]/30 text-[#7A2E2E] text-sm rounded-sm">
            {error}
          </div>
        </div>
      )}

      {/* 2. Featured Properties with staggered Reveal & Quick Preview/Compare */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#314E52]/12">
            <div>
              <p className="text-xs font-medium text-[#9B5715] mb-1">Curated Portfolio · Demo Records</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#223437]">
                Featured Properties
              </h2>
            </div>
            <Link
              to="/search?featured=true"
              className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#314E52] hover:text-[#9B5715] transition-colors whitespace-nowrap shrink-0"
            >
              View all featured
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </Reveal>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 pt-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-96 bg-[#E7E6E1] animate-pulse rounded-sm" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 pt-8">
            {(data?.featured || []).slice(0, 6).map((prop, idx) => (
              <Reveal key={prop.id} delayMs={idx * 70}>
                <PropertyCard
                  property={prop}
                  onToggleFavorite={handleToggleFavorite}
                  favoriteBusy={favBusyId === prop.id}
                />
              </Reveal>
            ))}
          </div>
        )}
      </section>

      {/* 3. Company Statistics Strip with animated count-up */}
      <section className="bg-[#314E52] text-[#F5EEDC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { value: s.stat_delivered_value || '9', label: s.stat_delivered_label || 'Demo Listings Active' },
              { value: s.stat_pipeline_value || '6', label: s.stat_pipeline_label || 'Property Categories' },
              { value: s.stat_regions_value || '5', label: s.stat_regions_label || 'Showcase Regions' },
              { value: s.stat_occupancy_value || '100%', label: s.stat_occupancy_label || 'Database-Backed CRUD' },
            ].map((stat, idx) => (
              <Reveal key={stat.label} delayMs={idx * 80} className="border-t border-[#F5EEDC]/20 pt-4">
                <div className="font-display text-4xl sm:text-5xl font-semibold text-[#F2A154] tabular-nums">
                  <AnimatedCounter value={stat.value} />
                </div>
                <div className="mt-1 text-sm text-[#F5EEDC]/80">{stat.label}</div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Property Categories */}
      <section className="bg-[#E7E6E1] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#314E52]/12">
              <div>
                <p className="text-xs font-medium text-[#526568] mb-1">Browse by Typology</p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#223437]">
                  Property Categories
                </h2>
              </div>
              <Link
                to="/properties"
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#314E52] hover:text-[#9B5715] transition-colors whitespace-nowrap shrink-0"
              >
                Browse full catalog
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-8">
            {(data?.propertyTypes || []).map((pt, idx) => (
              <Reveal key={pt.id} delayMs={idx * 60}>
                <Link
                  to={`/search?type=${encodeURIComponent(pt.slug)}`}
                  className="group relative block aspect-[16/10] overflow-hidden rounded-sm border border-[#314E52]/15 bg-[#314E52]"
                >
                  <SafeImage
                    src={CATEGORY_IMAGES[pt.slug] || MEDIA.heroEstate}
                    alt={pt.name}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#223437]/88 via-[#223437]/30 to-transparent transition-opacity duration-300 group-hover:from-[#223437]/94" />
                  <div className="absolute bottom-0 inset-x-0 p-5 flex items-end justify-between gap-4 text-[#F5EEDC]">
                    <div>
                      <h3 className="font-display text-2xl font-semibold">{pt.name}</h3>
                      <p className="text-xs text-[#F5EEDC]/80 mt-0.5 tabular-nums">
                        {pt.propertyCount ?? 0} {(pt.propertyCount ?? 0) === 1 ? 'listing' : 'listings'}
                      </p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-[#F2A154] shrink-0 transition-transform duration-200 group-hover:translate-x-1.5" />
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. About Split Section */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <Reveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <div className="lg:col-span-6 relative min-h-[340px] rounded-sm overflow-hidden border border-[#314E52]/12 group">
              <SafeImage
                src={MEDIA.familyHouse}
                alt="Contemporary brick and timber detached home"
                className="w-full h-full object-cover lg:h-full transition-transform duration-700 group-hover:scale-[1.03]"
              />
            </div>
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div>
                <p className="text-xs font-medium text-[#9B5715] mb-2">About the Practice</p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#223437] text-balance">
                  {s.about_headline || 'Built with natural materials and honest proportions'}
                </h2>
              </div>
              <p className="text-[15px] sm:text-base text-[#526568] leading-relaxed max-w-prose">
                {s.about_body ||
                  'Kestrel Estates plans and delivers residential, commercial, and land developments rooted in daylight, thermal efficiency, and enduring site craft. All figures, listings, and reviews shown in this initial workspace are clearly marked demonstration entries.'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#314E52]/15">
                <div>
                  <h3 className="font-sans text-sm font-semibold text-[#223437]">
                    01. Transparent Records
                  </h3>
                  <p className="mt-1.5 text-sm text-[#526568] leading-relaxed">
                    Structured property specifications, floor areas, parking details, and imagery stored relationally.
                  </p>
                </div>
                <div>
                  <h3 className="font-sans text-sm font-semibold text-[#223437]">
                    02. Direct Inquiry Tracking
                  </h3>
                  <p className="mt-1.5 text-sm text-[#526568] leading-relaxed">
                    Every viewing request is logged and updated from review through scheduled site visit.
                  </p>
                </div>
              </div>
              <div className="pt-2">
                <Link
                  to="/about"
                  className="group inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] transition-colors"
                >
                  Read more about us
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 6. Latest Properties with Live Interactive Category Switcher */}
      <section className="bg-[#E7E6E1] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <Reveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#314E52]/12">
              <div>
                <p className="text-xs font-medium text-[#526568] mb-1">Recently Added</p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#223437]">
                  Latest Properties
                </h2>
              </div>

              {/* Interactive segmented filter tabs */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F5EEDC] border border-[#314E52]/15 rounded-sm">
                <button
                  type="button"
                  onClick={() => handleCategorySwitch('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                    activeCategory === 'all'
                      ? 'bg-[#314E52] text-[#F5EEDC]'
                      : 'text-[#526568] hover:text-[#223437]'
                  }`}
                >
                  All
                </button>
                {(data?.propertyTypes || []).map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => handleCategorySwitch(pt.slug)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                      activeCategory === pt.slug
                        ? 'bg-[#314E52] text-[#F5EEDC]'
                        : 'text-[#526568] hover:text-[#223437]'
                    }`}
                  >
                    {pt.name}
                  </button>
                ))}
              </div>
            </div>
          </Reveal>

          {filteringLatest ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 pt-8">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-96 bg-[#F5EEDC]/70 animate-pulse rounded-sm" />
              ))}
            </div>
          ) : visibleLatest.length === 0 ? (
            <div className="mt-8 p-12 text-center bg-[#F5EEDC] border border-[#314E52]/12 rounded-sm space-y-3">
              <p className="text-sm text-[#526568]">No listings available in this category right now.</p>
              <button
                type="button"
                onClick={() => handleCategorySwitch('all')}
                className="px-4 py-2 text-xs font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC]"
              >
                Show all listings
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 pt-8">
              {visibleLatest.slice(0, 6).map((prop, idx) => (
                <Reveal key={prop.id} delayMs={idx * 60}>
                  <PropertyCard
                    property={prop}
                    onToggleFavorite={handleToggleFavorite}
                    favoriteBusy={favBusyId === prop.id}
                  />
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7. Interactive Live Payment & Budget Estimator */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
        <Reveal>
          <MortgageCalculator initialPrice={1400000} showSearchCta />
        </Reveal>
      </section>

      {/* 8. Why Choose Us */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-16 sm:pb-20">
        <Reveal>
          <div className="max-w-2xl pb-10">
            <p className="text-xs font-medium text-[#9B5715] mb-1">Standards & Process</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#223437]">
              Why Choose {s.company_name || 'Kestrel Estates'}
            </h2>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 border-t border-[#314E52]/15 pt-8">
          {[
            {
              num: '01',
              title: 'Multi-Parameter Search',
              body: 'Filter listings simultaneously by location, property type, price range, bedroom and bathroom count, area, and listing status.',
            },
            {
              num: '02',
              title: 'Protected Role Access',
              body: 'Customer accounts manage saved shortlists and inquiries, while administrator routes verify role permissions on the server.',
            },
            {
              num: '03',
              title: 'Side-by-Side Comparison',
              body: 'Preview listings instantly in a slide-over drawer and compare up to three properties across price per m², area, and specifications.',
            },
          ].map((item, idx) => (
            <Reveal key={item.num} delayMs={idx * 80} className="space-y-3">
              <span className="font-display text-3xl font-semibold text-[#F2A154] tabular-nums">
                {item.num}.
              </span>
              <h3 className="font-display text-2xl font-semibold text-[#223437]">{item.title}</h3>
              <p className="text-sm text-[#526568] leading-relaxed">{item.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 9. Testimonials */}
      {(data?.reviews || []).length > 0 && (
        <section className="bg-[#E7E6E1] py-16 sm:py-20 border-t border-[#314E52]/10">
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <Reveal>
              <div className="pb-8 border-b border-[#314E52]/12">
                <p className="text-xs font-medium text-[#526568] mb-1">
                  Client Feedback · Demonstration Placeholder Entries
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#223437]">
                  Testimonials
                </h2>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8">
              {(data?.reviews || []).slice(0, 3).map((review, idx) => (
                <Reveal key={review.id} delayMs={idx * 80}>
                  <figure className="h-full bg-[#F5EEDC] border border-[#314E52]/12 hover:border-[#314E52]/30 rounded-sm p-6 flex flex-col justify-between gap-6 transition-all duration-200 hover:-translate-y-0.5">
                    <blockquote className="text-sm text-[#223437] leading-relaxed">
                      “{review.comment}”
                    </blockquote>
                    <figcaption className="pt-4 border-t border-[#314E52]/12">
                      <div className="text-sm font-semibold text-[#314E52]">{review.authorName}</div>
                      <div className="text-xs text-[#526568] mt-0.5">
                        {review.authorRole}
                        {review.isDemo ? ' · Demo' : ''}
                      </div>
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 10. Final Call to Action */}
      <section className="bg-[#243B3E] text-[#F5EEDC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-balance">
              Ready to explore upcoming developments or arrange a private viewing?
            </h2>
            <p className="text-sm sm:text-base text-[#F5EEDC]/78">
              Speak directly with our advisory team or manage your saved portfolio online.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <Link
              to="/contact"
              className="px-6 py-3 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-colors whitespace-nowrap"
            >
              Contact Advisory Team
            </Link>
            <Link
              to="/properties"
              className="px-6 py-3 text-sm font-medium rounded-sm border border-[#F5EEDC]/40 text-[#F5EEDC] hover:bg-[#F5EEDC]/10 transition-colors whitespace-nowrap"
            >
              Browse Properties
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
