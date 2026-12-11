import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

export default function MarketingLayout() {
  const location = useLocation();
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#0B1320]">
      <Navbar />
      <main className="flex-1">
        <div className="page-enter" key={location.pathname}>
          <Outlet />
        </div>
      </main>
      <Footer />
    </div>
  );
}
