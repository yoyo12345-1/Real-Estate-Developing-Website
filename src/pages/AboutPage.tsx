import { ArrowRight } from 'lucide-react';
import { Link } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { MEDIA } from '../lib/media.ts';

export function AboutPage() {
  const { settings } = useAuth();
  const brand = settings.company_name || 'Kestrel Estates';

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-16">
      <div className="max-w-3xl space-y-4 pb-8 border-b border-[#314E52]/15">
        <p className="text-xs font-medium text-[#9B5715]">About {brand}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#223437] text-balance">
          {settings.about_headline || 'Built with natural materials and honest proportions'}
        </h1>
        <p className="text-base text-[#526568] leading-relaxed">
          {settings.about_body ||
            'Kestrel Estates plans and delivers residential, commercial, and land developments rooted in daylight, thermal efficiency, and enduring site craft.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto rounded-sm overflow-hidden border border-[#314E52]/12">
          <SafeImage
            src={MEDIA.commercialOffice}
            alt="Pale sandstone boutique development plaza"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="lg:col-span-5 bg-[#E7E6E1] border border-[#314E52]/12 rounded-sm p-8 flex flex-col justify-center space-y-6">
          <h2 className="font-display text-3xl font-semibold text-[#223437]">
            Demonstration Notice
          </h2>
          <p className="text-sm text-[#526568] leading-relaxed">
            This application ships with clearly marked demonstration listings, placeholder reviews, and illustrative statistics so every database workflow—search, filtering, inquiries, favorites, image uploads, and role-based management—can be evaluated end to end without inventing real company claims.
          </p>
          <p className="text-sm text-[#526568] leading-relaxed">
            Administrators can customize the brand title, hero copy, statistics, contact information, FAQs, reviews, and full property catalog directly from the Admin Dashboard.
          </p>
          <div>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] transition-colors"
            >
              Get in touch
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-4">
        {[
          {
            n: '01',
            title: 'Site-First Masterplanning',
            text: 'Every residential and commercial scheme starts with orientation, natural light study, drainage, and surrounding landscape.',
          },
          {
            n: '02',
            title: 'Structured Data & Records',
            text: 'Normalized PostgreSQL tables separate property metadata, multi-image galleries, user accounts, favorites, and inquiry histories.',
          },
          {
            n: '03',
            title: 'Direct Client Stewardship',
            text: 'Customers maintain saved shortlists and track inquiry status updates in real time through their authenticated dashboard.',
          },
        ].map((item) => (
          <div key={item.n} className="border-t border-[#314E52]/18 pt-5 space-y-2">
            <span className="font-display text-3xl font-semibold text-[#F2A154] tabular-nums">
              {item.n}.
            </span>
            <h3 className="font-display text-2xl font-semibold text-[#223437]">{item.title}</h3>
            <p className="text-sm text-[#526568] leading-relaxed">{item.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
