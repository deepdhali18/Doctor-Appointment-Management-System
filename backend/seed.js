const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');

dotenv.config();

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');

    const existing = await User.findOne({ email: 'admin@mediconnect.com' });
    if (existing) {
      console.log('Admin already exists');
      process.exit(0);
    }

    await User.create({
      firstname: 'Admin',
      lastname: 'User',
      email: 'admin@mediconnect.com',
      password: 'admin@123',
      role: 'admin',
      age: 30,
      gender: 'Male',
      mobile: '+1234567890',
      address: 'Admin Office',
      status: 'active',
    });

    console.log('Admin created: admin@mediconnect.com / admin@123');
    process.exit(0);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};

seedAdmin();