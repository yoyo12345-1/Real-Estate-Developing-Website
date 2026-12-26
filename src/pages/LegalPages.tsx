import { Link } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';

export function PrivacyPage() {
  const { settings } = useAuth();
  const brand = settings.company_name || 'Kestrel Estates';

  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
      <div className="pb-6 border-b border-[#314E52]/15">
        <p className="text-xs font-medium text-[#9B5715] mb-1">Legal</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#223437]">
          Privacy Policy
        </h1>
      </div>

      <div className="space-y-6 text-sm text-[#526568] leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-semibold text-[#223437]">Information We Store</h2>
          <p>
            When you sign in to {brand}, we store your account email, display name, optional telephone number, short bio, saved properties, and property inquiries in our PostgreSQL database so you can access them across sessions.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-semibold text-[#223437]">Authentication & Security</h2>
          <p>
            Authentication is handled via Firebase Authentication with server-side ID token verification on every protected route. Administrative endpoints verify both an active account and administrator role permissions before returning or modifying records.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-semibold text-[#223437]">Contact & Inquiries</h2>
          <p>
            Details entered into property inquiry or contact forms are stored solely for responding to your request. Demonstration records shipped with this starter workspace use placeholder contact details and are clearly labeled.
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsPage() {
  const { settings } = useAuth();
  const brand = settings.company_name || 'Kestrel Estates';

  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-8">
      <div className="pb-6 border-b border-[#314E52]/15">
        <p className="text-xs font-medium text-[#9B5715] mb-1">Legal</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#223437]">
          Terms and Conditions
        </h1>
      </div>

      <div className="space-y-6 text-sm text-[#526568] leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-semibold text-[#223437]">Demonstration Listings</h2>
          <p>
            Starter property listings, guide prices, floor areas, reviews, and office details published on {brand} are demonstration records provided to showcase platform functionality. They do not constitute a binding offer for sale or lease.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-semibold text-[#223437]">Acceptable Use</h2>
          <p>
            Users agree to submit accurate contact information on inquiry forms and not attempt unauthorized access to administrative features or uploaded media files.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="font-display text-2xl font-semibold text-[#223437]">Uploaded Media</h2>
          <p>
            Administrators uploading property photography are responsible for holding rights to those images. Only JPEG, PNG, and WebP files within the configured size limit are accepted.
          </p>
        </section>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-8 py-24 text-center space-y-5">
      <p className="font-display text-7xl font-semibold text-[#F2A154] tabular-nums">404</p>
      <h1 className="font-display text-4xl font-semibold text-[#223437]">
        Page not found
      </h1>
      <p className="text-sm text-[#526568] max-w-md mx-auto">
        The page you requested does not exist or may have moved. Use the links below to return to the portfolio.
      </p>
      <div className="pt-2 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="px-5 py-2.5 text-sm font-semibold rounded-sm bg-[#314E52] text-[#F5EEDC] hover:bg-[#243B3E] transition-colors"
        >
          Go to Home
        </Link>
        <Link
          to="/properties"
          className="px-5 py-2.5 text-sm font-medium rounded-sm border border-[#314E52]/25 text-[#314E52] hover:bg-[#E7E6E1] transition-colors"
        >
          Browse Properties
        </Link>
      </div>
    </div>
  );
}
