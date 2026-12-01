import { Link } from 'react-router-dom'
import { buildMonthGrid } from '../utils/dates.js'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Monthly grid. Meetings are grouped by their "YYYY-MM-DD" date string; no Date parsing is
// applied to meeting dates, so a meeting can never move to a neighbouring day.
export default function MonthGrid({ year, month, meetings }) {
  const byDate = new Map()
  for (const meeting of meetings) {
    if (!byDate.has(meeting.date)) byDate.set(meeting.date, [])
    byDate.get(meeting.date).push(meeting)
  }

  return (
    <div className="cal-grid">
      {WEEKDAYS.map((day) => (
        <div key={day} className="cal-head">
          {day}
        </div>
      ))}
      {buildMonthGrid(year, month)
        .flat()
        .map((cell) => (
          <div
            key={cell.iso}
            data-date={cell.iso}
            className={cell.inMonth ? 'cal-cell' : 'cal-cell outside'}
          >
            <span className="day">{cell.day}</span>
            {(byDate.get(cell.iso) || []).map((meeting) => (
              <Link
                key={meeting.id}
                className="cal-meeting"
                to={`/meetings/${meeting.id}`}
                title={meeting.title}
              >
                {meeting.title}
              </Link>
            ))}
          </div>
        ))}
    </div>
  )
}
