import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';

const ROUTE_TITLES = {
  '/': 'Dashboard Overview',
  '/pos': 'Point of Sale & Billing (FEFO)',
  '/medicines': 'Medicine Catalog',
  '/batches': 'Batch & Stock Inventory',
  '/expiry': 'Expiry Monitor & Automation',
  '/sales': 'Sales & Invoice History',
  '/purchases': 'Purchase Orders',
  '/suppliers': 'Supplier Management',
  '/customers': 'Customer Management',
  '/notifications': 'Notification Centre',
  '/reports': 'Reports & Financial Analytics',
  '/staff': 'Staff Management',
};

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const pageTitle = ROUTE_TITLES[location.pathname] || 'MediStock';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar onOpenSidebar={() => setSidebarOpen(true)} pageTitle={pageTitle} />
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
