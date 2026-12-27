import { firebaseApp } from '../firebase';
import { useEffect, useState } from 'react';
import { FirebaseError } from 'firebase/app';
import { useAuthStore } from '../StateStore';
import type { User } from '../StateStore';
import useItemBuilderStore from '../StateStore';
import { useVaultStore } from '../lib/vaultStore';
import { handleLogOut } from '../auth/logout';
import { MarkItLogo } from './MarkItLogo';

const BETA_INVITE_CODE =
  (import.meta.env.PUBLIC_BETA_INVITE_CODE as string | undefined) || '';

interface LoginData {
  email: string;
  password: string;
}

interface LoginProps {
  message?: string;
}

const Login: React.FC<LoginProps> = ({ message }) => {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const setSelectedCollection = useItemBuilderStore(
    (state) => state.setSelectedCollection,
  );
  const setDemoUserActive = useVaultStore((state) => state.setDemoUserActive);

  const [signingIn, setSigningIn] = useState(false);
  const [dots, setDots] = useState('');
  const [loginData, setLoginData] = useState<LoginData>({
    email: '',
    password: '',
  });
  const [showModal, setShowModal] = useState(false);
  const [betaPassword, setBetaPassword] = useState('');
  const [betaError, setBetaError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const enterDemoVault = () => {
    setDemoUserActive(true);
    setSelectedCollection('col-b104');
    setUser({
      uid: 'demo-tenant',
      email: 'tenant.b104@markit-demo.com',
      username: 'Hannah Cho (Unit B-104)',
    });
  };

  const validateBetaPassword = () => {
    if (!BETA_INVITE_CODE) {
      setBetaError(
        'Beta invite sign-up is currently disabled. Please use Interactive Demo mode or contact support.',
      );
      return;
    }
    if (betaPassword === BETA_INVITE_CODE) {
      setBetaError(null);
      setShowModal(false);
      signUp();
    } else {
      setBetaError('Incorrect beta password. Please verify or use Interactive Demo mode.');
    }
  };

  async function signUp() {
    setAuthError(null);
    const { createUserWithEmailAndPassword, getAuth } = await import(
      'firebase/auth'
    );
    const auth = getAuth(firebaseApp);

    const userCredential = await createUserWithEmailAndPassword(
      auth,
      loginData.email.trim(),
      loginData.password,
    ).catch((err) => {
      if (err.constructor !== FirebaseError) {
        setAuthError('Unexpected error while creating account.');
        return null;
      }
      if (err.code === 'auth/email-already-in-use') {
        setAuthError('Email is already registered. Try Login instead.');
      } else if (err.code === 'auth/invalid-email') {
        setAuthError('Please enter a valid email address.');
      } else if (err.code === 'auth/weak-password') {
        setAuthError('Password must be at least 6 characters.');
      } else {
        setAuthError(err.message);
      }
      return null;
    });

    if (userCredential && userCredential.user) {
      const userData: User = {
        uid: userCredential.user.uid,
        email: userCredential.user.email,
        username: userCredential.user.displayName,
      };
      setUser(userData);
    }
  }

  async function signIn() {
    setAuthError(null);
    if (!loginData.email.trim() || !loginData.password) {
      setAuthError('Please enter both your email and password.');
      return;
    }
    setSigningIn(true);
    const { signInWithEmailAndPassword, getAuth } = await import(
      'firebase/auth'
    );
    const auth = getAuth(firebaseApp);

    const userCredential = await signInWithEmailAndPassword(
      auth,
      loginData.email.trim(),
      loginData.password,
    ).catch((err) => {
      setSigningIn(false);
      if (err.constructor !== FirebaseError) {
        setAuthError('Unexpected error while signing in.');
        return null;
      }
      if (err.code === 'auth/invalid-email') {
        setAuthError('Invalid email address.');
      } else if (err.code === 'auth/missing-password') {
        setAuthError('Please enter your password.');
      } else if (
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/invalid-credential'
      ) {
        setAuthError('Invalid email or password. Try Interactive Demo Vault below to test immediately.');
      } else if (err.code === 'auth/too-many-requests') {
        setAuthError('Too many failed attempts. Please wait a minute and try again.');
      } else {
        setAuthError(err.message);
      }
      return null;
    });

    if (userCredential && userCredential.user) {
      const userData: User = {
        uid: userCredential.user.uid,
        email: userCredential.user.email,
        username: userCredential.user.displayName,
      };
      setSigningIn(false);
      setUser(userData);
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLoginData((prevData) => ({ ...prevData, [name]: value }));
  };

  useEffect(() => {
    if (signingIn) {
      const intervalId = setInterval(() => {
        setDots((prevDots) => (prevDots.length >= 3 ? '' : prevDots + '.'));
      }, 500);
      return () => clearInterval(intervalId);
    }
  }, [signingIn]);

  if (user && user.uid) {
    return (
      <div className="flex justify-center items-center p-6">
        <button
          type="button"
          onClick={handleLogOut}
          className="px-4 py-2 bg-surface-subtle border border-border text-primary rounded-xl text-xs font-semibold cursor-pointer"
        >
          Logout
        </button>
      </div>
    );
  }

  if (signingIn) {
    return (
      <div className="flex justify-center items-center p-8">
        <div className="text-sm font-semibold text-primary">
          Signing You In{dots}
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-center items-center w-full px-4 py-6">
      <div className="w-full max-w-sm bg-surface border border-border rounded-3xl p-6 shadow-lg space-y-5">
        <div className="text-center space-y-2 flex flex-col items-center">
          <MarkItLogo className="h-12 w-auto text-primary" />
          <span className="inline-block px-3 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-surface-brand text-brand-primary border border-border">
            Private Digital Vault
          </span>
          <h1 className="text-xl font-bold text-primary">Sign in to MarkIt</h1>
          <p className="text-xs text-secondary">
            Catalog storage bins with QR labels, keep items private, or list gear on /shop for 0%-fee rent credits.
          </p>
        </div>

        {message && (
          <div className="p-2.5 rounded-xl bg-warning-background text-warning border border-border text-xs font-medium text-center">
            {message}
          </div>
        )}

        <div className="space-y-3">
          <div className="text-left space-y-1">
            <label className="text-xs font-semibold text-primary">Email</label>
            <input
              type="email"
              name="email"
              placeholder="you@example.com"
              value={loginData.email}
              onChange={handleInputChange}
              className="w-full px-3.5 py-2.5 border border-border rounded-xl bg-surface-subtle text-sm text-primary"
            />
          </div>

          <div className="text-left space-y-1">
            <label className="text-xs font-semibold text-primary">Password</label>
            <input
              type="password"
              name="password"
              placeholder="••••••••"
              minLength={6}
              value={loginData.password}
              onChange={handleInputChange}
              className="w-full px-3.5 py-2.5 border border-border rounded-xl bg-surface-subtle text-sm text-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setBetaError(null);
                setShowModal(true);
              }}
              className="py-2.5 px-3 rounded-xl border border-border bg-surface-subtle hover:bg-surface text-xs font-bold text-primary transition cursor-pointer"
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={signIn}
              className="py-2.5 px-3 rounded-xl bg-action-primary hover:bg-action-primary-hover text-xs font-bold text-on-action-primary transition cursor-pointer"
            >
              Login
            </button>
          </div>

          {authError && (
            <p
              id="login-message"
              className="text-xs font-semibold text-danger bg-danger-background border border-danger rounded-xl px-3 py-2 text-center"
            >
              {authError}
            </p>
          )}
        </div>

        {/* 1-Click Tenant Demo Session */}
        <div className="pt-3 border-t border-border space-y-2.5">
          <button
            type="button"
            onClick={enterDemoVault}
            className="w-full py-2.5 px-3 rounded-xl bg-success-background hover:bg-surface-brand border border-success text-success text-xs font-bold transition cursor-pointer"
          >
            ✨ Explore Interactive Demo Vault (Unit B-104)
          </button>
          <div className="flex items-center justify-between text-xs pt-1">
            <a
              href="/pay"
              className="font-semibold text-brand-primary hover:underline"
            >
              Pay Rent / Gate PIN ▸
            </a>
            <a
              href="/facility"
              className="font-semibold text-secondary hover:text-primary hover:underline"
            >
              Facility CRM ▸
            </a>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-surface text-primary border border-border p-6 rounded-2xl text-center max-w-sm w-full space-y-3 shadow-xl">
            <h2 className="text-lg font-semibold">Closed Beta Access</h2>
            <p className="text-xs text-secondary">
              Enter the beta invite password to create a new Firebase account.
            </p>
            <input
              type="password"
              value={betaPassword}
              onChange={(e) => setBetaPassword(e.target.value)}
              placeholder="Enter Beta Password"
              className="w-full px-4 py-2 border border-border rounded-xl bg-surface-subtle text-sm text-primary"
            />
            {betaError && (
              <p className="text-xs font-semibold text-danger">{betaError}</p>
            )}
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={validateBetaPassword}
                className="px-4 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold cursor-pointer"
              >
                Submit
              </button>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-border bg-surface-subtle text-primary text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
