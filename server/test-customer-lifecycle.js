import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });
process.env.NODE_ENV = 'test';

const { default: express } = await import('express');
const { default: cors } = await import('cors');
const { default: cookieParser } = await import('cookie-parser');
const { connectDB, isDBConnected } = await import('./src/config/db.js');
const { default: User } = await import('./src/models/User.js');
const { default: Agreement } = await import('./src/models/Agreement.js');
const { default: authRoutes } = await import('./src/routes/authRoutes.js');
const { default: agreementRoutes } = await import('./src/routes/agreementRoutes.js');

let passedCount = 0;
let totalCount = 0;

function assert(condition, message) {
  totalCount++;
  if (condition) {
    passedCount++;
    console.log(`  ✓ [PASS] ${message}`);
  } else {
    console.error(`  ✗ [FAIL] ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runCustomerLifecycleTest() {
  console.log('=== Starting Customer Review & Cross-Device Lifecycle Verification ===\n');

  await connectDB();
  if (!isDBConnected()) {
    console.error('MongoDB is not connected');
    process.exit(1);
  }

  const app = express();
  app.use(cors({ origin: true, credentials: true }));
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/agreements', agreementRoutes);

  const TEST_PORT = 5059;
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(TEST_PORT, '0.0.0.0', resolve));
  const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
  console.log(`[Test Server] Listening on ${BASE_URL} (bound to 0.0.0.0)\n`);

  try {
    // 1. Authenticate merchant via Google auth
    const testGoogleSub = `test_google_sync_${Date.now()}`;
    const testEmail = `sync.merchant.${Date.now()}@example.com`;
    const mockGoogleCredential = `test_google_token:${Buffer.from(
      JSON.stringify({
        sub: testGoogleSub,
        email: testEmail,
        name: 'Apex Woodcrafts Owner',
        givenName: 'Apex',
        familyName: 'Owner',
        picture: 'https://example.com/avatar.jpg',
      })
    ).toString('base64')}`;

    const signinRes = await fetch(`${BASE_URL}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: mockGoogleCredential }),
    });
    const signinData = await signinRes.json();
    assert(signinRes.status === 200, 'Merchant signed in successfully');
    const merchantToken = signinData.token;
    const authHeader = { Authorization: `Bearer ${merchantToken}` };

    // Update profile
    await fetch(`${BASE_URL}/api/auth/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeader },
      body: JSON.stringify({
        businessName: 'Apex Woodcrafts',
        businessCategory: 'Carpentry',
        phone: '9876543210',
      }),
    });

    console.log('[1/4] Creating Agreement as Merchant...');
    const createRes = await fetch(`${BASE_URL}/api/agreements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify({
        merchantName: 'Apex Woodcrafts',
        merchantContact: '9876543210',
        customerName: 'Rohan Sharma',
        customerContact: '9123456780',
        transactionTitle: 'Bespoke Oak Dining Table',
        workDescription: '6-seater solid oak table with natural finish',
        totalAmount: 45000,
        advanceAmount: 15000,
        paymentTerms: 'Remaining 30000 upon delivery and inspection',
        startDate: '2026-12-01',
        expectedCompletionDate: '2026-12-20',
      }),
    });

    assert(createRes.status === 201, 'Agreement created with HTTP 201');
    const createData = await createRes.json();
    assert(createData.success === true, 'Response body success is true');
    const created = createData.data;
    assert(created.status === 'Pending', 'Initial status is Pending');
    assert(!!created.invitationToken, 'Invitation token generated');
    const token = created.invitationToken;
    console.log(`  -> Invitation Token: ${token}`);

    console.log('\n[2/4] Customer Opening Link on Another Device (Public route, No Login)...');
    const viewRes = await fetch(`${BASE_URL}/api/agreements/review/${token}`);
    assert(viewRes.status === 200, 'Customer public link loaded with HTTP 200 without login');
    const viewData = await viewRes.json();
    assert(viewData.success === true, 'Public link success is true');
    assert(viewData.data.agreementId === created.agreementId, 'Customer sees correct agreement ID');
    assert(viewData.data.totalAmount === 45000, 'Customer sees correct total amount (Rs 45,000)');
    assert(viewData.data.advanceAmount === 15000, 'Customer sees correct advance amount (Rs 15,000)');
    assert(viewData.data.remainingAmount === 30000, 'Customer sees correct remaining balance (Rs 30,000)');

    console.log('\n[3/4] Customer Submitting Acceptance on Their Device...');
    const respondRes = await fetch(`${BASE_URL}/api/agreements/review/${token}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'accept',
        customerName: 'Rohan Sharma',
        feedback: 'Looks good! Approved.',
      }),
    });

    assert(respondRes.status === 200, 'Customer acceptance submitted with HTTP 200');
    const respondData = await respondRes.json();
    assert(respondData.success === true, 'Acceptance response success is true');
    assert(respondData.data.status === 'Confirmed', 'Returned agreement status is Confirmed');

    console.log('\n[4/4] Merchant Browser Polling/Refreshing Record from MongoDB Atlas...');
    const refreshRes = await fetch(`${BASE_URL}/api/agreements/${created._id}`, {
      headers: authHeader,
    });

    assert(refreshRes.status === 200, 'Merchant retrieves refreshed agreement with HTTP 200');
    const refreshData = await refreshRes.json();
    const refreshed = refreshData.data;
    assert(refreshed.status === 'Confirmed', 'Merchant view immediately reflects Confirmed status');
    assert(refreshed.customerResponse?.status === 'accepted', 'Customer response status is accepted');
    assert(refreshed.customerResponse?.customerName === 'Rohan Sharma', 'Responder name is stored in DB');
    assert(refreshed.customerResponse?.feedback === 'Looks good! Approved.', 'Feedback note stored in DB');
    assert(!!refreshed.customerViewedAt, 'Customer view timestamp was recorded in DB');

    console.log('\n[5/5] Testing Changes Requested & Decline Workflows...');
    // Create another agreement to test 'reject'
    const createRes2 = await fetch(`${BASE_URL}/api/agreements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify({
        merchantName: 'Apex Woodcrafts',
        merchantContact: '9876543210',
        customerName: 'Kavita Patel',
        customerContact: '9876543211',
        transactionTitle: 'Living Room Cabinet',
        workDescription: 'Living room custom wooden display cabinet with glass doors',
        totalAmount: 18000,
        advanceAmount: 5000,
        paymentTerms: 'Remaining 13000 upon installation',
        startDate: '2026-12-05',
        expectedCompletionDate: '2026-12-15',
      }),
    });
    const createData2 = await createRes2.json();
    assert(createRes2.status === 201, 'Agreement 2 created with HTTP 201');
    const created2 = createData2.data;
    const token2 = created2.invitationToken;

    const declineRes = await fetch(`${BASE_URL}/api/agreements/review/${token2}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reject',
        customerName: 'Kavita Patel',
        feedback: 'Price is too high',
      }),
    });
    assert(declineRes.status === 200, 'Decline submitted with HTTP 200');
    const declineData = await declineRes.json();
    assert(declineData.data.status === 'Cancelled', 'Declined agreement status moves to Cancelled');

    // Merchant polls agreement 2
    const refreshRes2 = await fetch(`${BASE_URL}/api/agreements/${created2._id}`, {
      headers: authHeader,
    });
    const refreshed2 = (await refreshRes2.json()).data;
    assert(refreshed2.status === 'Cancelled', 'Merchant polls and sees Cancelled status');
    assert(refreshed2.customerResponse?.status === 'rejected', 'Customer response recorded as rejected');

    // Clean up test records
    await Agreement.deleteMany({ userId: signinData.user._id });
    await User.findByIdAndDelete(signinData.user._id);

    console.log(`\n======================================================`);
    console.log(`  ALL ${passedCount}/${totalCount} TESTS PASSED SUCCESSFULLY!`);
    console.log(`======================================================\n`);

    server.close();
    process.exit(0);
  } catch (err) {
    console.error('Test execution failed:', err);
    if (server) server.close();
    process.exit(1);
  }
}

runCustomerLifecycleTest();
