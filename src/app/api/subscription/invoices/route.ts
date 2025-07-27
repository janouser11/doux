import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { createClient } from '@supabase/supabase-js';
import { getSubscriptionInvoices } from '@/lib/lemonsqueezy';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

export async function GET(req: NextRequest) {
  try {
    // Get session from NextAuth
    const session = await getServerSession(authOptions);
    
    // Check authentication
    let authenticatedSession;
    try {
      authenticatedSession = requireAuthentication(session);
    } catch (error) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get pagination params
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1');
    const perPage = parseInt(searchParams.get('perPage') || '10');

    const userId = authenticatedSession.user.tenant_id;

    // Get user's subscription ID
    const { data: userCredits, error: fetchError } = await supabase
      .from('user_credits')
      .select('subscription_id')
      .eq('user_id', userId)
      .single();

    if (fetchError || !userCredits?.subscription_id) {
      return NextResponse.json({
        invoices: [],
        total: 0,
        page,
        perPage,
      });
    }

    // Fetch invoices from LemonSqueezy
    const { invoices, total } = await getSubscriptionInvoices(
      userCredits.subscription_id,
      page,
      perPage
    );

    // Format invoices for frontend
    const formattedInvoices = invoices.map((invoice) => ({
      id: invoice.id,
      amount: invoice.attributes.total, // Use numeric value
      currency: invoice.attributes.currency,
      status: invoice.attributes.status,
      created_at: invoice.attributes.created_at,
      invoice_url: invoice.attributes.urls.invoice_url,
      // Additional fields for display
      amount_formatted: invoice.attributes.total_formatted,
      status_formatted: invoice.attributes.status_formatted,
      card_brand: invoice.attributes.card_brand,
      card_last_four: invoice.attributes.card_last_four,
      refunded: invoice.attributes.refunded,
    }));

    return NextResponse.json({
      invoices: formattedInvoices,
      total,
      page,
      perPage,
      hasMore: page * perPage < total,
    });
  } catch (error) {
    console.error('Invoices fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
