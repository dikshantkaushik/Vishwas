import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Printer,
  Calendar,
  Building2,
  User,
  IndianRupee,
  ShieldCheck,
  CheckCircle2,
  Clock,
  XCircle,
  FileCheck,
  Share2,
  Image as ImageIcon,
  Sparkles,
  ExternalLink,
  ChevronDown,
  X,
  FileText,
  Copy,
  Check,
  RefreshCw,
  Ban,
  MessageCircle,
  AlertCircle,
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  regenerateInvitationApi,
  revokeInvitationApi,
  getAgreementById,
} from '../../api/agreementApi';

export const AgreementDetailView = ({
  agreement,
  onBack,
  onStatusUpdate,
  updatingStatus,
  onAgreementRefreshed,
}) => {
  const [copied, setCopied] = useState(false);
  const [showSlipModal, setShowSlipModal] = useState(false);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [currentAgreement, setCurrentAgreement] = useState(agreement);
  const [invitationLoading, setInvitationLoading] = useState(false);
  const [invitationNotice, setInvitationNotice] = useState('');
  const [isCheckingLiveStatus, setIsCheckingLiveStatus] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState(null);

  // Keep local state synchronized when parent updates agreement record
  useEffect(() => {
    if (agreement) {
      setCurrentAgreement(agreement);
    }
  }, [agreement]);

  // Helper to fetch fresh agreement data from backend
  const fetchLatestAgreement = useCallback(
    async (silent = false) => {
      const targetId = currentAgreement?._id || currentAgreement?.agreementId;
      if (!targetId) return;

      if (!silent) setIsCheckingLiveStatus(true);
      try {
        const res = await getAgreementById(targetId);
        if (res?.success && res.data) {
          const fresh = res.data;
          const statusChanged = fresh.status !== currentAgreement.status;
          const responseChanged =
            fresh.customerResponse?.status !== currentAgreement.customerResponse?.status;
          const viewedChanged = fresh.customerViewedAt !== currentAgreement.customerViewedAt;

          if (statusChanged || responseChanged || viewedChanged || !silent) {
            setCurrentAgreement(fresh);
            if (onAgreementRefreshed) {
              onAgreementRefreshed(fresh);
            }
          }
          setLastRefreshedAt(new Date());
        }
      } catch (err) {
        if (!silent) console.warn('Could not refresh agreement status:', err);
      } finally {
        if (!silent) setIsCheckingLiveStatus(false);
      }
    },
    [
      currentAgreement?._id,
      currentAgreement?.agreementId,
      currentAgreement?.status,
      currentAgreement?.customerResponse?.status,
      currentAgreement?.customerViewedAt,
      onAgreementRefreshed,
    ]
  );

  // Live Auto-Polling: When agreement is in 'Pending' state or waiting for customer response,
  // periodically check MongoDB every 3.5 seconds so merchant view updates immediately when customer acts on their phone/tab.
  useEffect(() => {
    const isPendingCustomer =
      currentAgreement?.status === 'Pending' ||
      !currentAgreement?.customerResponse?.status ||
      currentAgreement?.customerResponse?.status === 'pending';

    if (!isPendingCustomer) return;

    const intervalId = setInterval(() => {
      fetchLatestAgreement(true);
    }, 3500);

    return () => clearInterval(intervalId);
  }, [fetchLatestAgreement, currentAgreement?.status, currentAgreement?.customerResponse?.status]);

  if (!currentAgreement) return null;

  const invitationToken = currentAgreement.invitationToken;
  const customerInvitationUrl = invitationToken
    ? `${window.location.origin}/?review=${invitationToken}`
    : '';

  const handleCopyLink = () => {
    if (!customerInvitationUrl) return;
    navigator.clipboard?.writeText(customerInvitationUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShareWhatsApp = () => {
    if (!customerInvitationUrl) return;
    const msg = `Namaste ${currentAgreement.customerName}, please review and confirm our mutual agreement for "${currentAgreement.transactionTitle}" via this secure VISHWAS link:\n\n${customerInvitationUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleRegenerateInvitation = async () => {
    setInvitationLoading(true);
    setInvitationNotice('');
    try {
      const res = await regenerateInvitationApi(currentAgreement._id);
      if (res?.success && res.data) {
        setCurrentAgreement((prev) => ({
          ...prev,
          invitationToken: res.data.invitationToken,
          invitationExpiresAt: res.data.invitationExpiresAt,
          isInvitationRevoked: false,
        }));
        setInvitationNotice('New customer invitation link generated!');
        setTimeout(() => setInvitationNotice(''), 3000);
      }
    } catch (err) {
      alert('Failed to regenerate invitation link');
    } finally {
      setInvitationLoading(false);
    }
  };

  const handleRevokeInvitation = async () => {
    if (!window.confirm('Are you sure you want to revoke this customer invitation link? The customer will no longer be able to access the agreement with it.')) {
      return;
    }
    setInvitationLoading(true);
    try {
      const res = await revokeInvitationApi(currentAgreement._id);
      if (res?.success) {
        setCurrentAgreement((prev) => ({
          ...prev,
          isInvitationRevoked: true,
        }));
        setInvitationNotice('Customer invitation link has been revoked');
        setTimeout(() => setInvitationNotice(''), 3000);
      }
    } catch (err) {
      alert('Failed to revoke invitation link');
    } finally {
      setInvitationLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const customerResponse = currentAgreement.customerResponse || {};
  const hasCustomerResponded = customerResponse.status && customerResponse.status !== 'pending';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Navigation & Status Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200/90 shadow-2xs transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
          <span>Back to Registry</span>
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Direct WhatsApp Share */}
          <button
            onClick={handleShareWhatsApp}
            title="Share agreement invitation directly on WhatsApp"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100/90 border border-emerald-300/80 rounded-xl transition shadow-2xs cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>WhatsApp</span>
          </button>

          {/* Clean Agreement Print / PDF */}
          <button
            onClick={handlePrint}
            title="Print or export clean official agreement as PDF"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200/90 rounded-xl transition shadow-2xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Print / PDF</span>
          </button>

          {/* Status Transitions */}
          {currentAgreement.status === 'Draft' && (
            <button
              onClick={() => onStatusUpdate(currentAgreement._id, 'Pending')}
              disabled={updatingStatus}
              className="px-3.5 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-2xs transition cursor-pointer"
            >
              Activate (Move to Pending)
            </button>
          )}

          {currentAgreement.status === 'Pending' && (
            <button
              onClick={() => onStatusUpdate(currentAgreement._id, 'Confirmed')}
              disabled={updatingStatus}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Confirm Agreement</span>
            </button>
          )}

          {currentAgreement.status === 'Confirmed' && (
            <button
              onClick={() => onStatusUpdate(currentAgreement._id, 'Completed')}
              disabled={updatingStatus}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs transition cursor-pointer"
            >
              <FileCheck className="w-3.5 h-3.5" />
              <span>Mark as Completed</span>
            </button>
          )}

          {currentAgreement.status !== 'Completed' && currentAgreement.status !== 'Cancelled' && (
            <button
              onClick={() => onStatusUpdate(currentAgreement._id, 'Cancelled')}
              disabled={updatingStatus}
              className="px-3 py-1.5 text-xs font-medium text-rose-600 hover:text-rose-800 hover:bg-rose-50 border border-transparent hover:border-rose-200 rounded-xl transition cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Customer Invitation & Response Status Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4 print:hidden">
        {/* Card Header with Title and Single-Line Action Buttons */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0 mt-0.5 text-emerald-700">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span>Customer Agreement Invitation Link</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Share this secure link with <span className="font-semibold text-slate-700">{currentAgreement.customerName}</span> so they can review, accept, or request changes without creating an account.
              </p>
            </div>
          </div>

          {/* 3 Action Buttons in Strictly One Line */}
          <div className="flex items-center gap-2 shrink-0 flex-nowrap self-start md:self-center">
            <button
              type="button"
              onClick={() => fetchLatestAgreement(false)}
              disabled={isCheckingLiveStatus}
              title="Check live customer response from database"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-50/80 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-2xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingLiveStatus ? 'animate-spin' : ''}`} />
              <span>{isCheckingLiveStatus ? 'Checking...' : 'Check Status'}</span>
            </button>

            <button
              type="button"
              onClick={handleRegenerateInvitation}
              disabled={invitationLoading}
              title="Generate a new secure invitation link"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-2xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${invitationLoading ? 'animate-spin' : ''}`} />
              <span>New Link</span>
            </button>

            {!currentAgreement.isInvitationRevoked && (
              <button
                type="button"
                onClick={handleRevokeInvitation}
                disabled={invitationLoading}
                title="Revoke customer access link"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:text-rose-800 bg-white hover:bg-rose-50 border border-rose-200 rounded-xl transition whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-2xs"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Revoke</span>
              </button>
            )}
          </div>
        </div>

        {/* Enhanced Link Display Box */}
        <div className="relative flex items-center gap-2 bg-slate-50/90 hover:bg-slate-50/95 border border-slate-200 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/15 p-1.5 pl-3.5 rounded-xl transition">
          <div className="text-slate-400 shrink-0">
            <ExternalLink className="w-4 h-4" />
          </div>

          <input
            type="text"
            readOnly
            value={
              currentAgreement.isInvitationRevoked
                ? '[Link Revoked by Merchant]'
                : customerInvitationUrl
            }
            aria-label="Customer invitation URL"
            className={`flex-1 bg-transparent text-xs font-mono outline-hidden select-all truncate ${
              currentAgreement.isInvitationRevoked ? 'text-rose-500 italic' : 'text-slate-700 font-medium'
            }`}
          />

          {!currentAgreement.isInvitationRevoked && (
            <button
              type="button"
              onClick={handleCopyLink}
              title="Copy customer link to clipboard"
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition active:scale-95 flex items-center gap-1.5 shrink-0 cursor-pointer shadow-2xs ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>

        {invitationNotice && (
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{invitationNotice}</span>
          </div>
        )}

        {/* Customer Response Status Section */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-700">Customer Response Status:</span>
            {hasCustomerResponded ? (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                  customerResponse.status === 'accepted'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                    : customerResponse.status === 'rejected'
                    ? 'bg-rose-50 text-rose-800 border border-rose-200/80'
                    : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                }`}
              >
                {customerResponse.status === 'accepted' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : customerResponse.status === 'rejected' ? (
                  <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                )}
                <span>
                  {customerResponse.status === 'accepted'
                    ? `Confirmed by ${customerResponse.customerName || currentAgreement.customerName} on ${formatDate(customerResponse.respondedAt)}`
                    : customerResponse.status === 'rejected'
                    ? `Declined by ${customerResponse.customerName || currentAgreement.customerName} on ${formatDate(customerResponse.respondedAt)}`
                    : `Changes Requested by ${customerResponse.customerName || currentAgreement.customerName} on ${formatDate(customerResponse.respondedAt)}`}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>
                  Awaiting response{' '}
                  {currentAgreement.customerViewedAt
                    ? `(Viewed on ${formatDate(currentAgreement.customerViewedAt)})`
                    : '(Link not yet opened)'}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            {!hasCustomerResponded && (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Live sync active</span>
              </span>
            )}
            {lastRefreshedAt && (
              <span>Last checked: {lastRefreshedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            )}
          </div>
        </div>

        {customerResponse.feedback && (
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 text-xs italic">
            <span className="font-semibold text-slate-800 not-italic">Customer feedback note: </span>
            "{customerResponse.feedback}"
          </div>
        )}
      </div>

      {/* Main Document-Like Agreement Sheet */}
      <div
        id="printable-agreement"
        className="agreement-sheet bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:border-none print:shadow-none print:rounded-none"
      >
        {/* Document Header Band */}
        <div className="p-8 border-b border-slate-200 bg-slate-900 text-white">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
                <span className="text-xs uppercase font-bold tracking-widest text-slate-300">
                  Vishwas Digital Micro-Agreement
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {currentAgreement.transactionTitle}
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                Mutual trade agreement established under unorganized small-enterprise standard practice
              </p>
            </div>

            <div className="text-left sm:text-right bg-slate-800/80 px-4 py-3 rounded-xl border border-slate-700">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                Agreement Identifier
              </span>
              <span className="font-mono text-sm font-bold text-emerald-400 block mt-0.5">
                {currentAgreement.agreementId}
              </span>
              <div className="mt-2">
                <StatusBadge status={currentAgreement.status} />
              </div>
            </div>
          </div>
        </div>

        {/* Document Body */}
        <div className="p-8 space-y-8">
          {/* Parties Section */}
          <div className="print-avoid-break">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Contracting Parties
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Service Provider */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider block">
                  Service Provider / Merchant
                </span>
                <p className="text-base font-semibold text-slate-900 mt-1">
                  {currentAgreement.merchantName}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 font-mono">
                  {currentAgreement.merchantContact}
                </p>
                <div className="mt-3 text-[11px] text-slate-500 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                  <span>Originating Business Party</span>
                </div>
              </div>

              {/* Customer */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider block">
                  Client / Customer
                </span>
                <p className="text-base font-semibold text-slate-900 mt-1">
                  {currentAgreement.customerName}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 font-mono">
                  {currentAgreement.customerContact}
                </p>
                <div className="mt-3 text-[11px] text-slate-500 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                  <span>Receiving Contracting Party</span>
                </div>
              </div>
            </div>
          </div>

          {/* Description of Work & Deliverables */}
          <div className="print-avoid-break">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Scope of Work & Deliverables
            </h2>
            <div className="p-5 rounded-xl bg-white border border-slate-200 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
              {currentAgreement.workDescription}
            </div>
          </div>

          {/* Financial Breakdown */}
          <div className="print-avoid-break">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Financial Terms & Payment Breakdown
            </h2>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Financial Component</th>
                    <th className="py-3 px-4 text-right">Amount (INR ₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-3.5 px-4 font-medium text-slate-800">
                      Total Agreed Value
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                      {formatCurrency(currentAgreement.totalAmount)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 px-4 text-slate-700">
                      Advance Paid / Deposited
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-emerald-700">
                      {formatCurrency(currentAgreement.advanceAmount || 0)}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/50">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      Outstanding Remaining Balance Due
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900 text-base">
                      {formatCurrency(currentAgreement.remainingAmount || 0)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="p-4 bg-slate-50 border-t border-slate-200 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Agreed Payment Schedule & Terms: </span>
                <span>{currentAgreement.paymentTerms}</span>
              </div>
            </div>
          </div>

          {/* Timeline and Dates */}
          <div className="print-avoid-break">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Agreed Timeline
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-white flex items-center gap-3">
                <div className="p-2.5 bg-slate-100 rounded-lg text-slate-700">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 uppercase font-bold tracking-wider">
                    Start Date
                  </span>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">
                    {formatDate(currentAgreement.startDate)}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-white flex items-center gap-3">
                <div className="p-2.5 bg-slate-100 rounded-lg text-slate-700">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 uppercase font-bold tracking-wider">
                    Expected Completion Date
                  </span>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">
                    {formatDate(currentAgreement.expectedCompletionDate)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Original Uploaded Source Slip Section */}
          {currentAgreement.sourceSlip && currentAgreement.sourceSlip.imageUrl && (
            <div className="space-y-3 print-avoid-break">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Original Source Document (Handwritten Slip)
              </h2>

              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg">
                      <ImageIcon className="w-5 h-5 text-emerald-700" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {currentAgreement.sourceSlip.originalFilename || 'Uploaded Slip Photograph'}
                      </p>
                      <p className="text-xs text-slate-500">
                        Uploaded on {formatDate(currentAgreement.sourceSlip.uploadedAt || currentAgreement.createdAt)} • Retained original document
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                      OCR: {currentAgreement.sourceSlip.extractionStatus || 'Extracted'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSlipModal(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 rounded-lg border border-slate-200 shadow-2xs transition cursor-pointer print:hidden"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
                      <span>View Photograph</span>
                    </button>
                  </div>
                </div>

                {/* Slip Thumbnail & OCR Preview */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-start pt-2">
                  <div
                    onClick={() => setShowSlipModal(true)}
                    className="sm:col-span-1 rounded-lg border border-slate-300 overflow-hidden bg-slate-900 cursor-pointer hover:opacity-90 transition group relative aspect-4/3 flex items-center justify-center"
                  >
                    <img
                      src={currentAgreement.sourceSlip.imageUrl}
                      alt="Source slip thumbnail"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-semibold transition print:hidden">
                      Inspect &rarr;
                    </div>
                  </div>

                  <div className="sm:col-span-3 text-xs text-slate-600 space-y-2">
                    <p className="leading-relaxed">
                      This digital agreement was generated from an uploaded photograph of a handwritten estimate, rough bill, or informal trade slip. The source image is permanently archived and referenced as verifiable evidence under Indian small business practice.
                    </p>

                    {currentAgreement.sourceSlip.ocrRawText && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setShowRawOcr(!showRawOcr)}
                          className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer print:hidden"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{showRawOcr ? 'Hide' : 'Inspect'} Raw OCR Extracted Text</span>
                          <ChevronDown className={`w-3.5 h-3.5 transition ${showRawOcr ? 'rotate-180' : ''}`} />
                        </button>

                        {showRawOcr && (
                          <pre className="mt-2 p-3 bg-white rounded-lg border border-slate-200 text-[11px] font-mono text-slate-700 whitespace-pre-wrap max-h-36 overflow-y-auto">
                            {currentAgreement.sourceSlip.ocrRawText}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Legal / Mutual Understanding Declaration */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed print-avoid-break">
            <p className="font-semibold text-slate-800 mb-1">
              Mutual Understanding & Trust Acknowledgment:
            </p>
            <p>
              This digital micro-agreement serves as a mutual written affirmation of the scope, payment conditions, and delivery dates agreed between {currentAgreement.merchantName} and {currentAgreement.customerName}. Any material modifications to the work scope or timeline require mutual confirmation between both parties.
            </p>
            <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono">
              <span>Record Created: {new Date(currentAgreement.createdAt).toLocaleString('en-IN')}</span>
              <span>Last Modified: {new Date(currentAgreement.updatedAt).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Full Image Preview Modal */}
      {showSlipModal && currentAgreement.sourceSlip?.imageUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
          onClick={() => setShowSlipModal(false)}
        >
          <div
            className="bg-slate-900 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-slate-700 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-emerald-400" />
                <span className="font-semibold text-sm truncate">
                  Original Source Document: {currentAgreement.sourceSlip.originalFilename || 'Handwritten Slip'}
                </span>
              </div>
              <button
                onClick={() => setShowSlipModal(false)}
                className="text-slate-400 hover:text-white p-1 text-sm rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center overflow-auto max-h-[78vh] bg-slate-950">
              <img
                src={currentAgreement.sourceSlip.imageUrl}
                alt="Source handwritten slip full view"
                className="max-w-full max-h-[74vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgreementDetailView;
