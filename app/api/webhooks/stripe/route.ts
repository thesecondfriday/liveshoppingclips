import { NextRequest, NextResponse } from 'next/server';

// Placeholder for Stripe webhook handler
export async function POST(_request: NextRequest) {
  // TODO: Implement Stripe webhook handling for subscription management
  return NextResponse.json({ received: true });
}
