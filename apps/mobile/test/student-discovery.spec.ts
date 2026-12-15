import { MobileApiClient } from '../src/services/mobile-client';

describe('Student college discovery', () => {
  const previousFetch = global.fetch;
  afterEach(() => { global.fetch = previousFetch; });
  const ok = (data: unknown) => ({ok:true,status:200,json:async () => data}) as Response;

  it('validates comparison size and requests separate college and scholarship resources', async () => {
    const fetcher = jest.fn().mockResolvedValue(ok([]));
    global.fetch = fetcher;
    const client = new MobileApiClient('http://test/api/v1');
    await expect(client.compareColleges(['a','a'])).rejects.toThrow();
    await expect(client.compareColleges(['a','b','c','d','e'])).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
    await client.compareColleges(['a','b','a']);
    await client.getScholarships(2,' STEM & ICT ');
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      'http://test/api/v1/colleges/compare?slugs=a%2Cb','http://test/api/v1/hub/scholarships?page=2&q=STEM%20%26%20ICT',
    ]);
  });

  it('restores the signed-in student and scopes college activity to the bearer session', async () => {
    const client = new MobileApiClient('http://test/api/v1');
    await client.saveTokens('access','refresh');
    const fetcher = jest.fn().mockResolvedValueOnce(ok({id:'student',role:'USER'})).mockResolvedValue(ok([]));
    global.fetch = fetcher;
    await client.restoreSession();
    expect(client.currentUser.id).toBe('student');
    await client.updateCollegeActivity('college',{saved:true});
    expect(fetcher).toHaveBeenLastCalledWith('http://test/api/v1/student/colleges/college', expect.objectContaining({
      method:'PUT', headers:expect.objectContaining({Authorization:'Bearer access'}), body:JSON.stringify({saved:true}),
    }));
    client.offlineCache.saveViewedItem('college','college',{name:'College'});
    await client.logout();
    expect(client.currentUser).toBeNull();
    expect(client.offlineCache.listAllViewed()).toHaveLength(0);
  });

  it('uses one refresh request when simultaneous reads expire', async () => {
    const client=new MobileApiClient('http://test/api/v1');
    await client.saveTokens('old','refresh');
    const fetcher=jest.fn(async (url: string, init:RequestInit) => {
      if (url.endsWith('/auth/refresh')) return ok({accessToken:'new',refreshToken:'rotated'});
      if ((init.headers as Record<string,string>).Authorization === 'Bearer old') return {status:401,ok:false,json:async()=>({})} as Response;
      return ok([]);
    });
    global.fetch=fetcher as typeof fetch;
    await Promise.all([client.getExams(),client.getCollegeActivity()]);
    expect(fetcher.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
    expect(await client.getRefreshToken()).toBe('rotated');
  });
});
