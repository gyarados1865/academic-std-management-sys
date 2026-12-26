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

/** Titles and texts can hold a name that someone typed. */
const escape = (text) => text.replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`);

const layout = ({ title, body, code }) => `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#e7e4f0;padding:32px 16px;font-family:'IBM Plex Sans',-apple-system,'Segoe UI',Arial,sans-serif;color:#17151e">
    <table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px">
      <tr><td style="padding:32px">
        <p style="margin:0 0 24px;font-size:16px;font-weight:500"><img src="${env.APP_URL}/logo.png" width="40" height="40" alt="" style="vertical-align:middle;margin-right:8px">SMS</p>
        <h1 style="margin:0 0 12px;font-size:22px;line-height:28px;font-weight:500">${escape(title)}</h1>
        ${code ? `<p style="margin:20px 0;font-family:'IBM Plex Mono',Menlo,Consolas,monospace;font-size:32px;letter-spacing:6px;color:#4d40c4">${code}</p>` : ""}
        <p style="margin:0;font-size:15px;line-height:23px;color:#54515f">${escape(body)}</p>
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
    from: env.EMAIL_FROM || { name: "SMS", address: env.SMTP_USER },
    to,
    subject,
    text: [content.title, content.code, content.body].filter(Boolean).join("\n\n"),
    html: layout(content),
  });
};
