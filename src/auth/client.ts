import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

export function createColoristAuthClient(authUrl: string) {
  return createAuthClient(authUrl, {
    adapter: BetterAuthReactAdapter({
      fetchOptions: { credentials: "include" }
    })
  });
}

export type ColoristAuthClient = ReturnType<typeof createColoristAuthClient>;
