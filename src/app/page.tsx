import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-nextauth'
import { redirect } from 'next/navigation'
import { HomeClient } from '@/components/HomeClient'

export default async function Home() {
  const session = await getServerSession(authOptions)
  
  // Redirect to sign-in if not authenticated
  if (!session?.user?.tenant_id) {
    redirect('/auth/signin')
  }
  
  return <HomeClient session={session} />
}