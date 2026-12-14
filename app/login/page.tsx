import { Suspense } from "react";
import LoginForm from "./LoginForm";

export const metadata = { title: "Log in | Aero Tennis Academy" };

export default function LoginPage() {
  return (
    <main className="band page"><div className="wrap narrow">
      <h2>Log in</h2>
      <p className="mute">New or returning, just enter your email. We will send you a 6-digit code. No password needed.</p>
      <Suspense><LoginForm /></Suspense>
    </div></main>
  );
}
