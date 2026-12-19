import nodemailer from 'nodemailer'

const testEmails = []

const isTestEnv = () => process.env.VITEST === 'true' || process.env.NODE_ENV === 'test'

const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD)

function createTransporter () {
  const port = Number(process.env.SMTP_PORT || 587)
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD
    }
  })
}

export async function sendResetEmail (email, resetLink) {
  if (isTestEnv()) {
    testEmails.push({ to: email, resetLink })
    return
  }

  if (!isSmtpConfigured()) {
    throw new Error('SMTP email service is not configured')
  }

  await createTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: 'StudyMatch - Reset your password',
    text: `Reset your password using this link:\n${resetLink}\n\nThis link expires in 15 minutes.`
  })
}

// Content of the registration confirmation email
export function buildRegistrationEmail ({ studentName, subject, date, time, endTime, place, onlineLink, tutorName, cancelLink }) {
  const hours = endTime ? `${time} - ${endTime}` : time
  const where = [place, onlineLink].filter(Boolean).join(' / ')
  return {
    subject: `StudyMatch - Registration confirmed: ${subject} on ${date}`,
    text: [
      `Hello ${studentName || ''},`.trim(),
      '',
      'Your registration is confirmed.',
      '',
      `Subject: ${subject}`,
      `Date: ${date}`,
      `Time: ${hours}`,
      `Place or link: ${where || 'to be confirmed by the tutor'}`,
      `Tutor: ${tutorName || 'unknown'}`,
      '',
      'Can no longer attend? Cancel your registration here:',
      cancelLink,
      '',
      'The StudyMatch team'
    ].join('\n')
  }
}

/**
 * Sends the registration confirmation.
 * @returns {'sent'|'logged'|'test'} 'logged' = no SMTP configured, email printed in the server terminal
 */
export async function sendRegistrationConfirmation (data) {
  const { subject, text } = buildRegistrationEmail(data)

  if (isTestEnv()) {
    testEmails.push({ type: 'registration', to: data.to, subject, text, cancelLink: data.cancelLink })
    return 'test'
  }

  if (!isSmtpConfigured()) {
    // Dev mode without SMTP: show the email in the terminal instead of failing
    console.log(`\n[email] SMTP not configured - email not sent, content below\nTo: ${data.to}\nSubject: ${subject}\n\n${text}\n`)
    return 'logged'
  }

  await createTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: data.to,
    subject,
    text
  })
  return 'sent'
}

export function getTestEmails () {
  return [...testEmails]
}

export function clearTestEmails () {
  testEmails.length = 0
}
