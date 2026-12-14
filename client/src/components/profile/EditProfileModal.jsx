import React, { useState, useEffect } from 'react';
import {
  X,
  Building2,
  User,
  Phone,
  MapPin,
  Briefcase,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  Save,
  Loader2,
  ShieldCheck,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const BUSINESS_CATEGORIES = [
  'Electrical & Home Appliances',
  'Carpentry & Woodwork',
  'Metal Fabrication & Ironwork',
  'Plumbing & Sanitary Works',
  'Tailoring & Boutique Design',
  'Painting & Civil Contracting',
  'Catering & Food Services',
  'Freelance & Creative Services',
  'Retail & General Trading',
  'Automotive & Repair Services',
  'Other Small Enterprise',
];

export const EditProfileModal = ({ isOpen, onClose, onSaved }) => {
  const { user, updateProfile, refreshUser } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    businessName: '',
    businessCategory: BUSINESS_CATEGORIES[0],
    phone: '',
    businessLocation: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  // Populate form with current user details when modal opens or user updates
  useEffect(() => {
    if (user && isOpen) {
      setFormData({
        name: user.name || '',
        businessName: user.businessName || '',
        businessCategory: user.businessCategory || BUSINESS_CATEGORIES[0],
        phone: user.phone || user.contactPhone || '',
        businessLocation: user.businessLocation || '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setError('');
      setSuccessNotice('');
      setShowPasswordSection(false);
    }
  }, [user, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessNotice('');

    const cleanName = formData.name.trim();
    const cleanBusinessName = formData.businessName.trim();
    const cleanPhone = formData.phone.trim();

    if (!cleanName) {
      setError('Please provide your full personal name.');
      return;
    }

    if (!cleanBusinessName) {
      setError('Please provide your business or trade name (e.g. Kaushik Electricals).');
      return;
    }

    if (!cleanPhone || cleanPhone.length < 8) {
      setError('Please provide a valid business contact number (e.g. +91 98765 43210).');
      return;
    }

    // Password validation if password section is active
    if (showPasswordSection && formData.newPassword) {
      if (formData.newPassword.length < 6) {
        setError('New password must be at least 6 characters long.');
        return;
      }
      if (formData.newPassword !== formData.confirmPassword) {
        setError('New password and confirm password do not match.');
        return;
      }
      if (user?.hasPassword && !formData.currentPassword) {
        setError('Please enter your current password to set a new password.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        name: cleanName,
        businessName: cleanBusinessName,
        businessCategory: formData.businessCategory,
        phone: cleanPhone,
        businessLocation: formData.businessLocation.trim(),
      };

      if (showPasswordSection && formData.newPassword) {
        payload.newPassword = formData.newPassword;
        if (formData.currentPassword) {
          payload.currentPassword = formData.currentPassword;
        }
      }

      await updateProfile(payload);
      if (refreshUser) await refreshUser();

      setSuccessNotice('Profile details saved successfully!');
      if (onSaved) onSaved();

      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err) {
      console.error('Failed to update profile:', err);
      setError(
        err?.message ||
          err?.response?.data?.message ||
          'Failed to update profile. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-200 z-10 animate-in fade-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition z-20 cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="px-6 sm:px-8 pt-7 pb-5 border-b border-slate-100 bg-slate-900 text-white rounded-t-3xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 flex items-center justify-center shadow-xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                <span>Edit Merchant Profile</span>
                <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  Verified Trade
                </span>
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Update your business identity and contracting information
              </p>
            </div>
          </div>
        </div>

        {/* Feedback Notices */}
        {error && (
          <div className="mx-6 sm:mx-8 mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successNotice && (
          <div className="mx-6 sm:mx-8 mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-medium flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successNotice}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          {/* Section 1: Business Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Business & Trade Details
            </h3>

            {/* Business / Company Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company / Enterprise Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative flex items-center">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  name="businessName"
                  required
                  value={formData.businessName}
                  onChange={handleChange}
                  placeholder="e.g. Kaushik Electricals or Sharma Woodworks"
                  className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-600 focus:outline-hidden text-slate-800 font-medium"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                This business name will appear on all digital micro-agreements and invoices.
              </p>
            </div>

            {/* Business Category */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Trade / Industry Sector <span className="text-rose-500">*</span>
              </label>
              <div className="relative flex items-center">
                <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <select
                  name="businessCategory"
                  value={formData.businessCategory}
                  onChange={handleChange}
                  className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-600 focus:outline-hidden text-slate-800 font-medium appearance-none cursor-pointer"
                >
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Phone / WhatsApp */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Business WhatsApp / Phone <span className="text-rose-500">*</span>
                </label>
                <div className="relative flex items-center">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    name="phone"
                    required
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+91 98765 43210"
                    className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-600 focus:outline-hidden text-slate-800 font-medium"
                  />
                </div>
              </div>

              {/* Business Location / City */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Location / City
                </label>
                <div className="relative flex items-center">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    name="businessLocation"
                    value={formData.businessLocation}
                    onChange={handleChange}
                    placeholder="e.g. Sector 18, Noida / Delhi NCR"
                    className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-600 focus:outline-hidden text-slate-800 font-medium"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Personal & Contact Information */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Personal & Account Identity
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Personal Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Merchant Full Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Your personal name"
                    className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-600 focus:outline-hidden text-slate-800 font-medium"
                  />
                </div>
              </div>

              {/* Registered Email (Protected) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Registered Email
                </label>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="email"
                    readOnly
                    disabled
                    value={user?.email || ''}
                    className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-100/80 border border-slate-200 rounded-xl text-slate-500 font-mono cursor-not-allowed select-all"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Optional Password Settings */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 block">
                  Password & Security
                </span>
                <span className="text-[11px] text-slate-500 block">
                  {user?.hasPassword
                    ? 'Change your direct account login password'
                    : 'Set a password for direct sign-in'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswordSection(!showPasswordSection)}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 px-3 py-1 bg-emerald-50 hover:bg-emerald-100/80 rounded-lg border border-emerald-200/80 transition cursor-pointer"
              >
                {showPasswordSection ? 'Cancel Password Change' : 'Update Password'}
              </button>
            </div>

            {showPasswordSection && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 animate-in fade-in duration-150">
                {user?.hasPassword && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Current Password
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        name="currentPassword"
                        value={formData.currentPassword}
                        onChange={handleChange}
                        placeholder="Enter current password"
                        className="w-full text-xs pl-9 pr-9 py-2 bg-white border border-slate-200 rounded-xl focus:border-emerald-600 focus:outline-hidden text-slate-800"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      New Password
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        name="newPassword"
                        value={formData.newPassword}
                        onChange={handleChange}
                        placeholder="At least 6 characters"
                        className="w-full text-xs pl-9 pr-9 py-2 bg-white border border-slate-200 rounded-xl focus:border-emerald-600 focus:outline-hidden text-slate-800"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Confirm New Password
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        name="confirmPassword"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        placeholder="Repeat new password"
                        className="w-full text-xs pl-9 pr-9 py-2 bg-white border border-slate-200 rounded-xl focus:border-emerald-600 focus:outline-hidden text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(!showPasswords)}
                        className="absolute right-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                        tabIndex={-1}
                      >
                        {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Agreement Preview Badge */}
          <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200/80 text-[11px] text-emerald-950 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <div className="truncate">
              <span className="font-bold">Agreement Header Preview: </span>
              <span>
                {formData.businessName || 'Your Business'} ({formData.name || 'Merchant'}) •{' '}
                {formData.phone || 'Contact Number'}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProfileModal;
