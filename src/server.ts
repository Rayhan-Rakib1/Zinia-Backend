
/* eslint-disable no-console */

import app from './app';
import mongoose from 'mongoose';
import config from './app/config';
import dns from 'dns';

dns.setServers(['8.8.8.8', '8.8.4.4']);

const main = async () => {
  try {
    if (!config.database_url) {
      throw new Error('DATABASE_URL is missing in .env');
    }

    console.log('Attempting to connect to MongoDB...');

    await mongoose.connect(
      config.database_url,
      config.mongooseOptions as mongoose.ConnectOptions
    );

    console.log('✅ MongoDB Connected Successfully!');
    console.log('Database:', mongoose.connection.name);
    console.log('Connection State:', mongoose.connection.readyState);

    app.listen(config.port, () => {
      console.log(`✅ Server listening on port ${config.port}`);
      console.log(`Environment: ${config.node_env}`);
    });
  } catch (error) {
    console.error('❌ MongoDB Connection Failed:', error);

    setTimeout(() => {
      console.log('Retrying MongoDB connection...');
      main();
    }, 5000);
  }
};

main();
