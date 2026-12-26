import { beforeEach, describe, expect, it } from 'vitest';
import { userDbName } from '../../lib/user-db';
import { LocalDemoAuthClient } from '../../adapters/local-auth-client';

describe('Per-user local persistence naming', () => {
  it('builds distinct, filesystem-safe IndexedDB names per account', () => {
    const a = userDbName('11111111-aaaa-4aaa-8aaa-111111111111');
    const b = userDbName('22222222-bbbb-4bbb-8bbb-222222222222');
    expect(a).toBe('focusmind_u_11111111-aaaa-4aaa-8aaa-111111111111');
    expect(b).not.toBe(a);
    expect(userDbName('weird id/with*chars')).toBe('focusmind_u_weird_id_with_chars');
    expect(userDbName('x'.repeat(200)).length).toBeLessThanOrEqual('focusmind_u_'.length + 80);
  });
});

describe('LocalDemoAuthClient (demo mode adapter)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('registers, signs out, signs back in and updates the profile', async () => {
    const client = new LocalDemoAuthClient();
    const events: Array<string | null> = [];
    const unsubscribe = client.onAuthStateChange((user) => events.push(user?.id ?? null));

    const signUp = await client.signUp({
      fullName: 'Alex Morgan',
      pseudo: 'alex_studies',
      email: 'Alex@Example.com',
      password: 'password123',
    });
    expect(signUp.needsEmailConfirmation).toBe(false);
    expect(signUp.user?.email).toBe('alex@example.com');
    expect(signUp.user?.pseudo).toBe('alex_studies');

    await client.signOut();
    expect(await client.getSession()).toBeNull();
    await expect(client.signIn('alex@example.com', 'wrong')).rejects.toMatchObject({
      code: 'AUTH_INVALID_CREDENTIALS',
    });
    const signedIn = await client.signIn('alex@example.com', 'password123');
    expect(signedIn.fullName).toBe('Alex Morgan');
    const updated = await client.updateFullName('Alex M.');
    expect(updated.fullName).toBe('Alex M.');
    const withPseudo = await client.updatePseudo('alex.m');
    expect(withPseudo.pseudo).toBe('alex.m');
    expect((await client.getSession())?.pseudo).toBe('alex.m');
    expect(events.length).toBeGreaterThanOrEqual(3);
    unsubscribe();
  });

  it('rejects duplicate emails and deletes the demo account', async () => {
    const client = new LocalDemoAuthClient();
    await client.signUp({
      fullName: 'Alex Morgan',
      email: 'alex@example.com',
      password: 'password123',
    });
    await expect(
      client.signUp({ fullName: 'Another', email: 'alex@example.com', password: 'password123' }),
    ).rejects.toMatchObject({ code: 'AUTH_EMAIL_EXISTS' });
    await client.deleteAccount?.();
    expect(await client.getSession()).toBeNull();
    expect(client.kind).toBe('local-demo');
  });
});
