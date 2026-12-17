import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from '../api.ts';
import { switchUser, useUser } from '../session.ts';

export function SiteHeader() {
  const user = useUser();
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
      <Link to="/" className="wordmark"><span>Study</span> planner</Link>
      {user !== undefined && (
        <nav aria-label="Account">
          {user?.email ? (
            <>
              <span className="muted account-email">{user.email}</span>
              <button className="quiet" disabled={logout.isPending} onClick={() => logout.mutate()}>Sign out</button>
            </>
          ) : (
            <>
              <Link className="button quiet" to="/login">Sign in</Link>
              <Link className="button" to="/register">{user ? 'Save your plans' : 'Create account'}</Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
