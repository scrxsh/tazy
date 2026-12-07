import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProfileModal } from './profile-modal';
import { UserPreferencesService } from '../../../core/user/user-preferences.service';
import { AuthServiceFake, buildTestUser, provideAllTazyFakes } from '../../../testing/repositories.fake';

describe(ProfileModal, () => {
  it('muestra información de cuenta/roles y guarda alias visible en preferencias locales', async () => {
    const { userPrefs } = mountProfileModal();

    await expect.poll(() => document.querySelector('form.ng-untouched')).not.toBeNull();
    expect(document.body.textContent ?? '').toContain('admin@tazy.local');
    expect(document.body.textContent ?? '').toContain('ADMIN');

    const aliasInput = document.querySelector('#profile-display-name') as HTMLInputElement;
    aliasInput.value = 'Camila Caja 1';
    aliasInput.dispatchEvent(new Event('input'));

    const form = document.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await expect.poll(() => userPrefs.effectiveDisplayName()).toBe('Camila Caja 1');
    expect(userPrefs.initials()).toBe('CC');
  });
});

function mountProfileModal() {
  localStorage.clear();

  TestBed.configureTestingModule({
    imports: [ProfileModal],
    providers: [
      provideRouter([
        { path: 'dashboard', children: [] },
        { path: 'soporte', children: [] },
        { path: 'login', children: [] },
      ]),
      ...provideAllTazyFakes(),
    ],
  });

  TestBed.inject(AuthServiceFake).configure({
    user: buildTestUser({ username: 'admin', email: 'admin@tazy.local', roles: ['ADMIN'] }),
    token: 'jwt-ok',
  });

  const userPrefs = TestBed.inject(UserPreferencesService);
  TestBed.createComponent(ProfileModal);

  return { userPrefs };
}
