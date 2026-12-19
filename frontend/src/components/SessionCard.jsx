import PropTypes from 'prop-types'
import JoinSessionButton from './JoinSessionButton'
import DeleteSessionButton from './DeleteSessionButton'
import { getCurrentUserId } from '../utils/auth'
import { dateParts, initials, subjectColors, timeRange } from '../utils/format'

function SessionCard({ session, onDeleted }) {
  const userId = getCurrentUserId()
  const isOwner = Boolean(userId) && userId === String(session.tutor?.id)
  const [main, light] = subjectColors(session.subject)
  const { day, month, weekday } = dateParts(session.date)
  const remaining = session.remainingSeats ?? session.maxSeats
  const taken = session.maxSeats - remaining
  const fill = session.maxSeats ? Math.round((taken / session.maxSeats) * 100) : 0

  return (
    <article className="session-card">
      <div className="session-banner" style={{ background: `linear-gradient(135deg, ${main}, ${light})` }}>
        <span className="session-letter">{session.subject.slice(0, 2)}</span>
        <div className="date-chip">
          <strong>{day}</strong>
          <span>{month}</span>
        </div>
        {session.academicLevel && <span className="level-chip">{session.academicLevel}</span>}
      </div>

      <div className="session-body">
        <h3>{session.subject}</h3>
        {session.topic && <p className="topic">{session.topic}</p>}

        <ul className="meta">
          <li>{weekday} {day} {month} · {timeRange(session.time, session.endTime)}</li>
          <li>Place shared after you join</li>
        </ul>

        <div className="tutor">
          <span className="avatar avatar-sm" style={{ background: main }}>{initials(session.tutor?.name)}</span>
          <span>{isOwner ? 'You are the tutor' : session.tutor?.name || 'Tutor'}</span>
        </div>

        <div className="seats">
          <div className="seats-bar"><span style={{ width: `${fill}%`, background: main }} /></div>
          <small>{remaining === 0 ? 'Full' : `${remaining} of ${session.maxSeats} seats left`}</small>
        </div>

        {isOwner
          ? <DeleteSessionButton sessionId={session.id} onDeleted={onDeleted} />
          : <JoinSessionButton sessionId={session.id} full={remaining === 0} />}
      </div>
    </article>
  )
}

SessionCard.propTypes = {
  session: PropTypes.shape({
    id: PropTypes.string.isRequired,
    subject: PropTypes.string.isRequired,
    topic: PropTypes.string,
    academicLevel: PropTypes.string,
    date: PropTypes.string.isRequired,
    time: PropTypes.string.isRequired,
    endTime: PropTypes.string,
    tutor: PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string
    }),
    maxSeats: PropTypes.number.isRequired,
    remainingSeats: PropTypes.number
  }).isRequired,
  onDeleted: PropTypes.func.isRequired
}

export default SessionCard
