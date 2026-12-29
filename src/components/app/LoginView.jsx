'use client';
import { useRouter } from 'next/navigation';
import { HOME } from '@/features/auth/access';
import * as auth from '@/features/auth/browserAuth';
import LoginPage from './LoginPage';

// Connects the designed LoginPage to the accounts (features/auth/browserAuth.js).
export default function LoginView({ mode, problem }) {
  const router = useRouter();
  const enter = () => router.replace(HOME);
  return (
    <LoginPage
      mode={mode}
      problem={problem}
      onGoogle={auth.signInWithGoogle}
      onLogin={async (email, password) => {
        await auth.signInWithPassword(email, password);
        enter();
      }}
      onSignUp={async (email, password) => {
        const inAtOnce = await auth.signUp(email, password);
        if (inAtOnce) enter();
        return inAtOnce;
      }}
      onReset={auth.sendPasswordReset}
      onResend={auth.resendSignUp}
      onNewPassword={async (password) => {
        await auth.setNewPassword(password);
        enter();
      }}
    />
  );
}
