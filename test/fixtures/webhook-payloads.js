// Webhook payload fixtures for testing different scenarios
const baseTimestamp = new Date().toISOString();

// Test user IDs (valid UUIDs for multi-tenant mode)
const testUserId = 'f47ac10b-58cc-4372-a567-0e02b2c3d479'; // Valid UUID for testing

const webhookPayloads = {
  // Order created - initial purchase
  orderCreated: {
    meta: {
      event_name: 'order_created',
      custom_data: {
        user_id: testUserId,
        app_environment: 'development'
      }
    },
    data: {
      id: 'order_1',
      type: 'orders',
      attributes: {
        store_id: 195464,
        customer_id: 12345,
        identifier: 'TEST-ORDER-001',
        order_number: 1001,
        user_name: 'Test User',
        user_email: 'test@example.com',
        currency: 'USD',
        currency_rate: '1.0000',
        status: 'paid',
        status_formatted: 'Paid',
        total: 999,
        total_formatted: '$9.99',
        subtotal: 999,
        subtotal_formatted: '$9.99',
        first_order_item: {
          id: 'order_item_1',
          order_id: 'order_1',
          product_id: 562383,
          variant_id: 874614,
          product_name: 'Doux Pro',
          variant_name: 'Monthly',
          price: 999
        },
        created_at: baseTimestamp,
        updated_at: baseTimestamp
      }
    }
  },

  // Subscription created
  subscriptionCreated: {
    meta: {
      event_name: 'subscription_created',
      custom_data: {
        user_id: testUserId,
        app_environment: 'development'
      }
    },
    data: {
      id: 'sub_1',
      type: 'subscriptions',
      attributes: {
        store_id: 195464,
        customer_id: 12345,
        order_id: 'order_1',
        order_item_id: 'order_item_1',
        product_id: 562383,
        variant_id: 874614,
        product_name: 'Doux Pro',
        variant_name: 'Monthly',
        user_name: 'Test User',
        user_email: 'test@example.com',
        status: 'active',
        status_formatted: 'Active',
        card_brand: 'visa',
        card_last_four: '4242',
        pause: null,
        cancelled: false,
        trial_ends_at: null,
        billing_anchor: 1,
        subscription_id: 'sub_1',
        created_at: baseTimestamp,
        updated_at: baseTimestamp,
        renews_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      }
    }
  },

  // Subscription payment success (renewal)
  subscriptionPaymentSuccess: {
    meta: {
      event_name: 'subscription_payment_success',
      custom_data: {
        user_id: testUserId,
        app_environment: 'development'
      }
    },
    data: {
      id: 'sub_payment_1',
      type: 'subscription-invoices',
      attributes: {
        store_id: 195464,
        subscription_id: 'sub_1',
        billing_reason: 'renewal',
        status: 'paid',
        status_formatted: 'Paid',
        currency: 'USD',
        currency_rate: '1.0000',
        total: 999,
        total_formatted: '$9.99',
        created_at: baseTimestamp,
        updated_at: baseTimestamp
      }
    }
  },

  // Subscription cancelled
  subscriptionCancelled: {
    meta: {
      event_name: 'subscription_cancelled',
      custom_data: {
        user_id: testUserId,
        app_environment: 'development'
      }
    },
    data: {
      id: 'sub_1',
      type: 'subscriptions',
      attributes: {
        store_id: 195464,
        customer_id: 12345,
        status: 'cancelled',
        status_formatted: 'Cancelled',
        cancelled: true,
        subscription_id: 'sub_1',
        ends_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        created_at: baseTimestamp,
        updated_at: baseTimestamp
      }
    }
  },

  // Subscription expired
  subscriptionExpired: {
    meta: {
      event_name: 'subscription_expired',
      custom_data: {
        user_id: testUserId,
        app_environment: 'development'
      }
    },
    data: {
      id: 'sub_1',
      type: 'subscriptions',
      attributes: {
        store_id: 195464,
        customer_id: 12345,
        status: 'expired',
        status_formatted: 'Expired',
        cancelled: true,
        subscription_id: 'sub_1',
        created_at: baseTimestamp,
        updated_at: baseTimestamp
      }
    }
  },

  // Single-user mode order
  singleUserOrder: {
    meta: {
      event_name: 'order_created',
      custom_data: {
        user_id: 'single-user',
        app_environment: 'development'
      }
    },
    data: {
      id: 'order_single_1',
      type: 'orders',
      attributes: {
        store_id: 195464,
        customer_id: 99999,
        identifier: 'SINGLE-ORDER-001',
        status: 'paid',
        total: 999,
        created_at: baseTimestamp,
        updated_at: baseTimestamp
      }
    }
  },

  // Missing custom data scenario
  missingCustomData: {
    meta: {
      event_name: 'order_created'
      // No custom_data field
    },
    data: {
      id: 'order_no_custom_1',
      type: 'orders',
      attributes: {
        store_id: 195464,
        customer_id: 88888,
        status: 'paid',
        created_at: baseTimestamp
      }
    }
  },

  // Failed payment scenario
  subscriptionPaymentFailed: {
    meta: {
      event_name: 'subscription_payment_failed',
      custom_data: {
        user_id: testUserId,
        app_environment: 'development'
      }
    },
    data: {
      id: 'sub_payment_failed_1',
      type: 'subscription-invoices',
      attributes: {
        store_id: 195464,
        subscription_id: 'sub_1',
        billing_reason: 'renewal',
        status: 'failed',
        status_formatted: 'Failed',
        created_at: baseTimestamp
      }
    }
  }
};

// Helper function to generate webhook signatures
function generateSignature(payload, secret) {
  const crypto = require('crypto');
  const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(payloadString);
  return hmac.digest('hex');
}

module.exports = {
  testUserId,
  webhookPayloads,
  generateSignature
};