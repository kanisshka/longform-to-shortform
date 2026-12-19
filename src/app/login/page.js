import LoginForm from "@/components/login/LoginForm";
import { loginFontClass } from "@/components/login/loginFonts";
import styles from "@/components/login/Login.module.css";

export const metadata = { title: "Sign in — longshort.xyz" };

// The login page: just the sign-in form, centred on the page.
export default function LoginPage() {
  return (
    <main className={`${styles.page} ${loginFontClass}`}>
      <LoginForm />
    </main>
  );
}
