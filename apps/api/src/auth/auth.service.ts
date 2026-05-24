import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { toPublicUser } from '../common/presenters';
import { PrismaService } from '../prisma/prisma.service';

interface GitHubTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GitHubUserResponse {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService
  ) {}

  getGithubLoginUrl(): string {
    const clientId = this.config.getOrThrow<string>('GITHUB_CLIENT_ID');
    const callbackUrl = `${this.config.getOrThrow<string>('API_URL').replace(/\/$/, '')}/auth/github/callback`;
    const url = new URL('https://github.com/login/oauth/authorize');

    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', callbackUrl);
    url.searchParams.set('scope', 'read:user');
    url.searchParams.set('state', 'codefriends');

    return url.toString();
  }

  async handleGithubCallback(code: string | undefined) {
    if (!code) {
      throw new BadRequestException('Codigo OAuth ausente.');
    }

    const tokenResponse = await this.exchangeCodeForToken(code);
    const accessToken = tokenResponse.access_token;

    if (!accessToken) {
      throw new UnauthorizedException(tokenResponse.error_description ?? tokenResponse.error ?? 'GitHub OAuth falhou.');
    }

    const githubUser = await this.fetchGithubUser(accessToken);
    const user = await this.prisma.user.upsert({
      where: { githubId: String(githubUser.id) },
      create: {
        githubId: String(githubUser.id),
        username: githubUser.login,
        name: githubUser.name,
        avatarUrl: githubUser.avatar_url,
        status: 'offline'
      },
      update: {
        username: githubUser.login,
        name: githubUser.name,
        avatarUrl: githubUser.avatar_url
      }
    });

    const jwt = await this.jwtService.signAsync({
      sub: user.id,
      username: user.username
    });

    return {
      accessToken: jwt,
      user: toPublicUser(user)
    };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId }
    });

    return toPublicUser(user);
  }

  private async exchangeCodeForToken(code: string): Promise<GitHubTokenResponse> {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        client_id: this.config.getOrThrow<string>('GITHUB_CLIENT_ID'),
        client_secret: this.config.getOrThrow<string>('GITHUB_CLIENT_SECRET'),
        code,
        redirect_uri: `${this.config.getOrThrow<string>('API_URL').replace(/\/$/, '')}/auth/github/callback`
      })
    });

    if (!response.ok) {
      throw new UnauthorizedException('Nao foi possivel trocar o codigo OAuth pelo token do GitHub.');
    }

    return response.json() as Promise<GitHubTokenResponse>;
  }

  private async fetchGithubUser(token: string): Promise<GitHubUserResponse> {
    const response = await fetch('https://api.github.com/user', {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'CodeFriends'
      }
    });

    if (!response.ok) {
      throw new UnauthorizedException('Nao foi possivel buscar o usuario no GitHub.');
    }

    return response.json() as Promise<GitHubUserResponse>;
  }
}
