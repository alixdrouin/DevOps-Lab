import PropTypes from 'prop-types'
import JoinSessionButton from './JoinSessionButton'
import DeleteSessionButton from './DeleteSessionButton'
import { getCurrentUserId } from '../utils/auth'

const sessionCardPropTypes = {
  session: PropTypes.shape({
    id: PropTypes.string.isRequired,
    subject: PropTypes.string.isRequired,
    date: PropTypes.string.isRequired,
    time: PropTypes.string.isRequired,
    tutor: PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string
    }),
    maxSeats: PropTypes.number.isRequired,
    remainingSeats: PropTypes.number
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
  const isOwner = userId && userId === String(session.tutor?.id)

  return (
    <article className="session-card">
      <h2>{session.subject}</h2>
      <p>Date: {session.date}</p>
      <p>Time: {session.time}</p>
      {session.tutor?.name && <p>Tutor: {session.tutor.name}</p>}
      <p>Location: shared after registration</p>
      <p>Seats left: {session.remainingSeats ?? session.maxSeats} / {session.maxSeats}</p>

      {isOwner ? (
        <DeleteSessionButton
          sessionId={session.id}
          onDeleted={onDeleted}
        />
      ) : (
        <JoinSessionButton sessionId={session.id} />
      )}
    </article>
  )
}

SessionCard.propTypes = sessionCardPropTypes

export default SessionCard
