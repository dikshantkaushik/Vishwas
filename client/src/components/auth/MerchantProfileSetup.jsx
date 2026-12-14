import React, { useState } from 'react';
import {
  Building2,
  User,
  Phone,
  MapPin,
  Briefcase,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const BUSINESS_CATEGORIES = [
  'Carpentry & Woodwork',
  'Tailoring & Boutique Design',
  'Electrical & Home Appliances',
  'Plumbing & Sanitary Works',
  'Metal Fabrication & Ironwork',
  'Catering & Food Services',
  'Painting & Civil Contracting',
  'Freelance & Creative Services',
  'Retail & General Trading',
  'Other Small Enterprise',
];

export const MerchantProfileSetup = ({ onComplete }) => {
  const { user, updateProfile } = useAuth();

  const [formData, setFormData] = useState({
    name: user?.name || '',
    businessName: user?.businessName || '',
    businessCategory: user?.businessCategory || BUSINESS_CATEGORIES[0],
    phone: user?.phone || user?.contactPhone || '',
    businessLocation: user?.businessLocation || '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanName = formData.name.trim();
    const cleanBusinessName = formData.businessName.trim();
    const cleanPhone = formData.phone.trim();

    if (!cleanName) {
      setError('Please provide your full personal name');
      return;
    }

    if (!cleanBusinessName) {
      setError('Please provide your business or trade name (e.g. Sharma Woodworks)');
      return;
    }

    if (!cleanPhone || cleanPhone.length < 8) {
      setError('Please provide a valid business contact number (e.g. +91 98765 43210)');
      return;
    }

    setSubmitting(true);
    try {
      await updateProfile({
        name: cleanName,
        businessName: cleanBusinessName,
        businessCategory: formData.businessCategory,
        phone: cleanPhone,
        businessLocation: formData.businessLocation.trim(),
      });

      if (onComplete) {
        onComplete();
      }
    } catch (err) {
      console.error('Failed to save profile:', err);
      setError(err.message || 'Failed to save merchant profile. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-8 sm:py-12 px-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
        {/* Banner Header */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white p-7 sm:p-8 relative overflow-hidden">
          <div className="relative z-10 space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold border border-emerald-400/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Step 2 of 2 &bull; Welcome to Vishwas</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Complete Merchant Profile
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Tell us a few quick details about your business so they appear automatically on your micro-agreements. You will only need to do this once.
            </p>
          </div>
        </div>

        {/* Profile Completion Form */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Full Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Your Full Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                name="name"
                required
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g. Rajesh Sharma"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-hidden transition"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Prefilled from your verified Google Account ({user?.email})
            </p>
          </div>

          {/* Business Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Business / Trade / Workshop Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                name="businessName"
                required
                value={formData.businessName}
                onChange={handleChange}
                placeholder="e.g. Sharma Woodworks & Interior Solutions"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-hidden transition"
              />
            </div>
          </div>

          {/* Business Category */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Primary Business Category <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <select
                name="businessCategory"
                value={formData.businessCategory}
                onChange={handleChange}
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-hidden transition bg-white"
              >
                {BUSINESS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Contact Phone */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Business Contact / WhatsApp Number <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="tel"
                name="phone"
                required
                value={formData.phone}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-hidden transition"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Will be displayed as your official contact details on customer agreements
            </p>
          </div>

          {/* Business Location */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Business Location / City <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                name="businessLocation"
                value={formData.businessLocation}
                onChange={handleChange}
                placeholder="e.g. Jaipur, Rajasthan"
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-hidden transition"
              />
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-3">
            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg transition active:scale-[0.98] disabled:opacity-50 cursor-pointer text-sm"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                  <span>Saving Profile...</span>
                </>
              ) : (
                <>
                  <span>Save & Continue to Merchant Dashboard</span>
                  <ArrowRight className="w-4 h-4 text-emerald-400" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MerchantProfileSetup;
