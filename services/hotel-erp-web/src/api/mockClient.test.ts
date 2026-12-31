import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { api } from './index';
import { setPreviewState } from './previewState';

describe('mock API client', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setPreviewState('data');
  });

  afterEach(() => {
    setPreviewState('data');
  });

  it('authenticates with the demo user and clears the session on logout', async () => {
    const signedInUser = await api.login({
      email: 'ahmad.mansour@amgrandhotel.com',
      password: 'hotel-demo',
    });

    expect(signedInUser.name).toBe('أحمد منصور');
    expect((await api.getCurrentUser())?.id).toBe(signedInUser.id);
    await api.logout();
    expect(await api.getCurrentUser()).toBeNull();
  });

  it('creates an account through the seam and rejects duplicate emails', async () => {
    const account = {
      name: 'Lina Farah',
      propertyName: 'Amman Grand Hotel',
      email: 'lina@example.com',
      password: 'secure-pass',
    };
    await api.createAccount(account);
    await expect(api.createAccount(account)).rejects.toThrow(/already registered|مسجل بالفعل/i);
  });

  it('exposes empty and error preview states through data methods', async () => {
    setPreviewState('empty');
    expect(await api.listReservations()).toEqual([]);

    setPreviewState('error');
    await expect(api.getDashboardData()).rejects.toThrow(/تعذر تحميل البيانات/);
  });
});
