import app from './app';
import mongoose from 'mongoose';
import config from './app/config';
import dns from 'dns';

// Set Google DNS servers to fix Windows DNS resolution issues
dns.setServers(['8.8.8.8', '8.8.4.4']);
console.log('🌐 DNS servers set to Google DNS (8.8.8.8, 8.8.4.4)');

const main = async () => {
  try {
    console.log('Attempting to connect to MongoDB...');
    console.log('DATABASE_URL:', config.database_url?.substring(0, 50) + '...');

    await mongoose.connect(config.database_url as string, config.mongooseOptions as mongoose.ConnectOptions);

    console.log('✅ Connected To Database Successfully');

    app.listen(config.port, () => {
      console.log(`✅ Server listening on port ${config.port}`);
      console.log(`Environment: ${config.node_env}`);
    });
  } catch (error: any) {
    console.error('❌ Database Connection Error:', error.message);
    console.error('Error Code:', error.code);
    console.error('Error Syscall:', error.syscall);
    console.error('Full Error:', error);

    // Retry after 5 seconds
    console.log('Retrying connection in 5 seconds...');
    setTimeout(() => main(), 5000);
  }
};

main();
