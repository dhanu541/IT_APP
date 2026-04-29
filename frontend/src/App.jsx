import { Fragment, useState, useEffect } from 'react';
import { format, addDays, addWeeks, isSameDay, parseISO } from 'date-fns';
import { 
  Calendar, 
  MapPin, 
  Users, 
  Clock, 
  X, 
  ChevronLeft, 
  ChevronRight,
  Monitor,
  Pencil,
  Camera,
  Mic,
  Volume2,
  Video,
  Laptop,
  Crosshair,
  CalendarDays,
  Building2,
  Check,
  LogOut,
  User,
  AlertCircle,
  ClipboardList,
  CheckCircle,
  XCircle,
  ShieldCheck,
  RefreshCw,
  Search,
  Bell
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

const EQUIPMENT_OPTIONS = [
  { id: 'projector', name: 'Projector', icon: Monitor },
  { id: 'whiteboard', name: 'Whiteboard', icon: Pencil },
  { id: 'camera', name: 'Camera', icon: Camera },
  { id: 'microphone', name: 'Microphone', icon: Mic },
  { id: 'speaker', name: 'Speakers', icon: Volume2 },
  { id: 'video_conferencing', name: 'Video Conferencing', icon: Video },
  { id: 'laptop', name: 'Laptop', icon: Laptop },
  { id: 'pointer', name: 'Laser Pointer', icon: Crosshair }
];

const VENUE_COLORS = [
  { start: '#6366f1', end: '#8b5cf6' },
  { start: '#ec4899', end: '#f472b6' },
  { start: '#14b8a6', end: '#2dd4bf' },
  { start: '#f59e0b', end: '#fbbf24' }
];

const STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Approved',
  cancelled: 'Rejected'
};

const BOOKING_TIME_SLOTS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

const roundUpToNextHour = (date) => {
  const next = new Date(date);
  if (next.getMinutes() > 0 || next.getSeconds() > 0 || next.getMilliseconds() > 0) {
    next.setHours(next.getHours() + 1, 0, 0, 0);
  } else {
    next.setMinutes(0, 0, 0);
  }
  return format(next, 'HH:mm');
};

const getTodayDateString = () => format(new Date(), 'yyyy-MM-dd');

const isTimeRangeFree = (bookingsForDay, startTime, endTime) => !bookingsForDay.some(
  booking => booking.status !== 'cancelled' && booking.startTime < endTime && booking.endTime > startTime
);

function NotificationBell({ notifications, onRefresh }) {
  const [open, setOpen] = useState(false);
  const unreadCount = notifications.filter(notification => !notification.isRead).length;

  const markAllRead = async () => {
    const token = localStorage.getItem('token');
    try {
      await fetch(`${API_BASE}/notifications/read`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && unreadCount > 0) {
      markAllRead();
    }
  };

  return (
    <div className="notification-wrap">
      <button className="notification-btn" onClick={handleToggle} aria-label="Open notifications">
        <Bell size={18} />
        {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
      </button>
      {open && (
        <div className="notification-panel fade-in">
          <div className="notification-panel-header">
            <strong>Notifications</strong>
            <button onClick={onRefresh}>Refresh</button>
          </div>
          {notifications.length === 0 ? (
            <div className="notification-empty">No notifications yet.</div>
          ) : (
            <div className="notification-list">
              {notifications.slice(0, 8).map(notification => (
                <div key={notification._id} className={`notification-item ${notification.isRead ? '' : 'unread'}`}>
                  <strong>{notification.title}</strong>
                  <p>{notification.message}</p>
                  <span>{format(parseISO(notification.createdAt), 'MMM d, h:mm a')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Login({ accountType = 'faculty', onLogin, onSwitchToRegister, onSwitchAccountType }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Login failed');
      if (data.user.role !== accountType) {
        throw new Error(`Please use the ${data.user.role === 'admin' ? 'admin' : 'faculty'} login for this account.`);
      }
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="bg-decoration">
        <div className="bg-circle bg-circle-1" />
        <div className="bg-circle bg-circle-2" />
      </div>
      <div className="login-card">
        <div className="login-header">
          <h1 className="login-title">Welcome Back</h1>
          <p className="login-subtitle">{accountType === 'admin' ? 'Admin login for approvals and cancellations' : 'Faculty login to book venue facilities'}</p>
        </div>
        <div className="auth-role-switch">
          <button type="button" className={`role-switch-btn ${accountType === 'faculty' ? 'active' : ''}`} onClick={() => onSwitchAccountType('faculty')}>Faculty Login</button>
          <button type="button" className={`role-switch-btn ${accountType === 'admin' ? 'active' : ''}`} onClick={() => onSwitchAccountType('admin')}>Admin Login</button>
        </div>
        {error && <div className="error-message">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input type="email" className="form-input" placeholder="your.email@school.edu" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input type="password" className="form-input" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="submit-btn" disabled={loading}>{loading ? 'Signing in...' : accountType === 'admin' ? 'Sign In as Admin' : 'Sign In'}</button>
        </form>
        <p className="login-footer">Don't have an account? <button onClick={onSwitchToRegister} className="link-btn">Register here</button></p>
      </div>
    </div>
  );
}

function Register({ accountType = 'faculty', onLogin, onSwitchToLogin, onSwitchAccountType }) {
  const [formData, setFormData] = useState({ name: '', email: '', password: '', department: '', mobileNumber: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, role: accountType })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Registration failed');
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="bg-decoration">
        <div className="bg-circle bg-circle-1" />
        <div className="bg-circle bg-circle-2" />
      </div>
      <div className="login-card">
        <div className="login-header">
          <h1 className="login-title">Create Account</h1>
          <p className="login-subtitle">{accountType === 'admin' ? 'Register an admin account for request review' : 'Register to book venue facilities'}</p>
        </div>
        <div className="auth-role-switch">
          <button type="button" className={`role-switch-btn ${accountType === 'faculty' ? 'active' : ''}`} onClick={() => onSwitchAccountType('faculty')}>Faculty Register</button>
          <button type="button" className={`role-switch-btn ${accountType === 'admin' ? 'active' : ''}`} onClick={() => onSwitchAccountType('admin')}>Admin Register</button>
        </div>
        {error && <div className="error-message">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input type="text" className="form-input" placeholder="Dr. John Smith" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} required />
          </div>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input type="email" className="form-input" placeholder="your.email@school.edu" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} required />
          </div>
          <div className="form-group">
            <label className="form-label">Department</label>
            <input type="text" className="form-input" placeholder="Computer Science" value={formData.department} onChange={(e) => setFormData({...formData, department: e.target.value})} required />
          </div>
          <div className="form-group">
            <label className="form-label">Mobile Number</label>
            <input type="tel" className="form-input" placeholder="9876543210" value={formData.mobileNumber} onChange={(e) => setFormData({...formData, mobileNumber: e.target.value})} required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input type="password" className="form-input" placeholder="Create a password" value={formData.password} onChange={(e) => setFormData({...formData, password: e.target.value})} required />
          </div>
          <button type="submit" className="submit-btn" disabled={loading}>{loading ? 'Creating account...' : accountType === 'admin' ? 'Register Admin' : 'Register'}</button>
        </form>
        <p className="login-footer">Already have an account? <button onClick={onSwitchToLogin} className="link-btn">Sign in here</button></p>
      </div>
    </div>
  );
}

function AdminDashboard({ user, onLogout, notifications, onRefreshNotifications }) {
  const [bookings, setBookings] = useState([]);
  const [activeTab, setActiveTab] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchAdminBookings();
  }, []);

  const fetchAdminBookings = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/admin/bookings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load booking requests');
      setBookings(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const updateBookingStatus = async (bookingId, status) => {
    try {
      setMessage(null);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/admin/bookings/${bookingId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update booking');
      setBookings(prev => prev.map(booking => booking._id === data._id ? data : booking));
      setMessage(status === 'confirmed' ? 'Booking approved successfully.' : 'Booking rejected successfully.');
    } catch (err) {
      setError(err.message);
    }
  };

  const pendingCount = bookings.filter(b => b.status === 'pending').length;
  const confirmedCount = bookings.filter(b => b.status === 'confirmed').length;
  const visibleBookings = bookings.filter(booking => {
    const matchesTab = activeTab === 'all' ? true : booking.status === activeTab;
    const searchableText = [
      booking.venue?.name,
      booking.venue?.location,
      booking.user?.name || booking.facultyName,
      booking.user?.department,
      booking.purpose,
      booking.amenityRequest,
      booking.notes
    ].filter(Boolean).join(' ').toLowerCase();
    return matchesTab && searchableText.includes(searchTerm.toLowerCase());
  });

  return (
    <div className="admin-dashboard">
      <div className="bg-decoration"><div className="bg-circle bg-circle-1" /><div className="bg-circle bg-circle-2" /></div>
      <div className="admin-header">
        <div className="admin-header-left">
          <ShieldCheck size={32} />
          <div>
            <h1>Admin Review</h1>
            <p>{user?.name} - {user?.department}</p>
          </div>
        </div>
        <div className="admin-header-right">
          <NotificationBell notifications={notifications} onRefresh={onRefreshNotifications} />
          <button onClick={fetchAdminBookings} className="refresh-btn" disabled={loading}><RefreshCw size={18} />Refresh</button>
          <button onClick={onLogout} className="logout-btn"><LogOut size={18} />Logout</button>
        </div>
      </div>

      <div className="admin-stats">
        <div className="admin-stat-card"><div className="stat-icon pending"><Clock size={24} /></div><div className="stat-content"><span className="stat-number">{pendingCount}</span><span className="stat-label">Pending Requests</span></div></div>
        <div className="admin-stat-card"><div className="stat-icon confirmed"><CheckCircle size={24} /></div><div className="stat-content"><span className="stat-number">{confirmedCount}</span><span className="stat-label">Approved Bookings</span></div></div>
        <div className="admin-stat-card"><div className="stat-icon total"><ClipboardList size={24} /></div><div className="stat-content"><span className="stat-number">{bookings.length}</span><span className="stat-label">Total Requests</span></div></div>
      </div>

      <div className="admin-tabs">
        <button className={`admin-tab ${activeTab === 'pending' ? 'active' : ''}`} onClick={() => setActiveTab('pending')}>Pending {pendingCount > 0 && <span className="tab-badge">{pendingCount}</span>}</button>
        <button className={`admin-tab ${activeTab === 'confirmed' ? 'active' : ''}`} onClick={() => setActiveTab('confirmed')}>Approved</button>
        <button className={`admin-tab ${activeTab === 'cancelled' ? 'active' : ''}`} onClick={() => setActiveTab('cancelled')}>Rejected</button>
        <button className={`admin-tab ${activeTab === 'all' ? 'active' : ''}`} onClick={() => setActiveTab('all')}>All</button>
      </div>

      <div className="admin-search">
        <Search size={18} />
        <input type="search" placeholder="Search by venue, faculty, department, purpose, or notes" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
      </div>

      {error && <div className="error-message fade-in">{error}</div>}
      {message && <div className="success-message fade-in">{message}</div>}

      <div className="bookings-table-container">
        {loading ? (
          <div className="loading">Loading requests...</div>
        ) : visibleBookings.length === 0 ? (
          <div className="loading">No requests in this view.</div>
        ) : (
          <table className="bookings-table">
            <thead>
              <tr>
                <th>Venue</th>
                <th>Faculty</th>
                <th>Date & Time</th>
                <th>Purpose</th>
                <th>Details</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleBookings.map(booking => (
                <tr key={booking._id}>
                  <td><div className="venue-cell"><strong>{booking.venue?.name}</strong><span>{booking.venue?.location}</span></div></td>
                  <td><div className="faculty-cell"><strong>{booking.user?.name || booking.facultyName}</strong><span>{booking.user?.department}</span></div></td>
                  <td><div className="datetime-cell"><span>{format(parseISO(booking.date), 'MMM d, yyyy')}</span><span>{booking.startTime} - {booking.endTime}</span></div></td>
                  <td>{booking.purpose}</td>
                  <td>
                    <div className="booking-detail-stack">
                      {booking.equipment?.length > 0 && <span>Equipment: {booking.equipment.join(', ')}</span>}
                      {booking.amenityRequest && <div className="amenity-request"><AlertCircle size={14} />{booking.amenityRequest}</div>}
                      {booking.notes && <span>Notes: {booking.notes}</span>}
                      {!booking.equipment?.length && !booking.amenityRequest && !booking.notes && <span className="no-request">None</span>}
                    </div>
                  </td>
                  <td><span className={`status-badge ${booking.status}`}>{STATUS_LABELS[booking.status] || booking.status}</span></td>
                  <td>
                    {booking.status === 'pending' ? (
                      <div className="action-buttons">
                        <button className="approve-btn" onClick={() => updateBookingStatus(booking._id, 'confirmed')}><CheckCircle size={14} />Approve</button>
                        <button className="reject-btn" onClick={() => updateBookingStatus(booking._id, 'cancelled')}><XCircle size={14} />Reject</button>
                      </div>
                    ) : (
                      <span className="no-request">Reviewed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('login');
  const [accountType, setAccountType] = useState('faculty');
  const [venues, setVenues] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('daily');
  const [showModal, setShowModal] = useState(false);
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [availableVenueBookings, setAvailableVenueBookings] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedWeeklyBooking, setSelectedWeeklyBooking] = useState(null);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [formData, setFormData] = useState({ venue: '', purpose: '', date: format(new Date(), 'yyyy-MM-dd'), startTime: '09:00', endTime: '10:00', equipment: [], amenityRequest: '', notes: '' });

  useEffect(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (token && savedUser) {
      const userData = JSON.parse(savedUser);
      setUser(userData);
      setView('dashboard');
    }
  }, []);

  useEffect(() => {
    if (user && user.role !== 'admin') fetchData();
  }, [currentDate, viewMode, user]);

  useEffect(() => {
    if (user) fetchNotifications();
  }, [user]);

  useEffect(() => {
    if (!showModal || !formData.venue || !formData.date) {
      setAvailableVenueBookings([]);
      setLoadingSlots(false);
      return;
    }

    const fetchAvailableVenueBookings = async () => {
      const token = localStorage.getItem('token');
      try {
        setLoadingSlots(true);
        const res = await fetch(`${API_BASE}/bookings?startDate=${formData.date}&endDate=${formData.date}&venueId=${formData.venue}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to load available slots');
        setAvailableVenueBookings(data);
      } catch (err) {
        setAvailableVenueBookings([]);
        setError(err.message);
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchAvailableVenueBookings();
  }, [showModal, formData.venue, formData.date]);

  const fetchNotifications = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/notifications`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) setNotifications(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchData = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const venuesRes = await fetch(`${API_BASE}/venues`);
      setVenues(await venuesRes.json());
      let startDate, endDate;
      if (viewMode === 'daily') { startDate = format(currentDate, 'yyyy-MM-dd'); endDate = format(currentDate, 'yyyy-MM-dd'); }
      else { startDate = format(currentDate, 'yyyy-MM-dd'); endDate = format(addDays(currentDate, 13), 'yyyy-MM-dd'); }
      const bookingsRes = await fetch(`${API_BASE}/bookings?startDate=${startDate}&endDate=${endDate}`, { headers: { 'Authorization': `Bearer ${token}` } });
      setBookings(await bookingsRes.json());
      const myBookingsRes = await fetch(`${API_BASE}/bookings?userId=${user.id}`, { headers: { 'Authorization': `Bearer ${token}` } });
      const myBookingsData = await myBookingsRes.json();
      setMyBookings(myBookingsData);
      fetchNotifications();
      setError(null);
    } catch (err) { setError('Failed to load data'); console.error(err); }
    finally { setLoading(false); }
  };

  const handleLogin = (userData) => { setUser(userData); setView('dashboard'); };
  const handleLogout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); setNotifications([]); setView('login'); };

  const getVenueBookings = (venueId) => viewMode === 'daily' ? bookings.filter(b => b.venue?._id === venueId && isSameDay(parseISO(b.date), currentDate) && b.status === 'confirmed') : bookings.filter(b => b.venue?._id === venueId && b.status === 'confirmed');
  const isVenueFree = (venueId) => { if (viewMode === 'daily') { const now = new Date(); const currentTime = format(now, 'HH:mm'); return !getVenueBookings(venueId).some(b => currentTime >= b.startTime && currentTime < b.endTime); } return getVenueBookings(venueId).length === 0; };

  const handleOpenModal = (venue = null, selectedDate = currentDate) => {
    setSelectedVenue(venue);
    setFormData({
      venue: venue?._id || '',
      purpose: '',
      date: format(selectedDate, 'yyyy-MM-dd'),
      startTime: '',
      endTime: '',
      equipment: [],
      amenityRequest: '',
      notes: ''
    });
    setError(null);
    setSuccess(null);
    setShowModal(true);
  };
  const handleCloseModal = () => { setShowModal(false); setSelectedVenue(null); setError(null); setSuccess(null); };
  const handleInputChange = (e) => { const { name, value } = e.target; setFormData(prev => ({ ...prev, [name]: value })); };
  const handleEquipmentToggle = (id) => setFormData(prev => ({ ...prev, equipment: prev.equipment.includes(id) ? prev.equipment.filter(i => i !== id) : [...prev.equipment, id] }));

  const minimumStartTime = formData.date === getTodayDateString()
    ? [roundUpToNextHour(new Date()), '08:00'].sort().reverse()[0]
    : '08:00';

  const availableStartTimes = BOOKING_TIME_SLOTS.slice(0, -1).filter((slot, index) => {
    const nextSlot = BOOKING_TIME_SLOTS[index + 1];
    if (slot < minimumStartTime) return false;
    return isTimeRangeFree(availableVenueBookings, slot, nextSlot);
  });

  const availableEndTimes = formData.startTime
    ? BOOKING_TIME_SLOTS.slice(BOOKING_TIME_SLOTS.indexOf(formData.startTime) + 1).filter((slot) => {
        let previousSlot = formData.startTime;
        for (const time of BOOKING_TIME_SLOTS.slice(BOOKING_TIME_SLOTS.indexOf(formData.startTime) + 1, BOOKING_TIME_SLOTS.indexOf(slot) + 1)) {
          if (!isTimeRangeFree(availableVenueBookings, previousSlot, time)) {
            return false;
          }
          previousSlot = time;
        }
        return true;
      })
    : [];

  useEffect(() => {
    if (formData.startTime && !availableStartTimes.includes(formData.startTime)) {
      setFormData(prev => ({ ...prev, startTime: '', endTime: '' }));
      return;
    }

    if (formData.endTime && !availableEndTimes.includes(formData.endTime)) {
      setFormData(prev => ({ ...prev, endTime: '' }));
    }
  }, [formData.startTime, formData.endTime, formData.date, formData.venue, availableVenueBookings.length]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null); setSuccess(null);
    if (formData.endTime <= formData.startTime) {
      setError('End time must be after start time.');
      return;
    }
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/bookings`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(formData) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create booking');
      setSuccess('Booking request submitted for admin review.');
      fetchNotifications();
      setTimeout(() => { handleCloseModal(); fetchData(); }, 2000);
    } catch (err) { setError(err.message); }
  };

  const handleCancelBooking = async (bookingId) => {
    setError(null);
    setSuccess(null);
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_BASE}/bookings/${bookingId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to cancel booking');
      setSuccess('Booking request cancelled successfully.');
      fetchData();
      fetchNotifications();
    } catch (err) {
      setError(err.message);
    }
  };

  const navigateDate = (dir) => viewMode === 'daily' ? setCurrentDate(prev => dir === 'prev' ? addDays(prev, -1) : addDays(prev, 1)) : setCurrentDate(prev => dir === 'prev' ? addWeeks(prev, -2) : addWeeks(prev, 2));
  const getWeekDays = () => Array.from({ length: 14 }, (_, i) => addDays(currentDate, i));
  const timeSlots = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
  const getVenueColor = (index) => VENUE_COLORS[index % VENUE_COLORS.length];
  const totalBookings = bookings.filter(b => b.status === 'confirmed').length;
  const upcomingMyBookings = myBookings.filter(booking => {
    const bookingDate = parseISO(booking.date);
    return bookingDate >= todayStart;
  });
  const pendingRequests = upcomingMyBookings.filter(b => b.status === 'pending').length;

  if (view === 'login') return <Login accountType={accountType} onLogin={handleLogin} onSwitchToRegister={() => setView('register')} onSwitchAccountType={setAccountType} />;
  if (view === 'register') return <Register accountType={accountType} onLogin={handleLogin} onSwitchToLogin={() => setView('login')} onSwitchAccountType={setAccountType} />;
  if (user?.role === 'admin') return <AdminDashboard user={user} onLogout={handleLogout} notifications={notifications} onRefreshNotifications={fetchNotifications} />;

  if (loading) return (<div className="app-container"><div className="main-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}><div style={{ textAlign: 'center' }}><div style={{ width: '60px', height: '60px', border: '4px solid #e2e8f0', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }} /><p style={{ color: '#64748b', fontFamily: 'DM Sans' }}>Loading...</p></div></div><style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style></div>);

  return (
    <div className="app-container">
      <div className="bg-decoration"><div className="bg-circle bg-circle-1" /><div className="bg-circle bg-circle-2" /><div className="bg-circle bg-circle-3" /></div>
      <div className="main-content">
        <header className="header">
          <span className="header-kicker">Smart Campus Booking</span>
          <h1 className="header-title">Venue Management</h1>
          <p className="header-subtitle">School Facility Booking System</p>
        </header>
        <div className="user-bar">
          <div className="user-info"><User size={18} /><span>{user?.name}</span><span className="user-role">({user?.department})</span></div>
          <div className="user-actions">
            <NotificationBell notifications={notifications} onRefresh={fetchNotifications} />
            <button onClick={handleLogout} className="logout-btn"><LogOut size={18} />Logout</button>
          </div>
        </div>
        <div className="stats-bar">
          <div className="stat-item"><div className="stat-icon"><Building2 size={20} /></div><div><div className="stat-value">{venues.length}</div><div className="stat-label">Total Venues</div></div></div>
          <div className="stat-item"><div className="stat-icon"><Calendar size={20} /></div><div><div className="stat-value">{totalBookings}</div><div className="stat-label">Active Bookings</div></div></div>
          <div className="stat-item"><div className="stat-icon"><Clock size={20} /></div><div><div className="stat-value">{pendingRequests}</div><div className="stat-label">Pending Requests</div></div></div>
        </div>
        <section className="my-requests">
          <div className="section-header">
            <div>
              <h2>My Requests</h2>
              <p>Track your latest booking approvals</p>
            </div>
            <ClipboardList size={22} />
          </div>
          {upcomingMyBookings.length === 0 ? (
            <div className="requests-empty">No booking requests yet.</div>
          ) : (
            <div className="request-list">
              {upcomingMyBookings.slice(0, 5).map(booking => (
                <div key={booking._id} className="request-row">
                  <div>
                    <strong>{booking.venue?.name}</strong>
                    <span>{format(parseISO(booking.date), 'MMM d, yyyy')} - {booking.startTime} - {booking.endTime}</span>
                    <span>{booking.purpose}</span>
                  </div>
                  <div className="request-actions">
                    <span className={`status-badge ${booking.status}`}>{STATUS_LABELS[booking.status] || booking.status}</span>
                    {booking.status !== 'cancelled' && (
                      <button className="cancel-request-btn" onClick={() => handleCancelBooking(booking._id)}>Cancel</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        <div className="view-toggle">
          <button className={`toggle-btn ${viewMode === 'daily' ? 'active' : ''}`} onClick={() => setViewMode('daily')}><CalendarDays size={16} style={{ marginRight: '6px' }} />Daily View</button>
          <button className={`toggle-btn ${viewMode === 'weekly' ? 'active' : ''}`} onClick={() => setViewMode('weekly')}><Calendar size={16} style={{ marginRight: '6px' }} />Weekly View</button>
        </div>
        <div className="date-nav">
          <button className="nav-btn" onClick={() => navigateDate('prev')}><ChevronLeft size={20} /></button>
          <div className="current-date">{viewMode === 'daily' ? format(currentDate, 'EEEE, MMMM d, yyyy') : `${format(currentDate, 'MMM d')} - ${format(addDays(currentDate, 13), 'MMM d, yyyy')}`}</div>
          <button className="today-btn" onClick={() => setCurrentDate(new Date())}>Today</button>
          <button className="nav-btn" onClick={() => navigateDate('next')}><ChevronRight size={20} /></button>
        </div>
        {error && <div className="error-message fade-in"><strong>Error:</strong> {error}</div>}
        {success && <div className="success-message fade-in"><strong>Success:</strong> {success}</div>}
        <div className="venues-grid">
          {venues.map((venue, index) => {
            const venueBookings = getVenueBookings(venue._id);
            const colors = getVenueColor(index);
            return (
              <div key={venue._id} className="venue-card fade-in" style={{ '--venue-color-start': colors.start, '--venue-color-end': colors.end }}>
                <div className="venue-header"><div><h3 className="venue-name">{venue.name}</h3><p className="venue-location"><MapPin size={12} />{venue.location}</p></div><span className={`venue-status ${isVenueFree(venue._id) ? 'free' : 'busy'}`}>{isVenueFree(venue._id) ? 'Free' : 'Busy'}</span></div>
                <div className="venue-capacity"><Users size={16} />Capacity: {venue.capacity || 'N/A'}</div>
                <div className="venue-bookings"><h4 className="venue-bookings-title"><Clock size={12} />{viewMode === 'daily' ? "Today's" : "Week's"} Bookings</h4>
                  {venueBookings.length === 0 ? <div className="empty-state"><Calendar size={32} /><p>No bookings</p></div> : venueBookings.slice(0, 3).map((booking, i) => (<div key={booking._id} className="booking-item" style={{ borderLeftColor: colors.start }}><div className="booking-purpose">{booking.purpose}</div><div className="booking-time">{booking.startTime} - {booking.endTime}</div><div className="booking-faculty">{booking.facultyName}</div><div className="booking-contact">Contact: {booking.facultyPhone || booking.user?.mobileNumber || 'Not available'}</div></div>))}
                </div>
                <button className="book-btn" onClick={() => handleOpenModal(venue)}>Book This Venue</button>
              </div>
            );
          })}
        </div>
        {viewMode === 'weekly' && (
          <div className="weekly-view weekly-view-static fade-in">
            <div className="weekly-summary">
              <div>
                <span className="weekly-summary-label">Static Two-Week View</span>
                <h2>{format(currentDate, 'MMM d')} - {format(addDays(currentDate, 13), 'MMM d, yyyy')}</h2>
                <p>Availability and confirmed bookings for the next 14 days from the selected date.</p>
              </div>
            </div>
            <div className="weekly-grid weekly-grid-static">
              <div className="weekly-corner-cell">
                <span>Time</span>
                <small>14 days</small>
              </div>
              {getWeekDays().map(day => {
                const dayBookings = bookings.filter(b => isSameDay(parseISO(b.date), day) && b.status === 'confirmed');
                return (
                  <div key={day.toString()} className={`weekly-header-cell ${isSameDay(day, new Date()) ? 'today' : ''}`}>
                    <span>{format(day, 'EEE')}</span>
                    <strong>{format(day, 'd')}</strong>
                    <small>{dayBookings.length} booked</small>
                  </div>
                );
              })}
              {timeSlots.map(time => (
                <Fragment key={time}>
                  <div className="weekly-time-cell">
                    <strong>{time}</strong>
                    <span>{Number(time.slice(0, 2)) < 12 ? 'Morning' : Number(time.slice(0, 2)) < 16 ? 'Afternoon' : 'Evening'}</span>
                  </div>
                  {getWeekDays().map(day => {
                    const dayBookings = bookings.filter(b => isSameDay(parseISO(b.date), day) && b.startTime <= time && b.endTime > time && b.status === 'confirmed');
                    return (
                      <div key={`${day}-${time}`} className={`weekly-cell ${dayBookings.length > 0 ? 'has-booking' : 'is-open'}`}>
                        {dayBookings.length === 0 ? (
                          <div className="weekly-available">Available</div>
                        ) : (
                          dayBookings.slice(0, 3).map((booking, bookingIndex) => (
                            <button
                              key={booking._id}
                              type="button"
                              className="weekly-booking weekly-booking-button"
                              style={{ '--booking-accent': getVenueColor(bookingIndex).start }}
                              onClick={() => setSelectedWeeklyBooking(booking)}
                            >
                              <strong>{booking.venue?.name || 'Venue'}</strong>
                              <span>{booking.startTime} - {booking.endTime}</span>
                              <small>{booking.purpose}</small>
                              <small>Call: {booking.facultyPhone || booking.user?.mobileNumber || 'N/A'}</small>
                            </button>
                          ))
                        )}
                        {dayBookings.length > 3 && <span className="weekly-more">+{dayBookings.length - 3} more</span>}
                      </div>
                    );
                  })}
                </Fragment>
              ))}
            </div>
          </div>
        )}
      </div>
      {showModal && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal fade-in" onClick={e => e.stopPropagation()}>
            <div className="modal-header"><h2 className="modal-title">Book a Venue</h2><button className="modal-close" onClick={handleCloseModal}><X size={20} /></button></div>
            {error && <div className="error-message">{error}</div>}
            {success && <div className="success-message">{success}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group"><label className="form-label">Select Venue</label><select name="venue" className="form-select" value={formData.venue} onChange={handleInputChange} required><option value="">Choose a venue...</option>{venues.map(v => <option key={v._id} value={v._id}>{v.name}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Purpose</label><input type="text" name="purpose" className="form-input" placeholder="What's the meeting about?" value={formData.purpose} onChange={handleInputChange} required /></div>
              <div className="form-group"><label className="form-label">Date</label><input type="date" name="date" min={getTodayDateString()} className="form-input" value={formData.date} onChange={handleInputChange} required /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Start Time</label>
                  <select name="startTime" className="form-select" value={formData.startTime} onChange={handleInputChange} disabled={!formData.venue || loadingSlots || availableStartTimes.length === 0} required>
                    <option value="">{loadingSlots ? 'Loading slots...' : 'Choose start time...'}</option>
                    {availableStartTimes.map(time => <option key={time} value={time}>{time}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">End Time</label>
                  <select name="endTime" className="form-select" value={formData.endTime} onChange={handleInputChange} disabled={!formData.startTime || loadingSlots || availableEndTimes.length === 0} required>
                    <option value="">{formData.startTime ? 'Choose end time...' : 'Select start time first'}</option>
                    {availableEndTimes.map(time => <option key={time} value={time}>{time}</option>)}
                  </select>
                </div>
              </div>
              {formData.venue && !loadingSlots && availableStartTimes.length === 0 && <div className="error-message">No free slots are available from the current time for this date.</div>}
              <div className="form-group"><label className="form-label">Equipment</label><div className="equipment-grid">{EQUIPMENT_OPTIONS.map(eq => { const Icon = eq.icon; const isSelected = formData.equipment.includes(eq.id); return <div key={eq.id} className={`equipment-item ${isSelected ? 'selected' : ''}`} onClick={() => handleEquipmentToggle(eq.id)}><div className="equipment-checkbox">{isSelected && <Check size={12} />}</div><Icon size={16} /><span className="equipment-name">{eq.name}</span></div>; })}</div></div>
              <div className="form-group"><label className="form-label"><AlertCircle size={14} style={{ marginRight: '4px' }} />Special Amenity Request</label><textarea name="amenityRequest" className="form-textarea" placeholder="Describe any special arrangements needed (extra chairs, catering, etc.)" value={formData.amenityRequest} onChange={handleInputChange} /></div>
              <div className="form-group"><label className="form-label">Additional Notes</label><textarea name="notes" className="form-textarea" placeholder="Any other requirements..." value={formData.notes} onChange={handleInputChange} /></div>
              <button type="submit" className="submit-btn">Confirm Booking</button>
            </form>
          </div>
        </div>
      )}
      {selectedWeeklyBooking && (
        <div className="modal-overlay" onClick={() => setSelectedWeeklyBooking(null)}>
          <div className="modal weekly-details-modal fade-in" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Booking Details</h2>
              <button className="modal-close" onClick={() => setSelectedWeeklyBooking(null)}><X size={20} /></button>
            </div>
            <div className="weekly-detail-list">
              <div className="weekly-detail-row"><span>Venue</span><strong>{selectedWeeklyBooking.venue?.name || 'Venue'}</strong></div>
              <div className="weekly-detail-row"><span>Location</span><strong>{selectedWeeklyBooking.venue?.location || 'Not available'}</strong></div>
              <div className="weekly-detail-row"><span>Faculty</span><strong>{selectedWeeklyBooking.facultyName || selectedWeeklyBooking.user?.name || 'Not available'}</strong></div>
              <div className="weekly-detail-row"><span>Mobile</span><strong>{selectedWeeklyBooking.facultyPhone || selectedWeeklyBooking.user?.mobileNumber || 'Not available'}</strong></div>
              <div className="weekly-detail-row"><span>Date</span><strong>{format(parseISO(selectedWeeklyBooking.date), 'EEEE, MMM d, yyyy')}</strong></div>
              <div className="weekly-detail-row"><span>Time</span><strong>{selectedWeeklyBooking.startTime} - {selectedWeeklyBooking.endTime}</strong></div>
              <div className="weekly-detail-row"><span>Purpose</span><strong>{selectedWeeklyBooking.purpose}</strong></div>
              <div className="weekly-detail-row"><span>Equipment</span><strong>{selectedWeeklyBooking.equipment?.length ? selectedWeeklyBooking.equipment.join(', ') : 'None'}</strong></div>
              <div className="weekly-detail-row"><span>Amenity</span><strong>{selectedWeeklyBooking.amenityRequest || 'None'}</strong></div>
              <div className="weekly-detail-row"><span>Notes</span><strong>{selectedWeeklyBooking.notes || 'None'}</strong></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
