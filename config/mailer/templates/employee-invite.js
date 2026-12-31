// Names are user input, so escape them before putting them in the HTML body.
const escapeHtml = (value) => String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export function buildEmployeeInviteEmail({
    email,
    employeeName,
    organizationName,
    rawToken,
    expiresInHours = 48
}) {
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const inviteUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;

    return {
    to: email,
    subject: `You're invited to join ${organizationName}`,
    text: [
      `Hi ${employeeName || "there"},`,
      "",
      `You have been invited to set up your account on ${organizationName}.`,
      `Open this link within ${expiresInHours} hours: ${inviteUrl}`,
      "",
      "Have your NIN, bank account and next of kin details ready.",
    ].join("\n"),
    html: `
      <p>Hi ${escapeHtml(employeeName || "there")},</p>
      <p>You have been invited to set up your account on <strong>${escapeHtml(organizationName)}</strong>.</p>
      <p><a href="${inviteUrl}">Accept invitation &amp; set up your account</a></p>
      <p>Have your NIN, bank account and next of kin details ready.</p>
      <p>This link expires in ${expiresInHours} hours.</p>
    `.trim(),
    meta: { inviteUrl, expiresInHours },
  };
}
 