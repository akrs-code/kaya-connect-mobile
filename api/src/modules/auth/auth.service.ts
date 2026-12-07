import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';
import { Model } from 'mongoose';
import { RegisterDto } from './auth.dto';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const isMsuEmail = (email: string) => email.endsWith('@s.msumain.edu.ph');
const dto = (u: any) => ({
  id: u.id,
  fullName: u.fullName,
  email: u.email,
  role: u.role,
  avatarUrl: u.avatarUrl,
  isMsuVerified: Boolean(u.isMsuVerified) || isMsuEmail(u.email),
  accountStatus: u.accountStatus,
  accountAppeal: u.accountAppeal
    ? { status: u.accountAppeal.status }
    : undefined,
});

@Injectable()
export class AuthService {
  constructor(
    private jwt: JwtService,
    @InjectModel('User') private users: Model<any>,
    @InjectModel('Profile') private profiles: Model<any>,
    @InjectModel('RefreshToken') private tokens: Model<any>,
  ) {}

  private async issueTokens(
    u: { id: string; role: string },
    options?: { session?: any },
  ) {
    const accessToken = await this.jwt.signAsync(
      { role: u.role },
      { subject: u.id },
    );
    const refreshToken = randomBytes(48).toString('hex'); // opaque; only its hash is stored
    const record = {
      user: u.id,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + 7 * 864e5),
    };
    if (options?.session)
      await this.tokens.create([record], { session: options.session });
    else await this.tokens.create(record);
    return { accessToken, refreshToken };
  }

  async register(d: RegisterDto) {
    const passwordHash = await argon2.hash(d.password, {
      type: argon2.argon2id,
    });
    const session = await this.users.db.startSession();
    let user: any;
    let tokens: { accessToken: string; refreshToken: string } | undefined;

    try {
      await session.withTransaction(async () => {
        if (await this.users.exists({ email: d.email }).session(session))
          throw new ConflictException('Email is already registered');

        [user] = await this.users.create(
          [
            {
              fullName: d.fullName,
              email: d.email,
              passwordHash,
              isMsuVerified: isMsuEmail(d.email),
              privacyConsent: {
                acceptedAt: new Date(),
                noticeVersion: d.privacyNoticeVersion,
              },
            },
          ],
          { session },
        );
        await this.profiles.create([{ user: user.id }], { session });
        tokens = await this.issueTokens(user, { session });
      });
      return { user: dto(user), ...tokens! };
    } catch (error: any) {
      // The unique index is the final guard against two simultaneous requests.
      if (error?.code === 11000)
        throw new ConflictException('Email is already registered');
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async login(email: string, password: string) {
    const user = await this.users.findOne({ email }).select('+passwordHash');
    const ok = user && (await argon2.verify(user.passwordHash, password));
    if (!user || !ok)
      throw new UnauthorizedException('Invalid email or password'); // same message for both cases
    if (user.accountStatus === 'deactivated')
      throw new ForbiddenException('Account is not active');
    return { user: dto(user), ...(await this.issueTokens(user)) };
  }

  async refresh(token: string) {
    const rec = await this.tokens.findOneAndDelete({
      tokenHash: sha256(token),
    }); // rotation: single use
    if (!rec || rec.expiresAt < new Date())
      throw new UnauthorizedException('Invalid refresh token');
    const user = await this.users.findById(rec.user);
    if (!user || user.accountStatus === 'deactivated')
      throw new ForbiddenException('Account unavailable');
    return this.issueTokens(user);
  }

  logout(token: string) {
    return this.tokens.deleteOne({ tokenHash: sha256(token) });
  }
  revokeAll(userId: string) {
    return this.tokens.deleteMany({ user: userId });
  }
}
