import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { Resend } from 'resend';
import 'dotenv/config';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = Fastify({ logger: true });
const resend = new Resend(process.env.RESEND_API_KEY);

// ── Роздача статичних файлів з папки public/ ──────────────────────────────
app.register(fastifyStatic, {
  root: path.join(__dirname, 'public'),
  prefix: '/',
});

// ── POST /api/contact — обробка форми зворотного зв'язку ──────────────────
app.post('/api/contact', async (request, reply) => {
  const { name, email, subject, message } = request.body ?? {};

  // Валідація — чи всі обов'язкові поля заповнені
  if (!name || !email || !subject || !message) {
    return reply.status(400).send({ error: 'Усі поля обов\'язкові' });
  }

  // Валідація email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return reply.status(400).send({ error: 'Некоректний формат email' });
  }

  // Відправка листа через Resend
  try {
    const { error } = await resend.emails.send({
      from:    'onboarding@resend.dev',   // безкоштовний тестовий адрес Resend
      to:      process.env.OWNER_EMAIL,
      subject: `[Зворотній зв'язок] ${subject}`,
      html: `
        <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#f5f2ec;border-radius:12px">
          <h2 style="color:#c8400a;margin-top:0">Нове повідомлення з форми</h2>
          <table style="width:100%;border-collapse:collapse">
            <tr>
              <td style="padding:8px 0;color:#7a7168;font-size:13px;width:90px">Ім'я</td>
              <td style="padding:8px 0;font-weight:600">${escHtml(name)}</td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#7a7168;font-size:13px">Email</td>
              <td style="padding:8px 0"><a href="mailto:${escHtml(email)}" style="color:#c8400a">${escHtml(email)}</a></td>
            </tr>
            <tr>
              <td style="padding:8px 0;color:#7a7168;font-size:13px">Тема</td>
              <td style="padding:8px 0">${escHtml(subject)}</td>
            </tr>
          </table>
          <hr style="border:none;border-top:1px solid #e0d9ce;margin:16px 0"/>
          <p style="color:#1a1611;line-height:1.7;white-space:pre-wrap">${escHtml(message)}</p>
          <p style="color:#7a7168;font-size:12px;margin-top:24px">Лабораторна робота №6 · Fastify + Resend</p>
        </div>
      `,
    });

    if (error) {
      app.log.error(error);
      return reply.status(500).send({ error: 'Помилка при надсиланні email' });
    }

    return reply.status(200).send({ message: 'Повідомлення успішно надіслано!' });
  } catch (err) {
    app.log.error(err);
    return reply.status(500).send({ error: 'Внутрішня помилка сервера' });
  }
});

// Екранування HTML щоб уникнути XSS у тілі листа
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Запуск ────────────────────────────────────────────────────────────────
const port = Number(process.env.PORT) || 3000;

app.listen({ port, host: '0.0.0.0' }, (err) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
  console.log(`\n🚀  Сервер запущено → http://localhost:${port}\n`);
});