export const clerkGlassmorphismTheme = {
  baseTheme: undefined,
  variables: {
    colorPrimary: 'rgba(124, 58, 237, 0.8)', // Purple accent from glassmorphism
    colorPrimaryText: '#ffffff',
    colorBackground: 'rgba(255, 255, 255, 0.1)',
    colorInputBackground: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '16px',
    fontFamily: 'var(--font-geist-sans), Inter, system-ui, sans-serif',
  },
  elements: {
    formButtonPrimary: 'glassmorphism-button',
    card: 'glassmorphism-card backdrop-blur-lg',
    headerTitle: 'text-white font-semibold',
    headerSubtitle: 'text-gray-200',
    socialButtonsBlockButton: 'glassmorphism-social-button',
    formFieldInput: 'glassmorphism-input',
    footerActionLink: 'text-purple-300 hover:text-purple-200',
    dividerLine: 'bg-white/20',
    dividerText: 'text-gray-300',
    formFieldLabel: 'text-gray-200',
    identityPreviewText: 'text-white',
    identityPreviewEditButton: 'text-purple-300 hover:text-purple-200',
    formButtonReset: 'text-gray-300 hover:text-white',
    alertText: 'text-white',
    avatarBox: 'glassmorphism-avatar',
    userButtonBox: 'glassmorphism-user-button',
    organizationSwitcherTrigger: 'glassmorphism-button',
  }
}