import LoginView from "@/components/app/LoginView";
import { problemText } from "@/features/auth/authMessages";

export const metadata = { title: "Sign in — longshort.xyz" };

export default async function Page({ searchParams }) {
  const { problem } = await searchParams; // set by /auth/callback when a sign-in could not be finished
  return <LoginView problem={problemText(problem)} />;
}
