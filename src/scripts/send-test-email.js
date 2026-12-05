// Dev-only demo for STUD-21: sends the confirmation email for an existing registration,
// as the registration route (STUD-14) will do right after creating it.
// Usage: node --env-file=.env src/scripts/send-test-email.js <registrationId>
// Without SMTP configured, the email is printed in this terminal.
import { connectDatabase, closeDatabase } from '../config/database.js'
import { notifyRegistrationConfirmed } from '../services/bookings.service.js'

const registrationId = process.argv[2]
if (!registrationId) {
  console.error('Usage: node --env-file=.env src/scripts/send-test-email.js <registrationId>')
  process.exit(1)
}

await connectDatabase()
try {
  const { email, cancelLink } = await notifyRegistrationConfirmed(registrationId)
  console.log(`[email] status: ${email}`)
  console.log(`[email] cancel link (paste it in the Postman variable cancelLink): ${cancelLink}`)
} catch (err) {
  console.error(`[email] ${err.message}`)
  process.exitCode = 1
} finally {
  await closeDatabase()
}
