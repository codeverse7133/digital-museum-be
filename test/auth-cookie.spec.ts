import { AuthController } from '../src/auth/auth.controller';

describe('HttpOnly cookie authentication contract', () => {
  const service = {
    login: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
  } as any;
  const response = { cookie: jest.fn(), clearCookie: jest.fn() } as any;
  let controller: AuthController;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.API_PREFIX = 'api/v1';
    process.env.COOKIE_SECURE = 'false';
    process.env.COOKIE_SAME_SITE = 'lax';
    controller = new AuthController(service);
  });

  it('sets HttpOnly access/refresh cookies and returns user only on login', async () => {
    const user = { id: 'user-id', email: 'museum@example.test', displayName: 'Museum Admin' };
    service.login.mockResolvedValue({ data: { user }, accessToken: 'access-secret', refreshToken: 'refresh-secret' });
    const body = await controller.login({ email: user.email, password: 'password' } as any, response);
    expect(body).toEqual({ user });
    expect(JSON.stringify(body)).not.toContain('access-secret');
    expect(JSON.stringify(body)).not.toContain('refresh-secret');
    expect(response.cookie).toHaveBeenCalledTimes(2);
    expect(response.cookie).toHaveBeenNthCalledWith(1, 'dm_access', 'access-secret', expect.objectContaining({ httpOnly: true, path: '/api/v1' }));
    expect(response.cookie).toHaveBeenNthCalledWith(2, 'dm_refresh', 'refresh-secret', expect.objectContaining({ httpOnly: true, path: '/api/v1/auth' }));
  });

  it('rotates cookies on refresh without returning either token', async () => {
    const user = { id: 'user-id', email: 'museum@example.test', displayName: 'Museum Admin' };
    service.refresh.mockResolvedValue({ data: { user }, accessToken: 'new-access', refreshToken: 'new-refresh' });
    const body = await controller.refresh({ cookies: { dm_refresh: 'old-refresh' } } as any, response);
    expect(service.refresh).toHaveBeenCalledWith('old-refresh');
    expect(body).toEqual({ user });
    expect(JSON.stringify(body)).not.toContain('new-access');
    expect(JSON.stringify(body)).not.toContain('new-refresh');
  });

  it('clears both cookies on logout', async () => {
    service.logout.mockResolvedValue({ data: { loggedOut: true } });
    const body = await controller.logout({ cookies: { dm_refresh: 'refresh' } } as any, response);
    expect(body).toEqual({ data: { loggedOut: true } });
    expect(response.clearCookie).toHaveBeenCalledWith('dm_access', expect.objectContaining({ path: '/api/v1' }));
    expect(response.clearCookie).toHaveBeenCalledWith('dm_refresh', expect.objectContaining({ path: '/api/v1/auth' }));
  });
});
