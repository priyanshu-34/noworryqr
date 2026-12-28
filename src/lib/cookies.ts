export const cookie = (maxAge: number) =>
  ({ httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAge }) as const
