import { ReactNode } from 'react';
import BottomNav from './BottomNav';

interface LayoutProps {
  children: ReactNode;
  showNav?: boolean;
}

export default function Layout({ children, showNav = true }: LayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <main className={showNav ? 'pb-16' : ''}>{children}</main>
      {showNav && <BottomNav />}
    </div>
  );
}
