import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.ts';
import { makeId, withDbLock, type NotificationRecord } from '../config/store.ts';
import { emitToUser } from '../sockets/index.ts';

let transporter: Transporter | null = null;

if (env.smtp.host && env.smtp.user && env.smtp.pass) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
}

export async function sendEmailIfConfigured(to: string, subject: string, text: string): Promise<boolean> {
  if (!transporter) {
    return false;
  }
  try {
    await transporter.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
    });
    return true;
  } catch (err) {
    console.warn('[Email] Failed sending email:', (err as Error).message);
    return false;
  }
}

export async function notifyUser(params: {
  userId: string;
  email?: string;
  title: string;
  message: string;
  type: NotificationRecord['type'];
  link?: string;
  sendEmail?: boolean;
}): Promise<NotificationRecord> {
  const notif: NotificationRecord = {
    id: makeId('ntf'),
    userId: params.userId,
    title: params.title,
    message: params.message,
    type: params.type,
    link: params.link || '',
    read: false,
    createdAt: new Date().toISOString(),
  };

  await withDbLock((db) => {
    db.notifications.unshift(notif);
    if (db.notifications.length > 1000) {
      db.notifications = db.notifications.slice(0, 1000);
    }
  });

  emitToUser(params.userId, 'notification:new', notif);

  if (params.sendEmail && params.email) {
    void sendEmailIfConfigured(params.email, `[CampusOne AI] ${params.title}`, params.message);
  }

  return notif;
}
