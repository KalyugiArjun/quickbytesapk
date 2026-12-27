import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Monitor, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Button from './Button';

const AdminLaptopGuard = ({ children }) => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [isLaptop, setIsLaptop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const checkViewport = () => {
      setIsLaptop(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  if (!isLaptop) {
    return (
      <div className="zadmin-laptop-guard">
        <div className="zadmin-laptop-card">
          <div className="zadmin-laptop-icon">
            <Monitor size={36} />
          </div>
          <span className="zadmin-laptop-pill">
            <ShieldAlert size={13} /> LAPTOP VIEW ONLY
          </span>
          <h2>Admin Console Requires a Laptop / Desktop</h2>
          <p>
            Security aur full A-to-Z data control ke liye <strong>TheQuickBites Admin Panel</strong>{' '}
            keval Laptop / Desktop screens (<strong>1024px+</strong>) par hi login aur operate hota hai.
          </p>
          <Button
            variant="primary"
            fullWidth
            icon={LogOut}
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
          >
            Log out &amp; Return to Login
          </Button>
        </div>
      </div>
    );
  }

  return children;
};

export default AdminLaptopGuard;
