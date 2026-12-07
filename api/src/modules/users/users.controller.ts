import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AllowRestrictedAccount } from '../../common/decorators/allow-restricted-account.decorator';
import { ObjectIdPipe } from '../../common/pipes/object-id.pipe';
import { ZodPipe } from '../../common/pipes/zod.pipe';
import { pageQuery } from '../../common/utils/zod';
import { ImageUpload } from '../../common/utils/upload';
import { AssignmentsService } from '../assignments/assignments.service';
import { ReviewsService } from '../reviews/reviews.service';
import {
  accountAppealSchema,
  cloudinaryAssetSchema,
  cloudinaryPortfolioSchema,
  portfolioSchema,
  portfolioLinkSchema,
  profileSchema,
  updateMeSchema,
  pushTokenSchema,
} from './users.dto';
import { UsersService } from './users.service';

@Controller('users')
@ApiTags('Users')
@ApiBearerAuth('access-token')
export class UsersController {
  constructor(
    private svc: UsersService,
    private reviews: ReviewsService,
    private assignments: AssignmentsService,
  ) {}

  @Get('me') me(@CurrentUser('id') uid: string) {
    return this.svc.getMe(uid);
  }

  @Post('me/account-appeal')
  @AllowRestrictedAccount()
  appeal(
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(accountAppealSchema)) b: { reason: string },
  ) {
    return this.svc.submitAccountAppeal(uid, b.reason);
  }

  @Post('me/push-tokens')
  registerPushToken(
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(pushTokenSchema)) body: any,
  ) {
    return this.svc.registerPushToken(uid, body);
  }

  @Delete('me/push-tokens/:token')
  removePushToken(@CurrentUser('id') uid: string, @Param('token') token: string) {
    return this.svc.removePushToken(uid, token);
  }

  @Patch('me') updateMe(
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(updateMeSchema)) b: any,
  ) {
    return this.svc.updateMe(uid, b);
  }

  @Delete('me')
  @HttpCode(204)
  async deleteMyAccount(@CurrentUser('id') uid: string) {
    await this.svc.deleteMyAccount(uid);
  }

  @Put('me/profile') profile(
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(profileSchema)) b: any,
  ) {
    return this.svc.upsertProfile(uid, b);
  }

  @Get('me/saved-opportunities') savedOpportunities(
    @CurrentUser('id') uid: string,
  ) {
    return this.svc.listSavedOpportunities(uid);
  }

  @Post('me/saved-opportunities/:id') saveOpportunity(
    @CurrentUser('id') uid: string,
    @Param('id', ObjectIdPipe) id: string,
  ) {
    return this.svc.saveOpportunity(uid, id);
  }

  @Delete('me/saved-opportunities/:id')
  @HttpCode(204)
  async removeSavedOpportunity(
    @CurrentUser('id') uid: string,
    @Param('id', ObjectIdPipe) id: string,
  ) {
    await this.svc.removeSavedOpportunity(uid, id);
  }

  @Post('me/avatar')
  @UseInterceptors(ImageUpload())
  uploadAvatar(
    @CurrentUser('id') uid: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.svc.uploadAvatar(uid, file);
  }

  @Patch('me/avatar/cloudinary')
  saveCloudinaryAvatar(
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(cloudinaryAssetSchema)) b: any,
  ) {
    return this.svc.saveCloudinaryAvatar(uid, b);
  }

  @Post('me/portfolio')
  @UseInterceptors(ImageUpload())
  addPortfolio(
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(portfolioSchema)) b: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.svc.addPortfolio(uid, b, file);
  }

  @Post('me/portfolio/cloudinary')
  saveCloudinaryPortfolio(
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(cloudinaryPortfolioSchema)) b: any,
  ) {
    return this.svc.saveCloudinaryPortfolio(uid, b);
  }

  @Post('me/portfolio/link')
  addPortfolioLink(
    @CurrentUser('id') uid: string,
    @Body(new ZodPipe(portfolioLinkSchema)) b: any,
  ) {
    return this.svc.addPortfolioLink(uid, b);
  }

  @Delete('me/portfolio/:id')
  @HttpCode(204)
  async removePortfolio(
    @CurrentUser('id') uid: string,
    @Param('id', ObjectIdPipe) id: string,
  ) {
    await this.svc.removePortfolio(uid, id);
  }

  @Public()
  @Get(':id/profile')
  publicProfile(@Param('id', ObjectIdPipe) id: string) {
    return this.svc.getPublicProfile(id);
  }

  @Get(':id/reviews') userReviews(
    @Param('id', ObjectIdPipe) id: string,
    @Query(new ZodPipe(pageQuery)) q: any,
  ) {
    return this.reviews.listForUser(id, q);
  }

  @Get(':id/history') history(@Param('id', ObjectIdPipe) id: string) {
    return this.assignments.historyFor(id);
  }

  @Get(':id/completed-count')
  completedCount(@Param('id', ObjectIdPipe) id: string) {
    return this.assignments.completedProviderCount(id);
  }
}
