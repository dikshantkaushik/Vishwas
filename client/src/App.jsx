import React, { useState, useEffect, useCallback } from 'react';
import { Menu, ShieldCheck } from 'lucide-react';
import Navbar from './components/common/Navbar';
import Sidebar from './components/common/Sidebar';
import Footer from './components/common/Footer';
import HomePage from './components/home/HomePage';
import LandingPage from './components/home/LandingPage';
import Dashboard from './components/dashboard/Dashboard';
import AgreementList from './components/agreements/AgreementList';
import CreateAgreementForm from './components/agreements/CreateAgreementForm';
import AgreementDetailView from './components/agreements/AgreementDetailView';
import LoginModal from './components/auth/LoginModal';
import MerchantProfileSetup from './components/auth/MerchantProfileSetup';
import CustomerAgreementReview from './components/agreements/CustomerAgreementReview';
import EditProfileModal from './components/profile/EditProfileModal';
import { useAuth } from './context/AuthContext';
import {
  getAgreements,
  getAgreementStats,
  getAgreementById,
  createAgreement,
  updateAgreement,
  checkHealth,
} from './api/agreementApi';

export function App() {
  const { isAuthenticated, isProfileComplete, openAuthModal, user, refreshUser } = useAuth();

  // Helper to extract customer invitation token from URL query or hash
  const getInitialCustomerToken = () => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const token =
        searchParams.get('review') ||
        searchParams.get('token') ||
        searchParams.get('invitation');
      if (token) return token;

      if (window.location.hash.startsWith('#/review/')) {
        return window.location.hash.replace('#/review/', '').split(/[?&]/)[0];
      }
    } catch (_) {}
    return null;
  };

  // Customer access route state
  const [customerReviewToken, setCustomerReviewToken] = useState(getInitialCustomerToken);

  // Navigation: 'home' | 'dashboard' | 'agreements' | 'create' | 'details'
  const [currentView, setCurrentView] = useState('home');
  const [selectedAgreement, setSelectedAgreement] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [createMode, setCreateMode] = useState(null); // 'upload' | 'text' | 'speech' | null

  // Data states
  const [agreements, setAgreements] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    confirmed: 0,
    completed: 0,
    draft: 0,
    cancelled: 0,
    totalAgreedValue: 0,
    totalAdvanceReceived: 0,
    totalPendingBalance: 0,
  });

  // UI & loading states
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [toast, setToast] = useState(null); // { message, type: 'success'|'error' }
  const [dbStatus, setDbStatus] = useState({ connected: false, message: '' });

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All');

  // Exit Customer Review mode and restore URL
  const handleExitCustomerReview = () => {
    setCustomerReviewToken(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('review');
      url.searchParams.delete('token');
      url.searchParams.delete('invitation');
      url.hash = '';
      window.history.replaceState({}, document.title, url.pathname);
    } catch (_) {}
  };

  // Open customer review directly (e.g. from pasting link into LoginModal)
  const handleOpenCustomerReview = (token) => {
    setCustomerReviewToken(token);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('review', token);
      window.history.replaceState({}, document.title, url.toString());
    } catch (_) {}
  };

  // If user logs out, return to landing page
  useEffect(() => {
    if (!isAuthenticated && currentView !== 'home') {
      setCurrentView('home');
    }
  }, [isAuthenticated, currentView]);

  // Protected navigation handler
  const handleNavigate = useCallback(
    (view) => {
      if (!isAuthenticated && view !== 'home') {
        openAuthModal();
        return;
      }
      setCurrentView(view);
      if (view !== 'details') setSelectedAgreement(null);
      if (view !== 'create') setCreateMode(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [isAuthenticated, openAuthModal]
  );

  // Trigger toast banner with auto-dismiss
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // Load database and system health
  const verifyHealth = useCallback(async () => {
    try {
      const healthData = await checkHealth();
      setDbStatus({
        connected: healthData?.database?.connected || false,
        message: healthData?.database?.status || 'Unknown',
      });
    } catch (err) {
      setDbStatus({
        connected: false,
        message: 'Backend server unreachable',
      });
    }
  }, []);

  // Fetch all agreements with current filters
  const loadAgreements = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const params = {};
      if (selectedStatus && selectedStatus !== 'All') {
        params.status = selectedStatus;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const res = await getAgreements(params);
      if (res?.success) {
        setAgreements(res.data);
      }
    } catch (err) {
      console.error('Error fetching agreements:', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, selectedStatus, searchQuery]);

  // Fetch dashboard summary stats
  const loadStats = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await getAgreementStats();
      if (res?.success) {
        setStats(res.data);
      }
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  }, [isAuthenticated]);

  // Initial data load
  useEffect(() => {
    verifyHealth();
    if (isAuthenticated) {
      loadStats();
      loadAgreements();
    }
  }, [verifyHealth, isAuthenticated, loadStats, loadAgreements]);

  // Handler: Select an agreement to inspect details (fetches fresh record from database)
  const handleSelectAgreement = async (agreement) => {
    setSelectedAgreement(agreement);
    handleNavigate('details');
    try {
      const targetId = agreement._id || agreement.agreementId;
      if (targetId) {
        const res = await getAgreementById(targetId);
        if (res?.success && res.data) {
          setSelectedAgreement(res.data);
        }
      }
    } catch (err) {
      console.warn('Could not refresh agreement details from server:', err);
    }
  };

  // Handler: Form submission for new agreement
  const handleCreateAgreement = async (payload) => {
    setSubmitting(true);
    try {
      const res = await createAgreement(payload);
      if (res?.success) {
        showToast(`Agreement ${res.data.agreementId} created successfully!`, 'success');
        await loadAgreements();
        await loadStats();
        setSelectedAgreement(res.data);
        handleNavigate('details');
        setCreateMode(null);
      } else {
        showToast(res.message || 'Failed to create agreement', 'error');
      }
    } catch (err) {
      const errMsg =
        err.response?.data?.message ||
        err.response?.data?.errors?.join(', ') ||
        'Submission failed. Please check backend connection.';
      showToast(errMsg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Handler: Status transition update (Pending -> Confirmed -> Completed)
  const handleStatusUpdate = async (id, newStatus) => {
    setUpdatingStatus(true);
    try {
      const res = await updateAgreement(id, { status: newStatus });
      if (res?.success) {
        showToast(`Agreement updated to "${newStatus}"`, 'success');
        setSelectedAgreement(res.data);
        await loadAgreements();
        await loadStats();
      } else {
        showToast(res.message || 'Failed to update agreement status', 'error');
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to update status';
      showToast(errMsg, 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Handler: Jump to create with a specific mode ('upload' | 'text' | 'speech')
  const handleCreateWithMode = (mode) => {
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    setCreateMode(mode === 'camera' ? 'upload' : mode);
    handleNavigate('create');
  };

  // CASE 1: Customer Accessing Agreement via Invitation Link
  if (customerReviewToken) {
    return (
      <CustomerAgreementReview
        invitationToken={customerReviewToken}
        onExit={handleExitCustomerReview}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans antialiased text-slate-800">
      {/* Floating notification toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border text-sm font-medium flex items-center gap-2 transition-all transform translate-y-0 ${
              toast.type === 'error'
                ? 'bg-rose-900 text-white border-rose-800'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            <span>{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              className="ml-2 text-slate-400 hover:text-white"
            >
              &times;
            </button>
          </div>
        </div>
      )}

      {/* Google Authentication Modal with GIS */}
      <LoginModal onOpenCustomerReview={handleOpenCustomerReview} />

      {/* Full Width Top Bar */}
      <Navbar
        currentView={currentView}
        setCurrentView={handleNavigate}
        onOpenSidebar={() => {
          if (!isAuthenticated) {
            openAuthModal();
            return;
          }
          setIsSidebarOpen(true);
        }}
        onOpenEditProfile={() => setIsEditProfileOpen(true)}
      />

      {/* VIEW CONDITIONAL RENDERING */}
      {!isAuthenticated ? (
        /* CASE 2: Unauthenticated visitors see the Dedicated Landing Page */
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <LandingPage onGetStarted={() => openAuthModal()} />
        </main>
      ) : !isProfileComplete ? (
        /* CASE 3: Newly registered merchant with incomplete profile -> Profile Setup */
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <MerchantProfileSetup
            onComplete={() => {
              showToast('Profile setup complete! Welcome to your dashboard.');
              refreshUser();
              handleNavigate('dashboard');
            }}
          />
        </main>
      ) : currentView === 'home' ? (
        /* CASE 4: Authenticated merchants on homepage see the Logged-In Workspace Home */
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <HomePage
            stats={stats}
            onNavigate={handleNavigate}
            onOpenEditProfile={() => setIsEditProfileOpen(true)}
          />
        </main>
      ) : (
        /* CASE 5: Authenticated merchants on internal workspace pages (Dashboard, Agreements, Create, Details) */
        <div className="flex-1 flex min-w-0">
          {/* Side Panel */}
          <Sidebar
            currentView={currentView}
            setCurrentView={handleNavigate}
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            stats={stats}
            onCreateWithMode={handleCreateWithMode}
            onOpenEditProfile={() => setIsEditProfileOpen(true)}
          />

          {/* Main Workspace Content */}
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-x-hidden print:p-0 print:m-0 print:max-w-none print:w-full print:overflow-visible">
            {currentView === 'dashboard' && (
              <Dashboard
                stats={stats}
                recentAgreements={agreements}
                loading={loading}
                onNavigate={handleNavigate}
                onSelectAgreement={handleSelectAgreement}
                dbStatus={dbStatus}
                onOpenEditProfile={() => setIsEditProfileOpen(true)}
              />
            )}

            {currentView === 'agreements' && (
              <AgreementList
                agreements={agreements}
                loading={loading}
                onRefresh={() => {
                  loadAgreements();
                  loadStats();
                  verifyHealth();
                }}
                onSelectAgreement={handleSelectAgreement}
                onCreateNew={() => {
                  setCreateMode(null);
                  handleNavigate('create');
                }}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                selectedStatus={selectedStatus}
                setSelectedStatus={setSelectedStatus}
              />
            )}

            {currentView === 'create' && (
              <CreateAgreementForm
                onSubmit={handleCreateAgreement}
                onCancel={() => {
                  setCreateMode(null);
                  handleNavigate('dashboard');
                }}
                submitting={submitting}
                initialMode={createMode}
              />
            )}

            {currentView === 'details' && selectedAgreement && (
              <AgreementDetailView
                agreement={selectedAgreement}
                onBack={() => handleNavigate('agreements')}
                onStatusUpdate={handleStatusUpdate}
                updatingStatus={updatingStatus}
                onAgreementRefreshed={(updated) => {
                  setSelectedAgreement(updated);
                  loadAgreements();
                  loadStats();
                }}
              />
            )}
          </main>
        </div>
      )}

      {/* Professional Spacious Footer */}
      <Footer />

      {/* Edit Merchant Profile Modal */}
      <EditProfileModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        onSaved={() => {
          showToast('Merchant profile updated successfully!');
          if (refreshUser) refreshUser();
          loadAgreements();
          loadStats();
        }}
      />
    </div>
  );
}

export default App;
