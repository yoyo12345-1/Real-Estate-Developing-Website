import { ArrowRight, Scale, Trash2, X } from 'lucide-react';
import { Link } from '../context/RouterContext.tsx';
import { useCompare } from '../context/CompareContext.tsx';
import { SafeImage } from './SafeImage.tsx';
import { formatArea, formatPrice, getStatusTextClass } from '../lib/format.ts';

export function CompareTray() {
  const {
    compareItems,
    removeCompare,
    clearCompare,
    compareOpen,
    setCompareOpen,
  } = useCompare();

  if (compareItems.length === 0) return null;

  const saleItemsWithArea = compareItems.filter(
    (p) => p.areaSqm > 0 && p.status !== 'For Rent' && p.status !== 'Rented',
  );
  const lowestPricePerSqm =
    saleItemsWithArea.length > 1
      ? Math.min(...saleItemsWithArea.map((p) => p.price / p.areaSqm))
      : null;
  const largestArea =
    compareItems.length > 1 ? Math.max(...compareItems.map((p) => p.areaSqm)) : null;

  return (
    <>
      {/* Floating bottom tray */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-2rem)] max-w-3xl animate-tray-up">
        <div className="bg-[#314E52] text-[#F5EEDC] border border-[#F2A154]/55 rounded-sm px-4 py-3 shadow-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Scale className="w-4 h-4 text-[#F2A154] shrink-0" />
            <div className="flex items-center gap-2">
              {compareItems.map((item) => (
                <div key={item.id} className="relative group">
                  <SafeImage
                    src={item.primaryImage}
                    alt={item.title}
                    className="w-11 h-8 object-cover rounded-sm border border-[#F5EEDC]/25"
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${item.title} from comparison`}
                    onClick={() => removeCompare(item.id)}
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#D90429] text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <span className="text-xs text-[#F5EEDC]/85 tabular-nums whitespace-nowrap">
              {compareItems.length} / 3 selected
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={clearCompare}
              className="px-3 h-9 text-xs font-medium text-[#F5EEDC]/80 hover:text-[#F5EEDC] transition-colors"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="px-4 h-9 text-xs font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-colors whitespace-nowrap"
            >
              Compare Side by Side
            </button>
          </div>
        </div>
      </div>

      {/* Full side-by-side comparison modal */}
      {compareOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#223437]/65 backdrop-blur-[2px]"
          onClick={() => setCompareOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Property comparison"
            onClick={(e) => e.stopPropagation()}
            className="animate-toast-in w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-[#F5EEDC] text-[#223437] border border-[#314E52]/25 rounded-sm"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[#314E52] text-[#F5EEDC]">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold">
                  Side-by-Side Comparison
                </h2>
                <p className="text-xs text-[#F5EEDC]/75">
                  Comparing {compareItems.length} selected listings across price, dimensions, and value per m².
                </p>
              </div>
              <button
                type="button"
                aria-label="Close comparison"
                onClick={() => setCompareOpen(false)}
                className="p-2 text-[#F5EEDC] hover:text-[#F2A154] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-x-auto p-6">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr>
                    <th className="w-36 pb-4 text-xs font-medium text-[#526568] align-bottom">Metric</th>
                    {compareItems.map((prop) => (
                      <th key={prop.id} className="pb-4 px-3 min-w-[210px] align-top">
                        <div className="space-y-2.5">
                          <div className="relative aspect-[4/3] overflow-hidden rounded-sm border border-[#314E52]/15">
                            <SafeImage
                              src={prop.primaryImage}
                              alt={prop.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="font-display text-xl font-semibold text-[#223437] leading-snug">
                            {prop.title}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeCompare(prop.id)}
                            className="inline-flex items-center gap-1 text-xs font-normal text-[#7A2E2E] hover:text-[#D90429]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#314E52]/12">
                  <tr>
                    <td className="py-3 text-xs font-medium text-[#526568]">Guide Price</td>
                    {compareItems.map((p) => (
                      <td key={p.id} className="py-3 px-3 font-semibold text-[#314E52] tabular-nums">
                        {formatPrice(p.price, p.status)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 text-xs font-medium text-[#526568]">Price per m²</td>
                    {compareItems.map((p) => {
                      const isSale = p.status !== 'For Rent' && p.status !== 'Rented';
                      const perSqm = isSale && p.areaSqm > 0 ? p.price / p.areaSqm : null;
                      const best = perSqm !== null && lowestPricePerSqm !== null && Math.abs(perSqm - lowestPricePerSqm) < 0.01;
                      return (
                        <td
                          key={p.id}
                          className={`py-3 px-3 tabular-nums ${best ? 'font-semibold text-[#1F6A45]' : 'text-[#223437]'}`}
                        >
                          {perSqm !== null ? `${formatPrice(Math.round(perSqm))} / m²` : 'Rental'}
                          {best ? ' · Best value' : ''}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 text-xs font-medium text-[#526568]">Area</td>
                    {compareItems.map((p) => {
                      const biggest = largestArea !== null && p.areaSqm === largestArea;
                      return (
                        <td
                          key={p.id}
                          className={`py-3 px-3 tabular-nums ${biggest ? 'font-semibold text-[#314E52]' : ''}`}
                        >
                          {formatArea(p.areaSqm)}
                          {biggest ? ' · Largest' : ''}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 text-xs font-medium text-[#526568]">Status</td>
                    {compareItems.map((p) => (
                      <td key={p.id} className={`py-3 px-3 font-medium ${getStatusTextClass(p.status)}`}>
                        {p.status}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 text-xs font-medium text-[#526568]">Category</td>
                    {compareItems.map((p) => (
                      <td key={p.id} className="py-3 px-3">{p.propertyTypeName}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 text-xs font-medium text-[#526568]">Location</td>
                    {compareItems.map((p) => (
                      <td key={p.id} className="py-3 px-3">{p.location}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 text-xs font-medium text-[#526568]">Bedrooms / Baths</td>
                    {compareItems.map((p) => (
                      <td key={p.id} className="py-3 px-3 tabular-nums">
                        {p.bedrooms > 0 ? `${p.bedrooms} bd` : '—'} · {p.bathrooms > 0 ? `${p.bathrooms} ba` : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 text-xs font-medium text-[#526568]">Parking / Year</td>
                    {compareItems.map((p) => (
                      <td key={p.id} className="py-3 px-3 tabular-nums">
                        {p.parkingSpaces} spaces · {p.yearBuilt || 'Land'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4" />
                    {compareItems.map((p) => (
                      <td key={p.id} className="py-4 px-3">
                        <Link
                          to={`/properties/${p.slug}`}
                          onClick={() => setCompareOpen(false)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] transition-colors"
                        >
                          View Details
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
