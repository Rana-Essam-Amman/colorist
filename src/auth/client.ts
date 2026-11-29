import { createAuthClient } from "@neondatabase/auth";
import { BetterAuthReactAdapter } from "@neondatabase/auth/react/adapters";

export function createColoristAuthClient(authUrl: string) {
  return createAuthClient(authUrl, {
    adapter: BetterAuthReactAdapter()
  });
}

export type ColoristAuthClient = ReturnType<typeof createColoristAuthClient>;
