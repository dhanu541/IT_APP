const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const Venue = require('./models/Venue');
const Booking = require('./models/Booking');
const User = require('./models/User');
const Notification = require('./models/Notification');

const loadEnvFile = () => {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
};

loadEnvFile();

const app = express();
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';
const JWT_SECRET = process.env.JWT_SECRET || 'venue_management_secret_key_2026';
const APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;
const FRONTEND_DIST_PATH = path.join(__dirname, '..', 'frontend', 'dist');

// Notification settings are optional and should be provided through environment variables.
const NOTIFICATION_PHONE = process.env.NOTIFICATION_PHONE || '7569124771';
const NOTIFICATION_EMAIL = process.env.NOTIFICATION_EMAIL || 'itapp25m@gmail.com';
const NOTIFICATION_WHATSAPP = process.env.NOTIFICATION_WHATSAPP || 'whatsapp:+917569124771';
const TWILIO_WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';

// Email transporter (configure with SMTP settings in the environment)
let emailTransporter = null;
if (process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD) {
  emailTransporter = nodemailer.createTransport({
    service: process.env.EMAIL_SERVICE || 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_APP_PASSWORD
    }
  });
} else {
  console.log('Email not configured, email notifications disabled');
}

// Twilio client (configure with your credentials)
let twilioClient = null;
try {
  const twilio = require('twilio');
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    twilioClient = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
  }
} catch (e) {
  console.log('Twilio package unavailable, mobile notifications disabled');
}

if (!twilioClient) {
  console.log('Twilio not configured, SMS and WhatsApp disabled');
} else {
  console.log(`WhatsApp notifications enabled for ${NOTIFICATION_WHATSAPP}`);
}

// Send notification function
const sendNotification = async (booking, venue) => {
  const message = `
NEW VENUE BOOKING REQUEST

Venue: ${venue.name}
Location: ${venue.location}
Faculty: ${booking.facultyName}
Purpose: ${booking.purpose}
Date: ${new Date(booking.date).toLocaleDateString()}
Time: ${booking.startTime} - ${booking.endTime}
Status: Pending admin review
Equipment: ${booking.equipment?.join(', ') || 'None'}
Amenity Request: ${booking.amenityRequest || 'None'}
Notes: ${booking.notes || 'None'}

Please login to the admin dashboard to approve or cancel this request:
${APP_URL}
  `.trim();

  // Send Email
  if (emailTransporter && NOTIFICATION_EMAIL) {
    try {
      await emailTransporter.sendMail({
        from: process.env.EMAIL_USER,
        to: NOTIFICATION_EMAIL,
        subject: `Approval Needed: ${venue.name} booking request`,
        text: message
      });
      console.log('Email notification sent');
    } catch (err) {
      console.log('Email notification failed:', err.message);
    }
  } else {
    console.log('Email notification skipped');
  }

  // Send SMS
  if (twilioClient) {
    if (process.env.TWILIO_PHONE_NUMBER && NOTIFICATION_PHONE) {
      try {
        await twilioClient.messages.create({
          body: message,
          from: process.env.TWILIO_PHONE_NUMBER,
          to: `+91${NOTIFICATION_PHONE}`
        });
        console.log('SMS notification sent');
      } catch (err) {
        console.log('SMS notification failed:', err.message);
      }
    }

    // Send WhatsApp
    try {
      await twilioClient.messages.create({
        body: message,
        from: TWILIO_WHATSAPP_FROM,
        to: NOTIFICATION_WHATSAPP
      });
      console.log('WhatsApp notification sent');
    } catch (err) {
      console.log('WhatsApp notification failed:', err.message);
    }
  } else {
    console.log('Mobile notification skipped:', message);
  }
};

const createInAppNotification = async ({ user, targetRole, booking, type, title, message }) => {
  try {
    await Notification.create({ user, targetRole, booking, type, title, message });
  } catch (err) {
    console.log('In-app notification failed:', err.message);
  }
};

const parseDateOnly = (dateString) => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
};

const startOfDateOnly = (dateString) => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day, 0, 0, 0, 0);
};

const endOfDateOnly = (dateString) => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day, 23, 59, 59, 999);
};

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/venue_management';

mongoose.connect(MONGO_URI)
  .then(() => console.log('MongoDB Connected'))
  .catch(err => console.error('MongoDB Connection Error:', err));

// Auth middleware
const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

const adminMiddleware = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};

// Initialize default venues
const initializeData = async () => {
  const venues = [
    { name: 'Old Seminar Room', location: 'Building A', capacity: 30, description: 'Traditional seminar room with basic amenities' },
    { name: 'New Seminar Room (EB200)', location: 'EB Building, Room 200', capacity: 50, description: 'Modern seminar room with advanced equipment' },
    { name: 'Old Committee Room', location: 'Building A', capacity: 20, description: 'Intimate committee room for small meetings' },
    { name: 'New Seminar Room (EB207)', location: 'EB Building, Room 207', capacity: 40, description: 'Spacious seminar room with multimedia facilities' }
  ];

  for (const venue of venues) {
    const existing = await Venue.findOne({ name: venue.name });
    if (!existing) {
      await Venue.create(venue);
      console.log(`Created venue: ${venue.name}`);
    }
  }

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@school.edu';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    await User.create({
      name: 'System Admin',
      email: adminEmail,
      password: adminPassword,
      department: 'Administration',
      role: 'admin'
    });
    console.log(`Created admin user: ${adminEmail}`);
  }
};

// API Routes

// Auth routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, department, role, mobileNumber } = req.body;
    const userRole = role === 'admin' ? 'admin' : 'faculty';
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    const user = new User({ name, email, password, department, role: userRole, mobileNumber });
    await user.save();

    const token = jwt.sign({ id: user._id, role: user.role, name: user.name, mobileNumber: user.mobileNumber }, JWT_SECRET, { expiresIn: '7d' });
    
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, department: user.department, mobileNumber: user.mobileNumber }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user._id, role: user.role, name: user.name, mobileNumber: user.mobileNumber }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, department: user.department, mobileNumber: user.mobileNumber }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all venues
app.get('/api/venues', async (req, res) => {
  try {
    const venues = await Venue.find({ isActive: true });
    res.json(venues);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single venue
app.get('/api/venues/:id', async (req, res) => {
  try {
    const venue = await Venue.findById(req.params.id);
    if (!venue) return res.status(404).json({ message: 'Venue not found' });
    res.json(venue);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all bookings
app.get('/api/bookings', authMiddleware, async (req, res) => {
  try {
    const { startDate, endDate, venueId, userId } = req.query;
    let query = {};

    if (startDate && endDate) {
      query.date = {
        $gte: startOfDateOnly(startDate),
        $lte: endOfDateOnly(endDate)
      };
    }

    if (venueId) {
      query.venue = venueId;
    }

    if (userId) {
      query.user = userId;
    }

    const bookings = await Booking.find(query)
      .populate('venue', 'name location')
      .populate('user', 'name email department mobileNumber')
      .sort({ date: 1, startTime: 1 });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// In-app notifications
app.get('/api/notifications', authMiddleware, async (req, res) => {
  try {
    const notifications = await Notification.find({
      $or: [
        { user: req.user.id },
        { targetRole: req.user.role }
      ]
    })
      .sort({ createdAt: -1 })
      .limit(30);

    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/notifications/read', authMiddleware, async (req, res) => {
  try {
    await Notification.updateMany({
      $or: [
        { user: req.user.id },
        { targetRole: req.user.role }
      ],
      isRead: false
    }, { isRead: true });

    res.json({ message: 'Notifications marked as read' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: get every booking request
app.get('/api/admin/bookings', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const bookings = await Booking.find({})
      .populate('venue', 'name location')
      .populate('user', 'name email department mobileNumber')
      .sort({ date: -1, startTime: 1 });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: approve or reject a booking request
app.patch('/api/admin/bookings/:id/status', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Status must be confirmed or cancelled' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (status === 'confirmed') {
      const conflicts = await Booking.find({
        _id: { $ne: req.params.id },
        venue: booking.venue,
        date: booking.date,
        status: 'confirmed',
        $or: [
          { startTime: { $lt: booking.endTime }, endTime: { $gt: booking.startTime } }
        ]
      });

      if (conflicts.length > 0) {
        return res.status(400).json({
          message: 'Cannot approve because this slot conflicts with a confirmed booking',
          conflicts
        });
      }
    }

    booking.status = status;
    await booking.save();

    const updatedBooking = await Booking.findById(booking._id)
      .populate('venue', 'name location')
      .populate('user', 'name email department mobileNumber');

    await createInAppNotification({
      user: booking.user,
      booking: booking._id,
      type: status === 'confirmed' ? 'booking_approved' : 'booking_rejected',
      title: status === 'confirmed' ? 'Booking approved' : 'Booking rejected',
      message: `${updatedBooking.venue?.name || 'Your venue'} booking for ${new Date(updatedBooking.date).toLocaleDateString()} from ${updatedBooking.startTime} to ${updatedBooking.endTime} was ${status === 'confirmed' ? 'approved' : 'rejected'}.`
    });

    res.json(updatedBooking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Check for booking conflicts
app.get('/api/bookings/check-conflict', async (req, res) => {
  try {
    const { venueId, date, startTime, endTime, excludeBookingId } = req.query;
    
    let query = {
      venue: venueId,
      date: parseDateOnly(date),
      status: { $ne: 'cancelled' }
    };

    query.$or = [
      { startTime: { $lt: endTime }, endTime: { $gt: startTime } }
    ];

    if (excludeBookingId) {
      query._id = { $ne: excludeBookingId };
    }

    const conflicts = await Booking.find(query);
    res.json({ hasConflict: conflicts.length > 0, conflicts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new booking
app.post('/api/bookings', authMiddleware, async (req, res) => {
  try {
    const { venue, purpose, date, startTime, endTime, equipment, amenityRequest, notes } = req.body;

    if (!venue || !purpose || !date || !startTime || !endTime) {
      return res.status(400).json({ message: 'Venue, purpose, date, start time, and end time are required' });
    }

    if (endTime <= startTime) {
      return res.status(400).json({ message: 'End time must be after start time' });
    }

    // Check for conflicts
    const conflictQuery = {
      venue,
      date: parseDateOnly(date),
      status: { $ne: 'cancelled' },
      $or: [
        { startTime: { $lt: endTime }, endTime: { $gt: startTime } }
      ]
    };

    const existingBookings = await Booking.find(conflictQuery);
    if (existingBookings.length > 0) {
      return res.status(400).json({ 
        message: 'Time slot conflicts with existing booking',
        conflicts: existingBookings
      });
    }

    const requestingUser = await User.findById(req.user.id).select('name mobileNumber');

    const booking = new Booking({
      user: req.user.id,
      venue,
      facultyName: requestingUser?.name || req.user.name,
      facultyPhone: requestingUser?.mobileNumber || req.user.mobileNumber || '',
      purpose,
      date: parseDateOnly(date),
      startTime,
      endTime,
      equipment: equipment || [],
      amenityRequest: amenityRequest || '',
      notes,
      status: 'pending'
    });

    await booking.save();
    const populatedBooking = await Booking.findById(booking._id)
      .populate('venue', 'name location')
      .populate('user', 'name email department mobileNumber');

    // Send notification
    await sendNotification(populatedBooking, populatedBooking.venue);
    await createInAppNotification({
      targetRole: 'admin',
      booking: booking._id,
      type: 'booking_created',
      title: 'New booking request',
      message: `${req.user.name} requested ${populatedBooking.venue?.name} on ${new Date(booking.date).toLocaleDateString()} from ${startTime} to ${endTime}.`
    });

    res.status(201).json(populatedBooking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update a booking
app.put('/api/bookings/:id', authMiddleware, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { venue, purpose, date, startTime, endTime, equipment, amenityRequest, notes } = req.body;

    // Check for conflicts if time is being changed
    if (startTime || endTime || date || venue) {
      const checkDate = date ? parseDateOnly(date) : booking.date;
      const checkVenue = venue || booking.venue.toString();
      const checkStartTime = startTime || booking.startTime;
      const checkEndTime = endTime || booking.endTime;
      
      const conflictQuery = {
        venue: checkVenue,
        date: checkDate,
        status: { $ne: 'cancelled' },
        $or: [
          { startTime: { $lt: checkEndTime }, endTime: { $gt: checkStartTime } }
        ],
        _id: { $ne: req.params.id }
      };

      const existingBookings = await Booking.find(conflictQuery);
      if (existingBookings.length > 0) {
        return res.status(400).json({ 
          message: 'Time slot conflicts with existing booking',
          conflicts: existingBookings
        });
      }
    }

    const update = {};
    if (venue !== undefined) update.venue = venue;
    if (purpose !== undefined) update.purpose = purpose;
    if (date !== undefined) update.date = parseDateOnly(date);
    if (startTime !== undefined) update.startTime = startTime;
    if (endTime !== undefined) update.endTime = endTime;
    if (equipment !== undefined) update.equipment = equipment;
    if (amenityRequest !== undefined) update.amenityRequest = amenityRequest;
    if (notes !== undefined) update.notes = notes;

    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      update,
      { new: true, runValidators: true }
    ).populate('venue', 'name location').populate('user', 'name email department mobileNumber');

    res.json(updatedBooking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cancel a booking
app.delete('/api/bookings/:id', authMiddleware, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status: 'cancelled' },
      { new: true }
    ).populate('venue', 'name location').populate('user', 'name email department mobileNumber');

    await createInAppNotification({
      targetRole: 'admin',
      booking: updatedBooking._id,
      type: 'booking_cancelled',
      title: 'Booking cancelled',
      message: `${updatedBooking.user?.name || updatedBooking.facultyName} cancelled ${updatedBooking.venue?.name} on ${new Date(updatedBooking.date).toLocaleDateString()} from ${updatedBooking.startTime} to ${updatedBooking.endTime}.`
    });

    res.json({ message: 'Booking cancelled successfully', booking: updatedBooking });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get available equipment
app.get('/api/equipment', (req, res) => {
  const equipment = [
    { id: 'projector', name: 'Projector', icon: 'Monitor' },
    { id: 'whiteboard', name: 'Whiteboard', icon: 'Pencil' },
    { id: 'camera', name: 'Camera', icon: 'Camera' },
    { id: 'microphone', name: 'Microphone', icon: 'Mic' },
    { id: 'speaker', name: 'Speakers', icon: 'Volume2' },
    { id: 'video_conferencing', name: 'Video Conferencing', icon: 'Video' },
    { id: 'laptop', name: 'Laptop', icon: 'Laptop' },
    { id: 'pointer', name: 'Laser Pointer', icon: 'Crosshair' }
  ];
  res.json(equipment);
});

if (fs.existsSync(FRONTEND_DIST_PATH)) {
  app.use(express.static(FRONTEND_DIST_PATH));

  app.get('/', (req, res) => {
    res.sendFile(path.join(FRONTEND_DIST_PATH, 'index.html'));
  });

  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(FRONTEND_DIST_PATH, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      message: 'Venue Management API',
      frontendBuildFound: false,
      frontendBuildPath: FRONTEND_DIST_PATH,
      endpoints: {
        venues: '/api/venues',
        bookings: '/api/bookings',
        auth: '/api/auth'
      }
    });
  });
}

// Start server
app.listen(PORT, HOST, () => {
  console.log(`Server running at ${APP_URL}`);
  console.log(`Listening on ${HOST}:${PORT}`);
  initializeData();
});
