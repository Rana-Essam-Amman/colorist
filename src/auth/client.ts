import { createInternalNeonAuth } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

export function createColoristAuthClient(authUrl: string) {
  return createInternalNeonAuth(authUrl, {
    adapter: BetterAuthReactAdapter({
      fetchOptions: { credentials: "include" }
    })
  });
}

export type ColoristAuthClient = ReturnType<typeof createColoristAuthClient>;
export type ColoristAuthAdapter = ColoristAuthClient["adapter"];

export async function verifyEmailOtp(
  client: ColoristAuthAdapter,
  input: { email: string; otp: string }
): Promise<void> {
  const result = await client.$fetch("/email-otp/verify-email", {
    method: "POST",
    body: input
  });
  if (result.error) throw result.error;
}

export async function resendEmailVerificationOtp(
  client: ColoristAuthAdapter,
  input: { email: string }
): Promise<void> {
  const result = await client.$fetch("/email-otp/send-verification-otp", {
    method: "POST",
    body: { email: input.email, type: "email-verification" }
  });
  if (result.error) throw result.error;
}
