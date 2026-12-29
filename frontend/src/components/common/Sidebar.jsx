import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Store,
  CheckSquare,
  UtensilsCrossed,
  FolderTree,
  Activity,
  CreditCard,
  DollarSign,
  Tag,
  Percent,
  Star,
  AlertCircle,
  Bell,
  FileText,
  BarChart3,
  Shield,
  Key,
  Settings,
  User,
  LogOut,
  Menu,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Badge from './Badge';

const Sidebar = () => {
  const { role, user, restaurant, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Overview & Earnings', icon: LayoutDashboard },
    { to: '/admin/restaurants', label: 'Vendors & Drag Priority', icon: Store },
    { to: '/admin/vendor-approvals', label: 'Vendor Approvals', icon: CheckSquare },
    { to: '/admin/food-management', label: 'HomePage Food Control', icon: UtensilsCrossed },
    { to: '/admin/categories', label: 'Categories Order', icon: FolderTree },
    { to: '/admin/orders', label: 'All Live Orders', icon: Activity },
    { to: '/admin/payments', label: 'Payments & Ledger', icon: CreditCard },
    { to: '/admin/coupons', label: 'Coupons & Deals', icon: Tag },
    { to: '/admin/users', label: 'Users & Wallets', icon: Users },
    { to: '/admin/reviews-complaints', label: 'Feedbacks & Reviews', icon: Star },
    { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
    { to: '/admin/settings', label: 'Site Control & Broadcast', icon: Settings }
  ];

  // Vendor Portal Links
  const vendorLinks = [
    { to: '/vendor/dashboard', label: 'Kitchen Overview', icon: LayoutDashboard },
    { to: '/vendor/orders', label: 'Order Pipeline', icon: Activity },
    { to: '/vendor/menu', label: 'Menu Catalog', icon: UtensilsCrossed },
    { to: '/vendor/earnings', label: 'Earnings & Payouts', icon: DollarSign },
    { to: '/vendor/reviews', label: 'Customer Reviews', icon: Star },
    { to: '/vendor/settings', label: 'Kitchen Profile', icon: Settings }
  ];

  const links = role === 'admin' ? adminLinks : vendorLinks;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <>
      {/* Mobile Drawer Toggle Button */}
      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="sidebar-mobile-toggle"
        style={{
          position: 'fixed',
          top: '76px',
          left: '12px',
          zIndex: 9999,
          backgroundColor: '#E23744',
          color: '#FFFFFF',
          border: 'none',
          borderRadius: '8px',
          padding: '8px',
          cursor: 'pointer',
          display: 'none',
          boxShadow: '0 4px 12px rgba(28, 28, 28, 0.14)'
        }}
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar Container */}
      <aside
        className={`dashboard-sidebar ${mobileOpen ? 'open' : ''}`}
        style={{
          position: 'sticky',
          top: '64px',
          alignSelf: 'flex-start',
          width: '256px',
          height: 'calc(100vh - 64px)',
          backgroundColor: '#FFFFFF',
          borderRight: '1px solid #EAE6DC',
          padding: '16px 12px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flexShrink: 0,
          overflowY: 'auto'
        }}
      >
        <div>
          {/* Header pill */}
          <div
            style={{
              padding: '12px',
              backgroundColor: '#123524',
              border: '1px solid rgba(255, 138, 0, 0.3)',
              borderRadius: '14px',
              marginBottom: '16px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span style={{ fontSize: '10px', color: '#FF8A00', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {role === 'admin' ? 'Laptop Console' : 'Vendor Portal'}
              </span>
              <Badge variant={role}>{role}</Badge>
            </div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {role === 'vendor' ? (restaurant?.name || user?.name || 'My Kitchen') : 'TheQuickBites Admin'}
            </div>
          </div>

          {/* Links list */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {links.map((link, idx) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={idx}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  style={({ isActive }) => ({
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                    textDecoration: 'none',
                    backgroundColor: isActive ? '#FDF0F1' : 'transparent',
                    color: isActive ? '#E23744' : '#666666',
                    borderLeft: isActive ? '3px solid #E23744' : '3px solid transparent'
                  })}
                >
                  <Icon size={16} />
                  <span>{link.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Logout item */}
        <div style={{ borderTop: '1px solid #EDEDED', paddingTop: '12px', marginTop: '16px' }}>
          <button
            onClick={handleLogout}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '9px 12px',
              borderRadius: '8px',
              backgroundColor: 'transparent',
              border: 'none',
              color: '#E23744',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
