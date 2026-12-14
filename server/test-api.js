import http from 'http';
import dotenv from 'dotenv';
dotenv.config();

// Simple automated diagnostic script to test API endpoints
async function runTests() {
  console.log('--- Starting Backend Diagnostic Tests ---');

  // Dynamically import server components
  const { default: express } = await import('express');
  const { default: cors } = await import('cors');
  const { default: cookieParser } = await import('cookie-parser');
  const { connectDB, isDBConnected } = await import('./src/config/db.js');
  const { default: agreementRoutes } = await import('./src/routes/agreementRoutes.js');
  const { default: authRoutes } = await import('./src/routes/authRoutes.js');
  const { signToken } = await import('./src/utils/jwt.js');
  const { default: User } = await import('./src/models/User.js');

  const app = express();
  app.use(cors({ origin: true, credentials: true }));
  app.use(cookieParser());
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'Vishwas Micro-Agreement API',
      database: {
        connected: isDBConnected(),
        status: isDBConnected() ? 'connected' : 'disconnected',
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/agreements', agreementRoutes);

  // Attempt DB connection
  console.log('[Test 1] Testing MongoDB Connection...');
  const dbConnected = await connectDB();
  console.log(`[Test 1 Result] DB Connected: ${dbConnected} (isDBConnected: ${isDBConnected()})`);

  // Start HTTP server on test port 5055
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(5055, resolve));
  console.log('[Test 2] Test HTTP Server listening on port 5055');

  // Test /api/health
  console.log('[Test 3] Testing GET /api/health ...');
  const healthRes = await fetch('http://127.0.0.1:5055/api/health');
  const healthData = await healthRes.json();
  console.log('[Test 3 Result] Health Response:', JSON.stringify(healthData));

  // Test unauthenticated GET /api/agreements (should be 401)
  console.log('[Test 4] Testing unauthenticated GET /api/agreements (security check)...');
  const unauthRes = await fetch('http://127.0.0.1:5055/api/agreements');
  console.log('[Test 4 Result] Status (expect 401):', unauthRes.status);

  // Create a diagnostic merchant user for authenticated checks
  let diagUser = await User.findOne({ email: 'diagnostic.test@vishwas.local' });
  if (!diagUser) {
    diagUser = await User.create({
      googleId: 'diag_google_id_9999',
      email: 'diagnostic.test@vishwas.local',
      name: 'Diagnostic Merchant',
      businessName: 'Diagnostic Workshop',
      phone: '+91 99999 00000',
      role: 'merchant',
      isProfileComplete: true,
    });
  }

  const testAuthToken = signToken({
    userId: diagUser._id.toString(),
    email: diagUser.email,
    role: diagUser.role,
  });

  const authHeaders = {
    Authorization: `Bearer ${testAuthToken}`,
    'Content-Type': 'application/json',
  };

  // Test authenticated GET /api/agreements
  console.log('[Test 5] Testing authenticated GET /api/agreements ...');
  const agrRes = await fetch('http://127.0.0.1:5055/api/agreements', { headers: authHeaders });
  const agrData = await agrRes.json();
  console.log('[Test 5 Result] Status (expect 200):', agrRes.status, 'Count:', agrData.count);

  // Test POST /api/agreements validation (empty body)
  console.log('[Test 6] Testing POST /api/agreements validation (empty body)...');
  const postRes = await fetch('http://127.0.0.1:5055/api/agreements', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({}),
  });
  const postData = await postRes.json();
  console.log('[Test 6 Result] Status (expect 400):', postRes.status, 'Response:', JSON.stringify(postData));

  // Test POST /api/auth/google validation (empty body)
  console.log('[Test 7] Testing POST /api/auth/google validation (empty body)...');
  const authRes = await fetch('http://127.0.0.1:5055/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const authData = await authRes.json();
  console.log('[Test 7 Result] Status (expect 400):', authRes.status, 'Response:', JSON.stringify(authData));

  // Test GET /api/agreements/ocr/status
  console.log('[Test 8] Testing GET /api/agreements/ocr/status ...');
  const ocrStatusRes = await fetch('http://127.0.0.1:5055/api/agreements/ocr/status');
  const ocrStatusData = await ocrStatusRes.json();
  console.log('[Test 8 Result] Status (expect 200):', ocrStatusRes.status, 'OCR Status:', JSON.stringify(ocrStatusData));

  // Clean up diagnostic user
  await User.deleteOne({ _id: diagUser._id });

  // Clean shutdown
  server.close();
  console.log('--- All Diagnostic Tests Complete ---');
  process.exit(0);
}

runTests().catch((err) => {
  console.error('Test failed with error:', err);
  process.exit(1);
});
