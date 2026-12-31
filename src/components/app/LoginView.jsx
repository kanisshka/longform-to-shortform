'use client';
import { useRouter } from 'next/navigation';
import LoginPage from './LoginPage';

/*
  Connects the designed LoginPage to the app. Sign-in is not built yet (there are no accounts): Google opens the dashboard,
  and the email button says so instead of pretending a link was sent.
*/
function noEmailYet() {
  throw new Error('Signing in isn’t switched on yet.');
}

export default function LoginView() {
  const router = useRouter();
  return <LoginPage onGoogle={() => router.push('/dashboard')} onEmailLink={noEmailYet} helpEmail="ritikagotwal@gmail.com" />;
}
