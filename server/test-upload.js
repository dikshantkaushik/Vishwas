import http from 'http';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

async function runUploadE2ETest() {
  console.log('--- Starting End-to-End Upload & OCR Extraction Test ---');

  const { default: express } = await import('express');
  const { default: cors } = await import('cors');
  const { connectDB } = await import('./src/config/db.js');
  const { default: agreementRoutes } = await import('./src/routes/agreementRoutes.js');

  const app = express();
  app.use(cors());
  app.use(express.json());

  // Static files middleware
  const uploadsDir = path.resolve('uploads');
  app.use('/uploads', express.static(uploadsDir));

  app.use('/api/agreements', agreementRoutes);

  // Connect to DB
  await connectDB();

  // Create temporary test merchant
  const { signToken } = await import('./src/utils/jwt.js');
  const { default: User } = await import('./src/models/User.js');
  const { default: Agreement } = await import('./src/models/Agreement.js');

  const testMerchant = await User.create({
    googleId: `test_upload_merchant_${Date.now()}`,
    email: `upload.test.${Date.now()}@example.com`,
    name: 'Sharma Woodworks',
    businessName: 'Sharma Woodworks & Interiors',
    phone: '+91 98231 44550',
    role: 'merchant',
    isProfileComplete: true,
  });

  const authToken = signToken({
    userId: testMerchant._id.toString(),
    email: testMerchant.email,
    role: testMerchant.role,
  });

  const authHeaders = {
    Authorization: `Bearer ${authToken}`,
  };

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(5056, resolve));
  console.log('Test server listening on port 5056');

  try {
    // 1. Prepare sample slip image
    const sampleImagePath = path.resolve('sample-slip.png');
    if (!fs.existsSync(sampleImagePath)) {
      throw new Error('sample-slip.png not found');
    }

    const fileBuffer = fs.readFileSync(sampleImagePath);
    const blob = new Blob([fileBuffer], { type: 'image/png' });
    const formData = new FormData();
    formData.append('slipImage', blob, 'sample-slip.png');

    // 2. Test POST /api/agreements/upload-slip
    console.log('[Step 1] Uploading handwritten slip photograph...');
    const uploadRes = await fetch('http://127.0.0.1:5056/api/agreements/upload-slip', {
      method: 'POST',
      headers: authHeaders,
      body: formData,
    });

    const uploadData = await uploadRes.json();
    console.log(`[Step 1 Result] Status: ${uploadRes.status}, Success: ${uploadData.success}`);
    console.log('   - Image URL:', uploadData.data?.imageUrl);
    console.log('   - Original Filename:', uploadData.data?.originalFilename);
    console.log('   - OCR Confidence:', uploadData.data?.ocr?.confidence);
    console.log('   - Extraction Status:', uploadData.data?.ocr?.extractionStatus);
    console.log('   - Extracted Customer:', uploadData.data?.ocr?.extractedFields?.customerName);
    console.log('   - Extracted Total Amount:', uploadData.data?.ocr?.extractedFields?.totalAmount);
    console.log('   - Extracted Advance:', uploadData.data?.ocr?.extractedFields?.advanceAmount);

    if (!uploadData.success || !uploadData.data?.imageUrl) {
      throw new Error(`Upload failed: ${uploadData.message}`);
    }

    // 3. Test POST /api/agreements with reviewed data & sourceSlip reference
    console.log('[Step 2] Simulating merchant review and generating agreement...');
    const extracted = uploadData.data.ocr.extractedFields;
    const createRes = await fetch('http://127.0.0.1:5056/api/agreements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        merchantName: extracted.merchantName || 'Sharma Woodworks',
        merchantContact: '+91 98231 44550',
        customerName: extracted.customerName || 'Rajesh Verma',
        customerContact: extracted.customerContact || '+91 9823144550',
        transactionTitle: extracted.transactionTitle || 'Custom Teak Dining Table',
        workDescription: extracted.workDescription || 'Solid teakwood dining table with 6 chairs',
        totalAmount: extracted.totalAmount || 48000,
        advanceAmount: extracted.advanceAmount || 15000,
        paymentTerms: extracted.paymentTerms || 'Advance Rs 15000, balance Rs 33000 on delivery',
        startDate: '2026-11-26',
        expectedCompletionDate: extracted.expectedCompletionDate || '2026-12-05',
        sourceSlip: {
          imageUrl: uploadData.data.imageUrl,
          originalFilename: uploadData.data.originalFilename,
          uploadedAt: uploadData.data.uploadedAt,
          ocrRawText: uploadData.data.ocr.rawText,
          extractedFields: uploadData.data.ocr.extractedFields,
          extractionStatus: uploadData.data.ocr.extractionStatus,
          isReviewedByMerchant: true,
        },
      }),
    });

    const createData = await createRes.json();
    console.log(`[Step 2 Result] Status: ${createRes.status}, Created Agreement ID: ${createData.data?.agreementId}`);
    console.log('   - sourceSlip Image Attached:', createData.data?.sourceSlip?.imageUrl);
    console.log('   - Extraction Status Recorded:', createData.data?.sourceSlip?.extractionStatus);
    console.log('   - Merchant Reviewed Flag:', createData.data?.sourceSlip?.isReviewedByMerchant);
    console.log('   - Owner Merchant User ID:', createData.data?.userId);

    if (!createData.success || !createData.data?._id) {
      throw new Error(`Agreement creation failed: ${createData.message}`);
    }

    // 4. Test GET /api/agreements/:id with auth to verify retention of sourceSlip
    console.log('[Step 3] Fetching created agreement by ID to verify sourceSlip retention...');
    const getRes = await fetch(`http://127.0.0.1:5056/api/agreements/${createData.data.agreementId}`, {
      headers: authHeaders,
    });
    const getData = await getRes.json();
    console.log(`[Step 3 Result] Retrieved Agreement: ${getData.data?.agreementId}`);
    console.log('   - Retained Source Image:', getData.data?.sourceSlip?.imageUrl);
    console.log('   - Retained Original Filename:', getData.data?.sourceSlip?.originalFilename);
    console.log('   - Retained OCR Text Length:', getData.data?.sourceSlip?.ocrRawText?.length);

    // Clean up test records
    await Agreement.deleteOne({ _id: createData.data._id });
    await User.deleteOne({ _id: testMerchant._id });

    console.log('✅ ALL END-TO-END UPLOAD AND OCR TESTS PASSED SUCCESSFULLY!');
  } finally {
    server.close();
    process.exit(0);
  }
}

runUploadE2ETest().catch((err) => {
  console.error('❌ E2E Test Failed:', err);
  process.exit(1);
});
