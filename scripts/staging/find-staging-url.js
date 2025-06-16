/**
 * Find the actual staging URL by testing common patterns
 */

async function findStagingURL() {
  const possibleUrls = [
    'https://doux-git-dev-janouser11.vercel.app',
    'https://doux-git-dev-ajanousek.vercel.app',
    'https://doux-dev-janouser11.vercel.app',
    'https://doux-dev.vercel.app',
    'https://doux-ajanousek.vercel.app',
    'https://doux-staging.vercel.app',
    'https://doux-preview.vercel.app'
  ]
  
  console.log('🔍 Searching for staging deployment URL...')
  
  for (const url of possibleUrls) {
    try {
      console.log(`   Testing: ${url}`)
      const response = await fetch(url, { 
        method: 'HEAD', 
        signal: AbortSignal.timeout(5000) 
      })
      
      if (response.status !== 404) {
        console.log(`✅ Found working staging URL: ${url}`)
        console.log(`   Status: ${response.status}`)
        return url
      } else {
        console.log(`   ❌ 404 Not Found`)
      }
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}`)
    }
  }
  
  console.log('❌ No working staging URL found')
  console.log('💡 Check your Vercel dashboard for the actual preview URL')
  return null
}

// Run the URL finder
findStagingURL().then(url => {
  if (url) {
    console.log(`\n🎯 Use this URL for testing:`)
    console.log(`   STAGING_URL="${url}" node staging-api-tests.js`)
  } else {
    console.log(`\n📋 To find your staging URL:`)
    console.log(`   1. Go to vercel.com and your project`)
    console.log(`   2. Check "Deployments" tab`)
    console.log(`   3. Find the latest "dev" branch deployment`)
    console.log(`   4. Copy the preview URL`)
  }
})