// App context placeholder
import type { ReactNode } from 'react';

export type AppContextValue = {
  routes: unknown[];
};

export default function AppContext({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
