import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config();
dotenv.config({ path: path.join(__dirname, '.env') });

// Enable test mode for controlled token testing
process.env.NODE_ENV = 'test';

async function runSemesterEndFunctionalVerification() {
  console.log('================================================================');
  console.log('🛡️  VISHWAS — Semester-End Functional Verification Suite (Tests A to H)');
  console.log('================================================================\n');

  const { default: express } = await import('express');
  const { default: cors } = await import('cors');
  const { default: cookieParser } = await import('cookie-parser');
  const { connectDB, isDBConnected } = await import('./src/config/db.js');
  const { default: User } = await import('./src/models/User.js');
  const { default: Agreement } = await import('./src/models/Agreement.js');
  const { default: authRoutes } = await import('./src/routes/authRoutes.js');
  const { default: agreementRoutes } = await import('./src/routes/agreementRoutes.js');
  const { parseNaturalLanguageAgreement } = await import('../client/src/utils/nlpParser.js');

  const app = express();
  app.use(cors({ origin: true, credentials: true }));
  app.use(cookieParser());
  app.use(express.json());

  app.use('/api/auth', authRoutes);
  app.use('/api/agreements', agreementRoutes);

  // 1. Database Connection Check
  console.log('[Setup] Connecting to MongoDB Atlas...');
  await connectDB();
  console.log(`[Setup] DB connected: ${isDBConnected()}\n`);

  if (!isDBConnected()) {
    console.error('❌ Cannot run verification: MongoDB is not connected.');
    process.exit(1);
  }

  const TEST_PORT = 5058;
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAILED: ${message}`);
      failed++;
    }
  }

  const testIdsToClean = {
    users: [],
    agreements: [],
  };

  try {
    // =========================================================================
    // TEST A — AUTHENTICATION & MERCHANT PROFILE SETUP
    // =========================================================================
    console.log('----------------------------------------------------------------');
    console.log('TEST A — Merchant Authentication & Profile Setup');
    console.log('----------------------------------------------------------------');

    const m1GoogleSub = `sub_m1_${Date.now()}`;
    const m1Email = `merchant.verma.${Date.now()}@example.com`;
    const m1TokenStr = `test_google_token:${Buffer.from(
      JSON.stringify({
        sub: m1GoogleSub,
        email: m1Email,
        name: 'Ramesh Verma',
        givenName: 'Ramesh',
        familyName: 'Verma',
        picture: 'https://example.com/avatar1.jpg',
      })
    ).toString('base64')}`;

    const loginRes = await fetch(`${BASE_URL}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: m1TokenStr }),
    });

    const loginData = await loginRes.json();
    assert(loginRes.status === 200, 'Merchant 1 signs in via Google OAuth successfully');
    assert(loginData.isNewUser === true, 'Flagged as new user');
    assert(loginData.user.role === 'merchant', 'Role assigned as merchant');

    const m1Jwt = loginData.token;
    const m1Headers = {
      Authorization: `Bearer ${m1Jwt}`,
      'Content-Type': 'application/json',
    };
    testIdsToClean.users.push(loginData.user.id);

    // Complete Merchant 1 Profile
    const profileRes = await fetch(`${BASE_URL}/api/auth/profile`, {
      method: 'PUT',
      headers: m1Headers,
      body: JSON.stringify({
        name: 'Ramesh Verma',
        businessName: 'Verma Wood & Metal Works',
        businessCategory: 'Carpentry & Fabrication',
        businessLocation: 'Jaipur, Rajasthan',
        phone: '+91 98290 12345',
      }),
    });
    const profileData = await profileRes.json();
    assert(profileRes.status === 200, 'Profile update returns 200 OK');
    assert(profileData.isProfileComplete === true, 'Merchant profile marked complete');
    assert(profileData.user.businessName === 'Verma Wood & Metal Works', 'Business name persisted');

    // Verify GET /api/auth/me
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, { headers: m1Headers });
    const meData = await meRes.json();
    assert(meRes.status === 200, 'GET /api/auth/me loads merchant profile');
    assert(meData.user.email === m1Email, 'User profile email verified');

    // =========================================================================
    // TEST G — EMPTY STATE VERIFICATION
    // =========================================================================
    console.log('\n----------------------------------------------------------------');
    console.log('TEST G — Empty Database State Verification');
    console.log('----------------------------------------------------------------');

    const emptyAgreementsRes = await fetch(`${BASE_URL}/api/agreements`, { headers: m1Headers });
    const emptyAgreementsData = await emptyAgreementsRes.json();
    assert(emptyAgreementsRes.status === 200, 'GET /api/agreements returns 200 OK');
    assert(emptyAgreementsData.count === 0, 'New merchant has exactly 0 agreements in list');
    assert(Array.isArray(emptyAgreementsData.data) && emptyAgreementsData.data.length === 0, 'No sample/dummy records exposed');

    const emptyStatsRes = await fetch(`${BASE_URL}/api/agreements/stats/summary`, { headers: m1Headers });
    const emptyStatsData = await emptyStatsRes.json();
    assert(emptyStatsRes.status === 200, 'GET /api/agreements/stats/summary returns 200 OK');
    assert(emptyStatsData.data.total === 0, 'Total agreements stat is 0');
    assert(emptyStatsData.data.totalAgreedValue === 0, 'Total agreed value is ₹0');
    assert(emptyStatsData.data.totalAdvanceReceived === 0, 'Total advance received is ₹0');
    assert(emptyStatsData.data.totalPendingBalance === 0, 'Total pending balance is ₹0');

    // =========================================================================
    // TEST B & C — AGREEMENT CREATION, VALIDATION & PERSISTENCE
    // =========================================================================
    console.log('\n----------------------------------------------------------------');
    console.log('TEST B & C — Agreement Creation, Validation & Persistence in Atlas');
    console.log('----------------------------------------------------------------');

    // Sub-test: validation rejects negative and invalid figures
    const badReq1 = await fetch(`${BASE_URL}/api/agreements`, {
      method: 'POST',
      headers: m1Headers,
      body: JSON.stringify({
        customerName: 'Amit',
        customerContact: '9811122334',
        transactionTitle: 'Invalid',
        workDescription: 'Desc',
        totalAmount: -1000,
        advanceAmount: 0,
        paymentTerms: 'Terms',
        startDate: '2026-11-27',
        expectedCompletionDate: '2026-12-05',
      }),
    });
    assert(badReq1.status === 400, 'Negative totalAmount rejected with 400 Bad Request');

    const badReq2 = await fetch(`${BASE_URL}/api/agreements`, {
      method: 'POST',
      headers: m1Headers,
      body: JSON.stringify({
        customerName: 'Amit',
        customerContact: '9811122334',
        transactionTitle: 'Invalid',
        workDescription: 'Desc',
        totalAmount: 10000,
        advanceAmount: 15000, // advance > total
        paymentTerms: 'Terms',
        startDate: '2026-11-27',
        expectedCompletionDate: '2026-12-05',
      }),
    });
    assert(badReq2.status === 400, 'Advance exceeding total amount rejected with 400 Bad Request');

    const badReq3 = await fetch(`${BASE_URL}/api/agreements`, {
      method: 'POST',
      headers: m1Headers,
      body: JSON.stringify({
        customerName: 'Amit',
        customerContact: '9811122334',
        transactionTitle: 'Invalid',
        workDescription: 'Desc',
        totalAmount: 10000,
        advanceAmount: 2000,
        paymentTerms: 'Terms',
        startDate: '2026-12-10',
        expectedCompletionDate: '2026-11-27', // completion < start
      }),
    });
    assert(badReq3.status === 400, 'Completion date preceding start date rejected with 400 Bad Request');

    // Create Genuine Agreement 1
    const createRes = await fetch(`${BASE_URL}/api/agreements`, {
      method: 'POST',
      headers: m1Headers,
      body: JSON.stringify({
        customerName: 'Vikram Roy',
        customerContact: '+91 98440 55667',
        transactionTitle: 'Custom Teakwood Dining Table and Chairs',
        workDescription: 'Handcrafted 6-seater dining table with natural walnut melamine finish',
        totalAmount: 26000,
        advanceAmount: 8000,
        paymentTerms: '₹8,000 advance paid upon agreement, balance ₹18,000 payable upon delivery and inspection',
        startDate: '2026-11-27',
        expectedCompletionDate: '2026-12-20',
      }),
    });

    const createData = await createRes.json();
    assert(createRes.status === 201, 'Valid agreement created with 201 Created');
    assert(createData.data.agreementId.startsWith('AGR-'), `Agreement ID generated: ${createData.data.agreementId}`);
    assert(createData.data.totalAmount === 26000, 'Total amount persisted: 26000');
    assert(createData.data.advanceAmount === 8000, 'Advance amount persisted: 8000');
    assert(createData.data.remainingAmount === 18000, 'Remaining balance auto-calculated: 18000');
    assert(createData.data.merchantName === 'Verma Wood & Metal Works', 'Merchant name auto-populated from profile');
    assert(createData.data.merchantContact === '+91 98290 12345', 'Merchant contact auto-populated from profile');
    assert(Boolean(createData.data.invitationToken), 'Secure invitation token generated');

    const agreement1Id = createData.data._id;
    const agreement1CustomId = createData.data.agreementId;
    const invitationToken1 = createData.data.invitationToken;
    testIdsToClean.agreements.push(agreement1Id);

    // Direct MongoDB check to verify persistence in Atlas
    const dbRecord = await Agreement.findById(agreement1Id);
    assert(dbRecord !== null, 'Agreement confirmed persisted in MongoDB Atlas');
    assert(dbRecord.userId.toString() === loginData.user.id, 'Agreement record strictly associated with merchant MongoDB userId');

    // =========================================================================
    // TEST D — DASHBOARD STATISTICS SYNCHRONIZATION
    // =========================================================================
    console.log('\n----------------------------------------------------------------');
    console.log('TEST D — Dashboard Statistics Real-Time Synchronization');
    console.log('----------------------------------------------------------------');

    const statsRes1 = await fetch(`${BASE_URL}/api/agreements/stats/summary`, { headers: m1Headers });
    const statsData1 = await statsRes1.json();
    assert(statsData1.data.total === 1, 'Total agreements count updated to 1');
    assert(statsData1.data.pending === 1, 'Pending agreements count updated to 1');
    assert(statsData1.data.totalAgreedValue === 26000, 'Total pipeline value is ₹26,000');
    assert(statsData1.data.totalAdvanceReceived === 8000, 'Total advance received is ₹8,000');
    assert(statsData1.data.totalPendingBalance === 18000, 'Total outstanding balance is ₹18,000');

    // =========================================================================
    // TEST E — AGREEMENT DETAILS & STATUS LIFECYCLE UPDATES
    // =========================================================================
    console.log('\n----------------------------------------------------------------');
    console.log('TEST E — Individual Agreement Details & Status Transitions');
    console.log('----------------------------------------------------------------');

    const getDetailRes = await fetch(`${BASE_URL}/api/agreements/${agreement1CustomId}`, { headers: m1Headers });
    const getDetailData = await getDetailRes.json();
    assert(getDetailRes.status === 200, 'GET agreement by custom ID returns 200 OK');
    assert(getDetailData.data.transactionTitle === 'Custom Teakwood Dining Table and Chairs', 'Title verified');
    assert(getDetailData.data.customerName === 'Vikram Roy', 'Customer verified');

    // Update status to Confirmed
    const updateRes1 = await fetch(`${BASE_URL}/api/agreements/${agreement1Id}`, {
      method: 'PUT',
      headers: m1Headers,
      body: JSON.stringify({ status: 'Confirmed' }),
    });
    const updateData1 = await updateRes1.json();
    assert(updateRes1.status === 200, 'Status updated to "Confirmed"');
    assert(updateData1.data.status === 'Confirmed', 'Returned record has status Confirmed');

    // Verify stats updated in DB
    const statsRes2 = await fetch(`${BASE_URL}/api/agreements/stats/summary`, { headers: m1Headers });
    const statsData2 = await statsRes2.json();
    assert(statsData2.data.confirmed === 1, 'Dashboard stats confirmed count is now 1');
    assert(statsData2.data.pending === 0, 'Dashboard stats pending count is now 0');

    // Update status to Completed
    const updateRes2 = await fetch(`${BASE_URL}/api/agreements/${agreement1Id}`, {
      method: 'PUT',
      headers: m1Headers,
      body: JSON.stringify({ status: 'Completed' }),
    });
    const updateData2 = await updateRes2.json();
    assert(updateRes2.status === 200, 'Status updated to "Completed"');
    assert(updateData2.data.status === 'Completed', 'Returned record has status Completed');

    const statsRes3 = await fetch(`${BASE_URL}/api/agreements/stats/summary`, { headers: m1Headers });
    const statsData3 = await statsRes3.json();
    assert(statsData3.data.completed === 1, 'Dashboard stats completed count is now 1');

    // =========================================================================
    // TEST F — MERCHANT OWNERSHIP & STRICT MULTI-TENANT ISOLATION
    // =========================================================================
    console.log('\n----------------------------------------------------------------');
    console.log('TEST F — Multi-Tenant Merchant Ownership & Cross-Merchant Isolation');
    console.log('----------------------------------------------------------------');

    // Create Merchant 2
    const m2GoogleSub = `sub_m2_${Date.now()}`;
    const m2Email = `merchant.sharma.${Date.now()}@example.com`;
    const m2TokenStr = `test_google_token:${Buffer.from(
      JSON.stringify({
        sub: m2GoogleSub,
        email: m2Email,
        name: 'Sunil Sharma',
        givenName: 'Sunil',
        familyName: 'Sharma',
      })
    ).toString('base64')}`;

    const m2LoginRes = await fetch(`${BASE_URL}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: m2TokenStr }),
    });
    const m2LoginData = await m2LoginRes.json();
    const m2Jwt = m2LoginData.token;
    const m2Headers = {
      Authorization: `Bearer ${m2Jwt}`,
      'Content-Type': 'application/json',
    };
    testIdsToClean.users.push(m2LoginData.user.id);

    // Merchant 2 queries list
    const m2ListRes = await fetch(`${BASE_URL}/api/agreements`, { headers: m2Headers });
    const m2ListData = await m2ListRes.json();
    assert(m2ListData.count === 0, "Merchant 2 cannot see Merchant 1's agreements in listing (count: 0)");

    // Merchant 2 queries dashboard stats
    const m2StatsRes = await fetch(`${BASE_URL}/api/agreements/stats/summary`, { headers: m2Headers });
    const m2StatsData = await m2StatsRes.json();
    assert(m2StatsData.data.total === 0, "Merchant 2 dashboard total count is strictly 0");
    assert(m2StatsData.data.totalAgreedValue === 0, "Merchant 2 dashboard financial pipeline is strictly 0");

    // Merchant 2 attempts to read Merchant 1's private agreement by ID
    const m2ReadRes = await fetch(`${BASE_URL}/api/agreements/${agreement1Id}`, { headers: m2Headers });
    assert(m2ReadRes.status === 403, `Merchant 2 blocked from reading Merchant 1's agreement with 403 (got ${m2ReadRes.status})`);

    // Merchant 2 attempts to modify Merchant 1's agreement
    const m2ModifyRes = await fetch(`${BASE_URL}/api/agreements/${agreement1Id}`, {
      method: 'PUT',
      headers: m2Headers,
      body: JSON.stringify({ status: 'Cancelled' }),
    });
    assert(m2ModifyRes.status === 403, `Merchant 2 blocked from modifying Merchant 1's agreement with 403 (got ${m2ModifyRes.status})`);

    // Merchant 2 attempts to regenerate invitation token for Merchant 1's agreement
    const m2RegenRes = await fetch(`${BASE_URL}/api/agreements/${agreement1Id}/invitation/regenerate`, {
      method: 'POST',
      headers: m2Headers,
    });
    assert(m2RegenRes.status === 403, `Merchant 2 blocked from regenerating invitation with 403 (got ${m2RegenRes.status})`);

    // =========================================================================
    // TEST H — CUSTOMER REVIEW & INVITATION WORKFLOW
    // =========================================================================
    console.log('\n----------------------------------------------------------------');
    console.log('TEST H — Customer Public Invitation Review & Response');
    console.log('----------------------------------------------------------------');

    const customerReviewRes = await fetch(`${BASE_URL}/api/agreements/review/${invitationToken1}`);
    const customerReviewData = await customerReviewRes.json();
    assert(customerReviewRes.status === 200, 'Customer opens valid link without any login credentials');
    assert(customerReviewData.data.agreementId === agreement1CustomId, 'Correct agreement loaded for customer');
    assert(customerReviewData.data.userId === undefined, 'Internal database merchant user ID not leaked to customer');

    // Customer accepts agreement
    const customerResponseRes = await fetch(`${BASE_URL}/api/agreements/review/${invitationToken1}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'accept',
        customerName: 'Vikram Roy',
        feedback: 'Looks good, confirmed!',
      }),
    });
    const customerResponseData = await customerResponseRes.json();
    assert(customerResponseRes.status === 200, 'Customer response accepted successfully');
    assert(customerResponseData.data.status === 'Confirmed', 'Agreement status updated to Confirmed');
    assert(customerResponseData.data.customerResponse.status === 'accepted', 'Response status recorded as accepted');
    assert(customerResponseData.data.customerResponse.customerName === 'Vikram Roy', 'Customer signature recorded');

    // =========================================================================
    // TEST H (PART 2) — NATURAL LANGUAGE PARSER RIGOROUS VALIDATION
    // =========================================================================
    console.log('\n----------------------------------------------------------------');
    console.log('TEST H (Part 2) — Natural Language Parser Robustness');
    console.log('----------------------------------------------------------------');

    const nlpExample =
      'Ramesh Fabricators will build two iron safety grills for Vikram for Rs 26,000. He has paid Rs 8,000 advance and the remaining amount will be paid after installation by 20 December.';
    const parsed = parseNaturalLanguageAgreement(nlpExample);

    assert(parsed.merchantName === 'Ramesh Fabricators', `Extracted merchant: ${parsed.merchantName}`);
    assert(parsed.customerName === 'Vikram', `Extracted customer: ${parsed.customerName}`);
    assert(parsed.totalAmount === 26000, `Extracted total amount: ${parsed.totalAmount}`);
    assert(parsed.advanceAmount === 8000, `Extracted advance amount: ${parsed.advanceAmount}`);
    assert(parsed.expectedCompletionDate === '2026-12-20', `Extracted completion date: ${parsed.expectedCompletionDate}`);
    assert(parsed.transactionTitle.includes('Two Iron Safety Grills'), `Extracted title: ${parsed.transactionTitle}`);

    // Verify empty text returns null and does not invent fake data
    const emptyParsed = parseNaturalLanguageAgreement('Will do general repairs');
    assert(emptyParsed.customerName === '', 'Unrecognized customer name left empty for manual review');
    assert(emptyParsed.merchantName === '', 'Unrecognized merchant name left empty for manual review');
    assert(emptyParsed.totalAmount === '', 'Unrecognized total amount left empty');

  } catch (err) {
    console.error('Unexpected test error occurred:', err);
    failed++;
  } finally {
    // Clean up only the specific test entities created in this test run
    if (testIdsToClean.agreements.length > 0) {
      await Agreement.deleteMany({ _id: { $in: testIdsToClean.agreements } });
    }
    if (testIdsToClean.users.length > 0) {
      await User.deleteMany({ _id: { $in: testIdsToClean.users } });
    }
    console.log('\n[Cleanup] Test merchants and test agreements safely removed.');

    server.close();

    console.log('================================================================');
    console.log(`📊 Semester-End Verification Complete: ${passed} Passed, ${failed} Failed`);
    console.log('================================================================');

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  }
}

runSemesterEndFunctionalVerification().catch((err) => {
  console.error('Fatal suite error:', err);
  process.exit(1);
});
