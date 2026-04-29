const mongoose = require('mongoose');
const fs = require('fs');

mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/venue_management')
  .then(async () => {
    const Venue = require('./models/Venue');
    const Booking = require('./models/Booking');
    const User = require('./models/User');
    
    let output = '';
    
    output += '=== VENUES ===\n';
    const venues = await Venue.find();
    output += venues.length === 0 ? 'No venues found\n' : JSON.stringify(venues, null, 2) + '\n';
    
    output += '\n=== BOOKINGS ===\n';
    const bookings = await Booking.find().populate('venue', 'name location').populate('user', 'name email');
    output += bookings.length === 0 ? 'No bookings found\n' : JSON.stringify(bookings, null, 2) + '\n';
    
    output += '\n=== USERS ===\n';
    const users = await User.find().select('-password');
    output += users.length === 0 ? 'No users found\n' : JSON.stringify(users, null, 2) + '\n';
    
    fs.writeFileSync('db-output.txt', output);
    console.log('Done');
    process.exit(0);
  })
  .catch(e => {
    fs.writeFileSync('db-output.txt', 'Error: ' + e.message);
    process.exit(1);
  });
