import React, { useState, useRef, useEffect } from 'react';
import {
  FilePlus,
  ArrowLeft,
  Building2,
  User,
  FileText,
  IndianRupee,
  Calendar,
  AlertCircle,
  CheckCircle,
  MessageSquareText,
  Mic,
  MicOff,
  Sparkles,
  Upload,
  RefreshCw,
  X,
  Volume2,
  Check,
  ChevronDown,
  Image as ImageIcon,
  UploadCloud,
  FileCheck2,
  Trash2,
  Eye,
  Info,
  ExternalLink,
} from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { parseNaturalLanguageAgreement } from '../../utils/nlpParser';
import { useAuth } from '../../context/AuthContext';
import { uploadSlipImage } from '../../api/agreementApi';

export const CreateAgreementForm = ({
  onSubmit,
  onCancel,
  submitting,
  initialMode = null,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const { user } = useAuth();

  // Active interactive smart mode: null | 'upload' | 'text' | 'speech'
  // Support 'camera' prop as alias for 'upload' for backward compatibility
  const normalizedInitialMode = initialMode === 'camera' ? 'upload' : initialMode;
  const [activeMode, setActiveMode] = useState(normalizedInitialMode);

  // Form State
  const [formData, setFormData] = useState({
    merchantName: user ? user.businessName || user.name || '' : '',
    merchantContact: user ? user.contactPhone || user.phone || user.email || '' : '',
    customerName: '',
    customerContact: '',
    transactionTitle: '',
    workDescription: '',
    totalAmount: '',
    advanceAmount: '',
    paymentTerms: '',
    startDate: todayStr,
    expectedCompletionDate: '',
    status: 'Pending',
  });

  // Ensure authenticated merchant details populate automatically when user profile loads
  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        merchantName: prev.merchantName || user.businessName || user.name || '',
        merchantContact: prev.merchantContact || user.contactPhone || user.phone || user.email || '',
      }));
    }
  }, [user]);

  const [errors, setErrors] = useState({});
  const [autoFilledNotice, setAutoFilledNotice] = useState(null);

  // --- Upload & OCR Slip State ---
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [uploadSuccessNotice, setUploadSuccessNotice] = useState(null);
  const [ocrResult, setOcrResult] = useState(null);
  const [sourceSlipData, setSourceSlipData] = useState(null);
  const [extractedFieldsList, setExtractedFieldsList] = useState([]);
  const [showRawOCR, setShowRawOCR] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const fileInputRef = useRef(null);

  // --- Natural Text State ---
  const [nlpText, setNlpText] = useState('');
  const [isParsingText, setIsParsingText] = useState(false);

  // --- Speech State ---
  const [isListening, setIsListening] = useState(false);
  const [speechTranscript, setSpeechTranscript] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [speechError, setSpeechError] = useState(null);
  const recognitionRef = useRef(null);

  const formSectionRef = useRef(null);

  // Auto-calculated remaining amount
  const totalNum = parseFloat(formData.totalAmount) || 0;
  const advanceNum = parseFloat(formData.advanceAmount) || 0;
  const remainingCalculated = Math.max(0, totalNum - advanceNum);

  // Setup Web Speech Recognition if available
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-IN'; // Indian English / Hinglish friendly

        recognition.onresult = (event) => {
          let currentTranscript = '';
          for (let i = 0; i < event.results.length; i++) {
            currentTranscript += event.results[i][0].transcript + ' ';
          }
          setSpeechTranscript(currentTranscript.trim());
        };

        recognition.onerror = (err) => {
          console.warn('Speech recognition error:', err);
          setIsListening(false);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
      } catch (e) {
        console.warn('SpeechRecognition initialization error:', e);
        setSpeechSupported(false);
      }
    } else {
      setSpeechSupported(false);
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (_) {}
      }
    };
  }, []);

  // Update mode if initialMode prop changes
  useEffect(() => {
    if (initialMode) {
      setActiveMode(initialMode === 'camera' ? 'upload' : initialMode);
    }
  }, [initialMode]);

  // Handle standard form changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  // Populate form with parsed data helper
  const applyParsedData = (parsed, sourceLabel) => {
    if (!parsed) return;

    setFormData((prev) => ({
      ...prev,
      merchantName: parsed.merchantName || prev.merchantName || (user?.businessName || user?.name || ''),
      merchantContact: parsed.merchantContact || prev.merchantContact || (user?.contactPhone || user?.phone || user?.email || ''),
      customerName: parsed.customerName || prev.customerName || '',
      customerContact: parsed.customerContact || prev.customerContact || '',
      transactionTitle: parsed.transactionTitle || prev.transactionTitle || '',
      workDescription: parsed.workDescription || prev.workDescription || '',
      totalAmount: parsed.totalAmount !== '' && parsed.totalAmount !== null && parsed.totalAmount !== undefined
        ? parsed.totalAmount
        : prev.totalAmount,
      advanceAmount: parsed.advanceAmount !== '' && parsed.advanceAmount !== null && parsed.advanceAmount !== undefined
        ? parsed.advanceAmount
        : prev.advanceAmount,
      paymentTerms:
        parsed.paymentTerms ||
        (parsed.totalAmount
          ? `₹${parsed.advanceAmount || 0} advance, balance ₹${
              (parsed.totalAmount || 0) - (parsed.advanceAmount || 0)
            } upon completion and handover.`
          : prev.paymentTerms),
      startDate: parsed.startDate || prev.startDate || todayStr,
      expectedCompletionDate: parsed.expectedCompletionDate || prev.expectedCompletionDate || '',
      status: 'Pending',
    }));

    setAutoFilledNotice(sourceLabel);
    setErrors({});

    // Smooth scroll down to review the form
    setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 200);
  };

  // --- Handwritten Slip File Upload Handlers ---
  const validateFile = (file) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();

    if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(ext)) {
      return 'Invalid file type. Please upload a JPG, JPEG, PNG, or WEBP photograph.';
    }
    if (file.size > 10 * 1024 * 1024) {
      return 'File size exceeds 10MB limit. Please upload a smaller photograph.';
    }
    return null;
  };

  const handleFileSelect = (file) => {
    if (!file) return;
    const error = validateFile(file);
    if (error) {
      setUploadError(error);
      return;
    }

    setUploadError(null);
    setUploadSuccessNotice(null);
    setOcrResult(null);
    setUploadedFile(file);

    const reader = new FileReader();
    reader.onload = (e) => {
      setUploadedPreviewUrl(e.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleRemoveFile = () => {
    setUploadedFile(null);
    setUploadedPreviewUrl(null);
    setUploadError(null);
    setUploadSuccessNotice(null);
    setOcrResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleExtractDetails = async () => {
    if (!uploadedFile) {
      setUploadError('Please select or drop a handwritten slip photograph first.');
      return;
    }

    setIsExtracting(true);
    setUploadError(null);
    setUploadSuccessNotice(null);

    try {
      const response = await uploadSlipImage(uploadedFile);

      if (response?.success && response.data) {
        const { imageUrl, originalFilename, uploadedAt, ocr } = response.data;

        // Retain uploaded image and extraction metadata as source document
        const newSourceSlip = {
          imageUrl,
          originalFilename,
          uploadedAt,
          ocrRawText: ocr?.rawText || '',
          extractedFields: ocr?.extractedFields || {},
          extractionStatus: ocr?.extractionStatus || 'partial',
          isReviewedByMerchant: true,
        };

        setSourceSlipData(newSourceSlip);
        setOcrResult(ocr);
        setExtractedFieldsList(ocr?.extractedFieldsList || []);

        const extracted = ocr?.extractedFields || {};
        const fieldsUpdated = [];

        // Apply genuinely extracted fields to the form
        setFormData((prev) => {
          const updated = { ...prev };
          if (extracted.merchantName) {
            updated.merchantName = extracted.merchantName;
            fieldsUpdated.push('merchantName');
          }
          if (extracted.merchantContact) {
            updated.merchantContact = extracted.merchantContact;
            fieldsUpdated.push('merchantContact');
          }
          if (extracted.customerName) {
            updated.customerName = extracted.customerName;
            fieldsUpdated.push('customerName');
          }
          if (extracted.customerContact) {
            updated.customerContact = extracted.customerContact;
            fieldsUpdated.push('customerContact');
          }
          if (extracted.transactionTitle) {
            updated.transactionTitle = extracted.transactionTitle;
            fieldsUpdated.push('transactionTitle');
          }
          if (extracted.workDescription) {
            updated.workDescription = extracted.workDescription;
            fieldsUpdated.push('workDescription');
          }
          if (extracted.totalAmount !== null && extracted.totalAmount !== undefined) {
            updated.totalAmount = extracted.totalAmount;
            fieldsUpdated.push('totalAmount');
          }
          if (extracted.advanceAmount !== null && extracted.advanceAmount !== undefined) {
            updated.advanceAmount = extracted.advanceAmount;
            fieldsUpdated.push('advanceAmount');
          }
          if (extracted.paymentTerms) {
            updated.paymentTerms = extracted.paymentTerms;
            fieldsUpdated.push('paymentTerms');
          }
          if (extracted.expectedCompletionDate) {
            updated.expectedCompletionDate = extracted.expectedCompletionDate;
            fieldsUpdated.push('expectedCompletionDate');
          }
          return updated;
        });

        if (ocr?.rawText && ocr.rawText.trim().length > 0) {
          setUploadSuccessNotice(
            `Extracted ${ocr.extractedFieldsList?.length || fieldsUpdated.length} details from "${originalFilename}" with OCR (${ocr.confidence}% confidence). Review and correct below before generating the agreement.`
          );
        } else {
          setUploadError(
            'Slip photograph uploaded successfully, but OCR could not read clear text. Please review and fill in the details manually below.'
          );
        }

        setAutoFilledNotice(`Handwritten Slip (${originalFilename})`);
        setErrors({});

        // Smooth scroll to the review form
        setTimeout(() => {
          formSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 300);
      } else {
        setUploadError(response?.message || 'Failed to process slip photograph.');
      }
    } catch (err) {
      console.error('Error in handleExtractDetails:', err);
      setUploadError(
        err.response?.data?.message ||
          'Failed to process slip photograph with OCR. Please check your network and server connection.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  // --- Natural Text Handlers ---
  const handleConvertText = () => {
    if (!nlpText.trim()) return;
    setIsParsingText(true);
    setTimeout(() => {
      const parsed = parseNaturalLanguageAgreement(nlpText);
      applyParsedData(parsed, 'Natural Language Text Description');
      setIsParsingText(false);
    }, 600);
  };

  // --- Speech Handlers ---
  const toggleListening = () => {
    setSpeechError(null);
    if (!recognitionRef.current) {
      setSpeechError(
        'Speech recognition is not supported in this browser. Please use manual entry or type your deal in the text assistant.'
      );
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setSpeechTranscript('');
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.warn('Speech start error:', err);
        setSpeechError('Could not start microphone. Please check browser microphone permissions.');
        setIsListening(false);
      }
    }
  };

  const handleConvertSpeech = () => {
    if (!speechTranscript.trim()) return;
    const parsed = parseNaturalLanguageAgreement(speechTranscript);
    applyParsedData(parsed, 'Speech Transcription');
  };

  // Validation
  const validate = () => {
    const newErrors = {};

    if (!formData.merchantName.trim()) {
      newErrors.merchantName = 'Merchant business or personal name is required';
    }
    if (!formData.merchantContact.trim()) {
      newErrors.merchantContact = 'Merchant phone number or email is required';
    }

    if (!formData.customerName.trim()) {
      newErrors.customerName = 'Customer name is required';
    }
    if (!formData.customerContact.trim()) {
      newErrors.customerContact = 'Customer phone number or email is required';
    }

    if (!formData.transactionTitle.trim()) {
      newErrors.transactionTitle = 'Transaction title is required';
    }
    if (!formData.workDescription.trim()) {
      newErrors.workDescription = 'Detailed description of work or deliverables is required';
    }

    if (!formData.totalAmount || totalNum <= 0) {
      newErrors.totalAmount = 'Total agreed amount must be greater than zero';
    }

    if (formData.advanceAmount !== '' && advanceNum < 0) {
      newErrors.advanceAmount = 'Advance payment cannot be negative';
    }

    if (advanceNum > totalNum) {
      newErrors.advanceAmount = 'Advance payment cannot exceed the total agreed amount';
    }

    if (!formData.paymentTerms.trim()) {
      newErrors.paymentTerms = 'Payment terms must be specified';
    }

    if (!formData.startDate) {
      newErrors.startDate = 'Agreement start date is required';
    }

    if (!formData.expectedCompletionDate) {
      newErrors.expectedCompletionDate = 'Expected completion date is required';
    } else if (new Date(formData.startDate) > new Date(formData.expectedCompletionDate)) {
      newErrors.expectedCompletionDate = 'Completion date must be on or after start date';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      onSubmit({
        ...formData,
        totalAmount: totalNum,
        advanceAmount: advanceNum,
        sourceSlip: sourceSlipData || undefined,
      });
    } else {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Helper badge to visually distinguish fields extracted via OCR
  const renderFieldBadge = (fieldName) => {
    if (extractedFieldsList.includes(fieldName)) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
          <Sparkles className="w-2.5 h-2.5 text-emerald-500" />
          <span>Extracted via OCR</span>
        </span>
      );
    }
    return null;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      {/* Header bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          New Digital Micro-Agreement
        </span>
      </div>

      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Create Agreement
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Upload a handwritten slip, type in your own words, speak your terms, or fill out the formal agreement directly.
        </p>
      </div>

      {/* ========================================================================= */}
      {/* 3 LARGE SMART CREATION METHOD BUTTONS */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Select Quick Creation Method
            </h2>
          </div>
          {activeMode && (
            <button
              onClick={() => setActiveMode(null)}
              className="text-xs text-slate-500 hover:text-slate-800 underline"
            >
              Close assistant
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Button 1: Upload Handwritten Slip */}
          <button
            type="button"
            onClick={() => {
              setActiveMode(activeMode === 'upload' ? null : 'upload');
            }}
            className={`group relative text-left p-6 rounded-2xl border-2 transition-all duration-200 flex flex-col justify-between aspect-square md:aspect-auto min-h-[220px] cursor-pointer ${
              activeMode === 'upload'
                ? 'border-emerald-500 bg-emerald-50/50 shadow-md ring-2 ring-emerald-500/20'
                : 'border-slate-200 bg-white hover:border-emerald-400 hover:shadow-lg'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center transition shadow-xs ${
                    activeMode === 'upload'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white'
                  }`}
                >
                  <UploadCloud className="w-7 h-7" />
                </div>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Upload & OCR
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition">
                Upload Handwritten Slip
              </h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Upload a photo of your handwritten receipt, kachhi raseed, or rough note. VISHWAS extracts details via OCR for your review.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-bold text-emerald-600">
              <span>{activeMode === 'upload' ? 'Active Assistant' : 'Click to Upload Slip'}</span>
              <span className="text-sm">&rarr;</span>
            </div>
          </button>

          {/* Button 2: Type in Own Words */}
          <button
            type="button"
            onClick={() => {
              setActiveMode(activeMode === 'text' ? null : 'text');
            }}
            className={`group relative text-left p-6 rounded-2xl border-2 transition-all duration-200 flex flex-col justify-between aspect-square md:aspect-auto min-h-[220px] cursor-pointer ${
              activeMode === 'text'
                ? 'border-blue-500 bg-blue-50/50 shadow-md ring-2 ring-blue-500/20'
                : 'border-slate-200 bg-white hover:border-blue-400 hover:shadow-lg'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center transition shadow-xs ${
                    activeMode === 'text'
                      ? 'bg-blue-600 text-white'
                      : 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white'
                  }`}
                >
                  <MessageSquareText className="w-7 h-7" />
                </div>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                  Natural Language
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-700 transition">
                Type in Own Words
              </h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Describe the deal casually in normal everyday language. Auto-converts to a formal agreement.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-bold text-blue-600">
              <span>{activeMode === 'text' ? 'Active Assistant' : 'Click to Type Deal'}</span>
              <span className="text-sm">&rarr;</span>
            </div>
          </button>

          {/* Button 3: Speech to Agreement */}
          <button
            type="button"
            onClick={() => {
              setActiveMode(activeMode === 'speech' ? null : 'speech');
            }}
            className={`group relative text-left p-6 rounded-2xl border-2 transition-all duration-200 flex flex-col justify-between aspect-square md:aspect-auto min-h-[220px] cursor-pointer ${
              activeMode === 'speech'
                ? 'border-violet-500 bg-violet-50/50 shadow-md ring-2 ring-violet-500/20'
                : 'border-slate-200 bg-white hover:border-violet-400 hover:shadow-lg'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center transition shadow-xs ${
                    activeMode === 'speech'
                      ? 'bg-violet-600 text-white'
                      : 'bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white'
                  }`}
                >
                  <Mic className="w-7 h-7" />
                </div>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200">
                  Voice Speech AI
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 group-hover:text-violet-700 transition">
                Speech to Agreement
              </h3>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Speak your deal naturally in Hindi or English using your microphone — live voice transcription.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs font-bold text-violet-600">
              <span>{activeMode === 'speech' ? 'Active Assistant' : 'Click to Speak Deal'}</span>
              <span className="text-sm">&rarr;</span>
            </div>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. UPLOAD HANDWRITTEN SLIP ASSISTANT PANEL */}
      {/* ========================================================================= */}
      {activeMode === 'upload' && (
        <div className="bg-white rounded-2xl border-2 border-emerald-500 p-6 sm:p-8 shadow-lg space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-slate-900 text-base">
                Upload Handwritten Slip & OCR Extraction
              </h3>
            </div>
            <button
              onClick={() => setActiveMode(null)}
              className="text-xs text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Instructions banner */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-950 flex items-start gap-3">
            <Info className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-emerald-900">
                Upload a photo of your handwritten receipt or rough transaction slip. VISHWAS will extract the details and convert them into a structured agreement.
              </p>
              <p className="text-emerald-800">
                Workflow: <strong>Upload Handwritten Slip → OCR Extraction → Review Extracted Details → Generate Agreement</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Drag & Drop / Upload Area (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onChange={handleFileInputChange}
                className="hidden"
              />

              {!uploadedPreviewUrl ? (
                /* Drag and drop zone when no file is selected */
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center min-h-[260px] ${
                    isDragging
                      ? 'border-emerald-500 bg-emerald-50 ring-4 ring-emerald-500/20'
                      : 'border-slate-300 bg-slate-50/60 hover:bg-emerald-50/30 hover:border-emerald-400'
                  }`}
                >
                  <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 text-emerald-600 flex items-center justify-center shadow-xs mb-3 group-hover:scale-105 transition">
                    <Upload className="w-8 h-8" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">
                    Choose a photo or drag & drop here
                  </h4>
                  <p className="text-xs text-slate-500 max-w-sm mt-1 leading-relaxed">
                    Take a photograph of a handwritten receipt, rough slip (kachhi raseed), or transaction note using any device.
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition shadow-xs">
                    <Upload className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Browse Photograph</span>
                  </span>
                  <div className="mt-3 text-[11px] text-slate-400">
                    Supported: JPG, JPEG, PNG, WEBP (Max 10MB)
                  </div>
                </div>
              ) : (
                /* Image Preview Mode before and after OCR */
                <div className="space-y-4">
                  <div className="relative rounded-2xl bg-slate-950 border border-slate-200 overflow-hidden shadow-xs">
                    {/* Top control bar on image */}
                    <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-auto">
                      <span className="text-[11px] font-mono font-medium text-slate-200 bg-slate-900/80 px-2.5 py-1 rounded-lg backdrop-blur-xs border border-slate-700 truncate max-w-[200px]">
                        {uploadedFile?.name || 'Selected Slip'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewModalOpen(true)}
                          className="p-1.5 rounded-lg bg-slate-900/80 text-slate-200 hover:text-white border border-slate-700 text-xs flex items-center gap-1 backdrop-blur-xs transition"
                          title="View Full Resolution Photo"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span className="text-[10px]">Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveFile}
                          disabled={isExtracting}
                          className="p-1.5 rounded-lg bg-rose-900/80 text-rose-200 hover:text-white border border-rose-700 text-xs flex items-center gap-1 backdrop-blur-xs transition"
                          title="Remove Photograph"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span className="text-[10px]">Remove</span>
                        </button>
                      </div>
                    </div>

                    {/* Image Preview Container */}
                    <div className="w-full h-64 sm:h-72 flex items-center justify-center p-2 bg-slate-900/90">
                      <img
                        src={uploadedPreviewUrl}
                        alt="Uploaded slip"
                        className="max-h-full max-w-full object-contain rounded-lg"
                      />
                    </div>

                    {/* Loading Overlay while extracting */}
                    {isExtracting && (
                      <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex flex-col items-center justify-center text-white z-20">
                        <RefreshCw className="w-9 h-9 text-emerald-400 animate-spin mb-3" />
                        <span className="text-sm font-bold text-white">
                          Extracting Details via OCR...
                        </span>
                        <span className="text-xs text-emerald-300 mt-1">
                          Analyzing handwriting, transaction totals & scope
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Processing Actions */}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleExtractDetails}
                      disabled={isExtracting}
                      className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 px-5 rounded-xl shadow-xs transition cursor-pointer text-sm"
                    >
                      {isExtracting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Processing OCR...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Extract Details</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isExtracting}
                      className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-3 px-4 rounded-xl text-xs transition"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Replace Photo</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Upload Error Alert */}
              {uploadError && (
                <div className="bg-rose-50 border border-rose-300 text-rose-800 text-xs p-3.5 rounded-xl flex items-start gap-2.5 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold">Upload notice</p>
                    <p className="mt-0.5">{uploadError}</p>
                  </div>
                  <button onClick={() => setUploadError(null)} className="text-rose-500 hover:text-rose-700">
                    &times;
                  </button>
                </div>
              )}

              {/* Upload Success Alert */}
              {uploadSuccessNotice && (
                <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs p-3.5 rounded-xl flex items-start gap-2.5 animate-in fade-in">
                  <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-bold">Details Extracted</p>
                    <p className="mt-0.5">{uploadSuccessNotice}</p>
                  </div>
                  <button onClick={() => setUploadSuccessNotice(null)} className="text-emerald-600 hover:text-emerald-800">
                    &times;
                  </button>
                </div>
              )}
            </div>

            {/* Right: Guidelines for Handwritten Slip OCR Extraction (5 cols) */}
            <div className="lg:col-span-5 space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                  Guidelines for Slip Upload
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-100 px-2 py-0.5 rounded-full">
                  OCR Tips
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                To achieve the highest OCR recognition accuracy from your handwritten slip or estimate paper:
              </p>

              <div className="space-y-2 pt-1 text-xs text-slate-600">
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">&bull;</span>
                  <span><strong>Adequate Lighting:</strong> Take the photo directly from above in a well-lit room without heavy shadows.</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">&bull;</span>
                  <span><strong>Visible Details:</strong> Ensure customer name, phone number, work description, and numerical amounts (total & advance) are legible.</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">&bull;</span>
                  <span><strong>Review & Edit:</strong> All recognized fields will appear below for your verification and correction before creating the final agreement.</span>
                </div>
              </div>

              {ocrResult && ocrResult.rawText && (
                <div className="pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowRawOCR(!showRawOCR)}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline flex items-center gap-1"
                  >
                    <span>{showRawOCR ? 'Hide' : 'View'} Raw OCR Text</span>
                    <ChevronDown className={`w-3 h-3 transition ${showRawOCR ? 'rotate-180' : ''}`} />
                  </button>
                  {showRawOCR && (
                    <div className="mt-2 p-3 bg-white rounded-xl border border-slate-200 text-[11px] font-mono text-slate-700 whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {ocrResult.rawText}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. NATURAL TEXT ASSISTANT PANEL */}
      {/* ========================================================================= */}
      {activeMode === 'text' && (
        <div className="bg-white rounded-2xl border-2 border-blue-500 p-6 shadow-lg space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <MessageSquareText className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-base">
                Type Deal in Your Own Words
              </h3>
            </div>
            <button
              onClick={() => setActiveMode(null)}
              className="text-xs text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                Describe the agreement informally:
              </label>
              <textarea
                rows={4}
                value={nlpText}
                onChange={(e) => setNlpText(e.target.value)}
                placeholder="Example: We will build two iron safety grills for Vikram for Rs 26,000 with Rs 8,000 advance by 20 December."
                className="w-full text-sm rounded-xl border border-slate-300 p-3.5 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition outline-hidden"
              />
            </div>

            {/* Natural language guidelines */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">What to include: </span>
              <span>Mention the customer name, work or item details, total amount, advance payment (if received), and expected completion date.</span>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleConvertText}
                disabled={!nlpText.trim() || isParsingText}
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
              >
                {isParsingText ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Converting to Agreement...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Convert to Agreement</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. SPEECH TO AGREEMENT ASSISTANT PANEL */}
      {/* ========================================================================= */}
      {activeMode === 'speech' && (
        <div className="bg-white rounded-2xl border-2 border-violet-500 p-6 shadow-lg space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Mic className="w-5 h-5 text-violet-600" />
              <h3 className="font-bold text-slate-900 text-base">
                Speech to Agreement (Voice Input)
              </h3>
            </div>
            <button
              onClick={() => {
                setActiveMode(null);
                if (isListening && recognitionRef.current) {
                  recognitionRef.current.stop();
                  setIsListening(false);
                }
              }}
              className="text-xs text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col items-center justify-center p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
            {/* Big pulsating microphone button */}
            <button
              type="button"
              onClick={toggleListening}
              className={`w-20 h-20 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 ${
                isListening
                  ? 'bg-rose-500 text-white animate-pulse ring-8 ring-rose-200'
                  : 'bg-violet-600 hover:bg-violet-500 text-white hover:scale-105'
              }`}
            >
              {isListening ? (
                <MicOff className="w-9 h-9" />
              ) : (
                <Mic className="w-9 h-9" />
              )}
            </button>

            <div className="text-center">
              <p className="text-sm font-bold text-slate-900">
                {isListening ? 'Listening to your voice...' : 'Click the microphone to start speaking'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Speak clearly in Hindi or English (merchant, customer, work, total amount, advance, date).
              </p>
            </div>

            {/* Speech error notice */}
            {speechError && (
              <div className="w-full p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold">{speechError}</p>
                </div>
              </div>
            )}

            {/* Transcript Preview Area */}
            <div className="w-full bg-white p-4 rounded-xl border border-slate-200 min-h-[90px] text-sm text-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Live Voice Transcript:
              </div>
              {speechTranscript ? (
                <p className="italic font-medium text-slate-900">"{speechTranscript}"</p>
              ) : (
                <p className="text-slate-400 text-xs italic">
                  Your spoken agreement words will appear here in real time...
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="w-full flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleConvertSpeech}
                disabled={!speechTranscript.trim()}
                className="inline-flex items-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Convert Voice to Agreement</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-filled Notification Banner */}
      {autoFilledNotice && (
        <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 flex items-center justify-between text-emerald-900 shadow-xs">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <div className="text-xs">
              <p className="font-bold">
                Agreement details auto-filled from {autoFilledNotice}!
              </p>
              <p className="text-emerald-700 mt-0.5">
                Review all fields below, correct any missing or misread items, and click <strong>Generate Agreement</strong> to save.
              </p>
            </div>
          </div>
          <button
            onClick={() => setAutoFilledNotice(null)}
            className="text-xs font-semibold text-emerald-800 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* REVIEW & CORRECTION INTERFACE: SOURCE SLIP PREVIEW (WHEN ATTACHED) */}
      {/* ========================================================================= */}
      {uploadedPreviewUrl && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-emerald-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Original Source Document: {uploadedFile?.name || 'Attached Slip'}
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {sourceSlipData?.extractionStatus && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 uppercase">
                  Status: {sourceSlipData.extractionStatus}
                </span>
              )}
              <button
                type="button"
                onClick={() => setPreviewModalOpen(true)}
                className="text-xs text-emerald-700 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>View Full Photo</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-white p-3 rounded-xl border border-slate-200">
            <img
              src={uploadedPreviewUrl}
              alt="Source slip thumbnail"
              onClick={() => setPreviewModalOpen(true)}
              className="w-16 h-16 object-cover rounded-lg border border-slate-200 cursor-pointer hover:opacity-90 transition flex-shrink-0"
            />
            <div className="text-xs text-slate-600 space-y-0.5 flex-1 min-w-0">
              <p className="font-semibold text-slate-900 truncate">
                {uploadedFile?.name}
              </p>
              <p className="text-slate-500 text-[11px]">
                {uploadedFile ? `${(uploadedFile.size / 1024).toFixed(1)} KB` : ''} • Uploaded for OCR extraction
              </p>
              <p className="text-emerald-700 text-[11px] font-medium">
                Retained as original source document alongside this agreement record.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* REVIEW & CORRECTION FORM */}
      {/* ========================================================================= */}
      <form
        ref={formSectionRef}
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
      >
        <div className="p-6 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Review and Correct Agreement Details
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verify extracted fields from your handwritten slip, make any corrections, and generate the final agreement.
            </p>
          </div>
          {extractedFieldsList.length > 0 && (
            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full border border-emerald-300 self-start sm:self-center">
              ✨ {extractedFieldsList.length} fields extracted via OCR
            </span>
          )}
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          {/* SECTION 1: Parties Info */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
              <User className="w-4 h-4 text-slate-500" />
              <span>1. Parties (Merchant & Client)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Merchant Name */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Merchant / Business Name *
                  </label>
                  {renderFieldBadge('merchantName')}
                </div>
                <input
                  type="text"
                  name="merchantName"
                  value={formData.merchantName}
                  onChange={handleChange}
                  placeholder="e.g. Sharma Woodworks & Interiors"
                  className={`w-full text-sm rounded-xl border p-2.5 transition outline-hidden ${
                    errors.merchantName
                      ? 'border-rose-400 focus:ring-rose-200'
                      : extractedFieldsList.includes('merchantName')
                      ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-100'
                  }`}
                />
                {errors.merchantName && (
                  <p className="text-xs text-rose-600 mt-1">{errors.merchantName}</p>
                )}
              </div>

              {/* Merchant Contact */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Merchant Contact / Phone *
                  </label>
                  {renderFieldBadge('merchantContact')}
                </div>
                <input
                  type="text"
                  name="merchantContact"
                  value={formData.merchantContact}
                  onChange={handleChange}
                  placeholder="e.g. +91 98231 44550"
                  className={`w-full text-sm rounded-xl border p-2.5 transition outline-hidden ${
                    errors.merchantContact
                      ? 'border-rose-400 focus:ring-rose-200'
                      : extractedFieldsList.includes('merchantContact')
                      ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-100'
                  }`}
                />
                {errors.merchantContact && (
                  <p className="text-xs text-rose-600 mt-1">{errors.merchantContact}</p>
                )}
              </div>

              {/* Customer Name */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Customer / Client Full Name *
                  </label>
                  {renderFieldBadge('customerName')}
                </div>
                <input
                  type="text"
                  name="customerName"
                  value={formData.customerName}
                  onChange={handleChange}
                  placeholder="e.g. Rajesh Verma"
                  className={`w-full text-sm rounded-xl border p-2.5 transition outline-hidden ${
                    errors.customerName
                      ? 'border-rose-400 focus:ring-rose-200'
                      : extractedFieldsList.includes('customerName')
                      ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-100'
                  }`}
                />
                {errors.customerName && (
                  <p className="text-xs text-rose-600 mt-1">{errors.customerName}</p>
                )}
              </div>

              {/* Customer Contact */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Customer Contact / Phone *
                  </label>
                  {renderFieldBadge('customerContact')}
                </div>
                <input
                  type="text"
                  name="customerContact"
                  value={formData.customerContact}
                  onChange={handleChange}
                  placeholder="e.g. +91 94120 78219"
                  className={`w-full text-sm rounded-xl border p-2.5 transition outline-hidden ${
                    errors.customerContact
                      ? 'border-rose-400 focus:ring-rose-200'
                      : extractedFieldsList.includes('customerContact')
                      ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-100'
                  }`}
                />
                {errors.customerContact && (
                  <p className="text-xs text-rose-600 mt-1">{errors.customerContact}</p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 2: Work Scope */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-500" />
              <span>2. Commercial Work Scope & Specifications</span>
            </h3>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Transaction Title *
                  </label>
                  {renderFieldBadge('transactionTitle')}
                </div>
                <input
                  type="text"
                  name="transactionTitle"
                  value={formData.transactionTitle}
                  onChange={handleChange}
                  placeholder="e.g. Custom 6-Seater Teakwood Dining Table"
                  className={`w-full text-sm rounded-xl border p-2.5 transition outline-hidden ${
                    errors.transactionTitle
                      ? 'border-rose-400 focus:ring-rose-200'
                      : extractedFieldsList.includes('transactionTitle')
                      ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-100'
                  }`}
                />
                {errors.transactionTitle && (
                  <p className="text-xs text-rose-600 mt-1">{errors.transactionTitle}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Detailed Work Description & Deliverables *
                  </label>
                  {renderFieldBadge('workDescription')}
                </div>
                <textarea
                  name="workDescription"
                  rows={3}
                  value={formData.workDescription}
                  onChange={handleChange}
                  placeholder="Specify materials, measurements, finish, warranty, doorstep delivery terms..."
                  className={`w-full text-sm rounded-xl border p-2.5 transition outline-hidden ${
                    errors.workDescription
                      ? 'border-rose-400 focus:ring-rose-200'
                      : extractedFieldsList.includes('workDescription')
                      ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                      : 'border-slate-300 focus:border-slate-900 focus:ring-slate-100'
                  }`}
                />
                {errors.workDescription && (
                  <p className="text-xs text-rose-600 mt-1">{errors.workDescription}</p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 3: Financial Figures (INR) */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-slate-500" />
              <span>3. Financial Figures (INR ₹)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Total Amount */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Total Agreed Value (₹) *
                  </label>
                  {renderFieldBadge('totalAmount')}
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    name="totalAmount"
                    min="0"
                    step="100"
                    value={formData.totalAmount}
                    onChange={handleChange}
                    placeholder="48000"
                    className={`w-full text-sm rounded-xl border pl-7 p-2.5 transition outline-hidden ${
                      errors.totalAmount
                        ? 'border-rose-400 focus:ring-rose-200'
                        : extractedFieldsList.includes('totalAmount')
                        ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-100'
                    }`}
                  />
                </div>
                {errors.totalAmount && (
                  <p className="text-xs text-rose-600 mt-1">{errors.totalAmount}</p>
                )}
              </div>

              {/* Advance Amount */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Advance Deposit Paid (₹)
                  </label>
                  {renderFieldBadge('advanceAmount')}
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    name="advanceAmount"
                    min="0"
                    step="100"
                    value={formData.advanceAmount}
                    onChange={handleChange}
                    placeholder="15000"
                    className={`w-full text-sm rounded-xl border pl-7 p-2.5 transition outline-hidden ${
                      errors.advanceAmount
                        ? 'border-rose-400 focus:ring-rose-200'
                        : extractedFieldsList.includes('advanceAmount')
                        ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                        : 'border-slate-300 focus:border-slate-900 focus:ring-slate-100'
                    }`}
                  />
                </div>
                {errors.advanceAmount && (
                  <p className="text-xs text-rose-600 mt-1">{errors.advanceAmount}</p>
                )}
              </div>

              {/* Auto Remaining Amount */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Outstanding Balance (₹)
                  </label>
                  {renderFieldBadge('remainingAmount')}
                </div>
                <div className="p-2.5 bg-slate-100 rounded-xl border border-slate-200 text-sm font-bold text-slate-900">
                  {formatCurrency(remainingCalculated)}
                </div>
                <span className="text-[10px] text-slate-400 block mt-1">
                  Auto-calculated (Total - Advance)
                </span>
              </div>
            </div>

            {/* Payment Terms */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Payment Milestones & Terms *
                </label>
                {renderFieldBadge('paymentTerms')}
              </div>
              <input
                type="text"
                name="paymentTerms"
                value={formData.paymentTerms}
                onChange={handleChange}
                placeholder="e.g. ₹15,000 advance with order, balance ₹33,000 on delivery."
                className={`w-full text-sm rounded-xl border p-2.5 transition outline-hidden ${
                  errors.paymentTerms
                    ? 'border-rose-400 focus:ring-rose-200'
                    : extractedFieldsList.includes('paymentTerms')
                    ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                    : 'border-slate-300 focus:border-slate-900 focus:ring-slate-100'
                }`}
              />
              {errors.paymentTerms && (
                <p className="text-xs text-rose-600 mt-1">{errors.paymentTerms}</p>
              )}
            </div>
          </div>

          {/* SECTION 4: Timeline */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-500" />
              <span>4. Execution Timeline & Milestones</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Start Date *
                </label>
                <input
                  type="date"
                  name="startDate"
                  value={formData.startDate}
                  onChange={handleChange}
                  className={`w-full text-sm rounded-xl border p-2.5 transition outline-hidden ${
                    errors.startDate
                      ? 'border-rose-400'
                      : 'border-slate-300 focus:border-slate-900'
                  }`}
                />
                {errors.startDate && (
                  <p className="text-xs text-rose-600 mt-1">{errors.startDate}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Agreed Completion Date *
                  </label>
                  {renderFieldBadge('expectedCompletionDate')}
                </div>
                <input
                  type="date"
                  name="expectedCompletionDate"
                  value={formData.expectedCompletionDate}
                  onChange={handleChange}
                  className={`w-full text-sm rounded-xl border p-2.5 transition outline-hidden ${
                    errors.expectedCompletionDate
                      ? 'border-rose-400'
                      : extractedFieldsList.includes('expectedCompletionDate')
                      ? 'border-emerald-300 bg-emerald-50/20 focus:border-emerald-500'
                      : 'border-slate-300 focus:border-slate-900'
                  }`}
                />
                {errors.expectedCompletionDate && (
                  <p className="text-xs text-rose-600 mt-1">
                    {errors.expectedCompletionDate}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer actions: Generate Agreement */}
        <div className="p-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>
              By clicking Generate Agreement, this deal is recorded and locked under Indian business practice.
            </span>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-center">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-sm px-6 py-2.5 rounded-xl shadow-xs transition active:scale-[0.98] cursor-pointer"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Generating Agreement...</span>
                </>
              ) : (
                <>
                  <FilePlus className="w-4 h-4 text-emerald-400" />
                  <span>Generate Agreement</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Full Image Preview Modal */}
      {previewModalOpen && uploadedPreviewUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setPreviewModalOpen(false)}
        >
          <div
            className="bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-slate-700 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white">
              <span className="font-semibold text-sm truncate">
                {uploadedFile?.name || 'Handwritten Slip Photograph'}
              </span>
              <button
                onClick={() => setPreviewModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 text-sm"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center overflow-auto max-h-[75vh] bg-slate-950">
              <img
                src={uploadedPreviewUrl}
                alt="Full resolution slip"
                className="max-w-full max-h-[70vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CreateAgreementForm;
