import bcrypt from 'bcrypt';
import config from '../config';
export const hashInfo = async (data: string) => {
  return await bcrypt.hash(data, Number(config.bcrypt_salt_rounds));
};
