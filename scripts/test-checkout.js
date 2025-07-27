require('dotenv').config({ path: '.env.local' });

async function testCheckout() {
  const checkoutData = {
    data: {
      type: 'checkouts',
      attributes: {
        product_options: {
          redirect_url: 'http://localhost:3000/billing?upgraded=true',
        },
        test_mode: true,
      },
      relationships: {
        store: {
          data: {
            type: 'stores',
            id: process.env.LEMONSQUEEZY_STORE_ID,
          },
        },
        variant: {
          data: {
            type: 'variants',
            id: process.env.LEMONSQUEEZY_VARIANT_ID,
          },
        },
      },
    },
  };

  console.log('Creating checkout with:', JSON.stringify(checkoutData, null, 2));
  console.log('API Key exists:', !!process.env.LEMONSQUEEZY_API_KEY);
  console.log('API Key length:', process.env.LEMONSQUEEZY_API_KEY?.length);

  try {
    const response = await fetch('https://api.lemonsqueezy.com/v1/checkouts', {
      method: 'POST',
      headers: {
        'Accept': 'application/vnd.api+json',
        'Content-Type': 'application/vnd.api+json',
        'Authorization': `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
      },
      body: JSON.stringify(checkoutData),
    });

    const responseText = await response.text();
    console.log('\nResponse status:', response.status);
    console.log('Response headers:', Object.fromEntries(response.headers.entries()));
    
    if (!response.ok) {
      console.error('\nError response:');
      try {
        const errorData = JSON.parse(responseText);
        console.log(JSON.stringify(errorData, null, 2));
      } catch {
        console.log(responseText);
      }
    } else {
      console.log('\nSuccess! Checkout created:');
      const result = JSON.parse(responseText);
      console.log('Checkout URL:', result.data.attributes.url);
      console.log('Full response:', JSON.stringify(result, null, 2));
    }
  } catch (error) {
    console.error('Request failed:', error);
  }
}

testCheckout();