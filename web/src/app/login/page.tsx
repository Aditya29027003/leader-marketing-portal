import { Suspense } from "react";
import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[380px]">
        <p className="mb-8 text-center font-semibold tracking-tight">Leader Marketing</p>
        <div className="panel p-7">
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-[12px] text-muted">
          For leaderedutech.com, leaderlifesciences.com and leaderhealthcaregroup.com accounts.
        </p>
      </div>
    </main>
  );
}
