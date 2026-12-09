import { describe, expect, it } from 'vitest';
import { getApiBaseUrl, getBackendDocsUrl } from '../api/endpoints';

describe('production frontend configuration', () => {
  it('uses a stable API base URL and derives backend docs without a duplicate slash', () => {
    const api = getApiBaseUrl();
    expect(api).toMatch(/\/api\/v1$/);
    expect(api).not.toMatch(/\/$/);
    expect(getBackendDocsUrl()).toMatch(/\/docs$/);
  });
});
