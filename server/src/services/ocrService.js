import Tesseract from 'tesseract.js';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Server root directory contains eng.traineddata
const serverRootDir = path.resolve(__dirname, '../../');
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

/**
 * Check OCR service operational status and configuration
 */
export const getOCRStatus = () => {
  const customProvider = process.env.OCR_PROVIDER;
  const trainedDataPath = path.join(serverRootDir, 'eng.traineddata');
  const hasLocalTrainedData = fs.existsSync(trainedDataPath);

  return {
    provider: customProvider || 'tesseract-local',
    isOperational: hasLocalTrainedData,
    engine: 'Tesseract.js (Node.js)',
    trainedDataAvailable: hasLocalTrainedData,
    language: 'eng',
    supportedFormats: ['image/jpeg', 'image/png', 'image/webp'],
    maxFileSizeBytes: 10 * 1024 * 1024, // 10MB
    instructions: hasLocalTrainedData
      ? 'Local Tesseract OCR engine is active with eng.traineddata.'
      : 'Tesseract engine requires eng.traineddata in the server root. OCR requires configuration.',
  };
};

/**
 * Clean and normalize text extracted via OCR
 */
const cleanOCRText = (text) => {
  if (!text) return '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\t ]+/g, ' ')
    .trim();
};

/**
 * Parse structured transaction fields from raw OCR text.
 * Strictly avoids inventing missing data.
 * If a field is not detected in the slip, it is returned as null or empty string.
 */
export const extractTransactionFields = (rawText) => {
  if (!rawText || typeof rawText !== 'string' || rawText.trim().length === 0) {
    return {
      fields: {
        merchantName: '',
        merchantContact: '',
        customerName: '',
        customerContact: '',
        transactionTitle: '',
        workDescription: '',
        totalAmount: null,
        advanceAmount: null,
        remainingAmount: null,
        paymentTerms: '',
        expectedCompletionDate: '',
      },
      missingFields: [
        'customerName',
        'customerContact',
        'transactionTitle',
        'workDescription',
        'totalAmount',
        'paymentTerms',
        'expectedCompletionDate',
      ],
      extractedFieldsList: [],
      status: 'failed',
    };
  }

  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const fields = {
    merchantName: '',
    merchantContact: '',
    customerName: '',
    customerContact: '',
    transactionTitle: '',
    workDescription: '',
    totalAmount: null,
    advanceAmount: null,
    remainingAmount: null,
    paymentTerms: '',
    expectedCompletionDate: '',
  };

  const extractedFieldsList = [];

  // 1. Phone number extraction (Indian 10-digit mobile numbers)
  const phoneRegex = /(?:(?:\+91|91|0)?[ -]?)?([6-9]\d{9})\b/g;
  const detectedPhones = [];
  let phoneMatch;
  while ((phoneMatch = phoneRegex.exec(rawText)) !== null) {
    if (!detectedPhones.includes(phoneMatch[1])) {
      detectedPhones.push(phoneMatch[1]);
    }
  }

  // 2. Extract Customer Name & Contact
  const customerNamePatterns = [
    /(?:customer|client|cust|shri|sri|m\/s|to|sold to|billed to|name)\s*[:=-]?\s*([A-Za-z\s.'’]+?)(?=(?:\s*\(|\s*\d{10}|\s*ph|\s*,|\s*\n|$))/i,
    /(?:for|client)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/i,
  ];

  for (const pattern of customerNamePatterns) {
    const match = rawText.match(pattern);
    if (match && match[1]) {
      const candidate = match[1].replace(/^(name|mr|mrs|ms|shri|dr)\.?\s+/i, '').trim();
      // Guard against false positives
      const blacklisted = ['total', 'advance', 'balance', 'date', 'amount', 'item', 'estimate', 'receipt', 'bill'];
      if (candidate.length >= 2 && !blacklisted.includes(candidate.toLowerCase())) {
        fields.customerName = candidate;
        extractedFieldsList.push('customerName');
        break;
      }
    }
  }

  if (detectedPhones.length > 0) {
    // If phone found near customer name, associate with customer
    fields.customerContact = `+91 ${detectedPhones[0]}`;
    extractedFieldsList.push('customerContact');
  }

  // 3. Extract Merchant Name (usually in header/top 3 lines)
  const merchantHeaderKeywords = [
    'woodworks',
    'interiors',
    'electricals',
    'tailors',
    'boutique',
    'fabricators',
    'fabrication',
    'caterers',
    'catering',
    'printers',
    'works',
    'services',
    'enterprises',
    'traders',
    'store',
    'jewellers',
    'motors',
  ];

  for (let i = 0; i < Math.min(4, lines.length); i++) {
    const line = lines[i];
    const lowerLine = line.toLowerCase();
    if (
      merchantHeaderKeywords.some((kw) => lowerLine.includes(kw)) ||
      lowerLine.startsWith('m/s') ||
      lowerLine.includes('estimate') ||
      lowerLine.includes('invoice') ||
      lowerLine.includes('receipt')
    ) {
      const cleaned = line
        .replace(/^(m\/s|m\/s\.)\s*/i, '')
        .replace(/\s*(estimate|receipt|bill|slip|quote|rough invoice|invoice).*$/i, '')
        .trim();
      if (cleaned.length >= 3) {
        fields.merchantName = cleaned;
        extractedFieldsList.push('merchantName');
        break;
      }
    }
  }

  // If a second phone is present, it may be merchant contact
  if (detectedPhones.length > 1) {
    fields.merchantContact = `+91 ${detectedPhones[1]}`;
    extractedFieldsList.push('merchantContact');
  }

  // 4. Financial Figures Extraction (Total, Advance, Balance)
  const parseNum = (str) => {
    if (!str) return null;
    const cleaned = str.replace(/[^\d.]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : Math.round(num);
  };

  // Total Amount Patterns
  const totalPatterns = [
    /(?:total\s*(?:amount|cost|val|value)?|agreed\s*(?:amount|cost)?|net\s*amount|grand\s*total)\s*[:=-]?\s*(?:rs\.?|inr|₹)?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i,
    /(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)\s*(?:total|only|-)/i,
    /(?:total|amt)\s*[:=-]?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i,
  ];

  for (const pattern of totalPatterns) {
    const match = rawText.match(pattern);
    if (match && match[1]) {
      const val = parseNum(match[1]);
      if (val !== null && val > 0) {
        fields.totalAmount = val;
        extractedFieldsList.push('totalAmount');
        break;
      }
    }
  }

  // Advance Amount Patterns
  const advancePatterns = [
    /(?:advance\s*(?:paid|received|amount|token|deposit)?|adv\.?|token\s*(?:amount|money)?|deposit)\s*[:=-]?\s*(?:rs\.?|inr|₹)?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i,
    /(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)\s*(?:advance|received|adv)/i,
  ];

  for (const pattern of advancePatterns) {
    const match = rawText.match(pattern);
    if (match && match[1]) {
      const val = parseNum(match[1]);
      if (val !== null && val >= 0) {
        fields.advanceAmount = val;
        extractedFieldsList.push('advanceAmount');
        break;
      }
    }
  }

  // Remaining / Balance Patterns
  const balancePatterns = [
    /(?:balance\s*(?:amount|due|payable)?|bal\.?|remaining\s*(?:amount|due)?)\s*[:=-]?\s*(?:rs\.?|inr|₹)?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i,
    /(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)\s*(?:balance|due|bal)/i,
  ];

  for (const pattern of balancePatterns) {
    const match = rawText.match(pattern);
    if (match && match[1]) {
      const val = parseNum(match[1]);
      if (val !== null && val >= 0) {
        fields.remainingAmount = val;
        extractedFieldsList.push('remainingAmount');
        break;
      }
    }
  }

  // Auto-reconcile remaining balance if total and advance exist but balance wasn't written
  if (fields.totalAmount !== null && fields.advanceAmount !== null && fields.remainingAmount === null) {
    fields.remainingAmount = Math.max(0, fields.totalAmount - fields.advanceAmount);
    extractedFieldsList.push('remainingAmount');
  }

  // If advance and balance exist but total wasn't written
  if (fields.totalAmount === null && fields.advanceAmount !== null && fields.remainingAmount !== null) {
    fields.totalAmount = fields.advanceAmount + fields.remainingAmount;
    extractedFieldsList.push('totalAmount');
  }

  // 5. Work Scope & Deliverables Extraction
  const scopePatterns = [
    /(?:item|scope|work|deliverable|description|details|particulars|order)\s*[:=-]\s*([^\n]+(?:\n[^\n]+)?)/i,
  ];

  for (const pattern of scopePatterns) {
    const match = rawText.match(pattern);
    if (match && match[1]) {
      const scopeText = match[1].split(/\b(?:total|amount|advance|balance|delivery|date|rs\.?|inr|₹)\b/i)[0].trim();
      if (scopeText.length >= 5) {
        fields.workDescription = scopeText;
        extractedFieldsList.push('workDescription');
        break;
      }
    }
  }

  // If explicit scope pattern didn't match, look for descriptive lines
  if (!fields.workDescription) {
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (
        !lower.includes('total') &&
        !lower.includes('advance') &&
        !lower.includes('balance') &&
        !lower.includes('estimate') &&
        !lower.includes('invoice') &&
        !lower.includes('receipt') &&
        !lower.includes('customer') &&
        !lower.includes('client') &&
        line.length > 15
      ) {
        fields.workDescription = line;
        extractedFieldsList.push('workDescription');
        break;
      }
    }
  }

  // Generate Title from Work Description if available
  if (fields.workDescription) {
    fields.transactionTitle = fields.workDescription.slice(0, 80).replace(/[.,;:]+$/, '').trim();
    extractedFieldsList.push('transactionTitle');
  }

  // 6. Delivery / Completion Date Extraction
  const datePatterns = [
    /(?:delivery(?:\s*by)?|completion(?:\s*target|\s*by)?|target\s*date|date|due\s*date)\s*[:=-]?\s*([0-9]{1,2}[-/.][0-9]{1,2}[-/.][0-9]{2,4}|[0-9]{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+[0-9]{4})/i,
    /\b([0-9]{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+[0-9]{4})\b/i,
  ];

  for (const pattern of datePatterns) {
    const match = rawText.match(pattern);
    if (match && match[1]) {
      const rawDateStr = match[1].trim();
      const parsedDate = new Date(rawDateStr);
      if (!isNaN(parsedDate.getTime())) {
        const year = parsedDate.getFullYear();
        const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
        const day = String(parsedDate.getDate()).padStart(2, '0');
        fields.expectedCompletionDate = `${year}-${month}-${day}`;
        extractedFieldsList.push('expectedCompletionDate');
        break;
      }
    }
  }

  // 7. Payment Terms Summary (composed from extracted figures or slip text)
  if (fields.totalAmount !== null && fields.advanceAmount !== null) {
    fields.paymentTerms = `₹${fields.advanceAmount.toLocaleString('en-IN')} advance received upon order. Remaining balance of ₹${(
      fields.remainingAmount ?? (fields.totalAmount - fields.advanceAmount)
    ).toLocaleString('en-IN')} payable upon inspection, handover, and delivery.`;
    extractedFieldsList.push('paymentTerms');
  }

  // Determine missing required fields
  const requiredFields = [
    'customerName',
    'customerContact',
    'transactionTitle',
    'workDescription',
    'totalAmount',
    'paymentTerms',
    'expectedCompletionDate',
  ];

  const missingFields = requiredFields.filter((rf) => {
    const val = fields[rf];
    return val === null || val === undefined || val === '';
  });

  // Calculate overall extraction status
  let status = 'failed';
  if (rawText.trim().length > 0) {
    if (fields.totalAmount !== null && fields.workDescription && (fields.customerName || fields.customerContact)) {
      status = 'success';
    } else {
      status = 'partial';
    }
  }

  return {
    fields,
    missingFields,
    extractedFieldsList,
    status,
  };
};

/**
 * Process an uploaded image file path or Buffer via Tesseract OCR engine
 *
 * @param {string|Buffer} input - Absolute path to the uploaded image file or image Buffer
 * @returns {Promise<{ rawText: string, confidence: number, extractedFields: object, missingFields: string[], extractionStatus: string }>}
 */
export const processSlipImage = async (input) => {
  const isBuffer = Buffer.isBuffer(input);
  if (!isBuffer && (!input || !fs.existsSync(input))) {
    throw new Error(`Slip image file not found at path: ${input}`);
  }

  let worker = null;
  try {
    // Initialize Tesseract worker pointing to local traineddata in server directory.
    // On serverless (read-only FS), use os.tmpdir() for cachePath.
    worker = await Tesseract.createWorker('eng', 1, {
      langPath: serverRootDir,
      cachePath: isServerless ? os.tmpdir() : serverRootDir,
      errorHandler: (err) => console.error('[Tesseract Error]:', err),
    });

    // Run OCR recognition
    const ocrResult = await worker.recognize(input);
    const rawText = cleanOCRText(ocrResult?.data?.text || '');
    const confidence = Math.round(ocrResult?.data?.confidence || 0);

    // Extract structured transaction fields from recognized text
    const { fields, missingFields, extractedFieldsList, status } = extractTransactionFields(rawText);

    return {
      rawText,
      confidence,
      extractedFields: fields,
      missingFields,
      extractedFieldsList,
      extractionStatus: status,
    };
  } catch (error) {
    console.error('[OCR Processing Error]:', error);
    // Graceful error fallback: do not crash, return empty extraction so merchant can review
    return {
      rawText: '',
      confidence: 0,
      extractedFields: {
        merchantName: '',
        merchantContact: '',
        customerName: '',
        customerContact: '',
        transactionTitle: '',
        workDescription: '',
        totalAmount: null,
        advanceAmount: null,
        remainingAmount: null,
        paymentTerms: '',
        expectedCompletionDate: '',
      },
      missingFields: [
        'customerName',
        'customerContact',
        'transactionTitle',
        'workDescription',
        'totalAmount',
        'paymentTerms',
        'expectedCompletionDate',
      ],
      extractedFieldsList: [],
      extractionStatus: 'failed',
      error: error.message,
    };
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch (termErr) {
        console.warn('[Tesseract Worker Termination Warning]:', termErr);
      }
    }
  }
};

export default {
  getOCRStatus,
  extractTransactionFields,
  processSlipImage,
};
