export interface OAuthProvider {
  name: string;
  getAuthorizationUrl(): string;
  handleCallback(code: string): Promise<{ userId: string; email: string }>;
}

export class OAuthService {
  private providers: Map<string, OAuthProvider> = new Map();

  registerProvider(provider: OAuthProvider) {
    this.providers.set(provider.name, provider);
  }

  getAuthorizationUrl(providerName: string): string {
    const provider = this.providers.get(providerName);
    if (!provider) throw new Error('Provider not found');
    return provider.getAuthorizationUrl();
  }

  async authenticate(providerName: string, code: string) {
    const provider = this.providers.get(providerName);
    if (!provider) throw new Error('Provider not found');
    return provider.handleCallback(code);
  }
}

export const oauthService = new OAuthService();
