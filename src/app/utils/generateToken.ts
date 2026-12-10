import jwt, { SignOptions } from 'jsonwebtoken';
import { Types } from 'mongoose';

interface JwtPayload {
  id: string | Types.ObjectId;
  role: string;
}

async function generateToken(
  jwtPayload: JwtPayload,
  secret: string,
  expiresIn: string
): Promise<string> {
  try {
    const payload = {
      id: jwtPayload.id instanceof Types.ObjectId ? jwtPayload.id.toString() : jwtPayload.id,
      role: jwtPayload.role,
    };

    const options: SignOptions = {
      expiresIn: expiresIn as any,
      issuer: 'FinaltryInnovations',
      audience: 'FinaltryInnovations',
    };

    const token = jwt.sign(payload, secret, options);
    return token;
  } catch (error: any) {
    throw new Error(`Failed to generate token: ${error.message}`);
  }
}

export default generateToken;

