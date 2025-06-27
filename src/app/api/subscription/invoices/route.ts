import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromCookie } from '@/lib/auth';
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
    // Verify user is authenticated
    const session = await getSessionFromCookie();
    if (!session || !session.authenticated) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get pagination params
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') || '1');
    const perPage = parseInt(searchParams.get('perPage') || '10');

    const userId = session.userId || null;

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
      amount: invoice.attributes.total_formatted,
      status: invoice.attributes.status_formatted,
      date: invoice.attributes.created_at,
      invoiceUrl: invoice.attributes.urls.invoice_url,
      cardBrand: invoice.attributes.card_brand,
      cardLastFour: invoice.attributes.card_last_four,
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
