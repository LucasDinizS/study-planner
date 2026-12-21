import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { api } from '../api.ts';
import { errorText, useI18n } from '../i18n.tsx';
import { switchUser, useUser } from '../session.ts';

export function AccountPage({ mode }: { mode: 'login' | 'register' }) {
  const user = useUser();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const isNew = mode === 'register';

  const submit = useMutation({
    mutationFn: () => api[mode]({ email, password }),
    onSuccess: (signedIn) => {
      switchUser(queryClient, signedIn);
      navigate('/', { replace: true });
    },
  });

  if (user?.email) return <Navigate to="/" replace />;

  return (
    <div className="account">
      <h1>{isNew ? t.keepYourPlans : t.welcomeBack}</h1>
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); submit.mutate(); }}>
        {user && (
          <p>
            {isNew ? t.guestSaved : t.guestMoved}
          </p>
        )}
        <label>
          <span>{t.email}</span>
          <input type="email" name="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          <span>{t.password}</span>
          <input
            type="password"
            name="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            required
            minLength={isNew ? 10 : undefined}
            maxLength={200}
            aria-describedby={isNew ? 'password-hint' : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {isNew && <small id="password-hint">{t.passwordHint}</small>}
        </label>
        {submit.error && <p role="alert" className="notice">{errorText(t, submit.error)}</p>}
        <button className="primary wide" disabled={submit.isPending}>{isNew ? t.createAccount : t.signIn}</button>
        <p className="muted">
          {isNew
            ? <>{t.haveAccount} <Link to="/login">{t.signIn}</Link></>
            : <>{t.newHere} <Link to="/register">{t.createAnAccount}</Link></>}
        </p>
      </form>
    </div>
  );
}
