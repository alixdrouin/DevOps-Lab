import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { buildRegistrationEmail, sendRegistrationConfirmation } from '../src/services/email.service.js'

const mocks = vi.hoisted(() => ({ createTransport: vi.fn(), sendMail: vi.fn() }))
vi.mock('nodemailer', () => ({ default: { createTransport: mocks.createTransport } }))

const originalEnv = { ...process.env }
const data = {
  to: 'bob@t.fr',
  studentName: 'Bob',
  subject: 'Calculus',
  date: '2026-12-07',
  time: '14:00',
  endTime: '16:00',
  place: 'Room B204',
  onlineLink: null,
  tutorName: 'Tutor',
  cancelLink: 'http://localhost:3000/api/registrations/cancel/abc'
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.createTransport.mockReturnValue({ sendMail: mocks.sendMail })
  mocks.sendMail.mockResolvedValue({})
})
afterEach(() => { process.env = { ...originalEnv } })

describe('STUD-21 Registration confirmation email content', () => {
  it('contains subject, date, time, place or link, tutor name and cancel link', () => {
    const { subject, text } = buildRegistrationEmail(data)
    expect(subject).toContain('Calculus')
    for (const part of ['Subject: Calculus', 'Date: 2026-12-07', 'Time: 14:00 - 16:00', 'Place or link: Room B204', 'Tutor: Tutor', data.cancelLink]) {
      expect(text).toContain(part)
    }
  })

  it('prints the email in the terminal when SMTP is not configured (dev)', async () => {
    process.env.VITEST = 'false'
    process.env.NODE_ENV = 'development'
    delete process.env.SMTP_HOST
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    await expect(sendRegistrationConfirmation(data)).resolves.toBe('logged')
    expect(log.mock.calls[0][0]).toContain('Place or link: Room B204')
    expect(mocks.sendMail).not.toHaveBeenCalled()
  })

  it('sends through SMTP when configured', async () => {
    Object.assign(process.env, { VITEST: 'false', NODE_ENV: 'development', SMTP_HOST: 'smtp.x', SMTP_USER: 'u', SMTP_PASSWORD: 'p' })
    await expect(sendRegistrationConfirmation(data)).resolves.toBe('sent')
    expect(mocks.sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: 'bob@t.fr' }))
  })
})
