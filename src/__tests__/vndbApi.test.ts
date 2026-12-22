import {
  VndbApiError,
  fetchSimilarVNs,
  fetchStaffDetails,
  fetchVndb,
  searchVNsAdvanced,
} from '../api/vndb';

function createMockResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {}
): Response {
  const normalizedHeaders = new Map<string, string>(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  );
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 401 ? 'Unauthorized' : status === 404 ? 'Not Found' : 'OK',
    headers: {
      get: (name: string) => normalizedHeaders.get(name.toLowerCase()) ?? null,
    } as Headers,
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  } as Response;
}

describe('VNDB Kana API v2 client', () => {
  const originalFetch = globalThis.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('retries 429 responses honoring Retry-After and succeeds', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createMockResponse(429, 'rate limited', { 'Retry-After': '0.01' })
      )
      .mockResolvedValueOnce(
        createMockResponse(200, { results: [{ id: 'v2002' }], more: false })
      );

    const res = await fetchVndb<{ id: string }>({
      endpoint: 'vn',
      filters: ['id', '=', 'v2002'],
      fields: 'id',
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.results).toEqual([{ id: 'v2002' }]);
  });

  it('fails immediately on 401 with VndbApiError.isAuthError without retrying', async () => {
    fetchMock.mockResolvedValueOnce(createMockResponse(401, 'bad token'));

    await expect(
      fetchVndb({ endpoint: 'vn', filters: ['id', '=', 'v1'], fields: 'id' })
    ).rejects.toMatchObject({
      name: 'VndbApiError',
      status: 401,
      isAuthError: true,
      isRateLimited: false,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails immediately on 404 with VndbApiError without retrying', async () => {
    fetchMock.mockResolvedValueOnce(createMockResponse(404, 'not found'));

    await expect(
      fetchVndb({ endpoint: 'vn', filters: ['id', '=', 'v999999'], fields: 'id' })
    ).rejects.toBeInstanceOf(VndbApiError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('propagates AbortError cleanly without wrapping it as a network error', async () => {
    const abortErr = new Error('The operation was aborted.');
    abortErr.name = 'AbortError';
    fetchMock.mockRejectedValueOnce(abortErr);

    await expect(
      fetchVndb({ endpoint: 'vn', filters: ['id', '=', 'v1'], fields: 'id' })
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('wraps unexpected fetch failures in VndbApiError with isNetworkError=true', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

    await expect(
      fetchVndb({ endpoint: 'vn', filters: ['id', '=', 'v1'], fields: 'id' })
    ).rejects.toMatchObject({
      name: 'VndbApiError',
      status: 0,
      isNetworkError: true,
    });
  });

  it('builds combined multi-tag include/exclude, release year, and minimum rating filters', async () => {
    fetchMock.mockResolvedValueOnce(
      createMockResponse(200, { results: [], more: false })
    );

    await searchVNsAdvanced({
      query: 'Steins',
      includeTagIds: ['g19', 'g105'],
      excludeTagIds: ['g23', 'g19'], // g19 overlaps includeTagIds and must be ignored in exclude
      minYear: 2010,
      maxYear: 2020,
      minRating: 8.0,
      sort: 'rating',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);

    expect(body.sort).toBe('rating');
    expect(body.reverse).toBe(true);
    expect(body.filters).toEqual([
      'and',
      ['search', '=', 'Steins'],
      ['tag', '=', ['g19', 0, 1.0]],
      ['tag', '=', ['g105', 0, 1.0]],
      ['tag', '!=', 'g23'],
      ['released', '>=', '2010-01-01'],
      ['released', '<=', '2020-12-31'],
      ['rating', '>=', 80],
    ]);
  });

  it('fetchSimilarVNs excludes current VN and falls back to primary tag when intersection is sparse', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createMockResponse(200, { results: [{ id: 'v1' }], more: false })
      )
      .mockResolvedValueOnce(
        createMockResponse(200, {
          results: [{ id: 'v1' }, { id: 'v2' }, { id: 'v3' }, { id: 'v4' }],
          more: false,
        })
      );

    const results = await fetchSimilarVNs('v2002', ['g19', 'g105', 'g2'], 10);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(firstBody.filters).toEqual([
      'and',
      ['id', '!=', 'v2002'],
      ['votecount', '>=', 20],
      ['tag', '=', ['g19', 0, 1.5]],
      ['tag', '=', ['g105', 0, 1.5]],
      ['tag', '=', ['g2', 0, 1.5]],
    ]);

    const secondBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(secondBody.filters).toEqual([
      'and',
      ['id', '!=', 'v2002'],
      ['votecount', '>=', 20],
      ['tag', '=', ['g19', 0, 1.5]],
    ]);
    expect(results).toHaveLength(4);
  });

  it('fetchStaffDetails queries ismain=1 first and falls back to bare id when empty', async () => {
    fetchMock
      .mockResolvedValueOnce(createMockResponse(200, { results: [] }))
      .mockResolvedValueOnce(
        createMockResponse(200, {
          results: [{ id: 's61', aid: 61, ismain: false, name: 'Kana Hanazawa' }],
        })
      );

    const staff = await fetchStaffDetails('s61');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).filters).toEqual([
      'and',
      ['id', '=', 's61'],
      ['ismain', '=', 1],
    ]);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).filters).toEqual([
      'id',
      '=',
      's61',
    ]);
    expect(staff?.name).toBe('Kana Hanazawa');
  });
});
