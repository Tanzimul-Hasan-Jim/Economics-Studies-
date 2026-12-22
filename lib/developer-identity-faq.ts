import { developerProfile } from "./developer-profile.ts"

export type DeveloperFaqLanguage = "en" | "bn"

export type DeveloperFaq = {
  answer: string
  language: DeveloperFaqLanguage
  intent: "identity" | "cofounder" | "facebook" | "github" | "profile" | "creator"
}

function normalizeQuestion(value: string) {
  return value.toLocaleLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim()
}

function languageForQuestion(question: string): DeveloperFaqLanguage {
  if (/[\u0980-\u09ff]/u.test(question)) return "bn"
  if (/\b(?:daw|bolo|banaise|banayse|banay|toiri|korse|ke|kih|ki|er|nam|tumi|tomar|website\s+ta|ei\s+site)\b/i.test(question)) return "bn"
  return "en"
}

export function getDeveloperIdentityFaq(input: string): DeveloperFaq | null {
  const question = normalizeQuestion(input)
  const language = languageForQuestion(question)
  const explicitDeveloperTerm = /\b(?:developer|dev|designer|web\s+developer)\b/.test(question) || /\u09a1\u09c7\u09ad\u09c7\u09b2\u09aa\u09be\u09b0/u.test(question)
  const bengaliWebsite = /\u0993\u09df\u09c7\u09ac\u09b8\u09be\u0987\u099f|\u0993\u09af\u09bc\u09c7\u09ac\u09b8\u09be\u0987\u099f|\u09b8\u09be\u0987\u099f/u.test(question)
  const bengaliCreation = /\u09a4\u09c8\u09b0\u09bf/u.test(question) && /\u0995\u09b0\u09c7\u099b\u09c7|\u0995\u09b0\u09c7\u099b\u09c7\u09a8/u.test(question)
  const siteCreationQuestion = /\b(?:creator|developed|designed|built|made|created)\b/.test(question) || bengaliCreation || /\b(?:banaise|banayse|toiri\s+korse)\b/.test(question)
  const hasDeveloper = explicitDeveloperTerm || siteCreationQuestion
  const hasSite = /\b(?:bd\s+economics|this\s+website|this\s+site|website|site)\b/.test(question) || bengaliWebsite || /\u09ac\u09bf\u09a1\u09bf\s*\u0987\u0995\u09cb\u09a8\u09ae\u09bf\u0995\u09cd\u09b8/u.test(question)
  const asksWho = /\bwho\b|\bname\b|\bke\b|\bk(e|ih)\b/.test(question) || /\u0995\u09c7|\u09a8\u09be\u09ae|\u0995\u09be\u09b0/u.test(question)
  const asksCofounder = /co\s*founder|cofounder|সহ\s*প্রতিষ্ঠাতা|সহপ্রতিষ্ঠাতা/.test(question)
  const asksFacebook = /facebook|\bfb\b|ফেসবুক/.test(question)
  const asksGithub = /github|গিটহাব/.test(question)
  const asksPhoto = /photo|picture|image|pic|ছবি|ফটো|পিক/.test(question)
  const asksProfile = /profile|details|about\s+(?:the\s+)?developer|প্রোফাইল|বিস্তারিত|সম্পর্কে/.test(question)
  const asksCreatedAi = /\b(?:who\s+created\s+you|who\s+made\s+you|your\s+creator)\b/.test(question) || /তোমাকে\s*কে\s*তৈরি|তোমার\s*স্রষ্টা/.test(question)

  if (asksCreatedAi) {
    return {
      intent: "creator",
      language,
      answer: language === "bn"
        ? `AI Tutor হলো BD Economics-এর একটি সেবা এবং কনফিগার করা থাকলে Google Gemini ব্যবহার করে। Md Tanzimul Hasan Jim BD Economics ডিজাইন ও ডেভেলপ করেছেন; তিনি Gemini বা underlying AI model তৈরি করেছেন—এমন দাবি করা হচ্ছে না। তাঁর প্রোফাইল: ${developerProfile.profileUrl}`
        : `The AI Tutor is part of BD Economics and uses Google Gemini when configured. Md Tanzimul Hasan Jim designed and developed BD Economics; this does not mean he created Gemini or its underlying AI model. View his profile: ${developerProfile.profileUrl}`,
    }
  }

  if (asksFacebook && hasDeveloper) {
    return { intent: "facebook", language, answer: language === "bn" ? `${developerProfile.name}-এর অফিসিয়াল Facebook profile: ${developerProfile.facebookUrl}` : `${developerProfile.name} — official Facebook profile: ${developerProfile.facebookUrl}` }
  }
  if (asksGithub && hasDeveloper) {
    return { intent: "github", language, answer: language === "bn" ? `${developerProfile.name}-এর অফিসিয়াল GitHub profile: ${developerProfile.githubUrl}` : `${developerProfile.name} — official GitHub profile: ${developerProfile.githubUrl}` }
  }
  if ((asksPhoto || asksProfile) && hasDeveloper) {
    const photoNote = developerProfile.photoPath
      ? language === "bn" ? "প্রোফাইল ছবিসহ " : "with his profile photograph "
      : language === "bn" ? "ছবিটি এখনো সাইটে যুক্ত হয়নি। " : "His photograph has not yet been added to the website. "
    return {
      intent: "profile",
      language,
      answer: language === "bn"
        ? `${photoNote}${developerProfile.name}: Economics Studies-এর সহ-প্রতিষ্ঠাতা এবং BD Economics-এর ডিজাইনার ও ডেভেলপার। প্রোফাইল: ${developerProfile.profileUrl} Facebook: ${developerProfile.facebookUrl} GitHub: ${developerProfile.githubUrl}`
        : `${photoNote}${developerProfile.name} is a Co-Founder of Economics Studies and the designer and developer of BD Economics. Profile: ${developerProfile.profileUrl} Facebook: ${developerProfile.facebookUrl} GitHub: ${developerProfile.githubUrl}`,
    }
  }

  if (asksCofounder && /economics\s+studies|সহ\s*প্রতিষ্ঠাতা|সহপ্রতিষ্ঠাতা/.test(question)) {
    return {
      intent: "cofounder",
      language,
      answer: language === "bn"
        ? `${developerProfile.name} হলেন Economics Studies-এর একজন সহ-প্রতিষ্ঠাতা।`
        : `${developerProfile.name} is a Co-Founder of Economics Studies.`,
    }
  }

  if ((explicitDeveloperTerm && (asksWho || asksProfile || asksPhoto)) || (hasSite && siteCreationQuestion)) {
    return {
      intent: "identity",
      language,
      answer: language === "bn"
        ? `BD Economics-এর ডিজাইনার ও ডেভেলপার হলেন ${developerProfile.name}; তিনি Economics Studies-এর সহ-প্রতিষ্ঠাতা। প্রোফাইল: ${developerProfile.profileUrl}`
        : `BD Economics was designed and developed by ${developerProfile.name}, who is also a Co-Founder of Economics Studies. View his profile: ${developerProfile.profileUrl}`,
    }
  }

  return null
}
