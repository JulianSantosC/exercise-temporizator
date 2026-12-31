import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Entre Series · Temporizador de descanso',
  description: 'Cronometra tus descansos y mide el tiempo de tu entrenamiento.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="es-CO"><body>{children}</body></html>;
}
