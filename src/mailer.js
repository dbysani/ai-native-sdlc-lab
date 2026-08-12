const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const OUTBOX = path.resolve(process.env.OUTBOX_DIR || './outbox');
const FROM = process.env.MAIL_FROM || 'no-reply@auth-app.test';

// Buffers the rendered message instead of talking to an SMTP server, so we can
// drop it on disk as a .eml file that any mail client can open.
const transport = nodemailer.createTransport({
  streamTransport: true,
  buffer: true,
  newline: 'unix',
});

async function sendMail({ to, subject, text, html }) {
  const info = await transport.sendMail({ from: FROM, to, subject, text, html });

  fs.mkdirSync(OUTBOX, { recursive: true });
  const slug = String(subject || 'message').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  const file = path.join(OUTBOX, `${info.messageId.replace(/[^a-zA-Z0-9]/g, '')}-${slug}.eml`);
  fs.writeFileSync(file, info.message);

  return { messageId: info.messageId, file };
}

module.exports = { sendMail, transport, OUTBOX };
