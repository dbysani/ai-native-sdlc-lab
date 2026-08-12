const express = require('express');
const bcrypt = require('bcrypt');
const { prisma } = require('./prisma');
const { sendMail } = require('./mailer');

const SALT_ROUNDS = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readCredentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!EMAIL_RE.test(email)) return { error: 'a valid email is required' };
  if (password.length < 8) return { error: 'password must be at least 8 characters' };
  return { email, password };
}

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/signup', async (req, res, next) => {
  const { email, password, error } = readCredentials(req.body);
  if (error) return res.status(400).json({ error });

  try {
    const user = await prisma.user.create({
      data: { email, password_hash: await bcrypt.hash(password, SALT_ROUNDS) },
    });

    await sendMail({
      to: user.email,
      subject: 'Welcome to auth-app',
      text: `Your account for ${user.email} is ready.`,
    });

    res.status(201).json({ id: user.id, email: user.email, created_at: user.created_at });
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ error: 'email already registered' });
    next(err);
  }
});

app.post('/login', async (req, res, next) => {
  const { email, password, error } = readCredentials(req.body);
  if (error) return res.status(400).json({ error });

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    // Same response for unknown email and wrong password: don't leak which accounts exist.
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) return res.status(401).json({ error: 'invalid email or password' });

    res.json({ id: user.id, email: user.email });
  } catch (err) {
    next(err);
  }
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'internal server error' });
});

module.exports = { app };
