import { AuthProvider } from './context/AuthContext.tsx';
import { RouterProvider, useRouter } from './context/RouterContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { CompareProvider } from './context/CompareContext.tsx';
import { Layout } from './components/Layout.tsx';
import { QuickViewDrawer } from './components/QuickViewDrawer.tsx';
import { CompareTray } from './components/CompareTray.tsx';
import { LampIntro } from './components/LampIntro.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { PropertiesPage } from './pages/PropertiesPage.tsx';
import { PropertyDetailPage } from './pages/PropertyDetailPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { FaqPage } from './pages/FaqPage.tsx';
import { AuthPage } from './pages/AuthPages.tsx';
import {
  ProfilePage,
  SavedPropertiesPage,
  UserInquiriesPage,
} from './pages/CustomerDashboardPages.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';
import { NotFoundPage, PrivacyPage, TermsPage } from './pages/LegalPages.tsx';

function AppRoutes() {
  const { pathname } = useRouter();
  const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;

  if (clean === '/') return <HomePage />;
  if (clean === '/about') return <AboutPage />;
  if (clean === '/properties') return <PropertiesPage mode="catalog" />;
  if (clean.startsWith('/properties/')) {
    const slug = decodeURIComponent(clean.slice('/properties/'.length));
    return <PropertyDetailPage identifier={slug} />;
  }
  if (clean === '/search') return <PropertiesPage mode="search" />;
  if (clean === '/contact') return <ContactPage />;
  if (clean === '/faq') return <FaqPage />;
  if (clean === '/login') return <AuthPage mode="login" />;
  if (clean === '/register') return <AuthPage mode="register" />;
  if (clean === '/profile') return <ProfilePage />;
  if (clean === '/saved') return <SavedPropertiesPage />;
  if (clean === '/inquiries') return <UserInquiriesPage />;
  if (clean === '/privacy') return <PrivacyPage />;
  if (clean === '/terms') return <TermsPage />;
  if (clean === '/admin') return <AdminDashboardPage />;

  return <NotFoundPage />;
}

export default function App() {
  return (
    <RouterProvider>
      <ToastProvider>
        <AuthProvider>
          <CompareProvider>
            <Layout>
              <AppRoutes />
            </Layout>
            <QuickViewDrawer />
            <CompareTray />
            <LampIntro />
          </CompareProvider>
        </AuthProvider>
      </ToastProvider>
    </RouterProvider>
  );
}
