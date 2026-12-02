import { PersonalAssistant } from "@/components/personal-assistant"
import { getCurrentUser } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function AssistantPage() {
  const user = await getCurrentUser()
  return <PersonalAssistant userName={user?.name} isSignedIn={Boolean(user)} />
}
