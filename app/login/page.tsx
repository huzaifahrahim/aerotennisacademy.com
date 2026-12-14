import { Suspense } from "react";
import LoginForm from "./LoginForm";

export const metadata = { title: "Log in | Aero Tennis Academy" };

export default function LoginPage() {
  return (
    <main className="band page"><div className="wrap narrow">
      <h2>Your Aero account</h2>
      <p className="mute">Log in to book sessions, track your package and see your schedule. New here? Create an account in a few seconds.</p>
      <Suspense><LoginForm /></Suspense>
    </div></main>
  );
}
