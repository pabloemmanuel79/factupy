import { NextResponse, type NextRequest } from 'next/server';

function clearToken(response: NextResponse) {
  response.cookies.set({
    name: 'token',
    value: '',
    maxAge: 0,
    path: '/',
  });
}

export async function GET(request: NextRequest) {
  const url = new URL('/login', request.url);
  const response = NextResponse.redirect(url);
  clearToken(response);
  return response;
}

export async function POST(request: NextRequest) {
  const url = new URL('/login', request.url);
  const response = NextResponse.redirect(url);
  clearToken(response);
  return response;
}
