export interface EmailResult {
  sent: boolean
  note?: string
}

export async function sendPharmacyStatusEmail(params: {
  to: string
  pharmacyName: string
  ownerName: string
  status: 'approved' | 'rejected' | 'suspended' | 'reactivated'
  reason?: string
}): Promise<EmailResult> {
  if (typeof window !== 'undefined') {
    return { sent: false, note: 'Email can only be sent from the server.' }
  }

  const apiKey = process.env.RESEND_API_KEY
  const fromAddress = process.env.EMAIL_FROM || 'MedMap <onboarding@resend.dev>'
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

  if (!apiKey) {
    return {
      sent: false,
      note: 'Email delivery is not configured yet (add RESEND_API_KEY). The decision and reason are saved in the pharmacy dashboard.',
    }
  }

  let subject = ''
  let html = ''
  let text = ''

  if (params.status === 'rejected') {
    subject = `Update on your MedMap pharmacy application — ${params.pharmacyName}`
    const safeReason = params.reason || 'Please review your application details and uploaded license.'
    text = `Hello ${params.ownerName},\n\nYour application for ${params.pharmacyName} on MedMap was not approved.\n\nReason: ${safeReason}\n\nYou can sign in to update your details or upload a clearer license document and resubmit: ${appUrl}/pharmacy/login\n\n— MedMap Team`
    html = `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#0f172a;margin:0 0 12px;">Application Review Update</h2>
        <p style="color:#334155;">Hello <strong>${escapeHtml(params.ownerName)}</strong>,</p>
        <p style="color:#334155;">Your application for <strong>${escapeHtml(params.pharmacyName)}</strong> on MedMap was not approved at this time.</p>
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:14px;margin:16px 0;color:#7f1d1d;">
          <strong>Reason:</strong> ${escapeHtml(safeReason)}
        </div>
        <p style="color:#334155;">You can sign in to correct your details or upload a clearer license document and resubmit your application:</p>
        <p><a href="${appUrl}/pharmacy/login" style="display:inline-block;padding:10px 18px;background:#0E7A5F;color:#fff;border-radius:10px;text-decoration:none;font-weight:600;">Sign In &amp; Resubmit</a></p>
        <p style="color:#64748b;font-size:12px;margin-top:24px;">— MedMap Team</p>
      </div>
    `
  } else if (params.status === 'approved' || params.status === 'reactivated') {
    subject = `Your pharmacy is approved on MedMap — ${params.pharmacyName}`
    text = `Hello ${params.ownerName},\n\nGreat news! ${params.pharmacyName} is now ${params.status} and verified on MedMap. You can now sign in and manage your live medicine inventory at ${appUrl}/pharmacy/dashboard.\n\n— MedMap Team`
    html = `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#065f46;margin:0 0 12px;">Pharmacy Verified &amp; Approved</h2>
        <p style="color:#334155;">Hello <strong>${escapeHtml(params.ownerName)}</strong>,</p>
        <p style="color:#334155;"><strong>${escapeHtml(params.pharmacyName)}</strong> is now approved on MedMap. Your pharmacy is visible to customers searching for medicines.</p>
        <p><a href="${appUrl}/pharmacy/dashboard" style="display:inline-block;padding:10px 18px;background:#0E7A5F;color:#fff;border-radius:10px;text-decoration:none;font-weight:600;">Open Pharmacy Dashboard</a></p>
        <p style="color:#64748b;font-size:12px;margin-top:24px;">— MedMap Team</p>
      </div>
    `
  } else {
    subject = `Notice regarding your MedMap pharmacy account — ${params.pharmacyName}`
    const safeReason = params.reason || 'Suspended by an administrator.'
    text = `Hello ${params.ownerName},\n\nYour pharmacy ${params.pharmacyName} has been temporarily suspended on MedMap.\n\nReason: ${safeReason}\n\nPlease contact an administrator for more details.\n\n— MedMap Team`
    html = `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="color:#92400e;margin:0 0 12px;">Pharmacy Account Suspended</h2>
        <p style="color:#334155;">Hello <strong>${escapeHtml(params.ownerName)}</strong>,</p>
        <p style="color:#334155;">Your pharmacy <strong>${escapeHtml(params.pharmacyName)}</strong> has been temporarily suspended and hidden from customer searches.</p>
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:14px;margin:16px 0;color:#78350f;">
          <strong>Reason:</strong> ${escapeHtml(safeReason)}
        </div>
        <p style="color:#64748b;font-size:12px;margin-top:24px;">— MedMap Team</p>
      </div>
    `
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject,
        html,
        text,
      }),
    })

    if (!res.ok) {
      return { sent: false, note: 'Could not deliver notification email right now, but the status was saved.' }
    }
    return { sent: true }
  } catch {
    return { sent: false, note: 'Email service could not be reached, but the status was saved.' }
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
