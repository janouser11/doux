import { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { supabaseAdmin } from './supabase';

// Define custom session and JWT types
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      image?: string;
      tenant_id: string;
    };
  }

  interface JWT {
    tenant_id: string;
    sub: string;
  }

  interface User {
    tenant_id?: string;
  }
}

// Debug environment variables
console.log(
  'NextAuth Debug - GOOGLE_CLIENT_ID:',
  process.env.GOOGLE_CLIENT_ID ? `${process.env.GOOGLE_CLIENT_ID.substring(0, 20)}...` : 'undefined'
);
console.log(
  'NextAuth Debug - GOOGLE_CLIENT_SECRET:',
  process.env.GOOGLE_CLIENT_SECRET ? 'defined' : 'undefined'
);
console.log('NextAuth Debug - NEXTAUTH_URL:', process.env.NEXTAUTH_URL);

export const authOptions: NextAuthOptions = {
  providers: [
    // Test credentials provider for e2e tests
    ...(process.env.NODE_ENV === 'test' && process.env.TEST_MODE === 'true'
      ? [
          CredentialsProvider({
            name: 'Test',
            credentials: {
              email: { label: 'Email', type: 'email' },
            },
            async authorize(credentials) {
              // In test mode, always authenticate with test user
              if (credentials?.email === 'test@example.com') {
                return {
                  id: 'test-user-id',
                  email: 'test@example.com',
                  name: 'Test User',
                  tenant_id: 'test-tenant-id',
                };
              }
              return null;
            },
          }),
        ]
      : []),
    // Google provider for production
    ...(process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_CLIENT_ID !== 'placeholder-google-client-id' &&
    process.env.GOOGLE_CLIENT_SECRET !== 'placeholder-google-client-secret'
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            authorization: {
              params: {
                prompt: 'consent',
                access_type: 'offline',
                response_type: 'code',
                scope: 'openid email profile',
              },
            },
          }),
        ]
      : []),
  ],

  debug: false, // Disable debug in production for compliance

  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
  },

  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },

  callbacks: {
    async signIn({ user, account, profile }) {
      // Allow test credentials in test mode
      if (
        process.env.NODE_ENV === 'test' &&
        process.env.TEST_MODE === 'true' &&
        account?.provider === 'credentials'
      ) {
        return true;
      }

      // Skip authentication logic in build environment when no providers configured
      if (
        !process.env.GOOGLE_CLIENT_ID ||
        !process.env.GOOGLE_CLIENT_SECRET ||
        process.env.GOOGLE_CLIENT_ID === 'placeholder-google-client-id' ||
        process.env.GOOGLE_CLIENT_SECRET === 'placeholder-google-client-secret'
      ) {
        return false;
      }

      try {
        if (account?.provider === 'google' && profile?.email && user.name) {
          // Get or create tenant using our database function
          const { data: tenant_id, error } = await supabaseAdmin.rpc('get_or_create_tenant', {
            p_google_id: user.id,
            p_email: profile.email,
            p_name: user.name,
            p_avatar_url: user.image || null,
          });

          if (error) {
            console.error('Error creating/fetching tenant:', error);
            return false;
          }

          if (tenant_id) {
            // Store tenant_id for use in JWT
            user.tenant_id = tenant_id;
            return true;
          }
        }
        return false;
      } catch (error) {
        console.error('Sign in error:', error);
        return false;
      }
    },

    async jwt({ token, user, account }) {
      // Handle test credentials
      if (
        process.env.NODE_ENV === 'test' &&
        process.env.TEST_MODE === 'true' &&
        user &&
        account?.provider === 'credentials'
      ) {
        token.tenant_id = user.tenant_id || 'test-tenant-id';
        return token;
      }

      // Skip in build environment when no providers configured
      if (
        !process.env.GOOGLE_CLIENT_ID ||
        !process.env.GOOGLE_CLIENT_SECRET ||
        process.env.GOOGLE_CLIENT_ID === 'placeholder-google-client-id' ||
        process.env.GOOGLE_CLIENT_SECRET === 'placeholder-google-client-secret'
      ) {
        return token;
      }

      // On sign in, add tenant_id to token
      if (user && account && user.tenant_id) {
        token.tenant_id = user.tenant_id;
      }

      // If no tenant_id in token, fetch it from database
      if (token.sub && !token.tenant_id) {
        try {
          const { data: tenant, error } = await supabaseAdmin
            .from('tenants')
            .select('id')
            .eq('google_id', token.sub)
            .single();

          if (!error && tenant) {
            token.tenant_id = tenant.id;
          }
        } catch (error) {
          console.error('Error fetching tenant_id:', error);
        }
      }

      return token;
    },

    async session({ session, token }) {
      // Add tenant_id to session
      if (token.tenant_id && session.user) {
        session.user.id = token.sub as string;
        session.user.tenant_id = token.tenant_id as string;
      }

      return session;
    },
  },

  events: {
    async signIn({ user, account, profile, isNewUser }) {
      // Log successful sign-ins for analytics
      if (account?.provider === 'google') {
        console.log('User signed in:', {
          userId: user.id,
          email: user.email,
          isNewUser,
          provider: account.provider,
        });
      }
    },
  },
};

// Helper function to get tenant ID from session
export function getTenantId(session: any): string | null {
  return session?.user?.tenant_id || null;
}

// Type-safe session getter
export interface AuthenticatedSession {
  user: {
    id: string;
    email: string;
    name: string;
    image?: string;
    tenant_id: string;
  };
}

export function isAuthenticated(session: any): session is AuthenticatedSession {
  return session?.user?.tenant_id && session?.user?.email;
}

// Helper to check if user is authenticated in API routes
export function requireAuthentication(session: any): AuthenticatedSession {
  // In test mode, allow test session
  if (process.env.NODE_ENV === 'test' && process.env.TEST_MODE === 'true' && !session) {
    const testSession = {
      user: {
        id: 'test-user-id',
        email: 'test@example.com',
        name: 'Test User',
        tenant_id: 'test-tenant-id',
      },
    };
    return testSession;
  }

  if (!isAuthenticated(session)) {
    throw new Error('Authentication required');
  }
  return session;
}
