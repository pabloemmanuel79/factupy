import type { ReactNode } from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import './globals.css';

export const metadata = {
  title: 'Facturacion Dashboard',
  description: 'Minimal dashboard',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const hasToken = Boolean(cookies().get('token')?.value);

  return (
    <html lang="es">
      <body>
        <div className="app-shell">
          <header className="app-header">
            <div className="brand">Facturacion</div>
            <nav className="nav">
              {hasToken ? (
                <>
                  <Link href="/invoices">Invoices</Link>
                  <Link className="button-link" href="/logout">
                    Logout
                  </Link>
                </>
              ) : (
                <Link href="/login">Login</Link>
              )}
            </nav>
          </header>
          <main className="app-main">{children}</main>
        </div>
      </body>
    </html>
  );
}
