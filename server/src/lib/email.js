import nodemailer from "nodemailer";

import { env } from "../config/env.js";

const transport =
  env.SMTP_USER && env.SMTP_PASS
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        requireTLS: true,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      })
    : null;

/** Emails "sent" while no mail account is set up. The tests read codes from here. */
export const outbox = [];

const layout = ({ title, body, code }) => `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f7f8fa;padding:32px 16px;font-family:'IBM Plex Sans',-apple-system,'Segoe UI',Arial,sans-serif;color:#17191f">
    <table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e4e5e9;border-radius:14px">
      <tr><td style="padding:32px">
        <p style="margin:0 0 24px;padding-left:10px;border-left:2px solid #c8393f;font-size:15px;font-weight:500">Academic</p>
        <h1 style="margin:0 0 12px;font-size:22px;line-height:28px;font-weight:500">${title}</h1>
        ${code ? `<p style="margin:20px 0;font-family:'IBM Plex Mono',Menlo,Consolas,monospace;font-size:32px;letter-spacing:6px;color:#2a5db0">${code}</p>` : ""}
        <p style="margin:0;font-size:15px;line-height:23px;color:#4d5159">${body}</p>
      </td></tr>
    </table>
  </body>
</html>`;

export const sendEmail = async ({ to, subject, ...content }) => {
  if (!transport) {
    outbox.push({ to, subject, ...content });
    if (env.NODE_ENV === "development") {
      console.log(`\n  Email to ${to}: ${subject}${content.code ? `\n  Code: ${content.code}` : ""}\n`);
    }
    return;
  }

  await transport.sendMail({
    from: env.EMAIL_FROM || { name: "Academic", address: env.SMTP_USER },
    to,
    subject,
    text: [content.title, content.code, content.body].filter(Boolean).join("\n\n"),
    html: layout(content),
  });
};
