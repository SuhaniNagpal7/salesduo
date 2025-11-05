import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import './Navbar.css';

const Navbar = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-content">
        {isAuthenticated && (
          <div className="navbar-left">
            <Link to="/products" className="navbar-logo">
              <span className="logo-text">SalesDuo</span>
            </Link>
          </div>
        )}
        <div className="navbar-right">
          {isAuthenticated && user && (
            <span className="navbar-user">
              {user.email}
            </span>
          )}
          {isAuthenticated && (
            <button onClick={handleLogout} className="navbar-logout">
              Logout
            </button>
          )}
          <ThemeToggle />
        </div>
      </div>
    </nav>
  );
};

export default Navbar;

