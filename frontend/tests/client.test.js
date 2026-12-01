import { ApiError, apiBaseUrl, request } from '../src/api/client.js'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function stubFetch(response) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
})

describe('api client', () => {
  it('removes a trailing slash from the base URL', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://example.test/')
    expect(apiBaseUrl()).toBe('https://example.test')
  })

  it('encodes query values exactly (space, plus, ampersand)', async () => {
    const fetchMock = stubFetch(jsonResponse(200, []))
    await request('/api/tasks', { params: { assignee: 'Mary Ann+R&D' } })
    const url = fetchMock.mock.calls[0][0]
    expect(url).toContain('/api/tasks?assignee=')
    const query = new URL(url).searchParams
    expect(query.get('assignee')).toBe('Mary Ann+R&D')
  })

  it('sends JSON bodies with a content type', async () => {
    const fetchMock = stubFetch(jsonResponse(201, { id: '1' }))
    await request('/api/meetings', { method: 'POST', body: { title: 'x' } })
    const [, options] = fetchMock.mock.calls[0]
    expect(options.method).toBe('POST')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(options.body)).toEqual({ title: 'x' })
  })

  it('turns backend errors into ApiError with detail and field', async () => {
    stubFetch(jsonResponse(422, { detail: 'Title is required', field: 'title' }))
    await expect(request('/api/meetings', { method: 'POST', body: {} })).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Title is required',
      field: 'title',
      status: 422,
    })
  })

  it('turns network failures into a readable error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const error = await request('/health').catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.network).toBe(true)
    expect(error.message).toMatch(/Cannot reach the server/)
  })
})
