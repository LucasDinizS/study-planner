import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from '../api.ts';
import { useI18n } from '../i18n.tsx';
import { switchUser, useUser } from '../session.ts';

export function SiteHeader() {
  const user = useUser();
  const { t, language, setLanguage } = useI18n();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      navigate('/');
      switchUser(queryClient, null);
    },
  });

  return (
    <header className="site-header">
      <Link to="/" className="wordmark">Folhinha</Link>
      <div className="header-end">
      <div className="languages" role="group" aria-label={t.language}>
        {(['pt', 'en'] as const).map((each) => (
          <button
            key={each}
            className="quiet"
            lang={each}
            aria-pressed={language === each}
            aria-label={each === 'pt' ? 'Português' : 'English'}
            onClick={() => setLanguage(each)}
          >
            {each.toUpperCase()}
          </button>
        ))}
      </div>
      {user !== undefined && (
        <nav aria-label={t.account}>
          {user?.email ? (
            <>
              <span className="muted account-email">{user.email}</span>
              <button className="quiet" disabled={logout.isPending} onClick={() => logout.mutate()}>{t.signOut}</button>
            </>
          ) : (
            <>
              <Link className="button quiet" to="/login">{t.signIn}</Link>
              <Link className="button" to="/register">{user ? t.saveYourPlans : t.createAccount}</Link>
            </>
          )}
        </nav>
      )}
      </div>
    </header>
  );
}
