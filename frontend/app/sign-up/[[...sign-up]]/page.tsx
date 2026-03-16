import { SignUp } from '@clerk/nextjs'

export default function SignUpPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-md">
          <h1 className="text-4xl font-bold text-white mb-2 text-center">
            Join ADK.Build
          </h1>
          <p className="text-gray-300 text-center mb-8">
            Create your account to start building AI agents
          </p>
          <SignUp
            routing="path"
            path="/sign-up"
            appearance={{
              elements: {
                rootBox: "w-full",
                card: "glassmorphism-card",
                headerTitle: "hidden",
                headerSubtitle: "hidden",
                socialButtonsBlockButton: "glassmorphism-social-button",
                dividerLine: "bg-white/20",
                dividerText: "text-gray-300",
                formButtonPrimary: "glassmorphism-button w-full",
                formFieldInput: "glassmorphism-input",
                footerActionLink: "text-purple-300 hover:text-purple-200",
                formFieldLabel: "text-gray-200",
                identityPreviewText: "text-white",
                identityPreviewEditButton: "text-purple-300 hover:text-purple-200",
                formButtonReset: "text-gray-300 hover:text-white",
                alertText: "text-white",
              }
            }}
          />
        </div>
      </div>
    </div>
  )
}