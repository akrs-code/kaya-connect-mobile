import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ALLOW_RESTRICTED_ACCOUNT_KEY } from '../decorators/allow-restricted-account.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwt: JwtService,
    @InjectModel('User') private users: Model<any>,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    if (isPublic && !header?.startsWith('Bearer ')) return true;
    if (!header?.startsWith('Bearer '))
      throw new UnauthorizedException('Authentication required');
    let payload: { sub: string };
    try {
      payload = await this.jwt.verifyAsync(header.slice(7));
    } catch {
      if (isPublic) return true;
      throw new UnauthorizedException('Invalid or expired token');
    }
    const user = await this.users
      .findById(payload.sub)
      .select('role accountStatus');
    if (!user) {
      if (isPublic) return true;
      throw new UnauthorizedException('Invalid token');
    }
    const allowRestricted = this.reflector.getAllAndOverride<boolean>(
      ALLOW_RESTRICTED_ACCOUNT_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );
    if (user.accountStatus === 'deactivated') {
      if (isPublic) return true;
      throw new ForbiddenException('Account is not active');
    }
    const suspendedRead =
      user.accountStatus === 'suspended' &&
      (req.method === 'GET' ||
        req.path.endsWith('/users/me/account-appeal') ||
        req.path.endsWith('/auth/logout'));
    if (user.accountStatus === 'suspended' && !allowRestricted && !suspendedRead)
      throw new ForbiddenException('Account is not active');
    req.user = {
      id: user.id,
      role: user.role,
      accountStatus: user.accountStatus,
    }; // role is read from the DB, never trusted from the token
    return true;
  }
}
