import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ShieldCheck,
  Building2,
  FileText,
  ArrowRight,
  Loader2,
  AlertCircle,
  ExternalLink,
  Info,
  CheckCircle2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import GoogleIcon from './GoogleIcon';

export const LoginModal = ({ onOpenCustomerReview }) => {
  const {
    isAuthModalOpen,
    closeAuthModal,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    authError,
    setAuthError,
  } = useAuth();

  const [loading, setLoading] = useState(false);
  const [customerTokenInput, setCustomerTokenInput] = useState('');
  const [customerInputError, setCustomerInputError] = useState('');
  const [gisLoaded, setGisLoaded] = useState(false);

  // Email/Password authentication states
  const [authMode, setAuthMode] = useState('signin'); // 'signin' | 'register'
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submittingEmail, setSubmittingEmail] = useState(false);

  const googleBtnRef = useRef(null);
  const configuredClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  // Check if Google Identity Services script is available
  useEffect(() => {
    if (!isAuthModalOpen) return;

    let checkInterval = null;
    if (window.google?.accounts?.id) {
      setGisLoaded(true);
    } else {
      checkInterval = setInterval(() => {
        if (window.google?.accounts?.id) {
          setGisLoaded(true);
          clearInterval(checkInterval);
        }
      }, 200);
    }

    return () => {
      if (checkInterval) clearInterval(checkInterval);
    };
  }, [isAuthModalOpen]);

  // Initialize official Google Identity Services button
  useEffect(() => {
    if (!isAuthModalOpen || !gisLoaded) return;

    const clientId = configuredClientId.trim();

    if (window.google?.accounts?.id && clientId && clientId.includes('.apps.googleusercontent.com')) {
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (response?.credential) {
              setLoading(true);
              setAuthError(null);
              try {
                await loginWithGoogle(response.credential);
              } catch (err) {
                console.error('Google Sign-In Callback Error:', err);
              } finally {
                setLoading(false);
              }
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        if (googleBtnRef.current) {
          googleBtnRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(googleBtnRef.current, {
            theme: 'outline',
            size: 'large',
            type: 'standard',
            text: 'continue_with',
            shape: 'rectangular',
            logo_alignment: 'left',
            width: 320,
          });
        }
      } catch (err) {
        console.warn('GIS Initialization Error:', err);
      }
    }
  }, [isAuthModalOpen, gisLoaded, configuredClientId, loginWithGoogle, setAuthError]);

  if (!isAuthModalOpen) return null;

  // Handle direct navigation to customer review link
  const handleOpenCustomerLink = (e) => {
    e.preventDefault();
    setCustomerInputError('');

    let input = customerTokenInput.trim();
    if (!input) {
      setCustomerInputError('Please enter an invitation link or token');
      return;
    }

    // If customer pasted a full URL, extract the token
    try {
      if (input.includes('review=') || input.includes('token=')) {
        const url = new URL(input.startsWith('http') ? input : `http://dummy.com/${input}`);
        input = url.searchParams.get('review') || url.searchParams.get('token') || input;
      } else if (input.includes('/review/')) {
        const parts = input.split('/review/');
        input = parts[1]?.split(/[?&#]/)[0] || input;
      }
    } catch (_) {}

    input = input.trim();
    if (input.length < 10) {
      setCustomerInputError('Please enter a valid agreement invitation link or code');
      return;
    }

    closeAuthModal();
    if (onOpenCustomerReview) {
      onOpenCustomerReview(input);
    } else {
      window.location.search = `?review=${encodeURIComponent(input)}`;
    }
  };

  // Handle direct email & password authentication
  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setAuthError(null);

    const cleanEmail = emailInput.trim();
    if (!cleanEmail) {
      setAuthError('Please enter your email address');
      return;
    }
    if (!passwordInput) {
      setAuthError('Please enter your password');
      return;
    }

    setSubmittingEmail(true);
    try {
      if (authMode === 'register') {
        if (passwordInput.length < 6) {
          setAuthError('Password must be at least 6 characters long');
          setSubmittingEmail(false);
          return;
        }
        await registerWithEmail(cleanEmail, passwordInput, nameInput);
      } else {
        await loginWithEmail(cleanEmail, passwordInput);
      }
    } catch (err) {
      console.warn('Email auth failed:', err);
    } finally {
      setSubmittingEmail(false);
    }
  };

  const isClientConfigured =
    configuredClientId &&
    configuredClientId.includes('.apps.googleusercontent.com') &&
    !configuredClientId.includes('your-google-oauth-client-id');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={closeAuthModal}
      />

      {/* Unified Authentication & Access Modal */}
      <div className="relative w-full max-w-[490px] max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-200 z-10 animate-in fade-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          onClick={closeAuthModal}
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition z-20 cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="px-8 pt-8 pb-5 text-center border-b border-slate-100">
          <div className="flex justify-center mb-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-md">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
            </div>
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            Welcome to Vishwas
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
            The Digital Micro-Agreement Platform for Indian Small Businesses & Trades
          </p>
        </div>

        {/* Error Alert */}
        {authError && (
          <div className="mx-8 mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <div className="p-6 sm:p-8 space-y-6">
          {/* SECTION 1: MERCHANT AUTHENTICATION */}
          <div className="space-y-3.5">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                <Building2 className="w-3.5 h-3.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Merchant Portal</h3>
                <p className="text-xs text-slate-500">
                  Sign in or create your merchant account to manage agreements.
                </p>
              </div>
            </div>

            <div className="bg-slate-50/90 rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4">
              {/* Tab Selector: Sign In vs Create Account */}
              <div className="flex bg-slate-200/80 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthError(null);
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    authMode === 'signin'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {/* Direct Gmail / Email and Password Form */}
              <form onSubmit={handleEmailAuth} className="space-y-3 text-left">
                {authMode === 'register' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Full Name or Business Name
                    </label>
                    <div className="relative flex items-center">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="e.g. Ramesh Sharma / Sharma Woodworks"
                        className="w-full text-xs pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-200 focus:border-emerald-600 focus:outline-hidden text-slate-800"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Gmail / Email Address
                  </label>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="merchant@gmail.com"
                      className="w-full text-xs pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-200 focus:border-emerald-600 focus:outline-hidden text-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={authMode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                      className="w-full text-xs pl-9 pr-9 py-2 bg-white rounded-xl border border-slate-200 focus:border-emerald-600 focus:outline-hidden text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingEmail}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-xs transition active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {submittingEmail && <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />}
                  <span>
                    {submittingEmail
                      ? 'Authenticating...'
                      : authMode === 'signin'
                      ? 'Sign In with Email & Password'
                      : 'Create Merchant Account'}
                  </span>
                </button>
              </form>

              {/* Divider between Email & Google */}
              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase font-bold text-slate-400">
                  <span className="bg-slate-50 px-2 tracking-wider">or continue with google</span>
                </div>
              </div>

              {/* Google Identity Services Official Container */}
              <div className="flex flex-col items-center justify-center min-h-[44px]">
                {loading ? (
                  <div className="flex items-center gap-2 text-slate-600 text-xs font-medium py-2">
                    <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
                    <span>Verifying Google account...</span>
                  </div>
                ) : isClientConfigured ? (
                  <div ref={googleBtnRef} className="flex justify-center" />
                ) : (
                  /* Fallback when Google Client ID has not been pasted into .env yet */
                  <div className="space-y-2 text-left w-full">
                    <div className="flex items-start gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                      <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold block">Google 1-Click Ready</span>
                        <span className="text-[11px] text-amber-700 leading-relaxed block mt-0.5">
                          You can sign in directly above using your Gmail and password anytime, or configure Google OAuth Client ID in <code className="bg-amber-100 px-1 py-0.5 rounded font-mono">client/.env</code>.
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* DIVIDER */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-slate-400 font-semibold tracking-wider text-[10px]">
                or
              </span>
            </div>
          </div>

          {/* SECTION 2: CUSTOMER ACCESS (NO MANDATORY REGISTRATION) */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-xs">
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Review Your Agreement</h3>
                <p className="text-xs text-slate-500">
                  Customers access agreements directly through secure invitation links.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-blue-50/60 rounded-2xl border border-blue-200/80 space-y-2.5">
              <p className="text-xs text-blue-900 leading-relaxed">
                No account or password is required. Simply open the unique link sent to you by the merchant via WhatsApp or SMS.
              </p>

              <form onSubmit={handleOpenCustomerLink} className="space-y-2 pt-1">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customerTokenInput}
                    onChange={(e) => {
                      setCustomerTokenInput(e.target.value);
                      if (customerInputError) setCustomerInputError('');
                    }}
                    placeholder="Paste your invitation link or code"
                    className="flex-1 text-xs px-3 py-2 bg-white rounded-xl border border-blue-200 focus:border-blue-600 focus:outline-hidden text-slate-800"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition shadow-xs cursor-pointer active:scale-95"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                {customerInputError && (
                  <p className="text-[11px] text-rose-600 font-medium">{customerInputError}</p>
                )}
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginModal;
