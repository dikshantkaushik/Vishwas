/**
 * Heuristic natural language parser for Indian MSME business transactions.
 * Extracts merchant, customer, amounts, advance, dates, and work description
 * from casual text, transcribed speech, or note text.
 * Strictly avoids inventing missing data or inserting dummy fallbacks.
 */

const MONTH_NAMES = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function parseDateFromText(text) {
  if (!text) return '';

  // Pattern 1: "20 December 2026", "20th Dec", "by 20 December"
  const textDatePattern =
    /\b(?:by|before|on|delivery(?:\s*by)?|completion(?:\s*by)?|target(?:\s*date)?|due(?:\s*date)?)\s*[:=-]?\s*([0-9]{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)(?:\s+([0-9]{4}))?/i;
  const match1 = text.match(textDatePattern);
  if (match1) {
    const day = parseInt(match1[1], 10);
    const monthStr = match1[2].toLowerCase();
    const month = MONTH_NAMES[monthStr];
    if (month !== undefined && day >= 1 && day <= 31) {
      const year = match1[3] ? parseInt(match1[3], 10) : new Date().getFullYear();
      if (day >= 1 && day <= 31) {
        return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }
  }

  // Pattern 2: standalone "20 December 2026" or "20th December"
  const standaloneTextPattern =
    /\b([0-9]{1,2})(?:st|nd|rd|th)?\s+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s+([0-9]{4}))?\b/i;
  const match2 = text.match(standaloneTextPattern);
  if (match2) {
    const day = parseInt(match2[1], 10);
    const monthStr = match2[2].toLowerCase();
    const month = MONTH_NAMES[monthStr];
    if (month !== undefined && day >= 1 && day <= 31) {
      const year = match2[3] ? parseInt(match2[3], 10) : new Date().getFullYear();
      if (day >= 1 && day <= 31) {
        return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
    }
  }

  // Pattern 3: YYYY-MM-DD or DD/MM/YYYY
  const numericPattern = /\b([0-9]{4})[-/]([0-9]{1,2})[-/]([0-9]{1,2})\b/;
  const match3 = text.match(numericPattern);
  if (match3) {
    const d = new Date(`${match3[1]}-${match3[2].padStart(2, '0')}-${match3[3].padStart(2, '0')}`);
    if (!isNaN(d.getTime())) {
      return d.toISOString().split('T')[0];
    }
  }

  const ddmmyyyyPattern = /\b([0-9]{1,2})[-/]([0-9]{1,2})[-/]([0-9]{4})\b/;
  const match4 = text.match(ddmmyyyyPattern);
  if (match4) {
    const d = new Date(`${match4[3]}-${match4[2].padStart(2, '0')}-${match4[1].padStart(2, '0')}`);
    if (!isNaN(d.getTime())) {
      return d.toISOString().split('T')[0];
    }
  }

  return '';
}

function toTitleCase(str) {
  if (!str) return '';
  return str
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function parseNaturalLanguageAgreement(text) {
  if (!text || typeof text !== 'string') return null;

  const raw = text.trim();
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  // Default clean structure: empty fields for missing values (never invented fallback names)
  const result = {
    merchantName: '',
    merchantContact: '',
    customerName: '',
    customerContact: '',
    transactionTitle: '',
    workDescription: raw,
    totalAmount: '',
    advanceAmount: '',
    paymentTerms: '',
    startDate: todayStr,
    expectedCompletionDate: '',
    status: 'Pending',
  };

  // 1. Phone number extraction
  const phoneRegex = /(?:(?:\+91|91|0)?[ -]?)?([6-9]\d{9})\b/g;
  const detectedPhones = [];
  let phoneMatch;
  while ((phoneMatch = phoneRegex.exec(raw)) !== null) {
    if (!detectedPhones.includes(phoneMatch[1])) {
      detectedPhones.push(phoneMatch[1]);
    }
  }
  if (detectedPhones.length > 0) {
    result.customerContact = `+91 ${detectedPhones[0]}`;
  }
  if (detectedPhones.length > 1) {
    result.merchantContact = `+91 ${detectedPhones[1]}`;
  }

  // 2. Extract Total Amount
  const totalMatches = [
    /(?:total\s*(?:amount|cost|val|value)?|agreed\s*(?:amount|cost)?|worth|for)\s*(?:of|is|:)?\s*(?:rs\.?|inr|₹)?\s*([0-9]{1,3}(?:,[0-9]{2,3})*|[0-9]+)/i,
    /(?:rs\.?|inr|₹)\s*([0-9]{1,3}(?:,[0-9]{2,3})*|[0-9]+)\s*(?:total|only)?\b/i,
  ];

  let extractedTotal = null;
  for (const regex of totalMatches) {
    const match = raw.match(regex);
    if (match && match[1]) {
      const num = parseInt(match[1].replace(/,/g, ''), 10);
      if (!isNaN(num) && num > 0) {
        extractedTotal = num;
        break;
      }
    }
  }

  // 3. Extract Advance Amount
  const advanceMatches = [
    /(?:advance\s*(?:paid|received|amount|deposit|token)?|deposit|upfront|token\s*(?:money|amount)?|booking\s*(?:amount)?)\s*(?:of|is|:)?\s*(?:rs\.?|inr|₹)?\s*([0-9]{1,3}(?:,[0-9]{2,3})*|[0-9]+)/i,
    /(?:rs\.?|inr|₹)\s*([0-9]{1,3}(?:,[0-9]{2,3})*|[0-9]+)\s*(?:advance|deposit|paid as advance|as advance)/i,
    /(?:paid|given|has paid)\s+(?:rs\.?|inr|₹)?\s*([0-9]{1,3}(?:,[0-9]{2,3})*|[0-9]+)\s*(?:as\s+)?advance/i,
  ];

  let extractedAdvance = null;
  for (const regex of advanceMatches) {
    const match = raw.match(regex);
    if (match && match[1]) {
      const num = parseInt(match[1].replace(/,/g, ''), 10);
      if (!isNaN(num) && num >= 0) {
        extractedAdvance = num;
        break;
      }
    }
  }

  if (extractedTotal !== null) {
    result.totalAmount = extractedTotal;
    if (extractedAdvance !== null) {
      result.advanceAmount = extractedAdvance;
      const remaining = Math.max(0, extractedTotal - extractedAdvance);
      result.paymentTerms = `₹${extractedAdvance.toLocaleString('en-IN')} advance paid upon agreement, remaining balance of ₹${remaining.toLocaleString('en-IN')} payable upon completion and handover.`;
    } else {
      result.advanceAmount = '';
      result.paymentTerms = `Full agreed amount of ₹${extractedTotal.toLocaleString('en-IN')} payable upon completion and handover.`;
    }
  } else if (extractedAdvance !== null) {
    result.advanceAmount = extractedAdvance;
  }

  // 4. Extract Customer Name
  const blacklist = [
    'total', 'advance', 'rs', 'inr', 'rupees', 'amount', 'balance',
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december',
    'payment', 'remaining', 'installation', 'delivery', 'completion'
  ];

  const customerMatches = [
    /(?:customer|client|buyer|billed to|sold to)\s*[:=-]?\s*([A-Za-z\s.'’]+?)(?=(?:\s*\(|\s*\d{10}|\s*ph|\s*,|\s*\.|\s*\n|$))/i,
    /(?:for|with)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})(?=\s+(?:for|at|worth|on|by|who|with|\.|\,|$))/i,
  ];

  for (const regex of customerMatches) {
    const match = raw.match(regex);
    if (match && match[1]) {
      const candidate = match[1].replace(/^(mr|mrs|ms|shri|sri)\.?\s+/i, '').trim();
      const firstWord = candidate.split(/\s+/)[0].toLowerCase();
      if (candidate.length >= 2 && !blacklist.includes(firstWord)) {
        result.customerName = candidate;
        break;
      }
    }
  }

  // 5. Extract Merchant Name
  const merchantMatches = [
    /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}(?:\s+(?:Woodworks|Interiors|Electricals|Tailors|Boutique|Fabricators|Fabrication|Caterers|Services|Enterprises|Studio|Works|Contractors|Solutions|Printers|Store|Motors))?)\s+(?:will|agreed|shall|to|has|is)/i,
    /(?:merchant|vendor|shop|contractor|by)\s*[:=-]?\s*([A-Za-z\s.'’]+?)(?=(?:\s*\(|\s*\d{10}|\s*ph|\s*,|\s*\.|\s*\n|$))/i,
  ];

  for (const regex of merchantMatches) {
    const match = raw.match(regex);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (candidate.length >= 3 && !blacklist.includes(candidate.toLowerCase())) {
        result.merchantName = candidate;
        break;
      }
    }
  }

  // 6. Extract Expected Completion Date
  result.expectedCompletionDate = parseDateFromText(raw);

  // 7. Extract Work Scope / Transaction Title
  const actionScopeMatch = raw.match(
    /(?:build|make|fabricate|install|provide|supply|deliver|sew|stitch|design|construct)\s+([^,.;]+?)(?=\s+(?:for\s+[A-Z]|at|by|with\s+[A-Z]|worth|costing|rs\.?|inr|₹|\.|\,|$))/i
  );

  if (actionScopeMatch && actionScopeMatch[1] && actionScopeMatch[1].trim().length >= 4) {
    result.transactionTitle = toTitleCase(actionScopeMatch[1].trim());
  } else {
    // Fallback: take first descriptive clause up to 60 chars without financial clauses
    const firstClause = raw.split(/[.,;\n]/)[0].replace(/\b(?:rs\.?|inr|₹|\d+)\b.*$/i, '').trim();
    if (firstClause.length >= 4) {
      result.transactionTitle = firstClause.slice(0, 60).trim();
    }
  }

  return result;
}

export default {
  parseNaturalLanguageAgreement,
};
