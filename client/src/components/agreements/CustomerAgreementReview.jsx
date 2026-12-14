import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Building2,
  User,
  Calendar,
  AlertCircle,
  ExternalLink,
  MessageSquare,
  Lock,
  Loader2,
  Printer,
  ChevronDown,
  X,
  Image as ImageIcon,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  getAgreementByInvitationApi,
  respondToAgreementInvitationApi,
} from '../../api/agreementApi';

export const CustomerAgreementReview = ({ invitationToken, onExit }) => {
  const [agreement, setAgreement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null); // { type: 'not_found' | 'revoked' | 'expired' | 'error', message: '' }
  const [activeActionModal, setActiveActionModal] = useState(null); // 'accept' | 'reject' | 'request_changes' | null
  const [responderName, setResponderName] = useState('');
  const [feedbackNotes, setFeedbackNotes] = useState('');
  const [submittingResponse, setSubmittingResponse] = useState(false);
  const [actionSuccessNotice, setActionSuccessNotice] = useState(null);
  const [showSlipModal, setShowSlipModal] = useState(false);

  // Fetch agreement by invitation token
  useEffect(() => {
    const fetchAgreement = async () => {
      setLoading(true);
      setErrorState(null);
      try {
        const res = await getAgreementByInvitationApi(invitationToken);
        if (res?.success && res.data) {
          setAgreement(res.data);
          setResponderName(res.data.customerName || '');
        } else {
          setErrorState({
            type: 'not_found',
            message: res?.message || 'Agreement invitation not found or link is invalid',
          });
        }
      } catch (err) {
        const status = err?.status || err?.response?.status;
        const msg = err?.message || err?.response?.data?.message || 'Failed to load agreement';

        if (status === 410) {
          const isRevoked = err?.response?.data?.status === 'revoked' || msg.toLowerCase().includes('revoked');
          setErrorState({
            type: isRevoked ? 'revoked' : 'expired',
            message: msg,
          });
        } else if (status === 404) {
          setErrorState({
            type: 'not_found',
            message: msg || 'Agreement invitation not found',
          });
        } else {
          setErrorState({
            type: 'error',
            message: msg || 'An error occurred while loading this agreement',
          });
        }
      } finally {
        setLoading(false);
      }
    };

    if (invitationToken) {
      fetchAgreement();
    } else {
      setErrorState({
        type: 'not_found',
        message: 'No agreement invitation token provided',
      });
      setLoading(false);
    }
  }, [invitationToken]);

  // Submit response handler
  const handleSubmitResponse = async (e) => {
    e.preventDefault();
    if (!activeActionModal) return;

    const cleanName = responderName.trim();
    if (!cleanName) {
      alert('Please enter your name to confirm your response');
      return;
    }

    if (activeActionModal === 'request_changes' && !feedbackNotes.trim()) {
      alert('Please specify what changes or corrections you are requesting');
      return;
    }

    setSubmittingResponse(true);
    try {
      const res = await respondToAgreementInvitationApi(invitationToken, {
        action: activeActionModal,
        customerName: cleanName,
        feedback: feedbackNotes.trim(),
      });

      if (res?.success && res.data) {
        setAgreement(res.data);
        setActiveActionModal(null);
        setActionSuccessNotice(
          activeActionModal === 'accept'
            ? 'Agreement successfully confirmed! The merchant has been notified.'
            : activeActionModal === 'reject'
            ? 'Agreement declined. The merchant has been notified.'
            : 'Changes requested. The merchant has been notified.'
        );
      }
    } catch (err) {
      console.error('Error submitting customer response:', err);
      alert(err?.message || 'Failed to submit response. Please try again.');
    } finally {
      setSubmittingResponse(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Loading View
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-xl max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto shadow-md">
            <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Loading Agreement...</h2>
          <p className="text-xs text-slate-500">
            Securely retrieving mutual agreement details from VISHWAS.
          </p>
        </div>
      </div>
    );
  }

  // Error / Invalid Link View
  if (errorState) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-xl max-w-md w-full text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900">
              {errorState.type === 'expired'
                ? 'Agreement Link Expired'
                : errorState.type === 'revoked'
                ? 'Invitation Link Revoked'
                : 'Agreement Not Found'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
              {errorState.message}
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs text-slate-400 mb-4">
              Please contact the merchant directly to request a refreshed invitation link.
            </p>
            {onExit && (
              <button
                onClick={onExit}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
              >
                Go to Vishwas Homepage
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!agreement) return null;

  const customerResponse = agreement.customerResponse || {};
  const hasResponded = customerResponse.status && customerResponse.status !== 'pending';

  return (
    <div className="min-h-screen bg-slate-50 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <span className="font-extrabold text-slate-900 text-lg tracking-tight block">
                Vishwas
              </span>
              <span className="text-[11px] text-slate-500 block">
                Customer Micro-Agreement Review
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            {onExit && (
              <button
                onClick={onExit}
                className="px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition"
              >
                Close
              </button>
            )}
          </div>
        </div>

        {/* Action Success Toast Banner */}
        {actionSuccessNotice && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-emerald-900 font-medium">
              {actionSuccessNotice}
            </div>
          </div>
        )}

        {/* Response Status Card if already responded */}
        {hasResponded && (
          <div
            className={`p-5 rounded-2xl border ${
              customerResponse.status === 'accepted'
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                : customerResponse.status === 'rejected'
                ? 'bg-rose-50/80 border-rose-200 text-rose-950'
                : 'bg-amber-50/80 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-sm">
              {customerResponse.status === 'accepted' ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>You Confirmed This Agreement</span>
                </>
              ) : customerResponse.status === 'rejected' ? (
                <>
                  <XCircle className="w-4 h-4 text-rose-600" />
                  <span>You Declined This Agreement</span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>You Requested Changes to This Agreement</span>
                </>
              )}
            </div>
            <p className="text-xs mt-1 text-slate-600">
              Recorded under <strong>{customerResponse.customerName}</strong> on{' '}
              {formatDate(customerResponse.respondedAt)}
            </p>
            {customerResponse.feedback && (
              <div className="mt-2 p-3 bg-white/80 rounded-xl border border-slate-200 text-xs text-slate-700 italic">
                "{customerResponse.feedback}"
              </div>
            )}
          </div>
        )}

        {/* Main Document-Like Agreement Sheet */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden print:border-none print:shadow-none">
          {/* Document Header Band */}
          <div className="p-7 sm:p-9 border-b border-slate-200 bg-slate-900 text-white">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <span className="text-[11px] uppercase font-bold tracking-widest text-slate-300">
                    Digital Micro-Agreement Review
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  {agreement.transactionTitle}
                </h1>
                <p className="text-xs text-slate-300 mt-1">
                  Sent to you by <strong>{agreement.merchantName}</strong> for mutual confirmation
                </p>
              </div>

              <div className="text-left sm:text-right bg-slate-800/80 px-4 py-3 rounded-2xl border border-slate-700">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Agreement ID
                </span>
                <span className="font-mono text-sm font-bold text-emerald-400 block mt-0.5">
                  {agreement.agreementId}
                </span>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-700 text-slate-200">
                  Status: {agreement.status}
                </span>
              </div>
            </div>
          </div>

          {/* Document Body */}
          <div className="p-7 sm:p-9 space-y-8">
            {/* Contracting Parties */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Contracting Parties
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider block">
                    Service Provider / Merchant
                  </span>
                  <p className="text-base font-bold text-slate-900 mt-1">
                    {agreement.merchantName}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 font-mono">
                    {agreement.merchantContact}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider block">
                    Client / Customer
                  </span>
                  <p className="text-base font-bold text-slate-900 mt-1">
                    {agreement.customerName}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 font-mono">
                    {agreement.customerContact}
                  </p>
                </div>
              </div>
            </div>

            {/* Scope of Work */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Scope of Work & Deliverables
              </h2>
              <div className="p-5 rounded-2xl bg-slate-50/50 border border-slate-200 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                {agreement.workDescription}
              </div>
            </div>

            {/* Financial Terms */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Financial Breakdown & Payment Terms
              </h2>
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Component</th>
                      <th className="py-3 px-4 text-right">Amount (INR ₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-3 px-4 font-medium text-slate-800">Total Agreed Value</td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {formatCurrency(agreement.totalAmount)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 text-slate-700">Advance Paid / Deposited</td>
                      <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                        {formatCurrency(agreement.advanceAmount || 0)}
                      </td>
                    </tr>
                    <tr className="bg-slate-50/50">
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        Remaining Balance Due Upon Completion
                      </td>
                      <td className="py-3.5 px-4 text-right font-black text-slate-900 text-base">
                        {formatCurrency(agreement.remainingAmount || 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="p-4 bg-slate-50 border-t border-slate-200 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Payment Terms: </span>
                  <span>{agreement.paymentTerms}</span>
                </div>
              </div>
            </div>

            {/* Timeline */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Agreed Timeline
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-slate-200 bg-white flex items-center gap-3">
                  <div className="p-2.5 bg-slate-100 rounded-xl text-slate-700">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                      Work Start Date
                    </span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {formatDate(agreement.startDate)}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-white flex items-center gap-3">
                  <div className="p-2.5 bg-slate-100 rounded-xl text-slate-700">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                      Target Completion Date
                    </span>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">
                      {formatDate(agreement.expectedCompletionDate)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Source Document Reference (if created via handwritten slip) */}
            {agreement.sourceSlip?.imageUrl && (
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">
                    <ImageIcon className="w-5 h-5 text-emerald-700" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Original Handwritten Estimate Attached
                    </p>
                    <p className="text-[11px] text-slate-500">
                      View the original handwritten slip uploaded by the merchant
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSlipModal(true)}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg shadow-2xs transition"
                >
                  View Photo
                </button>
              </div>
            )}

            {/* Legal Notice */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 leading-relaxed flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800">
                  Indian Contract Act 1872 &bull; Mutual Affirmation
                </span>
                <p className="mt-0.5">
                  Confirming this digital micro-agreement acknowledges your mutual consent with{' '}
                  {agreement.merchantName} regarding the stated deliverables, costs, and timeline.
                </p>
              </div>
            </div>
          </div>

          {/* CUSTOMER ACTION PANEL (Sticky Bottom or Footer) */}
          <div className="p-7 sm:p-9 bg-slate-50 border-t border-slate-200 print:hidden">
            {!hasResponded ? (
              <div className="space-y-4">
                <div className="text-center sm:text-left">
                  <h3 className="text-base font-bold text-slate-900">
                    Respond to this Agreement
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Please review the scope and numbers above, then choose your action:
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  {/* Accept Button */}
                  <button
                    type="button"
                    onClick={() => setActiveActionModal('accept')}
                    className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition active:scale-[0.98] cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Accept Agreement</span>
                  </button>

                  {/* Request Changes Button */}
                  <button
                    type="button"
                    onClick={() => setActiveActionModal('request_changes')}
                    className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-white hover:bg-amber-50 text-amber-800 border-2 border-amber-300 font-bold text-sm shadow-xs transition active:scale-[0.98] cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4 text-amber-600" />
                    <span>Request Changes</span>
                  </button>

                  {/* Reject Button */}
                  <button
                    type="button"
                    onClick={() => setActiveActionModal('reject')}
                    className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-white hover:bg-rose-50 text-rose-700 border border-slate-200 font-semibold text-xs sm:text-sm transition active:scale-[0.98] cursor-pointer"
                  >
                    <XCircle className="w-4 h-4 text-rose-500" />
                    <span>Decline / Reject</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-2 text-xs text-slate-500">
                Your response has been permanently logged. Keep this link for your records.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation & Note Modal */}
      {activeActionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {activeActionModal === 'accept'
                  ? 'Confirm Agreement Acceptance'
                  : activeActionModal === 'reject'
                  ? 'Decline Agreement'
                  : 'Request Scope or Price Changes'}
              </h3>
              <button
                onClick={() => setActiveActionModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitResponse} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Your Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={responderName}
                  onChange={(e) => setResponderName(e.target.value)}
                  placeholder="e.g. Rajesh Verma"
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:outline-hidden"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Recorded alongside your response for mutual record keeping
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  {activeActionModal === 'request_changes'
                    ? 'Requested Changes / Comments'
                    : 'Optional Message / Note'}
                  {activeActionModal === 'request_changes' && (
                    <span className="text-rose-500"> *</span>
                  )}
                </label>
                <textarea
                  rows={3}
                  required={activeActionModal === 'request_changes'}
                  value={feedbackNotes}
                  onChange={(e) => setFeedbackNotes(e.target.value)}
                  placeholder={
                    activeActionModal === 'request_changes'
                      ? 'e.g. Please change delivery date to Dec 5th and verify table height...'
                      : 'Add an optional acknowledgment note...'
                  }
                  className="w-full text-sm p-3 rounded-xl border border-slate-300 focus:border-slate-800 focus:outline-hidden"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveActionModal(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingResponse}
                  className={`px-5 py-2.5 rounded-xl text-white font-bold text-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer ${
                    activeActionModal === 'accept'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : activeActionModal === 'reject'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {submittingResponse ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Recording...</span>
                    </>
                  ) : (
                    <span>Submit Response</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Slip Modal */}
      {showSlipModal && agreement.sourceSlip?.imageUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowSlipModal(false)}
        >
          <div
            className="bg-slate-900 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-slate-700 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white">
              <span className="font-semibold text-sm">Original Handwritten Estimate</span>
              <button
                onClick={() => setShowSlipModal(false)}
                className="text-slate-400 hover:text-white p-1 text-sm rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center overflow-auto max-h-[78vh] bg-slate-950">
              <img
                src={agreement.sourceSlip.imageUrl}
                alt="Source slip"
                className="max-w-full max-h-[74vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerAgreementReview;
