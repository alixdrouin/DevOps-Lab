import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'

function Logo({ to = '/', light = false }) {
  return (
    <Link to={to} className={light ? 'logo logo-light' : 'logo'}>
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <rect width="34" height="34" rx="10" fill="#4F46E5" />
        <path d="M9 13.5 17 9l8 4.5-8 4.5-8-4.5Z" fill="#fff" />
        <path d="M12 16.5v4.2c0 1.6 2.2 3.3 5 3.3s5-1.7 5-3.3v-4.2l-5 2.8-5-2.8Z" fill="#C7D2FE" />
      </svg>
      <span>StudyMatch</span>
    </Link>
  )
}

Logo.propTypes = {
  to: PropTypes.string,
  light: PropTypes.bool
}

export default Logo
