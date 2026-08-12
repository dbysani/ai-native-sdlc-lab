const fs = require('fs');
const request = require('supertest');
const bcrypt = require('bcrypt');
const { app } = require('../src/app');
const { prisma } = require('../src/prisma');
const { OUTBOX } = require('../src/mailer');

const email = 'signup-test@example.com';

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  fs.rmSync(OUTBOX, { recursive: true, force: true });
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

test('POST /signup creates a hashed user and writes a welcome .eml', async () => {
  const res = await request(app).post('/signup').send({ email, password: 'correct-horse' });

  expect(res.status).toBe(201);
  expect(res.body).toMatchObject({ email });
  expect(res.body.id).toEqual(expect.any(Number));

  const user = await prisma.user.findUnique({ where: { email } });
  expect(user.password_hash).not.toBe('correct-horse');
  expect(await bcrypt.compare('correct-horse', user.password_hash)).toBe(true);

  const eml = fs.readdirSync(OUTBOX).filter((f) => f.endsWith('.eml'));
  expect(eml).toHaveLength(1);
  expect(fs.readFileSync(`${OUTBOX}/${eml[0]}`, 'utf8')).toContain(email);
});
