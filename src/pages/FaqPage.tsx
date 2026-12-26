import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from '../context/RouterContext.tsx';
import type { FaqItem } from '../types.ts';

export function FaqPage() {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/faqs')
      .then((r) => r.json())
      .then((j) => {
        const list: FaqItem[] = j.faqs || [];
        setFaqs(list);
        if (list[0]) setOpenId(list[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  const categories = ['All', ...Array.from(new Set(faqs.map((f) => f.category)))];
  const visible = activeCategory === 'All' ? faqs : faqs.filter((f) => f.category === activeCategory);

  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      <div className="pb-6 border-b border-[#314E52]/15">
        <p className="text-xs font-medium text-[#9B5715] mb-1">Help Center</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#223437]">
          Frequently Asked Questions
        </h1>
        <p className="mt-2 text-sm text-[#526568]">
          Answers managed directly from the Admin Dashboard.
        </p>
      </div>

      {categories.length > 2 && (
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 text-xs font-medium rounded-sm border transition-colors ${
                activeCategory === cat
                  ? 'bg-[#314E52] text-[#F5EEDC] border-[#314E52]'
                  : 'bg-[#E7E6E1] text-[#223437] border-[#314E52]/15 hover:border-[#314E52]/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 bg-[#E7E6E1] animate-pulse rounded-sm" />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-[#314E52]/15 border-y border-[#314E52]/15">
          {visible.map((faq) => {
            const open = openId === faq.id;
            return (
              <div key={faq.id} className="py-4">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : faq.id)}
                  className="w-full flex items-center justify-between gap-4 text-left py-2"
                >
                  <div>
                    <div className="text-xs text-[#526568] mb-0.5">{faq.category}</div>
                    <h2 className="font-display text-2xl font-semibold text-[#223437]">
                      {faq.question}
                    </h2>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-[#314E52] shrink-0 transition-transform duration-200 ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && (
                  <p className="pt-2 pb-3 text-sm text-[#526568] leading-relaxed max-w-prose">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-semibold text-[#223437]">
            Have another question?
          </h3>
          <p className="text-sm text-[#526568]">Send a note directly through our contact page.</p>
        </div>
        <Link
          to="/contact"
          className="px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-colors whitespace-nowrap shrink-0"
        >
          Contact us
        </Link>
      </div>
    </div>
  );
}
