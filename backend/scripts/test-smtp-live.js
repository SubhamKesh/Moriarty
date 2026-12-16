import 'dotenv/config';
import { sendPaymentStatusEmail } from '../src/core/emailService.js';

const toArgIndex = process.argv.indexOf('--to');
const to = toArgIndex !== -1 ? process.argv[toArgIndex + 1] : '';

if (!to || !to.includes('@')) {
  console.error('Usage: node scripts/test-smtp-live.js --to recipient@example.com');
  process.exit(1);
}

console.log(`Sending live test email to ${to} via ${process.env.SMTP_HOST || '(NOT SET)'}...`);

const result = await sendPaymentStatusEmail({
  to,
  teamName: 'Baker Street Irregulars',
  teamCode: 'M7K4P9RX',
  status: 'APPROVED',
});

console.log('Result:', result);

if (!result.sent) {
  process.exit(1);
}