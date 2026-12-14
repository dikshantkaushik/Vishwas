import React, { useState } from 'react';
import {
  Menu,
  ShieldCheck,
  User,
  ChevronDown,
  LayoutDashboard,
  FolderKanban,
  FilePlus,
  LogOut,
  Building2,
  UserCog,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import GoogleIcon from '../auth/GoogleIcon';

export const Navbar = ({ currentView, setCurrentView, onOpenSidebar, onOpenEditProfile }) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();

  // Page title mapping for desktop breadcrumbs (null for homepage)
  const getPageTitle = () => {
    switch (currentView) {
      case 'dashboard':
        return 'Merchant Dashboard';
      case 'agreements':
        return 'Agreement Registry';
      case 'create':
        return 'Create Agreement';
      case 'details':
        return 'Agreement Overview';
      default:
        return null;
    }
  };

  const pageTitle = getPageTitle();

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200 shadow-2xs print:hidden">
      {/* Full width container spanning to extreme edges */}
      <div className="w-full px-4 sm:px-8 lg:px-12 flex items-center justify-between h-16">
        {/* Extreme Left: Mobile Menu Toggle + Vishwas Logo + Breadcrumb */}
        <div className="flex items-center gap-3">
          {currentView !== 'home' && (
            <button
              onClick={onOpenSidebar}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <button
            onClick={() => setCurrentView('home')}
            className="flex items-center gap-2.5 text-left group"
            title="Return to Homepage"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <span className="font-bold text-slate-900 text-xl tracking-tight">
              Vishwas
            </span>
          </button>

          {/* Breadcrumb (Only visible when on internal workspace pages) */}
          {pageTitle && (
            <div className="hidden sm:flex items-center text-slate-300 text-sm font-medium ml-3 gap-2">
              <span>/</span>
              <span className="text-slate-600 font-semibold">{pageTitle}</span>
            </div>
          )}
        </div>

        {/* Extreme Right: Google Sign-in/Sign-up OR Authenticated Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {!isAuthenticated ? (
            /* Unauthenticated: Sign In & Sign Up Buttons */
            <>
              {/* Sign In button */}
              <button
                type="button"
                onClick={() => openAuthModal('signin')}
                className="flex items-center gap-2 text-slate-700 hover:text-slate-950 font-semibold text-xs sm:text-sm px-3 sm:px-3.5 py-2 rounded-xl hover:bg-slate-100 transition active:scale-[0.98] cursor-pointer"
              >
                <span>Sign In</span>
              </button>

              {/* Sign Up button for new users */}
              <button
                type="button"
                onClick={() => openAuthModal('signup')}
                className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2 rounded-xl shadow-xs hover:shadow-md transition active:scale-[0.98] cursor-pointer"
              >
                <GoogleIcon className="w-4 h-4 flex-shrink-0" />
                <span>Sign Up</span>
              </button>
            </>
          ) : (
            /* Authenticated: Google User Profile Menu */
            <div className="relative">
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-slate-100 transition text-left"
                aria-label="Merchant profile menu"
              >
                <div className="relative">
                  {(user.picture || user.profileImage) ? (
                    <img
                      src={user.picture || user.profileImage}
                      alt={user.name}
                      className="w-9 h-9 rounded-full object-cover border border-slate-200 shadow-2xs"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-sm shadow-xs border border-slate-200">
                      {user.name ? user.name[0].toUpperCase() : 'U'}
                    </div>
                  )}
                  {/* Google indicator dot */}
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"></span>
                </div>

                <div className="hidden md:block text-left">
                  <div className="text-xs font-bold text-slate-900 leading-tight truncate max-w-[140px]">
                    {user.name}
                  </div>
                  {user.businessName && (
                    <div className="text-[10px] text-slate-500 font-medium leading-none mt-0.5 truncate max-w-[140px]">
                      {user.businessName}
                    </div>
                  )}
                </div>

                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
              </button>

              {/* Profile Dropdown Menu */}
              {isProfileOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsProfileOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 animate-in fade-in duration-150">
                    {/* User Header */}
                    <div className="p-3 border-b border-slate-100 flex items-start gap-3">
                      {(user.picture || user.profileImage) ? (
                        <img
                          src={user.picture || user.profileImage}
                          alt={user.name}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-base">
                          {user.name ? user.name[0].toUpperCase() : 'U'}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {user.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {user.email}
                        </p>
                        {user.businessName && (
                          <p className="text-[10px] text-slate-400 truncate mt-0.5 font-medium">
                            {user.businessName}
                          </p>
                        )}
                        <div className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <GoogleIcon className="w-2.5 h-2.5" />
                          <span>Google Authenticated</span>
                        </div>
                      </div>
                    </div>

                    {/* Direct Edit Profile Action */}
                    <div className="p-1.5 border-b border-slate-100">
                      <button
                        onClick={() => {
                          setIsProfileOpen(false);
                          if (onOpenEditProfile) onOpenEditProfile();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-emerald-50 hover:text-emerald-900 border border-slate-200/80 hover:border-emerald-200 rounded-xl transition cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <UserCog className="w-4 h-4 text-emerald-600" />
                          <span>Edit Business Profile</span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    </div>

                    {/* Navigation inside workspace */}
                    <div className="pt-1.5 space-y-0.5 text-xs text-slate-700">
                      <button
                        onClick={() => {
                          setCurrentView('dashboard');
                          setIsProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-left transition"
                      >
                        <LayoutDashboard className="w-4 h-4 text-slate-400" />
                        <span>Dashboard</span>
                      </button>
                      <button
                        onClick={() => {
                          setCurrentView('agreements');
                          setIsProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-left transition"
                      >
                        <FolderKanban className="w-4 h-4 text-slate-400" />
                        <span>All Agreements</span>
                      </button>
                      <button
                        onClick={() => {
                          setCurrentView('create');
                          setIsProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 font-medium text-left transition"
                      >
                        <FilePlus className="w-4 h-4 text-slate-400" />
                        <span>Create Agreement</span>
                      </button>

                      <div className="border-t border-slate-100 my-1"></div>

                      <button
                        onClick={() => {
                          setCurrentView('home');
                          setIsProfileOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 font-semibold text-slate-600 transition"
                      >
                        &larr; Back to Homepage
                      </button>

                      <div className="border-t border-slate-100 my-1"></div>

                      {/* Sign Out Button */}
                      <button
                        onClick={() => {
                          logout();
                          setIsProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-rose-50 text-rose-600 font-semibold text-left transition"
                      >
                        <LogOut className="w-4 h-4 text-rose-500" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
