import { withAuth } from 'next-auth/middleware'

export const proxy = withAuth

export const config = {
  matcher: ['/dashboard/:path*', '/accounts/:path*', '/transactions/:path*', '/payments/:path*', '/bills/:path*', '/debts/:path*', '/income/:path*', '/settings/:path*', '/ask/:path*'],
}
