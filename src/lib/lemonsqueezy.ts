/**
 * LemonSqueezy API helper functions
 */

const LEMONSQUEEZY_API_URL = 'https://api.lemonsqueezy.com/v1';

type LemonSqueezyHeaders = {
  Accept: string;
  'Content-Type': string;
  Authorization: string;
  [key: string]: string;
};

export function getHeaders(): LemonSqueezyHeaders {
  if (!process.env.LEMONSQUEEZY_API_KEY) {
    throw new Error('LEMONSQUEEZY_API_KEY is not configured');
  }

  return {
    Accept: 'application/vnd.api+json',
    'Content-Type': 'application/vnd.api+json',
    Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
  };
}

export interface Subscription {
  id: string;
  attributes: {
    store_id: number;
    customer_id: number;
    order_id: number;
    product_id: number;
    variant_id: number;
    product_name: string;
    variant_name: string;
    user_email: string;
    user_name: string;
    status: string;
    status_formatted: string;
    card_brand: string;
    card_last_four: string;
    cancelled: boolean;
    trial_ends_at: string | null;
    billing_anchor: number;
    urls: {
      update_payment_method: string;
      customer_portal: string;
    };
    renews_at: string | null;
    ends_at: string | null;
    created_at: string;
    updated_at: string;
  };
}

export interface SubscriptionInvoice {
  id: string;
  attributes: {
    store_id: number;
    subscription_id: number;
    billing_reason: string;
    card_brand: string;
    card_last_four: string;
    currency: string;
    currency_rate: string;
    subtotal: number;
    discount_total: number;
    tax: number;
    total: number;
    subtotal_usd: number;
    discount_total_usd: number;
    tax_usd: number;
    total_usd: number;
    status: string;
    status_formatted: string;
    refunded: boolean;
    refunded_at: string | null;
    subtotal_formatted: string;
    discount_total_formatted: string;
    tax_formatted: string;
    total_formatted: string;
    urls: {
      invoice_url: string;
    };
    created_at: string;
    updated_at: string;
  };
}

/**
 * Fetch a subscription by ID
 */
export async function getSubscription(subscriptionId: string): Promise<Subscription | null> {
  try {
    const response = await fetch(`${LEMONSQUEEZY_API_URL}/subscriptions/${subscriptionId}`, {
      headers: getHeaders(),
    });

    if (!response.ok) {
      console.error('Failed to fetch subscription:', response.status);
      return null;
    }

    const result = await response.json();
    return result.data;
  } catch (error) {
    console.error('Error fetching subscription:', error);
    return null;
  }
}

/**
 * Fetch subscription invoices
 */
export async function getSubscriptionInvoices(
  subscriptionId: string,
  page: number = 1,
  perPage: number = 10
): Promise<{ invoices: SubscriptionInvoice[]; total: number }> {
  try {
    const params = new URLSearchParams({
      'filter[subscription_id]': subscriptionId,
      'page[number]': page.toString(),
      'page[size]': perPage.toString(),
      sort: '-created_at',
    });

    const response = await fetch(`${LEMONSQUEEZY_API_URL}/subscription-invoices?${params}`, {
      headers: getHeaders(),
    });

    if (!response.ok) {
      console.error('Failed to fetch invoices:', response.status);
      return { invoices: [], total: 0 };
    }

    const result = await response.json();
    return {
      invoices: result.data || [],
      total: result.meta?.page?.total || 0,
    };
  } catch (error) {
    console.error('Error fetching invoices:', error);
    return { invoices: [], total: 0 };
  }
}

/**
 * Update subscription (pause/resume)
 */
export async function updateSubscription(subscriptionId: string, pause: boolean): Promise<boolean> {
  try {
    const response = await fetch(`${LEMONSQUEEZY_API_URL}/subscriptions/${subscriptionId}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({
        data: {
          type: 'subscriptions',
          id: subscriptionId,
          attributes: {
            pause: pause ? { mode: 'void' } : null,
          },
        },
      }),
    });

    return response.ok;
  } catch (error) {
    console.error('Error updating subscription:', error);
    return false;
  }
}

/**
 * Get customer portal URL
 */
export async function getCustomerPortalUrl(customerId: string): Promise<string | null> {
  try {
    const response = await fetch(`${LEMONSQUEEZY_API_URL}/customers/${customerId}`, {
      headers: getHeaders(),
    });

    if (!response.ok) {
      console.error('Failed to fetch customer:', response.status);
      return null;
    }

    const result = await response.json();
    return result.data?.attributes?.urls?.customer_portal || null;
  } catch (error) {
    console.error('Error fetching customer portal URL:', error);
    return null;
  }
}
