const env = require('../config/env');
const { isSmtpConfigured, createTransporter } = require('../config/mailer');

async function sendExpiryDigest(alerts = []) {
  if (!alerts.length) {
    return { sent: false, reason: 'No new alerts to email' };
  }

  if (!isSmtpConfigured()) {
    console.info('[EmailService] SMTP environment variables not configured; skipping email dispatch.');
    return { sent: false, reason: 'SMTP not configured' };
  }

  const transporter = createTransporter();
  const lines = alerts.map(
    (a) => `- [${a.type}] ${a.title}: ${a.message}`
  );

  const htmlRows = alerts
    .map(
      (a) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;">${a.type}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#1e293b;">${a.title}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;">${a.message}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:680px;margin:0 auto;color:#0f172a;">
      <h2 style="color:#0f172a;border-bottom:2px solid #0284c7;padding-bottom:8px;">
        MediStock Automated Expiry & Inventory Alert
      </h2>
      <p style="color:#475569;">The scheduled pharmacy inventory monitor detected ${alerts.length} new alert(s):</p>
      <table style="width:100%;border-collapse:collapse;background:#ffffff;border:1px solid #e2e8f0;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="text-align:left;padding:8px 12px;border-bottom:1px solid #cbd5e1;">Type</th>
            <th style="text-align:left;padding:8px 12px;border-bottom:1px solid #cbd5e1;">Alert</th>
            <th style="text-align:left;padding:8px 12px;border-bottom:1px solid #cbd5e1;">Details</th>
          </tr>
        </thead>
        <tbody>${htmlRows}</tbody>
      </table>
      <p style="margin-top:16px;font-size:12px;color:#64748b;">
        Automated notification from MediStock Pharmacy Management System.
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: env.smtp.from,
      to: env.smtp.alertRecipient,
      subject: `[MediStock Alert] ${alerts.length} Expiry / Stock Notification(s)`,
      text: `MediStock Automated Alerts:\n\n${lines.join('\n')}`,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error('[EmailService] Failed to send alert email:', error.message);
    return { sent: false, reason: error.message };
  }
}

module.exports = {
  sendExpiryDigest,
};
