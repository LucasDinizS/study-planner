import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { api } from '../api.ts';
import { switchUser, useUser } from '../session.ts';

export function AccountPage({ mode }: { mode: 'login' | 'register' }) {
  const user = useUser();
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
      <h1>{isNew ? <>Keep your <mark>plans</mark></> : <>Welcome <mark>back</mark></>}</h1>
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); submit.mutate(); }}>
        {user && (
          <p>
            {isNew
              ? 'The plans you made as a guest will be saved to your account.'
              : 'The plans you made as a guest will move to your account.'}
          </p>
        )}
        <label>
          <span>Email</span>
          <input type="email" name="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          <span>Password</span>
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
          {isNew && <small id="password-hint">At least 10 characters. A few random words work well.</small>}
        </label>
        {submit.error && <p role="alert" className="notice">{submit.error.message}</p>}
        <button className="primary wide" disabled={submit.isPending}>{isNew ? 'Create account' : 'Sign in'}</button>
        <p className="muted">
          {isNew
            ? <>Already have an account? <Link to="/login">Sign in</Link></>
            : <>New here? <Link to="/register">Create an account</Link></>}
        </p>
      </form>
    </div>
  );
}
