import http from 'http';
import dotenv from 'dotenv';
dotenv.config();

// Ensure test environment for controlled test token support
process.env.NODE_ENV = 'test';

async function runVerificationSuite() {
  console.log('====================================================');
  console.log('🧪 VISHWAS Full Authentication & Access Verification Suite');
  console.log('====================================================\n');

  // Import dependencies
  const { default: express } = await import('express');
  const { default: cors } = await import('cors');
  const { default: cookieParser } = await import('cookie-parser');
  const { connectDB, isDBConnected } = await import('./src/config/db.js');
  const { default: User } = await import('./src/models/User.js');
  const { default: Agreement } = await import('./src/models/Agreement.js');
  const { default: authRoutes } = await import('./src/routes/authRoutes.js');
  const { default: agreementRoutes } = await import('./src/routes/agreementRoutes.js');

  const app = express();
  app.use(cors({ origin: true, credentials: true }));
  app.use(cookieParser());
  app.use(express.json());

  app.use('/api/auth', authRoutes);
  app.use('/api/agreements', agreementRoutes);

  // Connect to DB
  console.log('[DB] Connecting to MongoDB...');
  await connectDB();
  console.log(`[DB] Connected: ${isDBConnected()}`);

  if (!isDBConnected()) {
    console.error('❌ Cannot run tests: MongoDB is not connected.');
    process.exit(1);
  }

  // Start HTTP server on test port 5057
  const TEST_PORT = 5057;
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));
  const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
  console.log(`[Server] Test server listening on ${BASE_URL}\n`);

  let testPassed = 0;
  let testFailed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ ${message}`);
      testPassed++;
    } else {
      console.error(`  ❌ FAILED: ${message}`);
      testFailed++;
    }
  }

  try {
    const testGoogleSub = `test_google_sub_${Date.now()}`;
    const testEmail = `test.merchant.${Date.now()}@example.com`;
    const mockGoogleCredential = `test_google_token:${Buffer.from(
      JSON.stringify({
        sub: testGoogleSub,
        email: testEmail,
        name: 'Sharma Woodworks Owner',
        givenName: 'Sharma',
        familyName: 'Owner',
        picture: 'https://example.com/avatar.jpg',
      })
    ).toString('base64')}`;

    // -------------------------------------------------------------------------
    // TEST 1 & 2: New Merchant signs in & gets automatically registered (Case B)
    // -------------------------------------------------------------------------
    console.log('----------------------------------------------------');
    console.log('TEST 1: New merchant signs in and gets automatically registered');
    console.log('----------------------------------------------------');

    const signupRes = await fetch(`${BASE_URL}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: mockGoogleCredential }),
    });

    const signupData = await signupRes.json();
    assert(signupRes.status === 200, `Sign-in returns 200 OK (got ${signupRes.status})`);
    assert(signupData.success === true, 'Response indicates success');
    assert(signupData.isNewUser === true, 'Flagged as new user (isNewUser: true)');
    assert(signupData.isProfileComplete === false, 'Profile is flagged incomplete (isProfileComplete: false)');
    assert(signupData.user.role === 'merchant', 'User role is assigned as "merchant"');
    assert(Boolean(signupData.token), 'Session JWT token issued to merchant');

    const merchantToken = signupData.token;
    const authHeader = { Authorization: `Bearer ${merchantToken}` };

    // -------------------------------------------------------------------------
    // TEST 3 & 4: Incomplete profile redirects & completes profile setup
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 2: Incomplete profile updates business details');
    console.log('----------------------------------------------------');

    const updateProfileRes = await fetch(`${BASE_URL}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify({
        name: 'Sharma Woodworks Owner',
        businessName: 'Sharma Premium Woodworks',
        businessCategory: 'Carpentry & Woodwork',
        phone: '+91 98110 55443',
        businessLocation: 'Jaipur, Rajasthan',
      }),
    });

    const updateProfileData = await updateProfileRes.json();
    assert(updateProfileRes.status === 200, 'Profile update returns 200 OK');
    assert(updateProfileData.isProfileComplete === true, 'Profile now marked complete (isProfileComplete: true)');
    assert(updateProfileData.user.businessName === 'Sharma Premium Woodworks', 'Business name saved correctly');
    assert(updateProfileData.user.phone === '+91 98110 55443', 'Business contact phone saved correctly');

    // -------------------------------------------------------------------------
    // TEST 5: Existing Merchant signs in again (Case A) -> direct to dashboard
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 3: Existing merchant signs in again - no duplicate account, direct to dashboard');
    console.log('----------------------------------------------------');

    const loginAgainRes = await fetch(`${BASE_URL}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: mockGoogleCredential }),
    });

    const loginAgainData = await loginAgainRes.json();
    assert(loginAgainRes.status === 200, 'Existing login returns 200 OK');
    assert(loginAgainData.isNewUser === false, 'Existing merchant correctly recognized (isNewUser: false)');
    assert(loginAgainData.isProfileComplete === true, 'Existing merchant profile is complete (no prompt to register)');
    assert(loginAgainData.user.businessName === 'Sharma Premium Woodworks', 'Preserved existing business profile data');

    // Verify DB count
    const userCount = await User.countDocuments({ googleId: testGoogleSub });
    assert(userCount === 1, `Exact single user document exists in MongoDB (count: ${userCount})`);

    // -------------------------------------------------------------------------
    // TEST 6: Protected routes reject unauthenticated visitors
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 4: Protected merchant routes reject unauthenticated visitors');
    console.log('----------------------------------------------------');

    const unauthAgreementsRes = await fetch(`${BASE_URL}/api/agreements`);
    assert(unauthAgreementsRes.status === 401, `GET /api/agreements rejected with 401 Unauthorized (got ${unauthAgreementsRes.status})`);

    const unauthStatsRes = await fetch(`${BASE_URL}/api/agreements/stats/summary`);
    assert(unauthStatsRes.status === 401, `GET /api/agreements/stats/summary rejected with 401 Unauthorized (got ${unauthStatsRes.status})`);

    const unauthPostRes = await fetch(`${BASE_URL}/api/agreements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionTitle: 'Hacked agreement' }),
    });
    assert(unauthPostRes.status === 401, `POST /api/agreements rejected with 401 Unauthorized (got ${unauthPostRes.status})`);

    // -------------------------------------------------------------------------
    // TEST 7: Merchant cannot tamper with their role or identity
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 5: Role tamper prevention');
    console.log('----------------------------------------------------');

    const tamperRoleRes = await fetch(`${BASE_URL}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert(tamperRoleRes.status === 403, `Attempt to self-elevate role rejected with 403 Forbidden (got ${tamperRoleRes.status})`);

    // -------------------------------------------------------------------------
    // TEST 8: Merchant creates agreements with secure invitation tokens
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 6: Merchant creates agreements with secure invitation links');
    console.log('----------------------------------------------------');

    const createAgr1Res = await fetch(`${BASE_URL}/api/agreements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify({
        customerName: 'Rajesh Verma',
        customerContact: '+91 98231 11223',
        transactionTitle: 'Teakwood Dining Table and 6 Chairs',
        workDescription: 'Handcrafted solid teakwood dining table with walnut polyurethane polish',
        totalAmount: 48000,
        advanceAmount: 15000,
        paymentTerms: 'Remaining ₹33,000 upon delivery and inspection',
        startDate: new Date().toISOString(),
        expectedCompletionDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      }),
    });

    const createAgr1Data = await createAgr1Res.json();
    assert(createAgr1Res.status === 201, 'Agreement A created successfully with 201');
    assert(Boolean(createAgr1Data.data.invitationToken), `Invitation token generated: ${createAgr1Data.data.invitationToken}`);
    const tokenA = createAgr1Data.data.invitationToken;
    const agreementAId = createAgr1Data.data._id;

    // Create Agreement B
    const createAgr2Res = await fetch(`${BASE_URL}/api/agreements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify({
        customerName: 'Sunita Mehra',
        customerContact: '+91 99991 22334',
        transactionTitle: 'Bespoke Wardrobe Fitting',
        workDescription: 'Custom sliding wardrobe with mirror panels and soft-close channels',
        totalAmount: 32000,
        advanceAmount: 10000,
        paymentTerms: 'Remaining ₹22,000 on final fitting',
        startDate: new Date().toISOString(),
        expectedCompletionDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
      }),
    });

    const createAgr2Data = await createAgr2Res.json();
    const tokenB = createAgr2Data.data.invitationToken;

    // -------------------------------------------------------------------------
    // TEST 9: Customer opens valid agreement invitation link (No registration)
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 7: Customer reviews agreement via secure link without login');
    console.log('----------------------------------------------------');

    const customerReviewRes = await fetch(`${BASE_URL}/api/agreements/review/${tokenA}`);
    const customerReviewData = await customerReviewRes.json();
    assert(customerReviewRes.status === 200, 'Customer receives 200 OK without any auth headers');
    assert(customerReviewData.data.transactionTitle === 'Teakwood Dining Table and 6 Chairs', 'Agreement title matches');
    assert(customerReviewData.data.totalAmount === 48000, 'Financial amount matches');
    assert(customerReviewData.data.remainingAmount === 33000, 'Remaining balance matches');
    assert(customerReviewData.data.customerResponse.status === 'pending', 'Customer response status is pending');
    // Ensure customer view does NOT leak internal DB IDs or other agreements
    assert(customerReviewData.data.userId === undefined, 'Merchant user DB ID is NOT leaked to customer');

    // -------------------------------------------------------------------------
    // TEST 10: Invalid invitation tokens are rejected
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 8: Non-existent / invalid invitation links are rejected');
    console.log('----------------------------------------------------');

    const fakeTokenRes = await fetch(`${BASE_URL}/api/agreements/review/fake_random_token_123456789`);
    assert(fakeTokenRes.status === 404, `Fake invitation token rejected with 404 Not Found (got ${fakeTokenRes.status})`);

    // -------------------------------------------------------------------------
    // TEST 11: Customer confirms / accepts agreement
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 9: Customer accepts agreement');
    console.log('----------------------------------------------------');

    const customerAcceptRes = await fetch(`${BASE_URL}/api/agreements/review/${tokenA}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'accept',
        customerName: 'Rajesh Verma',
        feedback: 'Approved as discussed on call',
      }),
    });

    const customerAcceptData = await customerAcceptRes.json();
    assert(customerAcceptRes.status === 200, 'Customer acceptance submitted with 200 OK');
    assert(customerAcceptData.data.status === 'Confirmed', 'Agreement status updated to "Confirmed"');
    assert(customerAcceptData.data.customerResponse.status === 'accepted', 'Customer response status marked "accepted"');
    assert(customerAcceptData.data.customerResponse.customerName === 'Rajesh Verma', 'Customer name recorded');

    // Agreement B should remain unaffected
    const checkAgrBRes = await fetch(`${BASE_URL}/api/agreements/review/${tokenB}`);
    const checkAgrBData = await checkAgrBRes.json();
    assert(checkAgrBData.data.status === 'Pending', 'Agreement B status remains "Pending" (isolated)');

    // -------------------------------------------------------------------------
    // TEST 12: Customer requests changes on Agreement B
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 10: Customer requests changes on Agreement B');
    console.log('----------------------------------------------------');

    const customerChangeRes = await fetch(`${BASE_URL}/api/agreements/review/${tokenB}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'request_changes',
        customerName: 'Sunita Mehra',
        feedback: 'Please change finish to matte walnut instead of gloss',
      }),
    });

    const customerChangeData = await customerChangeRes.json();
    assert(customerChangeRes.status === 200, 'Customer change request submitted with 200 OK');
    assert(customerChangeData.data.customerResponse.status === 'changes_requested', 'Response marked "changes_requested"');
    assert(customerChangeData.data.customerResponse.feedback.includes('matte walnut'), 'Feedback recorded');

    // -------------------------------------------------------------------------
    // TEST 13: Revoked invitation links are rejected with 410
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 11: Merchant revokes invitation link');
    console.log('----------------------------------------------------');

    const revokeRes = await fetch(`${BASE_URL}/api/agreements/${agreementAId}/invitation/revoke`, {
      method: 'POST',
      headers: authHeader,
    });
    assert(revokeRes.status === 200, 'Merchant revokes invitation with 200 OK');

    const accessRevokedRes = await fetch(`${BASE_URL}/api/agreements/review/${tokenA}`);
    assert(accessRevokedRes.status === 410, `Customer accessing revoked link receives 410 Gone (got ${accessRevokedRes.status})`);

    // -------------------------------------------------------------------------
    // TEST 14: Expired invitation links are rejected with 410
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 12: Expired invitation links rejected with 410');
    console.log('----------------------------------------------------');

    // Artificially expire Agreement B invitation in DB
    await Agreement.findOneAndUpdate(
      { invitationToken: tokenB },
      { invitationExpiresAt: new Date(Date.now() - 3600000) } // 1 hour ago
    );

    const accessExpiredRes = await fetch(`${BASE_URL}/api/agreements/review/${tokenB}`);
    assert(accessExpiredRes.status === 410, `Customer accessing expired link receives 410 Gone (got ${accessExpiredRes.status})`);

    // -------------------------------------------------------------------------
    // TEST 15: Logout clears session
    // -------------------------------------------------------------------------
    console.log('\n----------------------------------------------------');
    console.log('TEST 13: Logout endpoint');
    console.log('----------------------------------------------------');

    const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: authHeader,
    });
    assert(logoutRes.status === 200, 'Logout returns 200 OK and clears session cookie');

    // Clean up test data from DB
    await User.deleteOne({ googleId: testGoogleSub });
    await Agreement.deleteMany({ _id: { $in: [agreementAId, createAgr2Data.data._id] } });
    console.log('\n[Cleanup] Test accounts and agreements cleaned up.');

  } catch (err) {
    console.error('Unexpected test error:', err);
    testFailed++;
  } finally {
    server.close();
    console.log('\n====================================================');
    console.log(`📊 Test Suite Finished: ${testPassed} Passed, ${testFailed} Failed`);
    console.log('====================================================');

    if (testFailed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  }
}

runVerificationSuite().catch((err) => {
  console.error('Fatal test suite failure:', err);
  process.exit(1);
});
