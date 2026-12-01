import { Suspense } from 'react';
import { AuthShell } from '@/components/auth-shell';

export default function SignupPage() {
  return (
    <Suspense>
      <AuthShell mode="signup" />
    </Suspense>
  );
}
