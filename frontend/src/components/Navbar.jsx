import React, { useState, useEffect } from 'react';
import { Compass, Menu, X, ArrowRight, ShieldCheck, Sparkles, MapPin, User, LogOut, GraduationCap, Briefcase, Building2, Bell } from 'lucide-react';
import { api } from '../services/api';

export function Navbar({ currentUser, onLogout, onOpenAuth, onOpenListPlace, onOpenProviderDashboard, onOpenProfile, onNavigateSection }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      setUnreadCount(0);
      setNotifOpen(false);
      return;
    }
    api.getMyNotifications()
      .then((res) => {
        setNotifications(res.data || []);
        setUnreadCount(res.unread_count || 0);
      })
      .catch(() => {});
  }, [currentUser]);

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const navLinks = [
    { name: 'Stays', target: 'stays' },
    { name: 'Mess & Food', target: 'food' },
    { name: 'Budget', target: 'budget' },
    { name: 'Roommates', target: 'roommates' },
    { name: 'Community', target: 'community' },
    { name: 'Starter Kit', target: 'essentials' },
  ];

  const handleLinkClick = (target) => {
    onNavigateSection(target);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 px-4 sm:px-6 lg:px-10 py-3.5 backdrop-blur-md bg-[#FAF8F5]/85 border-b border-black/[0.06] transition-all duration-300">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand Logo */}
        <div 
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="flex items-center gap-2 cursor-pointer group select-none"
        >
          <div className="relative w-9 h-9 rounded-xl bg-[#121417] flex items-center justify-center text-white font-bold tracking-tight shadow-sm transition-transform duration-200 group-hover:scale-105">
            <span className="font-display text-lg text-white">N</span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#D2FC00] absolute -top-1 -right-1 ring-2 ring-[#FAF8F5] animate-pulse"></span>
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-extrabold tracking-tight font-display text-[#121417]">NearU</span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[#D2FC00] text-black">
                Indore
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1 bg-stone-200/50 p-1 rounded-full border border-black/[0.04]">
          {navLinks.map((item) => (
            <button
              key={item.name}
              onClick={() => handleLinkClick(item.target)}
              className="px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:text-black rounded-full hover:bg-white transition-all duration-150 cursor-pointer"
            >
              {item.name}
            </button>
          ))}
          <button
            onClick={() => {
              if (currentUser && onOpenProviderDashboard) {
                onOpenProviderDashboard();
              } else {
                onOpenListPlace();
              }
            }}
            className="px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:text-black rounded-full hover:bg-white transition-all duration-150 flex items-center gap-1 cursor-pointer"
          >
            <span>{currentUser ? 'Owner Hub' : 'For Owners'}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          </button>
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          {currentUser ? (
            <div className="flex items-center gap-2 bg-stone-100 p-1.5 rounded-2xl border border-stone-200 relative">
              <button
                type="button"
                onClick={() => onOpenProfile && onOpenProfile('for_you')}
                title="Open Profile, Saved Places & Collections"
                className="flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-stone-50 rounded-xl shadow-xs cursor-pointer transition-colors"
              >
                {currentUser.avatar_url ? (
                  <img src={currentUser.avatar_url} alt="" className="w-4 h-4 rounded-full object-cover" />
                ) : currentUser.user_type === 'working' ? (
                  <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                ) : (
                  <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <span className="text-xs font-extrabold text-stone-900 truncate max-w-[110px]">
                  {currentUser.name || currentUser.username}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                title="Notifications"
                className="relative p-1.5 hover:bg-stone-200 rounded-xl text-stone-700 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 w-72 bg-white rounded-2xl border border-stone-200 shadow-xl p-3 space-y-2 z-50">
                  <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                    <span className="text-xs font-extrabold text-stone-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button type="button" onClick={handleMarkAllRead} className="text-[11px] font-bold text-stone-500 hover:text-black underline cursor-pointer">
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-stone-500 py-2 text-center">No notifications yet.</p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto space-y-1.5">
                      {notifications.slice(0, 6).map((n) => (
                        <div key={n.id} className={`p-2 rounded-xl text-[11px] ${n.is_read ? 'bg-stone-50' : 'bg-[#D2FC00]/25'}`}>
                          <span className="font-bold text-stone-900 block">{n.title}</span>
                          <span className="text-stone-600">{n.message}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {onOpenProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onOpenProfile('activity_privacy');
                      }}
                      className="w-full py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-800 cursor-pointer"
                    >
                      View All in Profile
                    </button>
                  )}
                </div>
              )}

              {onOpenProviderDashboard && (
                <button
                  onClick={onOpenProviderDashboard}
                  title="Manage Listings & Enquiries"
                  className="px-2.5 py-1 rounded-xl bg-stone-900 text-[#D2FC00] text-[11px] font-bold cursor-pointer"
                >
                  My Listings
                </button>
              )}
              <button
                onClick={onLogout}
                title="Log out"
                className="p-1.5 hover:bg-stone-200 rounded-xl text-stone-600 hover:text-rose-600 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <button
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 text-sm font-semibold text-stone-800 hover:text-black transition-colors rounded-full hover:bg-stone-200/60 cursor-pointer"
              >
                Login
              </button>
              <button
                onClick={() => onOpenAuth('register')}
                className="px-5 py-2.5 text-sm font-bold bg-[#121417] text-white hover:bg-black rounded-full shadow-sm hover:shadow-md transition-all duration-200 flex items-center gap-1.5 group cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4 text-[#D2FC00] group-hover:translate-x-1 transition-transform" />
              </button>
            </>
          )}
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex md:hidden items-center gap-2">
          {currentUser ? (
            <button
              type="button"
              onClick={() => onOpenProfile && onOpenProfile('for_you')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-200 text-xs font-bold cursor-pointer"
            >
              <span>{(currentUser.name || currentUser.username || 'User').split(' ')[0]}</span>
              {unreadCount > 0 && (
                <span className="px-1.5 rounded-full bg-rose-600 text-white text-[9px]">{unreadCount}</span>
              )}
            </button>
          ) : (
            <button
              onClick={() => onOpenAuth('register')}
              className="px-3 py-1.5 text-xs font-bold bg-[#121417] text-white rounded-full flex items-center gap-1"
            >
              <span>Start</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#D2FC00]" />
            </button>
          )}

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl bg-stone-200/60 hover:bg-stone-200 text-stone-900 transition-colors"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-3 pt-3 border-t border-black/[0.06] flex flex-col gap-2 pb-2 animate-in fade-in slide-in-from-top-2 duration-200">
          {navLinks.map((item) => (
            <button
              key={item.name}
              onClick={() => handleLinkClick(item.target)}
              className="w-full text-left px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-white rounded-xl transition-colors"
            >
              {item.name}
            </button>
          ))}
          {currentUser && onOpenProfile && (
            <button
              type="button"
              onClick={() => {
                onOpenProfile('for_you');
                setMobileMenuOpen(false);
              }}
              className="w-full text-left px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-white rounded-xl transition-colors flex items-center justify-between"
            >
              <span>My Profile &amp; Collections</span>
              <User className="w-4 h-4 text-stone-600" />
            </button>
          )}
          <button
            onClick={() => {
              if (currentUser && onOpenProviderDashboard) {
                onOpenProviderDashboard();
              } else {
                onOpenListPlace();
              }
              setMobileMenuOpen(false);
            }}
            className="w-full text-left px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-white rounded-xl transition-colors flex items-center justify-between"
          >
            <span>For Owners & Landlords</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
              {currentUser ? 'Owner Hub' : 'List Free'}
            </span>
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={() => {
                onLogout();
                setMobileMenuOpen(false);
              }}
              className="w-full text-left px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 rounded-xl transition-colors flex items-center justify-between"
            >
              <span>Log Out</span>
              <LogOut className="w-4 h-4" />
            </button>
          ) : (
            <div className="flex gap-2 pt-2 border-t border-black/[0.04]">
              <button
                onClick={() => {
                  onOpenAuth('login');
                  setMobileMenuOpen(false);
                }}
                className="flex-1 py-2.5 text-sm font-semibold text-stone-800 bg-stone-200/70 rounded-xl"
              >
                Login
              </button>
              <button
                onClick={() => {
                  onOpenAuth('register');
                  setMobileMenuOpen(false);
                }}
                className="flex-1 py-2.5 text-sm font-bold bg-[#121417] text-white rounded-xl flex items-center justify-center gap-1"
              >
                <span>Get Started</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#D2FC00]" />
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
