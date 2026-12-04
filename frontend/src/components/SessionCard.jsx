import PropTypes from 'prop-types'
import JoinSessionButton from './JoinSessionButton'
import DeleteSessionButton from './DeleteSessionButton'
import { getCurrentUserId } from '../utils/auth'

const sessionCardPropTypes = {
  session: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    subject: PropTypes.string.isRequired,
    date: PropTypes.string.isRequired,
    time: PropTypes.string.isRequired,
    place: PropTypes.string,
    onlineLink: PropTypes.string,
    tutorId: PropTypes.string,
    maxSeats: PropTypes.number.isRequired
  }).isRequired,
  onDeleted: PropTypes.func.isRequired
}

function SessionCard({ session, onDeleted }) {
  if (import.meta.env.DEV) {
    PropTypes.checkPropTypes(
      sessionCardPropTypes,
      { session, onDeleted },
      'prop',
      'SessionCard'
    )
  }

  const userId = getCurrentUserId()
  const isOwner = userId && userId === String(session.tutorId)

  return (
    <article className="session-card">
      <h2>{session.subject}</h2>
      <p>Date: {session.date}</p>
      <p>Time: {session.time}</p>
      <p>Location: {session.place || 'Online'}</p>
      <p>Maximum seats: {session.maxSeats}</p>

      {isOwner ? (
        <DeleteSessionButton
          sessionId={session._id}
          onDeleted={onDeleted}
        />
      ) : (
        <JoinSessionButton sessionId={session._id} />
      )}
    </article>
  )
}

SessionCard.propTypes = sessionCardPropTypes

export default SessionCard
