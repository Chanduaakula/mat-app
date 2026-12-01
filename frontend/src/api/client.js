// Thin fetch wrapper for the MAT API (REST + JSON). Data helpers are added per feature.

const DEFAULT_BASE = 'http://localhost:8000'

export function apiBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE
  return configured.replace(/\/+$/, '') // a trailing slash would produce "//api/..."
}

export class ApiError extends Error {
  constructor(message, { field = null, status = 0, network = false } = {}) {
    super(message)
    this.name = 'ApiError'
    this.field = field
    this.status = status
    this.network = network
  }
}

// Query strings are built only with URLSearchParams so names with spaces or symbols
// (for example "Mary Ann", "A+B", "R&D") are encoded exactly and match exactly.
function buildQuery(params) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null) search.append(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const listMeetings = () => request('/api/meetings')

// `beforeISO` is the viewer's local date as "YYYY-MM-DD".
export const listPreviousMeetings = (beforeISO) =>
  request('/api/meetings', { params: { before: beforeISO } })

export const createMeeting =(payload) =>
  request('/api/meetings', { method: 'POST', body: payload })

export const listTasksByAssignee = (assignee) => request('/api/tasks', { params: { assignee } })

export const updateTaskStatus = (taskId, status) =>
  request(`/api/tasks/${encodeURIComponent(taskId)}`, { method: 'PATCH', body: { status } })

export const getMeeting =(id) => request(`/api/meetings/${encodeURIComponent(id)}`)

export const createTask = (meetingId, payload) =>
  request(`/api/meetings/${encodeURIComponent(meetingId)}/tasks`, { method: 'POST', body: payload })

export async function request(path, { method = 'GET', body, params } = {}) {
  const url = `${apiBaseUrl()}${path}${buildQuery(params)}`
  const options = { method, headers: {} }
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(url, options)
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', {
      network: true,
    })
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    const detail = data && typeof data.detail === 'string' ? data.detail : null
    throw new ApiError(detail || `The server returned an error (${response.status}).`, {
      field: data && typeof data.field === 'string' ? data.field : null,
      status: response.status,
    })
  }
  return data
}
