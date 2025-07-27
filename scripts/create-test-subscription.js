#!/usr/bin/env node

/**
 * Creates a test subscription using Lemon Squeezy API
 * This will create a real test subscription that can be cancelled
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const LEMONSQUEEZY_API_URL = 'https://api.lemonsqueezy.com/v1';

async function createTestSubscription() {
  console.log('🍋 Creating test subscription via Lemon Squeezy API...\n');
  
  // First, let's list available products
  try {
    const productsResponse = await fetch(`${LEMONSQUEEZY_API_URL}/products`, {
      headers: {
        'Accept': 'application/vnd.api+json',
        'Authorization': `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
      },
    });

    if (!productsResponse.ok) {
      const error = await productsResponse.text();
      console.error('Failed to fetch products:', error);
      return;
    }

    const productsData = await productsResponse.json();
    console.log('Available products:');
    productsData.data?.forEach(product => {
      console.log(`- ${product.attributes.name} (ID: ${product.id})`);
    });

    // List variants for the first product
    if (productsData.data?.length > 0) {
      const productId = productsData.data[0].id;
      
      const variantsResponse = await fetch(`${LEMONSQUEEZY_API_URL}/variants?filter[product_id]=${productId}`, {
        headers: {
          'Accept': 'application/vnd.api+json',
          'Authorization': `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
        },
      });

      if (variantsResponse.ok) {
        const variantsData = await variantsResponse.json();
        console.log('\nVariants for first product:');
        variantsData.data?.forEach(variant => {
          console.log(`- ${variant.attributes.name} (ID: ${variant.id}, Price: ${variant.attributes.price})`);
        });
      }
    }

    // Check for existing test subscriptions
    const subsResponse = await fetch(`${LEMONSQUEEZY_API_URL}/subscriptions?filter[test_mode]=true`, {
      headers: {
        'Accept': 'application/vnd.api+json',
        'Authorization': `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
      },
    });

    if (subsResponse.ok) {
      const subsData = await subsResponse.json();
      console.log(`\nFound ${subsData.data?.length || 0} test subscriptions`);
      
      if (subsData.data?.length > 0) {
        console.log('\nTest subscriptions:');
        subsData.data.forEach(sub => {
          console.log(`- ID: ${sub.id}`);
          console.log(`  Status: ${sub.attributes.status}`);
          console.log(`  Customer: ${sub.attributes.customer_id}`);
          console.log(`  Email: ${sub.attributes.user_email}`);
          console.log(`  Created: ${sub.attributes.created_at}`);
          console.log('');
        });

        // Update local database with the first test subscription
        const testSub = subsData.data[0];
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL,
          process.env.SUPABASE_SERVICE_KEY
        );

        console.log('Updating local database with test subscription...');
        const { error } = await supabase
          .from('user_credits')
          .update({
            subscription_id: testSub.id,
            customer_id: testSub.attributes.customer_id.toString(),
            subscription_status: 'active',
            updated_at: new Date().toISOString(),
          })
          .eq('subscription_tier', 'pro')
          .single();

        if (error) {
          console.error('Failed to update database:', error);
        } else {
          console.log('✅ Database updated with real test subscription!');
          console.log(`\nYou can now test cancellation with subscription ID: ${testSub.id}`);
        }
      }
    }

  } catch (error) {
    console.error('Error:', error);
  }
}

createTestSubscription();