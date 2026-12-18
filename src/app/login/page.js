import LoginForm from "@/components/login/LoginForm";
import LoginShowcase from "@/components/login/LoginShowcase";
import { loginFontClass } from "@/components/login/loginFonts";
import styles from "@/components/login/Login.module.css";

export const metadata = { title: "Sign in — longshort.xyz" };

// The login page: the form on the left, a sample of longshort at work on the right.
export default function LoginPage() {
  return (
    <main className={`${styles.page} ${loginFontClass}`}>
      <LoginForm />
      <LoginShowcase />
    </main>
  );
}
