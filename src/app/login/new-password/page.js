import LoginView from "@/components/app/LoginView";

export const metadata = { title: "New password — Clipscaler" };

// Where the password reset link leads, after /auth/callback has signed the person in (proxy.js lets nobody else open it).
export default function Page() {
  return <LoginView mode="new" />;
}
