'use client';
import { usePathname } from 'next/navigation';

// Renders its children everywhere except the admin area
// (used for the public site footer).
export default function HideOnAdmin({ children }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return null;
  return children;
}
