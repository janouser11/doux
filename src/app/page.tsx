import { getServerAuth } from '@/lib/auth-server-utils'
import { HomeClient } from '@/components/HomeClient'

export default async function Home() {
  const { isAuthenticated } = await getServerAuth()
  
  return <HomeClient initialAuth={isAuthenticated} />
}