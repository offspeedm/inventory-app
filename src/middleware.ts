// src/middleware.ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { decrypt } from '@/lib/session'
import { canAccessPath } from '@/lib/role'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const cookie = request.cookies.get('session')?.value
  const isAuthPage = pathname.startsWith('/login')

  if (!cookie) {
    if (!isAuthPage) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
    return NextResponse.next()
  }

  try {
    const session = await decrypt(cookie)

    if (session && isAuthPage) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }

    if (!canAccessPath(session?.role, pathname)) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
  } catch (error) {
    if (!isAuthPage) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|logo-pradawa.png).*)'],
}