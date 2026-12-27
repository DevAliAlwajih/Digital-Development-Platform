import * as path from 'path';
import * as fs from 'fs';

// Load .env
const envPath = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('dotenv').config({ path: envPath });
}

import * as nodemailer from 'nodemailer';

async function main() {
  const to = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? '').trim();

  if (!process.env.SMTP_HOST) {
    console.error('✗ SMTP_HOST is not set. Check your environment or .env file.');
    process.exit(1);
  }

  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = port === 465;

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });

  try {
    console.log(`Testing SMTP connection to ${process.env.SMTP_HOST}:${port}...`);
    await transport.verify();
    console.log('✓ SMTP server connection and credentials verified successfully.');

    if (to) {
      await transport.sendMail({
        from: process.env.MAIL_FROM || 'Portfolio <no-reply@localhost>',
        to,
        subject: 'Portfolio – SMTP test',
        text: `This is a test email from the Portfolio backend.\nSent at: ${new Date().toISOString()}`,
      });
      console.log(`✓ Test email sent successfully to ${to}`);
    } else {
      console.log('ℹ No recipient specified. To send a test email, run: npm run smtp:test -- you@example.com');
    }
  } catch (err: any) {
    console.error(`✗ SMTP test failed: ${err.message}`);
    process.exit(1);
  }
}

main();
