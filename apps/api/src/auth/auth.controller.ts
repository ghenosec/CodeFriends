import { Controller, Get, Query, Redirect, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { CurrentUser } from './current-user.decorator';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RequestUser } from './auth.types';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService
  ) {}

  @Get('github')
  @Redirect()
  githubLogin() {
    return { url: this.authService.getGithubLoginUrl() };
  }

  @Get('github/callback')
  async githubCallback(@Query('code') code: string | undefined, @Res() response: Response): Promise<void> {
    const auth = await this.authService.handleGithubCallback(code);
    const extensionCallback = this.config.get<string>('FRONTEND_EXTENSION_CALLBACK_URL');

    if (!extensionCallback) {
      response.json(auth);
      return;
    }

    const callbackUrl = new URL(extensionCallback);
    callbackUrl.searchParams.set('token', auth.accessToken);
    response.redirect(callbackUrl.toString());
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: RequestUser) {
    return this.authService.getMe(user.userId);
  }
}
