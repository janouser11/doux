#!/usr/bin/env ts-node

import dotenv from 'dotenv';
import { resolve } from 'path';

// Load environment variables
dotenv.config({ path: resolve(__dirname, '../.env.local') });

const API_KEY = process.env.LEMONSQUEEZY_API_KEY;
const STORE_ID = process.env.LEMONSQUEEZY_STORE_ID;
const PRODUCT_ID = process.env.LEMONSQUEEZY_PRODUCT_ID;
const VARIANT_ID = process.env.LEMONSQUEEZY_VARIANT_ID;

if (!API_KEY || !PRODUCT_ID) {
  console.error('Missing required environment variables');
  process.exit(1);
}

async function checkProduct() {
  try {
    console.log('Fetching product details...');
    console.log('Product ID:', PRODUCT_ID);
    console.log('Store ID:', STORE_ID);
    console.log('Variant ID:', VARIANT_ID);
    console.log('---');

    // Fetch product details
    const productResponse = await fetch(
      `https://api.lemonsqueezy.com/v1/products/${PRODUCT_ID}`,
      {
        headers: {
          'Accept': 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          'Authorization': `Bearer ${API_KEY}`,
        },
      }
    );

    if (!productResponse.ok) {
      const errorText = await productResponse.text();
      console.error('Product fetch failed:', productResponse.status, productResponse.statusText);
      console.error('Error body:', errorText);
      return;
    }

    const productData = await productResponse.json();
    console.log('Product Details:');
    console.log(JSON.stringify(productData, null, 2));
    console.log('---');

    // Also fetch the variant details
    if (VARIANT_ID) {
      console.log('Fetching variant details...');
      const variantResponse = await fetch(
        `https://api.lemonsqueezy.com/v1/variants/${VARIANT_ID}`,
        {
          headers: {
            'Accept': 'application/vnd.api+json',
            'Content-Type': 'application/vnd.api+json',
            'Authorization': `Bearer ${API_KEY}`,
          },
        }
      );

      if (!variantResponse.ok) {
        const errorText = await variantResponse.text();
        console.error('Variant fetch failed:', variantResponse.status, variantResponse.statusText);
        console.error('Error body:', errorText);
        return;
      }

      const variantData = await variantResponse.json();
      console.log('Variant Details:');
      console.log(JSON.stringify(variantData, null, 2));
      console.log('---');
    }

    // Fetch store details to check test mode
    console.log('Fetching store details...');
    const storeResponse = await fetch(
      `https://api.lemonsqueezy.com/v1/stores/${STORE_ID}`,
      {
        headers: {
          'Accept': 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          'Authorization': `Bearer ${API_KEY}`,
        },
      }
    );

    if (!storeResponse.ok) {
      const errorText = await storeResponse.text();
      console.error('Store fetch failed:', storeResponse.status, storeResponse.statusText);
      console.error('Error body:', errorText);
      return;
    }

    const storeData = await storeResponse.json();
    console.log('Store Details:');
    console.log(JSON.stringify(storeData, null, 2));

  } catch (error) {
    console.error('Error:', error);
  }
}

checkProduct();