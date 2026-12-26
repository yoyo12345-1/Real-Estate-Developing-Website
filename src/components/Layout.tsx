import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { ScrollProgressBar } from './ScrollEffects.tsx';

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useRouter();
  const { appUser, settings } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const brandName = settings.company_name || 'Kestrel Estates';

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Properties', to: '/properties' },
    { label: 'About', to: '/about' },
    { label: 'FAQ', to: '/faq' },
    { label: 'Contact', to: '/contact' },
  ];

  const isActive = (to: string) =>
    to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

  const ctaTarget = appUser ? (appUser.role === 'admin' ? '/admin' : '/profile') : '/login';
  const ctaLabel = appUser
    ? appUser.role === 'admin'
      ? 'Admin'
      : 'Account'
    : 'Sign In';

  return (
    <div className="min-h-screen flex flex-col bg-[#F5EEDC] text-[#223437]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#314E52] text-[#F5EEDC] border-b border-[#F5EEDC]/12">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <Link
            to="/"
            className="font-display text-2xl font-semibold tracking-tight text-[#F5EEDC] whitespace-nowrap shrink-0"
          >
            {brandName}
          </Link>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                  isActive(item.to)
                    ? 'text-[#F2A154]'
                    : 'text-[#F5EEDC]/80 hover:text-[#F5EEDC]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="hidden md:flex items-center shrink-0">
            <Link
              to={ctaTarget}
              className="px-5 py-2 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437] hover:bg-[#DE8E40] transition-colors whitespace-nowrap shrink-0"
            >
              {ctaLabel}
            </Link>
          </div>

          {/* Mobile menu trigger */}
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center p-2 min-w-[44px] min-h-[44px] text-[#F5EEDC] hover:text-[#F2A154] transition-colors"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile dropdown nav */}
        {mobileOpen && (
          <div className="md:hidden bg-[#243B3E] border-t border-[#F5EEDC]/12 px-5 py-4 space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`block py-3 text-sm font-medium border-b border-[#F5EEDC]/10 ${
                  isActive(item.to) ? 'text-[#F2A154]' : 'text-[#F5EEDC]'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3 flex flex-col gap-2">
              {appUser && (
                <>
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="py-2.5 text-sm text-[#F5EEDC]/90"
                  >
                    My Profile
                  </Link>
                  <Link
                    to="/saved"
                    onClick={() => setMobileOpen(false)}
                    className="py-2.5 text-sm text-[#F5EEDC]/90"
                  >
                    Saved Properties
                  </Link>
                  <Link
                    to="/inquiries"
                    onClick={() => setMobileOpen(false)}
                    className="py-2.5 text-sm text-[#F5EEDC]/90"
                  >
                    My Inquiries
                  </Link>
                </>
              )}
              <Link
                to={ctaTarget}
                onClick={() => setMobileOpen(false)}
                className="mt-1 inline-flex justify-center px-5 py-3 text-sm font-semibold rounded-sm bg-[#F2A154] text-[#223437]"
              >
                {ctaLabel}
              </Link>
            </div>
          </div>
        )}
        <ScrollProgressBar />
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet Architectural Footer */}
      <footer className="bg-[#314E52] text-[#F5EEDC] border-t border-[#F5EEDC]/12 mt-auto">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-10 border-b border-[#F5EEDC]/15">
            <div className="md:col-span-1 space-y-3">
              <Link to="/" className="font-display text-2xl font-semibold text-[#F5EEDC]">
                {brandName}
              </Link>
              <p className="text-sm text-[#F5EEDC]/75 leading-relaxed max-w-xs">
                {settings.demo_notice ||
                  'Architectural residential, commercial, and land development portfolio. Initial listings and reviews are demonstration records.'}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#F5EEDC] font-sans mb-4">Explore</h3>
              <ul className="space-y-2.5 text-sm text-[#F5EEDC]/75">
                <li><Link to="/" className="hover:text-[#F2A154] transition-colors">Home</Link></li>
                <li><Link to="/properties" className="hover:text-[#F2A154] transition-colors">All Properties</Link></li>
                <li><Link to="/search?status=For+Sale" className="hover:text-[#F2A154] transition-colors">For Sale</Link></li>
                <li><Link to="/search?status=For+Rent" className="hover:text-[#F2A154] transition-colors">For Rent</Link></li>
                <li><Link to="/about" className="hover:text-[#F2A154] transition-colors">About Us</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#F5EEDC] font-sans mb-4">Client Area</h3>
              <ul className="space-y-2.5 text-sm text-[#F5EEDC]/75">
                <li><Link to="/profile" className="hover:text-[#F2A154] transition-colors">User Profile</Link></li>
                <li><Link to="/saved" className="hover:text-[#F2A154] transition-colors">Saved Properties</Link></li>
                <li><Link to="/inquiries" className="hover:text-[#F2A154] transition-colors">My Inquiries</Link></li>
                <li><Link to="/faq" className="hover:text-[#F2A154] transition-colors">FAQ</Link></li>
                <li><Link to="/admin" className="hover:text-[#F2A154] transition-colors">Admin Dashboard</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#F5EEDC] font-sans mb-4">Contact</h3>
              <ul className="space-y-2.5 text-sm text-[#F5EEDC]/75">
                <li>{settings.office_address || '28 Mercer Row, London (Demo Address)'}</li>
                <li>{settings.contact_phone || '+44 (0) 20 7946 0198'}</li>
                <li>{settings.contact_email || 'enquiries@kestrel-estates.example'}</li>
                <li><Link to="/contact" className="text-[#F2A154] hover:text-[#F5EEDC] transition-colors">Send an inquiry</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F5EEDC]/65">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p>© {new Date().getFullYear()} {brandName}. All rights reserved.</p>
              <p className="text-[#F5EEDC]/80">
                Created by{' '}
                <span className="font-display text-2xl font-bold tracking-wide text-[#D90429] drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                  Yahya Alasady
                </span>
              </p>
            </div>
            <div className="flex items-center gap-6">
              <Link to="/privacy" className="hover:text-[#F5EEDC] transition-colors">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-[#F5EEDC] transition-colors">Terms and Conditions</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
