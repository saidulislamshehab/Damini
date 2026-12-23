import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { IntroSplash } from './components/common/IntroSplash';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import { Navbar } from './components/landing/Navbar';
import { HeroSection } from './components/landing/HeroSection';
import { ContextMarquee } from './components/landing/ContextMarquee';
import { ProblemSection } from './components/landing/ProblemSection';
import { IntroSection } from './components/landing/IntroSection';
import { ProcessSection } from './components/landing/ProcessSection';
import { ExplainableAiSection } from './components/landing/ExplainableAiSection';
import { DashboardShowcaseSection } from './components/landing/DashboardShowcaseSection';
import { FeaturesSection } from './components/landing/FeaturesSection';
import { ResponsibleAiSection } from './components/landing/ResponsibleAiSection';
import { BangladeshContextSection } from './components/landing/BangladeshContextSection';
import { FaqSection } from './components/landing/FaqSection';
import { FinalCtaSection } from './components/landing/FinalCtaSection';
import { Footer } from './components/landing/Footer';
import { AboutPage } from './pages/AboutPage';
import { AnalyzePage } from './pages/AnalyzePage';
import { GuidePage } from './pages/GuidePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { DashboardOverviewPage } from './pages/DashboardOverviewPage';
import { DashboardAnalyzePage } from './pages/DashboardAnalyzePage';
import { DashboardReportsPage } from './pages/DashboardReportsPage';
import { ReportDetailPage } from './pages/ReportDetailPage';
import { DashboardCalendarPage } from './pages/DashboardCalendarPage';
import { DashboardMetersPage } from './pages/DashboardMetersPage';
import { MeterDetailPage } from './pages/MeterDetailPage';
import { DashboardNotificationsPage } from './pages/DashboardNotificationsPage';
import { DashboardVerificationPage } from './pages/DashboardVerificationPage';
import { DashboardSettingsPage } from './pages/DashboardSettingsPage';
import { PeerInsightsPage } from './pages/PeerInsightsPage';

function LandingPage() {
  return (
    <>
      <HeroSection />
      <ContextMarquee />
      <ProblemSection />
      <IntroSection />
      <ProcessSection />
      <ExplainableAiSection />
      <DashboardShowcaseSection />
      <FeaturesSection />
      <ResponsibleAiSection />
      <BangladeshContextSection />
      <FaqSection />
      <FinalCtaSection />
    </>
  );
}

function AppShell() {
  useSmoothScroll();
  const { pathname } = useLocation();
  const isDashboardRoute = pathname.startsWith('/dashboard');

  return (
    <div className="min-h-screen overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-[#182113] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      {!isDashboardRoute && <Navbar />}

      <main id="main">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/analyze" element={<AnalyzePage />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/dashboard" element={<DashboardOverviewPage />} />
          <Route path="/dashboard/analyze" element={<DashboardAnalyzePage />} />
          <Route path="/dashboard/reports" element={<DashboardReportsPage />} />
          <Route path="/dashboard/reports/:id" element={<ReportDetailPage />} />
          <Route path="/dashboard/calendar" element={<DashboardCalendarPage />} />
          <Route path="/dashboard/meters" element={<DashboardMetersPage />} />
          <Route path="/dashboard/meters/:id" element={<MeterDetailPage />} />
          <Route path="/dashboard/notifications" element={<DashboardNotificationsPage />} />
          <Route path="/dashboard/verification" element={<DashboardVerificationPage />} />
          <Route path="/dashboard/peer-insights" element={<PeerInsightsPage />} />
          <Route path="/dashboard/settings" element={<DashboardSettingsPage />} />
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </main>

      {!isDashboardRoute && <Footer />}
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <IntroSplash />
      <WorkspaceProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </WorkspaceProvider>
    </ThemeProvider>
  );
}

export default App;
