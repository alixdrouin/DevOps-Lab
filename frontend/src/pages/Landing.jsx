import { Link, Navigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { isLoggedIn } from '../utils/auth'

const PREVIEW = [
  { subject: 'Maths', topic: 'Integrals & series', when: 'Wed 20 Jan · 10:00', tutor: 'AD', seats: '5 / 7', color: '#4F46E5' },
  { subject: 'Networks', topic: 'Subnetting practice', when: 'Thu 21 Jan · 14:00', tutor: 'MD', seats: '2 / 6', color: '#0EA5E9' },
  { subject: 'Java', topic: 'OOP before the exam', when: 'Fri 22 Jan · 18:30', tutor: 'CG', seats: '8 / 10', color: '#10B981' }
]

const STEPS = [
  { title: 'Publish', text: 'Strong in a subject? Offer a study session with a date, a place and a number of seats.' },
  { title: 'Join', text: 'Browse upcoming sessions and book your seat in one click. The place is shared once you join.' },
  { title: 'Learn together', text: 'Get a reminder the day before, and an alert if the tutor has to cancel.' }
]

function Landing() {
  if (isLoggedIn()) return <Navigate to="/sessions" replace />

  return (
    <div className="landing">
      <header className="landing-top">
        <Logo />
        <div className="landing-top-actions">
          <Link to="/login" className="btn btn-ghost">Log in</Link>
          <Link to="/register" className="btn btn-primary">Sign up</Link>
        </div>
      </header>

      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">Peer tutoring for students</p>
          <h1>Learn from the students who <span className="highlight">already get it</span>.</h1>
          <p className="hero-lead">
            StudyMatch connects students who are strong in a subject with classmates who need a hand.
            Publish a session or join one in a few clicks.
          </p>
          <div className="hero-actions">
            <Link to="/register" className="btn btn-primary btn-lg">Create an account</Link>
            <Link to="/login" className="btn btn-outline btn-lg">I already have an account</Link>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="blob blob-1" />
          <div className="blob blob-2" />
          {PREVIEW.map((card, index) => (
            <div className={`preview-card preview-${index}`} key={card.subject}>
              <span className="preview-badge" style={{ background: card.color }}>{card.subject[0]}</span>
              <div className="preview-body">
                <strong>{card.subject}</strong>
                <span>{card.topic}</span>
                <small>{card.when}</small>
              </div>
              <div className="preview-side">
                <span className="avatar avatar-sm">{card.tutor}</span>
                <small>{card.seats} seats</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="steps">
        {STEPS.map((step, index) => (
          <article className="step" key={step.title}>
            <span className="step-number">{index + 1}</span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </article>
        ))}
      </section>

      <footer className="landing-footer">StudyMatch · Software Engineering project · ESILV</footer>
    </div>
  )
}

export default Landing
